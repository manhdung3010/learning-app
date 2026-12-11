import { useMemo } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { cx } from './cx';
import { pickModalArt } from './modalAssets';

const RAW_MODAL = import.meta.glob<string>(
  '/assets/modal/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
  { eager: true, import: 'default' },
);
const BUNDLED_MODAL: string[] = Object.values(RAW_MODAL).sort();

/** Ảnh trang trí chọn theo từ khóa trong tên file `assets/modal`; không khớp hoặc tắt "Hình trang trí" thì không hiện. */
export function ModalArt({
  keyword,
  assets = BUNDLED_MODAL,
  rng = Math.random,
  className,
}: {
  keyword: string;
  assets?: readonly string[];
  rng?: () => number;
  className?: string;
}) {
  const appData = useOptionalAppData();
  const enabled = appData?.settings.showDecor !== false;
  const src = useMemo(
    () => (enabled ? pickModalArt(assets, keyword, rng) : null),
    [enabled, assets, keyword, rng],
  );
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      className={cx(
        'mx-auto size-24 rounded-2xl object-contain motion-reduce:hidden dark:bg-white/85',
        className,
      )}
    />
  );
}
