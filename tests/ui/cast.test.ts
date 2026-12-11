import { describe, expect, it } from 'vitest';
import { pickCast } from '../../src/ui/mascotAssets';

const SHIN = ['/s/a.gif', '/s/b.gif', '/s/c.gif'];
const CATS = ['/c/a.gif', '/c/b.gif', '/c/c.gif'];
const GUESTS = ['/d/a.gif', '/d/b.gif'];
const kinds = (c: ReturnType<typeof pickCast>) => c.map((m) => m.kind);

/** rng trả lần lượt các giá trị (lặp lại giá trị cuối). */
const seq = (...v: number[]) => {
  let i = 0;
  return () => v[Math.min(i++, v.length - 1)]!;
};

describe('pickCast', () => {
  it('rng = 0 cho cặp Shin + mèo như trước', () => {
    const c = pickCast({ shin: SHIN, cats: CATS, guests: GUESTS, catEnabled: true, rng: () => 0 });
    expect(kinds(c)).toEqual(['shin', 'cat']);
    expect(c[0]!.src).toBe('/s/a.gif');
    expect(c[1]!.src).toBe('/c/a.gif');
  });

  it('có nhiều bố cục khác nhau khi quét rng từ 0 đến 1', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const r = i / 100;
      seen.add(kinds(pickCast({ shin: SHIN, cats: CATS, guests: GUESTS, catEnabled: true, rng: seq(r, 0.1, 0.5, 0.9) })).join('+'));
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
    expect(seen.has('shin+cat')).toBe(true);
    expect(seen.has('cat+shin')).toBe(true);
    expect(seen.has('shin')).toBe(true);
    expect(seen.has('cat')).toBe(true);
    expect(seen.has('shin+cat+cat')).toBe(true);
    expect(seen.has('shin+guest')).toBe(true);
  });

  it('không bao giờ lặp cùng một ảnh trong một bố cục', () => {
    for (let i = 0; i < 200; i++) {
      const c = pickCast({ shin: SHIN, cats: CATS, guests: GUESTS, catEnabled: true, rng: seq(i / 200, 0, 0, 0) });
      const srcs = c.map((m) => m.src).filter(Boolean);
      expect(new Set(srcs).size).toBe(srcs.length);
    }
  });

  it('tắt mèo thì không có mèo trong mọi bố cục', () => {
    for (let i = 0; i < 100; i++) {
      const c = pickCast({ shin: SHIN, cats: CATS, guests: GUESTS, catEnabled: false, rng: seq(i / 100, 0.3) });
      expect(kinds(c)).not.toContain('cat');
      expect(kinds(c)).toContain('shin');
    }
  });

  it('chỉ có 1 ảnh mèo thì không ghép hai mèo; không có khách thì không có guest', () => {
    for (let i = 0; i < 100; i++) {
      const c = pickCast({ shin: SHIN, cats: ['/c/only.gif'], guests: [], catEnabled: true, rng: seq(i / 100, 0.2) });
      expect(kinds(c).filter((k) => k === 'cat').length).toBeLessThanOrEqual(1);
      expect(kinds(c)).not.toContain('guest');
    }
  });

  it('không có ảnh Shin thì Shin có src null (dùng SVG gốc)', () => {
    const c = pickCast({ shin: [], cats: CATS, guests: [], catEnabled: true, rng: () => 0 });
    expect(c[0]).toEqual({ kind: 'shin', src: null });
  });
});

import { moodForScore } from '../../src/ui/mascotAssets';

describe('moodForScore', () => {
  it('chia theo mốc 80% và 50%', () => {
    expect(moodForScore(8, 10)).toBe('goal');
    expect(moodForScore(7, 10)).toBe('correct');
    expect(moodForScore(5, 10)).toBe('correct');
    expect(moodForScore(4, 10)).toBe('wrong');
    expect(moodForScore(0, 10)).toBe('wrong');
  });
  it('không có câu nào thì chào', () => {
    expect(moodForScore(0, 0)).toBe('greet');
  });
});
