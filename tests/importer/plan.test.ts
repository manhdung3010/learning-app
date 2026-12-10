import { describe, expect, it } from 'vitest';
import { parseLmsText } from '../../src/importer/lmsParser';
import { planImport } from '../../src/importer/plan';
import { LINES_SAMPLE } from '../fixtures/lms';

describe('planImport', () => {
  const parsed = parseLmsText(LINES_SAMPLE);

  it('đưa toàn bộ câu hợp lệ vào danh sách thêm, kèm kết quả lần trước', () => {
    const plan = planImport(parsed, new Set());
    expect(plan.toAdd).toHaveLength(5);
    expect(plan.duplicates).toHaveLength(0);
    expect(plan.invalid).toHaveLength(0);
    const first = plan.toAdd[0];
    expect(first.previousResult).toBe('correct');
    expect(first.question.text).toContain('Đối tượng nghiên cứu');
    expect(first.question.choices).toHaveLength(4);
    expect(first.question.correctIds).toEqual(['c']);
    expect(first.question.id).toBeTruthy();
    expect(new Set(plan.toAdd.map((i) => i.question.id)).size).toBe(5);
  });

  it('coi câu đã có trong dữ liệu là trùng', () => {
    const first = planImport(parsed, new Set());
    const existing = new Set(first.toAdd.map((i) => i.question.fingerprint));
    const second = planImport(parsed, existing);
    expect(second.toAdd).toHaveLength(0);
    expect(second.duplicates).toHaveLength(5);
  });

  it('coi câu lặp lại trong cùng lần dán là trùng', () => {
    const plan = planImport([parsed[0], parsed[0]], new Set());
    expect(plan.toAdd).toHaveLength(1);
    expect(plan.duplicates).toHaveLength(1);
  });

  it('tách câu có lỗi sang danh sách invalid', () => {
    const bad = { ...parsed[0], issues: ['Đáp án đúng không khớp với lựa chọn nào'] };
    const plan = planImport([bad, parsed[1]], new Set());
    expect(plan.invalid).toHaveLength(1);
    expect(plan.toAdd).toHaveLength(1);
  });

  it('câu điền khuyết giữ đáp án chấp nhận', () => {
    const plan = planImport(parsed, new Set());
    const fill = plan.toAdd.find((i) => i.question.type === 'fill')!;
    expect(fill.question.acceptedAnswers).toEqual(['giá trị thặng dư']);
    expect(fill.question.choices).toEqual([]);
  });
});
