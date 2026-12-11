import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTER, filterLibrary, foldVi } from '../../src/features/library/filter';
import { initialProgress } from '../../src/domain/progress';
import type { ProgressRecord, Question } from '../../src/domain/types';

function q(id: string, text: string, extra: Partial<Question> = {}): Question {
  return {
    id, type: 'single', text,
    choices: [{ id: 'a', text: 'Phương án A' }, { id: 'b', text: 'Phương án B' }],
    correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: id, ...extra,
  };
}
const qs = [
  q('1', 'Đối tượng nghiên cứu của chủ nghĩa trọng thương'),
  q('2', 'Quy luật giá trị là gì?', { type: 'multiple', correctIds: ['a', 'b'] }),
  q('3', 'Điền vào chỗ trống', { type: 'fill', choices: [], correctIds: [], acceptedAnswers: ['Lưu thông'] }),
];
const TODAY = '2026-12-11';
function progress(over: Record<string, Partial<ProgressRecord>>) {
  return new Map(qs.map((x) => [x.id, { ...initialProgress(x.id, null, TODAY), ...(over[x.id] ?? {}) }]));
}

describe('foldVi', () => {
  it('bỏ dấu và chữ đ', () => {
    expect(foldVi('Lưu thông')).toBe('luu thong');
    expect(foldVi('Đối TƯỢNG!')).toBe('doi tuong');
  });
  it('gấp cả chữ Đ hoa đứng đầu và dạng tổ hợp (NFD)', () => {
    expect(foldVi('ĐỒNG')).toBe('dong');
    expect(foldVi('Lûu thông'.normalize('NFD'))).toBe('luu thong');
  });
});

describe('filterLibrary', () => {
  const p = progress({
    '1': { box: 4, answered: 3 },
    '2': { box: 1, wrong: 2, flagged: true },
  });
  const run = (patch: Partial<typeof DEFAULT_FILTER>) =>
    filterLibrary(qs, p, { ...DEFAULT_FILTER, ...patch }).map((x) => x.id);

  it('không lọc thì trả về tất cả theo thứ tự', () => {
    expect(run({})).toEqual(['1', '2', '3']);
  });
  it('tìm không dấu, cả trong đáp án điền khuyết', () => {
    expect(run({ query: 'trong thuong' })).toEqual(['1']);
    expect(run({ query: 'luu thong' })).toEqual(['3']);
    expect(run({ query: 'phuong an b' })).toEqual(['1', '2']);
    expect(run({ query: 'khong co' })).toEqual([]);
  });
  it('tìm có dấu và chữ đ/Đ trong truy vấn', () => {
    expect(run({ query: 'Đối tượng' })).toEqual(['1']);
    expect(run({ query: 'doi tuong' })).toEqual(['1']);
    expect(run({ query: 'dien vao' })).toEqual(['3']);
  });
  it('lọc theo loại, trạng thái, cờ, từng sai và kết hợp', () => {
    expect(run({ type: 'multiple' })).toEqual(['2']);
    expect(run({ status: 'mastered' })).toEqual(['1']);
    expect(run({ status: 'new' })).toEqual(['3']);
    expect(run({ status: 'learning' })).toEqual(['2']);
    expect(run({ flaggedOnly: true })).toEqual(['2']);
    expect(run({ wrongOnly: true })).toEqual(['2']);
    expect(run({ type: 'multiple', wrongOnly: true, query: 'quy luat' })).toEqual(['2']);
    expect(run({ type: 'single', wrongOnly: true })).toEqual([]);
  });
});
