# Ảnh / GIF cho mèo (bạn đồng hành của Shin)

Mỗi thư mục con ứng với một trạng thái, trùng với `assets/mascot/`:

- `greet/` — chào, vẫy tay
- `correct/` — mừng khi trả lời đúng
- `wrong/` — buồn, khích lệ khi sai
- `goal/` — ăn mừng khi đạt mục tiêu
- `sleepy/` — ngủ gật khi lâu không học

Cách dùng: thả một hoặc nhiều ảnh (`PNG`, `WebP`, `GIF`, `SVG`) nền trong suốt, hình vuông hoặc gần vuông, mỗi file dưới ~2 MB (tối đa 8 MB để còn dùng được ngoại tuyến) vào thư mục tương ứng rồi chạy lại `npm run dev` hoặc `npm run build`. Ứng dụng chọn ngẫu nhiên một ảnh mỗi lần hiển thị; thư mục trống thì không hiện mèo. Ảnh cá nhân không bị đưa vào git (xem `.gitignore`). Tắt mèo trong Cài đặt nếu muốn.
