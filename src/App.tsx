import { useEffect, useRef, useState } from 'react';
import { AppDataProvider, useAppData } from './app/AppData';
import { Shell } from './app/Shell';
import { renderRoute } from './app/routes';
import { useAutoLoadDocSet } from './data/autoload';
import { useRoute } from './app/useRoute';
import { EmptyState } from './ui/EmptyState';
import { ModalArt } from './ui/ModalArt';
import { scrollToTop } from './ui/scroll';

function Screens() {
  const route = useRoute();
  const { loading, error } = useAppData();
  useAutoLoadDocSet();
  const everLoaded = useRef(false);
  if (!loading && error === null) everLoaded.current = true;
  const routeKey = `${route.path}?${route.params.toString()}`;
  const prevRouteKey = useRef(routeKey);
  useEffect(() => {
    if (prevRouteKey.current === routeKey) return;
    prevRouteKey.current = routeKey;
    scrollToTop();
    const main = document.getElementById('main');
    if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
  }, [routeKey]);
  const [dismissed, setDismissed] = useState<string | null>(null);
  // Chỉ thay cả màn hình khi lần nạp đầu tiên thất bại.
  const firstLoadFailed = !loading && error !== null && !everLoaded.current;
  const banner = error !== null && !firstLoadFailed && dismissed !== error;
  return (
    <Shell route={route}>
      {banner && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-surface p-3 text-sm text-ink">
          <ModalArt keyword="oops" className="mx-0 size-12 shrink-0" />
          <span className="flex-1">Không cập nhật được dữ liệu: {error}</span>
          <button type="button" onClick={() => setDismissed(error)} className="min-h-11 shrink-0 px-3 font-bold text-primary">
            Đóng
          </button>
        </div>
      )}
      {loading ? (
        <p role="status" className="p-6 text-center text-ink-soft">Đang tải dữ liệu…</p>
      ) : firstLoadFailed ? (
        <EmptyState title="Không đọc được dữ liệu" body={error} />
      ) : (
        <div key={routeKey} className="page-enter">{renderRoute(route)}</div>
      )}
    </Shell>
  );
}

export default function App() {
  return (
    <AppDataProvider>
      <Screens />
    </AppDataProvider>
  );
}
