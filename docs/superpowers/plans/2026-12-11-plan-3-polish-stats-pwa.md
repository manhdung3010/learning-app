# Kế hoạch 3 — Hoàn thiện trải nghiệm, Thống kê, Linh vật, Cài đặt & PWA (Plan 3: Polish, Stats & Offline) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện toàn bộ phần còn lại của đặc tả: Màn hình chào (Welcome), Trang chủ Dashboard đầy đủ, hệ linh vật gốc SVG có vị trí thay ảnh/GIF theo trạng thái, Thống kê chi tiết (tỉ lệ đúng, lịch học 12 tuần, thời gian học, câu hay sai/chậm nhất), Cài đặt đầy đủ kèm sao lưu/khôi phục và lưu trữ bền vững, gộp câu trùng khi nhập đề, và PWA dùng offline.

**Architecture:** Mở rộng trực tiếp trên nền React 19 + TypeScript strict + Tailwind v4 + Dexie đã hoàn thành ở Plan 1 & Plan 2 (`feat/foundation-core`, `5e76960`). Toàn bộ tính toán thống kê, chuỗi ngày hiệu lực, phân rã tiến độ, nhắc sao lưu 7 ngày và chọn tài nguyên linh vật nằm trong hàm thuần có unit test; `AppDataProvider` nạp kèm `attempts` trong cùng một giao dịch đọc duy nhất để Dashboard, Thống kê và Cài đặt đồng bộ tức thì; biểu đồ viết bằng SVG thuần nhẹ và đạt trợ năng; PWA đóng gói bằng `vite-plugin-pwa@2` (hỗ trợ Vite 8) precache toàn bộ phông Nunito, bundle và thư mục ảnh linh vật `assets/mascot/`.

**Tech Stack:** React 19, Vite 8, TypeScript (strict), Tailwind CSS v4, Dexie 4, `vite-plugin-pwa` 2 (mới), Vitest 5 + jsdom + `@testing-library/react` + `axe-core`.

## Global Constraints

Sao nguyên văn các yêu cầu dự án từ `docs/superpowers/specs/2026-12-10-quiz-study-app-design.md` và kế thừa ràng buộc Plan 2; mọi task đều phải tuân thủ:

- Giao diện hoàn toàn bằng tiếng Việt (không dùng từ tiếng Anh như "heatmap", "dashboard", "settings" làm nhãn hiển thị cho người dùng).
- "Giao diện mobile-first, phong cách claymorphism, màu rực rỡ, có sáng/tối."
- "Hỗ trợ cỡ chữ chỉnh được, đọc màn hình, điều hướng bàn phím. Hiệu ứng nhẹ, tắt được và tự tắt khi thiết bị bật 'giảm chuyển động'."
- "Giao diện chỉ gọi `domain` và `storage` qua các hàm rõ ràng." Thành phần React không được gọi Dexie (`db.table…`) trực tiếp; luôn qua `src/storage/repo.ts` hoặc `src/storage/backup.ts`.
- Thanh điều hướng dưới cùng giữ đúng 5 mục theo thứ tự: `Trang chủ`, `Luyện tập`, `Thi thử`, `Ôn tập`, `Thống kê`. Lối vào `Cài đặt` (`/settings`) đặt ở thanh tiêu đề trên cùng (`Shell.tsx`), vùng chạm ≥ 44px.
- Chữ luôn đạt tương phản ≥ 4.5:1; biểu tượng điều khiển là SVG (không dùng emoji làm biểu tượng); vùng chạm ≥ 44px; nút đáp án làm bài ≥ 48px.
- Ngày dùng chuỗi `YYYY-MM-DD` theo giờ địa phương qua `todayString()`.
- Linh vật gốc dạng SVG theo phong cách tinh nghịch (không dùng hay tái tạo nhân vật có bản quyền); mỗi trạng thái là thư mục thay được `assets/mascot/<state>/` chấp nhận nhiều ảnh (`PNG`, `WebP`, `GIF`, `SVG`) và chọn ngẫu nhiên mỗi lần.
- Không làm gãy 308 test hiện có; bảo toàn tương thích ngược với dữ liệu `SettingsRecord` và file sao lưu `version: 1` từ Plan 1 & Plan 2.
- Làm trên nhánh mới `feat/polish-pwa` tách từ `feat/foundation-core` (`5e76960`, không gộp vào `master` trong plan này).
- Mỗi task kết thúc với `npm test`, `npm run typecheck`, `npm run build` đều xanh.

## Cấu trúc file (bổ sung / thay đổi trong Plan 3)

```
assets/
  mascot/
    README.md
    greet/.gitkeep
    correct/.gitkeep
    wrong/.gitkeep
    goal/.gitkeep
    sleepy/.gitkeep
public/
  icons/
    icon.svg
    icon-192.png
    icon-512.png
scripts/
  gen-pwa-icons.mjs
src/
  domain/
    types.ts          (thêm reducedMotion?: boolean trong SettingsRecord)
    stats.ts          (MỚI — logic thuần Dashboard, Thống kê, nhắc sao lưu 7 ngày)
  storage/
    repo.ts           (thêm attempts vào loadAll, hợp nhất DEFAULT_SETTINGS trong getSettings, thêm mergeDuplicateQuestions)
    persist.ts        (MỚI — bọc navigator.storage.persist / persisted)
  app/
    theme.ts          (hỗ trợ reducedMotion + bản đệm localStorage chống chớp giao diện)
    AppData.tsx       (thêm attempts vào AppData + làm mới today qua nửa đêm)
    Shell.tsx         (nút Cài đặt trên header, gọi persist 1 lần, thanh ngoại tuyến & cập nhật PWA)
    routes.tsx        (thêm '/settings' -> SettingsScreen)
    pwa.ts            (MỚI — quản lý SW update, beforeinstallprompt, trạng thái online/offline)
  ui/
    Icon.tsx          (thêm settings, download, upload, flame, trophy, wifiOff, shield, sparkles)
    mascotAssets.ts   (MỚI — gom URL ảnh theo trạng thái & chọn ngẫu nhiên)
    Mascot.tsx        (MỚI — nhân vật SVG gốc 5 trạng thái + ảnh tuỳ biến + lời thoại vui)
    Charts.tsx        (MỚI — AccuracyChart, StudyHeatmap, DailyTimeChart)
  features/
    welcome/
      demoData.ts     (MỚI — dữ liệu mẫu riêng cho màn chào, tách biệt IndexedDB)
      WelcomeScreen.tsx (MỚI — màn hình chào khi chưa có dữ liệu)
    home/
      HomeScreen.tsx  (THAY — WelcomeScreen khi rỗng; Dashboard đầy đủ khi có dữ liệu)
    run/
      QuizRunner.tsx  (gắn Mascot phản hồi đúng/sai ở chế độ Luyện tập/Ôn tập)
      RunSummary.tsx  (gắn Mascot ngữ cảnh ở màn kết quả)
    flashcard/
      FlashcardRun.tsx (gắn Mascot ngữ cảnh ở màn kết quả Flashcard)
    stats/
      StatsScreen.tsx (THAY — màn Thống kê đầy đủ)
    settings/
      SettingsScreen.tsx (MỚI — giao diện, cỡ chữ, hiệu ứng, mục tiêu, sao lưu/khôi phục, lưu trữ bền vững, cài PWA)
    import/
      ImportScreen.tsx (thêm tuỳ chọn Bỏ qua / Gộp khi có câu trùng)
tests/
  setup.ts            (thêm stub window.scrollTo khử cảnh báo stderr jsdom)
  domain/stats.test.ts
  storage/merge-and-persist.test.ts
  ui/mascot.test.tsx
  features/welcome-dashboard.test.tsx
  features/mascot-integration.test.tsx
  features/stats.test.tsx
  features/settings.test.tsx
  features/import-merge.test.tsx
  app/pwa.test.ts
  app/routes.test.tsx (bổ sung /settings và lượt chạy có dữ liệu)
  a11y/screens.test.tsx (bổ sung Welcome, Dashboard, Stats, Settings)
```

---

### Task 1: Logic thống kê, tiến độ, nhắc sao lưu (`domain/stats.ts`), mở rộng kho dữ liệu (`repo.ts`, `AppData.tsx`, `persist.ts`) và giảm chuyển động (`theme.ts`)

**Files:**
- Modify: `src/domain/types.ts`, `src/storage/repo.ts`, `src/app/AppData.tsx`, `src/app/theme.ts`, `src/index.css`, `index.html`, `tests/setup.ts`
- Create: `src/domain/stats.ts`, `src/storage/persist.ts`
- Test: `tests/domain/stats.test.ts`, `tests/storage/merge-and-persist.test.ts`, `tests/app/theme.test.ts`

**Interfaces:**
- Consumes: `addDays`, `todayString` (`src/domain/dates.ts`); `statusOf` (`src/domain/leitner.ts`); `questionFingerprint` (`src/domain/normalize.ts`); `AttemptRecord`, `ImportItem`, `ProgressRecord`, `Question`, `SettingsRecord`, `DEFAULT_SETTINGS` (`src/domain/types.ts`).
- Produces:
  - `SettingsRecord.reducedMotion?: boolean` (`DEFAULT_SETTINGS.reducedMotion = false`)
  - `applyTheme(root, s: Pick<SettingsRecord, 'theme' | 'fontScale'> & { reducedMotion?: boolean }, prefersDark): boolean` + `cacheThemePrefs(s)` (lưu JSON nhẹ vào `localStorage` dưới khóa `'quiz-study-ui-prefs'` để chống chớp màu trước khi IndexedDB nạp)
  - `loadAll(db)` trả về `{ questions, progress, attempts, settings }` trong cùng một transaction `'r'`; `AppData.attempts: AttemptRecord[]`
  - `mergeDuplicateQuestions(db, incoming: Question[]): Promise<number>` (cập nhật câu có cùng `fingerprint` đang tồn tại: giữ nguyên `id`, `seq`, và bản ghi `progress`, cập nhật `type`, `text`, `choices`, `correctIds`, `acceptedAnswers`, `explanation`, `group`, `image`)
  - `getPersistentStorageState(): Promise<'granted' | 'prompt' | 'unsupported'>` và `requestPersistentStorage(): Promise<'granted' | 'denied' | 'unsupported'>` (`src/storage/persist.ts`)
  - `src/domain/stats.ts`:
    - `ProgressBreakdown { total: number; unseen: number; learning: number; mastered: number }`
    - `computeBreakdown(questions: Question[], progress: Map<string, ProgressRecord>): ProgressBreakdown`
    - `computeEffectiveStreak(lastStudyDate: string | null, streak: number, today: string): number`
    - `daysSinceStudy(lastStudyDate: string | null, today: string): number | null`
    - `countAnsweredToday(attempts: AttemptRecord[], today: string): number`
    - `bestExamScore(attempts: AttemptRecord[]): { score: number; total: number; score10: number; attemptId: string } | null`
    - `AccuracyPoint { date: string; correct: number; total: number; pct: number }`
    - `accuracyOverTime(attempts: AttemptRecord[], days: number, today: string): AccuracyPoint[]`
    - `HeatmapCell { date: string; count: number; durationMs: number; level: 0 | 1 | 2 | 3 | 4 }`
    - `dailyStudyHeatmap(attempts: AttemptRecord[], weeks: number, today: string): HeatmapCell[]`
    - `DailyTimePoint { date: string; durationMs: number; minutes: number }`
    - `dailyStudyTime(attempts: AttemptRecord[], days: number, today: string): DailyTimePoint[]`
    - `RankedQuestion { question: Question; progress: ProgressRecord }`
    - `hardestQuestions(questions: Question[], progress: Map<string, ProgressRecord>, limit?: number): RankedQuestion[]`
    - `slowestQuestions(questions: Question[], progress: Map<string, ProgressRecord>, limit?: number): RankedQuestion[]`
    - `overallAccuracy(attempts: AttemptRecord[]): { correct: number; total: number; pct: number }`
    - `needsBackupReminder(settings: Pick<SettingsRecord, 'lastBackupAt'>, attempts: AttemptRecord[], questionCount: number, now: number): boolean`

- [ ] **Step 1: Tạo nhánh làm việc `feat/polish-pwa` từ `feat/foundation-core`**

```bash
git checkout -b feat/polish-pwa
```

- [ ] **Step 2: Viết test thất bại**

Tạo `tests/domain/stats.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  accuracyOverTime,
  bestExamScore,
  computeBreakdown,
  computeEffectiveStreak,
  countAnsweredToday,
  dailyStudyHeatmap,
  dailyStudyTime,
  daysSinceStudy,
  hardestQuestions,
  needsBackupReminder,
  overallAccuracy,
  slowestQuestions,
} from '../../src/domain/stats';
import type { AttemptRecord, ProgressRecord, Question } from '../../src/domain/types';

const TODAY = '2026-12-11';
const DAY_MS = 86_400_000;

function q(id: string): Question {
  return {
    id,
    type: 'single',
    text: `Câu ${id}?`,
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
  };
}

function prog(questionId: string, over: Partial<ProgressRecord> = {}): ProgressRecord {
  return {
    questionId,
    correct: 0,
    wrong: 0,
    streak: 0,
    box: 0,
    dueDate: null,
    flagged: false,
    note: '',
    avgMs: 0,
    answered: 0,
    lastAnswerAt: null,
    ...over,
  };
}

function localTime(dateStr: string, hour = 10): number {
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, hour, 0, 0, 0).getTime();
}

function attempt(over: Partial<AttemptRecord> & { id: string }): AttemptRecord {
  return {
    mode: 'practice',
    startedAt: localTime(TODAY, 9),
    finishedAt: localTime(TODAY, 9) + 60_000,
    durationMs: 60_000,
    score: 2,
    total: 2,
    items: [
      { questionId: 'q1', answer: ['a'], correct: true, ms: 30_000 },
      { questionId: 'q2', answer: ['a'], correct: true, ms: 30_000 },
    ],
    inProgress: false,
    ...over,
  };
}

describe('computeBreakdown', () => {
  it('đếm đúng chưa học / đang học / đã thuộc và bỏ qua progress mồ côi', () => {
    const qs = [q('1'), q('2'), q('3'), q('4')];
    const map = new Map<string, ProgressRecord>([
      ['1', prog('1', { box: 0 })],
      ['2', prog('2', { box: 2 })],
      ['3', prog('3', { box: 4 })],
      ['orphan', prog('orphan', { box: 5 })],
    ]);
    expect(computeBreakdown(qs, map)).toEqual({
      total: 4,
      unseen: 2,
      learning: 1,
      mastered: 1,
    });
  });
});

describe('computeEffectiveStreak và daysSinceStudy', () => {
  it('giữ chuỗi khi học hôm nay hoặc hôm qua, về 0 khi nghỉ >= 2 ngày', () => {
    expect(computeEffectiveStreak('2026-12-11', 5, TODAY)).toBe(5);
    expect(computeEffectiveStreak('2026-12-10', 5, TODAY)).toBe(5);
    expect(computeEffectiveStreak('2026-12-09', 5, TODAY)).toBe(0);
    expect(computeEffectiveStreak(null, 3, TODAY)).toBe(0);
  });
  it('tính đúng số ngày từ lần học cuối', () => {
    expect(daysSinceStudy('2026-12-11', TODAY)).toBe(0);
    expect(daysSinceStudy('2026-12-08', TODAY)).toBe(3);
    expect(daysSinceStudy(null, TODAY)).toBeNull();
  });
});

describe('countAnsweredToday và bestExamScore', () => {
  it('chỉ đếm câu trong lượt đã hoàn thành hôm nay', () => {
    const list = [
      attempt({ id: 'a1', total: 5, items: Array.from({ length: 5 }, (_, i) => ({ questionId: `q${i}`, answer: ['a'], correct: true, ms: 1000 })) }),
      attempt({ id: 'a2', inProgress: true, total: 10 }),
      attempt({ id: 'a3', startedAt: localTime('2026-12-10'), finishedAt: localTime('2026-12-10') + 1000, total: 4 }),
    ];
    expect(countAnsweredToday(list, TODAY)).toBe(5);
  });

  it('tìm điểm thi thử cao nhất thang 10 và bỏ qua bài thi dở dang', () => {
    const list = [
      attempt({ id: 'p1', mode: 'practice', score: 10, total: 10 }),
      attempt({ id: 'e1', mode: 'exam', score: 7, total: 10 }),
      attempt({ id: 'e2', mode: 'exam', score: 9, total: 10 }),
      attempt({ id: 'e3', mode: 'exam', score: 10, total: 10, inProgress: true }),
    ];
    expect(bestExamScore(list)).toEqual({ score: 9, total: 10, score10: 9, attemptId: 'e2' });
    expect(bestExamScore([attempt({ id: 'p1', mode: 'practice' })])).toBeNull();
  });
});

describe('accuracyOverTime, dailyStudyHeatmap, dailyStudyTime và overallAccuracy', () => {
  it('gom tỉ lệ đúng và thời gian theo ngày địa phương', () => {
    const list = [
      attempt({
        id: 'd1',
        startedAt: localTime('2026-12-10', 8),
        finishedAt: localTime('2026-12-10', 8) + 120_000,
        durationMs: 120_000,
        score: 1,
        total: 2,
        items: [
          { questionId: '1', answer: ['a'], correct: true, ms: 60_000 },
          { questionId: '2', answer: ['b'], correct: false, ms: 60_000 },
        ],
      }),
      attempt({
        id: 'd2',
        startedAt: localTime('2026-12-11', 9),
        finishedAt: localTime('2026-12-11', 9) + 180_000,
        durationMs: 180_000,
        score: 2,
        total: 2,
      }),
    ];
    expect(accuracyOverTime(list, 3, TODAY)).toEqual([
      { date: '2026-12-10', correct: 1, total: 2, pct: 50 },
      { date: '2026-12-11', correct: 2, total: 2, pct: 100 },
    ]);
    const time = dailyStudyTime(list, 3, TODAY);
    expect(time.map((x) => [x.date, x.minutes])).toEqual([
      ['2026-12-09', 0],
      ['2026-12-10', 2],
      ['2026-12-11', 3],
    ]);
    expect(overallAccuracy(list)).toEqual({ correct: 3, total: 4, pct: 75 });
  });

  it('tạo lưới lịch học 12 tuần (84 ô) kết thúc ở hôm nay với mức cường độ 0..4', () => {
    const list = [
      attempt({
        id: 'heavy',
        items: Array.from({ length: 25 }, (_, i) => ({ questionId: `q${i}`, answer: ['a'], correct: true, ms: 1000 })),
      }),
    ];
    const cells = dailyStudyHeatmap(list, 12, TODAY);
    expect(cells).toHaveLength(84);
    expect(cells[cells.length - 1]?.date).toBe(TODAY);
    expect(cells[cells.length - 1]?.level).toBe(4);
    expect(cells[0]?.level).toBe(0);
  });
});

describe('hardestQuestions và slowestQuestions', () => {
  it('xếp hạng câu hay sai nhất và trả lời chậm nhất', () => {
    const qs = [q('1'), q('2'), q('3')];
    const map = new Map<string, ProgressRecord>([
      ['1', prog('1', { wrong: 1, correct: 4, answered: 5, avgMs: 25_000 })],
      ['2', prog('2', { wrong: 4, correct: 1, answered: 5, avgMs: 5_000 })],
      ['3', prog('3', { wrong: 0, correct: 2, answered: 2, avgMs: 12_000 })],
    ]);
    expect(hardestQuestions(qs, map, 5).map((r) => r.question.id)).toEqual(['2', '1']);
    expect(slowestQuestions(qs, map, 2).map((r) => r.question.id)).toEqual(['1', '3']);
  });
});

describe('needsBackupReminder', () => {
  const now = localTime(TODAY, 12);
  it('không nhắc khi chưa có câu hỏi hoặc vừa sao lưu trong 7 ngày', () => {
    expect(needsBackupReminder({ lastBackupAt: null }, [], 0, now)).toBe(false);
    expect(needsBackupReminder({ lastBackupAt: now - 3 * DAY_MS }, [], 10, now)).toBe(false);
  });
  it('nhắc khi đã quá 7 ngày từ lần sao lưu cuối', () => {
    expect(needsBackupReminder({ lastBackupAt: now - 7 * DAY_MS }, [], 10, now)).toBe(true);
  });
  it('khi chưa từng sao lưu: nhắc nếu hoạt động đầu tiên >= 7 ngày trước hoặc tổng lượt trả lời >= 20', () => {
    expect(needsBackupReminder({ lastBackupAt: null }, [], 10, now)).toBe(false);
    const oldAttempt = attempt({ id: 'old', startedAt: now - 8 * DAY_MS, finishedAt: now - 8 * DAY_MS + 1000 });
    expect(needsBackupReminder({ lastBackupAt: null }, [oldAttempt], 10, now)).toBe(true);
    const busyAttempt = attempt({
      id: 'busy',
      items: Array.from({ length: 20 }, (_, i) => ({ questionId: `q${i}`, answer: ['a'], correct: true, ms: 1000 })),
    });
    expect(needsBackupReminder({ lastBackupAt: null }, [busyAttempt], 10, now)).toBe(true);
  });
});
```

