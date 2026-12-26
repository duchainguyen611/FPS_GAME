# Đại Dịch V4.2: kết quả cân bằng (2026-12-26)

Nguồn: `Diem_Nong_Dai_Dich_V4_2_Can_Bang.md`. Mọi tỉ lệ dưới đây là **bot đấu bot**, chưa có trận với người thật, nên chưa kết luận là đã cân bằng.

## Cập nhật cùng ngày: bot khôn hơn (bản hiện hành)

Người dùng yêu cầu hai phe đều chơi khôn và cạnh tranh nhau. Không đổi luật, máu hay sát thương, chỉ đổi quyết định của bot (`src/game/infection/bots.ts`, số ở `AI` trong `config.ts`, mỗi phần một công tắc trong `AI.smart`).

- **Người:** còn huyết thanh thì liều lao ra chém con nháy đỏ, hết huyết thanh thì giữ chỗ và chỉ chém con đã sát tay; bị đuổi thì leo nóc vuốt không với tới, có con leo lên thì nhảy xuống phía vắng; đi nhặt đạn khi còn dưới 45%, có bạn đi theo bảo kê.
- **Hero:** tự đi săn, bị vây thì vừa chém vừa lùi, dùng kỹ năng sớm hơn, chỉ rút khi dưới 20% máu và zombie còn cách trên 4 m.
- **Zombie:** cả đàn dồn vào một Hero, ưu tiên con yếu; kỹ năng chạy nhanh chỉ bật khi tính ra đuổi kịp; leo nhiều lối; Quái Trùm bot biết chỗ người còn sống như Quái Trùm người chơi; 40 giây cuối cùng xông.
- **Giao diện:** hòm đạn hiện trên bản đồ nhỏ và bản đồ lớn, chỉ với người thường; bot báo "đi nhặt băng đạn, bảo kê tôi", bạn nào đi theo thật thì đáp.

| Bot đấu bot | Hạt giống | Vòng | Người thắng (KTC 95%) |
|---|---|---|---|
| Bot cũ | 4001–4010 | 120 | 48,3% (39,6–57,2) |
| Người và Hero khôn, zombie chưa dồn Hero | 4001–4015 | 180 | 59,4% (52,1–66,3) |
| Thêm: zombie dồn vào một Hero | 4001–4015 | 180 | 48,3% (41,1–55,6) |
| Thêm: kỹ năng, leo nhiều lối | 4001–4015 | 180 | 47,2% (40,1–54,5) |
| Bản đó, hạt giống mới | 5001–5030 | 360 | 47,2% (42,1–52,4) |
| **Bản cuối, thêm nhặt đạn và bảo kê, hạt giống mới** | 6001–6015 | 180 | **47,2% (40,1–54,5)** |

| Hành vi | Trước | Bản cuối |
|---|---|---|
| Dao kết liễu mỗi vòng | 0,15 | 1,03 |
| Hero đánh khi có zombie trong 6 m | 77% thời gian | 99% |
| Lên bệ mỗi vòng | 47 | 61 |
| Hòm đạn nhặt mỗi vòng (tắt / bật, cùng hạt giống 6001–6015) | 1,7 | 2,3 |

Hộ Vệ và Lôi Kích hạ ít hơn trước mỗi lượt (5,8 → 5,2 và 3,7 → 3,0, đo ở hạt giống 5001–5030) vì zombie giờ vây Hero; Lưỡi Kiếm 2,6 → 3,0. Bớt cho zombie lui hồi máu làm người thắng 52,2%, nên giữ như cũ. Nhịp vòng không đổi: lây đầu ở giây 12, mở cửa sổ Hero ở giây 71.

Test: `tests/infectionBots.test.ts`, `tests/infectionTalk.test.ts`. Ảnh: `evidence/infection/hom_dan_*.png` (`node scripts/infection-crates-shot.mjs`).

## Cập nhật cùng ngày: 12 vòng và luân phiên

Người dùng yêu cầu: không ai làm zombie ban đầu hai vòng liên tiếp; không ai làm Boss lần hai khi còn người hợp lệ chưa làm; 12 vòng mỗi trận. Mặc định giờ là **M1, M2, M4, M9, M12**. M12 cũ ưu tiên số lượt trước nên chưa đảm bảo luật Boss; đã sửa để chọn Boss trước. Test 200 trận giả lập: 12 người làm 2 lần, 4 người làm 3 lần, 12 Boss khác nhau.

