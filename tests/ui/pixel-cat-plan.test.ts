import { describe, expect, it } from 'vitest';
import {
  ACTION_MS,
  ACT_AFTER_MAX_MS,
  ACT_AFTER_MIN_MS,
  NAP_BASE_MS,
  NAP_STEP_MS,
  POUNCE_MS,
  ROLL_LICK1_MAX,
  ROLL_LICK2_MAX,
  ROLL_MEOW_MAX,
  ROLL_SETTLE_MAX,
  ROLL_STRETCH_MAX,
  SETTLE_HOLD_MS,
  WAKE_MS,
  catStateNext,
  nextDueMs,
  pickCats,
  type CatInput,
  type CatSpec,
  type CatState,
  type CatStep,
} from '../../src/ui/pixelCatPlan';

const base: CatInput = { now: 0, roll: 0, lead: true, actAfterMs: 3000, napMs: 6000 };
const at = (state: CatState, since = 0): CatStep => ({ state, since });
const mulberry = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const EPS = 1e-9;

describe('catStateNext', () => {
  it('idle giữ nguyên (cùng đối tượng) khi chưa tới actAfterMs', () => {
    const cur = at('idle', 1000);
    expect(catStateNext(cur, { ...base, now: 1000 + 3000 - 1, roll: 0.9 })).toBe(cur);
  });

  it('idle → hành động đúng dải roll: nằm 12%, liếm1 18%, liếm2 15%, meo 15%, vươn vai 10%, chơi 30%', () => {
    expect([ROLL_SETTLE_MAX, ROLL_LICK1_MAX, ROLL_LICK2_MAX, ROLL_MEOW_MAX, ROLL_STRETCH_MAX]).toEqual([0.12, 0.3, 0.45, 0.6, 0.7]);
    const run = (roll: number) => catStateNext(at('idle', 0), { ...base, now: 3000, roll });
    const bands: [number, CatState][] = [
      [0, 'settle'],
      [ROLL_SETTLE_MAX - EPS, 'settle'],
      [ROLL_SETTLE_MAX, 'lick1'],
      [ROLL_LICK1_MAX - EPS, 'lick1'],
      [ROLL_LICK1_MAX, 'lick2'],
      [ROLL_LICK2_MAX - EPS, 'lick2'],
      [ROLL_LICK2_MAX, 'meow'],
      [ROLL_MEOW_MAX - EPS, 'meow'],
      [ROLL_MEOW_MAX, 'stretch'],
      [ROLL_STRETCH_MAX - EPS, 'stretch'],
      [ROLL_STRETCH_MAX, 'play'],
      [0.999999, 'play'],
    ];
    for (const [roll, state] of bands) expect(run(roll), String(roll)).toEqual({ state, since: 3000 });
  });

  it('idle chọn hành động đúng lúc age = actAfterMs (tính từ since)', () => {
    expect(catStateNext(at('idle', 500), { ...base, now: 3500, roll: 0.5 })).toEqual({ state: 'meow', since: 3500 });
  });

  it('lick1, lick2, meow, stretch giữ đủ thời lượng rồi về idle với since mới; không sớm hơn', () => {
    for (const state of ['lick1', 'lick2', 'meow', 'stretch'] as const) {
      const ms = ACTION_MS[state];
      const cur = at(state, 1000);
      expect(catStateNext(cur, { ...base, now: 1000 + ms - 1 }), state).toBe(cur);
      expect(catStateNext(cur, { ...base, now: 1000 + ms }), state).toEqual({ state: 'idle', since: 1000 + ms });
    }
    expect(ACTION_MS).toMatchObject({ lick1: 1500, lick2: 1500, meow: 700, stretch: 1000, play: 2200 });
  });

  it('play: con dẫn đầu → pounce, các con khác → idle, đúng lúc hết 2200 ms', () => {
    const cur = at('play', 1000);
    const end = 1000 + ACTION_MS.play;
    expect(catStateNext(cur, { ...base, now: end - 1 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: end - 1, lead: false })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: end, lead: true })).toEqual({ state: 'pounce', since: end });
    expect(catStateNext(cur, { ...base, now: end, lead: false })).toEqual({ state: 'idle', since: end });
  });

  it('pounce giữ đủ POUNCE_MS rồi về idle', () => {
    const cur = at('pounce', 1000);
    expect(POUNCE_MS).toBe(800);
    expect(catStateNext(cur, { ...base, now: 1000 + POUNCE_MS - 1 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: 1000 + POUNCE_MS })).toEqual({ state: 'idle', since: 1000 + POUNCE_MS });
  });

  it('settle → sleep sau SETTLE_HOLD_MS (3 s)', () => {
    const cur = at('settle', 2000);
    expect(SETTLE_HOLD_MS).toBe(3000);
    expect(catStateNext(cur, { ...base, now: 2000 + SETTLE_HOLD_MS - 1 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: 2000 + SETTLE_HOLD_MS })).toEqual({ state: 'sleep', since: 2000 + SETTLE_HOLD_MS });
  });

  it('sleep → wake khi đủ napMs của con đó (không phụ thuộc actAfterMs)', () => {
    const cur = at('sleep', 5000);
    expect(catStateNext(cur, { ...base, now: 5000 + 8000 - 1, napMs: 8000 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: 5000 + 8000, napMs: 8000 })).toEqual({ state: 'wake', since: 13000 });
  });

  it('wake giữ đủ WAKE_MS rồi về idle', () => {
    const cur = at('wake', 100);
    expect(WAKE_MS).toBe(1000);
    expect(catStateNext(cur, { ...base, now: 100 + WAKE_MS - 1 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: 100 + WAKE_MS })).toEqual({ state: 'idle', since: 100 + WAKE_MS });
  });

  it('mọi trạng thái đều thoát được khi đủ thời gian (không kẹt)', () => {
    const all: CatState[] = ['idle', 'lick1', 'lick2', 'meow', 'stretch', 'play', 'pounce', 'settle', 'sleep', 'wake'];
    for (const s of all) {
      const next = catStateNext(at(s, 0), { ...base, now: 1_000_000, roll: 0.5, napMs: 10_000 });
      expect(next.state, s).not.toBe(s);
    }
  });
});

