// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Question } from '../../src/domain/types';
import { FeedbackPanel } from '../../src/features/shared/FeedbackPanel';

const QUESTION: Question = {
  id: 'q1',
  type: 'single',
  text: 'Câu 1?',
  choices: [
    { id: 'a', text: 'Đúng' },
    { id: 'b', text: 'Sai' },
  ],
  correctIds: ['a'],
  acceptedAnswers: [],
  explanation: '',
  fingerprint: 'fp-q1',
};

describe('FeedbackPanel', () => {
  it('thử lưu lại khi onNoteSave trả về false và không lưu lặp sau khi thành công', async () => {
    const onNoteSave = vi.fn<(note: string) => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    render(<FeedbackPanel question={QUESTION} correct={null} note="" onNoteSave={onNoteSave} />);
    const box = screen.getByLabelText('Ghi chú của bạn');

    fireEvent.change(box, { target: { value: 'Nhớ kỹ' } });
    fireEvent.blur(box);
    await waitFor(() => expect(onNoteSave).toHaveBeenCalledTimes(1));

    fireEvent.blur(box);
    await waitFor(() => expect(onNoteSave).toHaveBeenCalledTimes(2));

    // Sau khi đã trả về true, rời ô lần nữa với cùng nội dung sẽ không gọi lại.
    fireEvent.blur(box);
    await new Promise((r) => setTimeout(r, 20));
    expect(onNoteSave).toHaveBeenCalledTimes(2);
  });

  it('thử lưu lại khi onNoteSave bị reject mà không gây unhandled rejection', async () => {
    const onNoteSave = vi.fn<(note: string) => Promise<boolean>>()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockResolvedValueOnce(true);

    render(<FeedbackPanel question={QUESTION} correct={null} note="" onNoteSave={onNoteSave} />);
    const box = screen.getByLabelText('Ghi chú của bạn');

    fireEvent.change(box, { target: { value: 'Ghi chú lỗi' } });
    fireEvent.blur(box);
    await waitFor(() => expect(onNoteSave).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 0));

    fireEvent.blur(box);
    await waitFor(() => expect(onNoteSave).toHaveBeenCalledTimes(2));

    fireEvent.blur(box);
    await new Promise((r) => setTimeout(r, 20));
    expect(onNoteSave).toHaveBeenCalledTimes(2);
  });

  it('bỏ qua kết quả cũ hoàn thành muộn so với lần lưu mới hơn', async () => {
    let resolveFirst!: (ok: boolean) => void;
    let resolveSecond!: (ok: boolean) => void;
    const onNoteSave = vi.fn<(note: string) => Promise<boolean>>()
      .mockImplementationOnce(() => new Promise((r) => { resolveFirst = r; }))
      .mockImplementationOnce(() => new Promise((r) => { resolveSecond = r; }))
      .mockResolvedValueOnce(true);

    render(<FeedbackPanel question={QUESTION} correct={null} note="" onNoteSave={onNoteSave} />);
    const box = screen.getByLabelText('Ghi chú của bạn');

    fireEvent.change(box, { target: { value: 'Bản 1' } });
    fireEvent.blur(box);
    fireEvent.change(box, { target: { value: 'Bản 2' } });
    fireEvent.blur(box);
    expect(onNoteSave).toHaveBeenCalledTimes(2);

    resolveSecond(false);
    resolveFirst(true);
    await new Promise((r) => setTimeout(r, 0));

    fireEvent.blur(box);
    await waitFor(() => expect(onNoteSave).toHaveBeenCalledTimes(3));
    expect(onNoteSave).toHaveBeenLastCalledWith('Bản 2');
  });
});
