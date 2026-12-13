import type { ImportItem, PreviousResult, Question } from '../domain/types';
import raw from './expandedQuestions.json';

type SlideRow = Question & { previousResult: PreviousResult };

export const EXPANDED_TITLE = 'Câu hỏi từ slide bài giảng – Kinh tế chính trị Mác – Lênin';

/** Bộ câu hỏi soạn từ 6 slide bài giảng (id cố định ext-ktct-NNN). */
export function expandedItems(): ImportItem[] {
  return (raw as SlideRow[]).map(({ previousResult, ...question }) => ({ question, previousResult }));
}

/** Chỉ giữ câu chưa có trong thư viện (theo fingerprint hoặc id). */
export function newExpandedItems(existingFingerprints: Set<string>, existingIds: Set<string>): ImportItem[] {
  return expandedItems().filter(
    (i) => !existingFingerprints.has(i.question.fingerprint) && !existingIds.has(i.question.id),
  );
}