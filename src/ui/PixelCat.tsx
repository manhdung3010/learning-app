import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { motionAllowed } from './motion';
import { AVAILABLE_CAT_IDS } from './pixelCatAssets';
import { clampGroup, initialGroup, nextDueMs, pickCats, stepGroup, type Area, type Group } from './pixelCatPlan';
import { moving, spriteView } from './pixelCatView';
import { YarnBall } from './YarnBall';

/** Đo vùng chơi từ lớp phủ. */
function measureArea(layer: HTMLElement | null): Area {
  const w = layer?.clientWidth || window.innerWidth;
  const h = layer?.clientHeight || window.innerHeight;
  const k = (layer && parseFloat(getComputedStyle(layer).getPropertyValue('--k'))) || 3;
  return { maxX: Math.max(0, w - 50 * k), maxY: Math.max(0, h - 50 * k + 18 * k) };
}

interface PixelCatProps {
  show?: boolean;
  rng?: () => number;
  /**
   * Nếu true: pointer-events được bật — click mèo thì mèo meow ngay,
   * click bóng thì bóng bị đá. Dùng cho màn chơi hoặc khi muốn tương tác.
   */
  interactive?: boolean;
  /** Callback khi người dùng click một con mèo (chỉ khi interactive=true). */
  onCatClick?: (catIndex: number) => void;
  /** Callback khi người dùng click bóng (chỉ khi interactive=true). */
  onBallClick?: () => void;
}

/**
 * Nhóm 2–3 con mèo pixel chạy nhảy KHẮP màn hình và đuổi một cuộn len.
 * Khi `interactive=true`: pointer-events bật — click mèo → meow ngay, click bóng → đá bóng ngay.
 */
export function PixelCat({ show, rng = Math.random, interactive = false, onCatClick, onBallClick }: PixelCatProps) {
  const appData = useOptionalAppData();
  const enabled = show ?? (appData ? !appData.loading && appData.settings.showDecor !== false && appData.settings.showFx !== false : true);
  const specs = useMemo(() => pickCats(rng, AVAILABLE_CAT_IDS), []);
  const ok = enabled && appData?.settings.reducedMotion !== true && specs.length > 0 && motionAllowed();
  const layerRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<Group>({
    cats: specs.map(() => ({ state: 'idle' as const, since: 0, x: 0, y: 0, face: 1 as const })),
    ball: { x: 0, y: 0, since: 0, dur: 0, kick: 0 },
  });
  const [group, setGroup] = useState<Group>(groupRef.current);

  useEffect(() => {
    if (!ok) return;
    let area = measureArea(layerRef.current);
    let cur = initialGroup(specs, performance.now(), rng, area);
    groupRef.current = cur;
    setGroup(cur);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
    const tick = () => {
      clear();
      if (document.hidden) return;
      const now = performance.now();
      const next = stepGroup(clampGroup(cur, area), specs, now, rng, area);
      if (next !== cur) { cur = next; groupRef.current = cur; setGroup(cur); }
      timer = setTimeout(tick, Math.max(16, nextDueMs(cur, specs, now) + 16));
    };
    const onVisibility = () => { if (document.hidden) clear(); else tick(); };
    const onResize = () => {
      area = measureArea(layerRef.current);
      const clamped = clampGroup(cur, area);
      if (clamped !== cur) { cur = clamped; groupRef.current = cur; setGroup(clamped); }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize);
    if (!document.hidden) timer = setTimeout(tick, Math.max(16, nextDueMs(cur, specs, performance.now()) + 16));
    return () => {
      clear();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
  }, [ok, specs]);

  // Buộc mèo vào trạng thái meow ngay lập tức
  const handleCatClick = useCallback((idx: number) => {
    if (!interactive) return;
    onCatClick?.(idx);
    const cur = groupRef.current;
    const c = cur.cats[idx];
    if (!c) return;
    const now = performance.now();
    const next: typeof c = { ...c, state: 'meow', since: now };
    const cats = cur.cats.map((cat, i) => (i === idx ? next : cat));
    groupRef.current = { ...cur, cats };
    setGroup(groupRef.current);
  }, [interactive, onCatClick]);

  // Buộc bóng bị đá ngay lập tức đến vị trí ngẫu nhiên
  const handleBallClick = useCallback(() => {
    if (!interactive) return;
    onBallClick?.();
    const cur = groupRef.current;
    const area = measureArea(layerRef.current);
    const ball = cur.ball;
    const now = performance.now();
    const x = rng() * Math.max(1, area.maxX);
    const y = rng() * Math.max(1, area.maxY);
    const dur = Math.min(2200, Math.max(900, (Math.hypot(x - ball.x, y - ball.y) / 420) * 1000));
    groupRef.current = { ...cur, ball: { x, y, since: now, dur, kick: ball.kick + 1 } };
    setGroup(groupRef.current);
  }, [interactive, onBallClick, rng]);

  if (!ok) return null;
  const { ball } = group;
  return (
    <div
      ref={layerRef}
      aria-hidden={!interactive}
      className={interactive ? 'pcat-layer' : 'pcat-layer pointer-events-none'}
    >
      {/* Cuộn len */}
      <div
        className="pcat-ball"
        data-kick={ball.kick}
        data-moving={ball.dur > 0 ? '1' : '0'}
        style={{
          transform: `translate(${ball.x}px, ${ball.y}px)`,
          transitionDuration: `${ball.dur}ms`,
          cursor: interactive ? 'pointer' : undefined,
        } as CSSProperties}
        onClick={interactive ? handleBallClick : undefined}
      >
        <YarnBall key={ball.kick} moving={ball.kick > 0} travelMs={ball.dur} />
      </div>
      {group.cats.map((c, i) => {
        const spec = specs[i]!;
        const { anim, style } = spriteView(spec.id, c.state);
        const run = moving(c.state);
        const posStyle = {
          transform: `translate(${c.x}px, ${c.y}px)`,
          transitionDuration: run ? `${Math.round(c.dur ?? 0)}ms` : '0ms',
        } as CSSProperties;
        return (
          <div key={i} className="pcat-pos" style={posStyle}>
            <div className="pcat-flip" style={{ '--face': c.face } as CSSProperties}>
              <div className={run ? 'pcat-hop' : undefined}>
                <div
                  key={`${i}-${c.state}`}
                  data-state={c.state}
                  className={`pcat ${anim}${c.state === 'sleep' ? ' pcat-breathe' : ''}${i === 2 ? ' pcat-third' : ''}${interactive ? ' cursor-pointer' : ''}`}
                  style={style}
                  onClick={interactive ? () => handleCatClick(i) : undefined}
                  title={interactive ? 'Click để mèo kêu!' : undefined}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
