import { describe, expect, it } from 'vitest';
import {
  POUNCE_MS,
  SETTLE_AFTER_MS,
  WAKE_MS,
  catStateNext,
  nextWakeMs,
  pickCats,
  type CatInput,
  type CatSpec,
  type CatStep,
} from '../../src/ui/pixelCatPlan';

const base: CatInput = { now: 0, moving: false, movingForMs: 0, peak: 0, idleMs: 0, delayMs: 0, sleepAfterMs: 7000, lead: true };
const at = (state: CatStep['state'], since = 0): CatStep => ({ state, since });
const mulberry = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('catStateNext', () => {
  it('idle → run khi đang cuộn và đã qua độ trễ phản ứng, đặt lại since', () => {
    const next = catStateNext(at('idle'), { ...base, now: 500, moving: true, movingForMs: 200, delayMs: 180 });
    expect(next).toEqual({ state: 'run', since: 500 });
  });
  it('chưa qua độ trễ phản ứng thì giữ nguyên (cùng đối tượng)', () => {
    const cur = at('idle');
    expect(catStateNext(cur, { ...base, moving: true, movingForMs: 100, delayMs: 180 })).toBe(cur);
  });
  it('run → pounce khi con dẫn đầu dừng sau khi cuộn nhanh', () => {
    expect(catStateNext(at('run'), { ...base, now: 900, peak: 1500 }).state).toBe('pounce');
  });
  it('run → idle khi cuộn chậm hoặc khi không phải con dẫn đầu', () => {
    expect(catStateNext(at('run'), { ...base, peak: 300 }).state).toBe('idle');
    expect(catStateNext(at('run'), { ...base, peak: 1500, lead: false }).state).toBe('idle');
  });
  it('pounce giữ đủ POUNCE_MS rồi về idle', () => {
    const cur = at('pounce', 1000);
    expect(catStateNext(cur, { ...base, now: 1000 + POUNCE_MS - 1 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: 1000 + POUNCE_MS }).state).toBe('idle');
  });
  it('idle → settle sau SETTLE_AFTER_MS; settle → sleep sau sleepAfterMs', () => {
    expect(catStateNext(at('idle'), { ...base, idleMs: SETTLE_AFTER_MS - 1 }).state).toBe('idle');
    expect(catStateNext(at('idle'), { ...base, idleMs: SETTLE_AFTER_MS }).state).toBe('settle');
    expect(catStateNext(at('settle'), { ...base, idleMs: 6999, sleepAfterMs: 7000 }).state).toBe('settle');
    expect(catStateNext(at('settle'), { ...base, idleMs: 7000, sleepAfterMs: 7000 }).state).toBe('sleep');
  });
  it('sleep → wake khi cuộn; wake giữ đủ WAKE_MS kể cả khi dừng cuộn', () => {
    const woke = catStateNext(at('sleep'), { ...base, now: 5000, moving: true, movingForMs: 0 });
    expect(woke).toEqual({ state: 'wake', since: 5000 });
    expect(catStateNext(woke, { ...base, now: 5000 + WAKE_MS - 1 })).toBe(woke);
    expect(catStateNext(woke, { ...base, now: 5000 + WAKE_MS }).state).toBe('idle');
    expect(catStateNext(woke, { ...base, now: 5000 + WAKE_MS, moving: true, movingForMs: 400 }).state).toBe('run');
  });
  it('mèo đang ngủ chưa thức khi chưa qua độ trễ phản ứng', () => {
    const cur = at('sleep');
    expect(catStateNext(cur, { ...base, moving: true, movingForMs: 50, delayMs: 300 })).toBe(cur);
  });
  it('settle/idle cuộn lại thì chạy ngay (không qua wake)', () => {
    expect(catStateNext(at('settle'), { ...base, moving: true, movingForMs: 10 }).state).toBe('run');
  });
  it('mọi trạng thái tạm đều thoát được khi không cuộn nữa', () => {
    for (const s of ['pounce', 'wake', 'run'] as const) {
      const next = catStateNext(at(s, 0), { ...base, now: 10_000, idleMs: 10_000 });
      expect(next.state, s).toBe('idle');
    }
  });
});

describe('nextWakeMs', () => {
  const specs: CatSpec[] = [
    { id: 1, delayMs: 0, sleepAfterMs: 7000, offsetY: 0 },
    { id: 2, delayMs: 200, sleepAfterMs: 8500, offsetY: 0 },
  ];
  it('lấy mốc gần nhất: idle → settle, settle → sleep', () => {
    expect(nextWakeMs([at('idle'), at('idle')], specs, 500)).toBe(SETTLE_AFTER_MS - 500);
    expect(nextWakeMs([at('settle'), at('idle')], specs, 1500)).toBe(500);
    expect(nextWakeMs([at('settle'), at('settle')], specs, 2500)).toBe(4500);
  });
  it('quá hạn thì 0; mọi con đã ngủ/đang chuyển tiếp thì null', () => {
    expect(nextWakeMs([at('idle'), at('idle')], specs, 99_999)).toBe(0);
    expect(nextWakeMs([at('sleep'), at('sleep')], specs, 0)).toBeNull();
    expect(nextWakeMs([at('run'), at('pounce')], specs, 0)).toBeNull();
  });
});

describe('pickCats', () => {
  it('luôn 2–3 con khác nhau, id hợp lệ, con đầu tiên không trễ', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const cats = pickCats(mulberry(seed));
      seen.add(cats.length);
      expect(cats.length).toBeGreaterThanOrEqual(2);
      expect(cats.length).toBeLessThanOrEqual(3);
      expect(new Set(cats.map((c) => c.id)).size).toBe(cats.length);
      for (const c of cats) expect([1, 2, 3, 4, 5, 6]).toContain(c.id);
      expect(cats[0]!.delayMs).toBe(0);
      cats.slice(1).forEach((c) => {
        expect(c.delayMs).toBeGreaterThanOrEqual(120);
        expect(c.delayMs).toBeLessThanOrEqual(350);
      });
      cats.forEach((c, i) => {
        expect(c.sleepAfterMs).toBe(7000 + i * 1500);
        expect(c.offsetY).toBeGreaterThanOrEqual(0);
        expect(c.offsetY).toBeLessThanOrEqual(6);
      });
    }
    expect([...seen].sort()).toEqual([2, 3]);
  });
  it('ổn định theo rng và chỉ chọn trong danh sách ids cho trước', () => {
    expect(pickCats(mulberry(7))).toEqual(pickCats(mulberry(7)));
    for (let seed = 1; seed <= 50; seed++) {
      for (const c of pickCats(mulberry(seed), [2, 5, 6])) expect([2, 5, 6]).toContain(c.id);
    }
  });
  it('ít hơn 2 ảnh khả dụng thì không chọn con nào; đúng 2 ảnh thì chọn 2', () => {
    expect(pickCats(() => 0.5, [])).toEqual([]);
    expect(pickCats(() => 0.5, [3])).toEqual([]);
    expect(pickCats(() => 0.9, [3, 4])).toHaveLength(2);
  });
});
