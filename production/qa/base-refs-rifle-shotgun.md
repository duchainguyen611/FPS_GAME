# Mốc tham chiếu bản cũ 80c4bbe — súng trường + shotgun (2026-12-24)

Nguồn: worktree `C:\Users\Admin\AppData\Local\Temp\claude\s\451689085826\scratchpad\base` (commit 80c4bbe), Edge d3d11, map Huế, chất lượng low.

## 1. Bảng xuyên tay (fp-clip-check) — KHÔNG ĐO ĐƯỢC trên bản cũ

Lệnh (cwd = base): `SIDE=attack|defend TAG=base node <repo>/production/qa/tools/fp-clip-check.mjs ak47,galil,famas,m4a4,m4a1s,sg553,aug,nova,xm1014,sawedoff,mag7 idle,draw,reload,inspect,fire`

Kết quả nguyên văn, cả 2 phe, cả 55 ô (11 súng × 5 hành động): `<gun> <action> no hands`, phần TÓM TẮT rỗng.
Nguyên nhân: công cụ dò khối hộp `FingerHand_L/R` qua `g.viewmodel.guns.get(id).glb.hands`. Bản 80c4bbe chưa có rig tay đó
(tay nướng sẵn trong GLB, `src/game/viewmodel.ts`), nên không có điểm dò. Muốn có số so sánh cần một thước đo khác
(ví dụ đỉnh skinned mesh tay sau skinning), và thước đo đó sẽ không so trực tiếp được với số của bản mới.

| súng | idle | draw | reload | inspect | fire |
|---|---|---|---|---|---|
| cả 11 súng, cả 2 phe | n/a (no hands) | n/a | n/a | n/a | n/a |

## 2. Ảnh chuyển pha (đã có)

Công cụ: `production/qa/tools/base-refs-shots.mjs` (cwd = base, `SIDE`, `OUT`). Thời gian lấy từ `def.drawTime` / `def.reloadTime` của bản cũ.
- Rút súng: draw = 1000 ms với cả 11 súng → khung 800, 900, 1000, 1200 ms.
- Nạp cả băng (7 súng trường + mag7): pre200 (0,2 s trước khi bấm), 0, 10 %, 20 %, 80 %, 90 %, 100 %, +200 ms.
  T (ms): ak47 2450, galil 3000, famas 3300, m4a4 3050, m4a1s 3100, sg553 2800, aug 3800, mag7 2500.
- Nạp từng viên (nova 500, xm1014 450, sawedoff 550 ms/viên): nạp 3 viên (mag = đầy − 3), T = 3 × viên; thêm khung giữa viên ở k·viên ± 100 ms (k = 1, 2).

Bảng ảnh mỗi súng × phe × pha: `production/qa/evidence/base-refs/<gun>_<attack|defend>_<drawend|reload>.png` (44 tờ).
Khung gốc 800×460: `production/qa/evidence/base-refs/raw/` (300 ảnh), nhãn góc trái = ms tính từ lúc bấm.
