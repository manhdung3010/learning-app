# Mèo pixel chơi cuộn len theo cuộn trang — Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm một nhóm 2–3 con mèo pixel (gói Pet Cats Pack của LuizMelo, CC0) chơi chung một cuộn len, phản ứng theo việc cuộn trang: cuộn thì chạy, dừng thì vồ, im lâu thì ngủ, cuộn lại thì vươn vai.

**Architecture:** Hàm thuần `catStateNext` / `pickCats` / `nextWakeMs` (`src/ui/pixelCatPlan.ts`) quyết định trạng thái từng con; component `PixelCat` giữ một listener `scroll` thụ động + một vòng rAF cho cả nhóm, ghi trạng thái vào React state chỉ khi có đổi và ghi góc quay cuộn len thẳng vào CSS variable. Hoạt họa khung hình là CSS `steps()` trên các sheet PNG dải ngang 50×50 px. Cuộn len là SVG pixel `YarnBall`.

**Tech Stack:** React 19, TypeScript, Tailwind v4 + `src/index.css`, Vite (`import.meta.glob`), Vitest + @testing-library/react (jsdom).

Spec: `docs/superpowers/specs/2026-12-12-pixel-cat-scroll-design.md`. Nhánh: `feat/pixel-cat`.

## Global Constraints

- Ảnh mèo ở `assets/pixelcat/cat-N/` (KHÔNG dùng `assets/cat/`: thư mục đó bị `.gitignore` và `WanderingPal` quét `assets/cat/*/*` làm nhóm ảnh chạy ngang). Ảnh CC0 được commit.
- Sheet là dải ngang, khung 50×50 px; số khung: Idle 10, Run 8, Sitting 1, Laying 8, Sleeping1 1, Stretching 13, Meow 4.
- Mỗi lần mở app chọn ngẫu nhiên **2–3 con khác nhau** trong 6 con; một cuộn len chung.
- Không hiện khi: giảm chuyển động (`motionAllowed()` false), `showDecor === false` hoặc `showFx === false`, chế độ toàn màn hình (`Shell` truyền `show={false}`), thiếu ảnh. Tạm dừng khi `document.hidden`.
- Màn ≤360 px: cỡ 2× và chỉ hiện 2 con (ẩn con thứ 3); bề rộng nhóm ≤ ~55% màn hình.
- Không tốn CPU khi đứng yên: rAF chỉ chạy khi đang cuộn/đang chuyển trạng thái; còn lại là một `setTimeout`.
- `pointer-events-none`, `aria-hidden="true"`.
- Chỉ animate `transform` và `background-position`.
- Chuỗi hiển thị và comment bằng tiếng Việt, theo phong cách các file `src/ui/*` hiện có.
- Working tree đang có thay đổi dở của người dùng (`ImportScreen.tsx`, `WelcomeScreen.tsx`, `demoData.ts` đã xóa, `welcome-dashboard.test.tsx`, `src/data/`). **Không `git add -A` / `git add .`**: mỗi commit chỉ thêm đúng các file nêu trong task.
- Mốc kiểm thử hiện tại: 427 test đạt (đã gồm thay đổi dở của người dùng).

## Cấu trúc file

| File | Việc |
|---|---|
| `assets/pixelcat/cat-1..6/Cat-N-{Idle,Run,Sitting,Laying,Sleeping1,Stretching,Meow}.png` (mới) | 42 sheet |
| `assets/pixelcat/License.txt`, `assets/pixelcat/README.md` (mới) | giấy phép + nguồn |
| `src/ui/pixelCatAssets.ts` (mới) | nạp sheet qua `import.meta.glob`, tra URL, danh sách mèo đủ sheet |
| `src/ui/pixelCatPlan.ts` (mới) | hàm thuần: `catStateNext`, `pickCats`, `nextWakeMs` + hằng số |
| `src/ui/YarnBall.tsx` (mới) | cuộn len SVG pixel |
| `src/ui/PixelCat.tsx` (mới) | component: listener scroll, rAF, render nhóm mèo + cuộn len |
| `src/index.css` (sửa) | biến màu cuộn len, keyframes + lớp `.pcat*`, `.pcat-yarn*` |
| `src/app/Shell.tsx` (sửa) | gắn `<PixelCat />` |
| `tests/ui/pixel-cat-assets.test.ts`, `pixel-cat-plan.test.ts`, `yarn-ball.test.tsx`, `pixel-cat.test.tsx` (mới) | test |
| `docs/superpowers/specs/2026-12-12-pixel-cat-scroll-design.md` (sửa nhỏ) | khớp hướng quay mặt |

---

### Task 1: Sheet mèo và bộ nạp ảnh

**Files:**
- Create: `assets/pixelcat/cat-1` … `cat-6` (42 PNG), `assets/pixelcat/License.txt`, `assets/pixelcat/README.md`
- Create: `src/ui/pixelCatAssets.ts`
- Test: `tests/ui/pixel-cat-assets.test.ts`

**Interfaces:**
- Produces:
  - `SHEET_FRAMES: { idle: 10; run: 8; sitting: 1; laying: 8; sleeping1: 1; stretching: 13; meow: 4 }`
  - `type SheetName = keyof typeof SHEET_FRAMES`
  - `catSheetUrl(id: number, sheet: SheetName): string | undefined`
  - `AVAILABLE_CAT_IDS: readonly number[]` (id mèo có đủ 7 sheet, theo thứ tự tăng dần)

- [ ] **Step 1: Sao chép sheet vào dự án**

Run (bash, từ `D:\learning`):

```bash
SRC="/c/Users/dungnguyen/AppData/Local/Temp/claude/s/493749411050/scratchpad/petcats/Pet Cats Pack"
for n in 1 2 3 4 5 6; do
  mkdir -p assets/pixelcat/cat-$n
  for s in Idle Run Sitting Laying Sleeping1 Stretching Meow; do
    cp "$SRC/Cat-$n/Cat-$n-$s.png" assets/pixelcat/cat-$n/
  done
done
cp "$SRC/License.txt" assets/pixelcat/License.txt
ls assets/pixelcat/cat-*/ | grep -c png
git check-ignore -v assets/pixelcat/cat-1/Cat-1-Run.png; echo "ignored-exit=$?"
```

Expected: `42`, và `ignored-exit=1` (không bị ignore).

- [ ] **Step 2: Viết `assets/pixelcat/README.md`**

