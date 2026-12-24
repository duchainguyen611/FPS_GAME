# Bot đấu thử 4 map, chế độ đặt/gỡ bom — 2026-12-23

QA Agent. Không sửa `src/`, không commit. Máy chạy 4 map **song song** (4 Chromium headless cùng lúc), nên số khựng tối đa bị phóng to do tranh CPU.

## Lệnh đã chạy
1. `node scripts/sim-browser.mjs 10 --map=<map> --lite --quiet` x 4 map (song song). Log: `.scratch/bottest/<map>.log`
2. `node production/qa/tools/bot-gun-rotation.mjs 12 --map=<map>` x 4 map, chạy 2 lượt (lượt 1 `gun-*.json`, lượt 2 `gun2-*.json` ở `.scratch/bottest/`).
   Script mới: `production/qa/tools/bot-gun-rotation.mjs`. Mỗi vòng, lúc vào pha live, bot thứ i nhận `newWeapon(GUNS[(vòng*10+i) % 34])`. Nếu là súng lục thì bỏ súng chính để bot buộc phải dùng súng lục (lượt 2). Script đếm phát bắn, số lần bắt đầu/xong nạp đạn (bọc `startReload`/`tickWeapon`), số lần hạ gục, vòng kẹt (>4 phút), bot đứng im >25 s, thời gian AI và thời gian tick.
   Chế độ lite: không dựng cảnh, không vẽ hình; logic `Game.tick`, AI và va chạm vẫn là mã thật.

## Kết quả sim-browser (10 vòng/map)
| Map | Vòng xong | Tỉ số Công-Thủ | AI tb (ms) | AI p99 (ms) | AI max (ms) | nhịp AI >16 ms | Lỗi trang |
|---|---|---|---|---|---|---|---|
| hue | 10/10 | 2-8 | 0.106 | 1 | 22.7 | 6 | 0 |
| ha_noi | 10/10 | 4-6 | 0.189 | 2 | 145.9 | 49 | 0 |
| sai_gon | 10/10 | 8-2 | 0.149 | 1.5 | 63.4 | 23 | 0 |
| da_nang | 10/10 | 5-5 | 0.182 | 1.6 | 170.9 | 22 | 0 |

## Kết quả xoay vòng 34 súng (lượt 2, 12 vòng/map)
| Map | Vòng | Kẹt | Lỗi trang/console | AI p99 | AI max | tick p99 | tick max | tick >16.7 ms | số tick |
|---|---|---|---|---|---|---|---|---|---|
| hue | 12 | 0 | 0 | 1.10 | 45 | 1.50 | 852 | 20 | 56 583 |
| ha_noi | 12 | 0 | 0 | 1.60 | 132 | 2.00 | 138 | 37 | 61 509 |
| sai_gon | 12 | 0 | 0 | 1.50 | 283 | 1.90 | 283 | 24 | 54 708 |
| da_nang | 12 | 0 | 0 | 1.80 | 381 | 2.00 | 381 | 19 | 65 765 |

Lượt 1 (súng lục không bỏ súng chính) cũng ra 48/48 vòng, 0 kẹt, 0 lỗi trang. Tick max ở Huế là 575 ms.

Cả 34/34 súng đều bắn được (tổng 4 map, lượt 2; cột: lượt giao / phát bắn / bắt đầu nạp / nạp xong / hạ gục):
ak47 16/171/2/2/17 · m4a4 16/161/1/1/16 · m4a1s 16/112/3/3/17 · galil 16/123/1/1/11 · famas 16/111/0/0/8 · sg553 16/147/4/3/23 · aug 16/123/2/1/13 ·
mp7 16/163/2/2/9 · mp9 16/175/2/2/10 · mac10 16/220/4/4/9 · bizon 16/177/0/0/13 · mp5sd 16/236/5/3/18 · ump45 16/208/5/5/10 · p90 16/332/4/3/19 ·
nova 16/19/0/0/3 · sawedoff 16/21/1/1/0 · mag7 16/30/1/1/3 · xm1014 16/66/9/5/9 · m249 12/116/0/0/11 · negev 12/171/0/0/16 ·
awp 12/43/10/6/16 · ssg08 12/58/3/3/11 · g3sg1 12/78/1/1/24 · scar20 12/110/4/3/18 ·
glock18 12/65/2/2/3 · usp_s 12/57/3/3/2 · p2000 12/88/4/4/9 · deagle 12/75/11/8/6 · r8 12/71/5/2/5 · p250 12/55/1/1/3 · tec9 12/97/4/3/5 · cz75 12/73/4/4/2 · dual_berettas 12/79/1/1/5 · five_seven 12/59/1/1/6

Số lần "bắt đầu nạp" lớn hơn "nạp xong" là bình thường: bot chết hoặc đổi súng giữa lúc nạp.

