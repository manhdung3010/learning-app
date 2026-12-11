// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { parseHash } from '../../src/app/route';
import { renderRoute } from '../../src/app/routes';
import { QuizDB } from '../../src/storage/db';

const PATHS = [
  '/', '/stats', '/import', '/library', '/practice', '/practice/run', '/exam', '/exam/run',
  '/exam/result', '/review', '/review/run', '/flashcard', '/flashcard/run',
];

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`routes-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

function Screen({ hash }: { hash: string }) {
  const { loading } = useAppData();
  return loading ? <p>đang tải</p> : <>{renderRoute(parseHash(hash))}</>;
}

describe('mọi tuyến đều có màn hình thật', () => {
  for (const p of PATHS) {
    it(`${p} hiển thị mà không lỗi và không còn là bản giữ chỗ`, async () => {
      render(
        <AppDataProvider db={db}>
          <Screen hash={`#${p}`} />
        </AppDataProvider>,
      );
      await screen.findAllByRole('heading');
      expect(screen.queryByText(/sẽ được làm trong các task kế tiếp/)).toBeNull();
    });
  }
});
