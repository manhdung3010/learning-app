import { describe, expect, it } from 'vitest';
import { buildSmartQueue, smartOrder, summarizeByQuestion } from '../../src/domain/studyMode';
import type { ProgressRecord, Question } from '../../src/domain/types';

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

const q = (id: string): Question => ({
  id, type: 'single', text: id, choices: [{ id: 'a', text: 'a' }], correctIds: ['a'],
  acceptedAnswers: [], explanation: '', fingerprint: id,
});
const prog = (questionId: string, over: Partial<ProgressRecord>): ProgressRecord => ({
  questionId, correct: 0, wrong: 0, streak: 0, box: 1, dueDate: null, flagged: false, note: '',
  avgMs: 0, answered: 0, lastAnswerAt: null, ...over,
});

describe('smartOrder', () => {
  const qs = ['u', 'a', 'b', 'c'].map(q);
  const progress = new Map<string, ProgressRecord>([
    // a: hay sai và mới sai gần đây → ưu tiên cao nhất
    ['a', prog('a', { correct: 1, wrong: 3, streak: 0, answered: 4, lastAnswerAt: NOW - DAY })],
    // b: thuộc rồi, vừa làm → thấp nhất
    ['b', prog('b', { correct: 5, wrong: 0, streak: 5, answered: 5, lastAnswerAt: NOW })],
    // c: đúng nhưng đã 14 ngày chưa gặp → cao hơn "chưa học"
    ['c', prog('c', { correct: 2, wrong: 0, streak: 2, answered: 2, lastAnswerAt: NOW - 14 * DAY })],
  ]);

  it('xếp: hay sai > lâu chưa gặp > chưa học > đã thuộc', () => {
    expect(smartOrder(qs, progress, NOW).map((x) => x.id)).toEqual(['a', 'c', 'u', 'b']);
  });
  it('không có dữ liệu tiến độ → xáo trộn (đủ phần tử, không mất câu nào)', () => {
    const out = smartOrder(qs, new Map(), NOW, () => 0.3);
    expect(out.map((x) => x.id).sort()).toEqual(['a', 'b', 'c', 'u']);
  });
  it('bằng điểm thì giữ thứ tự gốc', () => {
    const twoUnseen = [q('x'), q('y'), q('z')];
    const p = new Map([['z', prog('z', { correct: 1, wrong: 3, answered: 4, lastAnswerAt: NOW })]]);
    expect(smartOrder(twoUnseen, p, NOW).map((x) => x.id)).toEqual(['z', 'x', 'y']);
  });
});

describe('buildSmartQueue', () => {
  const qs = ['1', '2', '3'].map(q);
  const progress = new Map([
    ['1', prog('1', { wrong: 2, correct: 0, answered: 2, lastAnswerAt: NOW })],
    ['2', prog('2', { wrong: 1, correct: 3, answered: 4, lastAnswerAt: NOW })],
  ]);
  it('lọc theo nguồn rồi cắt theo số câu', () => {
    const out = buildSmartQueue(qs, progress, { source: 'wrong', order: 'sequential', count: 1 }, NOW);
    expect(out.map((x) => x.id)).toEqual(['1']);
  });
  it('count null → lấy hết', () => {
    const out = buildSmartQueue(qs, progress, { source: 'all', order: 'sequential', count: null }, NOW);
    expect(out).toHaveLength(3);
  });
});

describe('summarizeByQuestion', () => {
  const it1 = (questionId: string, correct: boolean) => ({ questionId, answer: ['a'], correct, ms: 1 });
  it('mỗi câu tính một lần theo lần trả lời đầu tiên', () => {
    const items = [it1('a', false), it1('a', true), it1('b', true), it1('b', true), it1('c', false)];
    expect(summarizeByQuestion(items)).toEqual({ correct: 1, wrong: 2, total: 3 });
  });
  it('không có lượt nào → 0', () => {
    expect(summarizeByQuestion([])).toEqual({ correct: 0, wrong: 0, total: 0 });
  });
});
