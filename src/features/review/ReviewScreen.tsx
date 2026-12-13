import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { countMastered, formatDateVi, nextDueDate } from '../../domain/format';
import { buildReviewQueue } from '../../domain/session';
import { Button, Card } from '../../ui/Clay';
import { CountUp } from '../../ui/CountUp';
import { EmptyState } from '../../ui/EmptyState';
import { flashConfigToParams } from '../flashcard/config';
import { DecorSticker } from '../../ui/DecorSticker';

export function ReviewScreen() {
  const { questions, progress, today } = useAppData();
  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi"
        body="Chưa có câu hỏi. Vào Tài nguyên để nạp bộ đề."
        action={<Button onClick={() => navigate('/import')}>Tài nguyên</Button>}
      />
    );
  }
  const due = buildReviewQueue(questions, progress, today).length;
  const next = nextDueDate(progress, today);
  const mastered = countMastered(progress);

  if (due === 0) {
    return (
      <EmptyState
        title="Hôm nay không còn câu cần ôn"
        body={`${next ? `Câu tiếp theo đến hạn vào ${formatDateVi(next)}.` : 'Hãy luyện tập để câu hỏi vào lịch ôn.'} Đã thuộc: ${mastered} câu.`}
        action={<Button variant="orange" onClick={() => navigate('/practice')}>Luyện tập thêm</Button>}
      />
    );
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Ôn tập thông minh</h1>
      <Card className="space-y-3 text-center">
        <DecorSticker />
        <p className="text-6xl font-black text-primary"><CountUp value={due} /></p>
        <p className="text-lg font-bold">câu đến hạn ôn hôm nay</p>
        <p className="text-sm text-ink-soft">Đã thuộc: {mastered} câu</p>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <Button variant="orange" size="lg" onClick={() => navigate('/review/run')}>Ôn ngay</Button>
          <Button variant="pink" size="lg" onClick={() => navigate('/flashcard/run', flashConfigToParams({ scope: 'due', count: null }))}>
            Ôn bằng flashcard
          </Button>
        </div>
      </Card>
    </div>
  );
}
