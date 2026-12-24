# Ảnh mốc bản cũ (80c4bbe) — súng lục, SMG, dao

Dựng bằng worktree base (commit 80c4bbe), Edge d3d11, map Huế, chế độ Phòng tập, 2026-12-24.

## 1. Bản cũ chưa đo được chồng hình tay–súng
`SIDE=attack|defend TAG=base node production/qa/tools/fp-clip-check.mjs <18 súng> idle,draw,reload,inspect,fire` (cwd = base)
→ mọi ô báo `<súng> <hành động> no hands`, phần TÓM TẮT trống. Bản cũ không có khung tay `FingerHand_L/R` (`glb.hands`) nên công cụ không có gì để đo.
Vì vậy không có bảng số chồng hình cho bản cũ. Theo chỉ thị của coordinator thì bỏ bước này.

## 2. Ảnh lúc chuyển pha
Công cụ: `production/qa/tools/base-refs-shots.mjs` (cwd = base); dao chạy bằng script riêng vì `newWeapon('knife')` ném lỗi ở bản cũ.
Hậu tố khung: draw_80/90/100 = 80/90/100 % thời gian rút, draw_p02 = +0,2 s sau khi rút xong; rs_m02 = 0,2 s trước khi nạp, rs_00/10/20 = 0/10/20 % thời gian nạp;
re_80/90/100 = 80/90/100 % thời gian nạp, re_p02 = +0,2 s sau khi nạp xong.

| Súng | Rút (s) | Nạp (s) | Khung mỗi phe (attack / defend) | Bảng ảnh |
|---|---|---|---|---|
| glock18 | 0.6 | 2.2 | 12 / 12 | evidence/base-refs/glock18_base_sheet.png |
| usp_s | 0.6 | 2.2 | 12 / 12 | evidence/base-refs/usp_s_base_sheet.png |
| p2000 | 0.6 | 2.2 | 12 / 12 | evidence/base-refs/p2000_base_sheet.png |
| p250 | 0.6 | 2.2 | 12 / 12 | evidence/base-refs/p250_base_sheet.png |
| tec9 | 0.6 | 2.5 | 12 / 12 | evidence/base-refs/tec9_base_sheet.png |
| five_seven | 0.6 | 2.2 | 12 / 12 | evidence/base-refs/five_seven_base_sheet.png |
| cz75 | 0.6 | 2.8 | 12 / 12 | evidence/base-refs/cz75_base_sheet.png |
| deagle | 0.7 | 2.2 | 12 / 12 | evidence/base-refs/deagle_base_sheet.png |
| r8 | 0.7 | 2.3 | 12 / 12 | evidence/base-refs/r8_base_sheet.png |
| dual_berettas | 0.6 | 3.8 | 12 / 12 | evidence/base-refs/dual_berettas_base_sheet.png |
| mac10 | 1 | 2.6 | 12 / 12 | evidence/base-refs/mac10_base_sheet.png |
| mp9 | 1 | 2.1 | 12 / 12 | evidence/base-refs/mp9_base_sheet.png |
| mp7 | 1 | 2.1 | 12 / 12 | evidence/base-refs/mp7_base_sheet.png |
| mp5sd | 1 | 2.9 | 12 / 12 | evidence/base-refs/mp5sd_base_sheet.png |
| ump45 | 1 | 3.5 | 12 / 12 | evidence/base-refs/ump45_base_sheet.png |
| p90 | 1 | 3.3 | 12 / 12 | evidence/base-refs/p90_base_sheet.png |
| bizon | 1 | 2.4 | 12 / 12 | evidence/base-refs/bizon_base_sheet.png |
| knife | 0.5 | - | 4 / 4 | evidence/base-refs/knife_base_sheet.png |
