// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { CountUp, formatDecimalVi } from '../../src/ui/CountUp';

beforeEach(() => {
  document.documentElement.classList.remove('reduce-motion');
});

afterEach(() => {
  document.documentElement.classList.remove('reduce-motion');
});

describe('formatDecimalVi', () => {
  it('dùng dấu phẩy cho phần thập phân', () => {
    expect(formatDecimalVi(7.5, 1)).toBe('7,5');
    expect(formatDecimalVi(10, 1)).toBe('10,0');
    expect(formatDecimalVi(3, 0)).toBe('3');
  });
});

describe('CountUp', () => {
  it('đếm từ 0 lên giá trị đích, ẩn số trung gian với trợ năng, đích xác ở cuối', () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<p><CountUp value={120} durationMs={1000} /></p>);
      const p = container.querySelector('p')!;
      // Trợ năng luôn thấy giá trị đích ngay từ đầu.
      expect(p.querySelector('.sr-only')?.textContent).toBe('120');
      expect(p.querySelector('[aria-hidden="true"]')?.textContent).toBe('0');
      act(() => {
        vi.advanceTimersByTime(400);
      });
      const mid = Number(p.querySelector('[aria-hidden="true"]')?.textContent);
      expect(mid).toBeGreaterThan(0);
      expect(mid).toBeLessThan(120);
      act(() => {
        vi.advanceTimersByTime(1200);
      });
      expect(p.textContent).toBe('120');
      expect(p.querySelector('.sr-only')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('giá trị đổi thì đếm từ số đang hiện sang số mới', () => {
    vi.useFakeTimers();
    try {
      const { container, rerender } = render(<p><CountUp value={10} durationMs={500} /></p>);
      act(() => {
        vi.advanceTimersByTime(700);
      });
      expect(container.textContent).toBe('10');
      rerender(<p><CountUp value={50} durationMs={500} /></p>);
      act(() => {
        vi.advanceTimersByTime(250);
      });
      const mid = Number(container.querySelector('[aria-hidden="true"]')?.textContent);
      expect(mid).toBeGreaterThan(10);
      expect(mid).toBeLessThan(50);
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(container.textContent).toBe('50');
    } finally {
      vi.useRealTimers();
    }
  });

  it('hỗ trợ số thập phân và hậu tố', () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<p><CountUp value={7.5} decimals={1} suffix="p" durationMs={300} /></p>);
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(container.textContent).toBe('7,5p');
    } finally {
      vi.useRealTimers();
    }
  });

  it('giảm chuyển động hoặc giá trị không hợp lệ thì hiện thẳng giá trị đích', () => {
    document.documentElement.classList.add('reduce-motion');
    expect(render(<p><CountUp value={42} /></p>).container.textContent).toBe('42');
    document.documentElement.classList.remove('reduce-motion');
    expect(render(<p><CountUp value={Number.NaN} /></p>).container.textContent).toBe('0');
  });
});
