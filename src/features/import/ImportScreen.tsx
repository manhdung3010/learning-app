import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { docItems, DOC_SCOPE_NOTE, DOC_TITLE, newDocItems } from '../../data/doc';
import { EXPANDED_TITLE, expandedItems, newExpandedItems } from '../../data/expanded';
import { newSeedItems, seedItems, SEED_TITLE } from '../../data/seed';
import { todayString } from '../../domain/dates';
import type { ImportItem } from '../../domain/types';
import { addQuestions } from '../../storage/repo';
import { Button, Card } from '../../ui/Clay';
import { Confetti } from '../../ui/Confetti';
import { Icon } from '../../ui/Icon';
import { ModalArt } from '../../ui/ModalArt';

const CHAPTERS = [
  'Nhập môn Kinh tế chính trị',
  'Hàng hoá, thị trường và vai trò của tiền tệ',
  'Giá trị thặng dư trong nền kinh tế thị trường',
  'Cạnh tranh và độc quyền trong nền kinh tế thị trường',
  'Kinh tế thị trường định hướng XHCN và các quan hệ lợi ích kinh tế',
  'Công nghiệp hoá, hiện đại hoá và hội nhập quốc tế',
];

const STUDY_DOCS = CHAPTERS.map((title, i) => ({
  id: i + 1,
  title: `Chương ${i + 1} – ${title}`,
  url: `docs/chuong-${i + 1}.pdf`,
}));

const SLIDES = CHAPTERS.map((title, i) => ({
  id: i + 1,
  title: `Slide Chương ${i + 1} – ${title}`,
  url: `docs/slide-${i + 1}.pdf`,
}));

function DocRow({ title, url }: { title: string; url: string }) {
  return (
    <li>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="clay clay-press flex items-center gap-3 bg-surface p-4"
      >
        <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-surface-2">
          <Icon name="book" className="size-5 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-sm text-ink">{title}</p>
          <p className="text-xs font-extrabold text-ink-soft">PDF · Bấm để mở</p>
        </div>
        <Icon name="download" className="size-5 shrink-0 text-ink-soft" />
      </a>
    </li>
  );
}

interface QuestionSetCardProps {
  title: string;
  subtitle: string;
  items: ImportItem[];
  pickNew: (fingerprints: Set<string>, ids: Set<string>) => ImportItem[];
  buttonVariant: 'orange' | 'primary';
  doneAlreadyMsg: string;
  onAdded: () => void;
}

