import type { AttemptItem, UserAnswer } from '../../domain/types';

export interface RunState {
  index: number;
  phase: 'answering' | 'revealed';
  answer: UserAnswer | null;
  items: AttemptItem[];
  finished: boolean;
}

export type RunAction =
  | { type: 'change'; answer: UserAnswer }
  | { type: 'commit'; item: AttemptItem }
  | { type: 'next'; total: number };

export function initialRunState(): RunState {
  return { index: 0, phase: 'answering', answer: null, items: [], finished: false };
}

export function runReducer(s: RunState, a: RunAction): RunState {
  switch (a.type) {
    case 'change':
      return s.phase === 'answering' && !s.finished ? { ...s, answer: a.answer } : s;
    case 'commit':
      return s.phase === 'answering' && !s.finished
        ? { ...s, phase: 'revealed', answer: a.item.answer, items: [...s.items, a.item] }
        : s;
    case 'next':
      if (s.phase !== 'revealed' || s.finished) return s;
      return s.index + 1 >= a.total
        ? { ...s, finished: true }
        : { ...s, index: s.index + 1, phase: 'answering', answer: null };
  }
}
