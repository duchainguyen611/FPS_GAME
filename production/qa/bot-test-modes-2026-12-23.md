# Bot chơi thử các chế độ giải trí — 2026-12-23 (qa-agent)

Phạm vi: Vua súng (gungame), Tử chiến tự do (deathmatch), Phòng tập (practice) × 4 map hue, ha_noi, sai_gon, da_nang.
Trong `src/game` không có chế độ chơi đơn nào khác (đặt/gỡ bom nằm ngoài phạm vi; `startHosted` online dùng lại đúng các chế độ này).
Không sửa `src/`, không commit.

## Công cụ

- Script mới: `production/qa/tools/bot-modes-test.mjs <gungame|deathmatch|practice> [giây] [map,...]`
  - Chromium có cửa sổ (`--use-angle=d3d11`), Vite dev tắt HMR/watch (lần chạy đầu bị trang tự tải lại vì agent khác đang sửa src).
  - Bấm menu thật (`#gungame`/`#deathmatch` → `#dm-start`, `#practice` → `#practice-start`). Map Tử chiến/Vua súng chọn ngẫu nhiên nên script ép `Math.random` lúc bấm.
  - Ghi: pageerror, console.error, khung hình (p50/p95/p99/max, số khung > 33/50 ms), bot chết > 12 s không hồi sinh, ggEquip trả sai súng, đồng hồ trận đứng yên.
  - Pha ép phủ súng: gắn cả 34 súng (6 nhóm súng của Vua súng) cho 14 bot theo lô, gọi `tryFire` 2,5 s, gọi `startReload`, chờ 6 s.
  - Cuối mỗi trận: đặt `match.timeLeft = 3`, kiểm màn kết thúc hiện.
- Kết quả thô: `.scratch/qa/*.log`, `.scratch/qa/bot-modes-*.json`.
- Lệnh đã chạy (21:58–22:19), 2–3 trình duyệt chạy song song nên số khung hình bị kéo xuống:
  - `node production/qa/tools/bot-modes-test.mjs gungame 40` (bản script cũ, kiểm nạp đạn chưa đúng)
  - `node production/qa/tools/bot-modes-test.mjs gungame 40 sai_gon`
  - `node production/qa/tools/bot-modes-test.mjs gungame 40 hue,ha_noi,da_nang`
  - `node production/qa/tools/bot-modes-test.mjs deathmatch 30` / `deathmatch 25` / `deathmatch 25 da_nang`
  - `node production/qa/tools/bot-modes-test.mjs practice 25`

## Kết quả theo chế độ × map (map lấy từ `game.map.id` sau khi vào trận)

| Chế độ | Map | Tải (ms) | FPS | p50 | p95 | p99 | max | >50 ms | Mạng hạ | Cấp GG cao nhất | Lỗi trang | Hồi sinh treo | Hết giờ → màn kết thúc |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Vua súng | da_nang (script cũ) | 26868 | 33.7 | 16.8 | 37.6 | 158.3 | 9250 | 68 | 32 | 5 | 0 | 0 | có |
| Vua súng | hue (script cũ) | – | 30.7 | 16.7 | 50 | 237.6 | 9137 | 90 | 35 | 6 | 0 | 0 | có |
| Vua súng | ha_noi (script cũ) | – | 43.4 | 16.7 | 33.3 | 120.7 | 5279 | 54 | 50 | 6 | 0 | 0 | có |
| Vua súng | hue (script cũ, lần 2) | – | 33.3 | 16.7 | 50 | 174.9 | 7458 | 104 | 35 | 6 | 0 | 0 | có |
| Vua súng | sai_gon | 39379 | 75.8 | 8.4 | 20.8 | 33.4 | 5408 | 21 | 41 | 6 | 0 | 0 | có |
| Vua súng | hue (bị tạm dừng, xem dưới) | 15278 | 52.3 | 16.7 | 29.2 | 41.7 | 779 | 22 | 22 | 5 | 0 | 0 | có |
| Vua súng | ha_noi | 4740 | 116.9 | 8.3 | 12.6 | 16.7 | 292 | 8 | 65 | 6 | 0 | 0 | có |
| Vua súng | da_nang | 4840 | 72.8 | 12.5 | 20.9 | 25 | 42 | 0 | 57 | 5 | 0 | 0 | có |
| Tử chiến | sai_gon (3 lần) | 34273 | 36.5–42.2 | 16.7 | 33.4–37.5 | 70.8–150 | 5871–6967 | 38–60 | 19–20 | – | 0 | 0 | có |
| Tử chiến | hue (2 lần) | 12128 | 39.2–42 | 16.7 | 29.2–33.3 | 79.1–116.7 | 5525–7492 | 34–35 | 19–22 | – | 0 | 0 | có |
| Tử chiến | ha_noi (3 lần) | 10718 | 39–48.1 | 16.6–16.7 | 25.1–41.7 | 54.1–150.1 | 4975–5608 | 27–79 | 20–28 | – | 0 | 0 | có |
| Tử chiến | da_nang | 26536 | 30.8 | 16.7 | 33.3 | 162.5 | 8421 | 26 | 14 | – | 0 | 0 | có |
| Phòng tập | hue | – | 73.1 | 12.5 | 25.1 | 33.4 | 112 | 3 | – | – | 0 | 0 | (không có giờ) |
| Phòng tập | ha_noi | – | 73.8 | 12.4 | 20.8 | 49.9 | 1004 | 18 | – | – | 0 | 0 | – |
| Phòng tập | sai_gon | – | 131.3 | 4.2 | 20.8 | 29.2 | 1196 | 4 | – | – | 0 | 0 | – |
| Phòng tập | da_nang | – | 118.6 | 8.2 | 16.6 | 33.4 | 367 | 3 | – | – | 0 | 0 | – |