```markdown
# Mèo pixel (Pet Cats Pack)

Nguồn: **Pet Cats Pack** của LuizMelo — https://luizmelo.itch.io/pet-cat-pack
Giấy phép: **CC0** (xem `License.txt`), dùng được cả thương mại; không bắt buộc ghi công nhưng tác giả mong được ghi.

Chỉ giữ 7 sheet cần cho `PixelCat` (mỗi sheet là dải ngang, khung 50×50 px):
Idle (10 khung), Run (8), Sitting (1), Laying (8), Sleeping1 (1), Stretching (13), Meow (4).

Thư mục này **không** nằm trong `assets/cat/` để `WanderingPal` không quét nhầm các sheet này.
```

- [ ] **Step 3: Viết test thất bại**

`tests/ui/pixel-cat-assets.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { AVAILABLE_CAT_IDS, SHEET_FRAMES, catSheetUrl, type SheetName } from '../../src/ui/pixelCatAssets';

describe('pixelCatAssets', () => {
  it('đủ 6 mèo, mỗi mèo đủ 7 sheet', () => {
    expect(AVAILABLE_CAT_IDS).toEqual([1, 2, 3, 4, 5, 6]);
    for (const id of AVAILABLE_CAT_IDS) {
      for (const sheet of Object.keys(SHEET_FRAMES) as SheetName[]) {
        const url = catSheetUrl(id, sheet);
        expect(url, `cat-${id} ${sheet}`).toBeTruthy();
        expect(url).toMatch(/\.png/i);
      }
    }
  });
  it('số khung khớp gói gốc', () => {
    expect(SHEET_FRAMES).toEqual({ idle: 10, run: 8, sitting: 1, laying: 8, sleeping1: 1, stretching: 13, meow: 4 });
  });
  it('tra mèo/sheet không có thì trả undefined', () => {
    expect(catSheetUrl(99, 'run')).toBeUndefined();
  });
});
```

- [ ] **Step 4: Chạy test để thấy thất bại**

Run: `npx vitest run tests/ui/pixel-cat-assets.test.ts`
Expected: FAIL — không resolve được `../../src/ui/pixelCatAssets`.

- [ ] **Step 5: Viết `src/ui/pixelCatAssets.ts`**

```ts
/** Số khung (ngang, mỗi khung 50×50 px) của từng sheet trong gói Pet Cats Pack. */
export const SHEET_FRAMES = {
  idle: 10,
  run: 8,
  sitting: 1,
  laying: 8,
  sleeping1: 1,
  stretching: 13,
  meow: 4,
} as const;

export type SheetName = keyof typeof SHEET_FRAMES;

const RAW = import.meta.glob<string>('/assets/pixelcat/cat-*/*.png', { eager: true, import: 'default' });

const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(RAW)) {
  const m = /cat-(\d+)\/Cat-\d+-([A-Za-z0-9]+)\.png$/.exec(path);
  if (m) URLS.set(`${m[1]}:${m[2]!.toLowerCase()}`, url);
}

/** URL sheet của mèo `id` (1–6); `undefined` nếu thiếu ảnh. */
export function catSheetUrl(id: number, sheet: SheetName): string | undefined {
  return URLS.get(`${id}:${sheet}`);
}

const SHEETS = Object.keys(SHEET_FRAMES) as SheetName[];

/** Các mèo có đủ mọi sheet cần dùng (thiếu ảnh thì mèo đó không được chọn). */
export const AVAILABLE_CAT_IDS: readonly number[] = [1, 2, 3, 4, 5, 6].filter((id) => SHEETS.every((s) => URLS.has(`${id}:${s}`)));
```

- [ ] **Step 6: Chạy test để thấy đạt**

Run: `npx vitest run tests/ui/pixel-cat-assets.test.ts`
Expected: PASS (3 test).

- [ ] **Step 7: Commit**

```bash
git add assets/pixelcat src/ui/pixelCatAssets.ts tests/ui/pixel-cat-assets.test.ts
git commit -m "feat(pixel-cat): bundle Pet Cats Pack sheets (CC0) and asset loader" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Máy trạng thái và chọn mèo (hàm thuần)

**Files:**
- Create: `src/ui/pixelCatPlan.ts`
- Test: `tests/ui/pixel-cat-plan.test.ts`

**Interfaces:**
- Produces (từ `src/ui/pixelCatPlan.ts`):
  - `type CatState = 'idle' | 'run' | 'pounce' | 'settle' | 'sleep' | 'wake'`
  - `interface CatStep { readonly state: CatState; readonly since: number }`
  - `interface CatInput { now: number; moving: boolean; movingForMs: number; peak: number; idleMs: number; delayMs: number; sleepAfterMs: number; lead: boolean }`
  - `interface CatSpec { id: number; delayMs: number; sleepAfterMs: number; offsetY: number }`
  - `catStateNext(cur: CatStep, input: CatInput): CatStep` — trả **đúng đối tượng `cur`** khi không đổi
  - `pickCats(rng?: () => number, ids?: readonly number[]): CatSpec[]` — 2–3 con khác nhau; `[]` nếu `ids.length < 2`; phần tử 0 là con dẫn đầu (`delayMs` 0)
  - `nextWakeMs(steps: readonly CatStep[], specs: readonly CatSpec[], idleMs: number): number | null`
  - Hằng số: `RUN_VELOCITY = 120`, `POUNCE_MIN_VELOCITY = 600`, `POUNCE_MS = 800`, `WAKE_MS = 1000`, `SETTLE_AFTER_MS = 2000`, `SLEEP_BASE_MS = 7000`

- [ ] **Step 1: Viết test thất bại**

`tests/ui/pixel-cat-plan.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  POUNCE_MS,
  SETTLE_AFTER_MS,
  WAKE_MS,
  catStateNext,
  nextWakeMs,
  pickCats,
  type CatInput,
  type CatSpec,
  type CatStep,
} from '../../src/ui/pixelCatPlan';

