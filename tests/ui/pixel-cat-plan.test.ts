import { describe, expect, it } from 'vitest';
import {
  ACTION_MS,
  ACT_AFTER_MAX_MS,
  ACT_AFTER_MIN_MS,
  BALL_SPEED,
  CHASE_OFFSET_PX,
  KICK_MAX_MS,
  KICK_MIN_MS,
  MIN_TRAVEL_MS,
  NAP_BASE_MS,
  NAP_STEP_MS,
  POUNCE_MS,
  ROLL_LICK1_MAX,
  ROLL_LICK2_MAX,
  ROLL_MEOW_MAX,
  ROLL_ROAM_MAX,
  ROLL_SETTLE_MAX,
  ROLL_STRETCH_MAX,
  SETTLE_HOLD_MS,
  WAKE_MS,
  catStateNext,
  clampGroup,
  holdMs,
  initialGroup,
  nextDueMs,
  pickCats,
  stepGroup,
  type Area,
  type CatInput,
  type CatSpec,
  type CatState,
  type CatStep,
  type Group,
} from '../../src/ui/pixelCatPlan';

const AREA: Area = { maxX: 650, maxY: 504 };
const never = () => {
  throw new Error('rng không được gọi');
};
const base: CatInput = { now: 0, rng: never, area: AREA, lead: true, actAfterMs: 3000, napMs: 6000, speed: 150, ball: { x: 300, y: 200 } };
const at = (state: CatState, since = 0, extra: Partial<CatStep> = {}): CatStep => ({ state, since, x: 100, y: 100, face: 1, ...extra });
/** rng trả lần lượt các giá trị (hết thì lặp giá trị cuối). */
const seq = (...vs: number[]) => {
  let i = 0;
  return () => vs[Math.min(i++, vs.length - 1)]!;
};
const mulberry = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const EPS = 1e-9;

