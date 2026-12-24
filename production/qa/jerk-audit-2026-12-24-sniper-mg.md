# Đo giật tay FP khi rút/nạp: súng ngắm, súng máy, dao, lựu, bom (2026-12-24)

Công cụ: `.scratch/jerk/jerk-sniper-mg.mjs` (bản sao của `production/qa/tools/fp-jerk.mjs`, thêm tham số phe, dao/lựu/bom, ghi khung có gia tốc lớn nhất).
Đo theo rAF thật trên màn 240 Hz (dt ~4,2 ms), game tick 60 Hz, Huế, chất lượng low. Mới = cây làm việc lúc đo, cũ = worktree 80c4bbe.
Dữ liệu thô: `.scratch/jerk/{new,base,new2,base2}.txt` (chạy 2 lượt).
amax = gia tốc lớn nhất (sai phân bậc 2, cm/khung). G = súng, R/L = cổ tay phải/trái. tk = số tick trong khung đó (tk>=4 là máy khựng, không phải lỗi hoạt ảnh).

| Món | Phe | amax mới (G/R/L), lượt 2 | amax cũ (G/R/L) | Gai lớn nhất ở bản mới không do khựng (tk<=1) |
|---|---|---|---|---|
| ssg08 | T | 0.7/6.0/12.5 | 1.5/1.3/2.6 | L, nạp @3439 ms, nhảy 6.7 cm |
| ssg08 | CT | 13/14/19 (tk=5, khựng) | 5.0/4.5/8.5 (tk=6) | không tách được, cả hai đều do khựng |
| awp | T | 2.2/24/15 (tk=5-6, khựng) | 4.0/3.4/7.7 (tk=3) | lượt 1: L amax 9.3 |
| awp | CT | 2.1/2.5/3.9 | 1.6/1.3/3.1 | gần bằng bản cũ |
| g3sg1 | T | 8.7/8.6/16 | 1.6/1.4/4.7 | R rút @485 tk=1; L rút @360 (tk=5) |
| g3sg1 | CT | 1.9/1.8/14.7 | 1.1/0.9/2.5 | L, rút @222 ms, tk=0 |
| scar20 | T | 5.5/3.3/19 | 1.4/1.3/3.2 | L, nạp @1614 ms, nhảy 10 cm, tk=0 |
| scar20 | CT | 2.5/2.7/3.0 | 0.8/0.7/1.7 | nhẹ |
| m249 | T | 1.9/10.7/19 | 1.3/0.9/2.8 | R+L, nạp @1956 ms, tk=1 |
| m249 | CT | 6.1/5.9/12.8 | 2.7/1.8/5.7 | G+R, rút @173 ms, nhảy 6.7 cm, tk=1 |
| negev | T | 2.4/8.8/16.8 | 8.9/5.8/17 (tk=6, khựng) | L rút @192 tk=0; R nạp @1576 tk=0 |
| negev | CT | 1.1/12.9/12.9 | 0.7/0.4/1.3 | R nạp @5788; L rút @201 tk=0 |
| dao | T | 5.0/3.8/8.9 | 2.8/3.0/1.6 | khung đầu @14 ms: cả tay bật 4-5 cm |
| dao | CT | 4.4/3.4/8.8 | 2.0/1.7/1.2 | khung đầu @9 ms: L nhảy 9.9 cm |
| lựu nổ | T | 0.1/0.2/0.3 | 0/2.9/1.6 | mượt hơn bản cũ |
| lựu nổ | CT | 2.3/2.7/8.8 | 0/1.5/0.8 | L rút @238 ms, nhảy 8.6 cm, tk=1 |
| lựu chớp | T | 0.1/0.2/0.3 | 0/1.5/0.8 | mượt |
| lựu chớp | CT | 0.4/3.5/10.8 | 0/1.5/0.8 | L rút @253 ms, nhảy 10 cm, tk=1 |
| lựu khói/cháy/mồi | T, CT | lượt 1: L <=2.3 (CT cháy 1.6) | lượt 1: R <=4.2 | không khác rõ |
| bom | T | 0.1/0.3/0.3 | 0.8/0/0 | mượt |
| bom | CT | 0.5/1.0/0.8 | 0.8/0/0 | mượt (CT không mang bom thật, chỉ ép để đo) |

Kết luận:
- Bản mới chạy theo đồng hồ hình riêng (`visualTime` trong viewmodel.ts) nên súng dời đều từng khung, còn bản cũ dời bậc thang theo tick 60 Hz (d=0 rồi 0.4 cm, xen kẽ). Vì vậy "số gai" của bản cũ cao hơn mà không phản ánh đúng độ giật. Chỉ nên so amax.
- Lỗi lặp lại ở bản mới: **cổ tay TRÁI** gia tốc 10-19 cm/khung khi tk<=1 (không do máy khựng), lúc nạp (ssg08, scar20, m249, negev) và lúc rút (g3sg1, negev, lựu nổ/chớp phía CT). Bản cũ là 1.3-5.7. Có lẽ do lớp tư thế/IK tay trái (fpLeftPoseRig/fpHandRig) chuyển đích đột ngột ở ranh giới pha (cầm băng đạn, về ốp tay).
- Dao: tay bật lên ở khung đầu khi rút (4-10 cm) ở cả hai phe. Có lẽ khung đầu dùng tư thế cũ, chưa reset.
- Kết quả nhiễu giữa 2 lượt (máy khựng 80-100 ms ở tk=5-6, và code đang được sửa song song). Chưa chụp ảnh các khung để xác nhận bằng mắt.
