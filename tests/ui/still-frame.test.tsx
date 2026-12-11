// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { useStillSrc } from '../../src/ui/stillFrame';

function Probe({ src, still }: { src: string | null; still: boolean }) {
  const out = useStillSrc(src, still);
  return <output>{out ?? 'null'}</output>;
}

describe('useStillSrc', () => {
  const realGetContext = HTMLCanvasElement.prototype.getContext;
  const realToDataURL = HTMLCanvasElement.prototype.toDataURL;
  const RealImage = globalThis.Image;

  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = (() => ({ drawImage: () => {} })) as never;
    HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,STILL';
    class FakeImage {
      naturalWidth = 8;
      naturalHeight = 8;
      onload: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    globalThis.Image = FakeImage as never;
  });
  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = realGetContext;
    HTMLCanvasElement.prototype.toDataURL = realToDataURL;
    globalThis.Image = RealImage;
    vi.restoreAllMocks();
  });

  it('giữ nguyên nguồn khi còn cho phép chuyển động', () => {
    const { container } = render(<Probe src="/a/cat.gif" still={false} />);
    expect(container.querySelector('output')!.textContent).toBe('/a/cat.gif');
  });

  it('đổi GIF thành khung hình tĩnh khi giảm chuyển động', async () => {
    const { container } = render(<Probe src="/a/cat.gif" still />);
    await waitFor(() => expect(container.querySelector('output')!.textContent).toBe('data:image/png;base64,STILL'));
  });

  it('không đụng tới ảnh không phải GIF và nguồn rỗng', () => {
    const a = render(<Probe src="/a/shin.png" still />);
    expect(a.container.querySelector('output')!.textContent).toBe('/a/shin.png');
    const b = render(<Probe src={null} still />);
    expect(b.container.querySelector('output')!.textContent).toBe('null');
  });

  it('không có canvas (jsdom thường) thì giữ nguồn gốc', async () => {
    HTMLCanvasElement.prototype.getContext = (() => null) as never;
    const { container } = render(<Probe src="/a/cat.gif" still />);
    await new Promise((r) => setTimeout(r, 10));
    expect(container.querySelector('output')!.textContent).toBe('/a/cat.gif');
  });
});
