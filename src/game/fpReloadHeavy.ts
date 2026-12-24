import * as THREE from 'three';
import { registerReloadStyle, type ReloadSample } from './fpReloadApi';

/**
 * Nạp đạn thủ tục kiểu CS2 cho shotgun, bắn tỉa và súng máy (học nguyên tắc, không dùng tài nguyên CS2).
 * Toạ độ tay tính theo khung bao của súng (hệ súng): x 0..1 trái→phải, y 0..1 dưới→trên, z 0..1 đuôi→nòng
 * (nòng hướng −Z), nên cùng một kịch bản hợp với mọi kích cỡ GLB.
 */

type V3 = [number, number, number];
type LH = NonNullable<ReloadSample['leftHand']>;
type RH = NonNullable<ReloadSample['rightHand']>;
/** Một mốc khoá: at = phần 0..1 của lượt; các giá trị nội suy ease giữa hai mốc. */
export interface Key {
  at: number;
  off?: V3; rot?: V3;
  l?: V3; lw?: number; lh?: LH;
  r?: V3; rw?: number; rh?: RH;
  /** Cú va (đập nắp, vỗ băng): biên độ rung tắt dần bắt đầu tại mốc này. */
  hit?: number;
}

const Z: V3 = [0, 0, 0];
const ease = (x: number) => x * x * (3 - 2 * x);
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Nội suy một kịch bản tại p (0..1). Trả giá trị số đã ease và tư thế ngón của mốc gần nhất đã qua. */
export function evalKeys(keys: Key[], p: number) {
  p = Math.min(1, Math.max(0, p));
  const pick = <T>(f: (k: Key) => T | undefined, def: T, smooth: (a: T, b: T, k: number) => T): T => {
    let a: Key | undefined, b: Key | undefined;
    for (const k of keys) { if (f(k) === undefined) continue; if (k.at <= p) a = k; else { b = k; break; } }
    if (!a && !b) return def;
    if (!a) return f(b!)!;
    if (!b) return f(a)!;
    return smooth(f(a)!, f(b)!, ease((p - a.at) / Math.max(1e-6, b.at - a.at)));
  };
  const step = <T>(f: (k: Key) => T | undefined, def: T): T => {
    let v = def; for (const k of keys) { if (k.at > p) break; const x = f(k); if (x !== undefined) v = x; } return v;
  };
  const num = (a: number, b: number, k: number) => a + (b - a) * k;
  // Rung sau cú va: sin tắt dần ~0.12 phần lượt.
  let shake = 0;
  for (const k of keys) if (k.hit && p >= k.at) { const d = (p - k.at) * 40; shake += k.hit * Math.exp(-d) * Math.sin(d * 3.2); }
  return {
    off: pick(k => k.off, Z, lerp3), rot: pick(k => k.rot, Z, lerp3),
    l: pick(k => k.l, null as V3 | null, (a, b, k) => lerp3(a!, b!, k)), lw: pick(k => k.lw, 0, num), lh: step(k => k.lh, 'grip' as LH),
    r: pick(k => k.r, null as V3 | null, (a, b, k) => lerp3(a!, b!, k)), rw: pick(k => k.rw, 0, num), rh: step(k => k.rh, 'grip' as RH),
    shake,
  };
}

// ---------------- Kịch bản ----------------

/** Shotgun ống dưới (Nova, XM1014, Sawed-off): MỘT viên mỗi lượt dur. Súng hạ + nghiêng lộ cửa nạp, kẹp viên, ấn vào, hất ngón cái. */
function shellKeys(pitch: number, roll: number): Key[] {
  const rest: V3 = [pitch, 0, roll], port: V3 = [pitch + 0.04, 0, roll - 0.06];
  return [
    { at: 0, off: [0, -0.025, 0], rot: rest, l: [0.45, -0.1, 0.6], lw: 0.7, lh: 'grip' },
    { at: 0.2, l: [0.3, -0.45, 0.55], lw: 1, lh: 'pinch' },                    // lấy viên ngay dưới súng
    { at: 0.48, off: [0.004, -0.035, 0.008], rot: port, l: [0.45, -0.25, 0.5], lw: 1, lh: 'pinch' }, // tới cửa nạp
    { at: 0.64, off: [0.002, -0.028, -0.012], l: [0.45, -0.15, 0.58], hit: 0.012 }, // ấn viên vào ống
    { at: 0.72, lh: 'press' },
    { at: 1, off: [0, -0.025, 0], rot: rest, l: [0.45, -0.1, 0.6], lw: 0.7, lh: 'grip' },
  ];
}
/**
 * Góc nạp từng viên theo video CS2 (production/qa/evidence/cs2-reload-ref/smg-shotgun/, .scratch/draw-spec-smg-shotgun.md):
 * [ngóc nòng, lăn] rad. Nova lăn phải ~30°, Sawed-off dựng gần đứng, XM1014 lăn ~45° + ngóc ~40° lộ cửa nạp.
 * Cú bơm cuối chuỗi (Nova, Sawed-off) cần cờ "ống đã rỗng" từ logic nạp — ReloadSample chưa có nên chưa làm.
 */
