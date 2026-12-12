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

/** Cuộn len pixel dùng chung cho cả nhóm mèo. Tự quay từng nấc khi `.pcat-row` có `data-play`, nảy khi `bounce`. */
export function YarnBall({ bounce = false }: { bounce?: boolean }) {
  return (
    <div className="pcat-yarn" data-bounce={bounce ? '1' : '0'}>
      <svg viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
        {CELLS.map((c) => (
          <rect key={c.key} x={c.x} y={c.y} width="1" height="1" className={c.cls} />
        ))}
      </svg>
    </div>
  );
}
