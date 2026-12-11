import { useRef, useState } from 'react';
import { correctAnswerTexts } from '../../domain/session';
import type { Question } from '../../domain/types';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';

export function FeedbackPanel({
  question: q,
  correct,
  note,
  onNoteSave,
  showNote = true,
}: {
  question: Question;
  /** null = không hiện biểu ngữ đúng/sai (xem lại trong Thư viện). */
  correct: boolean | null;
  note: string;
  onNoteSave: (note: string) => void;
  /** false: ẩn ô ghi chú. */
  showNote?: boolean;
}) {
  const [draft, setDraft] = useState(note);
  const saved = useRef(note);
  return (
    <div className="space-y-3">
      {correct !== null && (
        <div role="status">
          <FeedbackBanner question={q} correct={correct} />
        </div>
      )}
      {q.explanation.trim() !== '' && (
        <div className="flex gap-3 rounded-2xl bg-surface-2 p-4">
          <Icon name="bulb" className="mt-0.5 text-orange" />
          <p className="whitespace-pre-line font-semibold">{q.explanation}</p>
        </div>
      )}
      {showNote && (
        <label className="block space-y-1">
          <span className="text-sm font-extrabold text-ink-soft">Ghi chú của bạn</span>
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              if (draft === saved.current) return;
              saved.current = draft;
              onNoteSave(draft);
            }}
            className="clay-inset w-full bg-surface px-4 py-3 text-base font-semibold text-ink"
          />
        </label>
      )}
    </div>
  );
}

/** Biểu ngữ đúng/sai (không có role; nơi dùng tự đặt vùng live). */
export function FeedbackBanner({ question: q, correct }: { question: Question; correct: boolean }) {
  return (
    <div className={cx('rounded-2xl p-4 text-lg font-black', correct ? 'bg-ok-bg' : 'bg-bad-bg')}>
      {correct ? 'Chính xác!' : 'Chưa đúng'}
      {!correct && q.type !== 'fill' && (
        <span className="mt-1 block text-base font-bold">
          Đáp án đúng: {correctAnswerTexts(q).join(' · ')}
        </span>
      )}
    </div>
  );
}
