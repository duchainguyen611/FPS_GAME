import * as THREE from 'three';
import { hash } from '../../world/saPa/kit';
import { lathe, pipe, slabOf, type P3 } from './deviceModelsKit';
import { matte, Sculpt } from './sculpt';
import { SLING, Winchman } from './winchman';

/**
 * Hình trực thăng cứu hộ của Vượt ải: dùng chung cho phim mở màn (thả đội xuống sân) và chỗ lưu game sau mỗi boss (thả thang dây).
 * Chỉ dựng hình và cử động tại chỗ (cánh quạt, thang, người kéo tời); bay ở đâu do nơi gọi đặt `root.position`, `root.rotation`.
 * Mũi quay về −Z, gốc toạ độ ở giữa mặt sàn khoang.
 */
export const CHOPPER = { rotor: 5, rotorY: 3, door: { x: 1.22, z: 0.15, w: 2.1, h: 1.65 }, skid: 0.85, nose: 3.6, tail: 8.9 } as const;
/** Thang dây: bậc cách nhau, nửa bề ngang (m), dài nhất, đầu trên cách tâm thân (m). */
const LADDER = { step: 0.36, half: 0.23, most: 13, x: 1.5 } as const;
const IVORY = 0xece5d3, SHADE = 0xd8d0bd, ORANGE = 0xe0702a, COAL = 0x2d3237, BELLY = 0x515960, DARK = 0x191d21, GLASS = 0x1e3542, STEEL = 0x737a80, SEAT = 0x9a4a22, ROPE = 0xe9d9ac, WOOD = 0xb9793f;
const TAIL_ROTOR: P3 = [0.27, 2.42, 8.05];

// ───────────────────────── Khối nối tiết diện ─────────────────────────

