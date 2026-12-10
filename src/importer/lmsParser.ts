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
  /** Tách theo dòng (không phải dạng dính liền). */
  lines?: boolean;
}

const STATUS_RE = /^\s*(Đúng một phần|Đúng|Sai|Chưa trả lời|Chưa hoàn thành|Hoàn thành|Đã trả lời)/;
const FLAG_RE =
  /^\s*(?:Đạt điểm\s*[\d.,]+(?:\s*trên\s*[\d.,]+)?)?\s*(?:Không gắn cờ|Đã gắn cờ)?\s*(?:Đặt cờ|Bỏ cờ)?\s*(?:Đoạn văn câu hỏi)?\s*/;
const ANSWER_RE = /(Các )?đáp án đúng là\s*:?\s*([\s\S]*)$/i;
const HEADER_MARK = 'Đoạn văn câu hỏi';
const MARKER_RE = new RegExp(
  // Dấu "Câu hỏi N" thật: (trạng thái tuỳ chọn) rồi bắt buộc một từ khoá tiêu đề.
  'Câu hỏi\\s*(\\d+)(?=\\s*(?:(?:Đúng một phần|Đúng|Sai|Chưa trả lời|Chưa hoàn thành|Hoàn thành|Đã trả lời)\\s*)?(?:Đạt điểm|Điểm|Không gắn cờ|Đã gắn cờ|Đặt cờ|Bỏ cờ|Đoạn văn câu hỏi))',
  'g',
);
const QUOTES_RE = /^["'“”‘’]+|["'“”‘’]+$/g;

function collapseSpaces(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

function splitBlocks(text: string): { number: number; body: string }[] {
  const marks = [...text.matchAll(MARKER_RE)].map((m) => ({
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
      lines: true,
    };
  }
  return null;
}

/**
 * Dạng dính liền: "…đây?a.Sản xuấtb.Dịch vục.Lưu thông…". Thử mọi vị trí hợp lệ
 * của "a." "b." "c." "d." và chọn cách tách làm cho đáp án đúng khớp một lựa chọn.
 * Dùng quy hoạch động có nhớ (đếm số cách tách thay vì duyệt từng cách) nên chi phí
 * là đa thức nhỏ theo số ứng viên, không còn là tích của 4 vòng lặp lồng nhau.
 */
function extractCollapsed(main: string, answers: string[]): Extracted | null {
  const cands = ['a', 'b', 'c', 'd'].map((l) =>
    [...main.matchAll(new RegExp(`${l}\\.`, 'g'))].map((m) => m.index!),
  );
  if (cands.some((c) => c.length === 0)) return null;

  const wanted = answers.map(normalizeLoose);
  const trackable = wanted.length > 0 && wanted.length <= 4;
  const full = (1 << wanted.length) - 1;

  // Văn bản chuẩn hoá của từng đoạn [p+2, q), nhớ lại để không tính lặp.
  const segCache = new Map<number, { text: string; mask: number }>();
  const seg = (p: number, q: number) => {
    const key = p * (main.length + 1) + q;
    let v = segCache.get(key);
    if (!v) {
      const text = collapseSpaces(main.slice(p + 2, q));
      const norm = normalizeLoose(text);
      let mask = 0;
      wanted.forEach((w, j) => {
        if (w === norm) mask |= 1 << j;
      });
      v = { text, mask };
      segCache.set(key, v);
    }
    return v;
  };

  // Số cách tách hợp lệ (mọi lựa chọn không rỗng) từ ứng viên k của nhãn i trở đi.
  // track=true: chỉ đếm cách tách mà mọi đáp án đều khớp một lựa chọn (điểm 1).
  const memo = new Map<string, number>();
  const count = (i: number, k: number, mask: number, track: boolean): number => {
    const key = `${track ? 1 : 0}|${i}|${k}|${track ? mask : 0}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    const p = cands[i][k];
    let total = 0;
    if (i === 3) {
      const s = seg(p, main.length);
      if (s.text !== '') total = track ? ((mask | s.mask) === full ? 1 : 0) : 1;
    } else {
      cands[i + 1].forEach((q, k2) => {
        if (q <= p) return;
        const s = seg(p, q);
        if (s.text === '') return;
        total += count(i + 1, k2, track ? mask | s.mask : 0, track);
      });
    }
    memo.set(key, total);
    return total;
  };

  const sum = (track: boolean) =>
    cands[0].reduce((acc, _p, k) => acc + count(0, k, 0, track), 0);

  const scored = trackable ? sum(true) : 0;
  const track = scored > 0;
  const ties = track ? scored : sum(false);
  if (ties === 0) return null;

  // Dựng lại cách tách đầu tiên (theo thứ tự vị trí) đạt điểm tốt nhất.
  const pos: number[] = [];
  let mask = 0;
  let k = cands[0].findIndex((_p, kk) => count(0, kk, 0, track) > 0);
  for (let i = 0; i < 4; i++) {
    const p = cands[i][k];
    pos.push(p);
    if (i === 3) break;
    let next = -1;
    for (let k2 = 0; k2 < cands[i + 1].length; k2++) {
      const q = cands[i + 1][k2];
      if (q <= p) continue;
      const s = seg(p, q);
      if (s.text === '') continue;
      if (count(i + 1, k2, track ? mask | s.mask : 0, track) > 0) {
        next = k2;
        mask |= s.mask;
        break;
      }
    }
    k = next;
  }
  const options = pos.map((p, i) => seg(p, i < 3 ? pos[i + 1] : main.length).text);
  return { stem: collapseSpaces(main.slice(0, pos[0])), options, ambiguous: ties > 1 };
}

function parseBlock(number: number, rawBody: string): ParsedQuestion {
  const issues: string[] = [];
  const warnings: string[] = [];

  let body = rawBody;
  let previousResult: PreviousResult = null;
  const status = STATUS_RE.exec(body);
  if (status) {
    previousResult =
      status[1] === 'Đúng'
        ? 'correct'
        : status[1] === 'Sai' || status[1] === 'Đúng một phần'
          ? 'wrong'
          : null;
    body = body.slice(status[0].length);
  }
  if (
    (body.match(/đáp án đúng là/gi) ?? []).length > 1 ||
    /^\s*Câu hỏi\s*\d+\s*$/m.test(body)
  ) {
    issues.push('Khối này có thể chứa nhiều câu hỏi (bị gộp), hãy kiểm tra và tách lại văn bản gốc');
  }
  const answerAt = ANSWER_RE.exec(body)?.index ?? body.length;
  const markAt = body.indexOf(HEADER_MARK);
  if (markAt >= 0 && markAt < answerAt && markAt < 200) {
    body = body.slice(markAt + HEADER_MARK.length);
  } else {
    body = body.replace(FLAG_RE, '');
  }

  const answerMatch = ANSWER_RE.exec(body);
  const feedbackIdx = body.lastIndexOf('Phản hồi');
  const mainEnd = feedbackIdx >= 0 ? feedbackIdx : answerMatch ? answerMatch.index : body.length;
  const main = body.slice(0, mainEnd).trim();

  const multiLabel = Boolean(answerMatch && answerMatch[1]);
  const answerRaw = answerMatch ? answerMatch[2].trim().replace(/\.$/, '').replace(QUOTES_RE, '').trim() : '';
  if (!answerRaw) issues.push('Thiếu dòng "Đáp án đúng là"');

  const wholeAnswer = collapseSpaces(answerRaw);
  const answerLines = answerRaw.split('\n').map(collapseSpaces).filter(Boolean);
  const answers = multiLabel || !answerRaw ? [] : [...new Set([wholeAnswer, ...answerLines])];

  const extracted = extractByLines(main) ?? extractCollapsed(main, answers);

  if (!extracted) {
    const tfAnswer = normalizeLoose(wholeAnswer);
    if (!multiLabel && answerRaw && (tfAnswer === 'đúng' || tfAnswer === 'sai') && collapseSpaces(main)) {
      const looks = /(?<![\p{L}\d])a\.[\s\S]*b\./u.test(main);
      if (!looks) {
        const tfStem = collapseSpaces(main).replace(/(Chọn một( hoặc nhiều)?:)?\s*Đúng\s*Sai\s*$/, '').trim();
        if (!tfStem) issues.push('Thiếu nội dung câu hỏi');
        return {
          number,
          type: 'truefalse',
          text: tfStem,
          choices: [
            { id: 'a', text: 'Đúng' },
            { id: 'b', text: 'Sai' },
          ],
          correctIds: [tfAnswer === 'đúng' ? 'a' : 'b'],
          acceptedAnswers: [],
          explanation: '',
          previousResult,
          issues,
          warnings,
        };
      }
    }
    const looksLikeOptions = /(?<![\p{L}\d])a\.[\s\S]*b\./u.test(main);
    if (looksLikeOptions) {
      issues.push(
        'Có vẻ có lựa chọn nhưng không tách được tự động (dạng dính liền chỉ hỗ trợ đúng 4 lựa chọn a–d); hãy sửa tay trong bản xem trước',
      );
    } else if (answerRaw) {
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
      // Khớp lựa chọn dài nhất trước và cắt đoạn đã khớp khỏi đáp án, tránh khớp nhầm chuỗi con.
      let rest = ` ${normalizeLoose(answerRaw)} `;
      const hit = new Set<string>();
      [...choices]
        .map((c) => ({ c, n: normalizeLoose(c.text) }))
        .filter((x) => x.n !== '')
        .sort((x, y) => y.n.length - x.n.length)
        .forEach(({ c, n }) => {
          const at = rest.indexOf(` ${n} `);
          if (at < 0) return;
          hit.add(c.id);
          rest = `${rest.slice(0, at)} ${rest.slice(at + n.length + 2)}`;
        });
      correctIds = choices.filter((c) => hit.has(c.id)).map((c) => c.id);
      if (correctIds.length > 0 && rest.trim() !== '') {
        issues.push(`Đáp án có phần không khớp lựa chọn nào: "${rest.trim()}"`);
      }
    } else {
      const wanted = new Set(answers.map(normalizeLoose));
      correctIds = choices.filter((c) => wanted.has(normalizeLoose(c.text))).map((c) => c.id);
    }
    if (correctIds.length === 0) issues.push('Đáp án đúng không khớp với lựa chọn nào');
  }

  const last = extracted.options[extracted.options.length - 1] ?? '';
  const lastIsAnswer = answers.map(normalizeLoose).includes(normalizeLoose(last));
  if (
    !extracted.lines &&
    !lastIsAnswer &&
    /(?<![\p{L}\d])e\.\s*\S|\p{L}e\.\S/u.test(last)
  ) {
    // Quy tắc: tên miền (vd. "google.com") khớp mẫu "le.c" nhưng không phải lựa chọn e,
    // nên chỉ cảnh báo khi đã có đáp án khớp; các trường hợp khác vẫn chặn bằng issue.
    const msg =
      'Có thể có lựa chọn e (dạng dính liền chỉ hỗ trợ a–d); hãy kiểm tra và sửa tay trong bản xem trước';
    if (correctIds.length > 0 && /^\S+\.(com|net|org|vn|io|edu|gov|info|app|dev|co|uk)$/i.test(last.trim())) {
      warnings.push(msg);
    } else {
      issues.push(msg);
    }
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
  let prev = 0;
  const seen = new Set<number>();
  return splitBlocks(text).map((b) => {
    const q = parseBlock(b.number, b.body);
    if (seen.has(b.number)) {
      q.issues.push(`Số câu ${b.number} bị trùng trong lần dán này`);
    } else if (b.number < prev) {
      q.issues.push(`Số câu ${b.number} sai thứ tự (đi lùi so với câu ${prev})`);
    }
    seen.add(b.number);
    prev = Math.max(prev, b.number);
    return q;
  });
}
