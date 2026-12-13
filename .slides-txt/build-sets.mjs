// Dựng 2 bộ câu hỏi: slide (ext-ch*.json → expandedQuestions.json) và PDF (doc-ch*.json → docQuestions.json)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const DIR = 'D:/learning/.slides-txt/';
const OUT = 'D:/learning/src/data/';

const normalizeLoose = (s) =>
  s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const fingerprint = (text, choices) =>
  `${normalizeLoose(text)}||${choices.map(normalizeLoose).sort().join('|')}`;

function build(prefix, filePrefix, outName) {
  const rows = [];
  const seen = new Set();
  let skipped = 0;
  const perChapter = {};
  for (let ch = 1; ch <= 6; ch++) {
    const f = `${DIR}${filePrefix}${ch}.json`;
    if (!existsSync(f)) { console.log(`THIẾU ${f}`); continue; }
    const arr = JSON.parse(readFileSync(f, 'utf8'));
    perChapter[ch] = 0;
    for (const q of arr) {
      const ok =
        q.text && Array.isArray(q.choices) && q.choices.length === 4 &&
        q.choices.every((c, i) => c.id === 'abcd'[i] && c.text) &&
        Array.isArray(q.correctIds) && q.correctIds.length === 1 &&
        'abcd'.includes(q.correctIds[0]);
      if (!ok) { skipped++; console.log(`BỎ (sai định dạng) ${filePrefix}${ch}: ${String(q.text).slice(0, 50)}`); continue; }
      const fp = fingerprint(q.text, q.choices.map((c) => c.text));
      if (seen.has(fp)) { skipped++; continue; }
      seen.add(fp);
      rows.push({
        id: `${prefix}-${String(rows.length + 1).padStart(3, '0')}`,
        type: 'single',
        text: q.text.trim(),
        choices: q.choices.map((c) => ({ id: c.id, text: c.text.trim() })),
        correctIds: q.correctIds,
        acceptedAnswers: [],
        explanation: (q.explanation ?? '').trim(),
        fingerprint: fp,
        previousResult: null,
      });
      perChapter[ch]++;
    }
  }
  writeFileSync(OUT + outName, JSON.stringify(rows, null, 2) + '\n', 'utf8');
  console.log(`${outName}: ${rows.length} câu (bỏ ${skipped}) theo chương`, perChapter);
  return rows;
}

const which = process.argv[2] ?? 'all';
if (which === 'all' || which === 'slide') build('ext-ktct', 'ext-ch', 'expandedQuestions.json');
if (which === 'all' || which === 'doc') build('doc-ktct', 'doc-ch', 'docQuestions.json');
