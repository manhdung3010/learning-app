import { describe, expect, it } from 'vitest';
import { initialRunState, runReducer } from '../../src/features/run/runState';
import type { AttemptItem } from '../../src/domain/types';

const item = (correct: boolean): AttemptItem => ({ questionId: 'q', answer: ['a'], correct, ms: 10 });

describe('runReducer', () => {
  it('chọn đáp án khi đang trả lời', () => {
    const s = runReducer(initialRunState(), { type: 'change', answer: ['b'] });
    expect(s.answer).toEqual(['b']);
  });
  it('commit chuyển sang revealed và ghi đúng một lần (bấm đúp không nhân đôi)', () => {
    let s = runReducer(initialRunState(), { type: 'commit', item: item(true) });
    s = runReducer(s, { type: 'commit', item: item(true) });
    expect(s.phase).toBe('revealed');
    expect(s.items).toHaveLength(1);
  });
  it('không đổi đáp án sau khi đã chấm', () => {
    let s = runReducer(initialRunState(), { type: 'commit', item: item(false) });
    s = runReducer(s, { type: 'change', answer: ['z'] });
    expect(s.answer).toEqual(['a']);
  });
  it('next khi chưa chấm bị bỏ qua', () => {
    const s = runReducer(initialRunState(), { type: 'next', total: 3 });
    expect(s.index).toBe(0);
  });
  it('next sang câu sau, câu cuối thì kết thúc', () => {
    let s = runReducer(initialRunState(), { type: 'commit', item: item(true) });
    s = runReducer(s, { type: 'next', total: 2 });
    expect(s).toMatchObject({ index: 1, phase: 'answering', answer: null, finished: false });
    s = runReducer(s, { type: 'commit', item: item(true) });
    s = runReducer(s, { type: 'next', total: 2 });
    expect(s.finished).toBe(true);
    expect(runReducer(s, { type: 'change', answer: ['x'] })).toBe(s);
  });
});
