import * as THREE from 'three';
import { hash, noise, type Layer, type V3 } from '../../saPa/kit';
import type { Forge } from '../forge';
import { floored, tracks } from '../ground';
import { CROWN, WALLSIDE } from '../landmarks';
import type { Piece } from '../layout';
import { CRETE, GRIT, HEWN, IRON, PAINT, WOOD } from '../parts';
import { heap, outfit, wire, type Own as Ware } from '../props';
import { dim, flame } from '../relics';
import { HALF, ringOf } from '../structures';
import { smooth } from '../textures';
import type { Yard } from '../yard';
import { bays, beam, both, carve, core, corners, crown, flat, foot, gloom, horseshoe, inward, masonry, nook, planks, shape, sides, skin, slab, stain, stand, stud, tongue, tube } from './khe2';
import type { Own } from './types';

/** Trường Đua Lửa: trường đua ngựa cổ trên nền đá nung: ụ đất đầm, lan can quét vôi, móng ngựa rèn, đầu ngựa đồng, cờ hội. Lửa chỉ vàng nhạt (đỏ, cam để dành cho dấu báo đòn). */
const BURNT = [0x9a7a68, 0x86665a, 0x715750, 0xa88e7c, 0x8f7264], BARK = [0x6b5140, 0x7a5e4a, 0x5c4638, 0x87694f], FORGED = 0x6a5b52, LIME = 0xd6cab2, GLOW = 0xffd850;

/** Đầu ngựa nhìn nghiêng quay sang +x, cỡ 1; gốc ở cổ. */
const HORSE: readonly (readonly [number, number])[] = [[0.18, -0.78], [0.09, -0.36], [0.15, -0.13], [0.3, -0.12], [0.5, -0.21], [0.64, -0.24], [0.71, -0.14], [0.73, 0.02], [0.56, 0.21], [0.26, 0.45], [0.17, 0.56], [0.12, 0.8], [0.02, 0.58], [-0.1, 0.51], [-0.36, 0.26], [-0.55, -0.16], [-0.66, -0.78]];
/** Ngựa phi nhìn nghiêng quay sang +x, dài chừng 2 đơn vị. */
const RUNNER: readonly (readonly [number, number])[] = [[0.98, 0.42], [0.92, 0.35], [0.8, 0.4], [0.72, 0.33], [0.66, 0.18], [0.65, 0.05], [0.82, -0.05], [0.99, -0.13], [1.08, -0.08], [1.12, -0.15], [0.98, -0.22], [0.78, -0.16], [0.58, -0.08], [0.62, -0.22], [0.75, -0.33], [0.67, -0.4], [0.53, -0.24], [0.45, -0.08], [0.2, -0.1], [-0.05, -0.04], [-0.14, -0.16], [-0.34, -0.27], [-0.56, -0.3], [-0.66, -0.39], [-0.72, -0.32], [-0.58, -0.21], [-0.42, -0.17], [-0.33, -0.05], [-0.47, -0.08], [-0.66, -0.1], [-0.84, -0.21], [-0.9, -0.14], [-0.7, -0.02], [-0.5, 0.04], [-0.45, 0.16], [-0.54, 0.22], [-0.74, 0.24], [-0.96, 0.14], [-0.84, 0.33], [-0.56, 0.36], [-0.36, 0.33], [0, 0.27], [0.3, 0.3], [0.48, 0.45], [0.6, 0.6], [0.68, 0.7], [0.74, 0.58], [0.86, 0.5]];
/** Đầu ngựa nổi: bờm lửa, dây cương, mắt. `free`: đứng rời, vẽ cả mặt sau. */
function horse(f: Forge, l: Layer, x: number, y: number, z0: number, d: number, k: number, m: number, hex: number, mane: number, free = false) {
  const S = (p: readonly (readonly [number, number])[]) => shape(p, x, y, k, m);
  for (const [i, [a, b, g, n]] of [[-0.02, 0.6, 2.35, 0.5], [-0.2, 0.46, 2.6, 0.62], [-0.36, 0.26, 2.8, 0.66], [-0.47, 0.02, 2.95, 0.66], [-0.55, -0.24, 3.05, 0.62], [-0.6, -0.5, 3.2, 0.55]].entries()) carve(f, l, S(tongue(a, b, g, n, 0.26, 0.9)), free ? z0 + d * 0.28 : z0, z0 + d * (free ? 0.72 - i * 0.02 : 0.62 - i * 0.07), mane, { bevel: 0.035 * k, back: free, soft: !free });
  carve(f, l, S(HORSE), free ? z0 + d * 0.12 : z0, z0 + d * 0.86, hex, { bevel: 0.05 * k, back: free });
  const over = (p: readonly (readonly [number, number])[], hue: number, top = 1) => { carve(f, l, S(p), z0 + d * 0.82, z0 + d * top, hue, { bevel: 0.028 * k, soft: true }); if (free) f.at(0, 0, z0 * 2 + d, Math.PI, () => carve(f, l, S(p).map(([a, b]) => [-a, b] as [number, number]), z0 + d * 0.82, z0 + d * top, hue, { bevel: 0.028 * k, soft: true })); };
  over([[0.02, -0.02], [0.14, -0.1], [0.28, -0.06], [0.3, 0.1], [0.16, 0.2], [0.02, 0.14]], hex); over([[0.52, -0.16], [0.6, -0.17], [0.66, 0.06], [0.58, 0.14]], dim(hex, 0.55)); over([[-0.02, 0.48], [0.05, 0.46], [0.12, -0.12], [0.05, -0.2]], dim(hex, 0.55), 1.1);
  for (const s of free ? [1, -1] : [1]) { const e = shape([[0.24, 0.27]], x, y, k, m)[0], z = s > 0 ? z0 + d * 0.86 : z0 + d * 0.14; f.drum('glow', [e[0], e[1], z], [e[0], e[1], z + 0.03 * k * s], 0.04 * k, 7, 0xffe9a0); }
}