const base: CatInput = { now: 0, moving: false, movingForMs: 0, peak: 0, idleMs: 0, delayMs: 0, sleepAfterMs: 7000, lead: true };
const at = (state: CatStep['state'], since = 0): CatStep => ({ state, since });
const mulberry = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('catStateNext', () => {
  it('idle → run khi đang cuộn và đã qua độ trễ phản ứng, đặt lại since', () => {
    const next = catStateNext(at('idle'), { ...base, now: 500, moving: true, movingForMs: 200, delayMs: 180 });
    expect(next).toEqual({ state: 'run', since: 500 });
  });
  it('chưa qua độ trễ phản ứng thì giữ nguyên (cùng đối tượng)', () => {
    const cur = at('idle');
    expect(catStateNext(cur, { ...base, moving: true, movingForMs: 100, delayMs: 180 })).toBe(cur);
  });
  it('run → pounce khi con dẫn đầu dừng sau khi cuộn nhanh', () => {
    expect(catStateNext(at('run'), { ...base, now: 900, peak: 1500 }).state).toBe('pounce');
  });
  it('run → idle khi cuộn chậm hoặc khi không phải con dẫn đầu', () => {
    expect(catStateNext(at('run'), { ...base, peak: 300 }).state).toBe('idle');
    expect(catStateNext(at('run'), { ...base, peak: 1500, lead: false }).state).toBe('idle');
  });
  it('pounce giữ đủ POUNCE_MS rồi về idle', () => {
    const cur = at('pounce', 1000);
    expect(catStateNext(cur, { ...base, now: 1000 + POUNCE_MS - 1 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: 1000 + POUNCE_MS }).state).toBe('idle');
  });
  it('idle → settle sau SETTLE_AFTER_MS; settle → sleep sau sleepAfterMs', () => {
    expect(catStateNext(at('idle'), { ...base, idleMs: SETTLE_AFTER_MS - 1 }).state).toBe('idle');
    expect(catStateNext(at('idle'), { ...base, idleMs: SETTLE_AFTER_MS }).state).toBe('settle');
    expect(catStateNext(at('settle'), { ...base, idleMs: 6999, sleepAfterMs: 7000 }).state).toBe('settle');
    expect(catStateNext(at('settle'), { ...base, idleMs: 7000, sleepAfterMs: 7000 }).state).toBe('sleep');
  });
  it('sleep → wake khi cuộn; wake giữ đủ WAKE_MS kể cả khi dừng cuộn', () => {
    const woke = catStateNext(at('sleep'), { ...base, now: 5000, moving: true, movingForMs: 0 });
    expect(woke).toEqual({ state: 'wake', since: 5000 });
    expect(catStateNext(woke, { ...base, now: 5000 + WAKE_MS - 1 })).toBe(woke);
    expect(catStateNext(woke, { ...base, now: 5000 + WAKE_MS }).state).toBe('idle');
    expect(catStateNext(woke, { ...base, now: 5000 + WAKE_MS, moving: true, movingForMs: 400 }).state).toBe('run');
  });
  it('mèo đang ngủ chưa thức khi chưa qua độ trễ phản ứng', () => {
    const cur = at('sleep');
    expect(catStateNext(cur, { ...base, moving: true, movingForMs: 50, delayMs: 300 })).toBe(cur);
  });
  it('settle/idle cuộn lại thì chạy ngay (không qua wake)', () => {
    expect(catStateNext(at('settle'), { ...base, moving: true, movingForMs: 10 }).state).toBe('run');
  });
  it('mọi trạng thái tạm đều thoát được khi không cuộn nữa', () => {
    for (const s of ['pounce', 'wake', 'run'] as const) {
      const next = catStateNext(at(s, 0), { ...base, now: 10_000, idleMs: 10_000 });
      expect(next.state, s).toBe('idle');
    }
  });
});

describe('nextWakeMs', () => {
  const specs: CatSpec[] = [
    { id: 1, delayMs: 0, sleepAfterMs: 7000, offsetY: 0 },
    { id: 2, delayMs: 200, sleepAfterMs: 8500, offsetY: 0 },
  ];
  it('lấy mốc gần nhất: idle → settle, settle → sleep', () => {
    expect(nextWakeMs([at('idle'), at('idle')], specs, 500)).toBe(SETTLE_AFTER_MS - 500);
    expect(nextWakeMs([at('settle'), at('idle')], specs, 1500)).toBe(500);
    expect(nextWakeMs([at('settle'), at('settle')], specs, 2500)).toBe(4500);
  });
  it('quá hạn thì 0; mọi con đã ngủ/đang chuyển tiếp thì null', () => {
    expect(nextWakeMs([at('idle'), at('idle')], specs, 99_999)).toBe(0);
    expect(nextWakeMs([at('sleep'), at('sleep')], specs, 0)).toBeNull();
    expect(nextWakeMs([at('run'), at('pounce')], specs, 0)).toBeNull();
  });
});

describe('pickCats', () => {
  it('luôn 2–3 con khác nhau, id hợp lệ, con đầu tiên không trễ', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const cats = pickCats(mulberry(seed));
      seen.add(cats.length);
      expect(cats.length).toBeGreaterThanOrEqual(2);
      expect(cats.length).toBeLessThanOrEqual(3);
      expect(new Set(cats.map((c) => c.id)).size).toBe(cats.length);
      for (const c of cats) expect([1, 2, 3, 4, 5, 6]).toContain(c.id);
      expect(cats[0]!.delayMs).toBe(0);
      cats.slice(1).forEach((c) => {
        expect(c.delayMs).toBeGreaterThanOrEqual(120);
        expect(c.delayMs).toBeLessThanOrEqual(350);
      });
      cats.forEach((c, i) => {
        expect(c.sleepAfterMs).toBe(7000 + i * 1500);
        expect(c.offsetY).toBeGreaterThanOrEqual(0);
        expect(c.offsetY).toBeLessThanOrEqual(6);
      });
    }
    expect([...seen].sort()).toEqual([2, 3]);
  });
  it('ổn định theo rng và chỉ chọn trong danh sách ids cho trước', () => {
    expect(pickCats(mulberry(7))).toEqual(pickCats(mulberry(7)));
    for (let seed = 1; seed <= 50; seed++) {
      for (const c of pickCats(mulberry(seed), [2, 5, 6])) expect([2, 5, 6]).toContain(c.id);
    }
  });
  it('ít hơn 2 ảnh khả dụng thì không chọn con nào; đúng 2 ảnh thì chọn 2', () => {
    expect(pickCats(() => 0.5, [])).toEqual([]);
    expect(pickCats(() => 0.5, [3])).toEqual([]);
    expect(pickCats(() => 0.9, [3, 4])).toHaveLength(2);
  });
});
```

- [ ] **Step 2: Chạy test để thấy thất bại**

Run: `npx vitest run tests/ui/pixel-cat-plan.test.ts`
Expected: FAIL — không resolve được `../../src/ui/pixelCatPlan`.

- [ ] **Step 3: Viết `src/ui/pixelCatPlan.ts`**

```ts
export type CatState = 'idle' | 'run' | 'pounce' | 'settle' | 'sleep' | 'wake';

export interface CatStep {
  readonly state: CatState;
  /** Mốc thời gian (ms, theo performance.now) khi vào trạng thái này. */
  readonly since: number;
}

export interface CatInput {
  now: number;
  /** Vận tốc cuộn đã làm mượt có vượt RUN_VELOCITY không. */
  moving: boolean;
  /** Đã cuộn liên tục bao lâu (ms). */
  movingForMs: number;
  /** Vận tốc cuộn lớn nhất trong đợt cuộn vừa rồi (px/giây). */
  peak: number;
  /** Đã không cuộn bao lâu (ms). */
  idleMs: number;
  /** Độ trễ phản ứng riêng của con này (ms). */
  delayMs: number;
  /** Sau bao lâu im lặng thì con này ngủ (ms). */
  sleepAfterMs: number;
  /** Con dẫn đầu mới là con vồ cuộn len. */
  lead: boolean;
}

