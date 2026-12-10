# Quiz Study App — Kế hoạch 1/3: Nền tảng + Logic lõi + Nhập đề + Lưu trữ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng dự án React + Vite + TypeScript và hoàn thiện toàn bộ phần không có giao diện: logic chấm điểm, lặp lại ngắt quãng, bộ phân tích đề LMS, lưu trữ IndexedDB và sao lưu/khôi phục, tất cả có test.

**Architecture:** Logic thuần nằm trong `src/domain` (không phụ thuộc giao diện/DB). `src/importer` biến văn bản LMS thành câu hỏi. `src/storage` bọc Dexie (IndexedDB) và gọi `domain`. Giao diện (kế hoạch 2–3) chỉ gọi các hàm này.

**Tech Stack:** React 19, Vite, TypeScript (strict), Tailwind CSS v4, Dexie, Vitest, fake-indexeddb.

**Roadmap (3 kế hoạch):**
1. **Kế hoạch 1 (file này):** nền tảng, `domain`, `importer`, `storage`, backup.
2. **Kế hoạch 2:** design tokens claymorphism (chọn bằng `ui-ux-pro-max`), khung app + điều hướng, màn hình Nhập đề, Thư viện, Luyện tập, Thi thử, Ôn tập, Flashcard.
3. **Kế hoạch 3:** Trang chủ, Welcome (catalog, demo tiến độ, thành tích, lời nhắn), Thống kê, linh vật (nhiều ảnh mỗi trạng thái), Cài đặt, PWA/offline, kiểm thử trên điện thoại.

## Global Constraints

- Một người dùng, một môn; dữ liệu chỉ lưu trên trình duyệt (IndexedDB) + sao lưu file JSON.
- 4 dạng câu hỏi: `single`, `multiple`, `truefalse`, `fill`.
- Leitner 5 hộp, khoảng ôn 1, 3, 7, 14, 30 ngày; "Đã thuộc" = hộp 4 trở lên; hộp 0 = chưa học.
- Câu nhiều đáp án: đúng khi chọn đủ và chỉ chọn đáp án đúng, không chấm từng phần.
- Điền khuyết: chuẩn hoá bỏ hoa/thường, dấu cách thừa, dấu câu rồi so với đáp án chuẩn và đáp án thay thế.
- File sao lưu có `format: "quiz-study-backup"` và `version` (hiện là 1). File lỗi/sai phiên bản không được ghi đè dữ liệu hiện có.
- Ngày lưu dạng chuỗi `YYYY-MM-DD` theo giờ địa phương.
- TypeScript `strict`; mỗi task kết thúc bằng một commit.

## Cấu trúc file

| File | Trách nhiệm |
|---|---|
| `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore` | Cấu hình dự án |
| `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/vite-env.d.ts` | Khung React tối thiểu |
| `src/domain/types.ts` | Mọi kiểu dữ liệu dùng chung |
| `src/domain/normalize.ts` | Chuẩn hoá văn bản, dấu vân tay câu hỏi |
| `src/domain/grading.ts` | Chấm điểm 4 dạng câu, tính thiếu/thừa |
| `src/domain/dates.ts` | `todayString`, `addDays` |
| `src/domain/leitner.ts` | Lịch Leitner, trạng thái học |
| `src/domain/progress.ts` | Tiến độ ban đầu, cập nhật sau mỗi câu, chuỗi ngày học |
| `src/importer/lmsParser.ts` | Văn bản LMS → `ParsedQuestion[]` |
| `src/importer/plan.ts` | `ParsedQuestion[]` → kế hoạch nhập (thêm / trùng / lỗi) |
| `src/storage/db.ts` | Lớp Dexie `QuizDB` |
| `src/storage/repo.ts` | Truy vấn và ghi dữ liệu |
| `src/storage/backup.ts` | Xuất/kiểm tra/khôi phục sao lưu |
| `tests/**` | Test tương ứng từng file trên, `tests/fixtures/lms.ts` chứa mẫu đề |

---

### Task 1: Khởi tạo dự án

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`
- Create: `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/vite-env.d.ts`

**Interfaces:**
- Produces: các lệnh `npm run dev | build | test | typecheck` dùng ở mọi task sau.

- [ ] **Step 1: Tạo `package.json` (chưa có dependency)**

```json
{
  "name": "quiz-study",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

- [ ] **Step 2: Cài dependency**

Run:
```bash
cd /d/learning
npm install react react-dom dexie
npm install -D vite @vitejs/plugin-react typescript vitest @types/react @types/react-dom tailwindcss @tailwindcss/vite fake-indexeddb
```
Expected: kết thúc không lỗi, có thư mục `node_modules` và file `package-lock.json`.

- [ ] **Step 3: Tạo `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noEmit": true
  },
  "include": ["src", "tests"]
}
```

- [ ] **Step 4: Tạo `vite.config.ts`**

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    passWithNoTests: true,
  },
});
```

- [ ] **Step 5: Tạo `index.html`, `.gitignore` và các file `src`**

`index.html`:
```html
<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Ôn luyện trắc nghiệm</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`.gitignore`:
```
node_modules
dist
*.local
```

`src/vite-env.d.ts`:
```ts
/// <reference types="vite/client" />
```

`src/index.css`:
```css
@import "tailwindcss";
```

`src/main.tsx`:
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

`src/App.tsx`:
```tsx
export default function App() {
  return <h1 className="p-4 text-2xl font-bold">Ôn luyện trắc nghiệm</h1>;
}
```

- [ ] **Step 6: Kiểm tra build và test runner**

Run: `npm run typecheck && npm run build && npm test`
Expected: typecheck không lỗi, build tạo `dist/`, vitest báo "No test files found" nhưng thoát mã 0 (do `passWithNoTests`).

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts index.html .gitignore src
git commit -m "chore: scaffold Vite + React + TS + Tailwind + Vitest

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Kiểu dữ liệu và chuẩn hoá văn bản

**Files:**
- Create: `src/domain/types.ts`, `src/domain/normalize.ts`
- Test: `tests/domain/normalize.test.ts`

**Interfaces:**
- Produces (types.ts): `QuestionType`, `Choice`, `Question`, `UserAnswer`, `PreviousResult`, `ImportItem`, `ProgressRecord`, `AttemptItem`, `AttemptRecord`, `SettingsRecord`, `DEFAULT_SETTINGS`.
- Produces (normalize.ts): `normalizeLoose(s: string): string`, `questionFingerprint(text: string, choiceTexts: string[]): string`.

- [ ] **Step 1: Viết test thất bại**

`tests/domain/normalize.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { normalizeLoose, questionFingerprint } from '../../src/domain/normalize';

describe('normalizeLoose', () => {
  it('bỏ dấu câu cuối và đưa về chữ thường', () => {
    expect(normalizeLoose('Lưu thông.')).toBe('lưu thông');
  });
  it('gộp khoảng trắng và khoảng trắng không ngắt', () => {
    expect(normalizeLoose('Học   thuyết giá trị')).toBe('học thuyết giá trị');
  });
  it('coi dạng dựng sẵn và dạng tổ hợp của dấu tiếng Việt là một', () => {
    expect(normalizeLoose('é')).toBe(normalizeLoose('é'));
  });
  it('thay dấu câu giữa chuỗi bằng khoảng trắng', () => {
    expect(normalizeLoose('Mác – Lênin, C.Mác')).toBe('mác lênin c mác');
  });
  it('giữ nguyên chữ số', () => {
    expect(normalizeLoose('1615.')).toBe('1615');
  });
});

describe('questionFingerprint', () => {
  it('giống nhau khi chỉ khác hoa/thường và dấu câu', () => {
    const a = questionFingerprint('Quy luật kinh tế là:', ['Một.', 'Hai']);
    const b = questionFingerprint('quy luật kinh tế là', ['hai', 'Một']);
    expect(a).toBe(b);
  });
  it('khác nhau khi lựa chọn khác', () => {
    const a = questionFingerprint('Câu A?', ['x', 'y']);
    const b = questionFingerprint('Câu A?', ['x', 'z']);
    expect(a).not.toBe(b);
  });
});
```

- [ ] **Step 2: Chạy test, xác nhận thất bại**

Run: `npx vitest run tests/domain/normalize.test.ts`
Expected: FAIL (không tìm thấy module `normalize`).

- [ ] **Step 3: Viết `src/domain/types.ts`**

```ts
export type QuestionType = 'single' | 'multiple' | 'truefalse' | 'fill';

export interface Choice {
  id: string;
  text: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  text: string;
  /** Rỗng với câu điền khuyết. */
  choices: Choice[];
  /** id các lựa chọn đúng (câu chọn đáp án). */
  correctIds: string[];
  /** Các đáp án chấp nhận được (câu điền khuyết). */
  acceptedAnswers: string[];
  explanation: string;
  group?: string;
  image?: string;
  fingerprint: string;
}

/** Mảng id lựa chọn (câu chọn đáp án) hoặc chuỗi người dùng gõ (điền khuyết). */
export type UserAnswer = string[] | string;

export type PreviousResult = 'correct' | 'wrong' | null;

export interface ImportItem {
  question: Question;
  previousResult: PreviousResult;
}

export interface ProgressRecord {
  questionId: string;
  correct: number;
  wrong: number;
  /** Số lần đúng liên tiếp. */
  streak: number;
  /** 0 = chưa học, 1..5 = hộp Leitner. */
  box: number;
  /** YYYY-MM-DD, null nếu chưa lên lịch. */
  dueDate: string | null;
  flagged: boolean;
  note: string;
  /** Thời gian trả lời trung bình (ms). */
  avgMs: number;
  /** Số lần đã trả lời trong app. */
  answered: number;
  lastAnswerAt: number | null;
}

export interface AttemptItem {
  questionId: string;
  answer: UserAnswer;
  correct: boolean;
  ms: number;
}

export interface AttemptRecord {
  id: string;
  mode: 'practice' | 'exam' | 'review' | 'flashcard';
  startedAt: number;
  finishedAt: number | null;
  durationMs: number;
  score: number;
  total: number;
  items: AttemptItem[];
  inProgress: boolean;
}

export interface SettingsRecord {
  key: 'main';
  theme: 'light' | 'dark' | 'system';
  fontScale: number;
  dailyGoal: number;
  newPerDay: number;
  streak: number;
  lastStudyDate: string | null;
  lastBackupAt: number | null;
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
};
```

