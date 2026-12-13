import { useEffect, useMemo, useState } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { BUNDLED_DECOR } from './DecorSticker';
import { cx } from './cx';
import { motionAllowed } from './motion';
import { useStillSrc } from './stillFrame';
import { tapReact } from './tapReact';
import {
  MASCOT_ALT,
  groupCatUrls,
  groupMascotUrls,
  pickCast,
  pickMascotLine,
  type MascotAssetMap,
  type MascotState,
} from './mascotAssets';

const RAW_ASSETS = import.meta.glob<string>(
  '/assets/mascot/*/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
  { eager: true, import: 'default' },
);
const BUNDLED_ASSETS: MascotAssetMap = groupMascotUrls(RAW_ASSETS);
const RAW_CAT_ASSETS = import.meta.glob<string>(
  '/assets/cat/*/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
  { eager: true, import: 'default' },
);
const BUNDLED_CAT_ASSETS: MascotAssetMap = groupCatUrls(RAW_CAT_ASSETS);

/** Mèo nhỏ hơn Shin ~50% trên màn hình hẹp (<400px), ~58% từ 400px trở lên. */
const CAT_SIZE_CLASS = {
  sm: 'size-8 min-[400px]:size-10',
  md: 'size-12 min-[400px]:size-14',
  lg: 'size-14 min-[400px]:size-16',
} as const;

/** Dàn từ 3 nhân vật: mèo/khách nhỏ thêm một bậc để lời thoại còn chỗ trên màn hẹp. */
const CROWD_SIZE_CLASS = {
  sm: 'size-7 min-[400px]:size-8',
  md: 'size-10 min-[400px]:size-12',
  lg: 'size-12 min-[400px]:size-14',
} as const;

const ANIM_BY_STATE: Record<MascotState, string> = {
  greet: '',
  correct: 'anim-bounce',
  wrong: 'anim-shake',
  goal: 'anim-bounce',
  sleepy: 'anim-nod',
};

const SIZE_CLASS = {
  sm: 'size-16',
  md: 'size-24',
  lg: 'size-28',
} as const;