/** Tiết diện tại z: nửa rộng, đáy, đỉnh, `q` 0 tròn … 1 vuông vai. */
type Cut = [z: number, w: number, y0: number, y1: number, q: number];
/** Nửa đường viền từ giữa đáy lên giữa nóc; điểm 3 là ngưỡng cửa, điểm 5 là mép trên cửa. */
const SQUARE: [number, number][] = [[0, -1], [0.62, -1], [0.92, -0.9], [1, -0.738], [1.012, -0.06], [1, 0.615], [0.9, 0.86], [0.58, 0.985], [0, 1]];
const ROUND: [number, number][] = [-90, -62, -42, -24, 2, 28, 48, 68, 90].map((d) => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)]);
const HALF = SQUARE.length - 1, SIDES = HALF * 2;
/** Điểm thứ `j` quanh tiết diện (đi vòng: phải từ đáy lên nóc rồi xuống bên trái). */
function edge(c: Cut, j: number): P3 {
  const k = ((j % SIDES) + SIDES) % SIDES, left = k > HALF, i = left ? SIDES - k : k, q = c[4], x = ROUND[i][0] + (SQUARE[i][0] - ROUND[i][0]) * q, y = ROUND[i][1] + (SQUARE[i][1] - ROUND[i][1]) * q;
  return [x * c[1] * (left ? -1 : 1), (c[2] + c[3]) / 2 + (y * (c[3] - c[2])) / 2, c[0]];
}
/** Vỏ nối các tiết diện; `tint(khúc, cạnh 0…7 từ đáy lên nóc, bên)` trả màu, null thì chừa trống. */
function loft(cuts: Cut[], tint: (i: number, side: number, right: boolean) => number | null, seed: number, caps = true): THREE.BufferGeometry {
  const P: number[] = [], C: number[] = [], c = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(); let n = 0;
  const tri = (u: P3, v: P3, w: P3, hex: number, out: P3) => {
    a.set(v[0] - u[0], v[1] - u[1], v[2] - u[2]); b.set(w[0] - u[0], w[1] - u[1], w[2] - u[2]); a.cross(b); if (a.lengthSq() < 1e-10) return;
    const flip = a.x * out[0] + a.y * out[1] + a.z * out[2] < 0, k = 1 + (hash(n++, seed, 3) - 0.5) * 0.07; c.setHex(hex);
    for (const p of flip ? [u, w, v] : [u, v, w]) { P.push(...p); C.push(c.r * k, c.g * k, c.b * k); }
  };
  for (let i = 0; i + 1 < cuts.length; i++) for (let j = 0; j < SIDES; j++) {
    const right = j < HALF, hex = tint(i, right ? j : SIDES - 1 - j, right); if (hex === null) continue;
    const p = edge(cuts[i], j), q = edge(cuts[i], j + 1), r = edge(cuts[i + 1], j + 1), s = edge(cuts[i + 1], j), my = (cuts[i][2] + cuts[i][3] + cuts[i + 1][2] + cuts[i + 1][3]) / 4, out: P3 = [p[0] + q[0] + r[0] + s[0], p[1] + q[1] + r[1] + s[1] - 4 * my, 0];
    tri(p, q, r, hex, out); tri(p, r, s, hex, out);
  }
  if (caps) for (const [cut, dz, i] of [[cuts[0], -1, 0], [cuts[cuts.length - 1], 1, cuts.length - 2]] as [Cut, number, number][]) for (let j = 0; j < SIDES; j++) tri([0, (cut[2] + cut[3]) / 2, cut[0]], edge(cut, j), edge(cut, j + 1), tint(i, 4, true) ?? COAL, [0, 0, dz]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}

const HULL: Cut[] = [[-3.6, 0.2, 0.34, 0.66, 0], [-3.42, 0.52, 0.1, 0.98, 0.1], [-3.0, 0.84, -0.12, 1.32, 0.3], [-2.4, 1.07, -0.25, 1.72, 0.5], [-1.7, 1.19, -0.31, 2.03, 0.8], [-0.9, 1.22, -0.32, 2.12, 1], [1.2, 1.22, -0.32, 2.12, 1], [2.1, 1.21, -0.28, 2.1, 0.95], [2.9, 1.08, 0.0, 2.04, 0.7], [3.5, 0.72, 0.52, 1.95, 0.35], [4.35, 0.4, 0.92, 1.86, 0.05], [6.2, 0.27, 1.17, 1.79, 0], [8.25, 0.17, 1.38, 1.73, 0]];
/** Khúc giữa hai cửa trong `HULL`. */ const DOORS = 5;

// ───────────────────────── Thân ─────────────────────────

/** Vỏ sơn (`paint`) và phần kim loại, kính, khoang tối (`metal`): hai lệnh vẽ. */
function hull(): THREE.Mesh[] {
  const paint = new Sculpt(), metal = new Sculpt(), D = CHOPPER.door, z0 = D.z - D.w / 2, z1 = D.z + D.w / 2, both = (f: (s: 1 | -1) => void) => { f(1); f(-1); };
  /** Kính: chắn gió cả vòng trên của mũi, ô nhìn xuống ở cằm, cửa sổ buồng lái. */
  const glass = (i: number, j: number) => (i >= 1 && i <= 3 && j >= 4 && !(i === 3 && j === 7)) || (i === 4 && j === 4) || (i >= 1 && i <= 2 && j === 1);
  const livery = (i: number, j: number): number | null => (i === DOORS && j >= 3 && j <= 4 ? null : glass(i, j) ? null : i === 0 ? COAL : j <= 1 ? BELLY : i >= 10 ? (i === 11 ? ORANGE : IVORY) : j <= 3 && i !== 9 ? ORANGE : j >= 6 ? IVORY : SHADE + 0x0c0c0b);
  paint.add(loft(HULL, (i, j) => livery(i, j), 5), 0);
  metal.add(loft(HULL, (i, j) => (glass(i, j) ? GLASS : null), 9, false), 0);
  // Khung kính: các gờ dọc theo mép tiết diện và sống giữa
  const at = (i: number, j: number, k = 1.012): P3 => { const p = edge(HULL[i], j), m = (HULL[i][2] + HULL[i][3]) / 2; return [p[0] * k, m + (p[1] - m) * k, p[2]]; };
  const bar = (pts: P3[], r: number, hex: number, seed = 1) => metal.add(pipe((t) => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i, a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }, () => r, pts.length - 1, 4, hex, { seed }), 0);
  bar([1, 2, 3].map((i) => at(i, 8)), 0.035, IVORY);
  both((s) => { const J = (j: number) => (s > 0 ? j : SIDES - j); bar([1, 2, 3, 4, 5].map((i) => at(i, J(6))), 0.03, IVORY); bar([4, 5, 6, 7, 8].map((j) => at(3, J(j))), 0.034, IVORY); bar([4, 5, 6].map((j) => at(4, J(j))), 0.045, IVORY); bar([1, 2, 3, 4, 5].map((i) => at(i, J(4), 1.016)), 0.04, SHADE); });

  // Khoang: sàn, trần, hai vách, ghế gập sát vách sau; giữa khoang để trống
  metal.box(0x4b5054, 2.42, 0.06, D.w + 0.3, [0, -0.03, D.z]); metal.box(DARK, 2.36, 0.05, D.w + 0.2, [0, 1.8, D.z]);
  for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) metal.box(0x5d6368, 0.05, 0.012, D.w, [x, 0.006, D.z]);
  metal.box(0x3a4046, 2.3, 1.82, 0.05, [0, 0.9, z0 - 0.06]); metal.box(0x31373c, 2.3, 1.82, 0.05, [0, 0.9, z1 + 0.06]);
  for (const x of [-0.72, 0, 0.72]) { metal.box(SEAT, 0.56, 0.62, 0.09, [x, 0.98, z1]); metal.box(SEAT, 0.56, 0.09, 0.14, [x, 0.52, z1 - 0.02]); metal.box(STEEL, 0.5, 0.05, 0.1, [x, 1.38, z1]); }
  metal.box(DARK, 0.62, 0.95, 0.06, [0, 0.85, z0 - 0.03]);
  both((s) => {
    // Khung cửa, ray, bậc lên xuống (cũng là chỗ móc thang dây), cánh cửa đã đẩy ra sau
    for (const z of [z0, z1]) metal.box(COAL, 0.07, D.h + 0.1, 0.07, [s * 1.2, D.h / 2, z]);
    metal.box(COAL, 0.07, 0.07, D.w + 0.1, [s * 1.2, D.h + 0.03, D.z]); metal.box(COAL, 0.09, 0.09, D.w + 0.06, [s * 1.21, -0.04, D.z]);
    metal.box(STEEL, 0.05, 0.05, 2.5, [s * 1.28, D.h + 0.13, 1.9]);
    metal.box(STEEL, 0.26, 0.05, 0.66, [s * 1.38, -0.045, D.z]); for (const z of [-0.27, 0.27]) metal.box(COAL, 0.36, 0.05, 0.05, [s * 1.34, -0.12, D.z + z], [0, 0, s * 0.5]);
    const pz = z1 + 1.0;
    paint.box(IVORY, 0.06, 1.1, 1.9, [s * 1.29, 1.13, pz]); paint.box(ORANGE, 0.062, 0.56, 1.9, [s * 1.29, 0.3, pz]); paint.box(COAL, 0.066, 0.07, 1.92, [s * 1.29, 0.0, pz]);
    metal.box(GLASS, 0.07, 0.56, 1.24, [s * 1.292, 1.24, pz + 0.08]); for (const [w, h, y, z] of [[1.36, 0.05, 1.54, 0], [1.36, 0.05, 0.94, 0], [0.05, 0.62, 1.24, 0.66], [0.05, 0.62, 1.24, -0.66]]) metal.box(COAL, 0.085, h, w, [s * 1.292, y, pz + 0.08 + z]);
    metal.box(STEEL, 0.05, 0.06, 0.2, [s * 1.335, 0.72, pz - 0.78]);
    // Tời: trống quấn cáp và cần vươn trên mép cửa
    metal.cyl(COAL, 0.13, 0.13, 0.34, [s * 1.2, 2.0, D.z], [Math.PI / 2, 0, 0], 10); metal.cyl(ORANGE, 0.15, 0.15, 0.05, [s * 1.2, 2.0, D.z - 0.19], [Math.PI / 2, 0, 0], 10); metal.cyl(ORANGE, 0.15, 0.15, 0.05, [s * 1.2, 2.0, D.z + 0.19], [Math.PI / 2, 0, 0], 10);
    metal.box(COAL, 0.44, 0.08, 0.12, [s * 1.36, 1.86, D.z], [0, 0, s * -0.12]); metal.cyl(STEEL, 0.06, 0.06, 0.07, [s * 1.53, 1.83, D.z], [Math.PI / 2, 0, 0], 8);
    // Càng trượt: ống dài cong đầu, bốn chân chống
    const y = 0.05 - CHOPPER.skid, x = 1.14;
    metal.add(pipe((t) => { const z = 1.95 - t * 4.7, k = Math.max(0, (t - 0.8) / 0.2); return [s * x, y + 0.42 * k * k, z]; }, () => 0.05, 12, 6, COAL, { seed: 40 }), 0);
    for (const z of [-1.25, 1.15]) metal.add(pipe((t) => [s * (0.55 + (x - 0.55) * t), -0.26 - (0.54) * t * t, z], () => 0.045, 5, 5, STEEL, { seed: 44 }), 0);
    for (const z of [-0.5, 0.75]) metal.box(DARK, 0.16, 0.03, 0.5, [s * x, y + 0.06, z]);
    // Cửa hút gió, ống xả
    metal.box(DARK, 0.3, 0.3, 0.08, [s * 0.33, 2.36, -0.82]); metal.add(pipe((t) => [s * (0.3 + 0.24 * t), 2.36 + 0.1 * t, 2.1 + 0.62 * t], () => 0.16, 2, 8, STEEL, { seed: 50 }), 0); metal.cyl(DARK, 0.13, 0.13, 0.03, [s * 0.548, 2.466, 2.73], [Math.PI / 2, 0.36 * s, 0], 8);
    // Tấm đứng nhỏ đầu cánh ngang
    paint.box(ORANGE, 0.05, 0.62, 0.56, [s * 1.27, 1.55, 6.75], [0.18, 0, 0]);
  });
  // Nắp động cơ trên nóc, cột quạt
  paint.add(loft([[-0.95, 0.56, 1.95, 2.44, 0.8], [-0.7, 0.7, 1.95, 2.62, 0.9], [0.8, 0.72, 1.95, 2.68, 0.9], [2.0, 0.58, 1.9, 2.56, 0.7], [3.0, 0.24, 1.8, 2.2, 0.2]], (i, j) => (j >= 6 ? IVORY : i === 0 ? COAL : j <= 2 ? COAL : SHADE), 21), 0);
  metal.box(COAL, 0.74, 0.05, 0.7, [0, 2.68, 0.0]); metal.add(lathe(STEEL, [[0.26, 2.62], [0.17, 2.74], [0.075, 2.78], [0.075, 3.0], [0, 3.0]], 10, { seed: 3 }), 0);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; metal.add(pipe((t) => [Math.sin(a) * (0.17 - 0.02 * t), 2.72 + 0.2 * t, Math.cos(a) * (0.17 - 0.02 * t)], () => 0.018, 1, 4, COAL, { seed: 60 + k }), 0); }
  // Đuôi: cánh ngang, cánh đứng quét sau, vây dưới, chụp trục rotor đuôi
  paint.box(IVORY, 2.5, 0.06, 0.5, [0, 1.5, 6.7]); paint.box(ORANGE, 2.52, 0.064, 0.13, [0, 1.5, 6.97]);
  const fin = (o: [number, number][], hex: number, seed: number) => paint.add(slabOf(o, 0.1, hex, seed, SHADE), 0, [0, 0, 0], [0, -Math.PI / 2, 0]);   // đường viền theo [z, y]
  fin([[7.15, 1.68], [8.3, 1.62], [8.86, 2.98], [8.28, 3.02]], ORANGE, 71); fin([[7.75, 1.45], [8.0, 0.86], [8.42, 0.86], [8.3, 1.45]], COAL, 72);
  metal.cyl(COAL, 0.09, 0.07, 0.24, [0.16, TAIL_ROTOR[1], TAIL_ROTOR[2]], [0, 0, Math.PI / 2], 8);
  // Bụng: đèn rọi, ăng ten; mũi: ống đo gió
  metal.cyl(COAL, 0.17, 0.2, 0.16, [0, -0.38, -1.55], [0.35, 0, 0], 10); metal.box(COAL, 0.05, 0.2, 0.24, [0, -0.42, 1.55], [0.3, 0, 0]); metal.box(COAL, 0.03, 0.34, 0.12, [0, 2.0, 4.0], [-0.3, 0, 0]);
  both((s) => metal.box(STEEL, 0.03, 0.03, 0.42, [s * 0.3, 0.14, -3.55]));
  const body = paint.mesh(matte('skin')), trim = metal.mesh(matte('metal')); return [body, trim];
}