- [ ] **Step 4: Viết `src/domain/normalize.ts`**

```ts
/** Chuẩn hoá để so sánh: NFC, chữ thường, bỏ dấu câu, gộp khoảng trắng. */
export function normalizeLoose(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Khoá nhận diện câu hỏi trùng: nội dung + tập lựa chọn (không phụ thuộc thứ tự). */
export function questionFingerprint(text: string, choiceTexts: string[]): string {
  const choices = choiceTexts.map(normalizeLoose).sort().join('|');
  return `${normalizeLoose(text)}||${choices}`;
}
```

- [ ] **Step 5: Chạy test, xác nhận đạt**

Run: `npx vitest run tests/domain/normalize.test.ts`
Expected: PASS (7 test).

- [ ] **Step 6: Commit**

```bash
git add src/domain tests/domain
git commit -m "feat(domain): add shared types and text normalization

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Chấm điểm

**Files:**
- Create: `src/domain/grading.ts`
- Test: `tests/domain/grading.test.ts`

**Interfaces:**
- Consumes: `Question`, `UserAnswer` (types.ts), `normalizeLoose` (normalize.ts).
- Produces: `gradeQuestion(q: Question, answer: UserAnswer): boolean`, `diffChoices(q: Question, answer: string[]): { missing: string[]; extra: string[] }`.

- [ ] **Step 1: Viết test thất bại**

`tests/domain/grading.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { diffChoices, gradeQuestion } from '../../src/domain/grading';
import type { Question } from '../../src/domain/types';

function makeQ(partial: Partial<Question>): Question {
  return {
    id: 'q1',
    type: 'single',
    text: 'Câu hỏi?',
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
      { id: 'c', text: 'C' },
    ],
    correctIds: ['b'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: 'fp',
    ...partial,
  };
}

describe('gradeQuestion - một đáp án', () => {
  it('đúng khi chọn đúng lựa chọn', () => {
    expect(gradeQuestion(makeQ({}), ['b'])).toBe(true);
  });
  it('sai khi chọn lựa chọn khác', () => {
    expect(gradeQuestion(makeQ({}), ['a'])).toBe(false);
  });
  it('sai khi không chọn gì', () => {
    expect(gradeQuestion(makeQ({}), [])).toBe(false);
  });
});

describe('gradeQuestion - nhiều đáp án', () => {
  const q = makeQ({ type: 'multiple', correctIds: ['a', 'c'] });
  it('đúng khi chọn đủ, bất kể thứ tự', () => {
    expect(gradeQuestion(q, ['c', 'a'])).toBe(true);
  });
  it('sai khi chọn thiếu', () => {
    expect(gradeQuestion(q, ['a'])).toBe(false);
  });
  it('sai khi chọn thừa', () => {
    expect(gradeQuestion(q, ['a', 'b', 'c'])).toBe(false);
  });
});

describe('gradeQuestion - đúng/sai', () => {
  it('chấm như câu một đáp án', () => {
    const q = makeQ({
      type: 'truefalse',
      choices: [
        { id: 'a', text: 'Đúng' },
        { id: 'b', text: 'Sai' },
      ],
      correctIds: ['a'],
    });
    expect(gradeQuestion(q, ['a'])).toBe(true);
    expect(gradeQuestion(q, ['b'])).toBe(false);
  });
});

describe('gradeQuestion - điền khuyết', () => {
  const q = makeQ({
    type: 'fill',
    choices: [],
    correctIds: [],
    acceptedAnswers: ['Giá trị thặng dư', 'GTTD'],
  });
  it('bỏ qua hoa/thường, dấu cách thừa và dấu câu', () => {
    expect(gradeQuestion(q, '  giá  trị thặng dư. ')).toBe(true);
  });
  it('chấp nhận đáp án thay thế', () => {
    expect(gradeQuestion(q, 'gttd')).toBe(true);
  });
  it('sai khi khác nội dung hoặc để trống', () => {
    expect(gradeQuestion(q, 'giá trị')).toBe(false);
    expect(gradeQuestion(q, '   ')).toBe(false);
  });
  it('sai khi truyền mảng cho câu điền khuyết', () => {
    expect(gradeQuestion(q, ['a'])).toBe(false);
  });
});

describe('diffChoices', () => {
  it('chỉ ra lựa chọn thiếu và thừa', () => {
    const q = makeQ({ type: 'multiple', correctIds: ['a', 'c'] });
    expect(diffChoices(q, ['a', 'b'])).toEqual({ missing: ['c'], extra: ['b'] });
  });
});
```

- [ ] **Step 2: Chạy test, xác nhận thất bại**

Run: `npx vitest run tests/domain/grading.test.ts`
Expected: FAIL (không tìm thấy module `grading`).

- [ ] **Step 3: Viết `src/domain/grading.ts`**

```ts
import { normalizeLoose } from './normalize';
import type { Question, UserAnswer } from './types';

export function gradeQuestion(q: Question, answer: UserAnswer): boolean {
  if (q.type === 'fill') {
    if (typeof answer !== 'string') return false;
    const given = normalizeLoose(answer);
    if (given === '') return false;
    return q.acceptedAnswers.some((a) => normalizeLoose(a) === given);
  }
  if (typeof answer === 'string') return false;
  const chosen = new Set(answer);
  const correct = new Set(q.correctIds);
  if (chosen.size !== correct.size) return false;
  for (const id of correct) {
    if (!chosen.has(id)) return false;
  }
  return true;
}

export function diffChoices(
  q: Question,
  answer: string[],
): { missing: string[]; extra: string[] } {
  const chosen = new Set(answer);
  const correct = new Set(q.correctIds);
  return {
    missing: q.correctIds.filter((id) => !chosen.has(id)),
    extra: answer.filter((id) => !correct.has(id)),
  };
}
```

- [ ] **Step 4: Chạy test, xác nhận đạt**

Run: `npx vitest run tests/domain/grading.test.ts`
Expected: PASS (12 test).

- [ ] **Step 5: Commit**

```bash
git add src/domain/grading.ts tests/domain/grading.test.ts
git commit -m "feat(domain): add question grading for all four types

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Ngày, Leitner và tiến độ

**Files:**
- Create: `src/domain/dates.ts`, `src/domain/leitner.ts`, `src/domain/progress.ts`
- Test: `tests/domain/leitner.test.ts`, `tests/domain/progress.test.ts`

**Interfaces:**
- Consumes: `ProgressRecord`, `PreviousResult` (types.ts).
- Produces (dates.ts): `addDays(date: string, n: number): string`, `todayString(now?: Date): string`.
- Produces (leitner.ts): `INTERVAL_DAYS`, `MAX_BOX`, `MASTERED_BOX`, `Schedule`, `FlashcardRating`, `nextAfterAnswer(box, correct, today): Schedule`, `nextAfterFlashcard(box, rating, today): Schedule`, `statusOf(box): 'new' | 'learning' | 'mastered'`, `isDue(dueDate, today): boolean`.
- Produces (progress.ts): `initialProgress(questionId, previous, today): ProgressRecord`, `applyAnswer(p, correct, ms, today, now): ProgressRecord`, `applyFlashcard(p, rating, today, now): ProgressRecord`, `nextStreak(lastDate, streak, today): number`.

- [ ] **Step 1: Viết test thất bại cho Leitner và ngày**

`tests/domain/leitner.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { addDays, todayString } from '../../src/domain/dates';
import {
  INTERVAL_DAYS,
  isDue,
  nextAfterAnswer,
  nextAfterFlashcard,
  statusOf,
} from '../../src/domain/leitner';

describe('dates', () => {
  it('addDays cộng ngày qua ranh giới tháng và năm', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('todayString định dạng YYYY-MM-DD theo giờ địa phương', () => {
    expect(todayString(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

describe('nextAfterAnswer', () => {
  it('trả lời đúng thì lên một hộp và đặt lịch theo khoảng ôn', () => {
    expect(nextAfterAnswer(1, true, '2026-12-10')).toEqual({ box: 2, dueDate: '2026-12-13' });
  });
  it('câu mới (hộp 0) trả lời đúng vào hộp 1', () => {
    expect(nextAfterAnswer(0, true, '2026-12-10')).toEqual({ box: 1, dueDate: '2026-12-11' });
  });
  it('không vượt quá hộp 5', () => {
    expect(nextAfterAnswer(5, true, '2026-12-10')).toEqual({ box: 5, dueDate: '2027-01-09' });
  });
  it('trả lời sai thì về hộp 1', () => {
    expect(nextAfterAnswer(4, false, '2026-12-10')).toEqual({ box: 1, dueDate: '2026-12-11' });
  });
  it('khoảng ôn đúng như đặc tả', () => {
    expect([...INTERVAL_DAYS]).toEqual([1, 3, 7, 14, 30]);
  });
});

describe('nextAfterFlashcard', () => {
  it('Nhớ lên một hộp', () => {
    expect(nextAfterFlashcard(2, 'remember', '2026-12-10').box).toBe(3);
  });
  it('Mơ hồ giữ nguyên hộp (tối thiểu hộp 1)', () => {
    expect(nextAfterFlashcard(3, 'vague', '2026-12-10').box).toBe(3);
    expect(nextAfterFlashcard(0, 'vague', '2026-12-10').box).toBe(1);
  });
  it('Quên về hộp 1', () => {
    expect(nextAfterFlashcard(4, 'forget', '2026-12-10').box).toBe(1);
  });
});

describe('statusOf và isDue', () => {
  it('phân loại theo hộp', () => {
    expect(statusOf(0)).toBe('new');
    expect(statusOf(3)).toBe('learning');
    expect(statusOf(4)).toBe('mastered');
    expect(statusOf(5)).toBe('mastered');
  });
  it('isDue so sánh ngày, null thì không đến hạn', () => {
    expect(isDue('2026-12-10', '2026-12-10')).toBe(true);
    expect(isDue('2026-12-11', '2026-12-10')).toBe(false);
    expect(isDue(null, '2026-12-10')).toBe(false);
  });
});
```

- [ ] **Step 2: Chạy test, xác nhận thất bại**

