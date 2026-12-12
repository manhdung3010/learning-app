// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { PixelCat } from '../../src/ui/PixelCat';
import { ACT_AFTER_MIN_MS, RUN_VELOCITY, SLEEP_STEP_MS } from '../../src/ui/pixelCatPlan';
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

const ACTIONS: readonly string[] = ['lick1', 'lick2', 'meow', 'stretch', 'play'];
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

    // ngồi rảnh chưa tới 10 s thì chỉ tự chơi (idle/hành động), chưa nằm xuống
    wait(2600);
    expect(states(container).every((s) => s === 'idle' || ACTIONS.includes(s as string))).toBe(true);
    expect(states(container).some((s) => ACTIONS.includes(s as string))).toBe(true);

    // quá 10 s im lặng (đợi các hành động đang dở xong) thì nằm xuống
    wait(9500);
    expect(states(container)).toEqual(['settle', 'settle']);

    // con đầu ngủ sau 30 s, con sau 35 s
    wait(17500);
    expect(states(container)).toEqual(['sleep', 'settle']);
    wait(SLEEP_STEP_MS);
    expect(states(container)).toEqual(['sleep', 'sleep']);
    // ngủ hết thì không còn timer/rAF nào chạy: lúc rảnh không tốn gì
    expect(vi.getTimerCount()).toBe(0);

    scrollBy(40, 10);
    expect(states(container)[0]).toBe('wake');
  });

  it('không cuộn bao giờ thì vẫn tự nằm xuống rồi ngủ', () => {
    const { container } = render(<PixelCat rng={() => 0} />);
    wait(14000);
    expect(states(container)).toEqual(['settle', 'settle']);
    wait(22000);
    expect(states(container)).toEqual(['sleep', 'sleep']);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rảnh thì tự làm một hành động rồi về idle', () => {
    const { container } = render(<PixelCat rng={() => 0} />);
    wait(ACT_AFTER_MIN_MS - 100);
    expect(states(container)).toEqual(['idle', 'idle']);
    wait(200);
    expect(states(container)).toEqual(['lick1', 'lick1']);
    expect(cats(container)[0]!.className).toContain('pcat-once');
    expect(cats(container)[0]!.style.getPropertyValue('--frames')).toBe('5');
    expect(cats(container)[0]!.style.getPropertyValue('--steps')).toBe('4');
    expect(cats(container)[0]!.style.backgroundImage).toContain('Licking1');
    wait(1700);
    expect(states(container)).toEqual(['idle', 'idle']);
  });

  it('mèo chơi len: .pcat-row có data-play=1 khi có con đang chơi và mất sau đó', () => {
    let r = 0; // 0 lúc chọn nhóm (2 con); 0.9 lúc chọn hành động → play
    const { container } = render(<PixelCat rng={() => r} />);
    const row = container.querySelector('.pcat-row')!;
    expect(row.hasAttribute('data-play')).toBe(false);
    r = 0.9;
    wait(ACT_AFTER_MIN_MS + 200);
    expect(states(container)).toEqual(['play', 'play']);
    expect(row.getAttribute('data-play')).toBe('1');
    expect(cats(container)[0]!.style.backgroundImage).toContain('Run');
    r = 0; // lần sau chỉ liếm
    wait(2200);
    expect(states(container)).toEqual(['idle', 'idle']);
    expect(row.hasAttribute('data-play')).toBe(false);
  });

  it('cuộn chậm (~62 px/s, giữa RUN_VELOCITY và ngưỡng cũ 120) cũng làm mèo chạy', () => {
    const slow = 1 / 0.016; // 1px/16ms ≈ 62.5 px/s
    expect(slow).toBeGreaterThan(RUN_VELOCITY);
    expect(slow).toBeLessThan(120); // ngưỡng cũ: tốc độ này không đủ làm mèo chạy
    const { container } = render(<PixelCat rng={() => 0} />);
    scrollBy(1, 40);
    expect(states(container)[0]).toBe('run');
  });

  it('cuộn rất chậm (~15 px/s, dưới RUN_VELOCITY) thì mèo không chạy', () => {
    const verySlow = 1 / (4 * 0.016); // 1px mỗi 4 khung ≈ 15.6 px/s
    expect(verySlow).toBeLessThan(RUN_VELOCITY);
    const { container } = render(<PixelCat rng={() => 0} />);
    for (let i = 0; i < 20; i++) {
      scrollBy(1, 1);
      scrollBy(0, 3);
      expect(states(container)[0]).not.toBe('run');
    }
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
