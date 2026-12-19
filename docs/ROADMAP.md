# Điểm Nóng — Lộ trình

## Giai đoạn hiện hành

**GIAI ĐOẠN 0 — Thiết lập agent, khảo sát, lập kế hoạch.** Bắt đầu 2026-12-18.
Agent chỉ đọc, đo, chạy test và viết báo cáo. Không sửa gameplay, không sửa tài nguyên 3D, không sửa `src/`, `tests/`, `scripts/`, `tools/`, `public/assets/`.
Chỉ người dùng được chuyển sang giai đoạn tiếp theo (sửa dòng tiêu đề này).

## Giai đoạn 0 — Thiết lập (đang chạy)
| Mã | Việc | Agent | Trạng thái |
| --- | --- | --- | --- |
| G0-01 | Tạo 11 agent, AGENTS.md, tài liệu docs | lead | Xong 2026-12-18 |
| G0-02 | Build + test mốc | lead | Xong: tsc 0, vite build 0, 480/480 test |
| G0-03 | Đưa `.claude/agents/`, `AGENTS.md`, `docs/` vào Git | lead | Chờ người dùng cho phép commit |
| G0-04 | Kiểm kê súng: đủ mô hình 3P/FP hai phe, clip, kích thước | weapon | Chưa làm (chỉ đọc) |
| G0-05 | Kiểm kê nhân vật: tam giác, xương, so với gói V4 | character | Chưa làm |
| G0-06 | Liệt kê clip và thời lượng trong `tp_animations.glb`, lệch với luật | animation | Chưa làm |
| G0-07 | Quét va chạm 4 map, so với `production/qa/*.json` | map | Chưa làm |
| G0-08 | Đường mốc hiệu năng: bundle, `gfx-cost` 4 map, `sim --profile` | performance | Chưa làm |
| G0-09 | Sơ đồ gói tin online, danh sách rủi ro | network | Chưa làm |
| G0-10 | Bảng sự kiện âm và so với `config.SOUND` | audio | Chưa làm |
| G0-11 | Ma trận phủ test, playtest mốc 10 lượt | qa | Chưa làm |
| G0-12 | Ảnh mốc đồ họa 4 map × 4 mức | graphics | Chưa làm |
| G0-13 | Đánh giá ranh giới `game.ts`, đề xuất tách file để giảm xung đột | gameplay + lead | Chưa làm |

Các việc G0-04 → G0-13 chỉ đọc nên chạy song song được trên cùng thư mục, miễn là mỗi agent ghi báo cáo vào file riêng `production/qa/g0/<agent>.md`.

## Giai đoạn 1 — Ổn định (đề xuất, chờ duyệt)
- Sửa lỗi tìm thấy ở G0 theo mức nghiêm trọng.
- Test hai trang cho online (network + qa).
- Tách `game.ts` theo ranh giới đã duyệt ở G0-13 (gameplay, tuần tự, không song song).
- Tách chunk / tải lười tài nguyên map (performance đề xuất, graphics/lead thực hiện).

## Giai đoạn 2 — Chất lượng hình và cảm giác (đề xuất)
- Hoạt ảnh: khớp clip đặt/gỡ bom, giảm trượt chân, cân nhắc IK chân.
- Viewmodel: hoàn thiện clip thiếu.
- Âm thanh: che âm theo độ dày, phân biệt tầng.
- Đồ họa: tinh chỉnh PBR từng map trong ngân sách.

## Giai đoạn 3 — Online (đề xuất)
- Bù trễ phát bắn, xử lý host thoát, đo băng thông. Mọi việc về máy chủ (TURN, dedicated) cần người dùng cho phép.

## Quy tắc thay đổi lộ trình
Chỉ lead-agent sửa file này và chỉ khi người dùng đồng ý. Mỗi việc có mã để commit tham chiếu (`Task: G0-04`).
