import * as THREE from 'three';
import { hash, noise, type V3 } from '../../saPa/kit';
import type { Forge } from '../forge';
import { floored, scatterPools } from '../ground';
import { LINK, type Piece } from '../layout';
import { CRETE, GRIT, IRON, LUMP, WOOD } from '../parts';
import { heap, outfit } from '../props';
import { courses, sunDisc } from '../relics';
import { ringOf } from '../structures';
import { smooth } from '../textures';
import type { Yard } from '../yard';
import { bolt, both, coping, dimmer, gloom, HALF, item, pole, rail, railSpan, sides, stain, stand, track } from './khe0';
import { RAY } from './ray13';
import type { Own } from './types';

export { RAY } from './ray13';

/** Sân 13 Đường Ray Mặt Trời: sa thạch chạm nổi mặt trời, đồng cũ, gỗ chống lò; một vòng ray kín chạy quanh sân, ray cũ dùng lại làm gờ tường và tia mặt trời trên cổng. */
const SAND = 0xd2b78e, DUSK = 0xab9068, PALE = 0xdfcba6, BRASS = 0xbd9a5e, OLD = 0x9a7c4c, LOG = 0x92755a, GOLD = 0xffe3a4, TAU = 6.28319, UV = [0, 0];
type Skin = typeof CRETE | 'bronze' | 'glow';

/** Vành xoay quanh trục +z từ góc a0 tới a1 (0 là hướng lên, tăng theo chiều kim đồng hồ): `prof` gồm [bán kính, độ nhô], xếp từ ngoài vào trong. */
function turn(f: Forge, l: Skin, x: number, y: number, z: number, prof: [number, number][], n: number, a0: number, a1: number, hex: number) {
  const P = (t: number, [r, o]: [number, number]): V3 => [x + Math.sin(t) * r, y + Math.cos(t) * r, z + o], U = (p: V3) => (l === 'glow' ? [0.875, 0.94] : [p[0] - x, p[1] - y]);
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < prof.length; j++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, o = prof[j], q = prof[j + 1], A = P(a, o), B = P(b, o), C = P(b, q), D = P(a, q); if (q[0] < 0.001) f.tri(l, C, B, A, U(C), U(B), U(A), hex, [1.1, 1, 1]); else f.quad(l, C, B, A, D, [U(C), U(B), U(A), U(D)], hex, [1, 0.96, 0.96, 1]); }
}
/** Mặt trời chạm nổi trên mặt +z: tia có sống giữa, hai vành, lòng vồng. `half`: chỉ nửa trên (mặt trời mọc). */
function carve(f: Forge, l: Skin, x: number, y: number, z: number, R: number, d: number, rays: number, hex: number, half = false) {
  const a0 = half ? -HALF : 0, a1 = half ? HALF : TAU, step = (a1 - a0) / rays, P = (t: number, r: number, o: number): V3 => [x + Math.sin(t) * r, y + Math.cos(t) * r, z + o], U = (p: V3) => [p[0] - x, p[1] - y];
  for (let i = 0; i < rays; i++) {
    const a = a0 + (i + 0.5) * step, w = step * 0.46, r1 = R * (i % 2 ? 0.8 : 1), m = R * 0.52 + (r1 - R * 0.52) * 0.3, c = P(a, R * 0.5, d), k = P(a, m, d), t = P(a, r1, d * 0.2), L0 = P(a - w * 0.62, R * 0.5, 0), L1 = P(a - w * 0.86, m, 0), R0 = P(a + w * 0.62, R * 0.5, 0), R1 = P(a + w * 0.86, m, 0);
    f.quad(l, L0, c, k, L1, [U(L0), U(c), U(k), U(L1)], hex, [0.82, 1.12, 1.12, 0.82]); f.tri(l, L1, k, t, U(L1), U(k), U(t), hex, [0.82, 1.12, 1]); f.quad(l, c, R0, R1, k, [U(c), U(R0), U(R1), U(k)], hex, [1.12, 0.74, 0.74, 1.12]); f.tri(l, k, R1, t, U(k), U(R1), U(t), hex, [1.12, 0.74, 1]);
  }
  if (R < 0.3) turn(f, l, x, y, z, [[R * 0.52, 0], [R * 0.45, d * 1.05], [R * 0.36, d * 0.4], [0, d * 1.25]], 10, a0, a1, hex);
  else turn(f, l, x, y, z, [[R * 0.52, 0], [R * 0.49, d * 1.05], [R * 0.42, d * 1.05], [R * 0.4, d * 0.35], [R * 0.34, d * 0.35], [R * 0.3, d * 0.95], [0, d * 1.25]], Math.max(8, Math.round((half ? 12 : 24) * Math.min(1, 0.5 + R))), a0, a1, hex);
}