export const SHELL_ANGLES = { nova: [0.06, -0.5], sawedoff: [1.0, -0.3], xm1014: [0.6, -0.8] } as const;
export const SHELL: Key[] = shellKeys(0.06, -0.3);
const SHELL_NOVA = shellKeys(...SHELL_ANGLES.nova), SHELL_SAWED = shellKeys(...SHELL_ANGLES.sawedoff), SHELL_XM = shellKeys(...SHELL_ANGLES.xm1014);

/**
 * Pha thay băng: tay trái + băng do FpHands.swapMag (MAG_SWAP, fpHandRig.ts) điều khiển cho MỌI style có băng rời:
 * nắm 0–0.12, rút dọc ổ 0.14–0.28, hạ khỏi khung 0.28–0.4, băng mới lên 0.46–0.56, cắm 0.56–0.65, tay về 0.72–0.9 (phần lượt).
 * Style chỉ lo SÚNG: nâng, ngóc và lật để ổ băng hướng về camera, nằm trong khung hình; cú cắm băng có giật nhẹ.
 * Thông số tư thế là [dời (m, hệ camera), xoay (rad)].
 */
export const MAG_TIMES = { grab: 0.12, pull: 0.28, away: 0.4, up: 0.56, seat: 0.65, back: [0.72, 0.9] } as const;
function magPhase(show: { off: V3; rot: V3 }): Key[] {
  const T = MAG_TIMES, o = show.off, r = show.rot;
  return [
    { at: 0.1, off: o, rot: r },                                                  // lộ ổ băng khi tay vừa nắm
    { at: T.pull, off: [o[0], o[1] - 0.008, o[2] + 0.004], rot: [r[0] - 0.04, r[1], r[2]] }, // giật theo lực rút
    { at: T.away, off: o, rot: r },
    { at: T.up, off: [o[0] + 0.004, o[1] + 0.004, o[2]], rot: [r[0] + 0.03, r[1], r[2] + 0.04] }, // nghiêng đón băng mới
    { at: T.seat, off: [o[0], o[1] + 0.012, o[2]], rot: [r[0] + 0.05, r[1], r[2]], hit: 0.018 }, // cắm khớp: súng nảy lên
  ];
}
/** Xếp mốc theo thời gian (kịch bản ghép từ magPhase + mốc riêng; evalKeys cần thứ tự tăng). */
const byTime = (k: Key[]) => k.sort((a, b) => a.at - b.at);
/** MAG-7: băng ở báng (thấp, sát mép dưới phải) → nâng + kéo trái mạnh hơn để tay trái cầm băng lọt khung lúc 20–60 %. */
const SHOW_MAG7 = { off: [-0.1, 0.13, -0.04] as V3, rot: [0.3, 0.2, 0.5] as V3 };
/**
 * Súng dài (AWP, SSG 08, M249, Negev): ổ băng ở xa camera và thấp hơn mép dưới khung hình (FOV 60, tay trái nắm băng ở
 * y ≈ −0.31 m, z ≈ −0.48 m → ngoài khung) → nâng súng cao hơn, kéo về giữa và lật mạnh hơn để băng trong tay lọt khung.
 */
/** SSG 08, G3SG1, SCAR-20: ổ băng thấp hơn AWP so với camera → nâng / lật mạnh hơn nữa (AWP giữ SHOW_LONG theo quyết định người dùng). */
const SHOW_HIGH = { off: [-0.14, 0.21, 0] as V3, rot: [0.36, 0.26, 0.62] as V3 };
const SHOW_LONG = { off: [-0.11, 0.15, -0.02] as V3, rot: [0.3, 0.22, 0.55] as V3 };

/**
 * MAG-7: băng cắm vào báng súng ngắn (tay cầm) — đúng chỗ tay phải nắm. Lúc rút và cắm băng, tay phải nhích lên ôm hộp khoá
 * phía trên để băng đi qua không xuyên bàn tay (đo cũ: R9–10 điểm ở 0.12–0.2 và 0.6–0.66 lượt).
 */
/** Chỗ tay phải ôm hộp khoá lúc thay băng: thấp và xa camera (tay sát camera to chiếm góc trên phải). */
const MAG7_R: V3 = [0.8, 0.55, 0.58];
export const MAG7: Key[] = byTime([
  { at: 0, off: Z, rot: Z, r: MAG7_R, rw: 0, rh: 'grip', lw: 0 },
  // CS2: đầu lượt hất ngóc nòng ~0.6 rad cho băng ở báng tuột ra, rồi chúc lại chéo đón băng mới; KHÔNG bơm sau nạp
  { at: 0.06, off: [0.01, 0.02, 0], rot: [0.6, 0.05, 0.1] },
  ...magPhase(SHOW_MAG7).filter(k => k.at !== 0.1),
  { at: 0.14, off: SHOW_MAG7.off, rot: SHOW_MAG7.rot },
  { at: 0.11, r: MAG7_R, rw: 1, rh: 'grip' },
  { at: 0.68, r: MAG7_R, rw: 1 },
  { at: 0.76, rw: 0 },
  // Từ 0.72 tay trái do style: từ ổ băng đi DƯỚI thân tới dưới tay bơm rồi mới lên (đường thẳng của nhịp chung cắt tay bơm 39 điểm)
  { at: 0.7, lw: 0 },
  { at: 0.72, l: [0.5, -0.2, 0.42], lw: 1, lh: 'grip' },
  { at: 0.8, l: [0.5, -0.25, 0.72], lw: 1 },
  { at: 0.9, l: [0.5, -0.12, 0.75], lw: 0.5 },
  { at: 0.97, lw: 0 },
  { at: 0.82, off: [-0.01, 0.01, 0], rot: [0.08, 0.04, 0.1] },
  { at: 1, off: Z, rot: Z },
]);

