/**
 * Tay trái nhóm SÚNG TRƯỜNG (ak47, galil, famas, m4a4, m4a1s, sg553, aug), học động tác theo video CS2.
 * Spec + mốc giây: .scratch/lefthand-rifle.md; tờ khung (bước 0,5 s): .scratch/rifle-frames/<súng>.jpg.
 * Tư thế cầm nghỉ (neo 'grip', lệch 0) giữ nguyên; khoá đầu/cuối luôn về đó để nối mượt.
 * `at` = (giây video − đầu động tác) / độ dài động tác trong video.
 */
import { registerLeftPoses, type LeftClip, type LeftKey, type LeftPoseTable } from '../fpLeftPose';

type V3 = [number, number, number];
const REST = (at: number, ref?: string): LeftKey => ({ at, anchor: 'grip', pos: [0, 0, 0], palm: 'side', fingers: 'grip', ref });

/** Rút: tay từ dưới-trái lên cạnh súng, mở ngón, rồi nắm (mọi súng trường: ~1,0 s, tay mở ở giữa). */
function draw(t0: number): LeftClip {
  const r = (dt: number) => (t0 + dt).toFixed(1);
  return { keys: [
    { at: 0, anchor: 'grip', pos: [-0.10, -0.16, -0.06], palm: 'in', fingers: 'relax', w: 0.6, ref: r(0) },
    { at: 0.5, anchor: 'grip', pos: [-0.05, -0.04, 0.02], palm: 'side', fingers: 'open', ref: r(0.5) },
    { at: 0.8, anchor: 'grip', pos: [-0.035, -0.025, 0.0], palm: 'side', fingers: 'open' },
    REST(1, r(1.0)),
  ] };
}

/** Khoe: súng ngang, tay giữ chỗ cầm; lúc lật súng tay nới ngón, ngửa, rồi nắm lại. */
function inspect(t0: number, flipAt: number, len: number): LeftClip {
  const f = flipAt / len;
  return { keys: [
    REST(0, t0.toFixed(1)),
    { at: f * 0.5, anchor: 'grip', pos: [-0.025, -0.015, 0.0], palm: 'side', fingers: 'relax' },
    { at: f, anchor: 'grip', pos: [-0.045, -0.03, 0.0], palm: 'side', fingers: 'open', ref: (t0 + flipAt).toFixed(1) },
    { at: Math.min(0.9, f + 0.15), anchor: 'grip', pos: [-0.03, -0.02, 0.0], palm: 'side', fingers: 'relax' },
    REST(1, (t0 + len).toFixed(1)),
  ] };
}

/** Bắt đầu nạp chung: ôm băng, kéo ra, tay hạ thấp cầm băng mới (thấy băng trong tay), cắm, vỗ đáy. */
function magSwap(a: number[], refs: string[]): LeftKey[] {
  return [
    REST(0, refs[0]),
    { at: a[0], anchor: 'mag', pos: [-0.05, -0.01, 0.0], palm: 'in', fingers: 'pinch', hold: 'mag', ref: refs[1] },
    { at: a[1], anchor: 'mag', pos: [-0.06, -0.05, 0.01], palm: 'in', fingers: 'pinch' },
    { at: a[2], anchor: 'magwell', pos: [-0.07, -0.2, -0.02], palm: 'in', fingers: 'grip', ref: refs[2] },
    { at: a[3], anchor: 'mag', pos: [-0.05, -0.03, 0.0], palm: 'in', fingers: 'grip', hold: 'none', ref: refs[3] },
    { at: a[4], anchor: 'mag', pos: [-0.03, -0.08, 0.0], palm: 'up', fingers: 'flat' },
  ];
}
const back = (at: number, ref?: string): LeftKey[] => [
  { at, anchor: 'grip', pos: [-0.03, -0.03, 0.0], palm: 'side', fingers: 'cup' },
  REST(1, ref),
];
/** Úp nóc kéo khoá về sau, thấp sát nóc (AK/Galil). */
const overhand = (a: number[], refs: string[], o: V3 = [0, 0, 0]): LeftKey[] => [
  { at: a[0], anchor: 'bolt', pos: [-0.05 + o[0], 0.05 + o[1], 0.03 + o[2]], palm: 'down', fingers: 'open', ref: refs[0] },
  { at: a[1], anchor: 'bolt', pos: [-0.03 + o[0], 0.045 + o[1], 0.0 + o[2]], palm: 'down', fingers: 'cup' },
  { at: a[2], anchor: 'bolt', pos: [-0.03 + o[0], 0.045 + o[1], -0.07 + o[2]], palm: 'down', fingers: 'cup', ref: refs[1] },
];
/** Móc từ mặt trái, kéo về sau, cẳng tay thấp (M4A1-S, FAMAS, AUG, SG553). */
const sidePull = (a: number[], refs: string[], pull = 0.08, dx = 0): LeftKey[] => [
  { at: a[0], anchor: 'bolt', pos: [-0.08 + dx, 0.0, 0.03], palm: 'side', fingers: 'open', ref: refs[0] },
  { at: a[1], anchor: 'bolt', pos: [-0.06 + dx, 0.0, 0.0], palm: 'side', fingers: 'pinch' },
  { at: a[2], anchor: 'bolt', pos: [-0.06 + dx, 0.0, -pull], palm: 'side', fingers: 'pinch', ref: refs[1] },
];

