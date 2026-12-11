// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { Confetti, CONFETTI_MS } from '../../src/ui/Confetti';
import { ProgressBar } from '../../src/ui/Clay';

beforeEach(() => {
  document.documentElement.classList.remove('reduce-motion');
});

afterEach(() => {
  document.documentElement.classList.remove('reduce-motion');
});

describe('Confetti', () => {
  it('rắc pháo giấy trang trí rồi tự dọn', () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<Confetti show rng={() => 0.5} />);
      const root = container.firstElementChild as HTMLElement;
      expect(root.getAttribute('aria-hidden')).toBe('true');
      expect(root.className).toContain('pointer-events-none');
      expect(root.querySelectorAll('.confetti').length).toBeGreaterThanOrEqual(30);
      act(() => {
        vi.advanceTimersByTime(CONFETTI_MS + 200);
      });
      expect(container.firstElementChild).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('không hiện khi show=false hoặc giảm chuyển động', () => {
    expect(render(<Confetti show={false} />).container.firstElementChild).toBeNull();
    document.documentElement.classList.add('reduce-motion');
    expect(render(<Confetti show />).container.firstElementChild).toBeNull();
  });

  it('các mảnh khác nhau về vị trí và màu', () => {
    let i = 0;
    const rng = () => ((i++ * 0.37) % 1);
    const { container } = render(<Confetti show rng={rng} />);
    const pieces = [...container.querySelectorAll<HTMLElement>('.confetti')];
    expect(new Set(pieces.map((p) => p.style.left)).size).toBeGreaterThan(10);
    expect(new Set(pieces.map((p) => p.style.backgroundColor)).size).toBeGreaterThanOrEqual(4);
  });
});

describe('ProgressBar', () => {
  it('phần tô có hiệu ứng chạy từ 0 khi hiện ra', () => {
    const { container } = render(<ProgressBar value={3} max={10} label="Tiến độ" />);
    expect(container.querySelector('.bar-grow')).not.toBeNull();
  });
});
