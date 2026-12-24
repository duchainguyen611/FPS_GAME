# Ảnh mốc bản cũ (80c4bbe): súng bắn tỉa, súng máy, lựu đạn, bom

Nguồn: worktree base ở commit 80c4bbe, map Huế, chất lượng low, Edge (ANGLE d3d11), 1280x720, chạy theo thời gian thật.

## 1. Đo tay xuyên súng: không đo được
Đã chạy `SIDE=attack|defend TAG=base node production/qa/tools/fp-clip-check.mjs ssg08,awp,g3sg1,scar20,m249,negev,luuNo,luuChop,luuKhoi,luuChay,luuMoi,bomb idle,draw,reload,inspect,fire` với cwd = base.
Mọi hàng đều in `no hands`, vì bản cũ không có khung tay `FingerHand_L/R` (grep `FingerHand|hands` trong base `src/game/viewmodel.ts` không ra kết quả nào).
=> Bản cũ không có số đo để so. Coordinator đã đồng ý bỏ phần này.

## 2. Ảnh chuyển pha
Mỗi ô ảnh ghép 2x2: `production/qa/evidence/base-refs/<id>_<attack|defend>_<pha>.png`. Ảnh lẻ nằm ở `production/qa/evidence/base-refs/frames-smn/`.

| Pha | Các khung (theo % thời lượng) |
|---|---|
| draw_end | 80%, 90%, 100%, +0.2 s |
| reload_start | -0.2 s (đứng yên), 0%, 10%, 20% |
| reload_end | 80%, 90%, 100%, +0.2 s |

| Vũ khí | draw (s) | reload | attack | defend |
|---|---|---|---|---|
| ssg08, awp, g3sg1, scar20, m249, negev | theo weapons.ts | có | draw_end, reload_start, reload_end | draw_end, reload_start, reload_end |
| luuNo, luuChop, luuKhoi, luuChay, luuMoi | theo weapons.ts | không áp dụng | draw_end | draw_end |
| bomb (mã `bom`) | 0.5 | không áp dụng | draw_end | draw_end |

Tổng cộng 48 ảnh ghép và 192 ảnh lẻ. Mỗi khung được chụp bằng cách bắt đầu lại hành động rồi chờ đúng % thời lượng (dùng setTimeout thời gian thật), nên lệch khoảng ±1 khung hình.
Script: worktree base `qa-trans-smn.mjs` (bản sao của scratchpad `trans.mjs`).
