# Sảnh game (hub) — bản thiết kế

Cập nhật: 2026-12-24. **Trạng thái: mới là mẫu, chưa đưa vào game.** Chưa sửa dòng mã nào.

Mẫu bấm thử được (riêng tư, chỉ chủ dự án mở được): https://claude.ai/artifact/CJ3yNYaYWaUUuzECaMbQ7C, mục "Sảnh mới".
Ảnh trong file này chụp từ mẫu ở cỡ 1600×900, không phải ảnh chụp trong game.

## 1. Những điều đã chốt

- Chọn mẫu 1 "Đội hình" làm nền phong cách.
- Nhân vật ở sảnh phải là **mô hình 3D thật trong game**, không dùng ảnh 2D. Trong mẫu là ảnh chụp từ các mô hình đó nên đứng yên.
- Chia hai loại trận: **Đấu thường** (đặt bom 5 đấu 5) và **Đấu giải trí** (hiện có Tử chiến và Vua súng).
- Đấu giải trí là một màn chung, chọn một chế độ trong danh sách. Sau này sẽ có thêm chế độ.
- Có màn riêng cho Chơi online, Phòng tập và Cài đặt.

## 2. Sơ đồ màn hình

| Mục trên thanh đầu | Màn | Màu nhấn |
|---|---|---|
| Đấu thường | Chọn trận đặt bom | Vàng `#ffb224` |
| Đấu giải trí | Danh sách chế độ: Tử chiến, Vua súng | Đỏ `#ff5a45`, xanh ngọc `#3fd6c0` |
| Chơi online | Tạo hoặc vào phòng, rồi phòng chờ | Xanh dương `#5ab4ff` |
| Phòng tập | Chọn trước khi tập | Xanh lá `#b4e04c` |
| Cài đặt | 6 nhóm cài đặt | Vàng `#ffb224` |
| Phím | Bảng phím, mở đè lên màn đang xem | Theo màn đang mở |
| Thoát game | Chỉ hiện trong bản launcher / app | |

Thanh đầu cao 72 px, giống nhau ở mọi màn. Mục đang mở có gạch chân màu nhấn.

## 3. Từng màn

### 3.1 Đấu thường

![Đấu thường](sanh-game/dau-thuong.jpg)

- Nền là cảnh thật của bản đồ đang chọn, đổi bản đồ thì đổi nền.
- Đội 5 người đứng giữa. Phòng thủ: 5 đặc nhiệm. Tấn công: 5 khủng bố. Ngẫu nhiên: lẫn hai phe. Cả 5 người (bạn và đồng đội) bốc ngẫu nhiên trong 8 mẫu của phe, không trùng nhau, bốc lại mỗi lần mở màn; vào trận đúng đội hình đang đứng.
- Góc trái dưới: "Đặt bom, 5 đấu 5", tên bản đồ chữ lớn, một dòng mô tả.
- Hàng dưới: Bản đồ, Phe, Độ khó bot, nút **Vào trận**.

| Bản đồ | Mô tả |
|---|---|
| Huế | Ngọ Môn, hồ sen, sân điện |
| Hà Nội | Phố nghề, tháp giữa hồ |
| Sài Gòn | Kênh, chợ, dãy chung cư |
| Đà Nẵng | Tháp Chăm, Chợ Hàn, vòng quay |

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
- **Tử chiến:** 16 người, ai cũng là địch, hồi sinh sau 2 giây, 10 phút, bản đồ ngẫu nhiên. Chọn Đặc nhiệm hoặc Khủng bố, game bốc 1 trong 8 nhân vật của phe đó (Đấu thường cũng vậy).
- **Vua súng:** 16 người, hạ 5 địch thì lên cấp, xong cấp Dao trước là thắng, 10 phút, bản đồ ngẫu nhiên. Thêm hàng 8 cấp vũ khí ở dưới; bấm cấp nào thì nhân vật cầm vũ khí của cấp đó (chỉ để xem). Không chọn phe: game bốc 1 trong 16 nhân vật. Luật đầy đủ: [VuaSung.md](../VuaSung.md).
- **Đấu đội:** 16 người, 8 đấu 8, hồi sinh sau 3 giây, 12 phút, bản đồ Sa Pa. Mỗi 2 phút cả phòng đổi nhóm súng: súng lục, shotgun, tiểu liên, súng máy, súng ngắm, súng trường; chết rồi bấm B chọn khẩu như Vua súng (thay shop hai giai đoạn, người dùng 2026-12-24). Không chọn phe: game bốc 1 trong 16 nhân vật, đồng đội cùng phe với nhân vật đó. Bot có chat và bộ đàm. Luật còn lại: [đặc tả](../Diem_Nong_Cap_Nhat_Dau_Doi_16_Nguoi.md).

