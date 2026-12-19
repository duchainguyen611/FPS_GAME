# Báo cáo cân bằng map — `truoc`

Mô phỏng bot đấu bot, độ khó Thường, cả hai đội cùng trình độ, đổi phe sau 12 vòng. **100 trận, 2152 vòng** (5 hạt giống × 50 trận mỗi map). Mục tiêu: mỗi phe thắng 45–55%.

## Tổng quan

| Map | Trận | Vòng | Công thắng | Thủ thắng | Đội Xanh / Cam | Đặt bom | Đạt 45–55%? |
|---|---|---|---|---|---|---|---|
| Hà Nội | 100 | 2152 | 49.9% ± 2.1 | 50.1% | 51.1% / 48.9% | 39.8% | ✅ |

## Hà Nội

**Cách vòng kết thúc:** attack:elimination 943, defend:elimination 809, defend:defuse 186, attack:bomb 130, defend:time 84

| Chỉ số | Trung vị (khoảng 25–75%) | Số vòng có |
|---|---|---|
| Công tới khu A lần đầu | 32.6 s (27–49) | 851 |
| Công tới khu B lần đầu | 21.9 s (18–29) | 909 |
| Công tới Giữa lần đầu | 13.0 s (10–17) | 900 |
| Thủ tới Giữa lần đầu | 20.3 s (13–27) | 1859 |
| Chạm trán đầu tiên | 15.2 s (13–17) | 2152 |
| Thủ xoay về sau khi bom đặt | 19.8 s (10–25) | tới kịp 28.9% |
| · xoay về khu A | 22.9 s (15–26) | |
| · xoay về khu B | 9.1 s (6–15) | |

**Chạm trán đầu tiên ở đâu:** Cầu đỏ (444), Đảo giữa hồ (344), Gờ cao (269), Chợ Phố Cổ (267), Cây đa (255)

**Tỉ lệ thắng của Công theo tuyến đường** (tuyến của đa số bot Công):

| Tuyến | Công thắng | Số vòng |
|---|---|---|
| A qua Nhà xuyên | 51.6% | 692 |
| B qua Ngõ tàu | 50.4% | 599 |
| A qua Cửa B | 44.3% | 418 |
| B qua Cửa B | 53.1% | 403 |
| A qua Ngõ zíc zắc | 33.3% | 27 |

**Theo lối đánh của Công:**

| Lối đánh | Công thắng | Số vòng |
|---|---|---|
| B-fast | 61.3% | 271 |
| A-fake | 54.4% | 252 |
| A-slow | 51.3% | 234 |
| A-fast | 50.4% | 234 |
| A-default | 42.9% | 217 |
| A-split | 41.8% | 213 |
| B-split | 48.7% | 193 |
| B-slow | 47.3% | 182 |
| B-default | 57.2% | 180 |
| B-fake | 38.1% | 176 |

**Theo kiểu giữ của Thủ:**

| Kiểu giữ | Công thắng | Số vòng |
|---|---|---|
| balanced | 46.8% | 666 |
| stackB | 47.2% | 422 |
| stackA | 53.9% | 397 |
| passive | 50.9% | 340 |
| aggro | 53.5% | 327 |

**Đặt bom ở khu nào thì Công thắng bao nhiêu:** A 77.1% (691), B 83.0% (165)

**Chỗ Công chết nhiều nhất:** Cửa B (1469), Đảo giữa hồ (1131), Ngõ cửa nam (843), Nhà xuyên (827), Chợ Phố Cổ (781), Ngõ tàu (658)

**Chỗ Thủ chết nhiều nhất:** Chợ Phố Cổ (1151), Bờ hồ (1048), Ngõ cửa nam (971), Cửa B (849), Đảo giữa hồ (714), Cầu thang chợ (607)

**Khu giao tranh nhiều nhất** (phần trăm lượt trúng đạn): Cửa B 14.3%, Đảo giữa hồ 14.1%, Chợ Phố Cổ 13.0%, Ngõ cửa nam 10.2%, Bờ hồ 7.8%, Nhà xuyên 6.7%

**Chỗ đứng quá mạnh** (ô 4 m, ≥25 lượt hạ, hạ/(chết+1) ≥ 4.0):

| Phe | Gần | Toạ độ (x, z) | Hạ từ đây | Chết ở đây | Hạ/(chết+1) | Hạ mỗi vòng |
|---|---|---|---|---|---|---|
| Thủ | Đảo giữa hồ | (54.0, -6.0) | 47 | 9 | 4.7 | 0.02 |

**Góc bắn một chiều (ước tính)** — kẻ bắn đứng yên, nạn nhân không bắn trả và không nhìn về phía kẻ bắn, ≥20 lượt hạ, tỉ lệ ≥ 60.0%:

Không có ô nào vượt ngưỡng.

| Công chết | Thủ chết | Giao tranh (lượt trúng đạn) | Thủ bắn hạ từ đây | Công bắn hạ từ đây |
|---|---|---|---|---|
| ![Công chết](ha_noi_deaths_atk.png) | ![Thủ chết](ha_noi_deaths_def.png) | ![Giao tranh (lượt trúng đạn)](ha_noi_fights.png) | ![Thủ bắn hạ từ đây](ha_noi_kills_def.png) | ![Công bắn hạ từ đây](ha_noi_kills_atk.png) |
