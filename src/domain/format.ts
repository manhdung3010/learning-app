import { statusOf } from './leitner';
import type { ProgressRecord } from './types';

export function formatDateVi(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

export function nextDueDate(progress: Map<string, ProgressRecord>, today: string): string | null {
  let best: string | null = null;
  for (const p of progress.values()) {
    if (p.box >= 1 && p.dueDate && p.dueDate > today && (best === null || p.dueDate < best)) {
      best = p.dueDate;
    }
  }
  return best;
}

export function countMastered(progress: Map<string, ProgressRecord>): number {
  let n = 0;
  for (const p of progress.values()) if (statusOf(p.box) === 'mastered') n++;
  return n;
}
