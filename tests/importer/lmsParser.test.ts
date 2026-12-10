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

describe('parseLmsText - vòng sửa cuối (I1, I2, I3, I6, M2, M3)', () => {
  it('I1: "Câu hỏi N" nằm trong nội dung câu không tạo câu giả', () => {
    const parsed = parseLmsText(
      'Câu hỏi 1ĐúngĐoạn văn câu hỏiXem lại Câu hỏi 2 ở trên, chọn?a.Xb.Yc.Zd.WPhản hồiĐáp án đúng là: X',
    );
    expect(parsed.map((q) => q.number)).toEqual([1]);
    expect(parsed[0].text).toContain('Câu hỏi 2');
    expect(parsed[0].correctIds).toEqual(['a']);
  });
  it('I1: báo lỗi khi số câu trùng hoặc đi lùi trong một lần dán', () => {
    const block = (n: number) =>
      `Câu hỏi ${n}ĐúngĐoạn văn câu hỏiHỏi gì?a.Xb.Yc.Zd.WPhản hồiĐáp án đúng là: X`;
    const dup = parseLmsText(block(1) + block(1));
    expect(dup[0].issues).toEqual([]);
    expect(dup[1].issues.join(' ')).toContain('trùng');
    const back = parseLmsText(block(3) + block(2));
    expect(back[1].issues.join(' ')).toContain('thứ tự');
  });
  it('I2: đáp án nhiều lựa chọn không khớp nhầm theo chuỗi con', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1\nĐúng\nĐoạn văn câu hỏi\nChọn?\na. Lao động\nb. Lao động sống\nc. Đất đai\nPhản hồi\nCác đáp án đúng là: Lao động sống, Đất đai',
    );
    expect(q.correctIds).toEqual(['b', 'c']);
    expect(q.issues).toEqual([]);
  });
  it('I2: phần đáp án không khớp lựa chọn nào bị báo lỗi', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1\nĐúng\nĐoạn văn câu hỏi\nChọn?\na. Một\nb. Hai\nc. Ba\nPhản hồi\nCác đáp án đúng là: Một, Bốn',
    );
    expect(q.issues.join(' ')).toContain('không khớp');
  });
  it('I3: câu dính liền có lựa chọn e bị báo lỗi', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1ĐúngĐoạn văn câu hỏiChọn?a.Mộtb.Haic.Bad.Bốne.NămPhản hồiĐáp án đúng là: Một',
    );
    expect(q.issues.join(' ')).toContain('lựa chọn e');
  });
  it('I6: "Đúng một phần" tính là sai', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1Đúng một phầnĐoạn văn câu hỏiHỏi?a.Xb.Yc.Zd.WPhản hồiĐáp án đúng là: X',
    );
    expect(q.previousResult).toBe('wrong');
    const [n] = parseLmsText(
      'Câu hỏi 1Chưa trả lờiĐoạn văn câu hỏiHỏi?a.Xb.Yc.Zd.WPhản hồiĐáp án đúng là: X',
    );
    expect(n.previousResult).toBeNull();
  });
  it('M2: câu đúng/sai kiểu Moodle không có nhãn a./b.', () => {
    const [q] = parseLmsText(
      "Câu hỏi 1\nSai\nĐoạn văn câu hỏi\nTrái đất quay quanh mặt trời.\nPhản hồi\nĐáp án đúng là 'Đúng'.",
    );
    expect(q).toMatchObject({
      type: 'truefalse',
      choices: [
        { id: 'a', text: 'Đúng' },
        { id: 'b', text: 'Sai' },
      ],
      correctIds: ['a'],
      issues: [],
      warnings: [],
    });
    const [s] = parseLmsText(
      "Câu hỏi 1\nĐúng\nĐoạn văn câu hỏi\nMặt trời quay quanh trái đất.\nPhản hồi\nĐáp án đúng là 'Sai'.",
    );
    expect(s.correctIds).toEqual(['b']);
  });
  it('M3: dòng Moodle thừa không lọt vào nội dung câu hỏi', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1\nĐúng\nĐạt điểm 1,00 trên 1,00\nKhông gắn cờ\nĐặt cờ\nĐoạn văn câu hỏi\nHỏi gì?\na. X\nb. Y\nPhản hồi\nĐáp án đúng là: X',
    );
    expect(q.text).toBe('Hỏi gì?');
  });
});

