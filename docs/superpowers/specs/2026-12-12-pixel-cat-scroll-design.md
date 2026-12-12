# Mèo pixel chạy nhảy khắp màn hình và đuổi cuộn len

Ngày: 2026-12-12. Trạng thái: chờ người dùng duyệt. Nhánh: `feat/pixel-cat`.

## 1. Mục tiêu

Thêm **một nhóm 2–3 con mèo pixel** **chạy nhảy khắp toàn bộ màn hình** (lớp phủ phía trên nội dung, không chắn chuột) và **đuổi một cuộn len** lăn đi khắp nơi, **tự chạy liên tục theo thời gian, không phụ thuộc cuộn trang** (các trang của app hầu như không cuộn): ngồi rảnh một lúc thì tự liếm lông, meo, vươn vai, chạy tới một điểm ngẫu nhiên, hoặc đuổi cuộn len rồi vồ (vồ thì cuộn len bị đá lăn tới chỗ khác), thỉnh thoảng nằm xuống ngủ rồi thức dậy. Không còn hàng mèo cố định ở góc. Bổ sung cho `WanderingPal` và `BackgroundFX` hiện có, không thay thế.

Tiêu chí thành công:
- Không cần ai cuộn trang: cả nhóm tự làm việc luân phiên (liếm, meo, vươn vai, chạy khắp màn hình, đuổi len rồi vồ và đá len lăn đi, nằm ngủ rồi thức dậy). Các con không hành động đồng loạt như nhân bản (mỗi con một `actAfterMs` riêng).
- Mèo chạy được tới MỌI chỗ trong khung nhìn (phía trên thanh điều hướng dưới), phủ lên nội dung nhưng không bắt chuột; không gây tràn ngang.
- Không hiện khi bật giảm chuyển động, khi tắt "Hình trang trí" hoặc "Hiệu ứng động", ở chế độ toàn màn hình (thi/chạy bài) hoặc khi tab ẩn.
- Nhẹ: chỉ một `setTimeout` chờ mốc đổi trạng thái kế tiếp, không rAF, không listener cuộn; tab ẩn thì dừng hẳn.
- `npm test`, `npm run typecheck`, `npm run build` đạt.

## 2. Quyết định đã chốt

| Nội dung | Quyết định |
|---|---|
| Kiểu chơi | Mèo chơi với **cuộn len** |
| Hình mèo | Gói **Pet Cats Pack của LuizMelo**, giấy phép CC0 (nguồn: luizmelo.itch.io/pet-cat-pack) |
| Số mèo | Dùng **cả 6 con** làm nhóm chung; mỗi lần mở app chọn ngẫu nhiên **2–3 con khác nhau** chơi cùng nhau, người dùng không phải chọn |
| Cuộn len | Tự vẽ bằng SVG pixel (gói không có); **một cuộn len chung**, bị đá lăn khắp màn hình mỗi khi có con vồ |
| Phạm vi | **Toàn màn hình**: lớp phủ cố định `z-10` phía trên nội dung, `pointer-events: none` |
| Cách chạy | **Tự động theo thời gian**: máy trạng thái thuần + một bộ hẹn giờ `setTimeout` (không đọc cuộn trang); hoạt họa khung hình bằng CSS `steps()`; **di chuyển bằng CSS transition** (JS chỉ đặt đích và thời gian, không rAF, không cập nhật từng khung hình) |

## 3. Hình ảnh (assets)