describe('catStateNext', () => {
  it('idle giữ nguyên (cùng đối tượng) khi chưa tới actAfterMs và không gọi rng', () => {
    const cur = at('idle', 1000);
    expect(catStateNext(cur, { ...base, now: 1000 + 3000 - 1 })).toBe(cur);
  });

  it('idle → hành động đúng dải rng, kể cả mép dải; dải roam/chase cũng đúng', () => {
    expect([ROLL_SETTLE_MAX, ROLL_LICK1_MAX, ROLL_LICK2_MAX, ROLL_MEOW_MAX, ROLL_STRETCH_MAX, ROLL_ROAM_MAX]).toEqual([0.08, 0.16, 0.22, 0.28, 0.34, 0.67]);
    const run = (r: number) => catStateNext(at('idle', 0), { ...base, now: 3000, rng: seq(r, 0.5, 0.5, 0.5) }).state;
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
      [ROLL_STRETCH_MAX, 'roam'],
      [ROLL_ROAM_MAX - EPS, 'roam'],
      [ROLL_ROAM_MAX, 'chase'],
      [0.999999, 'chase'],
    ];
    for (const [r, state] of bands) expect(run(r), String(r)).toBe(state);
  });

  it('hành động tại chỗ giữ nguyên vị trí/hướng, since = now, và chỉ tiêu 1 lần rng', () => {
    let calls = 0;
    const rng = () => (calls++, 0.1); // lick1
    expect(catStateNext(at('idle', 500, { x: 7, y: 9, face: -1 }), { ...base, now: 3500, rng })).toEqual({ state: 'lick1', since: 3500, x: 7, y: 9, face: -1 });
    expect(calls).toBe(1);
  });

  it('lick1, lick2, meow, stretch giữ đủ thời lượng rồi về idle với since mới; không sớm hơn', () => {
    for (const state of ['lick1', 'lick2', 'meow', 'stretch'] as const) {
      const ms = ACTION_MS[state];
      const cur = at(state, 1000);
      expect(catStateNext(cur, { ...base, now: 1000 + ms - 1 }), state).toBe(cur);
      expect(catStateNext(cur, { ...base, now: 1000 + ms }), state).toEqual({ ...cur, state: 'idle', since: 1000 + ms });
    }
    expect(ACTION_MS).toEqual({ lick1: 1500, lick2: 1500, meow: 700, stretch: 1000 });
  });

  it('roam: đích trong vùng chơi (2 lần rng sau dải), dur = max(600, khoảng cách / tốc độ), anchor = đích', () => {
    const cur = at('idle', 0, { x: 0, y: 0 });
    const out = catStateNext(cur, { ...base, now: 3000, speed: 100, rng: seq(0.5, 0.5, 0.5) });
    expect(out.state).toBe('roam');
    expect(out.x).toBeCloseTo(325);
    expect(out.y).toBeCloseTo(252);
    expect(out.since).toBe(3000);
    expect(out.dur).toBeCloseTo((Math.hypot(325, 252) / 100) * 1000);
    // đích rất gần → chạm sàn 600 ms
    const near = catStateNext(at('idle', 0, { x: 325, y: 252 }), { ...base, now: 3000, speed: 210, rng: seq(0.5, 0.5, 0.5) });
    expect(near.dur).toBe(MIN_TRAVEL_MS);
  });

  it('roam: 1000 lần rng có hạt giống đều ra đích trong vùng (cả vùng nhỏ 120×80 và vùng suy biến max<0 → 0)', () => {
    const areas: Area[] = [AREA, { maxX: 120, maxY: 80 }, { maxX: -30, maxY: -10 }];
    for (const area of areas) {
      const rng = mulberry(11);
      for (let n = 0; n < 1000; n++) {
        const out = catStateNext(at('idle', 0), { ...base, now: 3000, area, rng: seq(0.4, rng(), rng()) });
        expect(out.x).toBeGreaterThanOrEqual(0);
        expect(out.x).toBeLessThanOrEqual(Math.max(0, area.maxX));
        expect(out.y).toBeGreaterThanOrEqual(0);
        expect(out.y).toBeLessThanOrEqual(Math.max(0, area.maxY));
        expect(out.dur).toBeGreaterThanOrEqual(MIN_TRAVEL_MS);
      }
    }
  });

  it('face theo dấu dx và được giữ khi dx = 0', () => {
    const go = (x: number, face: 1 | -1) => catStateNext(at('idle', 0, { x: 300, y: 100, face }), { ...base, now: 3000, rng: seq(0.4, x / AREA.maxX, 0.5) });
    expect(go(600, -1).face).toBe(1);
    expect(go(10, 1).face).toBe(-1);
    expect(go(300, -1).face).toBe(-1);
    expect(go(300, 1).face).toBe(1);
  });

  it('roam → idle đúng lúc hết dur (không sớm hơn 1 ms); chase → pounce tương tự', () => {
    const roam = at('roam', 1000, { dur: 2500 });
    expect(catStateNext(roam, { ...base, now: 1000 + 2500 - 1 })).toBe(roam);
    expect(catStateNext(roam, { ...base, now: 3500 })).toEqual({ state: 'idle', since: 3500, x: 100, y: 100, face: 1 });
    const chase = at('chase', 1000, { dur: 1800 });
    expect(catStateNext(chase, { ...base, now: 1000 + 1800 - 1 })).toBe(chase);
    expect(catStateNext(chase, { ...base, now: 2800 })).toEqual({ state: 'pounce', since: 2800, x: 100, y: 100, face: 1 });
  });

  it('chase: đích ở ngay cạnh cuộn len (±CHASE_OFFSET_PX), nằm trong vùng, kẹp lại ở mép', () => {
    const cur = at('idle', 0, { x: 0, y: 0 });
    const go = (side: number, ball: { x: number; y: number }) => catStateNext(cur, { ...base, now: 3000, ball, rng: seq(0.9, side) });
    const left = go(0.1, { x: 300, y: 200 });
    expect(left).toMatchObject({ state: 'chase', x: 300 - CHASE_OFFSET_PX, y: 200, face: 1 });
    expect(go(0.9, { x: 300, y: 200 })).toMatchObject({ x: 300 + CHASE_OFFSET_PX, y: 200 });
    expect(go(0.1, { x: 5, y: 0 }).x).toBe(0);
    expect(go(0.9, { x: 640, y: 9999 })).toMatchObject({ x: 650, y: 504 });
    expect(left.dur).toBeGreaterThanOrEqual(MIN_TRAVEL_MS);
  });

  it('pounce giữ đủ POUNCE_MS rồi về idle', () => {
    const cur = at('pounce', 1000);
    expect(POUNCE_MS).toBe(800);
    expect(catStateNext(cur, { ...base, now: 1000 + POUNCE_MS - 1 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: 1000 + POUNCE_MS })).toEqual({ ...cur, state: 'idle', since: 1000 + POUNCE_MS });
  });

  it('settle → sleep sau SETTLE_HOLD_MS (3 s)', () => {
    const cur = at('settle', 2000);
    expect(SETTLE_HOLD_MS).toBe(3000);
    expect(catStateNext(cur, { ...base, now: 2000 + SETTLE_HOLD_MS - 1 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: 2000 + SETTLE_HOLD_MS })).toEqual({ ...cur, state: 'sleep', since: 2000 + SETTLE_HOLD_MS });
  });

  it('sleep → wake khi đủ napMs của con đó (không phụ thuộc actAfterMs)', () => {
    const cur = at('sleep', 5000);
    expect(catStateNext(cur, { ...base, now: 5000 + 8000 - 1, napMs: 8000 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: 5000 + 8000, napMs: 8000 })).toEqual({ ...cur, state: 'wake', since: 13000 });
  });

  it('wake giữ đủ WAKE_MS rồi về idle', () => {
    const cur = at('wake', 100);
    expect(WAKE_MS).toBe(1000);
    expect(catStateNext(cur, { ...base, now: 100 + WAKE_MS - 1 })).toBe(cur);
    expect(catStateNext(cur, { ...base, now: 100 + WAKE_MS })).toEqual({ ...cur, state: 'idle', since: 100 + WAKE_MS });
  });

  it('mọi trạng thái đều thoát được khi đủ thời gian (không kẹt)', () => {
    const all: CatState[] = ['idle', 'lick1', 'lick2', 'meow', 'stretch', 'roam', 'chase', 'pounce', 'settle', 'sleep', 'wake'];
    for (const s of all) {
      const next = catStateNext(at(s, 0, { dur: 1000 }), { ...base, now: 1_000_000, rng: () => 0.5, napMs: 10_000 });
      expect(next.state, s).not.toBe(s);
    }
  });
});