describe('nextDueMs', () => {
  const specs: CatSpec[] = [
    { id: 1, actAfterMs: 3000, napMs: 6000, offsetY: 0 },
    { id: 2, actAfterMs: 4500, napMs: 8000, offsetY: 0 },
    { id: 3, actAfterMs: 2600, napMs: 10000, offsetY: 0 },
  ];
  it('idle: actAfterMs - age của từng con, lấy nhỏ nhất', () => {
    expect(nextDueMs([at('idle'), at('idle')], specs, 500)).toBe(2500);
    // con 1 vào idle lúc 1000 (còn 3000-1000=2000), con 2 lúc 0 (còn 4500-2000=2500)
    expect(nextDueMs([at('idle', 1000), at('idle', 0)], specs, 2000)).toBe(2000);
    expect(nextDueMs([at('idle', 0), at('idle', 0), at('idle', 0)], specs, 0)).toBe(2600);
  });
  it('trạng thái có thời lượng: duration - age', () => {
    expect(nextDueMs([at('lick1', 100)], specs, 600)).toBe(ACTION_MS.lick1 - 500);
    expect(nextDueMs([at('lick2', 0)], specs, 100)).toBe(ACTION_MS.lick2 - 100);
    expect(nextDueMs([at('meow', 0)], specs, 100)).toBe(ACTION_MS.meow - 100);
    expect(nextDueMs([at('stretch', 0)], specs, 100)).toBe(ACTION_MS.stretch - 100);
    expect(nextDueMs([at('play', 0)], specs, 100)).toBe(ACTION_MS.play - 100);
    expect(nextDueMs([at('pounce', 0)], specs, 100)).toBe(POUNCE_MS - 100);
    expect(nextDueMs([at('wake', 0)], specs, 100)).toBe(WAKE_MS - 100);
    expect(nextDueMs([at('settle', 0)], specs, 100)).toBe(SETTLE_HOLD_MS - 100);
  });
  it('sleep: napMs của chính con đó - age', () => {
    expect(nextDueMs([at('sleep', 0)], specs, 1000)).toBe(5000);
    // con 1 idle còn 3000-1000=2000; con 2 sleep còn 8000-1000=7000
    expect(nextDueMs([at('idle', 0), at('sleep', 0)], specs, 1000)).toBe(2000);
    // con 1 sleep còn 5000; con 2 sleep (napMs 8000) còn 7000
    expect(nextDueMs([at('sleep', 0), at('sleep', 0)], specs, 1000)).toBe(5000);
    expect(nextDueMs([at('sleep', 0), at('sleep', 0)], specs, 5900)).toBe(100);
  });
  it('danh sách hỗn hợp: lấy mốc sớm nhất giữa các con', () => {
    // con 1 sleep còn 6000-1000=5000; con 2 pounce còn 800-300=500; con 3 idle còn 2600-1000=1600
    expect(nextDueMs([at('sleep', 0), at('pounce', 700), at('idle', 0)], specs, 1000)).toBe(500);
    // con 1 settle còn 3000-2900=100; con 2 sleep còn 8000-1000=7000
    expect(nextDueMs([at('settle', 100), at('sleep', 0)], specs, 3000)).toBe(100);
  });
  it('quá hạn thì chặn ở 0, không âm', () => {
    expect(nextDueMs([at('idle'), at('idle')], specs, 99_999)).toBe(0);
    expect(nextDueMs([at('sleep'), at('sleep')], specs, 99_999)).toBe(0);
    expect(nextDueMs([at('play', 0)], specs, 99_999)).toBe(0);
  });
});

describe('pickCats', () => {
  it('luôn 2–3 con khác nhau, id hợp lệ, actAfterMs 2500–5000 cho mọi con, napMs 6/8/10 s, offsetY 0–6', () => {
    const seen = new Set<number>();
    expect([ACT_AFTER_MIN_MS, ACT_AFTER_MAX_MS, NAP_BASE_MS, NAP_STEP_MS]).toEqual([2500, 5000, 6000, 2000]);
    for (let seed = 1; seed <= 200; seed++) {
      const cats = pickCats(mulberry(seed));
      seen.add(cats.length);
      expect(cats.length).toBeGreaterThanOrEqual(2);
      expect(cats.length).toBeLessThanOrEqual(3);
      expect(new Set(cats.map((c) => c.id)).size).toBe(cats.length);
      for (const c of cats) expect([1, 2, 3, 4, 5, 6]).toContain(c.id);
      cats.forEach((c, i) => {
        expect(c.actAfterMs).toBeGreaterThanOrEqual(2500);
        expect(c.actAfterMs).toBeLessThanOrEqual(5000);
        expect(c.napMs).toBe(6000 + i * 2000);
        expect(c.offsetY).toBeGreaterThanOrEqual(0);
        expect(c.offsetY).toBeLessThanOrEqual(6);
        expect(c).not.toHaveProperty('delayMs');
        expect(c).not.toHaveProperty('sleepAfterMs');
      });
    }
    expect([...seen].sort()).toEqual([2, 3]);
  });
  it('actAfterMs khác nhau giữa các con (lệch pha) với rng thường', () => {
    let differing = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const cats = pickCats(mulberry(seed));
      if (new Set(cats.map((c) => c.actAfterMs)).size > 1) differing++;
    }
    expect(differing).toBeGreaterThan(40);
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
