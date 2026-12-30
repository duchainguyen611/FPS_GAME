import type { V3 } from '../outside/common';
import type { TreeKit } from './kit';

/**
 * Các loài cây trong map. Thân giữ đúng chỗ, đúng cỡ của thân cũ nên hộp va chạm vẫn khớp; tán giữ cỡ tán cũ và không rủ
 * thấp hơn trước, để không ai có thêm chỗ nấp.
 */
const TAU = 6.2832;
const ring = (n: number, k: number, off: number) => (k / n) * TAU + off;
const go = (c: V3, a: number, r: number, y: number): V3 => [c[0] + Math.cos(a) * r, y, c[2] + Math.sin(a) * r];
/** Thân thẳng có gốc bè ra: bán kính `r0` ở gốc, `r1` ở ngọn. */
function trunk(k: TreeKit, x: number, z: number, y0: number, y1: number, r0: number, r1: number, tint: V3, flare: number, sides = 14, lobe = 0.05, bend = 0.03) {
  const n = Math.max(8, Math.round((y1 - y0) / 0.45)), path: V3[] = [], rad: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, h = (y1 - y0) * t; path.push([x + Math.sin(t * 5 + x) * bend * t, y0 + h, z + Math.cos(t * 4.3 + z) * bend * t]); rad.push(r0 + (r1 - r0) * t + flare * Math.max(0, 1 - h / 0.42) ** 2); }
  k.tube(path, rad, sides, tint, lobe);
}

/** Đa cổ thụ giữa sân: thân nhiều múi, cành lớn toả ngang, rễ phụ buông, tán rộng. `y`: mặt bồn gạch. */
export function banyan(k: TreeKit, x: number, z: number, y: number, seed: number) {
  k.begin(seed);
  const T: V3 = [0.60, 0.52, 0.43], c: V3 = [x, 0, z], core: V3 = [x, 7.6, z];
  trunk(k, x, z, y, 6.1, 0.72, 0.52, T, 0.2, 22, 0.1);
  for (let i = 0; i < 9; i++) { const a = ring(9, i, 0.3 + k.rnd() * 0.3), b = go(c, a, 0.62, y + 0.7), e = go(c, a + 0.2, 1.05 + k.rnd() * 0.25, y - 0.02); k.tube([b, go(c, a + 0.08, 0.8, y + 0.26), e], [0.13, 0.12, 0.05], 7, T); }   // rễ nổi ôm gốc
  for (let i = 0; i < 8; i++) { const a = ring(8, i, k.rnd()); k.tube([go(c, a, 0.5, 5.6), go(c, a + 0.12, 0.66, 3.6), go(c, a + 0.22, 0.74, y + 0.1)], [0.06, 0.075, 0.09], 6, T); }   // rễ phụ bó sát thân
  // Tám cành lớn dài ngắn, cao thấp khác nhau: tán chia thành từng đám, giữa các đám hở trời
  for (let i = 0; i < 8; i++) {
    const a = ring(8, i, 0.25 + (k.rnd() - 0.5) * 0.5), R = (2.75 + k.rnd() * 1.15) * (1 + 0.12 * Math.sin(a * 2 + 0.7)), tip = go(c, a, R, 6.9 + k.rnd() * 1.3), P = k.limb(go(c, a, 0.3, 5 + (i % 3) * 0.4), tip, 0.27, 0.1, 0.35, T, 8, 7);
    k.cluster([tip[0], tip[1] + 0.45, tip[2]], [1.4, 0.82, 1.4], 58, 1.02, ['fig0', 'fig1'], core);
    for (const s of [-1, 1]) { const m = P[4], e = go(c, a + s * (0.36 + k.rnd() * 0.14), R * (0.66 + k.rnd() * 0.34), 7.8 + k.rnd() * 1.5); k.limb([m[0], m[1], m[2]], e, 0.12, 0.045, 0.15, T, 6, 5); k.cluster([e[0], e[1] + 0.3, e[2]], [1.05, 0.66, 1.05], 37, 0.95, ['fig0', 'fig1'], core); }
    for (let j = 0; j < 2; j++) { const m = P[3 + j * 2], y1 = 2.35 + k.rnd() * 1.6, s = (k.rnd() - 0.5) * 0.3; k.tube([[m[0], m[1], m[2]], [m[0] + s * 0.4, (m[1] + y1) / 2, m[2] - s * 0.3], [m[0] + s, y1, m[2] + s * 0.5]], [0.032, 0.026, 0.012], 5, T); }   // rễ phụ buông từ cành
  }
  for (let i = 0; i < 5; i++) { const a = ring(5, i, 0.9), e = go(c, a, 1.05 + k.rnd() * 0.6, 9 + k.rnd() * 0.9); k.limb([x, 5.9, z], e, 0.24, 0.07, 0.2, T, 7, 6); k.cluster([e[0], e[1] + 0.35, e[2]], [1.25, 0.8, 1.25], 46, 1, ['fig0', 'fig1'], core, { light: 1.06 }); }
  k.cluster([x + 0.3, 10.7, z - 0.2], [1.15, 0.62, 1.15], 34, 0.95, ['fig0', 'fig1'], core, { light: 1.1 });
}

