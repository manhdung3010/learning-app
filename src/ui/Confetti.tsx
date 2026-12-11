import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { motionAllowed } from './motion';

/** Thời gian (ms) tới khi pháo giấy tự dọn. */
export const CONFETTI_MS = 5200;
const COLORS = ['#ff5c93', '#ffc41f', '#ff8a1f', '#f9a8d4', '#be185d', '#60a5fa', '#4ade80'] as const;
const COUNT = 44;

/**
 * Pháo giấy rơi một lần khi vừa vào màn (ví dụ đạt kết quả tốt). Trang trí thuần: ẩn với trợ năng,
 * không bắt chạm. Tắt khi giảm chuyển động hoặc khi tắt "Hình trang trí".
 */
export function Confetti({ show, rng = Math.random }: { show?: boolean; rng?: () => number }) {
  const appData = useOptionalAppData();
  const enabled = show ?? (appData ? !appData.loading && appData.settings.showDecor !== false && appData.settings.showFx !== false : true);
  const [done, setDone] = useState(false);
  const allowed = useMemo(() => motionAllowed(), []);
  const pieces = useMemo(
    () =>
      Array.from({ length: COUNT }, () => ({
        left: Math.round(rng() * 100),
        w: Math.round(6 + rng() * 5),
        h: Math.round(9 + rng() * 8),
        round: rng() < 0.25,
        color: COLORS[Math.floor(rng() * COLORS.length) % COLORS.length]!,
        dur: Math.round((2.6 + rng() * 1.8) * 10) / 10,
        delay: Math.round(rng() * 0.9 * 10) / 10,
        drift: Math.round((rng() - 0.5) * 120),
        rot: Math.round(360 + rng() * 540),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    if (!enabled || !allowed) return;
    const t = window.setTimeout(() => setDone(true), CONFETTI_MS);
    return () => window.clearTimeout(t);
  }, [enabled, allowed]);

  if (!enabled || !allowed || done) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti absolute"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              height: p.h,
              backgroundColor: p.color,
              borderRadius: p.round ? '9999px' : '2px',
              '--dur': `${p.dur}s`,
              '--delay': `${p.delay}s`,
              '--drift': `${p.drift}px`,
              '--rot': `${p.rot}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
