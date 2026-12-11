import { describe, expect, it } from 'vitest';
import {
  addChoice, removeChoice, setChoiceText, setType, toggleCorrect, validateEditable, type Editable,
} from '../../src/importer/revise';

function single(): Editable {
  return {
    type: 'single',
    text: 'Câu hỏi?',
    choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
  };
}

describe('validateEditable', () => {
  it('câu hợp lệ không có lỗi', () => {
    expect(validateEditable(single())).toEqual([]);
  });
  it('bắt các lỗi chặn của câu chọn đáp án', () => {
    expect(validateEditable({ ...single(), text: '  ' })).toContain('Thiếu nội dung câu hỏi');
    expect(validateEditable({ ...single(), correctIds: [] })).toContain('Chưa chọn đáp án đúng');
    expect(validateEditable({ ...single(), correctIds: ['a', 'b'] })).toContain('Dạng này chỉ có một đáp án đúng');
    expect(validateEditable({ ...single(), choices: [{ id: 'a', text: 'A' }] })).toContain('Cần ít nhất 2 lựa chọn');
    expect(validateEditable({ ...single(), correctIds: ['zzz'] })).toContain('Đáp án đúng không thuộc danh sách lựa chọn');
    expect(
      validateEditable({ ...single(), choices: [{ id: 'a', text: '' }, { id: 'b', text: 'B' }] }),
    ).toContain('Có lựa chọn bị trống');
  });
  it('nhiều đáp án cho phép nhiều đáp án đúng', () => {
    expect(validateEditable({ ...single(), type: 'multiple', correctIds: ['a', 'b'] })).toEqual([]);
  });
  it('điền khuyết cần ít nhất một đáp án chấp nhận', () => {
    const fill: Editable = { ...single(), type: 'fill', choices: [], correctIds: [], acceptedAnswers: [' '] };
    expect(validateEditable(fill)).toContain('Chưa có đáp án chấp nhận được');
    expect(validateEditable({ ...fill, acceptedAnswers: ['Lưu thông'] })).toEqual([]);
  });
});

describe('chỉnh sửa', () => {
  it('toggleCorrect: một đáp án thì thay thế, nhiều đáp án thì bật/tắt', () => {
    expect(toggleCorrect(single(), 'b').correctIds).toEqual(['b']);
    const m = { ...single(), type: 'multiple' as const, correctIds: ['a'] };
    expect(toggleCorrect(m, 'b').correctIds).toEqual(['a', 'b']);
    expect(toggleCorrect(toggleCorrect(m, 'b'), 'a').correctIds).toEqual(['b']);
  });
  it('setType: nhiều → một giữ đáp án đầu; sang điền khuyết lấy chữ của đáp án đúng', () => {
    const m = { ...single(), type: 'multiple' as const, correctIds: ['b', 'c'] };
    expect(setType(m, 'single').correctIds).toEqual(['b']);
    const f = setType(single(), 'fill');
    expect(f).toMatchObject({ type: 'fill', choices: [], correctIds: [], acceptedAnswers: ['A'] });
  });
  it('setType cùng loại trả về chính đối tượng', () => {
    const s = single();
    expect(setType(s, 'single')).toBe(s);
  });
  it('setChoiceText / addChoice / removeChoice', () => {
    expect(setChoiceText(single(), 'b', 'Mới').choices[1]?.text).toBe('Mới');
    const added = addChoice(single());
    expect(added.choices).toHaveLength(4);
    expect(new Set(added.choices.map((c) => c.id)).size).toBe(4);
    const removed = removeChoice(single(), 'a');
    expect(removed.choices.map((c) => c.id)).toEqual(['b', 'c']);
    expect(removed.correctIds).toEqual([]);
  });
});
