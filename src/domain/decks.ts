import type { Question } from './types';

/** Bộ đề: nhận ra từ tiền tố id nên không cần đổi dữ liệu đã lưu. */
export type Deck = 'seed' | 'slide' | 'doc' | 'other';

export const DECKS: Deck[] = ['seed', 'slide', 'doc', 'other'];

export const DECK_LABEL: Record<Deck, string> = {
  seed: 'Đề cũ',
  slide: 'Từ slide',
  doc: 'Từ PDF',
  other: 'Khác',
};

export function deckOf(questionId: string): Deck {
  if (questionId.startsWith('seed-')) return 'seed';
  if (questionId.startsWith('ext-')) return 'slide';
  if (questionId.startsWith('doc-')) return 'doc';
  return 'other';
}

export function countByDeck(questions: readonly Question[]): Record<Deck, number> {
  const out: Record<Deck, number> = { seed: 0, slide: 0, doc: 0, other: 0 };
  for (const q of questions) out[deckOf(q.id)]++;
  return out;
}

/** Các bộ đang có câu hỏi, theo thứ tự cố định. */
export function availableDecks(questions: readonly Question[]): Deck[] {
  const c = countByDeck(questions);
  return DECKS.filter((d) => c[d] > 0);
}

/** null hoặc rỗng = không lọc (trộn tất cả). */
export function filterByDecks<T extends Question>(questions: readonly T[], decks: readonly Deck[] | null | undefined): T[] {
  if (!decks || decks.length === 0) return [...questions];
  const set = new Set(decks);
  return questions.filter((q) => set.has(deckOf(q.id)));
}

/** Chọn đủ mọi bộ đang có thì coi như không lọc (null). */
export function normalizeDecks(selected: readonly Deck[], available: readonly Deck[]): Deck[] | null {
  const picked = available.filter((d) => selected.includes(d));
  return picked.length === 0 || picked.length === available.length ? null : picked;
}

export function decksToParam(decks: readonly Deck[] | null | undefined): string | null {
  return decks && decks.length > 0 ? decks.join(',') : null;
}

export function decksFromParam(value: string | null): Deck[] | null {
  if (!value) return null;
  const picked = value.split(',').filter((d): d is Deck => (DECKS as string[]).includes(d));
  return picked.length === 0 ? null : picked;
}
