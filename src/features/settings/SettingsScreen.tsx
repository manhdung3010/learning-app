import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useAppData } from '../../app/AppData';
import { usePwa } from '../../app/pwa';
import { todayString } from '../../domain/dates';
import { formatDateVi } from '../../domain/format';
import { needsBackupReminder } from '../../domain/stats';
import type { SettingsRecord } from '../../domain/types';
import {
  BackupError,
  exportBackup,
  importBackup,
  parseBackup,
  summarizeBackup,
  type BackupFile,
} from '../../storage/backup';
import {
  getPersistentStorageState,
  requestPersistentStorage,
  type PersistentState,
} from '../../storage/persist';
import { updateSettings } from '../../storage/repo';
import { Button, Card, Chip } from '../../ui/Clay';
import { Dialog } from '../../ui/Dialog';
import { Icon } from '../../ui/Icon';
import { DecorSticker } from '../../ui/DecorSticker';

const THEMES: Array<{ value: SettingsRecord['theme']; label: string }> = [
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
  { value: 'system', label: 'Theo thiết bị' },
];

const DAILY_GOALS = [10, 20, 30, 50] as const;
const NEW_LIMITS = [10, 20, 30, 50] as const;

function clampScale(v: number): number {
  return Math.round(Math.min(1.4, Math.max(0.85, v)) * 100) / 100;
}

