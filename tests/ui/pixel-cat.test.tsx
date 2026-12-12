// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { PixelCat } from '../../src/ui/PixelCat';
import { ACTION_MS, ACT_AFTER_MIN_MS, MIN_TRAVEL_MS } from '../../src/ui/pixelCatPlan';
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

/** Vùng chơi với cửa sổ 800×600, k = 3: maxX = 800-150, maxY = 600-150+54. */
const MAX_X = 650;
const MAX_Y = 504;

beforeEach(() => {
  document.documentElement.classList.remove('reduce-motion');
  window.innerWidth = 800;
  window.innerHeight = 600;
  vi.useFakeTimers({ toFake: [...FAKE] });
});

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.classList.remove('reduce-motion');
});

const cats = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.pcat')];
const poses = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.pcat-pos')];
const xy = (e: HTMLElement) => {
  const m = /translate\((-?[\d.e+-]+)px(?:,\s*(-?[\d.e+-]+)px)?\)/.exec(e.style.transform);
  if (!m) throw new Error(`transform lạ: ${e.style.transform}`);
  return { x: Number(m[1]), y: Number(m[2] ?? 0) };
};
const ball = (c: HTMLElement) => c.querySelector<HTMLElement>('.pcat-ball')!;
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
  it('hiện 2 con (rng thấp) hoặc 3 con (rng cao) trong lớp phủ toàn màn hình, kèm cuộn len, đều idle, ẩn khỏi trình đọc màn hình', () => {
    const two = render(<PixelCat rng={() => 0} />);
    expect(cats(two.container)).toHaveLength(2);
    expect(states(two.container)).toEqual(['idle', 'idle']);
    const root = two.container.firstElementChild as HTMLElement;
    expect(root.className).toContain('pcat-layer');
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(root.className).toContain('pointer-events-none');
    expect(poses(two.container)).toHaveLength(2);
    expect(root.querySelector('.pcat-ball .pcat-yarn')).not.toBeNull();
    expect(ball(two.container).dataset.kick).toBe('0');
    expect(two.container.querySelector('.pcat-row')).toBeNull();
    two.unmount();

    const three = render(<PixelCat rng={() => 0.9} />);
    expect(cats(three.container)).toHaveLength(3);
    expect(cats(three.container)[2]!.className).toContain('pcat-third');
    expect(cats(three.container)[0]!.className).not.toContain('pcat-third');
  });

  it('đặt mèo và cuộn len ở điểm ngẫu nhiên trong vùng chơi (theo cỡ cửa sổ)', () => {
    const { container } = render(<PixelCat rng={() => 0.45} />);
    for (const e of [...poses(container), ball(container)]) {
      expect(xy(e).x).toBeCloseTo(0.45 * MAX_X);
      expect(xy(e).y).toBeCloseTo(0.45 * MAX_Y);
    }
    expect(poses(container).every((e) => e.style.transitionDuration === '0ms')).toBe(true);
  });

  it('không hiện khi show=false hoặc khi bật giảm chuyển động', () => {
    const a = render(<PixelCat show={false} rng={() => 0} />);
    expect(a.container.firstElementChild).toBeNull();
    a.unmount();
    document.documentElement.classList.add('reduce-motion');
    const b = render(<PixelCat rng={() => 0} />);
    expect(b.container.firstElementChild).toBeNull();
    expect(b.container.querySelector('.pcat-layer')).toBeNull();
  });

  it('không hiện thì không đặt timer nào', () => {
    render(<PixelCat show={false} rng={() => 0} />);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('mới mở: tất cả idle, chỉ một timer chờ; rảnh đủ actAfterMs thì mới tự làm hành động', () => {
    const r = { v: 0 };
    const { container } = render(<PixelCat rng={() => r.v} />);
    expect(vi.getTimerCount()).toBe(1);
    r.v = 0.1; // dải liếm 1
    wait(ACT_AFTER_MIN_MS - 100);
    expect(states(container)).toEqual(['idle', 'idle']);
    until(() => states(container)[0] === 'lick1');
    expect(states(container)).toEqual(['lick1', 'lick1']);
  });

  it('liếm lông: đặt biến khung hình của sheet Licking1 (5 khung, chạy một lần), hết thì về idle', () => {
    const r = { v: 0 };
    const { container } = render(<PixelCat rng={() => r.v} />);
    r.v = 0.1;
    until(() => states(container)[0] === 'lick1');
    const lead = cats(container)[0]!;
    expect(lead.className).toContain('pcat-once');
    expect(lead.style.getPropertyValue('--frames')).toBe('5');
    expect(lead.style.getPropertyValue('--steps')).toBe('4');
    expect(lead.style.backgroundImage).toContain('Licking1');
    r.v = 0.9; // lần sau đuổi len, chưa tới trong thời gian chờ dưới đây
    wait(ACTION_MS.lick1 + 100);
    expect(states(container)).toEqual(['idle', 'idle']);
  });

  it('chạy nhảy: idle → roam (đích mới, transition = thời gian chạy, có .pcat-hop, quay mặt đúng) → idle; .pcat-pos giữ nguyên node', () => {
    const r = { v: 0.45 }; // 2 con, đặt ở x=292.5, mặt phải, speed 155
    const { container } = render(<PixelCat rng={() => r.v} />);
    const pos = poses(container)[0]!;
    const before = xy(pos);
    expect(pos.parentElement).toBe(container.firstElementChild);
    expect(container.querySelectorAll('.pcat-hop')).toHaveLength(0);
    expect(container.querySelector<HTMLElement>('.pcat-flip')!.style.getPropertyValue('--face')).toBe('1');
    r.v = 0.35; // dải roam; đích (227.5, 176.4) nằm bên trái
    until(() => states(container)[0] === 'roam');
    expect(poses(container)[0]).toBe(pos); // cùng node DOM → CSS transition không bị reset
    const to = xy(pos);
    expect(to.x).toBeCloseTo(0.35 * MAX_X);
    expect(to.y).toBeCloseTo(0.35 * MAX_Y);
    const dur = Math.max(MIN_TRAVEL_MS, (Math.hypot(to.x - before.x, to.y - before.y) / 155) * 1000);
    expect(pos.style.transitionDuration).toBe(`${Math.round(dur)}ms`);
    expect(container.querySelectorAll('.pcat-hop')).toHaveLength(2);
    expect(pos.querySelector('.pcat-hop .pcat')).not.toBeNull();
    expect(cats(container)[0]!.style.backgroundImage).toContain('Run');
    expect(pos.querySelector<HTMLElement>('.pcat-flip')!.style.getPropertyValue('--face')).toBe('-1');

    r.v = 0.999999; // sau khi tới nơi: lần sau chỉ đuổi len, chưa tới trong thời gian chờ
    until(() => states(container)[0] !== 'roam');
    expect(states(container)[0]).toBe('idle');
    expect(poses(container)[0]).toBe(pos);
    expect(xy(pos)).toEqual(to); // đứng yên ở đích
    expect(pos.style.transitionDuration).toBe('0ms');
    expect(container.querySelectorAll('.pcat-hop')).toHaveLength(0);
    expect(pos.querySelector<HTMLElement>('.pcat-flip')!.style.getPropertyValue('--face')).toBe('-1');
  });

  it('đuổi len: idle → chase (tới cạnh cuộn len) → pounce → đá cuộn len (data-kick +1, vị trí đổi) → idle', () => {
    const r = { v: 0.45 };
    const { container } = render(<PixelCat rng={() => r.v} />);
    const b = ball(container);
    const rest = xy(b);
    r.v = 0.9; // dải chase, bên phải len; sau cú đá cũng là đích ngẫu nhiên (585, 453.6)
    until(() => states(container)[0] === 'chase');
    expect(xy(poses(container)[0]!).x).toBeCloseTo(rest.x + 20);
    expect(xy(poses(container)[0]!).y).toBeCloseTo(rest.y);
    expect(container.querySelectorAll('.pcat-hop')).toHaveLength(2);
    expect(b.dataset.kick).toBe('0');
    expect(xy(b)).toEqual(rest);

    until(() => states(container)[0] === 'pounce');
    expect(b.dataset.kick).toBe('1'); // hai con cùng vồ một lúc vẫn chỉ đá một lần
    expect(b.dataset.moving).toBe('1');
    expect(xy(b).x).toBeCloseTo(0.9 * MAX_X);
    expect(xy(b).y).toBeCloseTo(0.9 * MAX_Y);
    expect(Number.parseInt(b.style.transitionDuration)).toBeGreaterThanOrEqual(900);
    expect(Number.parseInt(b.style.transitionDuration)).toBeLessThanOrEqual(2200);
    expect(container.querySelector('.pcat-yarn')!.getAttribute('data-moving')).toBe('1');
    expect(container.querySelectorAll('.pcat-hop')).toHaveLength(0);

    r.v = 0.2; // sau đó chỉ liếm/meo, không đuổi nữa
    until(() => states(container)[0] === 'idle');
    expect(b.dataset.kick).toBe('1');
  });

  it('đổi trạng thái không làm mới node .pcat-pos nhưng làm mới sprite .pcat (hoạt họa chạy lại)', () => {
    const r = { v: 0.45 };
    const { container } = render(<PixelCat rng={() => r.v} />);
    const pos = poses(container)[0]!;
    const sprite = cats(container)[0]!;
    r.v = 0.1; // liếm 1
    until(() => states(container)[0] === 'lick1');
    expect(poses(container)[0]).toBe(pos);
    expect(cats(container)[0]).not.toBe(sprite);
  });

  it('đổi cỡ cửa sổ: kẹp mèo và cuộn len vào vùng chơi mới', () => {
    const { container } = render(<PixelCat rng={() => 0.9} />);
    expect(xy(poses(container)[0]!).x).toBeCloseTo(0.9 * MAX_X);
    window.innerWidth = 400;
    window.innerHeight = 300;
    act(() => {
      fireEvent(window, new Event('resize'));
    });
    for (const e of [...poses(container), ball(container)]) {
      expect(xy(e).x).toBeLessThanOrEqual(250);
      expect(xy(e).y).toBeLessThanOrEqual(204);
    }
    expect(vi.getTimerCount()).toBe(1);
  });

  it('nằm nghỉ: idle → settle → sleep (thở nhẹ) → wake lần lượt theo napMs → idle', () => {
    const { container } = render(<PixelCat rng={() => 0} />); // rng 0 → settle
    until(() => states(container).join() === 'settle,settle');
    expect(cats(container)[0]!.style.backgroundImage).toContain('Laying');
    until(() => states(container).join() === 'sleep,sleep');
    expect(cats(container)[0]!.className).toContain('pcat-breathe');
    expect(cats(container)[0]!.style.backgroundImage).toContain('Sleeping1');
    // con đầu ngủ 6 s, con sau 8 s: con đầu dậy trước
    until(() => states(container).join() === 'wake,sleep');
    expect(cats(container)[0]!.style.backgroundImage).toContain('Stretching');
    until(() => states(container).join() === 'wake,wake' || states(container).join() === 'idle,wake');
    // con sau dậy xong về idle; con đầu đã ra khỏi chuỗi ngủ từ trước (rảnh 1,2 s lại nằm tiếp vì rng 0)
    until(() => states(container)[1] === 'idle');
    expect(['idle', 'settle']).toContain(states(container)[0]);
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
      // luôn nằm trong vùng chơi dù chạy bao lâu
      for (const e of [...poses(container), ball(container)]) {
        const p = xy(e);
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(MAX_X);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(MAX_Y);
      }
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
      setHidden(false); // tới hạn từ lâu: bước ngay một lần (rng 0 → settle)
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
    expect(container.querySelector('.pcat-layer')).toBeNull();
    await updateSettings(db, { showDecor: true });
    await act(() => refresh());
    expect(cats(container)).toHaveLength(2);
  });

  it('ẩn khi tắt "Hiệu ứng động"', async () => {
    await updateSettings(db, { showFx: false });
    const { container } = mount();
    await act(() => refresh()); // đợi nạp xong cài đặt rồi mới kiểm
    expect(container.querySelector('.pcat-layer')).toBeNull();
    await updateSettings(db, { showFx: true });
    await act(() => refresh());
    expect(cats(container)).toHaveLength(2);
  });
});
