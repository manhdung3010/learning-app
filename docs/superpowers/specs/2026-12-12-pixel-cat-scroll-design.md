# Mèo pixel chơi cuộn len theo cuộn trang

Ngày: 2026-12-12. Trạng thái: chờ người dùng duyệt. Nhánh: `feat/pixel-cat`.

## 1. Mục tiêu

Thêm **một nhóm 2–3 con mèo pixel** nhỏ ở góc dưới màn hình cùng chơi một cuộn len, **phản ứng theo việc cuộn trang**: cuộn thì cuộn len lăn và cả nhóm đuổi theo, dừng cuộn thì vồ, để yên lâu thì lần lượt ngủ. Bổ sung cho `WanderingPal` và `BackgroundFX` hiện có, không thay thế.

Tiêu chí thành công:
- Cuộn trang thì cả nhóm chạy, cuộn len lăn theo quãng đường cuộn; dừng cuộn thì vồ rồi ngồi; im lâu thì lần lượt ngủ; cuộn lại thì lần lượt thức dậy. Các con không hành động đồng loạt như nhân bản.
- Không che nội dung hay nút ở 320, 360, 390 px và ở màn rộng; không gây tràn ngang.
- Không hiện khi bật giảm chuyển động, khi tắt "Hình trang trí" hoặc "Hiệu ứng động", ở chế độ toàn màn hình (thi/chạy bài) hoặc khi tab ẩn.
- Không tốn CPU khi trang đứng yên.
- `npm test`, `npm run typecheck`, `npm run build` đạt.

## 2. Quyết định đã chốt

| Nội dung | Quyết định |
|---|---|
| Kiểu chơi | Mèo chơi với **cuộn len** |
| Hình mèo | Gói **Pet Cats Pack của LuizMelo**, giấy phép CC0 (nguồn: luizmelo.itch.io/pet-cat-pack) |
| Số mèo | Dùng **cả 6 con** làm nhóm chung; mỗi lần mở app chọn ngẫu nhiên **2–3 con khác nhau** chơi cùng nhau, người dùng không phải chọn |
| Cuộn len | Tự vẽ bằng SVG pixel (gói không có); **một cuộn len chung** cho cả nhóm |
| Cách chạy | JS nhẹ (listener `scroll` thụ động qua rAF) + máy trạng thái; hoạt họa khung hình bằng CSS `steps()` |

## 3. Hình ảnh (assets)

- Sao chép từ gói sang **`assets/pixelcat/cat-1` … `cat-6`** (không dùng `assets/cat/`, vì thư mục đó bị `.gitignore` và `WanderingPal` đang quét `assets/cat/*/*` để làm nhóm ảnh chạy ngang).
- Chỉ lấy các sheet cần dùng: `Idle`, `Run`, `Sitting`, `Laying`, `Sleeping1`, `Stretching`, `Meow`, `Licking1`, `Licking2` (hai sheet liếm lông, đổi tên bỏ dấu cách từ `Licking 1/2`). Giữ nguyên tên file, trừ hai sheet liếm lông được đổi tên bỏ dấu cách (`Licking1`, `Licking2`). Thêm `License.txt` của gói và ghi nguồn vào `assets/pixelcat/README.md`.
- Ảnh CC0 nên **được commit** (khác ảnh cá nhân của Shin).
- Mỗi sheet là dải ngang, khung **50×50 px**: Idle 10 khung, Run 8, Laying 8, Stretching 13, Meow 4, Licking1 5, Licking2 5, Sitting 1, Sleeping1 1.
- Hiển thị bằng `image-rendering: pixelated`, phóng 3 lần (150×150 px hiển thị, con mèo thực chiếm khoảng 60×42 px).
- Nạp bằng `import.meta.glob` (eager) như các tài nguyên khác. Thiếu ảnh thì component không hiện gì, app vẫn chạy.

## 4. Kiến trúc

