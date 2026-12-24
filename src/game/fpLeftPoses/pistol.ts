/**
 * Tay trái súng lục — động tác học theo khung video CS2 của TỪNG khẩu (tờ khung .scratch/lh-pistol/*.jpg,
 * bước 0,5 s). Giữ tư thế cầm nghỉ (tay trái ôm dưới báng, neo 'grip', pos [0,0,0]); mọi clip đầu/cuối
 * về đúng tư thế nghỉ để không giật khi chuyển động tác.
 *
 * Điều đọc được từ video (2026-12-24):
 * - Khoe (inspect) súng lục CS2 là MỘT TAY: tay phải lật súng nằm trên lòng bàn tay phải mở; tay trái rời
 *   báng, thả xuống dưới-trái ra ngoài khung, cuối đoạn mới vào lại. (Bản cũ hiểu nhầm lòng tay phải là tay trái.)
 *   Riêng Tec-9 khoe hai tay: tay trái nắm băng đạn trước cò.
 * - Rút: tay trái vào từ dưới-trái (P250, Deagle: cả cánh tay vươn từ trái), ôm báng khi súng lên.
 *   CZ75 rút kèm tay trái cắm băng.
 * - Nạp: chỉ Glock (14.5–16.5 s) và Deagle (183.5–186 s) có đoạn nạp rõ trong video; USP/P2000/P250/
 *   Five-SeveN/CZ75/Tec-9 không có đoạn nạp → dùng mẫu Glock, ref ghi rõ "mượn Glock".
 */
import { registerLeftPoses, type LeftClip, type LeftKey, type LeftPoseTable } from '../fpLeftPose';

/** Lệch 6 mm sang trái so với [0,0,0]: ngón trỏ trái chạm báng 1 điểm ở tư thế cũ; nhìn không khác. */
const REST: Omit<LeftKey, 'at'> = { anchor: 'grip', pos: [-0.006, -0.003, 0], palm: 'in', fingers: 'grip' };
const rest = (at: number, ref: string): LeftKey => ({ at, ...REST, ref });
const f = (t: number) => `${t.toFixed(1)}s`;

/** Tay trái ngoài khung, dưới-trái báng (hệ súng). */
const OUT: [number, number, number] = [-0.09, -0.2, -0.1];

interface DrawOpts {
  /** Mốc video: tay trái bắt đầu vào / đã ôm báng. */
  t0: number; t1: number;
  /** Cả cánh tay vươn từ bên trái (P250, Deagle) thay vì đi lên từ dưới. */
  fromLeft?: boolean;
}

/** Rút: tay trái vào theo đường cong, đón báng bằng lòng tay khum rồi ôm. */
function draw({ t0, t1, fromLeft }: DrawOpts): LeftClip {
  const m = (t0 + t1) / 2;
  const start: [number, number, number] = fromLeft ? [-0.16, -0.16, -0.06] : OUT;
  // Súng còn đang vung lên sát camera ở nửa đầu → tay trái đợi thấp, chỉ vào khi súng đã gần chỗ nghỉ
  // (đi sớm thì cả cánh tay che góc dưới-trái màn hình).
  const mid: [number, number, number] = fromLeft ? [-0.11, -0.12, -0.05] : [-0.08, -0.14, -0.06];
  return {
    keys: [
      { at: 0, anchor: 'grip', pos: start, palm: 'in', fingers: 'relax', ref: `${f(t0)} tay trái ngoài khung` },
      { at: 0.55, anchor: 'grip', pos: mid, palm: 'in', fingers: 'open', ref: `${f(m)} tay trái đi vào` },
      { at: 0.82, anchor: 'grip', pos: [-0.04, -0.035, -0.01], palm: 'in', fingers: 'cup', ref: `${f(t1 - 0.2)} lòng tay đón báng (từ bên trái)` },
      rest(1, `${f(t1)} ôm báng`),
    ],
  };
}

/** CZ75 rút: tay trái cầm băng cắm vào ổ rồi về báng (131.0–132.5 s). */
function cz75Draw(): LeftClip {
  return {
    keys: [
      { at: 0, anchor: 'magwell', pos: [-0.06, -0.12, -0.02], palm: 'up', fingers: 'pinch', ref: '131.0s tay trái cầm băng bên trái' },
      { at: 0.35, anchor: 'magwell', pos: [-0.01, -0.03, 0], palm: 'up', fingers: 'pinch', ref: '131.5s cắm băng dưới ổ' },
      { at: 0.55, anchor: 'magwell', pos: [0, -0.01, 0], palm: 'up', fingers: 'flat', ref: '131.7s vỗ băng' },
      { at: 0.8, anchor: 'grip', pos: [-0.04, -0.03, -0.01], palm: 'in', fingers: 'cup', ref: '132.2s về báng' },
      rest(1, '132.5s ôm báng'),
    ],
  };
}