/** Ụ chắn đường đua: chân đá nung, thân ván đinh giữa khung gỗ đai sắt, mũi tên son vàng chỉ chiều chạy, móng ngựa; nóc chất bó rơm. */
function jump(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 3 + p.y), dir = p.y < yd.D / 2 ? 1 : -1;
  stand(yd, p, 0, (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.block(HEWN, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.3, Z + 0.05, 0.06, 0x7a6258, { ao: 0.5, rough: 0.05, seed: sd }); masonry(f, s, HEWN, X - 0.05, Z - 0.05, 0.27, 1.08, 3, 0.62, sd, BURNT[0], { hues: BURNT, rough: 0.04 });
    f.box(WOOD, -X + 0.1, 1.05, -Z + 0.1, X - 0.1, 2.2, Z - 0.1, 0x3a2c24, { skip: 'tb' }); for (const a of [-1, 1]) for (const b of [-1, 1]) beam(f, WOOD, [a * (X - 0.13), 0.26, b * (Z - 0.13)], [a * (X - 0.13), H + 0.02, b * (Z - 0.13)], 0.3, 0.3, BARK[(a + b + 2) >> 1], 0.035);
    for (const b of [-1, 1]) { beam(f, WOOD, [-X + 0.28, 1.13, b * (Z - 0.1)], [X - 0.28, 1.13, b * (Z - 0.1)], 0.2, 0.17, 0x7a5e4a); beam(f, WOOD, [-X - 0.08, H - 0.15, b * (Z - 0.12)], [X + 0.08, H - 0.15, b * (Z - 0.12)], 0.26, 0.26, 0x6b5140, 0.03); beam(f, WOOD, [b * (X - 0.1), 1.13, -Z + 0.28], [b * (X - 0.1), 1.13, Z - 0.28], 0.2, 0.17, 0x6b5140); beam(f, WOOD, [b * (X - 0.12), H - 0.13, -Z + 0.25], [b * (X - 0.12), H - 0.13, Z - 0.25], 0.24, 0.24, 0x7a5e4a, 0.03); }
    sides(f, s, X, Z, (h, i) => {
      planks(f, -h + 0.27, h - 0.27, 1.22, H - 0.28, 4, sd + i * 5, BARK, { z: -0.06, len: 2.2 });
      for (const m of [-1, 1]) for (const y of [0.55, 1.75]) { f.box(IRON, m * (h - 0.13) - 0.17, y - 0.05, -0.02, m * (h - 0.13) + 0.17, y + 0.05, 0.034, FORGED, { skip: 'n' }); for (const u of [-0.09, 0.09]) stud(s, m * (h - 0.13) + u, y, 0.032, 0.028, 0x8a786a); }
      if (i % 2) horseshoe(s, 0, 1.68, -0.045, 0.36, 0x8a7a70, 0.055); else { const w = 0.98, d = (i ? -1 : 1) * dir; for (let q = 0; q < 3; q++) { const c = (q - 1) * w; carve(s, PAINT, shape([[-0.36, -0.36], [-0.1, -0.36], [0.36, 0], [-0.1, 0.36], [-0.36, 0.36], [0.06, 0]], c, 1.68, 1, d), -0.05, -0.022, [0xc89a3e, 0xb58a38, 0xd2a648][q], { bevel: 0.012, soft: true }); for (const u of [-0.2, 0.16]) stud(s, c + d * u, 1.68 + (u > 0 ? 0 : 0.27), -0.024, 0.022, 0x5c5048); } }
      stain(s, 'smear', (hash(sd, i) - 0.5) * h, 0.72, 0.01, h * 1.7, 0.7, 0.9); stain(s, 'smear', h * 0.3, 1.9, -0.012, h * 1.1, 0.6, 0.55);
    });
    f.box(WOOD, -X + 0.2, H - 0.1, -Z + 0.2, X - 0.2, H - 0.04, Z - 0.2, 0x6a5242, { skip: 'bnsew', rot: true });
    for (let i = 0; i < 5; i++) { const top = i > 2, x = top ? (i - 3.5) * 1.25 : (i - 1) * 1.22, z = top ? 0.05 : (hash(i, sd) - 0.5) * 0.4, y = H - 0.05 + (top ? 0.44 : 0); f.at(x, y, z, (hash(i, sd, 1) - 0.5) * 0.35 + (top ? HALF : 0), () => { f.block(WOOD, -0.56, 0, -0.35, 0.56, 0.46, 0.35, 0.09, [0xd8b56a, 0xc9a458, 0xe2c27c][i % 3], { ao: 0.7, rough: 0.07, seed: sd + i }); for (const u of [-0.26, 0.26]) { s.at(x, y, z, (hash(i, sd, 1) - 0.5) * 0.35 + (top ? HALF : 0), () => { s.box(PAINT, u - 0.018, 0.01, -0.362, u + 0.018, 0.468, 0.362, 0x7a5a38, { skip: 'b' }); }); } }); }
  });
}
/** Khe nứt ánh vàng trên đá nung: đường gãy mảnh. */
const cracks = (f: Forge, x: number, y: number, z: number, len: number, seed: number) => { let a: [number, number] = [x, y], g = hash(seed, 1) * 0.5 + 1.3, X0 = x; for (let i = 0; i < 5; i++) { const l = (len / 5) * (0.7 + hash(seed, i, 2) * 0.6), b: [number, number] = [Math.max(X0 - 0.22, Math.min(X0 + 0.22, a[0] + Math.cos(g) * l)), a[1] + Math.sin(g) * l], w = 0.016 * (1 - i / 6), nx = -Math.sin(g) * w, ny = Math.cos(g) * w, O = [0.875, 0.94]; f.quad('glow', [a[0] - nx, a[1] - ny, z], [b[0] - nx * 0.8, b[1] - ny * 0.8, z], [b[0] + nx * 0.8, b[1] + ny * 0.8, z], [a[0] + nx, a[1] + ny, z], [O, O, O, O], GLOW, [0.8, 0.6, 0.6, 0.8]); a = b; g += (hash(seed, i, 3) - 0.5) * 1.9; } };
/** Cột lửa: đá nung nứt ánh vàng, mỗi mặt một đầu ngựa đồng trong móng ngựa, chậu lửa trên đỉnh. */
function pillar(yd: Yard, p: Piece) {
  const sd = Math.round(p.x + p.y * 7);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.block(HEWN, -X - 0.06, 0, -Z - 0.06, X + 0.06, 0.34, Z + 0.06, 0.08, 0x715750, { ao: 0.5, rough: 0.06, seed: sd }); f.block(HEWN, -X, 0.3, -Z, X, 0.5, Z, 0.05, 0x8f7264, { rough: 0.04, seed: sd + 3 }); masonry(f, s, HEWN, X - 0.03, Z - 0.03, 0.46, H - 0.42, 5, 0.62, sd, BURNT[1], { hues: BURNT, rough: 0.05, joint: 0.016 });
    slab(f, HEWN, -X - 0.1, H - 0.44, -Z - 0.1, X + 0.1, H - 0.14, Z + 0.1, 0.09, 0x9a7a68, { rough: 0.05, seed: sd + 1 }); f.block(HEWN, -X + 0.12, H - 0.18, -Z + 0.12, X - 0.12, H + 0.06, Z - 0.12, 0.08, 0x7a6258, { rough: 0.05, seed: sd + 2 });
    sides(f, s, X, Z, (h, i) => {
      f.drum(HEWN, [0, 1.62, -0.05], [0, 1.62, 0.012], 0.66, 22, 0x5c4a44); ringOf(s, 0, 1.62, 0.0, 0.66, 0.045, 22, 0xa8885a, 0.05); horseshoe(s, 0, 1.6, 0.008, 0.56, 0x7a6b60, 0.045); if (i % 2 === 0) horse(s, 'bronze', -0.04, 1.6, 0.012, 0.085, 0.42, 1, 0xc09a5c, 0xe0b860); else horse(s, 'bronze', 0.04, 1.6, 0.012, 0.085, 0.42, -1, 0xc09a5c, 0xe0b860);
      for (let q = 0; q < 2; q++) cracks(s, (q - 0.5) * 1.35 + (hash(q, i, sd) - 0.5) * 0.2, 0.55 + hash(q, i, sd + 1) * 0.2, 0.022, 0.55 + hash(q, i, sd + 2) * 0.4, sd + q + i * 4); stain(s, 'smear', 0, 2.35, 0.03, h * 1.9, 0.7, 0.9);
    });
    f.lathe(HEWN, 0, H + 0.02, 0, [[0.42, 0], [0.36, 0.1], [0.62, 0.34], [0.86, 0.46], [0.88, 0.62], [0.7, 0.6], [0.5, 0.44], [0, 0.4]], 12, 0x86665a); for (let i = 0; i < 4; i++) { const a = i * HALF + 0.78; f.lump(HEWN, Math.sin(a) * 0.45, H + 0.52, Math.cos(a) * 0.45, 0.2, 0.13, 0.18, sd + i, 0x3a302c); } flame(f, 0, H + 0.42, 0, 0.55, 1.7, sd);
  });
}