Tổng: 0 pageerror, 0 console.error, 0 lần ggEquip trả sai súng (`equipBadN: 0` mọi lần), 0 bot hồi sinh treo,
mọi trận Tử chiến/Vua súng có màn kết thúc khi hết giờ.

## Phủ súng

- Chơi tự nhiên: bot bắn đủ cả 34 súng của 6 nhóm (khóa `fired` trong log, gộp gg2+gg3: 35 khóa gồm cả dao/lựu).
  Bot lên tới cấp 6 (Lựu đạn) ở hue, ha_noi, sai_gon; da_nang tới cấp 5 trong 40 s. Cấp 7 (Dao) chưa có bot nào lên tới trong thời lượng chạy.
- Ép phủ (Vua súng, script mới): sai_gon, ha_noi, da_nang — 34/34 súng: gắn đúng (`equipWrong: []`), bắn được (`noFire: []`),
  bắt đầu nạp được (`noReload: []`), không có ngoại lệ (`errs: []`). gg2 sai_gon ghi được lượt nạp cho cả 34 khẩu.
- Ép phủ ở Tử chiến: 34/34 gắn đúng, không ngoại lệ. Báo "không bắn" ở cả 34 khẩu là dương tính giả (xem dưới).

## Phân loại phát hiện

1. **Dương tính giả — Tử chiến "không bắn" (34/34 súng).** `src/game/game.ts:3962`
   `if (!this.deathmatch || this.gunGame) w.mag--;` — Tử chiến không tốn đạn là thiết kế. `dbg` cho thấy `nextFire` vẫn tiến (đã bắn).
   Cần sửa script (đếm lượt `fireBullet` thay vì đếm băng đạn).
2. **Dương tính giả — Vua súng hue (gg3) "không bắn" 34/34, đồng hồ đứng 41 mẫu.** `dbg.paused: true` — game tự tạm dừng khi cửa sổ
   trình duyệt mất focus (3 trình duyệt mở cùng lúc). Hai lần chạy Vua súng ở hue trước đó đều `noFire: []`. Không phải lỗi game.
3. **Dương tính giả — "không nạp" ở bản script cũ (Vua súng da_nang/hue/ha_noi).** Điều kiện cũ sai (bot tự bắn tiếp trong 6 s chờ,
   móc đếm nạp đọc sai thuộc tính nên `reloads: {}`). Bản script đã sửa cho `noReload: []` ở cả 4 lần chạy.
4. **Cần xem lại (S3) — khựng khung rất dài: max 4,9–9,3 s ở mọi lần Tử chiến/Vua súng chạy song song, p99 70–237 ms.**
   Các khung này rơi vào pha ép phủ (ép đổi súng 14 bot một lúc, `respawnDeathmatch`) hoặc lúc tua hết giờ/màn kết thúc, và đo khi
   2–3 trình duyệt chạy cùng lúc. Lần chạy riêng lẻ ha_noi/da_nang Vua súng: p99 16,7/25 ms, max 292/42 ms. Chưa tách được khựng
   do game hay do môi trường. Tái hiện: chạy đơn `node production/qa/tools/bot-modes-test.mjs deathmatch 60 hue` (không chạy gì khác),
   và tách số khung pha chơi tự nhiên khỏi pha ép phủ (script hiện gộp chung — điểm cần sửa).
5. **Cần xem lại (S4) — Phòng tập: khung 1,0–1,2 s ở ha_noi/sai_gon** (max 1004/1196 ms, chỉ 1 khung). Có thể lúc tải bia/shader
   đầu trận. Tái hiện: `node production/qa/tools/bot-modes-test.mjs practice 25 ha_noi`.
6. **Môi trường — Vite HMR tải lại trang giữa chừng** vì agent khác sửa `src/` cùng lúc: lần chạy đầu lỗi
   `TypeError: Cannot read properties of undefined (reading 'running')` (window.__game mất sau tải lại). Đã tắt HMR/watch trong script.

Không xác nhận được lỗi game nào (S1/S2) trong phạm vi đã chạy.

## Chỗ trống

- Chưa có bot nào lên cấp Dao (cấp 7) và chưa kiểm đấu dao khi hòa (`ggStartDuel`) — cần trận Vua súng dài (10 phút) hoặc ép cấp.
- Chưa ép phủ lựu đạn/dao ở pha ép (chỉ phủ tự nhiên).
- Số khung hình đo khi chạy song song; cần đo lại riêng lẻ để kết luận về khựng.
- Chưa kiểm chế độ online (`startHosted`) hai trang.
- Không có screenshot trong lần này.
