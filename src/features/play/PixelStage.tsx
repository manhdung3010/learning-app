import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { cx } from '../../ui/cx';
import {
  ACT_AFTER_MAX_MS, ACT_AFTER_MIN_MS, NAP_BASE_MS, NAP_STEP_MS, SPEED_MAX, SPEED_MIN,
  clampGroup, initialGroup, kickBall, nextDueMs, stepGroup,
  type Area, type CatSpec, type CatStep, type Group,
} from '../../ui/pixelCatPlan';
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
  by: number;          // khoảng cách đáy so với đáy sân (%), 3 = đứng trên sàn
  dragging: boolean;   // đang bị kéo: tắt transition để bám theo con trỏ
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
  /** Mèo pixel do người chơi thêm vào sân (mỗi phần tử là một con) */
  stageCats?: StageCatSpec[];
}

export interface StageCharSpec {
  uid: string;
  kind: CharKind;
  src?: string; // nếu không có thì random trong kind
}

export interface StageCatSpec {
  uid: string;
  /** Mèo số mấy trong gói (1–6) */
  id: number;
}

// Mặc định ổn định: mảng mới mỗi lần render sẽ làm effect (phụ thuộc vào prop) chạy lại vô hạn.
const NO_CHARS: StageCharSpec[] = [];
const NO_CATS: StageCatSpec[] = [];

/** Cỡ mèo pixel theo bề rộng sân (nhỏ gọn: ~60px trên điện thoại, ~90px trên màn hình lớn). */
const catScaleOf = (w: number) => Math.max(1.2, Math.min(1.8, w / 480));
/** Cỡ vẽ một ô pixel của đồ vật (px), số nguyên để nét pixel sắc. */
const itemScaleOf = (w: number) => Math.max(3, Math.min(5, Math.round(w / 300)));
/** Cạnh cuộn len (px). */
const BALL_PX = 32;

/** Hộp của một đồ vật trong sân (px): (x giữa, y đáy) theo ô logic → góc trên-trái, kẹp để hình luôn nằm trọn trong sân. */
function itemBox(item: PlacedItem, cw: number, ch: number) {
  const def = artOf(item.kind, item.art);
  if (!def) return null;
  const scale = itemScaleOf(cw);
  const wPx = def.w * scale;
  const hPx = def.h * scale;
  const left = Math.min(Math.max(0, cw - wPx), Math.max(0, (item.x / STAGE_W) * cw - wPx / 2));
  const top = Math.min(Math.max(0, ch - hPx), Math.max(0, (item.y / STAGE_H) * ch - hPx));
  return { def, scale, wPx, hPx, left, top };
}

function measureArea(el: HTMLElement | null): Area {
  const w = el?.clientWidth ?? 320;
  const h = el?.clientHeight ?? 200;
  const k = catScaleOf(w);
  return { maxX: Math.max(0, w - 50 * k), maxY: Math.max(0, h - 50 * k + 18 * k) };
}

/** Thông số riêng của một con mèo mới thêm (n = thứ tự con trong sân, để lệch pha giấc ngủ). */
function makeSpec(id: number, n: number, rng: () => number): CatSpec {
  const r = () => Math.min(0.999999, Math.max(0, rng()));
  return {
    id,
    actAfterMs: Math.round(ACT_AFTER_MIN_MS + r() * (ACT_AFTER_MAX_MS - ACT_AFTER_MIN_MS)),
    napMs: NAP_BASE_MS + (n % 3) * NAP_STEP_MS,
    speed: Math.round(SPEED_MIN + r() * (SPEED_MAX - SPEED_MIN)),
  };
}

