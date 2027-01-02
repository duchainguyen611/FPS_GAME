# Sảnh game (hub) — bản thiết kế

Cập nhật: 2026-12-24. **Trạng thái: mới là mẫu, chưa đưa vào game.** Chưa sửa dòng mã nào.

Mẫu bấm thử được (riêng tư, chỉ chủ dự án mở được): https://claude.ai/artifact/CJ3yNYaYWaUUuzECaMbQ7C, mục "Sảnh mới".
Ảnh trong file này chụp từ mẫu ở cỡ 1600×900, không phải ảnh chụp trong game.

## 0. Thay đổi 2026-12-29: nền là ảnh tĩnh (thay các mục nói về cảnh 3D, đội hình đứng ở sảnh bên dưới)

Người dùng: nền tất cả chế độ là ảnh tĩnh, trong ảnh mọi người đang bắn nhau, nhìn là hiểu chế độ đó; đồ họa đúng của game, không máu, lửa súng không quá sáng.

- Ảnh: `public/assets/lobby/<tên>.webp` (2560 × 1440). Đặt lõi một ảnh mỗi bản đồ (`hue`, `ha_noi`, `sai_gon`, `da_nang`); mỗi chế độ giải trí một ảnh theo id; `online` và `aim`.
- Vẽ lại: `node scripts/lobby-art.mjs [tên…]`. Sửa ai đứng đâu, cầm gì: `scripts/lobby-art/scenes.page.js`. Ảnh thẻ `public/assets/cards/` cắt từ cùng cảnh này.
- Trong ảnh không có chữ. Chữ đè lên ảnh nằm ở `src/ui/hubData.ts` (`slogan` của từng chế độ, `SLOGAN`, `MAP_BLURB`).
- Thêm chế độ mới: thêm một cảnh cùng id và một dòng `slogan`.
- Cảnh 3D phía sau không vẽ khi đang ở sảnh (`Game.lobbyCovered`), trừ lúc chụp khung xem trước tâm ngắm trong Cài đặt.
- Thẻ chế độ ở Đấu giải trí chỉ có tên và ảnh nền, không có chân dung nhân vật.
- Màn hình chờ lúc mở game làm hết mọi thứ (người dùng 2026-12-29: "lúc chờ vào game tải hết đi"), web và bản cài như nhau: tải hình, dựng hết bản đồ, rồi chạy nháp từng chế độ (`prepareAll` trong `src/main.ts`, `Game.rehearse`). Chạy nháp không phát tiếng, không lưu lượt chơi, không làm phai kinh nghiệm của bot. Vào sảnh rồi thì bấm trận nào cũng vào ngay. Thêm chế độ hay bản đồ mới thì thêm một lượt vào danh sách `runs`.
- Ở sảnh không dựng gì ngầm. Máy chậm thì màn hình chờ lâu hơn; chỉ khi kẹt thật (`STUCK`: 90 giây không nhích) mới vào sảnh trước, bản đồ còn thiếu dựng lúc bấm VÀO TRẬN.
- Chạy dev bằng Playwright thì bỏ qua bước chờ này cho nhanh; muốn đúng như người chơi thì mở `/play/?taihet`.
- Lưới đường đi của bot tính ở luồng phụ ngay từ giây đầu (`src/world/navWarm.ts`), cất lại cho lần mở sau (`navStore.ts`).
- Ảnh nền các màn xếp sẵn trên card đồ họa lúc ở sảnh (`LobbyArt.warm`), vào trận thì bỏ (`LobbyArt.sleep`).
- Bấm gì ở sảnh cũng phải mượt. Đo lại lúc máy rảnh: `PART=1 node scripts/lobby-click-smooth.mjs` rồi `PART=2 …` (khung hình quá 50 ms là không đạt).

## 1. Những điều đã chốt

- Chọn mẫu 1 "Đội hình" làm nền phong cách.
- Nhân vật ở sảnh phải là **mô hình 3D thật trong game**, không dùng ảnh 2D. Trong mẫu là ảnh chụp từ các mô hình đó nên đứng yên.
- Chia hai loại trận: **Đặt lõi** (5 đấu 5; trước 2026-12-30 tab này tên là Đấu thường, rồi Đặt bom) và **Đấu giải trí** (hiện có Tử chiến và Vua súng).
- Đấu giải trí là một màn chung, chọn một chế độ trong danh sách. Sau này sẽ có thêm chế độ.
- Có màn riêng cho Chơi online, Bộ sưu tập, Khởi động và Cài đặt.

