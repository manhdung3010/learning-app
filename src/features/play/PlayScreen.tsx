import { useCallback, useRef, useState, useEffect, type CSSProperties } from 'react';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { hrefFor } from '../../app/route';
import { addItem, clearItems, loadPlay, moveItem, removeItem, savePlay, setCat, toggleAccessory } from './playState';
import type { PlayState } from './playState';
import { TOYS, ACCESSORIES, BLOCKS, BUILDINGS, PALETTE, CAT_NAMES, type ItemKind } from './playData';
import { AVAILABLE_CAT_IDS } from '../../ui/pixelCatAssets';
import { PixelStage, GIF_CHARS, type StageCharSpec, type CharKind } from './PixelStage';

// ── Pixel art thumb ──────────────────────────────────────────────────────────

function pixelColor(char: string, palette?: Record<string, string>): string {
  return { ...PALETTE, ...(palette ?? {}) }[char] ?? 'transparent';
}
interface ArtDef { rows: readonly string[]; w: number; h: number; palette?: Record<string, string>; name: string; id: string }

function PixelThumb({ def, size = 32 }: { def: ArtDef; size?: number }) {
  const scale = Math.min(size / def.w, size / def.h);
  return (
    <svg width={def.w * scale} height={def.h * scale} viewBox={`0 0 ${def.w} ${def.h}`}
      style={{ imageRendering: 'pixelated', display: 'block' }} aria-hidden="true">
      {def.rows.map((row, y) =>
        [...row].map((ch, x) => ch === '.' ? null : (
          <rect key={`${y}-${x}`} x={x} y={y} width={1} height={1} fill={pixelColor(ch, def.palette)} />
        ))
      )}
    </svg>
  );
}

// ── Character catalog ────────────────────────────────────────────────────────

type CharGroup = { kind: CharKind; label: string; emoji: string; srcs: string[] };

const CHAR_GROUPS: CharGroup[] = [
  { kind: 'shin',  label: 'Shin',         emoji: '👦', srcs: GIF_CHARS.shin  },
  { kind: 'cat',   label: 'Mèo gif',      emoji: '🐱', srcs: GIF_CHARS.cat   },
  { kind: 'nene',  label: 'Nene',         emoji: '👧', srcs: GIF_CHARS.nene  },
  { kind: 'shiro', label: 'Shiro',        emoji: '🐶', srcs: GIF_CHARS.shiro },
  { kind: 'kamen', label: 'Action Kamen', emoji: '🦸', srcs: GIF_CHARS.kamen },
  { kind: 'other', label: 'Khác',         emoji: '✨', srcs: GIF_CHARS.other },
].filter((g) => g.srcs.length > 0);

// ── Bottom sheet panel ───────────────────────────────────────────────────────

type PanelTab = 'char' | 'cat' | 'toy' | 'accessory' | 'block' | 'building';

const TABS: { id: PanelTab; emoji: string; label: string }[] = [
  { id: 'char',      emoji: '🧑‍🤝‍🧑', label: 'Nhân vật' },
  { id: 'cat',       emoji: '🐱',    label: 'Chọn mèo' },
  { id: 'toy',       emoji: '🧶',    label: 'Đồ chơi'  },
  { id: 'accessory', emoji: '🎀',    label: 'Phụ kiện' },
  { id: 'block',     emoji: '🧱',    label: 'Khối'     },
  { id: 'building',  emoji: '🏠',    label: 'Công trình'},
];

// ── Main PlayScreen ──────────────────────────────────────────────────────────

let _uid = 0;
function nextUid() { return `c${++_uid}`; }

