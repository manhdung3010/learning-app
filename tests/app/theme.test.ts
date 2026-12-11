// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { applyTheme } from '../../src/app/theme';

describe('applyTheme', () => {
  it('light buộc sáng dù hệ thống tối', () => {
    const root = document.createElement('html');
    expect(applyTheme(root, { theme: 'light', fontScale: 1 }, true)).toBe(false);
    expect(root.classList.contains('dark')).toBe(false);
  });
  it('dark buộc tối', () => {
    const root = document.createElement('html');
    expect(applyTheme(root, { theme: 'dark', fontScale: 1 }, false)).toBe(true);
    expect(root.classList.contains('dark')).toBe(true);
  });
  it('system theo hệ thống', () => {
    const root = document.createElement('html');
    expect(applyTheme(root, { theme: 'system', fontScale: 1 }, true)).toBe(true);
    expect(applyTheme(root, { theme: 'system', fontScale: 1 }, false)).toBe(false);
    expect(root.classList.contains('dark')).toBe(false);
  });
  it('kẹp cỡ chữ trong 0.85–1.4 và bỏ giá trị không hợp lệ', () => {
    const root = document.createElement('html');
    applyTheme(root, { theme: 'light', fontScale: 3 }, false);
    expect(root.style.getPropertyValue('--font-scale')).toBe('1.4');
    applyTheme(root, { theme: 'light', fontScale: 0.1 }, false);
    expect(root.style.getPropertyValue('--font-scale')).toBe('0.85');
    applyTheme(root, { theme: 'light', fontScale: Number.NaN }, false);
    expect(root.style.getPropertyValue('--font-scale')).toBe('1');
  });
  it('bật tắt lớp reduce-motion theo reducedMotion', () => {
    const root = document.createElement('html');
    applyTheme(root, { theme: 'light', fontScale: 1, reducedMotion: true }, false);
    expect(root.classList.contains('reduce-motion')).toBe(true);
    applyTheme(root, { theme: 'light', fontScale: 1, reducedMotion: false }, false);
    expect(root.classList.contains('reduce-motion')).toBe(false);
  });
});