## 2. Sơ đồ màn hình

| Mục trên thanh đầu | Màn | Màu nhấn |
|---|---|---|
| Đặt lõi | Chọn bản đồ, phe, độ khó bot | Vàng `#ffb224` |
| Đấu giải trí | Danh sách chế độ: Tử chiến, Vua súng | Đỏ `#ff5a45`, xanh ngọc `#3fd6c0` |
| Chơi online | Tạo hoặc vào phòng, rồi phòng chờ | Xanh dương `#5ab4ff` |
| Bộ sưu tập | Xem chi tiết mọi súng | Vàng `#ffb224` |
| Khởi động | Chọn bài tập rồi vào thao trường | Xanh lá `#b4e04c` |
| Cài đặt | 6 nhóm cài đặt | Vàng `#ffb224` |
| Phím | Bảng phím, mở đè lên màn đang xem | Theo màn đang mở |
| Thoát game | Chỉ hiện trong bản launcher / app | |

Thanh đầu cao 72 px, giống nhau ở mọi màn. Mục đang mở có gạch chân màu nhấn.

## 3. Từng màn

### 3.1 Đặt lõi

![Đặt lõi](sanh-game/dau-thuong.jpg)

- Nền là cảnh thật của bản đồ đang chọn, đổi bản đồ thì đổi nền.
- Đội 5 người đứng giữa. Phòng thủ: 5 đặc nhiệm. Tấn công: 5 khủng bố. Ngẫu nhiên: lẫn hai phe. Cả 5 người (bạn và đồng đội) bốc ngẫu nhiên trong 8 mẫu của phe, không trùng nhau, bốc lại mỗi lần mở màn; vào trận đúng đội hình đang đứng.
- Góc trái dưới: "Đặt lõi, 5 đấu 5", tên bản đồ chữ lớn, một dòng mô tả.
- Hàng dưới: Bản đồ, Phe, Độ khó bot, nút **Vào trận**.

| Bản đồ | Mô tả |
|---|---|
| Cung Đình | Cổng thành, hồ sen, sân điện |
| Ngõ Nhỏ | Phố nghề, tháp giữa hồ |
| Thành Phố | Kênh, chợ, dãy chung cư |
| Phố Biển | Tháp gạch, chợ sông, bãi dừa |

| Độ khó | Mô tả |
|---|---|
| Dễ | Phản xạ chậm, hay bắn trượt |
| Thường | Như người chơi trung bình |
| Khó | Phản xạ nhanh, hay bắn đầu |
| Ác mộng | Tâm chuẩn tuyệt đối |

### 3.2 Đấu giải trí

![Tử chiến](sanh-game/giai-tri-tu-chien.jpg)

![Vua súng](sanh-game/giai-tri-vua-sung.jpg)

- Bên trái: danh sách thẻ chế độ. Bấm thẻ thì nền, nhân vật, luật và nút Vào trận đổi theo.
- Bên phải: tên chế độ, luật ngắn, lựa chọn, nút **Vào trận**.
- **Tử chiến:** 16 người, ai cũng là địch, hồi sinh sau 2 giây, 10 phút, bản đồ ngẫu nhiên. Không chọn phe: game bốc 1 trong 16 nhân vật, súng của cả hai phe đều lấy được (người dùng 2026-12-29). Đặt lõi vẫn chọn phe.
- **Vua súng:** 16 người, hạ 5 địch thì lên cấp, xong cấp Dao trước là thắng, 10 phút, bản đồ ngẫu nhiên. Không có hàng khoe 8 cấp vũ khí ở dưới (người dùng bảo bỏ 2026-12-29). Không chọn phe: game bốc 1 trong 16 nhân vật. Luật đầy đủ: [VuaSung.md](../VuaSung.md).
- **Đấu đội:** 16 người, 8 đấu 8, hồi sinh sau 3 giây, 12 phút, bản đồ Sa Pa. Mỗi 2 phút cả phòng đổi nhóm súng: súng lục, shotgun, tiểu liên, súng máy, súng ngắm, súng trường; chết rồi bấm B chọn khẩu như Vua súng (thay shop hai giai đoạn, người dùng 2026-12-24). Không chọn phe: game bốc 1 trong 16 nhân vật, đồng đội cùng phe với nhân vật đó. Bot có chat và bộ đàm. Luật còn lại: [đặc tả](../Diem_Nong_Cap_Nhat_Dau_Doi_16_Nguoi.md).

