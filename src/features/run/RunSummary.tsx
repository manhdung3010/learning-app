import { useEffect, useRef } from 'react';
import { correctAnswerTexts, formatClock } from '../../domain/session';
import { summarizeByQuestion } from '../../domain/studyMode';
import type { AttemptItem, Question } from '../../domain/types';
import { Button, Card } from '../../ui/Clay';
import { Confetti } from '../../ui/Confetti';
import { CountUp } from '../../ui/CountUp';
import { Mascot } from '../../ui/Mascot';
import { DecorSticker } from '../../ui/DecorSticker';

export function RunSummary({
  title,
  items,
  questions,
  durationMs,
  bestStreak,
  repeats = 0,
  onDone,
  onRetryWrong,
}: {
  title: string;
  items: AttemptItem[];
  questions: Question[];
  durationMs: number;
  /** Chuỗi đúng dài nhất (chỉ truyền ở chế độ Chuỗi đúng). */
  bestStreak?: number;
  /** Tổng số lần câu bị đưa lại hàng đợi. */
  repeats?: number;
  onDone: () => void;
  onRetryWrong: (wrong: Question[]) => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  const s = summarizeByQuestion(items);
  const byId = new Map(questions.map((q) => [q.id, q]));
  const wrong = [...new Set(items.filter((i) => !i.correct).map((i) => i.questionId))]
    .map((id) => byId.get(id))
    .filter((q): q is Question => !!q);
  const pct = s.total === 0 ? 0 : Math.round((s.correct / s.total) * 100);
  return (
    <div className="space-y-4">
      {s.total > 0 && pct >= 80 && <Confetti />}
      <Card className="space-y-2 text-center">
        <DecorSticker placement="inside" />
        <h1 ref={headingRef} tabIndex={-1} className="text-lg font-extrabold text-ink-soft focus:outline-none">{title} · Kết quả</h1>
        <p className="text-6xl font-black text-primary"><CountUp value={s.correct} />/{s.total}</p>
        <p className="font-bold"><CountUp value={pct} suffix="%" /> đúng · {formatClock(durationMs)}</p>
        {bestStreak !== undefined && <p className="font-bold text-ink-soft">Chuỗi đúng dài nhất: {bestStreak}</p>}
        {repeats > 0 && <p className="font-bold text-ink-soft">Số lần phải làm lại: {repeats}</p>}
        <Mascot
          state={s.total > 0 && pct >= 80 ? 'goal' : 'greet'}
          size="sm"
          message={
            s.total > 0 && pct >= 80
              ? 'Kết quả ấn tượng quá! Cứ giữ nhịp này là đi thi cực tự tin.'
              : 'Mỗi câu sai vừa rồi là một điểm cộng cho lần thi thật. Thử luyện lại ngay nhé!'
          }
          className="pt-2 text-left"
        />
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
