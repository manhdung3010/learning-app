import type { CSSProperties } from 'react';
import { useOptionalAppData } from '../app/AppData';

export type FxKind = 'star' | 'heart' | 'paw' | 'sparkle' | 'dot';

export interface FxShape {
  kind: FxKind;
  /** Vị trí ngang (% chiều rộng). */
  x: number;
  /** Kích cỡ (px). */
  size: number;
  /** Thời lượng một lượt bay lên (giây). */
  dur: number;
  /** Trễ bắt đầu (giây, âm = đã bay giữa chừng khi mở trang). */
  delay: number;
  /** Độ lắc ngang (px) và góc xoay (độ) khi bay. */
  sway: number;
  rot: number;
  /** Độ đậm tối đa. */
  o: number;
}

/** Cố định (không ngẫu nhiên khi render) để không nhấp nháy giữa các lần vẽ lại. */
export const FX_SHAPES: readonly FxShape[] = [
  { kind: 'heart', x: 6, size: 22, dur: 26, delay: -4, sway: 28, rot: 25, o: 0.34 },
  { kind: 'star', x: 15, size: 18, dur: 34, delay: -20, sway: -22, rot: -40, o: 0.38 },
  { kind: 'paw', x: 27, size: 26, dur: 30, delay: -11, sway: 18, rot: 15, o: 0.28 },
  { kind: 'sparkle', x: 38, size: 16, dur: 22, delay: -2, sway: -14, rot: 60, o: 0.45 },
  { kind: 'dot', x: 48, size: 12, dur: 38, delay: -25, sway: 20, rot: 0, o: 0.4 },
  { kind: 'heart', x: 58, size: 18, dur: 32, delay: -15, sway: -26, rot: -20, o: 0.3 },
  { kind: 'paw', x: 69, size: 22, dur: 36, delay: -29, sway: 24, rot: 30, o: 0.26 },
  { kind: 'star', x: 78, size: 24, dur: 28, delay: -8, sway: -18, rot: 50, o: 0.34 },
  { kind: 'sparkle', x: 88, size: 20, dur: 24, delay: -17, sway: 16, rot: -55, o: 0.42 },
  { kind: 'dot', x: 94, size: 14, dur: 40, delay: -33, sway: -12, rot: 0, o: 0.36 },
];

const BLOBS = [
  { cls: 'left-[-20%] top-[-10%] size-[70vmax]', color: 'var(--fx-a)', dur: 38, dx: '12vmax', dy: '8vmax' },
  { cls: 'right-[-25%] top-[30%] size-[60vmax]', color: 'var(--fx-b)', dur: 46, dx: '-10vmax', dy: '-6vmax' },
  { cls: 'bottom-[-25%] left-[10%] size-[65vmax]', color: 'var(--fx-c)', dur: 52, dx: '8vmax', dy: '-10vmax' },
] as const;

export function ShapeIcon({ kind }: { kind: FxKind }) {
  const common = { viewBox: '0 0 24 24', fill: 'currentColor', className: 'size-full' } as const;
  switch (kind) {
    case 'heart':
      return (
        <svg {...common}>
          <path d="M12 21s-7.5-4.6-9.4-9.3C1.3 8.5 3.2 5 6.6 5c2 0 3.5 1.1 5.4 3.2C13.9 6.1 15.4 5 17.4 5c3.4 0 5.3 3.5 4 6.7C19.5 16.4 12 21 12 21z" />
        </svg>
      );
    case 'star':
      return (
        <svg {...common}>
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" />
        </svg>
      );
    case 'paw':
      return (
        <svg {...common}>
          <ellipse cx="12" cy="16.2" rx="5" ry="4" />
          <ellipse cx="5.2" cy="10.6" rx="2.1" ry="2.8" />
          <ellipse cx="9.4" cy="5.8" rx="2.1" ry="2.8" />
          <ellipse cx="14.6" cy="5.8" rx="2.1" ry="2.8" />
          <ellipse cx="18.8" cy="10.6" rx="2.1" ry="2.8" />
        </svg>
      );
    case 'sparkle':
      return (
        <svg {...common}>
          <path d="M12 1.5c.8 5.2 2.8 8.7 8.5 10.5-5.7 1.8-7.7 5.3-8.5 10.5C11.2 17.3 9.2 13.8 3.5 12 9.2 10.2 11.2 6.7 12 1.5z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

/**
 * Nền động nhẹ: vài đốm sáng pastel trôi chậm và các hình nhỏ (tim, sao, dấu chân mèo, lấp lánh)
 * bay lên. Chỉ CSS (gradient + transform), nằm dưới mọi nội dung, không bắt chạm.
 * Tự dừng khi bật giảm chuyển động (quy tắc chung trong index.css); ẩn khi tắt "Hình trang trí".
 */
export function BackgroundFX({ show }: { show?: boolean }) {
  const appData = useOptionalAppData();
  const enabled = show ?? (appData ? !appData.loading && appData.settings.showDecor !== false && appData.settings.showFx !== false : true);
  if (!enabled) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {BLOBS.map((b, i) => (
        <div
          key={i}
          className={`fx-blob absolute rounded-full ${b.cls}`}
          style={
            {
              background: `radial-gradient(closest-side, ${b.color}, transparent)`,
              '--dur': `${b.dur}s`,
              '--dx': b.dx,
              '--dy': b.dy,
            } as CSSProperties
          }
        />
      ))}
      {FX_SHAPES.map((s, i) => (
        <div
          key={i}
          className="fx-shape absolute text-pink"
          style={
            {
              left: `${s.x}%`,
              width: s.size,
              height: s.size,
              '--dur': `${s.dur}s`,
              '--delay': `${s.delay}s`,
              '--sway': `${s.sway}px`,
              '--rot': `${s.rot}deg`,
              '--o': s.o,
            } as CSSProperties
          }
        >
          <ShapeIcon kind={s.kind} />
        </div>
      ))}
    </div>
  );
}