/** Nhân vật SVG gốc tinh nghịch (cậu bé mũ ngược & người bạn sao nhỏ), không dùng nhân vật bản quyền. */
function OriginalMascotSvg({ state, className }: { state: MascotState; className?: string }) {
  const bg =
    state === 'correct' ? '#dcfce7'
      : state === 'wrong' ? '#fee2e2'
        : state === 'goal' ? '#fef3c7'
          : state === 'sleepy' ? '#e0e7ff'
            : '#f3ecff';
  const shirt =
    state === 'correct' ? '#15803d'
      : state === 'wrong' ? '#ff5c93'
        : state === 'goal' ? '#ff8a1f'
          : state === 'sleepy' ? '#2563eb'
            : '#be185d';
  const cap = state === 'goal' ? '#ffc41f' : '#ff8a1f';

  return (
    <svg viewBox="0 0 120 120" role="img" aria-label={MASCOT_ALT[state]} className={className}>
      <circle cx="60" cy="60" r="56" fill={bg} />
      <rect x="34" y="76" width="52" height="32" rx="16" fill={shirt} />
      <path d="M32 45 C32 24 88 24 88 45 Z" fill={cap} />
      <rect x="76" y="39" width="22" height="8" rx="4" fill="#1e1b3a" />
      <circle cx="31" cy="57" r="7" fill="#ffd4a8" />
      <circle cx="89" cy="57" r="7" fill="#ffd4a8" />
      <circle cx="60" cy="55" r="27" fill="#ffd4a8" />
      <circle cx="43" cy="62" r="4.5" fill="#ff8fab" opacity="0.7" />
      <circle cx="77" cy="62" r="4.5" fill="#ff8fab" opacity="0.7" />
      <path d="M40 36 Q48 29 56 37 Q63 29 72 36" fill="none" stroke="#1e1b3a" strokeWidth="4" strokeLinecap="round" />

      {state === 'greet' && (
        <>
          <circle cx="50" cy="53" r="3.8" fill="#1e1b3a" />
          <circle cx="70" cy="53" r="3.8" fill="#1e1b3a" />
          <circle cx="51.2" cy="51.8" r="1.2" fill="#ffffff" />
          <circle cx="71.2" cy="51.8" r="1.2" fill="#ffffff" />
          <path d="M49 65 Q60 74 71 65" fill="none" stroke="#1e1b3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M84 84 Q102 72 98 56" fill="none" stroke="#ffd4a8" strokeWidth="9" strokeLinecap="round" />
          <circle cx="20" cy="88" r="10" fill="#2563eb" />
          <circle cx="17" cy="86" r="1.6" fill="#ffffff" />
          <circle cx="23" cy="86" r="1.6" fill="#ffffff" />
          <path d="M16.5 91 Q20 94 23.5 91" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}

      {state === 'correct' && (
        <>
          <path d="M44 54 Q50 47 56 54" fill="none" stroke="#1e1b3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M64 54 Q70 47 76 54" fill="none" stroke="#1e1b3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M48 64 Q60 76 72 64 Z" fill="#dc2626" />
          <path d="M36 82 Q22 68 26 52" fill="none" stroke="#ffd4a8" strokeWidth="8.5" strokeLinecap="round" />
          <path d="M84 82 Q98 68 94 52" fill="none" stroke="#ffd4a8" strokeWidth="8.5" strokeLinecap="round" />
          <path d="M18 30 L21 22 L24 30 L32 33 L24 36 L21 44 L18 36 L10 33 Z" fill="#ffc41f" />
          <path d="M98 22 L100 16 L102 22 L108 24 L102 26 L100 32 L98 26 L92 24 Z" fill="#ff5c93" />
        </>
      )}

      {state === 'wrong' && (
        <>
          <path d="M45 50 L54 56 M54 50 L45 56" stroke="#1e1b3a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M66 50 L75 56 M75 50 L66 56" stroke="#1e1b3a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M51 69 Q60 63 69 69" fill="none" stroke="#1e1b3a" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M36 82 Q22 64 36 42" fill="none" stroke="#ffd4a8" strokeWidth="8.5" strokeLinecap="round" />
          <path d="M84 82 Q98 64 84 42" fill="none" stroke="#ffd4a8" strokeWidth="8.5" strokeLinecap="round" />
          <path d="M92 34 Q96 42 92 46 Q88 42 92 34 Z" fill="#60a5fa" />
        </>
      )}

      {state === 'goal' && (
        <>
          <path d="M44 53 Q50 46 56 53" fill="none" stroke="#1e1b3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M64 53 Q70 46 76 53" fill="none" stroke="#1e1b3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M47 63 Q60 76 73 63 Z" fill="#dc2626" />
          <circle cx="52" cy="88" r="7" fill="#ffd4a8" />
          <circle cx="68" cy="88" r="7" fill="#ffd4a8" />
          <circle cx="20" cy="28" r="4" fill="#ff5c93" />
          <circle cx="100" cy="30" r="4" fill="#be185d" />
          <rect x="26" y="16" width="7" height="7" rx="2" fill="#ffc41f" transform="rotate(20 29 19)" />
          <rect x="86" y="16" width="7" height="7" rx="2" fill="#4ade80" transform="rotate(-18 89 19)" />
          <circle cx="100" cy="88" r="10" fill="#ff5c93" />
          <circle cx="97" cy="86" r="1.6" fill="#ffffff" />
          <circle cx="103" cy="86" r="1.6" fill="#ffffff" />
          <path d="M96.5 91 Q100 94 103.5 91" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}

      {state === 'sleepy' && (
        <>
          <path d="M44 55 Q50 59 56 55" fill="none" stroke="#1e1b3a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M64 55 Q70 59 76 55" fill="none" stroke="#1e1b3a" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="60" cy="67" r="4.5" fill="#1e1b3a" />
          <text x="86" y="34" fontSize="14" fontWeight="900" fill="#be185d">Z</text>
          <text x="97" y="23" fontSize="11" fontWeight="900" fill="#2563eb">z</text>
        </>
      )}
    </svg>
  );
}

/** Mỗi `ms` mili giây tăng một nhịp; không chạy khi ms <= 0, khi tab ẩn, hoặc khi người dùng bật giảm chuyển động. */
function useRotationTick(ms: number): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!(ms > 0)) return;
    const reduce =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setTick((t) => t + 1);
    }, ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return tick;
}