export interface CatSpec {
  /** Mèo số mấy trong gói (1–6). */
  id: number;
  delayMs: number;
  sleepAfterMs: number;
  /** Lệch dọc (px) để cả nhóm không đứng thẳng hàng. */
  offsetY: number;
}

/** Vận tốc cuộn (px/giây) coi là "đang cuộn". */
export const RUN_VELOCITY = 120;
/** Phải cuộn nhanh tới mức này thì lúc dừng con dẫn đầu mới vồ. */
export const POUNCE_MIN_VELOCITY = 600;
export const POUNCE_MS = 800;
export const WAKE_MS = 1000;
/** Im lặng bao lâu thì nằm xuống. */
export const SETTLE_AFTER_MS = 2000;
/** Con đầu tiên ngủ sau ngần này ms im lặng; các con sau lệch thêm 1,5 giây mỗi con. */
export const SLEEP_BASE_MS = 7000;

/**
 * Trạng thái kế tiếp của MỘT con mèo. Hàm thuần; trả đúng `cur` khi không có gì đổi
 * để nơi gọi so sánh bằng `===`. Trạng thái tạm (pounce, wake) luôn có thời lượng cố định rồi thoát.
 */
export function catStateNext(cur: CatStep, i: CatInput): CatStep {
  const to = (state: CatState): CatStep => (state === cur.state ? cur : { state, since: i.now });
  const age = i.now - cur.since;
  if (cur.state === 'wake' && age < WAKE_MS) return cur;
  if (i.moving) {
    if (i.movingForMs < i.delayMs) return cur;
    return to(cur.state === 'sleep' ? 'wake' : 'run');
  }
  switch (cur.state) {
    case 'run':
      return to(i.lead && i.peak >= POUNCE_MIN_VELOCITY ? 'pounce' : 'idle');
    case 'pounce':
      return age >= POUNCE_MS ? to('idle') : cur;
    case 'wake':
      return to('idle');
    case 'idle':
      return i.idleMs >= SETTLE_AFTER_MS ? to('settle') : cur;
    case 'settle':
      return i.idleMs >= i.sleepAfterMs ? to('sleep') : cur;
    default:
      return cur;
  }
}

/** Còn bao lâu nữa (ms) thì có con đổi trạng thái chỉ vì im lặng đủ lâu; `null` nếu không còn mốc nào. */
export function nextWakeMs(steps: readonly CatStep[], specs: readonly CatSpec[], idleMs: number): number | null {
  let best: number | null = null;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    const target = s.state === 'idle' ? SETTLE_AFTER_MS : s.state === 'settle' ? specs[i]!.sleepAfterMs : null;
    if (target === null) continue;
    const ms = Math.max(0, target - idleMs);
    best = best === null ? ms : Math.min(best, ms);
  }
  return best;
}

const clamp01 = (n: number) => Math.min(0.999999, Math.max(0, n));

/**
 * Chọn 2–3 con mèo khác nhau trong `ids`. Con đầu tiên là con dẫn đầu (phản ứng ngay);
 * các con sau trễ 120–350 ms và ngủ muộn dần để cả nhóm lệch pha tự nhiên.
 */
export function pickCats(rng: () => number = Math.random, ids: readonly number[] = [1, 2, 3, 4, 5, 6]): CatSpec[] {
  if (ids.length < 2) return [];
  const count = Math.min(ids.length, rng() < 0.5 ? 2 : 3);
  const pool = [...ids];
  const out: CatSpec[] = [];
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(clamp01(rng()) * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    out.push({
      id: pool[i]!,
      delayMs: i === 0 ? 0 : Math.round(120 + clamp01(rng()) * 230),
      sleepAfterMs: SLEEP_BASE_MS + i * 1500,
      offsetY: Math.round(clamp01(rng()) * 6),
    });
  }
  return out;
}
```

- [ ] **Step 4: Chạy test để thấy đạt**

Run: `npx vitest run tests/ui/pixel-cat-plan.test.ts`
Expected: PASS (toàn bộ test trong file).

- [ ] **Step 5: Commit**

```bash
git add src/ui/pixelCatPlan.ts tests/ui/pixel-cat-plan.test.ts
git commit -m "feat(pixel-cat): pure state machine and cat picking" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Cuộn len SVG pixel và CSS

**Files:**
- Create: `src/ui/YarnBall.tsx`
- Modify: `src/index.css` (thêm biến màu ở hai khối theme; thêm khối CSS trước `/* Tia lấp lánh khi bấm nút */`)
- Test: `tests/ui/yarn-ball.test.tsx`

**Interfaces:**
- Produces: `YarnBall({ bounce }: { bounce?: boolean })` — `<div class="pcat-yarn" data-bounce="1|0">` chứa `<svg aria-hidden>` 12×12 ô.
- CSS contract (Task 4 dùng): `.pcat-row` (đặt `--k`, `--fw`, nhận `--roll`), `.pcat` (+ `.pcat-loop` | `.pcat-once` | `.pcat-still`, `.pcat-breathe`, `.pcat-third`) nhận biến inline `--frames`, `--steps`, `--span`, `--ms`, `--oy` và `background-image`; `.pcat-yarn[data-bounce='1']`.

- [ ] **Step 1: Viết test thất bại**

`tests/ui/yarn-ball.test.tsx`:

```tsx
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { YarnBall } from '../../src/ui/YarnBall';

describe('YarnBall', () => {
  it('vẽ lưới 12×12 bằng các ô vuông, ẩn với trình đọc màn hình', () => {
    const { container } = render(<YarnBall />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 12 12');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('shape-rendering')).toBe('crispEdges');
    expect(container.querySelectorAll('rect').length).toBeGreaterThan(40);
  });
  it('data-bounce theo prop', () => {
    expect(render(<YarnBall />).container.firstElementChild!.getAttribute('data-bounce')).toBe('0');
    expect(render(<YarnBall bounce />).container.firstElementChild!.getAttribute('data-bounce')).toBe('1');
  });
});
```

- [ ] **Step 2: Chạy test để thấy thất bại**

Run: `npx vitest run tests/ui/yarn-ball.test.tsx`
Expected: FAIL — không resolve được `../../src/ui/YarnBall`.

- [ ] **Step 3: Viết `src/ui/YarnBall.tsx`**

