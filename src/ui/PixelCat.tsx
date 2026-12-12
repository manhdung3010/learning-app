import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { motionAllowed } from './motion';
import { AVAILABLE_CAT_IDS, SHEET_FRAMES, catSheetUrl, type SheetName } from './pixelCatAssets';
import { catStateNext, nextDueMs, pickCats, type CatState, type CatStep } from './pixelCatPlan';
import { YarnBall } from './YarnBall';

/** Mỗi trạng thái dùng sheet nào, có lặp không, và một vòng hoạt họa kéo dài bao lâu (ms). */
const VIEW: Record<CatState, { sheet: SheetName; loop: boolean; ms: number }> = {
  idle: { sheet: 'idle', loop: true, ms: 1200 },
  pounce: { sheet: 'meow', loop: false, ms: 700 },
  settle: { sheet: 'laying', loop: false, ms: 900 },
  sleep: { sheet: 'sleeping1', loop: true, ms: 2400 },
  wake: { sheet: 'stretching', loop: false, ms: 1000 },
  lick1: { sheet: 'licking1', loop: false, ms: 1500 },
  lick2: { sheet: 'licking2', loop: false, ms: 1500 },
  meow: { sheet: 'meow', loop: false, ms: 700 },
  stretch: { sheet: 'stretching', loop: false, ms: 1000 },
  play: { sheet: 'run', loop: true, ms: 560 },
};

/**
 * Nhóm 2–3 con mèo pixel chơi chung một cuộn len ở góc dưới, TỰ chạy theo thời gian (không phụ thuộc cuộn trang):
 * ngồi rảnh một lúc thì tự liếm lông/meo/vươn vai/chạy chơi len (con dẫn đầu chơi xong thì vồ), thỉnh thoảng nằm xuống ngủ rồi thức dậy.
 * Một setTimeout duy nhất cho cả nhóm, hẹn đúng mốc đổi trạng thái kế tiếp; tab ẩn thì dừng.
 * Không hiện khi giảm chuyển động, khi tắt "Hình trang trí"/"Hiệu ứng động", hay thiếu ảnh.
 */
export function PixelCat({ show, rng = Math.random }: { show?: boolean; rng?: () => number }) {
  const appData = useOptionalAppData();
  const enabled = show ?? (appData ? !appData.loading && appData.settings.showDecor !== false && appData.settings.showFx !== false : true);
  // Chọn nhóm mèo đúng một lần cho mỗi lần mở app: cố ý để mảng phụ thuộc rỗng, đổi `rng` về sau không chọn lại.
  const specs = useMemo(() => pickCats(rng, AVAILABLE_CAT_IDS), []);
  // Lớp `reduce-motion` chỉ được Shell gắn sau khi con render xong, nên phải đọc thẳng cài đặt để phản ứng ngay.
  const ok = enabled && appData?.settings.reducedMotion !== true && specs.length > 0 && motionAllowed();
  const [steps, setSteps] = useState<readonly CatStep[]>(() => specs.map(() => ({ state: 'idle', since: 0 })));

  useEffect(() => {
    if (!ok) return;
    let cur: readonly CatStep[] = specs.map(() => ({ state: 'idle' as const, since: performance.now() }));
    setSteps(cur);
    let timer: ReturnType<typeof setTimeout> | undefined;

    const clear = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };
    const tick = () => {
      clear();
      if (document.hidden) return;
      const now = performance.now();
      // Chỉ gieo `rng` cho con đang idle đã tới hạn chọn việc; các con khác không tiêu số ngẫu nhiên.
      const next = cur.map((c, i) => {
        const spec = specs[i]!;
        const picking = c.state === 'idle' && now - c.since >= spec.actAfterMs;
        return catStateNext(c, { now, roll: picking ? rng() : 0, lead: i === 0, actAfterMs: spec.actAfterMs, napMs: spec.napMs });
      });
      if (next.some((n, i) => n !== cur[i])) {
        cur = next;
        setSteps(next);
      }
      // Luôn đúng một timer chờ; tối thiểu 16 ms để mốc "tới hạn ngay" không thành vòng lặp bận.
      timer = setTimeout(tick, Math.max(16, nextDueMs(cur, specs, now) + 16));
    };
    const onVisibility = () => {
      if (document.hidden) clear();
      else tick();
    };

    document.addEventListener('visibilitychange', onVisibility);
    // Tab đang ẩn thì chưa đặt timer: visibilitychange → tick() sẽ lo.
    if (!document.hidden) timer = setTimeout(tick, Math.max(16, nextDueMs(cur, specs, performance.now()) + 16));
    return () => {
      clear();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ok, specs]);

  if (!ok) return null;
  return (
    <div aria-hidden="true" className="pcat-row pointer-events-none" data-play={steps.some((c) => c.state === 'play') ? '1' : undefined}>
      <YarnBall bounce={steps[0]?.state === 'pounce'} />
      {steps.map((c, i) => {
        const view = VIEW[c.state];
        const frames = SHEET_FRAMES[view.sheet];
        const spec = specs[i]!;
        const anim = frames === 1 ? 'pcat-still' : view.loop ? 'pcat-loop' : 'pcat-once';
        const style = {
          backgroundImage: `url("${catSheetUrl(spec.id, view.sheet)}")`,
          '--frames': frames,
          // lặp: đi qua đủ N khung; chạy một lần: dừng ở khung cuối nên chỉ nhảy N-1 bước
          '--steps': view.loop ? frames : frames - 1,
          '--span': view.loop ? frames : frames - 1,
          '--ms': `${view.ms}ms`,
          '--oy': `${spec.offsetY}px`,
        } as CSSProperties;
        return (
          <div
            key={`${i}-${c.state}`}
            data-state={c.state}
            className={`pcat ${anim}${c.state === 'sleep' ? ' pcat-breathe' : ''}${i === 2 ? ' pcat-third' : ''}`}
            style={style}
          />
        );
      })}
    </div>
  );
}