export function Mascot({
  state,
  message,
  size = 'md',
  assets = BUNDLED_ASSETS,
  catAssets = BUNDLED_CAT_ASSETS,
  guestAssets = BUNDLED_DECOR,
  showCat,
  rotateMs = 20000,
  rng = Math.random,
  className,
}: {
  state: MascotState;
  message?: string;
  size?: keyof typeof SIZE_CLASS;
  assets?: MascotAssetMap;
  catAssets?: MascotAssetMap;
  /** Kho ảnh khách mời (mặc định là `assets/decor`), thỉnh thoảng xuất hiện cạnh Shin. */
  guestAssets?: readonly string[];
  showCat?: boolean;
  /** Chu kỳ (ms) tự đổi bố cục dàn nhân vật; 0 để tắt. Mặc định 20 giây. */
  rotateMs?: number;
  rng?: () => number;
  className?: string;
}) {
  const appData = useOptionalAppData();
  // Trong lúc AppData đang tải, settings là DEFAULT_SETTINGS (showCat = true): ẩn mèo
  // để người đã tắt mèo không thấy nó nháy lên rồi biến mất. Không có provider thì mặc định hiện.
  const catEnabled = showCat ?? (appData ? !appData.loading && appData.settings.showCat !== false : true);
  const guestsEnabled = appData ? !appData.loading && appData.settings.showDecor !== false : true;
  const tick = useRotationTick(rotateMs);
  // Giảm chuyển động (cài đặt app hoặc hệ điều hành): ảnh GIF đứng yên ở khung đầu.
  const still = !motionAllowed();
  const cast = useMemo(
    () =>
      pickCast({
        shin: assets[state] ?? [],
        cats: catAssets[state] ?? [],
        guests: guestsEnabled ? guestAssets : [],
        catEnabled,
        rng,
      }),
    // `tick` buộc chọn lại dàn nhân vật mỗi chu kỳ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assets, catAssets, guestAssets, guestsEnabled, catEnabled, state, rng, tick],
  );
  const line = useMemo(() => message ?? pickMascotLine(state, rng), [message, state, rng]);

  return (
    <div className={cx('flex items-center gap-3', className)}>
      <div className="flex shrink-0 items-end">
        {cast.map((m, i) => {
          const crowded = cast.length >= 3;
          // Không có Shin thì ảnh đầu tiên mang tên trợ năng của linh vật (để vẫn đọc được trạng thái).
          const alt = m.kind === 'shin' || (i === 0 && !cast.some((c) => c.kind === 'shin')) ? MASCOT_ALT[state] : '';
          const sizeClass =
            m.kind === 'shin' ? SIZE_CLASS[size] : (crowded ? CROWD_SIZE_CLASS : CAT_SIZE_CLASS)[size];
          return (
            <div
              key={`${m.kind}-${i}-${m.src ?? 'svg'}`}
              className={cx(
                i > 0 && '-ml-2',
                i >= 2 && 'max-[359px]:hidden',
                sizeClass,
                ANIM_BY_STATE[state] || (tick > 0 && 'anim-pop'),
                'cursor-pointer select-none transition-transform hover:scale-105 active:scale-90',
              )}
              style={i > 0 ? { animationDelay: `${i * 140}ms` } : undefined}
              onClick={(e) => tapReact(e.clientX, e.clientY, rng)}
            >
              {m.kind === 'shin' ? (
                m.src ? (
                  <CastImg src={m.src} alt={alt} still={still} className="size-full rounded-2xl object-contain" />
                ) : (
                  <OriginalMascotSvg state={state} className="size-full" />
                )
              ) : m.src ? (
                <CastImg src={m.src} alt={alt} still={still} className="size-full rounded-2xl object-contain dark:bg-white/85" />
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="clay-inset flex-1 bg-surface-2 px-4 py-2.5 text-sm font-bold text-ink">
        {line}
      </div>
    </div>
  );
}

function CastImg({ src, alt, still, className }: { src: string; alt: string; still: boolean; className: string }) {
  const shown = useStillSrc(src, still) ?? src;
  return <img src={shown} alt={alt} className={className} />;
}
