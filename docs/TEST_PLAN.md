# Điểm Nóng — Kế hoạch kiểm thử

Chủ: qa-agent · Cập nhật: 2026-12-18

## 1. Mốc hiện tại (đo thật 2026-12-18)
| Kiểm tra | Lệnh | Kết quả |
| --- | --- | --- |
| Kiểm kiểu | `npx tsc --noEmit` | Thoát 0 |
| Unit test | `npx vitest run` (từ `D:\Code\FPSGame\FPS_GAME`) | **64 file, 480 test pass**, 38,26 s |
| Đóng gói | `npx vite build --outDir <tạm>` | Thoát 0 |
| Playtest bot | `npm run playtest` | CHƯA CHẠY trong mốc này |
| Mô phỏng trận | `npm run sim` | CHƯA CHẠY trong mốc này |

Ghi chú: thư mục làm việc có thay đổi chưa commit (src/ai, src/game…). Mốc trên đo trên thư mục làm việc, không phải commit `2dfd030`.

## 2. Các tầng kiểm thử
| Tầng | Công cụ | Khi nào chạy | Cổng |
| --- | --- | --- | --- |
| T1 Kiểm kiểu | `tsc --noEmit` | Mọi thay đổi | Chặn |
| T2 Unit | Vitest `tests/**/*.test.ts` | Mọi thay đổi | Chặn |
| T3 Đóng gói | `vite build` | Mọi thay đổi trước tích hợp | Chặn |
| T4 Playtest bot ngắn | `npm run playtest -- --trials=10 --ticks=900` | Thay đổi gameplay, AI, map, va chạm, mạng | Chặn nếu có phát hiện mới đã xác nhận |
| T5 Vòng đầy đủ | `npm run playtest -- --trials=4 --full-round --ticks=10000` | Thay đổi luật trận, bom, kinh tế | Chặn |
| T6 Cân bằng | `npm run sim:balance` | Thay đổi map, kinh tế, vũ khí | Cảnh báo |
| T6b Đồng đội bot | `node scripts/bot-choi-thu.mjs`, thêm `--cu` để so | Thay đổi não bot | Cảnh báo |
| T6c 10 bot đấu nhau | `node scripts/bot-10.mjs`, thêm `--cu` để xem bản đã commit, `--dau` để não mới đấu não đã commit | Thay đổi não bot, lưới đi lại | Cảnh báo |
| T7 Quét map | `map-holes`, `trap-scan`, `float-hole-scan` | Thay đổi hình học | Chặn nếu có lỗ mới |
| T8 Ảnh bằng chứng | script `*-shots.mjs` | Thay đổi người chơi nhìn thấy | Chặn (ảnh phải tồn tại) |
| T9 Hiệu năng | `gfx-cost.mjs`, `sim --profile` | Đồ họa, AI, hoạt ảnh | Chặn nếu vượt ngân sách |
| T10 Online | Hai trang Playwright host + khách | Thay đổi `src/net/`, trạng thái nhân vật | **Chưa có công cụ** — cần dựng (G1) |
| T11 Người chơi thử | Người thật | Cảm giác bắn, âm thanh, hoạt ảnh | Ghi chú, không tự động hóa |

## 3. Bằng chứng theo loại việc
| Loại | Bằng chứng bắt buộc | Nơi lưu |
| --- | --- | --- |
| Logic (công thức, máy trạng thái) | Unit test pass | `tests/` |
| Liên hệ thống | Test tích hợp hoặc playtest có log | `.scratch/playtest/` + tóm tắt trong báo cáo |
| Hình / cảm giác | Ảnh thật trước/sau | `production/qa/evidence/<việc>/` |
| UI | Ảnh mỗi màn hình đã chạm | `production/qa/evidence/<việc>/` |
| Hiệu năng | JSON số đo + thông tin máy | `production/qa/evidence/perf/` |

## 4. Luật trung thực
- Ghi kết quả bằng cách trích nguyên văn dòng tổng kết của công cụ.
- Không chạy được thì ghi `CHƯA CHẠY` hoặc `KHÔNG ĐÁNH GIÁ ĐƯỢC` và lý do. Không ghi "pass" khi chưa chạy.
- Không xóa, `skip` hay nới test để qua cổng.
- Test mới phải tất định: seed cố định, không đọc giờ thật.

## 5. Chỗ trống đã biết
- Chưa có test online hai máy (T10).
- Chưa có kiểm tra GLB tự động (kích thước, tam giác, tên xương) — có `scripts/lib/glbTris.mjs` làm nền.
- Chưa có đo FPS trên GPU thật tự động (Playwright đang dùng SwiftShader).
- Chưa có test âm thanh (Web Audio cần tách hàm thuần).
