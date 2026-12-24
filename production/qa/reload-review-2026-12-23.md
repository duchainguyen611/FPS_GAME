# Soát động tác NẠP ĐẠN theo video CS2 — 2026-12-23 (qa-agent)

Chỉ xem ảnh/đo, không sửa `src/`. Máy đang bận (nhiều agent chạy Playwright cùng lúc).

## Độ mới của ảnh so với mã

| Mã | Giờ sửa | Ảnh mới nhất | Kết luận |
|---|---|---|---|
| src/game/fpReloadRifle.ts | 22:48 | cs2-reload-impl/rifle/* 22:32–22:40; fp-reload/rifle/{thief,police} 22:39–22:40 | **cần chụp lại** (ảnh cũ hơn mã) |
| src/game/fpReloadHeavy.ts | 22:39 | cs2-reload-impl/heavy/sheet-* 22:45 (thief sheet-nova/xm/sawedoff/mag7/g3 v1 lúc 22:31 = cũ); fp-reload/heavy/*-r3 22:14–22:18 (m249/negev/ssg08/scar20 cũ) | mag7, g3sg1, xm1014/nova/sawedoff police: mới. m249, negev, ssg08, scar20: **cần chụp lại** |
| src/game/fpReloadPistolSmg.ts | 22:39:35 | cs2-reload-impl/pistol-smg/ **không tồn tại**; fp-reload/pistol-smg/police 22:34–22:53 (súng lục police chụp 22:50–22:53 mới; tiểu liên police 22:34–22:38 cũ); thief: tiểu liên 22:40–22:42 mới, súng lục thief 15:35–22:10 cũ | tiểu liên police + súng lục thief: **cần chụp lại** |

Không tự chụp lại: các tool ghi đè cùng tên file vào fp-reload/ mà agent khác đang dùng (không xóa/ghi đè bằng chứng người khác).

## Đo tay xuyên súng (fp-clip-check, reload)

Lệnh: `SIDE=attack TAG=rv1223 node production/qa/tools/fp-clip-check.mjs <33 súng> reload` (rồi SIDE=defend). Ảnh khung tệ nhất: production/qa/evidence/fp-clip-check/rv1223/<phe>/.
Lưu ý: scratchpad dùng chung, file log bị lẫn dòng "draw" của agent khác — chỉ lấy dòng "reload".

Phe thief (attack), nguyên văn "khung xuyên / tổng, đỉnh điểm":
ak47 1/32 đỉnh 33 · galil 0/25 · sg553 0/49 · m4a4 0/44 · m4a1s 0/48 · famas 0/52 · aug 0/55 ·
glock18 0/63 · usp_s 0/61 · p2000 0/48 · p250 1/63 đỉnh 20 · cz75 5/65 đỉnh 8 · five_seven 4/46 đỉnh 5 · tec9 1/59 đỉnh 3 · deagle 0/41 · r8 0/49 · dual_berettas 2/67 đỉnh 3 ·
mac10 5/52 đỉnh 5 · mp9 2/57 đỉnh 3 · mp7 0/54 · mp5sd 0/36 · ump45 0/40 · p90 0/65 · bizon 1/60 đỉnh 4 ·
nova 0/48 · xm1014 0/49 · sawedoff 0/66 · mag7 0/71 · m249 6/60 đỉnh 11 · negev 4/45 đỉnh 12 · ssg08 0/44 · scar20 0/55 · g3sg1 0/45

Phe police (defend): xem mục cuối (chạy sau, có thể chưa xong khi nộp).

## Kết luận từng khẩu

| Súng | Kết quả | Lỗi | File | Đề xuất |
|---|---|---|---|---|
| AK-47 | CHƯA ĐẠT | Ảnh cũ hơn mã. Ảnh 22:40: súng nghiêng đúng, nhưng không thấy băng trong tay trái ở pha rút/cắm; tay vòng trên nóc súng thay vì kéo khoá bên phải như video; xuyên 1/32 đỉnh 33 ở t=2248 ms (pha kéo khoá) | fpReloadRifle.ts | Chụp lại; ở t≈2.2 s đưa tay ra ngoài thân súng; hiện băng trong lòng bàn tay pha 0.25–0.55 |
| Galil, SG553, M4A4, M4A1-S, FAMAS, AUG | CẦN XEM LẠI | Xuyên 0 (thief), nhưng ảnh cũ hơn mã 22:48 | fpReloadRifle.ts | Chụp lại rồi xét động tác |
| Glock-18, USP-S, P2000 | ĐẠT (police) / cần chụp thief | Police 22:50: súng nghiêng, tay vỗ/kéo khoá trên đầu súng; xuyên 0. Pha 20–50% không thấy tay cầm băng dưới báng (nằm ngoài khung?) | fpReloadPistolSmg.ts | Kiểm pha 35% có băng trong tay |
| P250 | CHƯA ĐẠT (nhẹ) | xuyên 1/63 đỉnh 20 t=1921 ms | fpReloadPistolSmg.ts | Nhích tay ra ở t≈1.9 s |
| CZ75 | CHƯA ĐẠT | xuyên 5/65 đỉnh 8; police 75%: cánh tay trái chéo che ~25% | fpReloadPistolSmg.ts | Giảm xuyên pha 2.4 s |
| Five-SeveN | CHƯA ĐẠT (nhẹ) | xuyên 4/46 đỉnh 5 t=288 ms (pha rút băng) | fpReloadPistolSmg.ts | Dời tay khi rút băng |
| Tec-9, Dual Berettas | ĐẠT (biên) | xuyên 1/59 đỉnh 3; 2/67 đỉnh 3 (nhỏ) | fpReloadPistolSmg.ts | — |
| Desert Eagle, R8 | ĐẠT | xuyên 0; R8 police 75%: tay trái vươn ngang màn hình, che ~25% | fpReloadPistolSmg.ts | — |
| MAC-10 | **CHƯA ĐẠT (S2)** | Pha 75% và 95%: cánh tay trái phóng to trước camera, che ~55–60% khung (police mac10_75.png, thief mac10_75/95); xuyên 5/52 đỉnh 5 | fpReloadPistolSmg.ts | Kéo tay trái ra xa camera/hạ thấp ở pha đập băng/kéo khoá |
| MP7 | CHƯA ĐẠT | Pha 75–95% (thief) khối cánh tay che ~35–45% giữa màn hình; xuyên 0 | fpReloadPistolSmg.ts | Hạ tay pha kéo khoá |
| MP9 | CHƯA ĐẠT (nhẹ) | xuyên 2/57 đỉnh 3; police 75% tay che ~30% | fpReloadPistolSmg.ts | — |
| MP5-SD, UMP-45, P90 | ĐẠT | xuyên 0; tay cầm băng, giơ kéo khoá; che <30% | fpReloadPistolSmg.ts | — |
| PP-Bizon | ĐẠT | băng xoắn hồng nằm trong tay; xuyên 1/60 đỉnh 4 | fpReloadPistolSmg.ts | — |
| Nova, XM1014, Sawed-Off | CẦN XEM LẠI | xuyên 0. XM1014 police: tay ở cửa nạp nhưng không thấy viên đạn trong tay; súng nghiêng đúng | fpReloadHeavy.ts | Hiện viên đạn trong ngón |
| MAG-7 | CẦN XEM LẠI | xuyên 0; police v2: súng nghiêng, tay trái chỉ thò đáy khung pha cuối, không thấy băng trong tay | fpReloadHeavy.ts | Đưa tay + băng lên khung ở pha cắm |
| G3SG1 | CHƯA ĐẠT | thief v2: 5/8 khung đầu không thấy tay trái/băng (video: tay rút băng dưới thân); tay chỉ xuất hiện pha cuối gần ống ngắm | fpReloadHeavy.ts | Đưa tay rút/cắm băng vào khung pha 20–60% |
| SCAR-20, SSG08 | CẦN XEM LẠI | xuyên 0; ảnh cũ hơn mã | fpReloadHeavy.ts | Chụp lại |
| M249 | CHƯA ĐẠT | xuyên 6/60 đỉnh 11 t=1277 ms; ảnh cũ | fpReloadHeavy.ts | Sửa pha mở nắp hộp đạn |
| Negev | CHƯA ĐẠT | xuyên 4/45 đỉnh 12 t=1231 ms; ảnh cũ | fpReloadHeavy.ts | như M249 |
| AWP | Giữ nguyên (luật người dùng) | không xét | — | — |

Không thấy khối lạ (khối nâu tròn trong ảnh là chum của map Huế).

## Police (defend) — đo dở, 20/33 súng (ak47→mp7) tới lúc nộp (23:2x)

Khác 0 (nguyên văn):
```
ak47           reload   khung xuyên   1/21  đỉnh 33 điểm (khung 0: 0)  tệ nhất t=3608ms  [mesh súng 7, điểm dò 324]
cz75           reload   khung xuyên   4/67  đỉnh 5 điểm (khung 0: 0)  tệ nhất t=384ms  [mesh súng 4, điểm dò 324]
five_seven     reload   khung xuyên   3/52  đỉnh 5 điểm (khung 0: 0)  tệ nhất t=260ms  [mesh súng 4, điểm dò 324]
dual_berettas  reload   khung xuyên   1/68  đỉnh 3 điểm (khung 0: 0)  tệ nhất t=451ms  [mesh súng 4, điểm dò 324]
mac10          reload   khung xuyên   4/52  đỉnh 9 điểm (khung 0: 0)  tệ nhất t=2357ms  [mesh súng 4, điểm dò 324]
mp9            reload   khung xuyên   1/56  đỉnh 3 điểm (khung 0: 0)  tệ nhất t=1312ms  [mesh súng 4, điểm dò 324]
mp7            reload   khung xuyên   2/56  đỉnh 68 điểm (khung 0: 0)  tệ nhất t=2055ms  [mesh súng 5, điểm dò 324]
```
Còn lại trong 20 súng đã đo: 0 khung xuyên. Chưa đo police: mp5sd, ump45, p90, bizon, nova, xm1014, sawedoff, mag7, m249, negev, ssg08, scar20, g3sg1.

## Police (defend) — 13 súng còn lại (đo xong sau khi nộp)
```
mp5sd          reload   khung xuyên   0/55  đỉnh 0 điểm (khung 0: 0)  tệ nhất t=-1ms  [mesh súng 3, điểm dò 324]
ump45          reload   khung xuyên   0/51  đỉnh 0 điểm (khung 0: 0)  tệ nhất t=-1ms  [mesh súng 4, điểm dò 324]
p90            reload   khung xuyên   0/64  đỉnh 0 điểm (khung 0: 0)  tệ nhất t=-1ms  [mesh súng 3, điểm dò 324]
bizon          reload   khung xuyên   0/53  đỉnh 0 điểm (khung 0: 0)  tệ nhất t=-1ms  [mesh súng 3, điểm dò 324]
nova           reload   khung xuyên   0/61  đỉnh 0 điểm (khung 0: 0)  tệ nhất t=-1ms  [mesh súng 3, điểm dò 324]
xm1014         reload   khung xuyên   0/50  đỉnh 0 điểm (khung 0: 0)  tệ nhất t=-1ms  [mesh súng 2, điểm dò 324]
sawedoff       reload   khung xuyên   0/66  đỉnh 0 điểm (khung 0: 0)  tệ nhất t=-1ms  [mesh súng 4, điểm dò 324]
mag7           reload   khung xuyên   0/65  đỉnh 0 điểm (khung 0: 0)  tệ nhất t=-1ms  [mesh súng 5, điểm dò 324]
m249           reload   khung xuyên   4/57  đỉnh 14 điểm (khung 0: 0)  tệ nhất t=1309ms  [mesh súng 3, điểm dò 324]
negev          reload   khung xuyên   4/59  đỉnh 14 điểm (khung 0: 0)  tệ nhất t=1146ms  [mesh súng 3, điểm dò 324]
ssg08          reload   khung xuyên   0/62  đỉnh 0 điểm (khung 0: 0)  tệ nhất t=-1ms  [mesh súng 5, điểm dò 324]
scar20         reload   khung xuyên   1/57  đỉnh 1 điểm (khung 0: 0)  tệ nhất t=3009ms  [mesh súng 5, điểm dò 324]
g3sg1          reload   khung xuyên   0/24  đỉnh 0 điểm (khung 0: 0)  tệ nhất t=-1ms  [mesh súng 5, điểm dò 324]
```
