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
  for (let i = 0; i < 6; i++) {
    try { fs.writeFileSync(file, t, 'utf8'); console.log('patched', file); return; }
    catch (e) { if (i === 5) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 700); }
  }
}

patch('src/features/shared/DeckPicker.tsx', [[
  "  const active = selected ?? available;\n\n  function toggle(d: Deck) {\n    const has = active.includes(d);\n    // Bỏ bộ cuối cùng thì quay về trộn tất cả thay vì rỗng.\n    const next = has ? active.filter((x) => x !== d) : [...active, d];\n    onChange(normalizeDecks(next, available));\n  }",
  "\n  function toggle(d: Deck) {\n    // Đang trộn tất cả: bấm một bộ nghĩa là chỉ học riêng bộ đó.\n    if (selected === null) {\n      onChange([d]);\n      return;\n    }\n    const next = selected.includes(d) ? selected.filter((x) => x !== d) : [...selected, d];\n    // Bỏ hết hoặc chọn đủ mọi bộ thì quay về trộn tất cả.\n    onChange(normalizeDecks(next, available));\n  }",
]]);

// ---------- Luyện tập ----------
patch('src/features/practice/PracticeScreen.tsx', [
  [
    "import { useState } from 'react';",
    "import { useState } from 'react';\nimport { filterByDecks } from '../../domain/decks';\nimport { DeckPicker } from '../shared/DeckPicker';",
  ],
  [
    "  const counts = countBySource(questions, progress);\n\n  if (questions.length === 0) {",
    "  const scoped = filterByDecks(questions, cfg.decks);\n  const counts = countBySource(scoped, progress);\n\n  if (questions.length === 0) {",
  ],
  [
    "      <Card className=\"space-y-4\">\n        <DecorSticker />\n        <div role=\"group\" aria-label=\"Nguồn câu hỏi\"",
    "      <Card className=\"space-y-4\">\n        <DecorSticker />\n        <DeckPicker\n          questions={questions}\n          selected={cfg.decks ?? null}\n          onChange={(decks) => setCfg({ ...cfg, decks })}\n        />\n        <div role=\"group\" aria-label=\"Nguồn câu hỏi\"",
  ],
]);

// ---------- Flashcard ----------
patch('src/features/flashcard/FlashcardScreen.tsx', [
  [
    "import { useState } from 'react';",
    "import { useState } from 'react';\nimport { filterByDecks, type Deck } from '../../domain/decks';\nimport { DeckPicker } from '../shared/DeckPicker';",
  ],
  [
    "  const [count, setCount] = useState<number | null>(20);\n",
    "  const [count, setCount] = useState<number | null>(20);\n  const [decks, setDecks] = useState<Deck[] | null>(null);\n",
  ],
  [
    "  const sizes: Record<FlashScope, number> = {\n    due: buildFlashcardQueue(questions, progress, today, 'due', null).length,\n    new: countBySource(questions, progress).unseen,\n    all: questions.length,\n  };",
    "  const scoped = filterByDecks(questions, decks);\n  const sizes: Record<FlashScope, number> = {\n    due: buildFlashcardQueue(scoped, progress, today, 'due', null).length,\n    new: countBySource(scoped, progress).unseen,\n    all: scoped.length,\n  };",
  ],
  [
    "        <DecorSticker />\n        <div role=\"group\" aria-label=\"Nguồn thẻ\"",
    "        <DecorSticker />\n        <DeckPicker questions={questions} selected={decks} onChange={setDecks} />\n        <div role=\"group\" aria-label=\"Nguồn thẻ\"",
  ],
  [
    "flashConfigToParams({ scope, count })",
    "flashConfigToParams({ scope, count, decks })",
  ],
]);

// ---------- Thi thử ----------
patch('src/features/exam/ExamScreen.tsx', [
  [
    "import { useCallback, useEffect, useRef, useState } from 'react';",
    "import { useCallback, useEffect, useRef, useState } from 'react';\nimport { filterByDecks, type Deck } from '../../domain/decks';\nimport { DeckPicker } from '../shared/DeckPicker';",
  ],
  [
    "  const [minutes, setMinutes] = useState(30);\n",
    "  const [minutes, setMinutes] = useState(30);\n  const [decks, setDecks] = useState<Deck[] | null>(null);\n",
  ],
  [
    "  const total = count === null ? questions.length : Math.min(count, questions.length);",
    "  const poolSize = filterByDecks(questions, decks).length;\n  const total = count === null ? poolSize : Math.min(count, poolSize);",
  ],
  [
    "buildExamQueue(questions, total);",
    "buildExamQueue(questions, total, Math.random, decks);",
  ],
  [
    "        <DecorSticker />\n        <div role=\"group\" aria-label=\"Số câu\"",
    "        <DecorSticker />\n        <DeckPicker questions={questions} selected={decks} onChange={setDecks} />\n        <div role=\"group\" aria-label=\"Số câu\"",
  ],
  [
    "{c === null ? `Tất cả (${questions.length})` : c}",
    "{c === null ? `Tất cả (${poolSize})` : c}",
  ],
  [
    "disabled={!!resumable || attempts === null}",
    "disabled={!!resumable || attempts === null || total === 0}",
  ],
]);
