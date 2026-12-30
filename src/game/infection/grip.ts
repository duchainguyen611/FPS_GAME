import * as THREE from 'three';

/**
 * Cầm đại kiếm hai tay (Hộ Vệ, người dùng 2026-12-27): đặt thanh kiếm trước, rồi gập hai khuỷu tay cho cả hai bàn tay ôm đúng chuôi,
 * nên suốt cú bổ tay trái không rời kiếm. Dùng chung cho người thứ ba (hệ xương Chest) và góc nhìn thứ nhất (hệ mắt). Chỉ là hình.
 */
type P3 = [number, number, number];
export interface ArmPose { u: P3; l: P3; h: P3 }
/** `at`: tâm nắm tay phải (m; x+ là bên trái người cầm, z+ phía trước). `tip`: góc lưỡi (rad): −π/2 dựng đứng, 0 chĩa tới trước, nhỏ hơn −π/2 là ngả ra sau. `lean`: nghiêng mặt chém (dương: từ trên phải xuống dưới trái). */
export interface SwordPose { at: P3; tip: number; lean: number }
/** Chiều dài bắp tay, cẳng tay, cổ tay → trục chuôi, khoảng cách hai bàn tay trên chuôi (m); khớp tools/creature-gen. */
export const GRIP = { upper: 0.3, lower: 0.27, palm: 0.075, gap: 0.132 } as const;
/** Đòn của Hộ Vệ: chém thường từ vai phải, chém thường từ vai trái, chuột phải bổ dọc, E quét ngang. */
export type SwordKind = 'light' | 'lightL' | 'heavy' | 'e';
/** Một đòn: thế lấy đà → thế hết đà. `reach`: vươn tay thêm giữa đường (m). `body`: thân xoay theo [chúi, xoay, nghiêng] (rad; xoay dương là sang trái). */
export interface SwordMove { up: SwordPose; down: SwordPose; reach: number; body: { up: P3; down: P3 } }
export interface SwordSet { base: SwordPose; cast: SwordPose; moves: Record<SwordKind, SwordMove> }
/** Độ dồn lực: càng lớn thì lưỡi ghìm lâu ở đỉnh rồi lao càng gắt. */
export const POWER: Record<SwordKind, number> = { light: 1.2, lightL: 1.2, heavy: 1.75, e: 1.3 };
/** Các số này dò bằng máy sao cho hai cổ tay luôn trong tầm khớp người thật (`JOINT`) suốt mọi đòn: đổi số nào thì chạy lại tests/infectionGrip.test.ts. */
export const SWORD: Record<'tp' | 'fp', SwordSet> = {
  tp: {
    base: { at: [-0.13, -0.05, 0.3], tip: -1.5, lean: 0.24 }, cast: { at: [-0.04, 0.32, 0.35], tip: -2.11, lean: -0.02 },
    moves: {
      light: { up: { at: [0.171, -0.02, 0.629], tip: -1.16, lean: 0.76 }, down: { at: [0.039, -0.416, 0.42], tip: 0.245, lean: 0.566 }, reach: 0.114, body: { up: [-0.62, -0.735, 0.012], down: [0.392, 0.704, 0.113] } },
      lightL: { up: { at: [0.752, 0.12, 0.751], tip: -1.953, lean: -1 }, down: { at: [-0.016, -0.286, 0.368], tip: 0.091, lean: -0.681 }, reach: 0.093, body: { up: [-0.262, 0.073, 0.148], down: [0.573, -0.735, -0.012] } },
      heavy: { up: { at: [0.001, 0.319, 0.434], tip: -2.025, lean: -0.089 }, down: { at: [-0.051, -0.247, 0.403], tip: 0.053, lean: 0.141 }, reach: 0.105, body: { up: [-0.62, 0.051, 0.061], down: [0.567, 0.076, -0.085] } },
      e: { up: { at: [-0.403, 0.06, 0.236], tip: -2.119, lean: 1.406 }, down: { at: [0.105, -0.5, 0.323], tip: 0.5, lean: 1.383 }, reach: 0.16, body: { up: [-0.05, -0.033, 0.074], down: [-0.324, 1.208, 0.036] } },
    },
  },
  fp: {
    base: { at: [-0.18, -0.23, 0.51], tip: -1.52, lean: 0.19 }, cast: { at: [-0.1, -0.12, 0.51], tip: -1.85, lean: 0.16 },
    moves: {
      light: { up: { at: [-0.317, -0.089, 0.439], tip: -1.743, lean: 0.62 }, down: { at: [0.275, -0.77, -0.089], tip: 0.921, lean: 0.446 }, reach: 0.16, body: { up: [-0.049, -0.122, 0.18], down: [-0.194, 0.259, 0.232] } },
      lightL: { up: { at: [0.537, 0.052, 0.74], tip: -1.804, lean: -0.694 }, down: { at: [-0.121, -0.996, 0.141], tip: 0.735, lean: -0.545 }, reach: 0.156, body: { up: [0.101, 0.2, -0.135], down: [-0.124, -0.466, -0.154] } },
      heavy: { up: { at: [-0.116, -0.18, 0.442], tip: -1.736, lean: 0.157 }, down: { at: [0.259, -0.71, -0.103], tip: 0.939, lean: 0.413 }, reach: 0.16, body: { up: [-0.276, 0.031, -0.062], down: [-0.202, -0.195, -0.158] } },
      e: { up: { at: [-0.317, -0.123, 0.466], tip: -1.812, lean: 1.205 }, down: { at: [0.163, -1.127, 0.269], tip: 0.766, lean: 1.289 }, reach: 0.16, body: { up: [0.063, -0.317, 0.198], down: [-0.4, 1, 0.072] } },
    },
  },
};
/** Hai Chiến Giáp cầm hai vũ khí. */
export type DualId = 'blade' | 'thunder';
export const isDual = (f: string): f is DualId => f === 'blade' || f === 'thunder';
/**
 * Các nhát của Lưỡi Kiếm và Lôi Kích (người dùng 2026-12-29), ghi theo tay phải, tay trái lấy đối xứng: slash chéo từ trên cao xuống, wide quét ngang,
 * rise hất ngược từ dưới lên; ba nhát dùng cả hai tay: scissor kẹp ngang từ hai bên, cross chém chữ X, chop bổ dọc qua đầu.
 */
