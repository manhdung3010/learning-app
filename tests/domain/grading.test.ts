import { describe, expect, it } from 'vitest';
import { diffChoices, gradeQuestion } from '../../src/domain/grading';
import type { Question } from '../../src/domain/types';

function makeQ(partial: Partial<Question>): Question {
  return {
    id: 'q1',
    type: 'single',
    text: 'Câu hỏi?',
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
      { id: 'c', text: 'C' },
    ],
    correctIds: ['b'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: 'fp',
    ...partial,
  };
}

describe('gradeQuestion - một đáp án', () => {
  it('đúng khi chọn đúng lựa chọn', () => {
    expect(gradeQuestion(makeQ({}), ['b'])).toBe(true);
  });
  it('sai khi chọn lựa chọn khác', () => {
    expect(gradeQuestion(makeQ({}), ['a'])).toBe(false);
  });
  it('sai khi không chọn gì', () => {
    expect(gradeQuestion(makeQ({}), [])).toBe(false);
  });
});

describe('gradeQuestion - nhiều đáp án', () => {
  const q = makeQ({ type: 'multiple', correctIds: ['a', 'c'] });
  it('đúng khi chọn đủ, bất kể thứ tự', () => {
    expect(gradeQuestion(q, ['c', 'a'])).toBe(true);
  });
  it('sai khi chọn thiếu', () => {
    expect(gradeQuestion(q, ['a'])).toBe(false);
  });
  it('sai khi chọn thừa', () => {
    expect(gradeQuestion(q, ['a', 'b', 'c'])).toBe(false);
  });
});

describe('gradeQuestion - đúng/sai', () => {
  it('chấm như câu một đáp án', () => {
    const q = makeQ({
      type: 'truefalse',
      choices: [
        { id: 'a', text: 'Đúng' },
        { id: 'b', text: 'Sai' },
      ],
      correctIds: ['a'],
    });
    expect(gradeQuestion(q, ['a'])).toBe(true);
    expect(gradeQuestion(q, ['b'])).toBe(false);
  });
});

describe('gradeQuestion - điền khuyết', () => {
  const q = makeQ({
    type: 'fill',
    choices: [],
    correctIds: [],
    acceptedAnswers: ['Giá trị thặng dư', 'GTTD'],
  });
  it('bỏ qua hoa/thường, dấu cách thừa và dấu câu', () => {
    expect(gradeQuestion(q, '  giá  trị thặng dư. ')).toBe(true);
  });
  it('chấp nhận đáp án thay thế', () => {
    expect(gradeQuestion(q, 'gttd')).toBe(true);
  });
  it('sai khi khác nội dung hoặc để trống', () => {
    expect(gradeQuestion(q, 'giá trị')).toBe(false);
    expect(gradeQuestion(q, '   ')).toBe(false);
  });
  it('sai khi truyền mảng cho câu điền khuyết', () => {
    expect(gradeQuestion(q, ['a'])).toBe(false);
  });
});

describe('diffChoices', () => {
  it('chỉ ra lựa chọn thiếu và thừa', () => {
    const q = makeQ({ type: 'multiple', correctIds: ['a', 'c'] });
    expect(diffChoices(q, ['a', 'b'])).toEqual({ missing: ['c'], extra: ['b'] });
  });
});
