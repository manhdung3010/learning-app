import { useEffect, useRef } from 'react';

export interface QuestionKeyOptions {
  enabled: boolean;
  /** Cho phép chọn đáp án bằng phím 1–9 / A–D. */
  canPick: boolean;
  choiceCount: number;
  /** true: chỉ nhận phím số (Flashcard dùng 1/2/3), bỏ phím chữ A–D. */
  digitsOnly?: boolean;
  onPick: (index: number) => void;
  /** Enter khi tiêu điểm không nằm trên nút/ô nhập. */
  onEnter?: () => void;
  onFlag?: () => void;
  /** Space (lật flashcard). */
  onSpace?: () => void;
}

export function useQuestionKeys(opts: QuestionKeyOptions): void {
  const ref = useRef(opts);
  useEffect(() => {
    ref.current = opts;
  });
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      const o = ref.current;
      if (!o.enabled || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      const role = t?.getAttribute?.('role');
      const onChoice = tag === 'BUTTON' && (role === 'radio' || role === 'checkbox');
      const onButton = (tag === 'BUTTON' && !onChoice) || tag === 'A';
      const k = e.key.toLowerCase();
      if (o.canPick && k.length === 1) {
        const idx = /^[1-9]$/.test(k) ? Number(k) - 1 : o.digitsOnly ? -1 : 'abcd'.indexOf(k);
        if (idx >= 0 && idx < o.choiceCount) {
          e.preventDefault();
          o.onPick(idx);
          return;
        }
      }
      if (k === 'f' && o.onFlag) {
        e.preventDefault();
        o.onFlag();
      } else if (e.key === 'Enter' && o.onEnter && !onButton) {
        e.preventDefault();
        o.onEnter();
      } else if (e.key === ' ' && o.onSpace && !onButton) {
        e.preventDefault();
        o.onSpace();
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}
