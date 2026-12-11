import { useEffect, useRef, useState } from 'react';
import { motionAllowed } from './motion';

/** Định dạng số kiểu Việt Nam: dấu phẩy cho phần thập phân. */
export function formatDecimalVi(n: number, decimals = 0): string {
  return n.toFixed(decimals).replace('.', ',');
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Số đếm tăng dần từ 0 (hoặc từ số đang hiện) lên giá trị đích.
 * Trợ năng luôn nhận giá trị đích ngay (số trung gian bị ẩn); xong thì chỉ còn một chữ số duy nhất trong DOM.
 * Giảm chuyển động hoặc giá trị không hợp lệ thì hiện thẳng giá trị đích.
 */
export function CountUp({
  value,
  decimals = 0,
  suffix = '',
  durationMs = 800,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  durationMs?: number;
}) {
  const target = Number.isFinite(value) ? value : 0;
  const [shown, setShown] = useState(0);
  const [running, setRunning] = useState(() => motionAllowed() && target !== 0);
  const shownRef = useRef(0);
  const first = useRef(true);

  useEffect(() => {
    if (!motionAllowed()) {
      shownRef.current = target;
      setShown(target);
      setRunning(false);
      return;
    }
    const from = first.current ? 0 : shownRef.current;
    first.current = false;
    if (from === target) {
      setRunning(false);
      return;
    }
    setRunning(true);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / Math.max(1, durationMs));
      const v = t >= 1 ? target : from + (target - from) * easeOutCubic(t);
      shownRef.current = v;
      setShown(v);
      if (t < 1) frame = requestAnimationFrame(tick);
      else setRunning(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  const final = formatDecimalVi(target, decimals) + suffix;
  if (!running) return <>{final}</>;
  return (
    <>
      <span aria-hidden="true">{formatDecimalVi(shown, decimals) + suffix}</span>
      <span className="sr-only">{final}</span>
    </>
  );
}
