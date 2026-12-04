# Thiết kế game FPS 5v5 trên web

Cập nhật: 03/12/2026

## 1. Tổng quan

Đây là game FPS 3D đối kháng 5v5 chạy thẳng trên trình duyệt. Bạn là 1 người chơi, cùng 4 đồng đội AI đấu với 5 đối thủ AI. Lối chơi theo kiểu CS:GO: luật vòng, kinh tế, súng theo phe và cảm giác bắn bám sát CS:GO. Tên súng, bản đồ, nhân vật và hình ảnh là của riêng game.

| Hạng mục | Đề xuất |
| --- | --- |
| Tên tạm | **Điểm Nóng** (đổi được) |
| Thể loại | FPS chiến thuật theo vòng, góc nhìn thứ nhất, lối chơi kiểu CS:GO |
| Người chơi | 1 người + 9 AI (4 đồng đội, 5 đối thủ) |
| Nền tảng | Trình duyệt máy tính (Chrome, Edge, Firefox), chuột + bàn phím |
| Thời lượng 1 trận | Khoảng 15–20 phút (đội nào thắng 7 vòng trước) |
| Phong cách hình ảnh | Low-poly gọn gàng, màu đội rõ ràng (Xanh vs Cam), nhẹ để chạy mượt |
| Bối cảnh | Đô thị Việt Nam |
| Mạng | Chơi offline, không cần server |

**Điểm khác biệt so với một game bắn súng web thông thường:**

- AI có vai trò riêng (mở đường, yểm trợ, bắn tỉa, giữ điểm) và phối hợp theo kế hoạch của đội, không chỉ lao vào bắn.
- Đồng đội AI tự chơi hoàn toàn, tự đọc theo hướng đi của bạn để phối hợp, bạn không cần ra lệnh.
- Có kinh tế giữa các vòng: thắng/thua ảnh hưởng tiền mua súng ở vòng sau, tạo chiều sâu chiến thuật.

## 2. Chế độ chơi và luật trận

Chế độ chính là **Đặt bom / Gỡ bom**: phe Tấn công phải đặt bom ở 1 trong 2 khu (A hoặc B), phe Phòng thủ phải ngăn chặn. Mỗi người chỉ có 1 mạng mỗi vòng, không hồi sinh; chết thì xem đồng đội chơi tiếp.

| Thông số | Giá trị (theo CS:GO) |
| --- | --- |
| Thời gian mua đồ đầu vòng (đứng yên) | 15 giây |
| Thời gian 1 vòng | 1 phút 55 giây |
| Bom nổ sau khi đặt | 40 giây |
| Thời gian đặt bom | 3 giây (giữ phím) |
| Thời gian gỡ bom | 10 giây, còn 5 giây nếu có bộ gỡ bom |
| Thắng trận | Đội nào thắng 7 vòng trước |
| Đổi phe | Sau vòng 6; hòa 6–6 thì vòng 13 quyết định |

**Điều kiện thắng một vòng:**

| Phe | Thắng khi |
| --- | --- |
| Tấn công | Hạ hết 5 đối thủ, hoặc bom nổ |
| Phòng thủ | Hạ hết 5 đối thủ trước khi bom được đặt, gỡ bom thành công, hoặc hết giờ mà bom chưa đặt |

Bom chỉ có 1 quả, do một thành viên phe Tấn công mang. Người mang chết thì bom rơi tại chỗ, đồng đội nhặt lại được. Bạn có thể chọn phe ở đầu trận hoặc để ngẫu nhiên.

## 3. Điều khiển và cảm giác bắn

| Phím | Chức năng |
| --- | --- |
| W A S D | Di chuyển |
| Chuột | Ngắm (khóa con trỏ vào màn hình) |
| Chuột trái / phải | Bắn / ngắm ống ngắm (với súng có ống) |
| Space | Nhảy |
| Ctrl | Ngồi (chính xác hơn, khó bị trúng hơn) |
| Shift | Đi chậm, không phát tiếng bước chân |
| R | Nạp đạn |
| E | Đặt bom / gỡ bom / nhặt đồ (giữ phím) |
| 1 2 3 4 5 | Súng chính, súng lục, dao, lựu đạn, bom |
| Q | Đổi nhanh về vũ khí vừa cầm |
| G | Vứt vũ khí xuống (để đưa súng cho đồng đội) |
| B | Mở menu mua đồ |
| Tab | Bảng điểm |

**Cảm giác bắn — các quy tắc chính:**

