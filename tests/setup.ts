import { afterEach, beforeAll } from 'vitest';

beforeAll(() => {
  if (typeof window !== 'undefined') {
    window.scrollTo = () => {};
  }
});

afterEach(async () => {
  if (typeof document === 'undefined') return;
  const { cleanup } = await import('@testing-library/react');
  cleanup();
});
