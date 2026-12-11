// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Dialog } from '../../src/ui/Dialog';

describe('Dialog', () => {
  it('chỉ dựng nội dung khi mở và gắn tiêu đề', () => {
    const { rerender } = render(
      <Dialog open={false} onClose={() => {}} title="Nộp bài?">
        <p>Nội dung</p>
      </Dialog>,
    );
    expect(screen.queryByText('Nội dung')).toBeNull();
    rerender(
      <Dialog open onClose={() => {}} title="Nộp bài?">
        <p>Nội dung</p>
      </Dialog>,
    );
    expect(screen.getByText('Nội dung')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Nộp bài?' })).toBeTruthy();
  });
  it('gọi onClose khi phần tử dialog phát sự kiện close', () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <p>x</p>
      </Dialog>,
    );
    screen.getByRole('dialog').dispatchEvent(new Event('close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('đóng xong trả tiêu điểm về nút đã mở hộp', () => {
    const { rerender } = render(
      <div>
        <button>mở</button>
        <Dialog open={false} onClose={() => {}} title="T"><p>x</p></Dialog>
      </div>,
    );
    const opener = screen.getByRole('button', { name: 'mở' });
    opener.focus();
    rerender(
      <div>
        <button>mở</button>
        <Dialog open onClose={() => {}} title="T"><p>x</p></Dialog>
      </div>,
    );
    (document.body as HTMLElement).focus();
    rerender(
      <div>
        <button>mở</button>
        <Dialog open={false} onClose={() => {}} title="T"><p>x</p></Dialog>
      </div>,
    );
    expect(document.activeElement).toBe(opener);
  });
});
