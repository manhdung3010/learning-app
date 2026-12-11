import { describe, expect, it } from 'vitest';
import {
  accuracyOverTime,
  bestExamScore,
  computeBreakdown,
  computeEffectiveStreak,
  countAnsweredToday,
  countQuestionsAnsweredToday,
  dailyStudyHeatmap,
  dailyStudyTime,
  daysSinceStudy,
  hardestQuestions,
  needsBackupReminder,
  overallAccuracy,
  slowestQuestions,
} from '../../src/domain/stats';
import type { AttemptRecord, ProgressRecord, Question } from '../../src/domain/types';

const TODAY = '2026-12-11';
const DAY_MS = 86_400_000;

function q(id: string): Question {
  return {
    id,
    type: 'single',
    text: `Câu ${id}?`,
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
  };
}

function prog(questionId: string, over: Partial<ProgressRecord> = {}): ProgressRecord {
  return {
    questionId,
    correct: 0,
    wrong: 0,
    streak: 0,
    box: 0,
    dueDate: null,
    flagged: false,
    note: '',
    avgMs: 0,
    answered: 0,
    lastAnswerAt: null,
    ...over,
  };
}

function localTime(dateStr: string, hour = 10): number {
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, hour, 0, 0, 0).getTime();
}

function attempt(over: Partial<AttemptRecord> & { id: string }): AttemptRecord {
  return {
    mode: 'practice',
    startedAt: localTime(TODAY, 9),
    finishedAt: localTime(TODAY, 9) + 60_000,
    durationMs: 60_000,
    score: 2,
    total: 2,
    items: [
      { questionId: 'q1', answer: ['a'], correct: true, ms: 30_000 },
      { questionId: 'q2', answer: ['a'], correct: true, ms: 30_000 },
    ],
    inProgress: false,
    ...over,
  };
}

describe('computeBreakdown', () => {
  it('đếm đúng chưa học / đang học / đã thuộc và bỏ qua progress mồ côi', () => {
    const qs = [q('1'), q('2'), q('3'), q('4')];
    const map = new Map<string, ProgressRecord>([
      ['1', prog('1', { box: 0 })],
      ['2', prog('2', { box: 2 })],
      ['3', prog('3', { box: 4 })],
      ['orphan', prog('orphan', { box: 5 })],
    ]);
    expect(computeBreakdown(qs, map)).toEqual({
      total: 4,
      unseen: 2,
      learning: 1,
      mastered: 1,
    });
  });
});

describe('computeEffectiveStreak và daysSinceStudy', () => {
  it('giữ chuỗi khi học hôm nay hoặc hôm qua, về 0 khi nghỉ >= 2 ngày', () => {
    expect(computeEffectiveStreak('2026-12-11', 5, TODAY)).toBe(5);
    expect(computeEffectiveStreak('2026-12-10', 5, TODAY)).toBe(5);
    expect(computeEffectiveStreak('2026-12-09', 5, TODAY)).toBe(0);
    expect(computeEffectiveStreak(null, 3, TODAY)).toBe(0);
  });
  it('tính đúng số ngày từ lần học cuối', () => {
    expect(daysSinceStudy('2026-12-11', TODAY)).toBe(0);
    expect(daysSinceStudy('2026-12-08', TODAY)).toBe(3);
    expect(daysSinceStudy(null, TODAY)).toBeNull();
  });
});

describe('countAnsweredToday và bestExamScore', () => {
  it('chỉ đếm câu trong lượt đã hoàn thành hôm nay', () => {
    const list = [
      attempt({ id: 'a1', total: 5, items: Array.from({ length: 5 }, (_, i) => ({ questionId: `q${i}`, answer: ['a'], correct: true, ms: 1000 })) }),
      attempt({ id: 'a2', inProgress: true, total: 10 }),
      attempt({ id: 'a3', startedAt: localTime('2026-12-10'), finishedAt: localTime('2026-12-10') + 1000, total: 4 }),
    ];
    expect(countAnsweredToday(list, TODAY)).toBe(5);
  });

  it('tìm điểm thi thử cao nhất thang 10 và bỏ qua bài thi dở dang', () => {
    const list = [
      attempt({ id: 'p1', mode: 'practice', score: 10, total: 10 }),
      attempt({ id: 'e1', mode: 'exam', score: 7, total: 10 }),
      attempt({ id: 'e2', mode: 'exam', score: 9, total: 10 }),
      attempt({ id: 'e3', mode: 'exam', score: 10, total: 10, inProgress: true }),
    ];
    expect(bestExamScore(list)).toEqual({ score: 9, total: 10, score10: 9, attemptId: 'e2' });
    expect(bestExamScore([attempt({ id: 'p1', mode: 'practice' })])).toBeNull();
  });
});