export function PlayScreen() {
  const [state, setState] = useState<PlayState>(() => loadPlay());
  const [panelOpen, setPanelOpen] = useState(false);
  const [tab, setTab] = useState<PanelTab>('char');
  const [stageChars, setStageChars] = useState<StageCharSpec[]>([]);
  const rng = Math.random;

  const update = useCallback((next: PlayState) => {
    setState(next);
    savePlay(next);
  }, []);

  const addChar = useCallback((kind: CharKind, src?: string) => {
    const uid = nextUid();
    setStageChars((prev) => [...prev, { uid, kind, src }]);
  }, []);

  const removeChar = useCallback((uid: string) => {
    setStageChars((prev) => prev.filter((c) => c.uid !== uid));
  }, []);

  const handleAddItem = useCallback((kind: ItemKind, art: string) => {
    const { state: next } = addItem(state, kind, art);
    update(next);
  }, [state, update]);

  const handleMoveItem = useCallback((uid: string, x: number, y: number) => {
    update(moveItem(state, uid, x, y));
  }, [state, update]);

  const handleRemoveItem = useCallback((uid: string) => {
    update(removeItem(state, uid));
  }, [state, update]);

  // meow: handled inside PixelStage
  const handleMeow = useCallback((_idx: number) => {}, []);

  // Panel tab content
  function renderTabContent() {
    switch (tab) {
      case 'char':
        return (
          <div className="space-y-3">
            {CHAR_GROUPS.map((g) => (
              <div key={g.kind}>
                <p className="mb-1.5 text-[11px] font-extrabold text-ink-soft">
                  {g.emoji} {g.label} ({g.srcs.length} ảnh)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {g.srcs.slice(0, 20).map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => addChar(g.kind, src)}
                      className="clay clay-press overflow-hidden rounded-2xl bg-surface"
                      title={`Thêm ${g.label}`}
                    >
                      <img src={src} alt="" style={{ height: 48, width: 'auto', display: 'block' }} />
                    </button>
                  ))}
                  {/* Button thêm ngẫu nhiên */}
                  <button
                    type="button"
                    onClick={() => addChar(g.kind)}
                    className="clay clay-press flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-2xl bg-primary text-on-primary"
                    title={`Thêm ${g.label} ngẫu nhiên`}
                  >
                    <span className="text-lg leading-none">+</span>
                    <span className="text-[9px] font-extrabold">Rngm</span>
                  </button>
                </div>
              </div>
            ))}
            {stageChars.length > 0 && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-bold text-ink-soft">{stageChars.length} nhân vật trên sân</span>
                <button
                  type="button"
                  onClick={() => setStageChars([])}
                  className="clay clay-press rounded-xl bg-bad-bg px-3 py-1 text-xs font-extrabold text-red"
                >
                  Xóa hết
                </button>
              </div>
            )}
          </div>
        );

      case 'cat':
        return (
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_CAT_IDS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => update(setCat(state, id))}
                className={cx(
                  'clay clay-press flex flex-col items-center gap-1 px-3 py-2 text-xs font-extrabold',
                  state.catId === id ? 'bg-primary text-on-primary' : 'bg-surface',
                )}
              >
                <span className="text-2xl">{['🐱','🐈','😺','🐾','🌟','☁️'][id-1] ?? '🐱'}</span>
                <span>{CAT_NAMES[id] ?? `Mèo ${id}`}</span>
              </button>
            ))}
          </div>
        );

      case 'toy':
        return (
          <div className="flex flex-wrap gap-2">
            {TOYS.map((def) => (
              <button key={def.id} type="button" onClick={() => handleAddItem('toy', def.id)}
                className="clay clay-press flex h-14 w-14 flex-col items-center justify-center gap-1 bg-surface p-1"
                title={`Thêm ${def.name}`}>
                <PixelThumb def={def as unknown as ArtDef} size={28} />
                <span className="text-[9px] font-extrabold text-ink-soft">{def.name}</span>
              </button>
            ))}
          </div>
        );

      case 'accessory':
        return (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => update(toggleAccessory(state, null))}
              className={cx('clay clay-press flex h-14 w-14 flex-col items-center justify-center gap-1 text-xs font-extrabold',
                state.accessory === null ? 'bg-primary text-on-primary' : 'bg-surface')}>
              <span className="text-lg">✕</span>
              <span className="text-[10px]">Tháo</span>
            </button>
            {ACCESSORIES.map((acc) => (
              <button key={acc.id} type="button" onClick={() => update(toggleAccessory(state, acc.id))}
                className={cx('clay clay-press flex h-14 w-14 flex-col items-center justify-center gap-1 p-1 text-xs font-extrabold',
                  state.accessory === acc.id ? 'bg-primary text-on-primary' : 'bg-surface')}>
                <PixelThumb def={acc as unknown as ArtDef} size={28} />
                <span className="text-[10px] leading-none">{acc.name}</span>
              </button>
            ))}
          </div>
        );

      case 'block':
        return (
          <div className="flex flex-wrap gap-2">
            {BLOCKS.map((def) => (
              <button key={def.id} type="button" onClick={() => handleAddItem('block', def.id)}
                className="clay clay-press flex h-14 w-14 flex-col items-center justify-center gap-1 bg-surface p-1"
                title={`Thêm ${def.name}`}>
                <PixelThumb def={def as unknown as ArtDef} size={28} />
                <span className="text-[9px] font-extrabold text-ink-soft">{def.name}</span>
              </button>
            ))}
            {state.items.filter(i => i.kind === 'block').length > 0 && (
              <button type="button" onClick={() => update(clearItems(state))}
                className="clay clay-press flex h-14 items-center gap-1 rounded-2xl bg-bad-bg px-3 text-xs font-extrabold text-red">
                <Icon name="trash" className="size-3.5" />Dọn sân
              </button>
            )}
          </div>
        );

      case 'building':
        return (
          <div className="flex flex-wrap gap-2">
            {BUILDINGS.map((def) => (
              <button key={def.id} type="button" onClick={() => handleAddItem('building', def.id)}
                className="clay clay-press flex h-14 w-14 flex-col items-center justify-center gap-1 bg-surface p-1"
                title={`Thêm ${def.name}`}>
                <PixelThumb def={def as unknown as ArtDef} size={28} />
                <span className="text-[9px] font-extrabold text-ink-soft">{def.name}</span>
              </button>
            ))}
          </div>
        );
    }
  }

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-bg" style={{ zIndex: 15 }}>

      {/* ── Top bar ── */}
      <div className="flex shrink-0 items-center justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-1">
        <a
          href={hrefFor('/')}
          className="clay clay-press grid size-10 place-items-center bg-surface text-ink"
          aria-label="Về trang chủ"
        >
          <Icon name="arrowLeft" className="size-5" />
        </a>

        <h1 className="text-base font-black text-ink">🐱 Khu vui chơi</h1>

        <div className="flex gap-2">
          {/* Nút dọn sân */}
          {state.items.length > 0 && (
            <button
              type="button"
              onClick={() => update(clearItems(state))}
              className="clay clay-press grid size-10 place-items-center bg-surface text-red"
              title={`Dọn sạch sân (${state.items.length})`}
            >
              <Icon name="trash" className="size-5" />
            </button>
          )}
          {/* Nút mở/đóng panel */}
          <button
            type="button"
            onClick={() => setPanelOpen((o) => !o)}
            className={cx(
              'clay clay-press grid size-10 place-items-center',
              panelOpen ? 'bg-primary text-on-primary' : 'bg-surface text-ink',
            )}
            aria-label={panelOpen ? 'Đóng bảng chọn' : 'Mở bảng chọn'}
            aria-expanded={panelOpen}
          >
            <Icon name={panelOpen ? 'x' : 'gamepad'} className="size-5" />
          </button>
        </div>
      </div>

      {/* ── Sân chơi (chiếm toàn bộ không gian còn lại) ── */}
      <div className="relative min-h-0 flex-1">
        <PixelStage
          state={state}
          rng={rng}
          onKickBall={() => {}}
          onMeowCat={handleMeow}
          onMoveItem={handleMoveItem}
          onRemoveItem={handleRemoveItem}
          stageChars={stageChars}
        />

        {/* Hướng dẫn nhỏ khi sân và nhân vật đều trống */}
        {stageChars.length === 0 && state.items.length === 0 && !panelOpen && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="rounded-3xl bg-surface/80 px-5 py-3 text-center shadow-sm backdrop-blur-sm">
              <p className="text-sm font-extrabold text-ink">Nhấn 🎮 để thêm nhân vật & đồ vật</p>
              <p className="mt-0.5 text-xs text-ink-soft">Click mèo để kêu · Click bóng để đá</p>
            </div>
          </div>
        )}
      </div>

      {/* ── Bottom sheet panel ── */}
      <div
        className={cx(
          'shrink-0 overflow-hidden rounded-t-3xl bg-surface shadow-[0_-8px_24px_-4px_rgb(var(--shadow-rgb)/0.2)] transition-[max-height] duration-300 ease-in-out',
          panelOpen ? 'max-h-[55dvh]' : 'max-h-0',
        )}
      >
        {/* Tab bar */}
        <div className="flex overflow-x-auto border-b border-line/50" style={{ scrollbarWidth: 'none' }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cx(
                'flex shrink-0 flex-col items-center gap-0.5 px-3 py-2 text-[11px] font-extrabold transition-colors',
                tab === t.id ? 'border-b-2 border-primary text-primary' : 'text-ink-soft',
              )}
            >
              <span className="text-sm leading-none">{t.emoji}</span>
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="overflow-y-auto p-3" style={{ maxHeight: 'calc(55dvh - 48px)' }}>
          {renderTabContent()}
        </div>
      </div>

      {/* ── Safe area bottom ── */}
      <div style={{ height: 'env(safe-area-inset-bottom)' }} />
    </div>
  );
}
