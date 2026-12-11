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
import { todayString } from '../../src/domain/dates';
import { addQuestions, getProgressMap, listQuestions } from '../../src/storage/repo';
import { COLLAPSED_SAMPLE, LINES_SAMPLE } from '../fixtures/lms';

const BAD = `Câu hỏi 1
Sai
Không gắn cờ
Đặt cờ
Đoạn văn câu hỏi
Thủ đô của Việt Nam là gì?
a. Hà Nội
b. Huế
c. Đà Nẵng
Phản hồi
Đáp án đúng là: Cần Thơ`;

async function analyse(text: string) {
  const box = await screen.findByLabelText('Văn bản đề');
  fireEvent.change(box, { target: { value: text } });
  await userEvent.click(screen.getByRole('button', { name: 'Phân tích đề' }));
}
async function saveBtn() {
  const b = (await screen.findByRole('button', { name: /Lưu .* vào thư viện/ })) as HTMLButtonElement;
  await waitFor(() => expect(b.disabled).toBe(false));
  return b;
}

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

  it('câu có lỗi parser: đánh dấu lỗi, không tính vào số lưu; sửa bằng editor thì được lưu', async () => {
    setup();
    await analyse(BAD + '\n' + LINES_SAMPLE.split('Câu hỏi 3')[0].replace('Câu hỏi 1', 'Câu hỏi 2'));
    await screen.findByText('1 câu lỗi cần sửa');
    expect(screen.getByText('Có lỗi')).toBeTruthy();
    expect(screen.getByText('1 câu sẽ nhập')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Sửa câu 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Đáp án đúng: lựa chọn 1' }));
    await screen.findByText('2 câu sẽ nhập');
    expect(screen.queryByText('1 câu lỗi cần sửa')).toBeNull();
    // lỗi gốc của parser vẫn hiển thị dưới dạng cảnh báo
    expect(screen.getByText(/Đáp án đúng không khớp với lựa chọn nào/)).toBeTruthy();
    await userEvent.click(await saveBtn());
    await screen.findByText(/Đã nhập 2 câu/);
    expect((await listQuestions(db)).length).toBe(2);
  });

  it('câu đã có trong thư viện được báo là bỏ qua và không nhập lần hai', async () => {
    const first = planImport(parseLmsText(LINES_SAMPLE), new Set()).toAdd;
    await addQuestions(db, first, todayString());
    setup();
    await analyse(LINES_SAMPLE);
    await screen.findByText(`${first.length} câu trùng (bỏ qua)`);
    await waitFor(() => expect(screen.getByText('0 câu sẽ nhập')).toBeTruthy());
    expect(((await screen.findByRole('button', { name: /Lưu 0 câu/ })) as HTMLButtonElement).disabled).toBe(true);
    expect((await listQuestions(db)).length).toBe(first.length);
  });

  it('câu từng làm sai trong LMS đến hạn ôn ngay hôm nay', async () => {
    setup();
    await analyse(LINES_SAMPLE);
    await userEvent.click(await saveBtn());
    await screen.findByText(/đã vào lịch ôn ngay hôm nay/);
    const progress = await getProgressMap(db);
    const questions = await listQuestions(db);
    const wrongCount = parseLmsText(LINES_SAMPLE).filter((p) => p.previousResult === 'wrong').length;
    expect(wrongCount).toBeGreaterThan(0);
    const due = questions.filter((q) => progress.get(q.id)?.dueDate === todayString());
    expect(due.length).toBe(wrongCount);
  });

  it('xoá rồi gõ lại lựa chọn: không còn cảnh báo và câu không nằm trong bộ lọc cần chú ý', async () => {
    setup();
    await analyse(LINES_SAMPLE.split('Câu hỏi 3')[0]);
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa câu 1' }));
    const input = screen.getByLabelText('Nội dung lựa chọn 1');
    fireEvent.change(input, { target: { value: '' } });
    await screen.findByText('Có lựa chọn bị trống');
    fireEvent.change(input, { target: { value: 'Sản xuất' } });
    await screen.findByText('1 câu sẽ nhập');
    expect(screen.queryByText('Có lựa chọn bị trống')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Đóng câu 1' }));
    await userEvent.click(screen.getByText('Chỉ hiện câu cần chú ý'));
    expect(screen.queryByText(/Đối tượng nghiên cứu/)).toBeNull();
  });

  it('đặt lại bộ lọc "Chỉ hiện câu cần chú ý" khi phân tích lại và khi nhập thêm', async () => {
    const valid = LINES_SAMPLE.split('Câu hỏi 3')[0];
    setup();
    await analyse(valid);
    const chip1 = await screen.findByRole('button', { name: 'Chỉ hiện câu cần chú ý' });
    await userEvent.click(chip1);
    expect(chip1.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText(/Đối tượng nghiên cứu/)).toBeNull();

    // Quay lại rồi phân tích lại -> onlyIssues về false
    await userEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Phân tích đề' }));
    const chip2 = await screen.findByRole('button', { name: 'Chỉ hiện câu cần chú ý' });
    expect(chip2.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(/Đối tượng nghiên cứu/)).toBeTruthy();

    // Bật lại, lưu, bấm Nhập thêm (reset) rồi phân tích lại -> onlyIssues về false
    await userEvent.click(chip2);
    expect(chip2.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(await saveBtn());
    await userEvent.click(await screen.findByRole('button', { name: 'Nhập thêm' }));
    expect(((await screen.findByLabelText('Văn bản đề')) as HTMLTextAreaElement).value).toBe('');
    await analyse(valid);
    const chip3 = await screen.findByRole('button', { name: 'Chỉ hiện câu cần chú ý' });
    expect(chip3.getAttribute('aria-pressed')).toBe('false');
  });
});
