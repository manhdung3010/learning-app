# Đợt 1 — Giao diện pastel với cặp linh vật Shin + mèo: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đổi giao diện sang phong cách kẹo pastel (hồng–kem), hiển thị linh vật thành một cặp Shin + mèo (cùng trạng thái) và rải hình trang trí (Shin, Bạch Tuyết, các bạn, mèo) trong giao diện; tất cả lấy từ ảnh/GIF người dùng đặt trong thư mục.

**Architecture:** Đổi giá trị các token màu/bo góc trong `src/index.css` (giữ nguyên tên token nên không phải sửa component). Tổng quát hóa bộ nạp ảnh linh vật để nạp thêm `assets/cat/<trạng thái>/`. `Mascot` hiện Shin kèm mèo cạnh nhau, mèo có thể tắt bằng cài đặt `showCat`. Thêm hàm chọn lời chào theo giờ/chuỗi ngày dùng ở Trang chủ, và `DecorSticker` (kho `assets/decor/`, tối đa 1 hình mỗi màn, tắt được bằng `showDecor`).

**Tech Stack:** React 18 + TypeScript, Vite, Tailwind CSS v4 (`@theme`), Dexie, Vitest + Testing Library + axe-core, vite-plugin-pwa.

Spec gốc: `docs/superpowers/specs/2026-12-11-pastel-shin-cat-ui-design.md`.

## Global Constraints

- Giao diện hoàn toàn tiếng Việt; biểu tượng là SVG, không dùng emoji.
- Chữ/nền tương phản ≥ 4.5:1 ở cả chế độ sáng và tối; vùng chạm ≥ 44px, nút đáp án ≥ 48px.
- Tôn trọng `prefers-reduced-motion` và công tắc "Giảm hiệu ứng" (class `reduce-motion`).
- Không vẽ SVG mèo mới. Chưa có ảnh mèo thì chỉ hiện Shin (SVG Shin gốc hiện có vẫn là dự phòng khi thiếu ảnh Shin).
- Ảnh Shin và ảnh mèo là ảnh cá nhân: **không commit** (`.gitignore` đã/sẽ chặn), chỉ giữ `.gitkeep` và `README.md`.
- Giữ nguyên tên token CSS hiện có; giữ nguyên chữ ký công khai của `Mascot` (chỉ thêm prop tùy chọn).
- Sau mỗi task chạy `npm test` và `npm run typecheck`; Task 1, 4, 6 và 7 chạy thêm `npm run build`. Chỉ báo xong khi đạt; nếu lỗi, báo nguyên văn.
- Nhánh làm việc: tạo `feat/pastel-shin-cat-ui` từ `master`. Không làm trực tiếp trên `master`.
- Quy ước commit: kết thúc mỗi commit bằng dòng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Ngoài phạm vi (không làm): thú cưng lớn dần, phụ kiện, bánh quy, nổ sticker, mèo nhìn theo ngón tay, màn tải riêng, đổi màu icon PWA (`public/icons/icon.svg`, `icon-192.png`, `icon-512.png` vẫn tím — chỉ đổi `theme_color`/`background_color`), dừng ảnh GIF khi bật "Giảm hiệu ứng".
- Giới hạn đã biết: "Giảm hiệu ứng"/`prefers-reduced-motion` chỉ tắt hoạt ảnh CSS của khung linh vật; ảnh GIF do người dùng đặt vẫn tự chạy. Ghi điều này trong `assets/cat/README.md` (khuyên dùng WebP/PNG tĩnh nếu nhạy cảm với chuyển động hoặc tắt mèo trong Cài đặt).

## File Structure

| File | Vai trò |
|---|---|
| `src/index.css` | Sửa giá trị token màu sáng/tối, bóng, heatmap, `--radius-clay` |
| `tests/ui/contrast.test.ts` | Viết lại: đọc token trực tiếp từ `src/index.css`, ghim giá trị pastel và kiểm tương phản |
| `index.html`, `vite.config.ts` | Đổi `theme-color`/`background_color`/`theme_color` sang pastel |
| `src/ui/mascotAssets.ts` | Thêm `groupAssetUrls`, `groupCatUrls`, `pickGreetingLine` và các hằng lời chào |
| `assets/cat/<5 trạng thái>/.gitkeep`, `assets/cat/README.md`, `.gitignore` | Thư mục ảnh mèo |
| `src/domain/types.ts` | `SettingsRecord.showCat?: boolean`, `DEFAULT_SETTINGS.showCat = true` |
| `src/storage/backup.ts` | `parseBackup` từ chối `settings.showCat` không phải boolean |
| `src/app/AppData.tsx` | Thêm `useOptionalAppData()` (không ném lỗi khi thiếu provider) |
| `src/features/settings/SettingsScreen.tsx` | Công tắc "Hiện mèo bên cạnh Shin" |
| `src/ui/Mascot.tsx` | Hiện cặp Shin + mèo |
| `src/features/home/HomeScreen.tsx` | Dùng `pickGreetingLine` cho câu chào mặc định |
| `assets/mascot/README.md` | Nhắc thư mục mèo |
| `src/ui/decorAssets.ts`, `src/ui/DecorSticker.tsx`, `assets/decor/*` | Hình trang trí ngẫu nhiên, `aria-hidden`, tắt bằng `showDecor` |
| `src/ui/Clay.tsx` | `Card` thêm `relative` để đặt sticker góc thẻ |
| `tests/ui/mascot.test.tsx`, `tests/features/settings.test.tsx`, `tests/storage/backup.test.ts`, `tests/features/welcome-dashboard.test.tsx`, `tests/a11y/screens.test.tsx` | Test mới/cập nhật |

---

### Task 1: Bảng màu pastel (sáng + tối) và kiểm tra tương phản từ chính CSS

**Files:**
- Modify: `src/index.css:7-63` (khối `:root` và `.dark`), `src/index.css` (`--radius-clay`)
- Modify: `index.html:6`, `vite.config.ts:20-21`
- Modify (viết lại): `tests/ui/contrast.test.ts`

**Interfaces:**
- Consumes: không.
- Produces: các token `--bg`, `--surface`, `--surface-2`, `--ink`, `--ink-soft`, `--line`, `--primary`, `--on-primary`, `--shadow-rgb`, `--heat-0..4` với giá trị pastel (các task sau dùng class Tailwind `bg-surface`, `text-primary`… như cũ).

- [ ] **Step 1: Tạo nhánh**

```bash
git checkout master
git checkout -b feat/pastel-shin-cat-ui
```

- [ ] **Step 2: Viết lại `tests/ui/contrast.test.ts` (test thất bại trước)**

Thay toàn bộ nội dung file:

```ts
import { readFileSync } from 'node:fs';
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

const CSS = readFileSync('src/index.css', 'utf8');

function block(selector: string): Record<string, string> {
  const m = CSS.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`));
  const out: Record<string, string> = {};
  for (const [, k, v] of (m?.[1] ?? '').matchAll(/--([\w-]+):\s*([^;]+);/g)) out[k!] = v!.trim();
  return out;
}

