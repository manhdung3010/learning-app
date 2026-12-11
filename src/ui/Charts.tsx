import { formatDateVi } from '../domain/format';
import type { AccuracyPoint, DailyTimePoint, HeatmapCell } from '../domain/stats';
import { cx } from './cx';

const HEAT_BG: Record<HeatmapCell['level'], string> = {
  0: 'bg-heat-0',
  1: 'bg-heat-1',
  2: 'bg-heat-2',
  3: 'bg-heat-3',
  4: 'bg-heat-4',
};

export function AccuracyChart({ points }: { points: AccuracyPoint[] }) {
  if (points.length === 0) {
    return <p className="text-sm font-bold text-ink-soft">Chưa có phiên học nào trong 14 ngày qua.</p>;
  }
  const w = 320;
  const h = 130;
  const padX = 24;
  const padY = 16;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const coords = points.map((p, i) => {
    const x = points.length === 1 ? padX + innerW / 2 : padX + (i / (points.length - 1)) * innerW;
    const y = padY + innerH - (Math.min(100, Math.max(0, p.pct)) / 100) * innerH;
    return { ...p, x, y };
  });
  const line = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const summary = coords.map((c) => `${formatDateVi(c.date)}: ${c.pct}%`).join('; ');

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={`Biểu đồ tỉ lệ đúng theo thời gian: ${summary}`}
        className="h-36 w-full overflow-visible"
      >
        {[0, 50, 100].map((v) => {
          const y = padY + innerH - (v / 100) * innerH;
          return (
            <g key={v}>
              <line x1={padX} y1={y} x2={w - padX} y2={y} stroke="var(--line)" strokeDasharray="3 3" />
              <text x={0} y={y + 4} fontSize="10" fontWeight="700" fill="var(--ink-soft)">{v}%</text>
            </g>
          );
        })}
        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--primary)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={line}
          />
        )}
        {coords.map((c) => (
          <circle key={c.date} cx={c.x} cy={c.y} r="5" fill="var(--orange)" stroke="var(--surface)" strokeWidth="2">
            <title>{`${formatDateVi(c.date)}: ${c.pct}% (${c.correct}/${c.total})`}</title>
          </circle>
        ))}
      </svg>
      <div className="flex justify-between text-xs font-extrabold text-ink-soft">
        <span>{formatDateVi(points[0]!.date)}</span>
        <span>{formatDateVi(points[points.length - 1]!.date)}</span>
      </div>
    </div>
  );
}

export function StudyHeatmap({ cells }: { cells: HeatmapCell[] }) {
  const activeDays = cells.filter((c) => c.count > 0).length;
  const weeks: HeatmapCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <div className="space-y-2">
      <div
        role="img"
        aria-label={`Lịch học ${weeks.length} tuần gần nhất: ${activeDays} ngày có học`}
        className="grid gap-1.5 overflow-x-auto pb-1"
        style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}
      >
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-rows-7 gap-1.5">
            {week.map((c) => (
              <div
                key={c.date}
                title={`${formatDateVi(c.date)}: ${c.count} câu`}
                className={cx('aspect-square min-w-3 rounded-md', HEAT_BG[c.level])}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between text-xs font-extrabold text-ink-soft">
        <span>{activeDays} ngày có học</span>
        <div className="flex items-center gap-1" aria-hidden="true">
          <span>Ít</span>
          {([0, 1, 2, 3, 4] as const).map((lv) => (
            <span key={lv} className={cx('inline-block size-3 rounded-sm', HEAT_BG[lv])} />
          ))}
          <span>Nhiều</span>
        </div>
      </div>
    </div>
  );
}

export function DailyTimeChart({ points }: { points: DailyTimePoint[] }) {
  const maxMin = Math.max(1, ...points.map((p) => p.minutes));
  const totalMin = points.reduce((s, p) => s + p.minutes, 0);
  const w = 320;
  const h = 110;
  const barGap = 4;
  const barW = Math.max(6, (w - barGap * (points.length - 1)) / Math.max(1, points.length));

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={`Thời gian học ${points.length} ngày qua: tổng ${totalMin} phút`}
        className="h-28 w-full"
      >
        {points.map((p, i) => {
          const barH = p.minutes === 0 ? 4 : Math.max(8, (p.minutes / maxMin) * (h - 16));
          const x = i * (barW + barGap);
          const y = h - barH;
          return (
            <rect
              key={p.date}
              x={x}
              y={y}
              width={barW}
              height={barH}
              rx={barW / 3}
              fill={p.minutes > 0 ? 'var(--blue)' : 'var(--surface-2)'}
            >
              <title>{`${formatDateVi(p.date)}: ${p.minutes} phút`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="flex justify-between text-xs font-extrabold text-ink-soft">
        <span>{points[0] ? formatDateVi(points[0].date) : ''}</span>
        <span>Tổng {totalMin} phút</span>
        <span>{points[points.length - 1] ? formatDateVi(points[points.length - 1]!.date) : ''}</span>
      </div>
    </div>
  );
}