export type DualCut = 'slash' | 'wide' | 'rise' | 'scissor' | 'cross' | 'chop';
export interface DualStroke { cut: DualCut; arms: readonly ('L' | 'R')[] }
const R = ['R'] as const, L = ['L'] as const, LR = ['R', 'L'] as const;
/** Mỗi đòn gồm những nhát nào, theo thứ tự lúc trúng (`hits` trong HEROES). */
export const COMBO: Record<DualId, Record<'light' | 'heavy' | 'e', readonly DualStroke[]>> = {
  blade: { light: [{ cut: 'slash', arms: R }, { cut: 'slash', arms: L }], heavy: [{ cut: 'wide', arms: R }, { cut: 'wide', arms: L }, { cut: 'rise', arms: R }, { cut: 'rise', arms: L }], e: [{ cut: 'slash', arms: R }, { cut: 'slash', arms: L }, { cut: 'scissor', arms: LR }, { cut: 'cross', arms: LR }] },
  thunder: { light: [{ cut: 'slash', arms: R }, { cut: 'slash', arms: L }], heavy: [{ cut: 'chop', arms: LR }], e: [{ cut: 'scissor', arms: LR }] },
};
/** Độ dồn lực từng nhát, như `POWER`: kiếm nhẹ nên lao ngay, rìu nặng nên ghìm lâu hơn ở đỉnh. */
export const CUT_POWER: Record<DualId, Record<DualCut, number>> = {
  blade: { slash: 1.05, wide: 1.05, rise: 1.05, scissor: 1.2, cross: 1.35, chop: 1.3 }, thunder: { slash: 1.35, wide: 1.35, rise: 1.35, scissor: 1.6, cross: 1.6, chop: 1.85 },
};
/** Thế tay từng nhát, dò bằng scripts/hero-cut-fit.mjs cho lưỡi quét hết màn hình mà cổ tay vẫn trong `JOINT`. */
export const CUTS: Record<DualId, Record<'tp' | 'fp', Partial<Record<DualCut, SwordMove>>>> = {
  blade: {
    tp: {
      slash: { up: { at: [-0.165, 0.24, 0.434], tip: -1.656, lean: 0.911 }, down: { at: [0.072, -0.238, 0.359], tip: 0.157, lean: 0.827 }, reach: 0.034, body: { up: [-0.293, -0.409, -0.028], down: [0.548, 0.71, -0.144] } },
      wide: { up: { at: [-0.206, 0.087, 0.38], tip: -1.42, lean: 1.519 }, down: { at: [0.212, -0.358, 0.218], tip: 0.665, lean: 1.544 }, reach: 0.159, body: { up: [-0.038, -0.644, -0.02], down: [-0.314, 1.05, -0.064] } },
      rise: { up: { at: [0.092, -0.581, 0.298], tip: 0.555, lean: 0.892 }, down: { at: [0.102, 0.034, 0.854], tip: -1.128, lean: 0.863 }, reach: 0.158, body: { up: [0.613, 0.84, -0.16], down: [-0.62, -0.714, -0.149] } },
      scissor: { up: { at: [-0.5, 0.077, 0.27], tip: -2.087, lean: 1.455 }, down: { at: [0.285, -0.369, 0.225], tip: 0.682, lean: 1.613 }, reach: 0.16, body: { up: [-0.18, 0, 0], down: [-0.239, 0, 0] } },
      cross: { up: { at: [-0.358, 0.276, 0.392], tip: -1.979, lean: 0.605 }, down: { at: [0.25, -0.203, 0.232], tip: 0.397, lean: 0.928 }, reach: 0.16, body: { up: [-0.561, 0, 0], down: [0.47, 0, 0] } },
    },
    fp: {
      slash: { up: { at: [-0.194, -0.196, 0.465], tip: -1.451, lean: 0.995 }, down: { at: [0.369, -0.316, 0.212], tip: 0.818, lean: 0.522 }, reach: 0.159, body: { up: [-0.347, -0.336, -0.096], down: [0.389, 0.223, 0.217] } },
      wide: { up: { at: [0.049, 0.025, 0.546], tip: -1.025, lean: 1.426 }, down: { at: [0.284, -0.642, 0.044], tip: 1.062, lean: 1.471 }, reach: 0.16, body: { up: [0.142, -1, -0.048], down: [-0.315, 0.653, 0.12] } },
      rise: { up: { at: [0.348, -0.257, 0.345], tip: 0.507, lean: -5.27 }, down: { at: [-0.29, -0.17, 0.454], tip: -1.369, lean: -5.391 }, reach: 0.055, body: { up: [0.4, 0.793, 0], down: [-0.263, -0.345, -0.02] } },
      scissor: { up: { at: [-0.498, -0.131, 0.354], tip: -2.025, lean: 1.461 }, down: { at: [0.297, -0.443, 0.154], tip: 0.681, lean: 1.426 }, reach: 0.16, body: { up: [0.06, 0, 0], down: [-0.16, 0, 0] } },
      cross: { up: { at: [-0.412, -0.051, 0.386], tip: -1.961, lean: 0.796 }, down: { at: [0.29, -0.466, 0.132], tip: 0.703, lean: 0.829 }, reach: 0.16, body: { up: [-0.16, 0, 0], down: [0.168, 0, 0] } },
    },
  },
  thunder: {
    tp: {
      slash: { up: { at: [-0.335, 0.359, 0.192], tip: -2.249, lean: 0.615 }, down: { at: [0.215, -0.137, 0.31], tip: 0.217, lean: 0.385 }, reach: 0.114, body: { up: [-0.112, 0.066, 0.042], down: [0.612, 0.424, 0.149] } },
      chop: { up: { at: [-0.204, 0.438, 0.323], tip: -2.218, lean: 0.047 }, down: { at: [-0.129, -0.23, 0.42], tip: -0.016, lean: 0.064 }, reach: 0.094, body: { up: [-0.564, 0, 0], down: [0.605, 0, 0] } },
      scissor: { up: { at: [-0.497, 0.072, 0.235], tip: -2.123, lean: 1.452 }, down: { at: [0.253, -0.379, 0.198], tip: 0.724, lean: 1.568 }, reach: 0.16, body: { up: [-0.252, 0, 0], down: [-0.421, 0, 0] } },
    },
    fp: {
      slash: { up: { at: [-0.209, -0.236, 0.448], tip: -1.518, lean: 0.888 }, down: { at: [0.321, -0.388, 0.102], tip: 1.043, lean: 0.429 }, reach: 0.159, body: { up: [-0.378, -0.231, -0.199], down: [0.222, 0.083, 0.169] } },
      chop: { up: { at: [-0.373, -0.293, 0.484], tip: -1.421, lean: 0.13 }, down: { at: [-0.007, -0.734, -0.096], tip: 1.137, lean: 0.018 }, reach: 0.159, body: { up: [-0.368, 0, 0], down: [-0.271, 0, 0] } },
      scissor: { up: { at: [-0.525, -0.128, 0.34], tip: -2.027, lean: 1.464 }, down: { at: [0.254, -0.421, 0.128], tip: 0.706, lean: 1.394 }, reach: 0.16, body: { up: [0.066, 0, 0], down: [-0.207, 0, 0] } },
    },
  },
};
/** Lưỡi Kiếm đang lướt: hai kiếm dang ra hai bên và ngả về sau như cánh, chừa trống giữa màn hình. Thế tay phải, tay trái lấy đối xứng. */
export const DASH_POSE: Record<'tp' | 'fp', SwordPose> = { tp: { at: [-0.5, -0.16, -0.06], tip: -2.45, lean: 0.85 }, fp: { at: [-0.44, -0.3, 0.34], tip: -1.95, lean: 0.95 } };
/** Vai của hai Chiến Giáp này: người thứ ba chung với Hộ Vệ, góc nhìn thứ nhất rộng hơn một chút. */
export const DUAL_SHOULDER: Record<DualId, Record<'tp' | 'fp', P3>> = { blade: { tp: [0.19, 0.2, 0], fp: [0.27, -0.12, 0.1] }, thunder: { tp: [0.19, 0.2, 0], fp: [0.32, -0.12, 0.1] } };
/** Vai so với gốc hệ: Chest (người thứ ba) và mắt (góc nhìn thứ nhất). */
export const SHOULDER: Record<'tp' | 'fp', P3> = { tp: [0.19, 0.2, 0], fp: [0.22, -0.2, 0] };
/** Hướng khuỷu tay ngả về (tay trái; tay phải lấy đối xứng). */
const POLE: Record<'tp' | 'fp', P3> = { tp: [0.7, -0.7, -0.25], fp: [0.9, -0.45, -0.2] };
export const mapSword = (a: SwordPose, f: (v: number, get: (p: SwordPose) => number) => number): SwordPose => ({
  at: [0, 1, 2].map((i) => f(a.at[i], (p) => p.at[i])) as P3, tip: f(a.tip, (p) => p.tip), lean: f(a.lean, (p) => p.lean),
});