describe('holdMs / nextDueMs', () => {
  const specs: CatSpec[] = [
    { id: 1, actAfterMs: 3000, napMs: 6000, speed: 150 },
    { id: 2, actAfterMs: 4500, napMs: 8000, speed: 150 },
    { id: 3, actAfterMs: 2600, napMs: 10000, speed: 150 },
  ];
  const ALL: CatState[] = ['idle', 'lick1', 'lick2', 'meow', 'stretch', 'roam', 'chase', 'pounce', 'settle', 'sleep', 'wake'];

  it('nhất quán với catStateNext cho mọi trạng thái: tới hạn theo nextDueMs ⇔ catStateNext đổi, không sớm không muộn', () => {
    for (const state of ALL) {
      const step = at(state, 1000, { dur: 1234 });
      const spec = specs[1]!;
      const hold = holdMs(step, spec);
      const input = (now: number): CatInput => ({ ...base, now, rng: () => 0.9, actAfterMs: spec.actAfterMs, napMs: spec.napMs });
      expect(nextDueMs([step], [spec], 1000 + hold - 1), state).toBe(1);
      expect(catStateNext(step, input(1000 + hold - 1)), state).toBe(step);
      expect(nextDueMs([step], [spec], 1000 + hold), state).toBe(0);
      expect(catStateNext(step, input(1000 + hold)), state).not.toBe(step);
    }
    expect(holdMs(at('roam', 0, { dur: 1234 }), specs[0]!)).toBe(1234);
    expect(holdMs(at('chase', 0, { dur: 777 }), specs[0]!)).toBe(777);
  });

  it('idle: actAfterMs - age của từng con, lấy nhỏ nhất', () => {
    expect(nextDueMs([at('idle'), at('idle')], specs, 500)).toBe(2500);
    expect(nextDueMs([at('idle', 1000), at('idle', 0)], specs, 2000)).toBe(2000);
    expect(nextDueMs([at('idle', 0), at('idle', 0), at('idle', 0)], specs, 0)).toBe(2600);
  });
  it('trạng thái có thời lượng: duration - age', () => {
    expect(nextDueMs([at('lick1', 100)], specs, 600)).toBe(ACTION_MS.lick1 - 500);
    expect(nextDueMs([at('meow', 0)], specs, 100)).toBe(ACTION_MS.meow - 100);
    expect(nextDueMs([at('stretch', 0)], specs, 100)).toBe(ACTION_MS.stretch - 100);
    expect(nextDueMs([at('roam', 0, { dur: 3000 })], specs, 100)).toBe(2900);
    expect(nextDueMs([at('pounce', 0)], specs, 100)).toBe(POUNCE_MS - 100);
    expect(nextDueMs([at('wake', 0)], specs, 100)).toBe(WAKE_MS - 100);
    expect(nextDueMs([at('settle', 0)], specs, 100)).toBe(SETTLE_HOLD_MS - 100);
  });
  it('sleep: napMs của chính con đó - age; danh sách hỗn hợp lấy mốc sớm nhất', () => {
    expect(nextDueMs([at('sleep', 0)], specs, 1000)).toBe(5000);
    expect(nextDueMs([at('sleep', 0), at('sleep', 0)], specs, 5900)).toBe(100);
    expect(nextDueMs([at('sleep', 0), at('pounce', 700), at('idle', 0)], specs, 1000)).toBe(500);
  });
  it('quá hạn thì chặn ở 0, không âm; nhận cả Group', () => {
    expect(nextDueMs([at('idle'), at('idle')], specs, 99_999)).toBe(0);
    expect(nextDueMs([at('roam', 0, { dur: 900 })], specs, 99_999)).toBe(0);
    const g: Group = { cats: [at('idle')], ball: { x: 0, y: 0, since: 0, dur: 0, kick: 0 } };
    expect(nextDueMs(g, specs, 500)).toBe(2500);
  });
});