/** Tường sa thạch: bệ, hàng đá đẽo, xen một ô chạm mặt trời với một ô bắt hai thanh ray cũ làm gờ chắn, trụ ngăn, nẹp đồng, mũ đá mòn. */
function wall(f: Forge, s: Forge, L: number, H: number, T: number, q: number) {
  const tall = H > 1.8, n = Math.max(1, Math.round(L / (tall ? 3.4 : 3.7))), w = L / n, C = H - 0.17; gloom(f, 0, 0, -T, L, H - 0.05, -0.1);
  f.box(CRETE, 0, 0, -T, L, 0.2, 0.05, DUSK, { skip: 'nb', ao: 0.5 }); f.at(0, 0, -0.045, 0, () => courses(f, 0, L, 0.2, C - 0.05, tall ? 5 : 3, 0.95, q + 3, SAND, { deep: 0.07, ao: 0.72 })); f.box('bronze', 0, C - 0.05, -0.1, L, C, 0.03, OLD, { skip: 'new' });
  for (let i = 0; i < n; i++) {
    const a = i * w, c = a + w / 2, h = hash(i, q, 1), g = Math.min(w / 2 - 0.42, 1.15);
    if ((i + Math.round(q)) % 2 === 0) {   // ô chạm mặt trời
      f.block(CRETE, c - g, 0.2, -0.08, c + g, C - 0.05, 0.03, 0.025, PALE, { ao: 0.8, rough: 0.012, seed: q + i }); if (tall) { carve(f, CRETE, c, 1.0, 0.03, 0.72, 0.05, 20, PALE); for (const m of [-1, 1]) carve(f, CRETE, c + m * (g - 0.2), 0.42, 0.03, 0.17, 0.04, 8, PALE); } else { carve(f, CRETE, c, 0.31, 0.03, 0.72, 0.05, 13, PALE, true); f.box(CRETE, c - g + 0.08, 0.24, 0.02, c + g - 0.08, 0.305, 0.07, PALE, { skip: 'n' }); }
      if (h < 0.5) stain(f, 'crack', c + (h - 0.25) * 2, C * 0.55, 0.034, 0.9, C * 0.8, 0.7);
    } else for (const y of tall ? [0.62, 1.2] : [0.66]) {   // ô ray cũ
      rail(f, [a + 0.36, y, -0.045], [a + w - 0.36, y, -0.045], [0, 0, 1], 0x8c6e50); for (const u of [0.24, 0.76]) { const x = a + w * u; f.box(IRON, x - 0.05, y - 0.14, -0.06, x + 0.05, y + 0.14, -0.012, 0x6a564a, { skip: 'n' }); bolt(s, x, y + 0.11, -0.008, 0.018); bolt(s, x, y - 0.11, -0.008, 0.018); } stain(f, 'rust', c + (h - 0.5), y - 0.28, -0.034, 0.8, 0.44, 0.6);
    }
    if (h > 0.45) stain(f, 'water', a + w * (0.15 + h * 0.7), C - 0.3, 0.036, 0.7, 0.55, 0.5);
  }
  coping(f, CRETE, L, C, H, -T - 0.03, 0.07, q, PALE, 1.25, 0.03);
  for (let i = 0; i <= n; i++) { const x = Math.min(L - 0.26, Math.max(0.26, i * w)); f.block(CRETE, x - 0.26, 0, -T - 0.02, x + 0.26, H + 0.1, 0.085, 0.035, SAND, { ao: 0.6, rough: 0.02, seed: q + i * 5 }); f.box(CRETE, x - 0.16, 0.42, 0.07, x + 0.16, 0.47, 0.098, DUSK, { skip: 'n' }); for (const [y, r] of tall ? [[0.95, 0.15], [1.5, 0.15]] : [[0.84, 0.15]]) carve(s, 'bronze', x, y, 0.085, r, 0.011, 8, BRASS); f.lathe(CRETE, x, H + 0.1, -T / 2, [[0.24, 0], [0.16, 0.07], [0, 0.1]], 4, PALE); }
}

