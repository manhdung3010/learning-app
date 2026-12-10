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
