/** Chuẩn hoá để so sánh: NFC, chữ thường, bỏ dấu câu, gộp khoảng trắng. */
export function normalizeLoose(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Khoá nhận diện câu hỏi trùng: nội dung + tập lựa chọn (không phụ thuộc thứ tự). */
export function questionFingerprint(text: string, choiceTexts: string[]): string {
  const choices = choiceTexts.map(normalizeLoose).sort().join('|');
  return `${normalizeLoose(text)}||${choices}`;
}
