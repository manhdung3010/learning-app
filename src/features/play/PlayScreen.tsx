import { useCallback, useState } from 'react';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { hrefFor } from '../../app/route';
import { addItem, clearItems, loadPlay, moveItem, removeItem, savePlay, toggleAccessory } from './playState';
import type { PlayState } from './playState';
import { TOYS, ACCESSORIES, BLOCKS, BUILDINGS, PALETTE, CAT_NAMES, type ItemKind, type PixelArtDef } from './playData';
import { AVAILABLE_CAT_IDS, SHEET_FRAMES, catSheetUrl } from '../../ui/pixelCatAssets';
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

/** Khung đầu của sprite mèo (đứng yên) để xem trước trong bảng chọn. */
function CatPreview({ id, size = 48 }: { id: number; size?: number }) {
  const url = catSheetUrl(id, 'idle');
  const frames = SHEET_FRAMES.idle;
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundImage: url ? `url("${url}")` : undefined,
        backgroundRepeat: 'no-repeat',
        backgroundSize: `${frames * size}px ${size}px`,
        backgroundPosition: '0 0',
        imageRendering: 'pixelated',
      }}
    />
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

/** Tiêu đề nhỏ của một nhóm trong bảng chọn. */
function SectionTitle({ emoji, label, count }: { emoji: string; label: string; count?: number }) {
  return (
    <p className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-ink-soft">
      <span className="text-sm leading-none">{emoji}</span>
      <span>{label}</span>
      {count !== undefined && (
        <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] font-bold text-ink-soft">{count}</span>
      )}
    </p>
  );
}

