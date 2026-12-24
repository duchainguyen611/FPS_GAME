# Kiểm độ giật tay khi rút/nạp: súng lục và shotgun (2026-12-24, qa-agent)

Công cụ: production/qa/tools/fp-jerk.mjs, bản sao có thêm tham số SIDE và in top-4 gai: .scratch/jerk/ps/jerk-ps.mjs
(Edge có màn hình, rAF thật khoảng 240 Hz, game tick 60 Hz, chế độ luyện tập ở Huế, chất lượng low). Bản cũ chạy trong worktree base (80c4bbe).
Lệnh: `SIDE=attack|defend VERBOSE=1 node .scratch/jerk/ps/jerk-ps.mjs <súng>`. Log: .scratch/jerk/ps/*.txt và .scratch/jerk/new-defend.txt, base-defend.txt.
Gai: gia tốc > 3× trung vị và > 0,4 cm, hoặc bước dời > 2 cm và > 3× trung vị. amax là gia tốc lớn nhất, đơn vị cm/khung².
Lưu ý: khoảng 70% khung rAF không có tick game (tk=0), nên cả hai bản đều bị "nấc" theo nhịp 60 Hz (không có nội suy hình).
Vì vậy số gai thô phần lớn là nền chung. Chỉ số đáng tin để so là amax.

| Súng | Phe | Hành động | Gai mới / cũ (L) | amax lớn nhất mới / cũ | Ở đâu | Nghi nguyên nhân |
|---|---|---|---|---|---|---|
| sawedoff | cả hai | nạp | 69 / 173 | L 112.7 / 36.0; G 98.2 / 1.0 | tay trái nhảy 58 cm trong 1 tick ở mỗi viên (lần 1 lúc 2.16 s, rồi khoảng 567 ms một lần); cả thân súng giật 98 | mỗi viên tay trái từ chỗ cầm đạn dưới ổ nhảy thẳng về ốp lót tay. Gốc súng bị bẻ nghiêng mà không có chuyển tiếp (có ảnh) |
| xm1014 | cả hai | nạp | 78 / 179 | L 75.2 / 56.7; G 54.5 / 0.7 | tay trái nhảy 42 cm mỗi viên (2.06, 3.00, 3.46, 3.93 s) | giống sawedoff. Bản cũ đã có nhảy tay trái nhưng súng đứng yên; bản mới súng cũng nhảy |
| nova | cả hai | nạp | 77 / 156 | L 15.9 / 3.2; G 9.3 / 1.4 | tay trái nhảy 9.4 cm mỗi viên | cùng cơ chế nạp từng viên, nhẹ hơn |
| tec9 | thief | rút | 46 / 59 | G 12.1 / 4.4 | 294–340 ms: đứng yên 1 tick rồi nhảy 10 cm | đường cong rút có bước cụt, hoặc tick bị dồn (tk=3) |
| glock18 | police | rút | 26 / ? | G 22.6 / 12.1 (bản cũ, phe thief) | 221 ms, dời 17 cm | trùng lúc dồn 6 tick (khung bị khựng). Lần chạy thief của bản mới thì sạch (amax 2.6) |
| usp_s, p2000, p250, five_seven, cz75, deagle, r8, dual_berettas, mag7 | cả hai | rút/nạp | tương đương hoặc ít hơn bản cũ | ≤ 5.6 (lần chạy lại) | – | không thấy giật bất thường ngoài nấc 60 Hz chung |

Lần chạy đầu của bản mới (lúc agent sửa đang làm dở) có tay trái nhảy khoảng 25 cm khi nạp súng lục bên thief (glock18, usp_s, p2000, p250, tec9, five_seven, deagle).
Lần chạy lại thì đã hết (usp_s 1.5, deagle 1.8), nên có vẻ đã được sửa trong lúc đo.

Bằng chứng ảnh: production/qa/evidence/jerk-pistol-shotgun-2026-12-24/sawedoff_sheet.png và xm1014_sheet.png (24 ảnh mỗi súng, cách nhau khoảng 40 ms).
Trên sawedoff thấy rõ: ảnh 7, 16 và 21 súng nghiêng hẳn sang trái và tay trái ở ốp, khung kế tiếp súng đã dựng đứng và tay trái cầm đạn đỏ dưới ổ.
