import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { motionAllowed } from './motion';
import { AVAILABLE_CAT_IDS } from './pixelCatAssets';
import { clampGroup, initialGroup, kickBall, nextDueMs, pickCats, stepGroup, type Area, type Group } from './pixelCatPlan';
import { moving, spriteView } from './pixelCatView';
import { tapReact } from './tapReact';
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

  /** Đặt lại hẹn giờ của vòng lặp ngay (sau khi click đổi trạng thái từ ngoài vòng lặp). */
  const rescheduleRef = useRef<(() => void) | null>(null);

  /** Đang kéo một con mèo hoặc cuộn len; chỉ `active` sau khi con trỏ đi quá ngưỡng nhỏ để cú click thường vẫn hoạt động. */
  const dragRef = useRef<{
    kind: 'cat' | 'ball'; idx: number; sx: number; sy: number; ox: number; oy: number;
    active: boolean; el: HTMLElement; pid: number;
  } | null>(null);
  /** Vừa kéo xong: bỏ qua cú click sinh ra khi nhả chuột (không để mèo kêu / cuộn len bị đá sau khi thả). */
  const suppressClick = useRef(false);

  useEffect(() => {
    if (!ok) return;
    let area = measureArea(layerRef.current);
    const init = initialGroup(specs, performance.now(), rng, area);
    groupRef.current = init;
    setGroup(init);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
    // Luôn đọc/ghi `groupRef`: click (meow, đá cuộn len) cũng ghi vào đó, nếu vòng lặp giữ bản riêng thì sẽ ghi đè mất.
    const tick = () => {
      clear();
      if (document.hidden) return;
      // Đang kéo mèo/cuộn len thì đứng yên, kiểm tra lại sau
      if (dragRef.current?.active) { timer = setTimeout(tick, 150); return; }
      const now = performance.now();
      const cur = groupRef.current;
      const next = stepGroup(clampGroup(cur, area), specs, now, rng, area);
      if (next !== cur) { groupRef.current = next; setGroup(next); }
      timer = setTimeout(tick, Math.max(16, nextDueMs(groupRef.current, specs, now) + 16));
    };
    rescheduleRef.current = tick;
    const onVisibility = () => { if (document.hidden) clear(); else tick(); };
    const onResize = () => {
      area = measureArea(layerRef.current);
      const clamped = clampGroup(groupRef.current, area);
      if (clamped !== groupRef.current) { groupRef.current = clamped; setGroup(clamped); }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize);
    if (!document.hidden) timer = setTimeout(tick, Math.max(16, nextDueMs(init, specs, performance.now()) + 16));
    return () => {
      clear();
      rescheduleRef.current = null;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
  }, [ok, specs]);

  // Click mèo → mèo kêu ngay tại chỗ đang đứng
  const handleCatClick = useCallback((idx: number, e: React.MouseEvent<HTMLElement>) => {
    if (!interactive || suppressClick.current) return;
    onCatClick?.(idx);
    const cur = groupRef.current;
    const c = cur.cats[idx];
    if (!c) return;
    // Đang chạy thì x,y của bước là ĐIỂM ĐẾN; lấy vị trí thật trên màn hình để mèo không "nhảy cóc" tới đích.
    let { x, y } = c;
    const layer = layerRef.current?.getBoundingClientRect();
    const pos = (e.currentTarget as HTMLElement).closest('.pcat-pos')?.getBoundingClientRect();
    if (layer && pos) { x = pos.left - layer.left; y = pos.top - layer.top; }
    const next: typeof c = { state: 'meow', since: performance.now(), x, y, face: c.face };
    groupRef.current = { ...cur, cats: cur.cats.map((cat, i) => (i === idx ? next : cat)) };
    setGroup(groupRef.current);
    tapReact(e.clientX, e.clientY, rng, ['😺', '😸', '🐾', '💖', '🎵']);
    rescheduleRef.current?.();
  }, [interactive, onCatClick, rng]);

  // Click cuộn len → đá tới điểm ngẫu nhiên (dùng đúng công thức của cả nhóm)
  const handleBallClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    if (!interactive || suppressClick.current) return;
    onBallClick?.();
    const cur = groupRef.current;
    groupRef.current = { ...cur, ball: kickBall(cur.ball, performance.now(), rng, measureArea(layerRef.current)) };
    setGroup(groupRef.current);
    tapReact(e.clientX, e.clientY, rng, ['🧶', '✨', '💫']);
    rescheduleRef.current?.();
  }, [interactive, onBallClick, rng]);

  // Kéo thả mèo / cuộn len: bấm xuống chỉ ghi nhớ điểm đầu; đi quá 5 px mới thật sự kéo.
  const startDrag = useCallback((kind: 'cat' | 'ball', idx: number, e: React.PointerEvent<HTMLElement>) => {
    if (!interactive || e.button > 0) return;
    const box = kind === 'cat' ? e.currentTarget.closest('.pcat-pos') : e.currentTarget;
    const r = (box ?? e.currentTarget).getBoundingClientRect();
    dragRef.current = {
      kind, idx, sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top,
      active: false, el: e.currentTarget, pid: e.pointerId,
    };
  }, [interactive]);

  const moveDrag = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pid) return;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
      d.active = true;
      // từ đây mọi sự kiện đi thẳng vào phần tử đang kéo, kể cả khi con trỏ rời khỏi thân mèo
      try { d.el.setPointerCapture(e.pointerId); } catch { /* con trỏ đã hết hiệu lực */ }
    }
    const layer = layerRef.current?.getBoundingClientRect();
    if (!layer) return;
    const area = measureArea(layerRef.current);
    const x = Math.min(area.maxX, Math.max(0, e.clientX - layer.left - d.ox));
    const y = Math.min(area.maxY, Math.max(0, e.clientY - layer.top - d.oy));
    const cur = groupRef.current;
    if (d.kind === 'cat') {
      const c = cur.cats[d.idx];
      if (!c) return;
      const step: typeof c = { state: 'idle', since: performance.now(), x, y, face: x > c.x ? 1 : x < c.x ? -1 : c.face };
      groupRef.current = { ...cur, cats: cur.cats.map((cat, i) => (i === d.idx ? step : cat)) };
    } else {
      // dur 0 = đặt ngay tại con trỏ, không trượt; các mèo đuổi theo chỗ mới khi rảnh
      groupRef.current = { ...cur, ball: { ...cur.ball, x, y, since: performance.now(), dur: 0 } };
    }
    setGroup(groupRef.current);
  }, []);

  const endDrag = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pid) return;
    dragRef.current = null;
    if (!d.active) return;
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
    rescheduleRef.current?.();
  }, []);

  if (!ok) return null;
  const { ball } = group;
  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className={interactive ? 'pcat-layer' : 'pcat-layer pointer-events-none'}
      data-interactive={interactive ? '1' : '0'}
    >
      {/* Cuộn len */}
      <div
        className="pcat-ball"
        data-kick={ball.kick}
        data-moving={ball.dur > 0 ? '1' : '0'}
        style={{
          transform: `translate(${ball.x}px, ${ball.y}px)`,
          transitionDuration: `${ball.dur}ms`,
          // lớp phủ không bắt chuột; chỉ cuộn len và thân mèo (`.pcat-hit`) nhận click, nên không chắn nút phía sau
          pointerEvents: interactive ? 'auto' : undefined,
          cursor: interactive ? 'grab' : undefined,
          touchAction: interactive ? 'none' : undefined,
        } as CSSProperties}
        onClick={interactive ? handleBallClick : undefined}
        onPointerDown={interactive ? (e) => startDrag('ball', 0, e) : undefined}
        onPointerMove={interactive ? moveDrag : undefined}
        onPointerUp={interactive ? endDrag : undefined}
        onPointerCancel={interactive ? endDrag : undefined}
        title={interactive ? 'Click để đá cuộn len · kéo để thả chỗ khác' : undefined}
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
                  className={`pcat ${anim}${c.state === 'sleep' ? ' pcat-breathe' : ''}${i === 2 ? ' pcat-third' : ''}`}
                  style={style}
                >
                  {interactive && (
                    <span
                      className="pcat-hit"
                      onClick={(e) => handleCatClick(i, e)}
                      onPointerDown={(e) => startDrag('cat', i, e)}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      title="Click để mèo kêu · kéo để di chuyển"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