describe('accuracyOverTime, dailyStudyHeatmap, dailyStudyTime và overallAccuracy', () => {
  it('gom tỉ lệ đúng và thời gian theo ngày địa phương', () => {
    const list = [
      attempt({
        id: 'd1',
        startedAt: localTime('2026-12-10', 8),
        finishedAt: localTime('2026-12-10', 8) + 120_000,
        durationMs: 120_000,
        score: 1,
        total: 2,
        items: [
          { questionId: '1', answer: ['a'], correct: true, ms: 60_000 },
          { questionId: '2', answer: ['b'], correct: false, ms: 60_000 },
        ],
      }),
      attempt({
        id: 'd2',
        startedAt: localTime('2026-12-11', 9),
        finishedAt: localTime('2026-12-11', 9) + 180_000,
        durationMs: 180_000,
        score: 2,
        total: 2,
      }),
    ];
    expect(accuracyOverTime(list, 3, TODAY)).toEqual([
      { date: '2026-12-10', correct: 1, total: 2, pct: 50 },
      { date: '2026-12-11', correct: 2, total: 2, pct: 100 },
    ]);
    const time = dailyStudyTime(list, 3, TODAY);
    expect(time.map((x) => [x.date, x.minutes])).toEqual([
      ['2026-12-09', 0],
      ['2026-12-10', 2],
      ['2026-12-11', 3],
    ]);
    expect(overallAccuracy(list)).toEqual({ correct: 3, total: 4, pct: 75 });
  });

  it('tạo lưới lịch học 12 tuần (84 ô) kết thúc ở hôm nay với mức cường độ 0..4', () => {
    const list = [
      attempt({
        id: 'heavy',
        items: Array.from({ length: 25 }, (_, i) => ({ questionId: `q${i}`, answer: ['a'], correct: true, ms: 1000 })),
      }),
    ];
    const cells = dailyStudyHeatmap(list, 12, TODAY);
    expect(cells).toHaveLength(84);
    expect(cells[cells.length - 1]?.date).toBe(TODAY);
    expect(cells[cells.length - 1]?.level).toBe(4);
    expect(cells[0]?.level).toBe(0);
  });
});

describe('hardestQuestions và slowestQuestions', () => {
  it('xếp hạng câu hay sai nhất và trả lời chậm nhất', () => {
    const qs = [q('1'), q('2'), q('3')];
    const map = new Map<string, ProgressRecord>([
      ['1', prog('1', { wrong: 1, correct: 4, answered: 5, avgMs: 25_000 })],
      ['2', prog('2', { wrong: 4, correct: 1, answered: 5, avgMs: 5_000 })],
      ['3', prog('3', { wrong: 0, correct: 2, answered: 2, avgMs: 12_000 })],
    ]);
    expect(hardestQuestions(qs, map, 5).map((r) => r.question.id)).toEqual(['2', '1']);
    expect(slowestQuestions(qs, map, 2).map((r) => r.question.id)).toEqual(['1', '3']);
  });
});

describe('needsBackupReminder', () => {
  const now = localTime(TODAY, 12);
  it('không nhắc khi chưa có câu hỏi hoặc vừa sao lưu trong 7 ngày', () => {
    expect(needsBackupReminder({ lastBackupAt: null }, [], 0, now)).toBe(false);
    expect(needsBackupReminder({ lastBackupAt: now - 3 * DAY_MS }, [], 10, now)).toBe(false);
  });
  it('nhắc khi đã quá 7 ngày từ lần sao lưu cuối', () => {
    expect(needsBackupReminder({ lastBackupAt: now - 7 * DAY_MS }, [], 10, now)).toBe(true);
  });
  it('khi chưa từng sao lưu: nhắc nếu hoạt động đầu tiên >= 7 ngày trước hoặc tổng lượt trả lời >= 20', () => {
    expect(needsBackupReminder({ lastBackupAt: null }, [], 10, now)).toBe(false);
    const oldAttempt = attempt({ id: 'old', startedAt: now - 8 * DAY_MS, finishedAt: now - 8 * DAY_MS + 1000 });
    expect(needsBackupReminder({ lastBackupAt: null }, [oldAttempt], 10, now)).toBe(true);
    const busyAttempt = attempt({
      id: 'busy',
      items: Array.from({ length: 20 }, (_, i) => ({ questionId: `q${i}`, answer: ['a'], correct: true, ms: 1000 })),
    });
    expect(needsBackupReminder({ lastBackupAt: null }, [busyAttempt], 10, now)).toBe(true);
  });
});

describe('countQuestionsAnsweredToday', () => {
  const rec = (id: string, lastAnswerAt: number | null) =>
    ({ questionId: id, correct: 0, wrong: 0, streak: 0, box: 1, dueDate: null, flagged: false, note: '', avgMs: 0, answered: 1, lastAnswerAt });

  it('đếm câu đã trả lời hôm nay kể cả khi phiên chưa kết thúc', () => {
    const map = new Map([
      ['q1', rec('q1', localTime(TODAY) + 5000)],
      ['q2', rec('q2', localTime(TODAY) + 9000)],
      ['q3', rec('q3', localTime('2026-12-10'))],
      ['q4', rec('q4', null)],
    ]);
    expect(countQuestionsAnsweredToday(map, TODAY)).toBe(2);
  });
});