/** Tường: ụ đất đầm có lớp, trên là lan can gỗ quét vôi; hai đầu sân là vách ván có đàn ngựa phi. */
const wall: Own['wall'] = (f, s, L, H, T, q) => {
  core(f, CRETE, L, H, T, 0x4a3a30, -0.07); const berm = H > 1.9 ? 0.62 : 0.68, rows = 4, W = Math.round(L / 1.6);
  for (let r = 0; r < rows; r++) { const y0 = (berm * r) / rows, y1 = (berm * (r + 1)) / rows, hue = [0x8a6b54, 0x9c7c62, 0x7d5f4a, 0xa68870][r]; for (let i = 0; i < W; i++) { const a = (i * L) / W, b = ((i + 1) * L) / W, Zp = (j: number, k: number) => 0.075 - k * 0.026 + (hash(j, k, q) - 0.5) * 0.02, w = (j: number, k: number) => (k && k < rows ? (hash(j, k, q + 1) - 0.5) * 0.05 : 0), P: V3[] = [[a, y0 + w(i, r), Zp(i, r)], [b, y0 + w(i + 1, r), Zp(i + 1, r)], [b, y1 + w(i + 1, r + 1), Zp(i + 1, r + 1) + 0.012], [a, y1 + w(i, r + 1), Zp(i, r + 1) + 0.012]], k = 0.85 + hash(i, r, q + 2) * 0.25, e = r ? 1 : 0.62; f.quad(CRETE, P[0], P[1], P[2], P[3], P.map((p) => [p[0], p[1]]), hue, [k * e, k * e, k, k]); } }
  f.quad(CRETE, [0, berm, 0.02], [L, berm, 0.02], [L, berm + 0.02, -0.08], [0, berm + 0.02, -0.08], [[0, 0], [L, 0], [L, 0.1], [0, 0.1]], 0xb09478); for (let i = 0; i < L / 1.3; i++) { const h = hash(i, q, 4); s.lump(HEWN, Math.min(L - 0.15, (i + h) * 1.3), 0.05 + hash(i, q, 5) * (berm - 0.15), 0.045, 0.1 + h * 0.07, 0.07, 0.05, i + q, 0x9a8272); }
  if (H < 1.9) {
    planks(f, 0, L, berm, H - 0.08, 2, q, [0x4e3d32, 0x574436], { z: -0.05, len: 3.4 }); for (const y of [0.88, H - 0.09]) bays(L, 4.8, (a, b, i) => beam(f, WOOD, [a + 0.01, y + (hash(i, q) - 0.5) * 0.02, 0.0], [b - 0.01, y, 0.0], 0.075, 0.15, i % 2 ? LIME : 0xc6baa2, 0.018, false));
    bays(L, 2.4, (a, _, i) => { beam(f, WOOD, [a + 0.1, 0.4, -0.02], [a + 0.1, H + 0.07, -0.02], 0.17, 0.17, 0x7a5e4a, 0.025); for (const y of [0.88, H - 0.09]) stud(s, a + 0.1, y, 0.066, 0.03, 0x4a4039); if (hash(i, q, 6) < 0.3) horseshoe(s, a + 1.3, 0.86, 0.036, 0.15, 0x7a6b60, 0.025, hash(i, 2) - 0.5); }); return;
  }
  planks(f, 0, L, berm, 1.78, 5, q, [0x5c4638, 0x664e3e, 0x52402f, 0x6f5644], { z: 0.0, len: 3.6 }); beam(f, WOOD, [0, 1.88, -0.05], [L, 1.88, -0.05], 0.26, 0.24, 0x7a5e4a, 0.03); const m = q % 100 === 98 || q % 100 === 42 ? 1 : -1;
  bays(L, 2.8, (a, b, i) => { beam(f, WOOD, [a + 0.1, 0.3, 0.0], [a + 0.1, 1.8, 0.0], 0.2, 0.13, 0x6b5140, 0.025, false); for (const y of [0.75, 1.2, 1.88]) stud(s, a + 0.1, y, y > 1.5 ? 0.08 : 0.066, 0.034, 0x4a4039); carve(s, PAINT, shape(RUNNER, (a + b) / 2 + 0.1, 1.12 + (i % 2) * 0.06, 0.98, m), 0.01, 0.042, [0xc4943c, LIME, 0xa87c48][(i + q) % 3], { bevel: 0.016, soft: true }); }); for (let i = 0; i < 5; i++) stain(s, 'smear', (0.08 + i * 0.21) * L, 0.85, 0.05, 2.4, 0.8, 0.6);
};