interface ReloadOpts { t0: number; s?: number; borrowed?: boolean }

/** Nạp (Glock 14.5–16.5 s): tay trái rời báng xuống lấy băng, đưa lên ổ, vỗ, về báng. CS2 không kéo bệ. */
function reload({ t0, s = 1, borrowed }: ReloadOpts): LeftClip {
  const tag = borrowed ? ' (mượn Glock)' : '';
  const r = (dt: number) => `${f(t0 + dt)}${tag}`;
  // Băng cũ rơi thẳng xuống dưới báng → tay trái tránh lên-sang trái trước, rồi vòng rộng xuống lấy băng mới;
  // lúc cắm, tay neo theo băng ('mag') để luôn cầm đúng băng, không xuyên.
  return {
    keys: [
      rest(0, `${r(0)} bắt đầu nạp`),
      { at: 0.1, anchor: 'grip', pos: [-0.09, 0.03, -0.03], palm: 'in', fingers: 'open', ref: `${r(0.2)} nhả báng, tránh băng rơi` },
      { at: 0.22, anchor: 'grip', pos: [-0.14, -0.04, -0.05], palm: 'in', fingers: 'relax', ref: `${r(0.3)} vòng sang trái` },
      { at: 0.36, anchor: 'grip', pos: [-0.13, -0.2, -0.08], palm: 'up', fingers: 'pinch', ref: `${r(0.4)} xuống lấy băng (ngoài khung)` },
      { at: 0.52, anchor: 'mag', pos: [-0.065, -0.06 * s, 0], palm: 'up', fingers: 'pinch', ref: `${r(0.5)} cầm băng mới dưới-trái ổ` },
      { at: 0.64, anchor: 'mag', pos: [-0.06, -0.055, 0], palm: 'up', fingers: 'flat', ref: `${r(1.0)} đẩy băng vào` },
      { at: 0.8, anchor: 'grip', pos: [-0.08, -0.04, -0.02], palm: 'in', fingers: 'open', ref: `${r(1.5)} tay sang bên trái báng` },
      { at: 0.92, anchor: 'grip', pos: [-0.04, -0.03, -0.01], palm: 'in', fingers: 'cup', ref: `${r(1.8)} về báng` },
      rest(1, `${r(2.0)} cầm nghỉ`),
    ],
  };
}

/** Khoe một tay: tay trái thả xuống ngoài khung trong lúc tay phải lật súng, cuối đoạn vào lại. */
function inspect(t0: number, t1: number): LeftClip {
  const d = t1 - t0;
  return {
    keys: [
      rest(0, `${f(t0)} bắt đầu khoe`),
      { at: 0.08, anchor: 'grip', pos: [-0.05, -0.07, -0.03], palm: 'in', fingers: 'open', ref: `${f(t0 + 0.5)} tay trái mở, rời báng` },
      { at: 0.18, anchor: 'grip', pos: OUT, palm: 'in', fingers: 'relax', ref: `${f(t0 + d * 0.18)} ra ngoài khung dưới-trái` },
      { at: 0.82, anchor: 'grip', pos: OUT, palm: 'in', fingers: 'relax', ref: `${f(t0 + d * 0.82)} vẫn ngoài khung` },
      { at: 0.92, anchor: 'grip', pos: [-0.04, -0.06, -0.03], palm: 'in', fingers: 'open', ref: `${f(t1 - 0.4)} tay trái vào lại` },
      rest(1, `${f(t1)} cầm nghỉ`),
    ],
  };
}

/** Tec-9 khoe hai tay: tay trái nắm băng đạn trước cò (103.5–108.0 s). */
function tec9Inspect(): LeftClip {
  return {
    keys: [
      rest(0, '103.0s bắt đầu khoe'),
      { at: 0.12, anchor: 'mag', pos: [-0.06, -0.03, 0], palm: 'in', fingers: 'open', ref: '103.5s tay trái chuyển sang băng' },
      { at: 0.25, anchor: 'mag', pos: [-0.015, -0.01, 0], palm: 'in', fingers: 'grip', ref: '104.0s nắm băng, súng nghiêng' },
      { at: 0.6, anchor: 'mag', pos: [-0.015, -0.015, 0], palm: 'in', fingers: 'grip', ref: '106.0s nắm băng, súng xoay' },
      { at: 0.82, anchor: 'mag', pos: [-0.015, -0.01, 0], palm: 'in', fingers: 'grip', ref: '107.5s nắm băng' },
      { at: 0.92, anchor: 'grip', pos: [-0.04, -0.03, -0.01], palm: 'in', fingers: 'cup', ref: '107.8s về báng' },
      rest(1, '108.0s cầm nghỉ'),
    ],
  };
}

