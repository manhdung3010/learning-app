/** Hiệu ứng chuyển động có được phép không: tôn trọng cả cài đặt hệ điều hành lẫn cài đặt "giảm chuyển động" của app. */
export function motionAllowed(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion')) return false;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return true;
}
