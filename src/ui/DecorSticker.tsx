import { useMemo } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { cx } from './cx';
import { pickDecorAsset } from './decorAssets';

const RAW_DECOR = import.meta.glob<string>(
  '/assets/decor/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
  { eager: true, import: 'default' },
);
export const BUNDLED_DECOR: string[] = Object.values(RAW_DECOR).sort();

/** Hình trang trí nhỏ, nghiêng nhẹ, đặt trong phần tử cha có `relative` (ví dụ Card). */
export function DecorSticker({
  className,
  assets = BUNDLED_DECOR,
  show,
  rng = Math.random,
}: {
  className?: string;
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
        'anim-pop motion-reduce:hidden pointer-events-none absolute -top-3 right-3 size-12 -rotate-6 select-none min-[400px]:size-14',
        className,
      )}
    >
      <img src={src} alt="" className="size-full rounded-2xl object-contain dark:bg-white/85" />
    </div>
  );
}
