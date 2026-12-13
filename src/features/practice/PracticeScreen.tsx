import { useState } from 'react';
import { filterByDecks } from '../../domain/decks';
import { DeckPicker } from '../shared/DeckPicker';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import {
  PRACTICE_SOURCES, SOURCE_LABEL, buildPracticeQueue, countBySource, practiceConfigToParams,
  type PracticeConfig,
} from '../../domain/session';
import {
  AUTO_NEXT_OPTIONS, GOAL_OPTIONS, MODE_HINT, MODE_LABEL, STUDY_MODES, TIMER_OPTIONS,
  hidesQuestionCount, loadStudyConfig, saveStudyConfig, studyConfigToParams,
  type StudyModeConfig,
} from '../../domain/studyMode';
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

const autoLabel = (ms: number | null) => (ms === null ? 'Tắt' : `${String(ms / 1000).replace('.', ',')}s`);

export function PracticeScreen() {
  const { questions, progress } = useAppData();
  const [cfg, setCfg] = useState<PracticeConfig>({ source: 'all', order: 'sequential', count: 20 });
  const [study, setStudy] = useState<StudyModeConfig>(loadStudyConfig);
  const hideCount = hidesQuestionCount(study);
  const scoped = filterByDecks(questions, cfg.decks);
  const counts = countBySource(scoped, progress);

  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi"
        body="Chưa có câu hỏi. Vào Tài nguyên để nạp bộ đề."
        action={<Button onClick={() => navigate('/import')}>Tài nguyên</Button>}
      />
    );
  }

  const runCfg = { ...cfg, count: hideCount ? null : cfg.count };
  const available = buildPracticeQueue(questions, progress, { ...runCfg, order: 'sequential' }).length;

  function start() {
    saveStudyConfig(study);
    navigate('/practice/run', studyConfigToParams(study, practiceConfigToParams(runCfg)));
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">Luyện tập</h1>
      <Card className="space-y-4">
        <DecorSticker />
        <div role="group" aria-label="Chế độ học" className="space-y-2">
          <h2 className="text-sm font-extrabold text-ink-soft">Chế độ học</h2>
          <div className="flex flex-wrap gap-2">
            {STUDY_MODES.map((m) => (
              <Chip key={m} selected={study.mode === m} onClick={() => setStudy({ ...study, mode: m })}>
                {MODE_LABEL[m]}
              </Chip>
            ))}
          </div>
          <p className="text-sm font-semibold text-ink-soft">{MODE_HINT[study.mode]}</p>
        </div>
        <div role="group" aria-label="Tự chuyển câu" className="space-y-2">
          <h2 className="text-sm font-extrabold text-ink-soft">Tự chuyển câu (khi đúng)</h2>
          <div className="flex flex-wrap gap-2">
            {AUTO_NEXT_OPTIONS.map((ms) => (
              <Chip key={String(ms)} selected={study.autoNextMs === ms} onClick={() => setStudy({ ...study, autoNextMs: ms })}>
                {autoLabel(ms)}
              </Chip>
            ))}
          </div>
        </div>
        {study.mode === 'timed' && (
          <div role="group" aria-label="Giờ mỗi câu" className="space-y-2">
            <h2 className="text-sm font-extrabold text-ink-soft">Giờ mỗi câu</h2>
            <div className="flex flex-wrap gap-2">
              {TIMER_OPTIONS.map((s) => (
                <Chip key={s} selected={study.timerSec === s} onClick={() => setStudy({ ...study, timerSec: s })}>
                  {s}s
                </Chip>
              ))}
            </div>
          </div>
        )}
        {study.mode === 'streak' && (
          <div role="group" aria-label="Mục tiêu chuỗi" className="space-y-2">
            <h2 className="text-sm font-extrabold text-ink-soft">Mục tiêu chuỗi</h2>
            <div className="flex flex-wrap gap-2">
              {GOAL_OPTIONS.map((g) => (
                <Chip key={g} selected={study.streakGoal === g} onClick={() => setStudy({ ...study, streakGoal: g })}>
                  {g} câu
                </Chip>
              ))}
            </div>
          </div>
        )}
        <DeckPicker
          questions={questions}
          selected={cfg.decks ?? null}
          onChange={(decks) => setCfg({ ...cfg, decks })}
        />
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
        {study.mode !== 'smart' && (
          <div role="group" aria-label="Thứ tự" className="space-y-2">
            <h2 className="text-sm font-extrabold text-ink-soft">Thứ tự</h2>
            <div className="flex gap-2">
              <Chip selected={cfg.order === 'sequential'} onClick={() => setCfg({ ...cfg, order: 'sequential' })}>Tuần tự</Chip>
              <Chip selected={cfg.order === 'shuffle'} onClick={() => setCfg({ ...cfg, order: 'shuffle' })}>Xáo trộn</Chip>
            </div>
          </div>
        )}
        {!hideCount && (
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
        )}
        {study.mode === 'streak' && available > 0 && available < study.streakGoal && (
          <p className="text-sm font-semibold text-ink-soft">
            Chỉ có {available} câu nên chuỗi tối đa là {available}. Hãy chọn mục tiêu nhỏ hơn hoặc nguồn có nhiều câu hơn.
          </p>
        )}
        <Button size="lg" className="w-full" disabled={available === 0} onClick={start}>
          {study.mode === 'streak'
            ? `Bắt đầu (chuỗi ${study.streakGoal} câu)`
            : `Bắt đầu (${hideCount || cfg.count === null ? available : Math.min(cfg.count, available)} câu)`}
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
