import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { cx } from '../../ui/cx';
import { AVAILABLE_CAT_IDS } from '../../ui/pixelCatAssets';
import { clampGroup, initialGroup, nextDueMs, pickCats, stepGroup, type Area, type Group } from '../../ui/pixelCatPlan';
import { moving, spriteView } from '../../ui/pixelCatView';
import { YarnBall } from '../../ui/YarnBall';
import { PALETTE, artOf } from './playData';
import { STAGE_W, STAGE_H, type PlacedItem, type PlayState } from './playState';

// ── Pixel art renderer ───────────────────────────────────────────────────────

function pixelColor(char: string, def: { palette?: Record<string, string> }): string {
  const p = { ...PALETTE, ...(def.palette ?? {}) };
  return p[char] ?? 'transparent';
}

interface ArtDef { rows: readonly string[]; w: number; h: number; palette?: Record<string, string>; name?: string }

function PixelArt({ def, scale = 1 }: { def: ArtDef; scale?: number }) {
  return (
    <svg
      width={def.w * scale}
      height={def.h * scale}
      viewBox={`0 0 ${def.w} ${def.h}`}
      style={{ imageRendering: 'pixelated', display: 'block' }}
      aria-hidden="true"
    >
      {def.rows.map((row, y) =>
        [...row].map((ch, x) => {
          if (ch === '.') return null;
          return <rect key={`${y}-${x}`} x={x} y={y} width={1} height={1} fill={pixelColor(ch, def)} />;
        }),
      )}
    </svg>
  );
}

// ── Gif characters running on stage ─────────────────────────────────────────

/** Danh sách nhân vật gif dùng trong stage — load từ Vite glob */
const GIF_POOL = import.meta.glob<string>(
  [
    '/assets/decor/*.{gif,png,webp}',
    '/assets/cat/greet/*.{gif,png,webp}',
  ],
  { eager: true, import: 'default' },
);
const ALL_GIFS: string[] = [...new Set(Object.values(GIF_POOL))].sort();

/** Phân loại nhân vật theo tên file */
function classifyGif(src: string): 'shin' | 'cat' | 'nene' | 'shiro' | 'kamen' | 'other' {
  const name = src.split('/').pop() ?? '';
  if (name.includes('shin')) return 'shin';
  if (name.includes('cat')) return 'cat';
  if (name.includes('nene')) return 'nene';
  if (name.includes('shiro')) return 'shiro';
  if (name.includes('kamen')) return 'kamen';
  return 'other';
}

export const GIF_CHARS = {
  shin: ALL_GIFS.filter((s) => classifyGif(s) === 'shin'),
  cat: ALL_GIFS.filter((s) => classifyGif(s) === 'cat'),
  nene: ALL_GIFS.filter((s) => classifyGif(s) === 'nene'),
  shiro: ALL_GIFS.filter((s) => classifyGif(s) === 'shiro'),
  kamen: ALL_GIFS.filter((s) => classifyGif(s) === 'kamen'),
  other: ALL_GIFS.filter((s) => classifyGif(s) === 'other'),
};

export type CharKind = keyof typeof GIF_CHARS;

/** Nhân vật gif chạy nhảy trên sân */
interface StageChar {
  uid: string;
  src: string;
  kind: CharKind;
  x: number;         // 0..100 % của stage width
  y: number;         // 0..100 % (đáy char)
  face: 1 | -1;
  size: number;      // px chiều cao hiển thị
  speed: number;     // px/s (theo % width)
  targetX: number;
  moving: boolean;
  reactionKey: number; // tăng khi click để trigger animation
}

function pickRandom<T>(arr: T[], rng: () => number): T | undefined {
  if (arr.length === 0) return undefined;
  return arr[Math.floor(rng() * arr.length)];
}

// ── Stage ────────────────────────────────────────────────────────────────────

interface PixelStageProps {
  state: PlayState;
  rng?: () => number;
  onKickBall?: () => void;
  onMeowCat?: (idx: number) => void;
  onMoveItem?: (uid: string, x: number, y: number) => void;
  onRemoveItem?: (uid: string) => void;
  /** Nhân vật gif được chọn để hiển thị trên sân (uid → {kind, src}) */
  stageChars?: StageCharSpec[];
  /** ID mèo đã chọn — đảm bảo mèo này luôn xuất hiện trong nhóm */
  catId?: number;
}