/** Dải thông tin + nút xóa ở cuối một tab. */
function CountBar({ text, action, onAction }: { text: string; action: string; onAction: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-2 px-3 py-2">
      <span className="text-xs font-bold text-ink-soft">{text}</span>
      <button
        type="button"
        onClick={onAction}
        className="clay clay-press rounded-xl bg-bad-bg px-3 py-1 text-xs font-extrabold text-red"
      >
        {action}
      </button>
    </div>
  );
}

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

  const openTab = useCallback((t: PanelTab) => {
    setTab(t);
    setPanelOpen(true);
  }, []);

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

  const total = stageChars.length + stageCats.length + state.items.length;

  // ── Tab content ──────────────────────────────────────────────────────────

  function renderCharTab() {
    return (
      <div className="space-y-4">
        {CHAR_GROUPS.map((g) => (
          <div key={g.kind}>
            <SectionTitle emoji={g.emoji} label={g.label} count={g.srcs.length} />
            <div className="flex flex-wrap gap-2">
              {g.srcs.slice(0, 20).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => addChar(g.kind, src)}
                  className="clay clay-press grid h-14 min-w-14 place-items-center overflow-hidden rounded-2xl bg-surface px-1 transition-transform active:scale-90"
                  title={`Thêm ${g.label}`}
                >
                  <img src={src} alt="" draggable={false} style={{ height: 44, width: 'auto', display: 'block' }} />
                </button>
              ))}
              <button
                type="button"
                onClick={() => addChar(g.kind)}
                className="clay clay-press flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-2xl bg-primary text-on-primary transition-transform active:scale-90"
                title={`Thêm ${g.label} ngẫu nhiên`}
              >
                <span className="text-lg leading-none">🎲</span>
                <span className="text-[9px] font-extrabold">Ngẫu nhiên</span>
              </button>
            </div>
          </div>
        ))}
        {stageChars.length > 0 && (
          <CountBar
            text={`🎭 ${stageChars.length} nhân vật trên sân`}
            action="Xóa hết"
            onAction={() => setStageChars([])}
          />
        )}
      </div>
    );
  }

  function renderCatTab() {
    const full = stageCats.length >= MAX_STAGE_CATS;
    return (
      <div className="space-y-3">
        <SectionTitle emoji="🐱" label="Chọn mèo để thêm vào sân" />
        <div className="flex flex-wrap gap-2">
          {AVAILABLE_CAT_IDS.map((id) => {
            const n = stageCats.filter((c) => c.id === id).length;
            const name = CAT_NAMES[id] ?? `Mèo ${id}`;
            return (
              <button
                key={id}
                type="button"
                disabled={full}
                onClick={() => addCat(id)}
                className="clay clay-press relative flex w-[78px] flex-col items-center gap-0.5 rounded-2xl bg-surface px-1 pb-1.5 pt-1 text-[11px] font-extrabold text-ink transition-transform active:scale-90 disabled:opacity-50"
                title={`Thêm ${name} vào sân`}
              >
                <CatPreview id={id} size={52} />
                <span className="line-clamp-1 w-full text-center">{name}</span>
                <span className="text-[10px] font-extrabold text-primary">＋ Thêm</span>
                {n > 0 && (
                  <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-black text-on-primary shadow">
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
            className="clay clay-press flex w-[78px] flex-col items-center justify-center gap-1 rounded-2xl bg-primary px-1 py-2 text-[11px] font-extrabold text-on-primary transition-transform active:scale-90 disabled:opacity-50"
            title="Thêm một mèo ngẫu nhiên"
          >
            <span className="text-3xl leading-none">🎲</span>
            <span>Ngẫu nhiên</span>
          </button>
        </div>
        {stageCats.length > 0 && (
          <CountBar
            text={`🐱 ${stageCats.length}/${MAX_STAGE_CATS} mèo trên sân`}
            action="Xóa hết mèo"
            onAction={() => setStageCats([])}
          />
        )}
      </div>
    );
  }

  function renderItemGrid(items: readonly PixelArtDef[], kind: ItemKind, hint: string, extra?: React.ReactNode) {
    return (
      <div className="space-y-3">
        <p className="text-[11px] font-bold text-ink-soft">{hint}</p>
        <div className="flex flex-wrap gap-2">
          {items.map((def) => (
            <button
              key={def.id}
              type="button"
              onClick={() => handleAddItem(kind, def.id)}
              className="clay clay-press flex h-[72px] w-[72px] flex-col items-center justify-center gap-1 rounded-2xl bg-surface p-1.5 transition-transform active:scale-90"
              title={`Thêm ${def.name}`}
            >
              <PixelThumb def={def} size={34} />
              <span className="line-clamp-1 w-full text-center text-[9px] font-extrabold text-ink-soft">{def.name}</span>
            </button>
          ))}
        </div>
        {extra}
      </div>
    );
  }

  function renderTabContent() {
    switch (tab) {
      case 'char': return renderCharTab();
      case 'cat':  return renderCatTab();
      case 'toy':  return renderItemGrid(TOYS, 'toy', 'Thả đồ chơi vào sân là chơi được ngay: bấm vào để đá, mèo sẽ đuổi theo và vồ. Kéo để đổi chỗ; nút ✕ hiện khi chọn để xóa.');
      case 'accessory':
        return (
          <div className="space-y-3">
            <p className="text-[11px] font-bold text-ink-soft">Phụ kiện cho mèo — bấm lại để tháo.</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => update(toggleAccessory(state, null))}
                className={cx(
                  'clay clay-press flex h-[72px] w-[72px] flex-col items-center justify-center gap-1 rounded-2xl text-xs font-extrabold',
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
                    'clay clay-press flex h-[72px] w-[72px] flex-col items-center justify-center gap-1 rounded-2xl p-1.5 text-xs font-extrabold',
                    state.accessory === acc.id ? 'bg-primary text-on-primary' : 'bg-surface',
                  )}
                >
                  <PixelThumb def={acc} size={30} />
                  <span className="line-clamp-1 text-[10px] leading-none">{acc.name}</span>
                </button>
              ))}
            </div>
          </div>
        );
      case 'block':
        return renderItemGrid(BLOCKS, 'block', 'Khối xây dựng — đặt ở đâu cũng được, kéo lên cao để chồng.',
          state.items.some((i) => i.kind === 'block') ? (
            <CountBar
              text={`🧱 ${state.items.filter((i) => i.kind === 'block').length} khối trên sân`}
              action="Dọn khối"
              onAction={() => update({ ...state, items: state.items.filter((i) => i.kind !== 'block') })}
            />
          ) : undefined,
        );
      case 'building':
        return renderItemGrid(BUILDINGS, 'building', 'Công trình — kéo để sắp xếp thành khu phố nhỏ.');
    }
  }

  const summary = [
    stageCats.length > 0 && `${stageCats.length} mèo`,
    stageChars.length > 0 && `${stageChars.length} nhân vật`,
    state.items.length > 0 && `${state.items.length} vật phẩm`,
  ].filter(Boolean).join(' · ');

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-bg" style={{ zIndex: 15 }}>

      {/* ── Top bar ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <a
          href={hrefFor('/')}
          className="clay clay-press grid size-10 shrink-0 place-items-center bg-surface text-ink"
          aria-label="Về trang chủ"
        >
          <Icon name="arrowLeft" className="size-5" />
        </a>

        <div className="flex min-w-0 flex-col items-center rounded-full bg-surface px-4 py-1 shadow-[0_2px_10px_-2px_rgb(var(--shadow-rgb)/0.2)]">
          <h1 className="text-sm font-black leading-tight text-ink">🐱 Khu vui chơi</h1>
          <p className="max-w-full truncate text-[10px] font-bold leading-tight text-ink-soft">
            {summary || 'Chưa có gì — thêm mèo & đồ chơi nhé!'}
          </p>
        </div>

        <div className="flex shrink-0 gap-2">
          {total > 0 && (
            <button
              type="button"
              onClick={() => { update(clearItems(state)); setStageChars([]); setStageCats([]); }}
              className="clay clay-press grid size-10 place-items-center bg-surface text-red"
              title="Dọn sạch tất cả"
              aria-label="Dọn sạch tất cả"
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
            <Icon name={panelOpen ? 'x' : 'plus'} className="size-5" />
          </button>
        </div>
      </div>

      {/* ── Sân chơi ── */}
      <div className="relative min-h-0 flex-1">
        <PixelStage
          state={state}
          stageCats={stageCats}
          rng={rng}
          onMeowCat={handleMeow}
          onMoveItem={handleMoveItem}
          onRemoveItem={handleRemoveItem}
          stageChars={stageChars}
        />

        {/* Empty state */}
        {total === 0 && !panelOpen && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
            <div className="pointer-events-auto w-full max-w-xs rounded-3xl bg-surface/90 px-5 py-4 text-center shadow-[0_8px_30px_-8px_rgb(var(--shadow-rgb)/0.35)] backdrop-blur-sm">
              <p className="text-3xl">🎮</p>
              <p className="mt-1 text-sm font-extrabold text-ink">Sân chơi đang trống</p>
              <p className="mt-0.5 text-xs text-ink-soft">Thêm bạn bè và đồ chơi, rồi kéo thả thoải mái</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {([
                  ['cat', '🐱', 'Mèo'],
                  ['char', '🧑‍🤝‍🧑', 'Nhân vật'],
                  ['toy', '🧶', 'Đồ chơi'],
                ] as const).map(([t, emoji, label]) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => openTab(t)}
                    className="clay clay-press flex flex-col items-center gap-0.5 rounded-2xl bg-primary py-2 text-on-primary transition-transform active:scale-90"
                  >
                    <span className="text-xl leading-none">{emoji}</span>
                    <span className="text-[10px] font-extrabold">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Bottom sheet ── */}
      <div
        className={cx(
          'shrink-0 overflow-hidden rounded-t-[28px] bg-surface shadow-[0_-8px_24px_-4px_rgb(var(--shadow-rgb)/0.18)] transition-[max-height] duration-300 ease-in-out',
          panelOpen ? 'max-h-[50dvh]' : 'max-h-0',
        )}
      >
        {/* Tay nắm */}
        <div className="flex justify-center pt-2">
          <span className="h-1 w-10 rounded-full bg-line" />
        </div>

        {/* Tab bar */}
        <div className="flex gap-1.5 overflow-x-auto px-3 pb-2 pt-2" style={{ scrollbarWidth: 'none' }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cx(
                'flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition-colors',
                tab === t.id
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-2 text-ink-soft hover:text-ink',
              )}
            >
              <span className="text-sm leading-none">{t.emoji}</span>
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="overflow-y-auto px-3 pb-4 pt-1" style={{ maxHeight: 'calc(50dvh - 84px)' }}>
          {renderTabContent()}
        </div>
      </div>

      {/* Safe area */}
      <div style={{ height: 'env(safe-area-inset-bottom)' }} />
    </div>
  );
}