/** Liễu ven hồ: cành vươn lên rồi cong ra, mành lá trào xuống từng lọn dài ngắn khác nhau. Mép lá thấp nhất trên đầu người. */
export function willow(k: TreeKit, x: number, z: number, seed: number) {
  k.begin(seed);
  const T: V3 = [0.62, 0.55, 0.44], c: V3 = [x, 0, z], core: V3 = [x, 4.4, z], low = 2.5, LOCKS = 11;
  trunk(k, x, z, 0, 3.5, 0.21, 0.15, T, 0.09, 12, 0.07, 0.04);
  // Mỗi lọn: một cành vồng, mành buông quanh ngọn cành. Lọn lẻ cao và gần thân, lọn chẵn thấp và xòe xa
  for (let i = 0; i < LOCKS; i++) {
    const high = i % 2 === 1, a = ring(LOCKS, i, seed * 1.7 + (k.rnd() - 0.5) * 0.45), R = (high ? 0.72 : 1.28) + k.rnd() * 0.42, top = (high ? 5.75 : 4.95) + k.rnd() * 0.45, drop = low + k.rnd() * (high ? 1.1 : 0.55);
    k.limb([x, 3 + (i % 4) * 0.13, z], go(c, a, R * 0.82, top - 0.12), high ? 0.07 : 0.085, 0.02, high ? 0.16 : 0.5, T, 6, 7);
    const n = high ? 11 : 13, g = 0.92 + 0.16 * k.rnd(), tint: V3 = [0.9 * g, 0.84, 0.76 * g];
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n, b = a + (k.rnd() - 0.5) * 0.95, q0 = R * (0.12 + 0.62 * k.rnd()), out = R * (0.42 + 0.3 * k.rnd()), y0 = top - 0.18 - 0.25 * k.rnd() + q0 * 0.12, end = drop + (1 - Math.cos((u - 0.5) * 2.6)) * 1.1 + k.rnd() * 0.5, L = y0 - end; if (L < 0.7) continue;
      const P = (r: number, y: number): V3 => go(c, b, r, y), t = b + 1.571 + (k.rnd() - 0.5) * 0.9, w = 0.2 + k.rnd() * 0.11, inner = q0 / R;
      k.strand([P(q0, y0), P(q0 + out * 0.42, y0 + 0.1), P(q0 + out * 0.76, y0 - L * 0.14), P(q0 + out * 0.95, y0 - L * 0.42), P(q0 + out, y0 - L * 0.72), P(q0 + out * 0.99, end)], [Math.cos(t) * w, 0, Math.sin(t) * w], j % 2 ? 'willow0' : 'willow1', (0.68 + 0.36 * inner) * (0.95 + 0.1 * k.rnd()), core, 0.13, tint);
    }
  }
  // Mành trong lòng tán: tối và ngắn, để nhìn từ dưới lên không trống ruột
  for (let i = 0; i < 16; i++) { const a = i * 2.39996 + seed, q = 0.15 + 0.55 * k.rnd(), y0 = 5.1 + k.rnd() * 0.5, L = 0.9 + k.rnd() * 0.9, t = a + 1.57 + (k.rnd() - 0.5), w = 0.26; k.strand([go(c, a, q, y0), go(c, a, q + 0.12, y0 - L * 0.4), go(c, a, q + 0.14, y0 - L)], [Math.cos(t) * w, 0, Math.sin(t) * w], i % 2 ? 'willow0' : 'willow1', 0.5, core, 0.06, [0.95, 0.94, 0.78]); }
}

