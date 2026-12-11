import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { buildReviewQueue } from '../../domain/session';
import type { Question } from '../../domain/types';
import { Button } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { QuizRunner } from '../run/QuizRunner';

export function ReviewRun() {
  const { loading } = useAppData();
  if (loading) return <p role="status" className="p-6 text-center text-ink-soft">Đang tải…</p>;
  return <ReviewRunLoaded />;
}

function ReviewRunLoaded() {
  const { questions, progress, today } = useAppData();
  // Hàng đợi chỉ dựng một lần để refresh() sau mỗi câu không làm đổi danh sách.
  const [queue, setQueue] = useState<Question[]>(() => buildReviewQueue(questions, progress, today));
  const [runKey, setRunKey] = useState(0);
  if (queue.length === 0) {
    return (
      <EmptyState
        title="Không có câu nào đến hạn"
        action={<Button onClick={() => navigate('/review')}>Quay lại</Button>}
      />
    );
  }
  return (
    <QuizRunner
      key={runKey}
      questions={queue}
      mode="review"
      title="Ôn tập"
      recordProgress={runKey === 0}
      onExit={() => navigate('/review')}
      onRetryWrong={(wrong) => {
        setQueue(wrong);
        setRunKey((k) => k + 1);
      }}
    />
  );
}