### 4.1 `src/ui/pixelCatPlan.ts` (hàm thuần, dễ test)
- `catStateNext(state, input)`: nhận trạng thái hiện tại và `{ velocity, idleMs, now }`, trả trạng thái mới. Không đụng DOM.
- Hằng số: `RUN_VELOCITY` (px/giây coi là đang cuộn), `POUNCE_MIN_VELOCITY`, `SLEEP_BASE_MS = 30000`, `POUNCE_MS`.
- `pickCats(rng)`: chọn 2 hoặc 3 con **khác nhau** trong 6 con (số con cũng ngẫu nhiên), kèm cho mỗi con một `delayMs` phản ứng (0–350 ms), một độ lệch vị trí và một nhịp riêng.
- `catStateNext` chạy **riêng cho từng con** nhưng cùng nhận một tín hiệu cuộn; `delayMs` và ngưỡng ngủ hơi khác nhau (30 s, 35 s, 40 s) làm cả nhóm lệch pha tự nhiên: con này vồ trước, con kia ngủ sau.

### 4.2 `src/ui/PixelCat.tsx`
- Props: `show?`, `rng?` (để test), giống `WanderingPal`.
- Điều kiện hiện: `show ?? (appData đã nạp && showDecor !== false && showFx !== false)` và `motionAllowed()` và có ảnh.
- Lắng nghe `scroll` (`passive: true`) trên `window`; mỗi lần chỉ ghi `scrollY` và đặt cờ; rAF đọc cờ, tính vận tốc làm mượt, gọi `catStateNext`, rồi cập nhật `data-state` trên phần tử gốc và biến CSS `--roll` (góc quay cuộn len = `scrollY` × hệ số).
- rAF chỉ chạy khi đang cuộn hoặc đang chuyển trạng thái; đứng yên thì chỉ còn một `setTimeout` đếm tới hành động rảnh kế tiếp hoặc mốc nằm xuống/ngủ kế tiếp.
- Tạm dừng khi `document.hidden`; dọn listener và timer khi gỡ.
- Cố định `position: fixed`, `bottom: var(--nav-h)`, góc dưới phải, `pointer-events-none`, `aria-hidden`, `z-10`. Mèo xếp thành hàng ngang có chồng nhẹ lên nhau (âm margin), cuộn len nằm ở đầu bên trái hàng; các con đứng lệch dọc vài px để không thành hàng thẳng đơ.
- Một listener và một rAF duy nhất cho cả nhóm (không mỗi con một listener).
- Ở chế độ toàn màn hình thì `Shell` truyền `show={false}` (giống `WanderingPal`).

### 4.3 `src/ui/YarnBall.tsx`
- SVG pixel ~12×12 ô (`rect`, `shape-rendering: crispEdges`), màu lấy từ biến theme (hồng/tím) để hợp sáng/tối.
- Quay bằng `rotate(var(--roll))`; nảy bằng keyframes khi vồ.

### 4.4 `src/index.css`
- Keyframes `cat-frames` dùng `steps(N)` dịch `background-position` theo dải ngang; mỗi trạng thái đặt `--frames` và `--sheet`.
- Chỉ animate `transform` và `background-position`.

### 4.5 `src/app/Shell.tsx`
- Gắn `<PixelCat show={fullscreen ? false : undefined} />` cạnh `WanderingPal`.

## 5. Máy trạng thái

| Trạng thái | Điều kiện vào | Sheet | Hành vi |
|---|---|---|---|
| `idle` | mặc định, sau vồ, sau mỗi hành động | Idle | ngồi, vẫy đuôi; cuộn len nằm cạnh; sau `actAfterMs` (2,5–5 s, mỗi con một giá trị) thì tự làm một hành động |
| `run` | vận tốc cuộn ≥ `RUN_VELOCITY` (40 px/giây, cuộn chậm cũng chạy) | Run | mèo chạy tại chỗ, cuộn len lăn theo `scrollY`; (quay từng nấc 45°); mèo luôn quay mặt về phía cuộn len ở bên trái nhóm |
| `pounce` | vừa dừng cuộn sau khi cuộn nhanh | Meow | cuộn len nảy lên, mèo kêu một lần, ~0,8 s rồi về `idle` |
| `lick1` / `lick2` / `meow` / `stretch` / `play` | `idle` đủ `actAfterMs` (xem "Hành vi khi rảnh") | Licking1 / Licking2 / Meow / Stretching / Run tại chỗ | hành động tạm, thời lượng cố định rồi về `idle`; cuộn thì chuyển ngay sang `run` |
| `settle` | không cuộn ≥ `SETTLE_AFTER_MS` = 10 s | Laying | mèo nằm xuống, chuyển tiếp trước khi ngủ; cuộn lại (`idleMs` < 10 s) thì về `idle` |
| `sleep` | không cuộn ≥ `sleepAfterMs`: 30 s, 35 s, 40 s theo thứ tự con | Sleeping1 | mèo ngủ, thở nhẹ |
| `wake` | cuộn khi đang ngủ (kể cả cuộn chậm: vừa cuộn trong vòng 300 ms) | Stretching | vươn vai (≈1 s), sau đó vào `run` hoặc `idle` |

