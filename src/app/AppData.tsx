import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { todayString } from '../domain/dates';
import { DEFAULT_SETTINGS, type ProgressRecord, type Question, type SettingsRecord } from '../domain/types';
import { getDb, type QuizDB } from '../storage/db';
import { loadAll } from '../storage/repo';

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

  const requestId = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const { questions, progress, settings } = await loadAll(database);
      if (!mounted.current || id !== requestId.current) return;
      setState({ questions, progress, settings, today: todayString(), loading: false, error: null });
    } catch (e) {
      if (!mounted.current || id !== requestId.current) return;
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