/** Lá cờ hội vuông lồng ô năm màu, viền tua: mép trên ở (x, y), cạnh `w`, mặt phẳng xy, hơi lượn. */
function festival(f: Forge, x: number, y: number, z: number, w: number, m: number, seed: number) {
  const C = [0x2f6b54, 0xc9a23c, 0xa03428, 0xe0d6bc, 0x2c4f86], O = [0, 0], bend = (u: number, v: number): V3 => [x + m * u * w, y - v * w - u * u * 0.12 * w, z + Math.sin(u * 5 + seed) * 0.09 * w * u];
  C.forEach((hex, i) => { const a = i / 10, b = (i + 1) / 10, R = (t: number): [number, number][] => [[t, t], [1 - t, t], [1 - t, 1 - t], [t, 1 - t]], A = R(a), B = R(b); if (i === 4) { const q = A.map(([u, v]) => bend(u, v)); f.quad('plain', q[0], q[1], q[2], q[3], [O, O, O, O], hex); f.quad('plain', q[1], q[0], q[3], q[2], [O, O, O, O], hex, [0.75, 0.75, 0.75, 0.75]); return; } for (let e = 0; e < 4; e++) { const n = (e + 1) % 4, q = [A[e], A[n], B[n], B[e]].map(([u, v]) => bend(u, v)); f.quad('plain', q[0], q[1], q[2], q[3], [O, O, O, O], hex); f.quad('plain', q[1], q[0], q[3], q[2], [O, O, O, O], hex, [0.75, 0.75, 0.75, 0.75]); } });
  for (let i = 0; i < 9; i++) for (const [p, q, t] of [[[i / 9, 1], [(i + 1) / 9, 1], [(i + 0.5) / 9, 1.12]], [[1, i / 9], [1, (i + 1) / 9], [1.12, (i + 0.5) / 9]]] as [number, number][][]) { const a = bend(p[0], p[1]), b = bend(q[0], q[1]), c = bend(t[0], t[1]); f.tri('plain', a, b, c, O, O, O, 0xc08a34); f.tri('plain', b, a, c, O, O, O, 0xc08a34, [0.75, 0.75, 0.75]); }
}
/** Cổng: trụ đá nung đai sắt, xà gỗ tròn, hai đầu ngựa đá quay ra hai bên, móng ngựa lớn giữa nóc, cờ hội trên cọc tre. */
const gate: Own['gate'] = (f, s) => {
  both((m) => {
    const c = m * (A + 0.5); f.block(HEWN, c - 0.52, 0, -0.42, c + 0.52, 0.42, 0.42, 0.07, 0x715750, { ao: 0.5, rough: 0.05, seed: 4 + m }); f.at(c, 0, 0, 0, () => s.at(c, 0, 0, 0, () => masonry(f, s, HEWN, 0.43, 0.35, 0.4, 5.1, 8, 0.5, 11 + m, BURNT[0], { hues: BURNT, rough: 0.04 }))); for (const y of [1.5, 3.2, 4.75]) f.box(IRON, c - 0.47, y, -0.39, c + 0.47, y + 0.13, 0.39, FORGED); slab(f, HEWN, c - 0.6, 5.08, -0.62, c + 0.6, 5.36, 0.62, 0.08, 0x9a7a68, { rough: 0.05, seed: 6 + m });
    horse(f, 'bronze', c + m * 0.05, 6.55, -0.34, 0.68, 1.6, m, 0xc09a5c, 0xe0b860, true); f.block(HEWN, c - 0.5, 5.34, -0.4, c + 0.5, 5.52, 0.4, 0.06, 0x7a6258); beam(f, WOOD, [m * (A + 1.35), 0.6, -0.2], [m * (A + 1.35), 8.6, -0.2], 0.11, 0.11, 0x9a8a5c, 0.03); festival(f, m * (A + 1.42), 8.4, -0.2, 1.7, m, m + 3);
    for (const o of [0, Math.PI]) s.at(c, 0, 0, o, () => horseshoe(s, 0, 2.35, 0.35, 0.34, 0x8a7a70, 0.05)); const x = m * 3.42; f.pipe(IRON, [[x, 4.2, 0.45], [x, 4.0, 0.45]], 0.02, 4, 0x4a4039); f.lathe(IRON, x, 3.62, 0.45, [[0.05, 0], [0.17, 0.1], [0.2, 0.26], [0.17, 0.26], [0, 0.14]], 8, FORGED); flame(f, x, 3.76, 0.45, 0.11, 0.36, m + 6);
  });
  for (const [y, r] of [[4.42, 0.2], [5.55, 0.17]]) f.drum(WOOD, [-A - 1.2, y, 0], [A + 1.2, y, 0], r, 10, y > 5 ? 0x7a5e4a : 0x6b5140); f.box(WOOD, -A, 4.56, -0.1, A, 5.42, 0.1, 0x503d31, { rot: true }); for (let i = 0; i < 9; i++) beam(f, WOOD, [-3.6 + i * 0.9, 4.5, -0.13], [-3.6 + i * 0.9, 5.5, -0.13], 0.12, 0.08, BARK[i % 4], 0.015, false);
  for (const o of [0, Math.PI]) s.at(0, 0, 0, o, () => { for (let i = 0; i < 4; i++) for (const u of [-1, 1]) stud(s, u * (0.8 + i * 0.95), 4.42, 0.19, 0.045, 0x4a4039); }); f.at(0, 0, 0, 0, () => horseshoe(f, 0, 6.6, -0.09, 0.95, 0xc8b4a0, 0.18)); f.at(0, 0, 0, Math.PI, () => horseshoe(f, 0, 6.6, -0.09, 0.95, 0xc8b4a0, 0.182)); both((m) => beam(f, WOOD, [m * 0.55, 5.6, 0], [m * 0.42, 5.95, 0], 0.16, 0.16, 0x5c4638));
};
const A = 4.02;
/** Đuốc: cọc gỗ đai sắt, lồng sắt rèn, lửa vàng nhạt, móng ngựa treo dưới. */
const lamp = (f: Forge, _: Forge, q: number) => { foot(f, 0x7a6258, 0.22, 0.26); beam(f, WOOD, [0, 1.35, 0], [0, 4.2, 0], 0.19, 0.19, 0x7a5e4a, 0.035); for (const y of [1.75, 3.0, 4.02]) f.box(IRON, -0.115, y, -0.115, 0.115, y + 0.08, 0.115, FORGED); horseshoe(f, 0, 2.5, 0.1, 0.2, 0x8a7a70, 0.035); f.lathe(IRON, 0, 4.18, 0, [[0.1, 0], [0.14, 0.08], [0.32, 0.26], [0.34, 0.34], [0.2, 0.26], [0, 0.22]], 9, FORGED); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, S = Math.sin(a), C = Math.cos(a); tube(f, IRON, [[S * 0.32, 4.44, C * 0.32], [S * 0.38, 4.7, C * 0.38], [S * 0.3, 4.98, C * 0.3], [S * 0.36, 5.1, C * 0.36]], [0.018, 0.018, 0.016, 0.01], 4, 0x5c4f47); } flame(f, 0, 4.36, 0, 0.24, 0.95, q); };

