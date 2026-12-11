import { useEffect, useRef, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { formatDateVi } from '../../domain/format';
import type { Question } from '../../domain/types';
import { validateEditable } from '../../importer/revise';
import { deleteQuestion, setFlag, setNote, updateQuestion } from '../../storage/repo';
import { Button } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { FeedbackPanel } from '../shared/FeedbackPanel';
import { QuestionEditor } from '../shared/QuestionEditor';
import { QuestionView } from '../shared/QuestionView';

type Mode = 'view' | 'edit' | 'confirm-delete';

export function QuestionDetail({ question, onClose }: { question: Question; onClose: () => void }) {
  const { db, progress, refresh } = useAppData();
  const p = progress.get(question.id);
  const [mode, setMode] = useState<Mode>('view');
  const [draft, setDraft] = useState<Question>(question);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const mounted = useRef(true);
  const inFlight = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Chạy một thao tác ghi; bỏ qua nếu đang chạy (chống bấm đúp), không setState sau khi đã gỡ. */
  async function run(action: () => Promise<void>): Promise<boolean> {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Có lỗi xảy ra, hãy thử lại.');
      return false;
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  if (mode === 'confirm-delete') {
    return (
      <div className="space-y-4">
        <p className="font-bold">Xoá câu này và toàn bộ tiến độ của nó? Không thể hoàn tác.</p>
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <div className="flex gap-3">
          <Button variant="soft" className="flex-1" disabled={busy} onClick={() => setMode('view')}>Huỷ</Button>
          <Button
            variant="red"
            className="flex-1"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await deleteQuestion(db, question.id);
                await refresh();
                if (mounted.current) onClose();
              })
            }
          >
            Xoá vĩnh viễn
          </Button>
        </div>
      </div>
    );
  }

  if (mode === 'edit') {
    const issues = validateEditable(draft);
    return (
      <div className="space-y-4">
        <QuestionEditor key={question.id} value={draft} onChange={setDraft} />
        {issues.map((m) => (
          <p key={m} className="font-bold text-red">{m}</p>
        ))}
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <div className="flex gap-3">
          <Button variant="soft" className="flex-1" disabled={busy} onClick={() => setMode('view')}>Huỷ</Button>
          <Button
            className="flex-1"
            disabled={busy || issues.length > 0}
            onClick={() =>
              void run(async () => {
                await updateQuestion(db, draft);
                await refresh();
                if (mounted.current) {
                  setSaved(true);
                  setMode('view');
                }
              })
            }
          >
            Lưu thay đổi
          </Button>
        </div>
      </div>
    );
  }

  const flagged = p?.flagged ?? false;
  return (
    <div className="space-y-4">
      {saved && (
        <p role="status" className="rounded-2xl bg-ok-bg p-3 font-bold">Đã lưu thay đổi</p>
      )}
      <QuestionView
        question={question}
        answer={question.type === 'fill' ? (question.acceptedAnswers[0] ?? '') : question.correctIds}
        revealed
        disabled
        instant={false}
        autoFocusHeading={false}
        onChange={() => {}}
        onCommit={() => {}}
      />
      {p && (
        <p className="text-sm font-bold text-ink-soft">
          Đúng {p.correct} · Sai {p.wrong} · Hộp {p.box}
          {p.dueDate ? ` · Ôn tiếp ${formatDateVi(p.dueDate)}` : ''}
        </p>
      )}
      <FeedbackPanel
        key={question.id}
        question={question}
        correct={null}
        note={p?.note ?? ''}
        onNoteSave={(text) => void run(async () => { await setNote(db, question.id, text); await refresh(); })}
      />
      {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <Button
          variant={flagged ? 'yellow' : 'soft'}
          aria-pressed={flagged}
          disabled={busy}
          onClick={() => void run(async () => { await setFlag(db, question.id, !flagged); await refresh(); })}
        >
          <Icon name="flag" className="size-5" /> {flagged ? 'Bỏ cờ' : 'Gắn cờ'}
        </Button>
        <Button
          variant="blue"
          onClick={() => {
            setDraft(question);
            setSaved(false);
            setError(null);
            setMode('edit');
          }}
        >
          <Icon name="pencil" className="size-5" /> Sửa
        </Button>
        <Button
          variant="soft"
          onClick={() => {
            setSaved(false);
            setError(null);
            setMode('confirm-delete');
          }}
        >
          <Icon name="trash" className="size-5" /> Xoá câu này
        </Button>
        <Button variant="soft" onClick={onClose}>Đóng</Button>
      </div>
    </div>
  );
}