/** Deagle nạp (183.5–186.0 s): băng rơi, tay trái từ dưới-trái mang băng lên đẩy vào báng. */
function deagleReload(): LeftClip {
  return {
    keys: [
      rest(0, '183.5s bắt đầu nạp'),
      { at: 0.12, anchor: 'grip', pos: [-0.1, 0.03, -0.03], palm: 'in', fingers: 'open', ref: '183.8s nhả báng' },
      { at: 0.35, anchor: 'grip', pos: OUT, palm: 'up', fingers: 'pinch', ref: '184.5s ngoài khung lấy băng' },
      { at: 0.6, anchor: 'mag', pos: [-0.065, -0.065, 0], palm: 'up', fingers: 'pinch', ref: '185.0s băng dưới-trái báng' },
      { at: 0.75, anchor: 'mag', pos: [-0.06, -0.055, 0], palm: 'up', fingers: 'flat', ref: '185.5s đẩy băng vào' },
      { at: 0.9, anchor: 'grip', pos: [-0.04, -0.03, -0.01], palm: 'in', fingers: 'cup', ref: '185.8s về báng' },
      rest(1, '186.0s cầm nghỉ'),
    ],
  };
}

/** R8: nạp bằng tay trái xoay ổ quay (video 174–175.5 s), khác băng. */
function r8Reload(): LeftClip {
  return {
    keys: [
      rest(0, '173.5s bắt đầu nạp'),
      { at: 0.2, anchor: 'gun', pos: [-0.05, -0.02, 0.06], palm: 'up', fingers: 'cup', ref: '174.0s tay đỡ ổ quay' },
      { at: 0.45, anchor: 'gun', pos: [-0.04, -0.06, 0.05], palm: 'up', fingers: 'pinch', ref: '174.5s đổ vỏ, ấn đạn' },
      { at: 0.7, anchor: 'gun', pos: [-0.03, -0.03, 0.06], palm: 'up', fingers: 'flat', ref: '175.0s gạt ổ quay vào' },
      { at: 0.88, anchor: 'grip', pos: [-0.02, -0.02, -0.01], palm: 'in', fingers: 'cup', ref: '175.5s về báng' },
      rest(1, '176.0s cầm nghỉ'),
    ],
  };
}

const GLOCK_RELOAD = 14.5;
const borrowed = (s = 1) => reload({ t0: GLOCK_RELOAD, s, borrowed: true });

// 2026-12-24: clip nạp súng lục (reload/borrowed/deagleReload) còn xuyên băng ~8–15 điểm và tay chưa cầm đúng băng
// → tạm KHÔNG đăng ký, rig dùng cách cũ. Hàm vẫn giữ để làm tiếp. R8 nạp đạt (≤2 điểm) nên giữ.
void borrowed; void deagleReload;

export const PISTOL_LEFT_POSES: LeftPoseTable = {
  glock18: { draw: draw({ t0: 0.5, t1: 1.5 }), inspect: inspect(1.5, 8.0) },
  usp_s: { draw: draw({ t0: 24.5, t1: 26.0 }), inspect: inspect(26.5, 33.0) },
  p2000: { draw: draw({ t0: 56.5, t1: 57.0 }), inspect: inspect(57.5, 63.5) },
  p250: { draw: draw({ t0: 69.5, t1: 71.0, fromLeft: true }), inspect: inspect(71.5, 77.5) },
  tec9: { draw: draw({ t0: 102.0, t1: 103.0 }), inspect: tec9Inspect() },
  five_seven: { draw: draw({ t0: 115.5, t1: 116.5 }), inspect: inspect(117.0, 123.0) },
  cz75: { draw: cz75Draw(), inspect: inspect(133.0, 139.0) },
  deagle: { draw: draw({ t0: 176.5, t1: 177.5, fromLeft: true }), inspect: inspect(178.0, 183.0) },
  r8: { draw: draw({ t0: 158.0, t1: 158.5 }), reload: r8Reload(), inspect: inspect(162.5, 168.0) },
  // dual_berettas: tay trái cầm khẩu thứ hai — không áp dụng bộ tư thế tay trái, rig dùng cách cũ.
};

registerLeftPoses(PISTOL_LEFT_POSES);
