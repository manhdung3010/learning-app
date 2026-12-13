import { useEffect, useRef } from 'react';

/** Thanh đếm ngược trước khi tự chuyển câu, kèm nút Tạm dừng/Tiếp tục. */
export function AutoNextBar({
  ms,
  paused,
  onElapsed,
  onTogglePause,
}: {
  ms: number;
  paused: boolean;
  onElapsed: () => void;
  onTogglePause: () => void;
}) {
  const latest = useRef(onElapsed);
  useEffect(() => {
    latest.current = onElapsed;
  });
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => latest.current(), ms);
    return () => clearTimeout(t);
  }, [ms, paused]);

  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        {!paused && (
          <div
            className="h-full rounded-full bg-primary"
            style={{ animation: `autonext-fill ${ms}ms linear forwards` }}
          />
        )}
      </div>
      <button
        type="button"
        onClick={onTogglePause}
        className="min-h-11 shrink-0 rounded-full bg-surface-2 px-4 text-sm font-extrabold text-ink"
      >
        {paused ? 'Tiếp tục' : 'Tạm dừng'}
      </button>
    </div>
  );
}
