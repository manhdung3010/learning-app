import fs from 'node:fs';

function patch(file, pairs) {
  let t = fs.readFileSync(file, 'utf8');
  const crlf = t.includes('\r\n');
  if (crlf) t = t.replace(/\r\n/g, '\n');
  for (const [o, n] of pairs) {
    if (!t.includes(o)) throw new Error(`${file}: không thấy:\n${o}`);
    t = t.replace(o, () => n);
  }
  if (crlf) t = t.replace(/\n/g, '\r\n');
  fs.writeFileSync(file, t, 'utf8');
  console.log('patched', file);
}

patch('src/domain/session.ts', [
  [
    "import { gradeQuestion } from './grading';",
    "import { decksFromParam, decksToParam, filterByDecks, type Deck } from './decks';\nimport { gradeQuestion } from './grading';",
  ],
  [
    "  /** null = tất cả */\n  count: number | null;\n}\n\nexport function matchesSource",
    "  /** null = tất cả */\n  count: number | null;\n  /** Chỉ lấy câu thuộc các bộ này; null/rỗng = trộn mọi bộ. */\n  decks?: Deck[] | null;\n}\n\nexport function matchesSource",
  ],
  [
    "  const pool = questions.filter((q) => matchesSource(progress.get(q.id), cfg.source));",
    "  const pool = filterByDecks(questions, cfg.decks).filter((q) => matchesSource(progress.get(q.id), cfg.source));",
  ],
  [
    "export function practiceConfigToParams(cfg: PracticeConfig): URLSearchParams {\n  return new URLSearchParams({\n    src: cfg.source,\n    order: cfg.order,\n    n: cfg.count === null ? 'all' : String(cfg.count),\n  });\n}",
    "export function practiceConfigToParams(cfg: PracticeConfig): URLSearchParams {\n  const params = new URLSearchParams({\n    src: cfg.source,\n    order: cfg.order,\n    n: cfg.count === null ? 'all' : String(cfg.count),\n  });\n  const decks = decksToParam(cfg.decks);\n  if (decks) params.set('decks', decks);\n  return params;\n}",
  ],
  [
    "    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,\n  };\n}\n\nexport function buildReviewQueue",
    "    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,\n    decks: decksFromParam(p.get('decks')),\n  };\n}\n\nexport function buildReviewQueue",
  ],
  [
    "  count: number | null,\n  rng: Rng = Math.random,\n): Question[] {\n  let pool: Question[];\n  if (scope === 'due') pool = buildReviewQueue(questions, progress, today);\n  else if (scope === 'new') pool = shuffle(questions.filter((q) => matchesSource(progress.get(q.id), 'unseen')), rng);\n  else pool = shuffle(questions, rng);",
    "  count: number | null,\n  rng: Rng = Math.random,\n  decks: Deck[] | null = null,\n): Question[] {\n  const scoped = filterByDecks(questions, decks);\n  let pool: Question[];\n  if (scope === 'due') pool = buildReviewQueue(scoped, progress, today);\n  else if (scope === 'new') pool = shuffle(scoped.filter((q) => matchesSource(progress.get(q.id), 'unseen')), rng);\n  else pool = shuffle(scoped, rng);",
  ],
  [
    "export function buildExamQueue(questions: Question[], count: number, rng: Rng = Math.random): Question[] {\n  return shuffle(questions, rng).slice(0, Math.max(0, count));",
    "export function buildExamQueue(\n  questions: Question[],\n  count: number,\n  rng: Rng = Math.random,\n  decks: Deck[] | null = null,\n): Question[] {\n  return shuffle(filterByDecks(questions, decks), rng).slice(0, Math.max(0, count));",
  ],
]);

patch('src/features/flashcard/config.ts', [
  [
    "import type { FlashScope } from '../../domain/session';",
    "import { decksFromParam, decksToParam, type Deck } from '../../domain/decks';\nimport type { FlashScope } from '../../domain/session';",
  ],
  ["  count: number | null;\n}", "  count: number | null;\n  decks?: Deck[] | null;\n}"],
  [
    "  return new URLSearchParams({ scope: c.scope, n: c.count === null ? 'all' : String(c.count) });",
    "  const params = new URLSearchParams({ scope: c.scope, n: c.count === null ? 'all' : String(c.count) });\n  const decks = decksToParam(c.decks);\n  if (decks) params.set('decks', decks);\n  return params;",
  ],
  [
    "    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,\n  };",
    "    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,\n    decks: decksFromParam(p.get('decks')),\n  };",
  ],
]);

patch('src/features/flashcard/FlashcardRun.tsx', [
  [
    "buildFlashcardQueue(questions, progress, today, cfg.scope, cfg.count);",
    "buildFlashcardQueue(questions, progress, today, cfg.scope, cfg.count, Math.random, cfg.decks ?? null);",
  ],
]);
