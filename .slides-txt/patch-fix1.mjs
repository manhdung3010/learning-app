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
// Chỉ thêm khóa decks khi thực sự có lọc → tương thích dữ liệu/URL cũ.
patch('src/domain/session.ts', [[
  "  return {\n    source: PRACTICE_SOURCES.includes(src as PracticeSource) ? (src as PracticeSource) : 'all',\n    order: p.get('order') === 'shuffle' ? 'shuffle' : 'sequential',\n    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,\n    decks: decksFromParam(p.get('decks')),\n  };",
  "  const decks = decksFromParam(p.get('decks'));\n  return {\n    source: PRACTICE_SOURCES.includes(src as PracticeSource) ? (src as PracticeSource) : 'all',\n    order: p.get('order') === 'shuffle' ? 'shuffle' : 'sequential',\n    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,\n    ...(decks ? { decks } : {}),\n  };",
]]);
patch('src/features/flashcard/config.ts', [[
  "  return {\n    scope: SCOPES.includes(scope as FlashScope) ? (scope as FlashScope) : 'due',\n    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,\n    decks: decksFromParam(p.get('decks')),\n  };",
  "  const decks = decksFromParam(p.get('decks'));\n  return {\n    scope: SCOPES.includes(scope as FlashScope) ? (scope as FlashScope) : 'due',\n    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,\n    ...(decks ? { decks } : {}),\n  };",
]]);
