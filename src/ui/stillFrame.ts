import { useEffect, useState } from 'react';

const GIF_RE = /\.gif(?:$|[?#])/i;

/**
 * Khi `still` = true (đang giảm chuyển động), đổi ảnh GIF thành khung hình đầu tiên (PNG tĩnh)
 * để ảnh không tiếp tục chuyển động. Lúc chưa vẽ xong, hoặc môi trường không có canvas, trả về nguồn gốc.
 */
export function useStillSrc(src: string | null, still: boolean): string | null {
  const [frame, setFrame] = useState<{ src: string; url: string } | null>(null);
  const needs = !!src && still && GIF_RE.test(src);

  useEffect(() => {
    if (!needs || !src) return;
    let dead = false;
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx || !canvas.width || !canvas.height) return;
        ctx.drawImage(img, 0, 0);
        const url = canvas.toDataURL('image/png');
        if (!dead) setFrame({ src, url });
      } catch {
        // Giữ nguồn gốc nếu không vẽ được (ví dụ ảnh khác nguồn).
      }
    };
    img.src = src;
    return () => {
      dead = true;
    };
  }, [needs, src]);

  if (!needs) return src;
  return frame && frame.src === src ? frame.url : src;
}