**Hành vi khi rảnh:** con đang `idle` (không cuộn) sau `actAfterMs` tự chọn ngẫu nhiên một hành động: **liếm lông 35%** (`lick1`/`lick2`, sheet Licking1 hoặc Licking2, 5 khung, 1,5 s), **meo 20%** (Meow, 4 khung, 0,7 s), **vươn vai 15%** (Stretching, 13 khung, 1 s), **chơi 30%** (Run chạy tại chỗ, lặp, 2,2 s; cuộn len tự quay từng nấc 45° trong lúc có con đang chơi). Xong thì về `idle` và đếm lại. Nếu quá 10 s im lặng giữa lúc đang làm thì làm xong, về `idle`, rồi mới nằm xuống.

**Chơi chung:** mọi con nhìn/chạy về phía cuộn len. Khi vồ, cuộn len nảy một lần và chỉ con có `delayMs` nhỏ nhất vồ trúng, các con còn lại ngồi nhìn (về `idle`). Cuộn len nằm ở phía trái nhóm nên mọi con đều quay mặt sang trái.

Chuyển trạng thái luôn kết thúc được: mọi trạng thái tạm (`pounce`, `wake`, các hành động khi rảnh) có thời lượng cố định rồi quay về `idle`, không kẹt.

## 6. Xử lý lỗi và trường hợp biên

- **Giảm chuyển động** (OS hoặc cài đặt app): không hiện mèo (cùng quy ước `WanderingPal`). Nếu bật lại giữa chừng, component gắn lại từ `idle`.
- **Điện thoại (≤430 px)**: giảm cỡ xuống 2 lần (100×100 px) để nhóm không chắn quá nửa chiều ngang (kiểm tra thực tế: 3 con ở 3× chiếm ~76% bề rộng ở 390 px). **≤360 px** thì chỉ hiện **2 con** (ẩn con thứ 3, cùng cách đã làm với nhân vật ở Welcome). Bề rộng nhóm tối đa khoảng 55% chiều rộng màn hình.
- **Cuộn bằng bàn phím, kéo thanh cuộn, `scrollTo` mượt**: đều qua sự kiện `scroll`, không phân biệt.
- **Trang không cuộn được** (nội dung ngắn): mèo ở `idle` rồi ngủ như bình thường.
- **Tab ẩn**: huỷ rAF, dừng timer ngủ.
- **Thiếu ảnh**: không render, không báo lỗi.

## 7. Kiểm thử

- `tests/ui/pixelCatPlan.test.ts`: `pickCats` luôn trả 2–3 con khác nhau và ổn định theo `rng`; `catStateNext` cho mọi chuyển trạng thái (idle→run, run→pounce, idle→settle→sleep, sleep→wake→run), kể cả giữ ổn định ở ngưỡng và mọi trạng thái tạm đều thoát được.
- `tests/ui/pixel-cat.test.tsx`: không render khi `show={false}`; không render khi `showDecor`/`showFx` tắt; không render khi `reduce-motion`; render đủ 2–3 con khi đủ điều kiện (ẩn con thứ 3 ở màn hẹp); `data-state` đổi theo sự kiện `scroll` giả lập (dùng fake timers); gỡ component thì gỡ listener.
- Bộ test hiện có phải còn đạt (test setup đang mặc định bật giảm chuyển động, nên mèo mặc định không hiện trong các test khác).
- Kiểm tra trực quan trong Chrome ở 320, 390 và màn rộng, ở giao diện sáng và tối: mèo không đè nội dung, cuộn nhanh/chậm/dừng đều đúng trạng thái.

## 8. Ngoài phạm vi

- Chọn mèo hay số lượng mèo trong Cài đặt (hiện ngẫu nhiên 2–3 con; thêm sau nếu cần).
- Mèo phản ứng khi chạm/bấm (vẫn `pointer-events-none`).
- Mèo leo lên thẻ nội dung hay nhảy giữa các thành phần trang.
- Các thay đổi chưa commit của Welcome, Import và `src/data/` đang nằm trong working tree: không đụng tới, không commit cùng.
