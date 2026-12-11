import { describe, expect, it } from 'vitest';
import { addDays, todayString } from '../../src/domain/dates';
import {
  INTERVAL_DAYS,
  isDue,
  nextAfterAnswer,
  nextAfterFlashcard,
  statusOf,
} from '../../src/domain/leitner';

describe('dates', () => {
  it('addDays cộng ngày qua ranh giới tháng và năm', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('todayString định dạng YYYY-MM-DD theo giờ địa phương', () => {
    expect(todayString(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

describe('nextAfterAnswer', () => {
  it('trả lời đúng thì lên một hộp và đặt lịch theo khoảng ôn', () => {
    expect(nextAfterAnswer(1, true, '2026-12-10')).toEqual({ box: 2, dueDate: '2026-12-13' });
  });
  it('câu mới (hộp 0) trả lời đúng vào hộp 1', () => {
    expect(nextAfterAnswer(0, true, '2026-12-10')).toEqual({ box: 1, dueDate: '2026-12-11' });
  });
  it('không vượt quá hộp 5', () => {
    expect(nextAfterAnswer(5, true, '2026-12-10')).toEqual({ box: 5, dueDate: '2027-01-09' });
  });
  it('trả lời sai thì về hộp 1', () => {
    expect(nextAfterAnswer(4, false, '2026-12-10')).toEqual({ box: 1, dueDate: '2026-12-11' });
  });
  it('khoảng ôn đúng như đặc tả', () => {
    expect([...INTERVAL_DAYS]).toEqual([1, 3, 7, 14, 30]);
  });
});

describe('nextAfterFlashcard', () => {
  it('Nhớ lên một hộp', () => {
    expect(nextAfterFlashcard(2, 'remember', '2026-12-10').box).toBe(3);
  });
  it('Mơ hồ giữ nguyên hộp (tối thiểu hộp 1)', () => {
    expect(nextAfterFlashcard(3, 'vague', '2026-12-10').box).toBe(3);
    expect(nextAfterFlashcard(0, 'vague', '2026-12-10').box).toBe(1);
  });
  it('Quên về hộp 1', () => {
    expect(nextAfterFlashcard(4, 'forget', '2026-12-10').box).toBe(1);
  });
});

describe('statusOf và isDue', () => {
  it('phân loại theo hộp', () => {
    expect(statusOf(0)).toBe('new');
    expect(statusOf(3)).toBe('learning');
    expect(statusOf(4)).toBe('mastered');
    expect(statusOf(5)).toBe('mastered');
  });
  it('isDue so sánh ngày, null thì không đến hạn', () => {
    expect(isDue('2026-12-10', '2026-12-10')).toBe(true);
    expect(isDue('2026-12-11', '2026-12-10')).toBe(false);
    expect(isDue(null, '2026-12-10')).toBe(false);
  });
});

describe('nextAfterFlashcard với hộp ngoài phạm vi', () => {
  it('không ném lỗi khi hộp lớn hơn MAX_BOX (dữ liệu hỏng)', () => {
    expect(() => nextAfterFlashcard(6, 'vague', '2026-12-10')).not.toThrow();
    expect(nextAfterFlashcard(6, 'vague', '2026-12-10').dueDate).toBe('2027-01-09');
  });
});
