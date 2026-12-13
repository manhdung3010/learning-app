import type { ImportItem, Question } from '../domain/types';
import raw from './expandedQuestions.json';

type ExpandedRow = Question & { previousResult?: null };

export const EXPANDED_TITLE = 'Câu hỏi mở rộng – Kinh tế chính trị Mác – Lênin';

/** Tổng số câu trong bộ mở rộng. */
export const EXPANDED_COUNT = (raw as ExpandedRow[]).length;

/** Toàn bộ câu hỏi mở rộng dạng ImportItem. */
export function expandedItems(): ImportItem[] {
  return (raw as ExpandedRow[]).map(({ previousResult, ...question }) => ({
    question,
    previousResult: previousResult ?? null,
  }));
}

/** Chỉ giữ câu chưa có trong thư viện (theo fingerprint hoặc id). */
export function newExpandedItems(existingFingerprints: Set<string>, existingIds: Set<string>): ImportItem[] {
  return expandedItems().filter(
    (i) => !existingFingerprints.has(i.question.fingerprint) && !existingIds.has(i.question.id),
  );
}