export function PixelStage({
  state,
  rng = Math.random,
  onKickBall,
  onMeowCat,
  onMoveItem,
  onRemoveItem,
  stageChars = NO_CHARS,
  stageCats = NO_CATS,
}: PixelStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // ── Mèo pixel: danh sách do người chơi thêm, đồng bộ từ prop `stageCats` ──
  const [specs, setSpecs] = useState<CatSpec[]>([]);
  const specByUid = useRef(new Map<string, CatSpec>());
  const catUidsRef = useRef<string[]>([]);
  const groupRef = useRef<Group>({ cats: [], ball: { x: 0, y: 0, since: 0, dur: 0, kick: 0 } });
  const [group, setGroup] = useState<Group>(groupRef.current);
  const ballReady = useRef(false);
  /** Đang kéo một con mèo hoặc nhân vật gif (chỉ `active` sau khi con trỏ đi quá ngưỡng nhỏ để không nuốt cú click). */
  const dragRef = useRef<{ type: 'cat' | 'gif' | 'ball'; key: number | string; sx: number; sy: number; active: boolean } | null>(null);
  /** Đồ vật đang được chọn (hiện nút ✕ để xóa). */
  const [selected, setSelected] = useState<string | null>(null);
  /** Đồ chơi đang lăn (bị đá hoặc bị mèo vồ): thời gian lăn và số lần, để chạy hiệu ứng lăn. */
  const [rolling, setRolling] = useState<Record<string, { dur: number; n: number }>>({});
  /** Cú bấm vào đồ vật có kèm kéo không: nếu có thì không tính là bấm để đá. */
  const movedRef = useRef(false);

  // Thêm/bớt mèo mà KHÔNG reset những con đang chạy: giữ nguyên bước của con cũ, chỉ sinh bước mới cho con mới.
  useEffect(() => {
    const now = performance.now();
    const area = measureArea(containerRef.current);
    const old = groupRef.current;
    const oldUids = catUidsRef.current;
    const nextSpecs: CatSpec[] = [];
    const steps: CatStep[] = [];
    stageCats.forEach((sc, n) => {
      const oi = oldUids.indexOf(sc.uid);
      const known = specByUid.current.get(sc.uid);
      if (oi >= 0 && known) {
        nextSpecs.push(known);
        steps.push(old.cats[oi]!);
        return;
      }
      const spec = makeSpec(sc.id, n, rng);
      specByUid.current.set(sc.uid, spec);
      nextSpecs.push(spec);
      steps.push(initialGroup([spec], now, rng, area).cats[0]!);
    });
    const live = new Set(stageCats.map((c) => c.uid));
    for (const uid of [...specByUid.current.keys()]) if (!live.has(uid)) specByUid.current.delete(uid);
    let ball = old.ball;
    if (!ballReady.current) { ball = initialGroup([], now, rng, area).ball; ballReady.current = true; }
    catUidsRef.current = stageCats.map((c) => c.uid);
    const next: Group = { cats: steps, ball };
    groupRef.current = next;
    setSpecs(nextSpecs);
    setGroup(next);
  }, [stageCats]); // eslint-disable-line react-hooks/exhaustive-deps

  // Đồ chơi chơi được như cuộn len: bấm thì lăn đi, mèo đuổi rồi vồ làm nó lăn tiếp.
  const onMoveItemRef = useRef(onMoveItem);
  onMoveItemRef.current = onMoveItem;
  const stateItemsRef = useRef(state.items);
  stateItemsRef.current = state.items;

  /** Lăn đồ chơi tới điểm (bx,by) = góc trên-trái (px) trong `dur` ms; vị trí mới được lưu như khi kéo thả. */
  const rollToy = useCallback((uid: string, bx: number, by: number, dur: number) => {
    const el = containerRef.current;
    const it = stateItemsRef.current.find((i) => i.uid === uid);
    if (!el || !it) return;
    const cw = el.clientWidth || 320;
    const ch = el.clientHeight || 200;
    const box = itemBox(it, cw, ch);
    if (!box) return;
    const x = Math.min(Math.max(0, cw - box.wPx), Math.max(0, bx));
    const y = Math.min(Math.max(0, ch - box.hPx), Math.max(0, by));
    onMoveItemRef.current?.(uid, ((x + box.wPx / 2) / cw) * STAGE_W, ((y + box.hPx) / ch) * STAGE_H);
    setRolling((r) => ({ ...r, [uid]: { dur, n: (r[uid]?.n ?? 0) + 1 } }));
    setTimeout(() => setRolling((r) => {
      if (!r[uid] || r[uid]!.dur !== dur) return r;
      const { [uid]: _gone, ...rest } = r;
      return rest;
    }), dur + 60);
  }, []);

  /** Đá một đồ chơi tới điểm ngẫu nhiên trong sân (cùng công thức với cuộn len). */
  const kickToy = useCallback((uid: string) => {
    const el = containerRef.current;
    const it = stateItemsRef.current.find((i) => i.uid === uid);
    if (!el || !it || it.kind !== 'toy') return;
    const cw = el.clientWidth || 320;
    const ch = el.clientHeight || 200;
    const box = itemBox(it, cw, ch);
    if (!box) return;
    const kicked = kickBall({ x: box.left, y: box.top, since: 0, dur: 0, kick: 0 }, performance.now(), rng, {
      maxX: Math.max(0, cw - box.wPx),
      maxY: Math.max(0, ch - box.hPx),
    });
    rollToy(uid, kicked.x, kicked.y, kicked.dur);
  }, [rollToy]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Chọn ngẫu nhiên mục tiêu để mèo đuổi lần này: cuộn len (null) hoặc một đồ chơi. Không gọi `rng` khi sân không có đồ chơi. */
  const pickToyTarget = (a: Area): { uid: string; ball: Group['ball'] } | null => {
    const el = containerRef.current;
    if (!el) return null;
    const cw = el.clientWidth || 320;
    const ch = el.clientHeight || 200;
    const toys = stateItemsRef.current
      .filter((i) => i.kind === 'toy')
      .map((it) => ({ it, box: itemBox(it, cw, ch) }))
      .filter((t): t is { it: PlacedItem; box: NonNullable<ReturnType<typeof itemBox>> } => !!t.box);
    if (toys.length === 0) return null;
    const k = Math.min(toys.length, Math.floor(Math.min(0.999999, Math.max(0, rng())) * (toys.length + 1)));
    if (k === toys.length) return null; // lần này đuổi cuộn len
    const t = toys[k]!;
    return { uid: t.it.uid, ball: { x: Math.min(a.maxX, t.box.left), y: Math.min(a.maxY, t.box.top), since: 0, dur: 0, kick: 0 } };
  };

  // Vòng hoạt động của mèo: một setTimeout cho mốc đổi trạng thái kế tiếp
  useEffect(() => {
    if (specs.length === 0) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
    const tick = () => {
      clear();
      if (document.hidden) return;
      // Đang kéo mèo thì đứng yên, kiểm tra lại sau
      if (dragRef.current?.active && dragRef.current.type !== 'gif') { timer = setTimeout(tick, 200); return; }
      const now = performance.now();
      const a = measureArea(containerRef.current);
      const cur = groupRef.current;
      if (cur.cats.length !== specs.length) return; // chưa đồng bộ xong, effect thêm/bớt sẽ chạy lại vòng này
      // Mèo đuổi cuộn len HOẶC một món đồ chơi trên sân: đưa vị trí của "mục tiêu" vào `ball` rồi trả cú đá về đúng chỗ.
      const target = pickToyTarget(a);
      const base: Group = target ? { ...cur, ball: target.ball } : cur;
      const clamped = clampGroup(base, a);
      const stepped = stepGroup(clamped, specs, now, rng, a);
      const next: Group = { cats: stepped.cats, ball: target ? cur.ball : stepped.ball };
      if (target && stepped.ball !== clamped.ball) rollToy(target.uid, stepped.ball.x, stepped.ball.y, stepped.ball.dur);
      if (next.cats !== cur.cats || next.ball !== cur.ball) { groupRef.current = next; setGroup(next); }
      timer = setTimeout(tick, Math.max(16, nextDueMs(groupRef.current, specs, now) + 16));
    };
    const onVis = () => { document.hidden ? clear() : tick(); };
    document.addEventListener('visibilitychange', onVis);
    if (!document.hidden) timer = setTimeout(tick, Math.max(16, nextDueMs(groupRef.current, specs, performance.now()) + 16));
    return () => { clear(); document.removeEventListener('visibilitychange', onVis); };
  }, [specs]); // eslint-disable-line react-hooks/exhaustive-deps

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
      const size = spec.kind === 'cat' ? 38 + rng() * 18 : 44 + rng() * 22;
      const speed = 8 + rng() * 10;
      return {
        uid: spec.uid, src, kind: spec.kind, x, y: 100, face: rng() < 0.5 ? 1 : -1,
        size, speed, targetX: 10 + rng() * 80, moving: true, reactionKey: 0, by: 3, dragging: false,
      };
    });
    gifRef.current = next;
    setGifChars([...next]);
  }, [stageChars]);

  // Gif chars movement tick
  useEffect(() => {
    const TICK_MS = 100;
    const moveTick = () => {
      // Luôn hẹn lại: trước đây sân trống thì vòng lặp chết hẳn và nhân vật thêm sau đó đứng im mãi
      gifTimerRef.current = setTimeout(moveTick, TICK_MS);
      if (!gifRef.current.some((c) => c.moving)) return;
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
        ch.uid === uid && !ch.dragging ? { ...ch, moving: true } : ch,
      );
      gifRef.current = resumed;
      setGifChars([...resumed]);
    }, 1500);
  }, []);

  // Kéo thả đồ vật — dùng ref để tránh stale closure khi onMoveItem thay đổi
  const onRemoveItemRef = useRef(onRemoveItem);
  onRemoveItemRef.current = onRemoveItem;
  const onKickBallRef = useRef(onKickBall);
  onKickBallRef.current = onKickBall;
  const onMeowCatRef = useRef(onMeowCat);
  onMeowCatRef.current = onMeowCat;

  const dragging = useRef<{ uid: string; ox: number; oy: number; sx: number; sy: number } | null>(null);
  const toLogical = (e: { clientX: number; clientY: number }) => {
    const rect = containerRef.current!.getBoundingClientRect();
    return {
      lx: ((e.clientX - rect.left) / rect.width) * STAGE_W,
      ly: ((e.clientY - rect.top) / rect.height) * STAGE_H,
    };
  };
  const onItemPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>, uid: string) => {
    if (!containerRef.current) return;
    e.preventDefault();
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    // Nhớ độ lệch giữa chỗ nắm và neo của vật để vật không giật nhảy tới con trỏ
    const it = stateItemsRef.current.find((i) => i.uid === uid);
    const { lx, ly } = toLogical(e);
    dragging.current = { uid, ox: it ? it.x - lx : 0, oy: it ? it.y - ly : 0, sx: e.clientX, sy: e.clientY };
    movedRef.current = false;
    // Đang lăn mà bị nắm thì thôi lăn: vật bám theo con trỏ ngay
    setRolling((r) => {
      if (!r[uid]) return r;
      const { [uid]: _gone, ...rest } = r;
      return rest;
    });
  }, []);

  /** Bấm xuống mèo/nhân vật: chưa kéo (để cú click vẫn hoạt động), chỉ nhớ điểm bắt đầu. */
  const onActorPointerDown = useCallback((e: React.PointerEvent, type: 'cat' | 'gif' | 'ball', key: number | string) => {
    dragRef.current = { type, key, sx: e.clientX, sy: e.clientY, active: false };
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    if (dragging.current) {
      if (Math.hypot(e.clientX - dragging.current.sx, e.clientY - dragging.current.sy) > 4) movedRef.current = true;
      const { lx, ly } = toLogical(e);
      onMoveItemRef.current?.(dragging.current.uid, lx + dragging.current.ox, ly + dragging.current.oy);
      return;
    }
    const d = dragRef.current;
    if (!d) return;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
      d.active = true;
      try { el.setPointerCapture(e.pointerId); } catch { /* con trỏ đã hết hiệu lực: vẫn kéo được khi còn trong sân */ } // từ đây các sự kiện đi thẳng vào sân, cú click sau khi kéo không bị tính
      if (d.type === 'gif') {
        const uid = d.key as string;
        gifRef.current = gifRef.current.map((c) => (c.uid === uid ? { ...c, moving: false, dragging: true } : c));
      }
    }
    const rect = el.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (d.type === 'cat') {
      const i = d.key as number;
      const cur = groupRef.current;
      const c = cur.cats[i];
      if (!c) return;
      const a = measureArea(el);
      const fw = 50 * catScaleOf(rect.width);
      const x = Math.min(a.maxX, Math.max(0, px - fw / 2));
      const y = Math.min(a.maxY, Math.max(0, py - fw / 2));
      const step: CatStep = { state: 'idle', since: performance.now(), x, y, face: x > c.x ? 1 : x < c.x ? -1 : c.face };
      const next: Group = { ...cur, cats: cur.cats.map((s, j) => (j === i ? step : s)) };
      groupRef.current = next;
      setGroup(next);
    } else if (d.type === 'ball') {
      const cur = groupRef.current;
      const x = Math.min(Math.max(0, rect.width - BALL_PX), Math.max(0, px - BALL_PX / 2));
      const y = Math.min(Math.max(0, rect.height - BALL_PX), Math.max(0, py - BALL_PX / 2));
      // Đặt cuộn len ngay tại con trỏ (dur 0 = không trượt); các mèo sẽ đuổi theo chỗ mới khi chúng rảnh
      const next: Group = { ...cur, ball: { ...cur.ball, x, y, since: performance.now(), dur: 0 } };
      groupRef.current = next;
      setGroup(next);
    } else {
      const uid = d.key as string;
      const x = Math.min(95, Math.max(2, (px / rect.width) * 100));
      const by = Math.min(88, Math.max(3, ((rect.height - py) / rect.height) * 100 - 6));
      gifRef.current = gifRef.current.map((c) => (c.uid === uid ? { ...c, x, targetX: x, by } : c));
      setGifChars([...gifRef.current]);
    }
  }, []);

  const onPointerUp = useCallback(() => {
    dragging.current = null;
    const d = dragRef.current;
    dragRef.current = null;
    if (!d?.active) return;
    if (d.type === 'cat') {
      // Thả xuống: bắt đầu tính giờ rảnh từ lúc này
      const cur = groupRef.current;
      const i = d.key as number;
      if (!cur.cats[i]) return;
      const next: Group = { ...cur, cats: cur.cats.map((s, j) => (j === i ? { ...s, since: performance.now() } : s)) };
      groupRef.current = next;
      setGroup(next);
    } else if (d.type === 'gif') {
      // Thả xuống: nhân vật ở lại đúng chỗ thả (độ cao `by` giữ nguyên) rồi đi tiếp theo chiều ngang
      const uid = d.key as string;
      gifRef.current = gifRef.current.map((c) => (c.uid === uid ? { ...c, dragging: false, moving: true } : c));
      setGifChars([...gifRef.current]);
    }
  }, []);

  // Click bóng → đá
  const handleBallClick = useCallback(() => {
    const cur = groupRef.current;
    const a = measureArea(containerRef.current);
    const next: Group = { ...cur, ball: kickBall(cur.ball, performance.now(), rng, a) };
    groupRef.current = next;
    setGroup(next);
    onKickBallRef.current?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { ball } = group;
  const el = containerRef.current;
  const cw = el?.clientWidth ?? 320;
  const ch = el?.clientHeight ?? 200;
  const itemScale = itemScaleOf(cw);
  const catScale = catScaleOf(cw);

  const ballPx = ball.x;
  const ballPy = ball.y;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden"
      style={{
        touchAction: 'none',
        userSelect: 'none',
        // nền: bầu trời nhạt dần xuống mặt đất
        background: 'linear-gradient(to bottom, transparent 55%, rgb(var(--shadow-rgb) / 0.06) 100%)',
      }}
      onPointerDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      {/* Mặt đất */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0"
        style={{
          height: '14%',
          background: 'linear-gradient(to bottom, color-mix(in srgb, var(--primary) 10%, transparent), color-mix(in srgb, var(--primary) 4%, transparent))',
          borderTop: '3px dashed color-mix(in srgb, var(--primary) 28%, transparent)',
        }}
      />

      {/* Đồ vật đặt sẵn */}
      {state.items.map((item: PlacedItem) => {
        const box = itemBox(item, cw, ch);
        if (!box) return null;
        const { def, left, top } = box;
        const isToy = item.kind === 'toy';
        const roll = rolling[item.uid];
        const isSel = selected === item.uid;
        return (
          <div
            key={item.uid}
            className="play-item"
            data-selected={isSel ? '1' : '0'}
            data-toy={isToy ? '1' : undefined}
            style={{
              position: 'absolute', left, top, cursor: 'grab', touchAction: 'none', zIndex: isSel ? 8 : 3,
              // đang lăn thì trượt tới chỗ mới cùng đường cong với cuộn len
              ...(roll ? { transition: `left ${roll.dur}ms cubic-bezier(.2,.7,.3,1), top ${roll.dur}ms cubic-bezier(.2,.7,.3,1)` } : {}),
            }}
            onPointerDown={(e) => { setSelected(item.uid); onItemPointerDown(e, item.uid); }}
            onClick={isToy ? () => { if (!movedRef.current) kickToy(item.uid); } : undefined}
            onDoubleClick={() => onRemoveItemRef.current?.(item.uid)}
            title={isToy ? `${def.name} — bấm để đá · kéo để di chuyển` : `${def.name} — kéo để di chuyển`}
          >
            <div key={roll?.n ?? 0} style={roll ? { animation: `toy-roll ${roll.dur}ms ease-out` } : undefined}>
              <PixelArt def={def} scale={itemScale} />
            </div>
            {isSel && (
              <button
                type="button"
                aria-label={`Xóa ${def.name}`}
                className="play-item-del"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); setSelected(null); onRemoveItemRef.current?.(item.uid); }}
              >
                ✕
              </button>
            )}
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
              bottom: `${c.by}%`,
              transform: `scaleX(${c.face})`,
              transformOrigin: 'center bottom',
              zIndex: c.dragging ? 30 : 6,
              cursor: c.dragging ? 'grabbing' : 'grab',
              touchAction: 'none',
              transition: c.dragging ? 'none' : 'left 0.1s linear, bottom 0.35s ease-in',
            }}
            onPointerDown={(e) => onActorPointerDown(e, 'gif', c.uid)}
            onDragStart={(e) => e.preventDefault()}
            onClick={() => handleGifClick(c.uid)}
            title="Click để tương tác · kéo để di chuyển"
          >
            <img
              key={c.reactionKey}
              src={c.src}
              alt=""
              draggable={false}
              style={{
                userSelect: 'none',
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
          // `.pcat` cỡ theo --fw, vốn chỉ khai báo trong lớp phủ toàn màn hình; ở sân chơi phải tự đặt,
          // nếu không mèo có kích thước 0×0 và vô hình.
          '--k': catScale,
          '--fw': `${50 * catScale}px`,
        } as CSSProperties;
        return (
          <div key={i} className="pcat-pos" style={posStyle}>
            <div className="pcat-flip" style={{ '--face': c.face } as CSSProperties}>
              <div className={run ? 'pcat-hop' : undefined}>
                <div
                  key={`${i}-${c.state}`}
                  data-state={c.state}
                  className={cx(`pcat ${anim}`, c.state === 'sleep' ? 'pcat-breathe' : '', 'cursor-grab')}
                  style={{ ...style, touchAction: 'none' }}
                  onPointerDown={(e) => onActorPointerDown(e, 'cat', i)}
                  onClick={() => onMeowCatRef.current?.(i)}
                  title="Click để mèo kêu · kéo để di chuyển"
                />
              </div>
            </div>
          </div>
        );
      })}

      {/* Cuộn len (chỉ có khi sân có mèo) */}
      {group.cats.length > 0 && <div
        style={{
          position: 'absolute',
          left: ballPx,
          top: ballPy,
          transition: ball.dur > 0 ? `left ${ball.dur}ms cubic-bezier(.2,.7,.3,1), top ${ball.dur}ms cubic-bezier(.2,.7,.3,1)` : 'none',
          zIndex: 5,
          width: BALL_PX,
          height: BALL_PX,
          cursor: 'grab',
          touchAction: 'none',
        }}
        onPointerDown={(e) => onActorPointerDown(e, 'ball', 'ball')}
        onClick={handleBallClick}
        title="Click để đá cuộn len · kéo để thả chỗ khác"
      >
        <YarnBall key={ball.kick} moving={ball.kick > 0} travelMs={ball.dur} />
      </div>}
    </div>
  );
}
