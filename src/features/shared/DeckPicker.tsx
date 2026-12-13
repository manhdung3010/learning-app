import { DECK_LABEL, availableDecks, countByDeck, normalizeDecks, type Deck } from '../../domain/decks';
import type { Question } from '../../domain/types';
import { Chip } from '../../ui/Clay';

/**
 * Chọn bộ đề: "Trộn tất cả" (selected = null) hoặc một/nhiều bộ cụ thể.
 * Ẩn đi khi thư viện chỉ có một bộ.
 */
export function DeckPicker({
  questions,
  selected,
  onChange,
}: {
  questions: readonly Question[];
  selected: Deck[] | null;
  onChange: (next: Deck[] | null) => void;
}) {
  const available = availableDecks(questions);
  if (available.length < 2) return null;
  const counts = countByDeck(questions);

  function toggle(d: Deck) {
    // Đang trộn tất cả: bấm một bộ nghĩa là chỉ học riêng bộ đó.
    if (selected === null) {
      onChange([d]);
      return;
    }
    const next = selected.includes(d) ? selected.filter((x) => x !== d) : [...selected, d];
    // Bỏ hết hoặc chọn đủ mọi bộ thì quay về trộn tất cả.
    onChange(normalizeDecks(next, available));
  }

  return (
    <div role="group" aria-label="Bộ đề" className="space-y-2">
      <h2 className="text-sm font-extrabold text-ink-soft">Bộ đề</h2>
      <div className="flex flex-wrap gap-2">
        <Chip selected={selected === null} onClick={() => onChange(null)}>
          Trộn tất cả ({questions.length})
        </Chip>
        {available.map((d) => (
          <Chip key={d} selected={selected !== null && selected.includes(d)} onClick={() => toggle(d)}>
            {DECK_LABEL[d]} ({counts[d]})
          </Chip>
        ))}
      </div>
    </div>
  );
}
