import { describe, expect, it } from 'vitest';
import {
  applyAnswer,
  applyFlashcard,
  initialProgress,
  nextStreak,
} from '../../src/domain/progress';

const TODAY = '2026-12-10';

describe('initialProgress', () => {
  it('câu sai ở lần làm trước vào hộp 1 và đến hạn ngay', () => {
    const p = initialProgress('q1', 'wrong', TODAY);
    expect(p).toMatchObject({ box: 1, dueDate: TODAY, wrong: 1, correct: 0, streak: 0 });
  });
  it('câu đúng ở lần làm trước vào hộp 1 và ôn lại sau 1 ngày', () => {
    const p = initialProgress('q1', 'correct', TODAY);
    expect(p).toMatchObject({ box: 1, dueDate: '2026-12-11', correct: 1, streak: 1 });
  });
  it('câu chưa có lịch sử là câu mới', () => {
    const p = initialProgress('q1', null, TODAY);
    expect(p).toMatchObject({ box: 0, dueDate: null, answered: 0, flagged: false, note: '' });
  });
});

describe('applyAnswer', () => {
  it('đúng: tăng đếm, tăng chuỗi, lên hộp, cập nhật thời gian trung bình', () => {
    const p0 = initialProgress('q1', null, TODAY);
    const p1 = applyAnswer(p0, true, 4000, TODAY, 111);
    expect(p1).toMatchObject({
      correct: 1,
      wrong: 0,
      streak: 1,
      box: 1,
      dueDate: '2026-12-11',
      answered: 1,
      avgMs: 4000,
      lastAnswerAt: 111,
    });
    const p2 = applyAnswer(p1, true, 2000, TODAY, 222);
    expect(p2).toMatchObject({ streak: 2, box: 2, answered: 2, avgMs: 3000 });
  });
  it('sai: reset chuỗi và về hộp 1', () => {
    const p0 = { ...initialProgress('q1', null, TODAY), box: 3, streak: 2, answered: 2, avgMs: 1000 };
    const p1 = applyAnswer(p0, false, 3000, TODAY, 5);
    expect(p1).toMatchObject({ wrong: 1, streak: 0, box: 1, dueDate: '2026-12-11' });
  });
});

describe('applyFlashcard', () => {
  it('Nhớ tính là đúng, Quên tính là sai, Mơ hồ không đổi bộ đếm', () => {
    const p0 = { ...initialProgress('q1', null, TODAY), box: 2 };
    expect(applyFlashcard(p0, 'remember', TODAY, 1)).toMatchObject({ correct: 1, box: 3 });
    expect(applyFlashcard(p0, 'forget', TODAY, 1)).toMatchObject({ wrong: 1, box: 1 });
    expect(applyFlashcard(p0, 'vague', TODAY, 1)).toMatchObject({ correct: 0, wrong: 0, box: 2 });
  });
});

describe('nextStreak', () => {
  it('cùng ngày giữ nguyên', () => {
    expect(nextStreak('2026-12-10', 4, '2026-12-10')).toBe(4);
  });
  it('ngày liền kề thì cộng thêm 1', () => {
    expect(nextStreak('2026-12-09', 4, '2026-12-10')).toBe(5);
  });
  it('bỏ lỡ ngày hoặc lần đầu thì bắt đầu lại từ 1', () => {
    expect(nextStreak('2026-12-07', 4, '2026-12-10')).toBe(1);
    expect(nextStreak(null, 0, '2026-12-10')).toBe(1);
  });
});

describe('applyAnswer - thời gian không hợp lệ (N6)', () => {
  it('ms NaN được xem như 0, avgMs luôn hữu hạn', () => {
    const p = applyAnswer(initialProgress('q1', null, TODAY), true, NaN, TODAY, 1);
    expect(p.avgMs).toBe(0);
    expect(p.answered).toBe(1);
  });
});