/**
 * Bắn tỉa khoá nòng (AWP, SSG 08): thay băng, rồi (tay trái đã về ốp) tay phải lên cần khoá: bật lên-kéo lùi-đẩy tới-ép xuống.
 * Súng đẩy ra xa và lật trái để thấy tay trên cần khoá, không bị ống ngắm che, tay không phình to sát camera.
 */
export const BOLT: Key[] = [
  { at: 0, off: Z, rot: Z, rw: 0, rh: 'grip', r: [0.9, 0.4, 0.3] },
  ...magPhase(SHOW_LONG),
  // Tay phải rời báng lên cần khoá: súng đẩy xa và chỉ lật vừa phải — lật 0.3 rad kéo bàn tay phải đang cầm báng vào giữa
  // màn hình, sát camera (bàn tay to lạ ở 75 %, production/qa/evidence/fp-reload/heavy/thief-v6a/awp_75.png).
  { at: 0.74, off: [-0.02, -0.01, -0.07], rot: [0.04, -0.1, 0.14], r: [0.9, 0.4, 0.35], rw: 0, rh: 'grip' },
  { at: 0.78, r: [1.1, 0.42, 0.48], rw: 1, rh: 'pinch' },              // nắm cần khoá
  { at: 0.81, r: [1.1, 0.55, 0.48] },                                  // bật lên
  { at: 0.86, r: [1.1, 0.55, 0.38], off: [-0.02, 0.0, -0.025] },       // kéo lùi
  { at: 0.9, r: [1.1, 0.55, 0.48], off: [-0.02, 0.0, -0.04], hit: 0.012 }, // đẩy tới
  { at: 0.93, r: [1.1, 0.42, 0.48], rw: 1 },                           // ép xuống
  { at: 0.97, r: [1.15, 0.3, 0.33], rw: 0.5 },                          // vòng ngoài thân về báng
  { at: 1, off: Z, rot: Z, rw: 0, rh: 'grip', r: [0.9, 0.4, 0.3] },
];

/** SSG 08: như BOLT nhưng nâng súng cao hơn lúc đổi băng để thấy băng trong tay. */
export const BOLT_SSG: Key[] = byTime(BOLT.filter(k => !magPhase(SHOW_LONG).some(m => m.at === k.at)).map(k => k.at === 0 ? { ...k, lw: 0 } : k)
  .concat(magPhase(SHOW_HIGH), [
    // Tay trái về ốp đi dưới thân (đường thẳng của nhịp chung cắt thân 18 điểm ở 0.83)
    { at: 0.7, lw: 0 }, { at: 0.72, l: [0.5, -0.2, 0.4], lw: 1, lh: 'grip' }, { at: 0.82, l: [0.5, -0.22, 0.6], lw: 1 },
    { at: 0.895, l: [0.5, -0.3, 0.62], lw: 0.7 }, { at: 0.95, lw: 0 },
  ]));

/** Bắn tỉa bán tự động (G3SG1, SCAR-20): thay băng, tay phải vắt qua kéo cần lên đạn bên trái rồi thả (tay trái do nhịp đổi băng giữ). */
export const SEMI: Key[] = byTime([
  { at: 0, off: Z, rot: Z, rw: 0, rh: 'grip', r: [0.9, 0.4, 0.4], lw: 0 },
  ...magPhase(SHOW_HIGH),
  { at: 0.7, lw: 0 },
  // Từ 0.72 FpHands trả tay trái cho style: tay trái (không phải tay phải vắt qua đỉnh — khối tay dựng đứng che ống ngắm)
  // đi từ ổ băng lên cần lên đạn phía trước bên trái, kéo lùi, thả (kiểu "HK slap"), rồi về ốp lót tay.
  { at: 0.72, l: [0.45, -0.05, 0.42], lw: 1, lh: 'grip' },
  { at: 0.74, off: [-0.02, 0, -0.03], rot: [0.06, -0.12, 0.2] },
  { at: 0.79, l: [-0.06, 0.62, 0.66], lw: 1, lh: 'pinch' },              // nắm cần lên đạn bên trái
  { at: 0.85, l: [-0.06, 0.62, 0.56], off: [-0.02, 0, -0.022] },        // kéo lùi
  { at: 0.88, l: [-0.1, 0.6, 0.62], lw: 1, lh: 'open', off: [-0.02, 0, -0.035], hit: 0.016 }, // thả, khoá bật tới
  { at: 0.93, l: [0.42, -0.3, 0.62], lw: 0.7, lh: 'grip' },   // về ốp từ DƯỚI thân (đường thẳng cắt thân: SCAR-20 15 điểm)
  { at: 0.975, lw: 0 },
  { at: 1, off: Z, rot: Z, lw: 0, lh: 'grip' },
]);

