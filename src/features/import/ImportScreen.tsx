import { useMemo, useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { newSeedItems, seedItems, SEED_TITLE } from '../../data/seed';
import { todayString } from '../../domain/dates';
import { questionFingerprint } from '../../domain/normalize';
import type { Question } from '../../domain/types';
import { parseLmsText, type ParsedQuestion } from '../../importer/lmsParser';
import { planImport } from '../../importer/plan';
import { reviseParsed } from '../../importer/revise';
import { addQuestions, mergeDuplicateQuestions } from '../../storage/repo';
import { Button, Card, Chip } from '../../ui/Clay';
import { Confetti } from '../../ui/Confetti';
import { Icon } from '../../ui/Icon';
import { ModalArt } from '../../ui/ModalArt';
import { cx } from '../../ui/cx';
import { QuestionEditor } from '../shared/QuestionEditor';

type Stage = 'input' | 'preview' | 'done';

export function ImportScreen() {
  const { db, questions, loading, error: dataError, refresh } = useAppData();
  const [stage, setStage] = useState<Stage>('input');
  const [raw, setRaw] = useState('');
  const [parsed, setParsed] = useState<ParsedQuestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState({ added: 0, merged: 0, wrong: 0 });
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [dupMode, setDupMode] = useState<'skip' | 'merge'>('skip');

  const existing = useMemo(() => new Set(questions.map((q) => q.fingerprint)), [questions]);
  const plan = useMemo(() => planImport(parsed, existing), [parsed, existing]);

  function analyze() {
    const result = parseLmsText(raw);
    if (result.length === 0) {
      setError('Không tìm thấy câu hỏi nào. Hãy dán cả đoạn có dòng "Câu hỏi 1", "Câu hỏi 2"… từ trang xem lại bài làm.');
      return;
    }
    setError(null);
    setParsed(result);
    setOnlyIssues(false);
    setDupMode('skip');
    setEditing(null);
    setStage('preview');
  }

  async function pasteFromClipboard() {
    try {
      setRaw(await navigator.clipboard.readText());
      setError(null);
    } catch {
      setError('Trình duyệt không cho đọc bộ nhớ tạm. Hãy dán thủ công vào ô bên dưới.');
    }
  }

  async function loadSeed() {
    setSaving(true);
    setError(null);
    try {
      const items = newSeedItems(existing, new Set(questions.map((q) => q.id)));
      if (items.length === 0) {
        setError('Bộ đề mẫu đã có đầy đủ trong thư viện.');
        return;
      }
      await addQuestions(db, items, todayString());
      await refresh();
      setSaved({
        added: items.length,
        merged: 0,
        wrong: items.filter((i) => i.previousResult === 'wrong').length,
      });
      setStage('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không nạp được bộ đề mẫu.');
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const today = todayString();
      let merged = 0;
      if (dupMode === 'merge' && plan.duplicates.length > 0) {
        const incoming: Question[] = plan.duplicates.map((p) => ({
          id: '',
          type: p.type,
          text: p.text,
          choices: p.choices,
          correctIds: p.correctIds,
          acceptedAnswers: p.acceptedAnswers,
          explanation: p.explanation,
          fingerprint: questionFingerprint(p.text, p.choices.map((c) => c.text)),
        }));
        merged = await mergeDuplicateQuestions(db, incoming);
      }
      // Thêm sau cùng: nếu gộp lỗi thì chưa có gì được ghi, bấm lưu lại không tạo trùng.
      if (plan.toAdd.length > 0) await addQuestions(db, plan.toAdd, today);
      await refresh();
      setSaved({
        added: plan.toAdd.length,
        merged,
        wrong: plan.toAdd.filter((i) => i.previousResult === 'wrong').length,
      });
      setStage('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không lưu được, hãy thử lại.');
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setRaw('');
    setParsed([]);
    setOnlyIssues(false);
    setDupMode('skip');
    setEditing(null);
    setError(null);
    setStage('input');
  }

  if (stage === 'done') {
    return (
      <Card className="mt-4 space-y-4 text-center">
        {saved.added > 0 && <Confetti />}
        <ModalArt keyword="thanks" />
        <h1 className="text-2xl font-black">Đã nhập {saved.added} câu</h1>
        {saved.wrong > 0 && (
          <p className="text-ink-soft">{saved.wrong} câu bạn từng làm sai đã vào lịch ôn ngay hôm nay.</p>
        )}
        {saved.merged > 0 && (
          <p className="text-ink-soft">Đã gộp cập nhật {saved.merged} câu trùng và giữ nguyên tiến độ cũ.</p>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <Button variant="orange" onClick={() => navigate('/practice')}>Luyện tập ngay</Button>
          <Button variant="soft" onClick={reset}>Nhập thêm</Button>
        </div>
      </Card>
    );
  }

  if (stage === 'input') {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-black">Nhập đề</h1>
        <p className="text-ink-soft">
          Mở trang xem lại bài làm trên LMS, chọn toàn bộ văn bản, sao chép rồi dán vào đây.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="blue" size="sm" onClick={() => void pasteFromClipboard()}>
            <Icon name="paste" className="size-4" /> Dán từ bộ nhớ tạm
          </Button>
          <Button variant="soft" size="sm" disabled={saving || loading || !!dataError} onClick={() => void loadSeed()}>
            Nạp bộ đề {SEED_TITLE} ({seedItems().length} câu)
          </Button>
        </div>
        <label className="block space-y-1">
          <span className="text-sm font-extrabold text-ink-soft">Văn bản đề</span>
          <textarea
            className="clay-inset min-h-64 w-full bg-surface p-4 text-base font-semibold text-ink"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder="Câu hỏi 1 …"
          />
        </label>
        {error && <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error}</p>}
        <Button size="lg" className="w-full" disabled={raw.trim() === ''} onClick={analyze}>
          Phân tích đề
        </Button>
      </div>
    );
  }

  const issueCount = parsed.filter((p) => p.issues.length > 0).length;
  const shown = parsed
    .map((p, i) => ({ p, i }))
    .filter(
      ({ p, i }) =>
        !onlyIssues || editing === i || p.issues.length > 0 || p.warnings.length > 0 || plan.duplicates.includes(p),
    );

  return (
    <div className="space-y-4 pb-24">
      <h1 className="text-2xl font-black">Xem trước</h1>
      <div className="flex flex-wrap gap-2" aria-label="Tóm tắt">
        <span className="rounded-full bg-ok-bg px-3 py-1 text-sm font-extrabold">{plan.toAdd.length} câu sẽ nhập</span>
        {issueCount > 0 && (
          <span className="rounded-full bg-bad-bg px-3 py-1 text-sm font-extrabold">{issueCount} câu lỗi cần sửa</span>
        )}
        {plan.duplicates.length > 0 && (
          <span className="rounded-full bg-surface-2 px-3 py-1 text-sm font-extrabold">
            {plan.duplicates.length} câu trùng ({dupMode === 'merge' ? 'sẽ gộp' : 'bỏ qua'})
          </span>
        )}
      </div>
      {plan.duplicates.length > 0 && (
        <div role="group" aria-label="Cách xử lý câu trùng" className="flex flex-wrap gap-2">
          <Chip selected={dupMode === 'skip'} onClick={() => setDupMode('skip')}>
            Bỏ qua câu trùng
          </Chip>
          <Chip selected={dupMode === 'merge'} onClick={() => setDupMode('merge')}>
            Gộp câu trùng (giữ tiến độ)
          </Chip>
        </div>
      )}
      <Chip selected={onlyIssues} onClick={() => setOnlyIssues((v) => !v)}>Chỉ hiện câu cần chú ý</Chip>

      <ul className="space-y-3">
        {shown.map(({ p, i }) => {
          const dup = plan.duplicates.includes(p);
          const bad = p.issues.length > 0;
          return (
            <li key={`${p.number}-${i}`}>
              <Card className={cx('space-y-2 p-4', bad && 'ring-4 ring-red', dup && 'border-2 border-dashed border-ink-soft')}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-black">Câu {p.number}</h2>
                  <span className="text-sm font-extrabold text-ink-soft">
                    {bad ? 'Có lỗi' : dup ? 'Trùng' : p.previousResult === 'wrong' ? 'Từng sai' : 'Hợp lệ'}
                  </span>
                </div>
                <p className="whitespace-pre-line">{p.text}</p>
                {p.issues.map((m) => (
                  <p key={m} className="flex items-start gap-2 font-bold text-red">
                    <Icon name="x" className="mt-0.5 size-4" /> {m}
                  </p>
                ))}
                {p.warnings.map((m) => (
                  <p key={m} className="flex items-start gap-2 font-bold text-ink-soft"><Icon name="alert" className="mt-0.5 size-4" /> {m}</p>
                ))}
                <Button
                  variant="soft"
                  size="sm"
                  aria-expanded={editing === i}
                  aria-label={`${editing === i ? 'Đóng' : 'Sửa'} câu ${p.number}`}
                  onClick={() => setEditing(editing === i ? null : i)}
                >
                  <Icon name="pencil" className="size-4" /> {editing === i ? 'Đóng' : 'Sửa câu này'}
                </Button>
                {editing === i && (
                  <QuestionEditor
                    key={`${p.number}-${i}`}
                    value={p}
                    onChange={(next) =>
                      setParsed((list) =>
                        list.map((x, idx) => (idx === i ? reviseParsed(x, next) : x)),
                      )
                    }
                  />
                )}
              </Card>
            </li>
          );
        })}
      </ul>

      {(error ?? dataError) && (
        <p role="alert" className="rounded-2xl bg-bad-bg p-3 font-bold">{error ?? dataError}</p>
      )}
      <div className="fixed inset-x-0 bottom-[var(--nav-h)] z-20 mx-auto flex max-w-xl gap-3 bg-bg/90 p-3 backdrop-blur md:max-w-3xl">
        <Button variant="soft" disabled={saving} onClick={() => setStage('input')}>Quay lại</Button>
        <Button
          className="flex-1"
          disabled={
            saving ||
            loading ||
            !!dataError ||
            (plan.toAdd.length === 0 && (dupMode !== 'merge' || plan.duplicates.length === 0))
          }
          onClick={() => void save()}
        >
          {dupMode === 'merge' && plan.duplicates.length > 0
            ? plan.toAdd.length > 0
              ? `Lưu ${plan.toAdd.length} câu và gộp ${plan.duplicates.length} câu`
              : `Gộp ${plan.duplicates.length} câu trùng`
            : `Lưu ${plan.toAdd.length} câu vào thư viện`}
        </Button>
      </div>
    </div>
  );
}
