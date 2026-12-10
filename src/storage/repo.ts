import type { FlashcardRating } from '../domain/leitner';
import {
  applyAnswer,
  applyFlashcard,
  initialProgress,
  nextStreak,
} from '../domain/progress';
import {
  DEFAULT_SETTINGS,
  type AttemptRecord,
  type ImportItem,
  type ProgressRecord,
  type Question,
  type SettingsRecord,
} from '../domain/types';
import type { QuizDB } from './db';

export async function addQuestions(
  db: QuizDB,
  items: ImportItem[],
  today: string,
): Promise<number> {
  await db.transaction('rw', db.questions, db.progress, async () => {
    await db.questions.bulkPut(items.map((i) => i.question));
    const existing = await db.progress.bulkGet(items.map((i) => i.question.id));
    await db.progress.bulkAdd(
      items
        .filter((_, idx) => !existing[idx])
        .map((i) => initialProgress(i.question.id, i.previousResult, today)),
    );
  });
  return items.length;
}

export function listQuestions(db: QuizDB): Promise<Question[]> {
  return db.questions.toArray();
}

export async function getFingerprints(db: QuizDB): Promise<Set<string>> {
  return new Set(await db.questions.orderBy('fingerprint').keys() as string[]);
}

export async function getProgressMap(db: QuizDB): Promise<Map<string, ProgressRecord>> {
  const all = await db.progress.toArray();
  return new Map(all.map((p) => [p.questionId, p]));
}

export async function getSettings(db: QuizDB): Promise<SettingsRecord> {
  return (await db.settings.get('main')) ?? { ...DEFAULT_SETTINGS };
}

export async function updateSettings(
  db: QuizDB,
  patch: Partial<SettingsRecord>,
): Promise<SettingsRecord> {
  const next: SettingsRecord = { ...(await getSettings(db)), ...patch, key: 'main' };
  await db.settings.put(next);
  return next;
}

async function touchStudyDay(db: QuizDB, today: string): Promise<void> {
  const s = await getSettings(db);
  await db.settings.put({
    ...s,
    streak: nextStreak(s.lastStudyDate, s.streak, today),
    lastStudyDate: today,
  });
}

export function recordAnswer(
  db: QuizDB,
  questionId: string,
  correct: boolean,
  ms: number,
  today: string,
  now: number,
): Promise<ProgressRecord> {
  return db.transaction('rw', db.progress, db.settings, async () => {
    const p = await db.progress.get(questionId);
    if (!p) throw new Error(`Không tìm thấy tiến độ của câu ${questionId}`);
    const next = applyAnswer(p, correct, ms, today, now);
    await db.progress.put(next);
    await touchStudyDay(db, today);
    return next;
  });
}

export function recordFlashcard(
  db: QuizDB,
  questionId: string,
  rating: FlashcardRating,
  today: string,
  now: number,
): Promise<ProgressRecord> {
  return db.transaction('rw', db.progress, db.settings, async () => {
    const p = await db.progress.get(questionId);
    if (!p) throw new Error(`Không tìm thấy tiến độ của câu ${questionId}`);
    const next = applyFlashcard(p, rating, today, now);
    await db.progress.put(next);
    await touchStudyDay(db, today);
    return next;
  });
}

export async function listDueIds(db: QuizDB, today: string): Promise<string[]> {
  const due = await db.progress.where('dueDate').belowOrEqual(today).toArray();
  return due.map((p) => p.questionId);
}

async function patchProgress(
  db: QuizDB,
  questionId: string,
  patch: Partial<ProgressRecord>,
): Promise<void> {
  const updated = await db.progress.update(questionId, patch);
  if (updated === 0) throw new Error(`Không tìm thấy tiến độ của câu ${questionId}`);
}

export function setFlag(db: QuizDB, questionId: string, flagged: boolean): Promise<void> {
  return patchProgress(db, questionId, { flagged });
}

export function setNote(db: QuizDB, questionId: string, note: string): Promise<void> {
  return patchProgress(db, questionId, { note });
}

export async function saveAttempt(db: QuizDB, attempt: AttemptRecord): Promise<void> {
  await db.attempts.put(attempt);
}

export function listAttempts(db: QuizDB): Promise<AttemptRecord[]> {
  return db.attempts.orderBy('startedAt').reverse().toArray();
}
