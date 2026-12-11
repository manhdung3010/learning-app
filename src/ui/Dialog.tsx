import { useEffect, useId, useRef, type ReactNode } from 'react';
import { ModalArt } from './ModalArt';

export function Dialog({
  open,
  onClose,
  title,
  children,
  art,
  artAssets,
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
          {art ? <ModalArt keyword={art} assets={artAssets} rng={artRng} /> : null}
          <h2 id={titleId} className="text-xl font-black">{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
