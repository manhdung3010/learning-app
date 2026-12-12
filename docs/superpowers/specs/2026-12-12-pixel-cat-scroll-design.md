# Mèo pixel tự chơi cuộn len

Ngày: 2026-12-12. Trạng thái: chờ người dùng duyệt. Nhánh: `feat/pixel-cat`.

## 1. Mục tiêu

Thêm **một nhóm 2–3 con mèo pixel** nhỏ ở góc dưới màn hình cùng chơi một cuộn len, **tự chạy liên tục theo thời gian, không phụ thuộc cuộn trang** (các trang của app hầu như không cuộn): ngồi rảnh một lúc thì tự liếm lông, meo, vươn vai hoặc chạy chơi len (con dẫn đầu chơi xong thì vồ), thỉnh thoảng nằm xuống ngủ rồi thức dậy. Bổ sung cho `WanderingPal` và `BackgroundFX` hiện có, không thay thế.

Tiêu chí thành công:
- Không cần ai cuộn trang: cả nhóm tự làm việc luân phiên (liếm, meo, vươn vai, chạy chơi len rồi vồ, nằm ngủ rồi thức dậy), cuộn len tự quay khi có con đang chơi. Các con không hành động đồng loạt như nhân bản (mỗi con một `actAfterMs` riêng).
- Không che nội dung hay nút ở 320, 360, 390 px và ở màn rộng; không gây tràn ngang.
- Không hiện khi bật giảm chuyển động, khi tắt "Hình trang trí" hoặc "Hiệu ứng động", ở chế độ toàn màn hình (thi/chạy bài) hoặc khi tab ẩn.
- Nhẹ: chỉ một `setTimeout` chờ mốc đổi trạng thái kế tiếp, không rAF, không listener cuộn; tab ẩn thì dừng hẳn.
- `npm test`, `npm run typecheck`, `npm run build` đạt.

## 2. Quyết định đã chốt

| Nội dung | Quyết định |
|---|---|
| Kiểu chơi | Mèo chơi với **cuộn len** |
| Hình mèo | Gói **Pet Cats Pack của LuizMelo**, giấy phép CC0 (nguồn: luizmelo.itch.io/pet-cat-pack) |
| Số mèo | Dùng **cả 6 con** làm nhóm chung; mỗi lần mở app chọn ngẫu nhiên **2–3 con khác nhau** chơi cùng nhau, người dùng không phải chọn |
| Cuộn len | Tự vẽ bằng SVG pixel (gói không có); **một cuộn len chung** cho cả nhóm |
| Cách chạy | **Tự động theo thời gian**: máy trạng thái thuần + một bộ hẹn giờ `setTimeout` (không đọc cuộn trang); hoạt họa khung hình bằng CSS `steps()` |

## 3. Hình ảnh (assets)

- Sao chép từ gói sang **`assets/pixelcat/cat-1` … `cat-6`** (không dùng `assets/cat/`, vì thư mục đó bị `.gitignore` và `WanderingPal` đang quét `assets/cat/*/*` để làm nhóm ảnh chạy ngang).
- Chỉ lấy các sheet cần dùng: `Idle`, `Run`, `Sitting`, `Laying`, `Sleeping1`, `Stretching`, `Meow`, `Licking1`, `Licking2` (hai sheet liếm lông, đổi tên bỏ dấu cách từ `Licking 1/2`). Giữ nguyên tên file, trừ hai sheet liếm lông được đổi tên bỏ dấu cách (`Licking1`, `Licking2`). Thêm `License.txt` của gói và ghi nguồn vào `assets/pixelcat/README.md`.
- Ảnh CC0 nên **được commit** (khác ảnh cá nhân của Shin).
- Mỗi sheet là dải ngang, khung **50×50 px**: Idle 10 khung, Run 8, Laying 8, Stretching 13, Meow 4, Licking1 5, Licking2 5, Sitting 1, Sleeping1 1.
- Hiển thị bằng `image-rendering: pixelated`, phóng 3 lần (150×150 px hiển thị, con mèo thực chiếm khoảng 60×42 px).
- Nạp bằng `import.meta.glob` (eager) như các tài nguyên khác. Thiếu ảnh thì component không hiện gì, app vẫn chạy.

## 4. Kiến trúc

