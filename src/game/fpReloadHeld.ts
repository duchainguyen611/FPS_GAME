import * as THREE from 'three';
import type { HandPose } from './fpHand';
import { registerReloadStyle, type ReloadPart, type ReloadSample } from './fpReloadApi';

/**
 * Nạp đạn P90 (Nhím Rừng) và R8 (Cối Xay) góc nhìn thứ nhất — người dùng 2026-12-24: "đúng logic và không bị súng đè lên tay".
 *
 * Nguyên tắc: kịch bản đặt ĐƯỜNG ĐI CỦA VẬT (băng đạn, kẹp đạn nhanh) trong hệ súng; bàn tay suy ra từ vật qua một khung nắm
 * cố định, nên vật luôn nằm trong tay. Lúc tay không cầm gì thì đi theo khoá riêng, vòng ngoài thân súng.
 * Mọi mốc theo u = t / dur (dur do luật chơi quyết định, không đổi). Hệ súng: +Z đầu nòng, +Y lên, +X sang TRÁI súng; mét, rad.
 */
type V3 = readonly [number, number, number];
/** Khoá đường đi: u, vị trí, góc (Euler XYZ), stop = dừng hẳn ở khoá (vận tốc 0). */
interface Key { u: number; p: V3; r?: V3; stop?: boolean }

const v = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const IDENT = new THREE.Vector3(1, 1, 1);

/** Nội suy Hermite qua các khoá: đi liền mạch qua khoá giữa, dừng hẳn ở khoá `stop` và hai đầu. */
export function track(keys: readonly Key[], u: number): { p: THREE.Vector3; r: THREE.Vector3 } {
  const n = keys.length;
  if (u <= keys[0].u) return { p: v(keys[0].p), r: v(keys[0].r ?? [0, 0, 0]) };
  if (u >= keys[n - 1].u) return { p: v(keys[n - 1].p), r: v(keys[n - 1].r ?? [0, 0, 0]) };
  let i = 0;
  while (i < n - 2 && u >= keys[i + 1].u) i++;
  const a = keys[i], b = keys[i + 1], h = b.u - a.u, t = (u - a.u) / h, t2 = t * t, t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
  const chan = (g: (k: Key) => V3) => {
    const slope = (j: number, c: number) => {
      if (j <= 0 || j >= n - 1 || keys[j].stop) return 0;
      const d0 = (g(keys[j])[c] - g(keys[j - 1])[c]) / (keys[j].u - keys[j - 1].u), d1 = (g(keys[j + 1])[c] - g(keys[j])[c]) / (keys[j + 1].u - keys[j].u);
      return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);   // trung bình điều hoà: không vọt quá khoá
    };
    const at = (c: number) => h00 * g(a)[c] + h10 * h * slope(i, c) + h01 * g(b)[c] + h11 * h * slope(i + 1, c);
    return new THREE.Vector3(at(0), at(1), at(2));
  };
  return { p: chan((k) => k.p), r: chan((k) => k.r ?? [0, 0, 0]) };
}

/** Khung cổ tay trái (hệ súng / hệ vật): `at` = chỗ điểm `local` của bàn tay chạm vào, `f` hướng ngón, `n` hướng lòng bàn tay. */
export function handFrame(at: V3, f: V3, n: V3, local: V3): THREE.Matrix4 {
  const F = v(f).normalize(), N = v(n);
  N.addScaledVector(F, -N.dot(F)).normalize();
  const Y = F.clone().negate(), Z = N.negate(), X = new THREE.Vector3().crossVectors(Y, Z);
  const M = new THREE.Matrix4().makeBasis(X, Y, Z);
  return M.setPosition(v(at).sub(v(local).applyMatrix4(M)));
}
const mat = (p: THREE.Vector3, r: THREE.Vector3) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(r.x, r.y, r.z)), IDENT);
/** Trộn hai khung (vị trí thẳng, hướng slerp). */
function mixFrame(a: THREE.Matrix4, b: THREE.Matrix4, k: number): THREE.Matrix4 {
  const pa = new THREE.Vector3(), qa = new THREE.Quaternion(), pb = new THREE.Vector3(), qb = new THREE.Quaternion(), s = new THREE.Vector3();
  a.decompose(pa, qa, s); b.decompose(pb, qb, s);
  return a.clone().compose(pa.lerp(pb, k), qa.slerp(qb, k), IDENT);
}
const mixP = (a: HandPose, b: HandPose, k: number): HandPose => ({ t: a.t.map((x, i) => x + (b.t[i] - x) * k), f: a.f.map((q, i) => q.map((x, j) => x + (b.f[i][j] - x) * k)) });

