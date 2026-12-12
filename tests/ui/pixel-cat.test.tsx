// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { PixelCat } from '../../src/ui/PixelCat';
import { QuizDB } from '../../src/storage/db';
import { updateSettings } from '../../src/storage/repo';

let scrollY = 0;
const FAKE = ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] as const;

beforeEach(() => {
  document.documentElement.classList.remove('reduce-motion');
  scrollY = 0;
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
  vi.useFakeTimers({ toFake: [...FAKE] });
});

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.classList.remove('reduce-motion');
});

const cats = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.pcat')];
const states = (c: HTMLElement) => cats(c).map((e) => e.dataset.state);
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
/** Cuộn `frames` khung hình, mỗi khung dịch `dy` px (40px/16ms ≈ 2500px/s). */
const scrollBy = (dy: number, frames: number) => {
  for (let i = 0; i < frames; i++) {
    act(() => {
      scrollY += dy;
      fireEvent.scroll(window);
      vi.advanceTimersByTime(16);
    });
  }
};

describe('PixelCat', () => {
  it('hiện 2 con (rng thấp) hoặc 3 con (rng cao), đều ở trạng thái idle, ẩn khỏi trình đọc màn hình', () => {
    const two = render(<PixelCat rng={() => 0} />);
    expect(cats(two.container)).toHaveLength(2);
    expect(states(two.container)).toEqual(['idle', 'idle']);
    const root = two.container.firstElementChild as HTMLElement;
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(root.className).toContain('pointer-events-none');
    expect(two.container.querySelector('.pcat-yarn')).not.toBeNull();
    two.unmount();

    const three = render(<PixelCat rng={() => 0.9} />);
    expect(cats(three.container)).toHaveLength(3);
    expect(cats(three.container)[2]!.className).toContain('pcat-third');
  });

  it('không hiện khi show=false hoặc khi bật giảm chuyển động', () => {
    const a = render(<PixelCat show={false} rng={() => 0} />);
    expect(a.container.firstElementChild).toBeNull();
    a.unmount();
    document.documentElement.classList.add('reduce-motion');
    const b = render(<PixelCat rng={() => 0} />);
    expect(b.container.firstElementChild).toBeNull();
  });

  it('cuộn thì chạy, dừng thì vồ rồi ngồi, im lâu thì lần lượt ngủ, cuộn lại thì thức dậy', () => {
    const { container } = render(<PixelCat rng={() => 0} />);
    scrollBy(40, 12);
    expect(states(container)).toEqual(['run', 'run']);

    wait(500);
    expect(states(container)).toEqual(['pounce', 'idle']);
    expect(container.querySelector('.pcat-yarn')!.getAttribute('data-bounce')).toBe('1');

    wait(1000);
    expect(states(container)).toEqual(['idle', 'idle']);
    expect(container.querySelector('.pcat-yarn')!.getAttribute('data-bounce')).toBe('0');

    wait(1000);
    expect(states(container)).toEqual(['settle', 'settle']);

    wait(7000);
    expect(states(container)).toEqual(['sleep', 'sleep']);
    // ngủ hết thì không còn timer/rAF nào chạy: lúc rảnh không tốn gì
    expect(vi.getTimerCount()).toBe(0);

    scrollBy(40, 10);
    expect(states(container)[0]).toBe('wake');
  });

  it('không cuộn bao giờ thì vẫn tự nằm xuống rồi ngủ', () => {
    const { container } = render(<PixelCat rng={() => 0} />);
    wait(2100);
    expect(states(container)).toEqual(['settle', 'settle']);
    wait(7000);
    expect(states(container)).toEqual(['sleep', 'sleep']);
  });

  it('con trễ phản ứng chạy sau con dẫn đầu', () => {
    const { container } = render(<PixelCat rng={() => 0} />);
    scrollBy(40, 3);
    expect(states(container)).toEqual(['run', 'idle']);
  });

  it('đặt biến khung hình theo sheet đang dùng (run: 8 khung, lặp)', () => {
    const { container } = render(<PixelCat rng={() => 0} />);
    scrollBy(40, 3);
    const lead = cats(container)[0]!;
    expect(lead.className).toContain('pcat-loop');
    expect(lead.style.getPropertyValue('--frames')).toBe('8');
    expect(lead.style.getPropertyValue('--steps')).toBe('8');
    expect(lead.style.getPropertyValue('--span')).toBe('8');
    expect(lead.style.backgroundImage).toContain('Run');
  });

  it('gỡ component thì gỡ listener scroll và không còn timer treo', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<PixelCat rng={() => 0} />);
    unmount();
    expect(remove.mock.calls.some(([type]) => type === 'scroll')).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    remove.mockRestore();
  });

  it('mở khi tab đang ẩn thì không đặt timer; hiện lại rồi gỡ thì không còn timer treo', () => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    try {
      const { unmount } = render(<PixelCat rng={() => 0} />);
      expect(vi.getTimerCount()).toBe(0);
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      delete (document as unknown as Record<string, unknown>).hidden;
    }
  });
});

describe('PixelCat theo cài đặt ứng dụng', () => {
  let db: QuizDB;
  let refresh: () => Promise<void>;
  function Probe() {
    refresh = useAppData().refresh;
    return null;
  }
  const mount = () =>
    render(
      <AppDataProvider db={db}>
        <Probe />
        <PixelCat rng={() => 0} />
      </AppDataProvider>,
    );

  let n = 0;
  beforeEach(() => {
    vi.useRealTimers();
    db = new QuizDB(`pcat-settings-${n++}`);
  });
  afterEach(async () => {
    await db.delete();
  });

  it('ẩn/hiện ngay khi bật/tắt "Giảm hiệu ứng", không cần render lại chỗ khác', async () => {
    const { container } = mount();
    await waitFor(() => expect(cats(container)).toHaveLength(2));
    await updateSettings(db, { reducedMotion: true });
    await act(() => refresh());
    expect(cats(container)).toHaveLength(0);
    await updateSettings(db, { reducedMotion: false });
    await act(() => refresh());
    expect(cats(container)).toHaveLength(2);
  });

  it('ẩn khi tắt "Hình trang trí"', async () => {
    await updateSettings(db, { showDecor: false });
    const { container } = mount();
    await act(() => refresh()); // đợi nạp xong cài đặt rồi mới kiểm
    expect(container.querySelector('.pcat-row')).toBeNull();
    await updateSettings(db, { showDecor: true });
    await act(() => refresh());
    expect(cats(container)).toHaveLength(2);
  });

  it('ẩn khi tắt "Hiệu ứng động"', async () => {
    await updateSettings(db, { showFx: false });
    const { container } = mount();
    await act(() => refresh()); // đợi nạp xong cài đặt rồi mới kiểm
    expect(container.querySelector('.pcat-row')).toBeNull();
    await updateSettings(db, { showFx: true });
    await act(() => refresh());
    expect(cats(container)).toHaveLength(2);
  });
});