/** Bàng: cành mọc vòng thành từng tầng dẹt, lá to, lác đác lá đỏ. */
export function almond(k: TreeKit, x: number, z: number, seed: number) {
  k.begin(seed);
  const T: V3 = [0.56, 0.49, 0.41], c: V3 = [x, 0, z];
  trunk(k, x, z, 0, 6.2, 0.29, 0.09, T, 0.12, 14, 0.07);
  for (const [y, R, n] of [[3.35, 2.7, 7], [4.55, 2.2, 6], [5.6, 1.55, 5], [6.35, 0.8, 3]] as const) for (let i = 0; i < n; i++) {
    const a = ring(n, i, y * 2 + (k.rnd() - 0.5) * 0.35), r = R * (0.84 + k.rnd() * 0.22);
    const P = k.limb([x, y - 0.28, z], go(c, a, r, y + 0.12 + k.rnd() * 0.12), 0.075, 0.024, 0.1, T, 6, 5);
    for (const [j, s] of [[5, 0.62], [4, 0.56], [3, 0.46], [2, 0.36]] as const) k.cluster([P[j][0] + (k.rnd() - 0.5) * 0.3, P[j][1] + 0.12, P[j][2] + (k.rnd() - 0.5) * 0.3], [s, 0.17, s], 9, 0.92, ['bang0', 'bang0', 'bang1'], [x, y - 1.6, z], { flat: 0.82 });
  }
}

/** Dầu cổ thụ: thân thẳng vút, tán gọn từng đám trên cao. `h`: cao thân. */
export function dipterocarp(k: TreeKit, x: number, z: number, h: number, seed: number) {
  k.begin(seed);
  const T: V3 = [1.12, 1.04, 0.92], c: V3 = [x, 0, z], core: V3 = [x, h - 0.4, z];
  trunk(k, x, z, 0, h + 0.4, 0.44, 0.24, T, 0.1, 18, 0.045);
  // Từng đám tán rời nhau, đám thấp vươn xa, đám cao gọn lại
  for (let i = 0; i < 11; i++) {
    const u = i / 10, a = i * 2.39996 + seed, y0 = h - 4.2 + u * 3.9, R = (3.05 - u * 1.15) * (0.84 + k.rnd() * 0.26), e = go(c, a, R, y0 + 1.25 + k.rnd() * 0.7), P = k.limb([x, y0, z], e, 0.14 - u * 0.03, 0.045, -0.16, T, 7, 6), s = 1.18 - u * 0.12;
    k.cluster([e[0], e[1] + 0.25, e[2]], [s, 0.52, s], 38, 1.05, ['dau0', 'fig1'], core, { flat: 0.2 });
    for (const q of [-1, 1]) { const m = P[4], f = go(c, a + q * (0.34 + k.rnd() * 0.2), R * (0.68 + k.rnd() * 0.24), m[1] + 0.55 + k.rnd() * 0.45); k.limb([m[0], m[1], m[2]], f, 0.055, 0.025, 0.05, T, 5, 4); k.cluster([f[0], f[1] + 0.2, f[2]], [0.8, 0.42, 0.8], 19, 0.95, ['dau0'], core, { flat: 0.2 }); }
  }
  for (const [dx, dz, dy] of [[0.7, 0.4, 1.9], [-0.8, 0.3, 2.3], [0.1, -0.8, 2.9]] as const) { const e: V3 = [x + dx, h + dy, z + dz]; k.limb([x, h + 0.2, z], e, 0.12, 0.04, 0, T, 6, 4); k.cluster([e[0], e[1] + 0.2, e[2]], [1.15, 0.55, 1.15], 36, 1.05, ['dau0', 'fig1'], core, { light: 1.08, flat: 0.15 }); }
}

