import { useCallback, useEffect, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { hrefFor, navigate } from '../../app/route';
import { newId } from '../../domain/ids';
import { buildExamQueue, formatClock, formatScore10, newExamInfo, remainingMs } from '../../domain/session';
import type { AttemptRecord } from '../../domain/types';
import { deleteAttempt, listAttempts, saveAttempt } from '../../storage/repo';
import { Button, Card, Chip } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { useNow } from '../../ui/useNow';

const COUNTS: Array<number | null> = [10, 20, 40, null];
const MINUTES = [15, 30, 45, 60, 90];

export function ExamScreen() {
  const { db, questions, loading } = useAppData();
  const [attempts, setAttempts] = useState<AttemptRecord[] | null>(null);
  const [count, setCount] = useState<number | null>(20);
  const [minutes, setMinutes] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(1000);

  const load = useCallback(() => listAttempts(db).then(setAttempts), [db]);
  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <p role="status" className="p-6 text-center text-ink-soft">Đang tải…</p>;
  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi"
        body="Nhập đề trước để làm bài thi thử."
        action={<Button onClick={() => navigate('/import')}>Nhập đề</Button>}
      />
    );
  }

  const exams = (attempts ?? []).filter((a) => a.mode === 'exam');
  const resumable = exams.find((a) => a.inProgress && a.exam);
  const finished = exams.filter((a) => !a.inProgress).slice(0, 5);
  const total = count === null ? questions.length : Math.min(count, questions.length);

  async function start() {
    const picked = buildExamQueue(questions, total);
    const t = Date.now();
    const attempt: AttemptRecord = {
      id: newId(), mode: 'exam', startedAt: t, finishedAt: null, durationMs: 0,
      score: 0, total: picked.length, items: [], inProgress: true,
      exam: newExamInfo(picked.map((q) => q.id), minutes, t),
    };
    try {
      await saveAttempt(db, attempt);
      navigate('/exam/run', { id: attempt.id });
    } catch {
      setError('Không tạo được bài thi. Hãy kiểm tra dung lượng lưu trữ của trình duyệt.');
    }
  }

  async function discard(id: string) {
    await deleteAttempt(db, id);
    await load();
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">Thi thử</h1>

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
            <Button variant="soft" onClick={() => void discard(resumable.id)}>Bỏ bài này</Button>
          </div>
        </Card>
      )}

      <Card className="space-y-4">
        <div role="group" aria-label="Số câu" className="space-y-2">
          <h2 className="text-sm font-extrabold text-ink-soft">Số câu</h2>
          <div className="flex flex-wrap gap-2">
            {COUNTS.map((c) => (
              <Chip key={String(c)} selected={count === c} onClick={() => setCount(c)}>
                {c === null ? `Tất cả (${questions.length})` : c}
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
        <Button size="lg" className="w-full" disabled={!!resumable || attempts === null} onClick={() => void start()}>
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
    </div>
  );
}
