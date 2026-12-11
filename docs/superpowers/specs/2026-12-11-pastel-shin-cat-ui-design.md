# Đợt 1 — Giao diện pastel với cặp linh vật Shin + mèo

Ngày: 2026-12-11. Trạng thái: chờ người dùng duyệt. Phạm vi: **chỉ đợt 1** trong ba đợt (đợt 2 thú cưng lớn dần, đợt 3 hiệu ứng tương tác nằm ngoài phạm vi).

## 1. Mục tiêu

Làm giao diện dễ thương hơn theo phong cách **kẹo pastel mềm** (hồng–kem, bo tròn lớn, bóng mềm), với **Shin là nhân vật chính** và **mèo là bạn đồng hành phụ**. Cả hai đều dùng **ảnh/GIF người dùng đặt vào thư mục**, không vẽ SVG mới.

Tiêu chí thành công:
- Mọi chỗ đang hiện linh vật (Welcome, Home, Luyện tập/Ôn tập, Flashcard, Tổng kết) hiện **một cặp Shin + mèo cùng trạng thái**.
- Giao diện sáng và tối đều theo bảng màu pastel; không tràn ngang ở 390×844.
- Chưa có ảnh mèo thì app vẫn chạy bình thường, chỉ hiện Shin.
- `npm test`, `npm run typecheck`, `npm run build` đạt; axe không vi phạm; tương phản chữ ≥ 4.5:1.

## 2. Quyết định đã chốt

| Nội dung | Quyết định |
|---|---|
| Phong cách | B — kẹo pastel mềm (hồng–kem) |
| Vai trò | Shin ở trung tâm, mèo nhỏ hơn đứng cạnh, **cùng trạng thái** (cặp cố định) |
| Nguồn ảnh mèo | Sticker/GIF mèo kawaii chung chung, nền trong suốt, tìm trên GIPHY; không gắn nhân vật có bản quyền cụ thể |
| SVG | Không vẽ SVG mèo. SVG Shin gốc hiện có vẫn là dự phòng khi thiếu ảnh Shin |
| Ảnh trong git | Không commit ảnh cá nhân (Shin và mèo), cùng cơ chế `.gitignore` hiện có |

## 3. Kiến trúc

### 3.1 Bảng màu và token (`src/index.css`)
- Thêm bộ biến CSS pastel: nền kem hồng, thẻ trắng ấm, màu chính hồng đậm, màu nhấn hồng nhạt, bóng mềm (`--shadow-soft`), bán kính lớn (`--radius-card`).
- Giữ tên token hiện có (`--bg`, `--surface`, `--primary`, `--on-primary`…) và **đổi giá trị**, để không phải sửa từng component.
- Chế độ tối: tím–hồng đậm, cùng tên token, không đổi bố cục.
- Cặp chữ/nền mới đều ≥ 4.5:1; cập nhật `tests/ui/contrast.test.ts` cho các cặp mới.

### 3.2 Hệ ảnh mèo
- Thư mục `assets/cat/<greet|correct|wrong|goal|sleepy>/`, kèm `.gitkeep` và `README.md`, mô phỏng `assets/mascot/`.
- Tái dùng logic nạp/chọn ngẫu nhiên hiện có trong `src/ui/mascotAssets.ts` (`groupMascotUrls`, `pickMascotAsset`). Tổng quát hóa để nhận tiền tố thư mục (`mascot` hoặc `cat`) thay vì viết lại.
- Thêm `.gitignore`: `assets/cat/*/*.{png,webp,gif,svg}` (mỗi đuôi một dòng), giữ `.gitkeep` và `README.md`.
- PWA: `maximumFileSizeToCacheInBytes` đã là 8 MB, giữ nguyên; ảnh mèo được precache như ảnh Shin.

### 3.3 Component `Mascot` (`src/ui/Mascot.tsx`)
- Vẫn giữ chữ ký hiện có (`state`, `message`, `size`, `assets`, `rng`, `className`) để các màn hình gọi không đổi.
- Thêm prop tùy chọn `catAssets` (mặc định là ảnh mèo đã gộp) và `showCat` (mặc định lấy từ cài đặt).
- Bố cục: Shin cỡ `size` hiện tại; mèo cỡ khoảng 60% Shin, đặt cạnh Shin (bên phải, hơi chồng lên), cùng `state`. Lời thoại giữ **một bong bóng chung** như hiện nay.
- Không có ảnh mèo cho trạng thái đó, hoặc `showCat` tắt: chỉ hiện Shin (không có khoảng trống thừa).
- Trên màn hình hẹp (dưới 400px) mèo thu về khoảng 48% Shin để không đẩy nút "Câu tiếp" khỏi màn hình ở Luyện tập.
- Ảnh mèo: `rounded-2xl object-contain`, `alt=""` và đặt trong vùng trang trí để screen reader không đọc lặp; vùng linh vật của Shin giữ `alt` như cũ.
- Hoạt ảnh theo `ANIM_BY_STATE` hiện có, tôn trọng `prefers-reduced-motion` và công tắc "Giảm hiệu ứng".

