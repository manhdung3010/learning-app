import type { CSSProperties } from 'react';
import { SHEET_FRAMES, catSheetUrl, type SheetName } from './pixelCatAssets';
import type { CatState } from './pixelCatPlan';

/** Mỗi trạng thái dùng sheet nào, có lặp không, và một vòng hoạt họa kéo dài bao lâu (ms). */
export const VIEW: Record<CatState, { sheet: SheetName; loop: boolean; ms: number }> = {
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

export const moving = (s: CatState) => s === 'roam' || s === 'chase';

/** Lớp hoạt họa + style (ảnh sheet, số khung, thời lượng) của mèo `id` ở trạng thái `state`. */
export function spriteView(id: number, state: CatState): { sheet: SheetName; anim: string; style: CSSProperties } {
  const view = VIEW[state];
  const frames = SHEET_FRAMES[view.sheet];
  const anim = frames === 1 ? 'pcat-still' : view.loop ? 'pcat-loop' : 'pcat-once';
  const style = {
    backgroundImage: `url("${catSheetUrl(id, view.sheet)}")`,
    '--frames': frames,
    // lặp: đi qua đủ N khung; chạy một lần: dừng ở khung cuối nên chỉ nhảy N-1 bước
    '--steps': view.loop ? frames : frames - 1,
    '--span': view.loop ? frames : frames - 1,
    '--ms': `${view.ms}ms`,
  } as CSSProperties;
  return { sheet: view.sheet, anim, style };
}
