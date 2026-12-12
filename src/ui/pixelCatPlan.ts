/** Hành động tự chơi khi rảnh: liếm lông (2 kiểu), kêu meo, vươn vai, chạy tại chỗ chơi cuộn len. */
export type CatAction = 'lick1' | 'lick2' | 'meow' | 'stretch' | 'play';
export type CatState = 'idle' | 'pounce' | 'settle' | 'sleep' | 'wake' | CatAction;

export interface CatStep {
  readonly state: CatState;
  /** Mốc thời gian (ms, theo performance.now) khi vào trạng thái này. */
  readonly since: number;
}

export interface CatInput {
  now: number;
  /** Số ngẫu nhiên [0,1) để chọn hành động khi rảnh (truyền vào để hàm vẫn thuần). */
  roll: number;
  /** Con dẫn đầu mới là con vồ cuộn len sau khi chơi. */
  lead: boolean;
  /** Ngồi rảnh bao lâu (ms) thì con này tự làm một hành động. */
  actAfterMs: number;
  /** Ngủ bao lâu (ms) thì con này thức dậy. */
  napMs: number;
}

export interface CatSpec {
  /** Mèo số mấy trong gói (1–6). */
  id: number;
  /** Ngồi rảnh bao lâu (ms) thì tự làm một hành động (2500–5000), mỗi con một giá trị để cả nhóm lệch pha. */
  actAfterMs: number;
  /** Ngủ bao lâu (ms) thì thức dậy: 6 s, 8 s, 10 s theo thứ tự con. */
  napMs: number;
  /** Lệch dọc (px) để cả nhóm không đứng thẳng hàng. */
  offsetY: number;
}

export const POUNCE_MS = 800;
export const WAKE_MS = 1000;
/** Nằm xuống (settle) bao lâu thì ngủ (ms). */
export const SETTLE_HOLD_MS = 3000;
/** Con đầu tiên ngủ 6 s, các con sau lâu hơn 2 s mỗi con. */
export const NAP_BASE_MS = 6000;
export const NAP_STEP_MS = 2000;
/** Khoảng chờ rảnh trước khi tự làm hành động (ms). */
export const ACT_AFTER_MIN_MS = 2500;
export const ACT_AFTER_MAX_MS = 5000;
/** Thời lượng cố định của từng hành động (ms), hết thì về `idle` (riêng `play` của con dẫn đầu thì vồ trước). */
export const ACTION_MS: Record<CatAction, number> = { lick1: 1500, lick2: 1500, meow: 700, stretch: 1000, play: 2200 };

/**
 * Cận trên (loại trừ) của từng dải `roll` khi `idle` đủ `actAfterMs`:
 * nằm ngủ 12%, liếm kiểu 1 18%, liếm kiểu 2 15%, meo 15%, vươn vai 10%, còn lại chơi 30%.
 */
export const ROLL_SETTLE_MAX = 0.12;
export const ROLL_LICK1_MAX = 0.3;
export const ROLL_LICK2_MAX = 0.45;
export const ROLL_MEOW_MAX = 0.6;
export const ROLL_STRETCH_MAX = 0.7;

/** Chọn việc kế tiếp của con đang `idle` theo `roll` [0,1). */
function pickNext(roll: number): CatState {
  if (roll < ROLL_SETTLE_MAX) return 'settle';
  if (roll < ROLL_LICK1_MAX) return 'lick1';
  if (roll < ROLL_LICK2_MAX) return 'lick2';
  if (roll < ROLL_MEOW_MAX) return 'meow';
  if (roll < ROLL_STRETCH_MAX) return 'stretch';
  return 'play';
}

/** Trạng thái này kéo dài bao lâu (ms) trước khi tự chuyển; `idle` chờ `actAfterMs`, `sleep` chờ `napMs` của chính con đó. */
function holdMs(state: CatState, spec: { actAfterMs: number; napMs: number }): number {
  switch (state) {
    case 'idle':
      return spec.actAfterMs;
    case 'sleep':
      return spec.napMs;
    case 'settle':
      return SETTLE_HOLD_MS;
    case 'pounce':
      return POUNCE_MS;
    case 'wake':
      return WAKE_MS;
    default:
      return ACTION_MS[state];
  }
}

/**
 * Trạng thái kế tiếp của MỘT con mèo, chỉ phụ thuộc thời gian. Hàm thuần; trả đúng `cur` khi chưa tới hạn
 * để nơi gọi so sánh bằng `===`. Mọi trạng thái đều có thời lượng cố định rồi thoát, không bao giờ kẹt:
 * idle → (nằm | liếm | meo | vươn vai | chơi) → idle; chơi → (con dẫn đầu vồ) → idle; nằm → ngủ → thức → idle.
 */
export function catStateNext(cur: CatStep, i: CatInput): CatStep {
  if (i.now - cur.since < holdMs(cur.state, i)) return cur;
  const to = (state: CatState): CatStep => ({ state, since: i.now });
  switch (cur.state) {
    case 'idle':
      return to(pickNext(i.roll));
    case 'play':
      return to(i.lead ? 'pounce' : 'idle');
    case 'settle':
      return to('sleep');
    case 'sleep':
      return to('wake');
    default:
      return to('idle');
  }
}

/**
 * Còn bao lâu nữa (ms) thì có con nào đó đổi trạng thái, tính trên mọi con (con `idle` chờ `actAfterMs`,
 * `sleep` chờ `napMs`, còn lại chờ thời lượng cố định). Chặn ở 0 khi đã quá hạn. Không bao giờ `null`:
 * mọi trạng thái đều tự thoát nên bộ hẹn giờ luôn có mốc kế tiếp.
 */
export function nextDueMs(steps: readonly CatStep[], specs: readonly CatSpec[], now: number): number {
  let best = Infinity;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    best = Math.min(best, holdMs(s.state, specs[i]!) - (now - s.since));
  }
  return Math.max(0, best);
}

const clamp01 = (n: number) => Math.min(0.999999, Math.max(0, n));

/**
 * Chọn 2–3 con mèo khác nhau trong `ids`. Con đầu tiên là con dẫn đầu (vồ cuộn len); mỗi con có `actAfterMs`
 * riêng để cả nhóm lệch pha tự nhiên, và ngủ lâu dần (6 s, 8 s, 10 s).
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
      offsetY: Math.round(clamp01(rng()) * 6),
    });
  }
  return out;
}