Tạo `tests/storage/merge-and-persist.test.ts`:

```ts
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions,
  getProgressMap,
  getSettings,
  listQuestions,
  loadAll,
  mergeDuplicateQuestions,
  recordAnswer,
  saveAttempt,
} from '../../src/storage/repo';
import { getPersistentStorageState, requestPersistentStorage } from '../../src/storage/persist';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';
import { questionFingerprint } from '../../src/domain/normalize';

const TODAY = '2026-12-11';

function makeQ(id: string, text: string, explanation = ''): Question {
  const choices = [
    { id: 'a', text: 'Đáp án A' },
    { id: 'b', text: 'Đáp án B' },
  ];
  return {
    id,
    type: 'single',
    text,
    choices,
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation,
    fingerprint: questionFingerprint(text, choices.map((c) => c.text)),
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`merge-persist-${n++}`);
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

describe('mergeDuplicateQuestions và loadAll mở rộng', () => {
  it('gộp câu trùng theo fingerprint: cập nhật giải thích nhưng giữ nguyên id, seq và tiến độ', async () => {
    const first = makeQ('id-1', 'Câu trùng?', 'Giải thích cũ');
    const items: ImportItem[] = [{ question: first, previousResult: null }];
    await addQuestions(db, items, TODAY);
    await recordAnswer(db, 'id-1', true, 1500, TODAY, 1000);

    const updated = makeQ('id-new', 'Câu trùng?', 'Giải thích mới chi tiết hơn');
    const merged = await mergeDuplicateQuestions(db, [updated, makeQ('id-other', 'Câu khác?')]);
    expect(merged).toBe(1);

    const qs = await listQuestions(db);
    expect(qs).toHaveLength(1);
    expect(qs[0]?.id).toBe('id-1');
    expect(qs[0]?.seq).toBe(1);
    expect(qs[0]?.explanation).toBe('Giải thích mới chi tiết hơn');

    const progress = await getProgressMap(db);
    expect(progress.get('id-1')?.correct).toBe(1);
    expect(progress.get('id-1')?.box).toBe(1);
  });

  it('loadAll trả về kèm attempts và getSettings bổ sung mặc định cho bản ghi cũ', async () => {
    await db.settings.put({
      key: 'main',
      theme: 'dark',
      fontScale: 1.1,
      dailyGoal: 25,
      newPerDay: 15,
      streak: 2,
      lastStudyDate: TODAY,
      lastBackupAt: null,
    });
    const att: AttemptRecord = {
      id: 'att-1',
      mode: 'practice',
      startedAt: 10,
      finishedAt: 20,
      durationMs: 10,
      score: 1,
      total: 1,
      items: [],
      inProgress: false,
    };
    await saveAttempt(db, att);

    const settings = await getSettings(db);
    expect(settings.reducedMotion).toBe(false);
    expect(settings.theme).toBe('dark');

    const all = await loadAll(db);
    expect(all.attempts).toHaveLength(1);
    expect(all.attempts[0]?.id).toBe('att-1');
  });
});

describe('persist storage helpers', () => {
  it('trả về unsupported khi trình duyệt không có navigator.storage', async () => {
    vi.stubGlobal('navigator', {});
    expect(await getPersistentStorageState()).toBe('unsupported');
    expect(await requestPersistentStorage()).toBe('unsupported');
  });

  it('phản ánh đúng trạng thái persisted và persist()', async () => {
    vi.stubGlobal('navigator', {
      storage: {
        persisted: vi.fn().mockResolvedValue(false),
        persist: vi.fn().mockResolvedValue(true),
      },
    });
    expect(await getPersistentStorageState()).toBe('prompt');
    expect(await requestPersistentStorage()).toBe('granted');
  });
});
```

- [ ] **Step 3: Chạy test mới để thấy thất bại**

Run: `npx vitest run tests/domain/stats.test.ts tests/storage/merge-and-persist.test.ts`
Expected: FAIL (chưa tồn tại `src/domain/stats.ts`, `src/storage/persist.ts`, `mergeDuplicateQuestions`).

- [ ] **Step 4: Cài đặt `src/domain/types.ts`, `src/domain/stats.ts`, `src/storage/persist.ts` và mở rộng `src/storage/repo.ts`**

Trong `src/domain/types.ts`, thêm `reducedMotion?: boolean;` vào `SettingsRecord` và `reducedMotion: false,` vào `DEFAULT_SETTINGS`:

```ts
export interface SettingsRecord {
  key: 'main';
  theme: 'light' | 'dark' | 'system';
  fontScale: number;
  dailyGoal: number;
  newPerDay: number;
  streak: number;
  lastStudyDate: string | null;
  lastBackupAt: number | null;
  /** Tắt hiệu ứng chuyển động theo lựa chọn người dùng (ngoài cài đặt thiết bị). */
  reducedMotion?: boolean;
}

export const DEFAULT_SETTINGS: SettingsRecord = {
  key: 'main',
  theme: 'system',
  fontScale: 1,
  dailyGoal: 20,
  newPerDay: 20,
  streak: 0,
  lastStudyDate: null,
  lastBackupAt: null,
  reducedMotion: false,
};
```

Tạo `src/domain/stats.ts`:

```ts
import { addDays, todayString } from './dates';
import { statusOf } from './leitner';
import type { AttemptRecord, ProgressRecord, Question, SettingsRecord } from './types';

const DAY_MS = 86_400_000;
const BACKUP_REMINDER_DAYS = 7;
const UNSAVED_ANSWER_THRESHOLD = 20;

export interface ProgressBreakdown {
  total: number;
  unseen: number;
  learning: number;
  mastered: number;
}

export function computeBreakdown(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
): ProgressBreakdown {
  let unseen = 0;
  let learning = 0;
  let mastered = 0;
  for (const q of questions) {
    const p = progress.get(q.id);
    const st = statusOf(p?.box ?? 0);
    if (st === 'mastered') mastered++;
    else if (st === 'learning') learning++;
    else unseen++;
  }
  return { total: questions.length, unseen, learning, mastered };
}

export function computeEffectiveStreak(
  lastStudyDate: string | null,
  streak: number,
  today: string,
): number {
  if (!lastStudyDate || streak <= 0) return 0;
  if (lastStudyDate === today || lastStudyDate === addDays(today, -1)) return streak;
  return 0;
}

export function daysSinceStudy(lastStudyDate: string | null, today: string): number | null {
  if (!lastStudyDate) return null;
  const a = Date.parse(`${lastStudyDate}T00:00:00Z`);
  const b = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.round((b - a) / DAY_MS));
}

function attemptDate(a: AttemptRecord): string {
  return todayString(new Date(a.finishedAt ?? a.startedAt));
}

function completedAttempts(attempts: AttemptRecord[]): AttemptRecord[] {
  return attempts.filter((a) => !a.inProgress);
}

export function countAnsweredToday(attempts: AttemptRecord[], today: string): number {
  let sum = 0;
  for (const a of completedAttempts(attempts)) {
    if (attemptDate(a) === today) sum += a.items.length;
  }
  return sum;
}

export function bestExamScore(
  attempts: AttemptRecord[],
): { score: number; total: number; score10: number; attemptId: string } | null {
  let best: { score: number; total: number; score10: number; attemptId: string } | null = null;
  for (const a of completedAttempts(attempts)) {
    if (a.mode !== 'exam' || a.total <= 0) continue;
    const score10 = Math.round((a.score / a.total) * 100) / 10;
    if (!best || score10 > best.score10 || (score10 === best.score10 && a.total > best.total)) {
      best = { score: a.score, total: a.total, score10, attemptId: a.id };
    }
  }
  return best;
}

export interface AccuracyPoint {
  date: string;
  correct: number;
  total: number;
  pct: number;
}

export function accuracyOverTime(
  attempts: AttemptRecord[],
  days: number,
  today: string,
): AccuracyPoint[] {
  const safeDays = Math.max(1, days);
  const start = addDays(today, -(safeDays - 1));
  const byDay = new Map<string, { correct: number; total: number }>();
  for (const a of completedAttempts(attempts)) {
    const d = attemptDate(a);
    if (d < start || d > today) continue;
    const cur = byDay.get(d) ?? { correct: 0, total: 0 };
    for (const item of a.items) {
      cur.total++;
      if (item.correct) cur.correct++;
    }
    byDay.set(d, cur);
  }
  const out: AccuracyPoint[] = [];
  for (let i = 0; i < safeDays; i++) {
    const date = addDays(start, i);
    const v = byDay.get(date);
    if (v && v.total > 0) {
      out.push({ date, correct: v.correct, total: v.total, pct: Math.round((v.correct / v.total) * 100) });
    }
  }
  return out;
}

export interface HeatmapCell {
  date: string;
  count: number;
  durationMs: number;
  level: 0 | 1 | 2 | 3 | 4;
}

function heatLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count < 5) return 1;
  if (count < 10) return 2;
  if (count < 20) return 3;
  return 4;
}

export function dailyStudyHeatmap(
  attempts: AttemptRecord[],
  weeks: number,
  today: string,
): HeatmapCell[] {
  const totalDays = Math.max(1, weeks) * 7;
  const start = addDays(today, -(totalDays - 1));
  const byDay = new Map<string, { count: number; durationMs: number }>();
  for (const a of completedAttempts(attempts)) {
    const d = attemptDate(a);
    if (d < start || d > today) continue;
    const cur = byDay.get(d) ?? { count: 0, durationMs: 0 };
    cur.count += a.items.length;
    cur.durationMs += Math.max(0, Number.isFinite(a.durationMs) ? a.durationMs : 0);
    byDay.set(d, cur);
  }
  const cells: HeatmapCell[] = [];
  for (let i = 0; i < totalDays; i++) {
    const date = addDays(start, i);
    const v = byDay.get(date) ?? { count: 0, durationMs: 0 };
    cells.push({ date, count: v.count, durationMs: v.durationMs, level: heatLevel(v.count) });
  }
  return cells;
}

export interface DailyTimePoint {
  date: string;
  durationMs: number;
  minutes: number;
}

export function dailyStudyTime(
  attempts: AttemptRecord[],
  days: number,
  today: string,
): DailyTimePoint[] {
  const safeDays = Math.max(1, days);
  const start = addDays(today, -(safeDays - 1));
  const byDay = new Map<string, number>();
  for (const a of completedAttempts(attempts)) {
    const d = attemptDate(a);
    if (d < start || d > today) continue;
    const dur = Math.max(0, Number.isFinite(a.durationMs) ? a.durationMs : 0);
    byDay.set(d, (byDay.get(d) ?? 0) + dur);
  }
  const out: DailyTimePoint[] = [];
  for (let i = 0; i < safeDays; i++) {
    const date = addDays(start, i);
    const durationMs = byDay.get(date) ?? 0;
    out.push({ date, durationMs, minutes: Math.round(durationMs / 60_000) });
  }
  return out;
}

export interface RankedQuestion {
  question: Question;
  progress: ProgressRecord;
}

export function hardestQuestions(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  limit = 5,
): RankedQuestion[] {
  const list: RankedQuestion[] = [];
  for (const question of questions) {
    const p = progress.get(question.id);
    if (p && p.wrong > 0) list.push({ question, progress: p });
  }
  list.sort((a, b) => {
    if (b.progress.wrong !== a.progress.wrong) return b.progress.wrong - a.progress.wrong;
    const rateA = a.progress.wrong / Math.max(1, a.progress.correct + a.progress.wrong);
    const rateB = b.progress.wrong / Math.max(1, b.progress.correct + b.progress.wrong);
    return rateB - rateA;
  });
  return list.slice(0, Math.max(0, limit));
}

export function slowestQuestions(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  limit = 5,
): RankedQuestion[] {
  const list: RankedQuestion[] = [];
  for (const question of questions) {
    const p = progress.get(question.id);
    if (p && p.answered > 0 && p.avgMs > 0) list.push({ question, progress: p });
  }
  list.sort((a, b) => b.progress.avgMs - a.progress.avgMs);
  return list.slice(0, Math.max(0, limit));
}

export function overallAccuracy(attempts: AttemptRecord[]): {
  correct: number;
  total: number;
  pct: number;
} {
  let correct = 0;
  let total = 0;
  for (const a of completedAttempts(attempts)) {
    for (const item of a.items) {
      total++;
      if (item.correct) correct++;
    }
  }
  return { correct, total, pct: total === 0 ? 0 : Math.round((correct / total) * 100) };
}

export function needsBackupReminder(
  settings: Pick<SettingsRecord, 'lastBackupAt'>,
  attempts: AttemptRecord[],
  questionCount: number,
  now: number,
): boolean {
  if (questionCount <= 0) return false;
  const thresholdMs = BACKUP_REMINDER_DAYS * DAY_MS;
  if (settings.lastBackupAt !== null) {
    return now - settings.lastBackupAt >= thresholdMs;
  }
  const done = completedAttempts(attempts);
  let totalItems = 0;
  let earliest = Infinity;
  for (const a of done) {
    totalItems += a.items.length;
    if (a.startedAt < earliest) earliest = a.startedAt;
  }
  if (totalItems >= UNSAVED_ANSWER_THRESHOLD) return true;
  return Number.isFinite(earliest) && now - earliest >= thresholdMs;
}
```

Tạo `src/storage/persist.ts`:

```ts
export type PersistentState = 'granted' | 'prompt' | 'unsupported';

export async function getPersistentStorageState(): Promise<PersistentState> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!storage || typeof storage.persisted !== 'function') return 'unsupported';
  try {
    return (await storage.persisted()) ? 'granted' : 'prompt';
  } catch {
    return 'unsupported';
  }
}

export async function requestPersistentStorage(): Promise<'granted' | 'denied' | 'unsupported'> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!storage || typeof storage.persist !== 'function') return 'unsupported';
  try {
    return (await storage.persist()) ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}
```

Trong `src/storage/repo.ts`:
- Cập nhật `loadAll` (đọc thêm `attempts` trong cùng transaction `'r'`):

```ts
export async function loadAll(db: QuizDB): Promise<{
  questions: Question[];
  progress: Map<string, ProgressRecord>;
  attempts: AttemptRecord[];
  settings: SettingsRecord;
}> {
  return db.transaction('r', db.questions, db.progress, db.attempts, db.settings, async () => ({
    questions: await listQuestions(db),
    progress: await getProgressMap(db),
    attempts: await listAttempts(db),
    settings: await getSettings(db),
  }));
}
```

- Cập nhật `getSettings` để hợp nhất `DEFAULT_SETTINGS` cho bản ghi cũ chưa có `reducedMotion`:

```ts
export async function getSettings(db: QuizDB): Promise<SettingsRecord> {
  const saved = await db.settings.get('main');
  return saved ? { ...DEFAULT_SETTINGS, ...saved } : { ...DEFAULT_SETTINGS };
}
```

- Thêm `mergeDuplicateQuestions`:

