export type PalKind = 'run' | 'play' | 'hop';
export type PalDir = 'ltr' | 'rtl';

export interface PalPlan {
  src: string;
  kind: PalKind;
  dir: PalDir;
  /** Thời lượng băng qua màn hình (giây). */
  dur: number;
  /** Kích cỡ (px). */
  size: number;
}

const KINDS: ReadonlyArray<{ weight: number; kind: PalKind; min: number; max: number }> = [
  { weight: 45, kind: 'run', min: 9, max: 13 },
  { weight: 35, kind: 'play', min: 14, max: 18 },
  { weight: 20, kind: 'hop', min: 10, max: 14 },
];

const clamp01 = (n: number) => Math.min(0.999999, Math.max(0, n));

/**
 * Lên kế hoạch cho một lần "bạn nhỏ" chạy ngang màn hình:
 * `run` chạy thẳng, `play` chạy tới giữa rồi dừng nhảy 3 cái rồi chạy tiếp, `hop` nhảy cò cò qua màn hình.
 */
export function planPal(pool: readonly string[], rng: () => number = Math.random): PalPlan | null {
  if (pool.length === 0) return null;
  const src = pool[Math.floor(clamp01(rng()) * pool.length)]!;
  let r = clamp01(rng()) * KINDS.reduce((s, k) => s + k.weight, 0);
  let spec = KINDS[0]!;
  for (const k of KINDS) {
    if (r < k.weight) {
      spec = k;
      break;
    }
    r -= k.weight;
  }
  const dir: PalDir = rng() < 0.5 ? 'ltr' : 'rtl';
  const dur = Math.round((spec.min + clamp01(rng()) * (spec.max - spec.min)) * 10) / 10;
  const size = Math.round(44 + clamp01(rng()) * 20);
  return { src, kind: spec.kind, dir, dur, size };
}

/** Khoảng chờ (ms) tới lần xuất hiện kế tiếp: lần đầu 6–15 giây, các lần sau 25–60 giây. */
export function nextPalDelayMs(rng: () => number = Math.random, first = false): number {
  const r = clamp01(rng());
  return first ? Math.round(6000 + r * 9000) : Math.round(25000 + r * 35000);
}