/** Bệ đá mặt trời: khối sa thạch chạm nổi, trụ góc, diềm đồng, mái đua răng cưa, trên đỉnh nửa mặt trời đồng. */
function shrine(yd: Yard, p: Piece) {
  stand(yd, p, 0, (f, s, X, Z, H) => {
    const sd = p.x + p.y; gloom(f, -X + 0.12, 0, -Z + 0.12, X - 0.12, H - 0.06, Z - 0.12); f.block(CRETE, -X - 0.06, 0, -Z - 0.06, X + 0.06, 0.34, Z + 0.06, 0.05, DUSK, { ao: 0.5, rough: 0.03, seed: sd });
    sides(f, s, X, Z, (h, i) => {
      const e = 0.44; courses(f, -h + e, h - e, 0.34, 0.98, 2, 0.72, sd * 3 + i * 7, SAND, { deep: 0.07, ao: 0.8 }); f.box(CRETE, -h + e, 0.98, -0.1, h - e, 1.08, 0.02, PALE, { skip: 'new' });
      f.quad(CRETE, [-h + e, 1.08, -0.07], [h - e, 1.08, -0.07], [h - e, 2.72, -0.07], [-h + e, 2.72, -0.07], [[-h, 1.08], [h, 1.08], [h, 2.72], [-h, 2.72]], SAND, [0.8, 0.8, 0.72, 0.72]);
      if (h > 2) { carve(f, CRETE, 0, 1.9, -0.07, 0.8, 0.09, 24, PALE); both((m) => { carve(f, CRETE, m * 1.42, 1.9, -0.07, 0.5, 0.075, 16, SAND); for (const y of [1.25, 2.55]) carve(f, CRETE, m * 0.82, y, -0.07, 0.17, 0.05, 8, SAND); }); carve(s, 'bronze', 0, 1.9, 0.025, 0.26, 0.03, 12, BRASS); }
      else { carve(f, CRETE, 0, 1.92, -0.07, h - e - 0.02, 0.08, 16, PALE); carve(s, 'bronze', 0, 1.92, 0.015, 0.17, 0.025, 10, BRASS); }
      stain(f, 'water', h * 0.3, 2.25, -0.012, 0.8, 0.9, 0.55); if (i % 2 === 0) stain(f, 'crack', -h * 0.55, 1.7, 0.004, 1.0, 1.7, 0.7); stain(f, 'fade', 0, 0.42, 0.012, h * 1.7, 0.5, 0.6);
      f.box(CRETE, -h, 2.72, -0.12, h, 2.84, 0.03, DUSK, { skip: 'new' }); f.quad(CRETE, [-h, 2.84, -0.05], [h, 2.84, -0.05], [h, 2.98, -0.05], [-h, 2.98, -0.05], [[-h, 0], [h, 0], [h, 0.14], [-h, 0.14]], DUSK, [0.8, 0.8, 0.5, 0.5]); const k = Math.round(h * 5); for (let j = 0; j < k; j++) { const x = -h + ((j + 0.5) * h * 2) / k; f.box(CRETE, x - 0.055, 2.84, -0.02, x + 0.055, 2.96, 0.075, PALE, { skip: 'nt' }); }
      f.box('bronze', -h + 0.02, 3.14, -0.1, h - 0.02, 3.34, -0.02, OLD, { skip: 'new' }); const m = Math.round(h * 4); for (let j = 0; j < m; j++) { const c = -h + 0.02 + ((j + 0.5) * (h * 2 - 0.04)) / m, b = ((h - 0.02) / m) * 0.86; s.tri('bronze', [c, 3.16, 0.005], [c + b, 3.16, -0.018], [c, 3.31, -0.018], UV, [1, 0], [0, 1], BRASS, [1.2, 0.95, 1]); s.tri('bronze', [c - b, 3.16, -0.018], [c, 3.16, 0.005], [c, 3.31, -0.018], UV, [1, 0], [0, 1], BRASS, [0.95, 1.2, 1]); }
    });
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const [y0, y1, c] of [[0.34, 0.98, SAND], [0.98, 1.86, PALE], [1.86, 2.72, SAND]]) f.block(CRETE, a > 0 ? X - 0.45 : -X, y0 + 0.006, b > 0 ? Z - 0.45 : -Z, a > 0 ? X : -X + 0.45, y1 - 0.006, b > 0 ? Z : -Z + 0.45, 0.03, dimmer(c, 0.92 + hash(a, b, y0 + sd) * 0.16), { rough: 0.025, seed: sd + a * 3 + b + y0 });
    f.box(CRETE, -X - 0.07, 2.955, -Z - 0.07, X + 0.07, 3.0, Z + 0.07, DUSK, { skip: 't' }); f.block(CRETE, -X - 0.09, 2.965, -Z - 0.09, X + 0.09, 3.14, Z + 0.09, 0.04, PALE, { rough: 0.02, seed: sd + 9 }); f.block(CRETE, -X, 3.32, -Z, X, H, Z, 0.05, SAND, { rough: 0.03, seed: sd + 11 });
    for (let i = 0; i < 2; i++) f.block(CRETE, -1.3 + i * 0.4, H - 0.02 + i * 0.16, -0.55 + i * 0.16, 1.3 - i * 0.4, H + 0.16 + i * 0.16, 0.55 - i * 0.16, 0.03, i ? PALE : SAND, { seed: i + sd }); for (const o of [0, Math.PI]) f.at(0, H + 0.28, 0, o, () => carve(f, 'bronze', 0, 0, 0.05, 0.78, 0.09, 11, BRASS, true)); f.box('bronze', -0.8, H + 0.26, -0.06, 0.8, H + 0.32, 0.06, OLD);
  });
}
/** Kho quặng gỗ chống lò: cột gỗ tròn, ván nẹp hở khe, đai sắt, bệ sa thạch, máng rót chìa về phía ray, đầy đá vàng. */
function bin(yd: Yard, p: Piece) {
  const out = p.x < yd.W / 2 ? 3 : 1;
  stand(yd, p, 0, (f, s, X, Z, H) => {
    const sd = p.x * 3 + p.y; gloom(f, -X + 0.14, 0, -Z + 0.14, X - 0.14, H - 0.1, Z - 0.14); f.block(CRETE, -X - 0.03, 0, -Z - 0.03, X + 0.03, 0.16, Z + 0.03, 0.04, DUSK, { ao: 0.5, rough: 0.03, seed: sd });
    sides(f, s, X, Z, (h, i) => {
      courses(f, -h + 0.02, h - 0.02, 0.16, 0.72, 2, 0.62, sd + i * 7, SAND, { deep: 0.08, ao: 0.75 }); f.quad(LUMP, [-h + 0.1, 0.72, -0.16], [h - 0.1, 0.72, -0.16], [h - 0.1, H - 0.1, -0.16], [-h + 0.1, H - 0.1, -0.16], [UV, UV, UV, UV], 0x3a3025);
      const n = 11, y0 = 0.74, dy = (H - 0.14 - y0) / n;
      for (let j = 0; j < n; j++) {
        const a = y0 + j * dy, k = hash(j, i, sd), t = (hash(j, i, sd + 1) - 0.5) * 0.03, cut = h > 1.5 ? (j % 2 ? 0.35 : -0.5) + t * 8 : 0;
        if (i === out && j > 5 && j < 9) { for (const m of [-1, 1]) f.box(WOOD, m > 0 ? 0.5 : -h + 0.12, a + 0.012, -0.1, m > 0 ? h - 0.12 : -0.5, a + dy - 0.012, -0.05 + t, dimmer(0xa48a6c, 0.8 + k * 0.4), { rot: true, skip: 'n' }); continue; }
        for (const [u, v] of h > 1.5 ? [[-h + 0.12, cut - 0.008], [cut + 0.008, h - 0.12]] : [[-h + 0.12, h - 0.12]]) f.box(WOOD, u, a + 0.012, -0.1, v, a + dy - 0.012 - (k > 0.85 ? 0.03 : 0), -0.05 + t, dimmer(0xa48a6c, 0.8 + hash(j, i, u + sd) * 0.4), { rot: true, skip: 'n' });
      }
      for (const y of [1.18, 2.62]) { f.box(IRON, -h - 0.02, y, -0.05, h + 0.02, y + 0.09, 0.07, 0x7a6252, { skip: 'n' }); for (let j = 0; j < Math.round(h * 4); j++) bolt(s, -h + 0.25 + (j * (h * 2 - 0.5)) / (Math.round(h * 4) - 1), y + 0.045, 0.074, 0.018); }
      if (h > 1.5) { for (const x of [-0.68, 0.68]) pole(f, [x, 0.62, -0.05], [x, H + 0.04, -0.05], 0.105, dimmer(LOG, 0.95 + hash(x, i) * 0.1)); sunDisc(s, 0, 1.92, 0.0, 0.44, 16, BRASS, 0.5); stain(f, 'claw', 1.3, 1.7, -0.02, 0.8, 0.9, 0.7); }
      else if (i === out) {   // máng rót
        f.box(IRON, -0.5, 2.06, -0.08, 0.5, 2.14, 0.04, 0x6a564a, { skip: 'n' }); f.box(IRON, -0.5, 2.88, -0.1, 0.5, 2.97, 0.05, 0x6a564a, { skip: 'n' });
        for (const m of [-1, 1]) { f.box(IRON, m * 0.5 - 0.045, 2.06, -0.1, m * 0.5 + 0.045, 2.94, 0.05, 0x6a564a, { skip: 'n' }); const Q: V3[] = [[m * 0.45, 2.34, 0.6], [m * 0.45, 2.62, 0.02], [m * 0.45, 2.92, 0.02], [m * 0.45, 2.6, 0.6]], u = [[0, 0], [0.6, 0], [0.6, 0.3], [0, 0.3]]; f.quad(IRON, Q[0], Q[1], Q[2], Q[3], u, 0x7a6252); f.quad(IRON, Q[1], Q[0], Q[3], Q[2], u, 0x7a6252); }
        f.quad(IRON, [-0.45, 2.34, 0.6], [0.45, 2.34, 0.6], [0.45, 2.62, 0.0], [-0.45, 2.62, 0.0], [[0, 0], [0.9, 0], [0.9, 0.6], [0, 0.6]], 0x8a7060); f.quad(IRON, [0.45, 2.33, 0.6], [-0.45, 2.33, 0.6], [-0.45, 2.61, 0.0], [0.45, 2.61, 0.0], [[0, 0], [0.9, 0], [0.9, 0.6], [0, 0.6]], 0x5a4a40, [0.6, 0.6, 0.6, 0.6]);
        for (let j = 0; j < 7; j++) s.lump(LUMP, (hash(j, sd) - 0.5) * 0.7, 2.5 + hash(j, sd, 1) * 0.12, 0.05 + hash(j, sd, 2) * 0.3, 0.09, 0.07, 0.09, sd + j, j % 3 ? 0xb39560 : 0xcbb078); f.strut(IRON, [0.62, 2.2, 0.03], [0.62, 3.1, 0.1], 0.05, 0.04, 0x5a4a40, true); stain(f, 'smear', 0, 1.6, 0.0, 0.9, 1.0, 0.7);
      } else { for (const m of [-1, 1]) f.box(IRON, m * 0.24 - 0.02, 0.5, 0.0, m * 0.24 + 0.02, H - 0.1, 0.075, 0x6a564a, { skip: 'n' }); for (let j = 0; j < 9; j++) f.box(IRON, -0.24, 0.62 + j * 0.31, 0.045, 0.24, 0.65 + j * 0.31, 0.075, 0x86705f); }
      pole(f, [-h - 0.1, H - 0.06, -0.07], [h + 0.1, H - 0.06, -0.07], 0.1, dimmer(LOG, 1.05));
    });
    for (const a of [-1, 1]) for (const b of [-1, 1]) pole(f, [a * (X - 0.09), 0.1, b * (Z - 0.09)], [a * (X - 0.09), H + 0.16, b * (Z - 0.09)], 0.13, dimmer(LOG, 0.9 + hash(a, b, sd) * 0.2));
    f.quad(LUMP, [-X + 0.1, H - 0.16, Z - 0.1], [X - 0.1, H - 0.16, Z - 0.1], [X - 0.1, H - 0.16, -Z + 0.1], [-X + 0.1, H - 0.16, -Z + 0.1], [UV, UV, UV, UV], 0x6d5a3c); for (let i = 0; i < 3; i++) heap(f, -1.1 + i * 1.1, H - 0.2, (hash(i, sd) - 0.5) * 0.3, 0.8, 0.5 + hash(i, sd, 1) * 0.2, 0.7, sd + i, 0, 0xb39560); for (let i = 0; i < 18; i++) s.lump(LUMP, (hash(i, sd, 2) - 0.5) * (X * 2 - 0.5), H - 0.06 + hash(i, sd, 3) * 0.16, (hash(i, sd, 4) - 0.5) * (Z * 2 - 0.5), 0.13, 0.1, 0.12, sd + i * 3, [0xc4a56c, 0x9b8050, 0xd8c08c][i % 3]);
  });
}

