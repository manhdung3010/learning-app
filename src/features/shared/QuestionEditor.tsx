import { useId, useState } from 'react';
import {
  addChoice, removeChoice, setChoiceText, setType, toggleCorrect, type Editable,
} from '../../importer/revise';
import { Button, Chip } from '../../ui/Clay';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';

export const TYPES: Array<{ type: Editable['type']; label: string }> = [
  { type: 'single', label: 'Một đáp án' },
  { type: 'multiple', label: 'Nhiều đáp án' },
  { type: 'truefalse', label: 'Đúng/Sai' },
  { type: 'fill', label: 'Điền khuyết' },
];

const FIELD = 'clay-inset w-full bg-surface px-4 py-3 text-base font-semibold text-ink';

/**
 * Trình sửa câu hỏi (controlled). Giữ state cục bộ cho ô đáp án chấp nhận, nên nơi gọi
 * PHẢI truyền `key` (vd. id câu) để reset khi câu đang sửa thay đổi.
 */
export function QuestionEditor<T extends Editable>({
  value,
  onChange,
}: {
  value: T;
  onChange: (next: T) => void;
}) {
  const uid = useId();
  const [acceptedRaw, setAcceptedRaw] = useState(() => value.acceptedAnswers.join('\n'));

  return (
    <div className="space-y-4">
      <label className="block space-y-1">
        <span className="text-sm font-extrabold text-ink-soft">Nội dung câu hỏi</span>
        <textarea
          className={FIELD}
          rows={3}
          value={value.text}
          onChange={(e) => onChange({ ...value, text: e.target.value })}
        />
      </label>

      <div role="group" aria-label="Loại câu hỏi" className="flex flex-wrap gap-2">
        {TYPES.map((t) => (
          <Chip
            key={t.type}
            selected={value.type === t.type}
            onClick={() => {
              const next = setType(value, t.type);
              if (t.type === 'fill') setAcceptedRaw(next.acceptedAnswers.join('\n'));
              onChange(next);
            }}
          >
            {t.label}
          </Chip>
        ))}
      </div>

      {value.type === 'fill' ? (
        <label className="block space-y-1">
          <span className="text-sm font-extrabold text-ink-soft">Đáp án chấp nhận (mỗi dòng một đáp án)</span>
          <textarea
            className={FIELD}
            rows={3}
            value={acceptedRaw}
            onChange={(e) => {
              setAcceptedRaw(e.target.value);
              onChange({
                ...value,
                acceptedAnswers: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
              });
            }}
          />
        </label>
      ) : (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-extrabold text-ink-soft">
            Lựa chọn (bấm vòng tròn để đặt đáp án đúng)
          </legend>
          {value.choices.map((c, i) => {
            const right = value.correctIds.includes(c.id);
            return (
              <div key={c.id} className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={right}
                  aria-label={`Đáp án đúng: lựa chọn ${i + 1}`}
                  onClick={() => onChange(toggleCorrect(value, c.id))}
                  className={cx(
                    'grid size-11 shrink-0 place-items-center rounded-full',
                    right ? 'bg-green text-on-green' : 'bg-surface-2 text-ink-soft',
                  )}
                >
                  <Icon name="check" className={right ? '' : 'opacity-30'} />
                </button>
                <input
                  className={cx(FIELD, 'min-h-12 py-2')}
                  aria-label={`Nội dung lựa chọn ${i + 1}`}
                  value={c.text}
                  onChange={(e) => onChange(setChoiceText(value, c.id, e.target.value))}
                />
                <button
                  type="button"
                  aria-label={`Xoá lựa chọn ${i + 1}`}
                  onClick={() => onChange(removeChoice(value, c.id))}
                  className="grid size-11 shrink-0 place-items-center text-red"
                >
                  <Icon name="trash" />
                </button>
              </div>
            );
          })}
          <Button variant="soft" size="sm" onClick={() => onChange(addChoice(value))}>
            <Icon name="plus" className="size-4" /> Thêm lựa chọn
          </Button>
        </fieldset>
      )}

      <label className="block space-y-1" htmlFor={`${uid}-exp`}>
        <span className="text-sm font-extrabold text-ink-soft">Giải thích (tuỳ chọn)</span>
        <textarea
          id={`${uid}-exp`}
          className={FIELD}
          rows={2}
          value={value.explanation}
          onChange={(e) => onChange({ ...value, explanation: e.target.value })}
        />
      </label>
    </div>
  );
}
