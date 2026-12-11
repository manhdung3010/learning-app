/** Cuộn lên đầu trang; tôn trọng prefers-reduced-motion. */
export function scrollToTop(): void {
  if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  try {
    window.scrollTo({ top: 0, left: 0, behavior: reduce ? 'auto' : 'smooth' });
  } catch {
    /* môi trường không hỗ trợ cuộn */
  }
}
