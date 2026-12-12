export type CatState = 'idle' | 'run' | 'pounce' | 'settle' | 'sleep' | 'wake';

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
}

export interface CatSpec {
  /** Mèo số mấy trong gói (1–6). */
  id: number;
  delayMs: number;
  sleepAfterMs: number;
  /** Lệch dọc (px) để cả nhóm không đứng thẳng hàng. */
  offsetY: number;
}

/** Vận tốc cuộn (px/giây) coi là "đang cuộn". */
export const RUN_VELOCITY = 120;
/** Phải cuộn nhanh tới mức này thì lúc dừng con dẫn đầu mới vồ. */
export const POUNCE_MIN_VELOCITY = 600;
export const POUNCE_MS = 800;
export const WAKE_MS = 1000;
/** Im lặng bao lâu thì nằm xuống. */
export const SETTLE_AFTER_MS = 2000;
/** Con đầu tiên ngủ sau ngần này ms im lặng; các con sau lệch thêm 1,5 giây mỗi con. */
export const SLEEP_BASE_MS = 7000;

/**
 * Trạng thái kế tiếp của MỘT con mèo. Hàm thuần; trả đúng `cur` khi không có gì đổi
 * để nơi gọi so sánh bằng `===`. Trạng thái tạm (pounce, wake) luôn có thời lượng cố định rồi thoát.
 */
export function catStateNext(cur: CatStep, i: CatInput): CatStep {
  const to = (state: CatState): CatStep => (state === cur.state ? cur : { state, since: i.now });
  const age = i.now - cur.since;
  if (cur.state === 'wake' && age < WAKE_MS) return cur;
  if (i.moving) {
    if (i.movingForMs < i.delayMs) return cur;
    return to(cur.state === 'sleep' ? 'wake' : 'run');
  }
  switch (cur.state) {
    case 'run':
      return to(i.lead && i.peak >= POUNCE_MIN_VELOCITY ? 'pounce' : 'idle');
    case 'pounce':
      return age >= POUNCE_MS ? to('idle') : cur;
    case 'wake':
      return to('idle');
    case 'idle':
      return i.idleMs >= SETTLE_AFTER_MS ? to('settle') : cur;
    case 'settle':
      return i.idleMs >= i.sleepAfterMs ? to('sleep') : cur;
    default:
      return cur;
  }
}

/**
 * Còn bao lâu nữa (ms) thì có con đổi trạng thái chỉ vì im lặng đủ lâu; `null` nếu không còn mốc nào.
 * Trả `null` cho run/pounce/wake vì nơi gọi giữ rAF chạy suốt các trạng thái đó,
 * và cho sleep vì chỉ có cuộn trang mới đánh thức con mèo.
 */
export function nextWakeMs(steps: readonly CatStep[], specs: readonly CatSpec[], idleMs: number): number | null {
  let best: number | null = null;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    const target = s.state === 'idle' ? SETTLE_AFTER_MS : s.state === 'settle' ? specs[i]!.sleepAfterMs : null;
    if (target === null) continue;
    const ms = Math.max(0, target - idleMs);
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
      sleepAfterMs: SLEEP_BASE_MS + i * 1500,
      offsetY: Math.round(clamp01(rng()) * 6),
    });
  }
  return out;
}
