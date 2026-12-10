import { describe, expect, it } from 'vitest';
import { parseLmsText } from '../../src/importer/lmsParser';
import { COLLAPSED_SAMPLE, LINES_SAMPLE } from '../fixtures/lms';

describe('parseLmsText - văn bản dính liền (10 câu mẫu)', () => {
  const parsed = parseLmsText(COLLAPSED_SAMPLE);

  it('tách đủ 10 câu theo đúng số thứ tự', () => {
    expect(parsed.map((q) => q.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
  it('không câu nào có lỗi, mỗi câu có 4 lựa chọn và dạng một đáp án', () => {
    for (const q of parsed) {
      expect(q.issues, `câu ${q.number}`).toEqual([]);
      expect(q.choices, `câu ${q.number}`).toHaveLength(4);
      expect(q.type).toBe('single');
      expect(q.correctIds).toHaveLength(1);
    }
  });
  it('đọc đúng kết quả lần làm trước (câu 3 và 8 sai)', () => {
    const wrong = parsed.filter((q) => q.previousResult === 'wrong').map((q) => q.number);
    expect(wrong).toEqual([3, 8]);
    expect(parsed.filter((q) => q.previousResult === 'correct')).toHaveLength(8);
  });
  it('khớp đáp án đúng theo nội dung', () => {
    const byNumber = Object.fromEntries(parsed.map((q) => [q.number, q]));
    expect(byNumber[1].correctIds).toEqual(['c']);
    expect(byNumber[1].choices[2].text).toBe('Lưu thông');
    expect(byNumber[1].text).toBe(
      'Đối tượng nghiên cứu của chủ nghĩa trọng thương thuộc lĩnh vực nào dưới đây?',
    );
    expect(byNumber[2].correctIds).toEqual(['b']);
    expect(byNumber[3].correctIds).toEqual(['d']);
    expect(byNumber[4].correctIds).toEqual(['b']);
    expect(byNumber[4].choices[1].text).toBe('thế kỷ XVIII');
    expect(byNumber[5].correctIds).toEqual(['b']);
    expect(byNumber[6].correctIds).toEqual(['a']);
    expect(byNumber[7].correctIds).toEqual(['a']);
    expect(byNumber[8].correctIds).toEqual(['c']);
    expect(byNumber[9].correctIds).toEqual(['b']);
    expect(byNumber[10].correctIds).toEqual(['c']);
    expect(byNumber[10].choices.map((c) => c.text)).toEqual(['1612.', '1610.', '1615.', '1618.']);
  });
});

describe('parseLmsText - văn bản có xuống dòng', () => {
  const parsed = parseLmsText(LINES_SAMPLE);
  const byNumber = Object.fromEntries(parsed.map((q) => [q.number, q]));

  it('tách đúng 5 câu và không có lỗi', () => {
    expect(parsed.map((q) => q.number)).toEqual([1, 3, 11, 12, 13]);
    for (const q of parsed) expect(q.issues, `câu ${q.number}`).toEqual([]);
  });
  it('nhãn a./b. nằm riêng một dòng vẫn ghép đúng nội dung', () => {
    expect(byNumber[1].choices.map((c) => c.text)).toEqual([
      'Sản xuất',
      'Dịch vụ',
      'Lưu thông',
      'Tiền tệ',
    ]);
    expect(byNumber[1].correctIds).toEqual(['c']);
  });
  it('nối các dòng tiếp theo vào lựa chọn trước đó', () => {
    expect(byNumber[3].choices[1].text).toBe(
      'Những mối liên hệ phản ánh bản chất, khách quan, lặp đi lặp lại của các hiện tượng và quá trình kinh tế.',
    );
    expect(byNumber[3].correctIds).toEqual(['b']);
    expect(byNumber[3].previousResult).toBe('wrong');
  });
  it('nhận diện câu điền khuyết khi không có lựa chọn', () => {
    expect(byNumber[11]).toMatchObject({
      type: 'fill',
      choices: [],
      acceptedAnswers: ['giá trị thặng dư'],
      text: 'Học thuyết nào của C.Mác vạch rõ nguồn gốc của lợi nhuận?',
    });
  });
  it('nhận diện câu đúng/sai', () => {
    expect(byNumber[12]).toMatchObject({ type: 'truefalse', correctIds: ['a'] });
  });
  it('nhận diện câu nhiều đáp án', () => {
    expect(byNumber[13]).toMatchObject({ type: 'multiple', correctIds: ['a', 'b'] });
  });
});

describe('parseLmsText - lỗi và biên', () => {
  it('báo lỗi khi đáp án đúng không khớp lựa chọn nào', () => {
    const text =
      'Câu hỏi 1\nĐúng\nĐoạn văn câu hỏi\nHỏi gì?\na. Một\nb. Hai\nPhản hồi\nĐáp án đúng là: Ba';
    const [q] = parseLmsText(text);
    expect(q.issues.join(' ')).toContain('không khớp');
  });
  it('báo lỗi khi thiếu dòng đáp án đúng', () => {
    const text = 'Câu hỏi 1\nĐúng\nĐoạn văn câu hỏi\nHỏi gì?\na. Một\nb. Hai';
    const [q] = parseLmsText(text);
    expect(q.issues.join(' ')).toContain('Đáp án đúng');
  });
  it('trả về mảng rỗng khi không có mốc "Câu hỏi N"', () => {
    expect(parseLmsText('xin chào')).toEqual([]);
    expect(parseLmsText('')).toEqual([]);
  });
});

describe('parseLmsText - chi phí tách văn bản dính liền và lựa chọn không tách được', () => {
  it('chặn thời gian chạy với 60 ứng viên giả cho mỗi nhãn a. b. c. d.', () => {
    const noise = 'a.x b.x c.x d.x '.repeat(60);
    const text =
      `Câu hỏi 1ĐúngĐoạn văn câu hỏiHỏi gì ${noise}?` +
      'a.Mộtb.Haic.Bad.BốnPhản hồiĐáp án đúng là: Ba';
    const t0 = performance.now();
    const [q] = parseLmsText(text);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(500);
    // Nhiều cách tách ngang điểm: chỉ cần tách được 4 lựa chọn, đáp án khớp đúng
    // lựa chọn "Ba" và có cảnh báo cần kiểm tra lại.
    expect(q.choices).toHaveLength(4);
    expect(q.correctIds).toHaveLength(1);
    expect(q.choices.find((c) => c.id === q.correctIds[0])!.text).toBe('Ba');
    expect(q.issues).toEqual([]);
    expect(q.warnings.join(' ')).toContain('tách tự động');
  });
  it('câu đúng/sai dính liền không bị coi là điền khuyết sạch lỗi', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1ĐúngĐoạn văn câu hỏiQuy luật tồn tại khách quan.a.Đúngb.SaiPhản hồiĐáp án đúng là: Đúng',
    );
    expect(q.issues.length).toBeGreaterThan(0);
    expect(q.issues.join(' ')).toContain('lựa chọn');
  });
  it('câu dính liền chỉ có 3 lựa chọn bị báo lỗi', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1ĐúngĐoạn văn câu hỏiChọn đúng?a.Mộtb.Haic.BaPhản hồiĐáp án đúng là: Hai',
    );
    expect(q.issues.length).toBeGreaterThan(0);
  });
  it('câu điền khuyết thật dính liền vẫn không có lỗi', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1ĐúngĐoạn văn câu hỏiHọc thuyết nào vạch rõ nguồn gốc lợi nhuận?Phản hồiĐáp án đúng là: giá trị thặng dư',
    );
    expect(q).toMatchObject({ type: 'fill', issues: [] });
  });
  it('vẫn cảnh báo khi có nhiều cách tách ngang điểm', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1ĐúngĐoạn văn câu hỏiHỏi?a.Xb.Yc.Zd.Wa.Xb.Yc.Zd.WPhản hồiĐáp án đúng là: Q',
    );
    expect(q.warnings.join(' ')).toContain('tách tự động');
  });
});