### 4.1 `src/ui/pixelCatPlan.ts` (hàm thuần, dễ test)
- `catStateNext(cur, { now, roll, lead, actAfterMs, napMs })`: trạng thái kế tiếp của một con, chỉ phụ thuộc thời gian; trả đúng `cur` (cùng đối tượng) khi chưa tới hạn. Không đụng DOM.
- `nextDueMs(steps, specs, now)`: còn bao lâu (ms) tới mốc đổi trạng thái sớm nhất trong cả nhóm (chặn ở 0, không bao giờ `null`).
- `pickCats(rng, ids)`: chọn 2 hoặc 3 con **khác nhau** (số con cũng ngẫu nhiên), con đầu là con dẫn đầu; mỗi con có `actAfterMs` (2,5–5 s, rng), `napMs` (6 s, 8 s, 10 s theo thứ tự) và `offsetY` (0–6 px). `actAfterMs` khác nhau làm cả nhóm lệch pha tự nhiên.
- Hằng số: `ACTION_MS`, `POUNCE_MS`, `WAKE_MS`, `SETTLE_HOLD_MS = 3000`, `NAP_BASE_MS`/`NAP_STEP_MS`, `ACT_AFTER_MIN_MS`/`ACT_AFTER_MAX_MS` và các cận dải `ROLL_*_MAX`.

### 4.2 `src/ui/PixelCat.tsx`
- Props: `show?`, `rng?` (để test), giống `WanderingPal`.
- Điều kiện hiện: `show ?? (appData đã nạp && showDecor !== false && showFx !== false)` và không bật giảm chuyển động (cài đặt) và `motionAllowed()` và có ảnh.
- **Không** có listener `scroll`, không rAF, không đọc `scrollY`. Một effect: mọi con khởi đầu ở `idle`; `tick()` gọi `catStateNext` cho từng con (chỉ gọi `rng()` cho con `idle` đã tới hạn chọn việc), `setSteps` khi có đổi, rồi hẹn **một** `setTimeout` tới `nextDueMs` (+16 ms, tối thiểu 16 ms để không thành vòng lặp bận).
- Tab ẩn (`visibilitychange`): huỷ timer, không hẹn thêm; hiện lại thì `tick()` ngay (mèo ẩn lâu chỉ bước một lần). Dọn timer và listener khi gỡ.
- Cố định `position: fixed`, `bottom: var(--nav-h)`, góc dưới phải, `pointer-events-none`, `aria-hidden`, `z-10`. Mèo xếp thành hàng ngang có chồng nhẹ lên nhau (âm margin), cuộn len nằm ở đầu bên trái hàng; các con đứng lệch dọc vài px để không thành hàng thẳng đơ.
- Một effect và một timer duy nhất cho cả nhóm (không mỗi con một timer).
- Ở chế độ toàn màn hình thì `Shell` truyền `show={false}` (giống `WanderingPal`).

### 4.3 `src/ui/YarnBall.tsx`
- SVG pixel ~12×12 ô (`rect`, `shape-rendering: crispEdges`), màu lấy từ biến theme (hồng/tím) để hợp sáng/tối.
- Quay từng nấc 45° bằng keyframes khi `.pcat-row[data-play]` (có con đang chơi); nảy bằng keyframes khi con dẫn đầu vồ.

### 4.4 `src/index.css`
- Keyframes `cat-frames` dùng `steps(N)` dịch `background-position` theo dải ngang; mỗi trạng thái đặt `--frames` và `--sheet`.
- Chỉ animate `transform` và `background-position`.

### 4.5 `src/app/Shell.tsx`
- Gắn `<PixelCat show={fullscreen ? false : undefined} />` cạnh `WanderingPal`.

## 5. Máy trạng thái

Tất cả chuyển trạng thái do thời gian quyết định; không có tín hiệu cuộn.

| Trạng thái | Điều kiện vào | Sheet | Hành vi, thời lượng, trạng thái kế |
|---|---|---|---|
| `idle` | mặc định lúc mở app, sau mỗi hành động, sau vồ, sau khi thức | Idle | ngồi vẫy đuôi; sau `actAfterMs` (2,5–5 s, mỗi con một giá trị) thì chọn việc theo `roll` (bảng dưới) |
| `lick1` / `lick2` | `idle` đủ `actAfterMs`, roll 0,12–0,30 / 0,30–0,45 | Licking1 / Licking2 | 1,5 s rồi về `idle` |
| `meow` | roll 0,45–0,60 | Meow | 0,7 s rồi về `idle` |
| `stretch` | roll 0,60–0,70 | Stretching | 1 s rồi về `idle` |
| `play` | roll 0,70–1 | Run tại chỗ, lặp | 2,2 s; cuộn len tự quay (`data-play`); hết thì con dẫn đầu → `pounce`, các con khác → `idle` |
| `pounce` | con dẫn đầu chơi xong | Meow (một lần) | cuộn len nảy một lần, 0,8 s rồi về `idle` |
| `settle` | roll 0–0,12 (đi ngủ trưa) | Laying (một lần) | nằm xuống `SETTLE_HOLD_MS` = 3 s rồi `sleep` |
| `sleep` | hết `settle` | Sleeping1 | ngủ, thở nhẹ, `napMs` = 6 s, 8 s, 10 s theo thứ tự con rồi `wake` |
| `wake` | hết `sleep` | Stretching (một lần) | vươn vai 1 s rồi về `idle` |

