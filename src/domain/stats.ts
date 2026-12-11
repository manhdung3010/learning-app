import { addDays, todayString } from './dates';
import { statusOf } from './leitner';
import type { AttemptRecord, ProgressRecord, Question, SettingsRecord } from './types';

const DAY_MS = 86_400_000;
const BACKUP_REMINDER_DAYS = 7;
const UNSAVED_ANSWER_THRESHOLD = 20;

export interface ProgressBreakdown {
  total: number;
  unseen: number;
  learning: number;
  mastered: number;
}

export function computeBreakdown(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
): ProgressBreakdown {
  let unseen = 0;
  let learning = 0;
  let mastered = 0;
  for (const q of questions) {
    const p = progress.get(q.id);
    const st = statusOf(p?.box ?? 0);
    if (st === 'mastered') mastered++;
    else if (st === 'learning') learning++;
    else unseen++;
  }
  return { total: questions.length, unseen, learning, mastered };
}

export function computeEffectiveStreak(
  lastStudyDate: string | null,
  streak: number,
  today: string,
): number {
  if (!lastStudyDate || streak <= 0) return 0;
  if (lastStudyDate === today || lastStudyDate === addDays(today, -1)) return streak;
  return 0;
}

export function daysSinceStudy(lastStudyDate: string | null, today: string): number | null {
  if (!lastStudyDate) return null;
  const a = Date.parse(`${lastStudyDate}T00:00:00Z`);
  const b = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.round((b - a) / DAY_MS));
}

function attemptDate(a: AttemptRecord): string {
  return todayString(new Date(a.finishedAt ?? a.startedAt));
}

function completedAttempts(attempts: AttemptRecord[]): AttemptRecord[] {
  return attempts.filter((a) => !a.inProgress);
}

export function countAnsweredToday(attempts: AttemptRecord[], today: string): number {
  let sum = 0;
  for (const a of completedAttempts(attempts)) {
    if (attemptDate(a) === today) sum += a.items.length;
  }
  return sum;
}

/** Số câu khác nhau đã trả lời hôm nay, tính cả phiên chưa kết thúc. */
export function countQuestionsAnsweredToday(
  progress: Map<string, ProgressRecord>,
  today: string,
): number {
  let n = 0;
  for (const p of progress.values()) {
    if (p.lastAnswerAt !== null && todayString(new Date(p.lastAnswerAt)) === today) n++;
  }
  return n;
}

export function bestExamScore(
  attempts: AttemptRecord[],
): { score: number; total: number; score10: number; attemptId: string } | null {
  let best: { score: number; total: number; score10: number; attemptId: string } | null = null;
  for (const a of completedAttempts(attempts)) {
    if (a.mode !== 'exam' || a.total <= 0) continue;
    const score10 = Math.round((a.score / a.total) * 100) / 10;
    if (!best || score10 > best.score10 || (score10 === best.score10 && a.total > best.total)) {
      best = { score: a.score, total: a.total, score10, attemptId: a.id };
    }
  }
  return best;
}

export interface AccuracyPoint {
  date: string;
  correct: number;
  total: number;
  pct: number;
}

export function accuracyOverTime(
  attempts: AttemptRecord[],
  days: number,
  today: string,
): AccuracyPoint[] {
  const safeDays = Math.max(1, days);
  const start = addDays(today, -(safeDays - 1));
  const byDay = new Map<string, { correct: number; total: number }>();
  for (const a of completedAttempts(attempts)) {
    const d = attemptDate(a);
    if (d < start || d > today) continue;
    const cur = byDay.get(d) ?? { correct: 0, total: 0 };
    for (const item of a.items) {
      cur.total++;
      if (item.correct) cur.correct++;
    }
    byDay.set(d, cur);
  }
  const out: AccuracyPoint[] = [];
  for (let i = 0; i < safeDays; i++) {
    const date = addDays(start, i);
    const v = byDay.get(date);
    if (v && v.total > 0) {
      out.push({ date, correct: v.correct, total: v.total, pct: Math.round((v.correct / v.total) * 100) });
    }
  }
  return out;
}

export interface HeatmapCell {
  date: string;
  count: number;
  durationMs: number;
  level: 0 | 1 | 2 | 3 | 4;
}

function heatLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count < 5) return 1;
  if (count < 10) return 2;
  if (count < 20) return 3;
  return 4;
}

