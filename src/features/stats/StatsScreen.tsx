import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { practiceConfigToParams } from '../../domain/session';
import {
  accuracyOverTime,
  computeEffectiveStreak,
  dailyStudyHeatmap,
  dailyStudyTime,
  hardestQuestions,
  overallAccuracy,
  slowestQuestions,
} from '../../domain/stats';
import { AccuracyChart, DailyTimeChart, StudyHeatmap } from '../../ui/Charts';
import { Button, Card } from '../../ui/Clay';
import { CountUp } from '../../ui/CountUp';
import { EmptyState } from '../../ui/EmptyState';
import { DecorSticker } from '../../ui/DecorSticker';

function formatSecondsVi(ms: number): string {
  return `${(ms / 1000).toFixed(1).replace('.', ',')} giây`;
}

export function StatsScreen() {
  const { questions, progress, attempts, settings, today } = useAppData();
  const completed = attempts.filter((a) => !a.inProgress);

  if (questions.length === 0 || completed.length === 0) {
    return (
      <EmptyState
        title="Thống kê"
        body={
          questions.length === 0
            ? 'Chưa có lịch sử học. Hãy vào Tài nguyên nạp bộ đề rồi làm thử vài câu để xem tiến độ của bạn.'
            : 'Chưa có lịch sử học. Hãy hoàn thành một phiên luyện tập, ôn tập hoặc thi thử để xem biểu đồ.'
        }
        action={
          <Button variant="orange" onClick={() => navigate(questions.length === 0 ? '/import' : '/practice')}>
            {questions.length === 0 ? 'Tài nguyên' : 'Luyện tập ngay'}
          </Button>
        }
      />
    );
  }

  const acc = overallAccuracy(completed);
  const streak = computeEffectiveStreak(settings.lastStudyDate, settings.streak, today);
  const accSeries = accuracyOverTime(completed, 14, today);
  const heatCells = dailyStudyHeatmap(completed, 12, today);
  const timeSeries = dailyStudyTime(completed, 14, today);
  const weekMinutes = dailyStudyTime(completed, 7, today).reduce((s, p) => s + p.minutes, 0);
  const hardest = hardestQuestions(questions, progress, 5);
  const slowest = slowestQuestions(questions, progress, 5);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Thống kê</h1>

      <div className="grid grid-cols-3 gap-2.5 text-center">
        <Card className="p-3.5">
          <p className="text-2xl font-black tabular-nums text-primary"><CountUp value={acc.pct} suffix="%" /></p>
          <p className="text-xs font-extrabold text-ink-soft">Tỉ lệ đúng ({acc.correct}/{acc.total})</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-2xl font-black tabular-nums text-ink"><CountUp value={streak} /></p>
          <p className="text-xs font-extrabold text-ink-soft">Chuỗi ngày</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-2xl font-black tabular-nums text-ink"><CountUp value={weekMinutes} suffix="p" /></p>
          <p className="text-xs font-extrabold text-ink-soft">7 ngày qua</p>
        </Card>
      </div>

      <Card className="space-y-3">
        <DecorSticker />
        <h2 className="text-lg font-black">Tỉ lệ đúng theo thời gian (14 ngày)</h2>
        <AccuracyChart points={accSeries} />
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-black">Lịch học 12 tuần qua</h2>
        <StudyHeatmap cells={heatCells} />
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-black">Thời gian học theo ngày (14 ngày)</h2>
        <DailyTimeChart points={timeSeries} />
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">Câu hay sai nhất</h2>
          {hardest.length > 0 && (
            <Button
              size="sm"
              variant="orange"
              onClick={() =>
                navigate(
                  '/practice/run',
                  practiceConfigToParams({ source: 'wrong', order: 'shuffle', count: 20 }),
                )
              }
            >
              Luyện câu hay sai
            </Button>
          )}
        </div>
        {hardest.length === 0 ? (
          <p className="text-sm font-bold text-ink-soft">Chưa có câu nào bị làm sai.</p>
        ) : (
          <ul className="space-y-2.5">
            {hardest.map(({ question, progress: p }) => (
              <li key={question.id} className="clay-inset bg-surface-2 p-3">
                <p className="line-clamp-2 font-bold">{question.text}</p>
                <p className="mt-1 text-xs font-extrabold text-ink-soft">
                  Sai {p.wrong} lần · Đúng {p.correct} lần
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-black">Câu trả lời chậm nhất</h2>
        {slowest.length === 0 ? (
          <p className="text-sm font-bold text-ink-soft">Chưa đủ dữ liệu thời gian trả lời.</p>
        ) : (
          <ul className="space-y-2.5">
            {slowest.map(({ question, progress: p }) => (
              <li key={question.id} className="clay-inset flex items-start justify-between gap-3 bg-surface-2 p-3">
                <p className="line-clamp-2 flex-1 font-bold">{question.text}</p>
                <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-extrabold tabular-nums text-primary">
                  {formatSecondsVi(p.avgMs)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
