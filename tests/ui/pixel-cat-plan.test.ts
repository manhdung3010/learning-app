import { describe, expect, it } from 'vitest';
import {
  ACTION_MS,
  ACT_AFTER_MAX_MS,
  ACT_AFTER_MIN_MS,
  POUNCE_MS,
  SETTLE_AFTER_MS,
  SLEEP_BASE_MS,
  SLEEP_STEP_MS,
  WAKE_IDLE_MS,
  WAKE_MS,
  catStateNext,
  nextWakeMs,
  pickCats,
  type CatInput,
  type CatSpec,
  type CatStep,
} from '../../src/ui/pixelCatPlan';

const base: CatInput = { now: 0, moving: false, movingForMs: 0, peak: 0, idleMs: 0, delayMs: 0, sleepAfterMs: SLEEP_BASE_MS, lead: true, actAfterMs: 3000, roll: 0 };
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
    expect(catStateNext(at('settle'), { ...base, idleMs: SLEEP_BASE_MS - 1 }).state).toBe('settle');
    expect(catStateNext(at('settle'), { ...base, idleMs: SLEEP_BASE_MS }).state).toBe('sleep');
  });
  it('idle giữ nguyên khi chưa tới actAfterMs', () => {
    expect(catStateNext(at('idle', 0), { ...base, now: 3000 - 1, idleMs: 3000 - 1 })).toEqual(at('idle', 0));
  });
  it('idle → hành động sau actAfterMs, đúng dải roll: liếm 35% (2 kiểu), meo 20%, vươn vai 15%, chơi 30%', () => {
    const run = (roll: number, now = 3000) => catStateNext(at('idle', 0), { ...base, now, idleMs: now, roll });
    expect(run(0, 2999)).toEqual(at('idle', 0));
    const bands: [number, string][] = [
      [0, 'lick1'],
      [0.174, 'lick1'],
      [0.175, 'lick2'],
      [0.349, 'lick2'],
      [0.35, 'meow'],
      [0.549, 'meow'],
      [0.55, 'stretch'],
      [0.699, 'stretch'],
      [0.7, 'play'],
      [0.999, 'play'],
    ];
    for (const [roll, state] of bands) expect(run(roll), String(roll)).toEqual({ state, since: 3000 });
  });
  it('hành động giữ đủ ACTION_MS rồi về idle với since mới; không sớm hơn', () => {
    for (const [state, ms] of Object.entries(ACTION_MS)) {
      const cur = at(state as CatStep['state'], 1000);
      expect(catStateNext(cur, { ...base, now: 1000 + ms - 1, idleMs: 3000 }), state).toBe(cur);
      expect(catStateNext(cur, { ...base, now: 1000 + ms, idleMs: 3000 }), state).toEqual({ state: 'idle', since: 1000 + ms });
    }
  });
  it('cuộn giữa lúc làm hành động thì chạy (sau độ trễ phản ứng)', () => {
    for (const state of Object.keys(ACTION_MS) as CatStep['state'][]) {
      const cur = at(state, 0);
      expect(catStateNext(cur, { ...base, now: 100, moving: true, movingForMs: 50, delayMs: 200 }), state).toBe(cur);
      expect(catStateNext(cur, { ...base, now: 300, moving: true, movingForMs: 250, delayMs: 200 }), state).toEqual({ state: 'run', since: 300 });
    }
  });
  it('đang làm hành động mà quá ngưỡng nằm: làm xong về idle rồi mới settle', () => {
    const cur = at('lick1', 0);
    const idle = catStateNext(cur, { ...base, now: ACTION_MS.lick1, idleMs: SETTLE_AFTER_MS + 5000 });
    expect(idle.state).toBe('idle');
    expect(catStateNext(idle, { ...base, now: ACTION_MS.lick1 + 16, idleMs: SETTLE_AFTER_MS + 5016 }).state).toBe('settle');
  });
  it('settle → idle khi vừa mới cuộn (idleMs < SETTLE_AFTER_MS), không kẹt qua lại với idle → settle', () => {
    expect(catStateNext(at('settle'), { ...base, idleMs: SETTLE_AFTER_MS - 1 }).state).toBe('idle');
    expect(catStateNext(at('settle'), { ...base, idleMs: SETTLE_AFTER_MS }).state).toBe('settle');
  });
  it('sleep → wake khi vừa cuộn (idleMs < WAKE_IDLE_MS) dù vận tốc làm mượt còn thấp', () => {
    expect(catStateNext(at('sleep', 0), { ...base, now: 9000, idleMs: WAKE_IDLE_MS - 1, moving: false })).toEqual({ state: 'wake', since: 9000 });
    const cur = at('sleep', 0);
    expect(catStateNext(cur, { ...base, now: 9000, idleMs: WAKE_IDLE_MS, moving: false })).toBe(cur);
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
    { id: 1, delayMs: 0, sleepAfterMs: SLEEP_BASE_MS, actAfterMs: 3000, offsetY: 0 },
    { id: 2, delayMs: 200, sleepAfterMs: SLEEP_BASE_MS + SLEEP_STEP_MS, actAfterMs: 4500, offsetY: 0 },
  ];
  it('lấy mốc gần nhất: idle → hành động (actAfterMs tính từ lúc vào idle), settle → sleep', () => {
    expect(nextWakeMs([at('idle'), at('idle')], specs, 500, 500)).toBe(2500);
    // con 1 vào idle lúc 1000, con 2 lúc 0: còn 3000-(2000-1000)=2000 và 4500-2000=2500
    expect(nextWakeMs([at('idle', 1000), at('idle', 0)], specs, 2000, 2000)).toBe(2000);
    expect(nextWakeMs([at('settle'), at('settle')], specs, SETTLE_AFTER_MS + 500, SETTLE_AFTER_MS + 500)).toBe(SLEEP_BASE_MS - SETTLE_AFTER_MS - 500);
    expect(nextWakeMs([at('settle'), at('idle', 9000)], specs, 9500, 9500)).toBe(500);
  });
  it('mốc settle gần hơn mốc hành động thì lấy settle', () => {
    const now = SETTLE_AFTER_MS - 100;
    expect(nextWakeMs([at('idle', now)], specs, now, now)).toBe(100);
  });
  it('quá hạn thì 0; mọi con đã ngủ/đang chuyển tiếp/đang làm hành động thì null', () => {
    expect(nextWakeMs([at('idle'), at('idle')], specs, 99_999, 99_999)).toBe(0);
    expect(nextWakeMs([at('sleep'), at('sleep')], specs, 0, 0)).toBeNull();
    expect(nextWakeMs([at('run'), at('pounce')], specs, 0, 0)).toBeNull();
    expect(nextWakeMs([at('play'), at('lick1')], specs, 0, 0)).toBeNull();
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
        expect(c.sleepAfterMs).toBe(SLEEP_BASE_MS + i * SLEEP_STEP_MS);
        expect(c.actAfterMs).toBeGreaterThanOrEqual(ACT_AFTER_MIN_MS);
        expect(c.actAfterMs).toBeLessThanOrEqual(ACT_AFTER_MAX_MS);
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
