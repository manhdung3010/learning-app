// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { PixelCat } from '../../src/ui/PixelCat';
import { ACTION_MS, ACT_AFTER_MIN_MS } from '../../src/ui/pixelCatPlan';
import { QuizDB } from '../../src/storage/db';
import { updateSettings } from '../../src/storage/repo';

const mulberry = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const FAKE = ['setTimeout', 'clearTimeout', 'performance', 'Date'] as const;

beforeEach(() => {
  document.documentElement.classList.remove('reduce-motion');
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
/** Tiến thời gian từng 16 ms tới khi `pred` đúng; mỗi bước đều kiểm còn tối đa MỘT timer (không vòng lặp bận, không rAF). */
const until = (pred: () => boolean, limitMs = 30000) => {
  for (let t = 0; t <= limitMs && !pred(); t += 16) {
    wait(16);
    expect(vi.getTimerCount()).toBeLessThanOrEqual(1);
  }
  expect(pred()).toBe(true);
};
const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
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

  it('không hiện thì không đặt timer nào', () => {
    render(<PixelCat show={false} rng={() => 0} />);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('mới mở: tất cả idle, chỉ một timer chờ; rảnh đủ actAfterMs thì mới tự làm hành động', () => {
    const r = { v: 0 };
    const { container } = render(<PixelCat rng={() => r.v} />);
    expect(vi.getTimerCount()).toBe(1);
    r.v = 0.2; // dải liếm 1
    wait(ACT_AFTER_MIN_MS - 100);
    expect(states(container)).toEqual(['idle', 'idle']);
    until(() => states(container)[0] === 'lick1');
    expect(states(container)).toEqual(['lick1', 'lick1']);
  });

  it('liếm lông: đặt biến khung hình của sheet Licking1 (5 khung, chạy một lần), hết thì về idle', () => {
    const r = { v: 0 };
    const { container } = render(<PixelCat rng={() => r.v} />);
    r.v = 0.2;
    until(() => states(container)[0] === 'lick1');
    const lead = cats(container)[0]!;
    expect(lead.className).toContain('pcat-once');
    expect(lead.style.getPropertyValue('--frames')).toBe('5');
    expect(lead.style.getPropertyValue('--steps')).toBe('4');
    expect(lead.style.backgroundImage).toContain('Licking1');
    r.v = 0.999; // lần sau chỉ chơi, chưa tới trong thời gian chờ dưới đây
    wait(ACTION_MS.lick1 + 100);
    expect(states(container)).toEqual(['idle', 'idle']);
  });

  it('chơi len: idle → play (data-play=1, sheet Run lặp) → con dẫn đầu vồ (data-bounce=1), con kia về idle → idle', () => {
    const r = { v: 0 };
    const { container } = render(<PixelCat rng={() => r.v} />);
    const row = container.querySelector('.pcat-row')!;
    const yarn = container.querySelector('.pcat-yarn')!;
    expect(row.hasAttribute('data-play')).toBe(false);
    expect(yarn.getAttribute('data-bounce')).toBe('0');
    r.v = 0.9; // dải play
    until(() => states(container).join() === 'play,play');
    expect(row.getAttribute('data-play')).toBe('1');
    expect(cats(container)[0]!.style.backgroundImage).toContain('Run');
    expect(cats(container)[0]!.className).toContain('pcat-loop');
    expect(yarn.getAttribute('data-bounce')).toBe('0');

    until(() => states(container)[0] === 'pounce');
    expect(states(container)).toEqual(['pounce', 'idle']);
    expect(yarn.getAttribute('data-bounce')).toBe('1');
    expect(row.hasAttribute('data-play')).toBe(false);

    until(() => states(container).join() === 'idle,idle');
    expect(yarn.getAttribute('data-bounce')).toBe('0');
    expect(row.hasAttribute('data-play')).toBe(false);
  });

  it('nằm nghỉ: idle → settle → sleep (thở nhẹ) → wake lần lượt theo napMs → idle', () => {
    const { container } = render(<PixelCat rng={() => 0} />); // roll 0 → settle
    until(() => states(container).join() === 'settle,settle');
    expect(cats(container)[0]!.style.backgroundImage).toContain('Laying');
    until(() => states(container).join() === 'sleep,sleep');
    expect(cats(container)[0]!.className).toContain('pcat-breathe');
    expect(cats(container)[0]!.style.backgroundImage).toContain('Sleeping1');
    // con đầu ngủ 6 s, con sau 8 s: con đầu dậy trước
    until(() => states(container).join() === 'wake,sleep');
    expect(cats(container)[0]!.style.backgroundImage).toContain('Stretching');
    until(() => states(container).join() === 'wake,wake' || states(container).join() === 'idle,wake');
    until(() => states(container).join() === 'idle,idle');
  });

  it('cuộn trang không ảnh hưởng gì: không listener scroll, không rAF, trạng thái và timer giữ nguyên', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const { container } = render(<PixelCat rng={() => 0} />);
    expect(add.mock.calls.some(([type]) => type === 'scroll')).toBe(false);
    const before = states(container);
    const timers = vi.getTimerCount();
    let y = 0;
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => y });
    for (let i = 0; i < 30; i++) {
      act(() => {
        y += 400;
        fireEvent.scroll(window);
        document.dispatchEvent(new Event('scroll'));
      });
    }
    expect(states(container)).toEqual(before);
    expect(vi.getTimerCount()).toBe(timers);
    expect(raf).not.toHaveBeenCalled();
    expect(container.querySelector('.pcat-row')!.getAttribute('style') ?? '').not.toContain('--roll');
    add.mockRestore();
    raf.mockRestore();
    delete (window as unknown as Record<string, unknown>).scrollY;
  });

  it('chạy lâu không bao giờ có quá một timer chờ và không bao giờ vòng lặp bận', () => {
    const { container } = render(<PixelCat rng={mulberry(3)} />);
    let changes = 0;
    let last = states(container).join();
    for (let t = 0; t < 120_000; t += 16) {
      wait(16);
      expect(vi.getTimerCount()).toBeLessThanOrEqual(1);
      const now = states(container).join();
      if (now !== last) changes++;
      last = now;
    }
    expect(changes).toBeGreaterThan(10); // tự chạy liên tục dù không ai cuộn
  });

  it('gỡ component thì gỡ listener visibilitychange và không còn timer treo', () => {
    const remove = vi.spyOn(document, 'removeEventListener');
    const { unmount } = render(<PixelCat rng={() => 0} />);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(remove.mock.calls.some(([type]) => type === 'visibilitychange')).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    remove.mockRestore();
  });

  it('mở khi tab đang ẩn thì không đặt timer; hiện lại thì chạy tiếp; gỡ thì không còn timer treo', () => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    try {
      const { container, unmount } = render(<PixelCat rng={() => 0} />);
      expect(vi.getTimerCount()).toBe(0);
      setHidden(false);
      expect(vi.getTimerCount()).toBe(1);
      expect(states(container)).toEqual(['idle', 'idle']);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      delete (document as unknown as Record<string, unknown>).hidden;
    }
  });

  it('tab ẩn giữa chừng thì dừng timer; hiện lại thì bước đúng một lần rồi chạy tiếp, gỡ thì sạch', () => {
    try {
      const { container, unmount } = render(<PixelCat rng={() => 0} />);
      expect(vi.getTimerCount()).toBe(1);
      setHidden(true);
      expect(vi.getTimerCount()).toBe(0);
      wait(60_000);
      expect(states(container)).toEqual(['idle', 'idle']);
      expect(vi.getTimerCount()).toBe(0);
      setHidden(false); // tới hạn từ lâu: bước ngay một lần (roll 0 → settle)
      expect(states(container)).toEqual(['settle', 'settle']);
      expect(vi.getTimerCount()).toBe(1);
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
