# Soát tay góc nhìn thứ nhất — 2026-12-23 (qa-agent)

Bộ ảnh: `production/qa/evidence/fp-clip-check/all-guns/{thief,police}/` (mỗi khẩu: 8 pha nạp `napXX`, 3 pha rút `rutXX`, 3 pha khoe `khoeXX`), bảng ghép `sheet-{rifle,smg,pistol,shotgun,sniper,khac}.png`.
Lệnh: `[SIDE=defend] node production/qa/tools/fp-all-guns-shots.mjs` rồi `python production/qa/tools/fp-all-guns-sheet.py thief|police`.
Phe cướp: 34 súng + dao + lựu nổ + bom (37 mục). Phe cảnh sát: 34 súng + dao + lựu nổ (36 mục; cảnh sát không mang bom).
Ảnh chụp trước khi sửa fpHandRig (xem mục C). Số đo đè tay: `fp-clip-check.mjs`, đơn vị "điểm" = số góc/tâm khối tay nằm trong mesh súng.

## A. Sửa công cụ

- `fp-clip-check.mjs`: lúc nạp đặt `mag = 1`, `reserve ≥ băng`, `reloadEnd = 0` rồi mới `startReload` → súng nào cũng nạp, kể cả khi lượt trước chưa xoá `reloadEnd`.
- `fp-all-guns-shots.mjs`: cùng cách trên, cảnh báo `reload-fail` nếu vẫn không nạp được (lượt chạy: 0 cảnh báo); thêm dao / lựu / bom (rút + khoe); ảnh ra `fp-clip-check/all-guns/`.

## B. Danh sách lỗi (theo file)

| # | Súng | Lỗi | Mức | File |
|---|---|---|---|---|
| 1 | Mọi súng lục (Glock, USP-S, P2000, Deagle, R8, P250, Tec-9, CZ75, Five-SeveN) | Pha rút 60%: bàn tay trái to chiếm giữa màn hình khi kéo bệ trượt (tay quá gần camera). | S2 | fpDraw |
| 2 | Súng lục | Nạp 8–60%: súng dựng đứng, nòng chĩa lên trời; băng trong tay trái bị bàn tay che, khó thấy đổi băng. CS2 nghiêng súng ~30–45° để thấy ổ. | S3 | fpReloadPistolSmg |
| 3 | Súng lục (9/10 khẩu) | Đứng yên: gò ngón cái phải lún thân súng 6 điểm (Deagle 8), cả 2 phe. | S3 | fpHandRig (tư thế cầm) / fpGrips |
| 4 | AWP, SSG08, G3SG1, SCAR-20 | Nạp 8–60%: tay trái + băng ở dưới mép khung, người chơi không thấy thay băng. **AWP giữ nguyên theo quyết định người dùng.** | S3 | fpReloadHeavy |
| 5 | G3SG1, SCAR-20 | Nạp 82%: khối tay trái dựng đứng che ống ngắm. | S3 | fpReloadHeavy |
| 6 | AK-47 | Nạp 20–35%: băng cũ lơ lửng cạnh bàn tay, chưa rõ nằm trong lòng tay; 50% thì nằm trong tay. | S3 | fpReloadRifle (thời điểm) / fpHandRig swapMag |
| 7 | FAMAS | Báng trắng cháy sáng (đã biết, do vật liệu). | S4 | ngoài phạm vi (vật liệu) |
| 8 | FAMAS, AUG | Thay băng sát mép dưới màn hình. | S3 | fpReloadRifle |
| 9 | P90 | Băng rút dọc trục cắt qua tay phải (R13–22). Đã tắt nhịp đổi băng chung cho P90 (mục C); style cần tự làm động tác nhấc băng trên nóc. | S2 | fpReloadPistolSmg |
| 10 | Nova | Đứng yên ngón cái phải đè 13 điểm; kẹp đạn không có viên đạn. | S3 | fpHandRig / thiếu mô hình |
| 11 | Negev | Đứng yên 4 điểm; nạp đỉnh 15–17 điểm. | S3 | fpReloadHeavy |
| 12 | M249 | Nạp còn 12–14 điểm ở ≈0,86 s (trước: 84). | S3 | fpReloadHeavy |
| 13 | MAG-7 (cảnh sát) | Khung đầu nạp 44 điểm tay trái trong Pump (sót từ cú bơm trước). | S3 | fpReloadHeavy |
| 14 | MP5-SD (cướp) 46 điểm t=2718 ms, MAC-10 (cảnh sát) 80 điểm t=2466 ms, UMP-45 12 điểm t≈3,3 s | Một vài khung tay trái về chỗ cầm xuyên thân. | S3 | fpReloadPistolSmg (style đích tay trái pha cuối) |
| 15 | Lựu đạn, bom | Khoe súng (F) không có động tác: 3 pha giống hệt nhau. | S4 | fpBombHands / viewmodel |
| 16 | Bizon | Đo 0 ở mọi khung — chưa xác minh công cụ có bắt được mesh Bizon không. | — | cần xem lại (công cụ) |

## C. Đã sửa trong src/game/fpHandRig.ts

1. Tay trái chỉ chuyển sang tư thế nắm băng khi trọng số > 0,8 (`MAG_SWAP.open`, trước 0,3) — M4A1-S không mở tay sớm.
2. `magGrip`: hậu kiểm với chính băng — `unclip` ngón cái/ngón, lùi lòng tay theo pháp tuyến tới khi gò ngón cái ra khỏi băng (`RELOAD_MAG.thenarStep/thenarN`), rồi soát ngón lần nữa.
3. Pha reach (0–0,12) và back (0,72–0,9): tay đi vòng xuống dưới thân (`MAG_SWAP.arc` = 0,03 m) thay vì đường thẳng.
4. Hộp đạn to (`big`, theo RELOAD_MAG.maxW/maxD — M249, Negev) và băng nằm dọc nòng (|trục| > 0,7 — P90): bỏ nhịp đổi băng chung.
5. Từ 0,72: nếu style đã đặt đích tay trái (kéo bệ trượt / cần lên đạn) thì trả quyền cho style.

### Số đo nạp đạn trước / sau (đỉnh điểm, khung xuyên)

| Súng | Trước | Sau — cướp | Sau — cảnh sát |
|---|---|---|---|
| SG553 | 19 (27/75 khung, thenar+thumb) | 0 (0/68) | 0 (0/73) |
| FAMAS | 2 (cướp); báo 10–80 | 17 (2/71, t=60 ms) | 0 (0/77) |
| M4A1-S, AK, M4A4, Galil, AUG | 0 | 0 | 0 |
| M249 | 84 (báo) | 14 (7/71) | 12 (6/73) |
| AWP | 18 (báo) | 1 | 1 |
| SSG08 | 10 (báo) | 1 | 1 |
| MAG-7 | 12 + 38–39 (báo) | 0 | 44 (khung đầu, t=50 ms) |
| UMP-45 | L15 (báo) | 12 (10/65) | 12 (11/68) |
| MP9 / MAC-10 | L9 (báo) | 3 / 5 | 2 / 80 (1 khung) |
| Súng lục | L6–7 (báo) | 6–8 (chính là đè lúc đứng yên, khung 0) | 6–9 |

Số "trước" đánh dấu "(báo)" là do agent khác đo, không do qa-agent đo lại.