- **Độ chính xác phụ thuộc chuyển động:** đứng yên bắn chuẩn nhất, ngồi còn chuẩn hơn, vừa chạy vừa bắn thì đạn tản rộng.
- **Giật súng theo mẫu cố định:** mỗi súng có một đường giật riêng. Người chơi luyện được, và AI khó cũng ghìm được.
- **Sát thương theo vùng trúng:** đầu x4, thân x1, chân x0,75. Mũ giáp giảm sát thương vào đầu.
- **Xuyên vật thể mỏng:** cửa gỗ, thùng mỏng cho đạn xuyên qua với sát thương giảm.
- **Phản hồi rõ ràng:** dấu X khi trúng, âm thanh riêng khi trúng đầu, chỉ báo hướng khi bị bắn.

## 4. Vũ khí, kinh tế và mua đồ

Mỗi phe có súng lục mặc định và súng trường riêng, còn lại dùng chung. Bản đầu có 8 khẩu súng, 4 loại lựu đạn và giáp. Tốc độ chạy phụ thuộc súng đang cầm: cầm dao nhanh nhất, cầm súng bắn tỉa chậm nhất. Tên súng là tên tự đặt.

| Vũ khí | Loại / Phe | Giá | Đặc điểm |
| --- | --- | --- | --- |
| Ong Vò Vẽ | Súng lục mặc định · Tấn công | Miễn phí | 20 viên, bắn nhanh, có chế độ bắn loạt 3 viên |
| Sơn Ca | Súng lục mặc định · Phòng thủ | Miễn phí | 12 viên, chính xác hơn, có ống giảm thanh |
| Hổ Mang | Súng lục nặng · Cả hai | 700 | 7 viên, 1 phát vào đầu là hạ kể cả có mũ |
| Chim Sẻ | Tiểu liên · Cả hai | 1.250 | Bắn nhanh, chạy nhanh; thưởng hạ địch 600 |
| Búa Tạ | Súng săn · Cả hai | 1.100 | Mạnh ở cự ly gần; thưởng hạ địch 900 |
| Đại Bàng | Súng trường · Tấn công | 2.700 | 30 viên, giật mạnh, 1 phát vào đầu là hạ kể cả có mũ |
| Kim Ưng | Súng trường · Phòng thủ | 3.100 | 30 viên, giật nhẹ, chính xác; cần 2 phát vào đầu nếu đối thủ có mũ |
| Diều Hâu | Bắn tỉa · Cả hai | 4.750 | 1 phát vào thân là hạ, chạy chậm; thưởng hạ địch chỉ 100 |
| Lựu nổ | Lựu đạn · Cả hai | 300 | Sát thương vùng |
| Lựu khói | Lựu đạn · Cả hai | 300 | Che tầm nhìn khoảng 18 giây |
| Lựu chớp | Lựu đạn · Cả hai | 200 | Làm lóa mắt người nhìn vào |
| Lựu cháy | Lựu đạn · Cả hai | 400 (Tấn công) / 600 (Phòng thủ) | Tạo vùng lửa chặn lối đi khoảng 7 giây |
| Giáp thân / Giáp + mũ | Giáp · Cả hai | 650 / 1.000 | Giảm sát thương; mũ chặn phát vào đầu của súng lục thường |
| Bộ gỡ bom | Dụng cụ · Phòng thủ | 400 | Gỡ bom trong 5 giây thay vì 10 |

**Kinh tế giữa các vòng:**

- Bắt đầu trận: 800. Tối đa giữ được: 16.000.
- Thắng vòng: +3.250 (hạ hết địch hoặc hết giờ), +3.500 (bom nổ hoặc gỡ bom thành công).
- Thua vòng: +1.400, mỗi vòng thua liên tiếp cộng thêm 500 (tối đa 3.400).
- Phe Tấn công thua nhưng đã đặt được bom: cả đội +800.
- Hạ 1 địch: +300 mặc định; tiểu liên +600; súng săn +900; bắn tỉa +100; dao +1.500.
- Đặt bom hoặc gỡ bom: +300 cho người làm.
- Còn sống hết vòng thì giữ nguyên súng; người chết làm rơi súng, ai cũng nhặt được.

Cơ chế này tạo ra các vòng "tiết kiệm" và "mua hết", là chỗ người chơi phải suy nghĩ chiến thuật cùng đồng đội AI.

## 5. Bản đồ: Phố Chợ