/** Cánh quạt chính: bốn lá thon, đầu lá sơn cam để thấy vòng quay. */
function mainRotor(): THREE.Mesh {
  const s = new Sculpt(), R = CHOPPER.rotor;
  s.cyl(STEEL, 0.2, 0.17, 0.16, [0, 0, 0], undefined, 10); s.cyl(COAL, 0.1, 0.05, 0.12, [0, 0.13, 0], undefined, 8);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2, put = (r0: number, r1: number, w: number, y0: number, y1: number, hex: number, t = 0.035) => { const m = (r0 + r1) / 2, d = Math.atan2(y1 - y0, r1 - r0); s.add(new THREE.BoxGeometry(r1 - r0 + 0.02, t, w).rotateX(0.1).rotateZ(d).translate(m, (y0 + y1) / 2, 0).rotateY(a), hex, undefined, undefined, 1, 0.05); };
    put(0.1, 0.62, 0.11, 0, 0.01, STEEL, 0.07); put(0.55, 2.7, 0.29, 0.01, 0.03, COAL); put(2.7, R - 0.42, 0.29, 0.03, -0.05, COAL); put(R - 0.42, R, 0.27, -0.05, -0.08, ORANGE);
  }
  return s.mesh(matte('metal'));
}
/** Rotor đuôi, quay quanh trục X. */
function tailRotor(): THREE.Mesh {
  const s = new Sculpt(); s.cyl(STEEL, 0.07, 0.07, 0.1, [0, 0, 0], [0, 0, Math.PI / 2], 8);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; s.add(new THREE.BoxGeometry(0.025, 0.62, 0.13).translate(0, 0.38, 0).rotateX(a), COAL); s.add(new THREE.BoxGeometry(0.027, 0.12, 0.13).translate(0, 0.74, 0).rotateX(a), ORANGE); }
  return s.mesh(matte('metal'));
}
/** Đĩa mờ của hai vòng quạt, mặt đèn rọi và ba đèn hiệu: một lưới tự sáng. */
function blurMesh(): THREE.Mesh {
  const P: number[] = [], C: number[] = [], c = new THREE.Color(), v = (p: P3, k: number) => { P.push(...p); C.push(c.r, c.g, c.b, k); };
  const disc = (at: (r: number, a: number) => P3, rings: [number, number][], n: number, hex: number) => { c.setHex(hex); for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2, b = ((j + 1) / n) * Math.PI * 2, [r0, k0] = rings[i], [r1, k1] = rings[i + 1]; v(at(r0, a), k0); v(at(r1, a), k1); v(at(r1, b), k1); v(at(r0, a), k0); v(at(r1, b), k1); v(at(r0, b), k0); } };
  const R = CHOPPER.rotor, T = TAIL_ROTOR;
  disc((r, a) => [Math.sin(a) * r, CHOPPER.rotorY + 0.02 - 0.09 * (r / R) ** 2, Math.cos(a) * r], [[0.3, 0.3], [1.6, 0.2], [R - 0.45, 0.13]], 40, 0x24292d);
  disc((r, a) => [Math.sin(a) * r, CHOPPER.rotorY + 0.02 - 0.09 * (r / R) ** 2, Math.cos(a) * r], [[R - 0.45, 0.2], [R, 0.24]], 40, 0xb05a26);
  disc((r, a) => [T[0] + 0.02, T[1] + Math.sin(a) * r, T[2] + Math.cos(a) * r], [[0.08, 0.34], [0.8, 0.24]], 20, 0x24292d);
  const ball = (at: P3, r: number, hex: number, k: number) => { c.setHex(hex).multiplyScalar(k); const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) v([p.getX(i) + at[0], p.getY(i) + at[1], p.getZ(i) + at[2]], 1); g.dispose(); };
  ball([1.3, 1.5, 6.36], 0.05, 0x3dff8a, 1.8); ball([-1.3, 1.5, 6.36], 0.05, 0xff4238, 1.8); ball([0, 3.05, 8.6], 0.055, 0xffffff, 2);
  c.setHex(0xfff2d0).multiplyScalar(2); { const n = 12, ti = 0.35, y = -0.462, z = -1.578; for (let j = 0; j < n; j++) { const q = (a: number): P3 => { const x = Math.sin(a) * 0.15, d = Math.cos(a) * 0.15; return [x, y - d * Math.sin(ti), z + d * Math.cos(ti)]; }; v([0, y, z], 1); v(q((j / n) * Math.PI * 2), 1); v(q(((j + 1) / n) * Math.PI * 2), 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'vucda-truc-thang-mo'; const o = new THREE.Mesh(g, m); o.renderOrder = 2; return o;
}
/** Chữ CỨU HỘ ở hai cánh cửa và dưới bụng (người đứng dưới đất đọc được). Không có trình duyệt thì bỏ. */
function lettering(): THREE.Mesh | null {
  if (typeof document === 'undefined') return null;
  const W = 512, H = 160, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); if (!g) return null;
  const tex = new THREE.CanvasTexture(cv), draw = () => { g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "800 112px 'Saira Semi Condensed', 'Bahnschrift', Arial, sans-serif"; g.fillStyle = '#f3ecda'; g.fillText('CỨU HỘ', W / 2, H / 2 + 6, W - 24); tex.needsUpdate = true; };
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; draw(); void document.fonts?.load("800 112px 'Saira Semi Condensed'", 'CỨU HỘ').then(draw, () => { /* thiếu phông: giữ chữ đã vẽ */ });
  const P: number[] = [], N: number[] = [], U: number[] = [];
  /** Tấm chữ tâm `o`, `r` là chiều đọc, `u` là chiều lên. */
  const plate = (o: P3, r: P3, u: P3, w: number, h: number) => { const n = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]]; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { for (let i = 0; i < 3; i++) P.push(o[i] + (r[i] * a * w + u[i] * b * h) / 2); N.push(...n); U.push((a + 1) / 2, (b + 1) / 2); } };
  const z = CHOPPER.door.z + CHOPPER.door.w / 2 + 1.0;
  plate([1.327, 0.33, z + 0.08], [0, 0, -1], [0, 1, 0], 1.5, 0.47); plate([-1.327, 0.33, z + 0.08], [0, 0, 1], [0, 1, 0], 1.5, 0.47); plate([0, -0.334, 0.15], [0, 0, -1], [1, 0, 0], 2, 0.62);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const m = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.4, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.name = 'vucda-truc-thang-chu'; m.userData.surface = -1; const o = new THREE.Mesh(geo, m); o.receiveShadow = true; o.renderOrder = 1; return o;
}

