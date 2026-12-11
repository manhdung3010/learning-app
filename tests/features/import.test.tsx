// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { ImportScreen } from '../../src/features/import/ImportScreen';
import { parseLmsText } from '../../src/importer/lmsParser';
import { planImport } from '../../src/importer/plan';
import { QuizDB } from '../../src/storage/db';
import { listQuestions } from '../../src/storage/repo';
import { COLLAPSED_SAMPLE } from '../fixtures/lms';

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`import-ui-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

function setup() {
  return render(
    <AppDataProvider db={db}>
      <ImportScreen />
    </AppDataProvider>,
  );
}

describe('ImportScreen', () => {
  it('dán 10 câu mẫu → xem trước → lưu vào thư viện', async () => {
    const expected = planImport(parseLmsText(COLLAPSED_SAMPLE), new Set()).toAdd.length;
    expect(expected).toBeGreaterThan(0);
    setup();
    const box = await screen.findByLabelText('Văn bản đề');
    fireEvent.change(box, { target: { value: COLLAPSED_SAMPLE } });
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích đề' }));
    await screen.findByText(`${expected} câu sẽ nhập`);
    const saveBtn = screen.getByRole('button', { name: /Lưu .* vào thư viện/ });
    await waitFor(() => expect((saveBtn as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(saveBtn);
    await waitFor(async () => expect((await listQuestions(db)).length).toBe(expected));
    await screen.findByText(/Đã nhập/);
  });

  it('văn bản không có câu hỏi thì báo lỗi và ở lại bước dán', async () => {
    setup();
    const box = await screen.findByLabelText('Văn bản đề');
    fireEvent.change(box, { target: { value: 'xin chào' } });
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích đề' }));
    await screen.findByText(/Không tìm thấy câu hỏi nào/);
    expect(screen.queryByText(/câu sẽ nhập/)).toBeNull();
  });
});
