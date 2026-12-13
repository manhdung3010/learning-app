// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AutoNextBar } from '../../src/features/run/AutoNextBar';
import { QuestionTimer } from '../../src/features/run/QuestionTimer';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('AutoNextBar', () => {
  it('gọi onElapsed sau đúng ms, một lần', () => {
    const onElapsed = vi.fn();
    render(<AutoNextBar ms={1500} paused={false} onElapsed={onElapsed} onTogglePause={() => {}} />);
    act(() => { vi.advanceTimersByTime(1499); });
    expect(onElapsed).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(onElapsed).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onElapsed).toHaveBeenCalledTimes(1);
  });
  it('tạm dừng thì không chạy, và nút đổi chữ', () => {
    const onElapsed = vi.fn();
    const toggle = vi.fn();
    render(<AutoNextBar ms={1000} paused onElapsed={onElapsed} onTogglePause={toggle} />);
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(onElapsed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    expect(toggle).toHaveBeenCalledTimes(1);
  });
  it('đang chạy: nút là "Tạm dừng"', () => {
    render(<AutoNextBar ms={1000} paused={false} onElapsed={() => {}} onTogglePause={() => {}} />);
    expect(screen.getByRole('button', { name: 'Tạm dừng' })).toBeTruthy();
  });
  it('rerender không làm timer chạy lại từ đầu', () => {
    const onElapsed = vi.fn();
    const { rerender } = render(<AutoNextBar ms={1000} paused={false} onElapsed={onElapsed} onTogglePause={() => {}} />);
    act(() => { vi.advanceTimersByTime(600); });
    rerender(<AutoNextBar ms={1000} paused={false} onElapsed={onElapsed} onTogglePause={() => {}} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(onElapsed).toHaveBeenCalledTimes(1);
  });
});

describe('QuestionTimer', () => {
  it('đếm ngược và gọi onExpire khi hết giờ, một lần', () => {
    const onExpire = vi.fn();
    render(<QuestionTimer seconds={3} active onExpire={onExpire} />);
    expect(screen.getByRole('timer').textContent).toBe('3s');
    act(() => { vi.advanceTimersByTime(1100); });
    expect(screen.getByRole('timer').textContent).toBe('2s');
    expect(onExpire).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(2000); });
    expect(onExpire).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
  it('không hoạt động thì không đếm', () => {
    const onExpire = vi.fn();
    render(<QuestionTimer seconds={1} active={false} onExpire={onExpire} />);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onExpire).not.toHaveBeenCalled();
  });
});