Run: `npx vitest run tests/domain/leitner.test.ts`
Expected: FAIL (không tìm thấy module `dates`/`leitner`).

- [ ] **Step 3: Viết `src/domain/dates.ts` và `src/domain/leitner.ts`**

`src/domain/dates.ts`:
```ts
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function todayString(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
```

`src/domain/leitner.ts`:
```ts
import { addDays } from './dates';

export const INTERVAL_DAYS = [1, 3, 7, 14, 30] as const;
export const MAX_BOX = 5;
export const MASTERED_BOX = 4;

export interface Schedule {
  box: number;
  dueDate: string;
}

export type FlashcardRating = 'remember' | 'vague' | 'forget';

function schedule(box: number, today: string): Schedule {
  return { box, dueDate: addDays(today, INTERVAL_DAYS[box - 1]) };
}

export function nextAfterAnswer(box: number, correct: boolean, today: string): Schedule {
  return schedule(correct ? Math.min(MAX_BOX, box + 1) : 1, today);
}

export function nextAfterFlashcard(
  box: number,
  rating: FlashcardRating,
  today: string,
): Schedule {
  if (rating === 'forget') return schedule(1, today);
  if (rating === 'remember') return schedule(Math.min(MAX_BOX, box + 1), today);
  return schedule(Math.max(1, box), today);
}

export function statusOf(box: number): 'new' | 'learning' | 'mastered' {
  if (box <= 0) return 'new';
  return box >= MASTERED_BOX ? 'mastered' : 'learning';
}

export function isDue(dueDate: string | null, today: string): boolean {
  return dueDate !== null && dueDate <= today;
}
```

- [ ] **Step 4: Chạy test Leitner, xác nhận đạt**

Run: `npx vitest run tests/domain/leitner.test.ts`
Expected: PASS (13 test).

- [ ] **Step 5: Viết test thất bại cho tiến độ**

`tests/domain/progress.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import {
  applyAnswer,
  applyFlashcard,
  initialProgress,
  nextStreak,
} from '../../src/domain/progress';

const TODAY = '2026-12-10';

describe('initialProgress', () => {
  it('câu sai ở lần làm trước vào hộp 1 và đến hạn ngay', () => {
    const p = initialProgress('q1', 'wrong', TODAY);
    expect(p).toMatchObject({ box: 1, dueDate: TODAY, wrong: 1, correct: 0, streak: 0 });
  });
  it('câu đúng ở lần làm trước vào hộp 1 và ôn lại sau 1 ngày', () => {
    const p = initialProgress('q1', 'correct', TODAY);
    expect(p).toMatchObject({ box: 1, dueDate: '2026-12-11', correct: 1, streak: 1 });
  });
  it('câu chưa có lịch sử là câu mới', () => {
    const p = initialProgress('q1', null, TODAY);
    expect(p).toMatchObject({ box: 0, dueDate: null, answered: 0, flagged: false, note: '' });
  });
});

describe('applyAnswer', () => {
  it('đúng: tăng đếm, tăng chuỗi, lên hộp, cập nhật thời gian trung bình', () => {
    const p0 = initialProgress('q1', null, TODAY);
    const p1 = applyAnswer(p0, true, 4000, TODAY, 111);
    expect(p1).toMatchObject({
      correct: 1,
      wrong: 0,
      streak: 1,
      box: 1,
      dueDate: '2026-12-11',
      answered: 1,
      avgMs: 4000,
      lastAnswerAt: 111,
    });
    const p2 = applyAnswer(p1, true, 2000, TODAY, 222);
    expect(p2).toMatchObject({ streak: 2, box: 2, answered: 2, avgMs: 3000 });
  });
  it('sai: reset chuỗi và về hộp 1', () => {
    const p0 = { ...initialProgress('q1', null, TODAY), box: 3, streak: 2, answered: 2, avgMs: 1000 };
    const p1 = applyAnswer(p0, false, 3000, TODAY, 5);
    expect(p1).toMatchObject({ wrong: 1, streak: 0, box: 1, dueDate: '2026-12-11' });
  });
});

describe('applyFlashcard', () => {
  it('Nhớ tính là đúng, Quên tính là sai, Mơ hồ không đổi bộ đếm', () => {
    const p0 = { ...initialProgress('q1', null, TODAY), box: 2 };
    expect(applyFlashcard(p0, 'remember', TODAY, 1)).toMatchObject({ correct: 1, box: 3 });
    expect(applyFlashcard(p0, 'forget', TODAY, 1)).toMatchObject({ wrong: 1, box: 1 });
    expect(applyFlashcard(p0, 'vague', TODAY, 1)).toMatchObject({ correct: 0, wrong: 0, box: 2 });
  });
});

describe('nextStreak', () => {
  it('cùng ngày giữ nguyên', () => {
    expect(nextStreak('2026-12-10', 4, '2026-12-10')).toBe(4);
  });
  it('ngày liền kề thì cộng thêm 1', () => {
    expect(nextStreak('2026-12-09', 4, '2026-12-10')).toBe(5);
  });
  it('bỏ lỡ ngày hoặc lần đầu thì bắt đầu lại từ 1', () => {
    expect(nextStreak('2026-12-07', 4, '2026-12-10')).toBe(1);
    expect(nextStreak(null, 0, '2026-12-10')).toBe(1);
  });
});
```

- [ ] **Step 6: Chạy test, xác nhận thất bại**

Run: `npx vitest run tests/domain/progress.test.ts`
Expected: FAIL (không tìm thấy module `progress`).

- [ ] **Step 7: Viết `src/domain/progress.ts`**

```ts
import { addDays } from './dates';
import {
  INTERVAL_DAYS,
  nextAfterAnswer,
  nextAfterFlashcard,
  type FlashcardRating,
} from './leitner';
import type { PreviousResult, ProgressRecord } from './types';

export function initialProgress(
  questionId: string,
  previous: PreviousResult,
  today: string,
): ProgressRecord {
  const base: ProgressRecord = {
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
  };
  if (previous === 'wrong') return { ...base, wrong: 1, box: 1, dueDate: today };
  if (previous === 'correct') {
    return {
      ...base,
      correct: 1,
      streak: 1,
      box: 1,
      dueDate: addDays(today, INTERVAL_DAYS[0]),
    };
  }
  return base;
}

export function applyAnswer(
  p: ProgressRecord,
  correct: boolean,
  ms: number,
  today: string,
  now: number,
): ProgressRecord {
  const next = nextAfterAnswer(p.box, correct, today);
  const answered = p.answered + 1;
  return {
    ...p,
    correct: p.correct + (correct ? 1 : 0),
    wrong: p.wrong + (correct ? 0 : 1),
    streak: correct ? p.streak + 1 : 0,
    box: next.box,
    dueDate: next.dueDate,
    answered,
    avgMs: Math.round((p.avgMs * p.answered + ms) / answered),
    lastAnswerAt: now,
  };
}

export function applyFlashcard(
  p: ProgressRecord,
  rating: FlashcardRating,
  today: string,
  now: number,
): ProgressRecord {
  const next = nextAfterFlashcard(p.box, rating, today);
  return {
    ...p,
    correct: p.correct + (rating === 'remember' ? 1 : 0),
    wrong: p.wrong + (rating === 'forget' ? 1 : 0),
    streak: rating === 'remember' ? p.streak + 1 : rating === 'forget' ? 0 : p.streak,
    box: next.box,
    dueDate: next.dueDate,
    lastAnswerAt: now,
  };
}

export function nextStreak(lastDate: string | null, streak: number, today: string): number {
  if (lastDate === today) return streak;
  if (lastDate !== null && lastDate === addDays(today, -1)) return streak + 1;
  return 1;
}
```

- [ ] **Step 8: Chạy toàn bộ test domain, xác nhận đạt**

Run: `npx vitest run tests/domain`
Expected: PASS (tất cả test của normalize, grading, leitner, progress).

- [ ] **Step 9: Commit**

