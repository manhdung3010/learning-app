import { describe, expect, it } from 'vitest';
import { normalizeLoose, questionFingerprint } from '../../src/domain/normalize';

describe('normalizeLoose', () => {
  it('bỏ dấu câu cuối và đưa về chữ thường', () => {
    expect(normalizeLoose('Lưu thông.')).toBe('lưu thông');
  });
  it('gộp khoảng trắng và khoảng trắng không ngắt', () => {
    expect(normalizeLoose('Học   thuyết giá trị')).toBe('học thuyết giá trị');
  });
  it('coi dạng dựng sẵn và dạng tổ hợp của dấu tiếng Việt là một', () => {
    expect(normalizeLoose('e\u0301')).toBe(normalizeLoose('\u00e9'));
    expect(normalizeLoose('e\u0301')).toBe('\u00e9');
  });
  it('thay dấu câu giữa chuỗi bằng khoảng trắng', () => {
    expect(normalizeLoose('Mác – Lênin, C.Mác')).toBe('mác lênin c mác');
  });
  it('giữ nguyên chữ số', () => {
    expect(normalizeLoose('1615.')).toBe('1615');
  });
});

describe('questionFingerprint', () => {
  it('giống nhau khi chỉ khác hoa/thường và dấu câu', () => {
    const a = questionFingerprint('Quy luật kinh tế là:', ['Một.', 'Hai']);
    const b = questionFingerprint('quy luật kinh tế là', ['hai', 'Một']);
    expect(a).toBe(b);
  });
  it('khác nhau khi lựa chọn khác', () => {
    const a = questionFingerprint('Câu A?', ['x', 'y']);
    const b = questionFingerprint('Câu A?', ['x', 'z']);
    expect(a).not.toBe(b);
  });
});
