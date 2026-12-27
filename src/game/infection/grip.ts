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
type Moves = 'light' | 'heavy' | 'e';
export interface SwordSet { base: SwordPose; guard: SwordPose; cast: SwordPose; moves: Record<Moves, { up: SwordPose; down: SwordPose }> }
/** Các số này dò bằng máy sao cho hai cổ tay luôn trong tầm khớp người thật (`JOINT`) suốt mọi đòn: đổi số nào thì chạy lại tests/infectionGrip.test.ts. */
export const SWORD: Record<'tp' | 'fp', SwordSet> = {
  tp: {
    base: { at: [-0.13, -0.05, 0.3], tip: -1.5, lean: 0.24 }, guard: { at: [-0.04, 0.01, 0.35], tip: -1.46, lean: -0.56 }, cast: { at: [-0.04, 0.32, 0.35], tip: -2.11, lean: -0.02 },
    moves: {
      light: { up: { at: [-0.15, 0.26, 0.24], tip: -2.38, lean: 0.54 }, down: { at: [0.03, -0.23, 0.32], tip: -0.15, lean: 0.53 } },
      heavy: { up: { at: [-0.04, 0.35, 0.22], tip: -2.58, lean: 0.1 }, down: { at: [-0.03, -0.24, 0.32], tip: -0.1, lean: 0.1 } },
      e: { up: { at: [-0.19, 0.04, 0.27], tip: -2.3, lean: 1.1 }, down: { at: [0.17, -0.14, 0.23], tip: -0.06, lean: 1.32 } },
    },
  },
  fp: {
    base: { at: [-0.18, -0.23, 0.51], tip: -1.52, lean: 0.19 }, guard: { at: [-0.02, -0.21, 0.47], tip: -1.64, lean: -0.79 }, cast: { at: [-0.1, -0.12, 0.51], tip: -1.85, lean: 0.16 },
    moves: {
      light: { up: { at: [-0.23, -0.15, 0.44], tip: -2, lean: 0.75 }, down: { at: [0.04, -0.41, 0.43], tip: -0.79, lean: 0.68 } },
      heavy: { up: { at: [-0.15, -0.06, 0.42], tip: -2.06, lean: 0.34 }, down: { at: [-0.11, -0.39, 0.47], tip: -0.7, lean: 0.39 } },
      e: { up: { at: [-0.2, -0.23, 0.41], tip: -2.14, lean: 1.26 }, down: { at: [0.19, -0.39, 0.38], tip: -0.71, lean: 0.91 } },
    },
  },
};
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
