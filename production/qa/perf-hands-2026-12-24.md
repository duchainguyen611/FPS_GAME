# Đo và sửa lag tay góc nhìn thứ nhất — 2026-12-24

Lúc đo máy đang bận: CPU khoảng 76 %, 33 tiến trình node/msedge của các agent khác chạy cùng lúc. FPS giữa các lượt
lệch nhiều (bản cũ cũng dao động từ 149 xuống 61 FPS), nên số FPS chỉ để tham khảo. Số ms render ổn định hơn.

## Nguồn lag (đo bằng CPU profile CDP, Edge, chạy draw-reload-perf 15 s)
- `Object3D.updateMatrixWorld` tự nó chiếm 36,3 % mẫu, `multiplyMatrices` 10,6 %. `ViewModel.update` chiếm 26,7 % tổng thời gian.
- Nguyên nhân: `prebuild` dựng sẵn khoảng 40 khẩu làm con của `root`. Mỗi khung `root.updateMatrixWorld(true)` chạy 3 lần,
  thêm một lần lúc vẽ cảnh. Three.js đi qua cả các con đang ẩn, nên mỗi lần đều tính lại ma trận cho toàn bộ cây
  xương/khối tay 5 ngón của mọi khẩu đang ẩn.
- `FpHands.update` không phải thủ phạm chính: chỉ 4,9 % tổng thời gian, trung bình 0,35 ms/khung (p99 1,2 ms).
  `unclip`, `fingerInside` và `magGrip` chạy lúc dựng tay (có cache), không chạy mỗi khung.

## Sửa (src/game/viewmodel.ts)
- Thêm `skipHiddenMatrices()`: nhóm của khẩu đang ẩn bỏ qua `updateMatrixWorld`. Khi hiện lại, lượt cập nhật kế tiếp
  (force) tính lại đủ ma trận. Khẩu ẩn vốn không được vẽ, nên hình ảnh không đổi.
- Không sửa fpHandRig.ts, fpReload*.ts hay logic động tác.

## Số đo
Rút + nạp liên tục (draw-reload-perf 15 s, một lượt mỗi bản):
| | render ms/khung | FpHands ms (p99) | khung max |
|---|---|---|---|
| trước sửa | 4,27 | 0,35 (1,2) | 191,6 ms |
| sau sửa | 2,43 | 0,34 (1,0) | 58,4 ms |

Đứng yên (idle-perf 12 s, xen kẽ 3 lượt; cũ = worktree HEAD, mới = bản đã sửa):
| lượt | cũ FPS / render ms | mới FPS / render ms |
|---|---|---|
| 1 | 149 / 3,70 | 125 / 3,47 |
| 2 | 133 / 3,30 | 73 / 4,50 |
| 3 | 61 / 4,17 | 140 / 3,31 |
Render của bản mới nay ngang bản cũ (trước khi sửa: 7,3–10,4 ms). FPS dao động theo tải máy ở cả hai bản.
Số draw call 90 hay 380 xuất hiện ở CẢ bản cũ, tuỳ hướng nhìn lúc vào trận, nên không phải lỗi mới.

## Kiểm tra
- `npx tsc --noEmit`: sạch. Vitest fpHands/fpReload/viewmodel: 73/73 đạt.
- fp-clip-check (attack, sau sửa): ak47 reload 0/34, draw 0/45; glock18 reload 3/89, draw 0/93; m249 reload 2/64 (đỉnh 59),
  draw 1/59; nova reload 0/92, draw 0/91. Không chạy lượt "trước" cùng cây mã: bản sửa chỉ đụng tới khẩu đang ẩn,
  không đổi khẩu đang hiện, nên không thể làm đổi số đè. Các điểm đè còn lại (glock/m249) thuộc phần động tác.

## Bổ sung: nạp sẵn shader và tách khung khựng
- `ViewModel.prebuild` dựng thêm 3 khối nhỏ dùng vật liệu tương đương với vật liệu tạo lúc chơi: Standard không map
  (thân bật lửa, viên đạn shotgun), Basic trong suốt (lửa) và Basic đặc (lõi lửa). Lượt `precompileScene` sẵn có sẽ biên dịch
  luôn shader của chúng. `hideAll` gỡ nhóm này ra nhưng không dispose vật liệu, vì dispose sẽ nhả chương trình shader vừa biên dịch.
- Ghi lại các khung trên 35 ms khi rút + nạp liên tục (2 lượt × 15 s, máy vẫn bận). Mỗi khung ghi số chương trình shader mới
  (`renderer.info.programs`) và mức thay đổi heap JS:
  - lượt 1: 10 khung, từ 37 đến 163 ms;
  - lượt 2: 8 khung, từ 37 đến 46 ms;
  - mọi khung đều có dProg = 0, heap không tụt (0 đến +0,9 MB).
  - Vậy các khung này không do biên dịch shader lần đầu, cũng không do GC. Phần JS chỉ khoảng 3 ms/khung (render 2,4–3,2 ms,
    FpHands 0,43–0,46 ms), nên nhiều khả năng là do CPU/GPU đang bị các tiến trình khác chiếm. Chưa kiểm chứng: cần đo lại khi máy rảnh.
- Vitest 73/73 đạt, tsc sạch.

## Còn lại
- Đo lại khung tối đa khi máy rảnh, để xác nhận khung khựng là do máy bận.
