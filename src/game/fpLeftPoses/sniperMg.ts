/**
 * Tay trái góc nhìn thứ nhất — nhóm súng tỉa + súng máy (ssg08, awp, g3sg1, scar20, m249, negev).
 * Học động tác theo video CS2 (.scratch/VIDEO-MOC.md, spec .scratch/lefthand-sniper-mg.md).
 * Chỉ học ĐỘNG TÁC; khoá đầu/cuối luôn là tư thế cầm nghỉ (neo 'grip', lệch 0).
 * Toạ độ: mét, hệ súng (x phải, y lên, z ra trước nòng), lệch so với neo.
 * (2026-12-24) Neo 'top'/'bolt' đã bỏ: cẳng tay dựng đứng che giữa màn hình trong ảnh; thay bằng nhịp nhẹ quanh ốp. Quy ước chống xuyên cũ: khi tay đi qua nóc/hộp khoá luôn giữ y >= +0.05 hoặc lách ra x <= -0.05.
 */
import { registerLeftPoses as registerAll, type LeftClip, type LeftKey, type LeftPoseTable, type LeftAction } from '../fpLeftPose';

/**
 * (2026-12-24) Chỉ bật clip đạt 0 khung xuyên ở fp-clip-check (phe tấn công) và nhìn ảnh không che màn hình.
 * Clip khác vẫn giữ dữ liệu để làm tiếp nhưng KHÔNG đăng ký → rig dùng cách cũ.
 * Còn xuyên (đo 2026-12-24): ssg08 reload/inspect, awp cả 3, g3sg1 cả 3, scar20 reload, m249/negev cả 3.
 */
const ENABLED = new Set(['ssg08:draw', 'scar20:draw', 'scar20:inspect']);
function registerLeftPoses(table: LeftPoseTable): void {
  const out: LeftPoseTable = {};
  for (const [gun, acts] of Object.entries(table)) {
    for (const [act, clip] of Object.entries(acts ?? {})) {
      if (ENABLED.has(`${gun}:${act}`)) (out[gun] ??= {})[act as LeftAction] = clip;
    }
  }
  registerAll(out);
}

const REST = (at: number, ref?: string): LeftKey =>
  ({ at, anchor: 'grip', pos: [0, 0, 0], palm: 'up', fingers: 'grip', ref });

/** Rút súng tỉa khoá nòng: tay phải lên đạn, tay trái đỡ ốp từ đầu, chỉ nảy nhẹ theo nhịp đẩy khoá. */
const boltDraw = (refRack: string, refEnd: string): LeftClip => ({
  keys: [
    { at: 0, anchor: 'grip', pos: [-0.02, -0.03, -0.02], palm: 'up', fingers: 'relax', ref: 'vào khung' },
    { at: 0.2, anchor: 'grip', pos: [-0.005, -0.008, 0], palm: 'up', fingers: 'grip' },
    { at: 0.45, anchor: 'grip', pos: [0, 0.006, -0.004], palm: 'up', fingers: 'grip', ref: refRack },
    { at: 0.55, anchor: 'grip', pos: [0, -0.004, 0.002], palm: 'up', fingers: 'grip' },
    REST(0.8, refEnd),
    REST(1),
  ],
});

/**
 * Nạp súng tỉa khoá nòng, theo khung SSG08 593.6–596.2 (.scratch/sniper-mg-frames/ssg_reload.jpg).
 * Video không có đoạn nạp AWP (601–603 là khoe, 604+ chỉ kéo khoá sau phát bắn) → AWP dùng cùng nhịp.
 */
const boltReload = (extra: LeftKey[], restAt: number): LeftKey[] => [
  REST(0, '593.6'),
  { at: 0.08, anchor: 'mag', pos: [-0.02, -0.01, 0], palm: 'in', fingers: 'pinch', ref: '593.8 ngóc nòng phải, tay xuống băng' },
  { at: 0.16, anchor: 'mag', pos: [-0.03, -0.06, -0.01], palm: 'in', fingers: 'grip', ref: '594.0 nhả băng kéo xuống' },
  { at: 0.26, anchor: 'magwell', pos: [-0.12, -0.24, -0.04], palm: 'in', fingers: 'relax', w: 0.5, ref: '594.2 tay tụt khỏi khung' },
  { at: 0.38, anchor: 'magwell', pos: [-0.07, -0.12, 0], palm: 'in', fingers: 'grip', ref: '594.5 băng mới lên từ dưới-trái' },
  { at: 0.48, anchor: 'mag', pos: [-0.015, -0.03, 0], palm: 'in', fingers: 'grip', ref: '594.8 cắm băng' },
  { at: 0.55, anchor: 'mag', pos: [-0.01, -0.01, 0], palm: 'up', fingers: 'flat', ref: '595.0 đẩy đáy' },
  { at: 0.66, anchor: 'grip', pos: [-0.01, -0.012, -0.01], palm: 'up', fingers: 'grip', ref: '595.4 về ốp, tay phải lên khoá' },
  ...extra,
  REST(restAt, '596.0 nghỉ'),
  REST(1),
];

