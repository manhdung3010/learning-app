import { useMemo, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { statusOf } from '../../domain/leitner';
import { Button, Chip } from '../../ui/Clay';
import { Dialog } from '../../ui/Dialog';
import { EmptyState } from '../../ui/EmptyState';
import { ModalArt } from '../../ui/ModalArt';
import { Icon } from '../../ui/Icon';
import { TYPES } from '../shared/QuestionEditor';
import { DEFAULT_FILTER, filterLibrary, type LibraryFilter } from './filter';
import { QuestionDetail } from './QuestionDetail';

const PAGE = 50;
const STATUS_LABEL = { new: 'Chưa học', learning: 'Đang học', mastered: 'Đã thuộc' } as const;
const STATUSES: Array<{ value: LibraryFilter['status']; label: string }> = [
  { value: 'all', label: 'Mọi trạng thái' },
  { value: 'new', label: STATUS_LABEL.new },
  { value: 'learning', label: STATUS_LABEL.learning },
  { value: 'mastered', label: STATUS_LABEL.mastered },
];

export function LibraryScreen() {
  const { questions, progress } = useAppData();
  const [filter, setFilter] = useState<LibraryFilter>(DEFAULT_FILTER);
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<string | null>(null);

  const list = useMemo(() => filterLibrary(questions, progress, filter), [questions, progress, filter]);
  const current = selected ? questions.find((q) => q.id === selected) : undefined;

  if (questions.length === 0) {
    return (
      <EmptyState
        title="Thư viện trống"
        action={<Button onClick={() => navigate('/import')}>Tài nguyên</Button>}
      />
    );
  }

  function patch(p: Partial<LibraryFilter>) {
    setFilter((f) => ({ ...f, ...p }));
    setLimit(PAGE);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Thư viện</h1>
      <label className="block space-y-1">
        <span className="text-sm font-extrabold text-ink-soft">Tìm câu hỏi</span>
        <span className="relative block">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-soft" />
          <input
            type="search"
            value={filter.query}
            onChange={(e) => patch({ query: e.target.value })}
            placeholder="Gõ có dấu hoặc không dấu"
            className="clay-inset min-h-12 w-full bg-surface pl-12 pr-4 text-base font-semibold text-ink"
          />
        </span>
      </label>

      <div className="space-y-2">
        <div role="group" aria-label="Loại câu" className="flex flex-wrap gap-2">
          <Chip selected={filter.type === 'all'} onClick={() => patch({ type: 'all' })}>Mọi loại</Chip>
          {TYPES.map((t) => (
            <Chip key={t.type} selected={filter.type === t.type} onClick={() => patch({ type: t.type })}>
              {t.label}
            </Chip>
          ))}
        </div>
        <div role="group" aria-label="Trạng thái" className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <Chip key={s.value} selected={filter.status === s.value} onClick={() => patch({ status: s.value })}>
              {s.label}
            </Chip>
          ))}
          <Chip selected={filter.flaggedOnly} onClick={() => patch({ flaggedOnly: !filter.flaggedOnly })}>Đã gắn cờ</Chip>
          <Chip selected={filter.wrongOnly} onClick={() => patch({ wrongOnly: !filter.wrongOnly })}>Từng sai</Chip>
        </div>
      </div>

      <p role="status" className="text-sm font-bold text-ink-soft">
        {list.length}/{questions.length} câu
      </p>

      {list.length === 0 && (
        <div className="clay space-y-3 bg-surface p-5 text-center">
          <ModalArt keyword="sad" />
          <p className="text-lg font-black">Không có câu nào khớp</p>
          <Button
            variant="soft"
            onClick={() => {
              setFilter(DEFAULT_FILTER);
              setLimit(PAGE);
            }}
          >
            Xóa bộ lọc
          </Button>
        </div>
      )}

      <ul className="space-y-3">
        {list.slice(0, limit).map((q) => {
          const p = progress.get(q.id);
          return (
            <li key={q.id}>
              <button
                type="button"
                onClick={() => setSelected(q.id)}
                className="clay clay-press block w-full bg-surface p-4 text-left"
              >
                <span className="line-clamp-2 font-bold">{q.text}</span>
                <span className="mt-1 flex flex-wrap gap-x-3 text-xs font-extrabold text-ink-soft">
                  <span>#{q.seq ?? '–'}</span>
                  <span>{TYPES.find((t) => t.type === q.type)?.label}</span>
                  <span>{STATUS_LABEL[statusOf(p?.box ?? 0)]}</span>
                  {p && p.wrong > 0 && <span>Sai {p.wrong}</span>}
                  {p?.flagged && <span>Đã gắn cờ</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {list.length > limit && (
        <Button variant="soft" className="w-full" onClick={() => setLimit(limit + PAGE)}>
          Hiện thêm
        </Button>
      )}

      <Dialog
        open={!!current}
        onClose={() => setSelected(null)}
        title={current ? `Câu ${current.seq === undefined || current.seq === null ? '–' : `#${current.seq}`}` : 'Câu hỏi'}
      >
        {current && <QuestionDetail key={current.id} question={current} onClose={() => setSelected(null)} />}
      </Dialog>
    </div>
  );
}