Bản đầu có 1 bản đồ tên **Phố Chợ**, bố cục 3 đường kinh điển: đường trái dẫn tới khu A, đường phải dẫn tới khu B, ở giữa là vùng tranh chấp nối sang cả hai bên.

```
                 +-----------------------+
        +--------|  Xuất phát Phòng thủ  |--------+
        |        +-----------------------+        |
        |                    |                    |
+------------------+         |         +------------------+
| KHU BOM A · CHỢ  |         |         | KHU BOM B · NGÃ TƯ|
| Sạp hàng, mái che|---+     |     +---| Đường rộng, nhìn  |
| đánh gần         |   |     |     |   | xa, sân thượng    |
+------------------+   |     |     |   +------------------+
        |              |+-----------+|           |
+--------------+       +| Giữa bản đồ|+   +--------------+
| Đường lớn    |        | Vườn hoa,  |    | Hẻm nhỏ      |
| Hai làn, dài |        | đường xoay |    | Ngắn, quanh  |
| lộ thiên     |        +-----------+    | co, cửa gỗ   |
+--------------+              |          +--------------+
        |        +-----------------------+        |
        +--------|  Xuất phát Tấn công   |--------+
                 +-----------------------+
```

Phe Tấn công phải chọn đường, phe Phòng thủ tới khu bom nhanh hơn nhưng phải chia người cho cả hai khu. Ai giữ được vùng giữa thì xoay quân sang A hoặc B nhanh nhất.

**Mục tiêu thiết kế:**

- Kích thước khoảng 120 × 120 m, chạy từ đầu này sang đầu kia mất khoảng 30 giây.
- Phe Tấn công tới mỗi khu bom mất 20–25 giây; phe Phòng thủ chỉ mất 8–10 giây.
- Mỗi khu bom có ít nhất 3 lối vào và nhiều vật chắn để đánh nhau theo góc.
- Hai khu có tính cách khác nhau: A đánh gần, B đánh xa.

## 6. AI đồng đội và đối thủ

Mỗi bot chạy 2 tầng: **tầng đội** quyết định kế hoạch vòng, **tầng cá nhân** quyết định từng hành động.

**Tầng đội — kế hoạch mỗi vòng:**

- Phe Tấn công chọn 1 trong 3 kế hoạch: dồn vào A, dồn vào B, hoặc giả vờ đánh một bên rồi chuyển sang bên kia. Khu nào vòng trước thành công thì hay được chọn lại.
- Phe Phòng thủ chia người: 2 giữ A, 2 giữ B, 1 ở giữa sẵn sàng tiếp viện.
- AI mua đồ theo tiền của cả đội: nếu đa số không đủ tiền mua súng trường thì cả đội cùng tiết kiệm.

**Vai trò của từng bot:** mở đường, bắn tỉa, yểm trợ (ném khói, chớp), đánh lén (đi đường vòng), linh hoạt.

**Tầng cá nhân — cách bot nhìn, nghe và bắn:**

- **Nhìn:** tầm nhìn hình nón khoảng 100°, kiểm tra tường chắn bằng tia dò (raycast). Không nhìn xuyên tường, không thấy qua khói.
- **Nghe:** tiếng súng, tiếng bước chạy trong bán kính nhất định khiến bot quay về hướng đó.
- **Nhớ:** nhớ vị trí cuối cùng thấy địch và chia sẻ cho cả đội.
- **Tìm đường:** lưới đường đi (navmesh) + tìm đường ngắn nhất, có điểm nấp đánh dấu sẵn.
- **Trạng thái:** Di chuyển theo kế hoạch → Phát hiện địch → Giao tranh → Mất dấu thì đi tìm → quay lại kế hoạch. Máu thấp thì rút về nấp. Bom đã đặt thì chuyển sang bảo vệ bom hoặc đi gỡ bom.

**Độ khó** (chọn trước trận, áp dụng cho cả 2 đội AI):

| Độ khó | Thời gian phản xạ | Độ chính xác | Ghìm giật súng | Dùng lựu đạn |
| --- | --- | --- | --- | --- |
| Dễ | 600–800 ms | Thấp, hay bắn vào thân | Không | Hiếm khi |
| Thường | 350–500 ms | Trung bình, đôi khi trúng đầu | Một phần | Có, chưa khéo |
| Khó | 200–300 ms | Cao, ưu tiên ngắm đầu | Tốt | Khói và chớp đúng chỗ |

