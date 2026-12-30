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
| FPS trên card tích hợp thật, VRAM | **CHƯA ĐO** (máy đo chỉ có RTX 3060) | G0-08 |
| Số tam giác mọi tài nguyên | **CHƯA ĐO** | G0-04, G0-05, G0-07 |

### Mức Thấp, đo 2026-12-30
Máy đo: Ryzen 5 5600X, RTX 3060, cửa sổ 1366×768 (vẽ 1024×576), bản dev. GPU: đồng hồ GPU, số giữa của 4 hướng nhìn, trước → sau khi có bản shader nhẹ. FPS: CPU bị hãm chậm 3 lần nhưng card vẫn là RTX 3060, nên chỉ nói lên phía CPU.
| Chế độ | Lệnh vẽ | GPU ms/khung | FPS khi hãm CPU 3 lần |
| --- | --- | --- | --- |
| Đặt lõi, Cung Đình | 137 | 1,33 → 0,73 | 53 |
| Đặt lõi, Phố Biển | 143 | 0,99 → 0,89 | 77 |
| Đặt lõi, Ngõ Nhỏ / Thành Phố | — | — | 73 / 83 |
| Vua súng / Tử chiến | — | — | 39 / 44 |
| Đấu đội | 93 | 0,96 → 0,82 | 65 |
| Đại Dịch | 104 | 0,99 → 1,02 | 65 |
| Vượt ải 1 / 12 | 95 / 125 | 0,71 → 0,65 / 1,01 → 0,80 | 85 / 86 |

Bấm vào Vượt ải (hãm CPU 3 lần, đo xen kẽ trong cùng một trang): dựng lại 12 boss 2.999–3.097 ms, lấy boss từ kho 621–730 ms; khung đứng dài nhất 3,5–3,6 giây → 0,9–1,2 giây.

Vào sảnh 28–29 giây. Bộ nhớ JavaScript sau khi dọn: 1.404 MB, trong đó 510 MB là hình khối của 8 bản đồ dựng sẵn.

## 4. Cách đo
- Đồ họa: `node scripts/gfx-cost.mjs --map=<map> --q=<mức> --rounds=3` (đo xen kẽ, lấy trung vị).
- CPU AI: `npm run sim -- 5 --profile --map=<map>`.
- Bộ nhớ: bộ đo heap của `npm run playtest`; GC: `SIM_TRACE_GC=1 npm run sim`.
- FPS thật: trình duyệt có GPU thật, bật bộ đếm FPS trong cài đặt, F3 để lấy tên card. Headless SwiftShader **không** cho FPS người chơi.

## 5. Công cụ còn thiếu
Đo GPU từng pass (Spector.js / RenderDoc), đo VRAM, ghi FPS tự động trên GPU thật, đếm tam giác hàng loạt (có thể dựng từ `scripts/lib/glbTris.mjs`).