const LIGHT = block(':root');
const DARK = { ...LIGHT, ...block('\\.dark') };
const NIGHT = '#1e1b3a';

// Giá trị pastel đã chốt trong spec; ghim để không bị đổi âm thầm.
const PASTEL_LIGHT = {
  bg: '#fff4f8', surface: '#ffffff', 'surface-2': '#ffe8f1', ink: '#3d2433',
  'ink-soft': '#7a4a63', line: '#f8cfe0', primary: '#be185d', 'on-primary': '#ffffff',
};
const PASTEL_DARK = {
  bg: '#1f1226', surface: '#2b1a35', 'surface-2': '#3a2347', ink: '#fdf0f6',
  'ink-soft': '#dbb6cb', line: '#50325f', primary: '#f9a8d4', 'on-primary': '#2b1226',
};

describe('bảng màu pastel', () => {
  it('chế độ sáng đúng giá trị đã chốt', () => {
    for (const [k, v] of Object.entries(PASTEL_LIGHT)) expect(LIGHT[k], k).toBe(v);
  });
  it('chế độ tối đúng giá trị đã chốt', () => {
    for (const [k, v] of Object.entries(PASTEL_DARK)) expect(DARK[k], k).toBe(v);
  });
});

describe('tương phản chữ (đọc từ src/index.css)', () => {
  for (const [name, tokens] of [['sáng', LIGHT], ['tối', DARK]] as const) {
    it(`mọi cặp token ở chế độ ${name} đạt ≥ 4.5:1`, () => {
      const pairs: Array<[string, string]> = [
        ['ink', 'bg'], ['ink', 'surface'], ['ink', 'surface-2'],
        ['ink-soft', 'surface'], ['ink-soft', 'bg'], ['ink-soft', 'surface-2'],
        ['primary', 'surface'], ['primary', 'bg'], ['primary', 'surface-2'],
        ['on-primary', 'primary'], ['on-blue', 'blue'], ['on-green', 'green'], ['on-red', 'red'],
        ['ink', 'ok-bg'], ['ink', 'bad-bg'], ['red', 'surface'],
      ];
      const bad = pairs
        .filter(([fg, bg]) => ratio(tokens[fg]!, tokens[bg]!) < 4.5)
        .map(([fg, bg]) => `${fg}/${bg}`);
      expect(bad).toEqual([]);
    });
  }

  it('chữ tối trên các nhãn cam/hồng/vàng đạt ≥ 4.5:1', () => {
    const bad = ['orange', 'pink', 'yellow']
      .filter((k) => ratio(NIGHT, LIGHT[k]!) < 4.5)
      .map((k) => `night/${k}`);
    expect(bad).toEqual([]);
  });
});
```

- [ ] **Step 3: Chạy test để xác nhận thất bại**

Run: `npx vitest run tests/ui/contrast.test.ts`
Expected: FAIL ở "chế độ sáng/tối đúng giá trị đã chốt" (CSS hiện vẫn là tím).

- [ ] **Step 4: Đổi giá trị token trong `src/index.css`**

Trong khối `:root` đổi các dòng sau (giữ nguyên mọi dòng khác như `--orange`, `--pink`, `--yellow`, `--blue`, `--green`, `--red`, `--ok-bg`, `--bad-bg`, `--hi`, `--font-scale`, `--nav-h`):

```css
  --bg: #fff4f8;
  --surface: #ffffff;
  --surface-2: #ffe8f1;
  --ink: #3d2433;
  --ink-soft: #7a4a63;
  --line: #f8cfe0;
  --primary: #be185d;
  --on-primary: #ffffff;
  --shadow-rgb: 157 23 77;
  --heat-0: #ffe8f1;
  --heat-1: #f9a8d4;
  --heat-2: #ec4899;
  --heat-3: #be185d;
  --heat-4: #831843;
```

Trong khối `.dark` đổi:

```css
  --bg: #1f1226;
  --surface: #2b1a35;
  --surface-2: #3a2347;
  --ink: #fdf0f6;
  --ink-soft: #dbb6cb;
  --line: #50325f;
  --primary: #f9a8d4;
  --on-primary: #2b1226;
  --heat-0: #3a2347;
  --heat-1: #6b2d5c;
  --heat-2: #be4a8a;
  --heat-3: #f472b6;
  --heat-4: #fbcfe8;
```

Trong khối `@theme inline` đổi `--radius-clay: 1.75rem;` thành `--radius-clay: 2rem;`.

- [ ] **Step 5: Đổi màu PWA/meta**

`index.html:6`: `<meta name="theme-color" content="#be185d" />`
`vite.config.ts`: `background_color: '#fff4f8'`, `theme_color: '#be185d'`.

Sau đó chạy `npx vitest run tests/app/pwa.test.ts`; nếu test đang khóa màu cũ (`#7c3aed`/`#fbf7ff`), đổi sang giá trị mới.

- [ ] **Step 6: Chạy test, typecheck, build**

Run: `npm test && npm run typecheck && npm run build`
Expected: PASS sạch (axe và các test khác không phụ thuộc màu tím cứng; nếu test nào lỗi do màu cũ, sửa theo giá trị mới).

- [ ] **Step 7: Commit**

```bash
git add src/index.css index.html vite.config.ts tests/ui/contrast.test.ts tests/app/pwa.test.ts
git commit -m "feat(ui): pastel pink color tokens for light and dark themes with CSS-driven contrast test

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Bộ nạp ảnh mèo (`assets/cat/`) và gom ảnh theo thư mục

**Files:**
- Modify: `src/ui/mascotAssets.ts` (hàm `groupMascotUrls`)
- Create: `assets/cat/greet/.gitkeep`, `assets/cat/correct/.gitkeep`, `assets/cat/wrong/.gitkeep`, `assets/cat/goal/.gitkeep`, `assets/cat/sleepy/.gitkeep`, `assets/cat/README.md`
- Modify: `.gitignore`, `assets/mascot/README.md`
- Test: `tests/ui/mascot.test.tsx`

**Interfaces:**
- Consumes: `MASCOT_STATES`, `MascotAssetMap`, `emptyMascotAssets` (đã có trong `mascotAssets.ts`).
- Produces: `groupAssetUrls(globMap: Record<string, string>, folder: string): MascotAssetMap`, `groupCatUrls(globMap: Record<string, string>): MascotAssetMap`. `groupMascotUrls` giữ nguyên chữ ký và hành vi.

- [ ] **Step 1: Viết test thất bại**

Trong `tests/ui/mascot.test.tsx`, sửa dòng import đầu để thêm `groupCatUrls`:

```tsx
import { groupCatUrls, groupMascotUrls, pickMascotAsset, pickMascotLine } from '../../src/ui/mascotAssets';
```

Thêm vào cuối khối `describe('mascotAssets', ...)` (trước dấu `});` đóng của nó):

```tsx
  it('gom ảnh mèo theo thư mục assets/cat và không lẫn với ảnh Shin', () => {
    const cats = groupCatUrls({
      '/assets/cat/greet/hi.gif': '/c1.gif',
      '/assets/cat/sleepy/zzz.webp': '/c2.webp',
      '/assets/cat/unknown/x.png': '/bad.png',
      '/assets/mascot/greet/shin.gif': '/shin.gif',
    });
    expect(cats.greet).toEqual(['/c1.gif']);
    expect(cats.sleepy).toEqual(['/c2.webp']);
    expect(cats.correct).toEqual([]);
    expect(groupMascotUrls({ '/assets/cat/greet/hi.gif': '/c1.gif' }).greet).toEqual([]);
  });
