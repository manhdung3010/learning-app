import { describe, expect, it } from 'vitest';
import { flashConfigFromParams, flashConfigToParams } from '../../src/features/flashcard/config';

describe('flash config', () => {
  it('khứ hồi', () => {
    const c = { scope: 'all', count: null } as const;
    expect(flashConfigFromParams(flashConfigToParams(c))).toEqual(c);
    expect(flashConfigFromParams(flashConfigToParams({ scope: 'new', count: 10 }))).toEqual({ scope: 'new', count: 10 });
  });
  it('giá trị hỏng về mặc định', () => {
    expect(flashConfigFromParams(new URLSearchParams('scope=zz&n=-3'))).toEqual({ scope: 'due', count: 20 });
    expect(flashConfigFromParams(new URLSearchParams())).toEqual({ scope: 'due', count: 20 });
  });
});