/** Cổng: trụ sa thạch bậc, cột gỗ chống lò đỡ xà gỗ tròn, đà đá chạm hàng mặt trời, nẹp đồng. */
function gate(f: Forge) {
  const A = LINK.half + 0.02;
  both((m) => {
    for (let i = 0; i < 4; i++) { const x0 = A + 0.36, x1 = A + 1.36 - i * 0.05, y = i * 1.36; f.block(CRETE, m > 0 ? x0 : -x1, y + 0.005, -0.5 + i * 0.03, m > 0 ? x1 : -x0, y + 1.35, 0.52 - i * 0.03, 0.05, [SAND, PALE, SAND, DUSK][i], { ao: i ? 1 : 0.55, rough: 0.03, seed: i + m * 3 + 5 }); const c = (m * (x0 + x1)) / 2; carve(f, i % 2 ? 'bronze' : CRETE, c, y + 0.7, 0.522 - i * 0.03, 0.4, 0.05, 14, i % 2 ? BRASS : PALE); }
    f.lathe(CRETE, m * (A + 0.84), 5.42, 0, [[0.74, 0], [0.74, 0.12], [0.5, 0.2], [0.42, 0.7], [0, 1.15]], 4, PALE); f.lathe('bronze', m * (A + 0.84), 6.22, 0, [[0.27, 0], [0.24, 0.05], [0, 0.42]], 4, BRASS);
    pole(f, [m * (A + 0.2), 0, 0.12], [m * (A + 0.17), 4.2, 0.12], 0.17, LOG, 10); pole(f, [m * (A + 0.2), 0, -0.3], [m * (A + 0.17), 4.2, -0.3], 0.15, dimmer(LOG, 0.9), 10); f.block(CRETE, m > 0 ? A + 0.01 : -A - 0.38, 0, -0.5, m > 0 ? A + 0.38 : -A - 0.01, 0.18, 0.34, 0.03, DUSK); for (const y of [1.4, 3.1]) f.box(IRON, m * (A + 0.18) - 0.19, y, -0.34, m * (A + 0.18) + 0.19, y + 0.08, 0.3, 0x6a564a);
    stain(f, 'water', m * (A + 0.85), 3.4, 0.47, 0.9, 1.5, 0.5);
  });
  for (const [z, r] of [[0.14, 0.2], [-0.3, 0.17]]) pole(f, [-A - 0.62, 4.38, z], [A + 0.62, 4.38, z], r, dimmer(LOG, 1.08), 10); for (let i = 0; i < 9; i++) { const x = -A + 0.3 + (i * (A * 2 - 0.6)) / 8; f.box(IRON, x - 0.04, 4.14, 0.1, x + 0.04, 4.6, 0.355, 0x5c4c42, { skip: 'n' }); }
  for (let i = 0; i < 7; i++) { const x = -A - 0.3 + (i * (A * 2 + 0.6)) / 7, w = (A * 2 + 0.6) / 7; f.block(CRETE, x + 0.006, 4.56, -0.4, x + w - 0.006, 5.42, 0.36, 0.05, i % 2 ? PALE : SAND, { rough: 0.025, seed: i }); }
  f.box(CRETE, -A - 0.28, 4.55, -0.38, A + 0.28, 4.6, 0.34, DUSK, { skip: 't' }); f.box('bronze', -A - 0.34, 5.42, -0.46, A + 0.34, 5.54, 0.44, OLD); for (let i = 0; i < 8; i++) { const x = -A + 0.2 + (i * (A * 2 - 0.4)) / 7; for (const o of [1, -1]) f.at(x, 5.54, o * 0.3, o > 0 ? 0 : Math.PI, () => carve(f, CRETE, 0, 0, 0, 0.46, 0.07, 7, PALE, true)); } f.block(CRETE, -A - 0.1, 5.54, -0.3, A + 0.1, 5.98, 0.3, 0.04, SAND, { rough: 0.03, seed: 4 });
}
/** Trên khe sau cổng: tường đá bậc đỡ nửa mặt trời đồng, tia là những thanh ray cũ xoè ra. */
function sunrise(yd: Yard) {
  const f = yd.base(yd.D); f.at(0, 5, yd.wz(yd.D) - 1.4, 0, () => {
    for (let i = 0; i < 4; i++) { const w = 4.8 - i * 0.6; for (let j = 0; j < 5 - i % 2; j++) { const u = (w * 2) / (5 - i % 2); f.block(CRETE, -w + j * u + 0.008, i * 0.95 - 0.1, -0.5 + i * 0.08, -w + (j + 1) * u - 0.008, i * 0.95 + 0.85, 0.42 - i * 0.08, 0.06, [SAND, PALE, DUSK][(i + j) % 3], { rough: 0.04, seed: i * 9 + j }); } }
    const Y = 3.7, n = 15; for (let i = 0; i < n; i++) { const a = -1.42 + (i * 2.84) / (n - 1), r1 = (i % 2 ? 3.0 : 4.0) * (1 - Math.abs(a) * 0.09), S = Math.sin(a), C = Math.cos(a); rail(f, [S * 1.7, Y + C * 1.7, -0.06], [S * r1, Y + C * r1, -0.06], [0, 0, 1], i % 2 ? 0x8c6e50 : 0x9c7d58, 2.1); f.lathe('bronze', S * r1, Y + C * r1 - 0.09, 0.06, [[0.0, 0], [0.12, 0.05], [0.12, 0.13], [0, 0.18]], 6, BRASS); }
    turn(f, 'bronze', 0, Y, 0, [[1.95, -0.12], [1.95, 0.2], [1.78, 0.24], [1.74, 0.12], [1.2, 0.12]], 26, -HALF, HALF, OLD); carve(f, 'bronze', 0, Y, 0.13, 1.72, 0.2, 13, BRASS, true); turn(f, 'glow', 0, Y, 0.3, [[0.5, 0], [0.34, 0.16], [0, 0.2]], 14, -HALF, HALF, GOLD); f.box('bronze', -2.05, Y - 0.12, -0.14, 2.05, Y, 0.3, OLD); f.shade(() => f.box(CRETE, -3.6, 0, -0.3, 3.6, 3.7, 0.2, 0));
  });
}