/** Điểm giữa lòng bàn tay (hệ xương tay, mặt lòng). */
const PALM: V3 = [0, -0.055, -0.013];

/** Khoá bàn tay tự do: khung cổ tay, tư thế ngón. */
interface HandKey { u: number; m: THREE.Matrix4; pose: HandPose }
/** Tay theo các khoá: hướng / ngón trộn mềm giữa hai khoá, vị trí đi liền mạch. */
function handAt(keys: readonly HandKey[], u: number): { m: THREE.Matrix4; pose: HandPose } {
  let i = 0;
  while (i < keys.length - 2 && u >= keys[i + 1].u) i++;
  const a = keys[i], b = keys[i + 1], k = smooth(a.u, b.u, u);
  const m = mixFrame(a.m, b.m, k);
  const e = (x: THREE.Matrix4) => { const q = x.elements; return [q[12], q[13], q[14]] as const; };
  return { m: m.setPosition(track(keys.map((x) => ({ u: x.u, p: e(x.m) })), u).p), pose: mixP(a.pose, b.pose, k) };
}

/**
 * Xoay súng quanh chỗ nắm báng (hệ gốc viewmodel ≈ hệ camera): rx ngóc nòng, ry quay nòng sang trái, rz nghiêng nóc sang trái.
 */
function gunMove(k: { p: THREE.Vector3; r: THREE.Vector3 }, pivot: V3): Pick<ReloadSample, 'gunOffset' | 'gunRot'> {
  const e = new THREE.Euler(k.r.x, k.r.y, k.r.z), P = v(pivot);
  return { gunRot: e, gunOffset: k.p.add(P).sub(P.clone().applyEuler(e)) };
}
/**
 * Khung cổ tay trái lúc cầm súng (hệ súng, đo từ FpHands: FP_GRIPS → leftFrame) và hướng rút tay ra không quệt thân súng:
 * P90 rút dọc ngón xuống dưới – trái; R8 lùi lòng bàn tay ra trái.
 */
const GRIP_L = {
  p90: { m: new THREE.Matrix4().fromArray([-0.4536, 0, -0.8912, 0, 0.554, -0.7833, -0.282, 0, -0.6981, -0.6216, 0.3553, 0, -0.0087, -0.1382, 0.0732, 1]), out: [0.075, -0.14, -0.045] as V3 },
  r8: { m: new THREE.Matrix4().fromArray([-0.1227, -0.9903, 0.0648, 0, 0.5189, -0.1197, -0.8464, 0, 0.846, -0.0702, 0.5286, 0, 0.0574, -0.0765, -0.0494, 1]), out: [0.065, -0.015, 0.03] as V3 },
};
/** Khung tay vừa rời / sắp về chỗ cầm: cùng hướng bàn tay, lùi theo `out` × k. */
const offGrip = (id: keyof typeof GRIP_L, k = 1) => GRIP_L[id].m.clone().premultiply(new THREE.Matrix4().makeTranslation(GRIP_L[id].out[0] * k, GRIP_L[id].out[1] * k, GRIP_L[id].out[2] * k));
/** Mốc rời / về chỗ cầm: ngón mở [0]–[1], tay rời [0]–[2]; tay về [3]–[4], ngón khép [4]–[5]. */
type Leave = readonly [number, number, number, number, number, number];
const handW = (u: number, a: Leave) => smooth(a[0], a[2], u) * (1 - smooth(a[3], a[4], u));
const fingerW = (u: number, a: Leave) => smooth(a[0], a[1], u) * (1 - smooth(a[4] - 0.015, a[5], u));
const P90_LEAVE: Leave = [0, 0.02, 0.045, 0.905, 0.965, 1], R8_LEAVE: Leave = [0, 0.02, 0.05, 0.89, 0.95, 0.995];

