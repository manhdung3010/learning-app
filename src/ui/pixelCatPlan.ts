/** Hành động đứng tại chỗ khi rảnh: liếm lông (2 kiểu), kêu meo, vươn vai. */
export type CatAction = 'lick1' | 'lick2' | 'meow' | 'stretch';
/** `roam` = chạy tới một điểm ngẫu nhiên; `chase` = chạy tới cuộn len rồi vồ. */
export type CatState = 'idle' | 'roam' | 'chase' | 'pounce' | 'settle' | 'sleep' | 'wake' | CatAction;

export interface CatStep {
  readonly state: CatState;
  /** Mốc thời gian (ms, theo performance.now) khi vào trạng thái này. */
  readonly since: number;
  /** Góc trên-trái của con mèo (px, gốc = góc trên-trái lớp phủ); khi `roam`/`chase` là ĐIỂM ĐẾN. */
  readonly x: number;
  readonly y: number;
  /** 1 = quay mặt sang phải (sheet vẽ mặt sang phải), -1 = sang trái. */
  readonly face: 1 | -1;
  /** Thời gian chạy (ms), chỉ có khi `roam`/`chase`. */
  readonly dur?: number;
}

/** Cuộn len: `x,y` là điểm đến (hoặc chỗ nằm yên khi `dur` = 0); `kick` tăng 1 mỗi lần bị đá. */
export interface BallStep {
  readonly x: number;
  readonly y: number;
  readonly since: number;
  readonly dur: number;
  readonly kick: number;
}

export interface Group {
  readonly cats: readonly CatStep[];
  readonly ball: BallStep;
}

/** Vùng chơi: góc trên-trái của hộp mèo chạy trong [0,maxX]×[0,maxY]. */
export interface Area {
  readonly maxX: number;
  readonly maxY: number;
  /** Tuỳ chọn: lệch x (so với góc trái cuộn len) của chỗ mèo đứng khi đuổi len, [bên trái, bên phải]. Mặc định [-20, 20]. */
  readonly chaseDx?: readonly [number, number];
  /** Tuỳ chọn: lệch y của chỗ mèo đứng khi đuổi len. Mặc định 0. */
  readonly chaseDy?: number;
}

export interface CatInput {
  now: number;
  /** Nguồn ngẫu nhiên [0,1); CHỈ được gọi khi một bước chuyển thật sự cần (con idle tới hạn). */
  rng: () => number;
  area: Area;
  /** Con dẫn đầu (giữ cho tương thích; việc đá cuộn len do `stepGroup` lo). */
  lead: boolean;
  /** Ngồi rảnh bao lâu (ms) thì con này tự làm một hành động. */
  actAfterMs: number;
  /** Ngủ bao lâu (ms) thì con này thức dậy. */
  napMs: number;
  /** Tốc độ chạy (px/s). */
  speed: number;
  /** Vị trí hiện tại của cuộn len (để `chase`). */
  ball: { x: number; y: number };
}

export interface CatSpec {
  /** Mèo số mấy trong gói (1–6). */
  id: number;
  /** Ngồi rảnh bao lâu (ms) thì tự làm một hành động (1200–3000), mỗi con một giá trị để cả nhóm lệch pha. */
  actAfterMs: number;
  /** Ngủ bao lâu (ms) thì thức dậy: 6 s, 8 s, 10 s theo thứ tự con. */
  napMs: number;
  /** Tốc độ chạy (px/s) trong [110, 210]. */
  speed: number;
}

export const POUNCE_MS = 800;
export const WAKE_MS = 1000;
/** Nằm xuống (settle) bao lâu thì ngủ (ms). */
export const SETTLE_HOLD_MS = 3000;
/** Con đầu tiên ngủ 6 s, các con sau lâu hơn 2 s mỗi con. */
export const NAP_BASE_MS = 6000;
export const NAP_STEP_MS = 2000;
/** Khoảng chờ rảnh trước khi tự làm hành động (ms). */
export const ACT_AFTER_MIN_MS = 1200;
export const ACT_AFTER_MAX_MS = 3000;
/** Tốc độ chạy của mèo (px/s). */
export const SPEED_MIN = 110;
export const SPEED_MAX = 210;
/** Thời lượng cố định của từng hành động tại chỗ (ms), hết thì về `idle`. */
export const ACTION_MS: Record<CatAction, number> = { lick1: 1500, lick2: 1500, meow: 700, stretch: 1000 };
/** Chạy tối thiểu bao lâu (ms) dù đích rất gần. */
export const MIN_TRAVEL_MS = 600;
/** Khi đuổi len, mèo dừng cách len bấy nhiêu px (bên trái hoặc phải). */
export const CHASE_OFFSET_PX = 20;
/** Tốc độ lăn của cuộn len (px/s) và khoảng thời gian lăn (ms) bị chặn trong [min, max]. */
export const BALL_SPEED = 420;
export const KICK_MIN_MS = 900;
export const KICK_MAX_MS = 2200;

