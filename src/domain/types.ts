export type QuestionType = 'single' | 'multiple' | 'truefalse' | 'fill';

export interface Choice {
  id: string;
  text: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  text: string;
  /** Rỗng với câu điền khuyết. */
  choices: Choice[];
  /** id các lựa chọn đúng (câu chọn đáp án). */
  correctIds: string[];
  /** Các đáp án chấp nhận được (câu điền khuyết). */
  acceptedAnswers: string[];
  explanation: string;
  group?: string;
  image?: string;
  fingerprint: string;
  /** Thứ tự nhập (tăng dần từ 1), để làm bài tuần tự đúng thứ tự đề. */
  seq?: number;
}

/** Mảng id lựa chọn (câu chọn đáp án) hoặc chuỗi người dùng gõ (điền khuyết). */
export type UserAnswer = string[] | string;

export type PreviousResult = 'correct' | 'wrong' | null;

export interface ImportItem {
  question: Question;
  previousResult: PreviousResult;
}

export interface ProgressRecord {
  questionId: string;
  correct: number;
  wrong: number;
  /** Số lần đúng liên tiếp. */
  streak: number;
  /** 0 = chưa học, 1..5 = hộp Leitner. */
  box: number;
  /** YYYY-MM-DD, null nếu chưa lên lịch. */
  dueDate: string | null;
  flagged: boolean;
  note: string;
  /** Thời gian trả lời trung bình (ms). */
  avgMs: number;
  /** Số lần đã trả lời trong app. */
  answered: number;
  lastAnswerAt: number | null;
}

export interface AttemptItem {
  questionId: string;
  answer: UserAnswer;
  correct: boolean;
  ms: number;
}

/** Trạng thái bài thi thử đang làm dở (lưu để làm tiếp). */
export interface ExamInfo {
  questionIds: string[];
  limitMs: number;
  /** Mốc hết giờ theo đồng hồ thật (epoch ms). */
  deadline: number;
  answers: Record<string, UserAnswer>;
  flagged: string[];
}

export interface AttemptRecord {
  id: string;
  mode: 'practice' | 'exam' | 'review' | 'flashcard';
  startedAt: number;
  finishedAt: number | null;
  durationMs: number;
  score: number;
  total: number;
  items: AttemptItem[];
  inProgress: boolean;
  exam?: ExamInfo;
}

export interface SettingsRecord {
  key: 'main';
  theme: 'light' | 'dark' | 'system';
  fontScale: number;
  dailyGoal: number;
  newPerDay: number;
  streak: number;
  lastStudyDate: string | null;
  lastBackupAt: number | null;
  /** Tắt hiệu ứng chuyển động theo lựa chọn người dùng (ngoài cài đặt thiết bị). */
  reducedMotion?: boolean;
  /** Hiện mèo bên cạnh Shin; thiếu trường này coi như true. */
  showCat?: boolean;
  /** Hiện hình trang trí rải trong giao diện; thiếu trường này coi như true. */
  showDecor?: boolean;
  /** Hiện hiệu ứng động (nền, nhân vật chạy, tia lấp lánh, pháo giấy); thiếu trường này coi như true. */
  showFx?: boolean;
}

export const DEFAULT_SETTINGS: SettingsRecord = {
  key: 'main',
  theme: 'system',
  fontScale: 1,
  dailyGoal: 20,
  newPerDay: 20,
  streak: 0,
  lastStudyDate: null,
  lastBackupAt: null,
  reducedMotion: false,
  showCat: true,
  showDecor: true,
  showFx: true,
};
