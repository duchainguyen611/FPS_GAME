import * as THREE from 'three';
import type { Down, MobNodes } from '../zodiac';
import { bump, mix, plunge, sat, span, type Foot, type P3, type Rig } from './khungB';

/** Cú gục riêng của năm quái con Thân. Mặt con vật nhìn về −Z: ngả ra sau là xoay +X, chúi tới trước là −X. */
type Die = (n: MobNodes, k: number, s: 1 | -1, F: Foot[], r: Rig) => number;
type Limp = (n: MobNodes, k: number, s: 1 | -1, r: Rig) => void;
const A = new THREE.Vector3(), Q = new THREE.Quaternion(), grip = new THREE.Quaternion(), spin = new THREE.Euler(0, 0, 0, 'YXZ'), flat = new THREE.Euler();
const lerp = (a: P3, b: P3, k: number): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const SIDES = [1, -1] as const;
/** Món treo dưới tay (quả tạ, móc): `k` 0 thõng thẳng, 1 nằm bệt trên đất, chĩa ra bên `out` và lệch về phía chân `turn` rad. */
const laid = (n: MobNodes, r: Rig, q: 1 | -1, item: THREE.Object3D, k: number, turn: number, out: number = q) => { spin.set(0, out * turn * k, out * 1.5 * k); item.quaternion.copy(r.spin(n, q > 0 ? 'a3R' : 'a3L', Q).invert()).multiply(grip.setFromEuler(spin)); };

/** Khỉ Đinh: trúng đòn văng ngửa ra sau, lưng đập đất nảy lên một cái, chân tay buông xoài. */
export const SCOUT: Down = { secs: 0.85, from: 0.05, hit: 0.56, lie: 0.4, on: ['chest'] };
export const scoutDie: Die = (n, k, s, F) => {
  const back = span(k, 0.04, 0.54), hop = bump(k, 0.56, 0.76), slack = span(k, 0.56, 0.86), air = 1 - slack;
  n.body.position.z += 0.5 * sat(k / 0.56); n.body.rotation.set(1.64 * back - 0.14 * hop, 0, s * 0.12 * back);
  n.chest.rotation.set(0.34 * bump(k, 0, 0.5) - 0.1 * hop, 0, 0); n.head.rotation.set(0.4 * back * air + 0.1 * slack - 0.3 * hop, 0.7 * slack, 0); n.jaw.rotation.x = -0.45 * air - 0.22;
  n.bag.position.set(0.162, -0.076, -0.199 - 0.12 * hop); n.bag.rotation.set(-0.2 * hop, -0.386, 0.3 * hop);
  // Đầu luôn ngoẹo về phía không có dải khăn, để khăn khỏi cắm xuống đất
  // Đuôi vắt sang bên cho lưng nằm sát đất
  n.tail.rotation.set(0, 1.45 * back, 0); n.tail2.rotation.set(0.3 * bump(k, 0.1, 0.7), 0.3 * back, 0);
  F.forEach((f, i) => { const q = i ? -1 : 1, up = back * air + 0.5 * hop, bent = q === s; f.air = span(k, 0.03, 0.2); f.lie = slack; f.x = q * (bent ? 0.02 : 0.12) * slack; f.y = 0.2 * up + (bent ? 0.16 : 0) * slack; f.z = -0.42 * up; f.pitch = (bent ? 0 : 0.5) * slack; });
  return 0.34 * bump(k, 0.03, 0.56) + 0.07 * hop;
};
export const scoutLimp: Limp = (n, k, s, r) => {
  const slack = plunge(k, 0.5, 0.7), hop = bump(k, 0.62, 0.8);
  for (const q of SIDES) { r.point(n, 'chest', [0.36 * q, 1.05, -0.2], A); const p = lerp([A.x, A.y, A.z], q === s ? [q * 0.5, 0.05, 1] : [q * 0.62, 0.05, 0.62], slack); r.reach(n, q > 0 ? 'a1R' : 'a1L', p[0], Math.max(0.05, p[1]) + 0.08 * hop, p[2], q * 0.6, 0.3, 0.2); }
};