/**
 * Súng máy (M249, Negev): tay phải bật nắp hộp khoá, thay hộp đạn (nhịp đổi băng), tay phải đặt dây đạn, đóng nắp, đập nắp.
 * (Tay trái bận hộp đạn suốt 0–0.9 nên nắp do tay phải làm.)
 */
export const BELT: Key[] = byTime([
  { at: 0, off: Z, rot: Z, rw: 0, rh: 'grip', r: [0.85, 0.45, 0.4] },
  { at: 0.025, off: [-0.02, 0.02, -0.01], rot: [0.14, 0.1, 0.18], r: [1.08, 0.75, 0.5], rw: 1, rh: 'press' }, // bấm chốt nắp
  { at: 0.055, r: [0.6, 1.25, 0.5], rh: 'open' },                         // hất nắp
  // Tay phải về báng chậm, từ phía ngoài bên phải (về nhanh lúc súng đang nâng: ngón cái cắm thân 10–14 điểm ở 0.08–0.16)
  { at: 0.105, r: [1.0, 0.12, 0.4], rw: 0.8, rh: 'open' },
  { at: 0.15, r: [0.88, 0.3, 0.4], rw: 0.25, rh: 'grip' },                  // ngay dưới báng: ngón nắm sẵn, trượt lên (bỏ mốc này: ngón cái 13–14 điểm)
  { at: 0.17, r: [0.85, 0.45, 0.4], rw: 0, rh: 'grip' },
  ...magPhase(SHOW_LONG),
  // Giữ tay phải ở báng suốt pha đổi băng: rw nội suy thẳng 0.18 → 0.72 kéo cổ tay lệch dần 4–56 mm khỏi chỗ cầm
  // (ngón thả lỏng theo GRIP_SNAP, ngón cái cắm thân 11–14 điểm ở 0.17–0.25 lượt)
  { at: 0.66, r: [0.85, 0.45, 0.4], rw: 0, rh: 'grip' },
  { at: 0.72, off: [-0.02, 0.02, -0.01], rot: [0.14, 0.1, 0.18], r: [0.75, 0.95, 0.68], rw: 1, rh: 'pinch' }, // đặt dây đạn lên khay
  { at: 0.76, r: [0.6, 0.95, 0.7] },
  { at: 0.8, r: [0.75, 1.15, 0.62], rh: 'open' },                           // với nắp
  { at: 0.85, r: [0.75, 0.95, 0.62], off: [-0.02, -0.02, -0.01], hit: 0.03 }, // đập nắp
  { at: 0.92, r: [0.9, 0.12, 0.4], rw: 0.3, rot: [0.06, 0.04, 0.06] },
  { at: 0.955, r: [0.87, 0.3, 0.4], rw: 0.08, rh: 'grip' },
  { at: 0.98, r: [0.85, 0.45, 0.4], rw: 0, rh: 'grip' },  // chạm báng trước khi hết lượt (đuôi rw nhỏ làm ngón cái cắm thân)
  { at: 1, off: Z, rot: Z, rw: 0, rh: 'grip', r: [0.85, 0.45, 0.4] },
]);

/**
 * G3SG1 theo video CS2 (cs2-reload-ref/sniper/g3sg1_reload): dựng nòng ~0.95 rad suốt pha thay băng (ổ băng ra trước mặt),
 * rồi hạ nòng, nghiêng trái, tay trái giơ cao và ĐẬP cần lên đạn phía trước ống ngắm từ trên xuống (HK slap), về ốp từ dưới.
 */
const G3_SHOW = { off: [-0.1, 0.22, -0.2] as V3, rot: [0.65, 0.1, 0.3] as V3 }; // ngóc ≥0.6 theo video
const g3 = (x: number, y: number, z: number): V3 => [G3_SHOW.off[0] + x, G3_SHOW.off[1] + y, G3_SHOW.off[2] + z];
const g3r = (x: number, y: number, z: number): V3 => [G3_SHOW.rot[0] + x, G3_SHOW.rot[1] + y, G3_SHOW.rot[2] + z];
export const SEMI_HK: Key[] = byTime([
  { at: 0, off: Z, rot: Z, rw: 0, rh: 'grip', r: [0.9, 0.4, 0.4], lw: 0 },
  // Súng kéo lên + sang trái và lăn phải để ổ băng + tay trái nắm băng (20–60 %) nằm trong khung (cũ: ra ngoài mép dưới)
  { at: 0.17, off: G3_SHOW.off, rot: G3_SHOW.rot },
  { at: 0.28, off: g3(0, -0.005, 0.004), rot: g3r(-0.03, 0, 0) },              // giật theo lực rút
  { at: 0.56, off: G3_SHOW.off, rot: g3r(0, 0, 0.02) },
  { at: 0.65, off: g3(0, 0.01, 0), rot: g3r(0.05, 0, 0), hit: 0.018 },       // cắm băng khớp
  { at: 0.66, off: G3_SHOW.off, rot: G3_SHOW.rot },
  { at: 0.7, lw: 0 },
  { at: 0.72, l: [0.45, -0.05, 0.42], lw: 1, lh: 'grip' },
  { at: 0.765, off: [-0.02, 0, -0.03], rot: [0.06, -0.12, 0.3] },
  { at: 0.78, l: [-0.08, 0.95, 0.78], lw: 1, lh: 'open' },                       // giơ cao trên cần
  { at: 0.81, l: [-0.06, 0.62, 0.76], lh: 'press', off: [-0.02, -0.006, -0.03], hit: 0.02 }, // đập xuống cần
  { at: 0.86, l: [-0.08, 0.7, 0.72], lw: 1, lh: 'open' },
  { at: 0.93, l: [0.42, -0.3, 0.62], lw: 0.7, lh: 'grip' },
  { at: 0.975, lw: 0 },
  { at: 1, off: Z, rot: Z, lw: 0, lh: 'grip' },
]);

