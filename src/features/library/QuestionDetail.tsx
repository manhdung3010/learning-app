import { useEffect, useRef, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { formatDateVi } from '../../domain/format';
import type { Question } from '../../domain/types';
import { validateEditable } from '../../importer/revise';
import { deleteQuestion, setFlag, setNote, updateQuestion } from '../../storage/repo';
import { Button } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { ModalArt } from '../../ui/ModalArt';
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
  const noteInFlight = useRef(false);
  const pendingNote = useRef<string | null>(null);
  const pendingResolvers = useRef<Array<(ok: boolean) => void>>([]);
  const noteError = useRef<string | null>(null);
  const deleting = useRef(false);
  const deleted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function goView() {
    noteError.current = null;
    setError(null);
    setMode('view');
  }

  /** Chạy một thao tác ghi tường minh (sửa/xoá/gắn cờ); bỏ qua nếu đang chạy (chống bấm đúp), không setState sau khi đã gỡ. */
  async function run(action: () => Promise<void>): Promise<boolean> {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    noteError.current = null;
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

  /** Lưu ghi chú độc lập với `busy`/`inFlight` để blur không khoá hoặc nuốt thao tác bấm nút khác. */
  async function saveNote(text: string): Promise<boolean> {
    if (deleted.current) return false;
    if (noteInFlight.current) {
      pendingNote.current = text;
      for (const resolve of pendingResolvers.current.splice(0)) resolve(false);
      return new Promise<boolean>((resolve) => {
        pendingResolvers.current.push(resolve);
      });
    }
    noteInFlight.current = true;
    let next: string | null = text;
    let first = true;
    let firstOk = false;
    try {
      while (next !== null && !deleted.current) {
        const current = next;
        const resolvers = first ? [] : pendingResolvers.current.splice(0);
        pendingNote.current = null;
        if (mounted.current && !deleting.current && !deleted.current && noteError.current !== null) {
          const prevErr = noteError.current;
          noteError.current = null;
          setError((cur) => (cur === prevErr ? null : cur));
        }
        let ok = false;
        try {
          await setNote(db, question.id, current);
          ok = !deleted.current;
          if (deleted.current) {
            for (const resolve of resolvers) resolve(false);
            break;
          }
          if (pendingNote.current === null) {
            await refresh();
          }
        } catch (e) {
          ok = false;
          if (mounted.current && !deleting.current && !deleted.current && pendingNote.current === null) {
            const msg = e instanceof Error ? e.message : 'Có lỗi xảy ra, hãy thử lại.';
            noteError.current = msg;
            setError(msg);
          }
        }
        if (first) {
          firstOk = ok;
          first = false;
        } else {
          for (const resolve of resolvers) resolve(ok);
        }
        next = pendingNote.current;
      }
    } finally {
      noteInFlight.current = false;
      for (const resolve of pendingResolvers.current.splice(0)) resolve(false);
    }
    return firstOk;
  }

  if (mode === 'confirm-delete') {
    return (
      <div className="space-y-4">
        <ModalArt keyword="no" />
        <p className="font-bold">Xoá câu này và toàn bộ tiến độ của nó? Không thể hoàn tác.</p>
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <div className="flex gap-3">
          <Button variant="soft" className="flex-1" disabled={busy} onClick={goView}>Huỷ</Button>
          <Button
            variant="red"
            className="flex-1"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                deleting.current = true;
                try {
                  await deleteQuestion(db, question.id);
                  deleted.current = true;
                  await refresh();
                  if (mounted.current) onClose();
                } finally {
                  deleting.current = false;
                }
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
          <Button variant="soft" className="flex-1" disabled={busy} onClick={goView}>Huỷ</Button>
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
        onNoteSave={saveNote}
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
          disabled={busy}
          onClick={() => {
            setDraft(question);
            setSaved(false);
            noteError.current = null;
            setError(null);
            setMode('edit');
          }}
        >
          <Icon name="pencil" className="size-5" /> Sửa
        </Button>
        <Button
          variant="soft"
          disabled={busy}
          onClick={() => {
            setSaved(false);
            noteError.current = null;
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
