import { AppDataProvider, useAppData } from './app/AppData';
import { Shell } from './app/Shell';
import { renderRoute } from './app/routes';
import { useRoute } from './app/useRoute';
import { EmptyState } from './ui/EmptyState';

function Screens() {
  const route = useRoute();
  const { loading, error } = useAppData();
  return (
    <Shell route={route}>
      {loading ? (
        <p role="status" className="p-6 text-center text-ink-soft">Đang tải dữ liệu…</p>
      ) : error ? (
        <EmptyState title="Không đọc được dữ liệu" body={error} />
      ) : (
        renderRoute(route)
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
