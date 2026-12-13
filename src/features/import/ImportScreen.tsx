import { useState } from 'react';
import { useAppData } from '../../app/AppData';
import { navigate } from '../../app/route';
import { newSeedItems, seedItems, SEED_TITLE } from '../../data/seed';
import { EXPANDED_TITLE, expandedItems, newExpandedItems } from '../../data/expanded';
import { todayString } from '../../domain/dates';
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

export function ImportScreen() {
  const { db, questions, loading, error: dataError, refresh } = useAppData();

  // Seed state
  const [seedLoading, setSeedLoading] = useState(false);
  const [seedDone, setSeedDone] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [addedCount, setAddedCount] = useState(0);

  // Expanded state
  const [extLoading, setExtLoading] = useState(false);
  const [extDone, setExtDone] = useState(false);
  const [extError, setExtError] = useState<string | null>(null);
  const [extAddedCount, setExtAddedCount] = useState(0);

  const existing = new Set(questions.map((q) => q.fingerprint));
  const existingIds = new Set(questions.map((q) => q.id));
  const seedLoaded = seedItems().every((i) => existingIds.has(i.question.id));
  const extLoaded = expandedItems().every((i) => existingIds.has(i.question.id));

  async function loadSeed() {
    setSeedLoading(true);
    setSeedError(null);
    try {
      const items = newSeedItems(existing, existingIds);
      if (items.length === 0) {
        setSeedError('Bộ đề thi đã có đầy đủ trong thư viện.');
        return;
      }
      await addQuestions(db, items, todayString());
      await refresh();
      setAddedCount(items.length);
      setSeedDone(true);
    } catch (e) {
      setSeedError(e instanceof Error ? e.message : 'Không nạp được bộ đề.');
    } finally {
      setSeedLoading(false);
    }
  }

  async function loadExpanded() {
    setExtLoading(true);
    setExtError(null);
    try {
      const items = newExpandedItems(existing, existingIds);
      if (items.length === 0) {
        setExtError('Bộ câu hỏi mở rộng đã có đầy đủ trong thư viện.');
        return;
      }
      await addQuestions(db, items, todayString());
      await refresh();
      setExtAddedCount(items.length);
      setExtDone(true);
    } catch (e) {
      setExtError(e instanceof Error ? e.message : 'Không nạp được bộ câu hỏi mở rộng.');
    } finally {
      setExtLoading(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      {(seedDone || extDone) && <Confetti />}
      <h1 className="text-2xl font-black">Tài nguyên học tập</h1>

      {/* ── Bộ câu hỏi thi ── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon name="timer" className="size-5 text-primary" />
          <h2 className="text-lg font-black">Bộ câu hỏi thi</h2>
        </div>
        <Card className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <p className="font-black">{SEED_TITLE}</p>
              <p className="text-sm font-bold text-ink-soft">{seedItems().length} câu trắc nghiệm · 6 chương</p>
            </div>
            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
                seedLoaded ? 'bg-ok-bg' : 'bg-surface-2 text-ink-soft'
              }`}
            >
              {seedLoaded ? '✓ Đã nạp' : 'Chưa nạp'}
            </span>
          </div>

          {seedDone ? (
            <div className="space-y-2">
              <ModalArt keyword="thanks" />
              <p className="text-center font-black">Đã thêm {addedCount} câu vào thư viện!</p>
              <Button variant="primary" className="w-full" onClick={() => navigate('/practice')}>
                Luyện tập ngay
              </Button>
            </div>
          ) : seedLoaded ? (
            <Button variant="soft" className="w-full" onClick={() => navigate('/library')}>
              <Icon name="book" className="size-4" /> Xem trong thư viện
            </Button>
          ) : (
            <>
              <Button
                variant="orange"
                className="w-full"
                disabled={seedLoading || loading || !!dataError}
                onClick={() => void loadSeed()}
              >
                <Icon name="download" className="size-4" />
                {seedLoading ? 'Đang nạp…' : `Nạp ${seedItems().length} câu vào thư viện`}
              </Button>
              {seedError && (
                <p role="alert" className="rounded-2xl bg-bad-bg p-3 text-sm font-bold">
                  {seedError}
                </p>
              )}
            </>
          )}
        </Card>
      </section>

      {/* ── Bộ câu hỏi mở rộng ── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon name="plus" className="size-5 text-primary" />
          <h2 className="text-lg font-black">Bộ câu hỏi mở rộng</h2>
        </div>
        <Card className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <p className="font-black">{EXPANDED_TITLE}</p>
              <p className="text-sm font-bold text-ink-soft">{expandedItems().length} câu · 6 chương · từ slide bài giảng</p>
            </div>
            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
                extLoaded ? 'bg-ok-bg' : 'bg-surface-2 text-ink-soft'
              }`}
            >
              {extLoaded ? '✓ Đã nạp' : 'Chưa nạp'}
            </span>
          </div>

          {extDone ? (
            <div className="space-y-2">
              <ModalArt keyword="thanks" />
              <p className="text-center font-black">Đã thêm {extAddedCount} câu vào thư viện!</p>
              <Button variant="primary" className="w-full" onClick={() => navigate('/practice')}>
                Luyện tập ngay
              </Button>
            </div>
          ) : extLoaded ? (
            <Button variant="soft" className="w-full" onClick={() => navigate('/library')}>
              <Icon name="book" className="size-4" /> Xem trong thư viện
            </Button>
          ) : (
            <>
              <Button
                variant="primary"
                className="w-full"
                disabled={extLoading || loading || !!dataError}
                onClick={() => void loadExpanded()}
              >
                <Icon name="download" className="size-4" />
                {extLoading ? 'Đang nạp…' : `Nạp ${expandedItems().length} câu mở rộng`}
              </Button>
              {extError && (
                <p role="alert" className="rounded-2xl bg-bad-bg p-3 text-sm font-bold">
                  {extError}
                </p>
              )}
            </>
          )}
        </Card>
      </section>

      {/* ── Tài liệu ── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon name="book" className="size-5 text-primary" />
          <h2 className="text-lg font-black">Tài liệu học tập</h2>
        </div>
        <p className="text-sm font-bold text-ink-soft">6 chương · bấm để mở PDF</p>
        <ul className="space-y-2">
          {STUDY_DOCS.map((doc) => (
            <DocRow key={doc.id} title={doc.title} url={doc.url} />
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
          {SLIDES.map((slide) => (
            <DocRow key={slide.id} title={slide.title} url={slide.url} />
          ))}
        </ul>
      </section>
    </div>
  );
}
