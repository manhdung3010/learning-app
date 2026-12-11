// Bản tối giản; Plan 3 thay bằng Dashboard/Welcome.
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { buildReviewQueue } from '../../domain/session';
import { Button, Card } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';

export function HomeScreen() {
  const { questions, progress, today } = useAppData();
  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi nào"
        body="Dán đề từ trang xem lại bài làm trên LMS để bắt đầu."
        action={<Button onClick={() => navigate('/import')}>Nhập đề</Button>}
      />
    );
  }
  const due = buildReviewQueue(questions, progress, today).length;
  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h1 className="text-2xl font-black">Hôm nay</h1>
        <p className="text-lg">
          <strong>{due}</strong> câu đến hạn ôn · <strong>{questions.length}</strong> câu trong thư viện
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="orange" onClick={() => navigate('/review')}>Ôn câu đến hạn</Button>
          <Button variant="blue" onClick={() => navigate('/practice')}>Luyện tập</Button>
        </div>
      </Card>
    </div>
  );
}
