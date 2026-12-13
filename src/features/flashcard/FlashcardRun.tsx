import { useEffect, useRef, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { todayString } from '../../domain/dates';
import { newId } from '../../domain/ids';
import type { FlashcardRating } from '../../domain/leitner';
import { buildFlashcardQueue, correctAnswerTexts } from '../../domain/session';
import type { AttemptRecord, Question } from '../../domain/types';
import { recordFlashcard, saveAttempt } from '../../storage/repo';
import { Button, Card, ProgressBar } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { Icon } from '../../ui/Icon';
import { Mascot } from '../../ui/Mascot';
import { scrollToTop } from '../../ui/scroll';
import { letterOf } from '../shared/QuestionView';
import { useQuestionKeys } from '../shared/useQuestionKeys';
import { flashConfigFromParams } from './config';

const RATINGS: Array<{ rating: FlashcardRating; label: string; variant: 'red' | 'yellow' | 'green' }> = [
  { rating: 'forget', label: 'Quên', variant: 'red' },
  { rating: 'vague', label: 'Mơ hồ', variant: 'yellow' },
  { rating: 'remember', label: 'Nhớ', variant: 'green' },
];

export function FlashcardRun({ params, recordProgress = true }: { params: URLSearchParams; recordProgress?: boolean }) {
  const { loading } = useAppData();
  if (loading) return <p role="status" className="p-6 text-center text-ink-soft">Đang tải…</p>;
  return <FlashcardRunLoaded params={params} recordProgress={recordProgress} />;
}

function FlashcardRunLoaded({ params, recordProgress = true }: { params: URLSearchParams; recordProgress?: boolean }) {
  const { questions, progress, today } = useAppData();
  // Hàng đợi chỉ dựng một lần để refresh() sau mỗi thẻ không làm xáo lại.
  const [cards, setCards] = useState<Question[]>(() => {
    const cfg = flashConfigFromParams(params);
    return buildFlashcardQueue(questions, progress, today, cfg.scope, cfg.count, Math.random, cfg.decks ?? null);
  });
  const [runKey, setRunKey] = useState(0);
  if (cards.length === 0) {
    return (
      <EmptyState
        title="Không có thẻ nào"
        body="Hãy chọn nguồn thẻ khác."
        action={<Button onClick={() => navigate('/flashcard')}>Quay lại</Button>}
      />
    );
  }
  return (
    <FlashRunner
      key={runKey}
      cards={cards}
      recordProgress={recordProgress && runKey === 0}
      onExit={() => navigate('/flashcard')}
      onRetry={(forgot) => {
        setCards(forgot);
        setRunKey((k) => k + 1);
      }}
    />
  );
}

interface Result {
  questionId: string;
  rating: FlashcardRating;
  ms: number;
}

function FlashRunner({
  cards,
  onExit,
  onRetry,
  recordProgress = true,
}: {
  cards: Question[];
  onExit: () => void;
  onRetry: (forgot: Question[]) => void;
  recordProgress?: boolean;
}) {
  const { db, refresh } = useAppData();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attemptId] = useState(() => newId());
  const [startedAt] = useState(() => Date.now());
  const cardStart = useRef(Date.now());
  const backRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(true);
  /** Chỉ số thẻ đã chấm gần nhất: chặn bấm đúp / phím lặp ghi hai lần. */
  const ratedIndex = useRef(-1);
  const resultsRef = useRef<Result[]>([]);
  /** Sau khi chấm, bỏ qua thao tác lật trong thời gian ngắn (chống bấm đúp lật nhầm thẻ kế). */
  const flipBlockedUntil = useRef(0);
  const summaryRef = useRef<HTMLHeadingElement>(null);
  const writes = useRef<Array<Promise<unknown>>>([]);
  const q = cards[index];

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    cardStart.current = Date.now();
    scrollToTop();
  }, [index]);
  useEffect(() => {
    if (finished) summaryRef.current?.focus();
  }, [finished]);

  function flip() {
    if (Date.now() < flipBlockedUntil.current) return;
    setFlipped(true);
  }
  useEffect(() => {
    if (flipped) backRef.current?.focus();
  }, [flipped]);
  useEffect(() => () => void refresh(), [refresh]);

  function finish(all: Result[]) {
    // Thời điểm kết thúc được chốt một lần ở đây, không phụ thuộc lần render sau.
    const t = Date.now();
    const attempt: AttemptRecord = {
      id: attemptId,
      mode: 'flashcard',
      startedAt,
      finishedAt: t,
      durationMs: t - startedAt,
      score: all.filter((r) => r.rating === 'remember').length,
      total: all.length,
      items: all.map((r) => ({
        questionId: r.questionId,
        answer: r.rating,
        correct: r.rating === 'remember',
        ms: r.ms,
      })),
      inProgress: false,
    };
    // Đợi ghi tiến độ từng thẻ xong rồi mới lưu lượt học, để mọi thứ nhất quán.
    void Promise.allSettled(writes.current)
      .then(() => saveAttempt(db, attempt))
      .then(() => refresh())
      .catch(() => {
        if (mounted.current) setError('Không lưu được lượt học, nhưng kết quả từng thẻ đã được ghi.');
      });
  }

  function rate(rating: FlashcardRating) {
    if (!q || !flipped || ratedIndex.current >= index) return;
    ratedIndex.current = index;
    flipBlockedUntil.current = Date.now() + 350;
    const result: Result = { questionId: q.id, rating, ms: Date.now() - cardStart.current };
    const all = [...resultsRef.current, result];
    resultsRef.current = all;
    setResults(all);
    if (recordProgress) {
      writes.current.push(
        recordFlashcard(db, q.id, rating, todayString(), Date.now()).catch(() => {
          if (mounted.current) setError('Không ghi được kết quả thẻ này.');
        }),
      );
    }
    if (index + 1 >= cards.length) {
      setFinished(true);
      if (recordProgress) finish(all);
    } else {
      setIndex(index + 1);
      setFlipped(false);
    }
  }

  useQuestionKeys({
    enabled: !finished && !!q,
    canPick: flipped,
    digitsOnly: true,
    choiceCount: RATINGS.length,
    onPick: (i) => RATINGS[i] && rate(RATINGS[i].rating),
    onSpace: flip,
  });

  if (finished) {
    const count = (r: FlashcardRating) => results.filter((x) => x.rating === r).length;
    const forgot = results
      .filter((x) => x.rating === 'forget')
      .map((x) => cards.find((c) => c.id === x.questionId))
      .filter((c): c is Question => !!c);
    return (
      <div className="space-y-4">
        <Card className="space-y-2 text-center">
          <h1 ref={summaryRef} tabIndex={-1} className="text-lg font-extrabold text-ink-soft focus:outline-none">Flashcard · Hoàn thành</h1>
          <p className="text-3xl font-black text-primary">Đã xem {results.length} thẻ</p>
          <p className="font-bold">Nhớ {count('remember')} · Mơ hồ {count('vague')} · Quên {count('forget')}</p>
          <Mascot
            state={forgot.length === 0 ? 'goal' : 'greet'}
            size="sm"
            message={
              forgot.length === 0
                ? 'Không quên thẻ nào luôn — trí nhớ đỉnh thật!'
                : `Còn ${forgot.length} thẻ quên thôi, bấm ôn lại một vòng cho thuộc hẳn nhé!`
            }
            className="pt-2 text-left"
          />
        </Card>
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <div className="flex flex-wrap gap-3">
          {forgot.length > 0 && <Button variant="orange" onClick={() => onRetry(forgot)}>Ôn lại thẻ quên</Button>}
          <Button variant="soft" onClick={onExit}>Xong</Button>
        </div>
      </div>
    );
  }
  if (!q) return null;

  return (
    <div className="space-y-4 pb-28">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onExit}
          aria-label="Thoát"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2"
        >
          <Icon name="x" />
        </button>
        <ProgressBar value={index} max={cards.length} label="Tiến độ flashcard" tone="pink" className="flex-1" />
        <span className="text-sm font-extrabold tabular-nums">{index + 1}/{cards.length}</span>
      </div>

      <Card className="min-h-64 space-y-4">
        {!flipped ? (
          <>
            <p className="text-xs font-extrabold uppercase tracking-wide text-primary">Câu hỏi</p>
            <h1 className="whitespace-pre-line text-xl font-extrabold leading-snug">{q.text}</h1>
            {q.choices.length > 0 && (
              <ul className="space-y-2">
                {q.choices.map((c, i) => (
                  <li key={c.id} className="flex gap-3 rounded-2xl bg-surface-2 px-4 py-2 font-bold">
                    <span aria-hidden="true" className="font-black text-primary">{letterOf(i)}</span>
                    {c.text}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <div className="anim-flip space-y-3">
            <h2 ref={backRef} tabIndex={-1} className="text-xs font-extrabold uppercase tracking-wide text-primary focus:outline-none">
              Đáp án
            </h2>
            <ul className="space-y-2">
              {correctAnswerTexts(q).map((t, i) => (
                <li key={`${i}-${t}`} className="rounded-2xl bg-ok-bg px-4 py-3 text-lg font-extrabold">{t}</li>
              ))}
            </ul>
            {q.explanation.trim() !== '' && (
              <p className="flex gap-3 rounded-2xl bg-surface-2 p-3 font-semibold">
                <Icon name="bulb" className="mt-0.5 text-orange" />
                <span className="whitespace-pre-line">{q.explanation}</span>
              </p>
            )}
          </div>
        )}
      </Card>
      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-xl gap-2 bg-bg/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:max-w-3xl">
        {!flipped ? (
          <Button size="lg" variant="pink" className="w-full" onClick={flip}>
            <Icon name="flip" /> Lật thẻ (Space)
          </Button>
        ) : (
          RATINGS.map((r, i) => (
            <Button key={r.rating} size="lg" variant={r.variant} className="flex-1" aria-keyshortcuts={String(i + 1)} onClick={() => rate(r.rating)}>
              {r.label}
            </Button>
          ))
        )}
      </div>
    </div>
  );
}
