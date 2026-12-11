import { addDays } from './dates';

export const INTERVAL_DAYS = [1, 3, 7, 14, 30] as const;
export const MAX_BOX = 5;
export const MASTERED_BOX = 4;

export interface Schedule {
  box: number;
  dueDate: string;
}

export type FlashcardRating = 'remember' | 'vague' | 'forget';

function schedule(box: number, today: string): Schedule {
  return { box, dueDate: addDays(today, INTERVAL_DAYS[Math.min(MAX_BOX, Math.max(1, box)) - 1]) };
}

export function nextAfterAnswer(box: number, correct: boolean, today: string): Schedule {
  return schedule(correct ? Math.min(MAX_BOX, box + 1) : 1, today);
}

export function nextAfterFlashcard(
  box: number,
  rating: FlashcardRating,
  today: string,
): Schedule {
  if (rating === 'forget') return schedule(1, today);
  if (rating === 'remember') return schedule(Math.min(MAX_BOX, box + 1), today);
  return schedule(Math.max(1, box), today);
}

export function statusOf(box: number): 'new' | 'learning' | 'mastered' {
  if (box <= 0) return 'new';
  return box >= MASTERED_BOX ? 'mastered' : 'learning';
}

export function isDue(dueDate: string | null, today: string): boolean {
  return dueDate !== null && dueDate <= today;
}