export function dailyStudyHeatmap(
  attempts: AttemptRecord[],
  weeks: number,
  today: string,
): HeatmapCell[] {
  const totalDays = Math.max(1, weeks) * 7;
  const start = addDays(today, -(totalDays - 1));
  const byDay = new Map<string, { count: number; durationMs: number }>();
  for (const a of completedAttempts(attempts)) {
    const d = attemptDate(a);
    if (d < start || d > today) continue;
    const cur = byDay.get(d) ?? { count: 0, durationMs: 0 };
    cur.count += a.items.length;
    cur.durationMs += Math.max(0, Number.isFinite(a.durationMs) ? a.durationMs : 0);
    byDay.set(d, cur);
  }
  const cells: HeatmapCell[] = [];
  for (let i = 0; i < totalDays; i++) {
    const date = addDays(start, i);
    const v = byDay.get(date) ?? { count: 0, durationMs: 0 };
    cells.push({ date, count: v.count, durationMs: v.durationMs, level: heatLevel(v.count) });
  }
  return cells;
}

export interface DailyTimePoint {
  date: string;
  durationMs: number;
  minutes: number;
}

export function dailyStudyTime(
  attempts: AttemptRecord[],
  days: number,
  today: string,
): DailyTimePoint[] {
  const safeDays = Math.max(1, days);
  const start = addDays(today, -(safeDays - 1));
  const byDay = new Map<string, number>();
  for (const a of completedAttempts(attempts)) {
    const d = attemptDate(a);
    if (d < start || d > today) continue;
    const dur = Math.max(0, Number.isFinite(a.durationMs) ? a.durationMs : 0);
    byDay.set(d, (byDay.get(d) ?? 0) + dur);
  }
  const out: DailyTimePoint[] = [];
  for (let i = 0; i < safeDays; i++) {
    const date = addDays(start, i);
    const durationMs = byDay.get(date) ?? 0;
    out.push({ date, durationMs, minutes: Math.round(durationMs / 60_000) });
  }
  return out;
}

export interface RankedQuestion {
  question: Question;
  progress: ProgressRecord;
}

export function hardestQuestions(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  limit = 5,
): RankedQuestion[] {
  const list: RankedQuestion[] = [];
  for (const question of questions) {
    const p = progress.get(question.id);
    if (p && p.wrong > 0) list.push({ question, progress: p });
  }
  list.sort((a, b) => {
    if (b.progress.wrong !== a.progress.wrong) return b.progress.wrong - a.progress.wrong;
    const rateA = a.progress.wrong / Math.max(1, a.progress.correct + a.progress.wrong);
    const rateB = b.progress.wrong / Math.max(1, b.progress.correct + b.progress.wrong);
    return rateB - rateA;
  });
  return list.slice(0, Math.max(0, limit));
}

export function slowestQuestions(
  questions: Question[],
  progress: Map<string, ProgressRecord>,
  limit = 5,
): RankedQuestion[] {
  const list: RankedQuestion[] = [];
  for (const question of questions) {
    const p = progress.get(question.id);
    if (p && p.answered > 0 && p.avgMs > 0) list.push({ question, progress: p });
  }
  list.sort((a, b) => b.progress.avgMs - a.progress.avgMs);
  return list.slice(0, Math.max(0, limit));
}

export function overallAccuracy(attempts: AttemptRecord[]): {
  correct: number;
  total: number;
  pct: number;
} {
  let correct = 0;
  let total = 0;
  for (const a of completedAttempts(attempts)) {
    for (const item of a.items) {
      total++;
      if (item.correct) correct++;
    }
  }
  return { correct, total, pct: total === 0 ? 0 : Math.round((correct / total) * 100) };
}

export function needsBackupReminder(
  settings: Pick<SettingsRecord, 'lastBackupAt'>,
  attempts: AttemptRecord[],
  questionCount: number,
  now: number,
): boolean {
  if (questionCount <= 0) return false;
  const thresholdMs = BACKUP_REMINDER_DAYS * DAY_MS;
  if (settings.lastBackupAt !== null) {
    return now - settings.lastBackupAt >= thresholdMs;
  }
  const done = completedAttempts(attempts);
  let totalItems = 0;
  let earliest = Infinity;
  for (const a of done) {
    totalItems += a.items.length;
    if (a.startedAt < earliest) earliest = a.startedAt;
  }
  if (totalItems >= UNSAVED_ANSWER_THRESHOLD) return true;
  return Number.isFinite(earliest) && now - earliest >= thresholdMs;
}