const V = () => new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0);
const euler = (q: THREE.Quaternion): P3 => { _e.setFromQuaternion(q, 'XYZ'); return [_e.x, _e.y, _e.z]; };
/**
 * Tầm khớp người thật (độ) khi nắm chuôi: `dev` cổ tay nghiêng về phía ngón út (+) hay ngón cái (−), `flex` gập / ngửa cổ tay,
 * `twist` xoay cẳng tay so với thế ngón cái hướng lên. Khuỷu tay tự xoay tới chỗ cổ tay thoải mái nhất.
 */
export const JOINT = { dev: [-25, 55], flex: [-60, 60], twist: [-85, 85] } as const;
export interface Wrist { dev: number; flex: number; twist: number }
const DEG = 180 / Math.PI, over = (v: number, [a, b]: readonly [number, number]) => Math.max(0, a * 0.6 - v, v - b * 0.6) / 30;
/** Góc cổ tay từ góc xoay cẳng tay và bàn tay. */
export function wristOf(a: ArmPose): Wrist {
  const q = new THREE.Quaternion().setFromEuler(_e.set(a.h[0], a.h[1], a.h[2], 'XYZ')), s = 2 * Math.acos(Math.min(1, Math.abs(q.w))), k = (s < 1e-5 ? 0 : (s / Math.sin(s / 2)) * Math.sign(q.w || 1)) * DEG;
  return { dev: q.x * k, flex: q.z * k, twist: a.l[1] * DEG };
}
/** Gập một tay cho cổ tay tới `wrist` với hướng bàn tay `hand`; khuỷu thích ngả về `pole` nhưng nhường cho cổ tay đúng tầm khớp. */
function solveArm(S: THREE.Vector3, wrist: THREE.Vector3, hand: THREE.Quaternion, pole: THREE.Vector3): { arm: ArmPose; elbow: THREE.Vector3; wrist: THREE.Vector3 } {
  const { upper: A, lower: B } = GRIP, n = wrist.clone().sub(S), len = Math.min(n.length(), (A + B) * 0.998);
  n.normalize();
  const cos = Math.min(1, Math.max(-1, (A * A + len * len - B * B) / (2 * A * len))), side = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(), across = n.clone().cross(side), W = S.clone().addScaledVector(n, len), h = A * Math.sqrt(1 - cos * cos);
  const at = (phi: number) => {
    const elbow = S.clone().addScaledVector(n, A * cos).addScaledVector(side, h * Math.cos(phi)).addScaledVector(across, h * Math.sin(phi));
    const y = S.clone().sub(elbow).normalize(), f = W.clone().sub(elbow).normalize(), z = f.clone().addScaledVector(y, -f.dot(y)).normalize(), x = y.clone().cross(z);
    const U = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(x, y, z)), bend = -Math.acos(Math.min(1, Math.max(-1, -f.dot(y))));
    const rel = U.clone().multiply(new THREE.Quaternion().setFromAxisAngle(_X, bend)).invert().multiply(hand);
    let twist = 2 * Math.atan2(rel.y, rel.w);   // cẳng tay xoay theo bàn tay
    if (twist > Math.PI) twist -= 2 * Math.PI; else if (twist < -Math.PI) twist += 2 * Math.PI;
    const arm: ArmPose = { u: euler(U), l: [bend, twist, 0], h: euler(new THREE.Quaternion().setFromAxisAngle(_Y, -twist).multiply(rel)) }, w = wristOf(arm);
    return { arm, elbow, wrist: W, cost: over(w.dev, JOINT.dev) ** 2 + over(w.flex, JOINT.flex) ** 2 + over(w.twist, JOINT.twist) ** 2 + 0.12 * phi * phi };
  };
  let best = 0, cost = Infinity;
  for (let step = 0.5, from = 0, k = 4; step > 0.02; step /= 3, from = best, k = 2) for (let i = -k; i <= k; i++) { const c = at(from + i * step).cost; if (c < cost) { cost = c; best = from + i * step; } }
  return at(best);
}
/** Một tay phải cầm vũ khí theo thế `p`; vai ở `[-x, y, z]`. */
export function gripOne(p: SwordPose, view: 'tp' | 'fp', [sx, sy, sz]: P3): ArmPose {
  const [px, py, pz] = POLE[view], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.tip, 0, p.lean, 'ZYX')), back = V().set(0, 1, 0).applyQuaternion(q);
  return solveArm(V().set(-sx, sy, sz), V().set(...p.at).addScaledVector(back, GRIP.palm), q, V().set(-px, py, pz)).arm;
}
/** Hai tay ôm chuôi cho một thế kiếm. */
export function gripSword(p: SwordPose, view: 'tp' | 'fp'): { R: ArmPose; L: ArmPose } {
  const [sx, sy, sz] = SHOULDER[view], [px, py, pz] = POLE[view], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.tip, 0, p.lean, 'ZYX')), blade = V().set(0, 0, 1).applyQuaternion(q), back = V().set(0, 1, 0).applyQuaternion(q);
  const r = solveArm(V().set(-sx, sy, sz), V().set(...p.at).addScaledVector(back, GRIP.palm), q, V().set(-px, py, pz));
  const hold = r.wrist.clone().addScaledVector(back, -GRIP.palm).addScaledVector(blade, -GRIP.gap), S = V().set(sx, sy, sz), pole = V().set(px, py, pz);
  let toward = S, l = r;
  for (let i = 0; i < 3; i++) {   // bàn tay trái xoay quanh chuôi cho cổ tay hướng về khuỷu
    const y = toward.clone().sub(hold); y.addScaledVector(blade, -y.dot(blade)).normalize();
    const h = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(y.clone().cross(blade), y, blade));
    l = solveArm(S, hold.clone().addScaledVector(y, GRIP.palm), h, pole);
    toward = l.elbow;
  }
  return { R: r.arm, L: l.arm };
}
/** Ma trận bàn tay (hệ của vai) từ ba góc xoay. */
export function handMatrix(a: ArmPose, shoulder: P3): THREE.Matrix4 {
  const o = new THREE.Matrix4(), step = (r: P3, y: number) => o.multiply(_m.makeRotationFromEuler(_e.set(r[0], r[1], r[2], 'XYZ')).setPosition(0, 0, 0)).multiply(new THREE.Matrix4().makeTranslation(0, y, 0));
  o.makeTranslation(...shoulder);
  step(a.u, -GRIP.upper); step(a.l, -GRIP.lower); step(a.h, 0);
  return o;
}
/** Đoạn lưỡi vẽ vệt chém trong hệ xương bàn tay: gốc vệt → mũi (Lôi Kích: dọc cạnh lưỡi rìu). */
export const BLADE: Record<'guardian' | 'blade' | 'thunder', { root: P3; tip: P3 }> = {
  guardian: { root: [0, -0.1, 0.62], tip: [0, -0.075, 1.36] }, blade: { root: [0, -0.1, 0.4], tip: [0, -0.065, 0.95] }, thunder: { root: [0, -0.2, 0.14], tip: [0, -0.17, 0.62] },
};