**Bảng súng chung của 5 chế độ giải trí** (`src/ui/gunShop.ts`, người dùng 2026-12-29), bấm B để mở, chọn hoàn toàn bằng chuột:
- Hàng trên là các tab loại súng (chỉ có tên) và ô tìm ở cuối hàng. Chưa chọn tab thì hiện tất cả, xếp từ súng trường tới cuối. Mỗi hàng 4 khẩu, có thanh cuộn.
- Thanh dưới: bên trái "Chọn súng để sử dụng", bên phải "Đóng sau … giây" (Tử chiến không tự đóng nên không có số giây; Vượt ải có thêm nút Sẵn sàng; lúc chọn ấn thì có nút Chọn ấn).
- Hình thức theo kiểu sảnh: chữ `--hub-head`, khối vuông, một màu nhấn vàng. Nền thẻ ánh theo màu sơn của khẩu súng, dải vàng là khẩu đang mang. Luôn hiện trọn 3 hàng, lăn một nấc đi một hàng.
- Vua súng và Đấu đội chỉ có một tab là nhóm súng đang chơi. Cỡ bảng của mọi chế độ bằng bảng Tử chiến.
- Đặt lõi giữ menu mua cũ, không bán súng giải trí. Kiểm: `scripts/new-guns-panels.mjs`.

**Thêm chế độ mới** cần: tên, một câu mô tả ngắn, luật, màu nhấn, ảnh nền, nhân vật trên thẻ, các lựa chọn riêng (nếu có). Danh sách dài thì cuộn. Ô "Chế độ mới, sắp ra mắt" chỉ để giữ chỗ, bỏ được.

### 3.3 Chơi online

![Tạo phòng](sanh-game/online-tao-phong.jpg)

![Phòng chờ đặt bom](sanh-game/online-phong-cho.jpg)

![Phòng chờ giải trí](sanh-game/online-phong-cho-giai-tri.jpg)

- Màn đầu: tên của bạn (tối đa 16 ký tự), Tạo phòng, ô nhập mã để vào phòng bạn bè.
- Phòng chờ: mã phòng và nút Sao chép, chế độ, bản đồ, độ khó bot, Vào trận, Rời phòng.
- Đặt lõi: Đội Xanh và Đội Cam, mỗi đội 5 chỗ. Chủ phòng bỏ hoặc thêm bot.
- Tử chiến, Vua súng: lưới 4 × 4 thẻ nhân vật, tối đa 16 người thật, thiếu thì bot lấp chỗ; bản đồ ngẫu nhiên khi vào trận.
- Đấu đội: hai đội, mỗi đội 2 × 4 thẻ, bản đồ Sa Pa. Dấu × trên thẻ để bỏ bot, ô trống có nút Thêm bot.
- Người thật: thẻ sáng, có màu, đứng trước; ô của mình viền màu. Bot: thẻ tối, chân dung xám. Đầu bảng ghi số người và số bot.
- Dưới ô chế độ có một câu luật; nền phòng chờ đổi theo chế độ (người dùng 2026-12-24).
- Độ khó bot chọn một lần cho cả phòng, thay cho ô chọn ở từng bot như hiện nay.
- Nút "Không có bot" cùng hàng độ khó (người dùng 2027-01-01: vào phòng một mình để xem bản đồ), có ở mọi chế độ trừ Đại Dịch. Đội kia trống vẫn vào trận được; ở Đặt lõi, vòng khi đó không tính giờ và chỉ hết khi người chơi chết, lõi nổ hoặc gỡ xong. Vượt ải không bot là đi một mình (hoặc chỉ với bạn bè): quái và boss vẫn đủ, quái con vẫn ra trong trận boss, tối đa 3 con cùng lúc khi chỉ có một người; độ khó chọn riêng với nút này.
- "Minh", "Lan", "K7MQ2" trong ảnh chỉ là ví dụ.

### 3.4 Khởi động (2026-12-30, thay Phòng tập; tới 2027-01-01 tên là Luyện aim)

Người dùng: "Bỏ phần phòng tập giờ thay bằng chỗ để luyện aim giống csgo".

| Bài | Làm gì | Chọn được | Kỷ lục |
|---|---|---|---|
| Hạ bia | Bia người hiện quanh sân, hạ con này thì con khác hiện ngay | 60 giây, 100 mạng hoặc tự do; bia đứng hay đi ngang; cự ly; trước mặt, nửa vòng hay cả vòng | Số mạng, hoặc số giây với bài 100 mạng |
| Phản xạ | 30 lần địch ló ra sau vách rồi rút vào | Chậm, vừa, nhanh; đứng cách 10, 17 hoặc 24 m | Số lần trúng |
| Ghìm súng | Xả vào bảng, đưa tâm theo chấm xanh | Cách bảng 10, 20 hoặc 30 m; hiện hay ẩn chấm dẫn | Phần trăm viên nằm trong vòng |