/** Chuồn Máy: cánh đứng máy, xoáy tròn chúc đầu rơi, đập bụng xuống đất rồi cánh xẹp hẳn, một bên gãy. */
export const DRAGONFLY: Down = { secs: 1, from: 0.3, hit: 0.56, lie: 0.4, on: ['body', 'head'] };
export const dragonflyDie: Die = (n, k, s) => {
  const f = sat(k / 0.56), hit = span(k, 0.52, 0.62), hop = bump(k, 0.57, 0.78), nose = span(k, 0, 0.25) * (1 - hit), rest = span(k, 0.6, 0.95);
  spin.set(-0.85 * nose + 0.18 * hop, s * 6 * f * (1.6 - 0.6 * f) + s * 0.25 * rest, s * (0.6 * nose + 0.1 * hit)); n.body.quaternion.setFromEuler(spin);
  n.head.rotation.set(0.3 * nose - 0.35 * hop, s * 0.3 * rest, 0); n.ab1.rotation.set(-0.5 * nose - 0.35 * hop - 0.12 * hit, -s * 0.35 * nose + s * 0.2 * rest, 0); n.ab2.rotation.set(-0.5 * nose - 0.4 * hop - 0.12 * hit, -s * 0.3 * nose + s * 0.25 * rest, 0);
  const dying = Math.sin(k * 70) * 0.28 * (1 - sat(k / 0.45));
  for (const q of SIDES) {
    const broke = q === s ? 1 : 0, front = q > 0 ? n.w1R : n.w1L, rear = q > 0 ? n.w2R : n.w2L;
    front.rotation.set(-1.4, q * (0.3 - 0.35 * broke * rest), q * (mix(0.75 * nose + dying, -0.12 + 0.4 * (1 - broke) * rest, hit) + 0.3 * hop), 'YZX');
    rear.rotation.set(-1.42, q * (-0.42 - 0.3 * rest * (1 - broke)), q * (mix(0.6 * nose - dying, -0.1, hit) + 0.24 * hop), 'YZX');
    (q > 0 ? n.cR : n.cL).rotation.set(0.35 * nose, 0, q * (1.35 * hit + 0.2 * nose));
  }
  return 0.09 * hop;
};

/** Đười Ươi Trống: khuỵu hai gối, rồi đổ gục cả thân lên cái trống của mình; hai tay buông xuống đất. */
export const DRUMMER: Down = { secs: 1.2, from: 0.4, hit: 0.68, lie: 0.45, on: ['drum', 'chest', 'body', 'head'] };
export const drummerDie: Die = (n, k, s, F) => {
  const jolt = bump(k, 0, 0.22), knee = span(k, 0.06, 0.36), top = plunge(k, 0.4, 0.68), hop = bump(k, 0.68, 0.86), rest = span(k, 0.68, 1);
  n.body.position.y += -0.42 * knee + 0.12 * top; n.body.position.z += 0.06 * jolt - 0.12 * knee - 0.16 * top;
  n.body.rotation.set(0.1 * jolt - 0.08 * knee - 1.22 * top + 0.1 * hop, 0, s * 0.13 * top); n.chest.rotation.set(0.2 * jolt - 0.1 * knee - 0.1 * top, s * 0.12 * knee, 0);
  n.head.rotation.set(0.42 * jolt - 0.3 * knee * (1 - top) - 0.12 * top - 0.3 * hop, s * 0.45 * rest, s * 0.15 * rest); n.jaw.rotation.x = -0.25 - 0.45 * jolt - 0.2 * top;
  F.forEach((f, i) => { f.x = (i ? -1 : 1) * 0.06 * knee; f.z = (0.4 + (i ? -0.05 : 0.05) * s) * knee + 0.14 * top; f.pitch = -1.25 * knee - 0.3 * top; });
  return 0.05 * hop;
};
export const drummerLimp: Limp = (n, k, s, r) => {
  const knee = span(k, 0.06, 0.36), top = plunge(k, 0.44, 0.7), hop = bump(k, 0.7, 0.88); grip.setFromEuler(flat.set(-0.8 * top, 0, 0));
  for (const q of SIDES) { const p = lerp(lerp([0.6, 1, -0.28], [0.62, 0.6, -0.22], knee), q === s ? [0.62, 0.17, -1.12] : [0.92, 0.17, -0.62], top); r.reach(n, q > 0 ? 'a1R' : 'a1L', q * p[0], p[1] + 0.1 * hop, p[2], q, 0.35 * top - 0.3, 0.3, Q.copy(grip)); }
};