```

- [ ] **Step 2: Chạy test để xác nhận thất bại**

Run: `npx vitest run tests/ui/mascot.test.tsx`
Expected: FAIL ("groupCatUrls is not a function" hoặc lỗi import).

- [ ] **Step 3: Cài đặt**

Trong `src/ui/mascotAssets.ts` thay toàn bộ hàm `groupMascotUrls` bằng:

```ts
export function groupAssetUrls(globMap: Record<string, string>, folder: string): MascotAssetMap {
  const out = emptyMascotAssets();
  const valid = new Set<string>(MASCOT_STATES);
  const re = new RegExp(`assets/${folder}/([^/]+)/`, 'i');
  for (const [path, url] of Object.entries(globMap)) {
    const state = path.match(re)?.[1]?.toLowerCase();
    if (state && valid.has(state)) {
      out[state as MascotState].push(url);
    }
  }
  for (const state of MASCOT_STATES) out[state].sort();
  return out;
}

export function groupMascotUrls(globMap: Record<string, string>): MascotAssetMap {
  return groupAssetUrls(globMap, 'mascot');
}

export function groupCatUrls(globMap: Record<string, string>): MascotAssetMap {
  return groupAssetUrls(globMap, 'cat');
}
```

- [ ] **Step 4: Tạo thư mục mèo, README và `.gitignore`**

Tạo 5 file rỗng `assets/cat/<greet|correct|wrong|goal|sleepy>/.gitkeep` (nội dung rỗng).

Tạo `assets/cat/README.md`:

```markdown
# Ảnh / GIF cho mèo (bạn đồng hành của Shin)

Mỗi thư mục con ứng với một trạng thái, trùng với `assets/mascot/`:

- `greet/` — chào, vẫy tay
- `correct/` — mừng khi trả lời đúng
- `wrong/` — buồn, khích lệ khi sai
- `goal/` — ăn mừng khi đạt mục tiêu
- `sleepy/` — ngủ gật khi lâu không học

Cách dùng: thả một hoặc nhiều ảnh (`PNG`, `WebP`, `GIF`, `SVG`) nền trong suốt, hình vuông hoặc gần vuông, mỗi file dưới ~2 MB (tối đa 8 MB để còn dùng được ngoại tuyến) vào thư mục tương ứng rồi chạy lại `npm run dev` hoặc `npm run build`. Ứng dụng chọn ngẫu nhiên một ảnh mỗi lần hiển thị; thư mục trống thì không hiện mèo. Ảnh cá nhân không bị đưa vào git (xem `.gitignore`). Tắt mèo trong Cài đặt nếu muốn.
```

Thêm vào cuối `.gitignore` (mỗi đuôi một dòng):

```
assets/cat/*/*.png
assets/cat/*/*.webp
assets/cat/*/*.gif
assets/cat/*/*.svg
```

Thêm một dòng cuối vào `assets/mascot/README.md`: `Mèo đi cùng Shin dùng thư mục riêng: xem assets/cat/README.md.`

- [ ] **Step 5: Chạy test, typecheck**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/ui/mascotAssets.ts tests/ui/mascot.test.tsx assets/cat assets/mascot/README.md .gitignore
git commit -m "feat(ui): generalize mascot asset grouping and add assets/cat folders

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Cài đặt `showCat` (kiểu dữ liệu, mặc định, sao lưu, công tắc)

**Files:**
- Modify: `src/domain/types.ts:85-108`
- Modify: `src/storage/backup.ts` (hàm `parseBackup`, ngay trước `return`)
- Modify: `src/app/AppData.tsx` (cuối file, cạnh `useAppData`)
- Modify: `src/features/settings/SettingsScreen.tsx` (sau khối "Hiệu ứng chuyển động")
- Test: `tests/storage/backup.test.ts`, `tests/features/settings.test.tsx`

**Interfaces:**
- Consumes: `SettingsRecord`, `DEFAULT_SETTINGS`, `getSettings`/`updateSettings` (đã có trong `repo.ts`), `parseBackup`, `BackupError`.
- Produces: `SettingsRecord.showCat?: boolean` (mặc định `true`); `useOptionalAppData(): AppData | null` (không ném lỗi khi thiếu provider) — Task 4 dùng.

- [ ] **Step 1: Viết test thất bại — sao lưu**

Trong `tests/storage/backup.test.ts`, thêm hai mục vào mảng `bad` (sau mục `'attempt có item thiếu correct'`):

```ts
    ['settings.showCat không phải boolean', (b) => (b.settings = { ...(b.settings ?? {}), showCat: 'yes' })],
    ['settings.showCat là số', (b) => (b.settings = { ...(b.settings ?? {}), showCat: 1 })],
```

Và thêm một test ngay sau vòng `for (const [name, fn] of bad)` (trong cùng `describe`):

```ts
  it('chấp nhận settings thiếu showCat và settings có showCat boolean', () => {
    expect(() => parseBackup(mutated((b) => (b.settings = { ...(b.settings ?? {}) })))).not.toThrow();
    expect(() => parseBackup(mutated((b) => (b.settings = { ...(b.settings ?? {}), showCat: false })))).not.toThrow();
  });
```

- [ ] **Step 2: Viết test thất bại — Cài đặt**

Trong `tests/features/settings.test.tsx`, thêm một test trong `describe('SettingsScreen', ...)`:

```tsx
  it('công tắc "Hiện mèo" mặc định bật và lưu showCat khi bấm', async () => {
    render(
      <AppDataProvider db={db}>
        <SettingsScreen />
      </AppDataProvider>,
    );
    await screen.findByRole('heading', { name: 'Cài đặt' });
    const btn = screen.getByRole('button', { name: /Mèo đang hiện/ });
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(btn);
    await waitFor(async () => {
      expect((await getSettings(db)).showCat).toBe(false);
    });
    expect(screen.getByRole('button', { name: /Mèo đang ẩn/ }).getAttribute('aria-pressed')).toBe('false');
  });
