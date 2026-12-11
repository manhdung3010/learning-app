// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useQuestionKeys, type QuestionKeyOptions } from '../../src/features/shared/useQuestionKeys';

function Harness(props: Partial<QuestionKeyOptions> & Pick<QuestionKeyOptions, 'onPick'>) {
  useQuestionKeys({ enabled: true, canPick: true, choiceCount: 4, ...props });
  return (
    <div>
      <input aria-label="ô nhập" />
      <textarea aria-label="ghi chú" />
      <button type="button">Câu tiếp</button>
      <button type="button" role="checkbox" aria-checked="false">Lựa chọn</button>
    </div>
  );
}

describe('useQuestionKeys', () => {
  it('phím số 1-4 và chữ A-D chọn đáp án tương ứng', () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    fireEvent.keyDown(window, { key: '1' });
    fireEvent.keyDown(window, { key: '4' });
    fireEvent.keyDown(window, { key: 'b' });
    fireEvent.keyDown(window, { key: 'D' });
    fireEvent.keyDown(window, { key: '5' });
    expect(onPick.mock.calls.map((c) => c[0])).toEqual([0, 3, 1, 3]);
  });

  it('digitsOnly: bỏ phím chữ', () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} digitsOnly />);
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: '2' });
    expect(onPick.mock.calls.map((c) => c[0])).toEqual([1]);
  });

  it('F gắn cờ, Enter gọi onEnter', () => {
    const onFlag = vi.fn();
    const onEnter = vi.fn();
    render(<Harness onPick={() => {}} onFlag={onFlag} onEnter={onEnter} />);
    fireEvent.keyDown(window, { key: 'f' });
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onFlag).toHaveBeenCalledTimes(1);
    expect(onEnter).toHaveBeenCalledTimes(1);
  });

  it('bỏ qua phím khi đang gõ trong INPUT/TEXTAREA', () => {
    const onPick = vi.fn();
    const onFlag = vi.fn();
    const onEnter = vi.fn();
    render(<Harness onPick={onPick} onFlag={onFlag} onEnter={onEnter} />);
    for (const el of [screen.getByLabelText('ô nhập'), screen.getByLabelText('ghi chú')]) {
      fireEvent.keyDown(el, { key: '1' });
      fireEvent.keyDown(el, { key: 'f' });
      fireEvent.keyDown(el, { key: 'Enter' });
    }
    expect(onPick).not.toHaveBeenCalled();
    expect(onFlag).not.toHaveBeenCalled();
    expect(onEnter).not.toHaveBeenCalled();
  });

  it('Enter trên nút Câu tiếp giữ hành vi gốc; trên nút lựa chọn thì gọi onEnter', () => {
    const onEnter = vi.fn();
    render(<Harness onPick={() => {}} onEnter={onEnter} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Câu tiếp' }), { key: 'Enter' });
    expect(onEnter).not.toHaveBeenCalled();
    const ok = fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Lựa chọn' }), { key: 'Enter' });
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(ok).toBe(false); // đã preventDefault nên click gốc không chạy
  });

  it('bỏ qua phím giữ lặp và Enter khi đang gõ tiếng Việt (IME)', () => {
    const onPick = vi.fn();
    const onEnter = vi.fn();
    render(<Harness onPick={onPick} onEnter={onEnter} />);
    fireEvent.keyDown(window, { key: '1', repeat: true });
    fireEvent.keyDown(window, { key: 'Enter', isComposing: true });
    expect(onPick).not.toHaveBeenCalled();
    expect(onEnter).not.toHaveBeenCalled();
  });
});
