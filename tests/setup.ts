import { afterEach, beforeAll, beforeEach } from 'vitest';

beforeAll(() => {
  if (typeof window !== 'undefined') {
    window.scrollTo = () => {};
    // jsdom không có canvas; axe-core thử vẽ chữ để nhận diện biểu tượng ligature.
    // Trả về null là đủ để axe bỏ qua bước đó mà không in cảnh báo "Not implemented".
    HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];
  }
});

// Mặc định chạy test ở chế độ giảm chuyển động (như người dùng bật tùy chọn này): số hiện ngay,
// không pháo giấy/nhân vật chạy ngẫu nhiên làm test chập chờn. Test hiệu ứng tự gỡ lớp này.
beforeEach(() => {
  if (typeof document !== 'undefined') document.documentElement.classList.add('reduce-motion');
});

afterEach(async () => {
  if (typeof document === 'undefined') return;
  const { cleanup } = await import('@testing-library/react');
  cleanup();
});
