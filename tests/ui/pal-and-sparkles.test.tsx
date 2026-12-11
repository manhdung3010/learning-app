// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { planPal, nextPalDelayMs } from '../../src/ui/palPlan';
import { WanderingPal } from '../../src/ui/WanderingPal';
import { ClickSparkles } from '../../src/ui/ClickSparkles';

const POOL = ['/a/one.gif', '/a/two.gif', '/a/three.gif'];
const seq = (...v: number[]) => {
  let i = 0;
  return () => v[Math.min(i++, v.length - 1)]!;
};

beforeEach(() => {
  document.documentElement.classList.remove('reduce-motion');
});

afterEach(() => {
  document.documentElement.classList.remove('reduce-motion');
});

describe('planPal', () => {
  it('trả null khi không có ảnh', () => {
    expect(planPal([], () => 0)).toBeNull();
  });
  it('phủ đủ 3 kiểu chuyển động và 2 hướng, thông số nằm trong khoảng cho phép', () => {
    const kinds = new Set<string>();
    const dirs = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const p = planPal(POOL, seq(i / 100, ((i * 7) % 100) / 100, ((i * 13) % 100) / 100, 0.6, 0.9))!;
      kinds.add(p.kind);
      dirs.add(p.dir);
      expect(POOL).toContain(p.src);
      expect(p.dur).toBeGreaterThanOrEqual(9);
      expect(p.dur).toBeLessThanOrEqual(18);
      expect(p.size).toBeGreaterThanOrEqual(44);
      expect(p.size).toBeLessThanOrEqual(64);
    }
    expect([...kinds].sort()).toEqual(['hop', 'play', 'run']);
    expect([...dirs].sort()).toEqual(['ltr', 'rtl']);
  });
  it('khoảng chờ: lần đầu ngắn hơn, các lần sau thưa hơn', () => {
    expect(nextPalDelayMs(() => 0, true)).toBeGreaterThanOrEqual(5000);
    expect(nextPalDelayMs(() => 0.999, true)).toBeLessThanOrEqual(16000);
    expect(nextPalDelayMs(() => 0, false)).toBeGreaterThanOrEqual(25000);
    expect(nextPalDelayMs(() => 0.999, false)).toBeLessThanOrEqual(61000);
  });
});

describe('WanderingPal', () => {
  const setup = (props: Partial<React.ComponentProps<typeof WanderingPal>> = {}) =>
    render(<WanderingPal assets={POOL} delayFn={(first) => (first ? 100 : 1e9)} rng={() => 0} {...props} />);

  it('không hiện lúc đầu, hiện sau độ trễ rồi biến mất khi chạy xong', () => {
    vi.useFakeTimers();
    try {
      const { container } = setup();
      expect(container.querySelector('img')).toBeNull();
      act(() => {
        vi.advanceTimersByTime(150);
      });
      const img = container.querySelector('img');
      expect(img).not.toBeNull();
      expect(img!.getAttribute('alt')).toBe('');
      expect((container.firstElementChild as HTMLElement).getAttribute('aria-hidden')).toBe('true');
      expect((container.firstElementChild as HTMLElement).className).toContain('pointer-events-none');
      act(() => {
        vi.advanceTimersByTime(25000);
      });
      expect(container.querySelector('img')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('không hiện khi show=false, khi không có ảnh, hoặc khi bật giảm chuyển động', () => {
    vi.useFakeTimers();
    try {
      const a = setup({ show: false });
      const b = setup({ assets: [] });
      document.documentElement.classList.add('reduce-motion');
      const c = setup();
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(a.container.querySelector('img')).toBeNull();
      expect(b.container.querySelector('img')).toBeNull();
      expect(c.container.querySelector('img')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('ClickSparkles', () => {
  it('bấm vào nút thì bắn tia lấp lánh rồi tự dọn', () => {
    vi.useFakeTimers();
    try {
      const { container, getByText } = render(
        <div>
          <ClickSparkles show rng={() => 0.5} />
          <button type="button">Bấm</button>
          <button type="button" disabled>Khóa</button>
          <p>chữ</p>
        </div>,
      );
      fireEvent.pointerDown(getByText('chữ'), { clientX: 10, clientY: 10 });
      expect(container.querySelectorAll('.spark').length).toBe(0);
      fireEvent.pointerDown(getByText('Khóa'), { clientX: 10, clientY: 10 });
      expect(container.querySelectorAll('.spark').length).toBe(0);
      fireEvent.pointerDown(getByText('Bấm'), { clientX: 120, clientY: 340 });
      expect(container.querySelectorAll('.spark').length).toBeGreaterThanOrEqual(6);
      act(() => {
        vi.advanceTimersByTime(1500);
      });
      expect(container.querySelectorAll('.spark').length).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('không bắn khi show=false hoặc giảm chuyển động', () => {
    const a = render(<div><ClickSparkles show={false} /><button type="button">A</button></div>);
    fireEvent.pointerDown(a.getByText('A'), { clientX: 1, clientY: 1 });
    expect(a.container.querySelectorAll('.spark').length).toBe(0);
    document.documentElement.classList.add('reduce-motion');
    const b = render(<div><ClickSparkles show /><button type="button">B</button></div>);
    fireEvent.pointerDown(b.getByText('B'), { clientX: 1, clientY: 1 });
    expect(b.container.querySelectorAll('.spark').length).toBe(0);
  });
});