**Đồng đội AI tự chơi hoàn toàn:** bạn không cần ra lệnh. Tầng đội coi bạn như một thành viên: nếu 15 giây đầu vòng bạn đi về hướng khu A, kế hoạch của đội sẽ ưu tiên đánh A và 1–2 đồng đội gần nhất đi theo yểm trợ.

**Chơi như người thật — tất cả 9 bot tự quyết định, không nhận lệnh từ ai:**

| Hành vi | Bot làm gì |
| --- | --- |
| Ngắm không hoàn hảo | Kéo tâm về phía địch rồi hơi lố hoặc hụt và chỉnh lại, như tay người thật; càng xa càng dễ trượt |
| Phản xạ dao động | Mỗi lần thấy địch, thời gian phản xạ khác nhau một chút; bị lóa, đang chạy hoặc bị bắn từ sau lưng thì chậm hơn |
| Đặt tâm đúng tầm | Khi di chuyển luôn giữ tâm ở ngang tầm đầu và chĩa sẵn vào góc khuất sắp đi qua |
| Ló góc (peek) | Ló ra góc từng chút để kiểm tra, hoặc ló nhanh rồi rút lại để dụ địch bắn |
| Dừng rồi mới bắn | Đang chạy gặp địch thì khựng lại để bắn chuẩn; bot dễ thỉnh thoảng quên và vừa chạy vừa bắn |
| Bắn từng loạt | Xa thì bắn từng phát hoặc loạt ngắn, gần thì xả đạn và ghìm giật |
| Nạp đạn đúng lúc | Rút vào chỗ nấp rồi mới nạp; hết đạn giữa trận thì đổi sang súng lục |
| Nghe bước chân | Nghe tiếng chạy thì quay về hướng đó, có khi đứng chờ sẵn ở góc |
| Không nhìn xuyên tường | Chỉ biết những gì mình thấy, nghe hoặc đồng đội vừa thấy; không bao giờ biết vị trí địch một cách vô lý |
| Đổi mạng (trade) | Đồng đội vừa bị hạ thì lao ra bắn trả kẻ vừa hạ |
| Biết lượng sức | Còn 1 chọi 3, ít thời gian, thì trốn để giữ súng cho vòng sau; đang hơn người thì dồn lên |
| Nhặt đồ | Nhặt súng tốt hơn của địch hoặc đồng đội vừa ngã, nhặt bom nếu người mang chết |
| Xoay quân theo tin | Phòng thủ nghe tiếng súng ở khu kia thì 1–2 người chạy sang hỗ trợ |
| Đặt và gỡ bom có tính toán | Đặt bom ở góc khó gỡ rồi đứng canh; giả vờ gỡ bom để dụ địch ló ra |

**Tính cách riêng cho từng bot:** mỗi bot có tên và 3 chỉ số ngẫu nhiên nhẹ: **liều lĩnh** (hay xông lên hay chờ), **kiên nhẫn** (đứng canh góc bao lâu), **tay ngắm** (độ chuẩn trong khung độ khó). Nhờ vậy hai bot cùng độ khó vẫn chơi khác nhau, và mỗi trận một khác.

## 7. Đồ họa

Hướng **low-poly đô thị Việt Nam**: khối đơn giản, mặt phẳng tô màu, ánh nắng chiều vàng ấm. Nguyên tắc số 1 là **nhìn ra địch ngay**: bối cảnh màu trầm, nhân vật màu đội rực.

| Nhóm | Màu | Dùng cho |
| --- | --- | --- |
| Bối cảnh | Vàng đất, kem, xám xi măng, xanh rêu nhạt | Tường nhà, mặt đường, mái tôn |
| Điểm nhấn bối cảnh | Đỏ ghế nhựa, xanh lá biển hiệu, vàng đèn đường | Đạo cụ nhỏ |
| Đội Xanh | Xanh dương đậm, bão hòa cao | Áo, mũ, viền giáp |
| Đội Cam | Cam đậm, bão hòa cao | Áo, mũ, viền giáp |
| Giao diện | Trắng, đen mờ, đỏ khi cảnh báo | HUD, menu |

**Bối cảnh khu phố:** nhà ống 2–4 tầng, ban công sắt, mái tôn, cửa cuốn; dây điện chằng chịt, biển hiệu chữ Việt tự đặt tên; xe máy đỗ hàng dọc, quán cóc ghế nhựa đỏ, xe đẩy, chậu cây, thùng xốp. Vật chắn đạn trông chắc (tường gạch, xe tải), vật xuyên đạn trông mỏng (cửa gỗ, thùng xốp, tôn).

