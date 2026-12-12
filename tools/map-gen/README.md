# Bộ sinh map Hà Nội / Sài Gòn

Map `public/assets/map/map_ha_noi.glb` và `map_sai_gon.glb` được dựng hoàn toàn bằng code Python trong thư mục này
(lưới 32 × 32 ô, mỗi ô 4 m; hàng 0 ở phía Bắc, tức −Z). Huế là map khác, không sinh từ đây.

## Sửa bố cục

Bố cục nằm ở hàm `layout()`:

- Hà Nội: `map_hanoi3.py`
- Sài Gòn: `map_saigon5.py` (bản thi đấu v5, lưới 42×42; `map_saigon3.py` là bản cũ, giữ để tham khảo)

Các lệnh trên lưới (xem `citykit2.py`):

| Lệnh | Tác dụng |
| --- | --- |
| `carve(r0, r1, c0, c1, ký_tự, độ_cao)` | Đục ô đi được |
| `ramp_(r0, r1, c0, c1, 'r', từ, tới, 'stairs')` | Dốc hoặc cầu thang dọc theo hàng |
| `cover(r0, r1, c0, c1, ký_tự, độ_cao, khoảng_trống)` | Lối có mái (`i`) hoặc hầm thấp (`c`) |
| `no_rail.add((r, c, 'N'\|'S'\|'W'\|'E'))` | Bỏ lan can ở mép cao để nhảy xuống được |

Ký tự ô:

| Ký tự | Nghĩa |
| --- | --- |
| `#` | Nhà |
| `.` | Phố |
| `h` | Ngõ |
| `p` | Quảng trường |
| `A`, `B` | Khu bom |
| `D` | Xuất phát Cảnh sát |
| `T` | Xuất phát Ăn trộm |
| `w` | Nước |
| `b` | Cầu |
| `k` | Đường tàu |

Đồ vật (sạp, cây, tàu, đèn lồng…) đặt theo ô trong `props()` và `themed()`. Đổi bố cục thì phải dời đồ vật theo.

## Sinh lại và đưa vào game

```sh
cd tools/map-gen
PYTHONDONTWRITEBYTECODE=1 python -c "import map_hanoi3; map_hanoi3.main()"   # ghi public/assets/map/map_ha_noi.glb
cd ../..
node scripts/import-map.mjs public/assets/map/map_ha_noi.glb src/world/maps/haNoi.json
node scripts/map-holes.mjs --map=ha_noi --write    # hộp bù lỗ va chạm
npm run gen:lineups -- ha_noi                      # điểm ném lựu của bot
npm run sim -- 12 --map=ha_noi                     # bot đánh thử
```

Đặt `MAP_OUT=<thư mục>` để ghi file .glb ra chỗ khác.

Cần Python 3 có `numpy` và `Pillow`. Biển hiệu dùng font DejaVu, không có thì dùng Arial của Windows.

Nếu sinh từ bố cục cũ mà ra khác file trong git, đó thường là do khác font chữ.

## Nguồn gốc

Bộ code này lấy từ thư mục `DiemNong-Assets` cũ (bỏ khỏi repo ở commit `aa332ba`). Ở bản gốc, nó sinh lại đúng
từng byte file map Hà Nội trước bản thi đấu thử.