```tsx
/** Cuộn len 12×12 ô: o = viền, f = len, d = sợi sẫm, h = điểm sáng, t = đuôi chỉ. */
const ROWS = [
  '....oooo....',
  '..oofffhoo..',
  '.offfhfffffo',
  'ofdffffdffdo',
  'offdfffffdfo',
  'offfdffffdfo',
  'offffdffdffo',
  'ofdfffdffffo',
  '.ofdffffdfo.',
  '..oofdfffoo.',
  '....ooooo.tt',
  '..........t.',
] as const;

const CELLS = ROWS.flatMap((row, y) =>
  [...row].flatMap((ch, x) => (ch === '.' ? [] : [{ key: `${x}-${y}`, x, y, cls: ch === 't' ? 'y-f' : `y-${ch}` }])),
);

/** Cuộn len pixel dùng chung cho cả nhóm mèo. Góc quay lấy từ biến CSS `--roll` của `.pcat-row`. */
export function YarnBall({ bounce = false }: { bounce?: boolean }) {
  return (
    <div className="pcat-yarn" data-bounce={bounce ? '1' : '0'}>
      <svg viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
        {CELLS.map((c) => (
          <rect key={c.key} x={c.x} y={c.y} width="1" height="1" className={c.cls} />
        ))}
      </svg>
    </div>
  );
}
```

(JSX dùng `shapeRendering`; React render ra attribute `shape-rendering="crispEdges"`, test ở trên đọc đúng attribute đó.)

- [ ] **Step 4: Thêm biến màu cuộn len vào `src/index.css`**

Dùng Edit hai lần (mỗi `old_string` là duy nhất trong file):

Khối sáng — thay
```css
  --fx-c: rgb(205 180 255 / 0.4);
```
bằng
```css
  --fx-c: rgb(205 180 255 / 0.4);
  --yarn-o: #9d174d;
  --yarn-f: #f472b6;
  --yarn-d: #db2777;
  --yarn-h: #fbcfe8;
```

Khối tối (`.dark`) — thay
```css
  --fx-c: rgb(124 92 220 / 0.22);
```
bằng
```css
  --fx-c: rgb(124 92 220 / 0.22);
  --yarn-o: #fbcfe8;
  --yarn-f: #f472b6;
  --yarn-d: #be4a8a;
  --yarn-h: #ffffff;
```

- [ ] **Step 5: Thêm khối CSS nhóm mèo**

Dùng Edit: thay đúng dòng `/* Tia lấp lánh khi bấm nút */` bằng khối dưới đây rồi nối lại dòng comment đó ở cuối khối:

```css
/* Nhóm mèo pixel chơi cuộn len theo cuộn trang. Sheet 50×50 px/khung, phóng --k lần. */
.pcat-row {
  --k: 3;
  --fw: calc(50px * var(--k));
  position: fixed;
  right: 4px;
  /* chân mèo nằm ở y=32/50 của khung → 18px trong suốt phía dưới */
  bottom: calc(var(--nav-h) - 18px * var(--k));
  z-index: 10;
  display: flex;
  align-items: flex-end;
  pointer-events: none;
}
.pcat {
  flex: none;
  width: var(--fw);
  height: var(--fw);
  margin-left: calc(-26px * var(--k));
  background-repeat: no-repeat;
  background-size: calc(var(--frames, 1) * var(--fw)) var(--fw);
  image-rendering: pixelated;
  transform-origin: 50% 64%;
  /* cuộn len nằm bên trái nhóm nên mèo luôn quay mặt sang trái */
  transform: translateY(var(--oy, 0px)) scaleX(-1);
}
.pcat-loop {
  animation: pcat-frames var(--ms, 800ms) steps(var(--steps), end) infinite;
}
.pcat-once {
  animation: pcat-frames var(--ms, 800ms) steps(var(--steps), end) forwards;
}
.pcat-breathe {
  animation: pcat-breathe 2.4s ease-in-out infinite alternate;
}
@keyframes pcat-frames {
  to {
    background-position-x: calc(var(--span) * var(--fw) * -1);
  }
}
@keyframes pcat-breathe {
  from {
    transform: translateY(var(--oy, 0px)) scaleX(-1) scaleY(1);
  }
  to {
    transform: translateY(var(--oy, 0px)) scaleX(-1) scaleY(1.04);
  }
}
.pcat-yarn {
  flex: none;
  width: calc(12px * var(--k));
  height: calc(12px * var(--k));
  margin-bottom: calc(18px * var(--k));
  margin-right: calc(14px * var(--k));
}
.pcat-yarn svg {
  display: block;
  width: 100%;
  height: 100%;
  transform: rotate(calc(var(--roll, 0) * 1deg));
}
.pcat-yarn[data-bounce='1'] {
  animation: pcat-yarn-hop 0.7s ease-out 1;
}
@keyframes pcat-yarn-hop {
  0%,
  100% {
    transform: translateY(0);
  }
  35% {
    transform: translateY(calc(-22px * var(--k)));
  }
  65% {
    transform: translateY(calc(-8px * var(--k)));
  }
}
.y-o {
  fill: var(--yarn-o);
}
.y-f {
  fill: var(--yarn-f);
}
.y-d {
  fill: var(--yarn-d);
}
.y-h {
  fill: var(--yarn-h);
}
@media (max-width: 360px) {
  .pcat-row {
    --k: 2;
  }
  .pcat-third {
    display: none;
  }
}

/* Tia lấp lánh khi bấm nút */
```

- [ ] **Step 6: Chạy test và typecheck**

Run: `npx vitest run tests/ui/yarn-ball.test.tsx && npm run typecheck`
Expected: test PASS (2 test), typecheck không lỗi.

- [ ] **Step 7: Commit**

```bash
git add src/ui/YarnBall.tsx src/index.css tests/ui/yarn-ball.test.tsx
git commit -m "feat(pixel-cat): pixel yarn ball and cat-group styles" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Component `PixelCat`

**Files:**
- Create: `src/ui/PixelCat.tsx`
- Test: `tests/ui/pixel-cat.test.tsx`

**Interfaces:**
- Consumes:
  - `pickCats`, `catStateNext`, `nextWakeMs`, `RUN_VELOCITY`, `SETTLE_AFTER_MS`, `CatStep`, `CatState` từ `./pixelCatPlan`
  - `AVAILABLE_CAT_IDS`, `SHEET_FRAMES`, `catSheetUrl`, `SheetName` từ `./pixelCatAssets`
  - `YarnBall` từ `./YarnBall`; `motionAllowed` từ `./motion`; `useOptionalAppData` từ `../app/AppData`
- Produces: `PixelCat({ show?: boolean; rng?: () => number })`. DOM: `div.pcat-row[aria-hidden]` chứa `YarnBall` + 2–3 `div.pcat[data-state]` (con thứ 3 có thêm `pcat-third`). `data-bounce="1"` trên cuộn len khi con dẫn đầu ở trạng thái `pounce`.

- [ ] **Step 1: Viết test thất bại**

`tests/ui/pixel-cat.test.tsx`:

```tsx
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { PixelCat } from '../../src/ui/PixelCat';

