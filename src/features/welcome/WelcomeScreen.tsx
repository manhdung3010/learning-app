import { navigate } from '../../app/route';
import { Button, Card, ProgressBar } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { Mascot } from '../../ui/Mascot';
import { DEMO_COURSE } from './demoData';

export function WelcomeScreen() {
  const masteredPct = Math.round((DEMO_COURSE.mastered / DEMO_COURSE.totalQuestions) * 100);
  const learningPct = Math.round((DEMO_COURSE.learning / DEMO_COURSE.totalQuestions) * 100);
  const unseenPct = Math.max(0, 100 - masteredPct - learningPct);

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <Mascot
          state="greet"
          size="lg"
          message="Chào bạn! Dán bộ đề từ LMS vào đây, mình sẽ chia lịch ôn thông minh và đồng hành cùng bạn mỗi ngày."
        />
        <div className="space-y-1">
          <h1 className="text-2xl font-black">Ôn luyện trắc nghiệm thông minh</h1>
          <p className="text-ink-soft">
            Luyện từng câu có đáp án ngay, thi thử bấm giờ, flashcard và ôn lặp lại ngắt quãng ngay trên điện thoại — dùng hoàn toàn ngoại tuyến.
          </p>
        </div>
        <Button size="lg" variant="orange" className="w-full" onClick={() => navigate('/import')}>
          <Icon name="paste" className="size-5" />
          Bắt đầu học / Nhập đề
        </Button>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">{DEMO_COURSE.title}</h2>
          <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-extrabold text-ink-soft">
            Bản xem trước mẫu
          </span>
        </div>
        <p className="text-sm font-bold text-ink-soft">
          {DEMO_COURSE.totalQuestions} câu hỏi · {DEMO_COURSE.chapters} chương · {DEMO_COURSE.dueToday} câu đến hạn ôn
        </p>
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-extrabold text-ink-soft">
            <span>Theo dõi tiến độ (dữ liệu mẫu)</span>
            <span>{masteredPct}% đã thuộc</span>
          </div>
          <div
            role="img"
            aria-label={`Mẫu tiến độ: ${DEMO_COURSE.mastered} đã thuộc, ${DEMO_COURSE.learning} đang học, ${DEMO_COURSE.unseen} chưa học`}
            className="clay-inset flex h-4 w-full overflow-hidden bg-surface-2"
          >
            <div className="h-full bg-green" style={{ width: `${masteredPct}%` }} />
            <div className="h-full bg-yellow" style={{ width: `${learningPct}%` }} />
            <div className="h-full bg-surface-2" style={{ width: `${unseenPct}%` }} />
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-extrabold">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-green" aria-hidden="true" />
              Đã thuộc {DEMO_COURSE.mastered}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-yellow" aria-hidden="true" />
              Đang học {DEMO_COURSE.learning}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-line" aria-hidden="true" />
              Chưa học {DEMO_COURSE.unseen}
            </span>
          </div>
        </div>
        <div className="space-y-1 pt-1">
          <div className="flex justify-between text-xs font-extrabold text-ink-soft">
            <span>Mục tiêu ngày (mẫu)</span>
            <span>{DEMO_COURSE.dailyDone}/{DEMO_COURSE.dailyGoal} câu</span>
          </div>
          <ProgressBar value={DEMO_COURSE.dailyDone} max={DEMO_COURSE.dailyGoal} label="Tiến độ mục tiêu mẫu" tone="orange" />
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-black">Thành tích sẽ tự động cập nhật</h2>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="clay-inset bg-surface-2 p-3">
            <p className="text-2xl font-black text-primary">0</p>
            <p className="text-xs font-extrabold text-ink-soft">Chuỗi ngày</p>
          </div>
          <div className="clay-inset bg-surface-2 p-3">
            <p className="text-2xl font-black text-ink">0</p>
            <p className="text-xs font-extrabold text-ink-soft">Đã thuộc</p>
          </div>
          <div className="clay-inset bg-surface-2 p-3">
            <p className="text-2xl font-black text-ink">—</p>
            <p className="text-xs font-extrabold text-ink-soft">Điểm thi cao nhất</p>
          </div>
        </div>
        <p className="text-sm font-bold text-ink-soft">
          Khi bạn nhập bộ đề đầu tiên, bản xem trước mẫu sẽ tự động chuyển sang số liệu học thật của riêng bạn.
        </p>
      </Card>
    </div>
  );
}
