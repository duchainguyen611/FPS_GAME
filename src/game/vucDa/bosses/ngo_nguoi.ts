import * as THREE from 'three';
import type { XYZ } from '../sculpt';
import { clamp, Clay, Limb, mix, Rig, type Carve } from './ngo_khung';

/**
 * Bàn tay năm ngón dùng chung cho các boss có tay (mui, than, dau): nặn với tay buông thẳng xuống, lòng bàn tay quay vào thân,
 * ngón cái về phía trước. Bàn tay nắm cán, chống đất hay xoè đều tính từ hướng cẳng tay nên cổ tay không gãy khớp.
 */
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _p = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4();
export interface HandLook { fur: number; pad: number; claw: (t: number) => number; /** Dài vuốt (0: móng ngắn). */ nail: number }

/** Thêm xương ngón vào bàn tay của `limb` (cổ tay ở `W`, bên k = ±1, cỡ s). */
export function handBones(rig: Rig, limb: Limb, W: XYZ, k: number, s: number) {
  const n = limb.names[limb.names.length - 1]; rig.bone(n + '1', [W[0], W[1] - 0.52 * s, W[2]], n); rig.bone(n + '2', [W[0], W[1] - 0.82 * s, W[2]], n + '1'); rig.bone(n + 'T', [W[0] - k * 0.06 * s, W[1] - 0.2 * s, W[2] - 0.2 * s], n);
}
/** Nặn bàn tay: mu, bốn ngón hai đốt, ngón cái. */
export function sculptHand(fur: Clay, limb: Limb, W: XYZ, k: number, s: number, look: HandLook) {
  const n = limb.names[limb.names.length - 1], [x, y, z] = W, P = (a: number, b: number, c: number): XYZ => [x + a * s, y + b * s, z + c * s], palm = fur.on(n, true), f1 = fur.on(n + '1', true), f2 = fur.on(n + '2', true), t = fur.on(n + 'T', true);
  palm.sweep(look.fur, [[...P(0, 0.12, 0), 0.17 * s, 0.2 * s], [...P(0, -0.12, 0), 0.17 * s, 0.27 * s], [...P(0, -0.4, 0), 0.16 * s, 0.33 * s], [...P(0, -0.56, 0), 0.12 * s, 0.31 * s], [...P(0, -0.6, 0), 0.02]], [1, 0, 0], 9, 2); palm.rock(look.pad, P(-k * 0.09, -0.34, 0), [0.1 * s, 0.22 * s, 0.24 * s], [0, 0, 0], 3, 0.05, 0);
  for (let i = 0; i < 4; i++) { const q = (i - 1.5) * 0.165, L = i === 1 || i === 2 ? 1 : 0.9; f1.sweep(look.fur, [[...P(0, -0.46, q), 0.085 * s], [...P(k * 0.02, -0.54, q), 0.1 * s], [...P(0, -0.52 - 0.3 * L, q), 0.078 * s], [...P(0, -0.6 - 0.3 * L, q), 0.03 * s]], [1, 0, 0], 6, 1); f2.sweep(look.fur, [[...P(0, -0.76, q), 0.07 * s], [...P(k * 0.015, -0.84, q), 0.085 * s], [...P(0, -0.82 - 0.24 * L, q), 0.066 * s], [...P(0, -0.88 - 0.24 * L, q), 0.02 * s]], [1, 0, 0], 6, 1); f2.sweep(look.claw, [[...P(k * 0.03, -0.94 * L - 0.02, q), 0.055 * s, 0.05 * s], [...P(k * 0.03, -1.06 * L - look.nail * 0.4, q), 0.045 * s, 0.04 * s], [...P(-k * 0.02, -1.08 * L - look.nail, q), 0.004]], [1, 0, 0], 5, 1); }
  t.sweep(look.fur, [[...P(-k * 0.02, -0.1, -0.12), 0.1 * s], [...P(-k * 0.08, -0.28, -0.32), 0.1 * s], [...P(-k * 0.16, -0.5, -0.42), 0.075 * s], [...P(-k * 0.2, -0.6, -0.44), 0.02 * s]], [1, 0, 0], 6, 1); t.sweep(look.claw, [[...P(-k * 0.17, -0.56, -0.45), 0.05 * s], [...P(-k * 0.23, -0.66 - look.nail * 0.4, -0.47), 0.035 * s], [...P(-k * 0.3, -0.7 - look.nail * 0.7, -0.44), 0.004]], [1, 0, 0], 5, 1);
}
/** Khum các ngón: 0 xoè thẳng, 1 nắm chặt, âm: ưỡn ngược (chống đất). */
export function curl(rig: Rig, limb: Limb, k: number, c: number, spread = 0) { const n = limb.names[limb.names.length - 1]; rig.b[n + '1'].rotation.set(0, 0, -k * 1.45 * c); rig.b[n + '2'].rotation.set(0, 0, -k * 1.55 * Math.max(0, c)); rig.b[n + 'T'].rotation.set(0.5 * spread, 0, -k * 0.75 * Math.max(0, c)); }

/** Tư thế bàn tay từ hai trục: `down` hướng ngón khi duỗi, `front` hướng ngón cái. */
function aim(down: THREE.Vector3, front: THREE.Vector3, out: THREE.Quaternion) { _y.copy(down).negate().normalize(); _z.copy(front).negate(); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
/**
 * Nắm một cán: `at` điểm trên trục cán, `along` hướng cán về phía ngón cái (đơn vị). Đặt cả tay lẫn bàn tay; trả về hướng bàn tay.
 * `keep` 0…1: phần tư thế nắm (nhỏ hơn 1 thì hoà với `free` đã có sẵn ở `goal`, `rest`).
 */
export function hold(limb: Limb, k: number, s: number, at: THREE.Vector3, along: THREE.Vector3, pole: THREE.Vector3 | undefined, keep: number, goal: THREE.Vector3, rest: THREE.Quaternion) {
  limb.reach(_w.copy(at), 0, pole); _p.copy(at).sub(limb.knee); _p.addScaledVector(along, -_p.dot(along)); if (_p.lengthSq() < 0.05) _p.copy(at).sub(limb.hip).addScaledVector(along, -_p.dot(along)); _p.normalize();
  aim(_p, along, _q); // cán nằm trong lòng: cách cổ tay 0,46 theo bàn tay, lệch 0,2 về phía lòng
  _w.set(k * 0.2 * s, 0.46 * s, 0).applyQuaternion(_q).add(at); if (keep < 1) { _w.lerp(goal, 1 - keep); _q.slerp(rest, 1 - keep); }
  limb.reach(_w, 0, pole); limb.foot.quaternion.copy(_q);
}
const _q = new THREE.Quaternion();
/** Bàn tay chống đất: ngón chĩa ra trước (hơi toè ra ngoài), lòng úp xuống; `tip`: nhổm gót tay. */
export function planted(k: number, tip: number, toe: number, out: THREE.Quaternion) { const s = Math.sin(toe) * k, c = Math.cos(toe); _w.set(s * Math.cos(tip), -Math.sin(tip), -c * Math.cos(tip)); return aim(_w, _p.set(-k * c, 0, -s * k * k), out); }
/** Bàn tay buông theo cẳng tay: ngón nối dài cẳng tay, ngón cái về `front`. */
export function trailing(limb: Limb, front: THREE.Vector3, out: THREE.Quaternion) { _p.copy(limb.ankle).sub(limb.knee); return aim(_p, front, out); }
/** Hệ số mượt cho hai trạng thái tay. */
export const blend = (a: number, b: number, k: number) => mix(a, b, clamp(k));
export type { Carve };