/** Phượng: tán hình lọng rộng và thưa, lá lông chim, hoa đỏ phủ mặt trên. */
export function flamboyant(k: TreeKit, x: number, z: number, seed: number) {
  k.begin(seed);
  const T: V3 = [0.68, 0.60, 0.50], c: V3 = [x, 0, z], core: V3 = [x, 3.4, z];
  trunk(k, x, z, 0, 4.15, 0.31, 0.24, T, 0.08, 14, 0.07);
  for (let i = 0; i < 6; i++) {
    const a = ring(6, i, 0.4 + (k.rnd() - 0.5) * 0.4), R = 2.35 + k.rnd() * 0.5, e = go(c, a, R, 5.75 + k.rnd() * 0.35), P = k.limb([x, 3.8 + (i % 2) * 0.2, z], e, 0.16, 0.05, 0.42, T, 8, 7), tips: V3[] = [e];
    for (const s of [-1, 1]) { const f = go(c, a + s * (0.36 + k.rnd() * 0.12), R * (0.86 + k.rnd() * 0.22), 5.85 + k.rnd() * 0.45); k.limb([P[4][0], P[4][1], P[4][2]], f, 0.07, 0.025, 0.16, T, 6, 5); tips.push(f); }
    const g = go(c, a + 0.5, 1.15 + k.rnd() * 0.3, 6.25 + k.rnd() * 0.3); k.limb([P[3][0], P[3][1], P[3][2]], g, 0.07, 0.025, 0.1, T, 6, 5); tips.push(g);
    for (const t of tips) { k.cluster([t[0], t[1] + 0.06, t[2]], [0.98, 0.26, 0.98], 22, 1.3, ['plume'], core, { flat: 0.72, sway: 0.05 }); k.cluster([t[0], t[1] + 0.3, t[2]], [0.95, 0.2, 0.95], 17, 0.8, ['flame'], core, { flat: 0.5, light: 1.14, sway: 0.05 });
      const o = Math.atan2(t[2] - z, t[0] - x); k.cluster([t[0] + Math.cos(o) * 0.5, t[1] + 0.05, t[2] + Math.sin(o) * 0.5], [0.55, 0.2, 0.55], 8, 0.7, ['flame'], core, { flat: 0.1, light: 1.12, sway: 0.05 }); }   // hoa ở mép tán, đứng dưới đất cũng thấy
  }
  k.cluster([x, 6.35, z], [0.9, 0.24, 0.9], 20, 1.3, ['plume'], core, { flat: 0.75 }); k.cluster([x, 6.6, z], [0.9, 0.2, 0.9], 16, 0.8, ['flame'], core, { flat: 0.7, light: 1.12 });
}

/** Cây cảnh uốn: thân cong thon dần theo `path`, mỗi tầng tán là một mâm lá dày [x, y, z, bán kính]. */
export function bonsai(k: TreeKit, path: readonly V3[], r0: number, pads: readonly (readonly [number, number, number, number])[], seed: number) {
  k.begin(seed);
  const T: V3 = [0.58, 0.47, 0.36], n = path.length - 1, fine: V3[] = [], rad: number[] = [];
  for (let i = 0; i <= n * 4; i++) {   // đường cong mượt qua các điểm uốn
    const u = i / 4, j = Math.min(n - 1, Math.floor(u)), t = u - j, P = (q: number) => path[Math.max(0, Math.min(n, q))], a = P(j - 1), b = P(j), c = P(j + 1), d = P(j + 2);
    fine.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)) as V3); rad.push(r0 * (1 - 0.72 * (i / (n * 4))) + r0 * 0.5 * Math.max(0, 1 - i / 2.5));
  }
  k.tube(fine, rad, 9, T, 0.14);
  for (const [x, y, z, r] of pads) {
    let at = fine[0], best = Infinity; for (const p of fine) { const d = Math.hypot(p[0] - x, p[1] - (y - 0.1), p[2] - z); if (d < best) { best = d; at = p; } }
    if (best > 0.05) k.limb([at[0], at[1], at[2]], [x, y - r * 0.16, z], r0 * 0.34, r0 * 0.14, 0.03, T, 6, 4);
    for (let i = 0; i < 4; i++) { const a = ring(4, i, x * 7), e: V3 = [x + Math.cos(a) * r * 0.62, y, z + Math.sin(a) * r * 0.62]; k.limb([x, y - r * 0.16, z], e, r0 * 0.14, r0 * 0.06, 0.01, T, 5, 3); }
    k.cluster([x, y, z], [r * 0.9, r * 0.3, r * 0.9], Math.round(34 + r * 90), 0.13 + r * 0.42, ['bonsai'], [x, y - r * 0.8, z], { flat: 0.42, sway: 0.004 });
  }
}
