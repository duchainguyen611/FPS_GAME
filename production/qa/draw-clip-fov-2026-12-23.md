# Đo rút súng: tay đè súng (phe phòng thủ) + FOV cao — 2026-12-23

## 1. Tay đè súng khi rút, phe phòng thủ (police), 34 súng
Lệnh: `SIDE=defend TAG=draw-def node production/qa/tools/fp-clip-check.mjs <34 súng> draw` (1 lô, exit 0).

31/34 súng: 0 khung đè. Có đè:

| Súng | Khung đè/tổng | Đỉnh (điểm dò) | Thời điểm | Chi tiết |
|---|---|---|---|---|
| ump45 | 1/47 | 65 | t=97 ms | tay trái (palm, f10–f12, f20, f21) trong ump45_body |
| famas | 1/33 | 21 | t=135 ms | |
| g3sg1 | 1/41 | 4 | t=577 ms | |

Còn lại (0/N): ak47 0/28, aug 0/57, awp 0/54, bizon 0/54, cz75 0/64, deagle 0/52, dual_berettas 0/19, five_seven 0/69, galil 0/28, glock18 0/60, m249 0/44, m4a1s 0/46, m4a4 0/47, mac10 0/45, mag7 0/62, mp5sd 0/36, mp7 0/51, mp9 0/62, negev 0/49, nova 0/70, p2000 0/74, p250 0/72, p90 0/74, r8 0/57, sawedoff 0/71, scar20 0/55, sg553 0/43, ssg08 0/53, tec9 0/55, usp_s 0/61, xm1014 0/39.
Ảnh khung tệ nhất: `production/qa/evidence/fp-clip-check/draw-def/police/{ump45,famas,g3sg1}_draw.png`.

## 2. FOV cao khi rút
- Thanh FOV: `play/index.html` min 65, max 100 (mặc định 74, `src/game/game.ts:110`).
- Tay súng vẽ bằng `vmCamera` riêng, FOV cố định `VM_FOV = 60` (`game.ts:70`, 4542–4543), `VM_FOV_BY` rỗng → FOV cài đặt **không** đổi kích thước/vị trí tay súng; chỉ đổi cảnh nền.
- Script mới: `production/qa/tools/fp-draw-shots-fov.mjs` (như fp-draw-shots.mjs, thêm env FOV).
  Lệnh: `FOV=100|90 SIDE=attack OUT=production/qa/evidence/draw-fov/fov<F> FR=0.25,0.4,0.55 MODES=sau node production/qa/tools/fp-draw-shots-fov.mjs ak47,usp_s,deagle,sg553,awp,negev`
- Ảnh: 18 ảnh mỗi FOV + bảng ghép `production/qa/evidence/draw-fov/sheet_fov100.jpg`, `sheet_fov90.jpg` (hàng: AK, USP-S, Deagle, SG553, AWP, Negev; cột 25/40/55%).

Quan sát (mắt, không đo):
- Không thấy nòng/súng bị cắt bởi mặt phẳng gần camera ở cả 2 FOV.
- AK 40–55%: cẳng tay + súng che trọn vùng giữa trên, đè tâm ngắm, khối tay bị cắt phẳng mép trái màn hình (tràn mép) — cần xem lại về bố cục, không phải lỗi FOV.
- SG553 25–40%: tay trái che tâm ngắm, tràn mép trái.
- USP-S/Deagle: súng dựng đứng qua giữa màn hình ở 40–55% (Deagle 55% FOV90 bị lóa cam do nắng), không tràn mép.
- AWP: ống ngắm sát mép phải dưới, không cắt.
- Negev 25%: chưa vào khung hình (tay súng nằm ngoài màn hình), 40–55% chỉ ló nòng ở đáy — hợp lý cho súng nặng.
- Kết luận: FOV 65–100 không gây xuyên camera khi rút vì viewmodel FOV cố định.
