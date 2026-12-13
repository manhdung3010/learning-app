import { useEffect, useRef, useState } from 'react';

/** Đồng hồ đếm ngược cho một câu (chế độ Bấm giờ). Gắn `key` theo câu để đặt lại. */
export function QuestionTimer({
  seconds,
  active,
  onExpire,
}: {
  seconds: number;
  active: boolean;
  onExpire: () => void;
}) {
  const [left, setLeft] = useState(seconds);
  const latest = useRef(onExpire);
  useEffect(() => {
    latest.current = onExpire;
  });
  useEffect(() => {
    if (!active) return;
    const end = Date.now() + seconds * 1000;
    let fired = false;
    const t = setInterval(() => {
      const rest = Math.max(0, end - Date.now());
      setLeft(Math.ceil(rest / 1000));
      if (rest <= 0 && !fired) {
        fired = true;
        clearInterval(t);
        latest.current();
      }
    }, 250);
    return () => clearInterval(t);
  }, [seconds, active]);

  return (
    <span
      role="timer"
      aria-label="Thời gian còn lại của câu"
      className={`rounded-full px-3 py-1 text-sm font-black tabular-nums ${left <= 5 ? 'bg-bad-bg text-red' : 'bg-surface-2 text-ink'}`}
    >
      {left}s
    </span>
  );
}
