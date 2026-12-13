import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { markDocLoaded } from '../../data/autoload';
import { newDocItems } from '../../data/doc';
import { seedItems, newSeedItems, SEED_TITLE } from '../../data/seed';
import { todayString } from '../../domain/dates';
import { practiceConfigToParams } from '../../domain/session';
import { addQuestions } from '../../storage/repo';
import { Button, Card } from '../../ui/Clay';
import { DecorSticker } from '../../ui/DecorSticker';
import { Icon } from '../../ui/Icon';
import { Mascot } from '../../ui/Mascot';

export function WelcomeScreen() {
  const { db, questions, refresh } = useAppData();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const total = seedItems().length;

  async function startSeed() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const fps = new Set(questions.map((q) => q.fingerprint));
      const ids = new Set(questions.map((q) => q.id));
      const items = [...newSeedItems(fps, ids), ...newDocItems(fps, ids)];
      if (items.length > 0) await addQuestions(db, items, todayString());
      markDocLoaded();
      await refresh();
      navigate('/practice/run', practiceConfigToParams({ source: 'all', order: 'sequential', count: null }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không nạp được bộ câu hỏi.');
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <DecorSticker />
        <Mascot
          state="greet"
          size="lg"
          message="Chào bạn! Bộ câu hỏi đã sẵn sàng — bấm bắt đầu là làm bài ngay, mình sẽ chia lịch ôn thông minh cho bạn."
        />
        <div className="space-y-1">
          <h1 className="text-2xl font-black">Ôn luyện trắc nghiệm thông minh</h1>
          <p className="text-ink-soft">
            Luyện từng câu có đáp án ngay, thi thử bấm giờ, flashcard và ôn lặp lại ngắt quãng ngay trên điện thoại — dùng hoàn toàn ngoại tuyến.
          </p>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">{SEED_TITLE}</h2>
          <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-extrabold text-primary">
            Có sẵn
          </span>
        </div>
        <p className="text-sm font-bold text-ink-soft">
          {total} câu trắc nghiệm có đáp án · 5 phần · làm tuần tự theo đề
        </p>
        <Button size="lg" variant="orange" className="w-full" disabled={busy} onClick={() => void startSeed()}>
          <Icon name="right" className="size-5" />
          {busy ? 'Đang chuẩn bị…' : 'Bắt đầu học ngay'}
        </Button>
        {error && (
          <p role="alert" className="rounded-2xl bg-bad-bg p-3 text-sm font-bold text-ink">{error}</p>
        )}
        <Button size="md" variant="soft" className="w-full" onClick={() => navigate('/import')}>
          <Icon name="book" className="size-5" />
          Xem tài nguyên học tập
        </Button>
      </Card>
    </div>
  );
}


