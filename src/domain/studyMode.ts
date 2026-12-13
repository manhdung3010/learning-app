export type StudyMode = 'quick' | 'repeat' | 'timed' | 'streak' | 'smart';

export const STUDY_MODES: readonly StudyMode[] = ['quick', 'repeat', 'timed', 'streak', 'smart'];

export const MODE_LABEL: Record<StudyMode, string> = {
  quick: 'Học nhanh',
  repeat: 'Sửa đến khi đúng',
  timed: 'Bấm giờ',
  streak: 'Chuỗi đúng',
  smart: 'Ôn thông minh',
};

export const MODE_HINT: Record<StudyMode, string> = {
  quick: 'Đúng thì tự chuyển câu, sai thì dừng để đọc giải thích.',
  repeat: 'Câu sai quay lại cuối hàng, làm đến khi đúng hết.',
  timed: 'Mỗi câu có đếm ngược, hết giờ tính là sai.',
  streak: 'Đạt đủ số câu đúng liên tiếp; sai là về 0.',
  smart: 'Ưu tiên câu hay sai, mới sai gần đây hoặc lâu chưa gặp.',
};

/** null = tắt tự chuyển. */
export const AUTO_NEXT_OPTIONS: ReadonlyArray<number | null> = [null, 1000, 1500, 2000, 4000];
export const TIMER_OPTIONS: readonly number[] = [10, 15, 30];
export const GOAL_OPTIONS: readonly number[] = [5, 10, 20];
/** Số lần tối đa một câu được đưa lại hàng đợi. */
export const MAX_REQUEUES = 3;

export interface StudyModeConfig {
  mode: StudyMode;
  /** Thời gian chờ trước khi tự chuyển câu sau khi trả lời đúng; null = bấm tay. */
  autoNextMs: number | null;
  /** Giờ mỗi câu (giây), chỉ dùng ở chế độ Bấm giờ. */
  timerSec: number;
  /** Mục tiêu số câu đúng liên tiếp, chỉ dùng ở chế độ Chuỗi đúng. */
  streakGoal: number;
}

export const DEFAULT_STUDY_CONFIG: StudyModeConfig = {
  mode: 'quick',
  autoNextMs: 1500,
  timerSec: 15,
  streakGoal: 10,
};

/** Hành vi cũ (bấm tay), dùng cho Ôn tập và link luyện tập cũ. */
export const MANUAL_STUDY_CONFIG: StudyModeConfig = { ...DEFAULT_STUDY_CONFIG, autoNextMs: null };

export function sanitizeStudyConfig(raw: unknown): StudyModeConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_STUDY_CONFIG;
  const r = raw as Record<string, unknown>;
  const d = DEFAULT_STUDY_CONFIG;
  return {
    mode: STUDY_MODES.includes(r.mode as StudyMode) ? (r.mode as StudyMode) : d.mode,
    autoNextMs:
      r.autoNextMs === null
        ? null
        : AUTO_NEXT_OPTIONS.includes(r.autoNextMs as number)
          ? (r.autoNextMs as number)
          : d.autoNextMs,
    timerSec: TIMER_OPTIONS.includes(r.timerSec as number) ? (r.timerSec as number) : d.timerSec,
    streakGoal: GOAL_OPTIONS.includes(r.streakGoal as number) ? (r.streakGoal as number) : d.streakGoal,
  };
}

export function studyConfigToParams(
  cfg: StudyModeConfig,
  into: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  into.set('mode', cfg.mode);
  into.set('auto', cfg.autoNextMs === null ? 'off' : String(cfg.autoNextMs));
  into.set('timer', String(cfg.timerSec));
  into.set('goal', String(cfg.streakGoal));
  return into;
}

export function studyConfigFromParams(p: URLSearchParams): StudyModeConfig {
  if (!p.has('mode')) return MANUAL_STUDY_CONFIG;
  const auto = p.get('auto');
  return sanitizeStudyConfig({
    mode: p.get('mode'),
    autoNextMs: auto === 'off' ? null : auto === null ? undefined : Number(auto),
    timerSec: Number(p.get('timer')),
    streakGoal: Number(p.get('goal')),
  });
}

export const STUDY_KEY = 'quiz-study-mode-v1';

export function loadStudyConfig(): StudyModeConfig {
  try {
    const raw = localStorage.getItem(STUDY_KEY);
    return raw ? sanitizeStudyConfig(JSON.parse(raw)) : DEFAULT_STUDY_CONFIG;
  } catch {
    return DEFAULT_STUDY_CONFIG;
  }
}

export function saveStudyConfig(cfg: StudyModeConfig): void {
  try {
    localStorage.setItem(STUDY_KEY, JSON.stringify(cfg));
  } catch {
    // Bỏ qua khi chế độ riêng tư chặn localStorage.
  }
}

/** Số ms chờ trước khi tự chuyển; null = dừng chờ người dùng bấm. Câu sai luôn dừng. */
export function autoNextDelay(cfg: StudyModeConfig, correct: boolean): number | null {
  return correct ? cfg.autoNextMs : null;
}

export function requeueOnWrong(cfg: StudyModeConfig): boolean {
  return cfg.mode === 'repeat' || cfg.mode === 'streak';
}

export function goalReached(cfg: StudyModeConfig, streak: number): boolean {
  return cfg.mode === 'streak' && streak >= cfg.streakGoal;
}

/** Chế độ kết thúc theo điều kiện riêng nên không hỏi "Số câu". */
export function hidesQuestionCount(cfg: StudyModeConfig): boolean {
  return cfg.mode === 'streak' || cfg.mode === 'repeat';
}
