// @vitest-environment jsdom
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuestionEditor } from '../../src/features/shared/QuestionEditor';
import type { Editable } from '../../src/importer/revise';

const start: Editable = {
  type: 'single',
  text: 'Câu hỏi?',
  choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }],
  correctIds: ['a'],
  acceptedAnswers: [],
  explanation: '',
};

let latest: Editable = start;
function Harness({ initial = start }: { initial?: Editable }) {
  const [v, setV] = useState(initial);
  latest = v;
  return <QuestionEditor value={v} onChange={setV} />;
}

describe('QuestionEditor', () => {
  it('đổi sang điền khuyết: hiện ô đáp án chấp nhận, cắt khoảng trắng và bỏ dòng trống', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Điền khuyết' }));
    const box = await screen.findByLabelText(/Đáp án chấp nhận/);
    expect(latest.type).toBe('fill');
    expect((box as HTMLTextAreaElement).value).toBe('A');
    fireEvent.change(box, { target: { value: '  một  \n\n hai\n   \n' } });
    expect(latest.acceptedAnswers).toEqual(['một', 'hai']);
  });

  it('một đáp án: bấm lựa chọn khác thì thay đáp án', async () => {
    render(<Harness />);
    const a = screen.getByRole('button', { name: 'Đáp án đúng: lựa chọn 1' });
    const b = screen.getByRole('button', { name: 'Đáp án đúng: lựa chọn 2' });
    expect(a.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(b);
    expect(latest.correctIds).toEqual(['b']);
    expect(a.getAttribute('aria-pressed')).toBe('false');
    expect(b.getAttribute('aria-pressed')).toBe('true');
  });

  it('nhiều đáp án: bật/tắt độc lập', async () => {
    render(<Harness initial={{ ...start, type: 'multiple' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Đáp án đúng: lựa chọn 2' }));
    expect(latest.correctIds).toEqual(['a', 'b']);
    await userEvent.click(screen.getByRole('button', { name: 'Đáp án đúng: lựa chọn 1' }));
    expect(latest.correctIds).toEqual(['b']);
  });

  it('thêm và xoá lựa chọn', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: /Thêm lựa chọn/ }));
    expect(latest.choices).toHaveLength(3);
    expect(latest.choices[2].text).toBe('');
    await userEvent.click(screen.getByRole('button', { name: 'Xoá lựa chọn 1' }));
    expect(latest.choices.map((c) => c.id)).not.toContain('a');
    expect(latest.correctIds).toEqual([]);
    expect(latest.choices).toHaveLength(2);
  });
});
