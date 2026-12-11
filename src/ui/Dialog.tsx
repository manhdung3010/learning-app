import { useEffect, useId, useMemo, useRef, type ReactNode } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { pickModalArt } from './modalAssets';

const RAW_MODAL = import.meta.glob<string>(
  '/assets/modal/*.{png,webp,gif,svg,PNG,WEBP,GIF,SVG}',
  { eager: true, import: 'default' },
);
const BUNDLED_MODAL: string[] = Object.values(RAW_MODAL).sort();

export function Dialog({
  open,
  onClose,
  title,
  children,
  art,
  artAssets = BUNDLED_MODAL,
  artRng = Math.random,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Từ khóa chọn ảnh trong assets/modal theo tên file (vd. "sad", "sorry"). */
  art?: string;
  artAssets?: readonly string[];
  artRng?: () => number;
}) {
  const appData = useOptionalAppData();
  const artEnabled = appData?.settings.showDecor !== false;
  const artSrc = useMemo(
    () => (open && art && artEnabled ? pickModalArt(artAssets, art, artRng) : null),
    [open, art, artEnabled, artAssets, artRng],
  );
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
    } else if (!open && el.open) {
      // Giữ tiêu điểm nếu nơi khác đã nhận (vd. tiêu đề câu hỏi mới), nếu không trả về nút đã mở hộp.
      const before = document.activeElement;
      const keep = before instanceof HTMLElement && before !== document.body && !el.contains(before) ? before : null;
      if (typeof el.close === 'function') el.close();
      else el.removeAttribute('open');
      const target = keep ?? opener.current;
      if (target?.isConnected) target.focus({ preventScroll: true });
      opener.current = null;
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="clay m-auto max-h-[85dvh] w-[min(92vw,34rem)] overflow-y-auto bg-surface p-5 text-ink backdrop:bg-black/50"
    >
      {open && (
        <div className="space-y-4">
          {artSrc ? (
            <img
              src={artSrc}
              alt=""
              className="mx-auto size-24 rounded-2xl object-contain motion-reduce:hidden dark:bg-white/85"
            />
          ) : null}
          <h2 id={titleId} className="text-xl font-black">{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
