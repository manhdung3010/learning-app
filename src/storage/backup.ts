import type {
  AttemptRecord,
  ProgressRecord,
  Question,
  SettingsRecord,
} from '../domain/types';
import { todayString } from '../domain/dates';
import { initialProgress } from '../domain/progress';
import type { QuizDB } from './db';

export const BACKUP_FORMAT = 'quiz-study-backup';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  format: string;
  version: number;
  exportedAt: number;
  questions: Question[];
  progress: ProgressRecord[];
  attempts: AttemptRecord[];
  settings: SettingsRecord | null;
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

export async function exportBackup(db: QuizDB, now: number = Date.now()): Promise<BackupFile> {
  const [questions, progress, attempts, settings] = await db.transaction(
    'r',
    db.questions,
    db.progress,
    db.attempts,
    db.settings,
    () =>
      Promise.all([
        db.questions.toArray(),
        db.progress.toArray(),
        db.attempts.toArray(),
        db.settings.get('main'),
      ]),
  );
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now,
    questions,
    progress,
    attempts,
    settings: settings ?? null,
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TYPES = ['single', 'multiple', 'truefalse', 'fill'];

function validQuestion(q: unknown): boolean {
  return (
    isRecord(q) &&
    str(q.id) &&
    str(q.text) &&
    str(q.fingerprint) &&
    str(q.type) &&
    TYPES.includes(q.type) &&
    Array.isArray(q.choices) &&
    q.choices.every((c) => isRecord(c) && str(c.id) && str(c.text)) &&
    Array.isArray(q.correctIds) &&
    Array.isArray(q.acceptedAnswers)
  );
}

function validProgress(p: unknown): boolean {
  return (
    isRecord(p) &&
    str(p.questionId) &&
    num(p.correct) &&
    num(p.wrong) &&
    num(p.streak) &&
    num(p.answered) &&
    Number.isInteger(p.box) &&
    (p.box as number) >= 0 &&
    (p.box as number) <= 5 &&
    (p.dueDate === null || (str(p.dueDate) && DATE_RE.test(p.dueDate))) &&
    typeof p.flagged === 'boolean' &&
    str(p.note)
  );
}

function validAttempt(a: unknown): boolean {
  return (
    isRecord(a) &&
    str(a.id) &&
    Array.isArray(a.items) &&
    a.items.every((it) => isRecord(it) && typeof it.correct === 'boolean') &&
    num(a.score) &&
    num(a.total) &&
    num(a.startedAt)
  );
}

export function parseBackup(json: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new BackupError('File không phải JSON hợp lệ');
  }
  if (!isRecord(data) || data.format !== BACKUP_FORMAT) {
    throw new BackupError('File không phải bản sao lưu của ứng dụng này');
  }
  if (typeof data.version !== 'number') {
    throw new BackupError('Bản sao lưu thiếu số phiên bản');
  }
  if (data.version > BACKUP_VERSION) {
    throw new BackupError(
      'Bản sao lưu được tạo bởi phiên bản mới hơn, hãy cập nhật ứng dụng trước khi khôi phục',
    );
  }
  for (const key of ['questions', 'progress', 'attempts'] as const) {
    if (!Array.isArray(data[key])) {
      throw new BackupError(`Bản sao lưu thiếu dữ liệu "${key}"`);
    }
  }
  if (!(data.questions as unknown[]).every(validQuestion)) {
    throw new BackupError('Dữ liệu câu hỏi trong bản sao lưu bị hỏng');
  }
  // avgMs có thể thành null khi NaN bị JSON hoá; coi như 0 thay vì từ chối.
  for (const p of data.progress as unknown[]) {
    if (isRecord(p) && !num(p.avgMs)) p.avgMs = 0;
  }
  if (!(data.progress as unknown[]).every(validProgress)) {
    throw new BackupError('Dữ liệu tiến độ trong bản sao lưu bị hỏng');
  }
  if (!(data.attempts as unknown[]).every(validAttempt)) {
    throw new BackupError('Dữ liệu lịch sử làm bài trong bản sao lưu bị hỏng');
  }
  if (isRecord(data.settings) && 'showCat' in data.settings && typeof data.settings.showCat !== 'boolean') {
    throw new BackupError('Cài đặt "Hiện mèo" trong bản sao lưu không hợp lệ');
  }
  if (isRecord(data.settings) && 'showDecor' in data.settings && typeof data.settings.showDecor !== 'boolean') {
    throw new BackupError('Cài đặt "Hình trang trí" trong bản sao lưu không hợp lệ');
  }
  if (isRecord(data.settings) && 'showFx' in data.settings && typeof data.settings.showFx !== 'boolean') {
    throw new BackupError('Cài đặt "Hiệu ứng động" trong bản sao lưu không hợp lệ');
  }
  return {
    format: BACKUP_FORMAT,
    version: data.version,
    exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : 0,
    questions: data.questions as Question[],
    progress: data.progress as ProgressRecord[],
    attempts: data.attempts as AttemptRecord[],
    settings: isRecord(data.settings) ? (data.settings as unknown as SettingsRecord) : null,
  };
}

export function summarizeBackup(b: BackupFile): {
  questions: number;
  progress: number;
  attempts: number;
} {
  return {
    questions: b.questions.length,
    progress: b.progress.length,
    attempts: b.attempts.length,
  };
}

/**
 * Thay thế toàn bộ dữ liệu bằng bản sao lưu, trong một giao dịch duy nhất.
 * Bỏ tiến độ mồ côi và tạo tiến độ ban đầu cho câu hỏi chưa có.
 */
export async function importBackup(
  db: QuizDB,
  backup: BackupFile,
  today: string = todayString(),
): Promise<void> {
  const ids = new Set<string>();
  for (const q of backup.questions) {
    if (!str(q.id) || ids.has(q.id)) {
      throw new BackupError('Bản sao lưu có câu hỏi thiếu hoặc trùng id');
    }
    ids.add(q.id);
  }
  const progress = new Map<string, ProgressRecord>();
  for (const p of backup.progress) {
    if (!str(p.questionId)) throw new BackupError('Bản sao lưu có tiến độ thiếu questionId');
    if (ids.has(p.questionId)) progress.set(p.questionId, p);
  }
  for (const id of ids) {
    if (!progress.has(id)) progress.set(id, initialProgress(id, null, today));
  }
  await db.transaction('rw', db.questions, db.progress, db.attempts, db.settings, async () => {
    await Promise.all([
      db.questions.clear(),
      db.progress.clear(),
      db.attempts.clear(),
      db.settings.clear(),
    ]);
    await db.questions.bulkAdd(backup.questions);
    await db.progress.bulkAdd([...progress.values()]);
    await db.attempts.bulkAdd(backup.attempts);
    if (backup.settings) await db.settings.put({ ...backup.settings, key: 'main' });
  });
}