const RELAX: HandPose = { t: [0.25, 0.6, 0.45, 0.2, 0.2], f: [[0.05, 0.25, 0.3, 0.2], [0.02, 0.28, 0.34, 0.2], [-0.02, 0.32, 0.38, 0.22], [-0.06, 0.38, 0.42, 0.25]] };

// ───────────────────────────── P90 ─────────────────────────────

/** Băng P90 (hệ node Magazine): nửa rộng 22 mm, nửa dày 9 mm, dài 280 mm dọc nòng. Tay úp vòm, ngón vắt qua mép phải, ngón cái mép trái. */
const P90_GRASP = handFrame([0.02, 0.046, -0.02], [-1, -0.06, 0.2], [0, -1, 0], [0, -0.07, -0.013]);
const P90_CLAMP: HandPose = { t: [0.2, -0.4, 0.3, 0.3, 0], f: [[0.03, 0.5, 1, 0.4], [0, 0.4, 1, 0.5], [-0.03, 0.34, 1, 0.58], [-0.06, 0.5, 0.4, 0.2]] };
const P90_OPEN: HandPose = { t: [0.35, 0.4, 0.6, 0.1, 0.1], f: [[0.06, 0.2, 0.3, 0.2], [0.02, 0.2, 0.3, 0.2], [-0.03, 0.22, 0.32, 0.2], [-0.08, 0.28, 0.36, 0.22]] };
const P90_FLAT: HandPose = { t: [0.2, 0.3, 0.5, 0.1, 0.1], f: [[0.04, 0.08, 0.12, 0.08], [0.01, 0.08, 0.12, 0.08], [-0.02, 0.1, 0.12, 0.08], [-0.06, 0.12, 0.14, 0.1]] };
/** Mốc: nắm băng cũ, buông ngoài khung, băng mới, khớp, buông tay. */
export const P90_T = { grab: 0.165, gone: 0.36, fresh: 0.42, seat: 0.655, free: 0.675 } as const;
/** Băng cũ: bật đuôi lên (xoay quanh mép trước) → nhấc, kéo lùi → hạ ra ngoài bên trái, khuất khung. */
const P90_OUT: Key[] = [
  { u: 0.165, p: [0, 0, 0], stop: true },
  { u: 0.2, p: [0, 0.026, -0.004], r: [0.19, 0, 0] },
  { u: 0.25, p: [0.035, 0.05, -0.05], r: [0.2, 0, 0.15] },
  { u: 0.31, p: [0.2, 0.0, -0.07], r: [0.1, 0, 0.55] },
  { u: 0.36, p: [0.27, -0.24, -0.1], r: [0, 0, 0.7] },
];
/** Băng mới: từ dưới trái lên → đưa trên nóc, đầu băng chúc → cắm đầu trước → ấn đuôi xuống khớp. */
const P90_IN: Key[] = [
  { u: 0.42, p: [0.27, -0.24, -0.1], r: [0, 0, 0.7] },
  { u: 0.49, p: [0.17, 0.02, -0.075], r: [0.12, 0, 0.45] },
  { u: 0.55, p: [0.025, 0.052, -0.045], r: [0.22, 0, 0.1] },
  { u: 0.605, p: [0, 0.029, -0.003], r: [0.2, 0, 0], stop: true },
  { u: 0.655, p: [0, 0, 0], stop: true },
];
const P90_GUN: Key[] = [
  { u: 0, p: [0, 0, 0] },
  { u: 0.12, p: [-0.02, -0.035, -0.03], r: [-0.02, 0.06, 0.3], stop: true },
  { u: 0.16, p: [-0.02, -0.038, -0.03], r: [-0.03, 0.06, 0.32] },
  { u: 0.21, p: [-0.02, -0.055, -0.03], r: [0.02, 0.06, 0.32] },   // đuôi băng bật khỏi chốt: súng hẩy theo
  { u: 0.36, p: [-0.02, -0.065, -0.03], r: [-0.02, 0.05, 0.3] },
  { u: 0.6, p: [-0.02, -0.06, -0.03], r: [0, 0.06, 0.32] },
  { u: 0.66, p: [-0.02, -0.07, -0.03], r: [-0.05, 0.06, 0.32] },   // ấn băng khớp: súng lún
  { u: 0.7, p: [-0.02, -0.05, -0.03], r: [0.0, 0.06, 0.3] },
  { u: 0.755, p: [-0.02, -0.036, -0.03], r: [0.0, 0.06, 0.3] },
  { u: 0.775, p: [-0.02, -0.048, -0.03], r: [-0.04, 0.06, 0.3] },   // vỗ
  { u: 0.83, p: [-0.015, -0.03, -0.02], r: [0.01, 0.04, 0.22] },
  { u: 1, p: [0, 0, 0] },
];
const P90_REST: V3 = [0, 0.094, -0.05], P90_PIVOT: V3 = [0.17, -0.2, -0.5];
const p90Mag = (keys: readonly Key[], u: number) => {
  // Góc x xoay quanh mép trước băng (đầu băng tì vào ổ, đuôi nhấc lên)
  const k = track(keys, u), M = mat(new THREE.Vector3(), k.r), front = new THREE.Vector3(0, 0, 0.14);
  return M.setPosition(k.p.add(v(P90_REST)).add(front).sub(front.clone().applyMatrix4(M)));
};
const palmAt = (at: V3, f: V3, n: V3) => handFrame(at, f, n, PALM);
const P90_HAND: HandKey[] = [
  { u: 0.03, m: offGrip('p90'), pose: P90_OPEN },
  { u: 0.075, m: palmAt([0.15, 0.0, 0.03], [0.08, 0.92, 0.38], [-1, 0, 0]), pose: P90_OPEN },
  { u: 0.127, m: palmAt([0.075, 0.18, -0.03], [-0.95, 0.15, 0.32], [-0.2, -1, 0]), pose: P90_OPEN },
  { u: P90_T.grab, m: p90Mag(P90_OUT, 0).multiply(P90_GRASP), pose: P90_CLAMP },
];
const P90_BACK: HandKey[] = [
  { u: P90_T.free, m: p90Mag(P90_IN, 1).multiply(P90_GRASP), pose: P90_CLAMP },
  { u: 0.735, m: palmAt([0.012, 0.17, -0.09], [-1, 0.12, 0.3], [0, -1, 0]), pose: P90_FLAT },
  { u: 0.77, m: palmAt([0.006, 0.107, -0.09], [-1, 0.03, 0.3], [0, -1, 0]), pose: P90_FLAT },   // vỗ đuôi băng
  { u: 0.81, m: palmAt([0.06, 0.16, -0.04], [-0.95, 0.2, 0.3], [-0.2, -1, 0]), pose: P90_OPEN },
  { u: 0.86, m: palmAt([0.155, 0.0, 0.03], [0.08, 0.92, 0.38], [-1, 0, 0]), pose: P90_OPEN },
  { u: 0.91, m: offGrip('p90'), pose: P90_OPEN },
  { u: 1, m: offGrip('p90'), pose: P90_OPEN },
];
const FORE_TOP = new THREE.Vector3(-0.72, 0.62, 0.32), FORE_SIDE = new THREE.Vector3(-0.45, 0.75, 0.48);

