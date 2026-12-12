import type { CSSProperties } from 'react';

/** Cuộn len 12×12 ô: o = viền, f = len, d = sợi sẫm, h = điểm sáng, t = đuôi chỉ. */
const ROWS = [
  '....oooo....',
  '..oofffhoo..',
  '.offfhfffffo',
  'ofdffffdffdo',
  'offdfffffdfo',
  'offfdffffdfo',
  'offffdffdffo',
  'ofdfffdffffo',
  '.ofdffffdfo.',
  '..oofdfffoo.',
  '....ooooo.tt',
  '..........t.',
] as const;

const CELLS = ROWS.flatMap((row, y) =>
  [...row].flatMap((ch, x) => (ch === '.' ? [] : [{ key: `${x}-${y}`, x, y, cls: ch === 't' ? 'y-f' : `y-${ch}` }])),
);

/**
 * Cuộn len pixel dùng chung cho cả nhóm mèo. Bên ngoài (`.pcat-ball`) lo vị trí; ở đây chỉ lo nảy vòng cung
 * và quay từng nấc 45° suốt quãng lăn `travelMs`. Nơi gọi đặt `key={kick}` để mỗi cú đá chạy lại hoạt họa;
 * số nấc quay là `--spin-n` nên hoạt họa tự dừng, không cần timer.
 */
export function YarnBall({ moving = false, travelMs = 0 }: { moving?: boolean; travelMs?: number }) {
  const style = { '--travel': `${Math.round(travelMs)}ms`, '--spin-n': Math.max(1, Math.ceil(travelMs / 600)) } as CSSProperties;
  return (
    <div className="pcat-yarn" data-moving={moving ? '1' : '0'} style={style}>
      <svg viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
        {CELLS.map((c) => (
          <rect key={c.key} x={c.x} y={c.y} width="1" height="1" className={c.cls} />
        ))}
      </svg>
    </div>
  );
}