- Sao chép từ gói sang **`assets/pixelcat/cat-1` … `cat-6`** (không dùng `assets/cat/`, vì thư mục đó bị `.gitignore` và `WanderingPal` đang quét `assets/cat/*/*` để làm nhóm ảnh chạy ngang).
- Chỉ lấy các sheet cần dùng: `Idle`, `Run`, `Sitting`, `Laying`, `Sleeping1`, `Stretching`, `Meow`, `Licking1`, `Licking2` (hai sheet liếm lông, đổi tên bỏ dấu cách từ `Licking 1/2`). Giữ nguyên tên file, trừ hai sheet liếm lông được đổi tên bỏ dấu cách (`Licking1`, `Licking2`). Thêm `License.txt` của gói và ghi nguồn vào `assets/pixelcat/README.md`.
- Ảnh CC0 nên **được commit** (khác ảnh cá nhân của Shin).
- Mỗi sheet là dải ngang, khung **50×50 px**: Idle 10 khung, Run 8, Laying 8, Stretching 13, Meow 4, Licking1 5, Licking2 5, Sitting 1, Sleeping1 1.
- Hiển thị bằng `image-rendering: pixelated`, phóng 3 lần (150×150 px hiển thị, con mèo thực chiếm khoảng 60×42 px).
- Nạp bằng `import.meta.glob` (eager) như các tài nguyên khác. Thiếu ảnh thì component không hiện gì, app vẫn chạy.

## 4. Kiến trúc

### 4.1 `src/ui/pixelCatPlan.ts` (hàm thuần, dễ test)
- Kiểu: `CatStep = { state, since, x, y, face: 1 | -1, dur? }` (`x,y` là chỗ con mèo ĐANG đứng, hoặc ĐIỂM ĐẾN khi `roam`/`chase`; `dur` = thời gian chạy), `BallStep = { x, y, since, dur, kick }` (`dur` 0 = nằm yên, `kick` tăng 1 mỗi cú đá), `Group = { cats, ball }`, `Area = { maxX, maxY }`.
- `catStateNext(cur, { now, rng, area, lead, actAfterMs, napMs, speed, ball })`: trạng thái kế tiếp của một con; trả đúng `cur` (cùng đối tượng) khi chưa tới hạn và khi đó **không gọi `rng`**. Chỉ con `idle` tới hạn mới gọi `rng`. Không đụng DOM.
- `stepGroup(group, specs, now, rng, area)`: chạy `catStateNext` cho cả nhóm (đưa vị trí cuộn len hiện tại vào); con nào VỪA vào `pounce` thì đá cuộn len (nhiều con cùng lúc vẫn chỉ đá một lần). Trả đúng `group` nếu không có gì đổi.
- `holdMs(step, spec)`: nguồn thời lượng duy nhất cho cả `catStateNext` lẫn `nextDueMs` (`roam`/`chase` trả `dur`). `nextDueMs(steps | group, specs, now)`: còn bao lâu (ms) tới mốc đổi trạng thái sớm nhất (chặn ở 0, không bao giờ `null`).
- `initialGroup(specs, now, rng, area)`: đặt mọi con và cuộn len ở điểm ngẫu nhiên trong vùng chơi; `clampGroup(group, area)`: kéo vị trí vào vùng mới khi đổi cỡ cửa sổ.
- `pickCats(rng, ids)`: chọn 2 hoặc 3 con **khác nhau**; mỗi con có `actAfterMs` (1,2–3 s, rng), `napMs` (6 s, 8 s, 10 s theo thứ tự) và `speed` (110–210 px/s). `actAfterMs` khác nhau làm cả nhóm lệch pha tự nhiên.
- Hằng số: `ACTION_MS`, `POUNCE_MS`, `WAKE_MS`, `SETTLE_HOLD_MS = 3000`, `NAP_BASE_MS`/`NAP_STEP_MS`, `ACT_AFTER_MIN_MS`/`ACT_AFTER_MAX_MS`, `MIN_TRAVEL_MS = 600`, `CHASE_OFFSET_PX = 20`, `BALL_SPEED = 420`, `KICK_MIN_MS = 900`/`KICK_MAX_MS = 2200` và các cận dải `ROLL_*_MAX`.

