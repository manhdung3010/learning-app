import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { todayString } from '../../domain/dates';
import { formatClock, isAnswered, remainingMs, scoreExam } from '../../domain/session';
import type { AttemptRecord, ExamInfo, UserAnswer } from '../../domain/types';
import { getAttempt, recordAnswer, saveAttempt } from '../../storage/repo';
import { Button, ProgressBar } from '../../ui/Clay';
import { Dialog } from '../../ui/Dialog';
import { EmptyState } from '../../ui/EmptyState';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';
import { useNow } from '../../ui/useNow';
import { QuestionView } from '../shared/QuestionView';
import { useQuestionKeys } from '../shared/useQuestionKeys';
import { NavGrid } from './NavGrid';

export function ExamRun({ id }: { id: string | null }) {
  const { db, questions, loading, refresh } = useAppData();
  const [attempt, setAttempt] = useState<AttemptRecord | null | undefined>(undefined);
  const [info, setInfo] = useState<ExamInfo | null>(null);
  const [index, setIndex] = useState(0);
  const [navOpen, setNavOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const frozenAt = useRef<number | null>(null);
  const tick = useNow(1000);
  // Sau khi bấm nộp, đồng hồ đứng yên để kết quả hiển thị không đổi.
  const now = frozenAt.current ?? tick;

  useEffect(() => {
    if (!id) {
      setAttempt(null);
      return;
    }
    let alive = true;
    getAttempt(db, id).then((a) => {
      if (!alive) return;
      setAttempt(a ?? null);
      if (a?.exam) setInfo(a.exam);
    });
    return () => {
      alive = false;
    };
  }, [db, id]);

  useEffect(() => {
    if (attempt && !attempt.inProgress) navigate('/exam/result', { id: attempt.id });
  }, [attempt]);

  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const ordered = useMemo(
    () => (info ? info.questionIds.map((qid) => byId.get(qid)).filter((q): q is NonNullable<typeof q> => !!q) : []),
    [info, byId],
  );
  const q = ordered[index];

  function update(next: ExamInfo) {
    if (submitting.current) return;
    setInfo(next);
    if (attempt) {
      saveAttempt(db, { ...attempt, exam: next }).catch(() =>
        setError('Không lưu được bài làm. Hãy kiểm tra dung lượng lưu trữ của trình duyệt.'),
      );
    }
  }

  function setAnswer(qid: string, a: UserAnswer) {
    if (info) update({ ...info, answers: { ...info.answers, [qid]: a } });
  }

  function toggleFlag() {
    if (!info || !q) return;
    const on = info.flagged.includes(q.id);
    update({ ...info, flagged: on ? info.flagged.filter((x) => x !== q.id) : [...info.flagged, q.id] });
  }

  function pickByIndex(i: number) {
    const c = q?.choices[i];
    if (!q || !c || !info) return;
    if (q.type === 'multiple') {
      const cur = Array.isArray(info.answers[q.id]) ? (info.answers[q.id] as string[]) : [];
      setAnswer(q.id, cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id]);
    } else {
      setAnswer(q.id, [c.id]);
    }
  }

  async function submit() {
    if (!attempt || !info || loading || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setConfirmOpen(false);
    setNavOpen(false);
    const finishedAt = Date.now();
    frozenAt.current = finishedAt;
    const duration = Math.min(finishedAt - attempt.startedAt, info.limitMs);
    const { items, correct } = scoreExam(questions, info, duration);
    try {
      await saveAttempt(db, {
        ...attempt, finishedAt, durationMs: duration, score: correct,
        total: items.length, items, inProgress: false, exam: info,
      });
    } catch {
      submitting.current = false;
      frozenAt.current = null;
      setBusy(false);
      setError('Không nộp được bài. Hãy thử lại.');
      return;
    }
    for (const it of items) {
      if (!isAnswered(info.answers[it.questionId])) continue;
      try {
        await recordAnswer(db, it.questionId, it.correct, it.ms, todayString(), finishedAt);
      } catch {
        // Kết quả bài thi đã được lưu; bỏ qua lỗi ghi tiến độ của riêng câu này.
      }
    }
    await refresh();
    navigate('/exam/result', { id: attempt.id });
  }

  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  const expired = !loading && !!info && !!attempt?.inProgress && remainingMs(info.deadline, now) === 0;
  useEffect(() => {
    if (expired) void submitRef.current();
  }, [expired]);

  useQuestionKeys({
    enabled: !!q && !busy && !navOpen && !confirmOpen,
    canPick: !!q && q.type !== 'fill',
    choiceCount: q?.choices.length ?? 0,
    onPick: pickByIndex,
    onFlag: toggleFlag,
  });

  if (attempt === undefined) return <p role="status" className="p-6 text-center text-ink-soft">Đang tải bài thi…</p>;
  if (attempt === null || !attempt.exam) {
    return (
      <EmptyState
        title="Không tìm thấy bài thi"
        action={<Button onClick={() => navigate('/exam')}>Về Thi thử</Button>}
      />
    );
  }
  if (info && !q && !loading) {
    return (
      <EmptyState
        title="Bài thi không còn câu hỏi"
        body="Các câu của bài thi này đã bị xoá khỏi thư viện."
        action={<Button onClick={() => navigate('/exam')}>Về Thi thử</Button>}
      />
    );
  }
  if (!info || !q) {
    return <p role="status" className="p-6 text-center text-ink-soft">Đang tải bài thi…</p>;
  }

  const remaining = remainingMs(info.deadline, now);
  const answeredCount = ordered.filter((x) => isAnswered(info.answers[x.id])).length;
  const unanswered = ordered.length - answeredCount;
  const isLast = index + 1 >= ordered.length;
  const flagged = info.flagged.includes(q.id);

  return (
    <div className="space-y-4 pb-28">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/exam')}
          aria-label="Thoát (bài được lưu để làm tiếp)"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2"
        >
          <Icon name="x" />
        </button>
        <ProgressBar value={answeredCount} max={ordered.length} label="Số câu đã làm" className="flex-1" />
        <span
          role="timer"
          aria-label="Thời gian còn lại"
          className={cx(
            'flex items-center gap-1 text-base font-black tabular-nums',
            remaining < 60_000 ? 'text-red' : 'text-ink',
          )}
        >
          <Icon name="timer" className="size-4" />
          {formatClock(remaining)}
        </span>
        <button
          type="button"
          onClick={toggleFlag}
          aria-pressed={flagged}
          aria-label="Gắn cờ để xem lại"
          className={cx('grid size-11 shrink-0 place-items-center rounded-full', flagged ? 'bg-yellow text-night' : 'bg-surface-2')}
        >
          <Icon name="flag" />
        </button>
      </div>

      <QuestionView
        question={q}
        answer={info.answers[q.id] ?? null}
        revealed={false}
        instant={false}
        disabled={busy}
        onChange={(a) => setAnswer(q.id, a)}
        onCommit={(a) => setAnswer(q.id, a)}
      />

      <div className="hidden md:block">
        <h2 className="mb-2 text-sm font-extrabold text-ink-soft">Danh sách câu</h2>
        <NavGrid ids={ordered.map((x) => x.id)} index={index} answers={info.answers} flagged={info.flagged} onGo={setIndex} />
      </div>
      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-xl items-center gap-2 bg-bg/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:max-w-3xl">
        <Button variant="soft" aria-label="Câu trước" disabled={index === 0 || busy} onClick={() => setIndex(index - 1)}>
          <Icon name="left" />
        </Button>
        <Button variant="soft" className="flex-1 md:hidden" aria-label="Danh sách câu" onClick={() => setNavOpen(true)}>
          <Icon name="grid" className="size-5" /> {index + 1}/{ordered.length}
        </Button>
        <span className="hidden flex-1 text-center font-black md:block">{index + 1}/{ordered.length}</span>
        {isLast ? (
          <Button variant="orange" disabled={busy} onClick={() => setConfirmOpen(true)}>Nộp bài</Button>
        ) : (
          <Button aria-label="Câu sau" disabled={busy} onClick={() => setIndex(index + 1)}>
            <Icon name="right" />
          </Button>
        )}
      </div>

      <Dialog open={navOpen} onClose={() => setNavOpen(false)} title="Danh sách câu">
        <NavGrid
          ids={ordered.map((x) => x.id)}
          index={index}
          answers={info.answers}
          flagged={info.flagged}
          onGo={(i) => {
            setIndex(i);
            setNavOpen(false);
          }}
        />
        <Button variant="orange" className="w-full" onClick={() => { setNavOpen(false); setConfirmOpen(true); }}>
          Nộp bài
        </Button>
      </Dialog>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Nộp bài?">
        <p className="font-bold">
          {unanswered > 0 ? `Còn ${unanswered} câu chưa làm.` : 'Bạn đã làm hết các câu.'}
        </p>
        <div className="flex gap-3">
          <Button variant="soft" className="flex-1" onClick={() => setConfirmOpen(false)}>Làm tiếp</Button>
          <Button variant="orange" className="flex-1" onClick={() => void submit()}>Nộp bài ngay</Button>
        </div>
      </Dialog>
    </div>
  );
}
