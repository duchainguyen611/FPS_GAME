# Review rút súng (CS2) — súng trường / tỉa / máy — 2026-12-23 (qa-agent)

Nguồn: production/qa/evidence/cs2-draw-impl/{rifle,sniper}/*, cs2-draw-ref/{rifle-mg,sniper-grenade}/*.
LƯU Ý: src/game/fpDraw.ts sửa 22:45, fpHandRig.ts 22:48; mọi sheet trừ ak47/galil/sg553 v3 (22:46) chụp 22:38, tức là CŨ hơn mã. Cần chụp lại rồi review lại.
Chỉ xét động tác. Vị trí nghỉ giữ như game.

| Súng | Style | KQ | Lỗi thấy trên ảnh | Đề xuất |
|---|---|---|---|---|
| SSG08 | ssgBolt | CHƯA ĐẠT | Súng lên đúng hướng, nhưng không thấy tay phải kéo khoá nòng như video (571.3–571.6s). Ống ngắm to sát góc phải ở p=25–40% | rackHand:'right', rackBack 0.03→0.06, rackAt 0.3→0.35; hold.y 0.01→-0.01 |
| G3SG1 | hkSlap | CHƯA ĐẠT | Tay trái là khối tối lơ lửng trên ống ngắm (p=25–40%). p=60–80% súng dồn sát góc phải dưới, ống ngắm ra ngoài khung, nòng gần camera | hold.y 0.04→0.01, thêm hold.z -0.06; rackSpot [0,-0.03,0.12] |
| SCAR-20 | scarDmr | CHƯA XEM | Chưa đủ thời gian xem ảnh | — |
| M4A4 | m4Draw | CHƯA ĐẠT | p=25–40%: tay trái là khối đen to ở góc trên phải, che khoảng 30%, cách xa tay khoá chữ T. Video: tay kéo sát đuôi nóc (486.2–486.4s) | hold.pitch 1.15→0.9, rackSpot [0,-0.04,-0.03] |
| M4A1-S | m4sDraw | CHƯA XEM | Chung lỗi tay với m4Draw (cùng rackHandle 'top-rear'); cần xem ảnh | giống M4A4 |
| FAMAS | famasDraw | CHƯA ĐẠT | p=25–40%: bàn tay phẳng to ở góc trên phải, ngón trên súng, một phần ra ngoài khung, không nằm dưới quai xách | rackSpot [0,-0.05,0], hold.pitch 0.3→0.45 |
| AUG | augDraw | CHƯA ĐẠT (nhẹ) | p=40–60%: khối tay tối đè giữa thân súng, nghi tay xuyên súng | rackSpot [-0.03,0.02,0] |
| Negev | mgDraw | CẦN XEM LẠI | p=10–25%: súng chưa vào khung (khung trống), vào muộn. Không thấy cú lên đạn | enterEnd 0.18→0.12, drop 0.05→0.03 |
| M249 | mgDraw | CHƯA XEM | — | — |
| Galil (v3) | galilStyle | CHƯA ĐẠT | p=40–55% (cả 2 phe): cẳng tay là khối dài chéo khung, che khoảng 35–40%, nghi xuyên súng. Động tác dựng nghiêng giống video (430.3–430.5s) | hold.roll -1.1→-0.8, hold.x -0.08→-0.04 |
| SG553 (v3) | sgDraw | CHƯA ĐẠT | Như Galil. Cẳng tay chéo khung ở p=25–40%. Phe police: tay xuyên ống ngắm | hold.roll -1.0→-0.75, hold.x -0.08→-0.04 |

Số đề xuất là ước lượng từ ảnh, chưa chạy thử.