```bash
git add src/domain tests/domain
git commit -m "feat(domain): add dates, Leitner scheduling and progress updates

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Bộ phân tích đề LMS

**Files:**
- Create: `src/importer/lmsParser.ts`, `tests/fixtures/lms.ts`
- Test: `tests/importer/lmsParser.test.ts`

**Interfaces:**
- Consumes: `normalizeLoose` (normalize.ts); `Choice`, `QuestionType`, `PreviousResult` (types.ts).
- Produces: `ParsedQuestion { number: number; type: QuestionType; text: string; choices: Choice[]; correctIds: string[]; acceptedAnswers: string[]; explanation: string; previousResult: PreviousResult; issues: string[]; warnings: string[] }` và `parseLmsText(raw: string): ParsedQuestion[]`. Câu hợp lệ khi `issues.length === 0`; `warnings` chỉ để nhắc kiểm tra lại.
- Quy ước id lựa chọn: `'a'`, `'b'`, `'c'`… theo thứ tự xuất hiện.

- [ ] **Step 1: Tạo fixture mẫu đề**

`tests/fixtures/lms.ts`:
```ts
/** 10 câu thật do người dùng cung cấp, dạng văn bản dính liền (mất xuống dòng). */
export const COLLAPSED_SAMPLE = `Câu hỏi 1ĐúngKhông gắn cờĐặt cờĐoạn văn câu hỏiĐối tượng nghiên cứu của chủ nghĩa trọng thương thuộc lĩnh vực nào dưới đây?a.Sản xuấtb.Dịch vục.Lưu thôngd.Tiền tệPhản hồiĐáp án đúng là: Lưu thôngCâu hỏi 2ĐúngKhông gắn cờĐặt cờĐoạn văn câu hỏiHọc thuyết nào dưới đây của C.Mác là cơ sở khoa học luận chứng về vai trò lịch sử của phương thức sản xuất tư bản chủ nghĩa?a.Học thuyết tích lũy.b.Học thuyết giá trị thặng dư.c.Học thuyết giá trị.d.Học thuyết về lợi nhuận.Phản hồiĐáp án đúng là: Học thuyết giá trị thặng dư.Câu hỏi 3SaiKhông gắn cờĐặt cờĐoạn văn câu hỏiKhẳng định nào dưới đây là đúng khi nói về chức năng thực tiễn của Kinh tế chính trị Mác – Lênin đối với sinh viên?a.Là cơ sở chủ quan để sinh viên giải quyết các vấn đề trong thực tiễn.b.Là cơ sở pháp lí để sinh viên thực hiện quyền và nghĩa vụ của mình.c.Là cơ sở khoa học giáo dục để sinh viên có thể giải quyết các vấn đề trong thực tiễn.d.Là cơ sở khoa học lí luận để nhận diện, định vị vai trò, trách nhiệm sáng tạo cao cả của sinh viên.Phản hồiĐáp án đúng là: Là cơ sở khoa học lí luận để nhận diện, định vị vai trò, trách nhiệm sáng tạo cao cả của sinh viên.Câu hỏi 4ĐúngKhông gắn cờĐặt cờĐoạn văn câu hỏiKinh tế chính trị chính thức trở thành một môn khoa học vào thời gian nào dưới đây?a.thế kỷ XIXb.thế kỷ XVIIIc.thế kỷ XVId.thế kỷ XVIIPhản hồiĐáp án đúng là: thế kỷ XVIIICâu hỏi 5ĐúngKhông gắn cờĐặt cờĐoạn văn câu hỏiKinh tế chính trị là môn khoa học kinh tế nghiên cứua.cách thức quản lí nền kinh tế của Nhà nước nhằm đạt được ổn định kinh tế vĩ mô, tăng trưởng kinh tế cao và phát triển bền vững.b.các quan hệ kinh tế để tìm ra các quy luật chi phối sự vận động của các hiện tượng và quá trình hoạt động kinh tế của con người tương ứng với những trình độ phát triển nhất định của nền sản xuất xã hội.c.các hoạt động sản xuất, trao đổi và tiêu dùng hàng hóa trong nền kinh tế thị trường hiện đại gắn với hội nhập kinh tế quốc tế.d.hành vi lựa chọn của các tổ chức, doanh nghiệp, cá nhân trong điều kiện nguồn lực đầu vào khan hiếm.Phản hồiĐáp án đúng là: các quan hệ kinh tế để tìm ra các quy luật chi phối sự vận động của các hiện tượng và quá trình hoạt động kinh tế của con người tương ứng với những trình độ phát triển nhất định của nền sản xuất xã hội.Câu hỏi 6ĐúngKhông gắn cờĐặt cờĐoạn văn câu hỏiKinh tế chính trị Mác – Lênin có những chức năng cơ bản nào sau đây?a.Chức năng nhận thức, chức năng thực tiễn, chức năng tư tưởng và chức năng phương pháp luận.b.Chức năng giáo dục, chức năng thực tiễn, chức năng phương pháp luận và chức năng quản lí.c.Chức năng dự báo, chức năng quản lí, chức năng điều tiết và chức năng phương pháp luận.d.Chức năng xây dựng kế hoạch, chức năng tổ chức, chức năng thực hiện và chức năng giám sát.Phản hồiĐáp án đúng là: Chức năng nhận thức, chức năng thực tiễn, chức năng tư tưởng và chức năng phương pháp luận.Câu hỏi 7ĐúngKhông gắn cờĐặt cờĐoạn văn câu hỏiLý luận Kinh tế chính trị của C.Mác được kế thừa trực tiếp thành tựu của trường phái nào dưới đây?a.Kinh tế chính trị cổ điển Anhb.Kinh tế chính trị tiểu tư sảnc.Chủ nghĩa trọng nôngd.Chủ nghĩa trọng thươngPhản hồiĐáp án đúng là: Kinh tế chính trị cổ điển AnhCâu hỏi 8SaiKhông gắn cờĐặt cờĐoạn văn câu hỏiMục đích nghiên cứu ở cấp độ cao nhất của Kinh tế chính trị Mác - Lênin là nhằm:a.vận dụng quy luật kinh tế để giải quyết các vấn đề thực tiễn trong đời sống xã hội.b.tìm ra các quy luật kinh tế chi phối sự vận động và phát triển của một phương thức sản xuất.c.phát hiện ra các quy luật chi phối các quan hệ giữa người với người trong sản xuất và trao đổi.d.hướng đến việc thúc đẩy sự giàu có và trình độ văn minh của các quốc gia trên thế giới.Phản hồiĐáp án đúng là: phát hiện ra các quy luật chi phối các quan hệ giữa người với người trong sản xuất và trao đổi.Câu hỏi 9ĐúngKhông gắn cờĐặt cờĐoạn văn câu hỏiQuy luật kinh tế là:a.chủ quan, tồn tại trong mọi phương thức sản xuất.b.những mối liên hệ phản ánh bản chất, khách quan, lặp đi lặp lại của các hiện tượng và quá trình kinh tế.c.sự phản ánh bản chất của các hiện tượng trong xã hội.d.khách quan, tồn tại trong mọi phương thức sản xuất.Phản hồiĐáp án đúng là: những mối liên hệ phản ánh bản chất, khách quan, lặp đi lặp lại của các hiện tượng và quá trình kinh tế.Câu hỏi 10ĐúngKhông gắn cờĐặt cờĐoạn văn câu hỏiThuật ngữ khoa học “Kinh tế chính trị” xuất hiện lần đầu tiên vào năm:a.1612.b.1610.c.1615.d.1618.Phản hồiĐáp án đúng là: 1615.`;

/**
 * Dạng có xuống dòng (cách dán thường gặp từ trình duyệt). Gồm 5 câu:
 * 1 (nhãn a./b. nằm riêng một dòng), 3 (nhãn cùng dòng, làm sai),
 * 11 (điền khuyết), 12 (đúng/sai), 13 (nhiều đáp án).
 */
export const LINES_SAMPLE = `Câu hỏi 1
Đúng
Không gắn cờ
Đặt cờ
Đoạn văn câu hỏi
Đối tượng nghiên cứu của chủ nghĩa trọng thương thuộc lĩnh vực nào dưới đây?
a.
Sản xuất
b.
Dịch vụ
c.
Lưu thông
d.
Tiền tệ
Phản hồi
Đáp án đúng là: Lưu thông
Câu hỏi 3
Sai
Không gắn cờ
Đặt cờ
Đoạn văn câu hỏi
Quy luật kinh tế là:
a. Chủ quan, tồn tại trong mọi phương thức sản xuất.
b. Những mối liên hệ phản ánh bản chất, khách quan,
lặp đi lặp lại của các hiện tượng và quá trình kinh tế.
c. Sự phản ánh bản chất của các hiện tượng trong xã hội.
d. Khách quan, tồn tại trong mọi phương thức sản xuất.
Phản hồi
Đáp án đúng là: Những mối liên hệ phản ánh bản chất, khách quan, lặp đi lặp lại của các hiện tượng và quá trình kinh tế.
Câu hỏi 11
Đúng
Không gắn cờ
Đặt cờ
Đoạn văn câu hỏi
Học thuyết nào của C.Mác vạch rõ nguồn gốc của lợi nhuận?
Phản hồi
Đáp án đúng là: giá trị thặng dư
Câu hỏi 12
Sai
Không gắn cờ
Đặt cờ
Đoạn văn câu hỏi
Quy luật kinh tế tồn tại khách quan.
a. Đúng
b. Sai
Phản hồi
Đáp án đúng là: Đúng
Câu hỏi 13
Đúng
Không gắn cờ
Đặt cờ
Đoạn văn câu hỏi
Những yếu tố nào là yếu tố của quá trình sản xuất?
a. Lao động
b. Đất đai
c. Tiền tệ
Phản hồi
Các đáp án đúng là: Lao động, Đất đai`;
```

- [ ] **Step 2: Viết test thất bại**

`tests/importer/lmsParser.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { parseLmsText } from '../../src/importer/lmsParser';
import { COLLAPSED_SAMPLE, LINES_SAMPLE } from '../fixtures/lms';

