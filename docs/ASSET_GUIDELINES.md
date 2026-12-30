# Điểm Nóng — Hướng dẫn tài nguyên

Áp dụng cho: weapon-agent, character-agent, animation-agent, map-agent, graphics-agent, audio-agent · Cập nhật: 2026-12-18

## 1. Luật bảo toàn (bắt buộc)
1. **Không ghi đè, không xóa** file trong `public/assets/`, `DiemNong_5v5_V4/`, `character-backup-*/`.
2. Bản sửa dùng tên mới: `<tên>_v2.glb`, `<tên>_v3.glb`. Đổi đường dẫn trong mã chỉ sau khi lead-agent duyệt và có ảnh so sánh.
3. Bản cũ chỉ được gỡ khỏi repo khi người dùng đồng ý bằng lời rõ ràng, và vẫn còn trong lịch sử Git.
4. Không sửa tài nguyên 3D trong Giai đoạn 0.

## 2. Định dạng
| Loại | Định dạng | Ghi chú |
| --- | --- | --- |
| Mô hình | glTF 2.0 nhị phân `.glb` | Một file một tài nguyên; texture nhúng |
| Texture rời | `.jpg` (màu), `.png` (có alpha) | Cạnh là lũy thừa 2, tối đa 2048 |
| Hoạt ảnh | Trong `.glb` | Bộ dùng chung `tp_animations.glb` |
| Âm thanh (nếu thêm) | `.ogg` hoặc `.mp3` | Hiện âm thanh được tổng hợp bằng mã |

## 3. Quy ước đặt tên
- Chữ thường, gạch dưới, không dấu: `police_dac_nhiem.glb`, `thief_so_mi_hoa.glb`, `map_ha_noi.glb`, `luu_khoi.glb`.
- Tiền tố phe: `police_` (Phòng thủ), `thief_` (Tấn công). Thư mục góc nhìn thứ nhất: `fp/police/`, `fp/thief/`.
- Tên hiển thị tiếng Việt có dấu nằm trong mã (`weapons.ts`, `appearance.ts`), không nằm trong tên file.

## 4. Chuẩn kỹ thuật
- **Đơn vị:** 1 đơn vị = 1 mét. Trục Y hướng lên. Nhân vật đứng ở gốc, mặt hướng theo quy ước của `tp_animations.glb`.
- **Nhân vật:** cùng khung xương và tên xương với `tp_animations.glb`; tối đa 4 ảnh hưởng xương mỗi đỉnh; vật liệu PBR (`MeshStandardMaterial`).
- **Súng:** gốc ở tay cầm; nòng hướng theo quy ước của súng có sẵn; có điểm đầu nòng (muzzle) cho lửa đầu nòng.
- **Map:** hộp va chạm sinh bằng `scripts/import-map.mjs` / `import-mesh-map.mjs` vào `src/world/maps/*.json`; sau khi đổi hình học phải chạy `map-holes` và `npm run gen:lineups`.
- **Ngân sách:** theo `docs/PERFORMANCE_BUDGET.md` §2.

## 5. Kiểm tra trước khi nộp
- [ ] Tên file mới, không trùng file gốc.
- [ ] Đo kích thước file và số tam giác (số thật, ghi lệnh).
- [ ] Tải được trong game, không lỗi console.
- [ ] Ảnh thật trong `production/qa/evidence/<việc>/`.
- [ ] Ghi nguồn và giấy phép (§6).

## 6. Nguồn và giấy phép
Mỗi tài nguyên đưa vào game phải có dòng trong bảng dưới. Tài nguyên chưa rõ nguồn: đánh dấu `CHƯA XÁC MINH`, không phát hành rộng cho tới khi người dùng xác nhận.

| Nhóm | Nguồn | Giấy phép | Trạng thái |
| --- | --- | --- | --- |
| Nhân vật + hoạt ảnh (gói V4; bản trong game `tp_animations.glb` đo được 75 clip) | `DiemNong_5v5_V4/` | Chưa ghi | CHƯA XÁC MINH |
| Mô hình súng `public/assets/weapons/`, `fp/` | Chưa ghi | Chưa ghi | CHƯA XÁC MINH |
| Map Hà Nội, Sài Gòn | Sinh bằng `tools/map-gen/` (tự làm) | Của dự án | Đã biết nguồn |
| Map Huế | Sinh từ `src/world/hue/` + `map_hue.glb` | Của dự án / chưa ghi cho GLB | CẦN XÁC MINH phần GLB |
| Map Đà Nẵng | `DaNang.glb` / `map_da_nang.glb` | Chưa ghi | CHƯA XÁC MINH |
| Ảnh bề mặt Vượt ải `public/assets/tex/vuot-ai/` | ambientcg.com, mã ảnh ghi trong `scripts/pack-vuot-ai-skins.py` | CC0 1.0 | Đã biết nguồn |
| Phông chữ Saira Semi Condensed `public/assets/fonts/` | github.com/google/fonts, mục `ofl/sairasemicondensed` | SIL OFL 1.1, kèm `OFL.txt` | Đã biết nguồn |
| Tiếng quái con, giọng nói của boss Vượt ải và quái vật Đại Dịch `public/assets/audio/creatures/` | Bản ghi loài vật thật; giọng đọc bằng mô hình mở Kokoro-82M rồi đổi sang giọng mẫu người dùng đưa (`monster_voice.mp3`, Pixabay) bằng mô hình mở Chatterbox; danh sách trong `NGUON.txt` cùng thư mục; dựng bằng `tools/creature-voices/` | Apache 2.0 (Kokoro), MIT (Chatterbox), Pixabay Content License (không phát tán riêng bản thu gốc), CC0, phạm vi công cộng, CC BY 2.5 / 3.0 / 4.0 (phải giữ `NGUON.txt` để ghi công) | Đã biết nguồn |
| Texture `public/assets/tex/` | Chưa ghi | Chưa ghi | CHƯA XÁC MINH |

## 7. Bản sắc
Trang phục, biển hiệu, công trình và đồ vật mang nét đô thị Việt Nam. Không dùng mô hình, logo hay nhân vật lấy từ game khác.
