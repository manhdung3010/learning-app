import { describe, expect, it } from 'vitest';
import {
  buildExamQueue,
  buildFlashcardQueue,
  buildPracticeQueue,
  buildReviewQueue,
  correctAnswerTexts,
  countBySource,
  formatClock,
  formatScore10,
  isAnswered,
  newExamInfo,
  practiceConfigFromParams,
  practiceConfigToParams,
  remainingMs,
  scoreExam,
  shuffle,
  summarizeItems,
} from '../../src/domain/session';
import { initialProgress } from '../../src/domain/progress';
import type { ProgressRecord, Question } from '../../src/domain/types';

function q(id: string, extra: Partial<Question> = {}): Question {
  return {
    id,
    type: 'single',
    text: `Câu ${id}?`,
    choices: [
      { id: 'a', text: 'Đáp án A' },
      { id: 'b', text: 'Đáp án B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
    ...extra,
  };
}

const TODAY = '2026-12-11';
const qs = ['1', '2', '3', '4', '5'].map((id) => q(id));

function prog(over: Record<string, Partial<ProgressRecord>>): Map<string, ProgressRecord> {
  const m = new Map<string, ProgressRecord>();
  for (const x of qs) m.set(x.id, { ...initialProgress(x.id, null, TODAY), ...(over[x.id] ?? {}) });
  return m;
}

describe('shuffle', () => {
  it('rng=0.999 giữ nguyên thứ tự, không đổi mảng gốc', () => {
    const src = [1, 2, 3, 4];
    expect(shuffle(src, () => 0.999)).toEqual([1, 2, 3, 4]);
    expect(src).toEqual([1, 2, 3, 4]);
  });
  it('giữ nguyên tập phần tử và hoán vị tất định theo rng', () => {
    expect([...shuffle([1, 2, 3, 4, 5], () => 0)].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(shuffle([1, 2, 3, 4], () => 0)).toEqual([2, 3, 4, 1]);
  });
});

describe('practice queue', () => {
  const progress = prog({
    '2': { wrong: 2, answered: 2, box: 1 },
    '3': { flagged: true },
    '4': { answered: 1, correct: 1, box: 2 },
  });
  it('lọc theo nguồn', () => {
    const ids = (src: 'all' | 'unseen' | 'wrong' | 'flagged') =>
      buildPracticeQueue(qs, progress, { source: src, order: 'sequential', count: null }).map((x) => x.id);
    expect(ids('all')).toEqual(['1', '2', '3', '4', '5']);
    expect(ids('unseen')).toEqual(['1', '3', '5']);
    expect(ids('wrong')).toEqual(['2']);
    expect(ids('flagged')).toEqual(['3']);
  });
  it('giới hạn số câu và giữ thứ tự tuần tự', () => {
    const r = buildPracticeQueue(qs, progress, { source: 'all', order: 'sequential', count: 2 });
    expect(r.map((x) => x.id)).toEqual(['1', '2']);
  });
  it('thiếu tiến độ coi như chưa làm', () => {
    const r = buildPracticeQueue(qs, new Map(), { source: 'unseen', order: 'sequential', count: null });
    expect(r).toHaveLength(5);
  });
  it('đếm theo nguồn', () => {
    expect(countBySource(qs, progress)).toEqual({ all: 5, unseen: 3, wrong: 1, flagged: 1 });
  });
  it('khứ hồi qua URL, giá trị hỏng về mặc định', () => {
    const cfg = { source: 'wrong', order: 'shuffle', count: null } as const;
    expect(practiceConfigFromParams(practiceConfigToParams(cfg))).toEqual(cfg);
    const bad = practiceConfigFromParams(new URLSearchParams('src=zzz&order=x&n=abc'));
    expect(bad).toEqual({ source: 'all', order: 'sequential', count: 20 });
    expect(practiceConfigFromParams(new URLSearchParams('n=-5')).count).toBe(20);
  });
});

describe('review & flashcard queue', () => {
  const progress = prog({
    '1': { box: 1, dueDate: '2026-12-10' },
    '2': { box: 2, dueDate: '2026-12-11' },
    '3': { box: 1, dueDate: '2026-12-09' },
    '4': { box: 3, dueDate: '2026-12-20' },
  });
  it('chỉ lấy câu đến hạn, sắp theo ngày rồi hộp', () => {
    expect(buildReviewQueue(qs, progress, TODAY).map((x) => x.id)).toEqual(['3', '1', '2']);
  });
  it('câu mới (box 0, dueDate null) không phải câu đến hạn', () => {
    expect(buildReviewQueue(qs, progress, TODAY).map((x) => x.id)).not.toContain('5');
  });
  it('flashcard: due / new / all + giới hạn', () => {
    expect(buildFlashcardQueue(qs, progress, TODAY, 'due', null).map((x) => x.id)).toEqual(['3', '1', '2']);
    expect(buildFlashcardQueue(qs, progress, TODAY, 'new', null, () => 0.999).map((x) => x.id)).toEqual(['5']);
    expect(buildFlashcardQueue(qs, progress, TODAY, 'all', 2, () => 0.999)).toHaveLength(2);
  });
});

describe('exam', () => {
  it('buildExamQueue lấy đúng số câu, không vượt quá số có', () => {
    expect(buildExamQueue(qs, 3, () => 0.999).map((x) => x.id)).toEqual(['1', '2', '3']);
    expect(buildExamQueue(qs, 99, () => 0.999)).toHaveLength(5);
    expect(buildExamQueue(qs, -1)).toEqual([]);
  });
  it('newExamInfo đặt mốc hết giờ', () => {
    const info = newExamInfo(['1', '2'], 30, 1_000);
    expect(info).toEqual({
      questionIds: ['1', '2'], limitMs: 1_800_000, deadline: 1_801_000, answers: {}, flagged: [],
    });
  });
  it('scoreExam chấm đúng, câu bỏ trống tính sai và không phải đã làm', () => {
    const fill = q('9', { type: 'fill', choices: [], correctIds: [], acceptedAnswers: ['Lưu thông'] });
    const multi = q('8', {
      type: 'multiple',
      choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }],
      correctIds: ['a', 'b'],
    });
    const all = [qs[0]!, qs[1]!, fill, multi];
    const info = newExamInfo(['1', '2', '9', '8'], 10, 0);
    info.answers = { '1': ['a'], '2': ['b'], '9': ' lưu  thông. ', '8': ['a'] };
    const r = scoreExam(all, info, 4000);
    expect(r.items.map((i) => [i.questionId, i.correct])).toEqual([
      ['1', true], ['2', false], ['9', true], ['8', false],
    ]);
    expect(r.correct).toBe(2);
    expect(r.answered).toBe(4);
    expect(r.items.every((i) => i.ms === 1000)).toBe(true);
    const blank = scoreExam(all, newExamInfo(['1'], 10, 0), 1000);
    expect(blank.items[0]).toMatchObject({ questionId: '1', correct: false, answer: [] });
    expect(blank.answered).toBe(0);
  });
  it('isAnswered', () => {
    expect(isAnswered(undefined)).toBe(false);
    expect(isAnswered([])).toBe(false);
    expect(isAnswered('  ')).toBe(false);
    expect(isAnswered(['a'])).toBe(true);
    expect(isAnswered('x')).toBe(true);
  });
});

describe('đồng hồ và điểm', () => {
  it('remainingMs không âm', () => {
    expect(remainingMs(1000, 400)).toBe(600);
    expect(remainingMs(1000, 5000)).toBe(0);
  });
  it('formatClock', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(59_001)).toBe('01:00');
    expect(formatClock(65_000)).toBe('01:05');
    expect(formatClock(3_600_000)).toBe('1:00:00');
    expect(formatClock(-5)).toBe('00:00');
  });
  it('formatScore10', () => {
    expect(formatScore10(17, 20)).toBe('8,5');
    expect(formatScore10(0, 0)).toBe('0,0');
    expect(formatScore10(1, 3)).toBe('3,3');
  });
});

describe('tiện ích hiển thị', () => {
  it('correctAnswerTexts', () => {
    expect(correctAnswerTexts(q('1'))).toEqual(['Đáp án A']);
    expect(correctAnswerTexts(q('f', { type: 'fill', choices: [], correctIds: [], acceptedAnswers: ['x', 'y'] }))).toEqual(['x', 'y']);
  });
  it('summarizeItems', () => {
    expect(
      summarizeItems([
        { questionId: '1', answer: ['a'], correct: true, ms: 1000 },
        { questionId: '2', answer: ['b'], correct: false, ms: 500 },
      ]),
    ).toEqual({ correct: 1, wrong: 1, total: 2, totalMs: 1500 });
  });
});
