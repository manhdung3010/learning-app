import Dexie, { type Table } from 'dexie';
import type {
  AttemptRecord,
  ProgressRecord,
  Question,
  SettingsRecord,
} from '../domain/types';

export class QuizDB extends Dexie {
  questions!: Table<Question, string>;
  progress!: Table<ProgressRecord, string>;
  attempts!: Table<AttemptRecord, string>;
  settings!: Table<SettingsRecord, string>;

  constructor(name = 'quiz-study') {
    super(name);
    this.version(1).stores({
      questions: 'id, fingerprint, group',
      progress: 'questionId, dueDate, box',
      attempts: 'id, startedAt, mode',
      settings: 'key',
    });
  }
}

let instance: QuizDB | null = null;

/** Thể hiện dùng chung trong app (tạo khi cần, để test không bị ảnh hưởng). */
export function getDb(): QuizDB {
  if (!instance) instance = new QuizDB();
  return instance;
}