/** Nạp P90: nhấc băng dẹt trên nóc, thay băng, ấn khớp, vỗ. */
export function sampleP90(u: number): ReloadSample {
  const T = P90_T;
  const held = u >= T.grab && u < T.free;
  const M = u < T.fresh ? p90Mag(P90_OUT, u) : p90Mag(P90_IN, u);
  const h = held ? { m: M.clone().multiply(P90_GRASP), pose: P90_CLAMP } : handAt(u < T.grab ? P90_HAND : P90_BACK, u);
  const top = smooth(0.05, 0.12, u) * (1 - smooth(0.8, 0.88, u));
  return hand(h, u, P90_LEAVE, FORE_SIDE.clone().lerp(FORE_TOP, top), gunMove(track(P90_GUN, u), P90_PIVOT), [{
    name: 'Magazine', m: M, visible: u < T.gone || u >= T.fresh,
    inHand: P90_GRASP.clone().invert(), k: smooth(T.grab, T.grab + 0.02, u) * (1 - smooth(T.seat - 0.02, T.seat, u)),
  }]);
}

function hand(h: { m: THREE.Matrix4; pose: HandPose }, u: number, lv: Leave, fore: THREE.Vector3, gun: Pick<ReloadSample, 'gunOffset' | 'gunRot'>, parts: ReloadPart[]): ReloadSample {
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), w = handW(u, lv);
  h.m.decompose(pos, quat, new THREE.Vector3());
  return { ...gun, leftTarget: w > 1e-3 ? { pos, quat, w } : null, leftPose: h.pose, leftPoseW: fingerW(u, lv), leftFore: fore.normalize(), parts, magPos: null, magVisible: true };
}

