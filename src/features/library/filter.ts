import { statusOf } from '../../domain/leitner';
import { normalizeLoose } from '../../domain/normalize';
import type { ProgressRecord, Question } from '../../domain/types';

/** Hạ chữ thường, bỏ dấu câu và dấu tiếng Việt để tìm không cần gõ dấu. */
export function foldVi(s: string): string {
  return normalizeLoose(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}

export interface LibraryFilter {
  query: string;
  type: Question['type'] | 'all';
  status: 'all' | 'new' | 'learning' | 'mastered';
  flaggedOnly: boolean;
  wrongOnly: boolean;
}

export const DEFAULT_FILTER: LibraryFilter = {
  query: '',
  type: 'all',
  status: 'all',
  flaggedOnly: false,
  wrongOnly: false,
};

export function filterLibrary(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  f: LibraryFilter,
): Question[] {
  const needle = foldVi(f.query);
  return questions.filter((q) => {
    const p = progress.get(q.id);
    if (f.type !== 'all' && q.type !== f.type) return false;
    if (f.status !== 'all' && statusOf(p?.box ?? 0) !== f.status) return false;
    if (f.flaggedOnly && !p?.flagged) return false;
    if (f.wrongOnly && !(p && p.wrong > 0)) return false;
    if (needle === '') return true;
    const hay = foldVi(
      [q.text, ...q.choices.map((c) => c.text), ...q.acceptedAnswers, q.explanation].join(' '),
    );
    return hay.includes(needle);
  });
}
