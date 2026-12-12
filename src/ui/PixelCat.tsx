import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { motionAllowed } from './motion';
import { AVAILABLE_CAT_IDS, SHEET_FRAMES, catSheetUrl, type SheetName } from './pixelCatAssets';
import { RUN_VELOCITY, catStateNext, nextWakeMs, pickCats, type CatState, type CatStep } from './pixelCatPlan';
import { YarnBall } from './YarnBall';

/** Mỗi trạng thái dùng sheet nào, có lặp không, và một vòng hoạt họa kéo dài bao lâu (ms). */
const VIEW: Record<CatState, { sheet: SheetName; loop: boolean; ms: number }> = {
  idle: { sheet: 'idle', loop: true, ms: 1200 },
  run: { sheet: 'run', loop: true, ms: 560 },
  pounce: { sheet: 'meow', loop: false, ms: 700 },
  settle: { sheet: 'laying', loop: false, ms: 900 },
  sleep: { sheet: 'sleeping1', loop: true, ms: 2400 },
  wake: { sheet: 'stretching', loop: false, ms: 1000 },
  lick1: { sheet: 'licking1', loop: false, ms: 1500 },
  lick2: { sheet: 'licking2', loop: false, ms: 1500 },
  meow: { sheet: 'meow', loop: false, ms: 700 },
  stretch: { sheet: 'stretching', loop: false, ms: 1000 },
  play: { sheet: 'run', loop: true, ms: 560 },
};

/** Trạng thái tạm (thời lượng cố định): rAF phải chạy tiếp để thoát khỏi chúng. */
const TRANSIENT: ReadonlySet<CatState> = new Set<CatState>(['pounce', 'wake', 'lick1', 'lick2', 'meow', 'stretch', 'play']);

/**
 * Nhóm 2–3 con mèo pixel chơi chung một cuộn len ở góc dưới: cuộn trang thì chạy, dừng thì vồ,
 * rảnh thì tự liếm lông/meo/vươn vai/chơi len, im rất lâu thì nằm rồi ngủ, cuộn lại thì vươn vai. Một listener scroll + một vòng rAF cho cả nhóm;
 * rAF tự dừng khi đứng yên (chỉ còn một setTimeout tới mốc ngủ kế tiếp).
 * Không hiện khi giảm chuyển động, khi tắt "Hình trang trí"/"Hiệu ứng động", hay thiếu ảnh.
 */
export function PixelCat({ show, rng = Math.random }: { show?: boolean; rng?: () => number }) {
  const appData = useOptionalAppData();
  const enabled = show ?? (appData ? !appData.loading && appData.settings.showDecor !== false && appData.settings.showFx !== false : true);
  // Chọn nhóm mèo đúng một lần cho mỗi lần mở app: cố ý để mảng phụ thuộc rỗng, đổi `rng` về sau không chọn lại.
  const specs = useMemo(() => pickCats(rng, AVAILABLE_CAT_IDS), []);
  // Lớp `reduce-motion` chỉ được Shell gắn sau khi con render xong, nên phải đọc thẳng cài đặt để phản ứng ngay.
  const ok = enabled && appData?.settings.reducedMotion !== true && specs.length > 0 && motionAllowed();
  const rootRef = useRef<HTMLDivElement>(null);
  const [steps, setSteps] = useState<readonly CatStep[]>(() => specs.map(() => ({ state: 'idle', since: 0 })));

  useEffect(() => {
    if (!ok) return;
    const root = rootRef.current;
    let cur: readonly CatStep[] = specs.map(() => ({ state: 'idle' as const, since: performance.now() }));
    setSteps(cur);
    let lastY = window.scrollY;
    let lastT = performance.now();
    let lastActive = lastT;
    let v = 0;
    let peak = 0;
    let movingSince: number | null = null;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };
    const start = () => {
      // Dọn timer đang chờ để không rò handle khi start() được gọi lại.
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      if (raf || document.hidden) return;
      lastT = performance.now() - 16;
      raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      timer = undefined;
      start();
    };
    const frame = (now: number) => {
      raf = 0;
      if (document.hidden) return;
      const dt = Math.max(1, now - lastT);
      const y = window.scrollY;
      const dy = Math.abs(y - lastY);
      v = v * 0.8 + ((dy / dt) * 1000) * 0.2;
      if (dy > 0) {
        lastActive = now;
        // quay từng nấc 45° cho đúng chất pixel
        root?.style.setProperty('--roll', String((Math.floor(y / 20) % 8) * 45));
      }
      lastY = y;
      lastT = now;
      const moving = v >= RUN_VELOCITY;
      if (moving) {
        if (movingSince === null) movingSince = now;
        peak = Math.max(peak, v);
      }
      const movingForMs = movingSince === null ? 0 : now - movingSince;
      const idleMs = now - lastActive;
      const next = cur.map((c, i) =>
        catStateNext(c, {
          now,
          moving,
          movingForMs,
          peak,
          idleMs,
          delayMs: specs[i]!.delayMs,
          sleepAfterMs: specs[i]!.sleepAfterMs,
          lead: i === 0,
          actAfterMs: specs[i]!.actAfterMs,
          roll: rng(),
        }),
      );
      if (next.some((n, i) => n !== cur[i])) {
        cur = next;
        setSteps(next);
      }
      if (!moving) {
        movingSince = null;
        peak = 0;
      }
      if (moving || v >= 1 || cur.some((c) => TRANSIENT.has(c.state))) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const ms = nextWakeMs(cur, specs, idleMs, now);
      if (ms !== null) timer = setTimeout(kick, ms + 16);
    };
    const onScroll = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      start();
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    // Không cuộn bao giờ thì vẫn tự chơi, rồi nằm xuống và ngủ.
    // Tab đang ẩn thì chưa đặt timer: visibilitychange → start() sẽ lo.
    if (!document.hidden) timer = setTimeout(kick, (nextWakeMs(cur, specs, 0, performance.now()) ?? 0) + 16);
    return () => {
      stop();
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ok, specs]);

  if (!ok) return null;
  return (
    <div ref={rootRef} aria-hidden="true" className="pcat-row pointer-events-none" data-play={steps.some((c) => c.state === 'play') ? '1' : undefined}>
      <YarnBall bounce={steps[0]?.state === 'pounce'} />
      {steps.map((c, i) => {
        const view = VIEW[c.state];
        const frames = SHEET_FRAMES[view.sheet];
        const spec = specs[i]!;
        const anim = frames === 1 ? 'pcat-still' : view.loop ? 'pcat-loop' : 'pcat-once';
        const style = {
          backgroundImage: `url("${catSheetUrl(spec.id, view.sheet)}")`,
          '--frames': frames,
          // lặp: đi qua đủ N khung; chạy một lần: dừng ở khung cuối nên chỉ nhảy N-1 bước
          '--steps': view.loop ? frames : frames - 1,
          '--span': view.loop ? frames : frames - 1,
          '--ms': `${view.ms}ms`,
          '--oy': `${spec.offsetY}px`,
        } as CSSProperties;
        return (
          <div
            key={`${i}-${c.state}`}
            data-state={c.state}
            className={`pcat ${anim}${c.state === 'sleep' ? ' pcat-breathe' : ''}${i === 2 ? ' pcat-third' : ''}`}
            style={style}
          />
        );
      })}
    </div>
  );
}
