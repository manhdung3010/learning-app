import { describe, expect, it } from 'vitest';
import { AVAILABLE_CAT_IDS, SHEET_FRAMES, catSheetUrl, type SheetName } from '../../src/ui/pixelCatAssets';

describe('pixelCatAssets', () => {
  it('đủ 6 mèo, mỗi mèo đủ 9 sheet', () => {
    expect(AVAILABLE_CAT_IDS).toEqual([1, 2, 3, 4, 5, 6]);
    for (const id of AVAILABLE_CAT_IDS) {
      for (const sheet of Object.keys(SHEET_FRAMES) as SheetName[]) {
        const url = catSheetUrl(id, sheet);
        expect(url, `cat-${id} ${sheet}`).toBeTruthy();
        expect(url).toMatch(/\.png/i);
      }
    }
  });
  it('số khung khớp gói gốc', () => {
    expect(SHEET_FRAMES).toEqual({ idle: 10, run: 8, sitting: 1, laying: 8, sleeping1: 1, stretching: 13, meow: 4, licking1: 5, licking2: 5 });
  });
  it('tra mèo/sheet không có thì trả undefined', () => {
    expect(catSheetUrl(99, 'run')).toBeUndefined();
  });
});
