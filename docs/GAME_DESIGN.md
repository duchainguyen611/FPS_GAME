# Điểm Nóng — Thiết kế game (tóm tắt chuẩn cho agent)

Nguồn gốc đầy đủ: [Thiet-ke-game-FPS-5v5.md](../Thiet-ke-game-FPS-5v5.md) (tài liệu gốc, không sửa) và [README.md](../README.md).
File này tóm tắt phần **cốt lõi không được tự ý thay đổi** và các trụ cột để agent đối chiếu. Mâu thuẫn giữa file này và mã nguồn thì mã nguồn là thực tế, file gốc là ý định. Báo lead-agent để thống nhất.

Cập nhật: 2026-12-18

## 1. Tóm tắt
FPS chiến thuật 5v5 theo vòng trên trình duyệt. Chế độ chính: **Đặt lõi / Gỡ lõi** (người dùng 2026-12-30: chữ hiện ra là "Lõi Nóng", "lõi", "core"; mã nguồn vẫn dùng `bom`, `bomb`). Bối cảnh: phố phường Việt Nam.
Chơi một mình với bot (Dễ, Thường, Khó) hoặc chơi online với bạn bè qua mã phòng.

## 2. Trụ cột thiết kế
1. **Bắn chuẩn là kỹ năng.** Đứng yên/ngồi chuẩn hơn chạy, mẫu giật cố định học được, đầu ×4.
2. **Chiến thuật đội quan trọng hơn phản xạ đơn lẻ.** Kinh tế, lựu đạn, thông tin (âm thanh, ping, bộ đàm).
3. **Bản sắc Việt Nam.** Map là phố thật được cách điệu, tên súng và câu báo bằng tiếng Việt.
4. **Chạy được trên máy phổ thông, ngay trong trình duyệt.** Không cài đặt, có mức đồ họa Thấp cho card tích hợp.

## 3. Luật cốt lõi (khóa — đổi phải có người dùng duyệt)
| Mục | Giá trị |
| --- | --- |
| Đội | 5 người mỗi bên, thiếu thì bot thay |
| Phe | Phe tấn công (cam) · Phe phòng thủ (xanh) |
| Thắng trận | Đội thắng 7 vòng trước; đổi phe sau vòng 6 |
| Mạng | 1 mạng mỗi vòng |
| Lõi Nóng | Đặt 3 s trong khu · nổ sau 40 s · gỡ 10 s (5 s có bộ gỡ) |
| Thắng vòng — Tấn công | Hạ hết đối thủ hoặc bom nổ |
| Thắng vòng — Phòng thủ | Hạ hết trước khi bom đặt, gỡ được bom, hoặc hết giờ chưa đặt |
| Kinh tế | Bắt đầu 800, trần 16.000; thắng 3.250/3.500; thua 1.400 + 500 mỗi vòng thua liên tiếp (tối đa 3.400); đặt/gỡ +300; thưởng hạ theo loại súng |
| Bắn đồng đội (tùy chọn) | Nửa sát thương, hạ đồng đội −300 |

Mã thực thi: `src/game/match.ts`, `src/game/economy.ts`, `src/game/damage.ts`, `src/game/weapons.ts`.

## 4. Nội dung
- **Vũ khí:** 36 loại (súng trường, tiểu liên, súng săn, súng máy, bắn tỉa, súng lục, dao, bom), tên tiếng Việt. 4 loại lựu: nổ, khói, chớp, cháy. Giáp, mũ, bộ gỡ.
- **Bản đồ** (tên trong game là hư cấu): Cung Đình (2 khu), Ngõ Nhỏ (2 khu, khu B quanh hồ), Thành Phố (3 khu, lớn nhất), Phố Biển (khu A quanh tháp gạch, khu B trong chợ, Cầu Kỳ Lân ở giữa, hai đầu phố nhìn ra bãi biển).
- **Nhân vật:** 5 cảnh sát, 5 khủng bố, mô hình GLB dùng chung bộ 75 hoạt ảnh (`tp_animations.glb`).
- **Bot:** vai trò theo tính cách, não đội, nghe/nhìn/nhớ có sai số, tự học bằng Thompson sampling. Chi tiết: `docs/AI_BOT_SPEC.md`, `docs/AI_CURRENT_STATE.md`, `docs/AI_DECISIONS.md`.

## 5. Bản sắc Việt Nam — danh sách giữ
- Tên map, tên khu, callout tiếng Việt. Từ 2026-12-30 (người dùng chốt) công trình trong map là **hư cấu nhưng giữ chất địa phương**, không dựng lại hay nhắc tên công trình có thật: Cung Đình ngói đất nung, sen khảm, pháp lam; Ngõ Nhỏ tháp vôi vàng giữa hồ, cầu đỏ, tranh cá chép, phố ray cũ; Phố Biển kỳ lân men ngọc, đài cá chép, tháp gạch mái ngói, ghe, thúng chai, bãi dừa. Ngoài map chỉ có thiên nhiên.
- Cây trong và ngoài map vẽ kiểu mảng màu đơn giản, hợp nhà cửa trong map (không tả thực). Gốc cây nào cũng có ô đất hoặc bồn đất; thân, cành, lá không chạm tường. Đạn và dao để vết trên thân cây như trên gỗ, trúng tán lá thì chỉ có lá bay, không để vết.
- Trang phục cảnh sát và khủng bố đường phố Việt Nam.
- Tên súng tiếng Việt (Cọp Vằn, Gấu Ngựa, Diều Hâu, Chào Mào…), giọng báo và câu báo tiếng Việt.
- Không đưa vào nhân vật, bản đồ hay giao diện sao chép game khác.

## 6. Ngoài phạm vi hiện tại
Đấu tử thần đầy đủ, điện thoại, tài khoản, xếp hạng, máy chủ riêng (dedicated server).

## 7. Câu hỏi thiết kế còn mở (cần người dùng quyết)
- Clip Plant trong gói V4 dài 3,2 s nhưng luật đặt bom 3 s: giữ luật và cắt clip, hay đổi luật? (animation-agent / gameplay-agent)
- Mô hình súng trong `public/assets/weapons/` mang tên kiểu `ak47.glb`, `awp.glb`: cần xác nhận nguồn và giấy phép của mô hình trước khi phát hành rộng (xem `docs/ASSET_GUIDELINES.md` §6).