## Phân loại phát hiện
1. **Cần xem lại (S3): khựng tick dài.** tick max 852 ms ở Huế, AI max 381 ms ở Đà Nẵng, 283 ms ở Sài Gòn. Nhưng tick p99 chỉ ≤ 2 ms. Máy đang chạy 4 trình duyệt song song nên có thể là GC hoặc tranh CPU. Tái hiện: chạy riêng một map `node scripts/sim-browser.mjs 10 --map=da_nang --lite --profile`. Chưa chạy lại riêng lẻ.
2. **Cần xem lại (S4): bot tấn công đứng im >25 s khi chưa đặt bom.** Hà Nội, bot An đứng ở (-1.9, 43.0) tại v7 và (-1.9, 42.8) tại v12: cùng chỗ, 2 vòng. Ngoài ra Huế v2/v8/v9 và Đà Nẵng v3 (-50.3, -26.7) cũng có. Có thể là bot giữ góc/lurk chứ không phải kẹt tường. Cần soi vị trí đó. Bot phòng thủ đứng im phần lớn là đang giữ góc, coi là hành vi mong muốn.
3. **Cần xem lại (S4): shotgun và máy bắn ít / gần như không nạp.** nova 19 phát trong 16 lượt giao, sawedoff 21, mag7 30. m249, negev, famas, bizon có 0 lần nạp trong 12–16 lượt. Có thể chỉ do bot chết trước khi hết băng (băng 64–150 viên) hoặc chưa tới tầm shotgun. Chưa thấy súng nào không bắn được.
4. **Dương tính giả:** "xm1014 nạp quá 3.5 s" (Huế, Sài Gòn). xm1014 nạp từng viên (`shellReload`), tổng thời gian nạp 7 viên vốn dài hơn ngưỡng của script.
5. **Không thấy:** pageerror/console error (0 ở cả 8 lượt chạy), vòng không kết thúc (0/88 vòng), súng không bắn được (0/34).

## Giới hạn
- Chạy lite headless nên không đo FPS vẽ hình, không kiểm tay/súng góc nhìn thứ nhất.
- Gán súng giữa vòng nên bot không tự mua. Kinh tế không phản ánh thực tế.
- Phát hiện đứng im dùng ngưỡng 1 m trong 25 s, không phân biệt kẹt tường với giữ góc.

## Xác minh thêm (chạy riêng từng map, không song song, --profile)
Lệnh: `node scripts/sim-browser.mjs 10 --map=<map> --lite --quiet --profile`. Log: `.scratch/bottest/prof-<map>.log`.
Profile bọc từng hàm nên làm chậm thêm. Số tuyệt đối chỉ để so tương đối.
- **da_nang:** AI p99 2.2 ms, AI max 62.7 ms (vòng 4, live 59.00 s), nhịp AI >16 ms: 84.
  - Nhịp nặng nhất là tìm đường: Nav.search 13.3, Nav.covered 7.8, Nav.settle 7.4, Nav.cellOf 7.4 ms.
  - Khựng 381 ms không lặp lại khi chạy riêng. Kết luận: con số 381 ms phần lớn do 4 trình duyệt tranh CPU. Nav vẫn là nguồn chính của các nhịp >2 ms.
  - Hàm gọi tìm đường nhiều nhất: Bot.setPath 659 lần / 2191 ms, Bot.pickEscape 290 lần / 1217 ms.
- **hue:** AI p99 1.6 ms, **AI max 405.4 ms** (vòng 10, live 41.12 s), nhịp AI >16 ms: 19.
  - **397.2 ms nằm trong một lần gọi `AngleChecker.update`** (`src/ai/tactics/angleCheck.ts`). Team.update chỉ 7.9 ms.
  - => **Xác nhận lỗi S2, khựng do AI:** có lúc AngleChecker.update chạy một mạch ~0.4 s, tức đứng hình nửa giây với người chơi. Chạy riêng vẫn lặp lại.
  - Cần ai-agent soi nhánh nặng trong AngleChecker.update (vòng lặp/raycast không giới hạn).
  - Tái hiện: lệnh trên với `--map=hue`. Seed không cố định nên vòng xảy ra có thể khác; script in "NHỊP NẶNG NHẤT" kèm vòng và thời điểm.

## Soi chỗ bot đứng im
Script: `production/qa/tools/spot-probe.mjs <map> x z`. Script lấy tên khu (`placeName`), ô nav, và thử `nav.walkable` sang 8 hướng (bán kính 2 m).
- **Hà Nội (-1.9, 43.0):** "Attacker Spawn", 8/8 hướng đi được => không kẹt tường. Bot tấn công đứng trong spawn >25 s ở 2 vòng (v7, v12).
  - Đây là vấn đề hành vi (S4): bot ở lại spawn, có thể là vai giữ sau hoặc chờ. Không phải lỗi va chạm.
- **Đà Nẵng (-50.3, -26.7):** "B site", 8/8 hướng đi được => bot tấn công giữ trong khu B, không kẹt.
- **Đà Nẵng (-59.0, -26.6):** "Chợ Sông", 5/8 hướng đi được (3 hướng sát tường) => bot phòng thủ giữ góc sát tường, đúng ý.
