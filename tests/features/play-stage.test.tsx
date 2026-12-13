// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { PixelStage } from '../../src/features/play/PixelStage';
import { BLOCKS, TOYS } from '../../src/features/play/playData';
import { defaultState, type PlacedItem, type PlayState } from '../../src/features/play/playState';

const FAKE = ['setTimeout', 'clearTimeout', 'performance', 'Date'] as const;
beforeEach(() => {
  document.documentElement.classList.remove('reduce-motion');
  // jsdom không có setPointerCapture
  (Element.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
  vi.useFakeTimers({ toFake: [...FAKE] });
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

const toy: PlacedItem = { uid: 't1', kind: 'toy', art: TOYS[0]!.id, x: 80, y: 70 };
const block: PlacedItem = { uid: 'b1', kind: 'block', art: BLOCKS[0]!.id, x: 40, y: 90 };
const stateWith = (...items: PlacedItem[]): PlayState => ({ ...defaultState(), items });
const lcg = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

describe('PixelStage: đồ chơi chơi được như cuộn len', () => {
  it('bấm vào đồ chơi → đồ chơi bị đá tới chỗ khác (lưu vị trí mới) và có hiệu ứng lăn', () => {
    const onMoveItem = vi.fn();
    const { container } = render(<PixelStage state={stateWith(toy)} rng={lcg(7)} onMoveItem={onMoveItem} />);
    const el = container.querySelector('[data-toy="1"]') as HTMLElement;
    fireEvent.click(el);
    expect(onMoveItem).toHaveBeenCalledTimes(1);
    const [uid, x, y] = onMoveItem.mock.calls[0]!;
    expect(uid).toBe('t1');
    expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
    expect(el.style.transition).toContain('left');
    expect(container.querySelector('[data-toy="1"] > div')!.getAttribute('style')).toContain('toy-roll');
  });

  it('lăn xong thì bỏ hiệu ứng lăn', () => {
    const { container } = render(<PixelStage state={stateWith(toy)} rng={lcg(7)} onMoveItem={() => {}} />);
    const el = container.querySelector('[data-toy="1"]') as HTMLElement;
    fireEvent.click(el);
    act(() => { vi.advanceTimersByTime(3000); });
    expect(el.style.transition).toBe('');
  });

  it('khối xây dựng không phải đồ chơi: bấm vào không bị đá', () => {
    const onMoveItem = vi.fn();
    const { container } = render(<PixelStage state={stateWith(block)} rng={lcg(7)} onMoveItem={onMoveItem} />);
    fireEvent.click(container.querySelector('.play-item') as HTMLElement);
    expect(onMoveItem).not.toHaveBeenCalled();
    expect(container.querySelector('[data-toy="1"]')).toBeNull();
  });

  it('kéo đồ chơi (đi quá ngưỡng) rồi thả thì không bị tính là bấm để đá', () => {
    const onMoveItem = vi.fn();
    const { container } = render(<PixelStage state={stateWith(toy)} rng={lcg(7)} onMoveItem={onMoveItem} />);
    const el = container.querySelector('[data-toy="1"]') as HTMLElement;
    const stage = el.parentElement as HTMLElement;
    fireEvent.pointerDown(el, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(stage, { clientX: 60, clientY: 40, pointerId: 1 });
    const dragMoves = onMoveItem.mock.calls.length;
    expect(dragMoves).toBeGreaterThan(0); // kéo bám theo con trỏ như trước
    fireEvent.pointerUp(stage, { pointerId: 1 });
    fireEvent.click(el);
    expect(onMoveItem).toHaveBeenCalledTimes(dragMoves); // không có cú đá nào thêm
  });

  it('bấm nhẹ (không kéo) vẫn là cú đá', () => {
    const onMoveItem = vi.fn();
    const { container } = render(<PixelStage state={stateWith(toy)} rng={lcg(7)} onMoveItem={onMoveItem} />);
    const el = container.querySelector('[data-toy="1"]') as HTMLElement;
    fireEvent.pointerDown(el, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerUp(el.parentElement as HTMLElement, { pointerId: 1 });
    fireEvent.click(el);
    expect(onMoveItem).toHaveBeenCalledTimes(1);
  });

  it('mèo trong sân đuổi và vồ đồ chơi: đồ chơi bị mèo đá đi mà không cần ai bấm', () => {
    const onMoveItem = vi.fn();
    render(
      <PixelStage
        state={stateWith(toy)}
        rng={lcg(3)}
        onMoveItem={onMoveItem}
        stageCats={[{ uid: 'c1', id: 1 }]}
      />,
    );
    act(() => { vi.advanceTimersByTime(300_000); });
    expect(onMoveItem.mock.calls.some(([uid]) => uid === 't1')).toBe(true);
  });
});
