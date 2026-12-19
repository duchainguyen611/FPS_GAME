# Điểm Nóng — Ngân sách hiệu năng

Chủ: performance-agent · Cập nhật: 2026-12-18

> **Trạng thái:** các con số ở §2 là **mục tiêu đề xuất, chờ người dùng duyệt**, không phải kết quả đo.
> Số đã đo thật nằm ở §3. Mọi ô `CHƯA ĐO` phải được lấp bằng đo thật ở việc G0-08.

## 1. Máy chuẩn
| Hạng | Mô tả | Mức đồ họa mục tiêu |
| --- | --- | --- |
| Thấp | Laptop card tích hợp (Intel UHD / Iris Xe), 8 GB RAM, 1366×768 hoặc 1080p hạ độ phân giải vẽ | Thấp |
| Trung bình | Card rời phổ thông (GTX 1650 tầm), 16 GB RAM, 1080p | Cao |
| Cao | Card rời tầm trung–cao, 1080p–1440p | Cực cao |
Máy cụ thể dùng để đo phải được ghi tên GPU/CPU trong mỗi báo cáo.

## 2. Mục tiêu (đề xuất)
| Chỉ số | Thấp | Trung bình | Cao |
| --- | --- | --- | --- |
| FPS trung bình trong giao tranh | ≥ 60 | ≥ 120 | ≥ 144 |
| Frame time p99 | ≤ 25 ms | ≤ 12 ms | ≤ 10 ms |
| Draw call mỗi khung | ≤ 800 | ≤ 1.500 | ≤ 2.000 |
| CPU mô phỏng + AI mỗi nhịp 60 Hz (10 bot) | p99 ≤ 4 ms | p99 ≤ 3 ms | p99 ≤ 3 ms |
| JS heap sau GC, sau 10 vòng | không tăng quá 10% so với vòng 1 | như trên | như trên |
| Thời gian tải map (đã có cache) | ≤ 10 s | ≤ 6 s | ≤ 4 s |

Ngân sách tài nguyên (đề xuất):
| Loại | Tam giác | Kích thước file |
| --- | --- | --- |
| Nhân vật | ≤ 15.000 | ≤ 300 kB |
| Súng người thứ ba | ≤ 5.000 | ≤ 100 kB |
| Súng/tay góc nhìn thứ nhất | ≤ 20.000 | ≤ 1 MB |
| Map | CHƯA ĐỊNH — cần đo hiện trạng | ≤ 20 MB (Huế, Hà Nội, Sài Gòn hiện đạt; Đà Nẵng vượt) |
| Bundle JS `play` (gzip) | — | ≤ 1 MB |

## 3. Đã đo (2026-12-18)
| Chỉ số | Giá trị | Cách đo |
| --- | --- | --- |
| Chunk `play` | 4.077,98 kB (gzip 939,88 kB) | `npx vite build` |
| `map_da_nang.glb` | 45.144.456 byte | `ls -la` |
| `DaNang.glb` | 36.595.580 byte | `ls -la` |
| `map_ha_noi.glb` | 14.933.844 byte | `ls -la` |
| `map_sai_gon.glb` | 14.921.256 byte | `ls -la` |
| `map_hue.glb` | 7.163.348 byte | `ls -la` |
| Nhân vật (10 file) | 89.360 – 124.040 byte | `ls -la` |
| `tp_animations.glb` | 1.388.152 byte | `ls -la` |
| FPS, frame time, draw call, CPU AI, heap, VRAM, thời gian tải | **CHƯA ĐO** | G0-08 |
| Số tam giác mọi tài nguyên | **CHƯA ĐO** | G0-04, G0-05, G0-07 |

## 4. Cách đo
- Đồ họa: `node scripts/gfx-cost.mjs --map=<map> --q=<mức> --rounds=3` (đo xen kẽ, lấy trung vị).
- CPU AI: `npm run sim -- 5 --profile --map=<map>`.
- Bộ nhớ: bộ đo heap của `npm run playtest`; GC: `SIM_TRACE_GC=1 npm run sim`.
- FPS thật: trình duyệt có GPU thật, bật bộ đếm FPS trong cài đặt, F3 để lấy tên card. Headless SwiftShader **không** cho FPS người chơi.

## 5. Công cụ còn thiếu
Đo GPU từng pass (Spector.js / RenderDoc), đo VRAM, ghi FPS tự động trên GPU thật, đếm tam giác hàng loạt (có thể dựng từ `scripts/lib/glbTris.mjs`).
