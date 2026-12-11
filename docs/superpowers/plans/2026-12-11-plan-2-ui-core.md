# Kế hoạch 2 — Giao diện cốt lõi (Plan 2: UI core) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Biến phần lõi đã có (Plan 1) thành web dùng được trên điện thoại: khung ứng dụng, nhập đề, thư viện, luyện tập, thi thử, ôn tập thông minh và flashcard, với phong cách claymorphism rực rỡ.

**Architecture:** React 19 + Tailwind v4, định tuyến bằng hash (không thêm thư viện). Dữ liệu đi qua một `AppDataProvider` đọc từ `storage/repo`. Mọi logic quyết định (xếp hàng câu hỏi, chấm bài thi, đồng hồ, kiểm tra khi sửa câu) nằm trong hàm thuần có test; thành phần React chỉ hiển thị và gọi hàm đó. Màn hình làm bài dùng chung một `QuestionView` và một bộ `reducer` trạng thái.

**Tech Stack:** React 19, Vite 8, TypeScript (strict), Tailwind CSS v4, Dexie, Vitest 5 + jsdom + @testing-library/react (mới), `@fontsource-variable/nunito` (mới, phông chạy offline).

**Phạm vi:** Plan 2 gồm khung app, Nhập đề, Thư viện, Luyện tập, Thi thử, Ôn tập, Flashcard. **Không** gồm Dashboard/Welcome đầy đủ, Thống kê, linh vật, Cài đặt đầy đủ, PWA/offline (Plan 3). Trong Plan 2, "Trang chủ" là bản tối giản (đếm số câu + lối tắt) và "Thống kê" là màn hình giữ chỗ; nút đổi sáng/tối nằm ở thanh trên cùng.

## Global Constraints

Sao nguyên văn từ spec `docs/superpowers/specs/2026-12-10-quiz-study-app-design.md`; mọi task đều phải tuân thủ.

- Giao diện hoàn toàn bằng tiếng Việt.
- "Giao diện mobile-first, phong cách claymorphism, màu rực rỡ, có sáng/tối."
- "Làm bài mỗi lần một câu; nút đáp án cao tối thiểu 48px; thanh tiến độ mỏng ở trên; đồng hồ và nút gắn cờ."
- "Chọn xong hiện đúng/sai ngay (màu + biểu tượng ✓/✗), giải thích, ghi chú; vuốt trái hoặc bấm 'Tiếp' để sang câu." (Luyện tập/Ôn tập. Thi thử **không** hiện đáp án khi làm.)
- "Máy tính: thêm cột bảng điều hướng câu; phím tắt 1–4/A–D chọn đáp án, Enter qua câu, F gắn cờ, Space lật flashcard."
- "Hỗ trợ cỡ chữ chỉnh được, đọc màn hình, điều hướng bàn phím. Hiệu ứng nhẹ, tắt được và tự tắt khi thiết bị bật 'giảm chuyển động'."
- "Giao diện chỉ gọi `domain` và `storage` qua các hàm rõ ràng." Thành phần React không được gọi Dexie (`db.table…`) trực tiếp; luôn qua `src/storage/repo.ts`.
- "Ghi vào IndexedDB ngay sau mỗi câu trả lời; … bài thi dở dang được lưu để làm tiếp."
- Thanh điều hướng dưới cùng đúng 5 mục theo thứ tự: Trang chủ, Luyện tập, Thi thử, Ôn tập, Thống kê. Flashcard, Thư viện, Nhập đề truy cập từ menu Luyện tập.
- Chữ luôn đạt tương phản ≥ 4.5:1; biểu tượng là SVG (không dùng emoji làm biểu tượng); vùng chạm ≥ 44px.
- Ngày dùng chuỗi `YYYY-MM-DD` theo giờ địa phương qua `todayString()`.
- Không đổi hành vi của `src/domain`, `src/importer` đã có (trừ phần bổ sung nêu trong Task 2). 124 test hiện có phải luôn xanh.
- Mỗi commit kết thúc bằng dòng: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Làm trên nhánh `feat/ui-core`, tách từ `feat/foundation-core` (không gộp vào `master` trong plan này).
- Mã trong plan là điểm khởi đầu đã được tính toán kỹ; nếu `npm run typecheck` hoặc test báo lỗi nhỏ (kiểu, import), người làm sửa cho đúng ý nghĩa của task rồi báo lại trong report.

## Bảng thiết kế (ui-ux-pro-max, đã chốt)

- Phong cách: Claymorphism (thẻ nổi bo 28px, bóng ngoài mềm + bóng trong sáng/tối), nút lún xuống khi bấm.
- Phông: **Nunito** (biến thiên 200–1000, có bộ ký tự tiếng Việt), tiêu đề weight 800–900, nội dung 500–600. Dùng gói `@fontsource-variable/nunito` để chạy offline.
- Màu (sáng): nền `#fbf7ff`, thẻ `#ffffff`, chữ `#1e1b3a`, tím chủ đạo `#7c3aed`, cam `#ff8a1f`, hồng `#ff5c93`, xanh dương `#2563eb`, vàng `#ffc41f`, xanh lá `#15803d`, đỏ `#dc2626`. Chữ trên cam/hồng/vàng luôn là `#1e1b3a`; chữ trên tím/xanh dương/xanh lá/đỏ là trắng ở chế độ sáng, và `#1e1b3a` ở chế độ tối (màu nền sáng hơn).
- Hiệu ứng: nảy nhẹ (≤ 350ms) khi đúng; mọi chuyển động tắt khi `prefers-reduced-motion`.

## Cấu trúc file

```
src/
  app/        route.ts, theme.ts, AppData.tsx, Shell.tsx, nav.ts
  ui/         cx.ts, Icon.tsx, Clay.tsx (Card, Button, Chip, ProgressBar), Dialog.tsx, EmptyState.tsx, useNow.ts
  domain/     session.ts, format.ts (mới)
  features/
    home/HomeScreen.tsx   stats/StatsScreen.tsx (giữ chỗ)
    import/ImportScreen.tsx
    shared/QuestionEditor.tsx, QuestionView.tsx, useQuestionKeys.ts
    run/runState.ts, QuizRunner.tsx, RunSummary.tsx
    practice/PracticeScreen.tsx, PracticeRun.tsx
    review/ReviewScreen.tsx
    exam/ExamScreen.tsx, ExamRun.tsx, ExamResult.tsx, NavGrid.tsx
    flashcard/FlashcardScreen.tsx, FlashcardRun.tsx
    library/LibraryScreen.tsx, filter.ts
  importer/revise.ts (mới)
tests/ (cùng cấu trúc, đuôi .test.ts hoặc .test.tsx)
```

---

### Task 1: Công cụ test giao diện + hệ thiết kế (token, phông, thành phần clay)

**Files:**
- Modify: `package.json` (qua npm), `vite.config.ts`, `src/index.css`, `index.html` (thêm `<meta name="theme-color" content="#7c3aed" />`)
- Create: `src/ui/cx.ts`, `src/ui/Icon.tsx`, `src/ui/Clay.tsx`, `src/app/theme.ts`
- Test: `tests/app/theme.test.ts`, `tests/ui/clay.test.tsx`

**Interfaces:**
- Produces:
  - `cx(...parts: Array<string | false | null | undefined>): string`
  - `Icon({ name: IconName; className?: string })`, `type IconName`
  - `Card`, `Button({ variant?: 'primary'|'orange'|'pink'|'blue'|'yellow'|'soft'|'green'|'red'; size?: 'md'|'lg'|'sm' } & ButtonHTMLAttributes)`, `Chip({ selected: boolean } & ButtonHTMLAttributes)`, `ProgressBar({ value, max, label, tone?, className? })`
  - `applyTheme(root: HTMLElement, s: { theme: 'light'|'dark'|'system'; fontScale: number }, prefersDark: boolean): boolean` (trả về `true` nếu đang tối)
  - Lớp CSS toàn cục: `.clay`, `.clay-press`, `.clay-inset`, `.anim-pop`; tiện ích Tailwind: `bg-bg bg-surface bg-surface-2 text-ink text-ink-soft border-line bg-primary text-on-primary bg-orange bg-pink bg-yellow bg-blue text-on-blue bg-green text-on-green bg-red text-on-red bg-ok-bg bg-bad-bg text-night rounded-clay`.

- [ ] **Step 1: Cài phụ thuộc** (nhánh `feat/ui-core` đã được tạo sẵn và đang checkout)

```bash
npm install @fontsource-variable/nunito
npm install -D jsdom @testing-library/react @testing-library/user-event
```

Trong `vite.config.ts`, đổi `include: ['tests/**/*.test.ts']` thành `include: ['tests/**/*.test.{ts,tsx}']`. Mọi test cần DOM đặt dòng đầu `// @vitest-environment jsdom`.

- [ ] **Step 2: Viết test thất bại**

`tests/app/theme.test.ts`:

```ts
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { applyTheme } from '../../src/app/theme';

describe('applyTheme', () => {
  it('light buộc sáng dù hệ thống tối', () => {
    const root = document.createElement('html');
    expect(applyTheme(root, { theme: 'light', fontScale: 1 }, true)).toBe(false);
    expect(root.classList.contains('dark')).toBe(false);
  });
  it('dark buộc tối', () => {
    const root = document.createElement('html');
    expect(applyTheme(root, { theme: 'dark', fontScale: 1 }, false)).toBe(true);
    expect(root.classList.contains('dark')).toBe(true);
  });
  it('system theo hệ thống', () => {
    const root = document.createElement('html');
    expect(applyTheme(root, { theme: 'system', fontScale: 1 }, true)).toBe(true);
    expect(applyTheme(root, { theme: 'system', fontScale: 1 }, false)).toBe(false);
    expect(root.classList.contains('dark')).toBe(false);
  });
  it('kẹp cỡ chữ trong 0.85–1.4 và bỏ giá trị không hợp lệ', () => {
    const root = document.createElement('html');
    applyTheme(root, { theme: 'light', fontScale: 3 }, false);
    expect(root.style.getPropertyValue('--font-scale')).toBe('1.4');
    applyTheme(root, { theme: 'light', fontScale: 0.1 }, false);
    expect(root.style.getPropertyValue('--font-scale')).toBe('0.85');
    applyTheme(root, { theme: 'light', fontScale: Number.NaN }, false);
    expect(root.style.getPropertyValue('--font-scale')).toBe('1');
  });
});
```

`tests/ui/clay.test.tsx`:

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Chip, ProgressBar } from '../../src/ui/Clay';
import { cx } from '../../src/ui/cx';

describe('cx', () => {
  it('bỏ giá trị falsy', () => {
    expect(cx('a', false, null, undefined, 'b')).toBe('a b');
  });
});