### 4.2 `src/ui/PixelCat.tsx`
- Props: `show?`, `rng?` (để test), giống `WanderingPal`.
- Điều kiện hiện: `show ?? (appData đã nạp && showDecor !== false && showFx !== false)` và không bật giảm chuyển động (cài đặt) và `motionAllowed()` và có ảnh.
- **Không** có listener `scroll`, không rAF, không đọc `scrollY`. Một effect: đo vùng chơi, đặt mèo/cuộn len ngẫu nhiên (`initialGroup`); `tick()` gọi `stepGroup`, `setGroup` khi nhóm đổi đối tượng, rồi hẹn **một** `setTimeout` tới `nextDueMs` (+16 ms, tối thiểu 16 ms để không thành vòng lặp bận). Listener `resize` trên `window` (không theo từng khung hình) đo lại vùng chơi và kẹp vị trí.
- Tab ẩn (`visibilitychange`): huỷ timer, không hẹn thêm; hiện lại thì `tick()` ngay (mèo ẩn lâu chỉ bước một lần). Dọn timer và listener khi gỡ.
- **Lớp phủ `.pcat-layer`**: `position: fixed; inset: 0 0 var(--nav-h) 0; z-index: 10; pointer-events: none; overflow: hidden`, cùng `pointer-events-none` và `aria-hidden`. Mèo chạy PHÍA TRÊN nội dung (như `WanderingPal`), không nằm dưới.
- **Toạ độ**: mỗi mèo và cuộn len có vị trí px của góc trên-trái hộp, gốc = góc trên-trái lớp. Vùng chơi lấy từ `clientWidth/clientHeight` của lớp (dự phòng `window.innerWidth/innerHeight`): `maxX = max(0, W - fw)`, `maxY = max(0, H - fw + 18·k)` (chân mèo ở y=32/50 của khung nên có `18·k` px trong suốt phía dưới), `minX = minY = 0`; `fw = 50·k`, `k` đọc từ biến CSS `--k`.
- **Di chuyển bằng CSS transition**: mỗi con là `.pcat-pos` (khóa theo số thứ tự con để transition không bị reset khi đổi trạng thái; `transform: translate(Xpx, Ypx)`, `transition-duration` = thời gian chạy khi `roam`/`chase`, `0ms` còn lại) > `.pcat-flip` (`scaleX(var(--face))`, sheet vẽ mặt sang phải) > `.pcat-hop` (chỉ khi đang chạy: nảy lên xuống, "chạy nhảy") > sprite `.pcat` (khóa theo `${i}-${state}` để hoạt họa chạy lại theo trạng thái, giữ `data-state`).
- Một effect và một timer duy nhất cho cả nhóm (không mỗi con một timer).
- Ở chế độ toàn màn hình thì `Shell` truyền `show={false}` (giống `WanderingPal`).

### 4.3 `src/ui/YarnBall.tsx`
- SVG pixel ~12×12 ô (`rect`, `shape-rendering: crispEdges`), màu lấy từ biến theme (hồng/tím) để hợp sáng/tối.
- `.pcat-ball` đặt vị trí bằng `transform: translate` với transition theo thời gian lăn của cú đá hiện tại (`0ms` khi nằm yên). Mỗi cú đá `YarnBall` được `key={kick}` nên chạy lại hoạt họa: nảy vòng cung (`pcat-yarn-hop`) suốt quãng lăn và quay từng nấc 45° (`pcat-yarn-spin 0.6s steps(8)` lặp `--spin-n = ceil(travelMs / 600)` lần, tự dừng, không cần timer).

### 4.4 `src/index.css`
- Keyframes `cat-frames` dùng `steps(N)` dịch `background-position` theo dải ngang; mỗi trạng thái đặt `--frames` và `--sheet`.
- Chỉ animate `transform` và `background-position`.

### 4.5 `src/app/Shell.tsx`
- Gắn `<PixelCat show={fullscreen ? false : undefined} />` cạnh `WanderingPal`.

## 5. Máy trạng thái

Tất cả chuyển trạng thái do thời gian quyết định; không có tín hiệu cuộn.