/**
 * Cận trên (loại trừ) của từng dải `rng()` khi `idle` đủ `actAfterMs`:
 * nằm ngủ 8%, liếm 1 8%, liếm 2 6%, meo 6%, vươn vai 6%, chạy chơi 33%, còn lại đuổi len 33%.
 */
export const ROLL_SETTLE_MAX = 0.08;
export const ROLL_LICK1_MAX = 0.16;
export const ROLL_LICK2_MAX = 0.22;
export const ROLL_MEOW_MAX = 0.28;
export const ROLL_STRETCH_MAX = 0.34;
export const ROLL_ROAM_MAX = 0.67;

/** Chọn việc kế tiếp của con đang `idle` theo `r` [0,1). */
function pickNext(r: number): CatState {
  if (r < ROLL_SETTLE_MAX) return 'settle';
  if (r < ROLL_LICK1_MAX) return 'lick1';
  if (r < ROLL_LICK2_MAX) return 'lick2';
  if (r < ROLL_MEOW_MAX) return 'meow';
  if (r < ROLL_STRETCH_MAX) return 'stretch';
  if (r < ROLL_ROAM_MAX) return 'roam';
  return 'chase';
}

/**
 * Trạng thái này kéo dài bao lâu (ms) trước khi tự chuyển: `idle` chờ `actAfterMs`, `sleep` chờ `napMs`,
 * `roam`/`chase` chờ đúng thời gian chạy `dur`. Là nguồn thời lượng DUY NHẤT cho cả `catStateNext` lẫn `nextDueMs`.
 */
export function holdMs(step: CatStep, spec: { actAfterMs: number; napMs: number }): number {
  switch (step.state) {
    case 'idle':
      return spec.actAfterMs;
    case 'sleep':
      return spec.napMs;
    case 'roam':
    case 'chase':
      return step.dur ?? MIN_TRAVEL_MS;
    case 'settle':
      return SETTLE_HOLD_MS;
    case 'pounce':
      return POUNCE_MS;
    case 'wake':
      return WAKE_MS;
    default:
      return ACTION_MS[step.state];
  }
}

const clampTo = (n: number, max: number) => Math.min(Math.max(0, max), Math.max(0, n));
const clamp01 = (n: number) => Math.min(0.999999, Math.max(0, n));

/** Chạy tới (x,y): tính thời gian (≥ MIN_TRAVEL_MS) và hướng mặt (giữ hướng cũ nếu không đổi theo trục x). */
export function goTo(cur: CatStep, state: 'roam' | 'chase', now: number, x: number, y: number, speed: number): CatStep {
  const dx = x - cur.x;
  const dy = y - cur.y;
  const dur = Math.max(MIN_TRAVEL_MS, (Math.hypot(dx, dy) / speed) * 1000);
  return { state, since: now, x, y, face: dx > 0 ? 1 : dx < 0 ? -1 : cur.face, dur };
}

/**
 * Trạng thái kế tiếp của MỘT con mèo, chỉ phụ thuộc thời gian. Hàm thuần; trả đúng `cur` khi chưa tới hạn
 * để nơi gọi so sánh bằng `===`, và khi đó KHÔNG gọi `rng`. Mọi trạng thái đều có thời lượng rồi thoát, không bao giờ kẹt:
 * idle → (nằm | liếm | meo | vươn vai | chạy chơi | đuổi len) → idle; đuổi len → vồ → idle; nằm → ngủ → thức → idle.
 */
export function catStateNext(cur: CatStep, i: CatInput): CatStep {
  if (i.now - cur.since < holdMs(cur, i)) return cur;
  const to = (state: CatState): CatStep => ({ state, since: i.now, x: cur.x, y: cur.y, face: cur.face });
  switch (cur.state) {
    case 'idle': {
      const next = pickNext(clamp01(i.rng()));
      if (next === 'roam') {
        const x = clamp01(i.rng()) * Math.max(0, i.area.maxX);
        const y = clamp01(i.rng()) * Math.max(0, i.area.maxY);
        return goTo(cur, 'roam', i.now, x, y, i.speed);
      }
      if (next === 'chase') {
        const side = i.rng() < 0.5 ? -1 : 1;
        const dx = i.area.chaseDx ?? [-CHASE_OFFSET_PX, CHASE_OFFSET_PX];
        const x = clampTo(i.ball.x + (side === -1 ? dx[0] : dx[1]), i.area.maxX);
        return goTo(cur, 'chase', i.now, x, clampTo(i.ball.y + (i.area.chaseDy ?? 0), i.area.maxY), i.speed);
      }
      return to(next);
    }
    case 'chase':
      return to('pounce');
    case 'settle':
      return to('sleep');
    case 'sleep':
      return to('wake');
    default:
      return to('idle');
  }
}

