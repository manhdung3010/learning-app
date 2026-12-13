import { decksFromParam, decksToParam, filterByDecks, type Deck } from './decks';
import { gradeQuestion } from './grading';
import { isDue } from './leitner';
import type { AttemptItem, ExamInfo, ProgressRecord, Question, UserAnswer } from './types';

export type Rng = () => number;

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export type PracticeSource = 'all' | 'unseen' | 'wrong' | 'flagged';
export const PRACTICE_SOURCES: PracticeSource[] = ['all', 'unseen', 'wrong', 'flagged'];
export const SOURCE_LABEL: Record<PracticeSource, string> = {
  all: 'Tất cả',
  unseen: 'Chưa làm',
  wrong: 'Từng sai',
  flagged: 'Đã gắn cờ',
};

export interface PracticeConfig {
  source: PracticeSource;
  order: 'sequential' | 'shuffle';
  /** null = tất cả */
  count: number | null;
  /** Chỉ lấy câu thuộc các bộ này; null/rỗng = trộn mọi bộ. */
  decks?: Deck[] | null;
}

export function matchesSource(p: ProgressRecord | undefined, source: PracticeSource): boolean {
  switch (source) {
    case 'all':
      return true;
    case 'unseen':
      return !p || (p.answered === 0 && p.box === 0);
    case 'wrong':
      return !!p && p.wrong > 0;
    case 'flagged':
      return !!p && p.flagged;
  }
}

export function countBySource(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
): Record<PracticeSource, number> {
  const out: Record<PracticeSource, number> = { all: 0, unseen: 0, wrong: 0, flagged: 0 };
  for (const q of questions) {
    for (const s of PRACTICE_SOURCES) {
      if (matchesSource(progress.get(q.id), s)) out[s]++;
    }
  }
  return out;
}

export function buildPracticeQueue(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  cfg: PracticeConfig,
  rng: Rng = Math.random,
): Question[] {
  const pool = filterByDecks(questions, cfg.decks).filter((q) => matchesSource(progress.get(q.id), cfg.source));
  const ordered = cfg.order === 'shuffle' ? shuffle(pool, rng) : pool;
  return cfg.count === null ? ordered : ordered.slice(0, Math.max(0, cfg.count));
}

export function practiceConfigToParams(cfg: PracticeConfig): URLSearchParams {
  const params = new URLSearchParams({
    src: cfg.source,
    order: cfg.order,
    n: cfg.count === null ? 'all' : String(cfg.count),
  });
  const decks = decksToParam(cfg.decks);
  if (decks) params.set('decks', decks);
  return params;
}

export function practiceConfigFromParams(p: URLSearchParams): PracticeConfig {
  const src = p.get('src');
  const n = p.get('n');
  const num = Number(n);
  const decks = decksFromParam(p.get('decks'));
  return {
    source: PRACTICE_SOURCES.includes(src as PracticeSource) ? (src as PracticeSource) : 'all',
    order: p.get('order') === 'shuffle' ? 'shuffle' : 'sequential',
    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,
    ...(decks ? { decks } : {}),
  };
}

export function buildReviewQueue(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  today: string,
): Question[] {
  const due: Array<{ q: Question; p: ProgressRecord }> = [];
  for (const q of questions) {
    const p = progress.get(q.id);
    if (p && p.box >= 1 && isDue(p.dueDate, today)) due.push({ q, p });
  }
  due.sort(
    (a, b) => (a.p.dueDate ?? '').localeCompare(b.p.dueDate ?? '') || a.p.box - b.p.box,
  );
  return due.map((d) => d.q);
}

export type FlashScope = 'due' | 'new' | 'all';

export function buildFlashcardQueue(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  today: string,
  scope: FlashScope,
  count: number | null,
  rng: Rng = Math.random,
  decks: Deck[] | null = null,
): Question[] {
  const scoped = filterByDecks(questions, decks);
  let pool: Question[];
  if (scope === 'due') pool = buildReviewQueue(scoped, progress, today);
  else if (scope === 'new') pool = shuffle(scoped.filter((q) => matchesSource(progress.get(q.id), 'unseen')), rng);
  else pool = shuffle(scoped, rng);
  return count === null ? pool : pool.slice(0, Math.max(0, count));
}

export function buildExamQueue(
  questions: Question[],
  count: number,
  rng: Rng = Math.random,
  decks: Deck[] | null = null,
): Question[] {
  return shuffle(filterByDecks(questions, decks), rng).slice(0, Math.max(0, count));
}

export function newExamInfo(questionIds: string[], minutes: number, now: number): ExamInfo {
  const limitMs = Math.round(minutes * 60_000);
  return { questionIds, limitMs, deadline: now + limitMs, answers: {}, flagged: [] };
}

export function isAnswered(a: UserAnswer | undefined): boolean {
  if (a === undefined) return false;
  return typeof a === 'string' ? a.trim() !== '' : a.length > 0;
}

export function scoreExam(
  questions: Question[],
  info: ExamInfo,
  durationMs: number,
): { items: AttemptItem[]; correct: number; answered: number } {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const ids = info.questionIds.filter((id) => byId.has(id));
  const each = ids.length === 0 ? 0 : Math.round(durationMs / ids.length);
  const items: AttemptItem[] = [];
  let correct = 0;
  let answered = 0;
  for (const id of ids) {
    const q = byId.get(id)!;
    const given = info.answers[id];
    const did = isAnswered(given);
    const ok = did && gradeQuestion(q, given as UserAnswer);
    if (did) answered++;
    if (ok) correct++;
    items.push({
      questionId: id,
      answer: did ? (given as UserAnswer) : q.type === 'fill' ? '' : [],
      correct: ok,
      ms: each,
    });
  }
  return { items, correct, answered };
}

export function remainingMs(deadline: number, now: number): number {
  return Math.max(0, deadline - now);
}

export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Điểm thang 10, làm tròn 1 chữ số thập phân. */
export function scoreOutOf10(correct: number, total: number): number {
  return total === 0 ? 0 : Math.round((correct / total) * 100) / 10;
}

export function formatScore10(correct: number, total: number): string {
  return scoreOutOf10(correct, total).toFixed(1).replace('.', ',');
}

export function correctAnswerTexts(q: Question): string[] {
  if (q.type === 'fill') return q.acceptedAnswers;
  const ok = new Set(q.correctIds);
  return q.choices.filter((c) => ok.has(c.id)).map((c) => c.text);
}

export function summarizeItems(items: AttemptItem[]): {
  correct: number;
  wrong: number;
  total: number;
  totalMs: number;
} {
  const correct = items.filter((i) => i.correct).length;
  return {
    correct,
    wrong: items.length - correct,
    total: items.length,
    totalMs: items.reduce((s, i) => s + (Number.isFinite(i.ms) ? i.ms : 0), 0),
  };
}
