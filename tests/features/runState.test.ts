import { describe, expect, it } from 'vitest';
import { MAX_REQUEUES, DEFAULT_STUDY_CONFIG, type StudyModeConfig } from '../../src/domain/studyMode';
import { initialRunState, isLastInRun, runReducer, type RunState } from '../../src/features/run/runState';
import type { AttemptItem } from '../../src/domain/types';

const item = (correct: boolean, questionId = 'q'): AttemptItem => ({ questionId, answer: ['a'], correct, ms: 10 });
const cfg = (over: Partial<StudyModeConfig> = {}): StudyModeConfig => ({ ...DEFAULT_STUDY_CONFIG, ...over });
const answer = (s: RunState, correct: boolean): RunState =>
  runReducer(s, { type: 'commit', item: item(correct, s.queue[s.index]) });

describe('runReducer (cơ bản)', () => {
  it('chọn đáp án khi đang trả lời', () => {
    const s = runReducer(initialRunState(['q']), { type: 'change', answer: ['b'] });
    expect(s.answer).toEqual(['b']);
  });
  it('commit chuyển sang revealed và ghi đúng một lần (bấm đúp không nhân đôi)', () => {
    let s = runReducer(initialRunState(['q']), { type: 'commit', item: item(true) });
    s = runReducer(s, { type: 'commit', item: item(true) });
    expect(s.phase).toBe('revealed');
    expect(s.items).toHaveLength(1);
  });
  it('không đổi đáp án sau khi đã chấm', () => {
    let s = runReducer(initialRunState(['q']), { type: 'commit', item: item(false) });
    s = runReducer(s, { type: 'change', answer: ['z'] });
    expect(s.answer).toEqual(['a']);
  });
  it('next khi chưa chấm bị bỏ qua', () => {
    const s = runReducer(initialRunState(['q1', 'q2']), { type: 'next' });
    expect(s.index).toBe(0);
  });
  it('next sang câu sau, câu cuối thì kết thúc', () => {
    let s = answer(initialRunState(['q1', 'q2']), true);
    s = runReducer(s, { type: 'next' });
    expect(s).toMatchObject({ index: 1, phase: 'answering', answer: null, finished: false });
    s = answer(s, true);
    s = runReducer(s, { type: 'next' });
    expect(s.finished).toBe(true);
    expect(runReducer(s, { type: 'change', answer: ['x'] })).toBe(s);
  });
});

describe('runReducer: chuỗi và hết giờ', () => {
  it('chuỗi tăng khi đúng, về 0 khi sai, bestStreak giữ mức cao nhất', () => {
    let s = initialRunState(['a', 'b', 'c', 'd']);
    for (const ok of [true, true, false, true]) {
      s = answer(s, ok);
      s = runReducer(s, { type: 'next' });
    }
    expect(s.streak).toBe(1);
    expect(s.bestStreak).toBe(2);
  });
  it('timedOut được đặt khi commit có cờ và xoá khi sang câu sau', () => {
    let s = initialRunState(['a', 'b'], cfg({ mode: 'timed' }));
    s = runReducer(s, { type: 'commit', item: item(false, 'a'), timedOut: true });
    expect(s.timedOut).toBe(true);
    s = runReducer(s, { type: 'next' });
    expect(s.timedOut).toBe(false);
  });
});

describe('runReducer: đưa câu sai lại hàng đợi', () => {
  it('Học nhanh: câu sai không quay lại', () => {
    const s = answer(initialRunState(['a', 'b']), false);
    expect(s.queue).toEqual(['a', 'b']);
  });
  it('Sửa đến khi đúng: câu sai nối thêm vào cuối, đúng thì không', () => {
    let s = initialRunState(['a', 'b'], cfg({ mode: 'repeat' }));
    s = answer(s, false);
    expect(s.queue).toEqual(['a', 'b', 'a']);
    expect(s.requeues).toEqual({ a: 1 });
    s = runReducer(s, { type: 'next' });
    s = answer(s, true);
    expect(s.queue).toEqual(['a', 'b', 'a']);
  });
  it(`giới hạn ${MAX_REQUEUES} lần lặp mỗi câu rồi kết thúc`, () => {
    let s = initialRunState(['a'], cfg({ mode: 'repeat' }));
    for (let i = 0; i < MAX_REQUEUES + 1; i++) {
      s = answer(s, false);
      s = runReducer(s, { type: 'next' });
    }
    expect(s.items).toHaveLength(MAX_REQUEUES + 1);
    expect(s.queue).toHaveLength(MAX_REQUEUES + 1);
    expect(s.finished).toBe(true);
  });
  it('Chuỗi đúng: sai thì câu quay lại hàng đợi', () => {
    const s = answer(initialRunState(['a', 'b'], cfg({ mode: 'streak', streakGoal: 5 })), false);
    expect(s.queue).toEqual(['a', 'b', 'a']);
  });
});

describe('isLastInRun và mục tiêu chuỗi', () => {
  it('đạt mục tiêu thì là câu cuối dù hàng đợi còn', () => {
    let s = initialRunState(['a', 'b', 'c'], cfg({ mode: 'streak', streakGoal: 2 }));
    s = answer(s, true);
    expect(isLastInRun(s)).toBe(false);
    s = runReducer(s, { type: 'next' });
    s = answer(s, true);
    expect(isLastInRun(s)).toBe(true);
    s = runReducer(s, { type: 'next' });
    expect(s.finished).toBe(true);
    expect(s.bestStreak).toBe(2);
  });
  it('chế độ khác: câu cuối của hàng đợi', () => {
    const s = initialRunState(['a']);
    expect(isLastInRun(s)).toBe(true);
  });
});