**Nhân vật** (2.000–4.000 tam giác): 1 dáng người chung, đội Xanh đội mũ lưỡi trai, đội Cam đội mũ bảo hiểm; giáp và mũ hiện trên người. Hoạt ảnh: đứng, đi, chạy, ngồi, nhảy, bắn, nạp đạn, ném lựu, đặt/gỡ bom, ngã khi chết.

**Vũ khí góc nhìn thứ nhất:** tay + súng ở góc dưới phải, chi tiết hơn bối cảnh. Hoạt ảnh: rút súng, bắn, nạp đạn, ngắm ống, chạy.

**Hiệu ứng (VFX):** lửa đầu nòng; vết đạn theo vật liệu (bụi gạch, mảnh gỗ, tia lửa kim loại); hạt trúng người theo màu đội (tắt được); lựu khói, lựu chớp, vùng lửa; bom nhấp nháy và vụ nổ có rung màn hình.

**Ánh sáng và hậu kỳ:** 1 nguồn nắng có đổ bóng + lightmap nướng sẵn; chỉnh tông màu, bloom nhẹ cho đèn biển hiệu.

**Giới hạn hiệu năng (60 khung hình/giây):** dưới 150.000 tam giác trên màn hình, dưới 300 draw call; texture gom atlas 2048 px; đạo cụ lặp lại dùng instancing; 3 mức chất lượng Thấp / Trung bình / Cao.

**Nguồn tài sản:** tự dựng bằng Blender cho phần mang chất Việt Nam; đạo cụ chung lấy từ kho CC0 (Kenney, Quaternius, Poly Haven) rồi chỉnh màu cho đồng bộ.

| Giai đoạn | Đồ họa cần có |
| --- | --- |
| 1 | Bản đồ khối xám, 1 súng đơn giản trên tay, tâm ngắm |
| 2 | Nhân vật low-poly 2 màu đội với hoạt ảnh cơ bản, lửa đầu nòng, vết đạn |
| 3 | Đủ 8 súng, 4 lựu, quả bom, bản đồ có hình dạng khu phố thật |
| 5 | Hoàn thiện chi tiết đô thị Việt Nam, ánh sáng nướng sẵn, toàn bộ VFX, menu |

## 8. Giao diện HUD và âm thanh

- **Giữa:** tâm ngắm co giãn theo độ chính xác.
- **Trên cùng:** tỉ số vòng, đồng hồ, 10 ô chân dung (sáng = còn sống). Bom đã đặt thì đồng hồ đổi thành biểu tượng bom nhấp nháy.
- **Góc trên trái:** radar hiện đồng đội và địch vừa bị phát hiện.
- **Góc trên phải:** thông báo hạ gục.
- **Dưới trái:** máu và giáp. **Dưới phải:** đạn, tiền.
- **Menu mua đồ:** lưới theo nhóm súng, món không đủ tiền mờ đi, có nút "mua lại như vòng trước".
- **Ngoài trận:** màn hình chính (chọn phe, độ khó, độ nhạy chuột, âm lượng), bảng thống kê cuối trận.

**Âm thanh:** âm thanh 3D có hướng (Web Audio API); mỗi súng một tiếng riêng; tiếng bíp bom nhanh dần; giọng báo "Bom đã đặt", "Bom đã gỡ", "Đội Xanh thắng"; âm thanh tự làm hoặc từ kho CC0.

## 9. Công nghệ áp dụng

Toàn bộ game chạy phía trình duyệt, không cần server, mục tiêu 60 khung hình/giây trên laptop phổ thông.

