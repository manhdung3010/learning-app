import { readFileSync } from 'node:fs';
const norm = s => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
const rows = JSON.parse(readFileSync('../src/data/docQuestions.json','utf8'));
const perCh = {1:46,2:44,3:46,4:46,5:52,6:60};
let idx = 0; const out = [];
for (const [ch,n] of Object.entries(perCh)) {
  const src = norm(readFileSync(`chuong-${ch}.txt`,'utf8'));
  const srcWords = new Set(src.split(' '));
  for (let i=0;i<n;i++,idx++) {
    const q = rows[idx];
    const ans = q.choices.find(c=>c.id===q.correctIds[0]).text;
    const nums = (norm(ans+' '+q.text).match(/\b\d+\b/g)||[]);
    const missingNums = [...new Set(nums)].filter(x=>!(' '+src+' ').includes(' '+x+' '));
    const aw = norm(ans).split(' ').filter(w=>w.length>3);
    const cover = aw.length? aw.filter(w=>srcWords.has(w)).length/aw.length : 1;
    if (missingNums.length || cover < 0.7) out.push({ch, i, id:q.id, cover:+cover.toFixed(2), missingNums, text:q.text.slice(0,90), ans:ans.slice(0,80)});
  }
}
console.log('nghi vấn:', out.length, '/', idx);
const byCh = {}; out.forEach(o=>byCh[o.ch]=(byCh[o.ch]||0)+1); console.log(byCh);
out.forEach(o=>console.log(`ch${o.ch} #${o.i} cover=${o.cover} thiếuSố=[${o.missingNums}] | ${o.text} => ${o.ans}`));