/** Thay băng rời cho SCAR20 (cùng nhịp với súng tỉa, mốc riêng). */
const magSwap = (r: { out: string; newMag: string; seat: string }, extra: LeftKey[], restAt: number): LeftKey[] => [
  REST(0),
  { at: 0.07, anchor: 'mag', pos: [-0.03, -0.02, 0.01], palm: 'in', fingers: 'open' },
  { at: 0.14, anchor: 'mag', pos: [-0.012, -0.01, 0], palm: 'in', fingers: 'grip', ref: r.out },
  { at: 0.26, anchor: 'mag', pos: [-0.04, -0.1, -0.02], palm: 'in', fingers: 'grip' },
  { at: 0.34, anchor: 'magwell', pos: [-0.12, -0.2, -0.04], palm: 'in', fingers: 'grip', w: 0.6 },
  { at: 0.44, anchor: 'magwell', pos: [-0.07, -0.13, 0], palm: 'in', fingers: 'grip', ref: r.newMag },
  { at: 0.52, anchor: 'mag', pos: [-0.012, -0.03, 0], palm: 'in', fingers: 'grip' },
  { at: 0.58, anchor: 'mag', pos: [-0.01, -0.01, 0], palm: 'up', fingers: 'flat', ref: r.seat },
  ...extra,
  REST(restAt),
  REST(1),
];

