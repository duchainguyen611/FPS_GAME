# Kiểm tra cuối 2026-12-24: hoạt ảnh cũ + tay 5 ngón mới (chỉ đọc src/)

Bản mới: cây làm việc hiện tại. Bản gốc: worktree 80c4bbe (`.../scratchpad/base`). Luyện tập Huế, chất lượng low, Edge d3d11.

## 1. Độ mượt ở 3 lúc chuyển (fp-jerk.mjs, VERBOSE, cửa sổ ±150 ms quanh rút xong / bắt đầu nạp / nạp xong ±200 ms)
Lệnh: `SIDE=attack|defend VERBOSE=1 node production/qa/tools/fp-jerk.mjs <24 súng>` (cwd mới và cwd gốc). Script phân tích: scratchpad/trjerk.mjs.
knife không đo được: script gọi `w.mag` khi nạp và văng lỗi `Cannot read properties of undefined (reading 'mag')` (dao không nạp đạn).

| Súng | Phe | Lúc chuyển | Mới (bước dời tối đa, cm) | Gốc | Kết quả |
|---|---|---|---|---|---|
| g3sg1 | defend | nạp xong | L 13.74 | 0 | LỖI: tay trái bật |
| aug | defend | nạp xong | L 10.08 | 0 | LỖI |
| m4a4 | defend | nạp xong | L 7.78 | 0 | LỖI |
| m4a1s | defend | nạp xong | L 6.94 | 0 | LỖI |
| scar20 | defend | nạp xong | L 6.62 | 0 | LỖI |
| ak47 | defend | nạp xong | L 6.09 (1 khung, t=3751 ms) | 0 | LỖI |
| r8, mp5sd, dual_berettas, galil, mp9, mp7, sg553, mac10, ump45 | defend | nạp xong | L 4.4–5.6 | 0 | LỖI |
| glock18, usp_s, p2000, p250, cz75, five_seven, deagle | defend | nạp xong | L 2.0–2.4 | 0 | LỖI (nhẹ) |
| dual_berettas, tec9 | defend | bắt đầu nạp | L 2.2–2.3 | 0 | LỖI (nhẹ) |
| five_seven | attack | bắt đầu nạp | L 3.95 | 1.43 | LỖI (nhẹ) |
| pistol defend (glock, usp, p2000, p250, cz75, deagle, r8, five_seven) | defend | bắt đầu nạp | L ~1.6 | 0 | dưới 2 cm, gia tốc cao hơn gốc |
| xm1014 | defend | bắt đầu nạp | L 1.9 (a 2.94) | 0 | cần xem lại |
| Mọi súng | attack | rút xong | G/R ≤1.35 | gốc 0–4.8 | ĐẠT (mp9/mp7/r8 mượt hơn gốc) |
| Mọi súng | attack | nạp xong | ≤1 | 0 | ĐẠT |

Kết luận: phe attack đạt. Phe defend: Hand_L nhảy trong 1 khung đúng lúc nạp xong ở cả 24 súng (2–14 cm). Khả năng cao là lúc nhả khớp tay trái khi hết clip nạp cũ về tư thế cầm mới bị bỏ qua blend 0.12 s, hoặc phe defend dùng một bộ tay khác. Gốc không có lỗi này.

## 2. Ảnh lúc chuyển, so gốc (hàng trên) với mới (hàng dưới)
Lệnh: `SIDE=… OUT=production/qa/evidence/new-refs/{new,base} node production/qa/tools/base-refs-shots.mjs ak47,glock18,awp,mp5sd,xm1014,knife`
Ảnh ghép: `production/qa/evidence/new-refs/<súng>_<phe>_{drawend,reload}_pair.png` (20 ảnh). Không có ảnh knife (cùng lỗi `mag`, script dừng trước khi chụp dao).

| Súng | Chuyển động khớp gốc | Tay 5 ngón lúc nghỉ | Bật tay thấy trong ảnh |
|---|---|---|---|
| ak47 | Có (cả 2 phe) | Có | Không thấy ở các khung 80/90/100 %; theo số đo có bật ở defend |
| glock18 | Có | Có | Không thấy |
| xm1014 | Có (nạp từng viên) | Có | Không thấy |
| mp5sd | Có | Có | Không thấy |
| awp | Đã chụp (thuộc nhóm đang sửa nên chưa xem kỹ) | – | – |
| knife | Chưa chụp được | – | – |
Lưu ý: ảnh attack của bản mới có nền khác với bản gốc (chỗ xuất phát khác nhau), còn súng và tay vẫn so được.

## 3. Cỡ súng lúc nghỉ (fp-rest-size.mjs: chiếu đỉnh lưới Weapon_ qua vmCamera, khung 1280x720)
| Súng | Gốc w×h px (khoảng cách m) | Mới | Tỉ lệ |
|---|---|---|---|
| mp5sd | 382×462 (0.562) | 398×481 (0.562) | +4 % |
| mp7 | 520×598 (0.503) | 539×623 (0.503) | +4 % |
| ump45 | 1426×1480 (0.481) | 1484×1540 (0.481) | +4 % (phần lớn nằm ngoài màn hình) |
| ak47 | bbox hỏng (có đỉnh ở sau camera); khoảng cách 0.572 | 0.571 | – |
Hai phe ra số giống nhau. MP5-SD KHÔNG nhỏ hơn hay xa hơn: khoảng cách không đổi, cỡ trên màn hình lớn hơn 4 % giống mọi súng. Ảnh: `production/qa/evidence/new-refs/rest/mp5sd_{attack,defend}_rest_pair.png`.
