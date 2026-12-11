import {
  createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode,
} from 'react';
import { todayString } from '../domain/dates';
import { DEFAULT_SETTINGS, type ProgressRecord, type Question, type SettingsRecord } from '../domain/types';
import { getDb, type QuizDB } from '../storage/db';
import { getProgressMap, getSettings, listQuestions } from '../storage/repo';

export interface AppData {
  db: QuizDB;
  questions: Question[];
  progress: Map<string, ProgressRecord>;
  settings: SettingsRecord;
  today: string;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

type Loaded = Omit<AppData, 'db' | 'refresh'>;

const Ctx = createContext<AppData | null>(null);

export function AppDataProvider({ db, children }: { db?: QuizDB; children: ReactNode }) {
  const database = useMemo(() => db ?? getDb(), [db]);
  const [state, setState] = useState<Loaded>({
    questions: [],
    progress: new Map(),
    settings: { ...DEFAULT_SETTINGS },
    today: todayString(),
    loading: true,
    error: null,
  });

  const refresh = useCallback(async () => {
    try {
      const [questions, progress, settings] = await Promise.all([
        listQuestions(database),
        getProgressMap(database),
        getSettings(database),
      ]);
      setState({ questions, progress, settings, today: todayString(), loading: false, error: null });
    } catch (e) {
      setState((s) => ({
        ...s,
        loading: false,
        error: e instanceof Error ? e.message : 'Không đọc được dữ liệu',
      }));
    }
  }, [database]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<AppData>(() => ({ db: database, ...state, refresh }), [database, state, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppData phải nằm trong AppDataProvider');
  return v;
}
