# Review động tác rút súng — tiểu liên + shotgun (2026-12-23, qa-agent)

Nguồn: ảnh game `production/qa/evidence/cs2-draw-impl/smg-shotgun/<súng>_thief_sheet.jpg` (10/25/40/60/80/100%), ảnh video `cs2-draw-ref/smg-shotgun/<súng>-dense.jpg`. Kiểu đối chiếu trong `src/game/fpDraw.ts`.
Phạm vi: đã soi tờ ảnh phe thief của cả 11 khẩu. Tờ ảnh police CHƯA soi. Ảnh video chỉ đối chiếu kỹ MP9, MAC-10 và Sawed-off; các khẩu còn lại so theo mô tả trong spec.
Nhận xét chung: shotgun bị tụt xuống mép dưới khung ở 25–40% rồi mới trồi lên. Nguyên nhân có thể là `drop` cộng với đoạn vào chậm. Đây mới là giả thuyết, chưa đo.

| Khẩu | Kiểu | Kết quả | Lỗi | Đề xuất |
|---|---|---|---|---|
| MP9 | smgRear | CHƯA ĐẠT | 10–25%: nắm tay trái to che khoảng 30% khung, nằm lơ lửng bên phải súng chứ không úp lên nóc. Ở 40% có khối tay lạ dưới súng. Video: súng dựng đứng, tay trái vỗ lên đuôi. | hold.pitch 0.9→1.1, hold.x -0.02→0.02; rackSpot gần đuôi [0,0.02,-0.08]; rackAt 0.3→0.25 |
| MAC-10 | mac10Draw | CHƯA ĐẠT | 25–40%: cẳng tay khổng lồ che khoảng 45% khung góc trên phải, súng văng ra khỏi khung. Video: súng nằm ngang ở giữa-dưới, tay trái úp kéo núm. | hold.roll 1.3→0.9, hold.y 0.02→-0.02, rackSpot z 0.06→0.0; kiểm tay trái không bay cao (giới hạn y) |
| MP7 | mp7Draw | CHƯA ĐẠT | 25%: tay trái to che góc phải, có khối nâu/tay lạ dưới súng. 40%: súng tụt gần hết khỏi khung. | hold.to 0.32→0.4, settleAt 0.55→0.65; drop 0.03→0.01 |
| MP5-SD | smgHK | ĐẠT (gần) | Tay trái vỗ nóc phía trước, đúng chỗ. 10%: súng thấp, chỉ thấy phần sau. | lift 0.1→0.08 (tuỳ chọn) |
| UMP-45 | smgHK | ĐẠT | Tay trái kéo cần phía trước bên trái, không che quá 40% | — |
| P90 | simpleRaise | ĐẠT | Trồi lên ngóc nòng, không có khối lạ | — |
| PP-Bizon | bizonDraw | CHƯA ĐẠT | 25–40%: tay trái kèm cẳng tay hình hộp che khoảng 35% khung, có khối xám lạ (cẳng tay) ở đáy; tay đặt bên phải nhưng không chạm cần. 60%: súng tụt thấp. | rackSpot đưa sát súng; hold.to 0.48→0.4; settleAt 0.75→0.7 |
| Nova | simpleRaise | CHƯA ĐẠT (nhẹ) | 25–40%: súng tụt ra sát mép dưới, gần như biến mất | drop 0.05→0.02, hold.y 0.02→0.04 |
| Sawed-off | sawedSpin | CHƯA ĐẠT | Video: súng vung từ TRÊN xuống, dựng đứng ở giữa khung. Game 10–40%: súng gần như không thấy, lại trồi từ dưới lên. Sai hướng vào. | drop -0.03→-0.25 (vào từ trên); pitch 1.4 giữ nguyên; enterEnd 0.35→0.3 |
| MAG-7 | mag7Draw | CHƯA ĐẠT | Spec yêu cầu vào ngang từ trái, nhưng game 10–40% súng ló ra từ mép dưới, gần như không thấy | side -0.04→-0.2, drop 0.04→0.0 |
| XM1014 | simpleRaise | CHƯA ĐẠT (nhẹ) | Giống Nova: 40% súng tụt mép dưới | như Nova |

Tổng: ĐẠT 3 (MP5-SD, UMP-45, P90), CHƯA ĐẠT 8. Mọi con số trên là đề xuất; cần chụp lại ảnh để xác nhận.