**Thêm chế độ mới** cần: tên, một câu mô tả ngắn, luật, màu nhấn, ảnh nền, nhân vật trên thẻ, các lựa chọn riêng (nếu có). Danh sách dài thì cuộn. Ô "Chế độ mới, sắp ra mắt" chỉ để giữ chỗ, bỏ được.

### 3.3 Chơi online

![Tạo phòng](sanh-game/online-tao-phong.jpg)

![Phòng chờ đặt bom](sanh-game/online-phong-cho.jpg)

![Phòng chờ giải trí](sanh-game/online-phong-cho-giai-tri.jpg)

- Màn đầu: tên của bạn (tối đa 16 ký tự), Tạo phòng, ô nhập mã để vào phòng bạn bè.
- Phòng chờ: mã phòng và nút Sao chép, chế độ, bản đồ, độ khó bot, Vào trận, Rời phòng.
- Đặt bom: Đội Xanh và Đội Cam, mỗi đội 5 chỗ. Chủ phòng bỏ hoặc thêm bot.
- Tử chiến, Vua súng: lưới 4 × 4 thẻ nhân vật, tối đa 16 người thật, thiếu thì bot lấp chỗ; bản đồ ngẫu nhiên khi vào trận.
- Đấu đội: hai đội, mỗi đội 2 × 4 thẻ, bản đồ Sa Pa. Dấu × trên thẻ để bỏ bot, ô trống có nút Thêm bot.
- Người thật: thẻ sáng, có màu, đứng trước; ô của mình viền màu. Bot: thẻ tối, chân dung xám. Đầu bảng ghi số người và số bot.
- Dưới ô chế độ có một câu luật; nền phòng chờ đổi theo chế độ (người dùng 2026-12-24).
- Độ khó bot chọn một lần cho cả phòng, thay cho ô chọn ở từng bot như hiện nay.
- "Minh", "Lan", "K7MQ2" trong ảnh chỉ là ví dụ.

### 3.4 Phòng tập

![Phòng tập](sanh-game/phong-tap.jpg)

- Chọn bản đồ, phe, khoảng cách bia (5, 10, 20 m), băng đạn vô hạn, bia tự hồi sinh. Bia ở khoảng cách đang chọn sáng lên.
- **Khác game hiện nay:** ba mục cuối đang nằm trong bảng Esc, phải vào tập rồi mới chỉnh được.
- Bên phải nhắc phím: T thêm bia địch, Y thêm bia đồng đội, U xóa bia cuối. Các công cụ còn lại vẫn ở bảng Esc.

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

- Chữ: Barlow Condensed cho tiêu đề và nút, Barlow cho đoạn mô tả. Mẫu tải phông từ mạng; game phải chạy được khi không có mạng, nên cần kèm phông trong game hoặc dùng phông thay thế.
- Nền bảng `rgba(12,16,22,.94)`, chữ trắng, nhãn phụ `#b4bcc8`.
- Nút chọn cao ít nhất 44 px. Đang chọn: nền màu nhấn, chữ tối.
- Góc vuông, không bo tròn.
- Đã xem mẫu ở 1600×900 và 1366×768, chữ không bị tràn. Chưa làm bản cho điện thoại.

## 5. Khi đưa vào game

Các file liên quan: `play/index.html` (khung menu), `src/main.ts` (nối nút), `src/style.css`, `src/game/game.ts` (`menuCamera()` và vẽ cảnh khi chưa vào trận), `src/game/glbCharacter.ts` (nhân vật).

- Dựng nhân vật bằng `GlbCharacterModel`, đứng trong cảnh bản đồ. Dọn khỏi cảnh khi vào trận, đổi bản đồ hoặc đổi phe.
- Mỗi bản đồ cần một góc máy riêng cho sảnh, để trong bảng dữ liệu.
- Giữ các id đang có script kiểm thử bấm vào: `play`, `deathmatch`, `gungame`, `dm-start`, `open-online`. Bỏ id nào thì phải sửa script trong `scripts/` theo.
- Phòng tập: `game.ts` đặt lại băng đạn vô hạn và bia tự hồi sinh mỗi lần vào trận, nên lựa chọn ở sảnh phải áp dụng **sau** khi trận bắt đầu.
- Đo FPS ở sảnh trước và sau khi thêm nhân vật.

### Mẫu chưa có, cần bổ sung

- **Vua súng thiếu ô chọn nhân vật.** Game hiện cho chọn Đặc nhiệm / Khủng bố ở cả hai chế độ giải trí, mẫu chỉ có ở Tử chiến.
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