let scrollY = 0;
const FAKE = ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] as const;

beforeEach(() => {
  document.documentElement.classList.remove('reduce-motion');
  scrollY = 0;
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
  vi.useFakeTimers({ toFake: [...FAKE] });
});

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.classList.remove('reduce-motion');
});

const cats = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.pcat')];
const states = (c: HTMLElement) => cats(c).map((e) => e.dataset.state);
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
/** Cuộn `frames` khung hình, mỗi khung dịch `dy` px (40px/16ms ≈ 2500px/s). */
const scrollBy = (dy: number, frames: number) => {
  for (let i = 0; i < frames; i++) {
    act(() => {
      scrollY += dy;
      fireEvent.scroll(window);
      vi.advanceTimersByTime(16);
    });
  }
};

describe('PixelCat', () => {
  it('hiện 2 con (rng thấp) hoặc 3 con (rng cao), đều ở trạng thái idle, ẩn khỏi trình đọc màn hình', () => {
    const two = render(<PixelCat rng={() => 0} />);
    expect(cats(two.container)).toHaveLength(2);
    expect(states(two.container)).toEqual(['idle', 'idle']);
    const root = two.container.firstElementChild as HTMLElement;
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(root.className).toContain('pointer-events-none');
    expect(two.container.querySelector('.pcat-yarn')).not.toBeNull();
    two.unmount();

    const three = render(<PixelCat rng={() => 0.9} />);
    expect(cats(three.container)).toHaveLength(3);
    expect(cats(three.container)[2]!.className).toContain('pcat-third');
  });

  it('không hiện khi show=false hoặc khi bật giảm chuyển động', () => {
    const a = render(<PixelCat show={false} rng={() => 0} />);
    expect(a.container.firstElementChild).toBeNull();
    a.unmount();
    document.documentElement.classList.add('reduce-motion');
    const b = render(<PixelCat rng={() => 0} />);
    expect(b.container.firstElementChild).toBeNull();
  });

  it('cuộn thì chạy, dừng thì vồ rồi ngồi, im lâu thì lần lượt ngủ, cuộn lại thì thức dậy', () => {
    const { container } = render(<PixelCat rng={() => 0} />);
    scrollBy(40, 12);
    expect(states(container)).toEqual(['run', 'run']);

    wait(500);
    expect(states(container)).toEqual(['pounce', 'idle']);
    expect(container.querySelector('.pcat-yarn')!.getAttribute('data-bounce')).toBe('1');

    wait(1000);
    expect(states(container)).toEqual(['idle', 'idle']);
    expect(container.querySelector('.pcat-yarn')!.getAttribute('data-bounce')).toBe('0');

    wait(1000);
    expect(states(container)).toEqual(['settle', 'settle']);

    wait(7000);
    expect(states(container)).toEqual(['sleep', 'sleep']);

    scrollBy(40, 10);
    expect(states(container)[0]).toBe('wake');
  });

  it('không cuộn bao giờ thì vẫn tự nằm xuống rồi ngủ', () => {
    const { container } = render(<PixelCat rng={() => 0} />);
    wait(2100);
    expect(states(container)).toEqual(['settle', 'settle']);
    wait(7000);
    expect(states(container)).toEqual(['sleep', 'sleep']);
  });

  it('con trễ phản ứng chạy sau con dẫn đầu', () => {
    const { container } = render(<PixelCat rng={() => 0} />);
    scrollBy(40, 3);
    expect(states(container)).toEqual(['run', 'idle']);
  });

  it('đặt biến khung hình theo sheet đang dùng (run: 8 khung, lặp)', () => {
    const { container } = render(<PixelCat rng={() => 0} />);
    scrollBy(40, 3);
    const lead = cats(container)[0]!;
    expect(lead.className).toContain('pcat-loop');
    expect(lead.style.getPropertyValue('--frames')).toBe('8');
    expect(lead.style.getPropertyValue('--steps')).toBe('8');
    expect(lead.style.getPropertyValue('--span')).toBe('8');
    expect(lead.style.backgroundImage).toContain('Run');
  });

  it('gỡ component thì gỡ listener scroll và không còn timer treo', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<PixelCat rng={() => 0} />);
    unmount();
    expect(remove.mock.calls.some(([type]) => type === 'scroll')).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});
```

- [ ] **Step 2: Chạy test để thấy thất bại**

Run: `npx vitest run tests/ui/pixel-cat.test.tsx`
Expected: FAIL — không resolve được `../../src/ui/PixelCat`.

- [ ] **Step 3: Viết `src/ui/PixelCat.tsx`**

```tsx
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { motionAllowed } from './motion';
import { AVAILABLE_CAT_IDS, SHEET_FRAMES, catSheetUrl, type SheetName } from './pixelCatAssets';
import { RUN_VELOCITY, SETTLE_AFTER_MS, catStateNext, nextWakeMs, pickCats, type CatState, type CatStep } from './pixelCatPlan';
import { YarnBall } from './YarnBall';

/** Mỗi trạng thái dùng sheet nào, có lặp không, và một vòng hoạt họa kéo dài bao lâu (ms). */
const VIEW: Record<CatState, { sheet: SheetName; loop: boolean; ms: number }> = {
  idle: { sheet: 'idle', loop: true, ms: 1200 },
  run: { sheet: 'run', loop: true, ms: 560 },
  pounce: { sheet: 'meow', loop: false, ms: 700 },
  settle: { sheet: 'laying', loop: false, ms: 900 },
  sleep: { sheet: 'sleeping1', loop: true, ms: 2400 },
  wake: { sheet: 'stretching', loop: false, ms: 1000 },
};

/**
 * Nhóm 2–3 con mèo pixel chơi chung một cuộn len ở góc dưới: cuộn trang thì chạy, dừng thì vồ,
 * im lâu thì nằm rồi ngủ, cuộn lại thì vươn vai. Một listener scroll + một vòng rAF cho cả nhóm;
 * rAF tự dừng khi đứng yên (chỉ còn một setTimeout tới mốc ngủ kế tiếp).
 * Không hiện khi giảm chuyển động, khi tắt "Hình trang trí"/"Hiệu ứng động", hay thiếu ảnh.
 */
