import { useCallback, useEffect, useRef, useState } from 'react';
import { filterByDecks, type Deck } from '../../domain/decks';
import { DeckPicker } from '../shared/DeckPicker';
import { useAppData } from '../../app/AppData';
import { hrefFor, navigate } from '../../app/route';
import { newId } from '../../domain/ids';
import { buildExamQueue, formatClock, formatScore10, newExamInfo, remainingMs } from '../../domain/session';
import type { AttemptRecord } from '../../domain/types';
import { deleteAttempt, listAttempts, saveAttempt } from '../../storage/repo';
import { Button, Card, Chip } from '../../ui/Clay';
import { Dialog } from '../../ui/Dialog';
import { DecorSticker } from '../../ui/DecorSticker';
import { EmptyState } from '../../ui/EmptyState';
import { useNow } from '../../ui/useNow';

const COUNTS: Array<number | null> = [10, 20, 40, null];
const MINUTES = [15, 30, 45, 60, 90];

export function ExamScreen() {
  const { db, questions, loading } = useAppData();
  const [attempts, setAttempts] = useState<AttemptRecord[] | null>(null);
  const [count, setCount] = useState<number | null>(20);
  const [minutes, setMinutes] = useState(30);
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'one' | 'stale' | null>(null);
  const starting = useRef(false);
  const mounted = useRef(true);
  const now = useNow(1000);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(() => {
    if (mounted.current) setLoadError(null);
    return listAttempts(db)
      .then((list) => {
        if (mounted.current) setAttempts(list);
      })
      .catch(() => {
        if (mounted.current) setLoadError('Không đọc được danh sách bài thi. Hãy thử lại.');
      });
  }, [db]);
  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <p role="status" className="p-6 text-center text-ink-soft">Đang tải…</p>;
  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi"
        body="Chưa có câu hỏi. Vào Tài nguyên để nạp bộ đề."
        action={<Button onClick={() => navigate('/import')}>Tài nguyên</Button>}
      />
    );
  }

  const exams = (attempts ?? []).filter((a) => a.mode === 'exam');
  const inProgress = exams.filter((a) => a.inProgress && a.exam);
  // listAttempts trả về mới nhất trước: làm tiếp bài mới nhất, các bài dở dang cũ hơn là "cũ".
  const resumable = inProgress[0];
  const stale = inProgress.slice(1);
  const finished = exams.filter((a) => !a.inProgress).slice(0, 5);
  const poolSize = filterByDecks(questions, decks).length;
  const total = count === null ? poolSize : Math.min(count, poolSize);

  async function start() {
    if (starting.current) return;
    starting.current = true;
    setError(null);
    const picked = buildExamQueue(questions, total, Math.random, decks);
    const t = Date.now();
    const attempt: AttemptRecord = {
      id: newId(), mode: 'exam', startedAt: t, finishedAt: null, durationMs: 0,
      score: 0, total: picked.length, items: [], inProgress: true,
      exam: newExamInfo(picked.map((q) => q.id), minutes, t),
    };
    try {
      await saveAttempt(db, attempt);
      if (!mounted.current) return;
      navigate('/exam/run', { id: attempt.id });
    } catch {
      starting.current = false;
      if (mounted.current) {
        setError('Không tạo được bài thi. Hãy kiểm tra dung lượng lưu trữ của trình duyệt.');
      }
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">Thi thử</h1>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-bad-bg p-3 font-bold">
          <span>{loadError}</span>
          <Button size="sm" variant="soft" onClick={() => void load()}>Thử lại</Button>
        </div>
      )}

      {resumable?.exam && (
        <Card className="space-y-3 bg-yellow text-night">
          <h2 className="text-lg font-black">Bạn có một bài thi đang làm dở</h2>
          <p className="font-bold">
            {remainingMs(resumable.exam.deadline, now) > 0
              ? `Còn ${formatClock(remainingMs(resumable.exam.deadline, now))}`
              : 'Đã hết giờ, bấm để nộp bài'}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" onClick={() => navigate('/exam/run', { id: resumable.id })}>
              Làm tiếp
            </Button>
            <Button variant="soft" onClick={() => setConfirm('one')}>Bỏ bài này</Button>
            {stale.length > 0 && (
              <Button variant="soft" onClick={() => setConfirm('stale')}>Bỏ {stale.length} bài dở dang cũ</Button>
            )}
          </div>
        </Card>
      )}

      <Card className="space-y-4">
        <DecorSticker />
        <DeckPicker questions={questions} selected={decks} onChange={setDecks} />
        <div role="group" aria-label="Số câu" className="space-y-2">
          <h2 className="text-sm font-extrabold text-ink-soft">Số câu</h2>
          <div className="flex flex-wrap gap-2">
            {COUNTS.map((c) => (
              <Chip key={String(c)} selected={count === c} onClick={() => setCount(c)}>
                {c === null ? `Tất cả (${poolSize})` : c}
              </Chip>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Thời gian" className="space-y-2">
          <h2 className="text-sm font-extrabold text-ink-soft">Thời gian (phút)</h2>
          <div className="flex flex-wrap gap-2">
            {MINUTES.map((m) => (
              <Chip key={m} selected={minutes === m} onClick={() => setMinutes(m)}>
                {m}
              </Chip>
            ))}
          </div>
        </div>
        {resumable && <p className="text-sm font-bold text-ink-soft">Hãy làm tiếp hoặc bỏ bài đang dở trước khi tạo bài mới.</p>}
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <Button size="lg" className="w-full" disabled={!!resumable || attempts === null || total === 0} onClick={() => void start()}>
          Bắt đầu thi ({total} câu · {minutes} phút)
        </Button>
      </Card>

      {finished.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-black">Bài đã làm gần đây</h2>
          <ul className="space-y-2">
            {finished.map((a) => (
              <li key={a.id}>
                <a
                  href={hrefFor('/exam/result', { id: a.id })}
                  className="clay clay-press flex min-h-14 items-center justify-between bg-surface px-4 py-3 font-bold"
                >
                  <span>{new Date(a.startedAt).toLocaleDateString('vi-VN')}</span>
                  <span>{a.score}/{a.total} · {formatScore10(a.score, a.total)} điểm</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Dialog open={confirm !== null} onClose={() => setConfirm(null)} title="Bỏ bài thi đang làm dở?" art="sad">
        <p className="font-bold">
          {confirm === 'stale'
            ? `${stale.length} bài dở dang cũ sẽ bị xoá cùng các đáp án đã chọn.`
            : 'Bài thi và các đáp án đã chọn sẽ bị xoá, không thể khôi phục.'}
        </p>
        <div className="flex gap-3">
          <Button variant="soft" className="flex-1" onClick={() => setConfirm(null)}>Giữ lại</Button>
          <Button
            variant="orange"
            className="flex-1"
            onClick={() => {
              const ids = confirm === 'stale' ? stale.map((a) => a.id) : resumable ? [resumable.id] : [];
              setConfirm(null);
              setError(null);
              void Promise.all(ids.map((x) => deleteAttempt(db, x)))
                .then(() => {
                  if (mounted.current) return load();
                })
                .catch(() => {
                  if (mounted.current) setError('Không xoá được bài thi. Hãy thử lại.');
                });
            }}
          >
            Xoá bài
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