export const HEAVY_SCRIPTS: Record<string, Key[]> = {
  nova: SHELL_NOVA, xm1014: SHELL_XM, sawedoff: SHELL_SAWED, mag7: MAG7,
  awp: BOLT, ssg08: BOLT_SSG, g3sg1: SEMI_HK, scar20: SEMI, m249: BELT, negev: BELT,
};

/** Súng nạp từng viên: t chạy liên tục qua nhiều viên, mỗi viên dài dur. */

export const PER_SHELL = new Set(['nova', 'xm1014', 'sawedoff']);

/** Pha 0..1 trong lượt hiện tại. */
export function phaseOf(weapon: string, t: number, dur: number): number {
  if (dur <= 0) return 1;
  if (PER_SHELL.has(weapon)) { const x = Math.max(0, t / dur); return x - Math.floor(x); }
  return Math.min(1, Math.max(0, t / dur));
}

/** Khung bao súng + trục: ax[i] = chỉ số trục cục bộ của súng ứng với phải / lên / tới trước (theo camera), sg[i] = dấu. */
export interface GunFrame { box: THREE.Box3; ax: [number, number, number]; sg: [number, number, number] }
const frames = new WeakMap<THREE.Object3D, GunFrame>();
const IDENT: Pick<GunFrame, 'ax' | 'sg'> = { ax: [0, 1, 2], sg: [1, 1, -1] };
function frameOf(gun: THREE.Object3D): GunFrame {
  let f = frames.get(gun);
  if (f) return f;
  gun.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(gun.matrixWorld).invert();
  const box = new THREE.Box3(), tmp = new THREE.Box3();
  gun.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry || /hand|arm|finger|sleeve/i.test(m.name)) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    tmp.copy(m.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    box.union(tmp);
  });
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.03, -0.08, -0.6), new THREE.Vector3(0.03, 0.06, 0.1));
  // Trục camera (phải, lên, tới = −Z) đổi sang hệ súng.
  let cam: THREE.Object3D | null = gun; while (cam && !(cam as THREE.Camera).isCamera) cam = cam.parent;
  let ax = IDENT.ax.slice() as GunFrame['ax'], sg = IDENT.sg.slice() as GunFrame['sg'];
  if (cam) {
    const rel = new THREE.Quaternion().copy(gun.getWorldQuaternion(new THREE.Quaternion())).invert().multiply(cam.getWorldQuaternion(new THREE.Quaternion()));
    const used = new Set<number>();
    const dirs = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)]; // phải, tới, lên (ưu tiên)
    const slot = [0, 2, 1];
    dirs.forEach((d, i) => {
      d.applyQuaternion(rel);
      const c = [d.x, d.y, d.z]; let bi = -1;
      for (let k = 0; k < 3; k++) if (!used.has(k) && (bi < 0 || Math.abs(c[k]) > Math.abs(c[bi]))) bi = k;
      used.add(bi); ax[slot[i]] = bi; sg[slot[i]] = Math.sign(c[bi]) || 1;
    });
  }
  f = { box, ax, sg };
  frames.set(gun, f);
  return f;
}
/** Phần khung bao (x phải, y lên, z đuôi→nòng) → điểm hệ súng. */
export function fromFrac(fr: GunFrame | THREE.Box3, f: V3, out3 = new THREE.Vector3()): THREE.Vector3 {
  const g = (fr as THREE.Box3).isBox3 ? { box: fr as THREE.Box3, ax: IDENT.ax, sg: IDENT.sg } : fr as GunFrame;
  const mn = g.box.min.toArray(), mx = g.box.max.toArray(), out = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const a = g.ax[i], lo = g.sg[i] > 0 ? mn[a] : mx[a], hi = g.sg[i] > 0 ? mx[a] : mn[a];
    out[a] = lo + (hi - lo) * f[i];
  }
  return out3.set(out[0], out[1], out[2]);
}

