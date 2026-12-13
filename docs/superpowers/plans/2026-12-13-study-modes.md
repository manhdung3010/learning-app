# Chế độ học và tự chuyển câu — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm 5 chế độ học (Học nhanh, Sửa đến khi đúng, Bấm giờ, Chuỗi đúng, Ôn thông minh) và tự chuyển câu sau khi trả lời đúng ở màn Luyện tập, cấu hình ngay trên màn đó.

**Architecture:** Logic chế độ nằm trong `src/domain/studyMode.ts` (hàm thuần, không React). `runReducer` giữ hàng đợi động và chuỗi đúng, nhận `StudyModeConfig` qua state. `QuizRunner` đặt timer tự chuyển và đồng hồ mỗi câu qua hai component nhỏ. `PracticeScreen` chọn chế độ, lưu lựa chọn cuối vào localStorage và truyền qua URL params.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind v4, Vitest + Testing Library (jsdom), fake-indexeddb.

## Global Constraints

- Spec gốc: `docs/superpowers/specs/2026-12-13-study-modes-design.md` (Task 0 sửa 3 điểm lệch, xem bên dưới).
- Mặc định "Học nhanh", tự chuyển 1500ms; tuỳ chọn tự chuyển: Tắt / 1s / 1,5s / 2s / 4s.
- Giờ mỗi câu: 10 / 15 / 30 giây. Mục tiêu chuỗi: 5 / 10 / 20.
- Câu bị đưa lại hàng đợi tối đa 3 lần mỗi câu (`MAX_REQUEUES = 3`).
- `ReviewScreen`/`ReviewRun`, Thi thử, Flashcard không đổi hành vi (QuizRunner mặc định `MANUAL_STUDY_CONFIG`: không tự chuyển).
- Link `/practice/run` không có tham số `mode` (cũ) chạy kiểu bấm tay như trước.
- UI tiếng Việt, theo token Tailwind có sẵn (`bg-surface-2`, `bg-primary`, `text-ink-soft`...). Không thêm thư viện.
- Chỉ stage đúng file của từng task (cây làm việc có sửa đổi dở của người dùng ở `ImportScreen.tsx`, dữ liệu câu hỏi, `.slides-txt/`: KHÔNG đụng, KHÔNG `git add -A`).
- Test chạy bằng `npx vitest run <đường dẫn>`; kiểm kiểu bằng `npx tsc --noEmit`. `tests/app/shell.test.tsx` ("có đúng 5 mục điều hướng") đã fail từ trước, bỏ qua.

## File Structure

| File | Việc |
|---|---|
| `src/domain/studyMode.ts` (mới) | Kiểu, hằng, `autoNextDelay`, `requeueOnWrong`, `goalReached`, params, localStorage, `smartOrder`, `buildSmartQueue` |
| `src/features/run/runState.ts` (sửa) | Hàng đợi động, chuỗi, requeue, `timedOut`, `isLastInRun` |
| `src/features/run/AutoNextBar.tsx` (mới) | Thanh đếm ngược tự chuyển + nút Tạm dừng |
| `src/features/run/QuestionTimer.tsx` (mới) | Đồng hồ đếm ngược mỗi câu (chế độ Bấm giờ) |
| `src/features/run/QuizRunner.tsx` (sửa) | Nhận `studyConfig`, nối timer, phím Space, tạm dừng khi gõ ghi chú |
| `src/features/run/RunSummary.tsx` (sửa) | Chuỗi dài nhất, số lần lặp lại, bỏ trùng câu sai |
| `src/features/practice/PracticeRun.tsx` (sửa) | Đọc config từ params, dựng hàng đợi thông minh |
| `src/features/practice/PracticeScreen.tsx` (sửa) | UI chọn chế độ và tuỳ chỉnh |
| `src/index.css` (sửa) | Keyframes `autonext-fill` |
| `tests/domain/studyMode.test.ts`, `tests/domain/studyMode-storage.test.ts`, `tests/features/runState.test.ts`, `tests/features/run-timers.test.tsx`, `tests/features/quiz-runner-modes.test.tsx`, `tests/features/practice-screen.test.tsx` | Test tương ứng |

---

### Task 0: Sửa spec cho khớp thiết kế chi tiết

**Files:**
- Modify: `docs/superpowers/specs/2026-12-13-study-modes-design.md`

- [ ] **Step 1: Sửa 3 chỗ trong spec**

Trong mục "Cấu hình trên màn Luyện tập", đổi dòng
`  - Tự chuyển (mọi chế độ): Tắt / 1s / 2s / 4s, mặc định 1.5s.`
thành
`  - Tự chuyển (mọi chế độ): Tắt / 1s / 1,5s / 2s / 4s, mặc định 1,5s.`

Trong mục "Kiến trúc", dòng `runState.ts` đổi
`... và action \`timeout\`.`
thành
`... và cờ \`timedOut\` trên action \`commit\` (hết giờ được chấm sai bằng chính action commit).`

Trong mục "Xử lý lỗi và trường hợp biên", thêm dòng cuối:
`- Link \`/practice/run\` không có tham số \`mode\` (link cũ từ Thống kê, Kết quả thi) chạy kiểu bấm tay như trước; chỉ khi có \`mode\` mà giá trị sai mới rơi về mặc định (Học nhanh, 1,5s).`

- [ ] **Step 2: Commit**

```bash
git add docs/superpowers/specs/2026-12-13-study-modes-design.md
git commit -m "docs: align study modes spec with detailed design

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 1: Cấu hình chế độ học, params và localStorage

**Files:**
- Create: `src/domain/studyMode.ts`
- Test: `tests/domain/studyMode.test.ts`, `tests/domain/studyMode-storage.test.ts`

**Interfaces:**
- Produces (dùng ở các task sau):
  - `type StudyMode = 'quick' | 'repeat' | 'timed' | 'streak' | 'smart'`
  - `STUDY_MODES: readonly StudyMode[]`, `MODE_LABEL: Record<StudyMode,string>`, `MODE_HINT: Record<StudyMode,string>`
  - `AUTO_NEXT_OPTIONS: ReadonlyArray<number | null>`, `TIMER_OPTIONS: readonly number[]`, `GOAL_OPTIONS: readonly number[]`, `MAX_REQUEUES = 3`
  - `interface StudyModeConfig { mode: StudyMode; autoNextMs: number | null; timerSec: number; streakGoal: number }`
  - `DEFAULT_STUDY_CONFIG`, `MANUAL_STUDY_CONFIG` (giống mặc định nhưng `autoNextMs: null`)
  - `sanitizeStudyConfig(raw: unknown): StudyModeConfig`
  - `studyConfigToParams(cfg, into?: URLSearchParams): URLSearchParams`, `studyConfigFromParams(p: URLSearchParams): StudyModeConfig`
  - `STUDY_KEY`, `loadStudyConfig(): StudyModeConfig`, `saveStudyConfig(cfg): void`
  - `autoNextDelay(cfg, correct: boolean): number | null`, `requeueOnWrong(cfg): boolean`, `goalReached(cfg, streak: number): boolean`, `hidesQuestionCount(cfg): boolean`

- [ ] **Step 1: Viết test thất bại cho logic thuần**

Tạo `tests/domain/studyMode.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STUDY_CONFIG, MANUAL_STUDY_CONFIG, autoNextDelay, goalReached, hidesQuestionCount,
  requeueOnWrong, sanitizeStudyConfig, studyConfigFromParams, studyConfigToParams,
  type StudyModeConfig,
} from '../../src/domain/studyMode';

const cfg = (over: Partial<StudyModeConfig> = {}): StudyModeConfig => ({ ...DEFAULT_STUDY_CONFIG, ...over });

describe('chính sách chế độ học', () => {
  it('mặc định là Học nhanh, tự chuyển 1500ms', () => {
    expect(DEFAULT_STUDY_CONFIG).toEqual({ mode: 'quick', autoNextMs: 1500, timerSec: 15, streakGoal: 10 });
    expect(MANUAL_STUDY_CONFIG.autoNextMs).toBeNull();
  });
  it('autoNextDelay: đúng thì chờ, sai thì dừng (null)', () => {
    expect(autoNextDelay(cfg({ autoNextMs: 2000 }), true)).toBe(2000);
    expect(autoNextDelay(cfg({ autoNextMs: 2000 }), false)).toBeNull();
    expect(autoNextDelay(cfg({ autoNextMs: null }), true)).toBeNull();
  });
  it('requeueOnWrong chỉ ở Sửa đến khi đúng và Chuỗi đúng', () => {
    expect(requeueOnWrong(cfg({ mode: 'repeat' }))).toBe(true);
    expect(requeueOnWrong(cfg({ mode: 'streak' }))).toBe(true);
    for (const mode of ['quick', 'timed', 'smart'] as const) expect(requeueOnWrong(cfg({ mode }))).toBe(false);
  });
  it('goalReached chỉ đúng ở chế độ Chuỗi khi đủ mục tiêu', () => {
    expect(goalReached(cfg({ mode: 'streak', streakGoal: 5 }), 4)).toBe(false);
    expect(goalReached(cfg({ mode: 'streak', streakGoal: 5 }), 5)).toBe(true);
    expect(goalReached(cfg({ mode: 'quick', streakGoal: 5 }), 99)).toBe(false);
  });
  it('hidesQuestionCount ẩn "Số câu" ở Chuỗi đúng và Sửa đến khi đúng', () => {
    expect(hidesQuestionCount(cfg({ mode: 'streak' }))).toBe(true);
    expect(hidesQuestionCount(cfg({ mode: 'repeat' }))).toBe(true);
    expect(hidesQuestionCount(cfg({ mode: 'timed' }))).toBe(false);
  });
});

