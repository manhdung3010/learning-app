import { useState } from 'react';
import { filterByDecks, type Deck } from '../../domain/decks';
import { DeckPicker } from '../shared/DeckPicker';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { buildFlashcardQueue, countBySource, type FlashScope } from '../../domain/session';
import { Button, Card, Chip } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { flashConfigToParams } from './config';
import { DecorSticker } from '../../ui/DecorSticker';

const SCOPES: Array<{ scope: FlashScope; label: string }> = [
  { scope: 'due', label: 'Đến hạn ôn' },
  { scope: 'new', label: 'Chưa học' },
  { scope: 'all', label: 'Tất cả' },
];
const COUNTS: Array<{ label: string; value: number | null }> = [
  { label: '10', value: 10 },
  { label: '20', value: 20 },
  { label: 'Tất cả', value: null },
];

export function FlashcardScreen() {
  const { questions, progress, today } = useAppData();
  const [picked, setScope] = useState<FlashScope | null>(null);
  const [count, setCount] = useState<number | null>(20);
  const [decks, setDecks] = useState<Deck[] | null>(null);

  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi"
        action={<Button onClick={() => navigate('/import')}>Tài nguyên</Button>}
      />
    );
  }
  const scoped = filterByDecks(questions, decks);
  const sizes: Record<FlashScope, number> = {
    due: buildFlashcardQueue(scoped, progress, today, 'due', null).length,
    new: countBySource(scoped, progress).unseen,
    all: scoped.length,
  };
  // Mặc định: 'Đến hạn' nếu có thẻ, nếu không thì nguồn đầu tiên còn thẻ.
  const scope: FlashScope = picked ?? SCOPES.find((s) => sizes[s.scope] > 0)?.scope ?? 'due';
  const available = count === null ? sizes[scope] : Math.min(count, sizes[scope]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Flashcard</h1>
      <Card className="space-y-4">
        <DecorSticker />
        <DeckPicker questions={questions} selected={decks} onChange={setDecks} />
        <div role="group" aria-label="Nguồn thẻ" className="flex flex-wrap gap-2">
          {SCOPES.map((s) => (
            <Chip key={s.scope} selected={scope === s.scope} disabled={sizes[s.scope] === 0} onClick={() => setScope(s.scope)}>
              {s.label} ({sizes[s.scope]})
            </Chip>
          ))}
        </div>
        <div role="group" aria-label="Số thẻ" className="flex flex-wrap gap-2">
          {COUNTS.map((c) => (
            <Chip key={c.label} selected={count === c.value} onClick={() => setCount(c.value)}>{c.label}</Chip>
          ))}
        </div>
        <Button
          size="lg"
          variant="pink"
          className="w-full"
          disabled={available === 0}
          onClick={() => navigate('/flashcard/run', flashConfigToParams({ scope, count, decks }))}
        >
          Bắt đầu ({available} thẻ)
        </Button>
      </Card>
    </div>
  );
}
