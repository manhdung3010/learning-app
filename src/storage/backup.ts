import type {
  AttemptRecord,
  ProgressRecord,
  Question,
  SettingsRecord,
} from '../domain/types';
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
  const [questions, progress, attempts, settings] = await Promise.all([
    db.questions.toArray(),
    db.progress.toArray(),
    db.attempts.toArray(),
    db.settings.get('main'),
  ]);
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
  const questions = data.questions as unknown[];
  if (!questions.every((q) => isRecord(q) && typeof q.id === 'string' && typeof q.text === 'string')) {
    throw new BackupError('Dữ liệu câu hỏi trong bản sao lưu bị hỏng');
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

/** Thay thế toàn bộ dữ liệu bằng bản sao lưu, trong một giao dịch duy nhất. */
export async function importBackup(db: QuizDB, backup: BackupFile): Promise<void> {
  await db.transaction('rw', db.questions, db.progress, db.attempts, db.settings, async () => {
    await Promise.all([
      db.questions.clear(),
      db.progress.clear(),
      db.attempts.clear(),
      db.settings.clear(),
    ]);
    await db.questions.bulkAdd(backup.questions);
    await db.progress.bulkAdd(backup.progress);
    await db.attempts.bulkAdd(backup.attempts);
    if (backup.settings) await db.settings.put({ ...backup.settings, key: 'main' });
  });
}
