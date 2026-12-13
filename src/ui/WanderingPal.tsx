import { useEffect, useState, type CSSProperties } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { motionAllowed } from './motion';
import { nextPalDelayMs, planPal, type PalPlan } from './palPlan';
import { tapReact } from './tapReact';

const RAW = import.meta.glob<string>(
  [
    '/assets/decor/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
    '/assets/cat/*/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
    '/assets/mascot/*/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
  ],
  { eager: true, import: 'default' },
);
const BUNDLED_POOL: string[] = [...new Set(Object.values(RAW))].sort();

/**
 * Thỉnh thoảng một nhân vật/mèo chạy, nhảy dọc mép trên thanh điều hướng rồi biến mất.
 * Chạm vào bạn nhỏ thì có emoji nổi lên (khung ngoài vẫn không chắn thao tác); không chạy khi bật giảm chuyển động, khi tab ẩn, hoặc khi tắt "Hình trang trí".
 */
export function WanderingPal({
  show,
  assets = BUNDLED_POOL,
  rng = Math.random,
  delayFn,
}: {
  show?: boolean;
  assets?: readonly string[];
  rng?: () => number;
  /** Ghi đè khoảng chờ (ms) để kiểm thử. */
  delayFn?: (first: boolean) => number;
}) {
  const appData = useOptionalAppData();
  const enabled = show ?? (appData ? !appData.loading && appData.settings.showDecor !== false && appData.settings.showFx !== false : true);
  const [plan, setPlan] = useState<PalPlan | null>(null);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (!enabled || assets.length === 0) return;
    let timer: number | undefined;
    let cancelled = false;
    const wait = (first: boolean) => (delayFn ? delayFn(first) : nextPalDelayMs(rng, first));
    const schedule = (first: boolean) => {
      timer = window.setTimeout(() => {
        if (cancelled) return;
        if (!motionAllowed() || document.hidden) {
          schedule(false);
          return;
        }
        const next = planPal(assets, rng);
        if (!next) return;
        setPlan(next);
        timer = window.setTimeout(() => {
          if (cancelled) return;
          setPlan(null);
          schedule(false);
        }, next.dur * 1000 + 300);
      }, wait(first));
    };
    schedule(true);
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      setPlan(null);
    };
  }, [enabled, assets, rng, delayFn]);

  if (!enabled || !plan) return null;
  const style = {
    '--dur': `${plan.dur}s`,
    '--s': `${plan.size}px`,
    '--from': plan.dir === 'ltr' ? '-130%' : 'calc(100vw + 30%)',
    '--to': plan.dir === 'ltr' ? 'calc(100vw + 30%)' : '-130%',
    '--flip': plan.dir === 'ltr' ? 1 : -1,
  } as CSSProperties;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 z-10 overflow-hidden"
      style={{ bottom: 'var(--nav-h)', height: `${plan.size + 48}px` }}
    >
      {/* Khung ngoài không bắt chuột; chỉ bạn nhỏ đang chạy nhận click (phản hồi: emoji nổi + sáng lên một nhịp) */}
      <div
        className={`pal pal-${plan.kind} pointer-events-auto cursor-pointer select-none`}
        style={style}
        onClick={(e) => {
          tapReact(e.clientX, e.clientY, rng);
          setFlash(true);
          window.setTimeout(() => setFlash(false), 350);
        }}
      >
        <div className="pal-jump">
          <div className="pal-body">
            <img
              src={plan.src}
              alt=""
              draggable={false}
              className="pal-img size-full object-contain transition-[filter] duration-150"
              style={flash ? { filter: 'drop-shadow(0 0 8px #fbbf24) brightness(1.2)' } : undefined}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