| Nhóm | Công nghệ | Dùng để làm gì |
| --- | --- | --- |
| Nền tảng code | TypeScript | Ngôn ngữ chính |
| | Vite | Chạy thử tự tải lại, đóng gói bản phát hành |
| Đồ họa 3D | Three.js (WebGL 2) | Vẽ cảnh 3D, nhân vật, súng, ánh sáng, bóng đổ |
| | postprocessing | Hậu kỳ nhẹ: tông màu, bloom |
| | InstancedMesh (Three.js) | Vẽ hàng trăm đạo cụ lặp lại bằng 1 lệnh vẽ |
| Tài sản 3D | glTF 2.0 + nén Draco / meshopt | Mô hình cho web, file nhỏ |
| | Texture KTX2 (Basis Universal) | Texture nén, tốn ít bộ nhớ |
| | gltf-transform | Tối ưu file mô hình tự động |
| Va chạm và đạn | three-mesh-bvh | Kiểm tra đạn trúng, va chạm, tầm nhìn bot |
| | Va chạm hình viên nhộng tự viết | Di chuyển nhân vật, không cần engine vật lý nặng |
| AI | Máy trạng thái (FSM) tự viết | Hành vi bot |
| | recast-navigation-js | Tạo navmesh và tìm đường cho bot |
| | Yuka (phương án thay thế) | Thư viện AI game có sẵn nếu muốn làm nhanh |
| Điều khiển | Pointer Lock API | Khóa chuột để ngắm kiểu FPS |
| Âm thanh | Web Audio API (HRTF) | Âm thanh 3D có hướng |
| Giao diện | HTML / CSS đặt chồng lên canvas | HUD, menu, bảng điểm |
| Lưu trữ | localStorage | Lưu cài đặt |
| Công cụ nội dung | Blender | Mô hình, hoạt ảnh, lightmap |
| | Audacity | Chỉnh âm thanh |
| Kiểm tra và tinh chỉnh | stats.js + lil-gui | Đo FPS, chỉnh thông số khi đang chơi |
| | Vitest | Kiểm thử luật vòng, kinh tế, sát thương |
| | Playwright | Chạy thử game tự động trên trình duyệt |
| Quản lý và phát hành | Git + GitHub | Lưu lịch sử code |
| | GitHub Pages / Netlify / Cloudflare Pages | Đưa game lên web miễn phí |
| Chơi mạng (để sau) | WebSocket + Node.js (ví dụ Colyseus) | Server khi thay bot bằng người thật |

**Cấu trúc code:**

1. **Vòng lặp game:** logic 60 lần/giây, vẽ theo tốc độ màn hình.
2. **Quản lý trận đấu:** vòng, đồng hồ, tỉ số, kinh tế, đổi phe.
3. **Nhân vật:** dùng chung cho người chơi và bot, chỉ khác nguồn điều khiển.
4. **Vũ khí:** bảng thông số dạng dữ liệu để cân bằng không cần sửa code.
5. **AI:** tầng đội 2 lần/giây, tầng cá nhân 10 lần/giây, ngắm bắn mỗi khung hình.
6. **Bản đồ:** hình khối, vùng mua đồ, khu bom, navmesh, điểm nấp.
7. **Giao diện và âm thanh.**

## 10. Lộ trình phát triển

1. **Nền móng bắn súng:** bản đồ khối, di chuyển góc nhìn thứ nhất, 1 súng trường, bắn bia. *Kiểm tra:* có "sướng tay" không.
2. **Bot cơ bản:** bot đi theo đường, nhìn thấy và bắn lại, 5v5 hạ hết là thắng. *Kiểm tra:* đấu bot có vui không.
3. **Luật đặt bom đầy đủ:** 2 khu bom, vòng, đồng hồ, kinh tế, mua đồ, đủ 8 súng và 4 lựu đạn. *Kiểm tra:* chơi trọn 1 trận.
4. **AI chiến thuật:** kế hoạch đội, vai trò, ném lựu, 3 mức độ khó, bot chơi như người thật, phối hợp theo hướng đi của người chơi. *Kiểm tra:* bot có phối hợp như một đội không.
5. **Hoàn thiện:** đồ họa, âm thanh, hiệu ứng, menu, cài đặt, cân bằng, tối ưu, xuất bản lên web.

**Để sau:** chơi mạng, thêm bản đồ, chế độ đấu tử thần, điện thoại, tài khoản / xếp hạng.

## 11. Các quyết định đã duyệt

| # | Câu hỏi | Quyết định |
| --- | --- | --- |
| 1 | Chế độ chơi chính | Đặt bom / gỡ bom |
| 2 | Độ dài trận | Thắng 7 vòng |
| 3 | Số bản đồ bản đầu | 1 bản đồ, làm kỹ |
| 4 | Hồi sinh | Không, chết là chờ vòng sau |
| 5 | Phong cách hình ảnh | Low-poly, màu đội rõ ràng |
| 6 | Bối cảnh | Đô thị Việt Nam |
| 7 | Ra lệnh cho đồng đội AI | Không, AI tự chơi hoàn toàn |
| 8 | Bản chơi thử đầu tiên | Giai đoạn 1 + 2: bắn súng và đấu bot cơ bản |
| 9 | Lối chơi tham chiếu | Tương tự CS:GO |
