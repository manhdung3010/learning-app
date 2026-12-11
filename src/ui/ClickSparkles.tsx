import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { ShapeIcon, type FxKind } from './BackgroundFX';
import { motionAllowed } from './motion';

const KINDS: readonly FxKind[] = ['heart', 'star', 'sparkle', 'dot', 'paw'];
const COLORS = ['text-pink', 'text-yellow', 'text-orange', 'text-primary'] as const;
const COUNT = 7;

interface Burst {
  id: number;
  x: number;
  y: number;
  parts: Array<{ kind: FxKind; color: string; dx: number; dy: number; size: number }>;
}

/**
 * Bắn vài tia nhỏ (tim, sao, lấp lánh…) từ chỗ vừa chạm vào một nút/liên kết.
 * Một bộ lắng nghe chung cho cả app nên không cần sửa từng nút. Tắt khi giảm chuyển động hoặc tắt "Hình trang trí".
 */
export function ClickSparkles({ show, rng = Math.random }: { show?: boolean; rng?: () => number }) {
  const appData = useOptionalAppData();
  const enabled = show ?? (appData ? !appData.loading && appData.settings.showDecor !== false && appData.settings.showFx !== false : true);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const nextId = useRef(0);
  const rngRef = useRef(rng);
  rngRef.current = rng;

  useEffect(() => {
    if (!enabled) return;
    const timers = new Set<number>();
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const target = e.target instanceof Element ? e.target : null;
      const el = target?.closest('button, a[href], [role="button"], [role="tab"], summary');
      if (!el) return;
      if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return;
      if (!motionAllowed()) return;
      const r = rngRef.current;
      const parts = Array.from({ length: COUNT }, (_, i) => {
        const angle = (i / COUNT) * Math.PI * 2 + r() * 0.8;
        const dist = 30 + r() * 26;
        return {
          kind: KINDS[Math.floor(r() * KINDS.length) % KINDS.length]!,
          color: COLORS[Math.floor(r() * COLORS.length) % COLORS.length]!,
          dx: Math.round(Math.cos(angle) * dist),
          dy: Math.round(Math.sin(angle) * dist - 10),
          size: Math.round(9 + r() * 6),
        };
      });
      const id = nextId.current++;
      setBursts((b) => [...b.slice(-5), { id, x: e.clientX, y: e.clientY, parts }]);
      const t = window.setTimeout(() => {
        timers.delete(t);
        setBursts((b) => b.filter((x) => x.id !== id));
      }, 800);
      timers.add(t);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [enabled]);

  if (!enabled || bursts.length === 0) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {bursts.map((b) => (
        <div key={b.id} className="absolute" style={{ left: b.x, top: b.y }}>
          {b.parts.map((p, i) => (
            <span
              key={i}
              className={`spark absolute ${p.color}`}
              style={
                {
                  width: p.size,
                  height: p.size,
                  marginLeft: -p.size / 2,
                  marginTop: -p.size / 2,
                  '--dx': `${p.dx}px`,
                  '--dy': `${p.dy}px`,
                } as CSSProperties
              }
            >
              <ShapeIcon kind={p.kind} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