// ───────────────────────────── R8 ─────────────────────────────

/** Ổ quay (hệ súng): tâm lúc đóng / lúc bật hẳn sang trái; dài 6 cm dọc nòng, bán kính ~2 cm; 8 viên trên vòng bán kính `ring`. */
export const R8_CYL = { closed: [0, 0.05, 0.035] as V3, open: [0.044, 0.032, 0.037] as V3, back: -0.03, ring: 0.0135, rounds: 8 } as const;
export const R8_T = { open: [0.08, 0.15], push: [0.225, 0.26, 0.31], drop: 0.45, load: [0.44, 0.6], release: 0.635, away: 0.7, close: [0.725, 0.775], fresh: 0.6 } as const;
const R8_PIVOT: V3 = [0.17, -0.2, -0.42];
const R8_GUN: Key[] = [
  { u: 0, p: [0, 0, 0] },
  { u: 0.09, p: [-0.03, 0.02, -0.02], r: [0.15, 0.1, 0.25] },
  { u: 0.15, p: [-0.05, 0.035, -0.03], r: [0.3, 0.05, 0.3] },
  { u: 0.22, p: [-0.06, 0.05, -0.04], r: [0.95, -0.05, 0.12], stop: true },   // dựng nòng: vỏ rơi xuống
  { u: 0.255, p: [-0.06, 0.04, -0.04], r: [0.9, -0.05, 0.12] },
  { u: 0.31, p: [-0.06, 0.055, -0.04], r: [0.92, -0.05, 0.12] },
  { u: 0.42, p: [-0.05, 0.06, -0.05], r: [-0.12, 0.3, 0.12] },   // chúc nòng, quay đuôi ổ về phía mình
  { u: 0.57, p: [-0.05, 0.06, -0.05], r: [-0.16, 0.32, 0.12] },
  { u: 0.6, p: [-0.05, 0.055, -0.055], r: [-0.18, 0.32, 0.12] },    // tra đạn: đẩy nhẹ
  { u: 0.71, p: [-0.05, 0.05, -0.05], r: [-0.08, 0.26, 0.14] },
  { u: 0.775, p: [-0.03, 0.03, -0.03], r: [0.08, 0.12, -0.1] },     // hẩy ổ vào khung
  { u: 0.84, p: [-0.01, 0.01, -0.01], r: [0.05, 0.03, -0.02] },
  { u: 1, p: [0, 0, 0] },
];
/** Độ mở ổ quay 0..1. */
export const r8Open = (u: number) => smooth(R8_T.open[0], R8_T.open[1], u) * (1 - smooth(R8_T.close[0], R8_T.close[1], u));
const r8Cyl = (s: number, spin: number) => {
  const c = R8_CYL.closed, o = R8_CYL.open, a = s * Math.PI / 2;
  // Quay quanh trục tay đòn phía dưới: ra ngang trước, hạ sau (cung tròn)
  return mat(new THREE.Vector3(c[0] + (o[0] - c[0]) * Math.sin(a), c[1] + (o[1] - c[1]) * (1 - Math.cos(a)), c[2] + (o[2] - c[2]) * s), new THREE.Vector3(0, 0, spin));
};
/** Kẹp đạn nhanh (gốc = mặt sau ổ quay khi tra hết; viên đạn chĩa +Z, núm vặn ở −Z). */
const L0: V3 = [R8_CYL.open[0], R8_CYL.open[1], R8_CYL.open[2] + R8_CYL.back];
const at = (dx: number, dy: number, dz: number): V3 => [L0[0] + dx, L0[1] + dy, L0[2] + dz];
const R8_LOADER: Key[] = [
  { u: 0.4, p: at(0.14, -0.28, -0.06), r: [-0.3, 0.3, 0] },
  { u: 0.49, p: at(0.045, 0.0, -0.075), r: [-0.1, 0.15, 0] },
  { u: 0.54, p: at(0, 0, -0.05), r: [0, 0, 0] },
  { u: 0.595, p: at(0, 0, 0), r: [0, 0, 0], stop: true },
  { u: 0.63, p: at(0, 0, 0), r: [0, 0, 0.5], stop: true },        // vặn núm nhả đạn
  { u: 0.665, p: at(0.03, 0.0, -0.05), r: [0, 0.1, 0.5] },
  { u: 0.72, p: at(0.13, -0.2, -0.08), r: [-0.3, 0.3, 0.5] },
];
/** Nắm núm kẹp đạn: bàn tay ngửa đưa vào từ bên trái (không che ổ quay, không vướng tay phải), núm nằm ở đầu ngón. */
const R8_PINCH: HandPose = { t: [0.75, 0.55, 0.2, 0.3, 0.3], f: [[0.02, 0.95, 0.6, 0.35], [0, 0.95, 0.65, 0.4], [-0.03, 1.15, 1.0, 0.6], [-0.07, 1.25, 1.1, 0.7]] };
const R8_GRASP = handFrame([0, 0, -0.022], [-0.88, 0.32, 0.34], [-0.25, 0.6, -0.76], [-0.02, -0.115, -0.047]);
const R8_CUP: HandPose = { t: [0.3, 0.5, 0.5, 0.15, 0.15], f: [[0.04, 0.35, 0.4, 0.25], [0.01, 0.38, 0.42, 0.25], [-0.02, 0.42, 0.46, 0.28], [-0.06, 0.48, 0.5, 0.3]] };
const R8_FLAT: HandPose = { t: [0.2, 0.3, 0.55, 0.1, 0.1], f: [[0.04, 0.1, 0.14, 0.1], [0.01, 0.1, 0.14, 0.1], [-0.02, 0.12, 0.14, 0.1], [-0.06, 0.14, 0.16, 0.12]] };
const ROD_F: V3 = [0.42, 0.9, 0.1], ROD_N: V3 = [0, 0.1, -1], ROD_L: V3 = [0.022, -0.055, -0.013];
const rodAt = (z: number) => handFrame([R8_CYL.open[0], R8_CYL.open[1], z], ROD_F, ROD_N, ROD_L);
/** Cần đẩy vỏ: đầu cần ở trước ổ quay, bấm lùi 2 cm. */
export const R8_ROD = { len: 0.045, stroke: 0.02 };
const ROD_Z = R8_CYL.open[2] + 0.031 + R8_ROD.len;
const r8Rod = (u: number) => smooth(R8_T.push[0], R8_T.push[1], u) * (1 - smooth(R8_T.push[1] + 0.01, R8_T.push[2], u));
const R8_HAND: HandKey[] = [
  { u: 0.03, m: offGrip('r8'), pose: R8_CUP },
  { u: 0.08, m: palmAt([0.085, 0.03, 0.05], [0, 0.88, 0.46], [-1, 0, 0]), pose: R8_CUP },
  { u: 0.15, m: palmAt([0.082, 0.03, 0.06], [-0.1, 0.9, 0.4], [-1, 0, -0.1]), pose: R8_CUP },   // đỡ ổ bật ra
  { u: 0.2, m: rodAt(ROD_Z + 0.04), pose: R8_FLAT },
  { u: R8_T.push[0], m: rodAt(ROD_Z + 0.004), pose: R8_FLAT },
  { u: R8_T.push[1], m: rodAt(ROD_Z - R8_ROD.stroke), pose: R8_FLAT },   // đẩy cần: 8 vỏ tuột ra
  { u: 0.3, m: rodAt(ROD_Z + 0.03), pose: R8_FLAT },
  { u: 0.35, m: palmAt([0.17, -0.12, 0.04], [-0.3, 0.6, 0.6], [-0.9, 0, -0.3]), pose: RELAX },
  { u: 0.4, m: r8Loader(0.4).multiply(R8_GRASP), pose: R8_PINCH },
];
const R8_BACK: HandKey[] = [
  { u: R8_T.away - 0.02, m: r8Loader(R8_T.away - 0.02).multiply(R8_GRASP), pose: R8_PINCH },
  { u: R8_T.close[0], m: palmAt([0.082, 0.04, 0.045], [-0.15, 0.85, 0.45], [-1, 0.05, 0]), pose: R8_FLAT },
  { u: R8_T.close[1], m: palmAt([0.031, 0.05, 0.045], [-0.15, 0.85, 0.45], [-1, 0.05, 0]), pose: R8_FLAT },   // ấn ổ vào khung
  { u: 0.83, m: palmAt([0.085, 0.01, 0.05], [-0.25, 0.75, 0.55], [-0.95, 0, -0.1]), pose: R8_CUP },
  { u: 0.905, m: offGrip('r8'), pose: R8_CUP },
  { u: 1, m: offGrip('r8'), pose: R8_CUP },
];
function r8Loader(u: number) { const k = track(R8_LOADER, u); return mat(k.p, k.r); }
const R8_FORE_LOW = new THREE.Vector3(-0.35, 0.8, 0.48), R8_FORE_LOAD = new THREE.Vector3(-0.72, 0.62, 0.3);

