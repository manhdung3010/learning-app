# Web ôn luyện trắc nghiệm — Thiết kế

Ngày: 2026-12-10 · Trạng thái: chờ người dùng duyệt

## 1. Mục tiêu và phạm vi

Web cá nhân giúp một người dùng ôn luyện, thi thử và ghi nhớ bộ đề trắc nghiệm của **một môn** (ví dụ: Kinh tế chính trị Mác – Lênin), dùng **chủ yếu trên điện thoại**.

**Đã chốt:**
- Một người dùng, một môn, dữ liệu lưu trên trình duyệt, có sao lưu/khôi phục bằng file.
- Hỗ trợ 4 dạng câu hỏi: một đáp án đúng, nhiều đáp án đúng, đúng/sai, điền khuyết/trả lời ngắn.
- Nhập đề bằng cách dán văn bản từ trang xem lại bài làm trên LMS.
- Công nghệ: React + Vite + TypeScript + Tailwind, PWA (cài lên màn hình chính, dùng offline), IndexedDB (Dexie).
- Giao diện mobile-first, phong cách claymorphism, màu rực rỡ, có sáng/tối.

**Ngoài phạm vi bản đầu:** đồng bộ cloud, nhiều người dùng, nhiều môn, nhập từ Word/PDF/ảnh, AI giải thích câu hỏi.

## 2. Các khu vực chức năng

Thanh điều hướng dưới cùng có 5 mục: Trang chủ, Luyện tập, Thi thử, Ôn tập, Thống kê.

1. **Trang chủ (Dashboard):** thẻ "Hôm nay" (số câu cần ôn, chuỗi ngày học, mục tiêu ngày), thanh tiến độ tổng (Chưa học / Đang học / Đã thuộc), nút "Học tiếp" và "Ôn câu đến hạn".
2. **Luyện tập (Practice):** có đáp án ngay, không giới hạn thời gian. Nguồn câu: tuần tự hoặc xáo trộn; chỉ câu chưa làm; chỉ câu từng sai; chỉ câu gắn cờ ⭐; chọn số câu (10/20/50/tất cả). Chấm từng câu, hiện giải thích, có ghi chú cá nhân.
3. **Thi thử (Exam):** đếm ngược, chọn số câu và thời gian, không hiện đáp án khi làm, bảng điều hướng câu (đã làm / chưa làm / gắn cờ xem lại). Nộp bài hiện điểm, thời gian, xem lại từng câu. Bài dở dang được lưu để làm tiếp.
4. **Ôn tập thông minh (Review):** lặp lại ngắt quãng, mỗi ngày chỉ hiện số câu đến hạn.
5. **Flashcard:** xem câu hỏi, lật thẻ xem đáp án, tự chấm "Nhớ / Mơ hồ / Quên"; kết quả đưa vào lịch ôn. Truy cập từ menu Luyện tập.
6. **Thống kê (Stats):** tỉ lệ đúng theo thời gian, heatmap lịch học, danh sách câu hay sai nhất và trả lời chậm nhất, thời gian học theo ngày.
7. **Công cụ phụ:** Thư viện câu hỏi (tìm kiếm, lọc, xem/sửa từng câu), Nhập đề, Cài đặt (giao diện, cỡ chữ, mục tiêu ngày, sao lưu/khôi phục).

## 3. Dữ liệu

Lưu bằng IndexedDB (Dexie), 4 bảng:

| Bảng | Nội dung |
|---|---|
| `questions` | id, loại câu, nội dung, danh sách lựa chọn, đáp án đúng, đáp án thay thế (điền khuyết), giải thích, nhóm/chương (tùy chọn), ảnh |
| `progress` | theo câu: số lần đúng, số lần sai, đúng liên tiếp, hộp Leitner, ngày ôn tiếp theo, cờ ⭐, ghi chú, thời gian trả lời trung bình |
| `attempts` | mỗi lần làm bài: chế độ, thời điểm, tổng thời gian, điểm, danh sách (câu, đáp án chọn, đúng/sai, thời gian) |
| `settings` | giao diện, cỡ chữ, mục tiêu ngày, giới hạn câu mới/ngày, chuỗi ngày học |

File sao lưu ghi kèm số phiên bản định dạng để nâng cấp được dữ liệu cũ.

## 4. Nhập đề

Nguồn: văn bản dán từ trang xem lại bài làm trên LMS (kiểu Moodle). Mỗi câu có dạng: `Câu hỏi N` → trạng thái `Đúng`/`Sai` của lần làm trước → `Không gắn cờ`/`Đặt cờ`/`Đoạn văn câu hỏi` → nội dung → các lựa chọn `a. b. c. d.` → `Phản hồi` → `Đáp án đúng là: <nội dung>`.

Quy trình:
1. Dán toàn bộ văn bản vào ô nhập.
2. Bộ phân tích tách theo mốc `Câu hỏi N`; chịu được trường hợp văn bản bị mất xuống dòng.
3. Đáp án đúng được ghi bằng **nội dung**, nên so khớp với từng lựa chọn sau khi chuẩn hoá (bỏ khác biệt dấu cách, hoa/thường, dấu chấm cuối).
4. Trạng thái Đúng/Sai của lần làm trước được nạp làm lịch sử ban đầu; câu Sai vào hộp ôn ngay.
5. Màn hình **xem trước** liệt kê từng câu đã tách, đánh dấu đỏ câu lỗi (không khớp đáp án, thiếu lựa chọn) để sửa tay trước khi lưu.
6. Chống trùng: so sánh nội dung chuẩn hoá; nếu trùng thì hỏi gộp hay bỏ qua.
7. Mẫu hiện có chỉ gồm dạng một đáp án. Các dạng khác được khai báo khi sửa câu trong bản xem trước; quy tắc tự nhận diện bổ sung khi có thêm mẫu.