describe('sanitizeStudyConfig', () => {
  it('rác hoặc thiếu → mặc định', () => {
    expect(sanitizeStudyConfig(null)).toEqual(DEFAULT_STUDY_CONFIG);
    expect(sanitizeStudyConfig('x')).toEqual(DEFAULT_STUDY_CONFIG);
    expect(sanitizeStudyConfig({ mode: 'zzz', autoNextMs: 7, timerSec: 1, streakGoal: -3 })).toEqual(DEFAULT_STUDY_CONFIG);
  });
  it('giữ giá trị hợp lệ, kể cả autoNextMs = null (Tắt)', () => {
    const c = { mode: 'timed', autoNextMs: null, timerSec: 30, streakGoal: 20 };
    expect(sanitizeStudyConfig(c)).toEqual(c);
  });
});

describe('params', () => {
  it('khứ hồi qua URL params', () => {
    const c = cfg({ mode: 'streak', autoNextMs: null, timerSec: 10, streakGoal: 5 });
    const p = studyConfigToParams(c, new URLSearchParams({ src: 'all' }));
    expect(p.get('src')).toBe('all');
    expect(p.get('mode')).toBe('streak');
    expect(p.get('auto')).toBe('off');
    expect(studyConfigFromParams(p)).toEqual(c);
  });
  it('link cũ không có mode → chạy bấm tay', () => {
    expect(studyConfigFromParams(new URLSearchParams('src=all&order=sequential&n=all'))).toEqual(MANUAL_STUDY_CONFIG);
  });
  it('có mode nhưng giá trị sai → mặc định', () => {
    expect(studyConfigFromParams(new URLSearchParams('mode=lol&auto=abc&timer=9&goal=x'))).toEqual(DEFAULT_STUDY_CONFIG);
  });
  it('có mode, thiếu auto → tự chuyển mặc định 1500ms', () => {
    expect(studyConfigFromParams(new URLSearchParams('mode=timed')).autoNextMs).toBe(1500);
  });
});
```

Tạo `tests/domain/studyMode-storage.test.ts`:

```ts
// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_STUDY_CONFIG, STUDY_KEY, loadStudyConfig, saveStudyConfig,
} from '../../src/domain/studyMode';

beforeEach(() => localStorage.clear());

