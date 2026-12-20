# Dựng lại hình khối súng (bản `_v2`)

Không ghi đè file gốc: chỉ xuất `<tên>_v2.glb`. Cờ ở `src/game/assets.ts`:
`GUN_V2` (cả người thứ ba + góc nhìn thứ nhất), `TP_V2` (chỉ người thứ ba). Tắt hết: `localStorage 'diem-nong-gun-v2' = 'off'`.

## Tệp
- `rebuild.py`: khung chung chạy trong Blender: đọc `public/assets/weapons/<súng>.glb`, các hàm dựng
  (`prism`, `box`, `cyl`, `tube`, `round_corners`, `circle`, `offset_path`, toạ độ glTF), gộp, bo cạnh,
  lấy màu đỉnh COLOR_0 từ mặt gốc gần nhất cùng vật liệu (để gunPaint vẫn tô), xuất GLB không texture.
  Giữ tên node / vật liệu / socket (Muzzle, LeftHandGrip, Eject, Magazine, MagWell, Sight).
- `<súng>_parts.py`: hình khối riêng từng khẩu: định nghĩa `build_body()` và `build_mag()`
  (băng đạn theo hệ cục bộ của node Magazine). Biến `HI` = bản góc nhìn thứ nhất (chi tiết hơn).
- `transplant.mjs`: thay mesh thân + băng của file FP gốc bằng mesh mới, giữ khung xương, clip, tay.
- `compact.mjs`: thu gọn GLB tĩnh không đổi hình (bỏ dữ liệu thừa, gộp đỉnh trùng, thêm indices).
- `matchpaint.mjs`: giữ màu sơn. gunPaint tô mỗi đỉnh = màu đích + (sáng đỉnh − trung bình phần đó) × 1.2; hình mới có
  tỉ lệ đỉnh khác nên trung bình lệch → mặt chính sáng/tối hơn gốc. Dịch đều màu đỉnh KHÔNG sửa được (độ lệch giữ nguyên).
  Script ghi `extras.paintMean` (trung bình của primitive cùng mesh + vật liệu ở bản gốc) vào từng primitive v2, không đổi màu
  đỉnh; gunPaint.ts dùng số này thay trung bình tự tính. Chạy cho TP và cả hai FP sau khi xuất / ghép:
  `node tools/weapon-rebuild/matchpaint.mjs <súng> <gốc.glb> <v2.glb>` (ghi đè v2, chạy lại nhiều lần vẫn đúng).
- Khung dùng chung trong `rebuild.py`: `tube` (ống rỗng), `sector`, `birdcage` (lồng chống chớp), `scope` (ống ngắm).
  `m4a1s_parts.py` dùng lại `m4a4_parts.py` qua `CFG` (họ AR-15).

## Chạy (ví dụ m4a4; Blender ở D:\Blender\blender.exe)
```
blender --background --python tools/weapon-rebuild/rebuild.py -- m4a4 fp <tmp>/m4_fp.glb
blender --background --python tools/weapon-rebuild/rebuild.py -- m4a4 tp public/assets/weapons/m4a4_v2.glb
node tools/weapon-rebuild/transplant.mjs public/assets/fp/police/m4a4.glb <tmp>/m4_fp.glb public/assets/fp/police/m4a4_v2.glb m4a4_body,m4a4_mag
node tools/weapon-rebuild/transplant.mjs public/assets/fp/thief/m4a4.glb  <tmp>/m4_fp.glb public/assets/fp/thief/m4a4_v2.glb  m4a4_body,m4a4_mag
node tools/weapon-rebuild/compact.mjs public/assets/weapons/mp5sd.glb public/assets/weapons/mp5sd_v2.glb
```
Ngân sách: TP ≤100 KB (~1.5–3k tam giác), FP ≤1 MB (~6–12k).

## Chụp kiểm tra
- `node scripts/weapon-realism-shots.mjs <before|after> <súng> <on|off>`: FP hai phe (idle, inspect, fire, reload), FOV, vị trí tay, TP, icon cửa hàng.
- `node scripts/weapon-reload-side.mjs <súng> <on|off>`: camera phụ nhìn tay + băng suốt clip Reload.
- `node scripts/weapon-color-compare.mjs <súng>...`: ghép ảnh trước / sau (tp_side, tp_34, shop_icon, fp_police_idle) → `compare_color.png`.

Lưu ý: đừng sửa `src/` khi đang chụp: Vite nạp lại trang giữa chừng làm ảnh trống.