/** Cột đèn: tháp sa thạch vuốt nhọn, đai đồng, chụp đèn ống kính với vành phản quang nửa mặt trời quay vào sân. */
function lamp(f: Forge, s: Forge, q: number) {
  f.block(CRETE, -0.27, 1.18, -0.22, 0.27, 1.5, 0.2, 0.04, DUSK, { rough: 0.02, seed: q }); f.lathe(CRETE, 0, 1.5, 0, [[0.28, 0], [0.2, 2.0], [0.23, 2.04], [0.23, 2.14], [0.12, 2.2]], 4, SAND, 1, 0.72); for (const [y, r] of [[1.9, 0.272], [2.9, 0.235]]) f.lathe('bronze', 0, y, 0, [[r, 0], [r, 0.08]], 4, OLD, 1, 0.74);
  f.lathe('bronze', 0, 3.68, 0, [[0.1, 0], [0.15, 0.05], [0.13, 0.08]], 10, BRASS); f.lathe('glow', 0, 3.76, 0, [[0.1, 0], [0.115, 0.16], [0.08, 0.32]], 10, GOLD); f.lathe('bronze', 0, 4.06, 0, [[0.15, 0], [0.13, 0.05], [0.05, 0.14], [0.03, 0.24], [0, 0.26]], 10, BRASS); for (let i = 0; i < 4; i++) { const a = i * HALF + 0.785; s.pipe('bronze', [[Math.sin(a) * 0.125, 3.72, Math.cos(a) * 0.125], [Math.sin(a) * 0.135, 4.08, Math.cos(a) * 0.135]], 0.011, 4, OLD); }
  for (const o of [0, Math.PI]) f.at(0, 3.86, -0.13, o, () => { for (let i = 0; i < 11; i++) { const a = -1.5 + i * 0.3, w = 0.13, r = i % 2 ? 0.44 : 0.58, P = (t: number, b: number, z: number): V3 => [Math.sin(t) * b, Math.cos(t) * b, z]; f.tri('bronze', P(a, 0.2, 0.035), P(a, r, 0.008), P(a - w, 0.22, 0.008), UV, [0, 1], [1, 0], BRASS, [1.2, 1, 0.8]); f.tri('bronze', P(a, 0.2, 0.035), P(a + w, 0.22, 0.008), P(a, r, 0.008), UV, [1, 0], [0, 1], BRASS, [1.2, 0.8, 1]); } });
}