| Trạng thái | Điều kiện vào | Sheet | Hành vi, thời lượng, trạng thái kế |
|---|---|---|---|
| `idle` | mặc định lúc mở app, sau mỗi hành động, sau vồ, sau khi thức, sau khi chạy tới nơi | Idle | ngồi vẫy đuôi; sau `actAfterMs` (1,2–3 s, mỗi con một giá trị) thì chọn việc theo `rng()` (bảng dưới) |
| `lick1` / `lick2` | `idle` đủ `actAfterMs`, rng 0,08–0,16 / 0,16–0,22 | Licking1 / Licking2 | 1,5 s rồi về `idle` |
| `meow` | rng 0,22–0,28 | Meow | 0,7 s rồi về `idle` |
| `stretch` | rng 0,28–0,34 | Stretching | 1 s rồi về `idle` |
| `roam` | rng 0,34–0,67 | Run, lặp, có nảy | chạy tới điểm ngẫu nhiên trong vùng chơi (2 lần `rng()` nữa: x rồi y); `dur = max(600 ms, khoảng cách / speed)`; `face` theo dấu `dx` (giữ hướng cũ khi `dx = 0`); hết `dur` về `idle` |
| `chase` | rng 0,67–1 | Run, lặp, có nảy | chạy tới ngay cạnh cuộn len (len.x ± 20 px, dấu theo `rng()`, kẹp trong vùng chơi), `dur`/`face` tính như `roam`; hết `dur` → `pounce` |
| `pounce` | `chase` tới nơi | Meow (một lần) | 0,8 s rồi về `idle`; **lúc vào `pounce` cuộn len bị đá**: tới điểm ngẫu nhiên trong vùng chơi (2 lần `rng()`), `dur = clamp(khoảng cách / 420 px/s, 0,9 s, 2,2 s)`, `kick + 1`; nhiều con vồ cùng bước vẫn chỉ đá một lần |
| `settle` | rng 0–0,08 (đi ngủ trưa) | Laying (một lần) | nằm xuống `SETTLE_HOLD_MS` = 3 s rồi `sleep` |
| `sleep` | hết `settle` | Sleeping1 | ngủ, thở nhẹ, `napMs` = 6 s, 8 s, 10 s theo thứ tự con rồi `wake` |
| `wake` | hết `sleep` | Stretching (một lần) | vươn vai 1 s rồi về `idle` |

**Xác suất khi `idle` đủ `actAfterMs`:**

| Dải `rng()` | Việc | Xác suất |
|---|---|---|
| [0, 0,08) | nằm ngủ (`settle`) | 8% |
| [0,08, 0,16) | liếm kiểu 1 | 8% |
| [0,16, 0,22) | liếm kiểu 2 | 6% |
| [0,22, 0,28) | meo | 6% |
| [0,28, 0,34) | vươn vai | 6% |
| [0,34, 0,67) | chạy chơi (`roam`) | 33% |
| [0,67, 1) | đuổi len (`chase`) | 33% |

**Chơi chung:** cuộn len là một thực thể chung; mèo nào đuổi len cũng chạy tới cạnh vị trí hiện tại của nó, vồ rồi đá len lăn tới chỗ khác, nhờ vậy cả nhóm cứ chạy khắp màn hình. Do `actAfterMs`, `speed` và `napMs` khác nhau, các con lệch pha.

Chuyển trạng thái luôn kết thúc được: mọi trạng thái đều có thời lượng cố định rồi quay về `idle`, không kẹt.

## 6. Xử lý lỗi và trường hợp biên

- **Giảm chuyển động** (OS hoặc cài đặt app): không hiện mèo (cùng quy ước `WanderingPal`). Nếu bật lại giữa chừng, component gắn lại từ `idle`.
- **Điện thoại (≤430 px)**: giảm cỡ xuống 2 lần (`--k: 2`, 100×100 px) để mèo không chắn quá nhiều màn hình; vùng chơi tự tính lại theo `--k`. **≤360 px** thì chỉ hiện **2 con** (ẩn con thứ 3, cùng cách đã làm với nhân vật ở Welcome).
- **Đổi cỡ cửa sổ**: lắng nghe `resize` (không theo từng khung hình), đo lại vùng chơi và kẹp mọi vị trí vào vùng mới.
- **Phủ lên nội dung**: lớp phủ `z-10`, `pointer-events: none`, `overflow: hidden`, kết thúc phía trên thanh điều hướng dưới (`bottom: var(--nav-h)`), nên không chặn bấm và không gây tràn ngang.
- **Cuộn trang** (bàn phím, thanh cuộn, `scrollTo`): không ảnh hưởng gì, mèo không nghe sự kiện `scroll`.
- **Tab ẩn**: huỷ timer, không hẹn thêm; hiện lại thì bước ngay một lần rồi chạy tiếp.
- **Mốc "tới hạn ngay"**: timer luôn hẹn tối thiểu 16 ms, không có vòng lặp bận.
- **Thiếu ảnh**: không render, không báo lỗi.

