# Thay ảnh / GIF cho linh vật

Mỗi thư mục con ứng với một trạng thái của linh vật trong ứng dụng:

- `greet/` — Chào ở màn hình mở đầu & Trang chủ
- `correct/` — Nhảy mừng khi trả lời đúng
- `wrong/` — Ôm đầu khích lệ khi trả lời sai
- `goal/` — Vỗ tay khi hoàn thành mục tiêu ngày / kết quả tốt
- `sleepy/` — Ngủ gật khi đã nghỉ học từ 2 ngày trở lên

Gợi ý: ưu tiên `PNG`/`WebP`/`GIF` nền trong suốt, hình vuông hoặc gần vuông, mỗi file dưới ~2 MB (tối đa 8 MB để còn dùng được ngoại tuyến). Ảnh cá nhân không bị đưa vào git (xem `.gitignore`).

Cách dùng: thả một hoặc **nhiều** ảnh (`PNG`, `WebP`, `GIF`, `SVG`) vào thư mục tương ứng rồi chạy lại `npm run dev` hoặc `npm run build`. Ứng dụng tự nhận toàn bộ ảnh trong thư mục, chọn ngẫu nhiên một ảnh mỗi lần hiển thị, và tự dùng nhân vật SVG gốc khi thư mục trống.
Mèo đi cùng Shin dùng thư mục riêng: xem assets/cat/README.md.