describe('Button', () => {
  it('gọi onClick và có type=button', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Bắt đầu</Button>);
    const btn = screen.getByRole('button', { name: 'Bắt đầu' });
    expect(btn.getAttribute('type')).toBe('button');
    await userEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
  it('disabled thì không gọi onClick', async () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Lưu</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Chip', () => {
  it('phản ánh selected bằng aria-pressed', () => {
    render(<Chip selected>Tất cả</Chip>);
    expect(screen.getByRole('button', { name: 'Tất cả' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('ProgressBar', () => {
  it('kẹp giá trị và đặt aria', () => {
    render(<ProgressBar value={15} max={10} label="Tiến độ" />);
    const bar = screen.getByRole('progressbar', { name: 'Tiến độ' });
    expect(bar.getAttribute('aria-valuenow')).toBe('10');
    expect(bar.getAttribute('aria-valuemax')).toBe('10');
  });
  it('max = 0 không chia cho 0', () => {
    render(<ProgressBar value={0} max={0} label="Rỗng" />);
    expect(screen.getByRole('progressbar', { name: 'Rỗng' }).getAttribute('aria-valuenow')).toBe('0');
  });
});
```

- [ ] **Step 3: Chạy để thấy thất bại**

Run: `npx vitest run tests/app/theme.test.ts tests/ui/clay.test.tsx`
Expected: FAIL (không tìm thấy module `src/app/theme`, `src/ui/Clay`, `src/ui/cx`).

- [ ] **Step 4: Viết `src/index.css`**

```css
@import "tailwindcss";
@import "@fontsource-variable/nunito";

@custom-variant dark (&:where(.dark, .dark *));

:root {
  --bg: #fbf7ff;
  --surface: #ffffff;
  --surface-2: #f3ecff;
  --ink: #1e1b3a;
  --ink-soft: #55507a;
  --line: #e4d9fb;
  --primary: #7c3aed;
  --on-primary: #ffffff;
  --orange: #ff8a1f;
  --pink: #ff5c93;
  --yellow: #ffc41f;
  --blue: #2563eb;
  --on-blue: #ffffff;
  --green: #15803d;
  --on-green: #ffffff;
  --red: #dc2626;
  --on-red: #ffffff;
  --ok-bg: #dcfce7;
  --bad-bg: #fee2e2;
  --shadow-rgb: 91 33 182;
  --hi: 0.85;
  --font-scale: 1;
}

.dark {
  --bg: #17122b;
  --surface: #241d42;
  --surface-2: #2f2656;
  --ink: #f4f0ff;
  --ink-soft: #bdb4e6;
  --line: #3d3369;
  --primary: #a78bfa;
  --on-primary: #1e1b3a;
  --blue: #60a5fa;
  --on-blue: #1e1b3a;
  --green: #4ade80;
  --on-green: #1e1b3a;
  --red: #f87171;
  --on-red: #1e1b3a;
  --ok-bg: #12351f;
  --bad-bg: #3f1620;
  --shadow-rgb: 0 0 0;
  --hi: 0.08;
}

@theme inline {
  --font-sans: "Nunito Variable", system-ui, sans-serif;
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-surface-2: var(--surface-2);
  --color-ink: var(--ink);
  --color-ink-soft: var(--ink-soft);
  --color-line: var(--line);
  --color-primary: var(--primary);
  --color-on-primary: var(--on-primary);
  --color-orange: var(--orange);
  --color-pink: var(--pink);
  --color-yellow: var(--yellow);
  --color-blue: var(--blue);
  --color-on-blue: var(--on-blue);
  --color-green: var(--green);
  --color-on-green: var(--on-green);
  --color-red: var(--red);
  --color-on-red: var(--on-red);
  --color-ok-bg: var(--ok-bg);
  --color-bad-bg: var(--bad-bg);
  --color-night: #1e1b3a;
  --radius-clay: 1.75rem;
}

html {
  font-size: calc(16px * var(--font-scale));
  background: var(--bg);
  color: var(--ink);
}

body {
  margin: 0;
  min-height: 100dvh;
  font-weight: 600;
  line-height: 1.5;
  -webkit-tap-highlight-color: transparent;
}

:focus-visible {
  outline: 3px solid var(--primary);
  outline-offset: 3px;
}

@layer components {
  .clay {
    border-radius: var(--radius-clay);
    box-shadow:
      0 12px 22px -8px rgb(var(--shadow-rgb) / 0.38),
      inset 0 -6px 10px rgb(0 0 0 / 0.09),
      inset 0 6px 10px rgb(255 255 255 / var(--hi));
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }
  .clay-press:active:not(:disabled) {
    transform: translateY(3px) scale(0.985);
    box-shadow:
      0 5px 10px -6px rgb(var(--shadow-rgb) / 0.38),
      inset 0 -3px 6px rgb(0 0 0 / 0.09),
      inset 0 3px 6px rgb(255 255 255 / var(--hi));
  }
  .clay-inset {
    border-radius: 1.25rem;
    box-shadow:
      inset 0 4px 10px rgb(var(--shadow-rgb) / 0.18),
      inset 0 -2px 4px rgb(255 255 255 / var(--hi));
  }
  .anim-pop {
    animation: pop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
}

@keyframes pop {
  0% { transform: scale(0.94); }
  100% { transform: scale(1); }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

- [ ] **Step 5: Viết `src/ui/cx.ts`, `src/app/theme.ts`**

```ts
// src/ui/cx.ts
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
```

```ts
// src/app/theme.ts
import type { SettingsRecord } from '../domain/types';

export function applyTheme(
  root: HTMLElement,
  s: Pick<SettingsRecord, 'theme' | 'fontScale'>,
  prefersDark: boolean,
): boolean {
  const dark = s.theme === 'dark' || (s.theme === 'system' && prefersDark);
  root.classList.toggle('dark', dark);
  const raw = Number.isFinite(s.fontScale) ? s.fontScale : 1;
  const scale = Math.min(1.4, Math.max(0.85, raw));
  root.style.setProperty('--font-scale', String(scale));
  return dark;
}
```

- [ ] **Step 6: Viết `src/ui/Icon.tsx`**

```tsx
import { cx } from './cx';

const PATHS = {
  check: ['M20 6 9 17l-5-5'],
  x: ['M18 6 6 18M6 6l12 12'],
  flag: ['M4 22V4', 'M4 4h13l-2 4 2 4H4'],
  home: ['M3 11 12 3l9 8', 'M5 10v10h5v-6h4v6h5V10'],
  pencil: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'],
  timer: ['M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M12 9v4l2 2', 'M9 2h6'],
  repeat: ['M17 2l4 4-4 4', 'M3 11V9a3 3 0 0 1 3-3h15', 'M7 22l-4-4 4-4', 'M21 13v2a3 3 0 0 1-3 3H3'],
  chart: ['M3 3v18h18', 'M7 15v3M12 9v9M17 5v13'],
  plus: ['M12 5v14M5 12h14'],
  book: ['M4 19.5V5.5A2.5 2.5 0 0 1 6.5 3H20v14H6.5a2.5 2.5 0 0 0 0 5H20'],
  cards: ['M3 8h13v12H3Z', 'M8 4h13v12'],
  moon: ['M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z'],
  sun: ['M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'],
  left: ['m15 18-6-6 6-6'],
  right: ['m9 18 6-6-6-6'],
  paste: ['M16 4h2a2 2 0 0 1 2 2v14H4V6a2 2 0 0 1 2-2h2', 'M9 2h6v4H9Z'],
  trash: ['M3 6h18', 'M8 6V4h8v2', 'M6 6l1 15h10l1-15'],
  search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M21 21l-4.3-4.3'],
  bulb: ['M9 18h6M10 22h4', 'M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2Z'],
  flip: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
  grid: ['M4 4h7v7H4ZM13 4h7v7h-7ZM4 13h7v7H4ZM13 13h7v7h-7Z'],
  list: ['M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cx('size-6 shrink-0', className)}
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
```

- [ ] **Step 7: Viết `src/ui/Clay.tsx`**

```tsx
import type { ButtonHTMLAttributes, ComponentProps, HTMLAttributes } from 'react';
import { cx } from './cx';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('clay bg-surface p-5', className)} {...rest} />;
}

type Variant = 'primary' | 'orange' | 'pink' | 'blue' | 'yellow' | 'green' | 'red' | 'soft';
type Size = 'sm' | 'md' | 'lg';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary',
  orange: 'bg-orange text-night',
  pink: 'bg-pink text-night',
  yellow: 'bg-yellow text-night',
  blue: 'bg-blue text-on-blue',
  green: 'bg-green text-on-green',
  red: 'bg-red text-on-red',
  soft: 'bg-surface text-ink',
};

const SIZE: Record<Size, string> = {
  sm: 'min-h-11 px-4 text-sm',
  md: 'min-h-12 px-5 text-base',
  lg: 'min-h-14 px-7 text-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type={type}
      className={cx(
        'clay clay-press inline-flex select-none items-center justify-center gap-2 font-extrabold',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANT[variant],
        SIZE[size],
        className,
      )}
      {...rest}
    />
  );
}

export function Chip({
  selected,
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cx(
        'inline-flex min-h-11 select-none items-center justify-center rounded-full px-4 text-sm font-extrabold',
        'transition-colors',
        selected
          ? 'bg-primary text-on-primary shadow-[inset_0_-3px_6px_rgb(0_0_0/0.15)]'
          : 'bg-surface-2 text-ink',
        className,
      )}
      {...rest}
    />
  );
}

const TONE = {
  primary: 'bg-primary',
  orange: 'bg-orange',
  pink: 'bg-pink',
  green: 'bg-green',
} as const;

export function ProgressBar({
  value,
  max,
  label,
  tone = 'primary',
  className,
}: {
  value: number;
  max: number;
  label: string;
  tone?: keyof typeof TONE;
  className?: string;
}) {
  const safeMax = Math.max(0, max);
  const now = Math.min(Math.max(value, 0), safeMax);
  const pct = safeMax === 0 ? 0 : (now / safeMax) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={now}
      className={cx('clay-inset h-3 w-full overflow-hidden bg-surface-2', className)}
    >
      <div
        className={cx('h-full rounded-full transition-[width] duration-300', TONE[tone])}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
```

- [ ] **Step 8: Chạy test, typecheck, build**

Run: `npx vitest run tests/app/theme.test.ts tests/ui/clay.test.tsx` → PASS.
Run: `npm test` (toàn bộ, phải còn xanh) · `npm run typecheck` · `npm run build` → đều thành công.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat(ui): design tokens, clay components, theme, jsdom test setup" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Thứ tự câu hỏi và các hàm kho dữ liệu cho UI

Vấn đề: id câu hỏi là UUID ngẫu nhiên nên `listQuestions` hiện không giữ thứ tự nhập, làm chế độ "tuần tự" vô nghĩa. Task này thêm `seq`, thêm kiểu cho bài thi dở dang, và các hàm sửa/xoá/đọc mà Thư viện và Thi thử cần.

**Files:**
- Modify: `src/domain/types.ts`, `src/storage/repo.ts`
- Test: `tests/storage/repo-ui.test.ts`

**Interfaces:**
- Produces:
  - `Question.seq?: number` (thứ tự nhập, bắt đầu 1, tăng dần)
  - `ExamInfo { questionIds: string[]; limitMs: number; deadline: number; answers: Record<string, UserAnswer>; flagged: string[] }`
  - `AttemptRecord.exam?: ExamInfo`
  - `listQuestions(db)` trả về mảng **đã sắp theo `seq`** (không có `seq` thì coi là 0, rồi theo `id`)
  - `addQuestions` gán `seq` mới cho câu mới; ghi đè câu cùng `id` thì giữ `seq` cũ
  - `updateQuestion(db, q: Question): Promise<Question>` — tính lại `fingerprint`, giữ `seq`, ném `Error('Không tìm thấy câu hỏi')` nếu không tồn tại, ném `Error('Câu hỏi trùng với một câu khác trong thư viện')` nếu fingerprint trùng câu khác
  - `deleteQuestion(db, id: string): Promise<void>` — xoá cả `progress`
  - `getAttempt(db, id: string): Promise<AttemptRecord | undefined>`, `deleteAttempt(db, id: string): Promise<void>`

- [ ] **Step 1: Viết test thất bại** — `tests/storage/repo-ui.test.ts`

```ts
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions,
  deleteAttempt,
  deleteQuestion,
  getAttempt,
  getProgressMap,
  listQuestions,
  saveAttempt,
  updateQuestion,
} from '../../src/storage/repo';
import { exportBackup, importBackup, parseBackup } from '../../src/storage/backup';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';

const TODAY = '2026-12-11';

function item(id: string): ImportItem {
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
  db = new QuizDB(`repo-ui-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('seq và thứ tự', () => {
  it('đánh số liên tiếp qua nhiều lần nhập và liệt kê đúng thứ tự nhập', async () => {
    await addQuestions(db, [item('z'), item('y')], TODAY);
    await addQuestions(db, [item('a')], TODAY);
    const list = await listQuestions(db);
    expect(list.map((q) => q.id)).toEqual(['z', 'y', 'a']);
    expect(list.map((q) => q.seq)).toEqual([1, 2, 3]);
  });
  it('ghi đè câu cùng id thì giữ seq cũ', async () => {
    await addQuestions(db, [item('x'), item('w')], TODAY);
    await addQuestions(db, [item('x')], TODAY);
    const list = await listQuestions(db);
    expect(list.find((q) => q.id === 'x')?.seq).toBe(1);
    expect(list).toHaveLength(2);
  });
  it('seq và exam đi qua sao lưu → khôi phục', async () => {
    await addQuestions(db, [item('p'), item('q')], TODAY);
    const attempt: AttemptRecord = {
      id: 'att1',
      mode: 'exam',
      startedAt: 1,
      finishedAt: null,
      durationMs: 0,
      score: 0,
      total: 2,
      items: [],
      inProgress: true,
      exam: { questionIds: ['p', 'q'], limitMs: 60000, deadline: 61000, answers: { p: ['a'] }, flagged: ['q'] },
    };
    await saveAttempt(db, attempt);
    const json = JSON.stringify(await exportBackup(db));
    const db2 = new QuizDB(`repo-ui-restore-${n++}`);
    try {
      await importBackup(db2, parseBackup(json), TODAY);
      expect((await listQuestions(db2)).map((q) => q.seq)).toEqual([1, 2]);
      expect((await getAttempt(db2, 'att1'))?.exam?.answers).toEqual({ p: ['a'] });
    } finally {
      await db2.delete();
    }
  });
});

describe('updateQuestion', () => {
  it('tính lại fingerprint và giữ seq', async () => {
    await addQuestions(db, [item('a'), item('b')], TODAY);
    const [qa] = await listQuestions(db);
    const saved = await updateQuestion(db, { ...qa!, text: 'Nội dung mới?' });
    expect(saved.fingerprint).not.toBe('fp-a');
    const list = await listQuestions(db);
    expect(list[0]?.text).toBe('Nội dung mới?');
    expect(list[0]?.seq).toBe(1);
  });
  it('từ chối khi trùng câu khác', async () => {
    await addQuestions(db, [item('a'), item('b')], TODAY);
    const [qa, qb] = await listQuestions(db);
    const first = await updateQuestion(db, { ...qa!, text: 'Trùng nhau?' });
    await expect(updateQuestion(db, { ...qb!, text: first.text })).rejects.toThrow(
      'Câu hỏi trùng với một câu khác trong thư viện',
    );
  });
  it('báo lỗi khi câu không tồn tại', async () => {
    await expect(updateQuestion(db, item('nope').question)).rejects.toThrow('Không tìm thấy câu hỏi');
  });
});

describe('deleteQuestion / attempts', () => {
  it('xoá câu thì xoá luôn tiến độ', async () => {
    await addQuestions(db, [item('a'), item('b')], TODAY);
    await deleteQuestion(db, 'a');
    expect((await listQuestions(db)).map((q) => q.id)).toEqual(['b']);
    expect([...(await getProgressMap(db)).keys()]).toEqual(['b']);
  });
  it('getAttempt / deleteAttempt', async () => {
    const a: AttemptRecord = {
      id: 'k', mode: 'practice', startedAt: 5, finishedAt: 6, durationMs: 1,
      score: 1, total: 1, items: [], inProgress: false,
    };
    await saveAttempt(db, a);
    expect((await getAttempt(db, 'k'))?.score).toBe(1);
    await deleteAttempt(db, 'k');
    expect(await getAttempt(db, 'k')).toBeUndefined();
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại**

Run: `npx vitest run tests/storage/repo-ui.test.ts` → FAIL (thiếu export/kiểu).

- [ ] **Step 3: Sửa `src/domain/types.ts`**

Trong `interface Question` thêm (sau `fingerprint`):

```ts
  /** Thứ tự nhập (tăng dần từ 1), để làm bài tuần tự đúng thứ tự đề. */
  seq?: number;
```

Thêm trước `AttemptRecord` và thêm trường vào `AttemptRecord`:

```ts
/** Trạng thái bài thi thử đang làm dở (lưu để làm tiếp). */
export interface ExamInfo {
  questionIds: string[];
  limitMs: number;
  /** Mốc hết giờ theo đồng hồ thật (epoch ms). */
  deadline: number;
  answers: Record<string, UserAnswer>;
  flagged: string[];
}
```

```ts
export interface AttemptRecord {
  // ...các trường cũ giữ nguyên...
  exam?: ExamInfo;
}
```

- [ ] **Step 4: Sửa `src/storage/repo.ts`**

Thêm import `questionFingerprint` từ `'../domain/normalize'`. Thay `addQuestions` và `listQuestions`, thêm hàm mới:

```ts
export async function addQuestions(
  db: QuizDB,
  items: ImportItem[],
  today: string,
): Promise<number> {
  await db.transaction('rw', db.questions, db.progress, async () => {
    const existingQs = await db.questions.toArray();
    const prev = new Map(existingQs.map((q) => [q.id, q]));
    let next = existingQs.reduce((m, q) => Math.max(m, q.seq ?? 0), 0);
    await db.questions.bulkPut(
      items.map((i) => ({ ...i.question, seq: prev.get(i.question.id)?.seq ?? ++next })),
    );
    const existing = await db.progress.bulkGet(items.map((i) => i.question.id));
    await db.progress.bulkAdd(
      items
        .filter((_, idx) => !existing[idx])
        .map((i) => initialProgress(i.question.id, i.previousResult, today)),
    );
  });
  return items.length;
}

export async function listQuestions(db: QuizDB): Promise<Question[]> {
  const all = await db.questions.toArray();
  return all.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0) || a.id.localeCompare(b.id));
}

export async function updateQuestion(db: QuizDB, q: Question): Promise<Question> {
  const fingerprint = questionFingerprint(q.text, q.choices.map((c) => c.text));
  return db.transaction('rw', db.questions, async () => {
    const existing = await db.questions.get(q.id);
    if (!existing) throw new Error('Không tìm thấy câu hỏi');
    const clash = await db.questions
      .where('fingerprint')
      .equals(fingerprint)
      .filter((o) => o.id !== q.id)
      .first();
    if (clash) throw new Error('Câu hỏi trùng với một câu khác trong thư viện');
    const stored: Question = { ...q, fingerprint, seq: existing.seq };
    await db.questions.put(stored);
    return stored;
  });
}

export async function deleteQuestion(db: QuizDB, id: string): Promise<void> {
  await db.transaction('rw', db.questions, db.progress, async () => {
    await db.questions.delete(id);
    await db.progress.delete(id);
  });
}

export function getAttempt(db: QuizDB, id: string): Promise<AttemptRecord | undefined> {
  return db.attempts.get(id);
}

export async function deleteAttempt(db: QuizDB, id: string): Promise<void> {
  await db.attempts.delete(id);
}
```

(Xoá định nghĩa `addQuestions`/`listQuestions` cũ.)

- [ ] **Step 5: Chạy test + toàn bộ + typecheck**

Run: `npx vitest run tests/storage` → PASS; `npm test` → toàn bộ xanh (≥ 124 + test mới); `npm run typecheck` sạch.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(storage): preserve import order (seq), add update/delete question and attempt helpers" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Logic phiên làm bài (hàm thuần): hàng đợi, bài thi, đồng hồ

**Files:**
- Create: `src/domain/session.ts`
- Test: `tests/domain/session.test.ts`

**Interfaces:**
- Consumes: `Question`, `ProgressRecord`, `AttemptItem`, `ExamInfo`, `UserAnswer` (types.ts); `gradeQuestion` (grading.ts); `isDue` (leitner.ts).
- Produces (tất cả export từ `src/domain/session.ts`):
  - `type Rng = () => number`; `shuffle<T>(items: readonly T[], rng?: Rng): T[]`
  - `type PracticeSource = 'all'|'unseen'|'wrong'|'flagged'`; `PRACTICE_SOURCES: PracticeSource[]`; `SOURCE_LABEL: Record<PracticeSource,string>`
  - `interface PracticeConfig { source: PracticeSource; order: 'sequential'|'shuffle'; count: number | null }` (`null` = tất cả)
  - `matchesSource(p: ProgressRecord | undefined, source): boolean`
  - `countBySource(questions, progress: Map<string,ProgressRecord>): Record<PracticeSource, number>`
  - `buildPracticeQueue(questions, progress, cfg, rng?): Question[]`
  - `practiceConfigToParams(cfg): URLSearchParams`; `practiceConfigFromParams(p: URLSearchParams): PracticeConfig`
  - `buildReviewQueue(questions, progress, today): Question[]`
  - `type FlashScope = 'due'|'new'|'all'`; `buildFlashcardQueue(questions, progress, today, scope, count: number | null, rng?): Question[]`
  - `buildExamQueue(questions, count, rng?): Question[]`; `newExamInfo(questionIds: string[], minutes: number, now: number): ExamInfo`
  - `isAnswered(a: UserAnswer | undefined): boolean`
  - `scoreExam(questions: Question[], info: ExamInfo, durationMs: number): { items: AttemptItem[]; correct: number; answered: number }`
  - `remainingMs(deadline: number, now: number): number`; `formatClock(ms: number): string` (`mm:ss`, hoặc `h:mm:ss` từ 1 giờ); `formatScore10(correct: number, total: number): string` (thang 10, một chữ số thập phân, dấu phẩy, vd `"8,5"`)
  - `correctAnswerTexts(q: Question): string[]`
  - `summarizeItems(items: AttemptItem[]): { correct: number; wrong: number; total: number; totalMs: number }`

- [ ] **Step 1: Viết test thất bại** — `tests/domain/session.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import {
  buildExamQueue,
  buildFlashcardQueue,
  buildPracticeQueue,
  buildReviewQueue,
  correctAnswerTexts,
  countBySource,
  formatClock,
  formatScore10,
  isAnswered,
  newExamInfo,
  practiceConfigFromParams,
  practiceConfigToParams,
  remainingMs,
  scoreExam,
  shuffle,
  summarizeItems,
} from '../../src/domain/session';
import { initialProgress } from '../../src/domain/progress';
import type { ProgressRecord, Question } from '../../src/domain/types';

function q(id: string, extra: Partial<Question> = {}): Question {
  return {
    id,
    type: 'single',
    text: `Câu ${id}?`,
    choices: [
      { id: 'a', text: 'Đáp án A' },
      { id: 'b', text: 'Đáp án B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
    ...extra,
  };
}

const TODAY = '2026-12-11';
const qs = ['1', '2', '3', '4', '5'].map((id) => q(id));

function prog(over: Record<string, Partial<ProgressRecord>>): Map<string, ProgressRecord> {
  const m = new Map<string, ProgressRecord>();
  for (const x of qs) m.set(x.id, { ...initialProgress(x.id, null, TODAY), ...(over[x.id] ?? {}) });
  return m;
}

describe('shuffle', () => {
  it('rng=0.999 giữ nguyên thứ tự, không đổi mảng gốc', () => {
    const src = [1, 2, 3, 4];
    expect(shuffle(src, () => 0.999)).toEqual([1, 2, 3, 4]);
    expect(src).toEqual([1, 2, 3, 4]);
  });
  it('giữ nguyên tập phần tử', () => {
    expect([...shuffle([1, 2, 3, 4, 5], () => 0)].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('practice queue', () => {
  const progress = prog({
    '2': { wrong: 2, answered: 2, box: 1 },
    '3': { flagged: true },
    '4': { answered: 1, correct: 1, box: 2 },
  });
  it('lọc theo nguồn', () => {
    const ids = (src: 'all' | 'unseen' | 'wrong' | 'flagged') =>
      buildPracticeQueue(qs, progress, { source: src, order: 'sequential', count: null }).map((x) => x.id);
    expect(ids('all')).toEqual(['1', '2', '3', '4', '5']);
    expect(ids('unseen')).toEqual(['1', '3', '5']);
    expect(ids('wrong')).toEqual(['2']);
    expect(ids('flagged')).toEqual(['3']);
  });
  it('giới hạn số câu và giữ thứ tự tuần tự', () => {
    const r = buildPracticeQueue(qs, progress, { source: 'all', order: 'sequential', count: 2 });
    expect(r.map((x) => x.id)).toEqual(['1', '2']);
  });
  it('thiếu tiến độ coi như chưa làm', () => {
    const r = buildPracticeQueue(qs, new Map(), { source: 'unseen', order: 'sequential', count: null });
    expect(r).toHaveLength(5);
  });
  it('đếm theo nguồn', () => {
    expect(countBySource(qs, progress)).toEqual({ all: 5, unseen: 3, wrong: 1, flagged: 1 });
  });
  it('khứ hồi qua URL, giá trị hỏng về mặc định', () => {
    const cfg = { source: 'wrong', order: 'shuffle', count: null } as const;
    expect(practiceConfigFromParams(practiceConfigToParams(cfg))).toEqual(cfg);
    const bad = practiceConfigFromParams(new URLSearchParams('src=zzz&order=x&n=abc'));
    expect(bad).toEqual({ source: 'all', order: 'sequential', count: 20 });
    expect(practiceConfigFromParams(new URLSearchParams('n=-5')).count).toBe(20);
  });
});

describe('review & flashcard queue', () => {
  const progress = prog({
    '1': { box: 1, dueDate: '2026-12-10' },
    '2': { box: 2, dueDate: '2026-12-11' },
    '3': { box: 1, dueDate: '2026-12-09' },
    '4': { box: 3, dueDate: '2026-12-20' },
  });
  it('chỉ lấy câu đến hạn, sắp theo ngày rồi hộp', () => {
    expect(buildReviewQueue(qs, progress, TODAY).map((x) => x.id)).toEqual(['3', '1', '2']);
  });
  it('câu mới (box 0, dueDate null) không phải câu đến hạn', () => {
    expect(buildReviewQueue(qs, progress, TODAY).map((x) => x.id)).not.toContain('5');
  });
  it('flashcard: due / new / all + giới hạn', () => {
    expect(buildFlashcardQueue(qs, progress, TODAY, 'due', null).map((x) => x.id)).toEqual(['3', '1', '2']);
    expect(buildFlashcardQueue(qs, progress, TODAY, 'new', null, () => 0.999).map((x) => x.id)).toEqual(['5']);
    expect(buildFlashcardQueue(qs, progress, TODAY, 'all', 2, () => 0.999)).toHaveLength(2);
  });
});

describe('exam', () => {
  it('buildExamQueue lấy đúng số câu, không vượt quá số có', () => {
    expect(buildExamQueue(qs, 3, () => 0.999).map((x) => x.id)).toEqual(['1', '2', '3']);
    expect(buildExamQueue(qs, 99, () => 0.999)).toHaveLength(5);
    expect(buildExamQueue(qs, -1)).toEqual([]);
  });
  it('newExamInfo đặt mốc hết giờ', () => {
    const info = newExamInfo(['1', '2'], 30, 1_000);
    expect(info).toEqual({
      questionIds: ['1', '2'], limitMs: 1_800_000, deadline: 1_801_000, answers: {}, flagged: [],
    });
  });
  it('scoreExam chấm đúng, câu bỏ trống tính sai và không phải đã làm', () => {
    const fill = q('9', { type: 'fill', choices: [], correctIds: [], acceptedAnswers: ['Lưu thông'] });
    const multi = q('8', {
      type: 'multiple',
      choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }],
      correctIds: ['a', 'b'],
    });
    const all = [qs[0]!, qs[1]!, fill, multi];
    const info = newExamInfo(['1', '2', '9', '8'], 10, 0);
    info.answers = { '1': ['a'], '2': ['b'], '9': ' lưu  thông. ', '8': ['a'] };
    const r = scoreExam(all, info, 4000);
    expect(r.items.map((i) => [i.questionId, i.correct])).toEqual([
      ['1', true], ['2', false], ['9', true], ['8', false],
    ]);
    expect(r.correct).toBe(2);
    expect(r.answered).toBe(4);
    expect(r.items.every((i) => i.ms === 1000)).toBe(true);
    const blank = scoreExam(all, newExamInfo(['1'], 10, 0), 1000);
    expect(blank.items[0]).toMatchObject({ questionId: '1', correct: false, answer: [] });
    expect(blank.answered).toBe(0);
  });
  it('isAnswered', () => {
    expect(isAnswered(undefined)).toBe(false);
    expect(isAnswered([])).toBe(false);
    expect(isAnswered('  ')).toBe(false);
    expect(isAnswered(['a'])).toBe(true);
    expect(isAnswered('x')).toBe(true);
  });
});

describe('đồng hồ và điểm', () => {
  it('remainingMs không âm', () => {
    expect(remainingMs(1000, 400)).toBe(600);
    expect(remainingMs(1000, 5000)).toBe(0);
  });
  it('formatClock', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(59_001)).toBe('01:00');
    expect(formatClock(65_000)).toBe('01:05');
    expect(formatClock(3_600_000)).toBe('1:00:00');
    expect(formatClock(-5)).toBe('00:00');
  });
  it('formatScore10', () => {
    expect(formatScore10(17, 20)).toBe('8,5');
    expect(formatScore10(0, 0)).toBe('0,0');
    expect(formatScore10(1, 3)).toBe('3,3');
  });
});

describe('tiện ích hiển thị', () => {
  it('correctAnswerTexts', () => {
    expect(correctAnswerTexts(q('1'))).toEqual(['Đáp án A']);
    expect(correctAnswerTexts(q('f', { type: 'fill', choices: [], correctIds: [], acceptedAnswers: ['x', 'y'] }))).toEqual(['x', 'y']);
  });
  it('summarizeItems', () => {
    expect(
      summarizeItems([
        { questionId: '1', answer: ['a'], correct: true, ms: 1000 },
        { questionId: '2', answer: ['b'], correct: false, ms: 500 },
      ]),
    ).toEqual({ correct: 1, wrong: 1, total: 2, totalMs: 1500 });
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại** — `npx vitest run tests/domain/session.test.ts` → FAIL (không có module).

- [ ] **Step 3: Viết `src/domain/session.ts`**

```ts
import { gradeQuestion } from './grading';
import { isDue } from './leitner';
import type { AttemptItem, ExamInfo, ProgressRecord, Question, UserAnswer } from './types';

export type Rng = () => number;

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export type PracticeSource = 'all' | 'unseen' | 'wrong' | 'flagged';
export const PRACTICE_SOURCES: PracticeSource[] = ['all', 'unseen', 'wrong', 'flagged'];
export const SOURCE_LABEL: Record<PracticeSource, string> = {
  all: 'Tất cả',
  unseen: 'Chưa làm',
  wrong: 'Từng sai',
  flagged: 'Đã gắn cờ',
};

export interface PracticeConfig {
  source: PracticeSource;
  order: 'sequential' | 'shuffle';
  /** null = tất cả */
  count: number | null;
}

export function matchesSource(p: ProgressRecord | undefined, source: PracticeSource): boolean {
  switch (source) {
    case 'all':
      return true;
    case 'unseen':
      return !p || (p.answered === 0 && p.box === 0);
    case 'wrong':
      return !!p && p.wrong > 0;
    case 'flagged':
      return !!p && p.flagged;
  }
}

export function countBySource(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
): Record<PracticeSource, number> {
  const out: Record<PracticeSource, number> = { all: 0, unseen: 0, wrong: 0, flagged: 0 };
  for (const q of questions) {
    for (const s of PRACTICE_SOURCES) {
      if (matchesSource(progress.get(q.id), s)) out[s]++;
    }
  }
  return out;
}

export function buildPracticeQueue(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  cfg: PracticeConfig,
  rng: Rng = Math.random,
): Question[] {
  const pool = questions.filter((q) => matchesSource(progress.get(q.id), cfg.source));
  const ordered = cfg.order === 'shuffle' ? shuffle(pool, rng) : pool;
  return cfg.count === null ? ordered : ordered.slice(0, Math.max(0, cfg.count));
}

export function practiceConfigToParams(cfg: PracticeConfig): URLSearchParams {
  return new URLSearchParams({
    src: cfg.source,
    order: cfg.order,
    n: cfg.count === null ? 'all' : String(cfg.count),
  });
}

export function practiceConfigFromParams(p: URLSearchParams): PracticeConfig {
  const src = p.get('src');
  const n = p.get('n');
  const num = Number(n);
  return {
    source: PRACTICE_SOURCES.includes(src as PracticeSource) ? (src as PracticeSource) : 'all',
    order: p.get('order') === 'shuffle' ? 'shuffle' : 'sequential',
    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,
  };
}

export function buildReviewQueue(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  today: string,
): Question[] {
  const due: Array<{ q: Question; p: ProgressRecord }> = [];
  for (const q of questions) {
    const p = progress.get(q.id);
    if (p && p.box >= 1 && isDue(p.dueDate, today)) due.push({ q, p });
  }
  due.sort(
    (a, b) => (a.p.dueDate ?? '').localeCompare(b.p.dueDate ?? '') || a.p.box - b.p.box,
  );
  return due.map((d) => d.q);
}

export type FlashScope = 'due' | 'new' | 'all';

export function buildFlashcardQueue(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  today: string,
  scope: FlashScope,
  count: number | null,
  rng: Rng = Math.random,
): Question[] {
  let pool: Question[];
  if (scope === 'due') pool = buildReviewQueue(questions, progress, today);
  else if (scope === 'new') pool = shuffle(questions.filter((q) => matchesSource(progress.get(q.id), 'unseen')), rng);
  else pool = shuffle(questions, rng);
  return count === null ? pool : pool.slice(0, Math.max(0, count));
}

export function buildExamQueue(questions: Question[], count: number, rng: Rng = Math.random): Question[] {
  return shuffle(questions, rng).slice(0, Math.max(0, count));
}

export function newExamInfo(questionIds: string[], minutes: number, now: number): ExamInfo {
  const limitMs = Math.round(minutes * 60_000);
  return { questionIds, limitMs, deadline: now + limitMs, answers: {}, flagged: [] };
}

export function isAnswered(a: UserAnswer | undefined): boolean {
  if (a === undefined) return false;
  return typeof a === 'string' ? a.trim() !== '' : a.length > 0;
}

export function scoreExam(
  questions: Question[],
  info: ExamInfo,
  durationMs: number,
): { items: AttemptItem[]; correct: number; answered: number } {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const ids = info.questionIds.filter((id) => byId.has(id));
  const each = ids.length === 0 ? 0 : Math.round(durationMs / ids.length);
  const items: AttemptItem[] = [];
  let correct = 0;
  let answered = 0;
  for (const id of ids) {
    const q = byId.get(id)!;
    const given = info.answers[id];
    const did = isAnswered(given);
    const ok = did && gradeQuestion(q, given as UserAnswer);
    if (did) answered++;
    if (ok) correct++;
    items.push({
      questionId: id,
      answer: did ? (given as UserAnswer) : q.type === 'fill' ? '' : [],
      correct: ok,
      ms: each,
    });
  }
  return { items, correct, answered };
}

export function remainingMs(deadline: number, now: number): number {
  return Math.max(0, deadline - now);
}

export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatScore10(correct: number, total: number): string {
  const v = total === 0 ? 0 : Math.round((correct / total) * 100) / 10;
  return v.toFixed(1).replace('.', ',');
}

export function correctAnswerTexts(q: Question): string[] {
  if (q.type === 'fill') return q.acceptedAnswers;
  const ok = new Set(q.correctIds);
  return q.choices.filter((c) => ok.has(c.id)).map((c) => c.text);
}

export function summarizeItems(items: AttemptItem[]): {
  correct: number;
  wrong: number;
  total: number;
  totalMs: number;
} {
  const correct = items.filter((i) => i.correct).length;
  return {
    correct,
    wrong: items.length - correct,
    total: items.length,
    totalMs: items.reduce((s, i) => s + (Number.isFinite(i.ms) ? i.ms : 0), 0),
  };
}
```

- [ ] **Step 4: Chạy test + toàn bộ + typecheck** — `npx vitest run tests/domain/session.test.ts` PASS; `npm test`, `npm run typecheck` sạch.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(domain): session queues, exam scoring, clock and score helpers" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Khung ứng dụng (định tuyến hash, dữ liệu dùng chung, thanh điều hướng dưới)

**Files:**
- Modify: `index.html` (meta viewport thêm `viewport-fit=cover`), `src/App.tsx`
- Create: `src/app/route.ts`, `src/app/useRoute.ts`, `src/app/nav.ts`, `src/app/AppData.tsx`, `src/app/Shell.tsx`, `src/app/routes.tsx`, `src/ui/EmptyState.tsx`, `src/ui/useNow.ts`, `src/features/home/HomeScreen.tsx`, `src/features/stats/StatsScreen.tsx`
- Test: `tests/app/route.test.ts`, `tests/app/shell.test.tsx`

**Interfaces:**
- Consumes: `getDb`, `QuizDB` (storage/db), `listQuestions`, `getProgressMap`, `getSettings`, `updateSettings` (storage/repo), `todayString`, `buildReviewQueue`, `applyTheme`, `Button`, `Card`, `Icon`.
- Produces:
  - `interface Route { path: string; params: URLSearchParams }`; `parseHash(hash: string): Route` (luôn chuẩn hoá `path` bắt đầu bằng `/`, không có `/` thừa ở cuối, trừ gốc `/`); `hrefFor(path, params?): string` (trả về chuỗi bắt đầu bằng `#`); `navigate(path, params?): void`
  - `useRoute(): Route`
  - `NAV_ITEMS`, `activeTab(path): string`, `isFullscreen(path): boolean` (đường dẫn kết thúc bằng `/run`)
  - `AppDataProvider({ db?, children })`, `useAppData(): { db: QuizDB; questions: Question[]; progress: Map<string, ProgressRecord>; settings: SettingsRecord; today: string; loading: boolean; error: string | null; refresh(): Promise<void> }`
  - `Shell({ route, children })`, `renderRoute(route): ReactNode`
  - `EmptyState({ title, body?, action? })`, `useNow(intervalMs = 1000): number`

- [ ] **Step 1: Viết test thất bại**

`tests/app/route.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { hrefFor, parseHash } from '../../src/app/route';
import { activeTab, isFullscreen } from '../../src/app/nav';

describe('parseHash', () => {
  it('rỗng hoặc # về gốc', () => {
    expect(parseHash('').path).toBe('/');
    expect(parseHash('#').path).toBe('/');
    expect(parseHash('#/').path).toBe('/');
  });
  it('chuẩn hoá dấu gạch chéo và tách query', () => {
    const r = parseHash('#/practice//run/?src=wrong&n=10');
    expect(r.path).toBe('/practice/run');
    expect(r.params.get('src')).toBe('wrong');
    expect(r.params.get('n')).toBe('10');
  });
});

describe('hrefFor', () => {
  it('ghép path và params', () => {
    expect(hrefFor('/exam')).toBe('#/exam');
    expect(hrefFor('/practice/run', { src: 'all', n: '20' })).toBe('#/practice/run?src=all&n=20');
    expect(hrefFor('/x', new URLSearchParams())).toBe('#/x');
  });
});

describe('nav', () => {
  it('trang con thuộc tab Luyện tập', () => {
    for (const p of ['/practice', '/practice/run', '/flashcard', '/flashcard/run', '/library', '/import']) {
      expect(activeTab(p)).toBe('/practice');
    }
    expect(activeTab('/exam/run')).toBe('/exam');
    expect(activeTab('/review')).toBe('/review');
    expect(activeTab('/stats')).toBe('/stats');
    expect(activeTab('/')).toBe('/');
    expect(activeTab('/khong-co')).toBe('/');
  });
  it('màn hình làm bài ẩn thanh điều hướng', () => {
    expect(isFullscreen('/practice/run')).toBe(true);
    expect(isFullscreen('/exam/run')).toBe(true);
    expect(isFullscreen('/exam')).toBe(false);
  });
});
```

`tests/app/shell.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { Shell } from '../../src/app/Shell';
import { parseHash } from '../../src/app/route';
import { QuizDB } from '../../src/storage/db';
import { addQuestions } from '../../src/storage/repo';
import type { ImportItem } from '../../src/domain/types';

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu ${id}?`,
      choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }],
      correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`shell-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

function Count() {
  const { questions, loading } = useAppData();
  return <p>{loading ? 'đang tải' : `có ${questions.length} câu`}</p>;
}

describe('AppDataProvider', () => {
  it('nạp dữ liệu và cập nhật sau refresh', async () => {
    await addQuestions(db, [item('1'), item('2')], '2026-12-11');
    render(
      <AppDataProvider db={db}>
        <Count />
      </AppDataProvider>,
    );
    await waitFor(() => expect(screen.getByText('có 2 câu')).toBeTruthy());
  });
});

describe('Shell', () => {
  it('có đúng 5 mục điều hướng theo thứ tự và đánh dấu mục hiện tại', async () => {
    render(
      <AppDataProvider db={db}>
        <Shell route={parseHash('#/import')}>nội dung</Shell>
      </AppDataProvider>,
    );
    const nav = await screen.findByRole('navigation', { name: 'Điều hướng chính' });
    const links = Array.from(nav.querySelectorAll('a'));
    expect(links.map((a) => a.textContent)).toEqual(['Trang chủ', 'Luyện tập', 'Thi thử', 'Ôn tập', 'Thống kê']);
    expect(links.filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.textContent)).toEqual(['Luyện tập']);
  });
  it('màn hình làm bài không hiện thanh điều hướng', async () => {
    render(
      <AppDataProvider db={db}>
        <Shell route={parseHash('#/practice/run')}>nội dung</Shell>
      </AppDataProvider>,
    );
    await screen.findByText('nội dung');
    expect(screen.queryByRole('navigation', { name: 'Điều hướng chính' })).toBeNull();
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại** — `npx vitest run tests/app/route.test.ts tests/app/shell.test.tsx` → FAIL.

- [ ] **Step 3: Viết `src/app/route.ts`, `src/app/useRoute.ts`, `src/app/nav.ts`**

```ts
// src/app/route.ts
export interface Route {
  path: string;
  params: URLSearchParams;
}

export function parseHash(hash: string): Route {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const q = raw.indexOf('?');
  const pathPart = q === -1 ? raw : raw.slice(0, q);
  const query = q === -1 ? '' : raw.slice(q + 1);
  return { path: '/' + pathPart.split('/').filter(Boolean).join('/'), params: new URLSearchParams(query) };
}

export function hrefFor(path: string, params?: URLSearchParams | Record<string, string>): string {
  const q = params ? new URLSearchParams(params).toString() : '';
  return `#${path}${q ? `?${q}` : ''}`;
}

export function navigate(path: string, params?: URLSearchParams | Record<string, string>): void {
  window.location.hash = hrefFor(path, params);
}
```

```ts
// src/app/useRoute.ts
import { useMemo, useSyncExternalStore } from 'react';
import { parseHash, type Route } from './route';

function subscribe(cb: () => void): () => void {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '');
  return useMemo(() => parseHash(hash), [hash]);
}
```

```ts
// src/app/nav.ts
import type { IconName } from '../ui/Icon';

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

export const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'Trang chủ', icon: 'home' },
  { path: '/practice', label: 'Luyện tập', icon: 'pencil' },
  { path: '/exam', label: 'Thi thử', icon: 'timer' },
  { path: '/review', label: 'Ôn tập', icon: 'repeat' },
  { path: '/stats', label: 'Thống kê', icon: 'chart' },
];

const PRACTICE_GROUP = ['/practice', '/flashcard', '/library', '/import'];

export function activeTab(path: string): string {
  const head = '/' + (path.split('/')[1] ?? '');
  if (PRACTICE_GROUP.includes(head)) return '/practice';
  if (head === '/exam' || head === '/review' || head === '/stats') return head;
  return '/';
}

export function isFullscreen(path: string): boolean {
  return path.endsWith('/run');
}
```

- [ ] **Step 4: Viết `src/ui/useNow.ts`, `src/ui/EmptyState.tsx`, `src/app/AppData.tsx`**

```ts
// src/ui/useNow.ts
import { useEffect, useState } from 'react';

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
```

```tsx
// src/ui/EmptyState.tsx
import type { ReactNode } from 'react';
import { Card } from './Clay';

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <Card className="mt-6 space-y-3 text-center">
      <h1 className="text-2xl font-black">{title}</h1>
      {body && <p className="text-ink-soft">{body}</p>}
      {action && <div className="flex justify-center pt-1">{action}</div>}
    </Card>
  );
}
```

```tsx
// src/app/AppData.tsx
import {
  createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode,
} from 'react';
import { todayString } from '../domain/dates';
import { DEFAULT_SETTINGS, type ProgressRecord, type Question, type SettingsRecord } from '../domain/types';
import { getDb, type QuizDB } from '../storage/db';
import { getProgressMap, getSettings, listQuestions } from '../storage/repo';

export interface AppData {
  db: QuizDB;
  questions: Question[];
  progress: Map<string, ProgressRecord>;
  settings: SettingsRecord;
  today: string;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

type Loaded = Omit<AppData, 'db' | 'refresh'>;

const Ctx = createContext<AppData | null>(null);

export function AppDataProvider({ db, children }: { db?: QuizDB; children: ReactNode }) {
  const database = useMemo(() => db ?? getDb(), [db]);
  const [state, setState] = useState<Loaded>({
    questions: [],
    progress: new Map(),
    settings: { ...DEFAULT_SETTINGS },
    today: todayString(),
    loading: true,
    error: null,
  });

  const refresh = useCallback(async () => {
    try {
      const [questions, progress, settings] = await Promise.all([
        listQuestions(database),
        getProgressMap(database),
        getSettings(database),
      ]);
      setState({ questions, progress, settings, today: todayString(), loading: false, error: null });
    } catch (e) {
      setState((s) => ({
        ...s,
        loading: false,
        error: e instanceof Error ? e.message : 'Không đọc được dữ liệu',
      }));
    }
  }, [database]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<AppData>(() => ({ db: database, ...state, refresh }), [database, state, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppData phải nằm trong AppDataProvider');
  return v;
}
```

- [ ] **Step 5: Viết `src/app/Shell.tsx`**

```tsx
import { useEffect, useState, type ReactNode } from 'react';
import { updateSettings } from '../storage/repo';
import { cx } from '../ui/cx';
import { Icon } from '../ui/Icon';
import { useAppData } from './AppData';
import { NAV_ITEMS, activeTab, isFullscreen } from './nav';
import { hrefFor, type Route } from './route';
import { applyTheme } from './theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function usePrefersDark(): boolean {
  const [dark, setDark] = useState(() => window.matchMedia?.(DARK_QUERY).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(DARK_QUERY);
    if (!mq) return;
    const on = () => setDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return dark;
}

export function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const { db, settings, refresh } = useAppData();
  const prefersDark = usePrefersDark();
  const isDark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);

  useEffect(() => {
    applyTheme(document.documentElement, settings, prefersDark);
  }, [settings, prefersDark]);

  async function toggleTheme() {
    await updateSettings(db, { theme: isDark ? 'light' : 'dark' });
    await refresh();
  }

  const fullscreen = isFullscreen(route.path);
  const tab = activeTab(route.path);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col md:max-w-3xl">
      {!fullscreen && (
        <header className="flex items-center justify-between px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
          <a href={hrefFor('/')} className="text-xl font-black text-primary">
            Ôn luyện trắc nghiệm
          </a>
          <button
            type="button"
            onClick={() => void toggleTheme()}
            aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            className="clay clay-press grid size-11 place-items-center bg-surface text-ink"
          >
            <Icon name={isDark ? 'sun' : 'moon'} />
          </button>
        </header>
      )}
      <main
        id="main"
        className={cx('flex-1 px-4', fullscreen ? 'pb-6 pt-[max(1rem,env(safe-area-inset-top))]' : 'pb-32 pt-2')}
      >
        {children}
      </main>
      {!fullscreen && (
        <nav
          aria-label="Điều hướng chính"
          className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-xl md:max-w-3xl"
        >
          <ul className="clay m-2 mb-[max(0.5rem,env(safe-area-inset-bottom))] flex gap-1 bg-surface p-1.5">
            {NAV_ITEMS.map((item) => {
              const active = item.path === tab;
              return (
                <li key={item.path} className="flex-1">
                  <a
                    href={hrefFor(item.path)}
                    aria-current={active ? 'page' : undefined}
                    className={cx(
                      'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-extrabold',
                      active ? 'bg-primary text-on-primary' : 'text-ink-soft',
                    )}
                  >
                    <Icon name={item.icon} className="size-5" />
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
```

- [ ] **Step 6: Viết màn hình tối giản + `routes.tsx` + `App.tsx`**

```tsx
// src/features/home/HomeScreen.tsx  (bản tối giản; Plan 3 thay bằng Dashboard/Welcome)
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
```

```tsx
// src/features/stats/StatsScreen.tsx  (giữ chỗ; Plan 3 làm đầy đủ)
import { EmptyState } from '../../ui/EmptyState';

export function StatsScreen() {
  return <EmptyState title="Thống kê" body="Biểu đồ tiến độ và heatmap sẽ có ở bản sau." />;
}
```

```tsx
// src/app/routes.tsx
import type { ReactNode } from 'react';
import { HomeScreen } from '../features/home/HomeScreen';
import { StatsScreen } from '../features/stats/StatsScreen';
import { EmptyState } from '../ui/EmptyState';
import type { Route } from './route';

function ComingSoon({ name }: { name: string }) {
  return <EmptyState title={name} body="Màn hình này sẽ được làm trong các task kế tiếp." />;
}

/** Các task sau thay từng dòng ComingSoon bằng màn hình thật. */
export function renderRoute(route: Route): ReactNode {
  switch (route.path) {
    case '/':
      return <HomeScreen />;
    case '/stats':
      return <StatsScreen />;
    case '/import':
      return <ComingSoon name="Nhập đề" />;
    case '/library':
      return <ComingSoon name="Thư viện" />;
    case '/practice':
    case '/practice/run':
      return <ComingSoon name="Luyện tập" />;
    case '/exam':
    case '/exam/run':
    case '/exam/result':
      return <ComingSoon name="Thi thử" />;
    case '/review':
    case '/review/run':
      return <ComingSoon name="Ôn tập" />;
    case '/flashcard':
    case '/flashcard/run':
      return <ComingSoon name="Flashcard" />;
    default:
      return <EmptyState title="Không tìm thấy trang" />;
  }
}
```

```tsx
// src/App.tsx
import { AppDataProvider, useAppData } from './app/AppData';
import { Shell } from './app/Shell';
import { renderRoute } from './app/routes';
import { useRoute } from './app/useRoute';
import { EmptyState } from './ui/EmptyState';

function Screens() {
  const route = useRoute();
  const { loading, error } = useAppData();
  return (
    <Shell route={route}>
      {loading ? (
        <p role="status" className="p-6 text-center text-ink-soft">Đang tải dữ liệu…</p>
      ) : error ? (
        <EmptyState title="Không đọc được dữ liệu" body={error} />
      ) : (
        renderRoute(route)
      )}
    </Shell>
  );
}

export default function App() {
  return (
    <AppDataProvider>
      <Screens />
    </AppDataProvider>
  );
}
```

Trong `index.html`, đổi meta viewport thành `width=device-width, initial-scale=1.0, viewport-fit=cover`.

- [ ] **Step 7: Chạy test + toàn bộ + typecheck + build** → tất cả xanh. Mở thử `npx vite --port 5199` (do chính bạn khởi chạy; dừng đúng tiến trình đó khi xong) và xác nhận thanh điều hướng 5 mục hiện ra, bấm chuyển được trang.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat(app): hash router, app data provider, shell with bottom navigation" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Nhập đề (dán → xem trước → sửa → lưu)

**Files:**
- Create: `src/importer/revise.ts`, `src/features/shared/QuestionEditor.tsx`, `src/features/import/ImportScreen.tsx`
- Modify: `src/app/routes.tsx` (route `/import`)
- Test: `tests/importer/revise.test.ts`, `tests/features/import.test.tsx`

**Interfaces:**
- Consumes: `parseLmsText`, `ParsedQuestion` (importer/lmsParser), `planImport` (importer/plan), `addQuestions` (storage/repo), `useAppData`, `newId`.
- Produces:
  - `type Editable = Pick<Question, 'type'|'text'|'choices'|'correctIds'|'acceptedAnswers'|'explanation'>`
  - `validateEditable(p: Editable): string[]` — danh sách lỗi chặn (tiếng Việt); rỗng nghĩa là hợp lệ
  - `setType<T extends Editable>(p: T, type: Question['type']): T`, `toggleCorrect<T extends Editable>(p: T, choiceId: string): T`, `setChoiceText<T extends Editable>(p: T, choiceId: string, text: string): T`, `addChoice<T extends Editable>(p: T): T`, `removeChoice<T extends Editable>(p: T, choiceId: string): T`
  - `QuestionEditor<T extends Editable>({ value: T; onChange: (next: T) => void })` (dùng lại ở Thư viện)

- [ ] **Step 1: Viết test thất bại**

`tests/importer/revise.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  addChoice, removeChoice, setChoiceText, setType, toggleCorrect, validateEditable, type Editable,
} from '../../src/importer/revise';

function single(): Editable {
  return {
    type: 'single',
    text: 'Câu hỏi?',
    choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
  };
}

describe('validateEditable', () => {
  it('câu hợp lệ không có lỗi', () => {
    expect(validateEditable(single())).toEqual([]);
  });
  it('bắt các lỗi chặn của câu chọn đáp án', () => {
    expect(validateEditable({ ...single(), text: '  ' })).toContain('Thiếu nội dung câu hỏi');
    expect(validateEditable({ ...single(), correctIds: [] })).toContain('Chưa chọn đáp án đúng');
    expect(validateEditable({ ...single(), correctIds: ['a', 'b'] })).toContain('Dạng này chỉ có một đáp án đúng');
    expect(validateEditable({ ...single(), choices: [{ id: 'a', text: 'A' }] })).toContain('Cần ít nhất 2 lựa chọn');
    expect(validateEditable({ ...single(), correctIds: ['zzz'] })).toContain('Đáp án đúng không thuộc danh sách lựa chọn');
    expect(
      validateEditable({ ...single(), choices: [{ id: 'a', text: '' }, { id: 'b', text: 'B' }] }),
    ).toContain('Có lựa chọn bị trống');
  });
  it('nhiều đáp án cho phép nhiều đáp án đúng', () => {
    expect(validateEditable({ ...single(), type: 'multiple', correctIds: ['a', 'b'] })).toEqual([]);
  });
  it('điền khuyết cần ít nhất một đáp án chấp nhận', () => {
    const fill: Editable = { ...single(), type: 'fill', choices: [], correctIds: [], acceptedAnswers: [' '] };
    expect(validateEditable(fill)).toContain('Chưa có đáp án chấp nhận được');
    expect(validateEditable({ ...fill, acceptedAnswers: ['Lưu thông'] })).toEqual([]);
  });
});

describe('chỉnh sửa', () => {
  it('toggleCorrect: một đáp án thì thay thế, nhiều đáp án thì bật/tắt', () => {
    expect(toggleCorrect(single(), 'b').correctIds).toEqual(['b']);
    const m = { ...single(), type: 'multiple' as const, correctIds: ['a'] };
    expect(toggleCorrect(m, 'b').correctIds).toEqual(['a', 'b']);
    expect(toggleCorrect(toggleCorrect(m, 'b'), 'a').correctIds).toEqual(['b']);
  });
  it('setType: nhiều → một giữ đáp án đầu; sang điền khuyết lấy chữ của đáp án đúng', () => {
    const m = { ...single(), type: 'multiple' as const, correctIds: ['b', 'c'] };
    expect(setType(m, 'single').correctIds).toEqual(['b']);
    const f = setType(single(), 'fill');
    expect(f).toMatchObject({ type: 'fill', choices: [], correctIds: [], acceptedAnswers: ['A'] });
  });
  it('setType cùng loại trả về chính đối tượng', () => {
    const s = single();
    expect(setType(s, 'single')).toBe(s);
  });
  it('setChoiceText / addChoice / removeChoice', () => {
    expect(setChoiceText(single(), 'b', 'Mới').choices[1]?.text).toBe('Mới');
    const added = addChoice(single());
    expect(added.choices).toHaveLength(4);
    expect(new Set(added.choices.map((c) => c.id)).size).toBe(4);
    const removed = removeChoice(single(), 'a');
    expect(removed.choices.map((c) => c.id)).toEqual(['b', 'c']);
    expect(removed.correctIds).toEqual([]);
  });
});
```

`tests/features/import.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { ImportScreen } from '../../src/features/import/ImportScreen';
import { parseLmsText } from '../../src/importer/lmsParser';
import { planImport } from '../../src/importer/plan';
import { QuizDB } from '../../src/storage/db';
import { listQuestions } from '../../src/storage/repo';
import { COLLAPSED_SAMPLE } from '../fixtures/lms';

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`import-ui-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

function setup() {
  return render(
    <AppDataProvider db={db}>
      <ImportScreen />
    </AppDataProvider>,
  );
}

describe('ImportScreen', () => {
  it('dán 10 câu mẫu → xem trước → lưu vào thư viện', async () => {
    const expected = planImport(parseLmsText(COLLAPSED_SAMPLE), new Set()).toAdd.length;
    expect(expected).toBeGreaterThan(0);
    setup();
    const box = await screen.findByLabelText('Văn bản đề');
    fireEvent.change(box, { target: { value: COLLAPSED_SAMPLE } });
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích đề' }));
    await screen.findByText(`${expected} câu sẽ nhập`);
    await userEvent.click(screen.getByRole('button', { name: /Lưu .* vào thư viện/ }));
    await waitFor(async () => expect((await listQuestions(db)).length).toBe(expected));
    await screen.findByText(/Đã nhập/);
  });

  it('văn bản không có câu hỏi thì báo lỗi và ở lại bước dán', async () => {
    setup();
    const box = await screen.findByLabelText('Văn bản đề');
    fireEvent.change(box, { target: { value: 'xin chào' } });
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích đề' }));
    await screen.findByText(/Không tìm thấy câu hỏi nào/);
    expect(screen.queryByText(/câu sẽ nhập/)).toBeNull();
  });
});
```

(Nếu `parseLmsText('xin chào')` không trả mảng rỗng, người làm đổi ví dụ cho khớp hành vi thực của parser và ghi vào report.)

- [ ] **Step 2: Chạy để thấy thất bại** — `npx vitest run tests/importer/revise.test.ts tests/features/import.test.tsx` → FAIL.

- [ ] **Step 3: Viết `src/importer/revise.ts`**

```ts
import { newId } from '../domain/ids';
import type { Question } from '../domain/types';

export type Editable = Pick<
  Question,
  'type' | 'text' | 'choices' | 'correctIds' | 'acceptedAnswers' | 'explanation'
>;

export function validateEditable(p: Editable): string[] {
  const issues: string[] = [];
  if (p.text.trim() === '') issues.push('Thiếu nội dung câu hỏi');
  if (p.type === 'fill') {
    if (!p.acceptedAnswers.some((a) => a.trim() !== '')) issues.push('Chưa có đáp án chấp nhận được');
    return issues;
  }
  if (p.choices.length < 2) issues.push('Cần ít nhất 2 lựa chọn');
  if (p.choices.some((c) => c.text.trim() === '')) issues.push('Có lựa chọn bị trống');
  if (p.correctIds.length === 0) issues.push('Chưa chọn đáp án đúng');
  if (p.type !== 'multiple' && p.correctIds.length > 1) issues.push('Dạng này chỉ có một đáp án đúng');
  if (p.correctIds.some((id) => !p.choices.some((c) => c.id === id))) {
    issues.push('Đáp án đúng không thuộc danh sách lựa chọn');
  }
  return issues;
}

export function setType<T extends Editable>(p: T, type: Question['type']): T {
  if (type === p.type) return p;
  if (type === 'fill') {
    const fromChoices = p.choices.filter((c) => p.correctIds.includes(c.id)).map((c) => c.text);
    return {
      ...p,
      type,
      choices: [],
      correctIds: [],
      acceptedAnswers: p.acceptedAnswers.length > 0 ? p.acceptedAnswers : fromChoices,
    };
  }
  return {
    ...p,
    type,
    correctIds: type === 'multiple' ? p.correctIds : p.correctIds.slice(0, 1),
    acceptedAnswers: [],
  };
}

export function toggleCorrect<T extends Editable>(p: T, choiceId: string): T {
  if (p.type === 'fill') return p;
  if (p.type !== 'multiple') return { ...p, correctIds: [choiceId] };
  const has = p.correctIds.includes(choiceId);
  return {
    ...p,
    correctIds: has ? p.correctIds.filter((id) => id !== choiceId) : [...p.correctIds, choiceId],
  };
}

export function setChoiceText<T extends Editable>(p: T, choiceId: string, text: string): T {
  return { ...p, choices: p.choices.map((c) => (c.id === choiceId ? { ...c, text } : c)) };
}

export function addChoice<T extends Editable>(p: T): T {
  return { ...p, choices: [...p.choices, { id: `c-${newId().slice(0, 8)}`, text: '' }] };
}

export function removeChoice<T extends Editable>(p: T, choiceId: string): T {
  return {
    ...p,
    choices: p.choices.filter((c) => c.id !== choiceId),
    correctIds: p.correctIds.filter((id) => id !== choiceId),
  };
}
```

- [ ] **Step 4: Viết `src/features/shared/QuestionEditor.tsx`**

```tsx
import { useId, useState } from 'react';
import {
  addChoice, removeChoice, setChoiceText, setType, toggleCorrect, type Editable,
} from '../../importer/revise';
import { Button, Chip } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';

const TYPES: Array<{ type: Editable['type']; label: string }> = [
  { type: 'single', label: 'Một đáp án' },
  { type: 'multiple', label: 'Nhiều đáp án' },
  { type: 'truefalse', label: 'Đúng/Sai' },
  { type: 'fill', label: 'Điền khuyết' },
];

const FIELD = 'clay-inset w-full bg-surface px-4 py-3 text-base font-semibold text-ink';

export function QuestionEditor<T extends Editable>({
  value,
  onChange,
}: {
  value: T;
  onChange: (next: T) => void;
}) {
  const uid = useId();
  const [acceptedRaw, setAcceptedRaw] = useState(() => value.acceptedAnswers.join('\n'));
  const multi = value.type === 'multiple';

  return (
    <div className="space-y-4">
      <label className="block space-y-1">
        <span className="text-sm font-extrabold text-ink-soft">Nội dung câu hỏi</span>
        <textarea
          className={FIELD}
          rows={3}
          value={value.text}
          onChange={(e) => onChange({ ...value, text: e.target.value })}
        />
      </label>

      <div role="group" aria-label="Loại câu hỏi" className="flex flex-wrap gap-2">
        {TYPES.map((t) => (
          <Chip
            key={t.type}
            selected={value.type === t.type}
            onClick={() => {
              const next = setType(value, t.type);
              if (t.type === 'fill') setAcceptedRaw(next.acceptedAnswers.join('\n'));
              onChange(next);
            }}
          >
            {t.label}
          </Chip>
        ))}
      </div>

      {value.type === 'fill' ? (
        <label className="block space-y-1">
          <span className="text-sm font-extrabold text-ink-soft">Đáp án chấp nhận (mỗi dòng một đáp án)</span>
          <textarea
            className={FIELD}
            rows={3}
            value={acceptedRaw}
            onChange={(e) => {
              setAcceptedRaw(e.target.value);
              onChange({
                ...value,
                acceptedAnswers: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
              });
            }}
          />
        </label>
      ) : (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-extrabold text-ink-soft">
            Lựa chọn (bấm vòng tròn để đặt đáp án đúng)
          </legend>
          {value.choices.map((c, i) => {
            const right = value.correctIds.includes(c.id);
            return (
              <div key={c.id} className="flex items-center gap-2">
                <button
                  type="button"
                  role={multi ? 'checkbox' : 'radio'}
                  aria-checked={right}
                  aria-label={`Đặt lựa chọn ${i + 1} là đáp án đúng`}
                  onClick={() => onChange(toggleCorrect(value, c.id))}
                  className={cx(
                    'grid size-11 shrink-0 place-items-center rounded-full',
                    right ? 'bg-green text-on-green' : 'bg-surface-2 text-ink-soft',
                  )}
                >
                  <Icon name="check" className={right ? '' : 'opacity-30'} />
                </button>
                <input
                  className={cx(FIELD, 'min-h-12 py-2')}
                  aria-label={`Nội dung lựa chọn ${i + 1}`}
                  value={c.text}
                  onChange={(e) => onChange(setChoiceText(value, c.id, e.target.value))}
                />
                <button
                  type="button"
                  aria-label={`Xoá lựa chọn ${i + 1}`}
                  onClick={() => onChange(removeChoice(value, c.id))}
                  className="grid size-11 shrink-0 place-items-center text-red"
                >
                  <Icon name="trash" />
                </button>
              </div>
            );
          })}
          <Button variant="soft" size="sm" onClick={() => onChange(addChoice(value))}>
            <Icon name="plus" className="size-4" /> Thêm lựa chọn
          </Button>
        </fieldset>
      )}

      <label className="block space-y-1" htmlFor={`${uid}-exp`}>
        <span className="text-sm font-extrabold text-ink-soft">Giải thích (tuỳ chọn)</span>
        <textarea
          id={`${uid}-exp`}
          className={FIELD}
          rows={2}
          value={value.explanation}
          onChange={(e) => onChange({ ...value, explanation: e.target.value })}
        />
      </label>
    </div>
  );
}
```

- [ ] **Step 5: Viết `src/features/import/ImportScreen.tsx`**

```tsx
import { useMemo, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { parseLmsText, type ParsedQuestion } from '../../importer/lmsParser';
import { planImport } from '../../importer/plan';
import { validateEditable } from '../../importer/revise';
import { addQuestions } from '../../storage/repo';
import { Button, Card, Chip } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';
import { QuestionEditor } from '../shared/QuestionEditor';

type Stage = 'input' | 'preview' | 'done';

export function ImportScreen() {
  const { db, questions, today, loading, refresh } = useAppData();
  const [stage, setStage] = useState<Stage>('input');
  const [raw, setRaw] = useState('');
  const [parsed, setParsed] = useState<ParsedQuestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState({ added: 0, wrong: 0 });
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);

  const existing = useMemo(() => new Set(questions.map((q) => q.fingerprint)), [questions]);
  const plan = useMemo(() => planImport(parsed, existing), [parsed, existing]);

  function analyze() {
    const result = parseLmsText(raw);
    if (result.length === 0) {
      setError('Không tìm thấy câu hỏi nào. Hãy dán cả đoạn có dòng "Câu hỏi 1", "Câu hỏi 2"… từ trang xem lại bài làm.');
      return;
    }
    setError(null);
    setParsed(result);
    setEditing(null);
    setStage('preview');
  }

  async function pasteFromClipboard() {
    try {
      setRaw(await navigator.clipboard.readText());
      setError(null);
    } catch {
      setError('Trình duyệt không cho đọc bộ nhớ tạm. Hãy dán thủ công vào ô bên dưới.');
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await addQuestions(db, plan.toAdd, today);
      await refresh();
      setSaved({
        added: plan.toAdd.length,
        wrong: plan.toAdd.filter((i) => i.previousResult === 'wrong').length,
      });
      setStage('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không lưu được, hãy thử lại.');
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setRaw('');
    setParsed([]);
    setStage('input');
  }

  if (stage === 'done') {
    return (
      <Card className="mt-4 space-y-4 text-center">
        <h1 className="text-2xl font-black">Đã nhập {saved.added} câu</h1>
        {saved.wrong > 0 && (
          <p className="text-ink-soft">{saved.wrong} câu bạn từng làm sai đã vào lịch ôn ngay hôm nay.</p>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <Button variant="orange" onClick={() => navigate('/practice')}>Luyện tập ngay</Button>
          <Button variant="soft" onClick={reset}>Nhập thêm</Button>
        </div>
      </Card>
    );
  }

  if (stage === 'input') {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-black">Nhập đề</h1>
        <p className="text-ink-soft">
          Mở trang xem lại bài làm trên LMS, chọn toàn bộ văn bản, sao chép rồi dán vào đây.
        </p>
        <Button variant="blue" size="sm" onClick={() => void pasteFromClipboard()}>
          <Icon name="paste" className="size-4" /> Dán từ bộ nhớ tạm
        </Button>
        <label className="block space-y-1">
          <span className="text-sm font-extrabold text-ink-soft">Văn bản đề</span>
          <textarea
            className="clay-inset min-h-64 w-full bg-surface p-4 text-base font-semibold text-ink"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder="Câu hỏi 1 …"
          />
        </label>
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <Button size="lg" className="w-full" disabled={raw.trim() === ''} onClick={analyze}>
          Phân tích đề
        </Button>
      </div>
    );
  }

  const issueCount = parsed.filter((p) => p.issues.length > 0).length;
  const shown = parsed
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !onlyIssues || p.issues.length > 0 || p.warnings.length > 0);

  return (
    <div className="space-y-4 pb-24">
      <h1 className="text-2xl font-black">Xem trước</h1>
      <div className="flex flex-wrap gap-2" aria-label="Tóm tắt">
        <span className="rounded-full bg-ok-bg px-3 py-1 text-sm font-extrabold">{plan.toAdd.length} câu sẽ nhập</span>
        {issueCount > 0 && (
          <span className="rounded-full bg-bad-bg px-3 py-1 text-sm font-extrabold">{issueCount} câu lỗi cần sửa</span>
        )}
        {plan.duplicates.length > 0 && (
          <span className="rounded-full bg-surface-2 px-3 py-1 text-sm font-extrabold">{plan.duplicates.length} câu trùng (bỏ qua)</span>
        )}
      </div>
      <Chip selected={onlyIssues} onClick={() => setOnlyIssues((v) => !v)}>Chỉ hiện câu cần chú ý</Chip>

      <ul className="space-y-3">
        {shown.map(({ p, i }) => {
          const dup = plan.duplicates.includes(p);
          const bad = p.issues.length > 0;
          return (
            <li key={`${p.number}-${i}`}>
              <Card className={cx('space-y-2 p-4', bad && 'ring-4 ring-red', dup && 'opacity-70')}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-black">Câu {p.number}</h2>
                  <span className="text-sm font-extrabold text-ink-soft">
                    {bad ? 'Có lỗi' : dup ? 'Trùng' : p.previousResult === 'wrong' ? 'Từng sai' : 'Hợp lệ'}
                  </span>
                </div>
                <p className="whitespace-pre-line">{p.text}</p>
                {p.issues.map((m) => (
                  <p key={m} className="flex items-start gap-2 font-bold text-red">
                    <Icon name="x" className="mt-0.5 size-4" /> {m}
                  </p>
                ))}
                {p.warnings.map((m) => (
                  <p key={m} className="font-bold text-ink-soft">⚠ {m}</p>
                ))}
                <Button variant="soft" size="sm" onClick={() => setEditing(editing === i ? null : i)}>
                  <Icon name="pencil" className="size-4" /> {editing === i ? 'Đóng' : 'Sửa câu này'}
                </Button>
                {editing === i && (
                  <QuestionEditor
                    key={`${p.number}-${i}`}
                    value={p}
                    onChange={(next) =>
                      setParsed((list) =>
                        list.map((x, idx) => (idx === i ? { ...next, issues: validateEditable(next) } : x)),
                      )
                    }
                  />
                )}
              </Card>
            </li>
          );
        })}
      </ul>

      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
      <div className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-xl gap-3 bg-bg/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:max-w-3xl">
        <Button variant="soft" onClick={() => setStage('input')}>Quay lại</Button>
        <Button
          className="flex-1"
          disabled={saving || loading || plan.toAdd.length === 0}
          onClick={() => void save()}
        >
          Lưu {plan.toAdd.length} câu vào thư viện
        </Button>
      </div>
    </div>
  );
}
```

Lưu ý: ở màn Xem trước thanh nút cố định che thanh điều hướng dưới; đó là chủ ý (đang trong một bước của quy trình). Người làm kiểm tra vẫn bấm được tất cả nút trên điện thoại.

- [ ] **Step 6: Nối vào `src/app/routes.tsx`** — thay `case '/import'` bằng `return <ImportScreen />;` (thêm import).

- [ ] **Step 7: Chạy test + toàn bộ + typecheck + build** → xanh. Mở app, dán nguyên văn `COLLAPSED_SAMPLE` (trong `tests/fixtures/lms.ts`) vào màn Nhập đề, xác nhận xem trước hiển thị đủ câu, sửa thử một câu, lưu, rồi vào Trang chủ thấy số câu.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat(import): paste, preview, edit and save screen with revise helpers" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Làm bài một câu mỗi lần + Luyện tập

**Files:**
- Create: `src/features/run/runState.ts`, `src/features/shared/QuestionView.tsx`, `src/features/shared/FeedbackPanel.tsx`, `src/features/shared/useQuestionKeys.ts`, `src/features/run/QuizRunner.tsx`, `src/features/run/RunSummary.tsx`, `src/features/practice/PracticeScreen.tsx`, `src/features/practice/PracticeRun.tsx`
- Modify: `src/app/routes.tsx` (`/practice`, `/practice/run`)
- Test: `tests/features/runState.test.ts`, `tests/features/question-view.test.tsx`, `tests/features/quiz-runner.test.tsx`

**Interfaces:**
- Consumes: `gradeQuestion`, `diffChoices`, `buildPracticeQueue`, `countBySource`, `practiceConfigToParams`, `practiceConfigFromParams`, `correctAnswerTexts`, `summarizeItems`, `formatClock`, `recordAnswer`, `setFlag`, `setNote`, `saveAttempt`, `useAppData`, `useNow`, `newId`, `todayString`.
- Produces:
  - `RunState`, `RunAction`, `initialRunState()`, `runReducer(s, a)` (xem code)
  - `QuestionView({ question, answer, revealed, disabled?, instant, onChange, onCommit })`, `letterOf(i)`
  - `FeedbackPanel({ question, correct: boolean | null, note, onNoteSave })`
  - `useQuestionKeys(opts)`
  - `QuizRunner({ questions, mode: 'practice'|'review', title, onExit, onRetryWrong })` — dùng chung cho Luyện tập và Ôn tập; mỗi câu trả lời được ghi ngay qua `recordAnswer`; khi xong lưu một `AttemptRecord` (id ổn định trong một lần chạy) rồi gọi `refresh()`
  - `RunSummary({ title, items, questions, durationMs, onDone, onRetryWrong })`

- [ ] **Step 1: Viết test thất bại**

`tests/features/runState.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { initialRunState, runReducer } from '../../src/features/run/runState';
import type { AttemptItem } from '../../src/domain/types';

const item = (correct: boolean): AttemptItem => ({ questionId: 'q', answer: ['a'], correct, ms: 10 });

describe('runReducer', () => {
  it('chọn đáp án khi đang trả lời', () => {
    const s = runReducer(initialRunState(), { type: 'change', answer: ['b'] });
    expect(s.answer).toEqual(['b']);
  });
  it('commit chuyển sang revealed và ghi đúng một lần (bấm đúp không nhân đôi)', () => {
    let s = runReducer(initialRunState(), { type: 'commit', item: item(true) });
    s = runReducer(s, { type: 'commit', item: item(true) });
    expect(s.phase).toBe('revealed');
    expect(s.items).toHaveLength(1);
  });
  it('không đổi đáp án sau khi đã chấm', () => {
    let s = runReducer(initialRunState(), { type: 'commit', item: item(false) });
    s = runReducer(s, { type: 'change', answer: ['z'] });
    expect(s.answer).toEqual(['a']);
  });
  it('next khi chưa chấm bị bỏ qua', () => {
    const s = runReducer(initialRunState(), { type: 'next', total: 3 });
    expect(s.index).toBe(0);
  });
  it('next sang câu sau, câu cuối thì kết thúc', () => {
    let s = runReducer(initialRunState(), { type: 'commit', item: item(true) });
    s = runReducer(s, { type: 'next', total: 2 });
    expect(s).toMatchObject({ index: 1, phase: 'answering', answer: null, finished: false });
    s = runReducer(s, { type: 'commit', item: item(true) });
    s = runReducer(s, { type: 'next', total: 2 });
    expect(s.finished).toBe(true);
    expect(runReducer(s, { type: 'change', answer: ['x'] })).toBe(s);
  });
});
```

`tests/features/question-view.test.tsx`:

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuestionView } from '../../src/features/shared/QuestionView';
import type { Question } from '../../src/domain/types';

function base(over: Partial<Question>): Question {
  return {
    id: 'q', type: 'single', text: 'Thủ đô của Việt Nam?',
    choices: [{ id: 'a', text: 'Hà Nội' }, { id: 'b', text: 'Huế' }, { id: 'c', text: 'Đà Nẵng' }],
    correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: 'fp', ...over,
  };
}

describe('QuestionView', () => {
  it('một đáp án + instant: bấm là chấm ngay với đúng id', async () => {
    const onCommit = vi.fn();
    render(<QuestionView question={base({})} answer={null} revealed={false} instant onChange={() => {}} onCommit={onCommit} />);
    await userEvent.click(screen.getByRole('radio', { name: /Huế/ }));
    expect(onCommit).toHaveBeenCalledWith(['b']);
  });

  it('thi thử (không instant): bấm chỉ đổi đáp án, không chấm', async () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(<QuestionView question={base({})} answer={null} revealed={false} instant={false} onChange={onChange} onCommit={onCommit} />);
    await userEvent.click(screen.getByRole('radio', { name: /Huế/ }));
    expect(onChange).toHaveBeenCalledWith(['b']);
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Kiểm tra' })).toBeNull();
  });

  it('nhiều đáp án: bật/tắt rồi bấm Kiểm tra mới chấm', async () => {
    const q = base({ type: 'multiple', correctIds: ['a', 'b'] });
    const onChange = vi.fn();
    const onCommit = vi.fn();
    const { rerender } = render(
      <QuestionView question={q} answer={[]} revealed={false} instant onChange={onChange} onCommit={onCommit} />,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: /Hà Nội/ }));
    expect(onChange).toHaveBeenLastCalledWith(['a']);
    expect(screen.getByRole('button', { name: 'Kiểm tra' }).hasAttribute('disabled')).toBe(true);
    rerender(<QuestionView question={q} answer={['a', 'b']} revealed={false} instant onChange={onChange} onCommit={onCommit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    expect(onCommit).toHaveBeenCalledWith(['a', 'b']);
  });

  it('đã chấm: đánh dấu đáp án đúng, đáp án sai đã chọn, và khoá thao tác', () => {
    render(<QuestionView question={base({})} answer={['b']} revealed instant onChange={() => {}} onCommit={() => {}} />);
    expect(screen.getByRole('radio', { name: /Hà Nội/ }).textContent).toContain('đáp án đúng');
    expect(screen.getByRole('radio', { name: /Huế/ }).textContent).toContain('bạn chọn, sai');
    expect(screen.getByRole('radio', { name: /Đà Nẵng/ }).hasAttribute('disabled')).toBe(true);
  });

  it('điền khuyết: Enter chấm, ô trống thì không', () => {
    const q = base({ type: 'fill', choices: [], correctIds: [], acceptedAnswers: ['Lưu thông'] });
    const onCommit = vi.fn();
    const { rerender } = render(
      <QuestionView question={q} answer="" revealed={false} instant onChange={() => {}} onCommit={onCommit} />,
    );
    const input = screen.getByLabelText('Câu trả lời của bạn');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).not.toHaveBeenCalled();
    rerender(<QuestionView question={q} answer="lưu thông" revealed={false} instant onChange={() => {}} onCommit={onCommit} />);
    fireEvent.keyDown(screen.getByLabelText('Câu trả lời của bạn'), { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledWith('lưu thông');
  });
});
```

`tests/features/quiz-runner.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { QuizRunner } from '../../src/features/run/QuizRunner';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listAttempts, listQuestions } from '../../src/storage/repo';
import type { ImportItem, Question } from '../../src/domain/types';

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu số ${id}?`,
      choices: [{ id: 'a', text: `Đúng ${id}` }, { id: 'b', text: `Sai ${id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: `Giải thích ${id}`, fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`runner-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

async function setup(): Promise<{ qs: Question[]; onExit: ReturnType<typeof vi.fn> }> {
  await addQuestions(db, [item('1'), item('2')], '2026-12-11');
  const qs = await listQuestions(db);
  const onExit = vi.fn();
  render(
    <AppDataProvider db={db}>
      <QuizRunner questions={qs} mode="practice" title="Luyện tập" onExit={onExit} onRetryWrong={() => {}} />
    </AppDataProvider>,
  );
  return { qs, onExit };
}

describe('QuizRunner', () => {
  it('trả lời đúng một câu, sai một câu → ghi tiến độ, hiện tổng kết và lưu lượt làm', async () => {
    await setup();
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await screen.findByText('Chính xác!');
    await screen.findByText('Giải thích 1');
    await userEvent.click(screen.getByRole('button', { name: 'Câu tiếp' }));
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 2/ }));
    await screen.findByText('Chưa đúng');
    await userEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    await screen.findByText('1/2');

    const prog = await getProgressMap(db);
    expect(prog.get((await listQuestions(db))[0]!.id)).toMatchObject({ correct: 1, box: 1 });
    expect(prog.get((await listQuestions(db))[1]!.id)).toMatchObject({ wrong: 1, box: 1 });
    await waitFor(async () => {
      const attempts = await listAttempts(db);
      expect(attempts).toHaveLength(1);
      expect(attempts[0]).toMatchObject({ mode: 'practice', score: 1, total: 2, inProgress: false });
    });
  });

  it('gắn cờ lưu vào tiến độ', async () => {
    const { qs } = await setup();
    await userEvent.click(await screen.findByRole('button', { name: /Gắn cờ/ }));
    await waitFor(async () => expect((await getProgressMap(db)).get(qs[0]!.id)?.flagged).toBe(true));
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại** → FAIL (thiếu module).

- [ ] **Step 3: Viết `src/features/run/runState.ts`**

```ts
import type { AttemptItem, UserAnswer } from '../../domain/types';

export interface RunState {
  index: number;
  phase: 'answering' | 'revealed';
  answer: UserAnswer | null;
  items: AttemptItem[];
  finished: boolean;
}

export type RunAction =
  | { type: 'change'; answer: UserAnswer }
  | { type: 'commit'; item: AttemptItem }
  | { type: 'next'; total: number };

export function initialRunState(): RunState {
  return { index: 0, phase: 'answering', answer: null, items: [], finished: false };
}

export function runReducer(s: RunState, a: RunAction): RunState {
  switch (a.type) {
    case 'change':
      return s.phase === 'answering' && !s.finished ? { ...s, answer: a.answer } : s;
    case 'commit':
      return s.phase === 'answering' && !s.finished
        ? { ...s, phase: 'revealed', answer: a.item.answer, items: [...s.items, a.item] }
        : s;
    case 'next':
      if (s.phase !== 'revealed' || s.finished) return s;
      return s.index + 1 >= a.total
        ? { ...s, finished: true }
        : { ...s, index: s.index + 1, phase: 'answering', answer: null };
  }
}
```

- [ ] **Step 4: Viết `src/features/shared/QuestionView.tsx`**

```tsx
import { useEffect, useId, useRef } from 'react';
import { diffChoices, gradeQuestion } from '../../domain/grading';
import type { Question, UserAnswer } from '../../domain/types';
import { Button } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';

const TYPE_LABEL: Record<Question['type'], string> = {
  single: 'Chọn một đáp án',
  multiple: 'Chọn tất cả đáp án đúng',
  truefalse: 'Đúng hay sai?',
  fill: 'Điền đáp án',
};

export const letterOf = (i: number): string => String.fromCharCode(65 + i);

export interface QuestionViewProps {
  question: Question;
  answer: UserAnswer | null;
  /** Hiện đúng/sai (và khoá thao tác). */
  revealed: boolean;
  disabled?: boolean;
  /** Luyện tập/Ôn tập: chọn xong chấm ngay. Thi thử: false. */
  instant: boolean;
  onChange: (a: UserAnswer) => void;
  onCommit: (a: UserAnswer) => void;
  /** Chuyển tiêu điểm tới câu hỏi khi đổi câu (mặc định bật; tắt khi liệt kê nhiều câu). */
  autoFocusHeading?: boolean;
}

export function QuestionView({
  question: q,
  answer,
  revealed,
  disabled = false,
  instant,
  onChange,
  onCommit,
  autoFocusHeading = true,
}: QuestionViewProps) {
  const uid = useId();
  const textId = `q-${uid}`;
  const fillId = `fill-${uid}`;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (autoFocusHeading) headingRef.current?.focus({ preventScroll: true });
  }, [q.id, autoFocusHeading]);

  const locked = disabled || revealed;
  const multi = q.type === 'multiple';
  const picked = Array.isArray(answer) ? answer : [];
  const typed = typeof answer === 'string' ? answer : '';
  const rightSet = new Set(q.correctIds);

  return (
    <section aria-labelledby={textId} className="space-y-4">
      <p className="text-xs font-extrabold uppercase tracking-wide text-primary">{TYPE_LABEL[q.type]}</p>
      <h2
        id={textId}
        ref={headingRef}
        tabIndex={-1}
        className="whitespace-pre-line text-xl font-extrabold leading-snug focus:outline-none"
      >
        {q.text}
      </h2>

      {q.type === 'fill' ? (
        <div className="space-y-3">
          <label htmlFor={fillId} className="block text-sm font-extrabold text-ink-soft">
            Câu trả lời của bạn
          </label>
          <input
            id={fillId}
            type="text"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={typed}
            disabled={locked}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && instant && !locked && typed.trim() !== '') {
                e.preventDefault();
                onCommit(typed);
              }
            }}
            className="clay-inset min-h-14 w-full bg-surface px-4 text-lg font-bold text-ink"
          />
          {instant && !revealed && (
            <Button className="w-full" disabled={typed.trim() === ''} onClick={() => onCommit(typed)}>
              Kiểm tra
            </Button>
          )}
          {revealed && (
            <p
              className={cx(
                'rounded-2xl p-3 font-bold',
                gradeQuestion(q, typed) ? 'bg-ok-bg' : 'bg-bad-bg',
              )}
            >
              <span className="block text-sm text-ink-soft">Đáp án chấp nhận được</span>
              {q.acceptedAnswers.join(' · ')}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div
            role={multi ? 'group' : 'radiogroup'}
            aria-labelledby={textId}
            className="space-y-3"
          >
            {q.choices.map((c, i) => {
              const isPicked = picked.includes(c.id);
              const isRight = rightSet.has(c.id);
              let tone = 'bg-surface';
              if (revealed) {
                if (isRight) tone = 'bg-ok-bg ring-4 ring-green anim-pop';
                else if (isPicked) tone = 'bg-bad-bg ring-4 ring-red';
                else tone = 'bg-surface opacity-60';
              } else if (isPicked) {
                tone = 'bg-surface-2 ring-4 ring-primary';
              }
              return (
                <button
                  key={c.id}
                  type="button"
                  role={multi ? 'checkbox' : 'radio'}
                  aria-checked={isPicked}
                  disabled={locked}
                  onClick={() => {
                    if (multi) {
                      onChange(isPicked ? picked.filter((x) => x !== c.id) : [...picked, c.id]);
                    } else {
                      onChange([c.id]);
                      if (instant) onCommit([c.id]);
                    }
                  }}
                  className={cx(
                    'clay clay-press flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-base font-bold text-ink',
                    tone,
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-black"
                  >
                    {letterOf(i)}
                  </span>
                  <span className="flex-1">{c.text}</span>
                  {revealed && isRight && <Icon name="check" className="text-green" />}
                  {revealed && isPicked && !isRight && <Icon name="x" className="text-red" />}
                  {revealed && isRight && <span className="sr-only">(đáp án đúng)</span>}
                  {revealed && isPicked && !isRight && <span className="sr-only">(bạn chọn, sai)</span>}
                </button>
              );
            })}
          </div>
          {multi && instant && !revealed && (
            <Button className="w-full" disabled={picked.length === 0} onClick={() => onCommit(picked)}>
              Kiểm tra
            </Button>
          )}
          {multi && revealed && <MultiDiff question={q} picked={picked} />}
        </div>
      )}
    </section>
  );
}

function MultiDiff({ question: q, picked }: { question: Question; picked: string[] }) {
  const { missing, extra } = diffChoices(q, picked);
  if (missing.length === 0 && extra.length === 0) return null;
  const names = (ids: string[]) =>
    ids.map((id) => letterOf(q.choices.findIndex((c) => c.id === id))).join(', ');
  return (
    <p className="rounded-2xl bg-surface-2 p-3 text-sm font-bold">
      {missing.length > 0 && <span className="block">Bạn chọn thiếu: {names(missing)}</span>}
      {extra.length > 0 && <span className="block">Bạn chọn thừa: {names(extra)}</span>}
    </p>
  );
}
```

- [ ] **Step 5: Viết `useQuestionKeys.ts`, `FeedbackPanel.tsx`**

```ts
// src/features/shared/useQuestionKeys.ts
import { useEffect, useRef } from 'react';

export interface QuestionKeyOptions {
  enabled: boolean;
  /** Cho phép chọn đáp án bằng phím 1–9 / A–D. */
  canPick: boolean;
  choiceCount: number;
  /** true: chỉ nhận phím số (Flashcard dùng 1/2/3), bỏ phím chữ A–D. */
  digitsOnly?: boolean;
  onPick: (index: number) => void;
  /** Enter khi tiêu điểm không nằm trên nút/ô nhập. */
  onEnter?: () => void;
  onFlag?: () => void;
  /** Space (lật flashcard). */
  onSpace?: () => void;
}

export function useQuestionKeys(opts: QuestionKeyOptions): void {
  const ref = useRef(opts);
  useEffect(() => {
    ref.current = opts;
  });
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      const o = ref.current;
      if (!o.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      const onButton = tag === 'BUTTON' || tag === 'A';
      const k = e.key.toLowerCase();
      if (o.canPick && k.length === 1) {
        const idx = /^[1-9]$/.test(k) ? Number(k) - 1 : o.digitsOnly ? -1 : 'abcd'.indexOf(k);
        if (idx >= 0 && idx < o.choiceCount) {
          e.preventDefault();
          o.onPick(idx);
          return;
        }
      }
      if (k === 'f' && o.onFlag) {
        e.preventDefault();
        o.onFlag();
      } else if (e.key === 'Enter' && o.onEnter && !onButton) {
        e.preventDefault();
        o.onEnter();
      } else if (e.key === ' ' && o.onSpace && !onButton) {
        e.preventDefault();
        o.onSpace();
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}
```

```tsx
// src/features/shared/FeedbackPanel.tsx
import { useState } from 'react';
import { correctAnswerTexts } from '../../domain/session';
import type { Question } from '../../domain/types';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';

export function FeedbackPanel({
  question: q,
  correct,
  note,
  onNoteSave,
}: {
  question: Question;
  /** null = không hiện biểu ngữ đúng/sai (xem lại trong Thư viện). */
  correct: boolean | null;
  note: string;
  onNoteSave: (note: string) => void;
}) {
  const [draft, setDraft] = useState(note);
  return (
    <div className="space-y-3">
      {correct !== null && (
        <div
          role="status"
          className={cx(
            'rounded-2xl p-4 text-lg font-black',
            correct ? 'bg-ok-bg' : 'bg-bad-bg',
          )}
        >
          {correct ? 'Chính xác!' : 'Chưa đúng'}
          {!correct && q.type !== 'fill' && (
            <span className="mt-1 block text-base font-bold">
              Đáp án đúng: {correctAnswerTexts(q).join(' · ')}
            </span>
          )}
        </div>
      )}
      {q.explanation.trim() !== '' && (
        <div className="flex gap-3 rounded-2xl bg-surface-2 p-4">
          <Icon name="bulb" className="mt-0.5 text-orange" />
          <p className="whitespace-pre-line font-semibold">{q.explanation}</p>
        </div>
      )}
      <label className="block space-y-1">
        <span className="text-sm font-extrabold text-ink-soft">Ghi chú của bạn</span>
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => draft !== note && onNoteSave(draft)}
          className="clay-inset w-full bg-surface px-4 py-3 text-base font-semibold text-ink"
        />
      </label>
    </div>
  );
}
```

- [ ] **Step 6: Viết `RunSummary.tsx` và `QuizRunner.tsx`**

```tsx
// src/features/run/RunSummary.tsx
import { correctAnswerTexts, formatClock, summarizeItems } from '../../domain/session';
import type { AttemptItem, Question } from '../../domain/types';
import { Button, Card } from '../../ui/Clay';

export function RunSummary({
  title,
  items,
  questions,
  durationMs,
  onDone,
  onRetryWrong,
}: {
  title: string;
  items: AttemptItem[];
  questions: Question[];
  durationMs: number;
  onDone: () => void;
  onRetryWrong: (wrong: Question[]) => void;
}) {
  const s = summarizeItems(items);
  const byId = new Map(questions.map((q) => [q.id, q]));
  const wrong = items.filter((i) => !i.correct).map((i) => byId.get(i.questionId)).filter((q): q is Question => !!q);
  const pct = s.total === 0 ? 0 : Math.round((s.correct / s.total) * 100);
  return (
    <div className="space-y-4">
      <Card className="space-y-2 text-center">
        <h1 className="text-lg font-extrabold text-ink-soft">{title} · Kết quả</h1>
        <p className="text-6xl font-black text-primary">{s.correct}/{s.total}</p>
        <p className="font-bold">{pct}% đúng · {formatClock(durationMs)}</p>
      </Card>
      {wrong.length > 0 && (
        <Card className="space-y-3">
          <h2 className="font-black">Câu cần xem lại ({wrong.length})</h2>
          <ul className="space-y-3">
            {wrong.map((q) => (
              <li key={q.id}>
                <p className="line-clamp-2 font-bold">{q.text}</p>
                <p className="text-sm text-ink-soft">Đáp án: {correctAnswerTexts(q).join(' · ')}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="flex flex-wrap gap-3">
        {wrong.length > 0 && (
          <Button variant="orange" onClick={() => onRetryWrong(wrong)}>Luyện lại câu sai</Button>
        )}
        <Button variant="soft" onClick={onDone}>Xong</Button>
      </div>
    </div>
  );
}
```

```tsx
// src/features/run/QuizRunner.tsx
import { useEffect, useReducer, useRef, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { todayString } from '../../domain/dates';
import { gradeQuestion } from '../../domain/grading';
import { newId } from '../../domain/ids';
import { formatClock } from '../../domain/session';
import type { AttemptRecord, Question, UserAnswer } from '../../domain/types';
import { recordAnswer, saveAttempt, setFlag, setNote } from '../../storage/repo';
import { Button, ProgressBar } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { useNow } from '../../ui/useNow';
import { FeedbackPanel } from '../shared/FeedbackPanel';
import { QuestionView } from '../shared/QuestionView';
import { useQuestionKeys } from '../shared/useQuestionKeys';
import { RunSummary } from './RunSummary';
import { initialRunState, runReducer } from './runState';

export function QuizRunner({
  questions,
  mode,
  title,
  onExit,
  onRetryWrong,
}: {
  questions: Question[];
  mode: 'practice' | 'review';
  title: string;
  onExit: () => void;
  onRetryWrong: (wrong: Question[]) => void;
}) {
  const { db, progress, refresh } = useAppData();
  const total = questions.length;
  const [state, dispatch] = useReducer(runReducer, undefined, initialRunState);
  const [flags, setFlags] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, progress.get(q.id)?.flagged ?? false])),
  );
  const [notes] = useState<Record<string, string>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, progress.get(q.id)?.note ?? ''])),
  );
  const [error, setError] = useState<string | null>(null);
  const attemptId = useRef(newId());
  const startedAt = useRef(Date.now());
  const questionStart = useRef(Date.now());
  const nextRef = useRef<HTMLButtonElement>(null);
  const now = useNow(1000);

  const q = questions[state.index];
  const revealed = state.phase === 'revealed';
  const lastItem = state.items[state.items.length - 1];

  useEffect(() => {
    questionStart.current = Date.now();
  }, [state.index]);

  useEffect(() => {
    if (revealed) nextRef.current?.focus();
  }, [revealed]);

  useEffect(() => () => void refresh(), [refresh]);

  useEffect(() => {
    if (!state.finished) return;
    const finishedAt = Date.now();
    const attempt: AttemptRecord = {
      id: attemptId.current,
      mode,
      startedAt: startedAt.current,
      finishedAt,
      durationMs: finishedAt - startedAt.current,
      score: state.items.filter((i) => i.correct).length,
      total: state.items.length,
      items: state.items,
      inProgress: false,
    };
    saveAttempt(db, attempt)
      .then(() => refresh())
      .catch(() => setError('Không lưu được lượt làm bài, nhưng tiến độ từng câu đã được ghi.'));
  }, [state.finished, state.items, db, mode, refresh]);

  function commit(answer: UserAnswer) {
    if (!q || revealed) return;
    const correct = gradeQuestion(q, answer);
    const ms = Date.now() - questionStart.current;
    dispatch({ type: 'commit', item: { questionId: q.id, answer, correct, ms } });
    recordAnswer(db, q.id, correct, ms, todayString(), Date.now()).catch(() =>
      setError('Không ghi được kết quả câu này. Hãy kiểm tra dung lượng lưu trữ của trình duyệt.'),
    );
  }

  function toggleFlag() {
    if (!q) return;
    const next = !flags[q.id];
    setFlags((f) => ({ ...f, [q.id]: next }));
    setFlag(db, q.id, next).catch(() => setError('Không lưu được cờ.'));
  }

  function pickByIndex(i: number) {
    const c = q?.choices[i];
    if (!q || !c || revealed) return;
    if (q.type === 'multiple') {
      const cur = Array.isArray(state.answer) ? state.answer : [];
      dispatch({ type: 'change', answer: cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id] });
    } else {
      commit([c.id]);
    }
  }

  function enter() {
    if (revealed) dispatch({ type: 'next', total });
    else if (q?.type === 'multiple' && Array.isArray(state.answer) && state.answer.length > 0) commit(state.answer);
  }

  useQuestionKeys({
    enabled: !state.finished && !!q,
    canPick: !revealed && !!q && q.type !== 'fill',
    choiceCount: q?.choices.length ?? 0,
    onPick: pickByIndex,
    onEnter: enter,
    onFlag: toggleFlag,
  });

  if (state.finished) {
    return (
      <RunSummary
        title={title}
        items={state.items}
        questions={questions}
        durationMs={Date.now() - startedAt.current}
        onDone={onExit}
        onRetryWrong={onRetryWrong}
      />
    );
  }
  if (!q) return null;

  const isLast = state.index + 1 >= total;
  return (
    <div className="space-y-4 pb-28">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onExit}
          aria-label="Thoát"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2"
        >
          <Icon name="x" />
        </button>
        <ProgressBar value={state.index + (revealed ? 1 : 0)} max={total} label="Tiến độ làm bài" className="flex-1" />
        <span className="text-sm font-extrabold tabular-nums">{state.index + 1}/{total}</span>
        <span className="flex items-center gap-1 text-sm font-extrabold tabular-nums text-ink-soft">
          <Icon name="timer" className="size-4" />
          {formatClock(now - startedAt.current)}
        </span>
        <button
          type="button"
          onClick={toggleFlag}
          aria-pressed={!!flags[q.id]}
          aria-label="Gắn cờ câu này"
          className={`grid size-11 shrink-0 place-items-center rounded-full ${flags[q.id] ? 'bg-yellow text-night' : 'bg-surface-2'}`}
        >
          <Icon name="flag" />
        </button>
      </div>

      <QuestionView
        question={q}
        answer={state.answer}
        revealed={revealed}
        instant
        onChange={(a) => dispatch({ type: 'change', answer: a })}
        onCommit={commit}
      />

      {revealed && lastItem && (
        <FeedbackPanel
          key={q.id}
          question={q}
          correct={lastItem.correct}
          note={notes[q.id] ?? ''}
          onNoteSave={(text) => setNote(db, q.id, text).catch(() => setError('Không lưu được ghi chú.'))}
        />
      )}
      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}

      {revealed && (
        <div className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-xl bg-bg/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:max-w-3xl">
          <Button
            ref={nextRef}
            size="lg"
            className="w-full"
            variant={lastItem?.correct ? 'green' : 'orange'}
            onClick={() => dispatch({ type: 'next', total })}
          >
            {isLast ? 'Xem kết quả' : 'Câu tiếp'}
          </Button>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 7: Viết `PracticeScreen.tsx` và `PracticeRun.tsx`**

```tsx
// src/features/practice/PracticeScreen.tsx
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

const COUNTS: Array<{ label: string; value: number | null }> = [
  { label: '10', value: 10 },
  { label: '20', value: 20 },
  { label: '50', value: 50 },
  { label: 'Tất cả', value: null },
];

const TILES: Array<{ path: string; label: string; hint: string; icon: IconName; tone: string }> = [
  { path: '/flashcard', label: 'Flashcard', hint: 'Lật thẻ, tự chấm', icon: 'cards', tone: 'bg-pink text-night' },
  { path: '/library', label: 'Thư viện', hint: 'Tìm, xem, sửa câu', icon: 'book', tone: 'bg-blue text-on-blue' },
  { path: '/import', label: 'Nhập đề', hint: 'Dán từ LMS', icon: 'paste', tone: 'bg-orange text-night' },
];

export function PracticeScreen() {
  const { questions, progress } = useAppData();
  const [cfg, setCfg] = useState<PracticeConfig>({ source: 'all', order: 'sequential', count: 20 });
  const counts = countBySource(questions, progress);

  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi"
        body="Nhập đề trước để bắt đầu luyện tập."
        action={<Button onClick={() => navigate('/import')}>Nhập đề</Button>}
      />
    );
  }

  const available = buildPracticeQueue(questions, progress, { ...cfg, order: 'sequential' }).length;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">Luyện tập</h1>
      <Card className="space-y-4">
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
              <span className="text-xs font-bold opacity-80">{t.hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

```tsx
// src/features/practice/PracticeRun.tsx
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
      onExit={() => navigate('/practice')}
      onRetryWrong={(wrong) => {
        setQueue(wrong);
        setRunKey((k) => k + 1);
      }}
    />
  );
}
```

- [ ] **Step 8: Nối vào `routes.tsx`** — `/practice` → `<PracticeScreen />`; `/practice/run` → `<PracticeRun params={route.params} />`.

- [ ] **Step 9: Chạy test + toàn bộ + typecheck + build** → xanh. Thử trên trình duyệt khổ điện thoại (xem Task 10 cách mở): nhập đề mẫu, vào Luyện tập, làm hết một lượt, kiểm tra phím 1–4/A–D, Enter, F trên máy tính.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat(practice): question view, run reducer, quiz runner and practice screens" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Thi thử (đồng hồ đếm ngược, bảng điều hướng câu, làm tiếp, kết quả)

**Files:**
- Create: `src/ui/Dialog.tsx`, `src/features/exam/NavGrid.tsx`, `src/features/exam/ExamScreen.tsx`, `src/features/exam/ExamRun.tsx`, `src/features/exam/ExamResult.tsx`
- Modify: `src/app/routes.tsx` (`/exam`, `/exam/run`, `/exam/result`)
- Test: `tests/ui/dialog.test.tsx`, `tests/features/exam.test.tsx`

**Interfaces:**
- Consumes: `buildExamQueue`, `newExamInfo`, `remainingMs`, `formatClock`, `formatScore10`, `scoreExam`, `isAnswered` (domain/session); `getAttempt`, `saveAttempt`, `deleteAttempt`, `listAttempts`, `recordAnswer` (repo); `QuestionView`, `FeedbackPanel`, `useQuestionKeys`, `useNow`, `useAppData`, `navigate`, `hrefFor`.
- Produces:
  - `Dialog({ open, onClose, title, children })` — dùng phần tử `<dialog>` gốc (có bẫy tiêu điểm và phím Esc); chỉ dựng `children` khi `open`
  - `NavGrid({ ids, index, answers, flagged, onGo })`
  - `ExamScreen()`, `ExamRun({ id: string | null })`, `ExamResult({ id: string | null })`
  - Quy ước dữ liệu: bài thi dở dang = `AttemptRecord` có `mode:'exam'`, `inProgress:true`, `exam: ExamInfo`; mỗi lần đổi đáp án/cờ ghi lại ngay bằng `saveAttempt`. Nộp bài: lưu `AttemptRecord` hoàn tất **trước**, rồi mới ghi `recordAnswer` cho các câu đã làm (câu bỏ trống không ghi tiến độ), nên nộp lại sau khi tải lại trang không ghi trùng. Hết giờ thì tự nộp (kể cả khi mở lại bài đã quá hạn).

- [ ] **Step 1: Viết test thất bại**

`tests/ui/dialog.test.tsx`:

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Dialog } from '../../src/ui/Dialog';

describe('Dialog', () => {
  it('chỉ dựng nội dung khi mở và gắn tiêu đề', () => {
    const { rerender } = render(
      <Dialog open={false} onClose={() => {}} title="Nộp bài?">
        <p>Nội dung</p>
      </Dialog>,
    );
    expect(screen.queryByText('Nội dung')).toBeNull();
    rerender(
      <Dialog open onClose={() => {}} title="Nộp bài?">
        <p>Nội dung</p>
      </Dialog>,
    );
    expect(screen.getByText('Nội dung')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Nộp bài?' })).toBeTruthy();
  });
  it('gọi onClose khi phần tử dialog phát sự kiện close', () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <p>x</p>
      </Dialog>,
    );
    screen.getByRole('dialog').dispatchEvent(new Event('close'));
    expect(onClose).toHaveBeenCalled();
  });
});
```

`tests/features/exam.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { ExamRun } from '../../src/features/exam/ExamRun';
import { NavGrid } from '../../src/features/exam/NavGrid';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getAttempt, getProgressMap, listQuestions, saveAttempt } from '../../src/storage/repo';
import type { AttemptRecord, ExamInfo, ImportItem } from '../../src/domain/types';

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu số ${id}?`,
      choices: [{ id: 'a', text: `Đúng ${id}` }, { id: 'b', text: `Sai ${id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`exam-${n++}`);
  window.location.hash = '';
});
afterEach(async () => {
  await db.delete();
});

async function seed(over: Partial<ExamInfo> = {}) {
  await addQuestions(db, [item('1'), item('2'), item('3')], '2026-12-11');
  const qs = await listQuestions(db);
  const t = Date.now();
  const attempt: AttemptRecord = {
    id: 'exam-1', mode: 'exam', startedAt: t, finishedAt: null, durationMs: 0,
    score: 0, total: 3, items: [], inProgress: true,
    exam: { questionIds: qs.map((q) => q.id), limitMs: 600_000, deadline: t + 600_000, answers: {}, flagged: [], ...over },
  };
  await saveAttempt(db, attempt);
  return qs;
}

function renderRun() {
  return render(
    <AppDataProvider db={db}>
      <ExamRun id="exam-1" />
    </AppDataProvider>,
  );
}

describe('ExamRun', () => {
  it('không hiện đáp án khi làm, lưu đáp án ngay, nộp bài ghi điểm và tiến độ câu đã làm', async () => {
    const qs = await seed();
    renderRun();
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    expect(screen.queryByText('Chính xác!')).toBeNull();
    await waitFor(async () =>
      expect((await getAttempt(db, 'exam-1'))?.exam?.answers[qs[0]!.id]).toEqual(['a']),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    await screen.findByText(/Còn 2 câu chưa làm/);
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài ngay' }));

    await waitFor(async () => {
      const a = await getAttempt(db, 'exam-1');
      expect(a).toMatchObject({ inProgress: false, score: 1, total: 3 });
    });
    const prog = await getProgressMap(db);
    expect(prog.get(qs[0]!.id)?.answered).toBe(1);
    expect(prog.get(qs[1]!.id)?.answered).toBe(0);
    await waitFor(() => expect(window.location.hash).toBe('#/exam/result?id=exam-1'));
  });

  it('quá hạn khi mở lại thì tự nộp', async () => {
    await seed({ deadline: Date.now() - 1000 });
    renderRun();
    await waitFor(async () => {
      expect(await getAttempt(db, 'exam-1')).toMatchObject({ inProgress: false, score: 0, total: 3 });
    });
  });
});

describe('NavGrid', () => {
  it('mô tả trạng thái từng câu bằng chữ (không chỉ bằng màu)', () => {
    render(
      <NavGrid
        ids={['a', 'b', 'c']}
        index={1}
        answers={{ a: ['x'] }}
        flagged={['c']}
        onGo={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Câu 1, đã làm' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Câu 2, chưa làm' }).getAttribute('aria-current')).toBe('step');
    expect(screen.getByRole('button', { name: 'Câu 3, chưa làm, đã gắn cờ' })).toBeTruthy();
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại** → FAIL (thiếu module).

- [ ] **Step 3: Viết `src/ui/Dialog.tsx` và `src/features/exam/NavGrid.tsx`**

```tsx
// src/ui/Dialog.tsx
import { useEffect, useId, useRef, type ReactNode } from 'react';

export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
    } else if (!open && el.open) {
      if (typeof el.close === 'function') el.close();
      else el.removeAttribute('open');
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="clay m-auto max-h-[85dvh] w-[min(92vw,34rem)] overflow-y-auto bg-surface p-5 text-ink backdrop:bg-black/50"
    >
      {open && (
        <div className="space-y-4">
          <h2 id={titleId} className="text-xl font-black">{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
```

```tsx
// src/features/exam/NavGrid.tsx
import { isAnswered } from '../../domain/session';
import type { UserAnswer } from '../../domain/types';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';

export function NavGrid({
  ids,
  index,
  answers,
  flagged,
  onGo,
}: {
  ids: string[];
  index: number;
  answers: Record<string, UserAnswer>;
  flagged: string[];
  onGo: (i: number) => void;
}) {
  return (
    <ol className="grid grid-cols-5 gap-2 sm:grid-cols-8">
      {ids.map((id, i) => {
        const done = isAnswered(answers[id]);
        const flag = flagged.includes(id);
        return (
          <li key={id}>
            <button
              type="button"
              aria-label={`Câu ${i + 1}, ${done ? 'đã làm' : 'chưa làm'}${flag ? ', đã gắn cờ' : ''}`}
              aria-current={i === index ? 'step' : undefined}
              onClick={() => onGo(i)}
              className={cx(
                'relative grid min-h-11 w-full place-items-center rounded-xl font-black',
                done ? 'bg-primary text-on-primary' : 'bg-surface-2 text-ink',
                i === index && 'ring-4 ring-orange',
              )}
            >
              {i + 1}
              {flag && <Icon name="flag" className="absolute -right-1 -top-1 size-4 text-orange" />}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
```

- [ ] **Step 4: Viết `src/features/exam/ExamScreen.tsx`**

```tsx
import { useCallback, useEffect, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { hrefFor, navigate } from '../../app/route';
import { newId } from '../../domain/ids';
import { buildExamQueue, formatClock, formatScore10, newExamInfo, remainingMs } from '../../domain/session';
import type { AttemptRecord } from '../../domain/types';
import { deleteAttempt, listAttempts, saveAttempt } from '../../storage/repo';
import { Button, Card, Chip } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { useNow } from '../../ui/useNow';

const COUNTS: Array<number | null> = [10, 20, 40, null];
const MINUTES = [15, 30, 45, 60, 90];

export function ExamScreen() {
  const { db, questions } = useAppData();
  const [attempts, setAttempts] = useState<AttemptRecord[] | null>(null);
  const [count, setCount] = useState<number | null>(20);
  const [minutes, setMinutes] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(1000);

  const load = useCallback(() => listAttempts(db).then(setAttempts), [db]);
  useEffect(() => {
    void load();
  }, [load]);

  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi"
        body="Nhập đề trước để làm bài thi thử."
        action={<Button onClick={() => navigate('/import')}>Nhập đề</Button>}
      />
    );
  }

  const exams = (attempts ?? []).filter((a) => a.mode === 'exam');
  const resumable = exams.find((a) => a.inProgress && a.exam);
  const finished = exams.filter((a) => !a.inProgress).slice(0, 5);
  const total = count === null ? questions.length : Math.min(count, questions.length);

  async function start() {
    const picked = buildExamQueue(questions, total);
    const t = Date.now();
    const attempt: AttemptRecord = {
      id: newId(), mode: 'exam', startedAt: t, finishedAt: null, durationMs: 0,
      score: 0, total: picked.length, items: [], inProgress: true,
      exam: newExamInfo(picked.map((q) => q.id), minutes, t),
    };
    try {
      await saveAttempt(db, attempt);
      navigate('/exam/run', { id: attempt.id });
    } catch {
      setError('Không tạo được bài thi. Hãy kiểm tra dung lượng lưu trữ của trình duyệt.');
    }
  }

  async function discard(id: string) {
    await deleteAttempt(db, id);
    await load();
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">Thi thử</h1>

      {resumable?.exam && (
        <Card className="space-y-3 bg-yellow text-night">
          <h2 className="text-lg font-black">Bạn có một bài thi đang làm dở</h2>
          <p className="font-bold">
            {remainingMs(resumable.exam.deadline, now) > 0
              ? `Còn ${formatClock(remainingMs(resumable.exam.deadline, now))}`
              : 'Đã hết giờ, bấm để nộp bài'}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" onClick={() => navigate('/exam/run', { id: resumable.id })}>
              Làm tiếp
            </Button>
            <Button variant="soft" onClick={() => void discard(resumable.id)}>Bỏ bài này</Button>
          </div>
        </Card>
      )}

      <Card className="space-y-4">
        <div role="group" aria-label="Số câu" className="space-y-2">
          <h2 className="text-sm font-extrabold text-ink-soft">Số câu</h2>
          <div className="flex flex-wrap gap-2">
            {COUNTS.map((c) => (
              <Chip key={String(c)} selected={count === c} onClick={() => setCount(c)}>
                {c === null ? `Tất cả (${questions.length})` : c}
              </Chip>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Thời gian" className="space-y-2">
          <h2 className="text-sm font-extrabold text-ink-soft">Thời gian (phút)</h2>
          <div className="flex flex-wrap gap-2">
            {MINUTES.map((m) => (
              <Chip key={m} selected={minutes === m} onClick={() => setMinutes(m)}>
                {m}
              </Chip>
            ))}
          </div>
        </div>
        {resumable && <p className="text-sm font-bold text-ink-soft">Hãy làm tiếp hoặc bỏ bài đang dở trước khi tạo bài mới.</p>}
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <Button size="lg" className="w-full" disabled={!!resumable || attempts === null} onClick={() => void start()}>
          Bắt đầu thi ({total} câu · {minutes} phút)
        </Button>
      </Card>

      {finished.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-black">Bài đã làm gần đây</h2>
          <ul className="space-y-2">
            {finished.map((a) => (
              <li key={a.id}>
                <a
                  href={hrefFor('/exam/result', { id: a.id })}
                  className="clay clay-press flex min-h-14 items-center justify-between bg-surface px-4 py-3 font-bold"
                >
                  <span>{new Date(a.startedAt).toLocaleDateString('vi-VN')}</span>
                  <span>{a.score}/{a.total} · {formatScore10(a.score, a.total)} điểm</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Viết `src/features/exam/ExamRun.tsx`**

```tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { todayString } from '../../domain/dates';
import { formatClock, isAnswered, remainingMs, scoreExam } from '../../domain/session';
import type { AttemptRecord, ExamInfo, UserAnswer } from '../../domain/types';
import { getAttempt, recordAnswer, saveAttempt } from '../../storage/repo';
import { Button, ProgressBar } from '../../ui/Clay';
import { Dialog } from '../../ui/Dialog';
import { EmptyState } from '../../ui/EmptyState';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';
import { useNow } from '../../ui/useNow';
import { QuestionView } from '../shared/QuestionView';
import { useQuestionKeys } from '../shared/useQuestionKeys';
import { NavGrid } from './NavGrid';

export function ExamRun({ id }: { id: string | null }) {
  const { db, questions, refresh } = useAppData();
  const [attempt, setAttempt] = useState<AttemptRecord | null | undefined>(undefined);
  const [info, setInfo] = useState<ExamInfo | null>(null);
  const [index, setIndex] = useState(0);
  const [navOpen, setNavOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const now = useNow(1000);

  useEffect(() => {
    if (!id) {
      setAttempt(null);
      return;
    }
    let alive = true;
    getAttempt(db, id).then((a) => {
      if (!alive) return;
      setAttempt(a ?? null);
      if (a?.exam) setInfo(a.exam);
    });
    return () => {
      alive = false;
    };
  }, [db, id]);

  useEffect(() => {
    if (attempt && !attempt.inProgress) navigate('/exam/result', { id: attempt.id });
  }, [attempt]);

  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const ordered = useMemo(
    () => (info ? info.questionIds.map((qid) => byId.get(qid)).filter((q): q is NonNullable<typeof q> => !!q) : []),
    [info, byId],
  );
  const q = ordered[index];

  function update(next: ExamInfo) {
    setInfo(next);
    if (attempt) {
      saveAttempt(db, { ...attempt, exam: next }).catch(() =>
        setError('Không lưu được bài làm. Hãy kiểm tra dung lượng lưu trữ của trình duyệt.'),
      );
    }
  }

  function setAnswer(qid: string, a: UserAnswer) {
    if (info) update({ ...info, answers: { ...info.answers, [qid]: a } });
  }

  function toggleFlag() {
    if (!info || !q) return;
    const on = info.flagged.includes(q.id);
    update({ ...info, flagged: on ? info.flagged.filter((x) => x !== q.id) : [...info.flagged, q.id] });
  }

  function pickByIndex(i: number) {
    const c = q?.choices[i];
    if (!q || !c || !info) return;
    if (q.type === 'multiple') {
      const cur = Array.isArray(info.answers[q.id]) ? (info.answers[q.id] as string[]) : [];
      setAnswer(q.id, cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id]);
    } else {
      setAnswer(q.id, [c.id]);
    }
  }

  async function submit() {
    if (!attempt || !info || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setConfirmOpen(false);
    setNavOpen(false);
    const finishedAt = Date.now();
    const duration = Math.min(finishedAt - attempt.startedAt, info.limitMs);
    const { items, correct } = scoreExam(questions, info, duration);
    try {
      await saveAttempt(db, {
        ...attempt, finishedAt, durationMs: duration, score: correct,
        total: items.length, items, inProgress: false, exam: info,
      });
    } catch {
      submitting.current = false;
      setBusy(false);
      setError('Không nộp được bài. Hãy thử lại.');
      return;
    }
    for (const it of items) {
      if (!isAnswered(info.answers[it.questionId])) continue;
      try {
        await recordAnswer(db, it.questionId, it.correct, it.ms, todayString(), finishedAt);
      } catch {
        // Kết quả bài thi đã được lưu; bỏ qua lỗi ghi tiến độ của riêng câu này.
      }
    }
    await refresh();
    navigate('/exam/result', { id: attempt.id });
  }

  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  const expired = !!info && !!attempt?.inProgress && remainingMs(info.deadline, now) === 0;
  useEffect(() => {
    if (expired) void submitRef.current();
  }, [expired]);

  useQuestionKeys({
    enabled: !!q && !busy,
    canPick: !!q && q.type !== 'fill',
    choiceCount: q?.choices.length ?? 0,
    onPick: pickByIndex,
    onFlag: toggleFlag,
  });

  if (attempt === undefined) return <p role="status" className="p-6 text-center text-ink-soft">Đang tải bài thi…</p>;
  if (attempt === null || !attempt.exam) {
    return (
      <EmptyState
        title="Không tìm thấy bài thi"
        action={<Button onClick={() => navigate('/exam')}>Về Thi thử</Button>}
      />
    );
  }
  if (!info || !q) {
    return <p role="status" className="p-6 text-center text-ink-soft">Đang tải bài thi…</p>;
  }

  const remaining = remainingMs(info.deadline, now);
  const answeredCount = ordered.filter((x) => isAnswered(info.answers[x.id])).length;
  const unanswered = ordered.length - answeredCount;
  const isLast = index + 1 >= ordered.length;
  const flagged = info.flagged.includes(q.id);

  return (
    <div className="space-y-4 pb-28">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/exam')}
          aria-label="Thoát (bài được lưu để làm tiếp)"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2"
        >
          <Icon name="x" />
        </button>
        <ProgressBar value={answeredCount} max={ordered.length} label="Số câu đã làm" className="flex-1" />
        <span
          role="timer"
          aria-label="Thời gian còn lại"
          className={cx(
            'flex items-center gap-1 text-base font-black tabular-nums',
            remaining < 60_000 ? 'text-red' : 'text-ink',
          )}
        >
          <Icon name="timer" className="size-4" />
          {formatClock(remaining)}
        </span>
        <button
          type="button"
          onClick={toggleFlag}
          aria-pressed={flagged}
          aria-label="Gắn cờ để xem lại"
          className={cx('grid size-11 shrink-0 place-items-center rounded-full', flagged ? 'bg-yellow text-night' : 'bg-surface-2')}
        >
          <Icon name="flag" />
        </button>
      </div>

      <QuestionView
        question={q}
        answer={info.answers[q.id] ?? null}
        revealed={false}
        instant={false}
        disabled={busy}
        onChange={(a) => setAnswer(q.id, a)}
        onCommit={(a) => setAnswer(q.id, a)}
      />

      <div className="hidden md:block">
        <h2 className="mb-2 text-sm font-extrabold text-ink-soft">Danh sách câu</h2>
        <NavGrid ids={ordered.map((x) => x.id)} index={index} answers={info.answers} flagged={info.flagged} onGo={setIndex} />
      </div>
      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-xl items-center gap-2 bg-bg/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:max-w-3xl">
        <Button variant="soft" aria-label="Câu trước" disabled={index === 0 || busy} onClick={() => setIndex(index - 1)}>
          <Icon name="left" />
        </Button>
        <Button variant="soft" className="flex-1 md:hidden" aria-label="Danh sách câu" onClick={() => setNavOpen(true)}>
          <Icon name="grid" className="size-5" /> {index + 1}/{ordered.length}
        </Button>
        <span className="hidden flex-1 text-center font-black md:block">{index + 1}/{ordered.length}</span>
        {isLast ? (
          <Button variant="orange" disabled={busy} onClick={() => setConfirmOpen(true)}>Nộp bài</Button>
        ) : (
          <Button aria-label="Câu sau" disabled={busy} onClick={() => setIndex(index + 1)}>
            <Icon name="right" />
          </Button>
        )}
      </div>

      <Dialog open={navOpen} onClose={() => setNavOpen(false)} title="Danh sách câu">
        <NavGrid
          ids={ordered.map((x) => x.id)}
          index={index}
          answers={info.answers}
          flagged={info.flagged}
          onGo={(i) => {
            setIndex(i);
            setNavOpen(false);
          }}
        />
        <Button variant="orange" className="w-full" onClick={() => { setNavOpen(false); setConfirmOpen(true); }}>
          Nộp bài
        </Button>
      </Dialog>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Nộp bài?">
        <p className="font-bold">
          {unanswered > 0 ? `Còn ${unanswered} câu chưa làm.` : 'Bạn đã làm hết các câu.'}
        </p>
        <div className="flex gap-3">
          <Button variant="soft" className="flex-1" onClick={() => setConfirmOpen(false)}>Làm tiếp</Button>
          <Button variant="orange" className="flex-1" onClick={() => void submit()}>Nộp bài ngay</Button>
        </div>
      </Dialog>
    </div>
  );
}
```

Lưu ý: nút đầu tiên của bottom bar là "Nộp bài" **chỉ ở câu cuối**; ở các câu khác người dùng nộp bài qua hộp "Danh sách câu" (nút "Nộp bài" trong dialog). Test ở Step 1 đi tới câu cuối rồi bấm "Nộp bài" ở thanh dưới.

- [ ] **Step 6: Viết `src/features/exam/ExamResult.tsx`**

```tsx
import { useEffect, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { formatClock, formatScore10, isAnswered } from '../../domain/session';
import type { AttemptRecord } from '../../domain/types';
import { getAttempt } from '../../storage/repo';
import { Button, Card, Chip } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { Icon } from '../../ui/Icon';
import { FeedbackPanel } from '../shared/FeedbackPanel';
import { QuestionView } from '../shared/QuestionView';

type Filter = 'all' | 'wrong' | 'blank';

export function ExamResult({ id }: { id: string | null }) {
  const { db, questions } = useAppData();
  const [attempt, setAttempt] = useState<AttemptRecord | null | undefined>(undefined);
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setAttempt(null);
      return;
    }
    let alive = true;
    getAttempt(db, id).then((a) => alive && setAttempt(a ?? null));
    return () => {
      alive = false;
    };
  }, [db, id]);

  if (attempt === undefined) return <p role="status" className="p-6 text-center text-ink-soft">Đang tải kết quả…</p>;
  if (attempt === null || attempt.inProgress) {
    return (
      <EmptyState
        title="Chưa có kết quả"
        action={<Button onClick={() => navigate('/exam')}>Về Thi thử</Button>}
      />
    );
  }

  const byId = new Map(questions.map((q) => [q.id, q]));
  const rows = attempt.items.flatMap((it, i) => {
    const q = byId.get(it.questionId);
    return q ? [{ it, i, q, blank: !isAnswered(it.answer) }] : [];
  });
  const blankCount = rows.filter((r) => r.blank).length;
  const wrongCount = rows.filter((r) => !r.blank && !r.it.correct).length;
  const shown = rows.filter((r) =>
    filter === 'all' ? true : filter === 'wrong' ? !r.blank && !r.it.correct : r.blank,
  );

  return (
    <div className="space-y-4">
      <Card className="space-y-2 text-center">
        <h1 className="text-lg font-extrabold text-ink-soft">Kết quả thi thử</h1>
        <p className="text-6xl font-black text-primary">{formatScore10(attempt.score, attempt.total)}</p>
        <p className="font-bold">
          {attempt.score}/{attempt.total} câu đúng · {formatClock(attempt.durationMs)}
        </p>
        <p className="text-sm text-ink-soft">{wrongCount} sai · {blankCount} chưa làm</p>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button variant="orange" onClick={() => navigate('/practice/run', { src: 'wrong', order: 'shuffle', n: 'all' })}>
          Luyện câu từng sai
        </Button>
        <Button variant="soft" onClick={() => navigate('/exam')}>Về Thi thử</Button>
      </div>

      <div role="group" aria-label="Lọc câu" className="flex flex-wrap gap-2">
        <Chip selected={filter === 'all'} onClick={() => setFilter('all')}>Tất cả ({rows.length})</Chip>
        <Chip selected={filter === 'wrong'} onClick={() => setFilter('wrong')}>Sai ({wrongCount})</Chip>
        <Chip selected={filter === 'blank'} onClick={() => setFilter('blank')}>Chưa làm ({blankCount})</Chip>
      </div>

      <ul className="space-y-3">
        {shown.map(({ it, i, q, blank }) => (
          <li key={it.questionId}>
            <Card className="space-y-3 p-4">
              <button
                type="button"
                aria-expanded={open === q.id}
                onClick={() => setOpen(open === q.id ? null : q.id)}
                className="flex min-h-11 w-full items-center gap-3 text-left font-bold"
              >
                <span className={`grid size-8 shrink-0 place-items-center rounded-full ${blank ? 'bg-surface-2' : it.correct ? 'bg-green text-on-green' : 'bg-red text-on-red'}`}>
                  {blank ? <span className="text-sm">–</span> : <Icon name={it.correct ? 'check' : 'x'} className="size-4" />}
                </span>
                <span className="sr-only">{blank ? 'Chưa làm' : it.correct ? 'Đúng' : 'Sai'}.</span>
                <span className="flex-1">
                  <span className="text-sm text-ink-soft">Câu {i + 1}</span>
                  <span className="line-clamp-2 block">{q.text}</span>
                </span>
              </button>
              {open === q.id && (
                <div className="space-y-4">
                  <QuestionView
                    question={q}
                    answer={blank ? null : it.answer}
                    revealed
                    disabled
                    instant={false}
                    autoFocusHeading={false}
                    onChange={() => {}}
                    onCommit={() => {}}
                  />
                  <FeedbackPanel
                    question={q}
                    correct={blank ? null : it.correct}
                    note=""
                    showNote={false}
                    onNoteSave={() => {}}
                  />
                </div>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 7: Nối vào `routes.tsx`, sửa hai thành phần dùng chung**

- `routes.tsx`: `/exam` → `<ExamScreen />`; `/exam/run` → `<ExamRun id={route.params.get('id')} />`; `/exam/result` → `<ExamResult id={route.params.get('id')} />`.
- `FeedbackPanel` (Task 6): thêm prop `showNote?: boolean` (mặc định `true`); khi `false` không render ô ghi chú.

- [ ] **Step 8: Chạy test + toàn bộ + typecheck + build** → xanh. Thử tay: tạo bài 10 phút, đóng tab giữa chừng, mở lại → thấy khung "đang làm dở", làm tiếp được; để hết giờ thì tự nộp.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat(exam): timed mock exam with resume, navigation grid and result review" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Ôn tập thông minh + Flashcard

**Files:**
- Create: `src/domain/format.ts`, `src/features/review/ReviewScreen.tsx`, `src/features/review/ReviewRun.tsx`, `src/features/flashcard/config.ts`, `src/features/flashcard/FlashcardScreen.tsx`, `src/features/flashcard/FlashcardRun.tsx`
- Modify: `src/app/routes.tsx` (`/review`, `/review/run`, `/flashcard`, `/flashcard/run`)
- Test: `tests/domain/format.test.ts`, `tests/features/flashcard.test.ts`, `tests/features/flashcard-run.test.tsx`

**Interfaces:**
- Consumes: `buildReviewQueue`, `buildFlashcardQueue`, `countBySource`, `correctAnswerTexts`, `QuizRunner`, `recordFlashcard`, `saveAttempt`, `useQuestionKeys` (có `digitsOnly`), `statusOf`.
- Produces:
  - `formatDateVi(date: string): string` (`'2026-12-12'` → `'12/12/2026'`); `nextDueDate(progress, today): string | null` (ngày đến hạn sớm nhất **sau** hôm nay, chỉ tính câu `box ≥ 1`); `countMastered(progress): number`
  - `FlashConfig { scope: FlashScope; count: number | null }`, `flashConfigToParams(c): URLSearchParams`, `flashConfigFromParams(p): FlashConfig` (mặc định `{ scope: 'due', count: 20 }`; `n` không hợp lệ → 20)
  - `ReviewScreen()`, `ReviewRun({ })`, `FlashcardScreen()`, `FlashcardRun({ params })`

- [ ] **Step 1: Viết test thất bại**

`tests/domain/format.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { countMastered, formatDateVi, nextDueDate } from '../../src/domain/format';
import { initialProgress } from '../../src/domain/progress';
import type { ProgressRecord } from '../../src/domain/types';

const TODAY = '2026-12-11';
function map(entries: Array<Partial<ProgressRecord> & { questionId: string }>) {
  return new Map(entries.map((e) => [e.questionId, { ...initialProgress(e.questionId, null, TODAY), ...e }]));
}

describe('format', () => {
  it('formatDateVi', () => {
    expect(formatDateVi('2026-12-02')).toBe('02/12/2026');
  });
  it('nextDueDate lấy ngày sớm nhất sau hôm nay, bỏ qua câu mới và câu đến hạn rồi', () => {
    const p = map([
      { questionId: 'a', box: 2, dueDate: '2026-12-20' },
      { questionId: 'b', box: 1, dueDate: '2026-12-13' },
      { questionId: 'c', box: 1, dueDate: '2026-12-11' },
      { questionId: 'd', box: 0, dueDate: null },
    ]);
    expect(nextDueDate(p, TODAY)).toBe('2026-12-13');
    expect(nextDueDate(map([{ questionId: 'x', box: 0, dueDate: null }]), TODAY)).toBeNull();
  });
  it('countMastered đếm hộp ≥ 4', () => {
    const p = map([
      { questionId: 'a', box: 4 },
      { questionId: 'b', box: 5 },
      { questionId: 'c', box: 3 },
    ]);
    expect(countMastered(p)).toBe(2);
  });
});
```

`tests/features/flashcard.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { flashConfigFromParams, flashConfigToParams } from '../../src/features/flashcard/config';

describe('flash config', () => {
  it('khứ hồi', () => {
    const c = { scope: 'all', count: null } as const;
    expect(flashConfigFromParams(flashConfigToParams(c))).toEqual(c);
    expect(flashConfigFromParams(flashConfigToParams({ scope: 'new', count: 10 }))).toEqual({ scope: 'new', count: 10 });
  });
  it('giá trị hỏng về mặc định', () => {
    expect(flashConfigFromParams(new URLSearchParams('scope=zz&n=-3'))).toEqual({ scope: 'due', count: 20 });
    expect(flashConfigFromParams(new URLSearchParams())).toEqual({ scope: 'due', count: 20 });
  });
});
```

`tests/features/flashcard-run.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { FlashcardRun } from '../../src/features/flashcard/FlashcardRun';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listAttempts } from '../../src/storage/repo';
import { todayString } from '../../src/domain/dates';
import type { ImportItem } from '../../src/domain/types';

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu số ${id}?`,
      choices: [{ id: 'a', text: `Đúng ${id}` }, { id: 'b', text: `Sai ${id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`flash-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('FlashcardRun', () => {
  it('lật thẻ → tự chấm → ghi vào lịch ôn → tổng kết và lưu lượt học', async () => {
    await addQuestions(db, [item('1'), item('2')], todayString());
    render(
      <AppDataProvider db={db}>
        <FlashcardRun params={new URLSearchParams('scope=all&n=all')} />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    await screen.findByText('Đáp án');
    await userEvent.click(screen.getByRole('button', { name: 'Nhớ' }));
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Quên' }));
    await screen.findByText(/Đã xem 2 thẻ/);

    const values = [...(await getProgressMap(db)).values()];
    expect(values.reduce((s, p) => s + p.correct, 0)).toBe(1);
    expect(values.reduce((s, p) => s + p.wrong, 0)).toBe(1);
    await waitFor(async () => {
      const a = await listAttempts(db);
      expect(a[0]).toMatchObject({ mode: 'flashcard', total: 2, score: 1 });
    });
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại** → FAIL.

- [ ] **Step 3: Viết `src/domain/format.ts`, `src/features/flashcard/config.ts`**

```ts
// src/domain/format.ts
import { statusOf } from './leitner';
import type { ProgressRecord } from './types';

export function formatDateVi(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

export function nextDueDate(progress: Map<string, ProgressRecord>, today: string): string | null {
  let best: string | null = null;
  for (const p of progress.values()) {
    if (p.box >= 1 && p.dueDate && p.dueDate > today && (best === null || p.dueDate < best)) {
      best = p.dueDate;
    }
  }
  return best;
}

export function countMastered(progress: Map<string, ProgressRecord>): number {
  let n = 0;
  for (const p of progress.values()) if (statusOf(p.box) === 'mastered') n++;
  return n;
}
```

```ts
// src/features/flashcard/config.ts
import type { FlashScope } from '../../domain/session';

export interface FlashConfig {
  scope: FlashScope;
  /** null = tất cả */
  count: number | null;
}

const SCOPES: FlashScope[] = ['due', 'new', 'all'];

export function flashConfigToParams(c: FlashConfig): URLSearchParams {
  return new URLSearchParams({ scope: c.scope, n: c.count === null ? 'all' : String(c.count) });
}

export function flashConfigFromParams(p: URLSearchParams): FlashConfig {
  const scope = p.get('scope');
  const n = p.get('n');
  const num = Number(n);
  return {
    scope: SCOPES.includes(scope as FlashScope) ? (scope as FlashScope) : 'due',
    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,
  };
}
```

- [ ] **Step 4: Viết Ôn tập**

```tsx
// src/features/review/ReviewScreen.tsx
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { countMastered, formatDateVi, nextDueDate } from '../../domain/format';
import { buildReviewQueue } from '../../domain/session';
import { Button, Card } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { flashConfigToParams } from '../flashcard/config';

export function ReviewScreen() {
  const { questions, progress, today } = useAppData();
  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi"
        body="Nhập đề để bắt đầu lịch ôn tập."
        action={<Button onClick={() => navigate('/import')}>Nhập đề</Button>}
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
        <p className="text-6xl font-black text-primary">{due}</p>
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
```

```tsx
// src/features/review/ReviewRun.tsx
import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { buildReviewQueue } from '../../domain/session';
import type { Question } from '../../domain/types';
import { Button } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { QuizRunner } from '../run/QuizRunner';

export function ReviewRun() {
  const { questions, progress, today } = useAppData();
  const [queue, setQueue] = useState<Question[]>(() => buildReviewQueue(questions, progress, today));
  const [runKey, setRunKey] = useState(0);
  if (queue.length === 0) {
    return (
      <EmptyState
        title="Không có câu nào đến hạn"
        action={<Button onClick={() => navigate('/review')}>Quay lại</Button>}
      />
    );
  }
  return (
    <QuizRunner
      key={runKey}
      questions={queue}
      mode="review"
      title="Ôn tập"
      onExit={() => navigate('/review')}
      onRetryWrong={(wrong) => {
        setQueue(wrong);
        setRunKey((k) => k + 1);
      }}
    />
  );
}
```

- [ ] **Step 5: Viết Flashcard**

```tsx
// src/features/flashcard/FlashcardScreen.tsx
import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { buildFlashcardQueue, countBySource, type FlashScope } from '../../domain/session';
import { Button, Card, Chip } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { flashConfigToParams } from './config';

const SCOPES: Array<{ scope: FlashScope; label: string }> = [
  { scope: 'due', label: 'Đến hạn ôn' },
  { scope: 'new', label: 'Chưa học' },
  { scope: 'all', label: 'Tất cả' },
];
const COUNTS: Array<{ label: string; value: number | null }> = [
  { label: '10', value: 10 },
  { label: '20', value: 20 },
  { label: 'Tất cả', value: null },
];

export function FlashcardScreen() {
  const { questions, progress, today } = useAppData();
  const [scope, setScope] = useState<FlashScope>('due');
  const [count, setCount] = useState<number | null>(20);

  if (questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi"
        action={<Button onClick={() => navigate('/import')}>Nhập đề</Button>}
      />
    );
  }
  const sizes: Record<FlashScope, number> = {
    due: buildFlashcardQueue(questions, progress, today, 'due', null).length,
    new: countBySource(questions, progress).unseen,
    all: questions.length,
  };
  const available = count === null ? sizes[scope] : Math.min(count, sizes[scope]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Flashcard</h1>
      <Card className="space-y-4">
        <div role="group" aria-label="Nguồn thẻ" className="flex flex-wrap gap-2">
          {SCOPES.map((s) => (
            <Chip key={s.scope} selected={scope === s.scope} disabled={sizes[s.scope] === 0} onClick={() => setScope(s.scope)}>
              {s.label} ({sizes[s.scope]})
            </Chip>
          ))}
        </div>
        <div role="group" aria-label="Số thẻ" className="flex flex-wrap gap-2">
          {COUNTS.map((c) => (
            <Chip key={c.label} selected={count === c.value} onClick={() => setCount(c.value)}>{c.label}</Chip>
          ))}
        </div>
        <Button
          size="lg"
          variant="pink"
          className="w-full"
          disabled={available === 0}
          onClick={() => navigate('/flashcard/run', flashConfigToParams({ scope, count }))}
        >
          Bắt đầu ({available} thẻ)
        </Button>
      </Card>
    </div>
  );
}
```

```tsx
// src/features/flashcard/FlashcardRun.tsx
import { useEffect, useRef, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { todayString } from '../../domain/dates';
import { newId } from '../../domain/ids';
import type { FlashcardRating } from '../../domain/leitner';
import { buildFlashcardQueue, correctAnswerTexts } from '../../domain/session';
import type { AttemptRecord, Question } from '../../domain/types';
import { recordFlashcard, saveAttempt } from '../../storage/repo';
import { Button, Card, ProgressBar } from '../../ui/Clay';
import { EmptyState } from '../../ui/EmptyState';
import { Icon } from '../../ui/Icon';
import { letterOf } from '../shared/QuestionView';
import { useQuestionKeys } from '../shared/useQuestionKeys';
import { flashConfigFromParams } from './config';

const RATINGS: Array<{ rating: FlashcardRating; label: string; variant: 'red' | 'yellow' | 'green' }> = [
  { rating: 'forget', label: 'Quên', variant: 'red' },
  { rating: 'vague', label: 'Mơ hồ', variant: 'yellow' },
  { rating: 'remember', label: 'Nhớ', variant: 'green' },
];

export function FlashcardRun({ params }: { params: URLSearchParams }) {
  const { questions, progress, today } = useAppData();
  const [cards, setCards] = useState<Question[]>(() => {
    const cfg = flashConfigFromParams(params);
    return buildFlashcardQueue(questions, progress, today, cfg.scope, cfg.count);
  });
  const [runKey, setRunKey] = useState(0);
  if (cards.length === 0) {
    return (
      <EmptyState
        title="Không có thẻ nào"
        body="Hãy chọn nguồn thẻ khác."
        action={<Button onClick={() => navigate('/flashcard')}>Quay lại</Button>}
      />
    );
  }
  return (
    <FlashRunner
      key={runKey}
      cards={cards}
      onExit={() => navigate('/flashcard')}
      onRetry={(forgot) => {
        setCards(forgot);
        setRunKey((k) => k + 1);
      }}
    />
  );
}

interface Result {
  questionId: string;
  rating: FlashcardRating;
  ms: number;
}

function FlashRunner({
  cards,
  onExit,
  onRetry,
}: {
  cards: Question[];
  onExit: () => void;
  onRetry: (forgot: Question[]) => void;
}) {
  const { db, refresh } = useAppData();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attemptId = useRef(newId());
  const startedAt = useRef(Date.now());
  const cardStart = useRef(Date.now());
  const backRef = useRef<HTMLHeadingElement>(null);
  const q = cards[index];

  useEffect(() => {
    cardStart.current = Date.now();
  }, [index]);
  useEffect(() => {
    if (flipped) backRef.current?.focus();
  }, [flipped]);
  useEffect(() => () => void refresh(), [refresh]);

  useEffect(() => {
    if (!finished) return;
    const t = Date.now();
    const attempt: AttemptRecord = {
      id: attemptId.current,
      mode: 'flashcard',
      startedAt: startedAt.current,
      finishedAt: t,
      durationMs: t - startedAt.current,
      score: results.filter((r) => r.rating === 'remember').length,
      total: results.length,
      items: results.map((r) => ({
        questionId: r.questionId,
        answer: r.rating,
        correct: r.rating === 'remember',
        ms: r.ms,
      })),
      inProgress: false,
    };
    saveAttempt(db, attempt)
      .then(() => refresh())
      .catch(() => setError('Không lưu được lượt học, nhưng kết quả từng thẻ đã được ghi.'));
  }, [finished, results, db, refresh]);

  function rate(rating: FlashcardRating) {
    if (!q || !flipped) return;
    const ms = Date.now() - cardStart.current;
    setResults((r) => [...r, { questionId: q.id, rating, ms }]);
    recordFlashcard(db, q.id, rating, todayString(), Date.now()).catch(() =>
      setError('Không ghi được kết quả thẻ này.'),
    );
    if (index + 1 >= cards.length) {
      setFinished(true);
    } else {
      setIndex(index + 1);
      setFlipped(false);
    }
  }

  useQuestionKeys({
    enabled: !finished && !!q,
    canPick: flipped,
    digitsOnly: true,
    choiceCount: RATINGS.length,
    onPick: (i) => RATINGS[i] && rate(RATINGS[i].rating),
    onSpace: () => setFlipped(true),
  });

  if (finished) {
    const count = (r: FlashcardRating) => results.filter((x) => x.rating === r).length;
    const forgot = results.filter((x) => x.rating === 'forget').map((x) => cards.find((c) => c.id === x.questionId)).filter((c): c is Question => !!c);
    return (
      <div className="space-y-4">
        <Card className="space-y-2 text-center">
          <h1 className="text-lg font-extrabold text-ink-soft">Flashcard · Hoàn thành</h1>
          <p className="text-3xl font-black text-primary">Đã xem {results.length} thẻ</p>
          <p className="font-bold">Nhớ {count('remember')} · Mơ hồ {count('vague')} · Quên {count('forget')}</p>
        </Card>
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <div className="flex flex-wrap gap-3">
          {forgot.length > 0 && <Button variant="orange" onClick={() => onRetry(forgot)}>Ôn lại thẻ quên</Button>}
          <Button variant="soft" onClick={onExit}>Xong</Button>
        </div>
      </div>
    );
  }
  if (!q) return null;

  return (
    <div className="space-y-4 pb-28">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onExit}
          aria-label="Thoát"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2"
        >
          <Icon name="x" />
        </button>
        <ProgressBar value={index} max={cards.length} label="Tiến độ flashcard" tone="pink" className="flex-1" />
        <span className="text-sm font-extrabold tabular-nums">{index + 1}/{cards.length}</span>
      </div>

      <Card className="min-h-64 space-y-4">
        {!flipped ? (
          <>
            <p className="text-xs font-extrabold uppercase tracking-wide text-primary">Câu hỏi</p>
            <h1 className="whitespace-pre-line text-xl font-extrabold leading-snug">{q.text}</h1>
            {q.choices.length > 0 && (
              <ul className="space-y-2">
                {q.choices.map((c, i) => (
                  <li key={c.id} className="flex gap-3 rounded-2xl bg-surface-2 px-4 py-2 font-bold">
                    <span aria-hidden="true" className="font-black text-primary">{letterOf(i)}</span>
                    {c.text}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <div className="anim-pop space-y-3">
            <h2 ref={backRef} tabIndex={-1} className="text-xs font-extrabold uppercase tracking-wide text-primary focus:outline-none">
              Đáp án
            </h2>
            <ul className="space-y-2">
              {correctAnswerTexts(q).map((t) => (
                <li key={t} className="rounded-2xl bg-ok-bg px-4 py-3 text-lg font-extrabold">{t}</li>
              ))}
            </ul>
            {q.explanation.trim() !== '' && (
              <p className="flex gap-3 rounded-2xl bg-surface-2 p-3 font-semibold">
                <Icon name="bulb" className="mt-0.5 text-orange" />
                <span className="whitespace-pre-line">{q.explanation}</span>
              </p>
            )}
          </div>
        )}
      </Card>
      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-xl gap-2 bg-bg/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:max-w-3xl">
        {!flipped ? (
          <Button size="lg" variant="pink" className="w-full" onClick={() => setFlipped(true)}>
            <Icon name="flip" /> Lật thẻ (Space)
          </Button>
        ) : (
          RATINGS.map((r, i) => (
            <Button key={r.rating} size="lg" variant={r.variant} className="flex-1" onClick={() => rate(r.rating)}>
              {r.label}
              <span className="sr-only"> (phím {i + 1})</span>
            </Button>
          ))
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Nối vào `routes.tsx`** — `/review` → `<ReviewScreen />`; `/review/run` → `<ReviewRun />`; `/flashcard` → `<FlashcardScreen />`; `/flashcard/run` → `<FlashcardRun params={route.params} />`.

- [ ] **Step 7: Chạy test + toàn bộ + typecheck + build** → xanh. Thử tay: nhập đề có câu "từng sai" → vào Ôn tập thấy số câu đến hạn; làm xong thì số giảm.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat(review,flashcard): spaced review screens and flashcard mode" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Thư viện câu hỏi (tìm kiếm, lọc, xem, sửa, xoá)

**Files:**
- Create: `src/features/library/filter.ts`, `src/features/library/LibraryScreen.tsx`, `src/features/library/QuestionDetail.tsx`
- Modify: `src/app/routes.tsx` (`/library`), `src/features/shared/QuestionEditor.tsx` (export `TYPES`)
- Test: `tests/features/library-filter.test.ts`, `tests/features/library.test.tsx`

**Interfaces:**
- Consumes: `updateQuestion`, `deleteQuestion`, `setFlag`, `setNote` (repo), `QuestionEditor`, `validateEditable`, `QuestionView`, `FeedbackPanel`, `Dialog`, `statusOf`, `normalizeLoose`.
- Produces: `foldVi(s: string): string` (hạ chữ thường, bỏ dấu tiếng Việt và dấu câu: `"Lưu thông"` → `"luu thong"`), `LibraryFilter`, `DEFAULT_FILTER`, `filterLibrary(questions, progress, filter): Question[]`, `LibraryScreen()`, `QuestionDetail({ question, onClose })`.

- [ ] **Step 1: Viết test thất bại**

`tests/features/library-filter.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTER, filterLibrary, foldVi } from '../../src/features/library/filter';
import { initialProgress } from '../../src/domain/progress';
import type { ProgressRecord, Question } from '../../src/domain/types';

function q(id: string, text: string, extra: Partial<Question> = {}): Question {
  return {
    id, type: 'single', text,
    choices: [{ id: 'a', text: 'Phương án A' }, { id: 'b', text: 'Phương án B' }],
    correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: id, ...extra,
  };
}
const qs = [
  q('1', 'Đối tượng nghiên cứu của chủ nghĩa trọng thương'),
  q('2', 'Quy luật giá trị là gì?', { type: 'multiple', correctIds: ['a', 'b'] }),
  q('3', 'Điền vào chỗ trống', { type: 'fill', choices: [], correctIds: [], acceptedAnswers: ['Lưu thông'] }),
];
const TODAY = '2026-12-11';
function progress(over: Record<string, Partial<ProgressRecord>>) {
  return new Map(qs.map((x) => [x.id, { ...initialProgress(x.id, null, TODAY), ...(over[x.id] ?? {}) }]));
}

describe('foldVi', () => {
  it('bỏ dấu và chữ đ', () => {
    expect(foldVi('Lưu thông')).toBe('luu thong');
    expect(foldVi('Đối TƯỢNG!')).toBe('doi tuong');
  });
});

describe('filterLibrary', () => {
  const p = progress({
    '1': { box: 4, answered: 3 },
    '2': { box: 1, wrong: 2, flagged: true },
  });
  const run = (patch: Partial<typeof DEFAULT_FILTER>) =>
    filterLibrary(qs, p, { ...DEFAULT_FILTER, ...patch }).map((x) => x.id);

  it('không lọc thì trả về tất cả theo thứ tự', () => {
    expect(run({})).toEqual(['1', '2', '3']);
  });
  it('tìm không dấu, cả trong đáp án điền khuyết', () => {
    expect(run({ query: 'trong thuong' })).toEqual(['1']);
    expect(run({ query: 'luu thong' })).toEqual(['3']);
    expect(run({ query: 'phuong an b' })).toEqual(['1', '2']);
    expect(run({ query: 'khong co' })).toEqual([]);
  });
  it('lọc theo loại, trạng thái, cờ, từng sai và kết hợp', () => {
    expect(run({ type: 'multiple' })).toEqual(['2']);
    expect(run({ status: 'mastered' })).toEqual(['1']);
    expect(run({ status: 'new' })).toEqual(['3']);
    expect(run({ status: 'learning' })).toEqual(['2']);
    expect(run({ flaggedOnly: true })).toEqual(['2']);
    expect(run({ wrongOnly: true })).toEqual(['2']);
    expect(run({ type: 'multiple', wrongOnly: true, query: 'quy luat' })).toEqual(['2']);
    expect(run({ type: 'single', wrongOnly: true })).toEqual([]);
  });
});
```

`tests/features/library.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { LibraryScreen } from '../../src/features/library/LibraryScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listQuestions } from '../../src/storage/repo';
import type { ImportItem } from '../../src/domain/types';

function item(id: string, text: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text,
      choices: [{ id: 'a', text: `Đúng ${id}` }, { id: 'b', text: `Sai ${id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: 'Lời giải', fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(async () => {
  db = new QuizDB(`library-${n++}`);
  await addQuestions(db, [item('1', 'Lưu thông hàng hoá'), item('2', 'Quy luật giá trị'), item('3', 'Tiền tệ')], '2026-12-11');
});
afterEach(async () => {
  await db.delete();
});

function setup() {
  return render(
    <AppDataProvider db={db}>
      <LibraryScreen />
    </AppDataProvider>,
  );
}

describe('LibraryScreen', () => {
  it('tìm không dấu thu hẹp danh sách', async () => {
    setup();
    await screen.findByText('Quy luật giá trị');
    fireEvent.change(screen.getByLabelText('Tìm câu hỏi'), { target: { value: 'quy luat' } });
    await waitFor(() => expect(screen.queryByText('Tiền tệ')).toBeNull());
    expect(screen.getByText('Quy luật giá trị')).toBeTruthy();
  });

  it('sửa nội dung một câu và lưu', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    const box = await screen.findByLabelText('Nội dung câu hỏi');
    fireEvent.change(box, { target: { value: 'Tiền tệ là gì?' } });
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(async () =>
      expect((await listQuestions(db)).map((x) => x.text)).toContain('Tiền tệ là gì?'),
    );
  });

  it('không cho lưu khi chưa chọn đáp án đúng', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá lựa chọn 1' }));
    await screen.findByText('Chưa chọn đáp án đúng');
    expect(screen.getByRole('button', { name: 'Lưu thay đổi' }).hasAttribute('disabled')).toBe(true);
  });

  it('xoá câu (có xác nhận) xoá cả tiến độ', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá câu này' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá vĩnh viễn' }));
    await waitFor(async () => expect(await listQuestions(db)).toHaveLength(2));
    expect((await getProgressMap(db)).size).toBe(2);
  });
});
```

- [ ] **Step 2: Chạy để thấy thất bại** → FAIL.

- [ ] **Step 3: Viết `src/features/library/filter.ts`**

```ts
import { statusOf } from '../../domain/leitner';
import { normalizeLoose } from '../../domain/normalize';
import type { ProgressRecord, Question } from '../../domain/types';

/** Hạ chữ thường, bỏ dấu câu và dấu tiếng Việt để tìm không cần gõ dấu. */
export function foldVi(s: string): string {
  return normalizeLoose(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}

export interface LibraryFilter {
  query: string;
  type: Question['type'] | 'all';
  status: 'all' | 'new' | 'learning' | 'mastered';
  flaggedOnly: boolean;
  wrongOnly: boolean;
}

export const DEFAULT_FILTER: LibraryFilter = {
  query: '',
  type: 'all',
  status: 'all',
  flaggedOnly: false,
  wrongOnly: false,
};

export function filterLibrary(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  f: LibraryFilter,
): Question[] {
  const needle = foldVi(f.query);
  return questions.filter((q) => {
    const p = progress.get(q.id);
    if (f.type !== 'all' && q.type !== f.type) return false;
    if (f.status !== 'all' && statusOf(p?.box ?? 0) !== f.status) return false;
    if (f.flaggedOnly && !p?.flagged) return false;
    if (f.wrongOnly && !(p && p.wrong > 0)) return false;
    if (needle === '') return true;
    const hay = foldVi(
      [q.text, ...q.choices.map((c) => c.text), ...q.acceptedAnswers, q.explanation].join(' '),
    );
    return hay.includes(needle);
  });
}
```

- [ ] **Step 4: Viết `QuestionDetail.tsx` và `LibraryScreen.tsx`** (và export `TYPES` trong `QuestionEditor.tsx`: đổi `const TYPES` thành `export const TYPES`)

```tsx
// src/features/library/QuestionDetail.tsx
import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { formatDateVi } from '../../domain/format';
import type { Question } from '../../domain/types';
import { validateEditable } from '../../importer/revise';
import { deleteQuestion, setFlag, setNote, updateQuestion } from '../../storage/repo';
import { Button } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { FeedbackPanel } from '../shared/FeedbackPanel';
import { QuestionEditor } from '../shared/QuestionEditor';
import { QuestionView } from '../shared/QuestionView';

type Mode = 'view' | 'edit' | 'confirm-delete';

export function QuestionDetail({ question, onClose }: { question: Question; onClose: () => void }) {
  const { db, progress, refresh } = useAppData();
  const p = progress.get(question.id);
  const [mode, setMode] = useState<Mode>('view');
  const [draft, setDraft] = useState<Question>(question);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Có lỗi xảy ra, hãy thử lại.');
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'confirm-delete') {
    return (
      <div className="space-y-4">
        <p className="font-bold">Xoá câu này và toàn bộ tiến độ của nó? Không thể hoàn tác.</p>
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <div className="flex gap-3">
          <Button variant="soft" className="flex-1" onClick={() => setMode('view')}>Huỷ</Button>
          <Button
            variant="red"
            className="flex-1"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await deleteQuestion(db, question.id);
                await refresh();
                onClose();
              })
            }
          >
            Xoá vĩnh viễn
          </Button>
        </div>
      </div>
    );
  }

  if (mode === 'edit') {
    const issues = validateEditable(draft);
    return (
      <div className="space-y-4">
        <QuestionEditor value={draft} onChange={setDraft} />
        {issues.map((m) => (
          <p key={m} className="font-bold text-red">{m}</p>
        ))}
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <div className="flex gap-3">
          <Button variant="soft" className="flex-1" onClick={() => setMode('view')}>Huỷ</Button>
          <Button
            className="flex-1"
            disabled={busy || issues.length > 0}
            onClick={() =>
              void run(async () => {
                await updateQuestion(db, draft);
                await refresh();
                setMode('view');
              })
            }
          >
            Lưu thay đổi
          </Button>
        </div>
      </div>
    );
  }

  const flagged = p?.flagged ?? false;
  return (
    <div className="space-y-4">
      <QuestionView
        question={question}
        answer={question.type === 'fill' ? (question.acceptedAnswers[0] ?? '') : question.correctIds}
        revealed
        disabled
        instant={false}
        autoFocusHeading={false}
        onChange={() => {}}
        onCommit={() => {}}
      />
      {p && (
        <p className="text-sm font-bold text-ink-soft">
          Đúng {p.correct} · Sai {p.wrong} · Hộp {p.box}
          {p.dueDate ? ` · Ôn tiếp ${formatDateVi(p.dueDate)}` : ''}
        </p>
      )}
      <FeedbackPanel
        key={question.id}
        question={question}
        correct={null}
        note={p?.note ?? ''}
        onNoteSave={(text) => void run(async () => { await setNote(db, question.id, text); await refresh(); })}
      />
      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <Button
          variant={flagged ? 'yellow' : 'soft'}
          aria-pressed={flagged}
          onClick={() => void run(async () => { await setFlag(db, question.id, !flagged); await refresh(); })}
        >
          <Icon name="flag" className="size-5" /> {flagged ? 'Bỏ cờ' : 'Gắn cờ'}
        </Button>
        <Button variant="blue" onClick={() => { setDraft(question); setMode('edit'); }}>
          <Icon name="pencil" className="size-5" /> Sửa
        </Button>
        <Button variant="soft" onClick={() => setMode('confirm-delete')}>
          <Icon name="trash" className="size-5" /> Xoá câu này
        </Button>
        <Button variant="soft" onClick={onClose}>Đóng</Button>
      </div>
    </div>
  );
}
```

```tsx
// src/features/library/LibraryScreen.tsx
import { useMemo, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { statusOf } from '../../domain/leitner';
import { Button, Chip } from '../../ui/Clay';
import { Dialog } from '../../ui/Dialog';
import { EmptyState } from '../../ui/EmptyState';
import { Icon } from '../../ui/Icon';
import { TYPES } from '../shared/QuestionEditor';
import { DEFAULT_FILTER, filterLibrary, type LibraryFilter } from './filter';
import { QuestionDetail } from './QuestionDetail';

const PAGE = 50;
const STATUS_LABEL = { new: 'Chưa học', learning: 'Đang học', mastered: 'Đã thuộc' } as const;
const STATUSES: Array<{ value: LibraryFilter['status']; label: string }> = [
  { value: 'all', label: 'Mọi trạng thái' },
  { value: 'new', label: STATUS_LABEL.new },
  { value: 'learning', label: STATUS_LABEL.learning },
  { value: 'mastered', label: STATUS_LABEL.mastered },
];

export function LibraryScreen() {
  const { questions, progress } = useAppData();
  const [filter, setFilter] = useState<LibraryFilter>(DEFAULT_FILTER);
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<string | null>(null);

  const list = useMemo(() => filterLibrary(questions, progress, filter), [questions, progress, filter]);
  const current = selected ? questions.find((q) => q.id === selected) : undefined;

  if (questions.length === 0) {
    return (
      <EmptyState
        title="Thư viện trống"
        action={<Button onClick={() => navigate('/import')}>Nhập đề</Button>}
      />
    );
  }

  function patch(p: Partial<LibraryFilter>) {
    setFilter((f) => ({ ...f, ...p }));
    setLimit(PAGE);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Thư viện</h1>
      <label className="block space-y-1">
        <span className="text-sm font-extrabold text-ink-soft">Tìm câu hỏi</span>
        <span className="relative block">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-soft" />
          <input
            type="search"
            value={filter.query}
            onChange={(e) => patch({ query: e.target.value })}
            placeholder="Gõ có dấu hoặc không dấu"
            className="clay-inset min-h-12 w-full bg-surface pl-12 pr-4 text-base font-semibold text-ink"
          />
        </span>
      </label>

      <div className="space-y-2">
        <div role="group" aria-label="Loại câu" className="flex flex-wrap gap-2">
          <Chip selected={filter.type === 'all'} onClick={() => patch({ type: 'all' })}>Mọi loại</Chip>
          {TYPES.map((t) => (
            <Chip key={t.type} selected={filter.type === t.type} onClick={() => patch({ type: t.type })}>
              {t.label}
            </Chip>
          ))}
        </div>
        <div role="group" aria-label="Trạng thái" className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <Chip key={s.value} selected={filter.status === s.value} onClick={() => patch({ status: s.value })}>
              {s.label}
            </Chip>
          ))}
          <Chip selected={filter.flaggedOnly} onClick={() => patch({ flaggedOnly: !filter.flaggedOnly })}>Đã gắn cờ</Chip>
          <Chip selected={filter.wrongOnly} onClick={() => patch({ wrongOnly: !filter.wrongOnly })}>Từng sai</Chip>
        </div>
      </div>

      <p role="status" className="text-sm font-bold text-ink-soft">
        {list.length}/{questions.length} câu
      </p>

      <ul className="space-y-3">
        {list.slice(0, limit).map((q) => {
          const p = progress.get(q.id);
          return (
            <li key={q.id}>
              <button
                type="button"
                onClick={() => setSelected(q.id)}
                className="clay clay-press block w-full bg-surface p-4 text-left"
              >
                <span className="line-clamp-2 font-bold">{q.text}</span>
                <span className="mt-1 flex flex-wrap gap-x-3 text-xs font-extrabold text-ink-soft">
                  <span>#{q.seq ?? '–'}</span>
                  <span>{TYPES.find((t) => t.type === q.type)?.label}</span>
                  <span>{STATUS_LABEL[statusOf(p?.box ?? 0)]}</span>
                  {p && p.wrong > 0 && <span>Sai {p.wrong}</span>}
                  {p?.flagged && <span>Đã gắn cờ</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {list.length > limit && (
        <Button variant="soft" className="w-full" onClick={() => setLimit(limit + PAGE)}>
          Hiện thêm
        </Button>
      )}

      <Dialog
        open={!!current}
        onClose={() => setSelected(null)}
        title={current ? `Câu #${current.seq ?? ''}` : 'Câu hỏi'}
      >
        {current && <QuestionDetail key={current.id} question={current} onClose={() => setSelected(null)} />}
      </Dialog>
    </div>
  );
}
```

- [ ] **Step 5: Nối `/library` → `<LibraryScreen />` trong `routes.tsx`**; chạy test + toàn bộ + typecheck + build → xanh.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(library): searchable, filterable question library with edit and delete" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Rà soát chất lượng (a11y tự động, tương phản, smoke test mọi tuyến) và dọn dẹp

**Files:**
- Modify: `src/app/routes.tsx` (xoá `ComingSoon`), các file giao diện nếu axe/tương phản báo lỗi
- Create: `tests/ui/contrast.test.ts`, `tests/a11y/screens.test.tsx`, `tests/app/routes.test.tsx`
- Dev dependency: `axe-core` (`npm install -D axe-core`)

**Interfaces:**
- Consumes: mọi màn hình ở Task 4–9, `renderRoute`.
- Produces: các test bảo vệ chống hồi quy; không thêm API mới.

- [ ] **Step 1: Viết test**

`tests/ui/contrast.test.ts` (bảo vệ lời hứa "tương phản ≥ 4.5:1" của bảng thiết kế):

```ts
import { describe, expect, it } from 'vitest';

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// [chữ, nền, mô tả]. Phải khớp các token trong src/index.css.
const LIGHT: Array<[string, string, string]> = [
  ['#1e1b3a', '#fbf7ff', 'ink/bg'],
  ['#1e1b3a', '#ffffff', 'ink/surface'],
  ['#1e1b3a', '#f3ecff', 'ink/surface-2'],
  ['#55507a', '#ffffff', 'ink-soft/surface'],
  ['#55507a', '#fbf7ff', 'ink-soft/bg'],
  ['#55507a', '#f3ecff', 'ink-soft/surface-2'],
  ['#7c3aed', '#ffffff', 'primary/surface'],
  ['#7c3aed', '#fbf7ff', 'primary/bg'],
  ['#ffffff', '#7c3aed', 'on-primary/primary'],
  ['#ffffff', '#2563eb', 'on-blue/blue'],
  ['#ffffff', '#15803d', 'on-green/green'],
  ['#ffffff', '#dc2626', 'on-red/red'],
  ['#1e1b3a', '#ff8a1f', 'night/orange'],
  ['#1e1b3a', '#ff5c93', 'night/pink'],
  ['#1e1b3a', '#ffc41f', 'night/yellow'],
  ['#1e1b3a', '#dcfce7', 'ink/ok-bg'],
  ['#1e1b3a', '#fee2e2', 'ink/bad-bg'],
  ['#dc2626', '#ffffff', 'red text/surface'],
];
const DARK: Array<[string, string, string]> = [
  ['#f4f0ff', '#17122b', 'ink/bg'],
  ['#f4f0ff', '#241d42', 'ink/surface'],
  ['#f4f0ff', '#2f2656', 'ink/surface-2'],
  ['#bdb4e6', '#241d42', 'ink-soft/surface'],
  ['#bdb4e6', '#17122b', 'ink-soft/bg'],
  ['#bdb4e6', '#2f2656', 'ink-soft/surface-2'],
  ['#a78bfa', '#17122b', 'primary/bg'],
  ['#a78bfa', '#2f2656', 'primary/surface-2'],
  ['#1e1b3a', '#a78bfa', 'on-primary/primary'],
  ['#1e1b3a', '#60a5fa', 'on-blue/blue'],
  ['#1e1b3a', '#4ade80', 'on-green/green'],
  ['#1e1b3a', '#f87171', 'on-red/red'],
  ['#f4f0ff', '#12351f', 'ink/ok-bg'],
  ['#f4f0ff', '#3f1620', 'ink/bad-bg'],
  ['#f87171', '#241d42', 'red text/surface'],
];

describe('tương phản chữ', () => {
  for (const [name, set] of [['sáng', LIGHT], ['tối', DARK]] as const) {
    it(`mọi cặp ở chế độ ${name} đạt ≥ 4.5:1`, () => {
      const bad = set.filter(([fg, bg]) => ratio(fg, bg) < 4.5).map(([, , d]) => d);
      expect(bad).toEqual([]);
    });
  }
});
```

Nếu cặp nào không đạt, người làm chỉnh **giá trị token trong `src/index.css` và danh sách trên cho cùng khớp**, tối thiểu cần thiết, và nêu trong report.

`tests/app/routes.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { parseHash } from '../../src/app/route';
import { renderRoute } from '../../src/app/routes';
import { QuizDB } from '../../src/storage/db';

const PATHS = [
  '/', '/stats', '/import', '/library', '/practice', '/practice/run', '/exam', '/exam/run',
  '/exam/result', '/review', '/review/run', '/flashcard', '/flashcard/run',
];

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`routes-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

function Screen({ hash }: { hash: string }) {
  const { loading } = useAppData();
  return loading ? <p>đang tải</p> : <>{renderRoute(parseHash(hash))}</>;
}

describe('mọi tuyến đều có màn hình thật', () => {
  for (const p of PATHS) {
    it(`${p} hiển thị mà không lỗi và không còn là bản giữ chỗ`, async () => {
      render(
        <AppDataProvider db={db}>
          <Screen hash={`#${p}`} />
        </AppDataProvider>,
      );
      await screen.findAllByRole('heading');
      expect(screen.queryByText(/sẽ được làm trong các task kế tiếp/)).toBeNull();
    });
  }
});
```

(Màn hình rỗng — chưa có câu hỏi — đều dùng `EmptyState` có `<h1>`; `ExamRun`/`ExamResult` không có id dùng `EmptyState`. Nếu một tuyến chỉ hiện "Đang tải…" mà không có heading, đổi `findAllByRole('heading')` thành chờ một dấu hiệu phù hợp và nói rõ trong report.)

`tests/a11y/screens.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppDataProvider } from '../../src/app/AppData';
import { QuestionView } from '../../src/features/shared/QuestionView';
import { FlashcardScreen } from '../../src/features/flashcard/FlashcardScreen';
import { ImportScreen } from '../../src/features/import/ImportScreen';
import { LibraryScreen } from '../../src/features/library/LibraryScreen';
import { PracticeScreen } from '../../src/features/practice/PracticeScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions } from '../../src/storage/repo';
import type { ImportItem, Question } from '../../src/domain/types';

const q: Question = {
  id: 'q1', type: 'multiple', text: 'Chọn các đáp án đúng',
  choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }],
  correctIds: ['a', 'b'], acceptedAnswers: [], explanation: '', fingerprint: 'fp',
};
const items: ImportItem[] = [{ question: q, previousResult: null }];

let db: QuizDB;
let n = 0;
beforeEach(async () => {
  db = new QuizDB(`a11y-${n++}`);
  await addQuestions(db, items, '2026-12-11');
});
afterEach(async () => {
  await db.delete();
});

async function violations(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, {
    // jsdom không tính được màu/bố cục; tương phản đã có test riêng, vùng chạm kiểm tra tay.
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(' ')).join(', ')}`);
}

describe('axe: không có vi phạm trợ năng', () => {
  it('QuestionView ở các trạng thái', async () => {
    for (const revealed of [false, true]) {
      const { container, unmount } = render(
        <QuestionView question={q} answer={['a']} revealed={revealed} instant onChange={() => {}} onCommit={() => {}} />,
      );
      expect(await violations(container)).toEqual([]);
      unmount();
    }
  });

  const screens: Array<[string, () => JSX.Element, string]> = [
    ['Nhập đề', () => <ImportScreen />, 'Nhập đề'],
    ['Thư viện', () => <LibraryScreen />, 'Thư viện'],
    ['Luyện tập', () => <PracticeScreen />, 'Luyện tập'],
    ['Flashcard', () => <FlashcardScreen />, 'Flashcard'],
  ];
  for (const [name, make, heading] of screens) {
    it(`màn ${name}`, async () => {
      const { container } = render(<AppDataProvider db={db}>{make()}</AppDataProvider>);
      await screen.findByRole('heading', { name: heading });
      expect(await violations(container)).toEqual([]);
    });
  }
});
```

Nếu `JSX.Element` không có trong namespace toàn cục, dùng `ReactElement` từ `react`.

- [ ] **Step 2: Cài `axe-core`, chạy để thấy thất bại** — `npm install -D axe-core` rồi `npx vitest run tests/ui/contrast.test.ts tests/app/routes.test.tsx tests/a11y/screens.test.tsx`. Kỳ vọng ban đầu: `routes.test` thất bại vì `ComingSoon` đã bị thay hết hay chưa tuỳ trạng thái; axe có thể báo lỗi thật (nhãn thiếu, vai trò sai). Mỗi lỗi axe/tương phản phải được sửa **ở mã nguồn giao diện** (không tắt luật để cho qua; chỉ hai luật đã nêu bị tắt vì jsdom không đo được).

- [ ] **Step 3: Dọn dẹp** — xoá hàm `ComingSoon` và import không dùng trong `src/app/routes.tsx`; `npm run typecheck` sạch.

- [ ] **Step 4: Chạy toàn bộ** — `npm test`, `npm run typecheck`, `npm run build` → xanh. Ghi số test và kích thước bundle vào report.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "test(ui): axe accessibility, contrast and route smoke tests; remove placeholders" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6 (người điều phối, không phải người làm task): kiểm tra thủ công khổ điện thoại** — chạy `npx vite --port 5199` (tiến trình do chính mình khởi chạy, dừng đúng PID đó sau khi xong), mở bằng Chrome ở khung 390×844, đi hết luồng: Trang chủ rỗng → Nhập đề (dán `COLLAPSED_SAMPLE` và một đoạn dán thật từ LMS của người dùng nếu có) → Luyện tập → Thi thử (đóng giữa chừng, mở lại, nộp) → Ôn tập → Flashcard → Thư viện (sửa, xoá). Chụp màn hình sáng/tối, kiểm tra: không cuộn ngang, nút ≥ 44px, thanh dưới không che nút hành động, chữ đọc rõ. Ghi các lỗi vào sổ và sửa bằng một đợt sửa.

- [ ] **Step 7 (người điều phối): review cuối nhánh** — chạy `scripts/review-package` (BASE = commit cuối của Plan 1 `fe71cf0`, HEAD hiện tại) rồi gửi cho reviewer mô hình mạnh nhất; sửa Critical/Important trong **một** đợt; xác nhận lại `npm test`, `typecheck`, `build`. Sau đó báo người dùng và hỏi về việc gộp nhánh.

---

## Tự rà soát độ phủ so với spec

| Yêu cầu trong spec | Task |
|---|---|
| Thanh điều hướng 5 mục; Flashcard/Thư viện/Nhập đề từ menu Luyện tập | 4, 6 |
| Luyện tập: nguồn (tuần tự/xáo, chưa làm, từng sai, gắn cờ), số câu 10/20/50/tất cả, chấm từng câu, giải thích, ghi chú | 3, 6 |
| Thi thử: đếm ngược, chọn số câu/thời gian, không hiện đáp án, bảng điều hướng, nộp bài, xem lại, lưu dở dang | 2, 3, 7 |
| Ôn tập thông minh (Leitner, câu đến hạn) | 3, 8 |
| Flashcard: lật, Nhớ/Mơ hồ/Quên → lịch ôn, Space | 8 |
| Thư viện: tìm kiếm, lọc, xem/sửa từng câu | 2, 9 |
| Nhập đề: dán, xem trước, đánh dấu lỗi, sửa tay, chống trùng, nạp lịch sử Đúng/Sai | 5 |
| Mobile-first, nút ≥ 48px, thanh tiến độ mỏng, đồng hồ, cờ; vuốt/Tiếp | 6, 7 (vuốt trái: không làm, thay bằng nút "Câu tiếp" và phím Enter) |
| Phím tắt 1–4/A–D, Enter, F, Space | 6, 8 |
| Cỡ chữ, đọc màn hình, bàn phím, giảm chuyển động | 1, 10 |
| Claymorphism, màu rực rỡ, sáng/tối | 1, 4 |
| Ghi ngay sau mỗi câu; bài dở dang làm tiếp | 6, 7 |
| Welcome, Dashboard, Thống kê, linh vật, Cài đặt, PWA, nhắc sao lưu | **Plan 3** (không thuộc Plan 2) |

Khác biệt có chủ ý so với spec (đã nêu): (1) không có thao tác vuốt trái — nút "Câu tiếp" cỡ lớn và phím Enter thay thế, vuốt dễ chạm nhầm khi đang chọn đáp án; (2) cột bảng điều hướng câu trên máy tính nằm dưới câu hỏi (khung ứng dụng giới hạn 48rem), trên điện thoại mở bằng hộp thoại; (3) khi trùng câu, bản xem trước bỏ qua câu trùng (chưa có lựa chọn "gộp").
