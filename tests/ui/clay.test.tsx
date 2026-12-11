// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Chip, ProgressBar } from '../../src/ui/Clay';
import { cx } from '../../src/ui/cx';

describe('cx', () => {
  it('bỏ giá trị falsy', () => {
    expect(cx('a', false, null, undefined, 'b')).toBe('a b');
  });
});

describe('Button', () => {
  it('gọi onClick và có type=button', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Bắt đầu</Button>);
    const btn = screen.getByRole('button', { name: 'Bắt đầu' });
    expect(btn.getAttribute('type')).toBe('button');
    await userEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
  it('disabled thì không gọi onClick', async () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Lưu</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Chip', () => {
  it('phản ánh selected bằng aria-pressed', () => {
    render(<Chip selected>Tất cả</Chip>);
    expect(screen.getByRole('button', { name: 'Tất cả' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('ProgressBar', () => {
  it('kẹp giá trị và đặt aria', () => {
    render(<ProgressBar value={15} max={10} label="Tiến độ" />);
    const bar = screen.getByRole('progressbar', { name: 'Tiến độ' });
    expect(bar.getAttribute('aria-valuenow')).toBe('10');
    expect(bar.getAttribute('aria-valuemax')).toBe('10');
  });
  it('max = 0 không chia cho 0', () => {
    render(<ProgressBar value={0} max={0} label="Rỗng" />);
    expect(screen.getByRole('progressbar', { name: 'Rỗng' }).getAttribute('aria-valuenow')).toBe('0');
  });
});