// ───── Đồ dọc vách ─────
const flagWare: Ware = { half: 1.0, draw: (yd, sd, y, q) => nook(yd, sd, y, (f) => { f.block(HEWN, -0.26, 1.12, -0.95, 0.26, 1.5, -0.43, 0.06, 0x7a6258, { seed: q }); beam(f, WOOD, [-0.02, 1.4, -0.7], [-0.02, 5.7, -0.7], 0.1, 0.1, 0x9a8a5c, 0.03); f.lathe('bronze', -0.02, 5.68, -0.7, [[0.05, 0], [0.09, 0.08], [0.03, 0.2], [0, 0.34]], 7, 0xc09a5c); festival(f, 0.05, 5.5, -0.7, 1.45, 1, q); }) };
/** Giá yên ngựa: xà gỗ vắt hai bộ yên da, bàn đạp. */
const saddles: Ware = { half: 1.35, draw: (yd, sd, y, q) => nook(yd, sd, y, (f, s) => { both((m) => { beam(f, WOOD, [m * 1.15, 1.15, -0.95], [m * 1.05, 2.35, -0.6], 0.12, 0.12, 0x6b5140); beam(f, WOOD, [m * 1.15, 1.15, -0.2], [m * 1.05, 2.35, -0.6], 0.12, 0.12, 0x6b5140); }); beam(f, WOOD, [-1.3, 2.4, -0.6], [1.3, 2.4, -0.6], 0.16, 0.16, 0x7a5e4a); both((m) => { const x = m * 0.54, odd = (q + (m > 0 ? 1 : 0)) % 2; skin(f, PAINT, Array.from({ length: 8 }, (_, i): V3[] => { const X = x - 0.44 + i * 0.1257, w = Math.sin(i * 1.7 + q) * 0.018; return [[X, 1.93 + Math.abs(i - 3.5) * 0.012, -0.25 + w], [X, 2.2, -0.27 + w], [X, 2.46, -0.35], [X, 2.59, -0.5], [X, 2.59, -0.7], [X, 2.4, -0.86]]; }), odd ? 0x46526b : 0x6b4a44, { k: (i, j) => (j ? 0.95 : 0.6) * (i % 7 ? 1 : 0.72) }); skin(f, PAINT, Array.from({ length: 10 }, (_, i): V3[] => { const u = (i / 9) * 2 - 1, X = x + u * 0.31, up = 0.19 * Math.abs(u) ** 2.6 * (u > 0 ? 1 : 0.8); return [[x + u * 0.23, 2.1 + 0.16 * u * u, -0.225], [X * 0.8 + (x + u * 0.23) * 0.2, 2.28 + 0.06 * u * u, -0.232], [X, 2.5 + up * 0.4, -0.31], [X, 2.655 + up, -0.49], [X, 2.655 + up, -0.71], [X, 2.46 + up * 0.4, -0.88]]; }), odd ? 0x5c4030 : 0x4d3a30, { k: (_, j) => [0.7, 0.85, 1, 1.12, 1.05, 0.8][j] }); s.pipe(PAINT, [[x, 2.3, -0.225], [x, 1.9, -0.2]], 0.02, 4, 0x3c2a20); ringOf(s, x, 1.8, -0.22, 0.09, 0.016, 10, 0xb0a48c, 0.02); }); }) };
/** Ngựa phi cắt bằng thép tấm trên khung cọc, như biển trường đua cũ. */
const plateHorse: Ware = { half: 1.45, draw: (yd, sd, y, q) => nook(yd, sd, y, (f, s) => { both((m) => beam(f, WOOD, [m * 0.75, 1.1, -0.62], [m * 0.75, 2.75, -0.62], 0.12, 0.12, 0x6b5140)); carve(f, IRON, shape(RUNNER, 0, 2.7, 1.25, q % 2 ? 1 : -1), -0.55, -0.49, 0xa88a74, { bevel: 0.015, back: true }); both((m) => stud(s, m * 0.75, 2.62, -0.49, 0.04, 0x4a4039)); }) };
/** Kiện rơm bó dây xếp chồng, chĩa ba cắm trên. */
const bales: Ware = { half: 1.3, draw: (yd, sd, y, q) => nook(yd, sd, y, (f, s) => { for (const [x, r] of [[-0.82, 0], [0.02, 0], [0.84, 0], [-0.4, 1], [0.44, 1]]) { const g = (hash(x * 9, q) - 0.5) * 0.12, h = 1.16 + r * 0.45; f.at(x, h, -0.5, g, () => s.at(x, h, -0.5, g, () => { f.block(WOOD, -0.4, 0, -0.32, 0.4, 0.44, 0.32, 0.07, [0xd8b56a, 0xc9a458, 0xe2c27c][Math.floor(hash(x * 9, q, 1) * 3)], { ao: 0.7, rough: 0.06, seed: q + x * 5 }); for (const u of [-0.2, 0.2]) s.box(PAINT, u - 0.014, 0.01, -0.33, u + 0.014, 0.448, 0.33, 0x7a5a38, { skip: 'b' }); })); } f.at(0.1, 2.0, -0.45, 0.4, () => { beam(f, WOOD, [0, 0, 0], [0, 1.35, 0], 0.05, 0.05, 0xa58a68, 0.012); for (const m of [-1, 0, 1]) tube(f, IRON, [[0, 1.33, 0], [m * 0.13, 1.42, 0], [m * 0.14, 1.85, 0.03]], [0.02, 0.018, 0.005], 5, 0x8a7a70); }, 0, 0.16); }) };
/** Móng ngựa và cuộn thừng sát chân tường. */
const low = (f: Forge, s: Forge, q: number) => { for (let i = 0; i < 3; i++) s.at(-0.5 + i * 0.34, 0.004 + i * 0.012, 0.5 + hash(i, q) * 0.12, hash(i, q, 1) * 6, () => horseshoe(s, 0, 0, 0, 0.15, 0x8a7a70, 0.022), -HALF); for (let i = 0; i < 4; i++) f.at(0.75, 0.035 + i * 0.05, 0.55, i, () => { const n = 12, R = 0.27 - (i % 2) * 0.03; tube(f, WOOD, Array.from({ length: n + 1 }, (_, j): V3 => { const a = (j / n) * 6.283; return [Math.sin(a) * R, 0, Math.cos(a) * R]; }), Array(n + 1).fill(0.03), 5, 0x9a917f, 0.08); }); };

