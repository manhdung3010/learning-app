// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuestionView } from '../../src/features/shared/QuestionView';
import type { Question } from '../../src/domain/types';

function base(over: Partial<Question>): Question {
  return {
    id: 'q', type: 'single', text: 'Thủ đô của Việt Nam?',
    choices: [{ id: 'a', text: 'Hà Nội' }, { id: 'b', text: 'Huế' }, { id: 'c', text: 'Đà Nẵng' }],
    correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: 'fp', ...over,
  };
}

describe('QuestionView', () => {
  it('một đáp án + instant: bấm là chấm ngay với đúng id', async () => {
    const onCommit = vi.fn();
    render(<QuestionView question={base({})} answer={null} revealed={false} instant onChange={() => {}} onCommit={onCommit} />);
    await userEvent.click(screen.getByRole('radio', { name: /Huế/ }));
    expect(onCommit).toHaveBeenCalledWith(['b']);
  });

  it('thi thử (không instant): bấm chỉ đổi đáp án, không chấm', async () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(<QuestionView question={base({})} answer={null} revealed={false} instant={false} onChange={onChange} onCommit={onCommit} />);
    await userEvent.click(screen.getByRole('radio', { name: /Huế/ }));
    expect(onChange).toHaveBeenCalledWith(['b']);
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Kiểm tra' })).toBeNull();
  });

  it('nhiều đáp án: bật/tắt rồi bấm Kiểm tra mới chấm', async () => {
    const q = base({ type: 'multiple', correctIds: ['a', 'b'] });
    const onChange = vi.fn();
    const onCommit = vi.fn();
    const { rerender } = render(
      <QuestionView question={q} answer={[]} revealed={false} instant onChange={onChange} onCommit={onCommit} />,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: /Hà Nội/ }));
    expect(onChange).toHaveBeenLastCalledWith(['a']);
    expect(screen.getByRole('button', { name: 'Kiểm tra' }).hasAttribute('disabled')).toBe(true);
    rerender(<QuestionView question={q} answer={['a', 'b']} revealed={false} instant onChange={onChange} onCommit={onCommit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    expect(onCommit).toHaveBeenCalledWith(['a', 'b']);
  });

  it('đã chấm: đánh dấu đáp án đúng, đáp án sai đã chọn, và khoá thao tác', () => {
    render(<QuestionView question={base({})} answer={['b']} revealed instant onChange={() => {}} onCommit={() => {}} />);
    expect(screen.getByRole('radio', { name: /Hà Nội/ }).textContent).toContain('đáp án đúng');
    expect(screen.getByRole('radio', { name: /Huế/ }).textContent).toContain('bạn chọn, sai');
    expect(screen.getByRole('radio', { name: /Đà Nẵng/ }).hasAttribute('disabled')).toBe(true);
  });

  it('điền khuyết: Enter chấm, ô trống thì không', () => {
    const q = base({ type: 'fill', choices: [], correctIds: [], acceptedAnswers: ['Lưu thông'] });
    const onCommit = vi.fn();
    const { rerender } = render(
      <QuestionView question={q} answer="" revealed={false} instant onChange={() => {}} onCommit={onCommit} />,
    );
    const input = screen.getByLabelText('Câu trả lời của bạn');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).not.toHaveBeenCalled();
    rerender(<QuestionView question={q} answer="lưu thông" revealed={false} instant onChange={() => {}} onCommit={onCommit} />);
    fireEvent.keyDown(screen.getByLabelText('Câu trả lời của bạn'), { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledWith('lưu thông');
  });
});
