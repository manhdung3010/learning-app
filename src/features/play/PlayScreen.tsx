import { useCallback, useState } from 'react';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { hrefFor } from '../../app/route';
import { addItem, clearItems, loadPlay, moveItem, removeItem, savePlay, toggleAccessory } from './playState';
import type { PlayState } from './playState';
import { TOYS, ACCESSORIES, BLOCKS, BUILDINGS, PALETTE, CAT_NAMES, type ItemKind, type PixelArtDef } from './playData';
import { AVAILABLE_CAT_IDS } from '../../ui/pixelCatAssets';
import { PixelStage, GIF_CHARS, type StageCharSpec, type StageCatSpec, type CharKind } from './PixelStage';

/** Số mèo pixel tối đa trên sân. */
const MAX_STAGE_CATS = 12;

// ── Pixel art thumb ──────────────────────────────────────────────────────────

function pixelColor(char: string, palette?: Record<string, string>): string {
  return { ...PALETTE, ...(palette ?? {}) }[char] ?? 'transparent';
}

function PixelThumb({ def, size = 32 }: { def: PixelArtDef; size?: number }) {
  const scale = Math.min(size / def.w, size / def.h);
  return (
    <svg
      width={def.w * scale}
      height={def.h * scale}
      viewBox={`0 0 ${def.w} ${def.h}`}
      style={{ imageRendering: 'pixelated', display: 'block' }}
      aria-hidden="true"
    >
      {def.rows.map((row, y) =>
        [...row].map((ch, x) =>
          ch === '.' ? null : (
            <rect
              key={`${y}-${x}`}
              x={x} y={y} width={1} height={1}
              fill={pixelColor(ch, def.palette as Record<string, string> | undefined)}
            />
          )
        )
      )}
    </svg>
  );
}

// ── Character catalog ────────────────────────────────────────────────────────

interface CharGroup { kind: CharKind; label: string; emoji: string; srcs: string[] }

const CHAR_GROUPS: readonly CharGroup[] = ([
  { kind: 'shin',  label: 'Shin-chan',    emoji: '👦', srcs: GIF_CHARS.shin  },
  { kind: 'cat',   label: 'Mèo gif',      emoji: '🐱', srcs: GIF_CHARS.cat   },
  { kind: 'nene',  label: 'Nene-chan',    emoji: '👧', srcs: GIF_CHARS.nene  },
  { kind: 'shiro', label: 'Shiro',        emoji: '🐶', srcs: GIF_CHARS.shiro },
  { kind: 'kamen', label: 'Action Kamen', emoji: '🦸', srcs: GIF_CHARS.kamen },
  { kind: 'other', label: 'Khác',         emoji: '✨', srcs: GIF_CHARS.other },
] as const satisfies readonly CharGroup[]).filter((g) => g.srcs.length > 0);

// ── Bottom sheet panel ───────────────────────────────────────────────────────

type PanelTab = 'char' | 'cat' | 'toy' | 'accessory' | 'block' | 'building';

