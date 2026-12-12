import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useOptionalAppData } from '../app/AppData';
import { motionAllowed } from './motion';
import { AVAILABLE_CAT_IDS, SHEET_FRAMES, catSheetUrl, type SheetName } from './pixelCatAssets';
import { clampGroup, initialGroup, nextDueMs, pickCats, stepGroup, type Area, type CatState, type Group } from './pixelCatPlan';
import { YarnBall } from './YarnBall';

/** Mỗi trạng thái dùng sheet nào, có lặp không, và một vòng hoạt họa kéo dài bao lâu (ms). */
const VIEW: Record<CatState, { sheet: SheetName; loop: boolean; ms: number }> = {
  idle: { sheet: 'idle', loop: true, ms: 1200 },
  roam: { sheet: 'run', loop: true, ms: 560 },
  chase: { sheet: 'run', loop: true, ms: 560 },
  pounce: { sheet: 'meow', loop: false, ms: 700 },
  settle: { sheet: 'laying', loop: false, ms: 900 },
  sleep: { sheet: 'sleeping1', loop: true, ms: 2400 },
  wake: { sheet: 'stretching', loop: false, ms: 1000 },
  lick1: { sheet: 'licking1', loop: false, ms: 1500 },
  lick2: { sheet: 'licking2', loop: false, ms: 1500 },
  meow: { sheet: 'meow', loop: false, ms: 700 },
  stretch: { sheet: 'stretching', loop: false, ms: 1000 },
};

const moving = (s: CatState) => s === 'roam' || s === 'chase';

/** Đo vùng chơi từ lớp phủ (jsdom/chưa bố cục thì dùng cửa sổ): hộp mèo 50·k px, chân mèo cách đáy khung 18·k px. */
function measureArea(layer: HTMLElement | null): Area {
  const w = layer?.clientWidth || window.innerWidth;
  const h = layer?.clientHeight || window.innerHeight;
  const k = (layer && parseFloat(getComputedStyle(layer).getPropertyValue('--k'))) || 3;
  return { maxX: Math.max(0, w - 50 * k), maxY: Math.max(0, h - 50 * k + 18 * k) };
}

/**
 * Nhóm 2–3 con mèo pixel chạy nhảy KHẮP màn hình (lớp phủ trên nội dung) và đuổi một cuộn len, TỰ chạy theo thời gian:
 * ngồi rảnh một lúc thì tự liếm lông/meo/vươn vai, chạy tới điểm ngẫu nhiên, hoặc đuổi len rồi vồ (vồ thì đá len lăn đi chỗ khác);
 * thỉnh thoảng nằm xuống ngủ rồi thức dậy. Di chuyển bằng CSS transition (JS chỉ đặt đích và thời gian).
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
  const layerRef = useRef<HTMLDivElement>(null);
  const [group, setGroup] = useState<Group>(() => ({
    cats: specs.map(() => ({ state: 'idle' as const, since: 0, x: 0, y: 0, face: 1 as const })),
    ball: { x: 0, y: 0, since: 0, dur: 0, kick: 0 },
  }));

  useEffect(() => {
    if (!ok) return;
    let area = measureArea(layerRef.current);
    let cur = initialGroup(specs, performance.now(), rng, area);
    setGroup(cur);
    let timer: ReturnType<typeof setTimeout> | undefined;

    const clear = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };
    const tick = () => {
      clear();
      if (document.hidden) return;
      const now = performance.now();
      // Vùng chơi có thể đã đổi (resize): kéo vị trí vào trong rồi mới bước.
      const next = stepGroup(clampGroup(cur, area), specs, now, rng, area);
      if (next !== cur) {
        cur = next;
        setGroup(next);
      }
      // Luôn đúng một timer chờ; tối thiểu 16 ms để mốc "tới hạn ngay" không thành vòng lặp bận.
      timer = setTimeout(tick, Math.max(16, nextDueMs(cur, specs, now) + 16));
    };
    const onVisibility = () => {
      if (document.hidden) clear();
      else tick();
    };
    // Đổi cỡ cửa sổ: đo lại (rẻ, không theo từng khung hình) và kéo vị trí vào vùng mới; mỗi tick cũng kẹp lại cho chắc.
    const onResize = () => {
      area = measureArea(layerRef.current);
      const clamped = clampGroup(cur, area);
      if (clamped !== cur) {
        cur = clamped;
        setGroup(clamped);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize);
    // Tab đang ẩn thì chưa đặt timer: visibilitychange → tick() sẽ lo.
    if (!document.hidden) timer = setTimeout(tick, Math.max(16, nextDueMs(cur, specs, performance.now()) + 16));
    return () => {
      clear();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
  }, [ok, specs]);

  if (!ok) return null;
  const { ball } = group;
  return (
    <div ref={layerRef} aria-hidden="true" className="pcat-layer pointer-events-none">
      <div
        className="pcat-ball"
        data-kick={ball.kick}
        data-moving={ball.dur > 0 ? '1' : '0'}
        style={{ transform: `translate(${ball.x}px, ${ball.y}px)`, transitionDuration: `${ball.dur}ms` }}
      >
        <YarnBall key={ball.kick} moving={ball.kick > 0} travelMs={ball.dur} />
      </div>
      {group.cats.map((c, i) => {
        const view = VIEW[c.state];
        const frames = SHEET_FRAMES[view.sheet];
        const spec = specs[i]!;
        const anim = frames === 1 ? 'pcat-still' : view.loop ? 'pcat-loop' : 'pcat-once';
        const run = moving(c.state);
        const posStyle = { transform: `translate(${c.x}px, ${c.y}px)`, transitionDuration: run ? `${Math.round(c.dur ?? 0)}ms` : '0ms' } as CSSProperties;
        const style = {
          backgroundImage: `url("${catSheetUrl(spec.id, view.sheet)}")`,
          '--frames': frames,
          // lặp: đi qua đủ N khung; chạy một lần: dừng ở khung cuối nên chỉ nhảy N-1 bước
          '--steps': view.loop ? frames : frames - 1,
          '--span': view.loop ? frames : frames - 1,
          '--ms': `${view.ms}ms`,
        } as CSSProperties;
        return (
          // `.pcat-pos` chỉ khóa theo số thứ tự con để CSS transition không bị reset khi đổi trạng thái.
          <div key={i} className="pcat-pos" style={posStyle}>
            <div className="pcat-flip" style={{ '--face': c.face } as CSSProperties}>
              <div className={run ? 'pcat-hop' : undefined}>
                <div
                  key={`${i}-${c.state}`}
                  data-state={c.state}
                  className={`pcat ${anim}${c.state === 'sleep' ? ' pcat-breathe' : ''}${i === 2 ? ' pcat-third' : ''}`}
                  style={style}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