/** Nạp R8: bật ổ quay, dựng nòng đẩy vỏ, tra kẹp 8 viên, gạt ổ vào. */
export function sampleR8(u: number, dur = 2.3): ReloadSample {
  const T = R8_T, s = r8Open(u), rod = r8Rod(u);
  const load = u >= T.load[0] - 0.04 && u < T.away - 0.02;
  const L = r8Loader(u);
  const h = load ? { m: L.clone().multiply(R8_GRASP), pose: R8_PINCH } : handAt(u < 0.5 ? R8_HAND : R8_BACK, u);
  const gun = gunMove(track(R8_GUN, u), R8_PIVOT);
  const C = r8Cyl(s, (Math.PI / 3) * smooth(T.release, T.close[1], u));
  // Vỏ đạn: bị cần đẩy tuột ra sau ổ rồi rơi tự do theo phương thẳng đứng của màn hình (đổi về hệ súng)
  const tf = Math.max(0, u - T.push[1]) * dur;
  const down = new THREE.Vector3(0, -1, 0).applyQuaternion(new THREE.Quaternion().setFromEuler(gun.gunRot!).invert());
  down.set(-down.x, down.y, -down.z);
  const spent = r8Cyl(s, 0);
  spent.setPosition(new THREE.Vector3().setFromMatrixPosition(spent).add(new THREE.Vector3(0, 0, -R8_ROD.stroke * smooth(T.push[0], T.push[1], u) - 0.35 * tf)).addScaledVector(down, 4.9 * tf * tf));
  const load01 = smooth(0.38, 0.46, u) * (1 - smooth(0.68, 0.74, u));
  const inHand = R8_GRASP.clone().invert(), k = smooth(T.load[0] - 0.04, T.load[0], u) * (1 - smooth(0.57, 0.595, u)) + smooth(0.635, 0.655, u);
  const loaded = u >= T.fresh;
  return hand(h, u, R8_LEAVE, R8_FORE_LOW.clone().lerp(R8_FORE_LOAD, load01), gun, [
    { name: 'Cylinder', m: C, visible: true, k: 0 },
    { name: 'R8Crane', m: C.clone().setPosition(new THREE.Vector3().setFromMatrixPosition(C).add(new THREE.Vector3(0, 0, -rod * R8_ROD.stroke))), visible: s > 0.02, k: 0 },
    { name: 'R8Spent', m: spent, visible: s > 0.02 && u < T.drop, k: 0 },
    // Đạn mới: đi cùng kẹp tới khi vặn núm, sau đó nằm lại trong ổ
    { name: 'R8Rounds', m: loaded ? C.clone().multiply(mat(new THREE.Vector3(0, 0, R8_CYL.back), new THREE.Vector3())) : L, inHand, k: loaded ? 0 : k, visible: u >= 0.4 && s > 0.02 },
    { name: 'R8Loader', m: L, inHand, k, visible: u >= 0.4 && u < 0.72 },
  ]);
}

