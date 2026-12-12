/** Số khung (ngang, mỗi khung 50×50 px) của từng sheet trong gói Pet Cats Pack. */
export const SHEET_FRAMES = {
  idle: 10,
  run: 8,
  sitting: 1,
  laying: 8,
  sleeping1: 1,
  stretching: 13,
  meow: 4,
  licking1: 5,
  licking2: 5,
} as const;

export type SheetName = keyof typeof SHEET_FRAMES;

const RAW = import.meta.glob<string>('/assets/pixelcat/cat-*/*.png', { eager: true, import: 'default' });

const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(RAW)) {
  const m = /cat-(\d+)\/Cat-\d+-([A-Za-z0-9]+)\.png$/.exec(path);
  if (m) URLS.set(`${m[1]}:${m[2]!.toLowerCase()}`, url);
}

/** URL sheet của mèo `id` (1–6); `undefined` nếu thiếu ảnh. */
export function catSheetUrl(id: number, sheet: SheetName): string | undefined {
  return URLS.get(`${id}:${sheet}`);
}

const SHEETS = Object.keys(SHEET_FRAMES) as SheetName[];

/** Các mèo có đủ mọi sheet cần dùng (thiếu ảnh thì mèo đó không được chọn). */
export const AVAILABLE_CAT_IDS: readonly number[] = [1, 2, 3, 4, 5, 6].filter((id) => SHEETS.every((s) => URLS.has(`${id}:${s}`)));