describe('stepGroup', () => {
  const specs: CatSpec[] = [
    { id: 1, actAfterMs: 3000, napMs: 6000, speed: 150 },
    { id: 2, actAfterMs: 3000, napMs: 8000, speed: 150 },
  ];
  const ball = { x: 300, y: 200, since: 0, dur: 0, kick: 0 };

  it('không có gì tới hạn → trả đúng cùng đối tượng và không tiêu rng', () => {
    const g: Group = { cats: [at('idle', 0), at('lick1', 0)], ball };
    expect(stepGroup(g, specs, 1000, never, AREA)).toBe(g);
  });

  it('kick: đúng một lần dù nhiều con cùng vào pounce, đích và dur hợp lệ trên 1000 hạt giống', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const r = mulberry(seed);
      const g: Group = {
        cats: [at('chase', 0, { dur: 1000 }), at('chase', 0, { dur: 1000 }), at('wake', 500)],
        ball: { ...ball, kick: 4 },
      };
      const s3: CatSpec[] = [...specs, { id: 3, actAfterMs: 3000, napMs: 10000, speed: 150 }];
      const out = stepGroup(g, s3, 1000, r, AREA);
      expect(out.cats.map((c) => c.state)).toEqual(['pounce', 'pounce', 'wake']);
      expect(out.ball.kick).toBe(5);
      expect(out.ball.since).toBe(1000);
      expect(out.ball.x).toBeGreaterThanOrEqual(0);
      expect(out.ball.x).toBeLessThanOrEqual(AREA.maxX);
      expect(out.ball.y).toBeGreaterThanOrEqual(0);
      expect(out.ball.y).toBeLessThanOrEqual(AREA.maxY);
      expect(out.ball.dur).toBeGreaterThanOrEqual(KICK_MIN_MS);
      expect(out.ball.dur).toBeLessThanOrEqual(KICK_MAX_MS);
      const expected = Math.min(2200, Math.max(900, (Math.hypot(out.ball.x - ball.x, out.ball.y - ball.y) / BALL_SPEED) * 1000));
      expect(out.ball.dur).toBeCloseTo(expected);
    }
  });

  it('pounce kết thúc / hành động khác không đá cuộn len; pounce đang diễn ra không đá lại', () => {
    const g: Group = { cats: [at('pounce', 0), at('lick1', 600)], ball: { ...ball, kick: 2 } };
    const out = stepGroup(g, specs, 1500, never, AREA);
    expect(out.cats.map((c) => c.state)).toEqual(['idle', 'lick1']);
    expect(out.ball).toBe(g.ball);
  });

  it('con idle tới hạn chase thấy vị trí cuộn len hiện tại của nhóm', () => {
    const g: Group = { cats: [at('idle', 0), at('idle', 0)], ball: { ...ball, x: 400, y: 100 } };
    const out = stepGroup(g, specs, 3000, seq(0.9, 0.9, 0.9, 0.9), AREA);
    expect(out.cats[0]).toMatchObject({ state: 'chase', x: 400 + CHASE_OFFSET_PX, y: 100 });
  });
});