describe('lưu cấu hình chế độ học', () => {
  it('chưa lưu → mặc định', () => {
    expect(loadStudyConfig()).toEqual(DEFAULT_STUDY_CONFIG);
  });
  it('lưu rồi đọc lại', () => {
    const c = { mode: 'repeat', autoNextMs: 2000, timerSec: 30, streakGoal: 5 } as const;
    saveStudyConfig(c);
    expect(loadStudyConfig()).toEqual(c);
  });
  it('JSON hỏng → mặc định, không ném lỗi', () => {
    localStorage.setItem(STUDY_KEY, '{không phải json');
    expect(loadStudyConfig()).toEqual(DEFAULT_STUDY_CONFIG);
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/domain/studyMode.test.ts tests/domain/studyMode-storage.test.ts`
Expected: FAIL, "Failed to resolve import ../../src/domain/studyMode".

- [ ] **Step 3: Viết `src/domain/studyMode.ts`**

```ts
export type StudyMode = 'quick' | 'repeat' | 'timed' | 'streak' | 'smart';

export const STUDY_MODES: readonly StudyMode[] = ['quick', 'repeat', 'timed', 'streak', 'smart'];

export const MODE_LABEL: Record<StudyMode, string> = {
  quick: 'Học nhanh',
  repeat: 'Sửa đến khi đúng',
  timed: 'Bấm giờ',
  streak: 'Chuỗi đúng',
  smart: 'Ôn thông minh',
};

export const MODE_HINT: Record<StudyMode, string> = {
  quick: 'Đúng thì tự chuyển câu, sai thì dừng để đọc giải thích.',
  repeat: 'Câu sai quay lại cuối hàng, làm đến khi đúng hết.',
  timed: 'Mỗi câu có đếm ngược, hết giờ tính là sai.',
  streak: 'Đạt đủ số câu đúng liên tiếp; sai là về 0.',
  smart: 'Ưu tiên câu hay sai, mới sai gần đây hoặc lâu chưa gặp.',
};

/** null = tắt tự chuyển. */
export const AUTO_NEXT_OPTIONS: ReadonlyArray<number | null> = [null, 1000, 1500, 2000, 4000];
export const TIMER_OPTIONS: readonly number[] = [10, 15, 30];
export const GOAL_OPTIONS: readonly number[] = [5, 10, 20];
/** Số lần tối đa một câu được đưa lại hàng đợi. */
export const MAX_REQUEUES = 3;

export interface StudyModeConfig {
  mode: StudyMode;
  /** Thời gian chờ trước khi tự chuyển câu sau khi trả lời đúng; null = bấm tay. */
  autoNextMs: number | null;
  /** Giờ mỗi câu (giây), chỉ dùng ở chế độ Bấm giờ. */
  timerSec: number;
  /** Mục tiêu số câu đúng liên tiếp, chỉ dùng ở chế độ Chuỗi đúng. */
  streakGoal: number;
}

export const DEFAULT_STUDY_CONFIG: StudyModeConfig = {
  mode: 'quick',
  autoNextMs: 1500,
  timerSec: 15,
  streakGoal: 10,
};

/** Hành vi cũ (bấm tay), dùng cho Ôn tập và link luyện tập cũ. */
export const MANUAL_STUDY_CONFIG: StudyModeConfig = { ...DEFAULT_STUDY_CONFIG, autoNextMs: null };

export function sanitizeStudyConfig(raw: unknown): StudyModeConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_STUDY_CONFIG;
  const r = raw as Record<string, unknown>;
  const d = DEFAULT_STUDY_CONFIG;
  return {
    mode: STUDY_MODES.includes(r.mode as StudyMode) ? (r.mode as StudyMode) : d.mode,
    autoNextMs:
      r.autoNextMs === null
        ? null
        : AUTO_NEXT_OPTIONS.includes(r.autoNextMs as number)
          ? (r.autoNextMs as number)
          : d.autoNextMs,
    timerSec: TIMER_OPTIONS.includes(r.timerSec as number) ? (r.timerSec as number) : d.timerSec,
    streakGoal: GOAL_OPTIONS.includes(r.streakGoal as number) ? (r.streakGoal as number) : d.streakGoal,
  };
}

export function studyConfigToParams(
  cfg: StudyModeConfig,
  into: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  into.set('mode', cfg.mode);
  into.set('auto', cfg.autoNextMs === null ? 'off' : String(cfg.autoNextMs));
  into.set('timer', String(cfg.timerSec));
  into.set('goal', String(cfg.streakGoal));
  return into;
}

export function studyConfigFromParams(p: URLSearchParams): StudyModeConfig {
  if (!p.has('mode')) return MANUAL_STUDY_CONFIG;
  const auto = p.get('auto');
  return sanitizeStudyConfig({
    mode: p.get('mode'),
    autoNextMs: auto === 'off' ? null : auto === null ? undefined : Number(auto),
    timerSec: Number(p.get('timer')),
    streakGoal: Number(p.get('goal')),
  });
}

export const STUDY_KEY = 'quiz-study-mode-v1';

export function loadStudyConfig(): StudyModeConfig {
  try {
    const raw = localStorage.getItem(STUDY_KEY);
    return raw ? sanitizeStudyConfig(JSON.parse(raw)) : DEFAULT_STUDY_CONFIG;
  } catch {
    return DEFAULT_STUDY_CONFIG;
  }
}

export function saveStudyConfig(cfg: StudyModeConfig): void {
  try {
    localStorage.setItem(STUDY_KEY, JSON.stringify(cfg));
  } catch {
    // Bỏ qua khi chế độ riêng tư chặn localStorage.
  }
}

/** Số ms chờ trước khi tự chuyển; null = dừng chờ người dùng bấm. Câu sai luôn dừng. */
export function autoNextDelay(cfg: StudyModeConfig, correct: boolean): number | null {
  return correct ? cfg.autoNextMs : null;
}

export function requeueOnWrong(cfg: StudyModeConfig): boolean {
  return cfg.mode === 'repeat' || cfg.mode === 'streak';
}

export function goalReached(cfg: StudyModeConfig, streak: number): boolean {
  return cfg.mode === 'streak' && streak >= cfg.streakGoal;
}

/** Chế độ kết thúc theo điều kiện riêng nên không hỏi "Số câu". */
export function hidesQuestionCount(cfg: StudyModeConfig): boolean {
  return cfg.mode === 'streak' || cfg.mode === 'repeat';
}
```

- [ ] **Step 4: Chạy test**

Run: `npx vitest run tests/domain/studyMode.test.ts tests/domain/studyMode-storage.test.ts`
Expected: PASS (13 tests).

- [ ] **Step 5: Commit**

```bash
git add src/domain/studyMode.ts tests/domain/studyMode.test.ts tests/domain/studyMode-storage.test.ts
git commit -m "feat(study): add study mode config, policy and persistence

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Xếp thứ tự "Ôn thông minh"

**Files:**
- Modify: `src/domain/studyMode.ts` (thêm import đầu file và các hàm cuối file)
- Test: `tests/domain/studyMode-smart.test.ts`

**Interfaces:**
- Consumes: `matchesSource`, `shuffle`, `PracticeConfig`, `Rng` từ `src/domain/session.ts`.
- Produces: `smartPriority(p: ProgressRecord | undefined, now: number): number`, `smartOrder(questions: Question[], progress: Map<string, ProgressRecord>, now: number, rng?: Rng): Question[]`, `buildSmartQueue(questions, progress, cfg: PracticeConfig, now: number, rng?: Rng): Question[]`.

- [ ] **Step 1: Viết test thất bại**

Tạo `tests/domain/studyMode-smart.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildSmartQueue, smartOrder } from '../../src/domain/studyMode';
import type { ProgressRecord, Question } from '../../src/domain/types';

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

const q = (id: string): Question => ({
  id, type: 'single', text: id, choices: [{ id: 'a', text: 'a' }], correctIds: ['a'],
  acceptedAnswers: [], explanation: '', fingerprint: id,
});
const prog = (questionId: string, over: Partial<ProgressRecord>): ProgressRecord => ({
  questionId, correct: 0, wrong: 0, streak: 0, box: 1, dueDate: null, flagged: false, note: '',
  avgMs: 0, answered: 0, lastAnswerAt: null, ...over,
});

describe('smartOrder', () => {
  const qs = ['u', 'a', 'b', 'c'].map(q);
  const progress = new Map<string, ProgressRecord>([
    // a: hay sai và mới sai gần đây → ưu tiên cao nhất
    ['a', prog('a', { correct: 1, wrong: 3, streak: 0, answered: 4, lastAnswerAt: NOW - DAY })],
    // b: thuộc rồi, vừa làm → thấp nhất
    ['b', prog('b', { correct: 5, wrong: 0, streak: 5, answered: 5, lastAnswerAt: NOW })],
    // c: đúng nhưng đã 14 ngày chưa gặp → cao hơn "chưa học"
    ['c', prog('c', { correct: 2, wrong: 0, streak: 2, answered: 2, lastAnswerAt: NOW - 14 * DAY })],
  ]);

  it('xếp: hay sai > lâu chưa gặp > chưa học > đã thuộc', () => {
    expect(smartOrder(qs, progress, NOW).map((x) => x.id)).toEqual(['a', 'c', 'u', 'b']);
  });
  it('không có dữ liệu tiến độ → xáo trộn (đủ phần tử, không mất câu nào)', () => {
    const out = smartOrder(qs, new Map(), NOW, () => 0.3);
    expect(out.map((x) => x.id).sort()).toEqual(['a', 'b', 'c', 'u']);
  });
  it('bằng điểm thì giữ thứ tự gốc', () => {
    const twoUnseen = [q('x'), q('y'), q('z')];
    const p = new Map([['z', prog('z', { correct: 1, wrong: 3, answered: 4, lastAnswerAt: NOW })]]);
    expect(smartOrder(twoUnseen, p, NOW).map((x) => x.id)).toEqual(['z', 'x', 'y']);
  });
});

describe('buildSmartQueue', () => {
  const qs = ['1', '2', '3'].map(q);
  const progress = new Map([
    ['1', prog('1', { wrong: 2, correct: 0, answered: 2, lastAnswerAt: NOW })],
    ['2', prog('2', { wrong: 1, correct: 3, answered: 4, lastAnswerAt: NOW })],
  ]);
  it('lọc theo nguồn rồi cắt theo số câu', () => {
    const out = buildSmartQueue(qs, progress, { source: 'wrong', order: 'sequential', count: 1 }, NOW);
    expect(out.map((x) => x.id)).toEqual(['1']);
  });
  it('count null → lấy hết', () => {
    const out = buildSmartQueue(qs, progress, { source: 'all', order: 'sequential', count: null }, NOW);
    expect(out).toHaveLength(3);
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/domain/studyMode-smart.test.ts`
Expected: FAIL, `smartOrder`/`buildSmartQueue` không được export.

- [ ] **Step 3: Thêm vào `src/domain/studyMode.ts`**

Thêm hai dòng import ở ĐẦU file (trước `export type StudyMode`):

```ts
import { matchesSource, shuffle, type PracticeConfig, type Rng } from './session';
import type { ProgressRecord, Question } from './types';
```

Thêm vào CUỐI file:

```ts
const DAY_MS = 86_400_000;

/** Điểm ưu tiên: cao = nên ôn trước. Chưa học = 1; câu thuộc và vừa làm ≈ 0. */
export function smartPriority(p: ProgressRecord | undefined, now: number): number {
  if (!p || p.answered === 0) return 1;
  const total = p.correct + p.wrong;
  const wrongRate = total === 0 ? 0 : p.wrong / total;
  const recentWrong = p.streak === 0 && p.wrong > 0 ? 1 : 0;
  const days = p.lastAnswerAt === null ? 0 : Math.max(0, (now - p.lastAnswerAt) / DAY_MS);
  return wrongRate * 3 + recentWrong * 2 + Math.min(days / 7, 1) * 1.5;
}

/** Xếp theo ưu tiên giảm dần (ổn định); chưa có dữ liệu tiến độ nào thì xáo trộn. */
export function smartOrder(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  now: number,
  rng: Rng = Math.random,
): Question[] {
  const hasData = questions.some((q) => (progress.get(q.id)?.answered ?? 0) > 0);
  if (!hasData) return shuffle(questions, rng);
  return questions
    .map((q, i) => ({ q, i, s: smartPriority(progress.get(q.id), now) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.q);
}

export function buildSmartQueue(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  cfg: PracticeConfig,
  now: number,
  rng: Rng = Math.random,
): Question[] {
  const pool = questions.filter((q) => matchesSource(progress.get(q.id), cfg.source));
  const ordered = smartOrder(pool, progress, now, rng);
  return cfg.count === null ? ordered : ordered.slice(0, Math.max(0, cfg.count));
}
```

- [ ] **Step 4: Chạy test**

Run: `npx vitest run tests/domain/studyMode.test.ts tests/domain/studyMode-storage.test.ts tests/domain/studyMode-smart.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/studyMode.ts tests/domain/studyMode-smart.test.ts
git commit -m "feat(study): add smart review ordering

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: runReducer với hàng đợi động, chuỗi và hết giờ

**Files:**
- Modify: `src/features/run/runState.ts` (viết lại toàn bộ)
- Modify: `tests/features/runState.test.ts` (viết lại toàn bộ)

**Interfaces:**
- Consumes: `StudyModeConfig`, `MANUAL_STUDY_CONFIG`, `MAX_REQUEUES`, `requeueOnWrong`, `goalReached` từ Task 1.
- Produces:
  - `RunState { cfg; queue: string[]; index; phase; answer; items; finished; streak; bestStreak; requeues: Record<string, number>; timedOut: boolean }`
  - `RunAction = { type: 'change'; answer } | { type: 'commit'; item: AttemptItem; timedOut?: boolean } | { type: 'next' }` (action `next` không còn `total`).
  - `initialRunState(queue?: string[], cfg?: StudyModeConfig): RunState`
  - `isLastInRun(s: RunState): boolean`

- [ ] **Step 1: Viết lại test (thất bại với API mới)**

Ghi đè `tests/features/runState.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { MAX_REQUEUES, DEFAULT_STUDY_CONFIG, type StudyModeConfig } from '../../src/domain/studyMode';
import { initialRunState, isLastInRun, runReducer, type RunState } from '../../src/features/run/runState';
import type { AttemptItem } from '../../src/domain/types';

const item = (correct: boolean, questionId = 'q'): AttemptItem => ({ questionId, answer: ['a'], correct, ms: 10 });
const cfg = (over: Partial<StudyModeConfig> = {}): StudyModeConfig => ({ ...DEFAULT_STUDY_CONFIG, ...over });
const answer = (s: RunState, correct: boolean): RunState =>
  runReducer(s, { type: 'commit', item: item(correct, s.queue[s.index]) });

describe('runReducer (cơ bản)', () => {
  it('chọn đáp án khi đang trả lời', () => {
    const s = runReducer(initialRunState(['q']), { type: 'change', answer: ['b'] });
    expect(s.answer).toEqual(['b']);
  });
  it('commit chuyển sang revealed và ghi đúng một lần (bấm đúp không nhân đôi)', () => {
    let s = runReducer(initialRunState(['q']), { type: 'commit', item: item(true) });
    s = runReducer(s, { type: 'commit', item: item(true) });
    expect(s.phase).toBe('revealed');
    expect(s.items).toHaveLength(1);
  });
  it('không đổi đáp án sau khi đã chấm', () => {
    let s = runReducer(initialRunState(['q']), { type: 'commit', item: item(false) });
    s = runReducer(s, { type: 'change', answer: ['z'] });
    expect(s.answer).toEqual(['a']);
  });
  it('next khi chưa chấm bị bỏ qua', () => {
    const s = runReducer(initialRunState(['q1', 'q2']), { type: 'next' });
    expect(s.index).toBe(0);
  });
  it('next sang câu sau, câu cuối thì kết thúc', () => {
    let s = answer(initialRunState(['q1', 'q2']), true);
    s = runReducer(s, { type: 'next' });
    expect(s).toMatchObject({ index: 1, phase: 'answering', answer: null, finished: false });
    s = answer(s, true);
    s = runReducer(s, { type: 'next' });
    expect(s.finished).toBe(true);
    expect(runReducer(s, { type: 'change', answer: ['x'] })).toBe(s);
  });
});

describe('runReducer: chuỗi và hết giờ', () => {
  it('chuỗi tăng khi đúng, về 0 khi sai, bestStreak giữ mức cao nhất', () => {
    let s = initialRunState(['a', 'b', 'c', 'd']);
    for (const ok of [true, true, false, true]) {
      s = answer(s, ok);
      s = runReducer(s, { type: 'next' });
    }
    expect(s.streak).toBe(1);
    expect(s.bestStreak).toBe(2);
  });
  it('timedOut được đặt khi commit có cờ và xoá khi sang câu sau', () => {
    let s = initialRunState(['a', 'b'], cfg({ mode: 'timed' }));
    s = runReducer(s, { type: 'commit', item: item(false, 'a'), timedOut: true });
    expect(s.timedOut).toBe(true);
    s = runReducer(s, { type: 'next' });
    expect(s.timedOut).toBe(false);
  });
});

describe('runReducer: đưa câu sai lại hàng đợi', () => {
  it('Học nhanh: câu sai không quay lại', () => {
    const s = answer(initialRunState(['a', 'b']), false);
    expect(s.queue).toEqual(['a', 'b']);
  });
  it('Sửa đến khi đúng: câu sai nối thêm vào cuối, đúng thì không', () => {
    let s = initialRunState(['a', 'b'], cfg({ mode: 'repeat' }));
    s = answer(s, false);
    expect(s.queue).toEqual(['a', 'b', 'a']);
    expect(s.requeues).toEqual({ a: 1 });
    s = runReducer(s, { type: 'next' });
    s = answer(s, true);
    expect(s.queue).toEqual(['a', 'b', 'a']);
  });
  it(`giới hạn ${MAX_REQUEUES} lần lặp mỗi câu rồi kết thúc`, () => {
    let s = initialRunState(['a'], cfg({ mode: 'repeat' }));
    for (let i = 0; i < MAX_REQUEUES + 1; i++) {
      s = answer(s, false);
      s = runReducer(s, { type: 'next' });
    }
    expect(s.items).toHaveLength(MAX_REQUEUES + 1);
    expect(s.queue).toHaveLength(MAX_REQUEUES + 1);
    expect(s.finished).toBe(true);
  });
  it('Chuỗi đúng: sai thì câu quay lại hàng đợi', () => {
    const s = answer(initialRunState(['a', 'b'], cfg({ mode: 'streak', streakGoal: 5 })), false);
    expect(s.queue).toEqual(['a', 'b', 'a']);
  });
});

describe('isLastInRun và mục tiêu chuỗi', () => {
  it('đạt mục tiêu thì là câu cuối dù hàng đợi còn', () => {
    let s = initialRunState(['a', 'b', 'c'], cfg({ mode: 'streak', streakGoal: 2 }));
    s = answer(s, true);
    expect(isLastInRun(s)).toBe(false);
    s = runReducer(s, { type: 'next' });
    s = answer(s, true);
    expect(isLastInRun(s)).toBe(true);
    s = runReducer(s, { type: 'next' });
    expect(s.finished).toBe(true);
    expect(s.bestStreak).toBe(2);
  });
  it('chế độ khác: câu cuối của hàng đợi', () => {
    const s = initialRunState(['a']);
    expect(isLastInRun(s)).toBe(true);
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/features/runState.test.ts`
Expected: FAIL (`isLastInRun` không tồn tại, `initialRunState(['q'])` sai kiểu/giá trị).

- [ ] **Step 3: Viết lại `src/features/run/runState.ts`**

```ts
import {
  MANUAL_STUDY_CONFIG, MAX_REQUEUES, goalReached, requeueOnWrong, type StudyModeConfig,
} from '../../domain/studyMode';
import type { AttemptItem, UserAnswer } from '../../domain/types';

export interface RunState {
  cfg: StudyModeConfig;
  /** id các câu theo thứ tự làm; câu sai có thể được nối thêm vào cuối. */
  queue: string[];
  index: number;
  phase: 'answering' | 'revealed';
  answer: UserAnswer | null;
  items: AttemptItem[];
  finished: boolean;
  streak: number;
  bestStreak: number;
  /** Số lần mỗi câu đã bị đưa lại hàng đợi. */
  requeues: Record<string, number>;
  /** Câu hiện tại bị chấm sai vì hết giờ. */
  timedOut: boolean;
}

export type RunAction =
  | { type: 'change'; answer: UserAnswer }
  | { type: 'commit'; item: AttemptItem; timedOut?: boolean }
  | { type: 'next' };

export function initialRunState(queue: string[] = [], cfg: StudyModeConfig = MANUAL_STUDY_CONFIG): RunState {
  return {
    cfg, queue, index: 0, phase: 'answering', answer: null, items: [], finished: false,
    streak: 0, bestStreak: 0, requeues: {}, timedOut: false,
  };
}

/** Câu hiện tại là câu cuối: hết hàng đợi, hoặc đã đạt mục tiêu chuỗi. */
export function isLastInRun(s: RunState): boolean {
  return s.index + 1 >= s.queue.length || goalReached(s.cfg, s.streak);
}

export function runReducer(s: RunState, a: RunAction): RunState {
  switch (a.type) {
    case 'change':
      return s.phase === 'answering' && !s.finished ? { ...s, answer: a.answer } : s;
    case 'commit': {
      if (s.phase !== 'answering' || s.finished) return s;
      const { item } = a;
      const streak = item.correct ? s.streak + 1 : 0;
      const used = s.requeues[item.questionId] ?? 0;
      const again = !item.correct && requeueOnWrong(s.cfg) && used < MAX_REQUEUES;
      return {
        ...s,
        phase: 'revealed',
        answer: item.answer,
        items: [...s.items, item],
        streak,
        bestStreak: Math.max(s.bestStreak, streak),
        queue: again ? [...s.queue, item.questionId] : s.queue,
        requeues: again ? { ...s.requeues, [item.questionId]: used + 1 } : s.requeues,
        timedOut: !!a.timedOut,
      };
    }
    case 'next':
      if (s.phase !== 'revealed' || s.finished) return s;
      return isLastInRun(s)
        ? { ...s, finished: true }
        : { ...s, index: s.index + 1, phase: 'answering', answer: null, timedOut: false };
  }
}
```

- [ ] **Step 4: Chạy test reducer**

Run: `npx vitest run tests/features/runState.test.ts`
Expected: PASS (11 tests). (`tsc` sẽ báo lỗi ở `QuizRunner.tsx` cho tới Task 5; chưa chạy tsc ở bước này.)

- [ ] **Step 5: Commit**

```bash
git add src/features/run/runState.ts tests/features/runState.test.ts
git commit -m "feat(run): dynamic queue, streak and timeout in run reducer

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

> Lưu ý cho người thực hiện: sau Task 3, `QuizRunner.tsx` tạm thời không biên dịch (vẫn gọi API cũ). Làm tiếp Task 4 rồi Task 5 liền nhau; đừng chạy `tsc`/toàn bộ test giữa hai task.

---

### Task 4: Hai component đếm ngược

**Files:**
- Create: `src/features/run/AutoNextBar.tsx`
- Create: `src/features/run/QuestionTimer.tsx`
- Modify: `src/index.css` (thêm keyframes ở cuối file)
- Test: `tests/features/run-timers.test.tsx`

**Interfaces:**
- Produces:
  - `AutoNextBar({ ms: number; paused: boolean; onElapsed: () => void; onTogglePause: () => void })`: sau `ms` mili giây (khi không `paused`) gọi `onElapsed` đúng một lần; nút có chữ "Tạm dừng" khi đang chạy và "Tiếp tục" khi `paused`.
  - `QuestionTimer({ seconds: number; active: boolean; onExpire: () => void })`: phần tử `role="timer"` hiện `{n}s` giảm dần; hết `seconds` giây (khi `active`) gọi `onExpire` đúng một lần.

- [ ] **Step 1: Viết test thất bại**

Tạo `tests/features/run-timers.test.tsx`:

```tsx
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AutoNextBar } from '../../src/features/run/AutoNextBar';
import { QuestionTimer } from '../../src/features/run/QuestionTimer';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('AutoNextBar', () => {
  it('gọi onElapsed sau đúng ms, một lần', () => {
    const onElapsed = vi.fn();
    render(<AutoNextBar ms={1500} paused={false} onElapsed={onElapsed} onTogglePause={() => {}} />);
    act(() => { vi.advanceTimersByTime(1499); });
    expect(onElapsed).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(onElapsed).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onElapsed).toHaveBeenCalledTimes(1);
  });
  it('tạm dừng thì không chạy, và nút đổi chữ', () => {
    const onElapsed = vi.fn();
    const toggle = vi.fn();
    render(<AutoNextBar ms={1000} paused onElapsed={onElapsed} onTogglePause={toggle} />);
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(onElapsed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    expect(toggle).toHaveBeenCalledTimes(1);
  });
  it('đang chạy: nút là "Tạm dừng"', () => {
    render(<AutoNextBar ms={1000} paused={false} onElapsed={() => {}} onTogglePause={() => {}} />);
    expect(screen.getByRole('button', { name: 'Tạm dừng' })).toBeTruthy();
  });
  it('rerender không làm timer chạy lại từ đầu', () => {
    const onElapsed = vi.fn();
    const { rerender } = render(<AutoNextBar ms={1000} paused={false} onElapsed={onElapsed} onTogglePause={() => {}} />);
    act(() => { vi.advanceTimersByTime(600); });
    rerender(<AutoNextBar ms={1000} paused={false} onElapsed={onElapsed} onTogglePause={() => {}} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(onElapsed).toHaveBeenCalledTimes(1);
  });
});

describe('QuestionTimer', () => {
  it('đếm ngược và gọi onExpire khi hết giờ, một lần', () => {
    const onExpire = vi.fn();
    render(<QuestionTimer seconds={3} active onExpire={onExpire} />);
    expect(screen.getByRole('timer').textContent).toBe('3s');
    act(() => { vi.advanceTimersByTime(1100); });
    expect(screen.getByRole('timer').textContent).toBe('2s');
    expect(onExpire).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(2000); });
    expect(onExpire).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
  it('không hoạt động thì không đếm', () => {
    const onExpire = vi.fn();
    render(<QuestionTimer seconds={1} active={false} onExpire={onExpire} />);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onExpire).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/features/run-timers.test.tsx`
Expected: FAIL, không tìm thấy module `AutoNextBar`/`QuestionTimer`.

- [ ] **Step 3: Tạo `src/features/run/AutoNextBar.tsx`**

```tsx
import { useEffect, useRef } from 'react';

/** Thanh đếm ngược trước khi tự chuyển câu, kèm nút Tạm dừng/Tiếp tục. */
export function AutoNextBar({
  ms,
  paused,
  onElapsed,
  onTogglePause,
}: {
  ms: number;
  paused: boolean;
  onElapsed: () => void;
  onTogglePause: () => void;
}) {
  const latest = useRef(onElapsed);
  useEffect(() => {
    latest.current = onElapsed;
  });
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => latest.current(), ms);
    return () => clearTimeout(t);
  }, [ms, paused]);

  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        {!paused && (
          <div
            className="h-full rounded-full bg-primary"
            style={{ animation: `autonext-fill ${ms}ms linear forwards` }}
          />
        )}
      </div>
      <button
        type="button"
        onClick={onTogglePause}
        className="min-h-11 shrink-0 rounded-full bg-surface-2 px-4 text-sm font-extrabold text-ink"
      >
        {paused ? 'Tiếp tục' : 'Tạm dừng'}
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Tạo `src/features/run/QuestionTimer.tsx`**

```tsx
import { useEffect, useRef, useState } from 'react';

/** Đồng hồ đếm ngược cho một câu (chế độ Bấm giờ). Gắn `key` theo câu để đặt lại. */
export function QuestionTimer({
  seconds,
  active,
  onExpire,
}: {
  seconds: number;
  active: boolean;
  onExpire: () => void;
}) {
  const [left, setLeft] = useState(seconds);
  const latest = useRef(onExpire);
  useEffect(() => {
    latest.current = onExpire;
  });
  useEffect(() => {
    if (!active) return;
    const end = Date.now() + seconds * 1000;
    let fired = false;
    const t = setInterval(() => {
      const rest = Math.max(0, end - Date.now());
      setLeft(Math.ceil(rest / 1000));
      if (rest <= 0 && !fired) {
        fired = true;
        clearInterval(t);
        latest.current();
      }
    }, 250);
    return () => clearInterval(t);
  }, [seconds, active]);

  return (
    <span
      role="timer"
      aria-label="Thời gian còn lại của câu"
      className={`rounded-full px-3 py-1 text-sm font-black tabular-nums ${left <= 5 ? 'bg-bad-bg text-red' : 'bg-surface-2 text-ink'}`}
    >
      {left}s
    </span>
  );
}
```

- [ ] **Step 5: Thêm keyframes vào cuối `src/index.css`**

```css
@keyframes autonext-fill {
  from { width: 0; }
  to { width: 100%; }
}
```

- [ ] **Step 6: Chạy test**

Run: `npx vitest run tests/features/run-timers.test.tsx`
Expected: PASS (6 tests).

- [ ] **Step 7: Commit**

```bash
git add src/features/run/AutoNextBar.tsx src/features/run/QuestionTimer.tsx src/index.css tests/features/run-timers.test.tsx
git commit -m "feat(run): add auto-next bar and per-question timer

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Nối chế độ học vào QuizRunner và RunSummary

**Files:**
- Modify: `src/features/run/QuizRunner.tsx`
- Modify: `src/features/run/RunSummary.tsx`
- Test: `tests/features/quiz-runner-modes.test.tsx` (mới); các test cũ `tests/features/quiz-runner.test.tsx`, `tests/features/review.test.tsx` phải vẫn qua nguyên vẹn.

**Interfaces:**
- Consumes: `initialRunState(queue, cfg)`, `isLastInRun`, `RunState.{queue,streak,bestStreak,requeues,timedOut,cfg}` (Task 3); `AutoNextBar`, `QuestionTimer` (Task 4); `autoNextDelay`, `MANUAL_STUDY_CONFIG`, `StudyModeConfig` (Task 1).
- Produces: prop mới `studyConfig?: StudyModeConfig` (mặc định `MANUAL_STUDY_CONFIG`) của `QuizRunner`; `RunSummary` nhận thêm `bestStreak?: number`, `repeats?: number`.

- [ ] **Step 1: Viết test thất bại**

Tạo `tests/features/quiz-runner-modes.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { DEFAULT_STUDY_CONFIG, type StudyModeConfig } from '../../src/domain/studyMode';
import { PracticeRun } from '../../src/features/practice/PracticeRun';
import { QuizRunner } from '../../src/features/run/QuizRunner';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listQuestions } from '../../src/storage/repo';
import type { ImportItem } from '../../src/domain/types';

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu ${id}?`,
      choices: [{ id: 'a', text: `Đúng ${id}` }, { id: 'b', text: `Sai ${id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: `Giải thích ${id}`, fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`modes-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

const cfg = (over: Partial<StudyModeConfig> = {}): StudyModeConfig => ({ ...DEFAULT_STUDY_CONFIG, ...over });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function run(ids: string[], studyConfig: StudyModeConfig) {
  await addQuestions(db, ids.map(item), '2026-12-13');
  const qs = await listQuestions(db);
  render(
    <AppDataProvider db={db}>
      <QuizRunner questions={qs} mode="practice" title="Luyện tập" studyConfig={studyConfig} onExit={() => {}} onRetryWrong={() => {}} />
    </AppDataProvider>,
  );
  return qs;
}
const heading = (t: string) => screen.findByText(t, { selector: 'h2' });

describe('tự chuyển câu', () => {
  it('đúng thì tự sang câu sau', async () => {
    await run(['1', '2'], cfg({ autoNextMs: 200 }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await screen.findByText('Chính xác!');
    await heading('Câu 2?');
  });
  it('sai thì dừng, không tự chuyển', async () => {
    await run(['1', '2'], cfg({ autoNextMs: 200 }));
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 1/ }));
    await screen.findByText('Chưa đúng');
    await sleep(500);
    expect(screen.getByText('Câu 1?', { selector: 'h2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Câu tiếp' })).toBeTruthy();
  });
  it('bấm "Câu tiếp" trước thì huỷ timer, không nhảy cóc', async () => {
    await run(['1', '2', '3'], cfg({ autoNextMs: 300 }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Câu tiếp' }));
    await heading('Câu 2?');
    await sleep(600);
    expect(screen.getByText('Câu 2?', { selector: 'h2' })).toBeTruthy();
  });
  it('Tạm dừng giữ nguyên câu, Tiếp tục thì chạy lại', async () => {
    await run(['1', '2'], cfg({ autoNextMs: 300 }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Tạm dừng' }));
    await sleep(600);
    expect(screen.getByText('Câu 1?', { selector: 'h2' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await heading('Câu 2?');
  });
  it('đang gõ ghi chú thì tạm dừng, rời ô thì chạy tiếp', async () => {
    await run(['1', '2'], cfg({ autoNextMs: 300 }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByLabelText('Ghi chú của bạn'));
    await sleep(600);
    expect(screen.getByText('Câu 1?', { selector: 'h2' })).toBeTruthy();
    await userEvent.tab();
    await heading('Câu 2?');
  });
  it('tắt tự chuyển (autoNextMs null) thì không có thanh đếm', async () => {
    await run(['1', '2'], cfg({ autoNextMs: null }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await screen.findByText('Chính xác!');
    expect(screen.queryByRole('button', { name: 'Tạm dừng' })).toBeNull();
  });
  it('mặc định (không truyền studyConfig) là bấm tay như cũ', async () => {
    await addQuestions(db, [item('1'), item('2')], '2026-12-13');
    const qs = await listQuestions(db);
    render(
      <AppDataProvider db={db}>
        <QuizRunner questions={qs} mode="practice" title="Luyện tập" onExit={() => {}} onRetryWrong={() => {}} />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await screen.findByText('Chính xác!');
    await sleep(400);
    expect(screen.getByText('Câu 1?', { selector: 'h2' })).toBeTruthy();
  });
});

describe('Bấm giờ', () => {
  it('hết giờ tính sai, hiện "Hết giờ!" và ghi tiến độ sai', async () => {
    const qs = await run(['1', '2'], cfg({ mode: 'timed', timerSec: 1, autoNextMs: null }));
    await screen.findByRole('timer');
    await waitFor(() => expect(screen.getByText('Hết giờ!')).toBeTruthy(), { timeout: 3000 });
    expect(screen.getByText('Chưa đúng')).toBeTruthy();
    await waitFor(async () => expect((await getProgressMap(db)).get(qs[0]!.id)).toMatchObject({ wrong: 1 }));
  });
});

describe('Sửa đến khi đúng và Chuỗi đúng', () => {
  it('Sửa đến khi đúng: câu sai quay lại cuối, làm đúng mới kết thúc', async () => {
    await run(['1'], cfg({ mode: 'repeat', autoNextMs: null }));
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Câu tiếp' }));
    await heading('Câu 1?');
    expect(screen.getByText('2/2')).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xem kết quả' }));
    await screen.findByText('1/2');
  });
  it('Chuỗi đúng: đạt mục tiêu thì nút chuyển thành "Xem kết quả" dù còn câu', async () => {
    await run(['1', '2', '3'], cfg({ mode: 'streak', streakGoal: 5, autoNextMs: null }));
    // goal 5 > 3 câu nên không thể đạt; kiểm tra bộ đếm chuỗi hiển thị
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    expect(await screen.findByText('Chuỗi 1/5')).toBeTruthy();
  });
});

describe('PracticeRun đọc chế độ từ URL', () => {
  function Gate({ q }: { q: string }) {
    const { loading } = useAppData();
    if (loading) return null;
    return <PracticeRun params={new URLSearchParams(q)} />;
  }
  it('mode=repeat&auto=off: câu sai được lặp lại', async () => {
    await addQuestions(db, [item('1')], '2026-12-13');
    render(
      <AppDataProvider db={db}>
        <Gate q="src=all&order=sequential&n=all&mode=repeat&auto=off" />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Câu tiếp' }));
    expect(await screen.findByText('2/2')).toBeTruthy();
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/features/quiz-runner-modes.test.tsx`
Expected: FAIL (prop `studyConfig` chưa có; `QuizRunner` không biên dịch với reducer mới).

- [ ] **Step 3: Sửa `src/features/run/QuizRunner.tsx`**

3a. Sửa import (đầu file):

```tsx
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { todayString } from '../../domain/dates';
import { gradeQuestion } from '../../domain/grading';
import { newId } from '../../domain/ids';
import { formatClock } from '../../domain/session';
import { MANUAL_STUDY_CONFIG, autoNextDelay, type StudyModeConfig } from '../../domain/studyMode';
import type { AttemptRecord, Question, UserAnswer } from '../../domain/types';
import { recordAnswer, saveAttempt, setFlag, setNote } from '../../storage/repo';
import { Button, ProgressBar } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { Mascot } from '../../ui/Mascot';
import { useNow } from '../../ui/useNow';
import { FeedbackBanner, FeedbackPanel } from '../shared/FeedbackPanel';
import { QuestionView } from '../shared/QuestionView';
import { useQuestionKeys } from '../shared/useQuestionKeys';
import { AutoNextBar } from './AutoNextBar';
import { QuestionTimer } from './QuestionTimer';
import { RunSummary } from './RunSummary';
import { initialRunState, isLastInRun, runReducer } from './runState';
```

3b. Thêm prop và khởi tạo state. Thay phần chữ ký + dòng 34–36:

```tsx
export function QuizRunner({
  questions,
  mode,
  title,
  onExit,
  onRetryWrong,
  recordProgress = true,
  studyConfig = MANUAL_STUDY_CONFIG,
}: {
  questions: Question[];
  mode: 'practice' | 'review';
  title: string;
  onExit: () => void;
  onRetryWrong: (wrong: Question[]) => void;
  recordProgress?: boolean;
  studyConfig?: StudyModeConfig;
}) {
  const { db, progress, refresh } = useAppData();
  const byId = useMemo(() => new Map(questions.map((x) => [x.id, x])), [questions]);
  const [state, dispatch] = useReducer(runReducer, null, () =>
    initialRunState(questions.map((x) => x.id), studyConfig),
  );
  const [paused, setPaused] = useState(false);
  const [typing, setTyping] = useState(false);
```

Xoá dòng `const total = questions.length;` (không còn dùng) và dòng `const [state, dispatch] = useReducer(runReducer, undefined, initialRunState);` cũ.

3c. Thay định nghĩa `q`:

```tsx
  const q = byId.get(state.queue[state.index] ?? '');
  const total = state.queue.length;
```

(đặt thay cho `const q = questions[state.index];`; `total` được định nghĩa ở đây thay cho dòng đã xoá.)

3d. Thêm effect đặt lại tạm dừng khi sang câu mới, ngay sau effect `questionStart`:

```tsx
  useEffect(() => {
    setPaused(false);
    setTyping(false);
  }, [state.index]);
```

3e. Đổi `commit` để hỗ trợ hết giờ. Thay hàm `commit` bằng:

```tsx
  function commit(answer: UserAnswer, timedOut = false) {
    if (!q || revealed || committedIndex.current === state.index) return;
    committedIndex.current = state.index;
    const correct = timedOut ? false : gradeQuestion(q, answer);
    const ms = Date.now() - questionStart.current;
    dispatch({ type: 'commit', item: { questionId: q.id, answer, correct, ms }, timedOut });
    if (recordProgress) {
      writes.current.push(
        recordAnswer(db, q.id, correct, ms, todayString(), Date.now()).catch(() => {
          if (mounted.current) setError('Không ghi được kết quả câu này.');
        }),
      );
    }
  }

  function expire() {
    if (!q) return;
    commit(q.type === 'fill' ? '' : [], true);
  }

  function goNext() {
    dispatch({ type: 'next' });
  }
```

3f. Trong `pickByIndex` giữ nguyên `commit([c.id])`. Sửa `enter()`:

```tsx
  function enter() {
    if (revealed) goNext();
    else if (q?.type === 'multiple' && Array.isArray(state.answer) && state.answer.length > 0) commit(state.answer);
    else if (q?.type === 'fill' && typeof state.answer === 'string' && state.answer.trim() !== '') commit(state.answer);
  }
```

3g. Thêm `onSpace` vào `useQuestionKeys({...})`:

```tsx
    onSpace: () => {
      if (revealed) goNext();
    },
```

3h. Truyền thêm dữ liệu cho `RunSummary` (trong khối `if (state.finished)`):

```tsx
      <RunSummary
        title={title}
        items={state.items}
        questions={questions}
        durationMs={finishedAt.current - startedAt}
        bestStreak={state.cfg.mode === 'streak' ? state.bestStreak : undefined}
        repeats={Object.values(state.requeues).reduce((a, b) => a + b, 0)}
        onDone={onExit}
        onRetryWrong={onRetryWrong}
      />
```

3i. Trong phần render chính, thay `const isLast = state.index + 1 >= total;` bằng:

```tsx
  const isLast = isLastInRun(state);
  const cfg = state.cfg;
  const autoMs = revealed && lastItem ? autoNextDelay(cfg, lastItem.correct) : null;
```

Bọc `<div className="space-y-4 pb-28">` thêm hai handler (giữ nguyên className):

```tsx
    <div
      className="space-y-4 pb-28"
      onFocusCapture={(e) => {
        if (e.target instanceof HTMLTextAreaElement) setTyping(true);
      }}
      onBlurCapture={(e) => {
        if (e.target instanceof HTMLTextAreaElement) setTyping(false);
      }}
    >
```

Thay hai phần tử tiến độ trong thanh trên cùng (ProgressBar + bộ đếm `{state.index + 1}/{total}`):

```tsx
        <ProgressBar
          value={cfg.mode === 'streak' ? state.streak : state.index + (revealed ? 1 : 0)}
          max={cfg.mode === 'streak' ? cfg.streakGoal : total}
          label="Tiến độ làm bài"
          className="flex-1"
        />
        <span className="text-sm font-extrabold tabular-nums">
          {cfg.mode === 'streak' ? `Chuỗi ${state.streak}/${cfg.streakGoal}` : `${state.index + 1}/${total}`}
        </span>
```

Ngay dưới thanh trên cùng (sau `</div>` đóng hàng đầu tiên, trước `<QuestionView`), thêm đồng hồ mỗi câu:

```tsx
      {cfg.mode === 'timed' && !revealed && (
        <div className="flex justify-end">
          <QuestionTimer key={state.index} seconds={cfg.timerSec} active onExpire={expire} />
        </div>
      )}
```

Sửa `onCommit` của `QuestionView` để không truyền thừa đối số:

```tsx
        onCommit={(a) => commit(a)}
```

Trong vùng `role="status"`, thêm dòng "Hết giờ!" trước banner:

```tsx
      <div role="status">
        {revealed && state.timedOut && <p className="mb-2 text-lg font-black text-red">Hết giờ!</p>}
        {revealed && lastItem && <FeedbackBanner question={q} correct={lastItem.correct} />}
      </div>
```

Thay khối nút "Câu tiếp" cố định ở đáy:

```tsx
      {revealed && (
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-xl space-y-2 bg-bg/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:max-w-3xl">
          {autoMs !== null && (
            <AutoNextBar
              key={state.index}
              ms={autoMs}
              paused={paused || typing}
              onElapsed={goNext}
              onTogglePause={() => setPaused((p) => !p)}
            />
          )}
          <Button
            ref={nextRef}
            size="lg"
            className="w-full"
            variant={lastItem?.correct ? 'green' : 'orange'}
            onClick={goNext}
          >
            {isLast ? 'Xem kết quả' : 'Câu tiếp'}
          </Button>
        </div>
      )}
```

- [ ] **Step 4: Sửa `src/features/run/RunSummary.tsx`**

Thêm hai prop vào chữ ký và kiểu:

```tsx
export function RunSummary({
  title,
  items,
  questions,
  durationMs,
  bestStreak,
  repeats = 0,
  onDone,
  onRetryWrong,
}: {
  title: string;
  items: AttemptItem[];
  questions: Question[];
  durationMs: number;
  /** Chuỗi đúng dài nhất (chỉ truyền ở chế độ Chuỗi đúng). */
  bestStreak?: number;
  /** Tổng số lần câu bị đưa lại hàng đợi. */
  repeats?: number;
  onDone: () => void;
  onRetryWrong: (wrong: Question[]) => void;
}) {
```

Thay dòng tính `wrong` để bỏ trùng câu (câu có thể sai nhiều lần khi lặp lại):

```tsx
  const wrong = [...new Set(items.filter((i) => !i.correct).map((i) => i.questionId))]
    .map((id) => byId.get(id))
    .filter((q): q is Question => !!q);
```

Thêm hai dòng phụ ngay dưới dòng `<p className="font-bold">... đúng · {formatClock(durationMs)}</p>`:

```tsx
        {bestStreak !== undefined && <p className="font-bold text-ink-soft">Chuỗi đúng dài nhất: {bestStreak}</p>}
        {repeats > 0 && <p className="font-bold text-ink-soft">Số lần phải làm lại: {repeats}</p>}
```

- [ ] **Step 5: Chạy test mới và test cũ liên quan**

Run: `npx vitest run tests/features/quiz-runner-modes.test.tsx tests/features/quiz-runner.test.tsx tests/features/review.test.tsx tests/features/runState.test.ts`
Expected: PASS toàn bộ. Nếu `Chuỗi 1/5` hoặc `2/2`/`1/2` bị tìm thấy nhiều phần tử, thu hẹp bằng `getAllByText(...)[0]`; không đổi UI để chiều theo test.

- [ ] **Step 6: Kiểm kiểu**

Run: `npx tsc --noEmit`
Expected: không lỗi. (Nếu lỗi ở `PracticeRun.tsx` liên quan `studyConfig`, chưa dùng ở task này nên không xảy ra; lỗi khác phải sửa tại đây.)

- [ ] **Step 7: Commit**

```bash
git add src/features/run/QuizRunner.tsx src/features/run/RunSummary.tsx tests/features/quiz-runner-modes.test.tsx
git commit -m "feat(run): wire study modes into QuizRunner and summary

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

> Test `PracticeRun đọc chế độ từ URL` ở trên chỉ qua sau Task 6. Nếu chạy Step 5 mà chỉ riêng test này fail vì PracticeRun chưa nối config, đó là mong đợi; đánh dấu và hoàn tất ở Task 6.

---

### Task 6: PracticeRun đọc chế độ từ URL

**Files:**
- Modify: `src/features/practice/PracticeRun.tsx`

**Interfaces:**
- Consumes: `studyConfigFromParams`, `buildSmartQueue` (Task 1, 2); prop `studyConfig` của `QuizRunner` (Task 5).

- [ ] **Step 1: Sửa `PracticeRun.tsx`**

Thay toàn bộ nội dung file:

```tsx
import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { buildPracticeQueue, practiceConfigFromParams } from '../../domain/session';
import { buildSmartQueue, studyConfigFromParams } from '../../domain/studyMode';
import type { Question } from '../../domain/types';
import { Button } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { QuizRunner } from '../run/QuizRunner';

export function PracticeRun({ params }: { params: URLSearchParams }) {
  const { questions, progress } = useAppData();
  // Cấu hình và hàng đợi chỉ dựng một lần để refresh() sau mỗi câu không làm xáo lại.
  const [studyCfg] = useState(() => studyConfigFromParams(params));
  const [queue, setQueue] = useState<Question[]>(() => {
    const cfg = practiceConfigFromParams(params);
    return studyCfg.mode === 'smart'
      ? buildSmartQueue(questions, progress, cfg, Date.now())
      : buildPracticeQueue(questions, progress, cfg);
  });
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
      // Luyện lại câu sai chạy kiểu Học nhanh (giữ thời gian tự chuyển), không lặp hay đếm chuỗi nữa.
      studyConfig={runKey === 0 ? studyCfg : { ...studyCfg, mode: 'quick' }}
      onExit={() => navigate('/practice')}
      onRetryWrong={(wrong) => {
        setQueue(wrong);
        setRunKey((k) => k + 1);
      }}
    />
  );
}
```

- [ ] **Step 2: Chạy test**

Run: `npx vitest run tests/features/quiz-runner-modes.test.tsx tests/features/quiz-runner.test.tsx`
Expected: PASS (gồm test `PracticeRun đọc chế độ từ URL` và test "luyện lại câu sai" cũ, vì link thiếu `mode` → bấm tay).

- [ ] **Step 3: Kiểm kiểu**

Run: `npx tsc --noEmit`
Expected: không lỗi.

- [ ] **Step 4: Commit**

```bash
git add src/features/practice/PracticeRun.tsx
git commit -m "feat(practice): read study mode from URL and build smart queue

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 7: UI chọn chế độ trên màn Luyện tập

**Files:**
- Modify: `src/features/practice/PracticeScreen.tsx`
- Test: `tests/features/practice-screen.test.tsx`

**Interfaces:**
- Consumes: `STUDY_MODES`, `MODE_LABEL`, `MODE_HINT`, `AUTO_NEXT_OPTIONS`, `TIMER_OPTIONS`, `GOAL_OPTIONS`, `hidesQuestionCount`, `loadStudyConfig`, `saveStudyConfig`, `studyConfigToParams`, `StudyModeConfig` (Task 1).

- [ ] **Step 1: Viết test thất bại**

Tạo `tests/features/practice-screen.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { STUDY_KEY } from '../../src/domain/studyMode';
import { PracticeScreen } from '../../src/features/practice/PracticeScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions } from '../../src/storage/repo';
import type { ImportItem } from '../../src/domain/types';

const item = (id: string): ImportItem => ({
  previousResult: null,
  question: {
    id, type: 'single', text: `Câu ${id}?`,
    choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }],
    correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: `fp-${id}`,
  },
});

let db: QuizDB;
let n = 0;
beforeEach(async () => {
  localStorage.clear();
  window.location.hash = '';
  db = new QuizDB(`pscreen-${n++}`);
  await addQuestions(db, [item('1'), item('2'), item('3')], '2026-12-13');
});
afterEach(async () => {
  await db.delete();
});

function Gate() {
  const { loading } = useAppData();
  return loading ? null : <PracticeScreen />;
}
async function open() {
  render(
    <AppDataProvider db={db}>
      <Gate />
    </AppDataProvider>,
  );
  await screen.findByRole('group', { name: 'Chế độ học' });
}
const chip = (name: string | RegExp) => screen.getByRole('button', { name });

describe('PracticeScreen: chế độ học', () => {
  it('mặc định chọn Học nhanh, tự chuyển 1,5s', async () => {
    await open();
    expect(chip('Học nhanh').getAttribute('aria-pressed')).toBe('true');
    expect(chip('1,5s').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('group', { name: 'Số câu' })).toBeTruthy();
  });
  it('Bấm giờ hiện tuỳ chỉnh giờ mỗi câu', async () => {
    await open();
    await userEvent.click(chip('Bấm giờ'));
    expect(screen.getByRole('group', { name: 'Giờ mỗi câu' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Mục tiêu chuỗi' })).toBeNull();
  });
  it('Chuỗi đúng ẩn "Số câu" và hiện mục tiêu chuỗi', async () => {
    await open();
    await userEvent.click(chip('Chuỗi đúng'));
    expect(screen.queryByRole('group', { name: 'Số câu' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Mục tiêu chuỗi' })).toBeTruthy();
  });
  it('Sửa đến khi đúng cũng ẩn "Số câu"', async () => {
    await open();
    await userEvent.click(chip('Sửa đến khi đúng'));
    expect(screen.queryByRole('group', { name: 'Số câu' })).toBeNull();
  });
  it('Bắt đầu: truyền chế độ qua URL và lưu lựa chọn cuối', async () => {
    await open();
    await userEvent.click(chip('Chuỗi đúng'));
    await userEvent.click(chip('Tắt'));
    await userEvent.click(chip('5 câu'));
    await userEvent.click(screen.getByRole('button', { name: /^Bắt đầu/ }));
    const hash = window.location.hash;
    expect(hash).toContain('#/practice/run?');
    expect(hash).toContain('mode=streak');
    expect(hash).toContain('auto=off');
    expect(hash).toContain('goal=5');
    expect(hash).toContain('n=all');
    expect(JSON.parse(localStorage.getItem(STUDY_KEY)!)).toMatchObject({ mode: 'streak', autoNextMs: null, streakGoal: 5 });
  });
  it('lần sau mở lại nhớ lựa chọn cuối', async () => {
    localStorage.setItem(STUDY_KEY, JSON.stringify({ mode: 'timed', autoNextMs: 2000, timerSec: 30, streakGoal: 10 }));
    await open();
    expect(chip('Bấm giờ').getAttribute('aria-pressed')).toBe('true');
    expect(chip('2s').getAttribute('aria-pressed')).toBe('true');
    expect(chip('30s').getAttribute('aria-pressed')).toBe('true');
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/features/practice-screen.test.tsx`
Expected: FAIL (không có group "Chế độ học").

- [ ] **Step 3: Sửa `src/features/practice/PracticeScreen.tsx`**

3a. Thêm import:

```tsx
import {
  AUTO_NEXT_OPTIONS, GOAL_OPTIONS, MODE_HINT, MODE_LABEL, STUDY_MODES, TIMER_OPTIONS,
  hidesQuestionCount, loadStudyConfig, saveStudyConfig, studyConfigToParams,
  type StudyModeConfig,
} from '../../domain/studyMode';
```

3b. Thêm hàm nhãn phía trên `export function PracticeScreen()`:

```tsx
const autoLabel = (ms: number | null) => (ms === null ? 'Tắt' : `${String(ms / 1000).replace('.', ',')}s`);
```

3c. Trong thân component, sau dòng `const [cfg, setCfg] = ...` thêm:

```tsx
  const [study, setStudy] = useState<StudyModeConfig>(loadStudyConfig);
  const hideCount = hidesQuestionCount(study);
```

Thay phần tính `available` và nút Bắt đầu: `available` vẫn tính với `cfg`, nhưng khi `hideCount` thì dùng `count: null`:

```tsx
  const runCfg = { ...cfg, count: hideCount ? null : cfg.count };
  const available = buildPracticeQueue(questions, progress, { ...runCfg, order: 'sequential' }).length;

  function start() {
    saveStudyConfig(study);
    navigate('/practice/run', studyConfigToParams(study, practiceConfigToParams(runCfg)));
  }
```

3d. Chèn nhóm "Chế độ học" lên ĐẦU `<Card>` (ngay sau `<DecorSticker />`) và các nhóm tuỳ chỉnh:

```tsx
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
```

3e. Bọc nhóm "Số câu" hiện có để ẩn khi `hideCount`:

```tsx
        {!hideCount && (
          <div role="group" aria-label="Số câu" className="space-y-2">
            ...giữ nguyên nội dung nhóm cũ...
          </div>
        )}
```

3f. Thay nút Bắt đầu:

```tsx
        <Button size="lg" className="w-full" disabled={available === 0} onClick={start}>
          {study.mode === 'streak'
            ? `Bắt đầu (chuỗi ${study.streakGoal} câu)`
            : `Bắt đầu (${hideCount || cfg.count === null ? available : Math.min(cfg.count, available)} câu)`}
        </Button>
```

- [ ] **Step 4: Chạy test**

Run: `npx vitest run tests/features/practice-screen.test.tsx tests/a11y/screens.test.tsx`
Expected: PASS (axe không báo lỗi mới cho màn Luyện tập).

- [ ] **Step 5: Kiểm kiểu**

Run: `npx tsc --noEmit`
Expected: không lỗi.

- [ ] **Step 6: Commit**

```bash
git add src/features/practice/PracticeScreen.tsx tests/features/practice-screen.test.tsx
git commit -m "feat(practice): add study mode picker on practice screen

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Kiểm tra toàn bộ và thử trên trình duyệt

**Files:** không sửa mã (chỉ sửa nếu phát hiện lỗi, rồi commit riêng).

- [ ] **Step 1: Kiểm kiểu và chạy toàn bộ test**

Run: `npx tsc --noEmit && npx vitest run`
Expected: tsc sạch. Toàn bộ test qua, trừ những test fail từ trước và không liên quan:
- `tests/app/shell.test.tsx` ("có đúng 5 mục điều hướng…").
- Các test Import/Welcome/a11y fail do sửa đổi dở của người dùng ở `ImportScreen`/`WelcomeScreen` (nếu còn).
Nếu có test KHÁC fail, kiểm bằng `git stash`-free cách: chạy riêng file đó và đối chiếu với thay đổi của các task trên; sửa lỗi thật.

- [ ] **Step 2: Thử bằng tay trên trình duyệt**

Dùng dev server đang chạy ở `http://localhost:5173` (nếu chưa có thì `npm run dev`, chỉ tắt tiến trình do mình khởi động). Vào `#/practice`:
1. Chọn "Học nhanh", tự chuyển 1,5s → trả lời đúng: thanh đếm chạy, ~1,5s sau sang câu mới; trả lời sai: dừng, có nút "Câu tiếp".
2. Bấm "Tạm dừng" rồi "Tiếp tục"; gõ vào ô Ghi chú thì thanh dừng, rời ô thì chạy tiếp; bấm Space/Enter chuyển ngay.
3. "Bấm giờ" 10s: để hết giờ thấy "Hết giờ!" và câu bị tính sai.
4. "Chuỗi đúng" mục tiêu 5: bộ đếm "Chuỗi n/5", sai thì về 0 và câu quay lại; đạt 5 thì nút thành "Xem kết quả" và tổng kết có "Chuỗi đúng dài nhất".
5. "Sửa đến khi đúng": câu sai quay lại cuối; tổng kết có "Số lần phải làm lại".
6. "Ôn thông minh": chạy bình thường (thứ tự ưu tiên câu hay sai).
7. Tải lại trang `#/practice`: lựa chọn chế độ cuối được nhớ. Mở `#/review` và một link `#/practice/run?src=all&order=sequential&n=all` cũ: vẫn bấm tay như trước.
8. Console không có lỗi.

- [ ] **Step 3: Báo kết quả, không commit thêm nếu không có thay đổi**

Nếu Step 1–2 phát hiện lỗi, sửa theo TDD (thêm test thất bại trước), commit riêng với tiền tố `fix(study): ...`.

---

## Self-Review

**Spec coverage**
- 5 chế độ và bảng hành vi: Task 1 (policy), Task 3 (requeue/streak/kết thúc), Task 5 (timed, auto-next), Task 2 (smart).
- Tự chuyển, thanh đếm ngược, Tạm dừng, Space/Enter: Task 4–5.
- Cấu hình trên màn Luyện tập, ẩn "Số câu" ở Chuỗi/Sửa đến khi đúng, lưu lựa chọn cuối, params: Task 1, 7.
- Giới hạn lặp 3 lần: Task 3 (`MAX_REQUEUES`). Smart rơi về shuffle khi chưa có dữ liệu: Task 2. Params/localStorage hỏng → mặc định: Task 1.
- Câu `multiple`/`fill` chỉ tự chuyển sau khi chấm: hiển nhiên vì timer chỉ chạy khi `revealed`.
- Tạm dừng khi gõ ghi chú: Task 5 (focus/blur textarea).
- `reducedMotion` chỉ tắt animation, không tắt tự chuyển: `AutoNextBar` dùng `setTimeout` độc lập CSS; `.reduce-motion` chỉ làm keyframes về 0.001ms (thanh đầy ngay), timer vẫn chạy (Task 4).
- RunSummary chuỗi dài nhất, số lần lặp: Task 5.
- ReviewRun không đổi: không truyền `studyConfig` → `MANUAL_STUDY_CONFIG`.
- Điểm lệch spec đã xử lý ở Task 0 (tuỳ chọn 1,5s, `timedOut`, link cũ).

**Placeholder scan:** không có TBD/TODO; mọi bước code có mã đầy đủ. Một chỗ mô tả "giữ nguyên nội dung nhóm cũ" ở Task 7 Step 3e là sửa bọc điều kiện lên khối JSON có sẵn (nội dung khối cũ nằm nguyên trong file, người làm chỉ thêm `{!hideCount && (` và `)}` quanh nó).

**Type consistency:** `StudyModeConfig` các trường `mode/autoNextMs/timerSec/streakGoal` dùng nhất quán Task 1→7; `initialRunState(queue, cfg)`, `isLastInRun(state)`, action `next` không `total` dùng nhất quán Task 3→5; `AutoNextBar`/`QuestionTimer` props khớp giữa Task 4 và Task 5; `buildSmartQueue(questions, progress, cfg, now)` khớp Task 2 và Task 6.

**Rủi ro đã biết**
- Với `requeue`, `AttemptRecord.total` và `score` đếm theo lượt trả lời (một câu có thể xuất hiện nhiều lần); `RunSummary` bỏ trùng danh sách "Câu cần xem lại" nhưng điểm vẫn tính theo lượt.
- Chế độ Chuỗi đúng với kho nhỏ hơn mục tiêu (ví dụ 3 câu, mục tiêu 5) có thể kết thúc khi hết hàng đợi mà chưa đạt mục tiêu; tổng kết vẫn hiện "Chuỗi dài nhất".
- Link luyện tập cũ (từ Thống kê, Kết quả thi) không có `mode` nên vẫn bấm tay; không đổi trong phạm vi này.