const TABS: { id: PanelTab; emoji: string; label: string }[] = [
  { id: 'char',      emoji: '🧑‍🤝‍🧑', label: 'Nhân vật'   },
  { id: 'cat',       emoji: '🐱',    label: 'Thêm mèo'  },
  { id: 'toy',       emoji: '🧶',    label: 'Đồ chơi'   },
  { id: 'accessory', emoji: '🎀',    label: 'Phụ kiện'  },
  { id: 'block',     emoji: '🧱',    label: 'Khối'      },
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
  const [stageCats, setStageCats] = useState<StageCatSpec[]>([]);
  const rng = Math.random;

  const addCat = useCallback((id: number) => {
    setStageCats((prev) => (prev.length >= MAX_STAGE_CATS ? prev : [...prev, { uid: nextUid(), id }]));
    setPanelOpen(false);
  }, []);

  const update = useCallback((next: PlayState) => {
    setState(next);
    savePlay(next);
  }, []);

  const addChar = useCallback((kind: CharKind, src?: string) => {
    const uid = nextUid();
    setStageChars((prev) => [...prev, { uid, kind, src }]);
    setPanelOpen(false);
  }, []);

  const handleAddItem = useCallback((kind: ItemKind, art: string) => {
    const { state: next } = addItem(state, kind, art);
    update(next);
    setPanelOpen(false);
  }, [state, update]);

  const handleMoveItem = useCallback((uid: string, x: number, y: number) => {
    update(moveItem(state, uid, x, y));
  }, [state, update]);

  const handleRemoveItem = useCallback((uid: string) => {
    update(removeItem(state, uid));
  }, [state, update]);

  const handleMeow = useCallback((_idx: number) => {
    // meow sound / feedback có thể thêm sau
  }, []);

  // ── Tab content ──────────────────────────────────────────────────────────

  function renderCharTab() {
    return (
      <div className="space-y-4">
        {CHAR_GROUPS.map((g) => (
          <div key={g.kind}>
            <p className="mb-2 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide text-ink-soft">
              <span>{g.emoji}</span>
              <span>{g.label}</span>
              <span className="ml-0.5 rounded-full bg-line px-1.5 py-0.5 text-[9px] font-bold text-ink-soft">{g.srcs.length}</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {g.srcs.slice(0, 20).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => addChar(g.kind, src)}
                  className="clay clay-press overflow-hidden rounded-2xl bg-surface transition-transform active:scale-90"
                  title={`Thêm ${g.label}`}
                >
                  <img src={src} alt="" style={{ height: 52, width: 'auto', display: 'block' }} />
                </button>
              ))}
              <button
                type="button"
                onClick={() => addChar(g.kind)}
                className="clay clay-press flex h-[52px] w-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl bg-primary text-on-primary transition-transform active:scale-90"
                title={`Thêm ${g.label} ngẫu nhiên`}
              >
                <span className="text-lg leading-none">🎲</span>
                <span className="text-[9px] font-extrabold">Rng</span>
              </button>
            </div>
          </div>
        ))}
        {stageChars.length > 0 && (
          <div className="flex items-center justify-between rounded-2xl bg-surface-2 px-3 py-2">
            <span className="text-xs font-bold text-ink-soft">
              🎭 {stageChars.length} nhân vật trên sân
            </span>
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
  }

  function renderCatTab() {
    const full = stageCats.length >= MAX_STAGE_CATS;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {AVAILABLE_CAT_IDS.map((id) => {
            const n = stageCats.filter((c) => c.id === id).length;
            return (
              <button
                key={id}
                type="button"
                disabled={full}
                onClick={() => addCat(id)}
                className="clay clay-press relative flex flex-col items-center gap-1 rounded-2xl bg-surface px-3 py-2 text-xs font-extrabold transition-transform active:scale-90 disabled:opacity-50"
                title={`Thêm ${CAT_NAMES[id] ?? `Mèo ${id}`} vào sân`}
              >
                <span className="text-2xl">{(['🐱','🐈','😺','🐾','🌟','☁️'] as const)[id - 1] ?? '🐱'}</span>
                <span>{CAT_NAMES[id] ?? `Mèo ${id}`}</span>
                <span className="text-[10px] text-primary">＋ Thêm</span>
                {n > 0 && (
                  <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-black text-on-primary">
                    {n}
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            disabled={full || AVAILABLE_CAT_IDS.length === 0}
            onClick={() => addCat(AVAILABLE_CAT_IDS[Math.floor(rng() * AVAILABLE_CAT_IDS.length)]!)}
            className="clay clay-press flex flex-col items-center justify-center gap-1 rounded-2xl bg-primary px-3 py-2 text-xs font-extrabold text-on-primary transition-transform active:scale-90 disabled:opacity-50"
            title="Thêm một mèo ngẫu nhiên"
          >
            <span className="text-2xl">🎲</span>
            <span>Ngẫu nhiên</span>
          </button>
        </div>
        {stageCats.length > 0 && (
          <div className="flex items-center justify-between rounded-2xl bg-surface-2 px-3 py-2">
            <span className="text-xs font-bold text-ink-soft">
              🐱 {stageCats.length}/{MAX_STAGE_CATS} mèo trên sân
            </span>
            <button
              type="button"
              onClick={() => setStageCats([])}
              className="clay clay-press rounded-xl bg-bad-bg px-3 py-1 text-xs font-extrabold text-red"
            >
              Xóa hết mèo
            </button>
          </div>
        )}
      </div>
    );
  }

  function renderItemGrid(items: readonly PixelArtDef[], kind: ItemKind, extraBtn?: React.ReactNode) {
    return (
      <div className="flex flex-wrap gap-2">
        {items.map((def) => (
          <button
            key={def.id}
            type="button"
            onClick={() => handleAddItem(kind, def.id)}
            className="clay clay-press flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-2xl bg-surface p-1 transition-transform active:scale-90"
            title={`Thêm ${def.name}`}
          >
            <PixelThumb def={def} size={32} />
            <span className="line-clamp-1 w-full text-center text-[9px] font-extrabold text-ink-soft">{def.name}</span>
          </button>
        ))}
        {extraBtn}
      </div>
    );
  }

  function renderTabContent() {
    switch (tab) {
      case 'char': return renderCharTab();
      case 'cat':  return renderCatTab();
      case 'toy':  return renderItemGrid(TOYS, 'toy');
      case 'accessory':
        return (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => update(toggleAccessory(state, null))}
              className={cx(
                'clay clay-press flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-extrabold',
                state.accessory === null ? 'bg-primary text-on-primary' : 'bg-surface',
              )}
            >
              <span className="text-lg">✕</span>
              <span className="text-[10px]">Tháo</span>
            </button>
            {ACCESSORIES.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => update(toggleAccessory(state, acc.id))}
                className={cx(
                  'clay clay-press flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-2xl p-1 text-xs font-extrabold',
                  state.accessory === acc.id ? 'bg-primary text-on-primary' : 'bg-surface',
                )}
              >
                <PixelThumb def={acc} size={28} />
                <span className="line-clamp-1 text-[10px] leading-none">{acc.name}</span>
              </button>
            ))}
          </div>
        );
      case 'block':
        return renderItemGrid(BLOCKS, 'block',
          state.items.some((i) => i.kind === 'block') ? (
            <button
              type="button"
              onClick={() => update(clearItems(state))}
              className="clay clay-press flex h-16 items-center gap-1 rounded-2xl bg-bad-bg px-3 text-xs font-extrabold text-red"
            >
              <Icon name="trash" className="size-3.5" />
              Dọn sân
            </button>
          ) : undefined,
        );
      case 'building':
        return renderItemGrid(BUILDINGS, 'building');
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

        <div className="flex flex-col items-center">
          <h1 className="text-base font-black text-ink">🐱 Khu vui chơi</h1>
          {(stageChars.length > 0 || stageCats.length > 0 || state.items.length > 0) && (
            <p className="text-[10px] font-bold text-ink-soft">
              {[
                stageCats.length > 0 && `${stageCats.length} mèo`,
                stageChars.length > 0 && `${stageChars.length} nhân vật`,
                state.items.length > 0 && `${state.items.length} vật phẩm`,
              ].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>

        <div className="flex gap-2">
          {(state.items.length > 0 || stageChars.length > 0 || stageCats.length > 0) && (
            <button
              type="button"
              onClick={() => { update(clearItems(state)); setStageChars([]); setStageCats([]); }}
              className="clay clay-press grid size-10 place-items-center bg-surface text-red"
              title="Dọn sạch tất cả"
            >
              <Icon name="trash" className="size-5" />
            </button>
          )}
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

      {/* ── Sân chơi ── */}
      <div className="relative min-h-0 flex-1">
        <PixelStage
          state={state}
          stageCats={stageCats}
          rng={rng}
          onKickBall={() => {}}
          onMeowCat={handleMeow}
          onMoveItem={handleMoveItem}
          onRemoveItem={handleRemoveItem}
          stageChars={stageChars}
        />

        {/* Empty state */}
        {stageChars.length === 0 && stageCats.length === 0 && state.items.length === 0 && !panelOpen && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="rounded-3xl bg-surface/85 px-5 py-3 text-center shadow-sm backdrop-blur-sm">
              <p className="text-2xl">🎮</p>
              <p className="mt-1 text-sm font-extrabold text-ink">Nhấn để thêm nhân vật & đồ vật</p>
              <p className="mt-0.5 text-xs text-ink-soft">Click mèo để kêu · Click nhân vật để react · Kéo thả mọi thứ</p>
            </div>
          </div>
        )}
      </div>

      {/* ── Bottom sheet ── */}
      <div
        className={cx(
          'shrink-0 overflow-hidden rounded-t-3xl bg-surface shadow-[0_-8px_24px_-4px_rgb(var(--shadow-rgb)/0.18)] transition-[max-height] duration-300 ease-in-out',
          panelOpen ? 'max-h-[58dvh]' : 'max-h-0',
        )}
      >
        {/* Tab bar */}
        <div className="flex overflow-x-auto border-b border-line/50 px-1 pt-1" style={{ scrollbarWidth: 'none' }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cx(
                'flex shrink-0 flex-col items-center gap-0.5 rounded-t-xl px-3 py-2 text-[11px] font-extrabold transition-colors',
                tab === t.id
                  ? 'bg-primary/10 text-primary'
                  : 'text-ink-soft hover:text-ink',
              )}
            >
              <span className="text-sm leading-none">{t.emoji}</span>
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="overflow-y-auto p-3" style={{ maxHeight: 'calc(58dvh - 52px)' }}>
          {renderTabContent()}
        </div>
      </div>

      {/* Safe area */}
      <div style={{ height: 'env(safe-area-inset-bottom)' }} />
    </div>
  );
}