/** Đường chạy cát giữa hai hàng vạch bầu dục, lẫn bãi cát trước cổng phụ và vệt cháy xém: một lớp duy nhất nên không chồng mặt. */
function sandTrack(yd: Yard) {
  const q = 0.8, sand = new THREE.Color(0xb3a998).multiplyScalar(1.45), soot = new THREE.Color(0x3a2e27), burn = [[32, 24, 6], [32, 41, 4], [51, 24, 4], [20, 14, 4], [44, 34, 4]] as const;
  const at = (x: number, y: number) => { const n = noise(x * 0.5, y * 0.5, 41) - 0.5, e = Math.hypot((x - 32) / 16.9, (y - 24) / 15.7) + n * 0.03, o = Math.hypot((x - 32) / 20.3, (y - 24) / 18.7) + n * 0.03, rut = 0.72 + 0.28 * noise(Math.atan2(y - 24, x - 32) * 5, (e - 1) * 34, 43), a = Math.max(smooth(1.02, 1.07, e) * smooth(0.98, 0.935, o) * rut * 0.62, smooth(1, 0.4, Math.hypot(x - 10.6, y - 25.4) / 3.4 + n * 0.7) * 0.85); let b = 0; for (const [u, v, r] of burn) b = Math.max(b, smooth(1, 0.3, Math.hypot(x - u, y - v) / r + n * 0.8) * 0.7); const k = (1 - (1 - a) * (1 - b)) * (x > 21 && x < 43 ? smooth(0.8, 2.4, Math.abs(y - 7.2) - 0.6) : 1), m = a + b > 0.001 ? b / (a + b) : 0; return [soot.r * m + sand.r * (1 - m), soot.g * m + sand.g * (1 - m), soot.b * m + sand.b * (1 - m), k]; };
  for (let j = 1; j < Math.floor(yd.D / q) - 1; j++) for (let i = 1; i < Math.floor(yd.W / q) - 1; i++) { const x = i * q, y = j * q, u = x + q, v = y + q; if (!floored(yd, x + q / 2, y + q / 2)) continue; const p = [at(x, v), at(u, v), at(u, y), at(x, y)]; if (p.some((c) => c[3] > 0.03)) yd.big(y).cell(GRIT, yd.wx(x), yd.wz(v), yd.wx(u), yd.wz(y), 0.0045, p, (i + j) % 2 === 0); }
}

