import { describe, expect, it } from 'vitest';
import { hrefFor, parseHash } from '../../src/app/route';
import { activeTab, isFullscreen } from '../../src/app/nav';

describe('parseHash', () => {
  it('rỗng hoặc # về gốc', () => {
    expect(parseHash('').path).toBe('/');
    expect(parseHash('#').path).toBe('/');
    expect(parseHash('#/').path).toBe('/');
  });
  it('chuẩn hoá dấu gạch chéo và tách query', () => {
    const r = parseHash('#/practice//run/?src=wrong&n=10');
    expect(r.path).toBe('/practice/run');
    expect(r.params.get('src')).toBe('wrong');
    expect(r.params.get('n')).toBe('10');
  });
});

describe('hrefFor', () => {
  it('ghép path và params', () => {
    expect(hrefFor('/exam')).toBe('#/exam');
    expect(hrefFor('/practice/run', { src: 'all', n: '20' })).toBe('#/practice/run?src=all&n=20');
    expect(hrefFor('/x', new URLSearchParams())).toBe('#/x');
  });
});

describe('nav', () => {
  it('trang con thuộc tab Luyện tập', () => {
    for (const p of ['/practice', '/practice/run', '/flashcard', '/flashcard/run', '/library', '/import']) {
      expect(activeTab(p)).toBe('/practice');
    }
    expect(activeTab('/exam/run')).toBe('/exam');
    expect(activeTab('/review')).toBe('/review');
    expect(activeTab('/stats')).toBe('/stats');
    expect(activeTab('/')).toBe('/');
    expect(activeTab('/khong-co')).toBe('/');
  });
  it('màn hình làm bài ẩn thanh điều hướng', () => {
    expect(isFullscreen('/practice/run')).toBe(true);
    expect(isFullscreen('/exam/run')).toBe(true);
    expect(isFullscreen('/review/run')).toBe(true);
    expect(isFullscreen('/flashcard/run')).toBe(true);
    expect(isFullscreen('/exam')).toBe(false);
    expect(isFullscreen('/x/run')).toBe(false);
  });
});
