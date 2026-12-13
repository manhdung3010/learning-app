import { useMemo } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { cx } from './cx';
import { pickDecorAsset } from './decorAssets';
import { tapReact } from './tapReact';

const RAW_DECOR = import.meta.glob<string>(
  '/assets/decor/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
  { eager: true, import: 'default' },
);
export const BUNDLED_DECOR: string[] = Object.values(RAW_DECOR).sort();

/** Hình trang trí nhỏ, nghiêng nhẹ, đặt trong phần tử cha có `relative` (ví dụ Card). */
export function DecorSticker({
  className,
  placement = 'edge',
  assets = BUNDLED_DECOR,
  show,
  rng = Math.random,
}: {
  className?: string;
  /** `edge`: nhô ra ngoài mép trên của thẻ (không lấn vào vùng chữ); `inside`: nằm trong thẻ, dùng khi thẻ nằm sát mép trên màn hình. */
  placement?: 'edge' | 'inside';
  assets?: readonly string[];
  show?: boolean;
  rng?: () => number;
}) {
  const appData = useOptionalAppData();
  const enabled = show ?? appData?.settings.showDecor !== false;
  const src = useMemo(() => (enabled ? pickDecorAsset(assets, rng) : null), [enabled, assets, rng]);
  if (!src) return null;
  return (
    <div
      aria-hidden="true"
      className={cx(
        'anim-pop motion-reduce:hidden pointer-events-none absolute right-3 size-10 -rotate-6 select-none min-[400px]:size-12',
        placement === 'edge' ? '-top-6 min-[400px]:-top-7' : 'top-1',
        className,
      )}
    >
      {/* Khung ngoài không bắt chuột (không chắn thẻ bên dưới); chỉ hình nhỏ này nhận chạm */}
      <img
        src={src}
        alt=""
        draggable={false}
        className="pointer-events-auto size-full cursor-pointer rounded-2xl object-contain transition-transform hover:scale-110 active:scale-90 dark:bg-white/85"
        onClick={(e) => tapReact(e.clientX, e.clientY, rng)}
      />
    </div>
  );
}