export interface StageCharSpec {
  uid: string;
  kind: CharKind;
  src?: string; // nếu không có thì random trong kind
}

function measureArea(el: HTMLElement | null): Area {
  const w = el?.clientWidth ?? 320;
  const h = el?.clientHeight ?? 200;
  const k = 2; // scale mèo pixel trong stage nhỏ hơn
  return { maxX: Math.max(0, w - 50 * k), maxY: Math.max(0, h - 50 * k + 18 * k) };
}

export function PixelStage({
  state,
  rng = Math.random,
  onKickBall,
  onMeowCat,
  onMoveItem,
  onRemoveItem,
  stageChars = [],
  catId,
}: PixelStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Đảm bảo catId đã chọn luôn có trong nhóm mèo; rebuild khi catId thay đổi
  const catIdList = useMemo<readonly number[]>(() => {
    if (catId === undefined) return AVAILABLE_CAT_IDS;
    const rest = AVAILABLE_CAT_IDS.filter((id) => id !== catId);
    return [catId, ...rest];
  }, [catId]);

  const specs = useMemo(() => pickCats(rng, catIdList), [catIdList]); // eslint-disable-line react-hooks/exhaustive-deps
  const groupRef = useRef<Group>({
    cats: specs.map(() => ({ state: 'idle' as const, since: 0, x: 0, y: 0, face: 1 as const })),
    ball: { x: 0, y: 0, since: 0, dur: 0, kick: 0 },
  });
  const [group, setGroup] = useState<Group>(groupRef.current);

  // Mèo pixel animation loop
  useEffect(() => {
    const area = measureArea(containerRef.current);
    const init = initialGroup(specs, performance.now(), rng, area);
    groupRef.current = init;
    setGroup(init);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
    const tick = () => {
      clear();
      if (document.hidden) return;
      const now = performance.now();
      const a = measureArea(containerRef.current);
      const next = stepGroup(clampGroup(groupRef.current, a), specs, now, rng, a);
      if (next !== groupRef.current) { groupRef.current = next; setGroup(next); }
      timer = setTimeout(tick, Math.max(16, nextDueMs(groupRef.current, specs, now) + 16));
    };
    const onVis = () => { document.hidden ? clear() : tick(); };
    document.addEventListener('visibilitychange', onVis);
    if (!document.hidden) timer = setTimeout(tick, Math.max(16, nextDueMs(init, specs, performance.now()) + 16));
    return () => { clear(); document.removeEventListener('visibilitychange', onVis); };
  }, [specs]);

  // Gif chars state — sync với stageChars prop
  const [gifChars, setGifChars] = useState<StageChar[]>([]);
  const gifRef = useRef<StageChar[]>([]);
  const gifTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    // Build/update từ stageChars prop
    const next: StageChar[] = stageChars.map((spec) => {
      const existing = gifRef.current.find((c) => c.uid === spec.uid);
      if (existing) return existing;
      const pool = GIF_CHARS[spec.kind];
      const src = spec.src ?? pickRandom(pool, rng) ?? pool[0] ?? '';
      const x = 10 + rng() * 80;
      const size = spec.kind === 'cat' ? 48 + rng() * 32 : 56 + rng() * 32;
      const speed = 8 + rng() * 10;
      return {
        uid: spec.uid, src, kind: spec.kind, x, y: 100, face: rng() < 0.5 ? 1 : -1,
        size, speed, targetX: 10 + rng() * 80, moving: true, reactionKey: 0,
      };
    });
    gifRef.current = next;
    setGifChars([...next]);
  }, [stageChars]);

  // Gif chars movement tick
  useEffect(() => {
    const TICK_MS = 100;
    const moveTick = () => {
      if (gifRef.current.length === 0) return;
      const updated = gifRef.current.map((c) => {
        if (!c.moving) return c;
        const dx = c.targetX - c.x;
        const step = (c.speed * TICK_MS) / 1000;
        if (Math.abs(dx) < step + 0.5) {
          // Arrived — pick new target
          const newTarget = 10 + rng() * 80;
          return { ...c, x: c.targetX, face: newTarget > c.x ? 1 : -1 as 1 | -1, targetX: newTarget };
        }
        return { ...c, x: c.x + (dx > 0 ? step : -step), face: dx > 0 ? 1 : -1 as 1 | -1 };
      });
      gifRef.current = updated;
      setGifChars([...updated]);
      gifTimerRef.current = setTimeout(moveTick, TICK_MS);
    };
    gifTimerRef.current = setTimeout(moveTick, TICK_MS);
    return () => { if (gifTimerRef.current !== undefined) clearTimeout(gifTimerRef.current); };
  }, []);

  // Reaction emoji nổi khi click nhân vật gif
  const [reactions, setReactions] = useState<{ id: number; uid: string; emoji: string; x: number; y: number }[]>([]);
  const reactionIdRef = useRef(0);

  const REACTION_EMOJIS: Record<CharKind, string[]> = {
    shin:  ['😆','🎉','💥','✨','🌟','😝','👊'],
    nene:  ['😤','💢','🌸','✨','😡','🎀','💕'],
    shiro: ['🐾','🦴','🐶','✨','❤️','🐕','😄'],
    kamen: ['💥','⚡','🦸','🔥','💪','🌟','⚔️'],
    cat:   ['😺','🐾','✨','💖','😸','🐱','🎵'],
    other: ['✨','💖','🌟','🎉','🎊','💫','🌈'],
  };

  const handleGifClick = useCallback((uid: string) => {
    const c = gifRef.current.find((c) => c.uid === uid);
    if (!c) return;

    // Nổi emoji reaction
    const pool = REACTION_EMOJIS[c.kind];
    const emoji = pool[Math.floor(Math.random() * pool.length)];
    const id = ++reactionIdRef.current;
    setReactions((prev) => [...prev, { id, uid, emoji, x: c.x, y: 85 }]);
    setTimeout(() => setReactions((prev) => prev.filter((r) => r.id !== id)), 1200);

    // Dừng di chuyển tạm
    const updated = gifRef.current.map((ch) =>
      ch.uid === uid ? { ...ch, reactionKey: ch.reactionKey + 1, moving: false } : ch,
    );
    gifRef.current = updated;
    setGifChars([...updated]);
    // Resume sau 1.5s
    setTimeout(() => {
      const resumed = gifRef.current.map((ch) =>
        ch.uid === uid ? { ...ch, moving: true } : ch,
      );
      gifRef.current = resumed;
      setGifChars([...resumed]);
    }, 1500);
  }, []);

  // Kéo thả đồ vật — dùng ref để tránh stale closure khi onMoveItem thay đổi
  const onMoveItemRef = useRef(onMoveItem);
  onMoveItemRef.current = onMoveItem;
  const onRemoveItemRef = useRef(onRemoveItem);
  onRemoveItemRef.current = onRemoveItem;
  const onKickBallRef = useRef(onKickBall);
  onKickBallRef.current = onKickBall;
  const onMeowCatRef = useRef(onMeowCat);
  onMeowCatRef.current = onMeowCat;

  const dragging = useRef<{ uid: string } | null>(null);
  const onItemPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>, uid: string) => {
    e.preventDefault();
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    dragging.current = { uid };
  }, []);
  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const lx = ((e.clientX - rect.left) / rect.width) * STAGE_W;
    const ly = ((e.clientY - rect.top) / rect.height) * STAGE_H;
    onMoveItemRef.current?.(dragging.current.uid, lx, ly);
  }, []);
  const onPointerUp = useCallback(() => { dragging.current = null; }, []);

  // Click bóng → đá
  const handleBallClick = useCallback(() => {
    onKickBallRef.current?.();
  }, []);

  const { ball } = group;
  const el = containerRef.current;
  const cw = el?.clientWidth ?? 320;
  const ch = el?.clientHeight ?? 200;
  const scale = cw / STAGE_W;
  const catScale = Math.max(1.5, Math.min(2.5, cw / 160));

  const ballPx = (ball.x / Math.max(1, cw - 36)) * (cw - 36);
  const ballPy = (ball.y / Math.max(1, ch - 36)) * (ch - 36);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden"
      style={{ touchAction: 'none', userSelect: 'none' }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      {/* Đồ vật đặt sẵn */}
      {state.items.map((item: PlacedItem) => {
        const def = artOf(item.kind, item.art);
        if (!def) return null;
        const left = (item.x / STAGE_W) * cw - (def.w * scale) / 2;
        const top = (item.y / STAGE_H) * ch - def.h * scale;
        return (
          <div
            key={item.uid}
            style={{ position: 'absolute', left, top, cursor: 'grab', touchAction: 'none', zIndex: 3 }}
            onPointerDown={(e) => onItemPointerDown(e, item.uid)}
            onDoubleClick={() => onRemoveItemRef.current?.(item.uid)}
            title={`${def.name} — nhấn đúp để xóa`}
          >
            <PixelArt def={def} scale={Math.max(1, scale)} />
          </div>
        );
      })}

      {/* Nhân vật gif */}
      {gifChars.map((c) => {
        const reacting = c.reactionKey > 0 && !c.moving;
        return (
          <div
            key={c.uid}
            style={{
              position: 'absolute',
              left: `${c.x}%`,
              bottom: '3%',
              transform: `scaleX(${c.face})`,
              transformOrigin: 'center bottom',
              zIndex: 6,
              cursor: 'pointer',
              transition: 'left 0.1s linear',
            }}
            onClick={() => handleGifClick(c.uid)}
            title="Click để tương tác!"
          >
            <img
              key={c.reactionKey}
              src={c.src}
              alt=""
              style={{
                height: c.size,
                width: 'auto',
                display: 'block',
                imageRendering: 'pixelated',
                filter: reacting ? 'drop-shadow(0 0 8px #fbbf24) brightness(1.15)' : undefined,
                transform: reacting ? 'translateY(-6px)' : undefined,
                transition: 'transform 0.15s ease, filter 0.15s ease',
              }}
            />
          </div>
        );
      })}

      {/* Reaction emoji nổi */}
      {reactions.map((r) => (
        <div
          key={r.id}
          style={{
            position: 'absolute',
            left: `${r.x}%`,
            bottom: `${r.y}%`,
            zIndex: 20,
            fontSize: 22,
            lineHeight: 1,
            pointerEvents: 'none',
            animation: 'floatUp 1.2s ease-out forwards',
            transform: 'translateX(-50%)',
          }}
          aria-hidden="true"
        >
          {r.emoji}
        </div>
      ))}

      {/* Mèo pixel */}
      {group.cats.map((c, i) => {
        const spec = specs[i]!;
        const { anim, style } = spriteView(spec.id, c.state);
        const run = moving(c.state);
        const posStyle = {
          transform: `translate(${c.x}px, ${c.y}px)`,
          transitionDuration: run ? `${Math.round(c.dur ?? 0)}ms` : '0ms',
          '--k': catScale,
        } as CSSProperties;
        return (
          <div key={i} className="pcat-pos" style={posStyle}>
            <div className="pcat-flip" style={{ '--face': c.face } as CSSProperties}>
              <div className={run ? 'pcat-hop' : undefined}>
                <div
                  key={`${i}-${c.state}`}
                  data-state={c.state}
                  className={cx(`pcat ${anim}`, c.state === 'sleep' ? 'pcat-breathe' : '', i === 2 ? 'pcat-third' : '', 'cursor-pointer')}
                  style={style}
                  onClick={() => onMeowCatRef.current?.(i)}
                  title="Click mèo để kêu meow!"
                />
              </div>
            </div>
          </div>
        );
      })}

      {/* Cuộn len */}
      <div
        style={{
          position: 'absolute',
          left: ballPx,
          top: ballPy,
          transition: ball.dur > 0 ? `left ${ball.dur}ms cubic-bezier(.2,.7,.3,1), top ${ball.dur}ms cubic-bezier(.2,.7,.3,1)` : 'none',
          zIndex: 5,
          width: 36,
          height: 36,
          cursor: 'pointer',
        }}
        onClick={handleBallClick}
        title="Click để đá bóng!"
      >
        <YarnBall key={ball.kick} moving={ball.kick > 0} travelMs={ball.dur} />
      </div>
    </div>
  );
}
