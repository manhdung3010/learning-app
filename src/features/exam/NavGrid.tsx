import { isAnswered } from '../../domain/session';
import type { UserAnswer } from '../../domain/types';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';

export function NavGrid({
  ids,
  index,
  answers,
  flagged,
  onGo,
}: {
  ids: string[];
  index: number;
  answers: Record<string, UserAnswer>;
  flagged: string[];
  onGo: (i: number) => void;
}) {
  return (
    <ol className="grid grid-cols-5 gap-2 sm:grid-cols-8">
      {ids.map((id, i) => {
        const done = isAnswered(answers[id]);
        const flag = flagged.includes(id);
        return (
          <li key={id}>
            <button
              type="button"
              aria-label={`Câu ${i + 1}, ${done ? 'đã làm' : 'chưa làm'}${flag ? ', đã gắn cờ' : ''}`}
              aria-current={i === index ? 'step' : undefined}
              onClick={() => onGo(i)}
              className={cx(
                'relative grid min-h-11 w-full place-items-center rounded-xl font-black',
                done ? 'bg-primary text-on-primary' : 'bg-surface-2 text-ink',
                i === index && 'ring-4 ring-orange',
              )}
            >
              {i + 1}
              {flag && (
                <span aria-hidden="true" className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-yellow text-night">
                  <Icon name="flag" className="size-3" />
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