// ───── Đồ dọc vách ─────
/** Chồng gỗ chống lò, đầu cây quay ra sân thấy vòng năm. */
const logs = item(1.35, (f, _, q) => { let n = 0; for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++, n++) { const R = 0.15 + hash(n, q) * 0.035, x = (i - (5 - r) / 2) * 0.37, y = 1.36 + r * 0.31; pole(f, [x + (hash(n, q, 1) - 0.5) * 0.06, y, -1.4], [x, y, -0.12 - hash(n, q, 2) * 0.16], R, dimmer(LOG, 0.8 + hash(n, q, 3) * 0.4), 8); } for (const m of [-1, 1]) f.strut(WOOD, [m * 1.2, 1.15, -0.3], [m * 1.24, 2.3, -0.36], 0.1, 0.1, 0x7d6550, true); });
/** Khung chống lò dựng mẫu: hai chân choãi, xà tròn, ván chèn, treo đèn đồng. */
const setting = item(1.35, (f, s, q) => {
  both((m) => { pole(f, [m * 1.12, 1.1, -0.4], [m * 0.84, 3.35, -0.4], 0.14, LOG, 9); f.block(CRETE, m * 1.12 - 0.22, 1.08, -0.62, m * 1.12 + 0.22, 1.28, -0.18, 0.04, SAND, { seed: q }); f.strut(WOOD, [m * 0.92, 2.75, -0.4], [m * 0.42, 3.36, -0.4], 0.1, 0.09, 0x9a7f62, true); }); pole(f, [-1.2, 3.48, -0.4], [1.2, 3.48, -0.4], 0.16, dimmer(LOG, 1.08), 9);
  for (let i = 0; i < 6; i++) f.box(WOOD, -1.0 + i * 0.34, 1.2, -0.66 - (i % 2) * 0.03, -0.69 + i * 0.34, 3.3 + hash(i, q) * 0.25, -0.6 - (i % 2) * 0.03, dimmer(0xa48a6c, 0.75 + hash(i, q, 1) * 0.4)); f.pipe(IRON, [[0, 3.34, -0.36], [0, 2.95, -0.3]], 0.012, 4, 0x3a3432); f.lathe('bronze', 0, 2.6, -0.3, [[0.1, 0], [0.12, 0.04], [0.09, 0.06]], 8, BRASS); f.lathe('glow', 0, 2.66, -0.3, [[0.07, 0], [0.09, 0.08], [0.06, 0.18]], 8, GOLD); f.lathe('bronze', 0, 2.84, -0.3, [[0.12, 0], [0.05, 0.09], [0, 0.12]], 8, BRASS); carve(s, 'bronze', 0, 3.48, -0.235, 0.17, 0.02, 10, BRASS);
});
/** Chắn cuối ray: hai thanh ray dựng đứng, thanh chống, dầm gỗ bịt đồng, đĩa mặt trời làm bia. */
const bumper = item(1.45, (f, s, q) => {
  heap(f, 0, 1.12, -1.15, 1.3, 0.55, 0.5, q, 6, 0xa88c62); both((m) => { const x = m * 0.62; for (const [a, b, up] of [[[x, 1.2, -0.25], [x, 2.75, -0.42], [0, 0.11, 1]], [[x, 1.2, -1.25], [x, 2.3, -0.5], [0, 0.75, 1]]] as [V3, V3, V3][]) { const l = Math.hypot(...up); rail(f, a, b, up.map((v) => v / l) as V3, 0x8c6e50, 1.15); } f.box(WOOD, m > 0 ? 0.02 : -1.32, 1.16, -0.52, m > 0 ? 1.32 : -0.02, 1.32, -0.22, 0x84694f, { rot: true }); });
  f.block(WOOD, -1.3, 2.02, -0.3, 1.3, 2.4, -0.04, 0.03, 0xa08464, { rough: 0.012, seed: q }); for (const x of [-1.16, 0, 1.16]) { f.box('bronze', x - 0.1, 1.99, -0.32, x + 0.1, 2.43, -0.015, OLD); for (const y of [2.1, 2.32]) s.lathe('bronze', x, y - 0.02, 0, [[0.03, 0], [0.03, 0.03], [0, 0.045]], 6, BRASS); }
  for (const o of [0, Math.PI]) f.at(0, 3.12, -0.42, o, () => sunDisc(f, 0, 0, 0.02, 0.46, 16, BRASS, 0.55)); f.strut(IRON, [0, 2.4, -0.42], [0, 2.95, -0.42], 0.07, 0.05, 0x6a564a, true);
});
/** Cần bẻ ghi: bệ tà vẹt, giá gang, tay gạt có quả đối trọng, cột báo hiệu đĩa đồng. */
const lever = item(0.95, (f, _, q) => {
  for (const z of [-0.75, -0.3]) f.box(WOOD, -0.85, 1.14, z - 0.13, 0.85, 1.3, z + 0.13, 0x84694f, { rot: true }); f.block(IRON, -0.24, 1.3, -0.68, 0.24, 1.62, -0.36, 0.03, 0x6d5c50); both((m) => f.strut(IRON, [m * 0.13, 1.6, -0.52], [m * 0.13, 1.95, -0.52], 0.05, 0.3, 0x5d4d43, true)); f.drum(IRON, [-0.18, 1.82, -0.52], [0.18, 1.82, -0.52], 0.07, 10, 0x9b8a7c);
  const t = q % 2 ? 1 : -1; f.strut(IRON, [0, 1.82, -0.52], [t * 0.78, 2.62, -0.46], 0.06, 0.05, 0x7a6858, true); f.drum(IRON, [t * 0.46, 2.29, -0.6], [t * 0.46, 2.29, -0.36], 0.2, 14, 0x57504c); f.pipe(WOOD, [[t * 0.78, 2.62, -0.46], [t * 0.96, 2.81, -0.45]], 0.035, 7, 0xb08a5c); f.pipe(IRON, [[-t * 0.62, 1.28, -0.5], [-t * 0.62, 3.3, -0.5]], 0.035, 7, 0x6a5a4e); for (const o of [0, Math.PI]) f.at(-t * 0.62, 3.1, -0.5, o + 0.2, () => sunDisc(f, 0, 0, 0.02, 0.34, 12, BRASS, 0.6)); rail(f, [-0.85, 1.3, -0.2], [0.85, 1.3, -0.16], [0, 1, 0], 0x8c6e50);
});
/** Bia sa thạch chạm mặt trời, một góc vỡ, dựng nghiêng giữa đá vụn. */
const tablet = item(1.1, (f, s, q) => { const a = (hash(q, 1) - 0.5) * 0.3; f.at(0, 1.1, -0.6, a, () => s.at(0, 1.1, -0.6, a, () => { f.block(CRETE, -0.95, 0, -0.35, 0.95, 0.28, 0.35, 0.05, DUSK, { rough: 0.04, seed: q }); f.block(CRETE, -0.78, 0.26, -0.15, 0.78, 1.5, 0.13, 0.04, SAND, { rough: 0.03, seed: q + 1 }); f.block(CRETE, -0.78, 1.51, -0.15, 0.36, 2.3, 0.13, 0.05, PALE, { rough: 0.05, seed: q + 2 }); carve(f, CRETE, 0, 0.98, 0.13, 0.6, 0.06, 18, PALE); carve(s, 'bronze', 0, 0.98, 0.2, 0.2, 0.025, 10, BRASS); for (let i = 0; i < 3; i++) f.box(CRETE, -0.62, 1.72 + i * 0.16, 0.12, 0.2 - i * 0.07, 1.78 + i * 0.16, 0.15, DUSK, { skip: 'n' }); }, -0.05, 0.03), -0.05, 0.03); s.at(0.75, 1.24, -0.2, 0.6, () => s.block(CRETE, -0.3, 0, -0.14, 0.3, 0.3, 0.14, 0.05, PALE, { rough: 0.06, seed: q + 5 })); });
/** Bục dỡ hàng: kè sa thạch, mặt ván, cần trục tay móc xích, thùng gỗ và thỏi đồng. */
const dock = { half: 2.7, draw: (f: Forge, q: number) => {
  courses(f, -2.6, 2.6, 1.25, 1.95, 2, 0.8, q, SAND, { deep: 0.06 }); f.box(CRETE, -2.6, 1.2, -1.76, 2.6, 1.95, -0.13, DUSK, { skip: 'b' }); for (let i = 0; i < 13; i++) f.box(WOOD, -2.7 + i * 0.415, 1.95, -1.8, -2.3 + i * 0.415, 2.03, 0.04, dimmer(0xa48a6c, 0.75 + hash(i, q) * 0.4)); rail(f, [-2.7, 1.87, 0.0], [2.7, 1.87, 0.0], [0, 0, 1], 0x8c6e50, 0.9);
  pole(f, [-1.9, 1.9, -0.9], [-1.9, 4.7, -0.9], 0.13, LOG, 9); f.strut(WOOD, [-1.95, 4.45, -0.9], [-0.2, 4.75, -0.35], 0.15, 0.15, 0x9a7f62, true); f.strut(WOOD, [-1.86, 3.3, -0.88], [-0.75, 4.62, -0.52], 0.1, 0.1, 0x84694f, true); f.drum(IRON, [-0.24, 4.62, -0.42], [-0.24, 4.62, -0.28], 0.15, 12, 0x6a564a); f.pipe(IRON, [[-0.24, 4.5, -0.35], [-0.24, 3.2, -0.35]], 0.02, 4, 0x4c423c); f.pipe(IRON, [[-0.24, 3.2, -0.35], [-0.16, 3.08, -0.35], [-0.22, 2.96, -0.35], [-0.32, 3.02, -0.35]], 0.025, 5, 0x5a4c44); f.drum(IRON, [-2.05, 2.75, -0.68], [-1.75, 2.75, -0.68], 0.12, 10, 0x7a6858); f.strut(IRON, [-1.72, 2.75, -0.68], [-1.62, 2.5, -0.5], 0.03, 0.03, 0x5a4c44, true);
  for (const [x, z, w, y, t] of [[0.55, -1.0, 0.85, 2.03, 0.12], [1.6, -0.95, 0.8, 2.03, -0.1], [1.0, -1.02, 0.7, 2.73, 0.3]]) f.at(x, y, z, t, () => { const h = w * 0.82, a = w / 2; f.box(WOOD, -a + 0.03, 0.02, -a + 0.03, a - 0.03, h - 0.02, a - 0.03, 0x9b8162, { rot: true }); for (const e of [-1, 1]) for (const g of [-1, 1]) f.box(WOOD, e * a - 0.05, 0, g * a - 0.05, e * a + 0.05, h, g * a + 0.05, 0x84694f); for (const g of [0, h - 0.09]) f.box(WOOD, -a, g, a - 0.03, a, g + 0.09, a + 0.02, 0x8f7356, { rot: true }); carve(f, 'bronze', 0, h / 2, a - 0.025, 0.22, 0.03, 10, BRASS); });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) f.block('bronze', 1.61 - r * 0.02, 2.03 + r * 0.1, -0.36 + i * 0.13 + r * 0.06, 2.3 + r * 0.02, 2.125 + r * 0.1, -0.25 + i * 0.13 + r * 0.06, 0.02, i % 2 ? BRASS : 0xc9a566); f.shade(() => f.box(CRETE, -2.5, 1.2, -1.6, 2.5, 2.0, -0.1, 0));
} };
/** Đồ thấp dưới chân tường: khúc ray cưa dở, nêm gỗ, đinh ray, mảnh sa thạch. */
const low = (f: Forge, _: Forge, q: number) => {
  if (q % 3) { rail(f, [-0.62, 0, 0.36], [0.55, 0, 0.46 + hash(q, 1) * 0.1], [0, 1, 0], 0x8c6e50); f.box(WOOD, -0.42, 0, 0.6, -0.12, 0.12, 0.78, 0x9b8162, { rot: true, skip: 'b' }); for (let i = 0; i < 5; i++) { const x = 0.1 + hash(i, q) * 0.5, z = 0.62 + hash(i, q, 1) * 0.2, a = hash(i, q, 2) * 3; f.strut(IRON, [x, 0.02, z], [x + Math.sin(a) * 0.15, 0.025, z + Math.cos(a) * 0.15], 0.022, 0.022, 0x7a6252, true); } }
  else for (let i = 0; i < 4; i++) { const w = 0.12 + hash(i, q) * 0.16; f.at(-0.6 + i * 0.4, 0, 0.42 + hash(i, q, 1) * 0.2, hash(i, q, 2) * 3, () => f.block(CRETE, -w, 0, -w * 0.7, w, 0.08 + w * 0.5, w * 0.7, 0.03, i % 2 ? SAND : PALE, { rough: 0.04, seed: q + i })); }
};

