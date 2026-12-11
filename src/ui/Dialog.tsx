import { useEffect, useId, useRef, type ReactNode } from 'react';

export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
    } else if (!open && el.open) {
      if (typeof el.close === 'function') el.close();
      else el.removeAttribute('open');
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
          <h2 id={titleId} className="text-xl font-black">{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