/** Ô ca-rô vạch xuất phát và hai hàng vạch lề đường đua: sơn trắng ngà, xám than đã mòn (không đỏ, cam để khỏi lẫn vòng báo đòn). */
function startGrid(yd: Yard) {
  const free = (x: number, y: number, pad: number) => floored(yd, x, y) && yd.toSolid(x, y) > pad;
  for (let i = 0; i < 40; i++) for (let j = 0; j < 4; j++) { const x = 22 + i * 0.5, y = 6.2 + j * 0.5, k = 0.78 + hash(i, j) * 0.3; if (hash(i, j, 3) < 0.07 || !free(x + 0.25, y + 0.25, 0.4)) continue; flat(yd, PAINT, [[x, y], [x + 0.5, y], [x + 0.5, y + 0.5], [x, y + 0.5]], 0.012, (i + j) % 2 ? 0xb8b0a0 : 0x33333a, [k, k, k, k]); }
  for (const [a, b, n] of [[20.6, 19.0, 84], [16.6, 15.4, 68]]) for (let i = 0; i < n; i++) { const t = (i / n) * 6.2832, q = (t0: number, o: number): [number, number] => [32 + Math.sin(t0) * (a + o), 24 - Math.cos(t0) * (b + o)], m = q(t, 0), w = (0.3 / n) * 6.2832, k = 0.75 + hash(i, b) * 0.3; if (hash(i, a) < 0.12 || Math.abs(m[0] - 32) < 10.5 && m[1] < 9 || !free(m[0], m[1], 0.3)) continue; flat(yd, PAINT, [q(t - w, -0.09), q(t + w, -0.09), q(t + w, 0.09), q(t - w, 0.09)], 0.011, i % 2 ? 0xaba394 : 0x5a5650, [k, k, k, k]); }
}