/** Lấy mẫu kịch bản thành ReloadSample (thuần, test được với khung bao giả). */
const POOL = {
  out: {} as ReloadSample, off: new THREE.Vector3(), rot: new THREE.Euler(),
  lt: { pos: new THREE.Vector3(), w: 0 }, rt: { pos: new THREE.Vector3(), w: 0 },
};
/** Lấy mẫu kịch bản (dùng lại đối tượng của POOL: sao chép nếu cần giữ qua khung sau). */
export function sampleHeavy(weapon: string, t: number, dur: number, box: THREE.Box3 | GunFrame): ReloadSample {
  const keys = HEAVY_SCRIPTS[weapon];
  if (!keys) return {};
  const p = phaseOf(weapon, t, dur);
  // Vào / ra cả lượt nạp (cho shotgun: chỉ viên đầu và khi kết thúc do FpHands trộn).
  const e = evalKeys(keys, p);
  const s = e.shake;
  // Dùng lại đối tượng (không cấp phát mỗi khung): FpHands chỉ đọc mẫu trong khung hiện tại.
  const P = POOL, out = P.out;
  out.gunOffset = P.off.set(e.off[0], e.off[1] + s, e.off[2]);
  out.gunRot = P.rot.set(e.rot[0] + s * 2, e.rot[1], e.rot[2] + s * 1.5);
  out.leftTarget = e.l && e.lw > 0.001 ? (fromFrac(box, e.l, P.lt.pos), P.lt.w = e.lw, P.lt) : null;
  out.rightTarget = e.r && e.rw > 0.001 ? (fromFrac(box, e.r, P.rt.pos), P.rt.w = e.rw, P.rt) : null;
  out.leftHand = e.lh; out.rightHand = e.rh;
  // Băng + tay trái lúc đổi băng: FpHands.swapMag lo (style không đặt).
  out.magPos = undefined; out.magVisible = undefined;
  if (PER_SHELL.has(weapon)) out.magPos = null; // shotgun ống: không có băng rời
  return out;
}

/**
 * Viên đạn shotgun trong tay trái lúc nạp từng viên (GLB không có): vỏ nhựa đỏ + đáy đồng, dựng bằng code MỘT lần mỗi rig.
 * Không gắn vào cây tay (kiểm xuyên duyệt cả bàn tay) mà treo ở gốc rig và bám đầu ngón trỏ trái trong onBeforeRender
 * (sau khi IK đã đặt ngón). Hiện từ lúc kẹp viên tới lúc ấn vào ống (SHELL_SHOW, phần lượt); thôi gọi sample → ẩn.
 */
export const SHELL_SHOW = [0.2, 0.66] as const;
/** Kích thước viên 12 gauge (m): đường kính, dài vỏ, dài đáy đồng; dời so với khớp đốt cuối ngón trỏ (hệ đốt). */
const SHELL_DIM = { r: 0.014, len: 0.09, base: 0.022, at: [0.016, -0.022, -0.016] as V3 }; // to hơn thật ~1.35 lần như bật lửa (tay khối to)
interface HeldShell { meshes: THREE.Mesh[]; local: THREE.Matrix4[]; tip: THREE.Object3D; seen: number; on: boolean }
const shells = new WeakMap<THREE.Object3D, HeldShell | null>();
let shellGeo: { hull: THREE.CylinderGeometry; base: THREE.CylinderGeometry; mh: THREE.Material; mb: THREE.Material } | null = null;
const _zero = new THREE.Matrix4().makeScale(0, 0, 0), _sp = new THREE.Vector3(), _sq = new THREE.Quaternion(), _ss = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
function heldShell(gun: THREE.Object3D): HeldShell | null {
  if (shells.has(gun)) return shells.get(gun)!;
  const root = rigRootOf(gun), tip = root?.getObjectByName('Finger_L_1_2');
  let h: HeldShell | null = null;
  if (root && tip) {
    const D = SHELL_DIM;
    shellGeo ??= {
      hull: new THREE.CylinderGeometry(D.r, D.r, D.len - D.base, 12), base: new THREE.CylinderGeometry(D.r * 1.06, D.r * 1.06, D.base, 12),
      mh: new THREE.MeshStandardMaterial({ color: 0xb3161b, roughness: 0.55, metalness: 0 }),
      mb: new THREE.MeshStandardMaterial({ color: 0xc8963e, roughness: 0.3, metalness: 1 }),
    };
    // Trục viên nằm ngang qua ngón (trục X đốt): xoay trụ (trục Y) 90° quanh Z; vỏ về +X, đáy đồng về −X
    const rz = new THREE.Matrix4().makeRotationZ(Math.PI / 2), at = new THREE.Matrix4().makeTranslation(D.at[0], D.at[1], D.at[2]);
    const hullL = at.clone().multiply(rz).multiply(new THREE.Matrix4().makeTranslation(0, -D.base / 2, 0));
    const baseL = at.clone().multiply(rz).multiply(new THREE.Matrix4().makeTranslation(0, (D.len - D.base) / 2, 0));
    h = { meshes: [], local: [hullL, baseL], tip, seen: -1, on: false };
    const hh = h;
    [[shellGeo.hull, shellGeo.mh], [shellGeo.base, shellGeo.mb]].forEach(([g, m], i) => {
      const me = new THREE.Mesh(g as THREE.BufferGeometry, m as THREE.Material);
      me.name = 'HeldShell'; me.frustumCulled = false; me.castShadow = false; me.matrixAutoUpdate = false; me.visible = false; me.renderOrder = 10;
      me.onBeforeRender = () => {
        // Bám đầu ngón (matrixWorld đã cập nhật khung này); quá 0.1 s không có mẫu nạp → thu nhỏ về 0 (vẽ trước khi kịp ẩn)
        if (!hh.on || performance.now() - hh.seen > 100) { me.matrixWorld.copy(_zero); me.visible = false; return; }
        // Kích thước thật (bỏ tỉ lệ xương, như bật lửa ở viewmodel.ts): chỉ lấy vị trí + hướng đốt ngón
        hh.tip.matrixWorld.decompose(_sp, _sq, _ss);
        me.matrixWorld.compose(_sp, _sq, _one).multiply(hh.local[i]);
      };
      root.add(me); hh.meshes.push(me);
    });
  }
  shells.set(gun, h);
  return h;
}
/** Bật / tắt viên đạn trong tay theo phần lượt (chỉ khẩu nạp từng viên). */
function updateShell(weapon: string, p: number, gun: THREE.Object3D) {
  if (!PER_SHELL.has(weapon)) return;
  const h = heldShell(gun);
  if (!h) return;
  h.on = p >= SHELL_SHOW[0] && p < SHELL_SHOW[1];
  h.seen = performance.now();
  for (const m of h.meshes) m.visible = h.on;
}

