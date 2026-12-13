import type { ImportItem, PreviousResult, Question } from '../domain/types';
import raw from './docQuestions.json';

type DocRow = Question & { previousResult: PreviousResult };

export const DOC_TITLE = 'Câu hỏi từ trích đoạn tài liệu PDF – Kinh tế chính trị Mác – Lênin';

/** Phạm vi thật của các file PDF nguồn (không phải giáo trình đầy đủ). */
export const DOC_SCOPE_NOTE =
  'Soạn từ các trích đoạn PDF, chưa phủ hết giáo trình (đặc biệt Chương 2, 3, 4). Phần còn thiếu hãy ôn bằng Bộ 2 (slide).';

/** Bộ câu hỏi soạn từ 6 tài liệu PDF chương (id cố định doc-ktct-NNN). */
export function docItems(): ImportItem[] {
  return (raw as DocRow[]).map(({ previousResult, ...question }) => ({ question, previousResult }));
}

/** Chỉ giữ câu chưa có trong thư viện (theo fingerprint hoặc id). */
export function newDocItems(existingFingerprints: Set<string>, existingIds: Set<string>): ImportItem[] {
  return docItems().filter(
    (i) => !existingFingerprints.has(i.question.fingerprint) && !existingIds.has(i.question.id),
  );
}