### 3.4 Cài đặt (`SettingsScreen`, `SettingsRecord`)
- Thêm `showCat: boolean`, mặc định `true`. Bản ghi cũ thiếu trường này coi như `true` (gộp với giá trị mặc định khi đọc).
- Sao lưu/khôi phục: `exportBackup` đã chép `settings`; khi khôi phục, `parseBackup` chấp nhận thiếu `showCat`, và nếu có thì phải là boolean, ngược lại từ chối bằng `BackupError`.
- Công tắc "Hiện mèo bên cạnh Shin" trong Cài đặt, đúng quy cách trợ năng (nhãn, vùng chạm ≥ 44px).

### 3.5 Lời thoại
- Thêm tập câu chào theo khung giờ (sáng/chiều/tối) và theo chuỗi ngày (ví dụ mốc 3, 7 ngày) vào `MASCOT_LINES` hoặc hàm chọn mới. Mỗi mốc 2–3 câu, giọng tinh nghịch, ngắn.
- Hàm chọn nhận `now` và `streak` để test được; không đổi chữ ký các hàm hiện có.

### 3.6 Hình trang trí rải trong giao diện (mức "vừa")
- Thư mục `assets/decor/` chứa ảnh/GIF bất kỳ (Shin, Bạch Tuyết, Misae, Action Kamen, mèo, các bạn…), không chia theo trạng thái; không commit (`.gitignore`).
- Thành phần `DecorSticker`: ảnh nhỏ nghiêng nhẹ ở góc trên phải của `Card`, `aria-hidden`, `alt=""`, `pointer-events-none`; chọn ngẫu nhiên từ kho; thiếu ảnh hoặc `showDecor=false` thì không hiện; hoạt ảnh `anim-pop` bị tắt theo chế độ giảm chuyển động.
- Mức "vừa": tối đa 1 hình mỗi màn, ở Trang chủ, Thống kê, Luyện tập, Flashcard, Ôn tập, Cài đặt, Tổng kết và màn trống (`EmptyState`). Thư viện không gắn vì không có Card đầu trang. Không đặt trong thanh điều hướng hay khu vực đang làm bài.
- Cài đặt `showDecor` (mặc định `true`, kiểm tra như `showCat` khi khôi phục sao lưu) và công tắc "Hình trang trí".

## 4. Các màn hình

| Màn hình | Thay đổi |
|---|---|
| Welcome, Home | Cặp ở đầu trang; chào theo giờ/chuỗi ngày; lâu không học dùng `sleepy` |
| Luyện tập, Ôn tập (`QuizRunner`) | Cặp cỡ `sm`, đúng→`correct`, sai→`wrong`; mèo thu nhỏ trên mobile |
| Flashcard | Cặp cỡ `sm` như hiện có |
| Tổng kết (`RunSummary`) | Đạt mục tiêu→`goal` cho cả hai |
| Cài đặt | Thêm công tắc `showCat` và `showDecor` |
| Các thẻ, nút, thanh điều hướng | Hưởng bảng màu pastel qua token, không đổi bố cục |

## 5. Ảnh mèo cần có

- Mèo: khoảng 3 sticker mỗi trạng thái (greet, correct, wrong, goal, sleepy), GIF/WebP nền trong suốt, mỗi file dưới 2 MB, tên ngắn không dấu (ví dụ `hello-1.gif`).
- Trang trí: nhân vật trong Shin (Bạch Tuyết, Misae, Nene, Hiroshi, Action Kamen…) và mèo, đặt chung trong `assets/decor/`. GIPHY ít ảnh các nhân vật phụ (Kazama, Masao, Boo-chan, Himawari vui không có); muốn đủ thì tìm nguồn khác, cần người dùng quyết.
- Tải từ GIPHY, dùng riêng trên máy người dùng, không phát hành. Việc tải được xác nhận với người dùng trước khi thực hiện. Ảnh nào thiếu thì để trống và báo, không tạo ảnh giả.

## 6. Kiểm thử

- **Đơn vị:** gom/chọn ảnh theo tiền tố `mascot`/`cat`; chọn lời thoại theo `now`/`streak`; `parseBackup` với `showCat`; mặc định `showCat` khi bản ghi cũ.
- **Component:** `Mascot` có/không có ảnh mèo; `showCat` tắt; mèo `alt=""`; cặp cùng trạng thái. Cập nhật `tests/ui/mascot.test.tsx` và `tests/features/mascot-integration.test.tsx` cho tình huống có mèo.
- **Trợ năng:** chạy lại axe cho Welcome, Home, Settings, QuizRunner; tương phản cho token pastel sáng và tối.
- **Thủ công:** `npm run dev`, khung 390×844, sáng và tối, xem 5 trạng thái, ảnh không bị cắt/vỡ, nút "Câu tiếp" vẫn trong màn hình ở Luyện tập.

## 7. Rủi ro và ghi chú

- **Phong cách ảnh không đồng bộ:** ảnh Shin và mèo từ nhiều tác giả GIPHY có nét khác nhau; cách giảm: ưu tiên mèo nét vẽ phẳng, viền mảnh; người dùng có thể thay bằng cách thả ảnh khác.
- **Dung lượng:** thêm khoảng 15 GIF mèo làm tăng precache; vẫn dưới giới hạn 8 MB mỗi file.
- **Bản quyền:** ảnh Shin là tài sản có bản quyền; chỉ dùng cá nhân. Ảnh mèo cũng không commit.
- **Chưa làm:** thú cưng lớn dần, phụ kiện, bánh quy Chocobi, màn "Nhà của Shin" (đợt 2); nổ sticker, mèo nhìn theo ngón tay, màn tải, hiệu ứng kéo để làm mới (đợt 3).
