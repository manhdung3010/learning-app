// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { navigate } from '../../src/app/route';

describe('navigate', () => {
  it('replace: đổi hash mà không thêm mục lịch sử', () => {
    window.location.hash = '#/a';
    const len = window.history.length;
    navigate('/b', { id: '1' }, { replace: true });
    expect(window.location.hash).toBe('#/b?id=1');
    expect(window.history.length).toBe(len);
    navigate('/c');
    expect(window.location.hash).toBe('#/c');
    expect(window.history.length).toBe(len + 1);
  });
});