// ───── Mặt sân ─────
/** Phiến lát vát mép trên đất (toạ độ sân, đa giác lồi), nổi `h`. */
function slab(yd: Yard, pts: [number, number][], h: number, hex: number, k = 1) {
  const y0 = pts[0][1], f = yd.big(y0), n = pts.length, cx = pts.reduce((a, p) => a + p[0], 0) / n, cy = pts.reduce((a, p) => a + p[1], 0) / n, W = (x: number, y: number, o: number): V3 => [yd.wx(x), o, yd.wz(y)]; let E = pts.map(([x, y]) => W(x, y, -0.004)); let T = pts.map(([x, y]) => { const q = 1 - 0.026 / Math.max(0.1, Math.hypot(x - cx, y - cy)); return W(cx + (x - cx) * q, cy + (y - cy) * q, h); });
  if ((T[1][2] - T[0][2]) * (T[2][0] - T[0][0]) - (T[1][0] - T[0][0]) * (T[2][2] - T[0][2]) < 0) { E = E.reverse(); T = T.reverse(); } const U = (p: V3) => [p[0] + (hex % 7), p[2]];
  for (let i = 1; i + 1 < n; i++) f.tri(CRETE, T[0], T[i], T[i + 1], U(T[0]), U(T[i]), U(T[i + 1]), hex, [k, k, k]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.quad(CRETE, E[i], E[j], T[j], T[i], [U(E[i]), U(E[j]), U(T[j]), U(T[i])], hex, [k * 0.55, k * 0.55, k * 0.95, k * 0.95]); }
}
/** Cát vàng gió thổi dồn quanh (x, y). */
function drift(yd: Yard, x: number, y: number, r: number, k: number, seed: number) {
  const c = new THREE.Color(0xc9a878), q = 0.8, a = (X: number, Y: number) => { const d = Math.hypot(X - x, Y - y) / r; return [c.r, c.g, c.b, smooth(1, 0.35, d + (noise(X * 0.8, Y * 0.8, seed) - 0.5) * 0.9) * smooth(1, 0.82, d) * k]; }, n = Math.ceil(r / q);
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { const X = x + i * q, Y = y + j * q, U = X + q, V = Y + q; if (X < 0.3 || Y < 0.2 || U > yd.W - 0.3 || V > yd.D - 0.2 || !floored(yd, X + q / 2, Y + q / 2)) continue; const p = [a(X, V), a(U, V), a(U, Y), a(X, Y)]; if (p.some((e) => e[3] > 0.03)) yd.big(Y).cell(GRIT, yd.wx(X), yd.wz(V), yd.wx(U), yd.wz(Y), 0.0045, p, (i + j) % 2 === 0); }
}
/** Lối lát sa thạch dọc trục sân, chừa vòng ray và quảng trường mặt trời giữa sân. */
function road(yd: Yard) {
  const CX = 20, CY = 19.4, X0 = 17.2, X1 = 22.8;
  for (const [a, b] of [[0.7, 5.2], [7.8, 33.9], [36.45, 37.6]]) {
    const n = Math.max(1, Math.round((b - a) / 1.25)), d = (b - a) / n;
    for (let j = 0; j < n; j++) {
      const y = a + j * d, cuts = [X0]; for (let x = X0 + 0.7 + hash(j, 3) * 0.9; x < X1 - 0.6; x += 1 + hash(x, j) * 0.8) cuts.push(x); cuts.push(X1);
      for (let i = 0; i + 1 < cuts.length; i++) { const u = cuts[i] + 0.012, v = cuts[i + 1] - 0.012, p = y + 0.012, r = y + d - 0.012, h = hash(i, j, 5); if (h < 0.1 || Math.min(...[u, v].flatMap((x) => [p, r].map((z) => Math.hypot(x - CX, z - CY)))) < 5.5) continue; const J = (m: number) => (hash(i, j, m) - 0.5) * 0.05; slab(yd, [[u + J(1), p + J(2)], [v + J(3), p + J(4)], [v + J(5), r + J(6)], [u + J(7), r + J(8)]], 0.024 + h * 0.01, [SAND, PALE, DUSK, 0xc2a67c][Math.floor(hash(i, j, 6) * 4)], 0.88 + h * 0.2); }
    }
  }
  const P = (t: number, r: number): [number, number] => [CX + Math.sin(t) * r, CY + Math.cos(t) * r];
  for (const [r0, r1, n, tone] of [[0.82, 1.62, 12, 0], [1.72, 2.5, 18, 1], [2.92, 3.42, 24, 0]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + tone * 0.09, b = a + TAU / n, g = 0.012; if (hash(i, n, 2) < 0.05) continue; slab(yd, [P(a + g / r0, r0), P((a + b) / 2, r0 * 1.004), P(b - g / r0, r0), P(b - g / r1, r1), P((a + b) / 2, r1 * 1.01), P(a + g / r1, r1)], 0.028, hash(i, n) < 0.2 ? 0xc2a67c : (i + tone) % 2 ? SAND : PALE, 0.9 + hash(i, n, 1) * 0.16); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, l = i % 2 ? 4.4 : 5.35, w = 0.112; slab(yd, [P(a - w, 3.5), P(a - w * 0.72, 3.85), P(a, l), P(a, 3.5)], 0.03, PALE, 1.02); slab(yd, [P(a, 3.5), P(a, l), P(a + w * 0.72, 3.85), P(a + w, 3.5)], 0.03, DUSK, 0.92); }
  const f = yd.base(CY); f.at(yd.wx(CX), 0.004, yd.wz(CY), 0, () => { turn(f, 'bronze', 0, 0, 0, [[0.76, 0], [0.74, 0.028], [0.62, 0.03], [0.6, 0.012], [0.5, 0.012], [0.46, 0.03], [0, 0.034]], 28, 0, TAU, 0xa88a56); ringOf(f, 0, 0, 0, 2.7, 0.1, 40, 0xa88a56, 0.024); }, -HALF);
}
/** Ván lát ngang ray ở hai chỗ lối đi cắt vòng ray. */
function crossing(yd: Yard, y: number) { const f = yd.big(y); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const a = 17.3 + j * 2.72, c = y - 0.72 + i * 0.288, h = hash(i, j, y); f.box(WOOD, yd.wx(a) + 0.01, 0, yd.wz(c) - 0.13, yd.wx(a + 2.7) - 0.01, 0.024 + h * 0.008, yd.wz(c) + 0.13, dimmer(0x9b8162, 0.75 + h * 0.4), { rot: true, skip: 'b' }); } }
/** Ray nhánh rẽ khỏi vòng chính vào chân kho quặng: nằm thấp hơn ray chính, bỏ khúc chồng lên ray chính. `m`: −1 bên trái, 1 bên phải. */
function spur(yd: Yard, m: number) {
  const R = 3.35, L = 5 + R * HALF, n = 26, X = (x: number) => (m < 0 ? x : yd.W - x), C = (t: number): [number, number, number] => { if (t < 5) return [5.62, 15.6 + t, 0]; const a = Math.min(HALF, (t - 5) / R); return [5.62 + R * (1 - Math.cos(a)), 20.6 + R * Math.sin(a), a]; };
  const main = (x: number) => Math.min(Math.abs(x - 4.5), Math.abs(x - 6.5)), P = (i: number, o: number, h: number): V3 => { const [x, y, a] = C((i / n) * L); return [yd.wx(X(x + Math.cos(a) * o)), h, yd.wz(y - Math.sin(a) * o)]; };
  for (const g of [-0.99, 0.99]) for (let i = 0; i < n; i++) {
    const [x, , a] = C(((i + 0.5) / n) * L); if (main(x + Math.cos(a) * g) < 0.17) continue; railSpan(yd.big(C((i / n) * L)[1]), (e, o, h) => P(i + e, g + o, h), L / n, 0.94);
  }
  for (let i = 0; i < 9; i++) { const [x, y, a] = C(4.4 + i * 0.68); if (x < 7.1) continue; const f = yd.big(y); f.at(yd.wx(X(x)), 0, yd.wz(y), m < 0 ? a : -a, () => f.box(WOOD, -1.3, -0.02, -0.12, 1.3, 0.0085, 0.12, [0x6e5d4e, 0x7d6b5a, 0x5c4d41][i % 3], { rot: true, skip: 'b' })); }
}