/**
 * FpHands xoay gốc rig (cảnh GLB, gốc ≈ camera) quanh GỐC của nó, nên một góc nghiêng nhỏ cũng quét súng vào giữa màn hình.
 * Bù: dời thêm v − R·v (v = tâm súng so với gốc rig, hệ cha) để súng xoay quanh chính nó.
 */
const lastR = new WeakMap<THREE.Object3D, THREE.Quaternion>();
const _bq = new THREE.Quaternion(), _id = new THREE.Quaternion(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _c = new THREE.Vector3();
function rigRootOf(gun: THREE.Object3D): THREE.Object3D | null {
  // camera > viewmodel root > group > cảnh GLB (gốc rig) > … > súng
  const chain: THREE.Object3D[] = [];
  for (let o: THREE.Object3D | null = gun; o; o = o.parent) chain.push(o);
  const ci = chain.findIndex(o => (o as THREE.Camera).isCamera);
  return ci >= 3 ? chain[ci - 3] : null;
}
export function pivotFix(s: ReloadSample, gun: THREE.Object3D, box: THREE.Box3) {
  const root = rigRootOf(gun);
  if (!root || !s.gunRot || !s.gunOffset) return;
  const R = _q.setFromEuler(s.gunRot);
  box.getCenter(_c);
  gun.updateMatrixWorld(true);
  _c.applyMatrix4(gun.matrixWorld);                 // thế giới
  root.worldToLocal(_c);                            // hệ rig (không đổi theo style)
  const prev = lastR.get(root);
  const baseQ = _bq.copy(prev ?? _id).invert().multiply(root.quaternion);
  _v.copy(_c).applyQuaternion(baseQ);              // v trong hệ cha
  s.gunOffset.add(_v).sub(_c.copy(_v).applyQuaternion(R));
  if (prev) prev.copy(R); else lastR.set(root, R.clone());
}

/**
 * Hộp đạn súng máy (M249, Negev): FpHands không chạy nhịp đổi băng chung cho hộp to → style tự lo hộp + tay trái.
 * Tay trái áp lòng bàn tay mở vào MẶT TRÁI hộp (cách mặt gap m, không nắm quanh hộp to), kéo hộp xuống, hộp mới lên, ấn khớp.
 * Mốc (phần lượt): reach tay tới hộp · pull hộp xuống d1 (m) · away thả tiếp tới d2 ra khỏi khung · hide ẩn (đổi hộp) ·
 * up hộp mới lên còn pre (m) · seat ấn khớp · back tay về ốp (từ 0.72 FpHands để style lo tay trái).
 */
export const BOX = { reach: [0.02, 0.12], pull: [0.14, 0.3], away: [0.3, 0.4], hide: [0.38, 0.46], up: [0.46, 0.56], seat: [0.56, 0.65],
  back: [0.72, 0.9], via: [0.06, 0.8], d1: 0.07, d2: 0.35, pre: 0.06, gap: 0.035, out: 0.06 } as const;
/** Điểm via theo khung bao súng (x phải, y lên, z đuôi→nòng). */
const BOX_VIA: V3 = [0.4, -0.25, 0.62];
/** Via riêng từng khẩu (Negev: ốp ngắn hơn, tay cầm gần hộp khoá hơn). */
const BOX_VIA_W: Record<string, V3> = { negev: [0.42, -0.5, 0.55] };
export const BOX_GUNS = new Set(['m249', 'negev']);
const sm01 = (a: number, b: number, x: number) => ease(Math.min(1, Math.max(0, (x - a) / (b - a))));
/** Độ hạ hộp (m) và trọng số tay trái theo phần lượt f. */
export function boxAt(f: number) {
  const B = BOX;
  const d = f < B.pull[0] ? 0 : f < B.pull[1] ? B.d1 * sm01(B.pull[0], B.pull[1], f)
    : f < B.away[1] ? B.d1 + (B.d2 - B.d1) * sm01(B.away[0], B.away[1], f)
    : f < B.up[0] ? B.d2 : f < B.up[1] ? B.d2 + (B.pre - B.d2) * sm01(B.up[0], B.up[1], f)
    : f < B.seat[1] ? B.pre * (1 - sm01(B.seat[0], B.seat[1], f)) : 0;
  // Tay vào / ra qua điểm DƯỚI ốp (via): trọng số chỉ tăng / giảm ở via (đi thẳng lên ốp, dưới thân), giữa via và hộp tay theo đích
  const w = sm01(B.reach[0], B.via[0], f) * (1 - sm01(B.via[1], B.back[1], f));
  const k = sm01(B.via[0], B.reach[1], f) * (1 - sm01(B.back[0], B.via[1], f)); // 0 = ở via, 1 = ở hộp
  return { d, w, k, hidden: f > B.hide[0] && f < B.hide[1] };
}
/** via: điểm dưới ốp lót tay (hệ súng) — tay trái vào / ra hộp đi qua đây, không cắt ngang thân. */
interface BoxInfo { base: THREE.Vector3; ctr: THREE.Vector3; left: THREE.Vector3; down: THREE.Vector3; half: number; via: THREE.Vector3 }
const boxes = new WeakMap<THREE.Object3D, BoxInfo | null>();
function boxOf(gun: THREE.Object3D, fr: GunFrame, weapon: string): BoxInfo | null {
  if (boxes.has(gun)) return boxes.get(gun)!;
  const mag = gun.getObjectByName('Magazine');
  let info: BoxInfo | null = null;
  if (mag) {
    gun.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(gun.matrixWorld).invert(), m = new THREE.Matrix4();
    const base = new THREE.Vector3().setFromMatrixPosition(m.multiplyMatrices(inv, mag.matrixWorld));
    const bb = new THREE.Box3(), tmp = new THREE.Box3();
    mag.traverse(o => {
      const me = o as THREE.Mesh;
      if (!me.isMesh || !me.geometry) return;
      if (!me.geometry.boundingBox) me.geometry.computeBoundingBox();
      bb.union(tmp.copy(me.geometry.boundingBox!).applyMatrix4(m.multiplyMatrices(inv, me.matrixWorld)));
    });
    if (!bb.isEmpty()) {
      const left = fromFrac(fr, [0, 0.5, 0.5]).sub(fromFrac(fr, [1, 0.5, 0.5])).normalize();
      const down = fromFrac(fr, [0.5, 0, 0.5]).sub(fromFrac(fr, [0.5, 1, 0.5])).normalize();
      const ctr = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
      const half = (Math.abs(left.x) * sz.x + Math.abs(left.y) * sz.y + Math.abs(left.z) * sz.z) / 2;
      info = { base, ctr, left, down, half, via: viaOf(weapon, fr) };
    }
  }
  boxes.set(gun, info);
  return info;
}
function viaOf(weapon: string, fr: GunFrame): THREE.Vector3 { return fromFrac(fr, BOX_VIA_W[weapon] ?? BOX_VIA); }
const BOXP = { mag: new THREE.Vector3() };
/** Ghi hộp đạn + tay trái của súng máy vào mẫu (thuần với BoxInfo cho sẵn). */
export function applyBox(s: ReloadSample, f: number, b: BoxInfo) {
  const { d, w, k, hidden } = boxAt(f);
  s.magPos = BOXP.mag.copy(b.base).addScaledVector(b.down, d);
  s.magVisible = !hidden;
  if (w > 1e-3) {
    const lt = POOL.lt;
    lt.pos.copy(b.ctr).addScaledVector(b.left, b.half + BOX.gap).addScaledVector(b.down, d).lerp(b.via, 1 - k);
    // Lúc rời ốp (đầu lượt): via lệch ra ngoài bên trái — ngón bóc khỏi mặt bên ốp trước khi hạ (Negev: f11–f32 cắm thân ở ~0.03 lượt)
    if (f < BOX.reach[1]) lt.pos.addScaledVector(b.left, BOX.out * (1 - k));
    lt.w = w;
    s.leftTarget = lt; s.leftHand = k > 0.5 ? 'open' : 'grip';
  }
}

registerReloadStyle({
  weapons: Object.keys(HEAVY_SCRIPTS),
  sample: (w, t, dur, gun) => {
    const f = frameOf(gun); const s = sampleHeavy(w, t, dur, f);
    if (BOX_GUNS.has(w)) { const b = boxOf(gun, f, w); if (b) applyBox(s, phaseOf(w, t, dur), b); }
    updateShell(w, phaseOf(w, t, dur), gun);
    pivotFix(s, gun, f.box); return s;
  },
});
