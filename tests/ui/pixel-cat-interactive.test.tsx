// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { PixelCat } from '../../src/ui/PixelCat';
import { tapReact } from '../../src/ui/tapReact';

const FAKE = ['setTimeout', 'clearTimeout', 'performance', 'Date'] as const;

beforeEach(() => {
  document.documentElement.classList.remove('reduce-motion');
  window.innerWidth = 800;
  window.innerHeight = 600;
  vi.useFakeTimers({ toFake: [...FAKE] });
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const states = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.pcat')].map((e) => e.dataset.state);

describe('PixelCat interactive (mèo ở các màn khác)', () => {
  it('chỉ có vùng thân mèo và cuộn len nhận click; mèo không tương tác thì không có vùng click', () => {
    const off = render(<PixelCat rng={() => 0} />);
    expect(off.container.querySelectorAll('.pcat-hit')).toHaveLength(0);
    expect(off.container.querySelector('.pcat-layer')!.className).toContain('pointer-events-none');
    off.unmount();

    const on = render(<PixelCat rng={() => 0} interactive />);
    expect(on.container.querySelectorAll('.pcat-hit').length).toBeGreaterThan(0);
    expect((on.container.querySelector('.pcat-ball') as HTMLElement).style.pointerEvents).toBe('auto');
  });

  it('click mèo → mèo kêu, và vòng lặp không ghi đè mất trạng thái này; hết 700 ms thì về idle', () => {
    const { container } = render(<PixelCat rng={() => 0} interactive />);
    expect(states(container)).toEqual(['idle', 'idle']);
    fireEvent.click(container.querySelector('.pcat-hit')!);
    expect(states(container)[0]).toBe('meow');
    wait(300); // vòng lặp chạy trong lúc này không được làm mất trạng thái meow
    expect(states(container)[0]).toBe('meow');
    wait(600);
    expect(states(container)[0]).toBe('idle');
  });

  it('click cuộn len → đá đi (kick tăng) và bị đá lại thì không bị vòng lặp hoàn tác', () => {
    const { container } = render(<PixelCat rng={() => 0.5} interactive />);
    const ball = container.querySelector('.pcat-ball') as HTMLElement;
    expect(ball.dataset.kick).toBe('0');
    fireEvent.click(ball);
    expect(ball.dataset.kick).toBe('1');
    wait(500);
    expect(Number(ball.dataset.kick)).toBeGreaterThanOrEqual(1);
  });
});

describe('tapReact', () => {
  it('thêm một emoji nổi vào body rồi tự gỡ', () => {
    tapReact(10, 20, () => 0, ['😺']);
    const el = document.body.querySelector<HTMLElement>('div[aria-hidden="true"]')!;
    expect(el.textContent).toBe('😺');
    expect(el.style.pointerEvents).toBe('none');
    wait(1300);
    expect(document.body.querySelector('div[aria-hidden="true"]')).toBeNull();
  });

  it('không làm gì khi bật giảm chuyển động', () => {
    document.documentElement.classList.add('reduce-motion');
    tapReact(10, 20);
    expect(document.body.children).toHaveLength(0);
  });
});