/** Đá cuộn len tới điểm ngẫu nhiên trong vùng chơi (2 lần gọi `rng`). */
export function kickBall(ball: BallStep, now: number, rng: () => number, area: Area): BallStep {
  const x = clamp01(rng()) * Math.max(0, area.maxX);
  const y = clamp01(rng()) * Math.max(0, area.maxY);
  const dur = Math.min(KICK_MAX_MS, Math.max(KICK_MIN_MS, (Math.hypot(x - ball.x, y - ball.y) / BALL_SPEED) * 1000));
  return { x, y, since: now, dur, kick: ball.kick + 1 };
}

/**
 * Bước cả nhóm: chạy `catStateNext` cho từng con (đưa vị trí cuộn len hiện tại vào); con nào VỪA vào `pounce`
 * trong bước này thì đá cuộn len một lần (nhiều con cùng lúc vẫn chỉ đá một lần). Trả đúng `group` khi không có gì đổi.
 */
export function stepGroup(group: Group, specs: readonly CatSpec[], now: number, rng: () => number, area: Area): Group {
  let changed = false;
  let pounced = false;
  const cats = group.cats.map((c, i) => {
    const spec = specs[i]!;
    const n = catStateNext(c, { now, rng, area, lead: i === 0, actAfterMs: spec.actAfterMs, napMs: spec.napMs, speed: spec.speed, ball: group.ball });
    if (n !== c) {
      changed = true;
      if (n.state === 'pounce' && c.state !== 'pounce') pounced = true;
    }
    return n;
  });
  if (!changed) return group;
  return { cats, ball: pounced ? kickBall(group.ball, now, rng, area) : group.ball };
}

/**
 * Còn bao lâu nữa (ms) thì có con nào đó đổi trạng thái (dùng `holdMs`). Chặn ở 0 khi đã quá hạn.
 * Không bao giờ `null`: mọi trạng thái đều tự thoát nên bộ hẹn giờ luôn có mốc kế tiếp.
 */
export function nextDueMs(steps: readonly CatStep[] | Group, specs: readonly CatSpec[], now: number): number {
  const list = Array.isArray(steps) ? (steps as readonly CatStep[]) : (steps as Group).cats;
  let best = Infinity;
  for (let i = 0; i < list.length; i++) {
    const s = list[i]!;
    best = Math.min(best, holdMs(s, specs[i]!) - (now - s.since));
  }
  return Math.max(0, best);
}

/** Đặt mọi con mèo và cuộn len ở điểm ngẫu nhiên trong vùng chơi, tất cả `idle`, cuộn len nằm yên. */
export function initialGroup(specs: readonly CatSpec[], now: number, rng: () => number, area: Area): Group {
  const point = () => ({ x: clamp01(rng()) * Math.max(0, area.maxX), y: clamp01(rng()) * Math.max(0, area.maxY) });
  const cats = specs.map((): CatStep => {
    const p = point();
    return { state: 'idle', since: now, x: p.x, y: p.y, face: rng() < 0.5 ? 1 : -1 };
  });
  const b = point();
  return { cats, ball: { x: b.x, y: b.y, since: now, dur: 0, kick: 0 } };
}

/** Kéo mọi vị trí vào vùng chơi mới (khi đổi cỡ cửa sổ); trả đúng `group` nếu không có gì ra ngoài. */
export function clampGroup(group: Group, area: Area): Group {
  let changed = false;
  const fix = <T extends { x: number; y: number }>(p: T): T => {
    const x = clampTo(p.x, area.maxX);
    const y = clampTo(p.y, area.maxY);
    if (x === p.x && y === p.y) return p;
    changed = true;
    return { ...p, x, y };
  };
  const cats = group.cats.map(fix);
  const ball = fix(group.ball);
  return changed ? { cats, ball } : group;
}

/**
 * Chọn 2–3 con mèo khác nhau trong `ids`. Mỗi con có `actAfterMs` riêng để cả nhóm lệch pha tự nhiên,
 * ngủ lâu dần (6 s, 8 s, 10 s) và chạy với tốc độ riêng.
 */
export function pickCats(rng: () => number = Math.random, ids: readonly number[] = [1, 2, 3, 4, 5, 6]): CatSpec[] {
  if (ids.length < 2) return [];
  const count = Math.min(ids.length, rng() < 0.5 ? 2 : 3);
  const pool = [...ids];
  const out: CatSpec[] = [];
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(clamp01(rng()) * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    out.push({
      id: pool[i]!,
      actAfterMs: Math.round(ACT_AFTER_MIN_MS + clamp01(rng()) * (ACT_AFTER_MAX_MS - ACT_AFTER_MIN_MS)),
      napMs: NAP_BASE_MS + i * NAP_STEP_MS,
      speed: Math.round(SPEED_MIN + clamp01(rng()) * (SPEED_MAX - SPEED_MIN)),
    });
  }
  return out;
}