export function PixelCat({ show, rng = Math.random }: { show?: boolean; rng?: () => number }) {
  const appData = useOptionalAppData();
  const enabled = show ?? (appData ? !appData.loading && appData.settings.showDecor !== false && appData.settings.showFx !== false : true);
  // Chọn nhóm mèo đúng một lần cho mỗi lần mở app.
  const specs = useMemo(() => pickCats(rng, AVAILABLE_CAT_IDS), []); // eslint-disable-line react-hooks/exhaustive-deps
  const ok = enabled && specs.length > 0 && motionAllowed();
  const rootRef = useRef<HTMLDivElement>(null);
  const [steps, setSteps] = useState<readonly CatStep[]>(() => specs.map(() => ({ state: 'idle', since: 0 })));

  useEffect(() => {
    if (!ok) return;
    const root = rootRef.current;
    let cur: readonly CatStep[] = specs.map(() => ({ state: 'idle' as const, since: performance.now() }));
    setSteps(cur);
    let lastY = window.scrollY;
    let lastT = performance.now();
    let lastActive = lastT;
    let v = 0;
    let peak = 0;
    let movingSince: number | null = null;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };
    const start = () => {
      if (raf || document.hidden) return;
      lastT = performance.now() - 16;
      raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      timer = undefined;
      start();
    };
    const frame = (now: number) => {
      raf = 0;
      if (document.hidden) return;
      const dt = Math.max(1, now - lastT);
      const y = window.scrollY;
      const dy = Math.abs(y - lastY);
      v = v * 0.8 + ((dy / dt) * 1000) * 0.2;
      if (dy > 0) {
        lastActive = now;
        // quay từng nấc 45° cho đúng chất pixel
        root?.style.setProperty('--roll', String((Math.floor(y / 20) % 8) * 45));
      }
      lastY = y;
      lastT = now;
      const moving = v >= RUN_VELOCITY;
      if (moving) {
        if (movingSince === null) movingSince = now;
        peak = Math.max(peak, v);
      }
      const movingForMs = movingSince === null ? 0 : now - movingSince;
      const idleMs = now - lastActive;
      const next = cur.map((c, i) =>
        catStateNext(c, {
          now,
          moving,
          movingForMs,
          peak,
          idleMs,
          delayMs: specs[i]!.delayMs,
          sleepAfterMs: specs[i]!.sleepAfterMs,
          lead: i === 0,
        }),
      );
      if (next.some((n, i) => n !== cur[i])) {
        cur = next;
        setSteps(next);
      }
      if (!moving) {
        movingSince = null;
        peak = 0;
      }
      if (moving || v >= 1 || cur.some((c) => c.state === 'pounce' || c.state === 'wake')) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const ms = nextWakeMs(cur, specs, idleMs);
      if (ms !== null) timer = setTimeout(kick, ms + 16);
    };
    const onScroll = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      start();
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    // Không cuộn bao giờ thì vẫn tự nằm xuống rồi ngủ.
    timer = setTimeout(kick, SETTLE_AFTER_MS + 16);
    return () => {
      stop();
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ok, specs]);

  if (!ok) return null;
  return (
    <div ref={rootRef} aria-hidden="true" className="pcat-row pointer-events-none">
      <YarnBall bounce={steps[0]?.state === 'pounce'} />
      {steps.map((c, i) => {
        const view = VIEW[c.state];
        const frames = SHEET_FRAMES[view.sheet];
        const spec = specs[i]!;
        const anim = frames === 1 ? 'pcat-still' : view.loop ? 'pcat-loop' : 'pcat-once';
        const style = {
          backgroundImage: `url("${catSheetUrl(spec.id, view.sheet)}")`,
          '--frames': frames,
          // lặp: đi qua đủ N khung; chạy một lần: dừng ở khung cuối nên chỉ nhảy N-1 bước
          '--steps': view.loop ? frames : frames - 1,
          '--span': view.loop ? frames : frames - 1,
          '--ms': `${view.ms}ms`,
          '--oy': `${spec.offsetY}px`,
        } as CSSProperties;
        return (
          <div
            key={`${i}-${c.state}`}
            data-state={c.state}
            className={`pcat ${anim}${c.state === 'sleep' ? ' pcat-breathe' : ''}${i === 2 ? ' pcat-third' : ''}`}
            style={style}
          />
        );
      })}
    </div>
  );
}
```

- [ ] **Step 4: Chạy test**

Run: `npx vitest run tests/ui/pixel-cat.test.tsx`
Expected: PASS (7 test). Nếu một test thời gian lệch vài trăm ms so với kịch bản, **không nới điều kiện test**: xem lại mốc trong `frame()` (ví dụ `lastActive`, `movingSince`) vì máy trạng thái đã được test riêng ở Task 2.

- [ ] **Step 5: Chạy typecheck**

Run: `npm run typecheck`
Expected: không lỗi. (Nếu rule eslint comment `react-hooks/exhaustive-deps` bị coi là lỗi vì dự án không dùng eslint, xóa comment đó đi; nó không ảnh hưởng chạy.)

- [ ] **Step 6: Commit**

```bash
git add src/ui/PixelCat.tsx tests/ui/pixel-cat.test.tsx
git commit -m "feat(pixel-cat): scroll-driven PixelCat group component" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Gắn vào `Shell`, khớp spec, chạy toàn bộ kiểm tra

**Files:**
- Modify: `src/app/Shell.tsx` (import + mount cạnh `WanderingPal`)
- Modify: `docs/superpowers/specs/2026-12-12-pixel-cat-scroll-design.md`

**Interfaces:**
- Consumes: `PixelCat({ show?: boolean })` từ `../ui/PixelCat`

- [ ] **Step 1: Gắn component**

Edit `src/app/Shell.tsx`.

Thay `import { WanderingPal } from '../ui/WanderingPal';` bằng:

```tsx
import { PixelCat } from '../ui/PixelCat';
import { WanderingPal } from '../ui/WanderingPal';
```

Thay `      <WanderingPal show={fullscreen ? false : undefined} />` bằng:

```tsx
      <WanderingPal show={fullscreen ? false : undefined} />
      <PixelCat show={fullscreen ? false : undefined} />
```

- [ ] **Step 2: Khớp spec với thiết kế hướng quay mặt**

Edit `docs/superpowers/specs/2026-12-12-pixel-cat-scroll-design.md` (bốn chỗ, mỗi `old_text` là duy nhất):