describe('initialGroup / clampGroup', () => {
  const specs: CatSpec[] = [
    { id: 1, actAfterMs: 3000, napMs: 6000, speed: 150 },
    { id: 2, actAfterMs: 3000, napMs: 8000, speed: 150 },
    { id: 3, actAfterMs: 3000, napMs: 10000, speed: 150 },
  ];
  it('đặt mọi con và cuộn len trong vùng, idle, since = now, face ±1, cuộn len nằm yên', () => {
    for (const area of [AREA, { maxX: 0, maxY: 0 }, { maxX: -5, maxY: -5 }]) {
      for (let seed = 1; seed <= 200; seed++) {
        const g = initialGroup(specs, 42, mulberry(seed), area);
        expect(g.cats).toHaveLength(3);
        for (const c of g.cats) {
          expect(c.state).toBe('idle');
          expect(c.since).toBe(42);
          expect([1, -1]).toContain(c.face);
          expect(c.x).toBeGreaterThanOrEqual(0);
          expect(c.x).toBeLessThanOrEqual(Math.max(0, area.maxX));
          expect(c.y).toBeGreaterThanOrEqual(0);
          expect(c.y).toBeLessThanOrEqual(Math.max(0, area.maxY));
        }
        expect(g.ball).toMatchObject({ dur: 0, kick: 0, since: 42 });
        expect(g.ball.x).toBeLessThanOrEqual(Math.max(0, area.maxX));
      }
    }
  });
  it('clampGroup kéo vị trí vào vùng mới, giữ nguyên đối tượng nếu không cần', () => {
    const g: Group = { cats: [at('idle', 0, { x: 600, y: 400 }), at('roam', 0, { x: 10, y: 10, dur: 900 })], ball: { x: 640, y: 10, since: 0, dur: 0, kick: 0 } };
    expect(clampGroup(g, AREA)).toBe(g);
    const out = clampGroup(g, { maxX: 300, maxY: 200 });
    expect(out.cats[0]).toMatchObject({ x: 300, y: 200 });
    expect(out.cats[1]).toBe(g.cats[1]);
    expect(out.ball).toMatchObject({ x: 300, y: 10 });
  });
});

describe('pickCats', () => {
  it('luôn 2–3 con khác nhau, id hợp lệ, actAfterMs 1200–3000, napMs 6/8/10 s, speed 110–210', () => {
    const seen = new Set<number>();
    expect([ACT_AFTER_MIN_MS, ACT_AFTER_MAX_MS, NAP_BASE_MS, NAP_STEP_MS]).toEqual([1200, 3000, 6000, 2000]);
    for (let seed = 1; seed <= 200; seed++) {
      const cats = pickCats(mulberry(seed));
      seen.add(cats.length);
      expect(cats.length).toBeGreaterThanOrEqual(2);
      expect(cats.length).toBeLessThanOrEqual(3);
      expect(new Set(cats.map((c) => c.id)).size).toBe(cats.length);
      for (const c of cats) expect([1, 2, 3, 4, 5, 6]).toContain(c.id);
      cats.forEach((c, i) => {
        expect(c.actAfterMs).toBeGreaterThanOrEqual(1200);
        expect(c.actAfterMs).toBeLessThanOrEqual(3000);
        expect(c.napMs).toBe(6000 + i * 2000);
        expect(c.speed).toBeGreaterThanOrEqual(110);
        expect(c.speed).toBeLessThanOrEqual(210);
        expect(c).not.toHaveProperty('offsetY');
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
