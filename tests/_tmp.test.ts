import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { parseLmsText } from '../src/importer/lmsParser';
import { planImport } from '../src/importer/plan';
it('x', () => {
  const raw = readFileSync('_raw.txt','utf8').replace(/^\uFEFF/,'');
  const qs = parseLmsText(raw);
  console.log('total', qs.length);
  for (const q of qs.filter(q=>q.issues.length||q.warnings.length)) console.log(q.number, JSON.stringify(q.issues), JSON.stringify(q.warnings), q.text.slice(0,60));
  const types: Record<string,number> = {}; qs.forEach(q=>types[q.type]=(types[q.type]||0)+1); console.log(JSON.stringify(types));
  const plan = planImport(qs, new Set());
  console.log('add', plan.toAdd.length, 'dup', plan.duplicates.length, 'invalid', plan.invalid.length);
  writeFileSync('_parsed.json', JSON.stringify(plan.toAdd.map(i=>i.question),null,1));
});
