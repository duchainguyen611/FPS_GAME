import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SEA_COVER, SEA_FLOOR, type SeaLook } from '../maps/seaCover';
import { ell, flame, limb, V } from './sculpt';

/**
 * Hình của các vật che Phố Biển (maps/seaCover.ts), nặn bằng khối ít mặt tô màu theo đỉnh như kỳ lân, đài cá chép. Mỗi loại dựng
 * trong khung riêng: chân ở y = 0, trục dài theo x. Hoa và chi tiết không cao hơn hộp va chạm quá 10 cm để nhìn sao bắn vậy.
 */
type G = THREE.BufferGeometry;
/** Số giả ngẫu nhiên cố định 0…1, lần nào dựng cũng như nhau. */
const rnd = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 4.3) * 43758.5453; return s - Math.floor(s); };

/** Lưới mặt từ các hàng điểm, mỗi ô một màu (mặt phẳng, không uv). */
function sheet(rows: readonly (readonly THREE.Vector3[])[], color: (i: number, k: number) => number): G {
  const pos: number[] = [], col: number[] = [], c = new THREE.Color();
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < rows[i].length; k++) {
    const [a, b, d, e] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]];
    c.set(color(i, k));
    for (const v of [a, b, d, a, d, e]) { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
/** Cánh hoa / lá mỏng gập giữa, nhìn được cả hai mặt (8 tam giác): gốc c, chĩa theo d, dài l, nửa rộng w. */
function petals(list: readonly { c: THREE.Vector3; d: THREE.Vector3; l: number; w: number; col: number }[]): G {
  const pos: number[] = [], col: number[] = [], k = new THREE.Color();
  for (const { c, d, l, w, col: hex } of list) {
    const u = d.clone().normalize(), side = V(-d.z, 0, d.x).normalize(), up = new THREE.Vector3().crossVectors(side, u).multiplyScalar(-w * 0.35), m = c.clone().addScaledVector(u, l * 0.55), tip = c.clone().addScaledVector(u, l);
    const a = m.clone().addScaledVector(side, w).add(up), b = m.clone().addScaledVector(side, -w).add(up); k.set(hex);
    for (const v of [c, a, m, a, tip, m, c, m, b, m, tip, b, c, m, a, a, m, tip, c, b, m, m, b, tip]) { pos.push(v.x, v.y, v.z); col.push(k.r, k.g, k.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
/** Khối tròn dẹt quay quanh trục đứng (mắt thuyền, vây). */
const tilted = (at: THREE.Vector3, yaw: number, rx: number, ry: number, rz: number, col: number, n = 10) => { const g = ell(0, 0, 0, rx, ry, rz, col, n); g.rotateY(yaw); g.translate(at.x, at.y, at.z); return g; };

// ───── Thuyền gỗ đổ đất trồng hoa ─────
/** Xanh biển, be đỏ viền vàng, hoa giấy hồng. */
const L = { low: 0x9c3428, line: 0xf0ead8, side: [0x2f7fb0, 0x2a73a2], top: 0xd8432f, rail: 0xe9b949, bloom: [0xd6336c, 0xe85d8f, 0xf2a7c3] } as const;
const HALF = 1.6, BEAM = 0.6, STRAKES = 8;
const beam = (u: number) => BEAM * (u > 0 ? Math.max(0, 1 - u ** 2.3) ** 0.85 : Math.max(0, 1 - (-u * 0.94) ** 3.2) ** 0.8);
const gunwale = (u: number) => 1.34 + 0.28 * Math.max(0, u) ** 2.4 + 0.14 * Math.max(0, -u) ** 2.4;
const keel = (u: number) => 0.03 + 0.5 * Math.max(0, (u - 0.6) / 0.4) ** 2 + 0.3 * Math.max(0, (-u - 0.75) / 0.25) ** 2;
/** Điểm trên mạn thuyền: u dọc thân (−1 lái, 1 mũi), v từ sống (0) lên be (1). */
const hull = (u: number, v: number, s: number) => V(u * HALF, keel(u) + (gunwale(u) - keel(u)) * v, s * beam(u) * (v ? 0.3 + 0.7 * Math.sin(v * Math.PI / 2) ** 0.85 : 0));
function boat(): G[] {
  const out: G[] = [], N = 16, U = Array.from({ length: N + 1 }, (_, i) => -1 + (2 * i) / N);
  const skin = (k: number, i: number) => (k < 3 ? L.low : k === 3 ? L.line : k === STRAKES - 1 ? L.top : L.side[(k + (i % 5 === 0 ? 1 : 0)) % 2]);
  for (const s of [-1, 1]) {
    const rows = U.map((u) => Array.from({ length: STRAKES + 1 }, (_, k) => hull(u, k / STRAKES, s)));
    out.push(sheet(s < 0 ? rows : rows.map((r) => [...r].reverse()), (i, k) => skin(s < 0 ? k : STRAKES - 1 - k, i)));
    // Be thuyền, nẹp hông, dây phao
    for (let i = 0; i < N; i++) {
      out.push(limb(hull(U[i], 1, s), hull(U[i + 1], 1, s), 0.038, 0.038, L.rail, 6));
      if (i > 0 && i < N - 1) out.push(limb(hull(U[i], 0.84, s * 1.02), hull(U[i + 1], 0.84, s * 1.02), 0.018, 0.018, 0x5a3422, 5));
    }
    const net = Array.from({ length: 15 }, (_, i) => { const t = i / 14; return hull(-0.76 + 1.16 * t, 0.84 - 0.26 * Math.abs(Math.sin(t * 2 * Math.PI)), s).add(V(0, 0, s * 0.035)); });   // dây phao võng hai nhịp
    net.forEach((p, i) => { if (i) out.push(limb(net[i - 1], p, 0.011, 0.011, 0xd9c8a0, 4)); if (i % 7) out.push(ell(p.x, p.y, p.z, 0.05, 0.05, 0.045, i % 2 ? 0xf5efe0 : 0xe8742c, 7)); });
    // Mắt thuyền: tròng trắng hình hạt, viền đỏ sẫm, con ngươi đen
    const e = hull(0.7, 0.7, s), yaw = -s * Math.atan2(beam(0.78) - beam(0.62), 0.16 * HALF);
    const off = (d: number) => e.clone().add(V(0, 0, s * d));
    out.push(tilted(off(0.005), yaw, 0.165, 0.098, 0.02, 0x7a1f1a), tilted(off(0.014), yaw, 0.145, 0.08, 0.022, 0xfaf6ea), tilted(off(0.026), yaw, 0.058, 0.062, 0.022, 0x15171a, 10), tilted(off(0.046).add(V(0.018, 0.022, 0)), yaw, 0.016, 0.016, 0.01, 0xffffff, 6));
  }
  // Sống mũi vươn cao, sống lái
  const stem = (from: number, to: number, n: number) => { for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n; out.push(limb(hull(a, 0, 1), hull(b, 0, 1), 0.045, 0.045, L.rail, 6)); } };
  stem(0.5, 1, 6); stem(-0.72, -1, 3);
  out.push(limb(hull(1, 0, 1), hull(1, 1, 1), 0.05, 0.055, L.rail, 6), limb(hull(1, 1, 1).add(V(-0.01, -0.03, 0)), hull(1, 1, 1).add(V(0.05, 0.1, 0)), 0.065, 0.045, L.top, 6));
  out.push(limb(hull(-1, 0, 1), hull(-1, 1, 1).add(V(0, 0.05, 0)), 0.05, 0.045, L.rail, 6));
  // Lòng thuyền: sạp gỗ hai đầu, giữa là đất trồng
  const lid = (u: number, s: number) => V(u * HALF, gunwale(u) - (Math.abs(u) > 0.68 ? 0.03 : -0.03), s * beam(u) * 0.97);
  out.push(sheet(U.map((u) => [lid(u, 1), lid(u, 0.33), lid(u, -0.33), lid(u, -1)]).map((r) => r.reverse()), (i, k) => (Math.abs((U[i] + U[i + 1]) / 2) > 0.66 ? ((i + k) % 2 ? 0xa8764a : 0x94663f) : k === 1 ? 0x5b4029 : 0x6a4b31)));
  for (const u of [-0.69, 0.69]) out.push(limb(lid(u, 1).add(V(0, 0.04, 0)), lid(u, -1).add(V(0, 0.04, 0)), 0.04, 0.04, 0x7d5231, 6));
  // Bụi lá rồi chùm hoa giấy
  const thin: Parameters<typeof petals>[0][number][] = [];
  for (let i = 0; i < 22; i++) {
    const u = -0.6 + 1.2 * ((i + 0.5) / 22), w = beam(u) * 0.78, z = w * (i % 3 - 1) * (0.72 + 0.28 * rnd(i, 1)), r = 0.13 + 0.05 * rnd(i, 2), y = gunwale(u) + 0.05;
    out.push(ell(u * HALF, y, z, r * 1.15, r, r * 1.05, [0x3f8a3e, 0x4f9c46, 0x35763a][i % 3], 7));
    for (let k = 0; k < 7; k++) {   // mỗi bông ba cánh mỏng xoè, như hoa giấy
      const a = rnd(i, k + 5) * Math.PI * 2, q = r * (0.25 + 0.85 * rnd(i, k + 11)), c = V(u * HALF + Math.cos(a) * q, y + r * (1.02 - 0.55 * Math.min(1, q / r) ** 2), z + Math.sin(a) * q), f = 0.05 + 0.022 * rnd(i, k + 17), hue = L.bloom[(i + k) % 3];
      for (let m = 0; m < 3; m++) { const w2 = a + (m * Math.PI * 2) / 3, d = V(Math.cos(w2), 0.55, Math.sin(w2)); thin.push({ c, d, l: f * 1.45, w: f * 0.62, col: hue }); }
    }
    for (let k = 0; k < 3; k++) { const a = rnd(i, k + 23) * Math.PI * 2, c = V(u * HALF, y, z), d = V(Math.cos(a) * 1.1, 0.5, Math.sin(a) * 1.1); thin.push({ c, d, l: r * 1.75, w: 0.05, col: k % 2 ? 0x4f9c46 : 0x7cbc5e }); }
  }
  out.push(petals(thin));
  // Nền sỏi trắng, hai thanh kê và đá cuội chèn dưới mũi
  out.push(limb(V(0, 0, 0), V(0, 0.05, 0), 1, 1, 0xcfc6b2, 22)); out[out.length - 1].scale(1.62, 1, 0.66);
  for (const x of [-0.85, 0.85]) out.push(limb(V(x, 0.1, -0.56), V(x, 0.1, 0.56), 0.085, 0.085, 0x6d4a30, 6));
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, r = 0.07 + 0.06 * rnd(i, 3); out.push(ell(Math.cos(a) * 1.46, r * 0.55, Math.sin(a) * 0.55, r * 1.3, r, r * 1.1, [0xe6dfd0, 0xbfb7a6, 0xd6cdb9][i % 3], 6)); }
  for (const [x, z, r] of [[1.28, 0, 0.22], [1.12, 0.16, 0.17], [1.12, -0.16, 0.17], [-1.34, 0, 0.2]] as const) out.push(ell(x, r * 0.7, z, r, r, r * 0.9, 0xb3ab9a, 7));
  return out;
}

// ───── Vỏ sò đá trên bãi san hô ─────
function shell(): G[] {
  const out: G[] = [], RIBS = 13, A = 52, R = 9, a0 = 0.13, a1 = Math.PI - 0.13, Y = 0.16;
  const pt = (i: number, j: number, s: number) => {
    const t = i / A, a = a0 + (a1 - a0) * t, q = j / R, rib = Math.abs(Math.sin(t * RIBS * Math.PI)), r = (0.1 + 1.2 * q) * (1 + 0.03 * q * rib), lift = 0.16 * q * (1 - Math.sin(a));
    return V(Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.88 * r, Y + Math.sin(a) ** 0.8 * r * 1.14 + lift, s * (0.06 + (0.17 + 0.05 * rib) * Math.sin(Math.min(1, 0.12 + q * 0.88) * Math.PI * 0.94) ** 0.7));
  };
  const bands = [0xf7ead2, 0xf3d3b0, 0xf0b894, 0xf5d9bd, 0xe99a7c, 0xf2c4a2, 0xe68a72, 0xf3cdb0, 0xdf7864];
  for (const s of [1, -1]) {
    const rows = Array.from({ length: A + 1 }, (_, i) => Array.from({ length: R + 1 }, (_, j) => pt(i, j, s)));
    out.push(sheet(s < 0 ? rows.map((r) => [...r].reverse()) : rows, (i, k) => { const j = s < 0 ? R - 1 - k : k, c = new THREE.Color(bands[j]), rib = Math.abs(Math.sin(((i + 0.5) / A) * RIBS * Math.PI)); return c.multiplyScalar(0.8 + 0.2 * rib).getHex(); }));
  }
  out.push(sheet(Array.from({ length: A + 1 }, (_, i) => [pt(i, R, 1), pt(i, R, -1)]), () => 0xfbf3e2));   // mép vỏ
  // Bản lề và hai tai sò
  out.push(ell(0, 0.2, 0, 0.3, 0.17, 0.2, 0xe9b694, 9)); for (const s of [-1, 1]) out.push(ell(s * 0.3, 0.24, 0, 0.2, 0.12, 0.13, 0xf3d3b0, 8));
  // Đá, kín hai góc dưới của vỏ sò
  const rocks: readonly (readonly [number, number, number, number])[] = [[-1.06, 0, 0.1, 0.34], [1.06, 0, 0.1, 0.34], [-0.86, 0.02, 0.3, 0.24], [0.86, -0.02, 0.3, 0.24], [-0.66, 0.24, 0.1, 0.25], [0.66, -0.24, 0.1, 0.25], [-0.62, -0.26, 0.05, 0.22], [0.62, 0.27, 0.05, 0.22], [-0.2, 0.36, 0, 0.2], [0.22, -0.36, 0, 0.2], [0.2, 0.34, 0, 0.16], [-0.24, -0.34, 0, 0.17], [-1.16, 0.26, 0, 0.17], [1.16, -0.26, 0, 0.17], [1.14, 0.26, 0, 0.15], [-1.14, -0.26, 0, 0.16]];
  rocks.forEach(([x, z, y, r], i) => { const q = ell(0, 0, 0, r * 1.15, r * 1.05, r, [0xa79d8c, 0x958b7b, 0xb5ab99][i % 3], 6); q.rotateY(i * 1.3); q.translate(x, y + r * 0.6, z); out.push(q); });
  // San hô nhánh, sao biển, rong
  const coral = (x: number, z: number, h: number, col: number, seed: number) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + seed, b = V(x, 0.16, z), m = V(x + Math.cos(a) * 0.08, 0.16 + h * 0.5, z + Math.sin(a) * 0.06), t = V(x + Math.cos(a) * 0.17, 0.16 + h * (0.8 + 0.3 * rnd(i, seed)), z + Math.sin(a) * 0.1); out.push(limb(b, m, 0.035, 0.028, col, 6), limb(m, t, 0.028, 0.018, col, 6), ell(t.x, t.y, t.z, 0.028, 0.028, 0.028, 0xffe3d0, 6)); } };
  coral(-0.92, 0.3, 0.36, 0xe4572e, 1); coral(0.9, -0.3, 0.38, 0xe4572e, 2); coral(0.94, 0.3, 0.26, 0xb5508f, 3); coral(-0.9, -0.32, 0.28, 0xb5508f, 4);
  for (const [x, z, s] of [[0.42, 0.46, 1], [-0.44, -0.46, -1]] as const) { const c = V(x, 0.2, z); for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i * Math.PI * 2) / 5, d = V(Math.cos(a), Math.sin(a) * 0.85, s * 0.12); out.push(flame(c, c.clone().addScaledVector(d, 0.08), c.clone().addScaledVector(d, 0.19), V(0, 0, 1), 0.05, 0.035, [0xf0a830, 0xf3bb4f, 0xf8d68a])); } out.push(ell(x, 0.2, z, 0.05, 0.05, 0.045, 0xf0a830, 7)); }
  for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, x = -0.5 + i * 0.11, z = s * 0.4; out.push(flame(V(x, 0.1, z), V(x + 0.04 * s, 0.26, z + 0.02), V(x - 0.03, 0.36 + 0.1 * rnd(i, 7), z), V(0, 0, 1), 0.035, 0.014, [0x2f7d5a, 0x3c9a6c, 0x7cc48d])); }
  // Nền cát
  const sand = limb(V(0, 0, 0), V(0, 0.07, 0), 1, 0.96, 0xe3d3a8, 26); sand.scale(1.42, 1, 0.64); out.push(sand);
  return out;
}

const MAKE: Record<SeaLook, () => G[]> = { boat, shell };
/** Hình mọi vật che, toạ độ thế giới, gộp một khối. */
export function seaCoverGeometry(): G {
  return mergeGeometries(SEA_COVER.map((c) => mergeGeometries(MAKE[c.look]())!.translate(c.x, SEA_FLOOR, c.z)))!;
}