## 5. Thuật toán

**Lặp lại ngắt quãng (Leitner 5 hộp):** khoảng ôn hộp 1→5 là 1, 3, 7, 14, 30 ngày. Đúng thì lên một hộp, sai thì về hộp 1. Flashcard: "Nhớ" lên hộp, "Mơ hồ" giữ nguyên, "Quên" về hộp 1. **Đã thuộc** = hộp 4 trở lên. Giới hạn câu mới mỗi ngày mặc định 20, chỉnh được.

**Chấm điểm:**
- Một đáp án và đúng/sai: đúng được 1 điểm.
- Nhiều đáp án: đúng khi chọn đủ và chỉ chọn đáp án đúng; không chấm điểm từng phần, nhưng hiện rõ phương án chọn thiếu/thừa.
- Điền khuyết: chuẩn hoá (bỏ hoa/thường, dấu cách thừa, dấu câu) rồi so với đáp án chuẩn và các đáp án thay thế.

## 6. Giao diện

**Phong cách:** claymorphism: thẻ nổi khối bo tròn lớn, đổ bóng trong/ngoài mềm; bảng màu rực rỡ (cam, hồng, xanh dương, vàng, tím); chữ luôn đạt độ tương phản dễ đọc; có chế độ tối. Chi tiết màu, phông chữ chọn bằng plugin `ui-ux-pro-max` ở bước lập kế hoạch.

**Mobile-first:**
- Làm bài mỗi lần một câu; nút đáp án cao tối thiểu 48px; thanh tiến độ mỏng ở trên; đồng hồ và nút gắn cờ.
- Chọn xong hiện đúng/sai ngay (màu + biểu tượng ✓/✗), giải thích, ghi chú; vuốt trái hoặc bấm "Tiếp" để sang câu.
- Máy tính: thêm cột bảng điều hướng câu; phím tắt 1–4/A–D chọn đáp án, Enter qua câu, F gắn cờ, Space lật flashcard.
- Hỗ trợ cỡ chữ chỉnh được, đọc màn hình, điều hướng bàn phím. Hiệu ứng nhẹ, tắt được và tự tắt khi thiết bị bật "giảm chuyển động".

**Màn hình chào (Welcome):** hiện khi mở lần đầu hoặc chưa có dữ liệu.
- Phần đầu có linh vật, tiêu đề, nút "Bắt đầu học / Nhập đề".
- Thẻ môn học (catalog preview): số câu, nhóm chương, tiến độ.
- Demo theo dõi tiến độ chạy bằng dữ liệu mẫu cho đến khi nhập đề thật, rồi chuyển sang dữ liệu thật.
- Thẻ thành tích thật (chuỗi ngày, số câu đã thuộc, điểm thi thử cao nhất) kèm lời nhắn động lực do linh vật nói. Không có lời chứng thực của người khác.

**Linh vật:** dàn nhân vật **gốc** dạng SVG theo phong cách tinh nghịch (một cậu bé nghịch ngợm và vài người bạn), không dùng hay tái tạo nhân vật có bản quyền. Hoạt ảnh theo ngữ cảnh: nhảy mừng khi đúng, ôm đầu khi sai, vỗ tay khi hoàn thành mục tiêu ngày, ngủ gật khi lâu không học, kèm lời thoại vui. Mỗi trạng thái (đúng, sai, hoàn thành, ngủ gật, chào…) là một vị trí ảnh/GIF thay được trong `assets/mascot/<trạng thái>/`; thư mục có thể chứa **nhiều ảnh** (PNG, WebP, GIF, SVG) và app chọn ngẫu nhiên một ảnh mỗi lần để đỡ nhàm. Việc người dùng tự thay bằng hình riêng là quyết định của họ (dùng cá nhân, không đăng công khai).

## 7. Kiến trúc code

- `domain/`: logic thuần, không phụ thuộc giao diện (chấm điểm, lịch Leitner, chuẩn hoá điền khuyết, thống kê).
- `importer/`: bộ phân tích văn bản LMS → danh sách câu hỏi + báo cáo lỗi.
- `storage/`: truy cập IndexedDB, xuất/nhập file sao lưu, nâng cấp phiên bản dữ liệu.
- `features/`: mỗi chế độ một thư mục độc lập (welcome, dashboard, practice, exam, review, flashcard, stats, library, import, settings).
- `ui/`: thành phần dùng chung (nút, thẻ clay, thẻ câu hỏi, đồng hồ, biểu đồ, linh vật).

Giao diện chỉ gọi `domain` và `storage` qua các hàm rõ ràng.

## 8. Xử lý lỗi và an toàn dữ liệu

- Ghi vào IndexedDB ngay sau mỗi câu trả lời; tắt trình duyệt giữa chừng không mất bài; bài thi dở dang được lưu để làm tiếp.
- Nhắc sao lưu khi quá 7 ngày chưa xuất file; xin quyền lưu trữ bền vững để trình duyệt không tự xoá dữ liệu.
- File sao lưu hỏng hoặc sai phiên bản: báo lỗi rõ, không ghi đè dữ liệu hiện có. Khôi phục luôn hỏi xác nhận kèm xem trước số liệu.

## 9. Kiểm thử

- Unit test cho `domain` và `importer`; parser dùng chính 10 câu mẫu của người dùng làm test, cộng các trường hợp lỗi (thiếu đáp án, đáp án không khớp, xuống dòng lạ, mất xuống dòng).
- Test luồng chính: nhập đề → làm bài → câu sai vào lịch ôn → sao lưu và khôi phục.
- Kiểm tra thủ công trên trình duyệt ở khổ điện thoại trước khi báo hoàn thành.
