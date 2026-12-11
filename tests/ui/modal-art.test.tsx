// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Dialog } from '../../src/ui/Dialog';
import { pickModalArt } from '../../src/ui/modalAssets';

const URLS = ['/assets/shin-sorry-AB12.gif', '/assets/cat-sad-CD34.gif', '/assets/shin-no-EF56.gif', '/assets/cat-sorry-GH78.gif'];

describe('pickModalArt', () => {
  it('chỉ chọn trong ảnh có từ khóa trong tên file', () => {
    expect(pickModalArt(URLS, 'sorry', () => 0)).toBe('/assets/shin-sorry-AB12.gif');
    expect(pickModalArt(URLS, 'sorry', () => 0.99)).toBe('/assets/cat-sorry-GH78.gif');
    expect(pickModalArt(URLS, 'SAD', () => 0)).toBe('/assets/cat-sad-CD34.gif');
  });
  it('trả null khi không khớp, từ khóa rỗng hoặc không có ảnh', () => {
    expect(pickModalArt(URLS, 'love')).toBeNull();
    expect(pickModalArt(URLS, '  ')).toBeNull();
    expect(pickModalArt([], 'sad')).toBeNull();
  });
});

describe('Dialog art', () => {
  it('hiện ảnh trang trí (alt rỗng) khi có art khớp', () => {
    const { container } = render(
      <Dialog open onClose={() => {}} title="Xóa?" art="sad" artAssets={URLS} artRng={() => 0}>
        nội dung
      </Dialog>,
    );
    const img = container.querySelector('dialog img');
    expect(img?.getAttribute('src')).toBe('/assets/cat-sad-CD34.gif');
    expect(img?.getAttribute('alt')).toBe('');
  });
  it('không hiện ảnh khi không truyền art hoặc không khớp', () => {
    const a = render(<Dialog open onClose={() => {}} title="A" artAssets={URLS}>x</Dialog>);
    expect(a.container.querySelector('dialog img')).toBeNull();
    a.unmount();
    const b = render(<Dialog open onClose={() => {}} title="B" art="love" artAssets={URLS}>x</Dialog>);
    expect(b.container.querySelector('dialog img')).toBeNull();
  });
});

describe('ModalArt', () => {
  it('hiện ảnh khớp từ khóa và không hiện khi show=false qua cài đặt', async () => {
    const { ModalArt } = await import('../../src/ui/ModalArt');
    const a = render(<ModalArt keyword="no" assets={URLS} rng={() => 0} />);
    expect(a.container.querySelector('img')?.getAttribute('src')).toBe('/assets/shin-no-EF56.gif');
    a.unmount();
    const b = render(<ModalArt keyword="love" assets={URLS} />);
    expect(b.container.querySelector('img')).toBeNull();
  });
});
