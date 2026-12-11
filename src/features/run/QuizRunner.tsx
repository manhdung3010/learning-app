import { useEffect, useReducer, useRef, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { todayString } from '../../domain/dates';
import { gradeQuestion } from '../../domain/grading';
import { newId } from '../../domain/ids';
import { formatClock } from '../../domain/session';
import type { AttemptRecord, Question, UserAnswer } from '../../domain/types';
import { recordAnswer, saveAttempt, setFlag, setNote } from '../../storage/repo';
import { Button, ProgressBar } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { Mascot } from '../../ui/Mascot';
import { useNow } from '../../ui/useNow';
import { FeedbackBanner, FeedbackPanel } from '../shared/FeedbackPanel';
import { QuestionView } from '../shared/QuestionView';
import { useQuestionKeys } from '../shared/useQuestionKeys';
import { RunSummary } from './RunSummary';
import { initialRunState, runReducer } from './runState';

export function QuizRunner({
  questions,
  mode,
  title,
  onExit,
  onRetryWrong,
  recordProgress = true,
}: {
  questions: Question[];
  mode: 'practice' | 'review';
  title: string;
  onExit: () => void;
  onRetryWrong: (wrong: Question[]) => void;
  recordProgress?: boolean;
}) {
  const { db, progress, refresh } = useAppData();
  const total = questions.length;
  const [state, dispatch] = useReducer(runReducer, undefined, initialRunState);
  const [flags, setFlags] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, progress.get(q.id)?.flagged ?? false])),
  );
  const [notes] = useState<Record<string, string>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, progress.get(q.id)?.note ?? ''])),
  );
  const [error, setError] = useState<string | null>(null);
  const [attemptId] = useState(() => newId());
  const [startedAt] = useState(() => Date.now());
  const questionStart = useRef(Date.now());
  const committedIndex = useRef(-1);
  const finishedAt = useRef<number | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const mounted = useRef(true);
  const writes = useRef<Array<Promise<unknown>>>([]);

  const q = questions[state.index];
  const revealed = state.phase === 'revealed';
  const lastItem = state.items[state.items.length - 1];

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    questionStart.current = Date.now();
  }, [state.index]);

  useEffect(() => {
    if (revealed) nextRef.current?.focus();
  }, [revealed]);

  useEffect(() => () => void refresh(), [refresh]);

  useEffect(() => {
    if (!state.finished) return;
    if (!recordProgress) {
      if (writes.current.length > 0) {
        void Promise.allSettled(writes.current).then(() => refresh());
      }
      return;
    }
    const end = finishedAt.current ?? Date.now();
    const attempt: AttemptRecord = {
      id: attemptId,
      mode,
      startedAt,
      finishedAt: end,
      durationMs: end - startedAt,
      score: state.items.filter((i) => i.correct).length,
      total: state.items.length,
      items: state.items,
      inProgress: false,
    };
    void Promise.allSettled(writes.current)
      .then(() => saveAttempt(db, attempt))
      .then(() => refresh())
      .catch(() => {
        if (mounted.current) setError('Không lưu được lượt làm bài, nhưng tiến độ từng câu đã được ghi.');
      });
  }, [state.finished, state.items, db, mode, refresh, attemptId, startedAt, recordProgress]);

  function commit(answer: UserAnswer) {
    if (!q || revealed || committedIndex.current === state.index) return;
    committedIndex.current = state.index;
    const correct = gradeQuestion(q, answer);
    const ms = Date.now() - questionStart.current;
    dispatch({ type: 'commit', item: { questionId: q.id, answer, correct, ms } });
    if (recordProgress) {
      writes.current.push(
        recordAnswer(db, q.id, correct, ms, todayString(), Date.now()).catch(() => {
          if (mounted.current) setError('Không ghi được kết quả câu này.');
        }),
      );
    }
  }

  function toggleFlag() {
    if (!q) return;
    const next = !flags[q.id];
    setFlags((f) => ({ ...f, [q.id]: next }));
    writes.current.push(
      setFlag(db, q.id, next).catch(() => {
        if (mounted.current) setError('Không lưu được cờ.');
      }),
    );
  }

  function handleNoteSave(qid: string, text: string): Promise<boolean> {
    const p = setNote(db, qid, text)
      .then(() => true)
      .catch(() => {
        if (mounted.current) setError('Không lưu được ghi chú.');
        return false;
      });
    writes.current.push(p);
    return p;
  }

  function pickByIndex(i: number) {
    const c = q?.choices[i];
    if (!q || !c || revealed) return;
    if (q.type === 'multiple') {
      const cur = Array.isArray(state.answer) ? state.answer : [];
      dispatch({ type: 'change', answer: cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id] });
    } else {
      commit([c.id]);
    }
  }

  function enter() {
    if (revealed) dispatch({ type: 'next', total });
    else if (q?.type === 'multiple' && Array.isArray(state.answer) && state.answer.length > 0) commit(state.answer);
    else if (q?.type === 'fill' && typeof state.answer === 'string' && state.answer.trim() !== '') commit(state.answer);
  }

  useQuestionKeys({
    enabled: !state.finished && !!q,
    canPick: !revealed && !!q && q.type !== 'fill',
    choiceCount: q?.choices.length ?? 0,
    onPick: pickByIndex,
    onEnter: enter,
    onFlag: toggleFlag,
  });

  if (state.finished) {
    finishedAt.current ??= Date.now();
    return (
      <RunSummary
        title={title}
        items={state.items}
        questions={questions}
        durationMs={finishedAt.current - startedAt}
        onDone={onExit}
        onRetryWrong={onRetryWrong}
      />
    );
  }
  if (!q) return null;

  const isLast = state.index + 1 >= total;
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
        <ProgressBar value={state.index + (revealed ? 1 : 0)} max={total} label="Tiến độ làm bài" className="flex-1" />
        <span className="text-sm font-extrabold tabular-nums">{state.index + 1}/{total}</span>
        <span className="flex items-center gap-1 text-sm font-extrabold tabular-nums text-ink-soft">
          <Icon name="timer" className="size-4" />
          <RunClock startedAt={startedAt} />
        </span>
        <button
          type="button"
          onClick={toggleFlag}
          aria-pressed={!!flags[q.id]}
          aria-label="Gắn cờ câu này"
          className={`grid size-11 shrink-0 place-items-center rounded-full ${flags[q.id] ? 'bg-yellow text-night' : 'bg-surface-2'}`}
        >
          <Icon name="flag" />
        </button>
      </div>

      <QuestionView
        question={q}
        answer={state.answer}
        revealed={revealed}
        instant
        onChange={(a) => dispatch({ type: 'change', answer: a })}
        onCommit={commit}
      />

      <div role="status">
        {revealed && lastItem && <FeedbackBanner question={q} correct={lastItem.correct} />}
      </div>
      {revealed && lastItem && (
        <Mascot key={`m-${q.id}`} state={lastItem.correct ? 'correct' : 'wrong'} size="sm" />
      )}
      {revealed && lastItem && (
        <FeedbackPanel
          key={q.id}
          question={q}
          correct={null}
          note={notes[q.id] ?? ''}
          onNoteSave={(text) => handleNoteSave(q.id, text)}
        />
      )}
      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}

      {revealed && (
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-xl bg-bg/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:max-w-3xl">
          <Button
            ref={nextRef}
            size="lg"
            className="w-full"
            variant={lastItem?.correct ? 'green' : 'orange'}
            onClick={() => dispatch({ type: 'next', total })}
          >
            {isLast ? 'Xem kết quả' : 'Câu tiếp'}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Đồng hồ tách riêng để chỉ nó render lại mỗi giây. */
function RunClock({ startedAt }: { startedAt: number }) {
  const now = useNow(1000);
  return <>{formatClock(now - startedAt)}</>;
}