export const own: Own = {
  cover: (yd, p) => { if (p.name === 'block') { jump(yd, p); return true; } if (p.name === 'obelisk') { pillar(yd, p); return true; } return false; }, wall, gate, lamp,
  dress: function* (yd) {
    startGrid(yd); yield 'trang trí'; sandTrack(yd); tracks(yd, [[32, 0.8], [31.4, 14], [32.6, 28], [32, 47]], 31, 0.6); yield 'trang trí';
    corners(yd, 5.2, 4.0, (x, y, yaw, i) => { if (i > 1) crown(yd, x, y, yaw, (f) => CROWN[10](f, i * 7 + 10)); else crown(yd, x, y, 0, (f) => { f.block(HEWN, -1.1, -0.3, -0.7, 1.1, 0.6, 0.7, 0.1, 0x7a6258, { rough: 0.06, seed: i }); both((m) => beam(f, WOOD, [m * 0.7, 0.5, 0], [m * 0.7, 2.2, 0], 0.18, 0.18, 0x6b5140)); carve(f, IRON, shape(RUNNER, 0, 2.6, 2.1, i ? -1 : 1), -0.05, 0.05, 0xa88a74, { bevel: 0.02, back: true }); }); crown(yd, x < 32 ? 13.6 : 50.4, y < 24 ? 1.3 : 46.7, 0, (f) => { heap(f, 0, -0.1, 0, 1.5, 0.7, 0.8, i + 3, 0, 0x6c594d); for (let q = 0; q < 8; q++) f.lump(HEWN, (hash(q, i, 9) - 0.5) * 2.3, 0.1 + hash(q, i, 8) * 0.25, (hash(q, i, 7) - 0.5) * 1.1, 0.26, 0.2, 0.24, q + i * 9, 0x7a6558); flame(f, 0.2, 0.46, 0, 0.34, 1.0, i + 4); }); }); yield 'trang trí';
    // Dây cờ hội nhỏ bắc ngang sân trên cao
    for (const [a, b, seed] of [[12.4, 11, 4], [36, 37.4, 6]]) { const f = yd.big(a), P: V3 = [yd.wx(-0.3), 6.7, yd.wz(a)], Q: V3 = [yd.wx(64.3), 6.9, yd.wz(b)]; wire(f, P, Q, 1.0, 0.016, 0x3c2e24); for (const p of [P, Q]) f.pipe(WOOD, [[p[0], 1, p[2]], [p[0], p[1] + 0.3, p[2]]], 0.09, 6, 0x7a5e4a); for (let i = 1; i < 18; i++) { const t = i / 18, u = (Math.floor(t * 4) + 0) / 4, e = u + 0.25, H = (v: number) => P[1] + (Q[1] - P[1]) * v - 4 * v * (1 - v), h = H(u) + ((H(e) - H(u)) * (t - u)) / 0.25; festival(f, P[0] + (Q[0] - P[0]) * t - 0.25, h - 0.02, P[2] + (Q[2] - P[2]) * t, 0.55, 1, i + seed); } } yield 'trang trí';
    yield* outfit(yd, { lamps: [9.5, 19.8, 28.2, 38.5], lamp, own: [flagWare, saddles, plateHorse, bales], low, grass: 0.5, grand: WALLSIDE[10] && { at: yd.D / 2, ...WALLSIDE[10] } }); return [];
  },
};
