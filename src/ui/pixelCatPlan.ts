/** Hành động tự chơi khi rảnh: liếm lông (2 kiểu), kêu meo, vươn vai, chạy tại chỗ chơi cuộn len. */
export type CatAction = 'lick1' | 'lick2' | 'meow' | 'stretch' | 'play';
export type CatState = 'idle' | 'run' | 'pounce' | 'settle' | 'sleep' | 'wake' | CatAction;

export interface CatStep {
  readonly state: CatState;
  /** Mốc thời gian (ms, theo performance.now) khi vào trạng thái này. */
  readonly since: number;
}

export interface CatInput {
  now: number;
  /** Vận tốc cuộn đã làm mượt có vượt RUN_VELOCITY không. */
  moving: boolean;
  /** Đã cuộn liên tục bao lâu (ms). */
  movingForMs: number;
  /** Vận tốc cuộn lớn nhất trong đợt cuộn vừa rồi (px/giây). */
  peak: number;
  /** Đã không cuộn bao lâu (ms). */
  idleMs: number;
  /** Độ trễ phản ứng riêng của con này (ms). */
  delayMs: number;
  /** Sau bao lâu im lặng thì con này ngủ (ms). */
  sleepAfterMs: number;
  /** Con dẫn đầu mới là con vồ cuộn len. */
  lead: boolean;
  /** Ngồi rảnh bao lâu (ms) thì con này tự làm một hành động. */
  actAfterMs: number;
  /** Số ngẫu nhiên [0,1) để chọn hành động (truyền vào để hàm vẫn thuần). */
  roll: number;
}

export interface CatSpec {
  /** Mèo số mấy trong gói (1–6). */
  id: number;
  delayMs: number;
  sleepAfterMs: number;
  /** Ngồi rảnh bao lâu (ms) thì tự làm một hành động (2500–5000). */
  actAfterMs: number;
  /** Lệch dọc (px) để cả nhóm không đứng thẳng hàng. */
  offsetY: number;
}

/** Vận tốc cuộn (px/giây) coi là "đang cuộn". */
export const RUN_VELOCITY = 40;
/** Phải cuộn nhanh tới mức này thì lúc dừng con dẫn đầu mới vồ. */
export const POUNCE_MIN_VELOCITY = 600;
export const POUNCE_MS = 800;
export const WAKE_MS = 1000;
/** Im lặng bao lâu thì nằm xuống. */
export const SETTLE_AFTER_MS = 10000;
/** Con đầu tiên ngủ sau ngần này ms im lặng; các con sau lệch thêm 5 giây mỗi con. */
export const SLEEP_BASE_MS = 30000;
export const SLEEP_STEP_MS = 5000;
/** Vừa cuộn trong khoảng này (ms) thì con đang ngủ thức dậy dù vận tốc đã làm mượt còn thấp. */
export const WAKE_IDLE_MS = 300;
/** Khoảng chờ rảnh trước khi tự làm hành động (ms). */
export const ACT_AFTER_MIN_MS = 2500;
export const ACT_AFTER_MAX_MS = 5000;
/** Thời lượng cố định của từng hành động (ms), hết thì về `idle`. */
export const ACTION_MS: Record<CatAction, number> = { lick1: 1500, lick2: 1500, meow: 700, stretch: 1000, play: 2200 };

/** Chọn hành động theo `roll` [0,1): liếm 35% (2 kiểu), meo 20%, vươn vai 15%, chơi 30%. */
export function pickAction(roll: number): CatAction {
  if (roll < 0.175) return 'lick1';
  if (roll < 0.35) return 'lick2';
  if (roll < 0.55) return 'meow';
  if (roll < 0.7) return 'stretch';
  return 'play';
}

const isAction = (s: CatState): s is CatAction => s in ACTION_MS;

/**
 * Trạng thái kế tiếp của MỘT con mèo. Hàm thuần; trả đúng `cur` khi không có gì đổi
 * để nơi gọi so sánh bằng `===`. Trạng thái tạm (pounce, wake và các hành động rảnh lick1, lick2, meow, stretch, play) luôn có thời lượng cố định rồi thoát.
 */
export function catStateNext(cur: CatStep, i: CatInput): CatStep {
  const to = (state: CatState): CatStep => (state === cur.state ? cur : { state, since: i.now });
  const age = i.now - cur.since;
  if (cur.state === 'wake' && age < WAKE_MS) return cur;
  if (i.moving) {
    if (i.movingForMs < i.delayMs) return cur;
    return to(cur.state === 'sleep' ? 'wake' : 'run');
  }
  if (isAction(cur.state)) return age >= ACTION_MS[cur.state] ? to('idle') : cur;
  // Vừa cuộn (kể cả cuộn chậm): đang ngủ thì thức dậy.
  if (cur.state === 'sleep' && i.idleMs < WAKE_IDLE_MS) return to('wake');
  switch (cur.state) {
    case 'run':
      return to(i.lead && i.peak >= POUNCE_MIN_VELOCITY ? 'pounce' : 'idle');
    case 'pounce':
      return age >= POUNCE_MS ? to('idle') : cur;
    case 'wake':
      return to('idle');
    case 'idle':
      if (i.idleMs >= SETTLE_AFTER_MS) return to('settle');
      return age >= i.actAfterMs ? to(pickAction(i.roll)) : cur;
    case 'settle':
      if (i.idleMs < SETTLE_AFTER_MS) return to('idle');
      return i.idleMs >= i.sleepAfterMs ? to('sleep') : cur;
    default:
      return cur;
  }
}

/**
 * Còn bao lâu nữa (ms) thì có con đổi trạng thái chỉ vì thời gian trôi; `null` nếu không còn mốc nào.
 * Con `idle` có hai mốc (tự làm hành động sau `actAfterMs` kể từ lúc vào idle, hoặc nằm xuống sau SETTLE_AFTER_MS), lấy mốc gần hơn;
 * con `settle` chờ mốc ngủ. Trả `null` cho run/pounce/wake/các hành động vì nơi gọi giữ rAF chạy suốt các trạng thái đó,
 * và cho sleep vì chỉ có cuộn trang mới đánh thức con mèo.
 */
export function nextWakeMs(steps: readonly CatStep[], specs: readonly CatSpec[], idleMs: number, now: number): number | null {
  let best: number | null = null;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    let ms: number;
    if (s.state === 'idle') ms = Math.min(SETTLE_AFTER_MS - idleMs, specs[i]!.actAfterMs - (now - s.since));
    else if (s.state === 'settle') ms = specs[i]!.sleepAfterMs - idleMs;
    else continue;
    ms = Math.max(0, ms);
    best = best === null ? ms : Math.min(best, ms);
  }
  return best;
}

const clamp01 = (n: number) => Math.min(0.999999, Math.max(0, n));

/**
 * Chọn 2–3 con mèo khác nhau trong `ids`. Con đầu tiên là con dẫn đầu (phản ứng ngay);
 * các con sau trễ 120–350 ms và ngủ muộn dần để cả nhóm lệch pha tự nhiên.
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
      delayMs: i === 0 ? 0 : Math.round(120 + clamp01(rng()) * 230),
      sleepAfterMs: SLEEP_BASE_MS + i * SLEEP_STEP_MS,
      actAfterMs: Math.round(ACT_AFTER_MIN_MS + clamp01(rng()) * (ACT_AFTER_MAX_MS - ACT_AFTER_MIN_MS)),
      offsetY: Math.round(clamp01(rng()) * 6),
    });
  }
  return out;
}