// ───────────────────────── Bên thang ─────────────────────────

/** Hai dây treo từ móc tời xuống hai đầu dây thang; người kéo tời nắm dây bên gần. */
function slingMesh(): THREE.Mesh {
  const s = new Sculpt(), [x, y, z] = SLING.top;
  for (const q of [-SLING.half, SLING.half]) s.add(pipe((t) => [x + (SLING.foot[0] - x) * t, y + (SLING.foot[1] - y) * t, z + (q - z) * t], () => SLING.r, 1, 6, ROPE, { seed: 80 }), 0);
  s.cyl(COAL, 0.026, 0.026, SLING.half * 2 + 0.1, [SLING.foot[0], 0.01, 0], [Math.PI / 2, 0, 0], 8); s.cyl(ORANGE, 0.035, 0.05, 0.1, [x, y - 0.02, z], undefined, 8);
  return s.mesh(matte('skin'));
}
/** Một khúc thang: hai dây dài đúng một bậc và một bậc gỗ; đầu trên ở gốc, buông xuống −Y. */
function rungMesh(): THREE.InstancedMesh {
  const s = new Sculpt(), L = LADDER.step;
  for (const z of [-LADDER.half, LADDER.half]) { s.add(new THREE.CylinderGeometry(0.02, 0.02, L * 1.02, 5, 1, true).translate(0, -L / 2, z), ROPE, undefined, undefined, 1, 0.08); s.add(new THREE.BoxGeometry(0.066, 0.05, 0.05).translate(0, -L * 0.5, z), COAL); }
  s.add(new THREE.CylinderGeometry(0.03, 0.03, LADDER.half * 2 + 0.1, 6).rotateX(Math.PI / 2).translate(0, -L * 0.5, 0), WOOD); s.add(new THREE.BoxGeometry(0.064, 0.064, 0.09).translate(0, -L * 0.5, 0), ORANGE);
  const g = s.mesh(matte('skin')).geometry, m = new THREE.InstancedMesh(g, matte('skin'), Math.ceil(LADDER.most / L)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = m.receiveShadow = true;
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -LADDER.most / 2, 0), LADDER.most / 2 + 1.5); return m;
}