```

> Nếu `Chip` hiện chưa đặt `aria-pressed` theo `selected`, thêm vào `Chip` trong `src/ui/Clay.tsx` thuộc tính `aria-pressed={selected}` (chỉ khi `selected` được truyền). Kiểm tra bằng `grep -n "aria-pressed" src/ui/Clay.tsx` trước.

- [ ] **Step 3: Chạy test để xác nhận thất bại**

Run: `npx vitest run tests/storage/backup.test.ts tests/features/settings.test.tsx`
Expected: FAIL (chưa có `showCat`, nút "Mèo đang hiện" chưa tồn tại).

- [ ] **Step 4: Cài đặt kiểu dữ liệu và mặc định**

`src/domain/types.ts`: trong `SettingsRecord` thêm sau `reducedMotion?`:

```ts
  /** Hiện mèo bên cạnh Shin; thiếu trường này coi như true. */
  showCat?: boolean;
```

Trong `DEFAULT_SETTINGS` thêm `showCat: true,` sau `reducedMotion: false,`.

- [ ] **Step 5: Kiểm tra `showCat` khi khôi phục**

`src/storage/backup.ts`, trong `parseBackup`, ngay trước `return {` cuối hàm thêm:

```ts
  if (isRecord(data.settings) && 'showCat' in data.settings && typeof data.settings.showCat !== 'boolean') {
    throw new BackupError('Cài đặt "Hiện mèo" trong bản sao lưu không hợp lệ');
  }
```

- [ ] **Step 6: `useOptionalAppData`**

Cuối `src/app/AppData.tsx` thêm:

```ts
/** Giống useAppData nhưng trả null khi thiếu provider (dùng cho thành phần trang trí). */
export function useOptionalAppData(): AppData | null {
  return useContext(Ctx);
}
```

- [ ] **Step 7: Công tắc trong Cài đặt**

`src/features/settings/SettingsScreen.tsx`: ngay sau thẻ `</div>` đóng khối "Hiệu ứng chuyển động" (trước `</Card>`), thêm:

```tsx
        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <p className="font-extrabold">Mèo bên cạnh Shin</p>
            <p className="text-xs font-bold text-ink-soft">
              Tắt nếu bạn muốn chỉ thấy Shin.
            </p>
          </div>
          <Chip
            selected={settings.showCat !== false}
            onClick={() => void patch({ showCat: settings.showCat === false })}
          >
            {settings.showCat !== false ? 'Mèo đang hiện' : 'Mèo đang ẩn'}
          </Chip>
        </div>
```

- [ ] **Step 8: Chạy test, typecheck**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/domain/types.ts src/storage/backup.ts src/app/AppData.tsx src/features/settings/SettingsScreen.tsx src/ui/Clay.tsx tests/storage/backup.test.ts tests/features/settings.test.tsx
git commit -m "feat(settings): showCat toggle with backup validation and optional app data hook

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: `Mascot` hiện cặp Shin + mèo

**Files:**
- Modify: `src/ui/Mascot.tsx` (import, hằng số ảnh, component `Mascot`)
- Test: `tests/ui/mascot.test.tsx`

**Interfaces:**
- Consumes: `groupCatUrls`, `pickMascotAsset`, `MascotAssetMap` (Task 2); `useOptionalAppData` (Task 3); `SettingsRecord.showCat` (Task 3).
- Produces: `Mascot` nhận thêm prop tùy chọn `catAssets?: MascotAssetMap` (mặc định ảnh mèo đã đóng gói) và `showCat?: boolean` (mặc định lấy từ cài đặt, không có provider thì `true`). Chữ ký cũ giữ nguyên.

- [ ] **Step 1: Viết test thất bại**

Trong `tests/ui/mascot.test.tsx`, **gộp các import dưới đây vào khối import ở đầu file** (không dán giữa file). `import 'fake-indexeddb/auto';` đặt làm import đầu tiên, trước mọi import dùng `QuizDB`; với `waitFor`, gộp vào import `@testing-library/react` đã có thay vì tạo dòng import trùng.

```tsx
import 'fake-indexeddb/auto';
import { waitFor } from '@testing-library/react';
import { AppDataProvider } from '../../src/app/AppData';
import { QuizDB } from '../../src/storage/db';
import { updateSettings } from '../../src/storage/repo';
```

Rồi thêm vào cuối file:

```tsx
const EMPTY = { greet: [], correct: [], wrong: [], goal: [], sleepy: [] };

describe('Mascot cặp Shin + mèo', () => {
  const shinWrong = { ...EMPTY, wrong: ['/shin/oops.gif'] };
  const catWrong = { ...EMPTY, wrong: ['/cat/sad.gif'] };

  it('hiện Shin và mèo cùng trạng thái, ảnh mèo là trang trí (alt rỗng)', () => {
    const { container } = render(
      <Mascot state="wrong" assets={shinWrong} catAssets={catWrong} rng={() => 0} />,
    );
    const imgs = [...container.querySelectorAll('img')];
    expect(imgs.map((i) => i.getAttribute('src'))).toEqual(['/shin/oops.gif', '/cat/sad.gif']);
    expect(imgs[1]!.getAttribute('alt')).toBe('');
    expect(imgs[1]!.className).toContain('rounded-2xl');
    expect(imgs[1]!.className).toContain('object-contain');
    expect(screen.getAllByRole('img', { name: /Linh vật/ })).toHaveLength(1);
  });

  it('không có ảnh mèo cho trạng thái thì chỉ hiện Shin', () => {
    const { container } = render(
      <Mascot state="wrong" assets={shinWrong} catAssets={EMPTY} rng={() => 0} />,
    );
    expect(container.querySelectorAll('img')).toHaveLength(1);
  });

  it('showCat=false thì ẩn mèo dù có ảnh', () => {
    const { container } = render(
      <Mascot state="wrong" assets={shinWrong} catAssets={catWrong} showCat={false} rng={() => 0} />,
    );
    expect(container.querySelectorAll('img')).toHaveLength(1);
  });

  it('mặc định theo cài đặt showCat trong AppData', async () => {
    const db = new QuizDB('mascot-cat-setting');
    try {
      await updateSettings(db, { showCat: false });
      const { container } = render(
        <AppDataProvider db={db}>
          <Mascot state="wrong" assets={shinWrong} catAssets={catWrong} rng={() => 0} />
        </AppDataProvider>,
      );
      await waitFor(() => expect(container.querySelectorAll('img')).toHaveLength(1));
    } finally {
      await db.delete();
    }
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận thất bại**

Run: `npx vitest run tests/ui/mascot.test.tsx`
Expected: FAIL (prop `catAssets`/`showCat` chưa được hỗ trợ; mèo không hiện).

- [ ] **Step 3: Cài đặt `Mascot`**

`src/ui/Mascot.tsx`:

(a) Sửa import đầu file:

```tsx
import { useMemo } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { cx } from './cx';
import {
  MASCOT_ALT,
  groupCatUrls,
  groupMascotUrls,
  pickMascotAsset,
  pickMascotLine,
  type MascotAssetMap,
  type MascotState,
} from './mascotAssets';
```

(b) Ngay sau dòng `const BUNDLED_ASSETS: MascotAssetMap = groupMascotUrls(RAW_ASSETS);` thêm:

```tsx
const RAW_CAT_ASSETS = import.meta.glob<string>(
  '/assets/cat/*/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
  { eager: true, import: 'default' },
);
const BUNDLED_CAT_ASSETS: MascotAssetMap = groupCatUrls(RAW_CAT_ASSETS);

/** Mèo nhỏ hơn Shin ~50% trên màn hình hẹp (<400px), ~58% từ 400px trở lên. */
const CAT_SIZE_CLASS = {
  sm: 'size-8 min-[400px]:size-10',
  md: 'size-12 min-[400px]:size-14',
  lg: 'size-14 min-[400px]:size-16',
} as const;
```

(c) Thay toàn bộ hàm `Mascot` (từ `export function Mascot(` đến hết file) bằng:

```tsx
export function Mascot({
  state,
  message,
  size = 'md',
  assets = BUNDLED_ASSETS,
  catAssets = BUNDLED_CAT_ASSETS,
  showCat,
  rng = Math.random,
  className,
}: {
  state: MascotState;
  message?: string;
  size?: keyof typeof SIZE_CLASS;
  assets?: MascotAssetMap;
  catAssets?: MascotAssetMap;
  showCat?: boolean;
  rng?: () => number;
  className?: string;
}) {
  const appData = useOptionalAppData();
  // Trong lúc AppData đang tải, settings là DEFAULT_SETTINGS (showCat = true): ẩn mèo
  // để người đã tắt mèo không thấy nó nháy lên rồi biến mất. Không có provider thì mặc định hiện.
  const catEnabled = showCat ?? (appData ? !appData.loading && appData.settings.showCat !== false : true);
  const customSrc = useMemo(() => pickMascotAsset(assets, state, rng), [assets, state, rng]);
  const catSrc = useMemo(
    () => (catEnabled ? pickMascotAsset(catAssets, state, rng) : null),
    [catEnabled, catAssets, state, rng],
  );
  const line = useMemo(() => message ?? pickMascotLine(state, rng), [message, state, rng]);

  return (
    <div className={cx('flex items-center gap-3', className)}>
      <div className="flex shrink-0 items-end">
        <div className={cx(SIZE_CLASS[size], ANIM_BY_STATE[state])}>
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
        {catSrc ? (
          <div className={cx('-ml-2', CAT_SIZE_CLASS[size], ANIM_BY_STATE[state])}>
            <img src={catSrc} alt="" className="size-full rounded-2xl object-contain" />
          </div>
        ) : null}
      </div>
      <div className="clay-inset flex-1 bg-surface-2 px-4 py-2.5 text-sm font-bold text-ink">
        {line}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Chạy test, typecheck, build**

Run: `npm test && npm run typecheck && npm run build`
Expected: PASS sạch (các test linh vật cũ vẫn đạt vì thiếu ảnh mèo thì chỉ hiện Shin).

Lưu ý: vì mèo chỉ hiện sau khi `AppData` tải xong, bất kỳ test nào render `Mascot` trong `AppDataProvider` và mong thấy mèo phải dùng `await findBy…`/`waitFor` thay vì kiểm tra đồng bộ.

Lưu ý: vì mèo chỉ hiện sau khi `AppData` tải xong, bất kỳ test nào render `Mascot` trong `AppDataProvider` và mong thấy mèo phải dùng `await findBy…`/`waitFor` thay vì kiểm tra đồng bộ.

- [ ] **Step 5: Commit**

```bash
git add src/ui/Mascot.tsx tests/ui/mascot.test.tsx
git commit -m "feat(ui): Mascot shows a Shin + cat pair with showCat setting

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Lời chào theo giờ và chuỗi ngày ở Trang chủ

**Files:**
- Modify: `src/ui/mascotAssets.ts` (thêm hằng lời chào và `pickGreetingLine`)
- Modify: `src/features/home/HomeScreen.tsx:~52-60` (câu mặc định)
- Test: `tests/ui/mascot.test.tsx`, `tests/features/welcome-dashboard.test.tsx`

**Interfaces:**
- Consumes: `pickMascotLine`-style `rng: () => number` (đã có).
- Produces: `GREETING_LINES: { morning: readonly string[]; afternoon: readonly string[]; evening: readonly string[]; streak3: readonly string[]; streak7: readonly string[] }` và `pickGreetingLine(now: Date, streak: number, rng?: () => number): string`.

- [ ] **Step 1: Viết test thất bại**

`tests/ui/mascot.test.tsx`: sửa import đầu để thêm `GREETING_LINES, pickGreetingLine`, rồi thêm khối:

```tsx
describe('pickGreetingLine', () => {
  const at = (h: number) => new Date(2026, 11, 11, h, 0, 0);

  it('chọn câu theo khung giờ khi chưa có chuỗi ngày dài', () => {
    expect(GREETING_LINES.morning).toContain(pickGreetingLine(at(8), 0, () => 0));
    expect(GREETING_LINES.afternoon).toContain(pickGreetingLine(at(14), 1, () => 0));
    expect(GREETING_LINES.evening).toContain(pickGreetingLine(at(21), 2, () => 0));
  });

  it('ưu tiên câu theo mốc chuỗi 3 và 7 ngày', () => {
    expect(GREETING_LINES.streak3).toContain(pickGreetingLine(at(8), 3, () => 0));
    expect(GREETING_LINES.streak3).toContain(pickGreetingLine(at(8), 6, () => 0));
    expect(GREETING_LINES.streak7).toContain(pickGreetingLine(at(8), 7, () => 0));
    expect(GREETING_LINES.streak7).toContain(pickGreetingLine(at(20), 30, () => 0));
  });

  it('mọi tập câu đều có 2–3 câu tiếng Việt không rỗng', () => {
    for (const list of Object.values(GREETING_LINES)) {
      expect(list.length).toBeGreaterThanOrEqual(2);
      for (const line of list) expect(line.trim().length).toBeGreaterThan(5);
    }
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận thất bại**

Run: `npx vitest run tests/ui/mascot.test.tsx`
Expected: FAIL ("pickGreetingLine is not a function").

- [ ] **Step 3: Cài đặt**

Cuối `src/ui/mascotAssets.ts` thêm:

```ts
export const GREETING_LINES = {
  morning: [
    'Chào buổi sáng! Khởi động vài câu cho tỉnh táo nào!',
    'Sáng sớm đầu óc sáng nhất, học một chút nha!',
  ],
  afternoon: [
    'Chiều rồi! Ôn vài câu rồi mới được ăn bánh nha!',
    'Giờ này học là hết sảy luôn đó!',
  ],
  evening: [
    'Tối rồi! Chốt vài câu cuối rồi đi ngủ ngon nhé!',
    'Làm thêm chút xíu thôi, mai nhớ bài liền!',
  ],
  streak3: [
    'Đã 3 ngày liền rồi! Đà này mà giữ thì đỉnh lắm!',
    'Chuỗi ngày đang dài ra, đừng để đứt nha!',
  ],
  streak7: [
    'Cả tuần liền luôn! Bạn bền bỉ thật sự đó!',
    'Từ 7 ngày trở lên là chuyên nghiệp rồi nha!',
  ],
} as const;

/** Chọn câu chào: ưu tiên mốc chuỗi ngày (≥7, ≥3), nếu không thì theo khung giờ. */
export function pickGreetingLine(
  now: Date,
  streak: number,
  rng: () => number = Math.random,
): string {
  const hour = now.getHours();
  const pool: readonly string[] =
    streak >= 7
      ? GREETING_LINES.streak7
      : streak >= 3
        ? GREETING_LINES.streak3
        : hour < 11
          ? GREETING_LINES.morning
          : hour < 18
            ? GREETING_LINES.afternoon
            : GREETING_LINES.evening;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx]!;
}
```

- [ ] **Step 4: Dùng ở Trang chủ**

`src/features/home/HomeScreen.tsx`:

(a) Sửa import React và `MascotState`:

```tsx
import { useMemo, useState } from 'react';
...
import { pickGreetingLine, type MascotState } from '../../ui/mascotAssets';
```

(b) **Câu chào phải ổn định giữa các lần render.** `pickGreetingLine` dùng `Math.random()`; nếu gọi thẳng trong thân component, lời thoại sẽ nhảy sang câu khác mỗi khi `HomeScreen` render lại (bấm "Ẩn lời nhắc sao lưu", `refresh()` xong, đổi `today`). Vì vậy dùng `useMemo`, và hook phải đặt **trước** dòng `if (questions.length === 0) return <WelcomeScreen />` (quy tắc hook). Do đó chuyển dòng tính `streak` lên trước dòng return đó (đây là hàm thuần, an toàn):

```tsx
  const { questions, progress, attempts, settings, today } = useAppData();
  const [hideBackupHint, setHideBackupHint] = useState(false);
  const streak = computeEffectiveStreak(settings.lastStudyDate, settings.streak, today);
  const greeting = useMemo(() => pickGreetingLine(new Date(), streak), [streak, today]);

  if (questions.length === 0) return <WelcomeScreen />;
```

và xoá dòng `const streak = ...` cũ (hiện ở khoảng dòng 33). Nếu quy tắc lint `react-hooks/exhaustive-deps` bật và phàn nàn về `today`, thêm chú thích `// today: làm mới câu chào mỗi ngày` thay vì bỏ `today` khỏi deps.

(c) Thay câu cuối của `mascotMessage`:

```tsx
      : due > 0
        ? `Hôm nay có ${due} câu đến hạn ôn — xử lý trước cho nhẹ đầu nào!`
        : greeting;
```

(Dòng `'Đang rất đều tay! Tiếp tục chinh phục thêm câu mới nhé.'` bị thay thế.)

(d) Thêm một test trong `tests/features/welcome-dashboard.test.tsx` kiểm tra tính ổn định: render `HomeScreen` với dữ liệu không có câu đến hạn và chưa đạt mục tiêu, đọc lời thoại trong bong bóng, bấm "Ẩn lời nhắc sao lưu" (hoặc gọi `rerender`), rồi khẳng định lời thoại **không đổi**. Có thể `vi.spyOn(Math, 'random')` trả các giá trị khác nhau ở mỗi lần gọi để làm lỗi hiện rõ nếu câu bị chọn lại.

- [ ] **Step 5: Chạy test, typecheck**

Run: `npm test && npm run typecheck`
Expected: PASS. Nếu `tests/features/welcome-dashboard.test.tsx` đang khóa câu cũ "Đang rất đều tay", đổi kiểm tra sang `GREETING_LINES` (hoặc regex `/Chào buổi|Chiều rồi|Tối rồi|Đã 3 ngày|Cả tuần/`).

- [ ] **Step 6: Commit**

```bash
git add src/ui/mascotAssets.ts src/features/home/HomeScreen.tsx tests/ui/mascot.test.tsx tests/features/welcome-dashboard.test.tsx
git commit -m "feat(home): time-of-day and streak greeting lines for the mascot pair

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Hình trang trí rải trong giao diện (`DecorSticker`, `assets/decor/`, công tắc `showDecor`)

**Files:**
- Create: `src/ui/decorAssets.ts`, `src/ui/DecorSticker.tsx`, `tests/ui/decor.test.tsx`
- Create: `assets/decor/.gitkeep`, `assets/decor/README.md`
- Modify: `.gitignore`, `src/ui/Clay.tsx:4-6` (`Card` thêm `relative`), `src/domain/types.ts`, `src/storage/backup.ts`, `src/features/settings/SettingsScreen.tsx`
- Modify (gắn sticker, tối đa 1 hình/màn): `src/features/home/HomeScreen.tsx:115`, `src/features/stats/StatsScreen.tsx:71`, `src/features/practice/PracticeScreen.tsx:45`, `src/features/flashcard/FlashcardScreen.tsx:45`, `src/features/review/ReviewScreen.tsx:36`, `src/features/settings/SettingsScreen.tsx:172`, `src/features/run/RunSummary.tsx:32`, `src/ui/EmptyState.tsx`
- Test: `tests/storage/backup.test.ts`, `tests/features/settings.test.tsx`

**Interfaces:**
- Consumes: `useOptionalAppData` (Task 3), `SettingsRecord`, `DEFAULT_SETTINGS`, `parseBackup`, `Chip`, `Card`.
- Produces: `pickDecorAsset(urls: readonly string[], rng?: () => number): string | null`; `DecorSticker({ className?, assets?, show?, rng? })`; `SettingsRecord.showDecor?: boolean` (mặc định `true`).

- [ ] **Step 1: Viết test thất bại**

Tạo `tests/ui/decor.test.tsx`:

```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { AppDataProvider } from '../../src/app/AppData';
import { pickDecorAsset } from '../../src/ui/decorAssets';
import { DecorSticker } from '../../src/ui/DecorSticker';
import { QuizDB } from '../../src/storage/db';
import { updateSettings } from '../../src/storage/repo';

describe('pickDecorAsset', () => {
  it('chọn theo rng và trả null khi trống', () => {
    expect(pickDecorAsset(['/a.gif', '/b.gif'], () => 0)).toBe('/a.gif');
    expect(pickDecorAsset(['/a.gif', '/b.gif'], () => 0.99)).toBe('/b.gif');
    expect(pickDecorAsset([], () => 0.5)).toBeNull();
  });
});

describe('DecorSticker', () => {
  it('hiện ảnh trang trí: alt rỗng, aria-hidden, không nhận chạm', () => {
    const { container } = render(<DecorSticker assets={['/d/shiro.gif']} rng={() => 0} />);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('/d/shiro.gif');
    expect(img.getAttribute('alt')).toBe('');
    expect(container.firstElementChild!.getAttribute('aria-hidden')).toBe('true');
    expect(container.firstElementChild!.className).toContain('pointer-events-none');
  });

  it('không hiện gì khi kho ảnh trống hoặc show=false', () => {
    expect(render(<DecorSticker assets={[]} />).container.firstChild).toBeNull();
    expect(render(<DecorSticker assets={['/d/a.gif']} show={false} />).container.firstChild).toBeNull();
  });

  it('theo cài đặt showDecor trong AppData', async () => {
    const db = new QuizDB('decor-setting');
    try {
      await updateSettings(db, { showDecor: false });
      const { container } = render(
        <AppDataProvider db={db}>
          <DecorSticker assets={['/d/a.gif']} rng={() => 0} />
        </AppDataProvider>,
      );
      await waitFor(() => expect(container.querySelector('img')).toBeNull());
    } finally {
      await db.delete();
    }
  });
});
```

Trong `tests/storage/backup.test.ts` thêm vào mảng `bad` (sau mục `showCat là số`):

```ts
    ['settings.showDecor không phải boolean', (b) => (b.settings = { ...(b.settings ?? {}), showDecor: 'no' })],
```

Trong `tests/features/settings.test.tsx` thêm test:

```tsx
  it('công tắc "Hình trang trí" mặc định bật và lưu showDecor khi bấm', async () => {
    render(
      <AppDataProvider db={db}>
        <SettingsScreen />
      </AppDataProvider>,
    );
    await screen.findByRole('heading', { name: 'Cài đặt' });
    const btn = screen.getByRole('button', { name: /Trang trí đang hiện/ });
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(btn);
    await waitFor(async () => {
      expect((await getSettings(db)).showDecor).toBe(false);
    });
    expect(await screen.findByRole('button', { name: /Trang trí đang ẩn/ })).toBeTruthy();
  });
```

- [ ] **Step 2: Chạy test để xác nhận thất bại**

Run: `npx vitest run tests/ui/decor.test.tsx tests/storage/backup.test.ts tests/features/settings.test.tsx`
Expected: FAIL (module chưa tồn tại, chưa có `showDecor`).

- [ ] **Step 3: Cài đặt kho ảnh**

Tạo `src/ui/decorAssets.ts`:

```ts
export function pickDecorAsset(
  urls: readonly string[],
  rng: () => number = Math.random,
): string | null {
  if (urls.length === 0) return null;
  const idx = Math.min(urls.length - 1, Math.max(0, Math.floor(rng() * urls.length)));
  return urls[idx] ?? null;
}
```

Tạo `src/ui/DecorSticker.tsx`:

```tsx
import { useMemo } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { cx } from './cx';
import { pickDecorAsset } from './decorAssets';

const RAW_DECOR = import.meta.glob<string>(
  '/assets/decor/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
  { eager: true, import: 'default' },
);
const BUNDLED_DECOR: string[] = Object.values(RAW_DECOR).sort();

/** Hình trang trí nhỏ, nghiêng nhẹ, đặt trong phần tử cha có `relative` (ví dụ Card). */
export function DecorSticker({
  className,
  assets = BUNDLED_DECOR,
  show,
  rng = Math.random,
}: {
  className?: string;
  assets?: readonly string[];
  show?: boolean;
  rng?: () => number;
}) {
  const appData = useOptionalAppData();
  const enabled = show ?? appData?.settings.showDecor !== false;
  const src = useMemo(() => (enabled ? pickDecorAsset(assets, rng) : null), [enabled, assets, rng]);
  if (!src) return null;
  return (
    <div
      aria-hidden="true"
      className={cx(
        'anim-pop pointer-events-none absolute -top-5 right-3 size-12 -rotate-6 select-none min-[400px]:size-14',
        className,
      )}
    >
      <img src={src} alt="" className="size-full rounded-2xl object-contain" />
    </div>
  );
}
```

> `rng` mặc định là `Math.random` ổn định nên `useMemo` chỉ chọn lại khi kho ảnh/`enabled` đổi.

- [ ] **Step 4: Thư mục, `.gitignore`, `Card`**

Tạo `assets/decor/.gitkeep` (rỗng) và `assets/decor/README.md`:

```markdown
# Hình trang trí rải trong giao diện

Thả bất kỳ ảnh/GIF nào (`PNG`, `WebP`, `GIF`, `SVG`) nền trong suốt vào thư mục này — Shin, Bạch Tuyết, mèo, các bạn trong phim… Không cần chia theo trạng thái. Mỗi lần hiện, ứng dụng chọn ngẫu nhiên một ảnh. Ảnh nhỏ gọn (dưới ~2 MB, tối đa 8 MB để dùng được ngoại tuyến), hình vuông hoặc gần vuông. Ảnh cá nhân không bị đưa vào git (xem `.gitignore`). Tắt trong Cài đặt bằng "Hình trang trí".
```

Thêm vào cuối `.gitignore`:

```
assets/decor/*.png
assets/decor/*.webp
assets/decor/*.gif
assets/decor/*.svg
```

`src/ui/Clay.tsx` dòng 5: đổi `'clay bg-surface p-5'` thành `'clay relative bg-surface p-5'`.

- [ ] **Step 5: Cài đặt `showDecor`**

`src/domain/types.ts`: thêm sau `showCat?: boolean;`:

```ts
  /** Hiện hình trang trí rải trong giao diện; thiếu trường này coi như true. */
  showDecor?: boolean;
```

và `showDecor: true,` vào `DEFAULT_SETTINGS` (sau `showCat: true,`).

`src/storage/backup.ts`: ngay dưới khối kiểm tra `showCat` thêm:

```ts
  if (isRecord(data.settings) && 'showDecor' in data.settings && typeof data.settings.showDecor !== 'boolean') {
    throw new BackupError('Cài đặt "Hình trang trí" trong bản sao lưu không hợp lệ');
  }
```

`src/features/settings/SettingsScreen.tsx`: ngay sau khối "Mèo bên cạnh Shin" thêm:

```tsx
        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <p className="font-extrabold">Hình trang trí</p>
            <p className="text-xs font-bold text-ink-soft">
              Nhân vật nhỏ rải trong giao diện cho vui mắt.
            </p>
          </div>
          <Chip
            selected={settings.showDecor !== false}
            onClick={() => void patch({ showDecor: settings.showDecor === false })}
          >
            {settings.showDecor !== false ? 'Trang trí đang hiện' : 'Trang trí đang ẩn'}
          </Chip>
        </div>
```

- [ ] **Step 6: Gắn sticker (mỗi màn tối đa 1 hình, là con đầu tiên của Card)**

Thêm `import { DecorSticker } from '../../ui/DecorSticker';` (hoặc `'./DecorSticker'` trong `src/ui`) và chèn `<DecorSticker />` làm phần tử con **đầu tiên** của các Card sau:
- `HomeScreen.tsx:115` — Card đầu (thẻ Hôm nay), `<DecorSticker />`.
- `StatsScreen.tsx:71` — Card "Tỉ lệ đúng theo thời gian".
- `PracticeScreen.tsx:45` — Card cấu hình luyện tập.
- `FlashcardScreen.tsx:45` — Card cấu hình flashcard.
- `ReviewScreen.tsx:36` — Card số câu đến hạn.
- `SettingsScreen.tsx:172` — Card "Hiển thị & Trợ năng".
- `RunSummary.tsx:32` — Card kết quả.
- `src/ui/EmptyState.tsx` — trong `<Card ...>` đầu tiên.

Thư viện (`LibraryScreen`) không có Card đầu trang nên không gắn.

- [ ] **Step 7: Chạy test, typecheck, build**

Run: `npm test && npm run typecheck && npm run build`
Expected: PASS sạch. Nếu `tests/ui/clay.test.tsx` đang khóa `className` của `Card`, cập nhật cho có `relative`.

- [ ] **Step 8: Commit**

```bash
git add src tests assets/decor .gitignore
git commit -m "feat(ui): decorative DecorSticker pool with showDecor setting placed on main screens

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Ảnh mèo/trang trí, trợ năng và kiểm tra cuối

**Files:**
- Modify: `tests/a11y/screens.test.tsx` (thêm axe cho `Mascot` có mèo)
- Thêm (không commit): ảnh trong `assets/cat/<trạng thái>/`

**Interfaces:**
- Consumes: `Mascot` với `catAssets` (Task 4), mọi màn hình hiện có.
- Produces: không API mới.

- [ ] **Step 1: Thêm test axe cho cặp linh vật**

Trong `tests/a11y/screens.test.tsx`, thêm import `Mascot`:

```tsx
import { Mascot } from '../../src/ui/Mascot';
```

và thêm vào `describe('axe: không có vi phạm trợ năng')`:

```tsx
  it('linh vật cặp Shin + mèo (mèo là ảnh trang trí)', async () => {
    const empty = { greet: [], correct: [], wrong: [], goal: [], sleepy: [] };
    const { container } = render(
      <Mascot
        state="goal"
        assets={{ ...empty, goal: ['/shin/clap.gif'] }}
        catAssets={{ ...empty, goal: ['/cat/yay.gif'] }}
        rng={() => 0}
      />,
    );
    expect(await violations(container)).toEqual([]);
  });
```

Run: `npx vitest run tests/a11y/screens.test.tsx` → Expected: PASS (nếu axe báo vi phạm, sửa trong `Mascot.tsx`, không tắt luật).

- [ ] **Step 2: Chạy toàn bộ kiểm tra**

Run: `npm test && npm run typecheck && npm run build`
Expected: PASS sạch; ghi số file/số test và dung lượng precache.

- [ ] **Step 3: Commit test**

```bash
git add tests/a11y/screens.test.tsx
git commit -m "test(a11y): axe coverage for the Shin + cat mascot pair

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 4 (người điều phối, cần người dùng xác nhận trước khi tải): ảnh mèo và ảnh trang trí**

Hỏi người dùng xác nhận trước khi tải (nguồn, tên file, dung lượng). Sau khi được đồng ý, tải từ GIPHY (`media.giphy.com/media/<id>/giphy.gif`) vào thư mục tạm, xem từng ảnh, loại ảnh có logo/watermark hoặc nặng hơn 2 MB, rồi đặt tên ngắn không dấu:
- Mèo (15 ứng viên đã kiểm tra dung lượng bằng `HEAD`): vào `assets/cat/<greet|correct|wrong|goal|sleepy>/`, ~3 ảnh mỗi trạng thái.
- Trang trí (nhân vật trong Shin và mèo): vào `assets/decor/`, gồm Bạch Tuyết (`key9OQxTnQAh257OT8`), Misae giận (`lmvDxmcGCgqUJCO64J`), Nene giận (`YO5IbjjlS3GFLBs03P`), Hiroshi xin lỗi (`Uv7jgxwTFaTGWlaQcR`), Action Kamen (`Yrqlws6xI0HgAENKwe`), Shin yêu (`Yqca8Va3MMmx2e5EYb`, `WUx7865lOue11lSGAO`) cùng vài ảnh Shin/mèo đã có.
Không tạo ảnh giả; thiếu ảnh nào thì báo. Chạy `git status` xác nhận ảnh không xuất hiện (đã bị `.gitignore`).

- [ ] **Step 5 (người điều phối): kiểm tra thủ công 390×844, sáng và tối**

Chạy `npx vite --port 5198 --strictPort`, kiểm tra trong khung 390×844 (iframe cùng origin nếu không thu được cửa sổ): Welcome/Home hiện cặp Shin + mèo; Luyện tập đúng/sai (cặp đổi trạng thái, nút "Câu tiếp" vẫn trong màn hình, không tràn ngang); Tổng kết; Cài đặt tắt "Mèo đang hiện" thì mèo biến mất; ảnh không bị cắt/vỡ; màu pastel đúng ở cả hai chế độ. Dừng đúng PID server sau khi xong.

- [ ] **Step 6 (người điều phối): review cuối nhánh và hoàn tất**

Gói diff `master..HEAD` cho reviewer độc lập; sửa Critical/Important trong một đợt; chạy lại `npm test`, `npm run typecheck`, `npm run build`; dùng `superpowers:finishing-a-development-branch` để hỏi hướng gộp.

---

## Tự rà soát độ phủ so với spec

| Yêu cầu trong spec | Task |
|---|---|
| 3.1 Token pastel sáng/tối, tên token giữ nguyên, tương phản ≥ 4.5:1, cập nhật `contrast.test.ts` | Task 1 |
| 3.2 `assets/cat/<5 trạng thái>`, tái dùng bộ nạp, `.gitignore`, README, precache 8 MB | Task 2 (precache giữ nguyên cấu hình cũ) |
| 3.3 `Mascot` cặp, `catAssets`/`showCat`, mèo nhỏ hơn và thu nhỏ trên màn hẹp, `alt=""`, bong bóng chung, tôn trọng giảm chuyển động | Task 4 (hoạt ảnh dùng `ANIM_BY_STATE` có sẵn đã tôn trọng `reduce-motion`) |
| 3.4 `showCat` (kiểu, mặc định, gộp bản ghi cũ), kiểm tra khi khôi phục, công tắc | Task 3 |
| 3.5 Lời thoại theo giờ và chuỗi ngày, hàm nhận `now`/`streak` | Task 5 |
| 4 Các màn hình dùng cặp | Task 4 (mọi nơi gọi `Mascot` tự hưởng), Task 5 (Trang chủ) |
| 3.6 Hình trang trí `assets/decor/`, `DecorSticker`, `showDecor`, mức vừa (tối đa 1 hình/màn) | Task 6 |
| 5 Ảnh mèo/Shin/nhân vật phụ từ GIPHY, xác nhận người dùng | Task 7 Step 4 |
| 6 Kiểm thử: đơn vị, component, axe, tương phản, thủ công | Task 1–7 |

**Lưu ý lệch spec:** Thư viện không có Card đầu trang nên không gắn sticker (các màn còn lại có). Welcome giữ nguyên lời chào riêng của màn hình (không đổi theo giờ); lời chào theo giờ/chuỗi ngày áp dụng ở Trang chủ khi không có câu đến hạn.