export const own: Own = {
  wall, gate, lamp,
  cover: (yd, p) => { if (p.name !== 'cart') return false; if (p.y < yd.D / 2) shrine(yd, p); else bin(yd, p); return true; },
  dress: function* (yd) {
    track(yd, RAY, true, 13, 0x6d6050); crossing(yd, 6.5); crossing(yd, 35.2); for (const m of [-1, 1]) spur(yd, m); yield 'đường ray'; road(yd); yield 'lát nền';
    for (const [x, y, r, k] of [[2.2, 16, 3.6, 0.8], [37.5, 21, 4, 0.8], [11, 13.4, 3.4, 0.55], [30.5, 8.8, 3.2, 0.5], [13, 26.4, 3, 0.55], [27, 27, 3.2, 0.5], [33, 37, 3.6, 0.8], [6, 2, 3.8, 0.8]]) drift(yd, x, y, r, k, Math.round(x * 3 + y)); yield 'cát';
    sunrise(yd); yield 'cổng';
    yield* outfit(yd, { lamps: [3.2, 15, 23.8, 34.6], lamp: (f, s, q) => { lamp(f, s, q); f.shade(() => f.box(CRETE, -0.16, 1.2, -0.13, 0.16, 4.1, 0.13, 0, { skip: 'b' })); }, own: [logs, bumper, tablet, setting, lever, logs], low, grand: { at: yd.D / 2, ...dock }, grass: 0.3 });
    return scatterPools(yd, 2, 83, 4, 36, 0.8);
  },
};