```ts
/**
 * Gộp các câu trùng (khớp fingerprint): cập nhật nội dung/đáp án/giải thích mới
 * nhưng giữ nguyên id, seq và toàn bộ tiến độ học đã có.
 */
export async function mergeDuplicateQuestions(db: QuizDB, incoming: Question[]): Promise<number> {
  if (incoming.length === 0) return 0;
  let merged = 0;
  await db.transaction('rw', db.questions, async () => {
    const existing = await db.questions.toArray();
    const byFp = new Map(existing.map((q) => [q.fingerprint, q]));
    const updates: Question[] = [];
    for (const next of incoming) {
      const fp = questionFingerprint(next.text, next.choices.map((c) => c.text));
      const old = byFp.get(fp);
      if (!old) continue;
      const mergedQ: Question = {
        ...old,
        type: next.type,
        text: next.text,
        choices: next.choices,
        correctIds: next.correctIds,
        acceptedAnswers: next.acceptedAnswers,
        explanation: next.explanation || old.explanation,
        group: next.group ?? old.group,
        image: next.image ?? old.image,
        fingerprint: fp,
      };
      byFp.set(fp, mergedQ);
      updates.push(mergedQ);
      merged++;
    }
    if (updates.length > 0) await db.questions.bulkPut(updates);
  });
  return merged;
}
```

- [ ] **Step 5: Cập nhật `AppData.tsx`, `theme.ts`, `src/index.css`, `index.html`, `tests/setup.ts`**

Trong `src/app/AppData.tsx`:
- Thêm `attempts: AttemptRecord[];` vào `interface AppData`, khởi tạo `attempts: []`, gán từ `loadAll(database)`.
- Thêm `useEffect` lắng nghe `visibilitychange` và `focus` trên `window`/`document`: khi `todayString()` thay đổi qua nửa đêm, cập nhật `today` trong state.

```ts
  useEffect(() => {
    const syncToday = () => {
      const now = todayString();
      setState((s) => (s.today === now ? s : { ...s, today: now }));
    };
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', syncToday);
    return () => {
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', syncToday);
    };
  }, []);
```

Trong `src/app/theme.ts`:

```ts
import type { SettingsRecord } from '../domain/types';

export const THEME_CACHE_KEY = 'quiz-study-ui-prefs';

export type ThemePrefs = Pick<SettingsRecord, 'theme' | 'fontScale'> & {
  reducedMotion?: boolean;
};

export function applyTheme(root: HTMLElement, s: ThemePrefs, prefersDark: boolean): boolean {
  const dark = s.theme === 'dark' || (s.theme === 'system' && prefersDark);
  root.classList.toggle('dark', dark);
  root.classList.toggle('reduce-motion', !!s.reducedMotion);
  const raw = Number.isFinite(s.fontScale) ? s.fontScale : 1;
  const scale = Math.min(1.4, Math.max(0.85, raw));
  root.style.setProperty('--font-scale', String(scale));
  return dark;
}

export function cacheThemePrefs(s: ThemePrefs): void {
  try {
    localStorage.setItem(
      THEME_CACHE_KEY,
      JSON.stringify({ theme: s.theme, fontScale: s.fontScale, reducedMotion: !!s.reducedMotion }),
    );
  } catch {
    // Bỏ qua khi chế độ riêng tư chặn localStorage.
  }
}
```

Trong `src/app/Shell.tsx`, sau khi gọi `applyTheme(...)` trong `useEffect`, gọi thêm `cacheThemePrefs(settings);` (nhập từ `./theme`).

Trong `src/index.css`, bổ sung khối `.reduce-motion` ngay cạnh `@media (prefers-reduced-motion: reduce)` và 3 animation nhẹ cho linh vật (`.anim-bounce`, `.anim-shake`, `.anim-nod`):

```css
@keyframes mascot-bounce {
  0%, 100% { transform: translateY(0); }
  45% { transform: translateY(-8px) scale(1.03); }
}
@keyframes mascot-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-5px) rotate(-2deg); }
  75% { transform: translateX(5px) rotate(2deg); }
}
@keyframes mascot-nod {
  0%, 100% { transform: rotate(0deg); }
  50% { transform: rotate(-6deg) translateY(2px); }
}

.anim-bounce { animation: mascot-bounce 0.55s ease-in-out 2; }
.anim-shake { animation: mascot-shake 0.4s ease-in-out 1; }
.anim-nod { animation: mascot-nod 2.4s ease-in-out infinite; }

.reduce-motion *,
.reduce-motion *::before,
.reduce-motion *::after {
  animation-duration: 0.01ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0.01ms !important;
  scroll-behavior: auto !important;
}
.reduce-motion .clay-press:active:not(:disabled) {
  transform: none;
}
```

Trong `index.html`, chèn script đồng bộ giao diện tức thì trước `<div id="root">` để tránh chớp sáng khi mở lại app ở chế độ tối:

```html
    <script>
      try {
        var raw = localStorage.getItem('quiz-study-ui-prefs');
        if (raw) {
          var p = JSON.parse(raw);
          var dark = p.theme === 'dark' || (p.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
          document.documentElement.classList.toggle('dark', !!dark);
          document.documentElement.classList.toggle('reduce-motion', !!p.reducedMotion);
          var sc = Number.isFinite(p.fontScale) ? Math.min(1.4, Math.max(0.85, p.fontScale)) : 1;
          document.documentElement.style.setProperty('--font-scale', String(sc));
        }
      } catch (e) {}
    </script>
```

Trong `tests/setup.ts`, thêm stub `window.scrollTo` (nếu chưa có) để khử toàn bộ cảnh báo jsdom:

```ts
import { afterEach, beforeAll } from 'vitest';

beforeAll(() => {
  if (typeof window !== 'undefined') {
    window.scrollTo = () => {};
  }
});

afterEach(async () => {
  if (typeof document === 'undefined') return;
  const { cleanup } = await import('@testing-library/react');
  cleanup();
});
```

Trong `tests/app/theme.test.ts`, bổ sung test cho `reducedMotion` và `cacheThemePrefs`:

```ts
  it('bật tắt lớp reduce-motion theo reducedMotion', () => {
    const root = document.createElement('html');
    applyTheme(root, { theme: 'light', fontScale: 1, reducedMotion: true }, false);
    expect(root.classList.contains('reduce-motion')).toBe(true);
    applyTheme(root, { theme: 'light', fontScale: 1, reducedMotion: false }, false);
    expect(root.classList.contains('reduce-motion')).toBe(false);
  });
```

- [ ] **Step 6: Chạy test, typecheck, build**

Run: `npx vitest run tests/domain/stats.test.ts tests/storage/merge-and-persist.test.ts tests/app/theme.test.ts` → PASS.
Run: `npm test && npm run typecheck && npm run build` → toàn bộ xanh (≥ 320 test, đầu ra sạch không còn dòng `Not implemented: Window's scrollTo()`).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(domain,storage): stats engine, backup reminder, duplicate merge, persist helper and reducedMotion"
```

---

### Task 2: Hệ linh vật gốc SVG 5 trạng thái + nạp ngẫu nhiên ảnh/GIF từ `assets/mascot/` + thêm biểu tượng SVG

**Files:**
- Create: `assets/mascot/README.md`, `assets/mascot/greet/.gitkeep`, `assets/mascot/correct/.gitkeep`, `assets/mascot/wrong/.gitkeep`, `assets/mascot/goal/.gitkeep`, `assets/mascot/sleepy/.gitkeep`, `src/ui/mascotAssets.ts`, `src/ui/Mascot.tsx`
- Modify: `src/ui/Icon.tsx`
- Test: `tests/ui/mascot.test.tsx`

**Interfaces:**
- Consumes: `cx` (`src/ui/cx.ts`).
- Produces:
  - `IconName` mở rộng thêm: `'settings' | 'download' | 'upload' | 'flame' | 'trophy' | 'wifiOff' | 'shield' | 'sparkles'`
  - `type MascotState = 'greet' | 'correct' | 'wrong' | 'goal' | 'sleepy'`
  - `groupMascotUrls(globMap: Record<string, string>): Record<MascotState, string[]>`
  - `pickMascotAsset(grouped: Record<MascotState, string[]>, state: MascotState, rng?: () => number): string | null`
  - `pickMascotLine(state: MascotState, rng?: () => number): string`
  - `Mascot({ state, message?, size?, assets?, rng?, className? })` (`size?: 'sm' | 'md' | 'lg'`, mặc định `'md'`)

- [ ] **Step 1: Viết test thất bại** — `tests/ui/mascot.test.tsx`

```tsx
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { groupMascotUrls, pickMascotAsset, pickMascotLine } from '../../src/ui/mascotAssets';
import { Mascot } from '../../src/ui/Mascot';

describe('mascotAssets', () => {
  it('gom đường dẫn theo đúng 5 trạng thái và bỏ qua đường dẫn lạ', () => {
    const grouped = groupMascotUrls({
      '/assets/mascot/correct/jump1.gif': '/a1.gif',
      '/assets/mascot/correct/jump2.png': '/a2.png',
      '/assets/mascot/wrong/oops.webp': '/w1.webp',
      '/assets/mascot/unknown/x.png': '/bad.png',
    });
    expect(grouped.correct).toEqual(['/a1.gif', '/a2.png']);
    expect(grouped.wrong).toEqual(['/w1.webp']);
    expect(grouped.greet).toEqual([]);
  });

  it('chọn ngẫu nhiên ảnh theo rng và trả null khi thư mục trống', () => {
    const grouped = groupMascotUrls({
      '/assets/mascot/goal/c1.png': '/c1.png',
      '/assets/mascot/goal/c2.gif': '/c2.gif',
    });
    expect(pickMascotAsset(grouped, 'goal', () => 0)).toBe('/c1.png');
    expect(pickMascotAsset(grouped, 'goal', () => 0.99)).toBe('/c2.gif');
    expect(pickMascotAsset(grouped, 'sleepy', () => 0.5)).toBeNull();
  });

  it('trả về lời thoại tiếng Việt cho cả 5 trạng thái', () => {
    for (const s of ['greet', 'correct', 'wrong', 'goal', 'sleepy'] as const) {
      expect(pickMascotLine(s, () => 0).length).toBeGreaterThan(5);
    }
  });
});