1. `mèo chạy tại chỗ, cuộn len lăn theo \`scrollY\`; lật hướng theo chiều cuộn (xuống: quay mặt về phía cuộn len)` → `mèo chạy tại chỗ, cuộn len lăn theo \`scrollY\` (quay từng nấc 45°); mèo luôn quay mặt về phía cuộn len ở bên trái nhóm`
2. `| \`idle\` | mặc định, sau vồ | Sitting rồi Idle | ngồi, vẫy đuôi; cuộn len nằm cạnh |` → `| \`idle\` | mặc định, sau vồ | Idle | ngồi, vẫy đuôi; cuộn len nằm cạnh |`
3. `các con còn lại kêu Meow hoặc ngồi nhìn. Hướng lật của mỗi con theo vị trí của nó so với cuộn len.` → `các con còn lại ngồi nhìn (về \`idle\`). Cuộn len nằm ở phía trái nhóm nên mọi con đều quay mặt sang trái.`
4. `- Mèo xếp thành hàng ngang có chồng nhẹ lên nhau (âm margin), cuộn len nằm giữa/gần đầu hàng;` → `- Mèo xếp thành hàng ngang có chồng nhẹ lên nhau (âm margin), cuộn len nằm ở đầu bên trái hàng;` (nếu văn bản thật khác một chút, đọc lại file và sửa đúng câu tương ứng; ý nghĩa cần đạt là: cuộn len ở bên trái, mèo luôn quay trái.)

- [ ] **Step 3: Chạy toàn bộ kiểm tra**

Run: `npm test`
Expected: tất cả đạt; tổng = 427 + số test mới (3 + test ở `pixel-cat-plan` + 2 + 7). Báo lại con số thật, không đoán.

Run: `npm run typecheck && npm run build`
Expected: không lỗi; build thành công (PWA precache chấp nhận 42 PNG nhỏ).

- [ ] **Step 4: Commit**

```bash
git add src/app/Shell.tsx docs/superpowers/specs/2026-12-12-pixel-cat-scroll-design.md
git commit -m "feat(pixel-cat): mount PixelCat in Shell, align spec on facing direction" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Kiểm tra trực quan trong trình duyệt

**Files:** không sửa mã (trừ khi phát hiện lỗi layout; khi đó sửa `src/index.css` rồi chạy lại `npm test`).

- [ ] **Step 1: Chạy dev server**

Run (nền): `npm run dev` — ghi lại cổng in ra (thường `http://localhost:5173`).

- [ ] **Step 2: Mở trang bằng Chrome**

Nạp công cụ Chrome (`tabs_context_mcp`, `tabs_create_mcp`, `navigate`, `computer`, `javascript_tool`, `resize_window`) trong một lần `ToolSearch`. Mở tab mới tới trang Cài đặt hoặc trang Thống kê (trang dài, cuộn được). Đảm bảo "Giảm chuyển động" của app đang tắt và trình duyệt không bật giảm chuyển động.

- [ ] **Step 3: Kiểm tra các trạng thái**

Dùng `javascript_tool`:

```js
const st = () => [...document.querySelectorAll('.pcat')].map(e => e.dataset.state);
window.scrollTo(0, 0); st()
```
rồi `window.scrollBy(0, 1500)` lặp vài lần cách nhau ~16 ms (vòng `setInterval`) và đọc `st()` → mong đợi `run`; dừng ~1 s → lead `pounce`; chụp màn hình ở từng trạng thái; chờ ~10 s → `sleep`; cuộn lại → `wake`.

- [ ] **Step 4: Kiểm tra layout**

Chụp màn hình ở 320, 360, 390 px và một màn rộng (~1280), giao diện sáng và tối:
- ≤360 px: chỉ thấy 2 con, nhóm không quá ~55% bề rộng, không tràn ngang (`document.documentElement.scrollWidth <= innerWidth`).
- Chân mèo đứng sát mép trên thanh điều hướng, không chìm vào thanh.
- Cuộn len nằm ở bên trái nhóm, mèo quay mặt sang trái, không đè nút Chọn/Tiếp ở cuối trang.
- Màu cuộn len nhìn rõ ở cả sáng và tối.
- Bật "Giảm chuyển động" hoặc tắt "Hình trang trí" trong Cài đặt: nhóm mèo biến mất.

- [ ] **Step 5: Dừng dev server và đóng tab**

Dừng đúng tiến trình `npm run dev` đã khởi chạy (theo task id) và đóng tab đã mở.

- [ ] **Step 6: Nếu có chỉnh CSS thì commit**

```bash
npm test
git add src/index.css
git commit -m "fix(pixel-cat): layout tweaks from visual check" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

Không có chỉnh sửa thì bỏ qua bước này. Sau đó dùng `superpowers:finishing-a-development-branch` để chốt nhánh (nhớ rằng các thay đổi dở của người dùng không thuộc nhánh này).

---

## Self-review (đối chiếu spec)

- Mục 1 tiêu chí (chạy/vồ/ngủ/thức, không che nội dung, điều kiện ẩn, không tốn CPU, kiểm tra đạt): Task 2 (máy trạng thái), 4 (rAF dừng khi đứng yên, ẩn khi tab ẩn), 3 (layout, màn hẹp), 5 (`show={false}` toàn màn hình, build/test), 6 (xem trực quan).
- Mục 2 quyết định (LuizMelo CC0, 6 con, 2–3 con chọn ngẫu nhiên, cuộn len SVG chung, JS nhẹ + CSS `steps()`): Task 1, 2, 3, 4.
- Mục 3 assets (`assets/pixelcat`, 7 sheet, README + License, commit, `pixelated`, thiếu ảnh không hiện): Task 1, 3, 4 (`specs.length > 0`).
- Mục 4 kiến trúc `pixelCatPlan` / `PixelCat` / `YarnBall` / CSS / `Shell`: Task 2, 4, 3, 3, 5.
- Mục 5 máy trạng thái, chơi chung, trạng thái tạm luôn thoát: Task 2 (test "mọi trạng thái tạm đều thoát được"), Task 4.
- Mục 6 biên: giảm chuyển động (ok), màn ≤360 px (CSS Task 3, test con thứ 3 `pcat-third` ở Task 4), tab ẩn (Task 4), thiếu ảnh (Task 1 + 4), trang không cuộn được (timer ngủ độc lập, test "không cuộn bao giờ").
- Mục 7 kiểm thử: `pixel-cat-plan`, `pixel-cat`, bộ test cũ, kiểm tra trực quan 320/390/rộng sáng–tối: Task 2, 4, 5, 6.
- Mục 8 ngoài phạm vi (chọn mèo trong Cài đặt, chạm, leo thẻ, thay đổi dở của người dùng): không có task nào đụng tới; mỗi commit chỉ `git add` đúng file.
- Khác biệt có chủ ý so với bản spec đầu và đã sửa trong Task 5 Step 2: cuộn len cố định bên trái nên mèo luôn quay trái (thay vì lật theo chiều cuộn); trạng thái `idle` dùng sheet Idle (không "Sitting rồi Idle"); con không dẫn đầu ngồi nhìn thay vì kêu Meow.
