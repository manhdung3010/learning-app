import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import {
  PRACTICE_SOURCES, SOURCE_LABEL, buildPracticeQueue, countBySource, practiceConfigToParams,
  type PracticeConfig,
} from '../../domain/session';
import { Button, Card, Chip } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { Icon, type IconName } from '../../ui/Icon';
import { DecorSticker } from '../../ui/DecorSticker';

const COUNTS: Array<{ label: string; value: number | null }> = [
  { label: '10', value: 10 },
  { label: '20', value: 20 },
  { label: '50', value: 50 },
  { label: 'Tất cả', value: null },
];

const TILES: Array<{ path: string; label: string; hint: string; icon: IconName; tone: string }> = [
  { path: '/flashcard', label: 'Flashcard', hint: 'Lật thẻ, tự chấm', icon: 'cards', tone: 'bg-pink text-night' },
  { path: '/library', label: 'Thư viện', hint: 'Tìm, xem, sửa câu', icon: 'book', tone: 'bg-blue text-on-blue' },
  { path: '/import', label: 'Tài nguyên', hint: 'Đề & tài liệu', icon: 'book', tone: 'bg-orange text-night' },
];

export function PracticeScreen() {
  const { questions, progress } = useAppData();
  const [cfg, setCfg] = useState<PracticeConfig>({ source: 'all', order: 'sequential', count: 20 });
  const counts = countBySource(questions, progress);

  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi"
        body="Chưa có câu hỏi. Vào Tài nguyên để nạp bộ đề."
        action={<Button onClick={() => navigate('/import')}>Tài nguyên</Button>}
      />
    );
  }

  const available = buildPracticeQueue(questions, progress, { ...cfg, order: 'sequential' }).length;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">Luyện tập</h1>
      <Card className="space-y-4">
        <DecorSticker />
        <div role="group" aria-label="Nguồn câu hỏi" className="space-y-2">
          <h2 className="text-sm font-extrabold text-ink-soft">Câu hỏi lấy từ</h2>
          <div className="flex flex-wrap gap-2">
            {PRACTICE_SOURCES.map((s) => (
              <Chip key={s} selected={cfg.source === s} disabled={counts[s] === 0} onClick={() => setCfg({ ...cfg, source: s })}>
                {SOURCE_LABEL[s]} ({counts[s]})
              </Chip>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Thứ tự" className="space-y-2">
          <h2 className="text-sm font-extrabold text-ink-soft">Thứ tự</h2>
          <div className="flex gap-2">
            <Chip selected={cfg.order === 'sequential'} onClick={() => setCfg({ ...cfg, order: 'sequential' })}>Tuần tự</Chip>
            <Chip selected={cfg.order === 'shuffle'} onClick={() => setCfg({ ...cfg, order: 'shuffle' })}>Xáo trộn</Chip>
          </div>
        </div>
        <div role="group" aria-label="Số câu" className="space-y-2">
          <h2 className="text-sm font-extrabold text-ink-soft">Số câu</h2>
          <div className="flex flex-wrap gap-2">
            {COUNTS.map((c) => (
              <Chip key={c.label} selected={cfg.count === c.value} onClick={() => setCfg({ ...cfg, count: c.value })}>
                {c.label}
              </Chip>
            ))}
          </div>
        </div>
        <Button
          size="lg"
          className="w-full"
          disabled={available === 0}
          onClick={() => navigate('/practice/run', practiceConfigToParams(cfg))}
        >
          Bắt đầu ({cfg.count === null ? available : Math.min(cfg.count, available)} câu)
        </Button>
      </Card>

      <ul className="grid grid-cols-3 gap-3">
        {TILES.map((t) => (
          <li key={t.path}>
            <button
              type="button"
              onClick={() => navigate(t.path)}
              className={`clay clay-press flex min-h-28 w-full flex-col items-center justify-center gap-1 p-3 text-center font-extrabold ${t.tone}`}
            >
              <Icon name={t.icon} className="size-7" />
              <span>{t.label}</span>
              <span className="text-xs font-bold">{t.hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