registerLeftPoses({
  ssg08: {
    draw: boltDraw('571.4 đẩy khoá', '571.7 nghỉ'),
    reload: { keys: boltReload([
      { at: 0.76, anchor: 'grip', pos: [0, 0.005, -0.004], palm: 'up', fingers: 'grip', ref: '595.8 khoá đóng, nảy nhẹ' },
    ], 0.86) },
    inspect: { keys: [
      REST(0),
      { at: 0.2, anchor: 'grip', pos: [-0.01, -0.01, -0.02], palm: 'up', fingers: 'grip', ref: '575.4 xoay ống ngắm sang trái' },
      { at: 0.5, anchor: 'grip', pos: [-0.015, -0.015, -0.03], palm: 'side', fingers: 'grip', ref: '576.0' },
      { at: 0.8, anchor: 'grip', pos: [-0.004, -0.004, -0.01], palm: 'up', fingers: 'grip', ref: '576.7 về' },
      REST(1),
    ] },
  },
  awp: {
    draw: boltDraw('597.3 kéo khoá tay phải', '597.7 nghỉ'),
    reload: { keys: boltReload([
      // AWP khoá nặng hơn: nảy rõ hơn khi khoá đóng
      { at: 0.76, anchor: 'grip', pos: [0, 0.008, -0.006], palm: 'up', fingers: 'grip', ref: 'SSG 595.8 khoá đóng (AWP nảy mạnh hơn)' },
      { at: 0.81, anchor: 'grip', pos: [0, -0.003, 0.002], palm: 'up', fingers: 'grip' },
    ], 0.88) },
    inspect: { keys: [
      REST(0),
      { at: 0.3, anchor: 'grip', pos: [-0.01, -0.012, -0.02], palm: 'up', fingers: 'grip', ref: '601.4 lật súng sang trái' },
      { at: 0.65, anchor: 'grip', pos: [-0.012, -0.012, -0.025], palm: 'side', fingers: 'grip', ref: '601.8 dựng súng khoe ống ngắm' },
      REST(0.9, '602.4 về'),
      REST(1),
    ] },
  },
  g3sg1: {
    // HK slap sau khi súng đã yên (u>=0.5); vỗ sớm thì cẳng tay che nửa màn hình (ảnh fp-left-shots lần 1).
    draw: { keys: [
      { at: 0, anchor: 'grip', pos: [-0.02, -0.03, -0.01], palm: 'up', fingers: 'relax', ref: '617.9 vào, ngóc nòng' },
      { at: 0.4, anchor: 'grip', pos: [-0.01, -0.01, 0], palm: 'up', fingers: 'grip' },
      { at: 0.52, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'open', ref: '618.1 tay giơ trái-trên' },
      { at: 0.62, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'flat', ref: '618.3 đập cần HK' },
      { at: 0.7, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'open', ref: 'bật ra sau buông' },
      { at: 0.86, anchor: 'grip', pos: [-0.01, -0.01, 0], palm: 'up', fingers: 'grip', ref: '618.6 về ốp' },
      REST(1, '618.7 nghỉ'),
    ] },
    reload: { keys: [
      REST(0),
      { at: 0.08, anchor: 'mag', pos: [-0.03, -0.02, 0.01], palm: 'in', fingers: 'open', ref: '633.6 ngóc nòng' },
      { at: 0.16, anchor: 'mag', pos: [-0.012, -0.01, 0], palm: 'in', fingers: 'grip', ref: 'nhả băng' },
      { at: 0.3, anchor: 'magwell', pos: [-0.14, -0.26, -0.04], palm: 'in', fingers: 'relax', w: 0.5, ref: '634.4 tay tụt khỏi khung' },
      { at: 0.44, anchor: 'magwell', pos: [-0.08, -0.12, 0], palm: 'side', fingers: 'grip', ref: '635.2 băng mới TO bên trái, dựng đứng' },
      { at: 0.56, anchor: 'mag', pos: [-0.015, -0.03, 0], palm: 'in', fingers: 'grip', ref: '635.6 đưa vào ổ' },
      { at: 0.64, anchor: 'mag', pos: [-0.01, -0.01, 0], palm: 'up', fingers: 'flat', ref: 'đẩy lên' },
      { at: 0.72, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'open', ref: '636.2 giơ lên trước ống ngắm' },
      { at: 0.8, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'flat', ref: '636.5 HK slap' },
      { at: 0.86, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'open' },
      REST(0.96, '637.2 nghỉ'),
      REST(1),
    ] },
    inspect: { keys: [
      REST(0),
      { at: 0.3, anchor: 'mag', pos: [-0.02, -0.015, 0], palm: 'in', fingers: 'grip', ref: 'xoay khoe băng' },
      { at: 0.6, anchor: 'mag', pos: [-0.02, -0.015, 0], palm: 'in', fingers: 'grip' },
      REST(0.9),
      REST(1),
    ] },
  },
  scar20: {
    // Kéo cần sau khi súng đã yên (u>=0.5), giữ thấp để tay không che giữa màn hình.
    draw: { keys: [
      { at: 0, anchor: 'grip', pos: [-0.02, -0.03, -0.01], palm: 'up', fingers: 'relax', ref: '638.2 vào' },
      { at: 0.38, anchor: 'grip', pos: [-0.01, -0.01, 0], palm: 'up', fingers: 'grip' },
      { at: 0.5, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'in', fingers: 'open', ref: '638.4 vươn qua trái hộp khoá' },
      { at: 0.58, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'in', fingers: 'pinch', ref: '638.5 nắm cần trái' },
      { at: 0.68, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'in', fingers: 'pinch', ref: '638.6 kéo lùi 5 cm' },
      { at: 0.75, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'open', ref: 'thả, tay bật ra' },
      { at: 0.9, anchor: 'grip', pos: [-0.01, -0.01, 0], palm: 'up', fingers: 'grip', ref: '639.0' },
      REST(1, '639.1 nghỉ'),
    ] },
    reload: { keys: magSwap({ out: 'G3 633.8 nhả băng (video không có nạp SCAR, 642–644 là khoe)', newMag: 'G3 635.2 băng mới', seat: 'G3 635.6 đẩy vào' }, [
      { at: 0.68, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'in', fingers: 'open' },
      { at: 0.74, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'in', fingers: 'pinch' },
      { at: 0.8, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'in', fingers: 'pinch', ref: 'kéo cần trái' },
      { at: 0.85, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'open' },
    ], 0.95) },
    inspect: { keys: [
      REST(0),
      { at: 0.3, anchor: 'mag', pos: [-0.02, -0.015, 0], palm: 'in', fingers: 'grip', ref: '642.7 lật phải khoe cửa vỏ' },
      { at: 0.6, anchor: 'mag', pos: [-0.02, -0.015, 0], palm: 'in', fingers: 'grip' },
      REST(0.9, '644.1 về'),
      REST(1),
    ] },
  },
});

/**
 * Súng máy dây đạn (M249/Negev), theo M249 424.0–428.4 (Negev không có đoạn nạp trong video → dùng cùng nhịp).
 * Lỗi cũ Negev: tay đè thân đầu lượt nạp → khoá 0.05 rời ốp ra trái-trên trước khi lên nắp.
 */