## 7. Kiểm thử

- `tests/ui/pixel-cat-plan.test.ts`: mọi cận dải `rng` của `idle` (nằm, liếm 1, liếm 2, meo, vươn vai, roam, chase); đích `roam`/`chase` luôn trong vùng chơi (1000 lần có hạt giống, cả vùng nhỏ 120×80 và vùng suy biến); `dur = max(600, khoảng cách / speed)`; `face` theo dấu `dx` và giữ khi `dx = 0`; `roam` → `idle`, `chase` → `pounce` đúng lúc `dur` (không sớm 1 ms); đích `chase` ngay cạnh cuộn len; `pounce` → `idle`; các trạng thái có thời lượng khác không đổi; `holdMs`/`nextDueMs` nhất quán với `catStateNext` cho mọi trạng thái; `stepGroup` đá cuộn len đúng một lần (đích trong vùng, `dur` trong [900, 2200]), trả cùng đối tượng và không tiêu `rng` khi chưa tới hạn; `initialGroup`/`clampGroup`; `pickCats` (2–3 con khác nhau, `actAfterMs` 1200–3000, `napMs` 6000/8000/10000, `speed` 110–210, ổn định theo rng, theo `ids`, `[]` khi dưới 2 ảnh).
- `tests/ui/pixel-cat.test.tsx` (fake timers `setTimeout`/`clearTimeout`/`performance`/`Date`, cửa sổ 800×600): 2 hoặc 3 con kèm cuộn len trong `.pcat-layer`; ẩn khi `show=false`, `reduce-motion`, tắt giảm chuyển động/Hình trang trí/Hiệu ứng động; `aria-hidden` và `pointer-events-none`; các chuỗi tự chạy thật với rng có hạt giống: idle → roam (`transform` đổi sang đích, `transition-duration` = thời gian chạy, `.pcat-hop` chỉ khi đang chạy, `--face` đúng) → idle; idle → chase → pounce → `data-kick` của cuộn len tăng và vị trí đổi; idle → settle → sleep → wake; node `.pcat-pos` giữ nguyên qua đổi trạng thái; `resize` kẹp vị trí; mọi vị trí luôn trong vùng chơi; **cuộn cửa sổ không làm gì**; luôn tối đa một timer chờ trong 120 s chạy; tab ẩn/hiện; gỡ component thì không còn timer.
- Bộ test hiện có phải còn đạt (test setup đang mặc định bật giảm chuyển động, nên mèo mặc định không hiện trong các test khác).
- Kiểm tra trực quan trong Chrome ở 320, 390 và màn rộng, ở giao diện sáng và tối: mèo chạy khắp màn hình, tự chuyển trạng thái đều đặn khi không cuộn, không chặn bấm vào nội dung bên dưới.

## 8. Ngoài phạm vi

- Chọn mèo hay số lượng mèo trong Cài đặt (hiện ngẫu nhiên 2–3 con; thêm sau nếu cần).
- Mèo phản ứng khi chạm/bấm (vẫn `pointer-events-none`).
- Phản ứng theo cuộn trang: không còn ảnh hưởng, cố ý bỏ (trang hầu như không cuộn).
- Mèo leo lên thẻ nội dung hay nhảy giữa các thành phần trang (mèo chỉ chạy trên một lớp phủ phẳng).
- Các thay đổi chưa commit của Welcome, Import và `src/data/` đang nằm trong working tree: không đụng tới, không commit cùng.
