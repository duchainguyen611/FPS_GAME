import * as THREE from 'three';
import { hash } from '../../../world/saPa/kit';
import type { armorCarving, DragonModel } from '../models';
import { giuDa } from './muot';

/**
 * Ba lớp xác của Hắc Long (người dùng 2026-12-29: thân phải khác hẳn giữa ba pha, không chỉ khác vành sau lưng).
 * Pha 1: tảng đá rêu bám vai, lưng, cẳng tay, xích phong ấn quấn chéo ngực. Pha 2: giáp vai gai, gai cẳng tay, cặp sừng quỷ.
 * Pha 3: giáp ngực vỡ toác, đao lửa bung từ vai, lưng và sau gáy. Màu vảy từng pha do `mood` trong hac_long_phu.ts tô.
 */
type Carve = ReturnType<typeof armorCarving>;
type Knot = [number, number, number, number, number?];
type XYZ = [number, number, number];
const { PI, sin, cos, max, min } = Math;
const X: XYZ = [1, 0, 0], Y: XYZ = [0, 1, 0], Z: XYZ = [0, 0, 1];
const STONE = [0x6d726c, 0x5a605c, 0x7d8079, 0x4b5149], MOSS = 0x3f5226, COAL = 0x14161f, BRONZE = 0x8a5222, GOLD = 0xc78a3c, GILT = 0xffdc8c;
/** Số mắt xích quấn ngực, từng dải. */
export const WRAP = 30;

export interface DragonSkins {
  /** Độ hiện từng lớp 0…1: đá, gai, đao lửa. */ pose(crust: number, spikes: number, flames: number, t: number): void;
  /** Khung mắt xích quấn ngực thứ `j` của dải `i`, hệ của thân. */ wrap: THREE.Matrix4[];
}