describe('parseLmsText - vòng sửa cuối 2 (N1-N5)', () => {
  const block4 =
    'Câu hỏi 4\nĐúng\nĐoạn văn câu hỏi\nQ4?\na. x1\nb. x2\nc. x3\nd. x4\nPhản hồi\nĐáp án đúng là: x1\n';
  const tail5 = (head: string) =>
    `${head}\nĐạt điểm 1,00 trên 1,00\nĐặt cờ\nĐoạn văn câu hỏi\nQ5?\na. y1\nb. y2\nc. y3\nd. y4\nPhản hồi\nĐáp án đúng là: y3`;

  it('N1: tiêu đề bắt đầu bằng từ trạng thái mới vẫn tách thành câu riêng', () => {
    for (const head of ['Câu hỏi 5', 'Câu hỏi 5\nHoàn thành']) {
      const parsed = parseLmsText(block4 + tail5(head));
      expect(parsed.map((q) => q.number)).toEqual([4, 5]);
      expect(parsed[1].text).toBe('Q5?');
      expect(parsed[1].correctIds).toEqual(['c']);
    }
  });
  it('N1: lưới an toàn báo lỗi khi một khối có thể chứa nhiều câu', () => {
    const parsed = parseLmsText(block4 + tail5('Câu hỏi 5\nMới'));
    expect(parsed.map((q) => q.number)).toEqual([4]);
    expect(parsed[0].issues.join(' ')).toContain('nhiều câu hỏi');
  });
  it('N2: "Câu hỏi 2 Đúng hay Sai?" trong nội dung không tạo câu giả', () => {
    const parsed = parseLmsText(
      'Câu hỏi 1ĐúngĐoạn văn câu hỏiNhận định ở Câu hỏi 2 Đúng hay Sai?a.Xb.Yc.Zd.WPhản hồiĐáp án đúng là: X',
    );
    expect(parsed.map((q) => q.number)).toEqual([1]);
    expect(parsed[0].text).toContain('Câu hỏi 2 Đúng hay Sai?');
  });
  it('N2: đầu khối thật vẫn tách (dính liền, không trạng thái)', () => {
    const b = (n: number, mid: string) =>
      `Câu hỏi ${n}${mid}Đoạn văn câu hỏiHỏi?a.Xb.Yc.Zd.WPhản hồiĐáp án đúng là: X`;
    const parsed = parseLmsText(b(1, 'ĐúngKhông gắn cờ') + b(2, 'Không gắn cờ') + b(3, 'Sai'));
    expect(parsed.map((q) => q.number)).toEqual([1, 2, 3]);
  });
  it('N3: URL dính liền có "le.c" chỉ cảnh báo, không chặn', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1ĐúngĐoạn văn câu hỏiCông cụ tìm kiếm?a.bing.comb.yahoo.comc.duckduckgo.comd.google.comPhản hồiĐáp án đúng là: bing.com',
    );
    expect(q.correctIds).toEqual(['a']);
    expect(q.issues).toEqual([]);
  });
  it('N4: bỏ "Đạt điểm ... Đặt cờ" khi không có "Đoạn văn câu hỏi"', () => {
    const [q] = parseLmsText(
      'Câu hỏi 1\nĐúng\nĐạt điểm 1,00 trên 1,00\nĐặt cờ\nThủ đô VN là?\na. Hà Nội\nb. Huế\nPhản hồi\nĐáp án đúng là: Hà Nội',
    );
    expect(q.text).toBe('Thủ đô VN là?');
  });
  it('N5: câu đúng/sai Moodle bỏ "Chọn một: Đúng Sai" khỏi nội dung', () => {
    const [a] = parseLmsText(
      'Câu hỏi 1\nĐúng\nĐoạn văn câu hỏi\nTrái đất tròn.\nChọn một:\nĐúng\nSai\nPhản hồi\nĐáp án đúng là \'Đúng\'.',
    );
    expect(a.text).toBe('Trái đất tròn.');
    const [b] = parseLmsText(
      "Câu hỏi 1ĐúngĐoạn văn câu hỏiTrái đất tròn.Chọn một:ĐúngSaiPhản hồiĐáp án đúng là 'Đúng'.",
    );
    expect(b.text).toBe('Trái đất tròn.');
    expect(b.type).toBe('truefalse');
  });
});
