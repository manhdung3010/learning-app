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

patch('src/App.tsx', [
  ["import { renderRoute } from './app/routes';", "import { renderRoute } from './app/routes';\nimport { useAutoLoadDocSet } from './data/autoload';"],
  ["  const { loading, error } = useAppData();\n", "  const { loading, error } = useAppData();\n  useAutoLoadDocSet();\n"],
]);

patch('src/features/welcome/WelcomeScreen.tsx', [
  ["import { seedItems, newSeedItems, SEED_TITLE } from '../../data/seed';", "import { markDocLoaded } from '../../data/autoload';\nimport { newDocItems } from '../../data/doc';\nimport { seedItems, newSeedItems, SEED_TITLE } from '../../data/seed';"],
  [
    "      const items = newSeedItems(\n        new Set(questions.map((q) => q.fingerprint)),\n        new Set(questions.map((q) => q.id)),\n      );\n      if (items.length > 0) await addQuestions(db, items, todayString());",
    "      const fps = new Set(questions.map((q) => q.fingerprint));\n      const ids = new Set(questions.map((q) => q.id));\n      const items = [...newSeedItems(fps, ids), ...newDocItems(fps, ids)];\n      if (items.length > 0) await addQuestions(db, items, todayString());\n      markDocLoaded();",
  ],
]);
