import { useEffect, useId, useRef } from 'react';
import { diffChoices, gradeQuestion } from '../../domain/grading';
import type { Question, UserAnswer } from '../../domain/types';
import { Button } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';
import { scrollToTop } from '../../ui/scroll';

const TYPE_LABEL: Record<Question['type'], string> = {
  single: 'Chọn một đáp án',
  multiple: 'Chọn tất cả đáp án đúng',
  truefalse: 'Đúng hay sai?',
  fill: 'Điền đáp án',
};

export const letterOf = (i: number): string => String.fromCharCode(65 + i);

export interface QuestionViewProps {
  question: Question;
  answer: UserAnswer | null;
  /** Hiện đúng/sai (và khoá thao tác). */
  revealed: boolean;
  disabled?: boolean;
  /** Luyện tập/Ôn tập: chọn xong chấm ngay. Thi thử: false. */
  instant: boolean;
  onChange: (a: UserAnswer) => void;
  onCommit: (a: UserAnswer) => void;
  /** Chuyển tiêu điểm tới câu hỏi khi đổi câu (mặc định bật; tắt khi liệt kê nhiều câu). */
  autoFocusHeading?: boolean;
}

export function QuestionView({
  question: q,
  answer,
  revealed,
  disabled = false,
  instant,
  onChange,
  onCommit,
  autoFocusHeading = true,
}: QuestionViewProps) {
  const uid = useId();
  const textId = `q-${uid}`;
  const fillId = `fill-${uid}`;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!autoFocusHeading) return;
    scrollToTop();
    if (q.type === 'fill' && inputRef.current && !inputRef.current.disabled) {
      inputRef.current.focus({ preventScroll: true });
    } else {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [q.id, q.type, autoFocusHeading]);

  const locked = disabled || revealed;
  const multi = q.type === 'multiple';
  const picked = Array.isArray(answer) ? answer : [];
  const typed = typeof answer === 'string' ? answer : '';
  const rightSet = new Set(q.correctIds);

  return (
    <section aria-labelledby={textId} className="space-y-4">
      <p className="text-xs font-extrabold uppercase tracking-wide text-primary">{TYPE_LABEL[q.type]}</p>
      <h2
        id={textId}
        ref={headingRef}
        tabIndex={-1}
        className="whitespace-pre-line text-xl font-extrabold leading-snug focus:outline-none"
      >
        {q.text}
      </h2>

      {q.type === 'fill' ? (
        <div className="space-y-3">
          <label htmlFor={fillId} className="block text-sm font-extrabold text-ink-soft">
            Câu trả lời của bạn
          </label>
          <input
            id={fillId}
            ref={inputRef}
            type="text"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={typed}
            disabled={locked}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.repeat && instant && !locked && typed.trim() !== '') {
                e.preventDefault();
                onCommit(typed);
              }
            }}
            className="clay-inset min-h-14 w-full bg-surface px-4 text-lg font-bold text-ink"
          />
          {instant && !revealed && (
            <Button className="w-full" disabled={typed.trim() === ''} onClick={() => onCommit(typed)}>
              Kiểm tra
            </Button>
          )}
          {revealed && (
            <p
              className={cx(
                'rounded-2xl p-3 font-bold',
                gradeQuestion(q, typed) ? 'bg-ok-bg' : 'bg-bad-bg',
              )}
            >
              <span className="block text-sm text-ink-soft">Đáp án chấp nhận được</span>
              {q.acceptedAnswers.join(' · ')}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div
            role={multi ? 'group' : 'radiogroup'}
            aria-labelledby={textId}
            className="space-y-3"
          >
            {q.choices.map((c, i) => {
              const isPicked = picked.includes(c.id);
              const isRight = rightSet.has(c.id);
              let tone = 'bg-surface';
              if (revealed) {
                if (isRight) tone = 'bg-ok-bg ring-4 ring-green anim-pop';
                else if (isPicked) tone = 'bg-bad-bg ring-4 ring-red anim-shake';
                else tone = 'bg-surface';
              } else if (isPicked) {
                tone = 'bg-surface-2 ring-4 ring-primary';
              }
              return (
                <button
                  key={c.id}
                  type="button"
                  role={multi ? 'checkbox' : 'radio'}
                  aria-checked={isPicked}
                  disabled={locked}
                  onClick={() => {
                    if (multi) {
                      onChange(isPicked ? picked.filter((x) => x !== c.id) : [...picked, c.id]);
                    } else {
                      onChange([c.id]);
                      if (instant) onCommit([c.id]);
                    }
                  }}
                  className={cx(
                    'clay clay-press flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-base font-bold text-ink',
                    tone,
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-black"
                  >
                    {letterOf(i)}
                  </span>
                  <span className="flex-1">{c.text}</span>
                  {revealed && isRight && <Icon name="check" className="text-green" />}
                  {revealed && isPicked && !isRight && <Icon name="x" className="text-red" />}
                  {revealed && isRight && <span className="sr-only">(đáp án đúng)</span>}
                  {revealed && isPicked && !isRight && <span className="sr-only">(bạn chọn, sai)</span>}
                </button>
              );
            })}
          </div>
          {multi && instant && !revealed && (
            <Button className="w-full" disabled={picked.length === 0} onClick={() => onCommit(picked)}>
              Kiểm tra
            </Button>
          )}
          {multi && revealed && <MultiDiff question={q} picked={picked} />}
        </div>
      )}
    </section>
  );
}

function MultiDiff({ question: q, picked }: { question: Question; picked: string[] }) {
  const { missing, extra } = diffChoices(q, picked);
  if (missing.length === 0 && extra.length === 0) return null;
  const names = (ids: string[]) =>
    ids.map((id) => letterOf(q.choices.findIndex((c) => c.id === id))).join(', ');
  return (
    <p className="rounded-2xl bg-surface-2 p-3 text-sm font-bold">
      {missing.length > 0 && <span className="block">Bạn chọn thiếu: {names(missing)}</span>}
      {extra.length > 0 && <span className="block">Bạn chọn thừa: {names(extra)}</span>}
    </p>
  );
}
