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

describe('PixelCat kéo thả (mèo và cuộn len ở các màn khác)', () => {
  const pos = (c: HTMLElement) => (c.querySelector('.pcat-pos') as HTMLElement).style.transform;

  it('kéo mèo: bám theo con trỏ (giữ nguyên điểm nắm, không giật), đứng yên (idle), và thả ra không bị tính là click (không meow)', () => {
    const { container } = render(<PixelCat rng={() => 0} interactive />);
    const hit = container.querySelector('.pcat-hit') as HTMLElement;
    fireEvent.pointerDown(hit, { clientX: 5, clientY: 5, pointerId: 1 });
    fireEvent.pointerMove(hit, { clientX: 300, clientY: 200, pointerId: 1 });
    expect(pos(container)).toBe('translate(295px, 195px)');
    expect(states(container)[0]).toBe('idle');
    wait(1000); // vòng lặp không được kéo con mèo đang bị giữ đi chỗ khác
    expect(pos(container)).toBe('translate(295px, 195px)');
    fireEvent.pointerUp(hit, { clientX: 300, clientY: 200, pointerId: 1 });
    fireEvent.click(hit);
    expect(states(container)[0]).toBe('idle');
  });

  it('di chuyển dưới 5 px vẫn là click thường: mèo kêu', () => {
    const { container } = render(<PixelCat rng={() => 0} interactive />);
    const hit = container.querySelector('.pcat-hit') as HTMLElement;
    fireEvent.pointerDown(hit, { clientX: 5, clientY: 5, pointerId: 1 });
    fireEvent.pointerMove(hit, { clientX: 7, clientY: 6, pointerId: 1 });
    fireEvent.pointerUp(hit, { clientX: 7, clientY: 6, pointerId: 1 });
    fireEvent.click(hit);
    expect(states(container)[0]).toBe('meow');
  });

  it('kéo cuộn len: đặt tại con trỏ, không bị đá khi thả', () => {
    const { container } = render(<PixelCat rng={() => 0.5} interactive />);
    const ball = container.querySelector('.pcat-ball') as HTMLElement;
    fireEvent.pointerDown(ball, { clientX: 10, clientY: 10, pointerId: 2 });
    fireEvent.pointerMove(ball, { clientX: 250, clientY: 150, pointerId: 2 });
    expect(ball.style.transform).toBe('translate(240px, 140px)');
    expect(ball.dataset.moving).toBe('0');
    fireEvent.pointerUp(ball, { clientX: 250, clientY: 150, pointerId: 2 });
    fireEvent.click(ball);
    expect(ball.dataset.kick).toBe('0');
  });

  it('con trỏ khác (pointerId) không điều khiển lần kéo đang diễn ra', () => {
    const { container } = render(<PixelCat rng={() => 0} interactive />);
    const hit = container.querySelector('.pcat-hit') as HTMLElement;
    const before = pos(container);
    fireEvent.pointerDown(hit, { clientX: 5, clientY: 5, pointerId: 1 });
    fireEvent.pointerMove(hit, { clientX: 400, clientY: 300, pointerId: 9 });
    expect(pos(container)).toBe(before);
  });
});
