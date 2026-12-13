import { useEffect } from 'react';
import { useAppData } from '../app/AppData';
import { todayString } from '../domain/dates';
import { addQuestions } from '../storage/repo';
import { newDocItems } from './doc';

const FLAG = 'quiz.autoload.doc.v1';

function flagged(): boolean {
  try {
    return window.localStorage.getItem(FLAG) === '1';
  } catch {
    return true; // không đọc được bộ nhớ: đừng nạp lặp mỗi lần mở
  }
}

export function markDocLoaded(): void {
  try {
    window.localStorage.setItem(FLAG, '1');
  } catch {
    /* bỏ qua */
  }
}

/**
 * Tự nạp bộ câu hỏi từ PDF một lần cho người dùng đã có thư viện.
 * Sau lần đó, nếu bạn xoá bộ này thì app không nạp lại.
 */
export function useAutoLoadDocSet(): void {
  const { db, questions, loading, error, refresh } = useAppData();
  useEffect(() => {
    if (loading || error !== null || questions.length === 0 || flagged()) return;
    let cancelled = false;
    const items = newDocItems(
      new Set(questions.map((q) => q.fingerprint)),
      new Set(questions.map((q) => q.id)),
    );
    void (async () => {
      try {
        if (items.length > 0) await addQuestions(db, items, todayString());
        markDocLoaded();
        if (!cancelled && items.length > 0) await refresh();
      } catch {
        /* lần mở sau sẽ thử lại */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db, loading, error, questions, refresh]);
}
