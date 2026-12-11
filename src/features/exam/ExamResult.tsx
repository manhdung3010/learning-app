import { useEffect, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { formatClock, isAnswered, scoreOutOf10 } from '../../domain/session';
import type { AttemptRecord } from '../../domain/types';
import { getAttempt } from '../../storage/repo';
import { Button, Card, Chip } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { Icon } from '../../ui/Icon';
import { Confetti } from '../../ui/Confetti';
import { CountUp } from '../../ui/CountUp';
import { Mascot } from '../../ui/Mascot';
import { moodForScore } from '../../ui/mascotAssets';
import { FeedbackPanel } from '../shared/FeedbackPanel';
import { QuestionView } from '../shared/QuestionView';

type Filter = 'all' | 'wrong' | 'blank';

export function ExamResult({ id }: { id: string | null }) {
  const { db, questions, loading } = useAppData();
  const [attempt, setAttempt] = useState<AttemptRecord | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    setLoadError(null);
    if (!id) {
      setAttempt(null);
      return;
    }
    setAttempt(undefined);
    let alive = true;
    getAttempt(db, id)
      .then((a) => {
        if (alive) setAttempt(a ?? null);
      })
      .catch(() => {
        if (!alive) return;
        setAttempt(null);
        setLoadError('Không đọc được kết quả bài thi. Hãy kiểm tra bộ nhớ trình duyệt và thử lại.');
      });
    return () => {
      alive = false;
    };
  }, [db, id]);

  if (loadError) {
    return (
      <Card className="mt-6 space-y-3 text-center">
        <h1 className="text-2xl font-black">Không tải được kết quả</h1>
        <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{loadError}</p>
        <div className="flex justify-center pt-1">
          <Button onClick={() => navigate('/exam')}>Về Thi thử</Button>
        </div>
      </Card>
    );
  }
  if (attempt === undefined) return <p role="status" className="p-6 text-center text-ink-soft">Đang tải kết quả…</p>;
  if (attempt === null || attempt.inProgress) {
    return (
      <EmptyState
        title="Chưa có kết quả"
        action={<Button onClick={() => navigate('/exam')}>Về Thi thử</Button>}
      />
    );
  }

  if (loading) return <p role="status" className="p-6 text-center text-ink-soft">Đang tải kết quả…</p>;
  const byId = new Map(questions.map((q) => [q.id, q]));
  const rows = attempt.items.flatMap((it, i) => {
    const q = byId.get(it.questionId);
    return q ? [{ it, i, q, blank: !isAnswered(it.answer) }] : [];
  });
  if (attempt.total === 0 || rows.length === 0) {
    return (
      <EmptyState
        title="Bài thi không còn câu hỏi"
        body="Các câu của bài thi này đã bị xoá khỏi thư viện."
        action={<Button onClick={() => navigate('/exam')}>Về Thi thử</Button>}
      />
    );
  }
  const blankCount = rows.filter((r) => r.blank).length;
  const wrongCount = rows.filter((r) => !r.blank && !r.it.correct).length;
  const shown = rows.filter((r) =>
    filter === 'all' ? true : filter === 'wrong' ? !r.blank && !r.it.correct : r.blank,
  );

  return (
    <div className="space-y-4">
      {moodForScore(attempt.score, attempt.total) === 'goal' && <Confetti />}
      <Card className="space-y-2 text-center">
        <h1 className="text-lg font-extrabold text-ink-soft">Kết quả thi thử</h1>
        <p className="text-6xl font-black text-primary">
          <CountUp value={scoreOutOf10(attempt.score, attempt.total)} decimals={1} />
        </p>
        <p className="font-bold">
          {attempt.score}/{attempt.total} câu đúng · {formatClock(attempt.durationMs)}
        </p>
        <p className="text-sm text-ink-soft">{wrongCount} sai · {blankCount} chưa làm</p>
        <Mascot
          className="pt-2 text-left"
          state={moodForScore(attempt.score, attempt.total)}
        />
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button variant="orange" onClick={() => navigate('/practice/run', { src: 'wrong', order: 'shuffle', n: 'all' })}>
          Luyện câu từng sai
        </Button>
        <Button variant="soft" onClick={() => navigate('/exam')}>Về Thi thử</Button>
      </div>

      <div role="group" aria-label="Lọc câu" className="flex flex-wrap gap-2">
        <Chip selected={filter === 'all'} onClick={() => setFilter('all')}>Tất cả ({rows.length})</Chip>
        <Chip selected={filter === 'wrong'} onClick={() => setFilter('wrong')}>Sai ({wrongCount})</Chip>
        <Chip selected={filter === 'blank'} onClick={() => setFilter('blank')}>Chưa làm ({blankCount})</Chip>
      </div>

      <ul className="space-y-3">
        {shown.map(({ it, i, q, blank }) => (
          <li key={it.questionId}>
            <Card className="space-y-3 p-4">
              <button
                type="button"
                aria-expanded={open === q.id}
                onClick={() => setOpen(open === q.id ? null : q.id)}
                className="flex min-h-11 w-full items-center gap-3 text-left font-bold"
              >
                <span className={`grid size-8 shrink-0 place-items-center rounded-full ${blank ? 'bg-surface-2' : it.correct ? 'bg-green text-on-green' : 'bg-red text-on-red'}`}>
                  {blank ? <span className="text-sm">–</span> : <Icon name={it.correct ? 'check' : 'x'} className="size-4" />}
                </span>
                <span className="sr-only">{blank ? 'Chưa làm' : it.correct ? 'Đúng' : 'Sai'}.</span>
                <span className="flex-1">
                  <span className="text-sm text-ink-soft">Câu {i + 1}</span>
                  <span className="line-clamp-2 block">{q.text}</span>
                </span>
              </button>
              {open === q.id && (
                <div className="space-y-4">
                  <QuestionView
                    question={q}
                    answer={blank ? null : it.answer}
                    revealed
                    disabled
                    instant={false}
                    autoFocusHeading={false}
                    onChange={() => {}}
                    onCommit={() => {}}
                  />
                  <FeedbackPanel
                    question={q}
                    correct={blank ? null : it.correct}
                    note=""
                    showNote={false}
                    onNoteSave={() => {}}
                  />
                </div>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