describe('parseLmsText - văn bản dính liền (10 câu mẫu)', () => {
  const parsed = parseLmsText(COLLAPSED_SAMPLE);

  it('tách đủ 10 câu theo đúng số thứ tự', () => {
    expect(parsed.map((q) => q.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
  it('không câu nào có lỗi, mỗi câu có 4 lựa chọn và dạng một đáp án', () => {
    for (const q of parsed) {
      expect(q.issues, `câu ${q.number}`).toEqual([]);
      expect(q.choices, `câu ${q.number}`).toHaveLength(4);
      expect(q.type).toBe('single');
      expect(q.correctIds).toHaveLength(1);
    }
  });
  it('đọc đúng kết quả lần làm trước (câu 3 và 8 sai)', () => {
    const wrong = parsed.filter((q) => q.previousResult === 'wrong').map((q) => q.number);
    expect(wrong).toEqual([3, 8]);
    expect(parsed.filter((q) => q.previousResult === 'correct')).toHaveLength(8);
  });
  it('khớp đáp án đúng theo nội dung', () => {
    const byNumber = Object.fromEntries(parsed.map((q) => [q.number, q]));
    expect(byNumber[1].correctIds).toEqual(['c']);
    expect(byNumber[1].choices[2].text).toBe('Lưu thông');
    expect(byNumber[1].text).toBe(
      'Đối tượng nghiên cứu của chủ nghĩa trọng thương thuộc lĩnh vực nào dưới đây?',
    );
    expect(byNumber[2].correctIds).toEqual(['b']);
    expect(byNumber[3].correctIds).toEqual(['d']);
    expect(byNumber[4].correctIds).toEqual(['b']);
    expect(byNumber[4].choices[1].text).toBe('thế kỷ XVIII');
    expect(byNumber[5].correctIds).toEqual(['b']);
    expect(byNumber[6].correctIds).toEqual(['a']);
    expect(byNumber[7].correctIds).toEqual(['a']);
    expect(byNumber[8].correctIds).toEqual(['c']);
    expect(byNumber[9].correctIds).toEqual(['b']);
    expect(byNumber[10].correctIds).toEqual(['c']);
    expect(byNumber[10].choices.map((c) => c.text)).toEqual(['1612.', '1610.', '1615.', '1618.']);
  });
});

describe('parseLmsText - văn bản có xuống dòng', () => {
  const parsed = parseLmsText(LINES_SAMPLE);
  const byNumber = Object.fromEntries(parsed.map((q) => [q.number, q]));

  it('tách đúng 5 câu và không có lỗi', () => {
    expect(parsed.map((q) => q.number)).toEqual([1, 3, 11, 12, 13]);
    for (const q of parsed) expect(q.issues, `câu ${q.number}`).toEqual([]);
  });
  it('nhãn a./b. nằm riêng một dòng vẫn ghép đúng nội dung', () => {
    expect(byNumber[1].choices.map((c) => c.text)).toEqual([
      'Sản xuất',
      'Dịch vụ',
      'Lưu thông',
      'Tiền tệ',
    ]);
    expect(byNumber[1].correctIds).toEqual(['c']);
  });
  it('nối các dòng tiếp theo vào lựa chọn trước đó', () => {
    expect(byNumber[3].choices[1].text).toBe(
      'Những mối liên hệ phản ánh bản chất, khách quan, lặp đi lặp lại của các hiện tượng và quá trình kinh tế.',
    );
    expect(byNumber[3].correctIds).toEqual(['b']);
    expect(byNumber[3].previousResult).toBe('wrong');
  });
  it('nhận diện câu điền khuyết khi không có lựa chọn', () => {
    expect(byNumber[11]).toMatchObject({
      type: 'fill',
      choices: [],
      acceptedAnswers: ['giá trị thặng dư'],
      text: 'Học thuyết nào của C.Mác vạch rõ nguồn gốc của lợi nhuận?',
    });
  });
  it('nhận diện câu đúng/sai', () => {
    expect(byNumber[12]).toMatchObject({ type: 'truefalse', correctIds: ['a'] });
  });
  it('nhận diện câu nhiều đáp án', () => {
    expect(byNumber[13]).toMatchObject({ type: 'multiple', correctIds: ['a', 'b'] });
  });
});

describe('parseLmsText - lỗi và biên', () => {
  it('báo lỗi khi đáp án đúng không khớp lựa chọn nào', () => {
    const text =
      'Câu hỏi 1\nĐúng\nĐoạn văn câu hỏi\nHỏi gì?\na. Một\nb. Hai\nPhản hồi\nĐáp án đúng là: Ba';
    const [q] = parseLmsText(text);
    expect(q.issues.join(' ')).toContain('không khớp');
  });
  it('báo lỗi khi thiếu dòng đáp án đúng', () => {
    const text = 'Câu hỏi 1\nĐúng\nĐoạn văn câu hỏi\nHỏi gì?\na. Một\nb. Hai';
    const [q] = parseLmsText(text);
    expect(q.issues.join(' ')).toContain('Đáp án đúng');
  });
  it('trả về mảng rỗng khi không có mốc "Câu hỏi N"', () => {
    expect(parseLmsText('xin chào')).toEqual([]);
    expect(parseLmsText('')).toEqual([]);
  });
});
```

- [ ] **Step 3: Chạy test, xác nhận thất bại**

Run: `npx vitest run tests/importer/lmsParser.test.ts`
Expected: FAIL (không tìm thấy module `lmsParser`).

- [ ] **Step 4: Viết `src/importer/lmsParser.ts`**

```ts
import { normalizeLoose } from '../domain/normalize';
import type { Choice, PreviousResult, QuestionType } from '../domain/types';

export interface ParsedQuestion {
  number: number;
  type: QuestionType;
  text: string;
  choices: Choice[];
  correctIds: string[];
  acceptedAnswers: string[];
  explanation: string;
  previousResult: PreviousResult;
  /** Lỗi chặn nhập: người dùng phải sửa. */
  issues: string[];
  /** Cảnh báo: nhập được nhưng nên kiểm tra lại. */
  warnings: string[];
}

interface Extracted {
  stem: string;
  options: string[];
  /** Có nhiều cách tách hợp lệ ngang điểm nhau. */
  ambiguous: boolean;
}

const STATUS_RE = /^\s*(Đúng một phần|Đúng|Sai|Chưa trả lời)/;
const FLAG_RE =
  /^\s*(?:Không gắn cờ|Đã gắn cờ)?\s*(?:Đặt cờ|Bỏ cờ)?\s*(?:Đoạn văn câu hỏi)?\s*/;
const ANSWER_RE = /(Các )?đáp án đúng là\s*:?\s*([\s\S]*)$/i;
const QUOTES_RE = /^["'“”‘’]+|["'“”‘’]+$/g;

function collapseSpaces(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

function splitBlocks(text: string): { number: number; body: string }[] {
  const marks = [...text.matchAll(/Câu hỏi\s*(\d+)/g)].map((m) => ({
    n: Number(m[1]),
    start: m.index!,
    end: m.index! + m[0].length,
  }));
  return marks.map((m, i) => ({
    number: m.n,
    body: text.slice(m.end, i + 1 < marks.length ? marks[i + 1].start : text.length),
  }));
}

/** Dạng có xuống dòng: mỗi lựa chọn bắt đầu bằng "a." / "b)" ở đầu dòng. */
function extractByLines(main: string): Extracted | null {
  const lines = main.split('\n');
  for (const optRe of [/^\s*([a-h])[.)]\s*(.*)$/, /^\s*([A-H])[.)]\s*(.*)$/]) {
    const first = lines.findIndex((l) => optRe.test(l));
    if (first < 0 || lines.filter((l) => optRe.test(l)).length < 2) continue;
    const options: string[] = [];
    for (const line of lines.slice(first)) {
      const m = optRe.exec(line);
      if (m) options.push(m[2]);
      else options[options.length - 1] = `${options[options.length - 1]} ${line}`;
    }
    return {
      stem: collapseSpaces(lines.slice(0, first).join(' ')),
      options: options.map(collapseSpaces),
      ambiguous: false,
    };
  }
  return null;
}

/**
 * Dạng dính liền: "…đây?a.Sản xuấtb.Dịch vục.Lưu thông…". Thử mọi vị trí hợp lệ
 * của "a." "b." "c." "d." và chọn cách tách làm cho đáp án đúng khớp một lựa chọn.
 */
function extractCollapsed(main: string, answers: string[]): Extracted | null {
  const cands = ['a', 'b', 'c', 'd'].map((l) =>
    [...main.matchAll(new RegExp(`${l}\\.`, 'g'))].map((m) => m.index!),
  );
  if (cands.some((c) => c.length === 0)) return null;

  let best: { stem: string; options: string[]; score: number } | null = null;
  let ties = 0;
  for (const pa of cands[0]) {
    for (const pb of cands[1]) {
      if (pb <= pa) continue;
      for (const pc of cands[2]) {
        if (pc <= pb) continue;
        for (const pd of cands[3]) {
          if (pd <= pc) continue;
          const pos = [pa, pb, pc, pd];
          const options = pos.map((p, i) =>
            collapseSpaces(main.slice(p + 2, i < 3 ? pos[i + 1] : main.length)),
          );
          if (options.some((o) => o === '')) continue;
          const norm = options.map(normalizeLoose);
          const score =
            answers.length > 0 && answers.every((a) => norm.includes(normalizeLoose(a)))
              ? 1
              : 0;
          if (!best || score > best.score) {
            best = { stem: collapseSpaces(main.slice(0, pa)), options, score };
            ties = 1;
          } else if (score === best.score) {
            ties++;
          }
        }
      }
    }
  }
  if (!best) return null;
  return { stem: best.stem, options: best.options, ambiguous: ties > 1 };
}

function parseBlock(number: number, rawBody: string): ParsedQuestion {
  const issues: string[] = [];
  const warnings: string[] = [];

  let body = rawBody;
  let previousResult: PreviousResult = null;
  const status = STATUS_RE.exec(body);
  if (status) {
    previousResult =
      status[1] === 'Đúng' ? 'correct' : status[1] === 'Sai' ? 'wrong' : null;
    body = body.slice(status[0].length);
  }
  body = body.replace(FLAG_RE, '');

  const answerMatch = ANSWER_RE.exec(body);
  const feedbackIdx = body.lastIndexOf('Phản hồi');
  const mainEnd = feedbackIdx >= 0 ? feedbackIdx : answerMatch ? answerMatch.index : body.length;
  const main = body.slice(0, mainEnd).trim();

  const multiLabel = Boolean(answerMatch && answerMatch[1]);
  const answerRaw = answerMatch ? answerMatch[2].trim().replace(QUOTES_RE, '').trim() : '';
  if (!answerRaw) issues.push('Thiếu dòng "Đáp án đúng là"');

  const wholeAnswer = collapseSpaces(answerRaw);
  const answerLines = answerRaw.split('\n').map(collapseSpaces).filter(Boolean);
  const answers = multiLabel || !answerRaw ? [] : [...new Set([wholeAnswer, ...answerLines])];

  const extracted = extractByLines(main) ?? extractCollapsed(main, answers);

  if (!extracted) {
    if (answerRaw) {
      warnings.push('Không thấy lựa chọn nào, nhận dạng là câu điền khuyết');
    }
    return {
      number,
      type: 'fill',
      text: collapseSpaces(main),
      choices: [],
      correctIds: [],
      acceptedAnswers: answerRaw ? [wholeAnswer] : [],
      explanation: '',
      previousResult,
      issues: collapseSpaces(main) ? issues : [...issues, 'Thiếu nội dung câu hỏi'],
      warnings,
    };
  }

  const choices: Choice[] = extracted.options.map((text, i) => ({
    id: String.fromCharCode(97 + i),
    text,
  }));
  if (!extracted.stem) issues.push('Thiếu nội dung câu hỏi');
  if (extracted.ambiguous) {
    warnings.push('Các lựa chọn được tách tự động từ văn bản dính liền, hãy kiểm tra lại');
  }

  let correctIds: string[] = [];
  if (answerRaw) {
    if (multiLabel) {
      const norm = normalizeLoose(answerRaw);
      correctIds = choices.filter((c) => norm.includes(normalizeLoose(c.text))).map((c) => c.id);
    } else {
      const wanted = new Set(answers.map(normalizeLoose));
      correctIds = choices.filter((c) => wanted.has(normalizeLoose(c.text))).map((c) => c.id);
    }
    if (correctIds.length === 0) issues.push('Đáp án đúng không khớp với lựa chọn nào');
  }

  const norms = choices.map((c) => normalizeLoose(c.text));
  let type: QuestionType = correctIds.length > 1 ? 'multiple' : 'single';
  if (choices.length === 2 && norms.includes('đúng') && norms.includes('sai')) {
    type = 'truefalse';
  }

  return {
    number,
    type,
    text: extracted.stem,
    choices,
    correctIds,
    acceptedAnswers: [],
    explanation: '',
    previousResult,
    issues,
    warnings,
  };
}

export function parseLmsText(raw: string): ParsedQuestion[] {
  const text = raw.replace(/\r\n?/g, '\n');
  return splitBlocks(text).map((b) => parseBlock(b.number, b.body));
}
```

- [ ] **Step 5: Chạy test, xác nhận đạt**

Run: `npx vitest run tests/importer/lmsParser.test.ts`
Expected: PASS (tất cả test). Nếu một câu trong mẫu dính liền bị tách sai, đọc thông báo lỗi của test (câu số mấy, `correctIds` thực tế), kiểm tra các vị trí `a.`/`b.`/`c.`/`d.` ứng viên của câu đó và sửa `extractCollapsed` (không sửa test hay fixture). Chỉ chuyển sang bước sau khi mọi test đạt.

- [ ] **Step 6: Commit**

```bash
git add src/importer/lmsParser.ts tests/importer tests/fixtures
git commit -m "feat(importer): parse LMS quiz review text into questions

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Kế hoạch nhập đề (chống trùng)

**Files:**
- Create: `src/importer/plan.ts`
- Test: `tests/importer/plan.test.ts`

**Interfaces:**
- Consumes: `ParsedQuestion` (lmsParser.ts); `Question`, `ImportItem` (types.ts); `questionFingerprint` (normalize.ts).
- Produces: `ImportPlan { toAdd: ImportItem[]; duplicates: ParsedQuestion[]; invalid: ParsedQuestion[] }` và `planImport(parsed: ParsedQuestion[], existingFingerprints: Set<string>): ImportPlan`. Câu có `issues` vào `invalid`; câu trùng với dữ liệu hiện có hoặc trùng trong cùng lần dán vào `duplicates`.

- [ ] **Step 1: Viết test thất bại**

`tests/importer/plan.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { parseLmsText } from '../../src/importer/lmsParser';
import { planImport } from '../../src/importer/plan';
import { LINES_SAMPLE } from '../fixtures/lms';

describe('planImport', () => {
  const parsed = parseLmsText(LINES_SAMPLE);

  it('đưa toàn bộ câu hợp lệ vào danh sách thêm, kèm kết quả lần trước', () => {
    const plan = planImport(parsed, new Set());
    expect(plan.toAdd).toHaveLength(5);
    expect(plan.duplicates).toHaveLength(0);
    expect(plan.invalid).toHaveLength(0);
    const first = plan.toAdd[0];
    expect(first.previousResult).toBe('correct');
    expect(first.question.text).toContain('Đối tượng nghiên cứu');
    expect(first.question.choices).toHaveLength(4);
    expect(first.question.correctIds).toEqual(['c']);
    expect(first.question.id).toBeTruthy();
    expect(new Set(plan.toAdd.map((i) => i.question.id)).size).toBe(5);
  });

  it('coi câu đã có trong dữ liệu là trùng', () => {
    const first = planImport(parsed, new Set());
    const existing = new Set(first.toAdd.map((i) => i.question.fingerprint));
    const second = planImport(parsed, existing);
    expect(second.toAdd).toHaveLength(0);
    expect(second.duplicates).toHaveLength(5);
  });

  it('coi câu lặp lại trong cùng lần dán là trùng', () => {
    const plan = planImport([parsed[0], parsed[0]], new Set());
    expect(plan.toAdd).toHaveLength(1);
    expect(plan.duplicates).toHaveLength(1);
  });

  it('tách câu có lỗi sang danh sách invalid', () => {
    const bad = { ...parsed[0], issues: ['Đáp án đúng không khớp với lựa chọn nào'] };
    const plan = planImport([bad, parsed[1]], new Set());
    expect(plan.invalid).toHaveLength(1);
    expect(plan.toAdd).toHaveLength(1);
  });

  it('câu điền khuyết giữ đáp án chấp nhận', () => {
    const plan = planImport(parsed, new Set());
    const fill = plan.toAdd.find((i) => i.question.type === 'fill')!;
    expect(fill.question.acceptedAnswers).toEqual(['giá trị thặng dư']);
    expect(fill.question.choices).toEqual([]);
  });
});
```

- [ ] **Step 2: Chạy test, xác nhận thất bại**

Run: `npx vitest run tests/importer/plan.test.ts`
Expected: FAIL (không tìm thấy module `plan`).

- [ ] **Step 3: Viết `src/importer/plan.ts`**

```ts
import { questionFingerprint } from '../domain/normalize';
import type { ImportItem, Question } from '../domain/types';
import type { ParsedQuestion } from './lmsParser';

export interface ImportPlan {
  toAdd: ImportItem[];
  duplicates: ParsedQuestion[];
  invalid: ParsedQuestion[];
}

function toQuestion(p: ParsedQuestion): Question {
  return {
    id: crypto.randomUUID(),
    type: p.type,
    text: p.text,
    choices: p.choices,
    correctIds: p.correctIds,
    acceptedAnswers: p.acceptedAnswers,
    explanation: p.explanation,
    fingerprint: questionFingerprint(
      p.text,
      p.choices.map((c) => c.text),
    ),
  };
}

export function planImport(
  parsed: ParsedQuestion[],
  existingFingerprints: Set<string>,
): ImportPlan {
  const seen = new Set(existingFingerprints);
  const plan: ImportPlan = { toAdd: [], duplicates: [], invalid: [] };
  for (const p of parsed) {
    if (p.issues.length > 0) {
      plan.invalid.push(p);
      continue;
    }
    const question = toQuestion(p);
    if (seen.has(question.fingerprint)) {
      plan.duplicates.push(p);
      continue;
    }
    seen.add(question.fingerprint);
    plan.toAdd.push({ question, previousResult: p.previousResult });
  }
  return plan;
}
```

- [ ] **Step 4: Chạy test, xác nhận đạt**

Run: `npx vitest run tests/importer`
Expected: PASS (test của lmsParser và plan).

- [ ] **Step 5: Commit**

```bash
git add src/importer/plan.ts tests/importer/plan.test.ts
git commit -m "feat(importer): plan imports with duplicate and invalid detection

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Lớp lưu trữ (Dexie) và repo

**Files:**
- Create: `src/storage/db.ts`, `src/storage/repo.ts`
- Test: `tests/storage/repo.test.ts`

**Interfaces:**
- Consumes: kiểu trong `types.ts`; `initialProgress`, `applyAnswer`, `applyFlashcard`, `nextStreak` (progress.ts); `FlashcardRating` (leitner.ts).
- Produces (db.ts): `class QuizDB extends Dexie` với bảng `questions: Table<Question, string>`, `progress: Table<ProgressRecord, string>`, `attempts: Table<AttemptRecord, string>`, `settings: Table<SettingsRecord, string>`; constructor `new QuizDB(name = 'quiz-study')`; `getDb(): QuizDB` (singleton dùng trong app).
- Produces (repo.ts), tất cả nhận `db: QuizDB` làm tham số đầu:
  - `addQuestions(db, items: ImportItem[], today: string): Promise<number>`
  - `listQuestions(db): Promise<Question[]>`
  - `getFingerprints(db): Promise<Set<string>>`
  - `getProgressMap(db): Promise<Map<string, ProgressRecord>>`
  - `getSettings(db): Promise<SettingsRecord>`; `updateSettings(db, patch: Partial<SettingsRecord>): Promise<SettingsRecord>`
  - `recordAnswer(db, questionId, correct, ms, today, now): Promise<ProgressRecord>` (cũng cập nhật chuỗi ngày học)
  - `recordFlashcard(db, questionId, rating, today, now): Promise<ProgressRecord>`
  - `listDueIds(db, today): Promise<string[]>`
  - `setFlag(db, questionId, flagged): Promise<void>`; `setNote(db, questionId, note): Promise<void>`
  - `saveAttempt(db, attempt: AttemptRecord): Promise<void>`; `listAttempts(db): Promise<AttemptRecord[]>` (mới nhất trước)

- [ ] **Step 1: Viết test thất bại**

`tests/storage/repo.test.ts`:
```ts
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions,
  getFingerprints,
  getProgressMap,
  getSettings,
  listAttempts,
  listDueIds,
  listQuestions,
  recordAnswer,
  recordFlashcard,
  saveAttempt,
  setFlag,
  setNote,
  updateSettings,
} from '../../src/storage/repo';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';

const TODAY = '2026-12-10';

function item(id: string, previousResult: ImportItem['previousResult']): ImportItem {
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
  return { question, previousResult };
}

let db: QuizDB;
beforeEach(() => {
  db = new QuizDB(`test-${Math.random()}`);
});
afterEach(async () => {
  db.close();
});

describe('addQuestions / listQuestions', () => {
  it('lưu câu hỏi cùng tiến độ ban đầu theo kết quả lần trước', async () => {
    const n = await addQuestions(
      db,
      [item('q1', 'wrong'), item('q2', 'correct'), item('q3', null)],
      TODAY,
    );
    expect(n).toBe(3);
    expect(await listQuestions(db)).toHaveLength(3);
    const progress = await getProgressMap(db);
    expect(progress.get('q1')).toMatchObject({ box: 1, dueDate: TODAY });
    expect(progress.get('q2')).toMatchObject({ box: 1, dueDate: '2026-12-11' });
    expect(progress.get('q3')).toMatchObject({ box: 0, dueDate: null });
    expect(await getFingerprints(db)).toEqual(new Set(['fp-q1', 'fp-q2', 'fp-q3']));
  });
});

describe('listDueIds', () => {
  it('chỉ trả câu đến hạn, bỏ câu mới chưa có lịch', async () => {
    await addQuestions(db, [item('q1', 'wrong'), item('q2', 'correct'), item('q3', null)], TODAY);
    expect(await listDueIds(db, TODAY)).toEqual(['q1']);
    expect((await listDueIds(db, '2026-12-11')).sort()).toEqual(['q1', 'q2']);
  });
});

describe('recordAnswer', () => {
  it('cập nhật tiến độ và chuỗi ngày học', async () => {
    await addQuestions(db, [item('q1', null)], TODAY);
    const p = await recordAnswer(db, 'q1', true, 3000, TODAY, 1000);
    expect(p).toMatchObject({ correct: 1, box: 1, dueDate: '2026-12-11', answered: 1 });
    expect((await getProgressMap(db)).get('q1')).toMatchObject({ correct: 1 });
    const s1 = await getSettings(db);
    expect(s1).toMatchObject({ streak: 1, lastStudyDate: TODAY });

    await recordAnswer(db, 'q1', false, 1000, TODAY, 2000);
    expect((await getSettings(db)).streak).toBe(1);

    await recordAnswer(db, 'q1', true, 1000, '2026-12-11', 3000);
    expect((await getSettings(db)).streak).toBe(2);
  });
  it('báo lỗi khi câu hỏi không tồn tại', async () => {
    await expect(recordAnswer(db, 'nope', true, 1, TODAY, 1)).rejects.toThrow();
  });
});

describe('recordFlashcard', () => {
  it('áp dụng đánh giá flashcard lên tiến độ', async () => {
    await addQuestions(db, [item('q1', 'correct')], TODAY);
    const p = await recordFlashcard(db, 'q1', 'remember', TODAY, 5);
    expect(p).toMatchObject({ box: 2, correct: 2 });
  });
});

describe('cờ, ghi chú, cài đặt', () => {
  it('đặt cờ và ghi chú', async () => {
    await addQuestions(db, [item('q1', null)], TODAY);
    await setFlag(db, 'q1', true);
    await setNote(db, 'q1', 'nhớ năm 1615');
    expect((await getProgressMap(db)).get('q1')).toMatchObject({
      flagged: true,
      note: 'nhớ năm 1615',
    });
  });
  it('cài đặt có giá trị mặc định và cập nhật được từng phần', async () => {
    expect(await getSettings(db)).toMatchObject({ theme: 'system', dailyGoal: 20, newPerDay: 20 });
    const s = await updateSettings(db, { dailyGoal: 30, theme: 'dark' });
    expect(s).toMatchObject({ dailyGoal: 30, theme: 'dark', newPerDay: 20 });
    expect(await getSettings(db)).toMatchObject({ dailyGoal: 30, theme: 'dark' });
  });
});

describe('attempts', () => {
  it('lưu và liệt kê lần làm bài, mới nhất trước', async () => {
    const make = (id: string, startedAt: number): AttemptRecord => ({
      id,
      mode: 'exam',
      startedAt,
      finishedAt: startedAt + 10,
      durationMs: 10,
      score: 1,
      total: 2,
      items: [],
      inProgress: false,
    });
    await saveAttempt(db, make('old', 100));
    await saveAttempt(db, make('new', 200));
    expect((await listAttempts(db)).map((a) => a.id)).toEqual(['new', 'old']);
  });
});
```

- [ ] **Step 2: Chạy test, xác nhận thất bại**

Run: `npx vitest run tests/storage/repo.test.ts`
Expected: FAIL (không tìm thấy module `db`/`repo`).

- [ ] **Step 3: Viết `src/storage/db.ts`**

```ts
import Dexie, { type Table } from 'dexie';
import type {
  AttemptRecord,
  ProgressRecord,
  Question,
  SettingsRecord,
} from '../domain/types';

export class QuizDB extends Dexie {
  questions!: Table<Question, string>;
  progress!: Table<ProgressRecord, string>;
  attempts!: Table<AttemptRecord, string>;
  settings!: Table<SettingsRecord, string>;

  constructor(name = 'quiz-study') {
    super(name);
    this.version(1).stores({
      questions: 'id, fingerprint, group',
      progress: 'questionId, dueDate, box',
      attempts: 'id, startedAt, mode',
      settings: 'key',
    });
  }
}

let instance: QuizDB | null = null;

/** Thể hiện dùng chung trong app (tạo khi cần, để test không bị ảnh hưởng). */
export function getDb(): QuizDB {
  if (!instance) instance = new QuizDB();
  return instance;
}
```

- [ ] **Step 4: Viết `src/storage/repo.ts`**

```ts
import type { FlashcardRating } from '../domain/leitner';
import {
  applyAnswer,
  applyFlashcard,
  initialProgress,
  nextStreak,
} from '../domain/progress';
import {
  DEFAULT_SETTINGS,
  type AttemptRecord,
  type ImportItem,
  type ProgressRecord,
  type Question,
  type SettingsRecord,
} from '../domain/types';
import type { QuizDB } from './db';

export async function addQuestions(
  db: QuizDB,
  items: ImportItem[],
  today: string,
): Promise<number> {
  await db.transaction('rw', db.questions, db.progress, async () => {
    await db.questions.bulkPut(items.map((i) => i.question));
    await db.progress.bulkPut(
      items.map((i) => initialProgress(i.question.id, i.previousResult, today)),
    );
  });
  return items.length;
}

export function listQuestions(db: QuizDB): Promise<Question[]> {
  return db.questions.toArray();
}

export async function getFingerprints(db: QuizDB): Promise<Set<string>> {
  return new Set(await db.questions.orderBy('fingerprint').keys() as string[]);
}

export async function getProgressMap(db: QuizDB): Promise<Map<string, ProgressRecord>> {
  const all = await db.progress.toArray();
  return new Map(all.map((p) => [p.questionId, p]));
}

export async function getSettings(db: QuizDB): Promise<SettingsRecord> {
  return (await db.settings.get('main')) ?? { ...DEFAULT_SETTINGS };
}

export async function updateSettings(
  db: QuizDB,
  patch: Partial<SettingsRecord>,
): Promise<SettingsRecord> {
  const next: SettingsRecord = { ...(await getSettings(db)), ...patch, key: 'main' };
  await db.settings.put(next);
  return next;
}

async function touchStudyDay(db: QuizDB, today: string): Promise<void> {
  const s = await getSettings(db);
  await db.settings.put({
    ...s,
    streak: nextStreak(s.lastStudyDate, s.streak, today),
    lastStudyDate: today,
  });
}

export function recordAnswer(
  db: QuizDB,
  questionId: string,
  correct: boolean,
  ms: number,
  today: string,
  now: number,
): Promise<ProgressRecord> {
  return db.transaction('rw', db.progress, db.settings, async () => {
    const p = await db.progress.get(questionId);
    if (!p) throw new Error(`Không tìm thấy tiến độ của câu ${questionId}`);
    const next = applyAnswer(p, correct, ms, today, now);
    await db.progress.put(next);
    await touchStudyDay(db, today);
    return next;
  });
}

export function recordFlashcard(
  db: QuizDB,
  questionId: string,
  rating: FlashcardRating,
  today: string,
  now: number,
): Promise<ProgressRecord> {
  return db.transaction('rw', db.progress, db.settings, async () => {
    const p = await db.progress.get(questionId);
    if (!p) throw new Error(`Không tìm thấy tiến độ của câu ${questionId}`);
    const next = applyFlashcard(p, rating, today, now);
    await db.progress.put(next);
    await touchStudyDay(db, today);
    return next;
  });
}

export async function listDueIds(db: QuizDB, today: string): Promise<string[]> {
  const due = await db.progress.where('dueDate').belowOrEqual(today).toArray();
  return due.map((p) => p.questionId);
}

async function patchProgress(
  db: QuizDB,
  questionId: string,
  patch: Partial<ProgressRecord>,
): Promise<void> {
  const updated = await db.progress.update(questionId, patch);
  if (updated === 0) throw new Error(`Không tìm thấy tiến độ của câu ${questionId}`);
}

export function setFlag(db: QuizDB, questionId: string, flagged: boolean): Promise<void> {
  return patchProgress(db, questionId, { flagged });
}

export function setNote(db: QuizDB, questionId: string, note: string): Promise<void> {
  return patchProgress(db, questionId, { note });
}

export async function saveAttempt(db: QuizDB, attempt: AttemptRecord): Promise<void> {
  await db.attempts.put(attempt);
}

export function listAttempts(db: QuizDB): Promise<AttemptRecord[]> {
  return db.attempts.orderBy('startedAt').reverse().toArray();
}
```

- [ ] **Step 5: Chạy test, xác nhận đạt**

Run: `npx vitest run tests/storage/repo.test.ts`
Expected: PASS (tất cả test). Dexie báo kiểu `keys()` là `IndexableType[]`; phép ép `as string[]` trong `getFingerprints` là cố ý.

- [ ] **Step 6: Commit**

```bash
git add src/storage/db.ts src/storage/repo.ts tests/storage/repo.test.ts
git commit -m "feat(storage): add Dexie schema and repository functions

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Sao lưu và khôi phục

**Files:**
- Create: `src/storage/backup.ts`
- Test: `tests/storage/backup.test.ts`

**Interfaces:**
- Consumes: `QuizDB` (db.ts); các kiểu trong `types.ts`.
- Produces:
  - `BACKUP_FORMAT = 'quiz-study-backup'`, `BACKUP_VERSION = 1`
  - `interface BackupFile { format: string; version: number; exportedAt: number; questions: Question[]; progress: ProgressRecord[]; attempts: AttemptRecord[]; settings: SettingsRecord | null }`
  - `class BackupError extends Error`
  - `exportBackup(db: QuizDB, now?: number): Promise<BackupFile>`
  - `parseBackup(json: string): BackupFile` (ném `BackupError` nếu hỏng/sai định dạng/phiên bản mới hơn)
  - `summarizeBackup(b: BackupFile): { questions: number; progress: number; attempts: number }`
  - `importBackup(db: QuizDB, backup: BackupFile): Promise<void>` (thay thế toàn bộ dữ liệu trong một giao dịch)

- [ ] **Step 1: Viết test thất bại**

`tests/storage/backup.test.ts`:
```ts
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QuizDB } from '../../src/storage/db';
import {
  BackupError,
  exportBackup,
  importBackup,
  parseBackup,
  summarizeBackup,
} from '../../src/storage/backup';
import {
  addQuestions,
  getProgressMap,
  listQuestions,
  recordAnswer,
  updateSettings,
} from '../../src/storage/repo';
import type { ImportItem, Question } from '../../src/domain/types';

const TODAY = '2026-12-10';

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
let other: QuizDB;
beforeEach(() => {
  db = new QuizDB(`src-${Math.random()}`);
  other = new QuizDB(`dst-${Math.random()}`);
});
afterEach(() => {
  db.close();
  other.close();
});

describe('sao lưu và khôi phục', () => {
  it('xuất rồi nhập sang CSDL khác cho dữ liệu y hệt', async () => {
    await addQuestions(db, [item('q1'), item('q2')], TODAY);
    await recordAnswer(db, 'q1', true, 2000, TODAY, 10);
    await updateSettings(db, { dailyGoal: 40 });

    const json = JSON.stringify(await exportBackup(db, 999));
    const backup = parseBackup(json);
    expect(backup).toMatchObject({ format: 'quiz-study-backup', version: 1, exportedAt: 999 });
    expect(summarizeBackup(backup)).toEqual({ questions: 2, progress: 2, attempts: 0 });

    await importBackup(other, backup);
    expect((await listQuestions(other)).map((q) => q.id).sort()).toEqual(['q1', 'q2']);
    expect((await getProgressMap(other)).get('q1')).toMatchObject({ correct: 1, answered: 1 });
    expect(await other.settings.get('main')).toMatchObject({ dailyGoal: 40 });
  });

  it('khôi phục thay thế dữ liệu hiện có', async () => {
    await addQuestions(db, [item('q1')], TODAY);
    const backup = parseBackup(JSON.stringify(await exportBackup(db)));

    await addQuestions(other, [item('old')], TODAY);
    await importBackup(other, backup);
    expect((await listQuestions(other)).map((q) => q.id)).toEqual(['q1']);
    expect((await getProgressMap(other)).has('old')).toBe(false);
  });
});

describe('parseBackup từ chối file không hợp lệ', () => {
  it('không phải JSON', () => {
    expect(() => parseBackup('xin chào')).toThrow(BackupError);
  });
  it('sai định danh định dạng', () => {
    expect(() => parseBackup(JSON.stringify({ format: 'khac', version: 1 }))).toThrow(BackupError);
  });
  it('phiên bản mới hơn bản app hiểu', () => {
    const json = JSON.stringify({
      format: 'quiz-study-backup',
      version: 99,
      exportedAt: 1,
      questions: [],
      progress: [],
      attempts: [],
      settings: null,
    });
    expect(() => parseBackup(json)).toThrow(/mới hơn/);
  });
  it('thiếu mảng dữ liệu', () => {
    const json = JSON.stringify({ format: 'quiz-study-backup', version: 1, exportedAt: 1 });
    expect(() => parseBackup(json)).toThrow(BackupError);
  });
  it('file lỗi không làm mất dữ liệu đang có', async () => {
    await addQuestions(db, [item('q1')], TODAY);
    expect(() => parseBackup('{"format":"quiz-study-backup","version":1}')).toThrow();
    expect(await listQuestions(db)).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Chạy test, xác nhận thất bại**

Run: `npx vitest run tests/storage/backup.test.ts`
Expected: FAIL (không tìm thấy module `backup`).

- [ ] **Step 3: Viết `src/storage/backup.ts`**

```ts
import type {
  AttemptRecord,
  ProgressRecord,
  Question,
  SettingsRecord,
} from '../domain/types';
import type { QuizDB } from './db';

export const BACKUP_FORMAT = 'quiz-study-backup';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  format: string;
  version: number;
  exportedAt: number;
  questions: Question[];
  progress: ProgressRecord[];
  attempts: AttemptRecord[];
  settings: SettingsRecord | null;
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

export async function exportBackup(db: QuizDB, now: number = Date.now()): Promise<BackupFile> {
  const [questions, progress, attempts, settings] = await Promise.all([
    db.questions.toArray(),
    db.progress.toArray(),
    db.attempts.toArray(),
    db.settings.get('main'),
  ]);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now,
    questions,
    progress,
    attempts,
    settings: settings ?? null,
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function parseBackup(json: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new BackupError('File không phải JSON hợp lệ');
  }
  if (!isRecord(data) || data.format !== BACKUP_FORMAT) {
    throw new BackupError('File không phải bản sao lưu của ứng dụng này');
  }
  if (typeof data.version !== 'number') {
    throw new BackupError('Bản sao lưu thiếu số phiên bản');
  }
  if (data.version > BACKUP_VERSION) {
    throw new BackupError(
      'Bản sao lưu được tạo bởi phiên bản mới hơn, hãy cập nhật ứng dụng trước khi khôi phục',
    );
  }
  for (const key of ['questions', 'progress', 'attempts'] as const) {
    if (!Array.isArray(data[key])) {
      throw new BackupError(`Bản sao lưu thiếu dữ liệu "${key}"`);
    }
  }
  const questions = data.questions as unknown[];
  if (!questions.every((q) => isRecord(q) && typeof q.id === 'string' && typeof q.text === 'string')) {
    throw new BackupError('Dữ liệu câu hỏi trong bản sao lưu bị hỏng');
  }
  return {
    format: BACKUP_FORMAT,
    version: data.version,
    exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : 0,
    questions: data.questions as Question[],
    progress: data.progress as ProgressRecord[],
    attempts: data.attempts as AttemptRecord[],
    settings: isRecord(data.settings) ? (data.settings as unknown as SettingsRecord) : null,
  };
}

export function summarizeBackup(b: BackupFile): {
  questions: number;
  progress: number;
  attempts: number;
} {
  return {
    questions: b.questions.length,
    progress: b.progress.length,
    attempts: b.attempts.length,
  };
}

/** Thay thế toàn bộ dữ liệu bằng bản sao lưu, trong một giao dịch duy nhất. */
export async function importBackup(db: QuizDB, backup: BackupFile): Promise<void> {
  await db.transaction('rw', db.questions, db.progress, db.attempts, db.settings, async () => {
    await Promise.all([
      db.questions.clear(),
      db.progress.clear(),
      db.attempts.clear(),
      db.settings.clear(),
    ]);
    await db.questions.bulkAdd(backup.questions);
    await db.progress.bulkAdd(backup.progress);
    await db.attempts.bulkAdd(backup.attempts);
    if (backup.settings) await db.settings.put({ ...backup.settings, key: 'main' });
  });
}
```

- [ ] **Step 4: Chạy test, xác nhận đạt**

Run: `npx vitest run tests/storage/backup.test.ts`
Expected: PASS (tất cả test).

- [ ] **Step 5: Commit**

```bash
git add src/storage/backup.ts tests/storage/backup.test.ts
git commit -m "feat(storage): add backup export, validation and restore

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Kiểm tra tổng và chốt kế hoạch 1

**Files:**
- Modify: không có (chỉ chạy kiểm tra)

**Interfaces:**
- Consumes: toàn bộ module ở các task trước.

- [ ] **Step 1: Chạy toàn bộ test**

Run: `npm test`
Expected: tất cả file test PASS, không test bị bỏ qua.

- [ ] **Step 2: Chạy typecheck và build**

Run: `npm run typecheck && npm run build`
Expected: không lỗi TypeScript; `vite build` hoàn tất và tạo `dist/`.

- [ ] **Step 3: Kiểm tra luồng nối các phần bằng một test tích hợp**

Tạo `tests/integration/import-to-review.test.ts`:
```ts
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { gradeQuestion } from '../../src/domain/grading';
import { parseLmsText } from '../../src/importer/lmsParser';
import { planImport } from '../../src/importer/plan';
import { exportBackup, importBackup, parseBackup } from '../../src/storage/backup';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions,
  getFingerprints,
  getProgressMap,
  listDueIds,
  listQuestions,
  recordAnswer,
} from '../../src/storage/repo';
import { COLLAPSED_SAMPLE } from '../fixtures/lms';

const TODAY = '2026-12-10';

describe('nhập đề → làm bài → lịch ôn → sao lưu/khôi phục', () => {
  it('chạy trọn luồng với 10 câu mẫu', async () => {
    const db = new QuizDB(`it-${Math.random()}`);
    const plan = planImport(parseLmsText(COLLAPSED_SAMPLE), await getFingerprints(db));
    expect(plan.toAdd).toHaveLength(10);
    await addQuestions(db, plan.toAdd, TODAY);

    // Câu 3 và 8 sai ở lần trước nên đến hạn ôn ngay hôm nay.
    const questions = await listQuestions(db);
    const byText = new Map(questions.map((q) => [q.id, q]));
    const dueToday = await listDueIds(db, TODAY);
    expect(dueToday).toHaveLength(2);

    // Trả lời đúng một câu đến hạn: chấm đúng, lên hộp 2, hẹn 3 ngày sau.
    const q = byText.get(dueToday[0])!;
    expect(gradeQuestion(q, q.correctIds)).toBe(true);
    await recordAnswer(db, q.id, true, 1500, TODAY, 1);
    expect((await getProgressMap(db)).get(q.id)).toMatchObject({
      box: 2,
      dueDate: '2026-12-13',
    });

    // Nhập lại cùng đề: toàn bộ bị coi là trùng.
    const again = planImport(parseLmsText(COLLAPSED_SAMPLE), await getFingerprints(db));
    expect(again.toAdd).toHaveLength(0);
    expect(again.duplicates).toHaveLength(10);

    // Sao lưu rồi khôi phục sang CSDL mới giữ nguyên tiến độ.
    const copy = new QuizDB(`it-copy-${Math.random()}`);
    await importBackup(copy, parseBackup(JSON.stringify(await exportBackup(db))));
    expect((await getProgressMap(copy)).get(q.id)).toMatchObject({ box: 2 });
    expect(await listQuestions(copy)).toHaveLength(10);

    db.close();
    copy.close();
  });
});
```

Run: `npx vitest run tests/integration`
Expected: PASS.

- [ ] **Step 4: Chạy lại toàn bộ và commit**

Run: `npm test && npm run typecheck`
Expected: tất cả PASS, không lỗi kiểu.

```bash
git add tests/integration
git commit -m "test: add end-to-end import, review and backup flow

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

**Kết quả kế hoạch 1:** thư viện logic hoàn chỉnh, có test, sẵn sàng cho giao diện ở kế hoạch 2.