export function SettingsScreen() {
  const { db, settings, attempts, questions, refresh } = useAppData();
  const pwa = usePwa();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<BackupFile | null>(null);
  const [persistState, setPersistState] = useState<PersistentState>('unsupported');
  const fileRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    void getPersistentStorageState().then((st) => {
      if (mounted.current) setPersistState(st);
    });
    return () => {
      mounted.current = false;
    };
  }, []);

  async function patch(next: Partial<SettingsRecord>) {
    setError(null);
    setStatus(null);
    try {
      await updateSettings(db, next);
      await refresh();
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Không lưu được cài đặt.');
    }
  }

  async function handleExport() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const now = Date.now();
      const backup = await exportBackup(db, now);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quiz-study-backup-${todayString(new Date(now))}.json`;
      a.style.display = 'none';
      document.body.appendChild(a);
      try {
        a.click();
      } finally {
        a.remove();
        // Trì hoãn để Safari/Firefox kịp bắt đầu tải trước khi giải phóng blob.
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
      await updateSettings(db, { lastBackupAt: now });
      await refresh();
      if (mounted.current) setStatus('Đã xuất file sao lưu thành công.');
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Không xuất được file sao lưu.');
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setStatus(null);
    try {
      const text = await file.text();
      const parsed = parseBackup(text);
      if (mounted.current) setPendingRestore(parsed);
    } catch (err) {
      const msg = err instanceof BackupError ? err.message : 'Không đọc được file sao lưu.';
      if (mounted.current) setError(msg);
    }
  }

  async function confirmRestore() {
    if (!pendingRestore || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      await importBackup(db, pendingRestore, todayString());
      await refresh();
      if (mounted.current) {
        setPendingRestore(null);
        setStatus('Đã khôi phục dữ liệu thành công.');
      }
    } catch (err) {
      const msg = err instanceof BackupError ? err.message : 'Khôi phục thất bại. Dữ liệu cũ vẫn an toàn.';
      if (mounted.current) {
        setPendingRestore(null);
        setError(msg);
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function enablePersist() {
    setError(null);
    const result = await requestPersistentStorage();
    if (!mounted.current) return;
    if (result === 'granted') {
      setPersistState('granted');
      setStatus('Trình duyệt đã bật lưu trữ bền vững cho dữ liệu học của bạn.');
    } else if (result === 'denied') {
      setStatus('Trình duyệt chưa cấp quyền tự động; hãy thêm ứng dụng vào màn hình chính và nhớ sao lưu định kỳ.');
    } else {
      setPersistState('unsupported');
    }
  }

  const backupDue = needsBackupReminder(settings, attempts, questions.length, Date.now());
  const scalePct = Math.round(clampScale(settings.fontScale) * 100);
  const summary = pendingRestore ? summarizeBackup(pendingRestore) : null;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Cài đặt</h1>

      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
      {status && <p role="status" className="rounded-2xl bg-ok-bg p-3 font-bold">{status}</p>}

      <Card className="space-y-4">
        <DecorSticker />
        <h2 className="text-lg font-black">Hiển thị & Trợ năng</h2>

        <div role="group" aria-label="Chế độ màu" className="space-y-2">
          <p className="text-sm font-extrabold text-ink-soft">Chế độ màu</p>
          <div className="flex flex-wrap gap-2">
            {THEMES.map((t) => (
              <Chip
                key={t.value}
                selected={settings.theme === t.value}
                onClick={() => void patch({ theme: t.value })}
              >
                {t.label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-extrabold text-ink-soft">Cỡ chữ</span>
            <span className="text-sm font-black tabular-nums text-primary">{scalePct}%</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="soft"
              aria-label="Giảm cỡ chữ"
              disabled={settings.fontScale <= 0.85}
              onClick={() => void patch({ fontScale: clampScale(settings.fontScale - 0.05) })}
            >
              A−
            </Button>
            <Button
              size="sm"
              variant="soft"
              aria-label="Đặt lại cỡ chữ mặc định"
              onClick={() => void patch({ fontScale: 1 })}
            >
              Mặc định
            </Button>
            <Button
              size="sm"
              variant="soft"
              aria-label="Tăng cỡ chữ"
              disabled={settings.fontScale >= 1.4}
              onClick={() => void patch({ fontScale: clampScale(settings.fontScale + 0.05) })}
            >
              A+
            </Button>
          </div>
          <p className="clay-inset bg-surface-2 p-3 text-base font-semibold">
            Ví dụ cỡ chữ khi đọc câu hỏi và lựa chọn đáp án trên màn hình điện thoại.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <p className="font-extrabold">Hiệu ứng chuyển động</p>
            <p className="text-xs font-bold text-ink-soft">
              Tự tắt khi thiết bị bật "Giảm chuyển động".
            </p>
          </div>
          <Chip
            selected={!!settings.reducedMotion}
            onClick={() => void patch({ reducedMotion: !settings.reducedMotion })}
          >
            {settings.reducedMotion ? 'Đang giảm hiệu ứng' : 'Giảm hiệu ứng'}
          </Chip>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <p className="font-extrabold">Mèo bên cạnh Shin</p>
            <p className="text-xs font-bold text-ink-soft">
              Tắt nếu bạn muốn chỉ thấy Shin.
            </p>
          </div>
          <Chip
            selected={settings.showCat !== false}
            onClick={() => void patch({ showCat: settings.showCat === false })}
          >
            {settings.showCat !== false ? 'Mèo đang hiện' : 'Mèo đang ẩn'}
          </Chip>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <p className="font-extrabold">Hình trang trí</p>
            <p className="text-xs font-bold text-ink-soft">
              Nhân vật nhỏ rải trong giao diện cho vui mắt.
            </p>
          </div>
          <Chip
            selected={settings.showDecor !== false}
            onClick={() => void patch({ showDecor: settings.showDecor === false })}
          >
            {settings.showDecor !== false ? 'Trang trí đang hiện' : 'Trang trí đang ẩn'}
          </Chip>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <p className="font-extrabold">Hiệu ứng động</p>
            <p className="text-xs font-bold text-ink-soft">
              Nền chuyển động, nhân vật chạy nhảy, tia lấp lánh và pháo giấy.
            </p>
          </div>
          <Chip
            selected={settings.showFx !== false}
            onClick={() => void patch({ showFx: settings.showFx === false })}
          >
            {settings.showFx !== false ? 'Hiệu ứng đang bật' : 'Hiệu ứng đang tắt'}
          </Chip>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-black">Mục tiêu học tập</h2>

        <div role="group" aria-label="Mục tiêu mỗi ngày" className="space-y-2">
          <p className="text-sm font-extrabold text-ink-soft">
            Mục tiêu mỗi ngày: <strong className="text-ink">{settings.dailyGoal} câu</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            {DAILY_GOALS.map((g) => (
              <Chip
                key={g}
                selected={settings.dailyGoal === g}
                onClick={() => void patch({ dailyGoal: g })}
              >
                {g} câu/ngày
              </Chip>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Giới hạn câu mới mỗi ngày" className="space-y-2">
          <p className="text-sm font-extrabold text-ink-soft">
            Giới hạn câu mới mỗi ngày: <strong className="text-ink">{settings.newPerDay} câu</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            {NEW_LIMITS.map((lim) => (
              <Chip
                key={lim}
                selected={settings.newPerDay === lim}
                onClick={() => void patch({ newPerDay: lim })}
              >
                {lim} câu mới
              </Chip>
            ))}
          </div>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">Sao lưu & Khôi phục</h2>
          {backupDue && (
            <span className="rounded-full bg-yellow px-3 py-1 text-xs font-extrabold text-night">
              Nên sao lưu
            </span>
          )}
        </div>
        <p className="text-sm font-bold text-ink-soft">
          Lần sao lưu gần nhất:{' '}
          <strong className="text-ink">
            {settings.lastBackupAt
              ? formatDateVi(todayString(new Date(settings.lastBackupAt)))
              : 'Chưa từng sao lưu'}
          </strong>
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="blue" disabled={busy} onClick={() => void handleExport()}>
            <Icon name="download" className="size-5" />
            Xuất file sao lưu (.json)
          </Button>
          <Button variant="soft" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Icon name="upload" className="size-5" />
            Khôi phục từ file
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            aria-label="Chọn file sao lưu JSON"
            className="sr-only"
            onChange={(e) => void handleFileSelect(e)}
          />
        </div>

        <div className="clay-inset space-y-2 bg-surface-2 p-3 text-sm">
          <div className="flex items-center gap-2 font-extrabold">
            <Icon name="shield" className="size-4 text-primary" />
            <span>
              Lưu trữ bền vững:{' '}
              {persistState === 'granted'
                ? 'Đã bật'
                : persistState === 'prompt'
                  ? 'Chưa bật'
                  : 'Trình duyệt không hỗ trợ'}
            </span>
          </div>
          {persistState === 'prompt' && (
            <Button size="sm" variant="soft" onClick={() => void enablePersist()}>
              Bật lưu trữ bền vững
            </Button>
          )}
        </div>
      </Card>

      {pwa.canInstall && (
        <Card className="space-y-3">
          <h2 className="text-lg font-black">Cài ứng dụng</h2>
          <p className="text-sm font-bold text-ink-soft">
            Thêm lên màn hình chính để mở nhanh như ứng dụng và ôn tập hoàn toàn không cần mạng.
          </p>
          <Button variant="primary" onClick={() => void pwa.install()}>
            <Icon name="sparkles" className="size-5" />
            Cài lên màn hình chính
          </Button>
        </Card>
      )}

      <Dialog
        open={!!pendingRestore}
        onClose={() => {
          if (!busy) setPendingRestore(null);
        }}
        title="Xác nhận khôi phục dữ liệu"
        art="oops"
      >
        {summary && pendingRestore && (
          <div className="space-y-4">
            <p className="font-bold">
              Bản sao lưu này sẽ thay thế toàn bộ dữ liệu hiện tại trên thiết bị:
            </p>
            <ul className="clay-inset space-y-1 bg-surface-2 p-3 text-sm font-extrabold">
              <li>{summary.questions} câu hỏi</li>
              <li>{summary.progress} bản ghi tiến độ</li>
              <li>{summary.attempts} lượt làm bài</li>
              {pendingRestore.exportedAt > 0 && (
                <li>Ngày xuất: {formatDateVi(todayString(new Date(pendingRestore.exportedAt)))}</li>
              )}
            </ul>
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="soft" disabled={busy} onClick={() => setPendingRestore(null)}>
                Huỷ
              </Button>
              <Button variant="orange" disabled={busy} onClick={() => void confirmRestore()}>
                Xác nhận khôi phục
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
