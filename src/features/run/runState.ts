import {
  MANUAL_STUDY_CONFIG, MAX_REQUEUES, goalReached, requeueOnWrong, type StudyModeConfig,
} from '../../domain/studyMode';
import type { AttemptItem, UserAnswer } from '../../domain/types';

export interface RunState {
  cfg: StudyModeConfig;
  /** id các câu theo thứ tự làm; câu sai có thể được nối thêm vào cuối. */
  queue: string[];
  index: number;
  phase: 'answering' | 'revealed';
  answer: UserAnswer | null;
  items: AttemptItem[];
  finished: boolean;
  streak: number;
  bestStreak: number;
  /** Số lần mỗi câu đã bị đưa lại hàng đợi. */
  requeues: Record<string, number>;
  /** Câu hiện tại bị chấm sai vì hết giờ. */
  timedOut: boolean;
}

export type RunAction =
  | { type: 'change'; answer: UserAnswer }
  | { type: 'commit'; item: AttemptItem; timedOut?: boolean }
  | { type: 'next' };

export function initialRunState(queue: string[] = [], cfg: StudyModeConfig = MANUAL_STUDY_CONFIG): RunState {
  return {
    cfg, queue, index: 0, phase: 'answering', answer: null, items: [], finished: false,
    streak: 0, bestStreak: 0, requeues: {}, timedOut: false,
  };
}

/** Câu hiện tại là câu cuối: hết hàng đợi, hoặc đã đạt mục tiêu chuỗi. */
export function isLastInRun(s: RunState): boolean {
  return s.index + 1 >= s.queue.length || goalReached(s.cfg, s.streak);
}

export function runReducer(s: RunState, a: RunAction): RunState {
  switch (a.type) {
    case 'change':
      return s.phase === 'answering' && !s.finished ? { ...s, answer: a.answer } : s;
    case 'commit': {
      if (s.phase !== 'answering' || s.finished) return s;
      const { item } = a;
      const streak = item.correct ? s.streak + 1 : 0;
      const used = s.requeues[item.questionId] ?? 0;
      const again = !item.correct && requeueOnWrong(s.cfg) && used < MAX_REQUEUES;
      return {
        ...s,
        phase: 'revealed',
        answer: item.answer,
        items: [...s.items, item],
        streak,
        bestStreak: Math.max(s.bestStreak, streak),
        queue: again ? [...s.queue, item.questionId] : s.queue,
        requeues: again ? { ...s.requeues, [item.questionId]: used + 1 } : s.requeues,
        timedOut: !!a.timedOut,
      };
    }
    case 'next':
      if (s.phase !== 'revealed' || s.finished) return s;
      return isLastInRun(s)
        ? { ...s, finished: true }
        : { ...s, index: s.index + 1, phase: 'answering', answer: null, timedOut: false };
  }
}
