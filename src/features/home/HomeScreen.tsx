import { useMemo, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import {
  buildReviewQueue,
  countBySource,
  scoreOutOf10,
  practiceConfigToParams,
} from '../../domain/session';
import {
  bestExamScore,
  computeBreakdown,
  computeEffectiveStreak,
  countAnsweredToday,
  countQuestionsAnsweredToday,
  daysSinceStudy,
  needsBackupReminder,
} from '../../domain/stats';
import { Button, Card, ProgressBar } from '../../ui/Clay';
import { CountUp } from '../../ui/CountUp';
import { Icon } from '../../ui/Icon';
import { Mascot } from '../../ui/Mascot';
import { pickGreetingLine, type MascotState } from '../../ui/mascotAssets';
import { WelcomeScreen } from '../welcome/WelcomeScreen';
import { DecorSticker } from '../../ui/DecorSticker';

export function HomeScreen() {
  const { questions, progress, attempts, settings, today } = useAppData();
  const [hideBackupHint, setHideBackupHint] = useState(false);
  const streak = computeEffectiveStreak(settings.lastStudyDate, settings.streak, today);
  // today: làm mới câu chào mỗi ngày
  const greeting = useMemo(() => pickGreetingLine(new Date(), streak), [streak, today]);

  if (questions.length === 0) return <WelcomeScreen />;

  const due = buildReviewQueue(questions, progress, today).length;
  const breakdown = computeBreakdown(questions, progress);
  const answeredToday = Math.max(
    countAnsweredToday(attempts, today),
    countQuestionsAnsweredToday(progress, today),
  );
  const dailyGoal = Math.max(1, settings.dailyGoal);
  const goalReached = answeredToday >= dailyGoal;
  const gapDays = daysSinceStudy(settings.lastStudyDate, today);
  const bestExam = bestExamScore(attempts);
  const counts = countBySource(questions, progress);
  const showBackupBanner =
    !hideBackupHint && needsBackupReminder(settings, attempts, questions.length, Date.now());

  const mascotState: MascotState = goalReached
    ? 'goal'
    : gapDays !== null && gapDays >= 2
      ? 'sleepy'
      : 'greet';

  const mascotMessage = goalReached
    ? `Tuyệt vời! Bạn đã hoàn thành ${answeredToday}/${dailyGoal} câu mục tiêu hôm nay.`
    : gapDays !== null && gapDays >= 2
      ? `Đã ${gapDays} ngày chưa ôn rồi đó! Làm nhanh vài câu để giữ nhịp nhé.`
      : due > 0
        ? `Hôm nay có ${due} câu đến hạn ôn — xử lý trước cho nhẹ đầu nào!`
        : greeting;

  const masteredPct = breakdown.total === 0 ? 0 : Math.round((breakdown.mastered / breakdown.total) * 100);
  const learningPct = breakdown.total === 0 ? 0 : Math.round((breakdown.learning / breakdown.total) * 100);
  const unseenPct = Math.max(0, 100 - masteredPct - learningPct);

  function continueStudy() {
    if (counts.unseen > 0) {
      navigate(
        '/practice/run',
        practiceConfigToParams({
          source: 'unseen',
          order: 'sequential',
          count: Math.max(1, settings.newPerDay),
        }),
      );
      return;
    }
    if (due > 0) {
      navigate('/review/run');
      return;
    }
    navigate('/practice');
  }

  return (
    <div className="space-y-4">
      {showBackupBanner && (
        <div
          role="region"
          aria-label="Nhắc sao lưu dữ liệu"
          className="clay flex flex-wrap items-center justify-between gap-3 bg-yellow p-4 text-night"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <Icon name="shield" className="mt-0.5 size-5" />
            <p className="text-sm font-extrabold">
              {settings.lastBackupAt === null
                ? 'Bạn chưa từng xuất file sao lưu. Hãy lưu một bản dự phòng để tránh mất tiến độ.'
                : 'Đã hơn 7 ngày chưa sao lưu dữ liệu. Xuất một bản mới cho an toàn nhé!'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="soft" onClick={() => navigate('/settings')}>
              Sao lưu ngay
            </Button>
            <button
              type="button"
              onClick={() => setHideBackupHint(true)}
              aria-label="Ẩn lời nhắc sao lưu"
              className="grid size-11 place-items-center rounded-full bg-white/40 text-night"
            >
              <Icon name="x" className="size-4" />
            </button>
          </div>
        </div>
      )}

      <Card className="space-y-4">
        <DecorSticker />
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <h1 className="whitespace-nowrap text-2xl font-black">Hôm nay</h1>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-2 px-3 py-1 text-sm font-extrabold text-primary">
            <Icon name="flame" className="size-4" />
            Chuỗi {streak} ngày
          </span>
        </div>

        <Mascot state={mascotState} message={mascotMessage} size="sm" />

        <div className="space-y-1.5">
          <div className="flex justify-between text-sm font-extrabold">
            <span>Mục tiêu ngày</span>
            <span className="tabular-nums text-primary">{answeredToday}/{dailyGoal} câu</span>
          </div>
          <ProgressBar
            value={answeredToday}
            max={dailyGoal}
            label="Tiến độ mục tiêu ngày"
            tone={goalReached ? 'green' : 'orange'}
          />
        </div>

        <p className="text-sm font-bold text-ink-soft">
          <strong className="text-ink">{due}</strong> câu đến hạn ôn ·{' '}
          <strong className="text-ink">{counts.unseen}</strong> câu chưa làm ·{' '}
          <strong className="text-ink">{questions.length}</strong> câu trong thư viện
        </p>

        <div className="flex flex-wrap gap-3">
          <Button variant="primary" className="flex-1" onClick={continueStudy}>
            Học tiếp
          </Button>
          <Button variant="orange" className="flex-1" onClick={() => navigate('/review')}>
            Ôn câu đến hạn ({due})
          </Button>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">Tiến độ tổng</h2>
          <span className="text-sm font-extrabold text-ink-soft">{masteredPct}% đã thuộc</span>
        </div>
        <div
          role="img"
          aria-label={`Tiến độ tổng: ${breakdown.mastered} đã thuộc, ${breakdown.learning} đang học, ${breakdown.unseen} chưa học`}
          className="clay-inset flex h-4 w-full overflow-hidden bg-surface-2"
        >
          <div className="h-full bg-green" style={{ width: `${masteredPct}%` }} />
          <div className="h-full bg-yellow" style={{ width: `${learningPct}%` }} />
          <div className="h-full bg-surface-2" style={{ width: `${unseenPct}%` }} />
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-xs font-extrabold">
          <div className="rounded-2xl bg-surface-2 p-2.5">
            <p className="text-lg font-black text-ink">{breakdown.unseen}</p>
            <p className="text-ink-soft">Chưa học</p>
          </div>
          <div className="rounded-2xl bg-surface-2 p-2.5">
            <p className="text-lg font-black text-ink">{breakdown.learning}</p>
            <p className="text-ink-soft">Đang học</p>
          </div>
          <div className="rounded-2xl bg-ok-bg p-2.5">
            <p className="text-lg font-black text-ink">{breakdown.mastered}</p>
            <p className="text-ink-soft">Đã thuộc</p>
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon name="trophy" className="size-5 text-primary" />
          <h2 className="text-lg font-black">Thành tích của bạn</h2>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="clay-inset bg-surface-2 p-3">
            <p className="text-2xl font-black tabular-nums text-primary"><CountUp value={streak} /></p>
            <p className="text-xs font-extrabold text-ink-soft">Chuỗi ngày</p>
          </div>
          <div className="clay-inset bg-surface-2 p-3">
            <p className="text-2xl font-black tabular-nums text-ink"><CountUp value={breakdown.mastered} /></p>
            <p className="text-xs font-extrabold text-ink-soft">Số câu thuộc</p>
          </div>
          <div className="clay-inset bg-surface-2 p-3">
            <p className="text-2xl font-black tabular-nums text-ink">
              {bestExam ? <CountUp value={scoreOutOf10(bestExam.score, bestExam.total)} decimals={1} /> : '—'}
            </p>
            <p className="text-xs font-extrabold text-ink-soft">Điểm thi cao nhất</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