**Xác suất khi `idle` đủ `actAfterMs`:** nằm ngủ 12%, liếm kiểu 1 18%, liếm kiểu 2 15%, meo 15%, vươn vai 10%, chạy chơi len 30%.

**Chơi chung:** mọi con nhìn về phía cuộn len ở bên trái nhóm. Chỉ con dẫn đầu (con đầu tiên) vồ sau khi chơi, cuộn len nảy một lần; các con còn lại về `idle`. Do `actAfterMs` và `napMs` khác nhau, các con lệch pha.

Chuyển trạng thái luôn kết thúc được: mọi trạng thái đều có thời lượng cố định rồi quay về `idle`, không kẹt.

## 6. Xử lý lỗi và trường hợp biên

- **Giảm chuyển động** (OS hoặc cài đặt app): không hiện mèo (cùng quy ước `WanderingPal`). Nếu bật lại giữa chừng, component gắn lại từ `idle`.
- **Điện thoại (≤430 px)**: giảm cỡ xuống 2 lần (100×100 px) để nhóm không chắn quá nửa chiều ngang (kiểm tra thực tế: 3 con ở 3× chiếm ~76% bề rộng ở 390 px). **≤360 px** thì chỉ hiện **2 con** (ẩn con thứ 3, cùng cách đã làm với nhân vật ở Welcome). Bề rộng nhóm tối đa khoảng 55% chiều rộng màn hình.
- **Cuộn trang** (bàn phím, thanh cuộn, `scrollTo`): không ảnh hưởng gì, mèo không nghe sự kiện `scroll`.
- **Tab ẩn**: huỷ timer, không hẹn thêm; hiện lại thì bước ngay một lần rồi chạy tiếp.
- **Mốc "tới hạn ngay"**: timer luôn hẹn tối thiểu 16 ms, không có vòng lặp bận.
- **Thiếu ảnh**: không render, không báo lỗi.

## 7. Kiểm thử

- `tests/ui/pixel-cat-plan.test.ts`: mọi cận dải roll của `idle` (nằm, liếm 1, liếm 2, meo, vươn vai, chơi); từng trạng thái có thời lượng giữ ở `duration-1` và thoát ở `duration`; `play` → `pounce` (con dẫn đầu) / `idle` (con khác); `settle` → `sleep` sau `SETTLE_HOLD_MS`; `sleep` → `wake` sau `napMs`; `wake` → `idle`; trả cùng đối tượng khi chưa tới hạn; `nextDueMs` là min theo từng loại trạng thái, danh sách hỗn hợp, chặn ở 0; `pickCats` (2–3 con khác nhau, con đầu tiên là dẫn đầu, `actAfterMs` 2500–5000, `napMs` 6000/8000/10000, `offsetY` 0–6, ổn định theo rng, theo `ids`, `[]` khi dưới 2 ảnh).
- `tests/ui/pixel-cat.test.tsx` (fake timers `setTimeout`/`clearTimeout`/`performance`/`Date`): hiện 2 hoặc 3 con; ẩn khi `show=false`, `reduce-motion`, tắt giảm chuyển động/Hình trang trí/Hiệu ứng động; các chuỗi tự chạy (idle → play → pounce/idle → idle; idle → settle → sleep → wake → idle) với `data-state`, `data-play`, `data-bounce` thật; **cuộn cửa sổ không làm gì**; luôn tối đa một timer chờ; tab ẩn/hiện; gỡ component thì không còn timer.
- Bộ test hiện có phải còn đạt (test setup đang mặc định bật giảm chuyển động, nên mèo mặc định không hiện trong các test khác).
- Kiểm tra trực quan trong Chrome ở 320, 390 và màn rộng, ở giao diện sáng và tối: mèo không đè nội dung, tự chuyển trạng thái đều đặn khi không cuộn.

## 8. Ngoài phạm vi

- Chọn mèo hay số lượng mèo trong Cài đặt (hiện ngẫu nhiên 2–3 con; thêm sau nếu cần).
- Mèo phản ứng khi chạm/bấm (vẫn `pointer-events-none`).
- Phản ứng theo cuộn trang: không còn ảnh hưởng, cố ý bỏ (trang hầu như không cuộn).
- Mèo leo lên thẻ nội dung hay nhảy giữa các thành phần trang.
- Các thay đổi chưa commit của Welcome, Import và `src/data/` đang nằm trong working tree: không đụng tới, không commit cùng.