describe('Mascot component', () => {
  it('hiển thị nhân vật SVG gốc kèm lời thoại khi chưa có ảnh tuỳ biến', () => {
    const { container } = render(
      <Mascot state="correct" message="Quá đỉnh!" assets={{ greet: [], correct: [], wrong: [], goal: [], sleepy: [] }} />,
    );
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('Quá đỉnh!')).toBeTruthy();
  });

  it('dùng ảnh tuỳ biến khi thư mục trạng thái có ảnh', () => {
    render(
      <Mascot
        state="wrong"
        assets={{ greet: [], correct: [], wrong: ['/custom/oops.gif'], goal: [], sleepy: [] }}
        rng={() => 0}
      />,
    );
    const img = screen.getByRole('img', { name: /Linh vật/ });
    expect(img.getAttribute('src')).toBe('/custom/oops.gif');
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/ui/mascot.test.tsx` → FAIL (chưa có `mascotAssets` và `Mascot`).

- [ ] **Step 3: Tạo thư mục `assets/mascot/` và `assets/mascot/README.md`**

Tạo 5 file giữ thư mục rỗng `.gitkeep` trong:
- `assets/mascot/greet/.gitkeep`
- `assets/mascot/correct/.gitkeep`
- `assets/mascot/wrong/.gitkeep`
- `assets/mascot/goal/.gitkeep`
- `assets/mascot/sleepy/.gitkeep`

Thêm vào `.gitignore` hai dòng để ảnh cá nhân chỉ nằm trên máy (giữ lại `.gitkeep` và `README.md`):

```
assets/mascot/*/*.png
assets/mascot/*/*.webp
assets/mascot/*/*.gif
assets/mascot/*/*.svg
```

Tạo `assets/mascot/README.md`:

```markdown
# Thay ảnh / GIF cho linh vật

Mỗi thư mục con ứng với một trạng thái của linh vật trong ứng dụng:

- `greet/` — Chào ở màn hình mở đầu & Trang chủ
- `correct/` — Nhảy mừng khi trả lời đúng
- `wrong/` — Ôm đầu khích lệ khi trả lời sai
- `goal/` — Vỗ tay khi hoàn thành mục tiêu ngày / kết quả tốt
- `sleepy/` — Ngủ gật khi đã nghỉ học từ 2 ngày trở lên

Gợi ý: ưu tiên `PNG`/`WebP`/`GIF` nền trong suốt, hình vuông hoặc gần vuông, mỗi file dưới ~2 MB (tối đa 8 MB để còn dùng được ngoại tuyến). Ảnh cá nhân không bị đưa vào git (xem `.gitignore`).

Cách dùng: thả một hoặc **nhiều** ảnh (`PNG`, `WebP`, `GIF`, `SVG`) vào thư mục tương ứng rồi chạy lại `npm run dev` hoặc `npm run build`. Ứng dụng tự nhận toàn bộ ảnh trong thư mục, chọn ngẫu nhiên một ảnh mỗi lần hiển thị, và tự dùng nhân vật SVG gốc khi thư mục trống.
```

- [ ] **Step 4: Mở rộng `src/ui/Icon.tsx`**

Thêm 8 biểu tượng SVG mới vào `PATHS` trong `src/ui/Icon.tsx`:

```ts
  settings: [
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z',
  ],
  download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5', 'M12 15V3'],
  upload: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm17 8-5-5-5 5', 'M12 3v12'],
  flame: ['M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4'],
  trophy: ['M6 9H4.5a2.5 2.5 0 0 1 0-5H6', 'M18 9h1.5a2.5 2.5 0 0 0 0-5H18', 'M4 22h16', 'M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22', 'M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22', 'M18 2H6v7a6 6 0 0 0 12 0V2Z'],
  wifiOff: ['M2 2 22 22', 'M8.5 16.5a5 5 0 0 1 7 0', 'M2 8.82a15 15 0 0 1 4.17-2.65', 'M10.66 5c4.01-.36 8.14.9 11.34 3.76', 'M16.85 11.25a10 10 0 0 1 2.22 1.68', 'M5 13a10 10 0 0 1 5.24-2.76', 'M12 20h.01'],
  shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z', 'm9 12 2 2 4-4'],
  sparkles: ['m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z'],
```

- [ ] **Step 5: Tạo `src/ui/mascotAssets.ts` và `src/ui/Mascot.tsx`**

Tạo `src/ui/mascotAssets.ts`:

```ts
export const MASCOT_STATES = ['greet', 'correct', 'wrong', 'goal', 'sleepy'] as const;
export type MascotState = (typeof MASCOT_STATES)[number];

export type MascotAssetMap = Record<MascotState, string[]>;

export const MASCOT_LINES: Record<MascotState, readonly string[]> = {
  greet: [
    'Chào bạn! Hôm nay làm vài câu khởi động nhé!',
    'Sẵn sàng chinh phục bộ đề chưa nào?',
    'Mỗi ngày một ít, kiến thức tự khắc dính chặt!',
  ],
  correct: [
    'Chuẩn không cần chỉnh! Tiếp đà nhé!',
    'Đỉnh quá, nhớ bài cực chắc luôn!',
    'Bắn trúng hồng tâm rồi đó!',
  ],
  wrong: [
    'Úi, suýt chút nữa! Đọc nhanh giải thích là nhớ ngay.',
    'Sai một lần để thi thật không bao giờ vấp nữa!',
    'Không sao đâu, câu này sẽ vào lịch ôn sớm cho bạn.',
  ],
  goal: [
    'Hoan hô! Bạn đã cán mốc mục tiêu rồi!',
    'Vỗ tay cực mạnh cho sự bền bỉ hôm nay!',
    'Tuyệt vời ông mặt trời! Giữ vững phong độ nhé!',
  ],
  sleepy: [
    'Khò khò… lâu rồi chưa thấy bạn ghé ôn bài đó!',
    'Dậy làm 5 câu cho nóng máy lại nào!',
    'Bộ đề nhớ bạn lắm rồi, mở ra ôn chút xíu nha!',
  ],
};

export const MASCOT_ALT: Record<MascotState, string> = {
  greet: 'Linh vật đang vẫy tay chào',
  correct: 'Linh vật đang nhảy mừng trả lời đúng',
  wrong: 'Linh vật đang ôm đầu khích lệ thử lại',
  goal: 'Linh vật đang vỗ tay chúc mừng hoàn thành mục tiêu',
  sleepy: 'Linh vật đang ngủ gật nhắc quay lại ôn bài',
};

export function emptyMascotAssets(): MascotAssetMap {
  return { greet: [], correct: [], wrong: [], goal: [], sleepy: [] };
}

export function groupMascotUrls(globMap: Record<string, string>): MascotAssetMap {
  const out = emptyMascotAssets();
  const valid = new Set<string>(MASCOT_STATES);
  for (const [path, url] of Object.entries(globMap)) {
    const m = path.match(/assets\/mascot\/([^/]+)\//i);
    const state = m?.[1]?.toLowerCase();
    if (state && valid.has(state)) {
      out[state as MascotState].push(url);
    }
  }
  for (const state of MASCOT_STATES) out[state].sort();
  return out;
}

export function pickMascotAsset(
  grouped: MascotAssetMap,
  state: MascotState,
  rng: () => number = Math.random,
): string | null {
  const list = grouped[state];
  if (!list || list.length === 0) return null;
  const idx = Math.min(list.length - 1, Math.max(0, Math.floor(rng() * list.length)));
  return list[idx] ?? null;
}

export function pickMascotLine(state: MascotState, rng: () => number = Math.random): string {
  const list = MASCOT_LINES[state];
  const idx = Math.min(list.length - 1, Math.max(0, Math.floor(rng() * list.length)));
  return list[idx]!;
}
```

Tạo `src/ui/Mascot.tsx` (dàn nhân vật gốc tinh nghịch: cậu bé đội mũ ngược tinh nghịch & bạn nhỏ màu sắc claymorphism, mỗi trạng thái 1 dáng riêng, tự nhận ảnh trong `/assets/mascot/<state>/`):

```tsx
import { useMemo } from 'react';
import { cx } from './cx';
import {
  MASCOT_ALT,
  groupMascotUrls,
  pickMascotAsset,
  pickMascotLine,
  type MascotAssetMap,
  type MascotState,
} from './mascotAssets';

const RAW_ASSETS = import.meta.glob<string>(
  '/assets/mascot/*/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
  { eager: true, import: 'default' },
);
const BUNDLED_ASSETS: MascotAssetMap = groupMascotUrls(RAW_ASSETS);

const ANIM_BY_STATE: Record<MascotState, string> = {
  greet: '',
  correct: 'anim-bounce',
  wrong: 'anim-shake',
  goal: 'anim-bounce',
  sleepy: 'anim-nod',
};

const SIZE_CLASS = {
  sm: 'size-16',
  md: 'size-24',
  lg: 'size-28',
} as const;

/** Nhân vật SVG gốc tinh nghịch (cậu bé mũ ngược & người bạn sao nhỏ), không dùng nhân vật bản quyền. */
function OriginalMascotSvg({ state, className }: { state: MascotState; className?: string }) {
  const bg =
    state === 'correct' ? '#dcfce7'
      : state === 'wrong' ? '#fee2e2'
        : state === 'goal' ? '#fef3c7'
          : state === 'sleepy' ? '#e0e7ff'
            : '#f3ecff';
  const shirt =
    state === 'correct' ? '#15803d'
      : state === 'wrong' ? '#ff5c93'
        : state === 'goal' ? '#ff8a1f'
          : state === 'sleepy' ? '#2563eb'
            : '#7c3aed';
  const cap = state === 'goal' ? '#ffc41f' : '#ff8a1f';

  return (
    <svg viewBox="0 0 120 120" role="img" aria-label={MASCOT_ALT[state]} className={className}>
      {/* Nền tròn clay */}
      <circle cx="60" cy="60" r="56" fill={bg} />
      {/* Áo */}
      <rect x="34" y="76" width="52" height="32" rx="16" fill={shirt} />
      {/* Mũ lưỡi trai đội ngược tinh nghịch */}
      <path d="M32 45 C32 24 88 24 88 45 Z" fill={cap} />
      <rect x="76" y="39" width="22" height="8" rx="4" fill="#1e1b3a" />
      {/* Đầu & tai */}
      <circle cx="31" cy="57" r="7" fill="#ffd4a8" />
      <circle cx="89" cy="57" r="7" fill="#ffd4a8" />
      <circle cx="60" cy="55" r="27" fill="#ffd4a8" />
      {/* Má hồng */}
      <circle cx="43" cy="62" r="4.5" fill="#ff8fab" opacity="0.7" />
      <circle cx="77" cy="62" r="4.5" fill="#ff8fab" opacity="0.7" />
      {/* Tóc mái nhô ra */}
      <path d="M40 36 Q48 29 56 37 Q63 29 72 36" fill="none" stroke="#1e1b3a" strokeWidth="4" strokeLinecap="round" />

      {/* Biểu cảm mắt + miệng + động tác theo trạng thái */}
      {state === 'greet' && (
        <>
          <circle cx="50" cy="53" r="3.8" fill="#1e1b3a" />
          <circle cx="70" cy="53" r="3.8" fill="#1e1b3a" />
          <circle cx="51.2" cy="51.8" r="1.2" fill="#ffffff" />
          <circle cx="71.2" cy="51.8" r="1.2" fill="#ffffff" />
          <path d="M49 65 Q60 74 71 65" fill="none" stroke="#1e1b3a" strokeWidth="3.5" strokeLinecap="round" />
          {/* Tay vẫy chào */}
          <path d="M84 84 Q102 72 98 56" fill="none" stroke="#ffd4a8" strokeWidth="9" strokeLinecap="round" />
          {/* Bạn nhỏ tròn xanh cổ vũ */}
          <circle cx="20" cy="88" r="10" fill="#2563eb" />
          <circle cx="17" cy="86" r="1.6" fill="#ffffff" />
          <circle cx="23" cy="86" r="1.6" fill="#ffffff" />
          <path d="M16.5 91 Q20 94 23.5 91" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}

      {state === 'correct' && (
        <>
          <path d="M44 54 Q50 47 56 54" fill="none" stroke="#1e1b3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M64 54 Q70 47 76 54" fill="none" stroke="#1e1b3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M48 64 Q60 76 72 64 Z" fill="#dc2626" />
          {/* Hai tay giơ cao mừng rỡ */}
          <path d="M36 82 Q22 68 26 52" fill="none" stroke="#ffd4a8" strokeWidth="8.5" strokeLinecap="round" />
          <path d="M84 82 Q98 68 94 52" fill="none" stroke="#ffd4a8" strokeWidth="8.5" strokeLinecap="round" />
          {/* Sao nhỏ lấp lánh */}
          <path d="M18 30 L21 22 L24 30 L32 33 L24 36 L21 44 L18 36 L10 33 Z" fill="#ffc41f" />
          <path d="M98 22 L100 16 L102 22 L108 24 L102 26 L100 32 L98 26 L92 24 Z" fill="#ff5c93" />
        </>
      )}

      {state === 'wrong' && (
        <>
          <path d="M45 50 L54 56 M54 50 L45 56" stroke="#1e1b3a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M66 50 L75 56 M75 50 L66 56" stroke="#1e1b3a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M51 69 Q60 63 69 69" fill="none" stroke="#1e1b3a" strokeWidth="3.4" strokeLinecap="round" />
          {/* Hai tay ôm đầu */}
          <path d="M36 82 Q22 64 36 42" fill="none" stroke="#ffd4a8" strokeWidth="8.5" strokeLinecap="round" />
          <path d="M84 82 Q98 64 84 42" fill="none" stroke="#ffd4a8" strokeWidth="8.5" strokeLinecap="round" />
          {/* Giọt mồ hôi */}
          <path d="M92 34 Q96 42 92 46 Q88 42 92 34 Z" fill="#60a5fa" />
        </>
      )}

      {state === 'goal' && (
        <>
          <path d="M44 53 Q50 46 56 53" fill="none" stroke="#1e1b3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M64 53 Q70 46 76 53" fill="none" stroke="#1e1b3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M47 63 Q60 76 73 63 Z" fill="#dc2626" />
          {/* Hai tay vỗ trước ngực */}
          <circle cx="52" cy="88" r="7" fill="#ffd4a8" />
          <circle cx="68" cy="88" r="7" fill="#ffd4a8" />
          {/* Pháo giấy nhiều màu */}
          <circle cx="20" cy="28" r="4" fill="#ff5c93" />
          <circle cx="100" cy="30" r="4" fill="#7c3aed" />
          <rect x="26" y="16" width="7" height="7" rx="2" fill="#ffc41f" transform="rotate(20 29 19)" />
          <rect x="86" y="16" width="7" height="7" rx="2" fill="#4ade80" transform="rotate(-18 89 19)" />
          {/* Bạn nhỏ đeo nơ mừng cùng */}
          <circle cx="100" cy="88" r="10" fill="#ff5c93" />
          <circle cx="97" cy="86" r="1.6" fill="#ffffff" />
          <circle cx="103" cy="86" r="1.6" fill="#ffffff" />
          <path d="M96.5 91 Q100 94 103.5 91" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}

      {state === 'sleepy' && (
        <>
          <path d="M44 55 Q50 59 56 55" fill="none" stroke="#1e1b3a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M64 55 Q70 59 76 55" fill="none" stroke="#1e1b3a" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="60" cy="67" r="4.5" fill="#1e1b3a" />
          {/* Chữ Zzz ngủ gật */}
          <text x="86" y="34" fontSize="14" fontWeight="900" fill="#7c3aed">Z</text>
          <text x="97" y="23" fontSize="11" fontWeight="900" fill="#2563eb">z</text>
        </>
      )}
    </svg>
  );
}

export function Mascot({
  state,
  message,
  size = 'md',
  assets = BUNDLED_ASSETS,
  rng = Math.random,
  className,
}: {
  state: MascotState;
  message?: string;
  size?: keyof typeof SIZE_CLASS;
  assets?: MascotAssetMap;
  rng?: () => number;
  className?: string;
}) {
  const customSrc = useMemo(() => pickMascotAsset(assets, state, rng), [assets, state, rng]);
  const line = useMemo(() => message ?? pickMascotLine(state, rng), [message, state, rng]);

  return (
    <div className={cx('flex items-center gap-3', className)}>
      <div className={cx('shrink-0', SIZE_CLASS[size], ANIM_BY_STATE[state])}>
        {customSrc ? (
          <img
            src={customSrc}
            alt={MASCOT_ALT[state]}
            className="size-full rounded-2xl object-contain"
          />
        ) : (
          <OriginalMascotSvg state={state} className="size-full" />
        )}
      </div>
      <div className="clay-inset flex-1 bg-surface-2 px-4 py-2.5 text-sm font-bold text-ink">
        {line}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Chạy test, typecheck, build**

Run: `npx vitest run tests/ui/mascot.test.tsx` → PASS.
Run: `npm test && npm run typecheck && npm run build` → toàn bộ xanh.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(ui): original 5-state SVG mascot with custom assets/mascot loader and new icons"
```

---

### Task 3: Màn hình chào (Welcome) & Trang chủ Dashboard đầy đủ (`WelcomeScreen`, `HomeScreen`)

**Files:**
- Create: `src/features/welcome/demoData.ts`, `src/features/welcome/WelcomeScreen.tsx`
- Modify: `src/features/home/HomeScreen.tsx`
- Test: `tests/features/welcome-dashboard.test.tsx`

**Interfaces:**
- Consumes: `useAppData` (`src/app/AppData.tsx`); `navigate` (`src/app/route.ts`); `buildReviewQueue`, `countBySource`, `practiceConfigToParams` (`src/domain/session.ts`); `formatScore10` (`src/domain/session.ts`); `computeBreakdown`, `computeEffectiveStreak`, `countAnsweredToday`, `bestExamScore`, `daysSinceStudy`, `needsBackupReminder` (`src/domain/stats.ts`); `Mascot` (`src/ui/Mascot.tsx`); `Button`, `Card`, `ProgressBar` (`src/ui/Clay.tsx`); `Icon` (`src/ui/Icon.tsx`).
- Produces:
  - `WelcomeScreen()` (hiển thị khi `questions.length === 0`, chứa linh vật `greet`, nút `"Bắt đầu học / Nhập đề"`, thẻ môn học xem trước mẫu, demo theo dõi tiến độ mẫu, thẻ thành tích khởi đầu + lời nhắn động lực; tuyệt đối không có lời chứng thực của người khác).
  - `HomeScreen()` (chuyển mượt sang Dashboard thật khi có dữ liệu: nhắc sao lưu > 7 ngày, thẻ "Hôm nay" với linh vật ngữ cảnh `goal`/`sleepy`/`greet`, thanh tiến độ 3 mức Chưa học / Đang học / Đã thuộc, nút `"Học tiếp"` tôn trọng `settings.newPerDay` và `"Ôn câu đến hạn"`, thẻ thành tích thật).

- [ ] **Step 1: Viết test thất bại** — `tests/features/welcome-dashboard.test.tsx`

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { HomeScreen } from '../../src/features/home/HomeScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, recordAnswer, saveAttempt, updateSettings } from '../../src/storage/repo';
import { todayString } from '../../src/domain/dates';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';

function makeItem(id: string, prev: 'correct' | 'wrong' | null = null): ImportItem {
  const question: Question = {
    id,
    type: 'single',
    text: `Câu hỏi ${id}?`,
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
  };
  return { question, previousResult: prev };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  window.location.hash = '#/';
  db = new QuizDB(`home-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('WelcomeScreen (khi chưa có dữ liệu)', () => {
  it('hiển thị màn chào có linh vật, nút Nhập đề, thẻ môn học mẫu và demo tiến độ', async () => {
    render(
      <AppDataProvider db={db}>
        <HomeScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByRole('heading', { name: /Ôn luyện trắc nghiệm/ })).toBeTruthy();
    expect(screen.getByText(/Bản xem trước mẫu/)).toBeTruthy();
    expect(screen.getByText(/Theo dõi tiến độ/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /Bắt đầu học \/ Nhập đề/ }));
    expect(window.location.hash).toBe('#/import');
  });
});

describe('HomeScreen Dashboard (khi đã có dữ liệu thật)', () => {
  it('hiển thị thẻ Hôm nay, tiến độ 3 trạng thái, điểm thi cao nhất và nút Học tiếp / Ôn câu đến hạn', async () => {
    const today = todayString();
    await addQuestions(db, [makeItem('1', 'wrong'), makeItem('2'), makeItem('3')], today);
    await recordAnswer(db, '2', true, 1200, today, Date.now());
    await updateSettings(db, { dailyGoal: 10, newPerDay: 5, lastBackupAt: Date.now() });
    const exam: AttemptRecord = {
      id: 'ex1',
      mode: 'exam',
      startedAt: Date.now() - 30_000,
      finishedAt: Date.now(),
      durationMs: 30_000,
      score: 8,
      total: 10,
      items: [{ questionId: '2', answer: ['a'], correct: true, ms: 3000 }],
      inProgress: false,
    };
    await saveAttempt(db, exam);

    render(
      <AppDataProvider db={db}>
        <HomeScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Hôm nay' })).toBeTruthy();
    expect(screen.getByText(/1\/10 câu/)).toBeTruthy();
    expect(screen.getByText('8,0')).toBeTruthy();
    expect(screen.getByText(/Chưa học/)).toBeTruthy();
    expect(screen.getByText(/Đang học/)).toBeTruthy();
    expect(screen.getByText(/Đã thuộc/)).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: /Ôn câu đến hạn/ }));
    expect(window.location.hash).toBe('#/review');
  });

  it('hiện lời nhắc sao lưu khi quá 7 ngày chưa xuất file', async () => {
    const today = todayString();
    await addQuestions(db, [makeItem('1')], today);
    await updateSettings(db, { lastBackupAt: Date.now() - 8 * 86_400_000 });

    render(
      <AppDataProvider db={db}>
        <HomeScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByText(/đã hơn 7 ngày chưa sao lưu/i)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /Sao lưu ngay/ }));
    expect(window.location.hash).toBe('#/settings');
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/features/welcome-dashboard.test.tsx` → FAIL (`HomeScreen` hiện chỉ là bản tối giản).

- [ ] **Step 3: Tạo `src/features/welcome/demoData.ts` và `src/features/welcome/WelcomeScreen.tsx`**

Tạo `src/features/welcome/demoData.ts`:

```ts
export const DEMO_COURSE = {
  title: 'Kinh tế chính trị Mác – Lênin',
  totalQuestions: 120,
  chapters: 6,
  unseen: 42,
  learning: 46,
  mastered: 32,
  dueToday: 9,
  dailyDone: 14,
  dailyGoal: 20,
  streak: 5,
  bestExam10: '8,5',
} as const;
```

Tạo `src/features/welcome/WelcomeScreen.tsx`:

```tsx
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
            <p className="text-2xl font-black text-green">0</p>
            <p className="text-xs font-extrabold text-ink-soft">Đã thuộc</p>
          </div>
          <div className="clay-inset bg-surface-2 p-3">
            <p className="text-2xl font-black text-blue">—</p>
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
```

- [ ] **Step 4: Cập nhật `src/features/home/HomeScreen.tsx` thành Dashboard đầy đủ**

```tsx
import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import {
  buildReviewQueue,
  countBySource,
  formatScore10,
  practiceConfigToParams,
} from '../../domain/session';
import {
  bestExamScore,
  computeBreakdown,
  computeEffectiveStreak,
  countAnsweredToday,
  daysSinceStudy,
  needsBackupReminder,
} from '../../domain/stats';
import { Button, Card, ProgressBar } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { Mascot } from '../../ui/Mascot';
import type { MascotState } from '../../ui/mascotAssets';
import { WelcomeScreen } from '../welcome/WelcomeScreen';

export function HomeScreen() {
  const { questions, progress, attempts, settings, today } = useAppData();
  const [hideBackupHint, setHideBackupHint] = useState(false);

  if (questions.length === 0) return <WelcomeScreen />;

  const due = buildReviewQueue(questions, progress, today).length;
  const breakdown = computeBreakdown(questions, progress);
  const streak = computeEffectiveStreak(settings.lastStudyDate, settings.streak, today);
  const answeredToday = countAnsweredToday(attempts, today);
  const dailyGoal = Math.max(1, settings.dailyGoal);
  const goalReached = answeredToday >= dailyGoal;
  const gapDays = daysSinceStudy(settings.lastStudyDate, today);
  const bestExam = bestExamScore(attempts);
  const counts = countBySource(questions, progress);
  const showBackupBanner =
    !hideBackupHint && needsBackupReminder(settings, attempts, questions.length, Date.now());

  const mascotState: MascotState = goalReached
    ? 'goal'
    : gapDays !== null && gapDays >= 2
      ? 'sleepy'
      : 'greet';

  const mascotMessage = goalReached
    ? `Tuyệt vời! Bạn đã hoàn thành ${answeredToday}/${dailyGoal} câu mục tiêu hôm nay.`
    : gapDays !== null && gapDays >= 2
      ? `Đã ${gapDays} ngày chưa ôn rồi đó! Làm nhanh vài câu để giữ nhịp nhé.`
      : due > 0
        ? `Hôm nay có ${due} câu đến hạn ôn — xử lý trước cho nhẹ đầu nào!`
        : `Đang rất đều tay! Tiếp tục chinh phục thêm câu mới nhé.`;

  const masteredPct = breakdown.total === 0 ? 0 : Math.round((breakdown.mastered / breakdown.total) * 100);
  const learningPct = breakdown.total === 0 ? 0 : Math.round((breakdown.learning / breakdown.total) * 100);
  const unseenPct = Math.max(0, 100 - masteredPct - learningPct);

  function continueStudy() {
    if (counts.unseen > 0) {
      navigate(
        '/practice/run',
        practiceConfigToParams({
          source: 'unseen',
          order: 'sequential',
          count: Math.max(1, settings.newPerDay),
        }),
      );
      return;
    }
    if (due > 0) {
      navigate('/review/run');
      return;
    }
    navigate('/practice');
  }

  return (
    <div className="space-y-4">
      {showBackupBanner && (
        <div
          role="region"
          aria-label="Nhắc sao lưu dữ liệu"
          className="clay flex flex-wrap items-center justify-between gap-3 bg-yellow p-4 text-night"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <Icon name="shield" className="mt-0.5 size-5" />
            <p className="text-sm font-extrabold">
              {settings.lastBackupAt === null
                ? 'Bạn chưa từng xuất file sao lưu. Hãy lưu một bản dự phòng để tránh mất tiến độ.'
                : 'Đã hơn 7 ngày chưa sao lưu dữ liệu. Xuất một bản mới cho an toàn nhé!'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="soft" onClick={() => navigate('/settings')}>
              Sao lưu ngay
            </Button>
            <button
              type="button"
              onClick={() => setHideBackupHint(true)}
              aria-label="Ẩn lời nhắc sao lưu"
              className="grid size-11 place-items-center rounded-full bg-white/40 text-night"
            >
              <Icon name="x" className="size-4" />
            </button>
          </div>
        </div>
      )}

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-black">Hôm nay</h1>
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-sm font-extrabold text-primary">
            <Icon name="flame" className="size-4" />
            Chuỗi {streak} ngày
          </span>
        </div>

        <Mascot state={mascotState} message={mascotMessage} size="sm" />

        <div className="space-y-1.5">
          <div className="flex justify-between text-sm font-extrabold">
            <span>Mục tiêu ngày</span>
            <span className="tabular-nums text-primary">{answeredToday}/{dailyGoal} câu</span>
          </div>
          <ProgressBar
            value={answeredToday}
            max={dailyGoal}
            label="Tiến độ mục tiêu ngày"
            tone={goalReached ? 'green' : 'orange'}
          />
        </div>

        <p className="text-sm font-bold text-ink-soft">
          <strong className="text-ink">{due}</strong> câu đến hạn ôn ·{' '}
          <strong className="text-ink">{counts.unseen}</strong> câu chưa làm ·{' '}
          <strong className="text-ink">{questions.length}</strong> câu trong thư viện
        </p>

        <div className="flex flex-wrap gap-3">
          <Button variant="primary" className="flex-1" onClick={continueStudy}>
            Học tiếp
          </Button>
          <Button
            variant="orange"
            className="flex-1"
            onClick={() => navigate('/review')}
          >
            Ôn câu đến hạn ({due})
          </Button>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">Tiến độ tổng</h2>
          <span className="text-sm font-extrabold text-ink-soft">{masteredPct}% đã thuộc</span>
        </div>
        <div
          role="img"
          aria-label={`Tiến độ tổng: ${breakdown.mastered} đã thuộc, ${breakdown.learning} đang học, ${breakdown.unseen} chưa học`}
          className="clay-inset flex h-4 w-full overflow-hidden bg-surface-2"
        >
          <div className="h-full bg-green" style={{ width: `${masteredPct}%` }} />
          <div className="h-full bg-yellow" style={{ width: `${learningPct}%` }} />
          <div className="h-full bg-surface-2" style={{ width: `${unseenPct}%` }} />
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-xs font-extrabold">
          <div className="rounded-2xl bg-surface-2 p-2.5">
            <p className="text-lg font-black text-ink">{breakdown.unseen}</p>
            <p className="text-ink-soft">Chưa học</p>
          </div>
          <div className="rounded-2xl bg-surface-2 p-2.5">
            <p className="text-lg font-black text-ink">{breakdown.learning}</p>
            <p className="text-ink-soft">Đang học</p>
          </div>
          <div className="rounded-2xl bg-ok-bg p-2.5">
            <p className="text-lg font-black text-ink">{breakdown.mastered}</p>
            <p className="text-ink-soft">Đã thuộc</p>
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon name="trophy" className="size-5 text-primary" />
          <h2 className="text-lg font-black">Thành tích của bạn</h2>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="clay-inset bg-surface-2 p-3">
            <p className="text-2xl font-black tabular-nums text-primary">{streak}</p>
            <p className="text-xs font-extrabold text-ink-soft">Chuỗi ngày</p>
          </div>
          <div className="clay-inset bg-surface-2 p-3">
            <p className="text-2xl font-black tabular-nums text-green">{breakdown.mastered}</p>
            <p className="text-xs font-extrabold text-ink-soft">Đã thuộc</p>
          </div>
          <div className="clay-inset bg-surface-2 p-3">
            <p className="text-2xl font-black tabular-nums text-blue">
              {bestExam ? formatScore10(bestExam.score, bestExam.total) : '—'}
            </p>
            <p className="text-xs font-extrabold text-ink-soft">Điểm thi cao nhất</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
```

- [ ] **Step 5: Chạy test, typecheck, build**

Run: `npx vitest run tests/features/welcome-dashboard.test.tsx tests/app/routes.test.tsx` → PASS.
Run: `npm test && npm run typecheck && npm run build` → toàn bộ xanh.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(home,welcome): full welcome screen with demo preview and live dashboard"
```

---

### Task 4: Tích hợp linh vật ngữ cảnh vào Luyện tập / Ôn tập / Tổng kết (`QuizRunner`, `RunSummary`, `FlashcardRun`)

**Files:**
- Modify: `src/features/run/QuizRunner.tsx`, `src/features/run/RunSummary.tsx`, `src/features/flashcard/FlashcardRun.tsx`
- Test: `tests/features/mascot-integration.test.tsx`

**Interfaces:**
- Consumes: `Mascot` (`src/ui/Mascot.tsx`); `useAppData` (`src/app/AppData.tsx`); `countAnsweredToday` (`src/domain/stats.ts`).
- Produces: Không thêm API mới; `QuizRunner` hiện `Mascot` gọn (`size="sm"`, `key={q.id}`) ở trạng thái `correct` / `wrong` ngay sau khi trả lời (tuyệt đối không chạm `ExamRun`); `RunSummary` và màn hoàn thành của `FlashcardRun` hiện `Mascot` trạng thái `goal` khi đạt kết quả tốt / hoàn thành mục tiêu ngày hoặc `greet` khi cần ôn tiếp.

- [ ] **Step 1: Viết test thất bại** — `tests/features/mascot-integration.test.tsx`

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { QuizRunner } from '../../src/features/run/QuizRunner';
import { ExamRun } from '../../src/features/exam/ExamRun';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, saveAttempt } from '../../src/storage/repo';
import { newExamInfo } from '../../src/domain/session';
import type { ImportItem, Question } from '../../src/domain/types';

const TODAY = '2026-12-11';

const Q1: Question = {
  id: 'q1',
  type: 'single',
  text: '1 + 1 = ?',
  choices: [
    { id: 'a', text: '2' },
    { id: 'b', text: '3' },
  ],
  correctIds: ['a'],
  acceptedAnswers: [],
  explanation: '',
  fingerprint: 'fp-1',
};

const items: ImportItem[] = [{ question: Q1, previousResult: null }];

let db: QuizDB;
let n = 0;
beforeEach(async () => {
  db = new QuizDB(`mascot-int-${n++}`);
  await addQuestions(db, items, TODAY);
});
afterEach(async () => {
  await db.delete();
});

describe('Tích hợp linh vật ngữ cảnh', () => {
  it('QuizRunner hiện linh vật nhảy mừng khi đúng và chúc mừng ở màn tổng kết', async () => {
    render(
      <AppDataProvider db={db}>
        <QuizRunner
          mode="practice"
          title="Luyện tập"
          questions={[Q1]}
          onExit={() => {}}
          onRetryWrong={() => {}}
        />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /2/ }));
    expect(await screen.findByRole('img', { name: /nhảy mừng/ })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    expect(await screen.findByRole('img', { name: /vỗ tay chúc mừng/ })).toBeTruthy();
  });

  it('QuizRunner hiện linh vật ôm đầu khi trả lời sai', async () => {
    render(
      <AppDataProvider db={db}>
        <QuizRunner
          mode="practice"
          title="Luyện tập"
          questions={[Q1]}
          onExit={() => {}}
          onRetryWrong={() => {}}
        />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /3/ }));
    expect(await screen.findByRole('img', { name: /ôm đầu/ })).toBeTruthy();
  });

  it('ExamRun không hiện linh vật hay phản hồi đúng/sai khi đang làm bài', async () => {
    await saveAttempt(db, {
      id: 'ex-1',
      mode: 'exam',
      startedAt: Date.now(),
      finishedAt: null,
      durationMs: 0,
      score: 0,
      total: 1,
      items: [],
      inProgress: true,
      exam: newExamInfo(['q1'], 10, Date.now()),
    });
    render(
      <AppDataProvider db={db}>
        <ExamRun id="ex-1" />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /2/ }));
    expect(screen.queryByRole('img', { name: /Linh vật/ })).toBeNull();
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/features/mascot-integration.test.tsx` → FAIL (chưa có `Mascot` trong `QuizRunner` và `RunSummary`).

- [ ] **Step 3: Gắn `Mascot` vào `QuizRunner.tsx`, `RunSummary.tsx`, `FlashcardRun.tsx`**

1. Trong `src/features/run/QuizRunner.tsx`:
   - Import `Mascot` từ `'../../ui/Mascot'`.
   - Trong vùng phản hồi (ngay sau `FeedbackBanner` và trước `FeedbackPanel`, khi `revealed && lastItem`):

```tsx
      {revealed && lastItem && (
        <Mascot
          key={`m-${q.id}`}
          state={lastItem.correct ? 'correct' : 'wrong'}
          size="sm"
        />
      )}
```

2. Trong `src/features/run/RunSummary.tsx`:
   - Import `Mascot` từ `'../../ui/Mascot'`.
   - Thêm `Mascot` bên trong `Card` tổng kết (dưới dòng `% đúng · thời gian`):
     - Nếu `pct >= 80 && s.total > 0`: `state="goal"` với lời thoại chúc mừng.
     - Ngược lại: `state="greet"` với lời thoại động viên ôn lại câu sai.

```tsx
        <Mascot
          state={s.total > 0 && pct >= 80 ? 'goal' : 'greet'}
          size="sm"
          message={
            s.total > 0 && pct >= 80
              ? 'Kết quả ấn tượng quá! Cứ giữ nhịp này là đi thi cực tự tin.'
              : 'Mỗi câu sai vừa rồi là một điểm cộng cho lần thi thật. Thử luyện lại ngay nhé!'
          }
          className="pt-2 text-left"
        />
```

3. Trong `src/features/flashcard/FlashcardRun.tsx`:
   - Import `Mascot` từ `'../../ui/Mascot'`.
   - Trong khối `if (finished)` (dưới dòng `Nhớ ... · Mơ hồ ... · Quên ...`):

```tsx
          <Mascot
            state={forgot.length === 0 ? 'goal' : 'greet'}
            size="sm"
            message={
              forgot.length === 0
                ? 'Không quên thẻ nào luôn — trí nhớ đỉnh thật!'
                : `Còn ${forgot.length} thẻ quên thôi, bấm ôn lại một vòng cho thuộc hẳn nhé!`
            }
            className="pt-2 text-left"
          />
```

- [ ] **Step 4: Chạy test, typecheck, build**

Run: `npx vitest run tests/features/mascot-integration.test.tsx tests/features/quiz-runner.test.tsx tests/features/flashcard-run.test.tsx` → PASS.
Run: `npm test && npm run typecheck && npm run build` → toàn bộ xanh.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(run,flashcard): contextual mascot feedback on practice/review and summaries"
```

---

### Task 5: Biểu đồ SVG thuần (`Charts.tsx`) và Màn hình Thống kê đầy đủ (`StatsScreen.tsx`)

**Files:**
- Create: `src/ui/Charts.tsx`
- Modify: `src/features/stats/StatsScreen.tsx`, `src/index.css` (thêm token màu 4 mức cho lịch học bảo đảm rõ nét cả sáng và tối)
- Test: `tests/features/stats.test.tsx`

**Interfaces:**
- Consumes: `AccuracyPoint`, `DailyTimePoint`, `HeatmapCell`, `accuracyOverTime`, `computeEffectiveStreak`, `dailyStudyHeatmap`, `dailyStudyTime`, `hardestQuestions`, `overallAccuracy`, `slowestQuestions` (`src/domain/stats.ts`); `formatDateVi` (`src/domain/format.ts`); `practiceConfigToParams` (`src/domain/session.ts`); `useAppData` (`src/app/AppData.tsx`); `navigate` (`src/app/route.ts`); `Button`, `Card` (`src/ui/Clay.tsx`); `EmptyState` (`src/ui/EmptyState.tsx`); `Icon` (`src/ui/Icon.tsx`).
- Produces:
  - `AccuracyChart({ points: AccuracyPoint[] })`
  - `StudyHeatmap({ cells: HeatmapCell[] })`
  - `DailyTimeChart({ points: DailyTimePoint[] })`
  - `StatsScreen()` (thay thế hoàn toàn bản giữ chỗ; hiển thị 100% tiếng Việt: Tổng quan, Tỉ lệ đúng theo thời gian, Lịch học 12 tuần qua, Thời gian học theo ngày, Câu hay sai nhất + nút luyện lại, Câu trả lời chậm nhất).

- [ ] **Step 1: Viết test thất bại** — `tests/features/stats.test.tsx`

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { StatsScreen } from '../../src/features/stats/StatsScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, recordAnswer, saveAttempt } from '../../src/storage/repo';
import { todayString } from '../../src/domain/dates';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';

function makeQ(id: string, text: string): Question {
  return {
    id,
    type: 'single',
    text,
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  window.location.hash = '#/stats';
  db = new QuizDB(`stats-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('StatsScreen', () => {
  it('hiện trạng thái rỗng rõ ràng bằng tiếng Việt khi chưa có dữ liệu', async () => {
    render(
      <AppDataProvider db={db}>
        <StatsScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Thống kê' })).toBeTruthy();
    expect(screen.queryByText(/heatmap/i)).toBeNull();
    expect(screen.getByText(/Chưa có lịch sử học/i)).toBeTruthy();
  });

  it('hiển thị đầy đủ 4 khối thống kê và danh sách câu hay sai / chậm nhất', async () => {
    const today = todayString();
    const q1 = makeQ('q1', 'Câu khó nhất trong đề?');
    const q2 = makeQ('q2', 'Câu tốn nhiều thời gian suy nghĩ nhất?');
    const items: ImportItem[] = [
      { question: q1, previousResult: null },
      { question: q2, previousResult: null },
    ];
    await addQuestions(db, items, today);
    await recordAnswer(db, 'q1', false, 3_000, today, Date.now());
    await recordAnswer(db, 'q1', false, 4_000, today, Date.now());
    await recordAnswer(db, 'q2', true, 24_000, today, Date.now());

    const att: AttemptRecord = {
      id: 'att-s1',
      mode: 'practice',
      startedAt: Date.now() - 180_000,
      finishedAt: Date.now(),
      durationMs: 180_000,
      score: 1,
      total: 3,
      items: [
        { questionId: 'q1', answer: ['b'], correct: false, ms: 3_000 },
        { questionId: 'q1', answer: ['b'], correct: false, ms: 4_000 },
        { questionId: 'q2', answer: ['a'], correct: true, ms: 24_000 },
      ],
      inProgress: false,
    };
    await saveAttempt(db, att);

    render(
      <AppDataProvider db={db}>
        <StatsScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Thống kê' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Tỉ lệ đúng theo thời gian/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Lịch học 12 tuần qua/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Thời gian học theo ngày/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Câu hay sai nhất/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Câu trả lời chậm nhất/ })).toBeTruthy();
    expect(screen.getAllByText(/Câu khó nhất trong đề/).length).toBeGreaterThan(0);
    expect(screen.getByText(/24,0 giây/)).toBeTruthy();
    expect(screen.queryByText(/heatmap/i)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: /Luyện câu hay sai/ }));
    expect(window.location.hash).toMatch(/^#\/practice\/run\?src=wrong/);
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/features/stats.test.tsx` → FAIL (`StatsScreen` vẫn là bản giữ chỗ có chữ `"heatmap"`).

- [ ] **Step 3: Thêm token màu lịch học vào `src/index.css` và tạo `src/ui/Charts.tsx`**

Trong `src/index.css`:
- Trong `:root` thêm:
  - `--heat-0: #efe9fb;`
  - `--heat-1: #d8b4fe;`
  - `--heat-2: #a855f7;`
  - `--heat-3: #7c3aed;`
  - `--heat-4: #4c1d95;`
- Trong `.dark` thêm:
  - `--heat-0: #2f2656;`
  - `--heat-1: #4c3380;`
  - `--heat-2: #7c4dff;`
  - `--heat-3: #a78bfa;`
  - `--heat-4: #ddd6fe;`
- Trong `@theme inline` thêm:
  - `--color-heat-0: var(--heat-0);`
  - `--color-heat-1: var(--heat-1);`
  - `--color-heat-2: var(--heat-2);`
  - `--color-heat-3: var(--heat-3);`
  - `--color-heat-4: var(--heat-4);`

Tạo `src/ui/Charts.tsx`:

```tsx
import { formatDateVi } from '../domain/format';
import type { AccuracyPoint, DailyTimePoint, HeatmapCell } from '../domain/stats';
import { cx } from './cx';

const HEAT_BG: Record<HeatmapCell['level'], string> = {
  0: 'bg-heat-0',
  1: 'bg-heat-1',
  2: 'bg-heat-2',
  3: 'bg-heat-3',
  4: 'bg-heat-4',
};

export function AccuracyChart({ points }: { points: AccuracyPoint[] }) {
  if (points.length === 0) {
    return <p className="text-sm font-bold text-ink-soft">Chưa có phiên học nào trong 14 ngày qua.</p>;
  }
  const w = 320;
  const h = 130;
  const padX = 24;
  const padY = 16;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const coords = points.map((p, i) => {
    const x = points.length === 1 ? padX + innerW / 2 : padX + (i / (points.length - 1)) * innerW;
    const y = padY + innerH - (Math.min(100, Math.max(0, p.pct)) / 100) * innerH;
    return { ...p, x, y };
  });
  const line = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const summary = coords.map((c) => `${formatDateVi(c.date)}: ${c.pct}%`).join('; ');

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={`Biểu đồ tỉ lệ đúng theo thời gian: ${summary}`}
        className="h-36 w-full overflow-visible"
      >
        {[0, 50, 100].map((v) => {
          const y = padY + innerH - (v / 100) * innerH;
          return (
            <g key={v}>
              <line x1={padX} y1={y} x2={w - padX} y2={y} stroke="var(--line)" strokeDasharray="3 3" />
              <text x={0} y={y + 4} fontSize="10" fontWeight="700" fill="var(--ink-soft)">{v}%</text>
            </g>
          );
        })}
        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--primary)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={line}
          />
        )}
        {coords.map((c) => (
          <circle key={c.date} cx={c.x} cy={c.y} r="5" fill="var(--orange)" stroke="var(--surface)" strokeWidth="2">
            <title>{`${formatDateVi(c.date)}: ${c.pct}% (${c.correct}/${c.total})`}</title>
          </circle>
        ))}
      </svg>
      <div className="flex justify-between text-xs font-extrabold text-ink-soft">
        <span>{formatDateVi(points[0]!.date)}</span>
        <span>{formatDateVi(points[points.length - 1]!.date)}</span>
      </div>
    </div>
  );
}

export function StudyHeatmap({ cells }: { cells: HeatmapCell[] }) {
  const activeDays = cells.filter((c) => c.count > 0).length;
  const weeks: HeatmapCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <div className="space-y-2">
      <div
        role="img"
        aria-label={`Lịch học ${weeks.length} tuần gần nhất: ${activeDays} ngày có học`}
        className="grid gap-1.5 overflow-x-auto pb-1"
        style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}
      >
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-rows-7 gap-1.5">
            {week.map((c) => (
              <div
                key={c.date}
                title={`${formatDateVi(c.date)}: ${c.count} câu`}
                className={cx('aspect-square min-w-3 rounded-md', HEAT_BG[c.level])}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between text-xs font-extrabold text-ink-soft">
        <span>{activeDays} ngày có học</span>
        <div className="flex items-center gap-1" aria-hidden="true">
          <span>Ít</span>
          {([0, 1, 2, 3, 4] as const).map((lv) => (
            <span key={lv} className={cx('inline-block size-3 rounded-sm', HEAT_BG[lv])} />
          ))}
          <span>Nhiều</span>
        </div>
      </div>
    </div>
  );
}

export function DailyTimeChart({ points }: { points: DailyTimePoint[] }) {
  const maxMin = Math.max(1, ...points.map((p) => p.minutes));
  const totalMin = points.reduce((s, p) => s + p.minutes, 0);
  const w = 320;
  const h = 110;
  const barGap = 4;
  const barW = Math.max(6, (w - barGap * (points.length - 1)) / Math.max(1, points.length));

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={`Thời gian học ${points.length} ngày qua: tổng ${totalMin} phút`}
        className="h-28 w-full"
      >
        {points.map((p, i) => {
          const barH = p.minutes === 0 ? 4 : Math.max(8, (p.minutes / maxMin) * (h - 16));
          const x = i * (barW + barGap);
          const y = h - barH;
          return (
            <rect
              key={p.date}
              x={x}
              y={y}
              width={barW}
              height={barH}
              rx={barW / 3}
              fill={p.minutes > 0 ? 'var(--blue)' : 'var(--surface-2)'}
            >
              <title>{`${formatDateVi(p.date)}: ${p.minutes} phút`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="flex justify-between text-xs font-extrabold text-ink-soft">
        <span>{points[0] ? formatDateVi(points[0].date) : ''}</span>
        <span>Tổng {totalMin} phút</span>
        <span>{points[points.length - 1] ? formatDateVi(points[points.length - 1]!.date) : ''}</span>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Thay `src/features/stats/StatsScreen.tsx` bằng màn hình Thống kê đầy đủ**

```tsx
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { practiceConfigToParams } from '../../domain/session';
import {
  accuracyOverTime,
  computeEffectiveStreak,
  dailyStudyHeatmap,
  dailyStudyTime,
  hardestQuestions,
  overallAccuracy,
  slowestQuestions,
} from '../../domain/stats';
import { AccuracyChart, DailyTimeChart, StudyHeatmap } from '../../ui/Charts';
import { Button, Card } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';

function formatSecondsVi(ms: number): string {
  return `${(ms / 1000).toFixed(1).replace('.', ',')} giây`;
}

export function StatsScreen() {
  const { questions, progress, attempts, settings, today } = useAppData();
  const completed = attempts.filter((a) => !a.inProgress);

  if (questions.length === 0 || completed.length === 0) {
    return (
      <EmptyState
        title="Thống kê"
        body={
          questions.length === 0
            ? 'Chưa có lịch sử học. Hãy nhập đề rồi làm thử vài câu để xem tiến độ của bạn.'
            : 'Chưa có lịch sử học. Hãy hoàn thành một phiên luyện tập, ôn tập hoặc thi thử để xem biểu đồ.'
        }
        action={
          <Button variant="orange" onClick={() => navigate(questions.length === 0 ? '/import' : '/practice')}>
            {questions.length === 0 ? 'Nhập đề' : 'Luyện tập ngay'}
          </Button>
        }
      />
    );
  }

  const acc = overallAccuracy(completed);
  const streak = computeEffectiveStreak(settings.lastStudyDate, settings.streak, today);
  const accSeries = accuracyOverTime(completed, 14, today);
  const heatCells = dailyStudyHeatmap(completed, 12, today);
  const timeSeries = dailyStudyTime(completed, 14, today);
  const weekMinutes = dailyStudyTime(completed, 7, today).reduce((s, p) => s + p.minutes, 0);
  const hardest = hardestQuestions(questions, progress, 5);
  const slowest = slowestQuestions(questions, progress, 5);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Thống kê</h1>

      <div className="grid grid-cols-3 gap-2.5 text-center">
        <Card className="p-3.5">
          <p className="text-2xl font-black tabular-nums text-primary">{acc.pct}%</p>
          <p className="text-xs font-extrabold text-ink-soft">Tỉ lệ đúng ({acc.correct}/{acc.total})</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-2xl font-black tabular-nums text-orange">{streak}</p>
          <p className="text-xs font-extrabold text-ink-soft">Chuỗi ngày</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-2xl font-black tabular-nums text-blue">{weekMinutes}p</p>
          <p className="text-xs font-extrabold text-ink-soft">7 ngày qua</p>
        </Card>
      </div>

      <Card className="space-y-3">
        <h2 className="text-lg font-black">Tỉ lệ đúng theo thời gian (14 ngày)</h2>
        <AccuracyChart points={accSeries} />
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-black">Lịch học 12 tuần qua</h2>
        <StudyHeatmap cells={heatCells} />
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-black">Thời gian học theo ngày (14 ngày)</h2>
        <DailyTimeChart points={timeSeries} />
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">Câu hay sai nhất</h2>
          {hardest.length > 0 && (
            <Button
              size="sm"
              variant="orange"
              onClick={() =>
                navigate(
                  '/practice/run',
                  practiceConfigToParams({ source: 'wrong', order: 'shuffle', count: 20 }),
                )
              }
            >
              Luyện câu hay sai
            </Button>
          )}
        </div>
        {hardest.length === 0 ? (
          <p className="text-sm font-bold text-ink-soft">Chưa có câu nào bị làm sai.</p>
        ) : (
          <ul className="space-y-2.5">
            {hardest.map(({ question, progress: p }) => (
              <li key={question.id} className="clay-inset bg-surface-2 p-3">
                <p className="line-clamp-2 font-bold">{question.text}</p>
                <p className="mt-1 text-xs font-extrabold text-ink-soft">
                  Sai {p.wrong} lần · Đúng {p.correct} lần
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-black">Câu trả lời chậm nhất</h2>
        {slowest.length === 0 ? (
          <p className="text-sm font-bold text-ink-soft">Chưa đủ dữ liệu thời gian trả lời.</p>
        ) : (
          <ul className="space-y-2.5">
            {slowest.map(({ question, progress: p }) => (
              <li key={question.id} className="clay-inset flex items-start justify-between gap-3 bg-surface-2 p-3">
                <p className="line-clamp-2 flex-1 font-bold">{question.text}</p>
                <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-extrabold tabular-nums text-primary">
                  {formatSecondsVi(p.avgMs)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
```

- [ ] **Step 5: Chạy test, typecheck, build**

Run: `npx vitest run tests/features/stats.test.tsx tests/app/routes.test.tsx` → PASS.
Run: `npm test && npm run typecheck && npm run build` → toàn bộ xanh.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(stats): full statistics screen with SVG charts, 12-week study calendar and question rankings"
```

---

### Task 6: Cài đặt đầy đủ, Sao lưu/Khôi phục có xem trước, Lưu trữ bền vững & Gộp câu trùng khi Nhập đề

**Files:**
- Create: `src/features/settings/SettingsScreen.tsx`
- Modify: `src/app/routes.tsx`, `src/app/Shell.tsx`, `src/features/import/ImportScreen.tsx`
- Test: `tests/features/settings.test.tsx`, `tests/features/import-merge.test.tsx`

**Interfaces:**
- Consumes: `useAppData` (`src/app/AppData.tsx`); `updateSettings`, `mergeDuplicateQuestions`, `addQuestions` (`src/storage/repo.ts`); `exportBackup`, `parseBackup`, `summarizeBackup`, `importBackup`, `BackupError` (`src/storage/backup.ts`); `getPersistentStorageState`, `requestPersistentStorage` (`src/storage/persist.ts`); `todayString` (`src/domain/dates.ts`); `formatDateVi` (`src/domain/format.ts`); `questionFingerprint` (`src/domain/normalize.ts`); `Button`, `Card`, `Chip` (`src/ui/Clay.tsx`); `Dialog` (`src/ui/Dialog.tsx`); `Icon` (`src/ui/Icon.tsx`).
- Produces:
  - Route `/settings` → `<SettingsScreen />` trong `src/app/routes.tsx`.
  - Nút biểu tượng bánh răng (`aria-label="Cài đặt"`, `size-11`) trên header `Shell.tsx` (giữ nguyên thanh điều hướng đáy đúng 5 mục) + gọi `requestPersistentStorage()` một lần an toàn khi mở app.
  - `ImportScreen.tsx` thêm lựa chọn `dupMode: 'skip' | 'merge'` khi `plan.duplicates.length > 0` (`Bỏ qua câu trùng` mặc định vs `Gộp vào câu cũ (giữ tiến độ)`).

- [ ] **Step 1: Viết test thất bại**

Tạo `tests/features/settings.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { SettingsScreen } from '../../src/features/settings/SettingsScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getSettings, listQuestions } from '../../src/storage/repo';
import { exportBackup } from '../../src/storage/backup';
import type { ImportItem, Question } from '../../src/domain/types';

const TODAY = '2026-12-11';

function makeItem(id: string): ImportItem {
  const question: Question = {
    id,
    type: 'single',
    text: `Câu ${id}?`,
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
  };
  return { question, previousResult: null };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`settings-${n++}`);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

describe('SettingsScreen', () => {
  it('chỉnh giao diện, cỡ chữ, giảm hiệu ứng, mục tiêu ngày và giới hạn câu mới', async () => {
    render(
      <AppDataProvider db={db}>
        <SettingsScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Cài đặt' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Tối' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tăng cỡ chữ' }));
    await userEvent.click(screen.getByRole('button', { name: /Giảm hiệu ứng/ }));
    await userEvent.click(screen.getByRole('button', { name: '30 câu/ngày' }));

    await waitFor(async () => {
      const s = await getSettings(db);
      expect(s.theme).toBe('dark');
      expect(s.fontScale).toBeCloseTo(1.05, 2);
      expect(s.reducedMotion).toBe(true);
      expect(s.dailyGoal).toBe(30);
    });
  });

  it('xuất sao lưu cập nhật lastBackupAt; khôi phục file lỗi báo lỗi không ghi đè; file hợp lệ mở hộp xác nhận kèm xem trước rồi khôi phục', async () => {
    await addQuestions(db, [makeItem('old1')], TODAY);
    const otherDb = new QuizDB(`settings-src-${n++}`);
    await addQuestions(otherDb, [makeItem('new1'), makeItem('new2')], TODAY);
    const validJson = JSON.stringify(await exportBackup(otherDb, Date.now()));
    await otherDb.delete();

    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(
      <AppDataProvider db={db}>
        <SettingsScreen />
      </AppDataProvider>,
    );
    await screen.findByRole('heading', { name: 'Cài đặt' });

    await userEvent.click(screen.getByRole('button', { name: /Xuất file sao lưu/ }));
    await waitFor(async () => {
      expect((await getSettings(db)).lastBackupAt).not.toBeNull();
    });
    expect(clickSpy).toHaveBeenCalledTimes(1);

    const fileInput = screen.getByLabelText(/Chọn file sao lưu/i) as HTMLInputElement;
    const badFile = new File(['{hỏng'], 'bad.json', { type: 'application/json' });
    Object.defineProperty(badFile, 'text', { value: async () => '{hỏng' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/JSON hợp lệ/i);
    expect((await listQuestions(db)).map((q) => q.id)).toEqual(['old1']);

    const goodFile = new File([validJson], 'backup.json', { type: 'application/json' });
    Object.defineProperty(goodFile, 'text', { value: async () => validJson });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });
    expect(await screen.findByText(/2 câu hỏi/)).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: /Xác nhận khôi phục/ }));
    await waitFor(async () => {
      expect((await listQuestions(db)).map((q) => q.id)).toEqual(['new1', 'new2']);
    });
  });
});
```

Tạo `tests/features/import-merge.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { ImportScreen } from '../../src/features/import/ImportScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listQuestions, recordAnswer } from '../../src/storage/repo';
import { parseLmsText } from '../../src/importer/lmsParser';
import { planImport } from '../../src/importer/plan';
import { COLLAPSED_SAMPLE } from '../fixtures/lms';

const TODAY = '2026-12-11';

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`import-merge-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('ImportScreen: xử lý câu trùng (Bỏ qua vs Gộp)', () => {
  it('cho chọn Gộp câu trùng: cập nhật giải thích mới nhưng giữ tiến độ đã học', async () => {
    const initial = planImport(parseLmsText(COLLAPSED_SAMPLE), new Set()).toAdd.slice(0, 1);
    await addQuestions(db, initial, TODAY);
    const id = initial[0]!.question.id;
    await recordAnswer(db, id, true, 1200, TODAY, 1000);

    render(
      <AppDataProvider db={db}>
        <ImportScreen />
      </AppDataProvider>,
    );
    const box = await screen.findByLabelText(/Văn bản đề/);
    fireEvent.change(box, { target: { value: COLLAPSED_SAMPLE } });
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích đề' }));

    expect(await screen.findByText(/1 câu trùng/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /Gộp câu trùng/ }));
    await userEvent.click(screen.getByRole('button', { name: /Lưu 9 câu và gộp 1 câu/ }));

    expect(await screen.findByRole('heading', { name: /Đã nhập 9 câu/ })).toBeTruthy();
    await waitFor(async () => {
      expect(await listQuestions(db)).toHaveLength(10);
      expect((await getProgressMap(db)).get(id)?.correct).toBe(1);
    });
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/features/settings.test.tsx tests/features/import-merge.test.tsx` → FAIL.

- [ ] **Step 3: Tạo `src/features/settings/SettingsScreen.tsx`**

```tsx
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useAppData } from '../../app/AppData';
import { todayString } from '../../domain/dates';
import { formatDateVi } from '../../domain/format';
import { needsBackupReminder } from '../../domain/stats';
import type { SettingsRecord } from '../../domain/types';
import {
  BackupError,
  exportBackup,
  importBackup,
  parseBackup,
  summarizeBackup,
  type BackupFile,
} from '../../storage/backup';
import {
  getPersistentStorageState,
  requestPersistentStorage,
  type PersistentState,
} from '../../storage/persist';
import { updateSettings } from '../../storage/repo';
import { Button, Card, Chip } from '../../ui/Clay';
import { Dialog } from '../../ui/Dialog';
import { Icon } from '../../ui/Icon';

const THEMES: Array<{ value: SettingsRecord['theme']; label: string }> = [
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
  { value: 'system', label: 'Theo thiết bị' },
];

const DAILY_GOALS = [10, 20, 30, 50] as const;
const NEW_LIMITS = [10, 20, 30, 50] as const;

function clampScale(v: number): number {
  return Math.round(Math.min(1.4, Math.max(0.85, v)) * 100) / 100;
}

export function SettingsScreen() {
  const { db, settings, attempts, questions, refresh } = useAppData();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<BackupFile | null>(null);
  const [persistState, setPersistState] = useState<PersistentState>('unsupported');
  const fileRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    void getPersistentStorageState().then((st) => {
      if (mounted.current) setPersistState(st);
    });
    return () => {
      mounted.current = false;
    };
  }, []);

  async function patch(next: Partial<SettingsRecord>) {
    setError(null);
    setStatus(null);
    try {
      await updateSettings(db, next);
      await refresh();
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Không lưu được cài đặt.');
    }
  }

  async function handleExport() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const now = Date.now();
      const backup = await exportBackup(db, now);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      try {
        const a = document.createElement('a');
        a.href = url;
        a.download = `quiz-study-backup-${todayString(new Date(now))}.json`;
        a.click();
      } finally {
        URL.revokeObjectURL(url);
      }
      await updateSettings(db, { lastBackupAt: now });
      await refresh();
      if (mounted.current) setStatus('Đã xuất file sao lưu thành công.');
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Không xuất được file sao lưu.');
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setStatus(null);
    try {
      const text = await file.text();
      const parsed = parseBackup(text);
      if (mounted.current) setPendingRestore(parsed);
    } catch (err) {
      const msg = err instanceof BackupError ? err.message : 'Không đọc được file sao lưu.';
      if (mounted.current) setError(msg);
    }
  }

  async function confirmRestore() {
    if (!pendingRestore || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      await importBackup(db, pendingRestore, todayString());
      await refresh();
      if (mounted.current) {
        setPendingRestore(null);
        setStatus('Đã khôi phục dữ liệu thành công.');
      }
    } catch (err) {
      const msg = err instanceof BackupError ? err.message : 'Khôi phục thất bại. Dữ liệu cũ vẫn an toàn.';
      if (mounted.current) {
        setPendingRestore(null);
        setError(msg);
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function enablePersist() {
    setError(null);
    const result = await requestPersistentStorage();
    if (!mounted.current) return;
    if (result === 'granted') {
      setPersistState('granted');
      setStatus('Trình duyệt đã bật lưu trữ bền vững cho dữ liệu học của bạn.');
    } else if (result === 'denied') {
      setStatus('Trình duyệt chưa cấp quyền tự động; hãy thêm ứng dụng vào màn hình chính và nhớ sao lưu định kỳ.');
    } else {
      setPersistState('unsupported');
    }
  }

  const backupDue = needsBackupReminder(settings, attempts, questions.length, Date.now());
  const scalePct = Math.round(clampScale(settings.fontScale) * 100);
  const summary = pendingRestore ? summarizeBackup(pendingRestore) : null;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Cài đặt</h1>

      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
      {status && <p role="status" className="rounded-2xl bg-ok-bg p-3 font-bold">{status}</p>}

      <Card className="space-y-4">
        <h2 className="text-lg font-black">Hiển thị & Trợ năng</h2>

        <div role="group" aria-label="Chế độ màu" className="space-y-2">
          <p className="text-sm font-extrabold text-ink-soft">Chế độ màu</p>
          <div className="flex flex-wrap gap-2">
            {THEMES.map((t) => (
              <Chip
                key={t.value}
                selected={settings.theme === t.value}
                onClick={() => void patch({ theme: t.value })}
              >
                {t.label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-extrabold text-ink-soft">Cỡ chữ</span>
            <span className="text-sm font-black tabular-nums text-primary">{scalePct}%</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="soft"
              aria-label="Giảm cỡ chữ"
              disabled={settings.fontScale <= 0.85}
              onClick={() => void patch({ fontScale: clampScale(settings.fontScale - 0.05) })}
            >
              A−
            </Button>
            <Button
              size="sm"
              variant="soft"
              aria-label="Đặt lại cỡ chữ mặc định"
              onClick={() => void patch({ fontScale: 1 })}
            >
              Mặc định
            </Button>
            <Button
              size="sm"
              variant="soft"
              aria-label="Tăng cỡ chữ"
              disabled={settings.fontScale >= 1.4}
              onClick={() => void patch({ fontScale: clampScale(settings.fontScale + 0.05) })}
            >
              A+
            </Button>
          </div>
          <p className="clay-inset bg-surface-2 p-3 text-base font-semibold">
            Ví dụ cỡ chữ khi đọc câu hỏi và lựa chọn đáp án trên màn hình điện thoại.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <p className="font-extrabold">Hiệu ứng chuyển động</p>
            <p className="text-xs font-bold text-ink-soft">
              Tự tắt khi thiết bị bật "Giảm chuyển động".
            </p>
          </div>
          <Chip
            selected={!!settings.reducedMotion}
            onClick={() => void patch({ reducedMotion: !settings.reducedMotion })}
          >
            {settings.reducedMotion ? 'Đang giảm hiệu ứng' : 'Giảm hiệu ứng'}
          </Chip>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-black">Mục tiêu học tập</h2>

        <div role="group" aria-label="Mục tiêu mỗi ngày" className="space-y-2">
          <p className="text-sm font-extrabold text-ink-soft">
            Mục tiêu mỗi ngày: <strong className="text-ink">{settings.dailyGoal} câu</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            {DAILY_GOALS.map((g) => (
              <Chip
                key={g}
                selected={settings.dailyGoal === g}
                onClick={() => void patch({ dailyGoal: g })}
              >
                {g} câu/ngày
              </Chip>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Giới hạn câu mới mỗi ngày" className="space-y-2">
          <p className="text-sm font-extrabold text-ink-soft">
            Giới hạn câu mới mỗi ngày: <strong className="text-ink">{settings.newPerDay} câu</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            {NEW_LIMITS.map((lim) => (
              <Chip
                key={lim}
                selected={settings.newPerDay === lim}
                onClick={() => void patch({ newPerDay: lim })}
              >
                {lim} câu mới
              </Chip>
            ))}
          </div>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">Sao lưu & Khôi phục</h2>
          {backupDue && (
            <span className="rounded-full bg-yellow px-3 py-1 text-xs font-extrabold text-night">
              Nên sao lưu
            </span>
          )}
        </div>
        <p className="text-sm font-bold text-ink-soft">
          Lần sao lưu gần nhất:{' '}
          <strong className="text-ink">
            {settings.lastBackupAt
              ? formatDateVi(todayString(new Date(settings.lastBackupAt)))
              : 'Chưa từng sao lưu'}
          </strong>
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="blue" disabled={busy} onClick={() => void handleExport()}>
            <Icon name="download" className="size-5" />
            Xuất file sao lưu (.json)
          </Button>
          <Button variant="soft" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Icon name="upload" className="size-5" />
            Khôi phục từ file
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            aria-label="Chọn file sao lưu JSON"
            className="sr-only"
            onChange={(e) => void handleFileSelect(e)}
          />
        </div>

        <div className="clay-inset space-y-2 bg-surface-2 p-3 text-sm">
          <div className="flex items-center gap-2 font-extrabold">
            <Icon name="shield" className="size-4 text-primary" />
            <span>
              Lưu trữ bền vững:{' '}
              {persistState === 'granted'
                ? 'Đã bật'
                : persistState === 'prompt'
                  ? 'Chưa bật'
                  : 'Trình duyệt không hỗ trợ'}
            </span>
          </div>
          {persistState === 'prompt' && (
            <Button size="sm" variant="soft" onClick={() => void enablePersist()}>
              Bật lưu trữ bền vững
            </Button>
          )}
        </div>
      </Card>

      <Dialog
        open={!!pendingRestore}
        onClose={() => { if (!busy) setPendingRestore(null); }}
        title="Xác nhận khôi phục dữ liệu"
      >
        {summary && pendingRestore && (
          <div className="space-y-4">
            <p className="font-bold">
              Bản sao lưu này sẽ thay thế toàn bộ dữ liệu hiện tại trên thiết bị:
            </p>
            <ul className="clay-inset space-y-1 bg-surface-2 p-3 text-sm font-extrabold">
              <li>{summary.questions} câu hỏi</li>
              <li>{summary.progress} bản ghi tiến độ</li>
              <li>{summary.attempts} lượt làm bài</li>
              {pendingRestore.exportedAt > 0 && (
                <li>Ngày xuất: {formatDateVi(todayString(new Date(pendingRestore.exportedAt)))}</li>
              )}
            </ul>
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="soft" disabled={busy} onClick={() => setPendingRestore(null)}>
                Huỷ
              </Button>
              <Button variant="orange" disabled={busy} onClick={() => void confirmRestore()}>
                Xác nhận khôi phục
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
```

- [ ] **Step 4: Nối `/settings` trong `src/app/routes.tsx`, cập nhật `src/app/nav.ts` và thêm nút Cài đặt + tự gọi `requestPersistentStorage` trong `src/app/Shell.tsx`**

1. Trong `src/app/routes.tsx`:
   - Import `SettingsScreen` từ `'../features/settings/SettingsScreen'`.
   - Thêm `case '/settings': return <SettingsScreen />;`.
2. Trong `src/app/nav.ts`, thêm `if (head === '/settings') return '';` vào `activeTab(path)` để không đánh dấu nhầm tab `Trang chủ` khi đang mở `/settings`.
3. Trong `src/app/Shell.tsx`:
   - Import `requestPersistentStorage` từ `'../storage/persist'` và `cacheThemePrefs` từ `'./theme'`.
   - Thêm `useEffect(() => { void requestPersistentStorage(); }, []);` (chạy 1 lần khi mở app).
   - Ở header cạnh nút đổi sáng/tối, bọc hai nút bằng `<div className="flex items-center gap-2">`:

```tsx
          <div className="flex items-center gap-2">
            <a
              href={hrefFor('/settings')}
              aria-label="Cài đặt"
              aria-current={route.path === '/settings' ? 'page' : undefined}
              className="clay clay-press grid size-11 place-items-center bg-surface text-ink"
            >
              <Icon name="settings" />
            </a>
            <button
              type="button"
              onClick={() => void toggleTheme()}
              aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              className="clay clay-press grid size-11 place-items-center bg-surface text-ink"
            >
              <Icon name={isDark ? 'sun' : 'moon'} />
            </button>
          </div>
```

- [ ] **Step 5: Thêm lựa chọn Gộp / Bỏ qua câu trùng trong `src/features/import/ImportScreen.tsx`**

Trong `src/features/import/ImportScreen.tsx`:
- Import `mergeDuplicateQuestions` từ `'../../storage/repo'`, `questionFingerprint` từ `'../../domain/normalize'`, và `type Question` từ `'../../domain/types'`.
- Thêm state `const [dupMode, setDupMode] = useState<'skip' | 'merge'>('skip');` và đổi `saved` thành `useState({ added: 0, merged: 0, wrong: 0 })`.
- Đặt lại `setDupMode('skip');` trong cả `analyze()` và `reset()`.
- Cập nhật hàm `save()`:

```ts
  async function save() {
    setSaving(true);
    setError(null);
    try {
      const today = todayString();
      if (plan.toAdd.length > 0) await addQuestions(db, plan.toAdd, today);
      let merged = 0;
      if (dupMode === 'merge' && plan.duplicates.length > 0) {
        const incoming: Question[] = plan.duplicates.map((p) => ({
          id: '',
          type: p.type,
          text: p.text,
          choices: p.choices,
          correctIds: p.correctIds,
          acceptedAnswers: p.acceptedAnswers,
          explanation: p.explanation,
          fingerprint: questionFingerprint(p.text, p.choices.map((c) => c.text)),
        }));
        merged = await mergeDuplicateQuestions(db, incoming);
      }
      await refresh();
      setSaved({
        added: plan.toAdd.length,
        merged,
        wrong: plan.toAdd.filter((i) => i.previousResult === 'wrong').length,
      });
      setStage('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không lưu được, hãy thử lại.');
    } finally {
      setSaving(false);
    }
  }
```

- Trong `stage === 'done'`, hiển thị thêm khi `saved.merged > 0`:

```tsx
        {saved.merged > 0 && (
          <p className="text-ink-soft">Đã gộp cập nhật {saved.merged} câu trùng và giữ nguyên tiến độ cũ.</p>
        )}
```

- Trong `stage === 'preview'`, ngay dưới khối tóm tắt số câu khi `plan.duplicates.length > 0`:

```tsx
      {plan.duplicates.length > 0 && (
        <div role="group" aria-label="Cách xử lý câu trùng" className="flex flex-wrap gap-2">
          <Chip selected={dupMode === 'skip'} onClick={() => setDupMode('skip')}>
            Bỏ qua câu trùng
          </Chip>
          <Chip selected={dupMode === 'merge'} onClick={() => setDupMode('merge')}>
            Gộp câu trùng (giữ tiến độ)
          </Chip>
        </div>
      )}
```

- Cập nhật nút Lưu ở thanh đáy preview:

```tsx
        <Button
          className="flex-1"
          disabled={
            saving ||
            loading ||
            !!dataError ||
            (plan.toAdd.length === 0 && (dupMode !== 'merge' || plan.duplicates.length === 0))
          }
          onClick={() => void save()}
        >
          {dupMode === 'merge' && plan.duplicates.length > 0
            ? plan.toAdd.length > 0
              ? `Lưu ${plan.toAdd.length} câu và gộp ${plan.duplicates.length} câu`
              : `Gộp ${plan.duplicates.length} câu trùng`
            : `Lưu ${plan.toAdd.length} câu vào thư viện`}
        </Button>
```

- [ ] **Step 6: Chạy test, typecheck, build**

Run: `npx vitest run tests/features/settings.test.tsx tests/features/import-merge.test.tsx tests/app/shell.test.tsx` → PASS.
Run: `npm test && npm run typecheck && npm run build` → toàn bộ xanh.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(settings,import): full settings, backup/restore preview, persistent storage and duplicate merge"
```

---

### Task 7: PWA, Cài lên màn hình chính & Chế độ ngoại tuyến (`vite-plugin-pwa`, icons, `pwa.ts`)

**Files:**
- Modify: `package.json` (cài `-D vite-plugin-pwa`), `vite.config.ts`, `index.html`, `src/app/Shell.tsx`, `src/features/settings/SettingsScreen.tsx`
- Create: `scripts/gen-pwa-icons.mjs`, `public/icons/icon.svg`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `src/vite-env.d.ts`, `src/app/pwa.ts`
- Test: `tests/app/pwa.test.ts`

**Interfaces:**
- Consumes: `Icon` (`src/ui/Icon.tsx`); `Button` (`src/ui/Clay.tsx`).
- Produces:
  - `BeforeInstallPromptEvent` & `PwaSnapshot { online: boolean; canInstall: boolean; needRefresh: boolean; offlineReady: boolean }`
  - `createPwaController(deps?)` và hook `usePwa(): PwaSnapshot & { install: () => Promise<boolean>; applyUpdate: () => Promise<void>; dismissUpdate: () => void }` (`src/app/pwa.ts`)
  - Manifest `dist/manifest.webmanifest` và Service Worker `dist/sw.js` (precache JS/CSS/HTML/Nunito woff2/icon/mascot assets).
  - Thanh thông báo ngoại tuyến gọn ở `Shell.tsx` khi mất mạng (`Đang ngoại tuyến — dữ liệu vẫn lưu trên máy`), banner cập nhật khi có phiên bản mới (`Có bản cập nhật mới` → `Cập nhật ngay`), và nút `"Cài ứng dụng lên màn hình chính"` trong `SettingsScreen.tsx` khi `canInstall === true`.

- [ ] **Step 1: Cài `vite-plugin-pwa`**

```bash
npm install -D vite-plugin-pwa
```

- [ ] **Step 2: Viết test thất bại** — `tests/app/pwa.test.ts`

```ts
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPwaController, type BeforeInstallPromptEvent } from '../../src/app/pwa';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createPwaController', () => {
  it('theo dõi trạng thái online / offline qua sự kiện trình duyệt', () => {
    const ctrl = createPwaController({ initialOnline: true });
    expect(ctrl.getSnapshot().online).toBe(true);

    window.dispatchEvent(new Event('offline'));
    expect(ctrl.getSnapshot().online).toBe(false);

    window.dispatchEvent(new Event('online'));
    expect(ctrl.getSnapshot().online).toBe(true);
    ctrl.dispose();
  });

  it('bắt beforeinstallprompt và gọi prompt() khi người dùng bấm cài đặt', async () => {
    const ctrl = createPwaController({ initialOnline: true });
    const prompt = vi.fn().mockResolvedValue(undefined);
    const ev = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
    }) as BeforeInstallPromptEvent;

    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(ctrl.getSnapshot().canInstall).toBe(true);

    const accepted = await ctrl.install();
    expect(accepted).toBe(true);
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(ctrl.getSnapshot().canInstall).toBe(false);
    ctrl.dispose();
  });

  it('bật needRefresh khi SW báo bản mới và gọi updateSW khi người dùng xác nhận', async () => {
    const updateSw = vi.fn().mockResolvedValue(undefined);
    let triggerNeedRefresh: (() => void) | undefined;
    const ctrl = createPwaController({
      initialOnline: true,
      registerSw: (cbs) => {
        triggerNeedRefresh = cbs.onNeedRefresh;
        return updateSw;
      },
    });
    expect(ctrl.getSnapshot().needRefresh).toBe(false);
    triggerNeedRefresh?.();
    expect(ctrl.getSnapshot().needRefresh).toBe(true);

    await ctrl.applyUpdate();
    expect(updateSw).toHaveBeenCalledWith(true);
    ctrl.dispose();
  });
});
```

- [ ] **Step 3: Chạy để thấy thất bại**

Run: `npx vitest run tests/app/pwa.test.ts` → FAIL (chưa có `src/app/pwa.ts`).

- [ ] **Step 4: Tạo icon PWA (`public/icons/icon.svg`, `scripts/gen-pwa-icons.mjs` → `icon-192.png`, `icon-512.png`)**

Tạo `public/icons/icon.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#8b5cf6" />
      <stop offset="100%" stop-color="#6d28d9" />
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)" />
  <rect x="44" y="44" width="424" height="424" rx="84" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="14" />
  <circle cx="256" cy="256" r="144" fill="#ffffff" />
  <path d="M188 260 L236 308 L332 204" fill="none" stroke="#15803d" stroke-width="38" stroke-linecap="round" stroke-linejoin="round" />
</svg>
```

Tạo `scripts/gen-pwa-icons.mjs` (thuần Node `node:zlib`, không cần thư viện ảnh ngoài) và chạy `node scripts/gen-pwa-icons.mjs`:

```js
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function renderIconPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const circleR = size * 0.285;
  const strokeHalf = size * 0.04;
  const p1 = [size * 0.365, size * 0.51];
  const p2 = [size * 0.46, size * 0.605];
  const p3 = [size * 0.65, size * 0.4];

  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const t = y / size;
      let r = Math.round(139 + (109 - 139) * t);
      let g = Math.round(92 + (40 - 92) * t);
      let b = Math.round(246 + (217 - 246) * t);
      const a = 255;

      if (Math.hypot(x - cx, y - cy) <= circleR) {
        r = 255; g = 255; b = 255;
        const d1 = distToSegment(x, y, p1[0], p1[1], p2[0], p2[1]);
        const d2 = distToSegment(x, y, p2[0], p2[1], p3[0], p3[1]);
        if (Math.min(d1, d2) <= strokeHalf) {
          r = 21; g = 128; b = 61;
        }
      }
      const o = row + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', renderIconPng(192));
writeFileSync('public/icons/icon-512.png', renderIconPng(512));
console.log('Generated public/icons/icon-192.png and icon-512.png');
```

- [ ] **Step 5: Cấu hình `vite.config.ts`, `src/vite-env.d.ts`, `index.html` và tạo `src/app/pwa.ts`**

Tạo `src/vite-env.d.ts`:

```ts
/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
```

Cập nhật `vite.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'Ôn luyện trắc nghiệm',
        short_name: 'Ôn trắc nghiệm',
        description: 'Ôn luyện, thi thử, flashcard và lặp lại ngắt quãng ngay trên điện thoại',
        lang: 'vi',
        start_url: './',
        display: 'standalone',
        background_color: '#fbf7ff',
        theme_color: '#7c3aed',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,gif,woff2}'],
        navigateFallback: 'index.html',
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
    passWithNoTests: true,
  },
});
```

Cập nhật `index.html` thêm hai thẻ icon trong `<head>`:

```html
    <link rel="icon" type="image/svg+xml" href="/icons/icon.svg" />
    <link rel="apple-touch-icon" href="/icons/icon-192.png" />
```

Tạo `src/app/pwa.ts`:

```ts
import { useSyncExternalStore } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaSnapshot {
  online: boolean;
  canInstall: boolean;
  needRefresh: boolean;
  offlineReady: boolean;
}

type UpdateSwFn = (reloadPage?: boolean) => Promise<void>;
type RegisterSwFn = (cbs: { onNeedRefresh: () => void; onOfflineReady: () => void }) => UpdateSwFn;

export function createPwaController(opts: {
  initialOnline?: boolean;
  registerSw?: RegisterSwFn;
} = {}) {
  let state: PwaSnapshot = {
    online: opts.initialOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true),
    canInstall: false,
    needRefresh: false,
    offlineReady: false,
  };
  let deferred: BeforeInstallPromptEvent | null = null;
  let updateSw: UpdateSwFn | null = null;
  const listeners = new Set<() => void>();

  const emit = () => {
    for (const fn of listeners) fn();
  };
  const patch = (next: Partial<PwaSnapshot>) => {
    state = { ...state, ...next };
    emit();
  };

  const onOnline = () => patch({ online: true });
  const onOffline = () => patch({ online: false });
  const onBeforeInstall = (e: Event) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    patch({ canInstall: true });
  };
  const onInstalled = () => {
    deferred = null;
    patch({ canInstall: false });
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
  }

  if (opts.registerSw) {
    updateSw = opts.registerSw({
      onNeedRefresh: () => patch({ needRefresh: true }),
      onOfflineReady: () => patch({ offlineReady: true }),
    });
  }

  return {
    getSnapshot: (): PwaSnapshot => state,
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    setUpdateSw: (fn: UpdateSwFn) => {
      updateSw = fn;
    },
    notifyNeedRefresh: () => patch({ needRefresh: true }),
    notifyOfflineReady: () => patch({ offlineReady: true }),
    install: async (): Promise<boolean> => {
      if (!deferred) return false;
      const ev = deferred;
      deferred = null;
      patch({ canInstall: false });
      try {
        await ev.prompt();
        const choice = await ev.userChoice;
        return choice.outcome === 'accepted';
      } catch {
        return false;
      }
    },
    applyUpdate: async (): Promise<void> => {
      patch({ needRefresh: false });
      if (updateSw) await updateSw(true);
    },
    dismissUpdate: () => patch({ needRefresh: false, offlineReady: false }),
    dispose: () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
        window.removeEventListener('beforeinstallprompt', onBeforeInstall);
        window.removeEventListener('appinstalled', onInstalled);
      }
      listeners.clear();
    },
  };
}

const singleton = createPwaController();
let registered = false;

export function initPwa(): void {
  if (registered || typeof window === 'undefined' || import.meta.env.VITEST) return;
  registered = true;
  void import('virtual:pwa-register')
    .then(({ registerSW }) => {
      const fn = registerSW({
        onNeedRefresh: () => singleton.notifyNeedRefresh(),
        onOfflineReady: () => singleton.notifyOfflineReady(),
      });
      singleton.setUpdateSw(fn);
    })
    .catch(() => {
      // Môi trường dev không bật SW hoặc không hỗ trợ.
    });
}

export function usePwa() {
  const snap = useSyncExternalStore(singleton.subscribe, singleton.getSnapshot, singleton.getSnapshot);
  return {
    ...snap,
    install: singleton.install,
    applyUpdate: singleton.applyUpdate,
    dismissUpdate: singleton.dismissUpdate,
  };
}
```

- [ ] **Step 6: Gắn `initPwa` vào `src/main.tsx`, thanh ngoại tuyến/cập nhật vào `Shell.tsx`, và nút Cài ứng dụng vào `SettingsScreen.tsx`**

1. Trong `src/main.tsx`: gọi `initPwa();` trước `createRoot(...)`.
2. Trong `src/app/Shell.tsx`:
   - Gọi `const pwa = usePwa();`.
   - Khi `!fullscreen && !pwa.online`, hiện thanh nhỏ trong `<main>`:

```tsx
        {!fullscreen && !pwa.online && (
          <p role="status" className="mb-3 flex items-center gap-2 rounded-2xl bg-surface-2 px-3 py-2 text-xs font-extrabold text-ink-soft">
            <Icon name="wifiOff" className="size-4" />
            Đang ngoại tuyến — dữ liệu vẫn lưu trên máy.
          </p>
        )}
        {!fullscreen && pwa.needRefresh && (
          <div role="status" className="clay mb-3 flex items-center justify-between gap-2 bg-surface p-3 text-sm font-bold">
            <span>Đã có phiên bản mới của ứng dụng.</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void pwa.applyUpdate()}
                className="min-h-11 rounded-full bg-primary px-4 font-extrabold text-on-primary"
              >
                Cập nhật
              </button>
              <button
                type="button"
                onClick={pwa.dismissUpdate}
                className="min-h-11 px-2 font-bold text-ink-soft"
              >
                Để sau
              </button>
            </div>
          </div>
        )}
```

3. Trong `src/features/settings/SettingsScreen.tsx`:
   - Import `usePwa` từ `'../../app/pwa'`.
   - Gọi `const pwa = usePwa();` và thêm khối cài đặt trước `<Dialog ...>`:

```tsx
      {pwa.canInstall && (
        <Card className="space-y-3">
          <h2 className="text-lg font-black">Cài ứng dụng</h2>
          <p className="text-sm font-bold text-ink-soft">
            Thêm lên màn hình chính để mở nhanh như ứng dụng và ôn tập hoàn toàn không cần mạng.
          </p>
          <Button variant="primary" onClick={() => void pwa.install()}>
            <Icon name="sparkles" className="size-5" />
            Cài lên màn hình chính
          </Button>
        </Card>
      )}
```

- [ ] **Step 7: Chạy test, typecheck, build và kiểm tra tệp PWA đầu ra**

Run: `npx vitest run tests/app/pwa.test.ts` → PASS.
Run: `npm test && npm run typecheck && npm run build` → PASS; xác nhận `dist/manifest.webmanifest` và `dist/sw.js` được tạo ra, `dist/sw.js` precache các tệp `.woff2` và `.js`/`.css`.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat(pwa): vite-plugin-pwa manifest, icons, service worker lifecycle and offline indicator"
```

---

### Task 8: Rà soát chất lượng Plan 3 (mở rộng route/a11y/contrast, kiểm tra thủ công 390×844 & offline, review cuối nhánh)

**Files:**
- Modify: `tests/app/routes.test.tsx`, `tests/a11y/screens.test.tsx`, `tests/ui/contrast.test.ts`
- Modify: bất kỳ file UI nào nếu `axe-core` hoặc kiểm tra tương phản báo lỗi

**Interfaces:**
- Consumes: tất cả 14 tuyến (kể cả `/settings`), `WelcomeScreen`, `HomeScreen`, `StatsScreen`, `SettingsScreen`.
- Produces: Bộ test chống hồi quy đầy đủ cho cả trạng thái rỗng và có dữ liệu thật; không thêm API mới.

- [ ] **Step 1: Mở rộng `tests/app/routes.test.tsx`**

Thêm `'/settings'` vào `PATHS` (tổng 14 tuyến) và bổ sung khối kiểm tra với dữ liệu thật đã nạp:

```tsx
import { addQuestions, recordAnswer, saveAttempt } from '../../src/storage/repo';
import { todayString } from '../../src/domain/dates';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';

const PATHS = [
  '/', '/stats', '/settings', '/import', '/library', '/practice', '/practice/run',
  '/exam', '/exam/run', '/exam/result', '/review', '/review/run', '/flashcard', '/flashcard/run',
];

const POPULATED_PATHS = ['/', '/stats', '/settings', '/practice', '/review', '/flashcard', '/library'];

const SAMPLE_Q: Question = {
  id: 'seed-1',
  type: 'single',
  text: 'Câu mẫu kiểm tra tuyến?',
  choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }],
  correctIds: ['a'],
  acceptedAnswers: [],
  explanation: '',
  fingerprint: 'fp-seed-1',
};

describe('tuyến chính khi có dữ liệu thật', () => {
  for (const p of POPULATED_PATHS) {
    it(`${p} hiển thị màn hình có dữ liệu thật và không còn chuỗi giữ chỗ`, async () => {
      const today = todayString();
      const items: ImportItem[] = [{ question: SAMPLE_Q, previousResult: 'wrong' }];
      await addQuestions(db, items, today);
      await recordAnswer(db, 'seed-1', true, 1500, today, Date.now());
      const att: AttemptRecord = {
        id: 'att-seed',
        mode: 'practice',
        startedAt: Date.now() - 10_000,
        finishedAt: Date.now(),
        durationMs: 10_000,
        score: 1,
        total: 1,
        items: [{ questionId: 'seed-1', answer: ['a'], correct: true, ms: 1500 }],
        inProgress: false,
      };
      await saveAttempt(db, att);

      render(
        <AppDataProvider db={db}>
          <Screen hash={`#${p}`} />
        </AppDataProvider>,
      );
      await screen.findAllByRole('heading');
      expect(screen.queryByText(/sẽ có ở bản sau/)).toBeNull();
      expect(screen.queryByText(/sẽ được làm trong các task kế tiếp/)).toBeNull();
    });
  }
});
```

- [ ] **Step 2: Mở rộng `tests/a11y/screens.test.tsx`**

Nhập thêm `HomeScreen`, `StatsScreen`, `SettingsScreen`, `WelcomeScreen`, `recordAnswer`, `saveAttempt`, `todayString` và thêm 4 test `axe` vào cuối `describe('axe: không có vi phạm trợ năng')`:

```tsx
  it('màn Chào mừng (WelcomeScreen)', async () => {
    const emptyDb = new QuizDB(`a11y-welcome-${n++}`);
    try {
      const { container } = render(
        <AppDataProvider db={emptyDb}>
          <WelcomeScreen />
        </AppDataProvider>,
      );
      await screen.findByRole('heading', { name: /Ôn luyện trắc nghiệm/ });
      expect(await violations(container)).toEqual([]);
    } finally {
      await emptyDb.delete();
    }
  });

  it('màn Trang chủ (Dashboard), Thống kê và Cài đặt khi có dữ liệu thật', async () => {
    const today = todayString();
    await recordAnswer(db, 'q1', false, 4000, today, Date.now());
    await saveAttempt(db, {
      id: 'att-a11y',
      mode: 'practice',
      startedAt: Date.now() - 60_000,
      finishedAt: Date.now(),
      durationMs: 60_000,
      score: 0,
      total: 1,
      items: [{ questionId: 'q1', answer: ['c'], correct: false, ms: 4000 }],
      inProgress: false,
    });

    const cases: Array<[() => ReactElement, string]> = [
      [() => <HomeScreen />, 'Hôm nay'],
      [() => <StatsScreen />, 'Thống kê'],
      [() => <SettingsScreen />, 'Cài đặt'],
    ];
    for (const [make, heading] of cases) {
      const { container, unmount } = render(<AppDataProvider db={db}>{make()}</AppDataProvider>);
      await screen.findByRole('heading', { name: heading });
      expect(await violations(container)).toEqual([]);
      unmount();
    }
  });
```

Sửa mọi vi phạm `axe` trực tiếp trong mã nguồn UI nếu có (tuyệt đối không tắt thêm luật `axe`).

- [ ] **Step 3: Kiểm tra không còn chuỗi giữ chỗ tiếng Anh / biểu tượng emoji trong `src/`**

Chạy kiểm tra nhanh:
- Không còn `"heatmap"`, `"sẽ có ở bản sau"`, `"ComingSoon"`, hay biểu tượng emoji cảnh báo trong `src/`.
- Cập nhật `tests/ui/contrast.test.ts` nếu có chỉnh màu token mới trong `src/index.css` (bảo đảm mọi cặp chữ/nền đều ≥ 4.5:1).

- [ ] **Step 4: Chạy toàn bộ test, typecheck, build**

Run: `npm test && npm run typecheck && npm run build` → PASS sạch, ghi rõ số file/số test và kích thước bundle vào báo cáo.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "test(ui): expand route smoke and axe a11y coverage for welcome, dashboard, stats and settings"
```

- [ ] **Step 6 (người điều phối, không phải người làm task): kiểm tra thủ công khổ điện thoại `390×844` & PWA**

Chạy bản build sản xuất `npx vite preview --port 5199 --strictPort` (dừng đúng PID sau khi xong), mở trình duyệt ở khung `390×844` đi hết luồng sáng & tối:
1. Màn hình chào `Welcome` (linh vật `greet`, bản xem trước mẫu, không có testimonial) → bấm `"Bắt đầu học / Nhập đề"`.
2. Nhập `COLLAPSED_SAMPLE` → quay lại Nhập lần nữa để thấy 10 câu trùng → chọn `"Gộp câu trùng"` → xác nhận giữ nguyên số câu và tiến độ.
3. Trang chủ `Dashboard` (thẻ Hôm nay, chuỗi ngày, mục tiêu ngày, tiến độ 3 mức, nút `"Học tiếp"` / `"Ôn câu đến hạn"`).
4. Luyện tập (xác nhận linh vật phản hồi đúng/sai gọn gàng trên mobile, không tràn ngang, nút ≥ 48px) → màn tổng kết có linh vật.
5. Thống kê (`Tỉ lệ đúng`, `Lịch học 12 tuần qua`, `Thời gian học`, `Câu hay sai nhất`, `Câu trả lời chậm nhất` — 0 chữ `"heatmap"`).
6. Cài đặt (chuyển Sáng/Tối, tăng/giảm cỡ chữ, bật/tắt Giảm hiệu ứng, đổi mục tiêu ngày, Xuất file sao lưu, Khôi phục file hỏng báo lỗi không mất dữ liệu, Khôi phục file hợp lệ mở Dialog xem trước).
7. Xác nhận `manifest.webmanifest` hợp lệ, Service Worker đăng ký thành công trên `vite preview`, và khi bật chế độ ngoại tuyến vẫn tải lại app được kèm thanh `"Đang ngoại tuyến — dữ liệu vẫn lưu trên máy"`.

- [ ] **Step 7 (người điều phối): review cuối nhánh Plan 3**

Tạo gói diff toàn nhánh (`5e76960..HEAD`) gửi reviewer mạnh nhất; sửa Critical/Important trong **một** đợt duy nhất + re-review theo phạm vi; chạy xác nhận trực tiếp `npm test`, `npm run typecheck`, `npm run build`; sau đó dùng `finishing-a-development-branch` để hỏi người dùng hướng gộp nhánh (`feat/foundation-core` hoặc `master`).

---

## Tự rà soát độ phủ so với spec (Plan 1 + Plan 2 + Plan 3)

| Yêu cầu trong spec | Plan / Task |
|---|---|
| Trang chủ Dashboard: thẻ Hôm nay, chuỗi ngày, mục tiêu ngày, thanh tiến độ Chưa học/Đang học/Đã thuộc, nút Học tiếp & Ôn câu đến hạn | Plan 3 · Task 1, 3 |
| Màn hình chào (Welcome): linh vật, nút Bắt đầu học/Nhập đề, thẻ môn học mẫu, demo tiến độ mẫu tự chuyển sang dữ liệu thật, thành tích + lời thoại, không testimonial | Plan 3 · Task 2, 3 |
| Linh vật SVG gốc tinh nghịch, hoạt ảnh theo ngữ cảnh (đúng/sai/hoàn thành/ngủ gật/chào), lời thoại vui, thư mục thay nhiều ảnh/GIF ngẫu nhiên `assets/mascot/<state>/` | Plan 3 · Task 2, 3, 4 |
| Thống kê: tỉ lệ đúng theo thời gian, lịch học 12 tuần, câu hay sai nhất, câu trả lời chậm nhất, thời gian học theo ngày | Plan 3 · Task 1, 5 |
| Cài đặt: giao diện sáng/tối/hệ thống, cỡ chữ chỉnh được, tắt hiệu ứng thủ công + theo thiết bị, mục tiêu ngày, giới hạn câu mới/ngày | Plan 3 · Task 1, 6 |
| Sao lưu / khôi phục có Dialog xác nhận kèm xem trước, báo lỗi file hỏng/sai phiên bản không ghi đè, nhắc sao lưu khi quá 7 ngày, xin lưu trữ bền vững (`navigator.storage.persist`) | Plan 1 · Task 8 + Plan 3 · Task 1, 3, 6 |
| Chống trùng khi nhập đề: hỏi gộp hay bỏ qua | Plan 3 · Task 1, 6 |
| PWA cài lên màn hình chính & dùng offline (`vite-plugin-pwa`, manifest, icons, SW precache phông & tài nguyên) | Plan 3 · Task 7 |
| Luyện tập, Thi thử, Ôn tập thông minh, Flashcard, Thư viện, Nhập đề, Mobile-first claymorphism | Đã hoàn thành ở Plan 1 & Plan 2 (`5e76960`) |