Đo bản này trên hạt giống **mới** 3001–3030, 360 vòng, bot đấu bot:

| Chỉ số | Kết quả |
|---|---|
| Người thắng | 169/360 = 46,9% (KTC 95%: 41,8–52,1) |
| Hòa | 0% |
| Lây đầu tiên / mở cửa sổ Hero, trung bình | 10,6 s / 65,7 s (vẫn sớm hơn mục tiêu) |
| Vòng xong trước giây 60 | 12,8% (9,7–16,6) |
| Người thắng khi có 1 / 2 / 3 Hero | 0 / 15,2 / 69,3% |
| Điểm TB: người / bị lây / zombie đầu | 16,6 / 6,6 / 5,0 |

Vòng xong sớm 12,8% cao hơn mức 8,1% đo ở lần chọn cờ, nên lợi ích của M9 về nhịp vòng **chưa được xác nhận**. Lệnh: `INF_ZONE=1 node scripts/infection-sim.mjs 360 3001 ket-qua.json 5` (mỗi trận nay 12 vòng). Vitest 911/911, `tsc` không lỗi. Các phần dưới là số đo của bản 9 vòng, chưa có M12.

## Bản chốt trước đó (9 vòng)

Người dùng chốt ngày 2026-12-26: map mới (M14) + cờ **M1, M2, M4, M9**. Đợt đo bộ cờ này trên hạt giống mới bị dừng trước khi chạy, nên con số 49,2% mới đúng trên hạt giống 1001–1040, cũng là bộ dùng để chọn cờ.

## Trước / sau, cùng hạt giống 1001–1040, 360 vòng mỗi bản

| Chỉ số | Mục tiêu | Trước (map cũ, tắt cờ) | Sau (đã chốt) | Đạt |
|---|---|---|---|---|
| Người thắng (KTC 95%) | 45–55% | 61,7% (56,5–66,5) | 49,2% (44,0–54,3) | Có, mép dưới KTC còn ngoài |
| Hòa | < 2% | 0,3% | 0% | Có |
| Lây đầu tiên, trung bình | giây 20–40 | 10,0 | 9,9 | **Không** |
| Mở cửa sổ Hero, trung bình | giây 100–140 | 62,6 | 66,7 | **Không** |
| Vòng xong trước giây 60 | báo thêm | 13,6% | 8,1% | |
| Vòng không ai bị lây | báo thêm | 0 | 0 | |
| Người thắng khi có 1 / 2 / 3 Hero | báo thêm | 4,2 / 18,8 / 87,1% | 0 / 11,4 / 76,6% | |
| Hero sống TB: Hộ Vệ / Lưỡi Kiếm / Sấm | báo thêm | 19,4 / 13,3 / 16,8 s | 18,0 / 11,8 / 13,2 s | |
| Điểm TB: người / bị lây / zombie đầu | báo thêm | 17,3 / 5,9 / 2,7 | 16,7 / 6,6 / 2,9 | |

Bản "trước" đo lại trên hạt giống mới 2001–2035 (315 vòng, dừng giữa chừng): người thắng 59,7% (54,2–65,0). Độ lệch về phe người lặp lại.

## Từng bước (hạt giống 1001–1040, 360 vòng mỗi bản)

| Bản | Người thắng (KTC 95%) |
|---|---|
| Map cũ, M1 | 60,3% (55,1–65,2) |
| Map cũ, M2 | 53,3% (48,2–58,4) |
| Map cũ, M4 | 64,4% (59,4–69,2) |
| Map cũ, M1+M2+M4 | 52,8% (47,6–57,9) |
| Như trên, hệ số đẩy 45/70% đúng file | 48,3% (43,2–53,5) |
| Map mới, M1+M2+M4 | 48,9% (43,8–54,0) |
| **Map mới, M1+M2+M4+M9** | **49,2% (44,0–54,3)** |
| Map mới, M1+M2+M4+M5 (chỉ mốc 7 giây) | 48,3% (43,2–53,5) |
| Map mới, M1+M2+M4+M11+M12 | 43,1% (38,0–48,2) |

Các khoảng tin cậy chồng nhau nhiều: ngoài M2, chưa đủ mẫu để nói từng thay đổi nhỏ làm lệch tỉ lệ thắng.

## Đề nghị cho từng cờ

