import type { ImportItem, PreviousResult, Question } from '../domain/types';
import raw from './seedQuestions.json';

type SeedRow = Question & { previousResult: PreviousResult };

export const SEED_TITLE = 'Kinh tế chính trị Mác – Lênin';

/** Bộ câu hỏi dựng sẵn (id cố định, nên nạp lại không tạo bản sao). */
export function seedItems(): ImportItem[] {
  return (raw as SeedRow[]).map(({ previousResult, ...question }) => ({ question, previousResult }));
}

/** Chỉ giữ câu chưa có trong thư viện (theo fingerprint hoặc id). */
export function newSeedItems(existingFingerprints: Set<string>, existingIds: Set<string>): ImportItem[] {
  return seedItems().filter(
    (i) => !existingFingerprints.has(i.question.fingerprint) && !existingIds.has(i.question.id),
  );
}
