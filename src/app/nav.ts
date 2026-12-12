import type { IconName } from '../ui/Icon';

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

export const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'Trang chủ', icon: 'home' },
  { path: '/practice', label: 'Luyện tập', icon: 'pencil' },
  { path: '/exam', label: 'Thi thử', icon: 'timer' },
  { path: '/review', label: 'Ôn tập', icon: 'repeat' },
  { path: '/stats', label: 'Thống kê', icon: 'chart' },
  { path: '/play', label: 'Vui chơi', icon: 'gamepad' },
];

const PRACTICE_GROUP = ['/practice', '/flashcard', '/library', '/import'];

export function activeTab(path: string): string {
  const head = '/' + (path.split('/')[1] ?? '');
  if (head === '/settings') return '';
  if (PRACTICE_GROUP.includes(head)) return '/practice';
  if (head === '/exam' || head === '/review' || head === '/stats' || head === '/play') return head;
  return '/';
}

const RUN_ROUTES = ['/practice/run', '/exam/run', '/review/run', '/flashcard/run', '/play'];

export function isFullscreen(path: string): boolean {
  return RUN_ROUTES.includes(path);
}