const beltReload = (): LeftClip => ({
  // Neo 'top' của M249/Negev nằm sát camera: giữ tay xa về trước (z>=+0.08) và thấp (y<=0.08),
  // nếu không cẳng tay dựng đứng che giữa màn hình (ảnh fp-left-shots lần 1).
  keys: [
    REST(0, '424.0'),
    { at: 0.06, anchor: 'grip', pos: [-0.05, 0.02, 0], palm: 'side', fingers: 'open', ref: '424.2 rời ốp ra trái, không chạm thân' },
    { at: 0.12, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'pinch', ref: '424.4 nắm mép nắp' },
    { at: 0.18, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'pinch', ref: '424.6 nắp dựng' },
    { at: 0.24, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'open', ref: '424.8 buông nắp, tay mở' },
    { at: 0.31, anchor: 'magwell', pos: [-0.06, -0.06, 0], palm: 'in', fingers: 'grip', ref: '425.0 tháo hộp cũ' },
    { at: 0.39, anchor: 'magwell', pos: [-0.16, -0.24, -0.02], palm: 'in', fingers: 'relax', w: 0.5, ref: '425.4 tay khỏi khung' },
    { at: 0.48, anchor: 'magwell', pos: [-0.12, -0.08, 0], palm: 'up', fingers: 'cup', ref: '426.0 hộp mới TO bên trái' },
    { at: 0.54, anchor: 'mag', pos: [-0.02, -0.02, 0], palm: 'up', fingers: 'cup', ref: '426.2 móc hộp vào' },
    { at: 0.61, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'pinch', ref: '426.4 nhặt đầu dây' },
    { at: 0.68, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'pinch', ref: '426.8 đặt dây vào khay' },
    { at: 0.76, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'flat', ref: '427.3 tay lên đỉnh nắp' },
    { at: 0.82, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'flat', ref: '427.5 đập đóng nắp' },
    { at: 0.88, anchor: 'grip', pos: [-0.04, 0.02, 0], palm: 'side', fingers: 'open', ref: 'bật ra' },
    REST(0.96, '428.2 về ốp'),
    REST(1),
  ],
});

/**
 * Rút M249/Negev. Súng của game lên chậm (tới ~u0.5 mới ổn định), nếu kéo khoá sớm thì tay nằm sát camera
 * che giữa màn hình (đã thấy ở ảnh fp-left-shots lần 1) → giữ tay ở ốp tới khi súng yên, rồi mới kéo khoá thấp.
 */
const mgDraw = (t0: number): LeftClip => ({
  keys: [
    { at: 0, anchor: 'grip', pos: [-0.02, -0.03, -0.01], palm: 'up', fingers: 'relax', ref: `${t0} vào ngang từ phải` },
    { at: 0.38, anchor: 'grip', pos: [-0.01, -0.01, 0], palm: 'up', fingers: 'grip', ref: 'theo súng lên, chưa rời ốp' },
    { at: 0.52, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'open', ref: `${(t0 + 0.1).toFixed(1)} vươn qua nóc (thấp, lách trái)` },
    { at: 0.6, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'in', fingers: 'grip', ref: `${(t0 + 0.2).toFixed(1)} nắm tay khoá phải` },
    { at: 0.7, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'in', fingers: 'grip', ref: `${(t0 + 0.3).toFixed(1)} kéo lùi` },
    { at: 0.77, anchor: 'grip', pos: [-0.035, 0.015, 0.03], palm: 'side', fingers: 'open', ref: 'thả, bật ra' },
    { at: 0.9, anchor: 'grip', pos: [-0.01, -0.01, 0], palm: 'up', fingers: 'grip', ref: `${(t0 + 0.6).toFixed(1)} tì, lắc` },
    REST(1, `${(t0 + 0.7).toFixed(1)} nghỉ`),
  ],
});

const mgInspect: LeftClip = {
  keys: [
    REST(0),
    { at: 0.25, anchor: 'grip', pos: [-0.01, -0.012, -0.02], palm: 'up', fingers: 'grip', ref: 'Negev 379–380 khoe hộp' },
    { at: 0.55, anchor: 'mag', pos: [-0.03, -0.02, 0.01], palm: 'up', fingers: 'cup', ref: 'vỗ hộp đạn' },
    { at: 0.62, anchor: 'mag', pos: [-0.02, -0.01, 0.01], palm: 'up', fingers: 'flat' },
    REST(0.88),
    REST(1),
  ],
};

registerLeftPoses({
  m249: { draw: mgDraw(402.5), reload: beltReload(), inspect: mgInspect },
  negev: { draw: mgDraw(373.5), reload: beltReload(), inspect: mgInspect },
});