export function dragonSkins(m: DragonModel, Make: Carve, skin: THREE.Material, steel: THREE.Material): DragonSkins {
  const done = (c: InstanceType<Carve>, to: THREE.Object3D) => { const o = c.mesh(skin); o.castShadow = false; o.receiveShadow = true; /* thân đã đổ bóng, bóng của gai và rêu không nhìn ra */ o.visible = false; to.add(o); return o; };
  const horn = (t: number) => (t < 0.35 ? COAL : t < 0.6 ? 0x4a2a1c : t < 0.82 ? GOLD : GILT);
  // Màu đỉnh có đỏ âm: tô bằng màu dung nham của thân (xem `fuse`)
  const ember = (o: THREE.Mesh, from: number) => { const c = o.geometry.attributes.color as THREE.BufferAttribute; for (let i = from; i < c.count; i++) c.setXYZ(i, -1, 0, 0); };

  // ── Pha 1: đá rêu ──
  const rock = (c: InstanceType<Carve>, at: XYZ, r: XYZ, k: number) => {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 0.82 + 0.34 * hash(Math.round(x * 9) + k, Math.round(y * 9), Math.round(z * 9)); p.setXYZ(i, x * d * r[0], y * d * r[1], z * d * r[2]); }
    c.add(g.rotateY(k).rotateZ(hash(k, 2) - 0.5).translate(...at), STONE[k % 4]);
    // Đệm rêu trên lưng tảng đá
    if (k % 3 !== 2) c.add(new THREE.IcosahedronGeometry(1, 1).scale(r[0] * 0.78, r[1] * 0.4, r[2] * 0.78).translate(at[0], at[1] + r[1] * 0.68, at[2]), MOSS);
  };
  const datDa = (o: THREE.Mesh) => { giuDa(o.geometry, STONE); o.material = da; return o; }, da = skin.clone(); da.userData.da = true; da.onBeforeCompile = skin.onBeforeCompile; da.customProgramCacheKey = skin.customProgramCacheKey;
  const crust = new Make();
  for (const s of [-1, 1]) {
    for (const [i, q] of ([[3.5, 10.9, -0.3, 1.5, 0.85, 1.6], [2.5, 11.4, 1.1, 1.2, 0.8, 1.2], [4.6, 10.2, 0.5, 1.0, 0.8, 1.2], [2.6, 8.4, 2.3, 1.3, 1.3, 0.8], [1.7, 5.6, 2.5, 1.2, 1.2, 0.7], [3.0, 3.4, 0.6, 0.7, 1.0, 1.1]] as const).entries()) rock(crust, [q[0] * s, q[1], q[2]], [q[3], q[4], q[5]], i * 2 + (s > 0 ? 1 : 0));
    // Rễ cây bò từ vai xuống sườn
    for (let i = 0; i < 3; i++) crust.sweep(i % 2 ? 0x4b3a26 : MOSS, Array.from({ length: 7 }, (_, j): Knot => { const u = j / 6, a = 0.75 + i * 0.32 + 0.16 * sin(j * 1.9 + i); return [s * sin(a) * (3.55 + 0.2 * sin(j)), 10.7 - u * (5.2 + i), 0.2 - cos(a) * (3.0 + 0.15 * cos(j * 2)), j === 6 ? 0.005 : 0.15 - 0.018 * j]; }), X, 5, 2);
  }
  const shell = datDa(done(crust, m.body));
  const cuffs = m.arms.map((a, i) => { const c = new Make(); for (let k = 0; k < 5; k++) { const b = k * 2.4 + i; rock(c, [cos(b) * 1.05, sin(b) * 1.05, 1.4 + k * 0.85], [0.75, 0.62, 0.85], k + i * 3); } const o = datDa(done(c, a.low)); o.geometry.scale(1, 1, 1 / 9); return o; });
  // Xích phong ấn: hai dải chéo từ vai này sang hông kia, ôm ngoài giáp ngực
  const wrap: THREE.Matrix4[] = [], at = new THREE.Vector3(), next = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), one = new THREE.Vector3();
  const lie = (u: number, s: number, out: THREE.Vector3) => { const a = (u - 0.5) * 2.5 * s, y = 10.6 - 7.2 * u; return out.set(sin(a) * 4.05, y, 0.1 - cos(a) * (4.95 + 0.16 * s + 0.35 * max(0, 1 - Math.abs(y - 7) / 3)) + (y < 4.6 ? (4.6 - y) * 0.75 : 0)); };
  for (const s of [-1, 1]) for (let j = 0; j < WRAP; j++) {
    lie(j / WRAP, s, at); lie((j + 1) / WRAP, s, next); next.sub(at); const len = next.length();
    q.setFromUnitVectors(up, next.normalize()).multiply(turn.setFromAxisAngle(up, j % 2 ? PI / 2 : 0)); wrap.push(new THREE.Matrix4().compose(at, q, one.set(1.15, len * 1.65, 1.15)));
  }

  // ── Pha 2: giáp vai gai, gai cẳng tay, sừng quỷ ──
  const plate = new Make();
  for (const s of [-1, 1]) {
    for (const [z, h, w] of [[-1.75, 3.0, 0.95], [0.1, 4.6, 1.25], [1.95, 3.5, 1.0]] as const) {
      const k = (x: number, y: number, dz: number, a: number, b: number): Knot => [s * x, y, z + dz, a, b];
      plate.sweep(horn, [k(2.5, 10.1, 0, w * 0.8, 0.5), k(3.9, 11.2, 0, w, 0.52), k(5.0, 11.4 + h * 0.36, 0.35, w * 0.68, 0.36), k(5.7, 11.4 + h * 0.72, 0.85, w * 0.34, 0.2), k(5.75, 11.4 + h, 1.5, 0.01, 0.01)], Z, 8, 3, 0.16);
      plate.sweep(GILT, [k(2.6, 10.6, -w * 0.72, 0.07, 0.07), k(3.95, 11.75, -w * 0.9, 0.09, 0.09), k(5.05, 11.6 + h * 0.36, 0.35 - w * 0.62, 0.07, 0.07), k(5.7, 11.4 + h * 0.8, 1.0, 0.01, 0.01)], Z, 5, 2);
    }
    // Vây sống lưng chìa hai bên, nhìn từ trước thấy viền gai quanh thân
    for (let i = 0; i < 4; i++) { const y = 8.6 - i * 1.5; plate.sweep(horn, [[s * 2.4, y, 1.2, 0.62, 0.28], [s * 3.9, y + 0.5, 1.9, 0.42, 0.2], [s * 5.2 - s * i * 0.25, y + 1.6, 2.7, 0.01]], Y, 6, 3, 0.12); }
  }
  const armour = done(plate, m.body);
  const fins = m.arms.map((a, i) => {
    const c = new Make();
    for (let k = 0; k < 6; k++) { const b = (k % 3) * 2.094 + 0.5 + i, z = k < 3 ? 3.1 : 5.0, L = k < 3 ? 2.5 : 1.8, p = (r: number, dz: number, w: number): Knot => [cos(b) * r, sin(b) * r, z + dz, w]; c.sweep(horn, [p(0.9, 0.4, 0.42), p(1.6, 0, 0.36), p(2.2, -L * 0.5, 0.2), p(2.5, -L, 0.01)], Z, 5, 3, 0.1); }
    const o = done(c, a.low); o.geometry.scale(1, 1, 1 / 9); return o;
  });
  const demon = new Make();
  for (const s of [-1, 1]) {
    demon.sweep(horn, [[s * 1.1, 0.75, 0.3, 0.6], [s * 2.7, 0.75, 1.15, 0.62], [s * 4.1, 0.25, 0.85, 0.5], [s * 5.0, 0.35, -0.5, 0.34], [s * 5.2, 1.25, -1.9, 0.17], [s * 4.85, 2.2, -2.75, 0.01]], Y, 9, 5, 0.14);
    for (let i = 0; i < 3; i++) demon.sweep(horn, [[s * 1.2, 0.1 - i * 0.42, -1.3 + i * 0.5, 0.3, 0.12], [s * 2.2, -0.1 - i * 0.62, -0.9 + i * 0.6, 0.2, 0.09], [s * 3.0, 0.1 - i * 0.85, 0.1 + i * 0.6, 0.01]], Y, 6, 3);
  }
  const brow = done(demon, m.head);

  // ── Pha 3: đao lửa ──
  const blaze = (t: number) => (t < 0.18 ? 0x6b2d10 : t < 0.4 ? 0xc26a1e : t < 0.7 ? 0xf0a63c : 0xffe9ae);
  /** Một ngọn đao lửa: uốn chữ S, gốc phình, ngọn vuốt, có sống than hồng. */
  const blade = (c: InstanceType<Carve>, seams: InstanceType<Carve>, root: XYZ, tip: XYZ, bow: XYZ, w: number) => {
    const P = Array.from({ length: 7 }, (_, j) => { const u = j / 6, b = sin(u * PI * 1.65) * (1 - 0.35 * u); return [0, 1, 2].map((k) => root[k] + (tip[k] - root[k]) * u + bow[k] * b) as XYZ; }), W = [0.62, 1, 0.92, 0.7, 0.48, 0.24, 0.005];
    c.sweep(blaze, P.map((p, j): Knot => [...p, w * W[j], w * W[j] * 0.36 + 0.004]), Y, 6, 3, 0.1);
    seams.sweep(0xffffff, P.slice(1, 6).map((p, j): Knot => [p[0], p[1], p[2] - w * W[j + 1] * 0.4 - 0.02, j === 4 ? 0.01 : 0.075]), X, 4, 3);
  };
  const flames = [1, -1].map((s) => {
    const c = new Make(), hot = new Make();
    // Gốc hệ ở vai; ba ngọn lớn vươn lên như cánh lửa, bốn ngọn nhỏ quét ra sườn
    for (const [r, t, b, w] of [
      [[-0.4, 1.2, 1.4], [3.4, 11.2, 3.6], [1.5, 0.4, 0.6], 1.0], [[0.3, 0.7, 1.7], [7.2, 9.0, 3.9], [1.3, -1.0, 0.8], 1.05], [[0.2, -0.3, 1.9], [9.4, 5.6, 4.2], [0.5, -1.7, 0.7], 0.95],
      [[-0.3, -1.7, 1.9], [8.2, 1.9, 4.1], [0.2, -1.5, 0.6], 0.8], [[-0.5, -3.2, 1.8], [6.4, -1.0, 3.8], [0.1, -1.3, 0.5], 0.66], [[0.2, 0.9, -0.6], [2.6, 5.2, 0.6], [0.9, 0.2, 0.3], 0.55], [[0.9, 0.4, 0.2], [4.6, 3.6, 1.2], [0.7, -0.7, 0.3], 0.55],
    ] as [XYZ, XYZ, XYZ, number][]) blade(c, hot, [r[0] * s, r[1], r[2]], [t[0] * s, t[1], t[2]], [b[0] * s, b[1], b[2]], w);
    const g = new THREE.Group(); g.position.set(3.0 * s, 9.6, 0); m.body.add(g); const o = done(c, g), h = done(hot, g); ember(h, 0); o.visible = h.visible = true; g.visible = false; return g;
  });
  const halo = new Make(), haloHot = new Make();
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.36, L = 6.6 - Math.abs(i - 3) * 0.75; blade(halo, haloHot, [sin(a) * 0.9, 0.9 + cos(a) * 0.8, 0.4], [sin(a) * L, 1.1 + cos(a) * L, 2.2], [cos(a) * 0.55 * (i % 2 ? 1 : -1), -sin(a) * 0.5, 0.4], 0.5); }
  const crown = done(halo, m.head), crownHot = done(haloHot, m.head); ember(crownHot, 0);
  // Giáp ngực vỡ: mép răng cưa, thủng góc ngoài và chân giáp, đường nứt cháy
  const torn = m.halves.map((half, i) => {
    const k = i ? 1 : -1, c = new Make(), crack = new Make(), bend = (x: number) => x * x * 0.114, rim: [number, number][] = [[0.1, 2.05], [0.42, 2.62], [0.78, 2.18], [1.3, 3.05], [1.82, 2.5], [2.3, 3.3], [2.86, 2.36], [2.6, 1.72], [3.42, 1.3], [2.72, 0.82], [3.1, 0.1], [2.44, -0.42], [2.66, -1.12], [1.86, -1.02], [1.62, -1.78], [1.02, -1.18], [0.66, -1.9], [0.1, -1.2]];
    const s = new THREE.Shape(rim.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 1, curveSegments: 2 }), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, p.getZ(j) + bend(p.getX(j))); g.computeVertexNormals(); c.add(g, 0x1a1512);
    const closed = [...rim, rim[0]]; for (let j = 0; j + 1 < closed.length; j++) { const [a, b] = [closed[j], closed[j + 1]]; crack.sweep(0xffffff, [[a[0], a[1], bend(a[0]) - 0.06, 0.05], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, bend((a[0] + b[0]) / 2) - 0.09, 0.075], [b[0], b[1], bend(b[0]) - 0.06, 0.05]], X, 4, 1); }
    for (const line of [[[0.2, 0.9], [0.9, 1.3], [1.5, 1.1], [2.1, 1.7], [2.6, 1.6]], [[0.3, -0.5], [0.8, -0.95], [1.4, -0.9], [1.9, -0.7], [2.5, -0.5]], [[1.1, 1.25], [1.25, 1.9], [1.05, 2.5]], [[2.1, 1.7], [2.05, 2.4], [2.3, 2.95]]]) crack.sweep(0xffffff, line.map(([x, y], j): Knot => [x, y, bend(x) - 0.12, j === 0 || j === line.length - 1 ? 0.012 : 0.06]), Y, 4, 1);
    c.add(new THREE.CylinderGeometry(0.77, 0.72, 0.54, 20).rotateX(PI / 2).translate(1.56, -0.07, 0), BRONZE); for (const [r, w, col, z] of [[0.73, 0.085, GOLD, -0.23], [0.52, 0.07, GILT, -0.28]] as const) c.ring(col, r, w, [1.56, -0.07, z], 22); c.add(new THREE.TorusGeometry(0.3, 0.094, 6, 16).rotateY(PI / 2).translate(1.56, -0.07, -0.48), GOLD);
    for (let j = 0; j < 5; j++) c.sweep(j % 2 ? BRONZE : GOLD, [[0.5 + j * 0.42, 2.0 - j * 0.24, bend(0.5 + j * 0.42) - 0.12, 0.02], [0.75 + j * 0.42, 2.2 - j * 0.24, bend(0.8 + j * 0.42) - 0.14, 0.1], [1.0 + j * 0.42, 1.8 - j * 0.24, bend(1 + j * 0.42) - 0.12, 0.01]], Y, 5, 2);
    const whole = half.children[0], a = done(c, half), b = done(crack, half); a.material = b.material = steel; ember(b, 0); a.scale.x = b.scale.x = k; return { whole, parts: [a, b] };
  });

  // Mọc ra từ trong thân: nở dần quanh trục, hết pha thì co lại
  const grow = (o: THREE.Object3D, k: number) => { o.visible = k > 0.02; const s = 0.35 + 0.65 * k; o.scale.set(s, 0.8 + 0.2 * k, s); };
  return {
    wrap,
    pose(a, b, c, t) {
      shell.visible = a > 0.5; for (const o of cuffs) o.visible = a > 0.5;
      grow(armour, b); grow(brow, b); for (const o of fins) { o.visible = b > 0.02; o.scale.set(0.4 + 0.6 * b, 0.4 + 0.6 * b, 1); }
      for (const [i, g] of flames.entries()) { const s = i ? -1 : 1; g.visible = c > 0.02; g.scale.setScalar(max(0.05, c)); g.rotation.set(0.05 * sin(t * 1.7 + i), 0.07 * s * sin(t * 1.1 + 1), s * (0.06 * sin(t * 2.1 + i * 0.7) - 0.7 * (1 - min(1, c)))); }
      for (const o of [crown, crownHot]) { o.visible = c > 0.02; o.scale.setScalar(max(0.05, c)); o.rotation.set(0.04 * sin(t * 2.3), 0, 0.03 * sin(t * 1.5)); }
      for (const h of torn) { h.whole.visible = c < 0.5; for (const o of h.parts) o.visible = c >= 0.5; }
    },
  };
}
