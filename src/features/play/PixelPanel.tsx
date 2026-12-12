import { useState } from 'react';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { PALETTE, TOYS, ACCESSORIES, BLOCKS, BUILDINGS, CAT_NAMES, type ItemKind } from './playData';
import { AVAILABLE_CAT_IDS } from '../../ui/pixelCatAssets';
import type { PlayState } from './playState';

// ── Pixel art mini renderer ──────────────────────────────────────────────────

function pixelColor(char: string, palette?: Record<string, string>): string {
  const p = { ...PALETTE, ...(palette ?? {}) };
  return p[char] ?? 'transparent';
}

interface ArtDef { rows: readonly string[]; w: number; h: number; palette?: Record<string, string>; name: string; id: string }

function PixelThumb({ def, size = 40 }: { def: ArtDef; size?: number }) {
  const scale = Math.min(size / def.w, size / def.h);
  const w = def.w * scale;
  const h = def.h * scale;
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${def.w} ${def.h}`}
      style={{ imageRendering: 'pixelated', display: 'block' }}
      aria-hidden="true"
    >
      {def.rows.map((row, y) =>
        [...row].map((ch, x) => {
          if (ch === '.') return null;
          return <rect key={`${y}-${x}`} x={x} y={y} width={1} height={1} fill={pixelColor(ch, def.palette)} />;
        }),
      )}
    </svg>
  );
}

// ── Cat selector ─────────────────────────────────────────────────────────────

function CatPicker({ state, onSelectCat }: { state: PlayState; onSelectCat: (id: number) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-extrabold text-ink-soft">Chọn mèo của bạn</p>
      <div className="flex flex-wrap gap-2">
        {AVAILABLE_CAT_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelectCat(id)}
            className={cx(
              'clay clay-press flex flex-col items-center gap-1 p-2 text-xs font-extrabold transition-colors',
              state.catId === id ? 'bg-primary text-on-primary' : 'bg-surface text-ink',
            )}
            aria-label={CAT_NAMES[id]}
          >
            <span className="text-2xl">
              {['🐱', '🐈', '😺', '🐾', '🌟', '☁️'][id - 1] ?? '🐱'}
            </span>
            <span>{CAT_NAMES[id] ?? `Mèo ${id}`}</span>
            {state.catId === id && <span className="text-[10px] opacity-80">✓ Đang dùng</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Accessory picker ─────────────────────────────────────────────────────────

function AccessoryPicker({ state, onToggleAccessory }: { state: PlayState; onToggleAccessory: (id: string | null) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-extrabold text-ink-soft">Phụ kiện đội đầu</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onToggleAccessory(null)}
          className={cx(
            'clay clay-press flex h-14 w-14 flex-col items-center justify-center gap-1 text-xs font-extrabold',
            state.accessory === null ? 'bg-primary text-on-primary' : 'bg-surface text-ink',
          )}
          aria-label="Không đeo phụ kiện"
        >
          <span className="text-lg">✕</span>
          <span className="text-[10px]">Không</span>
        </button>
        {ACCESSORIES.map((acc) => (
          <button
            key={acc.id}
            type="button"
            onClick={() => onToggleAccessory(acc.id)}
            className={cx(
              'clay clay-press flex h-14 w-14 flex-col items-center justify-center gap-1 p-1 text-xs font-extrabold',
              state.accessory === acc.id ? 'bg-primary text-on-primary' : 'bg-surface',
            )}
            aria-label={acc.name}
            title={acc.name}
          >
            <PixelThumb def={acc} size={28} />
            <span className="text-[10px] leading-none">{acc.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Item grid (toy / block / building) ───────────────────────────────────────

function ItemGrid({
  items,
  onAdd,
  label,
}: {
  items: ArtDef[];
  onAdd: (kind: ItemKind, id: string) => void;
  label: string;
}) {
  const kind = items === (TOYS as unknown as ArtDef[]) ? 'toy' : items === (BLOCKS as unknown as ArtDef[]) ? 'block' : 'building';
  return (
    <div className="space-y-2">
      <p className="text-xs font-extrabold text-ink-soft">{label} — click để thêm vào sân</p>
      <div className="flex flex-wrap gap-2">
        {items.map((def) => (
          <button
            key={def.id}
            type="button"
            onClick={() => onAdd(kind, def.id)}
            className="clay clay-press flex h-14 w-14 flex-col items-center justify-center gap-1 bg-surface p-1"
            title={`Thêm ${def.name}`}
            aria-label={`Thêm ${def.name}`}
          >
            <PixelThumb def={def} size={30} />
            <span className="text-[9px] font-extrabold leading-none text-ink-soft">{def.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Tab types ────────────────────────────────────────────────────────────────

type PanelTab = 'play' | 'cat' | 'toy' | 'accessory' | 'block' | 'building';

const TABS: { id: PanelTab; label: string; icon: string }[] = [
  { id: 'play',     label: 'Vui chơi',   icon: '🎮' },
  { id: 'cat',      label: 'Mèo',        icon: '🐱' },
  { id: 'toy',      label: 'Đồ chơi',    icon: '🧶' },
  { id: 'accessory',label: 'Phụ kiện',   icon: '🎀' },
  { id: 'block',    label: 'Khối',       icon: '🧱' },
  { id: 'building', label: 'Công trình', icon: '🏠' },
];

// ── Main panel ───────────────────────────────────────────────────────────────

interface PixelPanelProps {
  state: PlayState;
  onSelectCat: (id: number) => void;
  onToggleAccessory: (id: string | null) => void;
  onAddItem: (kind: ItemKind, id: string) => void;
  onClearItems: () => void;
}

export function PixelPanel({ state, onSelectCat, onToggleAccessory, onAddItem, onClearItems }: PixelPanelProps) {
  const [tab, setTab] = useState<PanelTab>('play');

  return (
    <div className="clay bg-surface">
      {/* Tab bar */}
      <div className="flex overflow-x-auto scrollbar-hide border-b border-line/50">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cx(
              'flex shrink-0 flex-col items-center gap-0.5 px-3 py-2.5 text-[11px] font-extrabold transition-colors',
              tab === t.id
                ? 'border-b-2 border-primary text-primary'
                : 'text-ink-soft',
            )}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            <span className="text-base leading-none">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="p-3">
        {tab === 'play' && (
          <div className="space-y-3">
            <p className="text-sm font-bold text-ink-soft">
              Mèo tự chạy, ngủ, liếm lông và đuổi cuộn len. Bạn có thể:
            </p>
            <ul className="space-y-1.5 text-sm font-bold">
              <li className="flex items-center gap-2">
                <span className="text-base">🧶</span>
                <span>Click cuộn len để đá bóng — mèo sẽ đuổi theo</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="text-base">🐱</span>
                <span>Click mèo để mèo kêu meow</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="text-base">🏠</span>
                <span>Kéo đồ vật để di chuyển, nhấn đúp để xóa</span>
              </li>
            </ul>
            {state.items.length > 0 && (
              <button
                type="button"
                onClick={onClearItems}
                className="clay clay-press flex items-center gap-2 bg-bad-bg px-4 py-2 text-sm font-extrabold text-red"
              >
                <Icon name="trash" className="size-4" />
                Dọn sạch sân ({state.items.length} đồ vật)
              </button>
            )}
          </div>
        )}
        {tab === 'cat' && (
          <CatPicker state={state} onSelectCat={onSelectCat} />
        )}
        {tab === 'toy' && (
          <ItemGrid
            items={TOYS as unknown as ArtDef[]}
            onAdd={onAddItem}
            label="Đồ chơi"
          />
        )}
        {tab === 'accessory' && (
          <AccessoryPicker state={state} onToggleAccessory={onToggleAccessory} />
        )}
        {tab === 'block' && (
          <ItemGrid
            items={BLOCKS as unknown as ArtDef[]}
            onAdd={onAddItem}
            label="Khối xây dựng"
          />
        )}
        {tab === 'building' && (
          <ItemGrid
            items={BUILDINGS as unknown as ArtDef[]}
            onAdd={onAddItem}
            label="Công trình"
          />
        )}
      </div>
    </div>
  );
}