- Hai bài có bia người chọn thêm: tính cả người hay chỉ đầu, có giáp mũ hay không. Cả ba bài chọn băng đạn phải nạp hay vô hạn.
- Trong bài: B đổi súng (nhớ cho lần sau), T làm lại, Esc mở Tạm dừng để đổi bài và mọi lựa chọn mà không phải về sảnh.
- Vòng tính trúng của bài ghìm rộng theo khoảng cách (25 cm ở 10 m, 50 cm ở 20 m, 75 cm ở 30 m), vì độ tản của súng tính theo góc.
- Kỷ lục lưu trên máy, tách riêng theo các lựa chọn làm bài khó dễ khác nhau. Bài ghìm chỉ ghi khi đứng đúng vạch và xả từ 15 viên.
- Chơi ở thao trường riêng (`truong_ban`), không dùng bản đồ thi đấu.
- Mã: `src/game/aim/` (con số ở `config.ts`), `src/world/aimRange/`, `src/ui/aimPanel.ts`, `src/ui/aimHud.ts`. Kiểm: `tests/unit/aim/`, `node scripts/aim-check.mjs` (chơi thật cả ba bài). Ảnh: `production/qa/evidence/luyen-aim/`.
- `game.startPractice()` còn lại chỉ để các script chụp súng dùng, người chơi không vào được.

### 3.4b Bộ sưu tập (2026-12-30, thế chỗ nút Chơi online cũ)

Người dùng: "Thêm 1 chỗ tab bộ sưu tập để xem chi tiết tất cả các súng ở trong game" và "có hiện cả damge lúc lên người và lên quái vật".

- Trái: ô tìm (gõ không dấu cũng được), 8 loại, danh sách 56 khẩu súng (kể cả 5 súng lò rèn), dao và 5 loại lựu đạn. Phím lên, xuống đổi khẩu. Danh sách luôn dừng ở đầu một hàng, không hàng nào bị cắt dở.
- Giữa: khẩu súng 3D thật, không có tay. Kéo để xoay, cuộn để phóng to, bấm đúp để về góc đầu. Súng hai tay hiện đủ hai khẩu. Đứng yên thì không vẽ thêm khung nào.
- Phải: so với các súng khác, sát thương, rồi các con số còn lại. Giá, phe và thưởng chỉ hiện với súng bán ở Đặt lõi.
- Sát thương **lên người**: bốn vùng, không giáp và có giáp mũ, kèm số phát để hạ. **Lên quái vật**: Đại Dịch, quái Vượt ải, boss Vượt ải (điểm yếu ghi thành khoảng vì mỗi pha một mức). Tính ở cự ly gần, súng săn tính trúng đủ bi, chưa cộng Ấn hay điểm mạnh lên trong trận.
- BẮN THỬ vào thẳng Khởi động với khẩu đang xem. Súng lò rèn không bắn thử được, thay bằng một dòng nói lấy ở đâu.
- Mã: `src/ui/gunGallery.ts`, `src/ui/gunFacts.ts` (mọi con số), `src/game/gunStage.ts` (hình 3D). Kiểm: `tests/unit/gunGallery/` (so với đường tính sát thương thật của từng chế độ), `node scripts/gun-gallery-check.mjs anh` hoặc `khung`. Ảnh: `production/qa/evidence/bo-suu-tap/`.

### 3.5 Cài đặt

![Cài đặt tâm ngắm](sanh-game/cai-dat-tam-ngam.jpg)

| Nhóm | Mục |
|---|---|
| Điều khiển | Độ nhạy chuột, góc nhìn (FOV) |
| Tâm ngắm | Màu, kiểu, cỡ, độ dày, khoảng hở, chấm giữa, viền đen, nở khi chạy/bắn. Có khung xem trước |
| Tay súng | Vị trí ngang, khoảng cách, lắc tay khi chạy |
| Luật chơi | Bắn trúng đồng đội |
| Hình ảnh | Chất lượng, hạt khi trúng người, bộ đếm FPS, giới hạn FPS |
| Âm thanh | Âm lượng, giọng báo, nhạc, tiếng phố |

Không thêm, không bớt mục nào so với game hiện nay.

## 4. Phong cách chung

