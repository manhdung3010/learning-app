import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { buildPracticeQueue, practiceConfigFromParams } from '../../domain/session';
import type { Question } from '../../domain/types';
import { Button } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { QuizRunner } from '../run/QuizRunner';

export function PracticeRun({ params }: { params: URLSearchParams }) {
  const { questions, progress } = useAppData();
  // Hàng đợi chỉ dựng một lần để refresh() sau mỗi câu không làm xáo lại.
  const [queue, setQueue] = useState<Question[]>(() =>
    buildPracticeQueue(questions, progress, practiceConfigFromParams(params)),
  );
  const [runKey, setRunKey] = useState(0);

  if (queue.length === 0) {
    return (
      <EmptyState
        title="Không có câu nào khớp"
        body="Hãy chọn nguồn khác trong màn Luyện tập."
        action={<Button onClick={() => navigate('/practice')}>Quay lại</Button>}
      />
    );
  }
  return (
    <QuizRunner
      key={runKey}
      questions={queue}
      mode="practice"
      title="Luyện tập"
      recordProgress={runKey === 0}
      onExit={() => navigate('/practice')}
      onRetryWrong={(wrong) => {
        setQueue(wrong);
        setRunKey((k) => k + 1);
      }}
    />
  );
}
