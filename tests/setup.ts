import { afterEach, beforeAll } from 'vitest';

beforeAll(() => {
  if (typeof window !== 'undefined') {
    window.scrollTo = () => {};
    // jsdom không có canvas; axe-core thử vẽ chữ để nhận diện biểu tượng ligature.
    // Trả về null là đủ để axe bỏ qua bước đó mà không in cảnh báo "Not implemented".
    HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];
  }
});

afterEach(async () => {
  if (typeof document === 'undefined') return;
  const { cleanup } = await import('@testing-library/react');
  cleanup();
});
