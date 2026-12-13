import { motionAllowed } from './motion';

const EMOJIS = ['😺', '🐾', '✨', '💖', '😸', '🎵', '🧶'] as const;

/**
 * Phản hồi vui khi chạm vào một nhân vật/mèo trang trí: một emoji nổi lên tại chỗ chạm rồi tan.
 * Tạo thẳng phần tử trên `document.body` nên dùng được từ bất kỳ component nào (kể cả lớp phủ `pointer-events: none`);
 * không làm gì khi người dùng bật giảm chuyển động.
 */
export function tapReact(x: number, y: number, rng: () => number = Math.random, emojis: readonly string[] = EMOJIS): void {
  if (typeof document === 'undefined' || !motionAllowed() || emojis.length === 0) return;
  const el = document.createElement('div');
  el.textContent = emojis[Math.floor(rng() * emojis.length)] ?? '✨';
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, {
    position: 'fixed',
    left: `${x}px`,
    top: `${y}px`,
    zIndex: '60',
    fontSize: '22px',
    lineHeight: '1',
    pointerEvents: 'none',
    userSelect: 'none',
    animation: 'floatUp 1.1s ease-out forwards',
  });
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 1200);
}
