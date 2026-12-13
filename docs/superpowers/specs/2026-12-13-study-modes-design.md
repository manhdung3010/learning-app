# Chế độ học và tự chuyển câu — thiết kế

Ngày: 2026-12-13

## Mục tiêu

Tối ưu luồng làm bài ở màn Luyện tập: chọn đáp án xong thì tự chuyển câu sau 1–2s thay vì luôn phải bấm "Câu tiếp", và cho chọn nhiều chế độ học với cấu hình ngay trên màn Luyện tập.

## Hiện trạng

- `QuizRunner` (dùng chung cho Luyện tập và Ôn tập): chọn đáp án → hiện phản hồi → bấm "Câu tiếp" hoặc Enter.
- `runReducer` có `index` cố định, phase `answering | revealed`, không có hàng đợi động.
- `PracticeScreen` chỉ có 3 tuỳ chọn: nguồn câu hỏi, thứ tự (tuần tự/xáo trộn), số câu. Cấu hình đi qua URL params (`practiceConfigToParams`).
- `ProgressRecord` có sẵn dữ liệu đúng/sai và thời điểm trả lời, đủ để xếp ưu tiên.

## Phạm vi

Trong phạm vi:
- 5 chế độ học cho Luyện tập, tự chuyển câu, thanh đếm ngược, tạm dừng, lưu lựa chọn cuối.

Ngoài phạm vi:
- `ReviewScreen` không có UI chọn chế độ, luôn chạy Học nhanh.
- Thi thử (`ExamRun`) và Flashcard không đổi.
- Không thêm vào Cài đặt toàn cục.

## Các chế độ

| Chế độ | Tự chuyển | Câu sai | Kết thúc khi |
|---|---|---|---|
| Học nhanh (mặc định) | Đúng: chờ 1–2s (chỉnh được). Sai: dừng, người dùng bấm "Câu tiếp" | Ghi nhận bình thường | Hết số câu đã chọn |
| Sửa đến khi đúng | Như Học nhanh | Đưa lại cuối hàng đợi | Mọi câu đã đúng ít nhất 1 lần |
| Bấm giờ từng câu | Hết giờ (10/15/30s) thì tính sai, hiện đáp án rồi dừng | Như Học nhanh | Hết số câu đã chọn |
| Chuỗi đúng liên tiếp | Như Học nhanh | Chuỗi về 0, câu đó quay lại hàng đợi | Đạt mục tiêu N (5/10/20) câu đúng liền nhau |
| Ôn thông minh | Như Học nhanh | Ghi nhận bình thường | Hết số câu đã chọn; hàng đợi xếp theo ưu tiên |

Quy tắc chung:
- Khi tự chuyển có thanh đếm ngược dưới câu vừa trả lời. Bấm Space/Enter hoặc nút "Câu tiếp" thì chuyển ngay; nút "Tạm dừng" giữ nguyên câu.
- Mỗi lần trả lời vẫn ghi vào tiến độ như hiện nay, nên thống kê và các màn khác không đổi.
- Câu bị đưa lại hàng đợi lặp tối đa 3 lần mỗi câu, để không bị vòng lặp vô tận.

## Cấu hình trên màn Luyện tập

- Hàng chip "Chế độ học" ở đầu thẻ cấu hình.
- Tuỳ chỉnh theo chế độ:
  - Tự chuyển (mọi chế độ): Tắt / 1s / 1,5s / 2s / 4s, mặc định 1,5s.
  - Bấm giờ: 10s / 15s / 30s.
  - Chuỗi đúng: mục tiêu 5 / 10 / 20.
- "Số câu" ẩn ở Chuỗi đúng và Sửa đến khi đúng (kết thúc theo điều kiện riêng).
- Lựa chọn cuối lưu vào localStorage và dùng làm mặc định lần sau. Khi bấm "Bắt đầu" cấu hình đi qua URL params cùng cơ chế hiện có.

## Kiến trúc

`src/domain/studyMode.ts` (mới, logic thuần, không phụ thuộc React):
- Kiểu `StudyMode` và `StudyModeConfig` (mode, autoNextMs, timerSec, streakGoal).
- `autoNextDelay(cfg, correct): number | null`: số ms chờ, `null` nếu phải dừng.
- `requeueOnWrong(cfg): boolean`.
- `isDone(cfg, state): boolean`: điều kiện kết thúc của từng chế độ.
- `smartOrder(questions, progress, now)`: ưu tiên câu hay sai, sai gần đây, lâu chưa gặp.
- Hàm đọc/ghi params và giá trị lưu localStorage, có kiểm tra giá trị hợp lệ và rơi về mặc định.

`src/features/run/runState.ts`:
- Thay `index` cố định bằng `queue` (hàng đợi động), thêm `streak`, `attempts` theo câu, và cờ `timedOut` trên action `commit` (hết giờ được chấm sai bằng chính action commit).
- `next` lấy câu kế từ hàng đợi, đẩy lại cuối hàng đợi khi `requeueOnWrong` và chưa quá 3 lần.

`src/features/run/QuizRunner.tsx`:
- Nhận `studyConfig`.
- Một effect đặt timer tự chuyển khi `revealed` và `autoNextDelay` trả số ms; huỷ khi bấm tay, tạm dừng, thoát hoặc đổi câu.
- Thanh đếm ngược và nút Tạm dừng.
- Đồng hồ mỗi câu (chỉ chế độ Bấm giờ): hết giờ dispatch `timeout`, tính sai.

`src/features/practice/PracticeScreen.tsx`: thêm UI cấu hình ở trên.

`src/features/run/RunSummary.tsx`: thêm chuỗi dài nhất và số lần phải lặp lại khi có.

## Xử lý lỗi và trường hợp biên

- Câu `multiple` và `fill` có nút xác nhận riêng, chỉ tự chuyển sau khi đã chấm.
- Mở ghi chú hoặc đang gõ trong ô ghi chú thì tự tạm dừng để không bị chuyển câu giữa chừng.
- `reducedMotion` (thiết bị hoặc Cài đặt) chỉ tắt animation thanh đếm ngược; tự chuyển vẫn chạy theo cấu hình.
- Params hoặc localStorage sai giá trị thì dùng mặc định (Học nhanh, 1.5s), không báo lỗi.
- Hàng đợi rỗng ngay từ đầu (không có câu phù hợp) thì nút Bắt đầu bị khoá như hiện nay.
- Ôn thông minh khi chưa có dữ liệu tiến độ thì rơi về thứ tự xáo trộn.
- Link `/practice/run` không có tham số `mode` (link cũ từ Thống kê, Kết quả thi) chạy kiểu bấm tay như trước; chỉ khi có `mode` mà giá trị sai mới rơi về mặc định (Học nhanh, 1,5s).

## Test

- `tests/domain/studyMode.test.ts`: `autoNextDelay` đúng/sai, `requeueOnWrong`, `isDone` từng chế độ, `smartOrder` ổn định với dữ liệu cố định, đọc params và localStorage hỏng.
- `tests/features/run/`: dùng fake timer kiểm tra tự chuyển sau 1.5s, huỷ khi bấm tay, tạm dừng khi mở ghi chú, hết giờ tính sai, giới hạn lặp 3 lần.
- `PracticeScreen`: chọn chế độ hiện đúng tuỳ chỉnh, ẩn "Số câu" đúng chế độ, params truyền đi chính xác.
- Chạy lại toàn bộ test hiện có; riêng `shell.test.tsx` (5 mục điều hướng) đã fail từ trước, không thuộc phạm vi này.
