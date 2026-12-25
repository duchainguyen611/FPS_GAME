# Đại Dịch V4.1.1: báo cáo bàn giao (2026-12-26)

## Bật / quay về V4
- Mặc định là V4.1.1. Về V4: mở trang với `?daidich=4`, hoặc đặt localStorage `diemNong.daiDich` = `4`. Chơi online thì theo bản của chủ phòng.

## Tệp chính
- Luật, số liệu: `src/game/infection/config.ts`, `rules.ts`, `mode.ts`, `orbs.ts`
- Bot: `bots.ts`, `tactics.ts`, `hops.ts`; lời nói: `talk.ts`, `src/ai/soloTalk.ts`
- Hình: `creature.ts`, `visuals.ts`, `morph.ts`, `vmCreature.ts`, `src/game/portraits.ts`
- Giao diện: `src/ui/infectionHud.ts`, `src/style.css`; map: `src/world/coLang/`

## Ca kiểm thử 01–20
- Chạy trong trận thật (`scripts/infection-cases.mjs`), đạt hết: 01, 02, 03, 04, 06, 07, 09, 10, 11, 14, 16, 17, 18.
- Chỉ kiểm bằng unit test (`tests/`), đạt: 05, 08, 12, 13, 19, 20.
- Hòm đạn: 3 đợt, tổng 30 hòm; hai người tranh một hòm thì 1 người được; hết vòng dọn sạch.

## Cân bằng (bot đấu bot)
| Lần đo | Số vòng | Người thắng | KTC 95% | Vòng dài TB |
|---|---|---|---|---|
| V4.1.1, hạt giống 100–211, trước khi sửa map | 1008 | 53,8% | 50,7–56,8% | khoảng 60 giây |
| V4.1.1, hạt giống 100–111, sau khi sửa va chạm map | 108 | 54,6% | 45,2–63,7% | 61,2 giây |
| V4, hạt giống 100–211 | 1008 | 48,3% | 45,2–51,4% | 159,5 giây |

- Theo số Hero đã ra (108 vòng): 1 Hero thắng 0/7, 2 Hero 4/32, 3 Hero 55/66. Kết quả phụ thuộc nhiều vào việc người có đủ 3 Hero hay không.
- Không có hạt giống nào làm trận bị kẹt hoặc hoà trong 108 vòng cuối.
- Đây là bot đấu bot, không thay được người thật chơi.

## Ảnh
- Hiệu ứng, kỹ năng: `production/qa/evidence/infection/fx/`, `creatures/`
- Giao diện: `production/qa/evidence/job-b-2026-12-25/hud_*.png`, `ui_shop_*.png`
- Dáng quái vật so với bản trước: giữ nguyên; khác biệt duy nhất là tay người thừa đã được ẩn.

## Chưa kiểm được
- Người thật chơi trọn trận; nghe bằng tai giọng đếm, tiếng gầm, giọng radio; hai máy thật qua mạng (mới thử hai trình duyệt trên cùng một máy).