/** Một bộ câu hỏi: trạng thái đã nạp, nút nạp, thông báo kết quả. */
function QuestionSetCard({
  title,
  subtitle,
  items,
  pickNew,
  buttonVariant,
  doneAlreadyMsg,
  onAdded,
}: QuestionSetCardProps) {
  const { db, questions, loading, error: dataError, refresh } = useAppData();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(0);

  const fingerprints = new Set(questions.map((q) => q.fingerprint));
  const ids = new Set(questions.map((q) => q.id));
  const loaded = items.length > 0 && items.every((i) => ids.has(i.question.id));

  async function load() {
    setBusy(true);
    setError(null);
    try {
      const fresh = pickNew(fingerprints, ids);
      if (fresh.length === 0) {
        setError(doneAlreadyMsg);
        return;
      }
      await addQuestions(db, fresh, todayString());
      await refresh();
      setAdded(fresh.length);
      setDone(true);
      onAdded();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không nạp được bộ câu hỏi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p className="font-black">{title}</p>
          <p className="text-sm font-bold text-ink-soft">{subtitle}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
            loaded ? 'bg-ok-bg' : 'bg-surface-2 text-ink-soft'
          }`}
        >
          {loaded ? '✓ Đã nạp' : 'Chưa nạp'}
        </span>
      </div>

      {done ? (
        <div className="space-y-2">
          <ModalArt keyword="thanks" />
          <p className="text-center font-black">Đã thêm {added} câu vào thư viện!</p>
          <Button variant="primary" className="w-full" onClick={() => navigate('/practice')}>
            Luyện tập ngay
          </Button>
        </div>
      ) : loaded ? (
        <Button variant="soft" className="w-full" onClick={() => navigate('/library')}>
          <Icon name="book" className="size-4" /> Xem trong thư viện
        </Button>
      ) : items.length === 0 ? (
        <Button variant="soft" className="w-full" disabled>
          Chưa có câu hỏi
        </Button>
      ) : (
        <>
          <Button
            variant={buttonVariant}
            className="w-full"
            disabled={busy || loading || !!dataError}
            onClick={() => void load()}
          >
            <Icon name="download" className="size-4" />
            {busy ? 'Đang nạp…' : `Nạp ${items.length} câu vào thư viện`}
          </Button>
          {error && (
            <p role="alert" className="rounded-2xl bg-bad-bg p-3 text-sm font-bold">
              {error}
            </p>
          )}
        </>
      )}
    </Card>
  );
}

export function ImportScreen() {
  const [celebrate, setCelebrate] = useState(false);
  const seed = seedItems();
  const slide = expandedItems();
  const doc = docItems();

  return (
    <div className="space-y-6 pb-8">
      {celebrate && <Confetti />}
      <h1 className="text-2xl font-black">Tài nguyên học tập</h1>

      {/* ── Bộ 1: đề cũ ── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon name="timer" className="size-5 text-primary" />
          <h2 className="text-lg font-black">Bộ 1 · Đề thi cũ</h2>
        </div>
        <QuestionSetCard
          title={SEED_TITLE}
          subtitle={`${seed.length} câu trắc nghiệm · đề thi các năm trước`}
          items={seed}
          pickNew={newSeedItems}
          buttonVariant="orange"
          doneAlreadyMsg="Bộ đề thi cũ đã có đầy đủ trong thư viện."
          onAdded={() => setCelebrate(true)}
        />
      </section>

      {/* ── Bộ 2: từ slide ── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon name="grid" className="size-5 text-primary" />
          <h2 className="text-lg font-black">Bộ 2 · Câu hỏi từ slide</h2>
        </div>
        <QuestionSetCard
          title={EXPANDED_TITLE}
          subtitle={`${slide.length} câu · 6 chương · soạn từ slide bài giảng`}
          items={slide}
          pickNew={newExpandedItems}
          buttonVariant="primary"
          doneAlreadyMsg="Bộ câu hỏi từ slide đã có đầy đủ trong thư viện."
          onAdded={() => setCelebrate(true)}
        />
      </section>

      {/* ── Bộ 3: từ tài liệu PDF ── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon name="book" className="size-5 text-primary" />
          <h2 className="text-lg font-black">Bộ 3 · Câu hỏi từ trích đoạn tài liệu PDF</h2>
        </div>
        <QuestionSetCard
          title={DOC_TITLE}
          subtitle={`${doc.length} câu · 6 chương · soạn từ trích đoạn PDF, chưa phủ hết giáo trình`}
          items={doc}
          pickNew={newDocItems}
          buttonVariant="primary"
          doneAlreadyMsg="Bộ câu hỏi từ tài liệu PDF đã có đầy đủ trong thư viện."
          onAdded={() => setCelebrate(true)}
        />
        <p className="text-xs font-bold text-ink-soft">{DOC_SCOPE_NOTE}</p>
      </section>

      {/* ── Tài liệu ── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon name="book" className="size-5 text-primary" />
          <h2 className="text-lg font-black">Tài liệu học tập</h2>
        </div>
        <p className="text-sm font-bold text-ink-soft">6 chương · bấm để mở PDF</p>
        <ul className="space-y-2">
          {STUDY_DOCS.map((d) => (
            <DocRow key={d.id} title={d.title} url={d.url} />
          ))}
        </ul>
      </section>

      {/* ── Slide ── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon name="grid" className="size-5 text-primary" />
          <h2 className="text-lg font-black">Slide bài giảng</h2>
        </div>
        <p className="text-sm font-bold text-ink-soft">6 bộ slide · bấm để mở PDF</p>
        <ul className="space-y-2">
          {SLIDES.map((s) => (
            <DocRow key={s.id} title={s.title} url={s.url} />
          ))}
        </ul>
      </section>
    </div>
  );
}