export class ChopperModel {
  readonly root = new THREE.Group();
  /** Thang dây: `count` khúc đang vẽ, đầu trên ở gốc của lưới. */ readonly ladder = rungMesh();
  /** Người kéo tời (một nhân vật của game, winchman.ts); rỗng khi mô hình nhân vật chưa tải. */ readonly crew = new THREE.Group(); private man: Winchman | null = null; private sling = slingMesh();
  private main = mainRotor(); private tail = tailRotor(); private blur = blurMesh(); private flank = new THREE.Group();
  private spin = 0; private a = new THREE.Vector3(); private b = new THREE.Vector3(); private x = new THREE.Vector3(); private y = new THREE.Vector3(); private z = new THREE.Vector3(); private m = new THREE.Matrix4();
  constructor() {
    this.root.name = 'vucda-truc-thang'; this.root.rotation.order = 'YXZ';
    this.main.position.set(0, CHOPPER.rotorY, 0); this.main.castShadow = false; this.tail.position.set(...TAIL_ROTOR); this.tail.castShadow = false;
    this.ladder.position.set(LADDER.x, 0, 0); this.flank.position.set(0, 0, CHOPPER.door.z); this.flank.add(this.ladder, this.sling, this.crew); this.board();
    const words = lettering(); this.root.add(...hull(), this.main, this.tail, this.blur, this.flank); if (words) this.root.add(words);
    this.root.traverse((o) => { o.userData.noBulletHoles = true; }); this.root.userData.shared = true; this.ladder.visible = this.sling.visible = this.crew.visible = false;
  }
  private board(): void { if (this.man) return; this.man = Winchman.make(); if (this.man) { this.man.root.traverse((o) => { o.userData.noBulletHoles = true; }); this.crew.add(this.man.root); } }
  /** Thang và người kéo tời ở cửa phải (1) hay trái (−1). */
  setSide(s: 1 | -1): void { this.flank.rotation.y = s > 0 ? 0 : Math.PI; }
  /** `ladder` 0…1: thang đã thả tới đâu; `drop`: dài thả hết (m); `blade` 0…1: quạt quay nhanh cỡ nào. */
  update(o: { t: number; dt: number; ladder: number; drop: number; crew: boolean; calm: boolean; blade?: number }): void {
    const k = Math.min(1, Math.max(0, o.blade ?? 1)); this.spin = (this.spin + o.dt * k * (o.calm ? 9 : 24)) % (Math.PI * 2);
    this.main.rotation.y = -this.spin; this.tail.rotation.x = (this.spin * 3) % (Math.PI * 2); this.blur.visible = k > 0.3; this.crew.visible = o.crew;
    this.hang(Math.min(1, Math.max(0, o.ladder)), Math.min(LADDER.most, o.drop), o.t, o.calm); this.sling.visible = this.ladder.visible;
    if (o.crew) { this.board(); this.man?.update(o.t, o.dt, o.ladder, o.calm); }
  }
  /** Điểm của thang ở `s` mét tính từ mép cửa, phần đã bung: buông thẳng, đung đưa mạnh dần xuống dưới. */
  private swing(s: number, drop: number, t: number, calm: boolean, out: THREE.Vector3) {
    const k = Math.pow(s / Math.max(1, drop), 1.4) * (calm ? 0.4 : 1); return out.set(0.11 * k * Math.sin(t * 1.25 + s * 0.22), -s, 0.085 * k * Math.sin(t * 0.93 + 1.3 + s * 0.17));
  }
  private hang(k: number, drop: number, t: number, calm: boolean) {
    const m = this.ladder; m.visible = k > 0.004 && drop > 0.1; if (!m.visible) return;
    const n = Math.min(m.instanceMatrix.count, Math.max(1, Math.round(drop / LADDER.step))), L = drop / n, D = k * drop; m.count = n;
    // Phần chưa bung quấn thành cuộn ở đầu dưới, xoắn vào trong; cuộn nhỏ dần khi thang bung ra
    const a = this.a, b = this.b, knee = coil(D, drop); this.swing(0, drop, t, calm, a); let turn = 0;
    for (let i = 0; i < n; i++) {
      const s = (i + 1) * L;
      if (s <= D + 1e-6) this.swing(s, drop, t, calm, b);
      else { const over = s - Math.max(D, i * L), r = Math.sqrt(((Math.max(0, drop - s) + 0.05) * 0.075) / Math.PI) + 0.07; if (i * L < D) { this.swing(D, drop, t, calm, this.x); knee.x = this.x.x; knee.y = this.x.y; knee.z = this.x.z; } turn += Math.min(1.7, over / r); b.set(knee.x + knee.r - Math.cos(turn) * (i * L < D ? knee.r : r), knee.y - Math.sin(turn) * r, knee.z); }
      this.y.subVectors(a, b); const len = this.y.length() || 1e-4; this.y.multiplyScalar(1 / len); this.z.set(0, 0, 1).addScaledVector(this.y, -this.y.z).normalize(); this.x.crossVectors(this.y, this.z);
      this.m.makeBasis(this.x, this.y.multiplyScalar(len / LADDER.step), this.z).setPosition(a); m.setMatrixAt(i, this.m); a.copy(b);
    }
    m.instanceMatrix.needsUpdate = true;
  }
}
/** Chỗ cuộn bắt đầu và bán kính cuộn; dùng lại một đối tượng. */
const KNEE = { x: 0, y: 0, z: 0, r: 0 };
const coil = (D: number, drop: number) => { KNEE.x = 0; KNEE.y = -D; KNEE.z = 0; KNEE.r = Math.sqrt((Math.max(0, drop - D) * 0.075) / Math.PI) + 0.07; return KNEE; };