- Chữ: Saira Semi Condensed cho cả sảnh và shop súng, nằm sẵn trong game (`public/assets/fonts/`), không cần mạng. Mẫu cũ dùng Barlow, máy nào không cài thì ra chữ khác.
- Dấu trên chữ in hoa (Ố, Ể) cao hơn chữ thường: tiêu đề có chữ khác nằm trên thì để dòng cao từ 1,3 lần cỡ chữ. Sửa chữ hay cỡ chữ ở sảnh thì chạy `node scripts/hub-text-check.mjs` (1920×1080, và thêm `<thư mục> 1366 768`).
- Mở Cài đặt thì chữ của sảnh được cất đi, chỉ còn ảnh nền.
- Hiệu ứng chỉ chạy khi đổi màn, rê chuột hoặc bấm, một lần rồi thôi; không có gì nhấp nháy liên tục.
- Nền bảng `rgba(12,16,22,.94)`, chữ trắng, nhãn phụ `#b4bcc8`.
- Nút chọn cao ít nhất 44 px. Đang chọn: nền màu nhấn, chữ tối.
- Góc vuông, không bo tròn.
- Đã xem mẫu ở 1600×900 và 1366×768, chữ không bị tràn. Chưa làm bản cho điện thoại.

### 4.1 Màn hình launcher (`/app/`, làm lại 2026-12-30)

- Cùng phong cách với sảnh: ảnh trận đấu phủ kín, tên bản đồ hoặc chế độ chữ lớn, hàng chọn, nút chính hổ phách ở góc phải dưới.
- Phải nhẹ: mỗi lúc chỉ tải một ảnh nền khoảng 100 KB (`public/app/art/`, sinh bằng `scripts/launcher-art.py`), hàng chọn chỉ có chữ, không tải ngầm. Tổng ảnh và phông lúc mở dưới 450 KB.
- Một nút chính cho mọi tình trạng: CÀI ĐẶT, CẬP NHẬT, CHƠI, THỬ LẠI. Bấm CHƠI thì sảnh mở đúng bản đồ hoặc chế độ đang xem (`?chon=`). Mở launcher thì luôn ở Đặt lõi, không nhớ chế độ giải trí lần trước. Xong hoặc thoát trận thì sảnh ở đúng chế độ vừa chơi.
- Phím: mũi tên trái, phải đổi mục; Enter là nút chính; Esc đóng bảng "Có gì mới".
- Soi lại bằng `node scripts/launcher-ui-check.mjs`.

## 5. Khi đưa vào game

Các file liên quan: `play/index.html` (khung menu), `src/main.ts` (nối nút), `src/style.css`, `src/game/game.ts` (`menuCamera()` và vẽ cảnh khi chưa vào trận), `src/game/glbCharacter.ts` (nhân vật).

- Dựng nhân vật bằng `GlbCharacterModel`, đứng trong cảnh bản đồ. Dọn khỏi cảnh khi vào trận, đổi bản đồ hoặc đổi phe.
- Mỗi bản đồ cần một góc máy riêng cho sảnh, để trong bảng dữ liệu.
- Giữ các id đang có script kiểm thử bấm vào: `play`, `deathmatch`, `gungame`, `dm-start`, `open-online`. Bỏ id nào thì phải sửa script trong `scripts/` theo.
- Đo FPS ở sảnh trước và sau khi thêm nhân vật.

### Mẫu chưa có, cần bổ sung

- Phòng chờ nhìn từ phía người vào phòng (chỉ xem, chờ chủ phòng bắt đầu).
- Dòng báo đang tải bản đồ, báo lỗi kết nối.
- Nút cài ứng dụng (chỉ bản web) và ghi chú cho máy cảm ứng.
- Bảng tạm dừng và bảng kết thúc trận theo phong cách mới.

## 6. Tiêu chí nghiệm thu

- [ ] Vào được trận từ 4 màn (trừ Cài đặt), đúng chế độ, bản đồ, phe và độ khó đã chọn.
- [ ] Thoát trận về lại sảnh, nhân vật và góc máy hiện đúng.
- [ ] Đổi bản đồ, phe, chế độ thì cảnh và nhân vật đổi theo, không còn nhân vật cũ sót lại.
- [ ] Cài đặt đã lưu của người chơi cũ vẫn giữ nguyên.
- [ ] Không có lỗi trong bảng điều khiển trình duyệt; kiểm tra kiểu, test và build đều qua.
- [ ] Có ảnh chụp trong game của từng màn ở 1600×900 và 1366×768, lưu trong `production/qa/evidence/`.