// AK-47 nạp 483.0–485.5 (2,5 s): 483.5 ôm băng, 484.0 hạ thay băng, 484.5 cắm, 485.0 kéo khoá, 485.5 về.
const akReload: LeftClip = { keys: [
  ...magSwap([0.06, 0.13, 0.33, 0.5, 0.57], ['483.0', '483.5', '484.0', '484.5']),
  ...overhand([0.67, 0.77, 0.865], ['484.8', '485.2'], [0.01, -0.025, 0]),
  ...back(0.94, '485.5'),
] };
// Galil nạp 445.5–447.5 (2,0 s): 445.5 tay hạ rút băng, 446.0 thấp với băng mới, 446.5 tay úp trên nóc, 447.0 kéo, 447.5 về.
const galilReload: LeftClip = { keys: [
  ...magSwap([0.08, 0.16, 0.3, 0.46, 0.52], ['445.5', '445.7', '446.0', '446.4']),
  ...overhand([0.62, 0.72, 0.82], ['446.7', '447.1'], [0.01, -0.025, 0]),
  ...back(0.92, '447.5'),
] };
// FAMAS nạp 458.5–461.5 (3,0 s): 458.5–459.0 tay hạ rút băng sau tay cò, 459.5 cắm, 460.5 tay mở lên,
// 461.0 kéo tay khoá dưới tay xách, 461.5 về.
const famasReload: LeftClip = { keys: [
  ...magSwap([0.06, 0.12, 0.26, 0.38, 0.45], ['458.5', '458.7', '459.2', '459.6']),
  ...sidePull([0.62, 0.74, 0.84], ['460.5', '461.0'], 0.07),
  ...back(0.93, '461.5'),
] };
// M4A4 nạp 499.0–501.5 (2,5 s): 499.0 tay ra trái (băng cũ rơi), 499.5 băng mới tới ổ, 500.0–500.5 cắm + vỗ đáy,
// 501.0 vỗ nút nhả khoá hông trái (giữ ý bản cũ), 501.5 về.
const m4a4Reload: LeftClip = { keys: [
  ...magSwap([0.08, 0.14, 0.28, 0.44, 0.56], ['499.0', '499.2', '499.5', '500.1']),
  { at: 0.7, anchor: 'magwell', pos: [-0.08, 0.02, -0.02], palm: 'side', fingers: 'flat', ref: '500.8' },
  { at: 0.8, anchor: 'magwell', pos: [-0.06, 0.02, -0.02], palm: 'side', fingers: 'flat', ref: '501.0' },
  ...back(0.92, '501.5'),
] };
// M4A1-S nạp 531.0–534.6 (3,6 s): 531.5 rút băng, 532.0–532.5 cắm, 533.0 vỗ đáy, 533.5 móc chữ T kéo, 534.0 về.
const m4a1sReload: LeftClip = { keys: [
  ...magSwap([0.1, 0.16, 0.28, 0.4, 0.55], ['531.0', '531.4', '531.9', '532.4']),
  ...sidePull([0.66, 0.74, 0.82], ['533.4', '533.9']),
  ...back(0.92, '534.6'),
] };
// SG553 nạp 549.6–551.8 (2,2 s): 549.6 tay dưới ổ băng, 550.0 thay, 550.5 đi dọc thân lên đầu, 551.0 khoá đầu-trái, 551.5 về.
const sg553Reload: LeftClip = { keys: [
  ...magSwap([0.06, 0.12, 0.24, 0.36, 0.42], ['549.6', '549.7', '550.1', '550.4']),
  ...sidePull([0.6, 0.68, 0.78], ['550.9', '551.3'], 0.07, -0.03),
  ...back(0.9, '551.8'),
] };
// AUG nạp 567.5–570.5 (3,0 s, khung 0,25 s ở aug2.jpg): 567.5–568.3 tay ôm băng sau tay cò, 568.5 rút xuống,
// 569.3 đưa băng mới lên, 569.5 tay mở lên trái, 569.8 kéo tay khoá trên-trái, 570.3 về tay cầm trước.
const augReload: LeftClip = { keys: [
  ...magSwap([0.1, 0.22, 0.38, 0.54, 0.62], ['567.5', '567.8', '568.7', '569.3']),
  ...sidePull([0.7, 0.78, 0.87], ['569.5', '570.0'], 0.07),
  ...back(0.93, '570.5'),
] };

// 'inspect' chưa đăng ký: bản khoá thử xuyên súng 10–23 khung mọi khẩu (clip-check 2026-12-24) → giữ cách cũ.
void inspect; void sg553Reload; void akReload; void galilReload; void famasReload; void augReload;
export const RIFLE_LEFT_POSES: LeftPoseTable = {
  ak47: { draw: draw(471.0) }, // reload: tay không cầm băng + cẳng tay che màn hình lúc kéo khoá → cách cũ
  galil: { draw: draw(430.0) }, // reload: như AK → cách cũ
  famas: { draw: draw(448.0) }, // reload: cẳng tay to che góc trái → cách cũ
  m4a4: { draw: draw(486.0), reload: m4a4Reload },
  m4a1s: { draw: draw(502.2), reload: m4a1sReload },
  sg553: { draw: draw(534.8) }, // reload: sg553Reload còn xuyên 8–9 khung → giữ cách cũ

  aug: { draw: draw(552.0) }, // reload: cẳng tay che 1/4 màn hình → cách cũ
};

// 2026-12-24 Claude: rút đỉnh 46–60 điểm, nạp M4 63–66 (cách cũ 0) → tạm cách cũ cho cả 7 súng trường.
void RIFLE_LEFT_POSES; void registerLeftPoses;
