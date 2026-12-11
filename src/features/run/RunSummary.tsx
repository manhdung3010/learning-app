import { useEffect, useRef } from 'react';
import { correctAnswerTexts, formatClock, summarizeItems } from '../../domain/session';
import type { AttemptItem, Question } from '../../domain/types';
import { Button, Card } from '../../ui/Clay';

export function RunSummary({
  title,
  items,
  questions,
  durationMs,
  onDone,
  onRetryWrong,
}: {
  title: string;
  items: AttemptItem[];
  questions: Question[];
  durationMs: number;
  onDone: () => void;
  onRetryWrong: (wrong: Question[]) => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  const s = summarizeItems(items);
  const byId = new Map(questions.map((q) => [q.id, q]));
  const wrong = items.filter((i) => !i.correct).map((i) => byId.get(i.questionId)).filter((q): q is Question => !!q);
  const pct = s.total === 0 ? 0 : Math.round((s.correct / s.total) * 100);
  return (
    <div className="space-y-4">
      <Card className="space-y-2 text-center">
        <h1 ref={headingRef} tabIndex={-1} className="text-lg font-extrabold text-ink-soft focus:outline-none">{title} · Kết quả</h1>
        <p className="text-6xl font-black text-primary">{s.correct}/{s.total}</p>
        <p className="font-bold">{pct}% đúng · {formatClock(durationMs)}</p>
      </Card>
      {wrong.length > 0 && (
        <Card className="space-y-3">
          <h2 className="font-black">Câu cần xem lại ({wrong.length})</h2>
          <ul className="space-y-3">
            {wrong.map((q) => (
              <li key={q.id}>
                <p className="line-clamp-2 font-bold">{q.text}</p>
                <p className="text-sm text-ink-soft">Đáp án: {correctAnswerTexts(q).join(' · ')}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="flex flex-wrap gap-3">
        {wrong.length > 0 && (
          <Button variant="orange" onClick={() => onRetryWrong(wrong)}>Luyện lại câu sai</Button>
        )}
        <Button variant="soft" onClick={onDone}>Xong</Button>
      </div>
    </div>
  );
}