/** Gộp các khối hộp / trụ thành một hình, tô màu đỉnh (dùng chung vật liệu của ổ quay, không thêm shader). */
function tinted(parts: [THREE.BufferGeometry, number][], mat0: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  for (const [geo, hex] of parts) {
    const c = new THREE.Color(hex), n = geo.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(geo, mat0);
    m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false;
    g.add(m);
  }
  return g;
}
const cyl = (r: number, l: number, z: number, x = 0, y = 0, seg = 8) => new THREE.CylinderGeometry(r, r, l, seg).rotateX(Math.PI / 2).translate(x, y, z);
const ring = (f: (x: number, y: number) => [THREE.BufferGeometry, number][]) =>
  Array.from({ length: R8_CYL.rounds }, (_, i) => { const a = (i + 0.5) / R8_CYL.rounds * Math.PI * 2; return f(Math.cos(a) * R8_CYL.ring, Math.sin(a) * R8_CYL.ring); }).flat();
/** Vật phụ của lượt nạp R8 (kẹp đạn, vỏ, cần đẩy): dựng một lần khi nạp lần đầu, gắn vào súng, ẩn khi không nạp. */
function r8Props(gun: THREE.Object3D) {
  if (gun.getObjectByName('R8Loader')) return;
  let m: THREE.Material | null = null;
  gun.getObjectByName('Cylinder')?.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh && !m) m = x.material as THREE.Material; });
  if (!m) return;
  const BRASS = 0xc9973f, LEAD = 0xb06a3c, STEEL = 0x8b949e, DARK = 0x23262b;
  const add = (name: string, parts: [THREE.BufferGeometry, number][]) => { const g = tinted(parts, m!); g.name = name; g.visible = false; gun.add(g); };
  // Vỏ: hệ ổ quay (nằm trong ổ, đít vỏ lộ 1 mm ở mặt sau)
  add('R8Spent', ring((x, y) => [[cyl(0.0043, 0.03, R8_CYL.back + 0.0145, x, y, 6), BRASS]]));
  // Đạn mới: hệ kẹp (z = 0 ở mặt sau ổ quay khi tra hết), đầu đạn phía trước
  add('R8Rounds', ring((x, y) => [[cyl(0.0043, 0.028, 0.013, x, y, 6), BRASS], [cyl(0.0034, 0.01, 0.032, x, y, 6), LEAD]]));
  add('R8Loader', [[cyl(0.0185, 0.008, -0.0055), DARK], [cyl(0.0085, 0.022, -0.02), STEEL]]);
  add('R8Crane', [[new THREE.BoxGeometry(0.036, 0.007, 0.007).translate(-0.018, -0.006, 0.0345), STEEL], [cyl(0.0032, R8_ROD.len, 0.031 + R8_ROD.len / 2, 0, 0, 6), STEEL], [cyl(0.0052, 0.006, 0.031 + R8_ROD.len - 0.003), STEEL]]);
}

registerReloadStyle({ weapons: ['p90'], held: true, sample: (_w, t, dur) => sampleP90(clamp01(t / dur)) });
registerReloadStyle({ weapons: ['r8'], held: true, sample: (_w, t, dur, gun) => { r8Props(gun); return sampleR8(clamp01(t / dur), dur); } });
