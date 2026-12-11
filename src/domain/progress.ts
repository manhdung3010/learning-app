import { addDays } from './dates';
import {
  INTERVAL_DAYS,
  nextAfterAnswer,
  nextAfterFlashcard,
  type FlashcardRating,
} from './leitner';
import type { PreviousResult, ProgressRecord } from './types';

export function initialProgress(
  questionId: string,
  previous: PreviousResult,
  today: string,
): ProgressRecord {
  const base: ProgressRecord = {
    questionId,
    correct: 0,
    wrong: 0,
    streak: 0,
    box: 0,
    dueDate: null,
    flagged: false,
    note: '',
    avgMs: 0,
    answered: 0,
    lastAnswerAt: null,
  };
  if (previous === 'wrong') return { ...base, wrong: 1, box: 1, dueDate: today };
  if (previous === 'correct') {
    return {
      ...base,
      correct: 1,
      streak: 1,
      box: 1,
      dueDate: addDays(today, INTERVAL_DAYS[0]),
    };
  }
  return base;
}

export function applyAnswer(
  p: ProgressRecord,
  correct: boolean,
  ms: number,
  today: string,
  now: number,
): ProgressRecord {
  const next = nextAfterAnswer(p.box, correct, today);
  const answered = p.answered + 1;
  const safeMs = Number.isFinite(ms) ? ms : 0;
  return {
    ...p,
    correct: p.correct + (correct ? 1 : 0),
    wrong: p.wrong + (correct ? 0 : 1),
    streak: correct ? p.streak + 1 : 0,
    box: next.box,
    dueDate: next.dueDate,
    answered,
    avgMs: Math.round((p.avgMs * p.answered + safeMs) / answered),
    lastAnswerAt: now,
  };
}

export function applyFlashcard(
  p: ProgressRecord,
  rating: FlashcardRating,
  today: string,
  now: number,
): ProgressRecord {
  const next = nextAfterFlashcard(p.box, rating, today);
  return {
    ...p,
    correct: p.correct + (rating === 'remember' ? 1 : 0),
    wrong: p.wrong + (rating === 'forget' ? 1 : 0),
    streak: rating === 'remember' ? p.streak + 1 : rating === 'forget' ? 0 : p.streak,
    box: next.box,
    dueDate: next.dueDate,
    lastAnswerAt: now,
  };
}

export function nextStreak(lastDate: string | null, streak: number, today: string): number {
  if (lastDate === today) return streak;
  if (lastDate !== null && lastDate === addDays(today, -1)) return streak + 1;
  return 1;
}