/** Tượng Đối Trọng: chồng tạ trên lưng kéo ngã ngửa, hai quả tạ rơi sang hai bên, một chân còn co. */
export const BALLAST: Down = { secs: 1.15, from: 0.24, hit: 0.62, lie: 0.5, on: ['chest', 'body'] };
export const ballastDie: Die = (n, k, s, F) => {
  const jolt = bump(k, 0, 0.2), sag = span(k, 0.06, 0.32), top = plunge(k, 0.24, 0.62), hop = bump(k, 0.62, 0.78), rest = span(k, 0.6, 0.9);
  n.body.position.y += -0.16 * sag - 0.5 * top; n.body.position.z += 0.1 * sag + 0.3 * top; n.body.rotation.set(-0.12 * jolt + 0.16 * sag + 1.26 * top - 0.06 * hop, 0, s * 0.07 * top);
  n.chest.rotation.set(0.12 * sag - 0.12 * top, 0, 0); n.head.rotation.set(-0.35 * jolt + 0.2 * sag + 0.45 * top - 0.55 * hop, s * 0.5 * rest, 0);
  F.forEach((f, i) => { const q = i ? -1 : 1, bent = q === s; f.y = (bent ? 0.05 : 0.22) * bump(k, 0.3, 0.7); f.x = q * 0.08 * top; f.z = -0.1 * sag - (bent ? 0.2 : 0.46) * top; f.pitch = (bent ? 0 : 0.55) * top; });
  return 0.05 * hop;
};
export const ballastLimp: Limp = (n, k, s, r) => {
  const sag = span(k, 0.06, 0.32), top = plunge(k, 0.28, 0.64), hop = bump(k, 0.64, 0.8);
  for (const q of SIDES) {
    const p = lerp(lerp([0.71, 0.93, -0.12], [0.85, 1.05, -0.35], sag), [1.02, 0.33, q === s ? 1.05 : 0.7], top);
    r.reach(n, q > 0 ? 'a1R' : 'a1L', q * p[0], p[1] + 0.12 * hop, p[2], q * 0.5, 0.6 * top - 0.1, 0.5); laid(n, r, q, q > 0 ? n.wtR : n.wtL, plunge(k, 0.3, 0.66), 0.8);
  }
};

/** Khỉ Móc: gầm lên, quỳ sụp chống móc gượng lại, rồi tay chống khuỵu, cả người lẫn giàn tời đổ nghiêng sang bên đó. */
export const CAPTAIN: Down = { secs: 1.45, from: 0.5, hit: 0.76, lie: 0.6, on: ['chest', 'body', 'reelR', 'reelL'] };
export const captainDie: Die = (n, k, s, F) => {
  const jolt = bump(k, 0, 0.22), knee = span(k, 0.1, 0.32), slump = plunge(k, 0.5, 0.76), hop = bump(k, 0.76, 0.9), hold = knee * (1 - slump), rest = span(k, 0.74, 0.96), shiver = Math.sin(k * 95) * 0.022 * hold;
  n.body.position.x += s * 0.55 * slump; n.body.position.y += -0.6 * knee; n.body.position.z += 0.12 * jolt - 0.05 * knee;
  n.body.rotation.set(0.14 * jolt - 0.16 * knee - 0.1 * slump + shiver, 0, -s * (0.06 * hold + 1.42 * slump - 0.1 * hop));
  n.chest.rotation.set(0.24 * jolt - 0.2 * knee, s * 0.22 * hold, -s * 0.1 * slump); n.head.rotation.set(0.5 * jolt + 0.34 * hold - 0.15 * slump + shiver, s * 0.15 * slump, -s * (0.35 * rest - 0.4 * hop)); n.jaw.rotation.x = -0.3 - 0.75 * jolt - 0.25 * hold;
  n.reelR.rotation.x = -20 * k * k; n.reelL.rotation.x = -15 * k * k; n.tail.rotation.set(0.6 * knee + 0.4 * slump, s * 0.75 * rest, 0); n.tail2.rotation.set(0.5 * knee + 0.3 * slump, s * 0.7 * rest, 0);
  F.forEach((f, i) => { const q = i ? -1 : 1, under = q === s; f.air = slump; f.lie = rest; f.x = q * 0.08 * knee * (1 - slump); f.y = 0.45 * slump; f.z = (under ? -0.32 : 0.52) * hold + (under ? 0.12 : -0.3) * slump; f.pitch = (under ? 0 : -1.25) * hold; });
  return 0.05 * hop;
};
export const captainLimp: Limp = (n, k, s, r) => {
  const jolt = bump(k, 0, 0.22), knee = span(k, 0.1, 0.32), slump = plunge(k, 0.5, 0.78), hop = bump(k, 0.78, 0.92);
  for (const q of SIDES) {
    const prop = q === s, a = lerp([1, 1.1, -0.42], prop ? [0.78, 0.81, -0.95] : [0.95, 0.8, -0.1], knee), p = lerp([q * a[0], a[1], a[2]], prop ? [s * 2.5, 0.34, -0.55] : [s * 1.5, 0.3, -1.2], slump);
    r.reach(n, q > 0 ? 'a1R' : 'a1L', p[0], p[1] + 0.5 * jolt * (1 - knee) + 0.08 * hop, p[2], mix(q * 0.9, s * 0.2, slump), mix(0.1, 0.8, slump), mix(0.5, -0.3, slump)); laid(n, r, q, q > 0 ? n.hookR : n.hookL, slump, prop ? 0.4 : 0.9, s);
  }
};
