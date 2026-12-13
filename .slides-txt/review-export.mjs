import { readFileSync, writeFileSync } from 'node:fs';

const norm = (s) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['của', 'và', 'là', 'các', 'những', 'một', 'trong', 'được', 'cho', 'với', 'có', 'không', 'này', 'khi', 'để', 'như', 'theo', 'nào', 'đến', 'từ', 'về', 'sau', 'đây', 'nên', 'thì', 'bởi', 'vì']);
const toks = (s) => norm(s).split(' ').filter((w) => w.length > 1 && !STOP.has(w));

const rows = JSON.parse(readFileSync('../src/data/docQuestions.json', 'utf8'));
const perCh = { 1: 46, 2: 44, 3: 46, 4: 46, 5: 52, 6: 60 };
const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
const out = [['STT', 'ID', 'Chương', 'Câu hỏi', 'A', 'B', 'C', 'D', 'Đáp án đúng', 'Giải thích', 'Đoạn trích nguồn (tự tìm)', 'Độ khớp nguồn', 'Mức rà soát', 'Duyệt (Đạt/Sửa/Xoá)', 'Ghi chú'].map(q).join(',')];
const md = ['# Rà soát bộ câu hỏi từ tài liệu PDF', '', 'Cột "Độ khớp" là tỉ lệ từ khoá của đáp án đúng + câu hỏi xuất hiện trong đoạn trích. Dưới 55% nên xem kỹ.', ''];
let idx = 0, low = 0;
for (const [ch, n] of Object.entries(perCh)) {
  const lines = readFileSync(`chuong-${ch}.txt`, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const wins = lines.map((_, i) => lines.slice(i, i + 4).join(' '));
  const winSets = wins.map((w) => new Set(toks(w)));
  md.push(`## Chương ${ch}`, '');
  for (let i = 0; i < n; i++, idx++) {
    const r = rows[idx];
    const correct = r.choices.find((c) => c.id === r.correctIds[0]);
    const key = [...new Set(toks(r.text + ' ' + correct.text))];
    let best = 0, bi = 0;
    winSets.forEach((s, k) => {
      const hit = key.filter((t) => s.has(t)).length;
      if (hit > best) { best = hit; bi = k; }
    });
    const cover = key.length ? best / key.length : 0;
    const level = cover < 0.55 ? 'XEM KỸ' : cover < 0.75 ? 'Xem lại' : 'Khớp tốt';
    if (cover < 0.55) low++;
    const excerpt = wins[bi].slice(0, 700);
    const L = (id) => r.choices.find((c) => c.id === id).text;
    out.push([idx + 1, r.id, ch, r.text, L('a'), L('b'), L('c'), L('d'), r.correctIds[0].toUpperCase(), r.explanation, excerpt, `${Math.round(cover * 100)}%`, level, '', ''].map(q).join(','));
    md.push(`### ${r.id} · ${level} (${Math.round(cover * 100)}%)`, `**${r.text}**`, ...r.choices.map((c) => `- ${c.id === r.correctIds[0] ? '**✔ ' : ''}${c.id.toUpperCase()}. ${c.text}${c.id === r.correctIds[0] ? '**' : ''}`), `> Nguồn: ${excerpt}`, '');
  }
}
writeFileSync('docReview.csv', '\uFEFF' + out.join('\r\n'), 'utf8');
writeFileSync('docReview.md', md.join('\n'), 'utf8');
console.log('đã xuất', idx, 'câu; mức XEM KỸ:', low);
