import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from '../../src/domain/ids';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => vi.unstubAllGlobals());

describe('newId', () => {
  it('trả về UUID v4', () => {
    expect(newId()).toMatch(UUID_RE);
  });
  it('vẫn hoạt động khi không có crypto.randomUUID (ngữ cảnh không bảo mật)', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto),
    });
    const a = newId();
    const b = newId();
    expect(a).toMatch(UUID_RE);
    expect(b).toMatch(UUID_RE);
    expect(a).not.toBe(b);
  });
});
