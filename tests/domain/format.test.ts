import { describe, expect, it } from 'vitest';
import { countMastered, formatDateVi, nextDueDate } from '../../src/domain/format';
import { initialProgress } from '../../src/domain/progress';
import type { ProgressRecord } from '../../src/domain/types';

const TODAY = '2026-12-11';
function map(entries: Array<Partial<ProgressRecord> & { questionId: string }>) {
  return new Map(entries.map((e) => [e.questionId, { ...initialProgress(e.questionId, null, TODAY), ...e }]));
}

describe('format', () => {
  it('formatDateVi', () => {
    expect(formatDateVi('2026-12-02')).toBe('02/12/2026');
  });
  it('nextDueDate lấy ngày sớm nhất sau hôm nay, bỏ qua câu mới và câu đến hạn rồi', () => {
    const p = map([
      { questionId: 'a', box: 2, dueDate: '2026-12-20' },
      { questionId: 'b', box: 1, dueDate: '2026-12-13' },
      { questionId: 'c', box: 1, dueDate: '2026-12-11' },
      { questionId: 'd', box: 0, dueDate: null },
    ]);
    expect(nextDueDate(p, TODAY)).toBe('2026-12-13');
    expect(nextDueDate(map([{ questionId: 'x', box: 0, dueDate: null }]), TODAY)).toBeNull();
  });
  it('countMastered đếm hộp ≥ 4', () => {
    const p = map([
      { questionId: 'a', box: 4 },
      { questionId: 'b', box: 5 },
      { questionId: 'c', box: 3 },
    ]);
    expect(countMastered(p)).toBe(2);
  });
});
