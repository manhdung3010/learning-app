import { AVAILABLE_CAT_IDS } from '../../ui/pixelCatAssets';
import { ACCESSORIES, artOf, type ItemKind } from './playData';

/** Sân chơi có kích thước logic 160×100 "ô pixel"; mọi vị trí là (x giữa, y đáy) theo ô này. */
export const STAGE_W = 160;
export const STAGE_H = 100;
/** Đáy sàn: khối và công trình rơi xuống tới đây (hoặc đậu lên khối khác). */
export const FLOOR = 97;
/** Đồ chơi và mèo đi lại trong dải sàn [WALK_TOP, FLOOR]. */
export const WALK_TOP = 66;
export const MAX_ITEMS = 40;
/** Bước di chuyển khi dùng bàn phím. */
export const KEY_STEP = 4;
export const PLAY_KEY = 'quiz-study-play-v1';

export interface PlacedItem {
  uid: string;
  kind: ItemKind;
  art: string;
  x: number;
  y: number;
}

export interface PlayState {
  catId: number;
  accessory: string | null;
  items: PlacedItem[];
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const isSolid = (k: ItemKind) => k === 'block' || k === 'building';

export function defaultState(): PlayState {
  return { catId: AVAILABLE_CAT_IDS[0] ?? 1, accessory: null, items: [] };
}

/** Kích thước (w,h) của hình đã đặt; hình không còn trong kho thì coi như vô hiệu. */
function sizeOf(it: Pick<PlacedItem, 'kind' | 'art'>): { w: number; h: number } | null {
  const a = artOf(it.kind, it.art);
  return a ? { w: a.w, h: a.h } : null;
}

/** Kẹp vị trí vào sân và gióng lưới (khối/công trình 2 ô, đồ chơi 1 ô). */
export function clampItem(it: PlacedItem): PlacedItem {
  const s = sizeOf(it);
  if (!s) return it;
  const snap = isSolid(it.kind) ? 2 : 1;
  const x = clamp(Math.round(it.x / snap) * snap, Math.ceil(s.w / 2), STAGE_W - Math.ceil(s.w / 2));
  const y = isSolid(it.kind) ? clamp(Math.round(it.y), s.h, FLOOR) : clamp(Math.round(it.y), WALK_TOP, FLOOR);
  return { ...it, x, y };
}

/** Trọng lực: khối/công trình rơi xuống sàn hoặc đậu lên đỉnh khối bên dưới; đồ chơi và nhân vật nằm yên. */
export function settleAll(items: readonly PlacedItem[]): PlacedItem[] {
  const out = new Map<string, PlacedItem>();
  const settled: Array<PlacedItem & { w: number; h: number }> = [];
  const solid = items
    .filter((i) => isSolid(i.kind) && sizeOf(i))
    .sort((a, b) => b.y - a.y || a.uid.localeCompare(b.uid));
  for (const it of solid) {
    const { w, h } = sizeOf(it)!;
    let rest = FLOOR;
    for (const s of settled) {
      const overlap = Math.abs(it.x - s.x) < (w + s.w) / 2;
      if (overlap) rest = Math.min(rest, s.y - s.h);
    }
    const placed = { ...it, y: rest, w, h };
    settled.push(placed);
    out.set(it.uid, { uid: it.uid, kind: it.kind, art: it.art, x: it.x, y: rest });
  }
  return items.map((i) => out.get(i.uid) ?? i);
}

function nextUid(items: readonly PlacedItem[]): string {
  let max = 0;
  for (const i of items) max = Math.max(max, Number(i.uid.slice(1)) || 0);
  return `i${max + 1}`;
}

/** Thêm một hình vào sân (không vượt MAX_ITEMS); `slot` rải các hình mới ra để không chồng đúng một chỗ. */
export function addItem(state: PlayState, kind: ItemKind, art: string): { state: PlayState; uid: string | null } {
  if (state.items.length >= MAX_ITEMS || !artOf(kind, art)) return { state, uid: null };
  const slot = state.items.length;
  const spread = ((slot * 37) % 100) / 100;
  const base: PlacedItem = {
    uid: nextUid(state.items),
    kind,
    art,
    x: 20 + spread * 120,
    y: kind === 'toy' || kind === 'char' ? WALK_TOP + 6 + ((slot * 11) % 22) : 0,
  };
  const items = settleAll([...state.items, clampItem(base)]);
  return { state: { ...state, items }, uid: base.uid };
}

export function moveItem(state: PlayState, uid: string, x: number, y: number): PlayState {
  const items = state.items.map((i) => (i.uid === uid ? clampItem({ ...i, x, y }) : i));
  return { ...state, items: settleAll(items) };
}

export function removeItem(state: PlayState, uid: string): PlayState {
  return { ...state, items: settleAll(state.items.filter((i) => i.uid !== uid)) };
}

export function clearItems(state: PlayState): PlayState {
  return { ...state, items: [] };
}

export function setCat(state: PlayState, catId: number): PlayState {
  return AVAILABLE_CAT_IDS.includes(catId) ? { ...state, catId } : state;
}

/** Bấm lại phụ kiện đang đội thì tháo ra. */
export function toggleAccessory(state: PlayState, id: string | null): PlayState {
  if (id === null || id === state.accessory) return { ...state, accessory: null };
  return ACCESSORIES.some((a) => a.id === id) ? { ...state, accessory: id } : state;
}

/** Đọc dữ liệu thô (localStorage) một cách dè dặt: bỏ mục hỏng, mục không còn trong kho, và vượt giới hạn. */
export function sanitize(raw: unknown): PlayState {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const catId = typeof r.catId === 'number' && AVAILABLE_CAT_IDS.includes(r.catId) ? r.catId : base.catId;
  const accessory = typeof r.accessory === 'string' && ACCESSORIES.some((a) => a.id === r.accessory) ? r.accessory : null;
  const items: PlacedItem[] = [];
  if (Array.isArray(r.items)) {
    for (const v of r.items) {
      if (items.length >= MAX_ITEMS) break;
      if (!v || typeof v !== 'object') continue;
      const o = v as Record<string, unknown>;
      if (o.kind !== 'toy' && o.kind !== 'block' && o.kind !== 'building' && o.kind !== 'char') continue;
      if (typeof o.art !== 'string' || !artOf(o.kind, o.art)) continue;
      if (typeof o.x !== 'number' || typeof o.y !== 'number' || !Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
      items.push(clampItem({ uid: `i${items.length + 1}`, kind: o.kind, art: o.art, x: o.x, y: o.y }));
    }
  }
  return { catId, accessory, items: settleAll(items) };
}

export function loadPlay(): PlayState {
  try {
    const raw = localStorage.getItem(PLAY_KEY);
    return raw ? sanitize(JSON.parse(raw)) : defaultState();
  } catch {
    return defaultState();
  }
}

export function savePlay(state: PlayState): void {
  try {
    localStorage.setItem(PLAY_KEY, JSON.stringify(state));
  } catch {
    // Bỏ qua khi chế độ riêng tư chặn localStorage.
  }
}