| Cờ | Mặc định | Căn cứ |
|---|---|---|
| M1 trần lực đẩy | Bật | Khác file: giữ mức đẩy người dùng đã chốt (hệ số 1 ở mọi mức), nên hiện trần chưa đổi so với khi tắt. Có tác dụng nếu sau này hạ hệ số |
| M2 Lưỡi Kiếm và sàn tốc zombie | Bật | Giảm lệch rõ nhất: 61,7 → 53,3% |
| M4 giới hạn cùng chủng | Bật | Người dùng chốt; chưa thấy đổi tỉ lệ thắng rõ |
| M9 khóa lây lại | Bật | Vòng xong trước giây 60: 16,7 → 8,1%, tỉ lệ thắng giữ nguyên |
| M5 hồi sinh theo giai đoạn | Tắt | Mốc 7 giây không có tác dụng rõ; mốc 3 giây chưa đo |
| M11 điểm (M12 luân phiên đã bật sau đó, xem đầu báo cáo) | Tắt | Điểm zombie đầu 2,9 → 13,8, gần điểm người (15,1), nhưng bản này ra 43,1%. Chưa đo tách riêng |
| M3, M6, M7, M8, M10, M13 | Tắt | Đã làm và kiểm luật, chưa đo tỉ lệ thắng |

## Cách bật / tắt

- Địa chỉ trang: `?canbang=M1,M4` (chỉ các cờ này), `?canbang=tat` (tắt hết, về luật V4.1.1).
- Lưu trên máy: localStorage `diemNong.canBang`, cùng cách ghi.
- Mặc định: `BALANCE_DEFAULT` trong `src/game/infection/config.ts`. Số của từng mục ở `V42`. Online theo cờ của chủ phòng.
- M14 là sửa map, không có cờ.

## M14: map

Thêm lối nhảy lên Đài cao / Đỉnh đài, Bệ đá sân chầu, Bệ đá lối phụ, Bệ đá sân đông, Gờ tường đông; Cũi sắt có cửa sau phía đông; bot chỉ dồn tối đa 2 người ở năm chỗ cao. Đài cao từ hơn 1.000 giây đứng cho mỗi ca lây xuống 305 giây. **Bệ đá sân đông vẫn an toàn nhất** (1.269 giây mỗi ca lây).

## Kiểm thử

| Mục | Kết quả |
|---|---|
| Tắt mọi cờ | Giống hệt mã cũ 45/45 vòng (hạt giống 201–205, trước khi sửa map) |
| M1 | Đạt theo công thức (0,855 / 1,33 / 1,9 V với hệ số 45 / 70 / 100%). Không theo số 0,16 / 0,25 / 0,35 V của file |
| M2, M4 | Đạt, test và trong game |
| M3 | Đạt test; trong game Hộ Vệ trụ 4,15 giây trước 4 zombie thường |
| M5–M13 | Đạt test luật (`tests/infectionBalance.test.ts`) |
| Kết nối lại online | **Chưa thử** |
| Toàn bộ | `tsc` không lỗi; Vitest 903/903 |

Hạt giống đáng xem: 2023, 2026, 2035 trên map cũ, mỗi trận báo 1 lần bot kẹt. Không trận nào báo lỗi mã ở các đợt đo đã hoàn tất.

Ảnh: `evidence/infection/v42_m4_het_suat.png`, `evidence/infection/map/v42_*.jpg`.

## Lệnh

```
npx tsc --noEmit
npx vitest run
node scripts/infection-balance-check.mjs
INF_ZONE=1 node scripts/infection-sim.mjs 360 1001 ket-qua.json 5 "goc|FLAGS=" "chon|FLAGS=M1+M2+M4+M9"
```

Cột "trước" cần map cũ: `layout.ts` và `build.ts` trong `src/world/coLang/` ở commit 2b4f1f2.

## File đã sửa

- Luật: `src/game/infection/` (`config.ts`, `rules.ts`, `mode.ts`, `bots.ts`), `src/game/game.ts`
- Giao diện: `src/ui/infectionHud.ts`, `src/style.css`
- Map: `src/world/coLang/layout.ts`, `build.ts`
- Test và công cụ: `tests/infection.test.ts`, `tests/infectionBalance.test.ts`, `tests/coLang.test.ts`, `scripts/infection-sim.mjs`, `scripts/infection-balance-check.mjs`, `scripts/infection-map-shots.mjs`

## Chưa kiểm chứng

- Trận với người thật.
- Kết nối lại online khi các mốc thời gian đang chạy.
- Nhịp vòng: lây đầu tiên và cửa sổ Hero vẫn sớm hơn mục tiêu nhiều.
