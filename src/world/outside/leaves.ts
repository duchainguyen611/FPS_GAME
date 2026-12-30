import * as THREE from 'three';

/**
 * Ảnh cây của cảnh ngoài 4 map đặt bom, vẽ bằng canvas (không dùng ảnh ngoài): mỗi map một tờ 1024² gồm đúng các loài của map đó.
 * Ánh sáng trong ảnh chỉ có trên sáng dưới tối; nắng trái phải do shader tính.
 * Kiểu vẽ (người dùng 2026-12-30: "có nét giống cây nhưng không thực quá"): ít lá, lá to, mỗi mảng một màu theo năm bậc sáng tối, không tả từng chiếc lá.
 */
const W = 1024;
export type G = CanvasRenderingContext2D;
export type C3 = readonly [number, number, number];
export type R = () => number;
export const dice = (seed: number): R => { let a = seed * 7919 + 13; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Màu giữa `a` và `b`, gom về năm bậc để thành mảng màu êm. */
export const css = (a: C3, b: C3, q: number, k = 1, t = Math.round(q * 4) / 4) => `rgb(${((a[0] + (b[0] - a[0]) * t) * k) | 0},${((a[1] + (b[1] - a[1]) * t) * k) | 0},${((a[2] + (b[2] - a[2]) * t) * k) | 0})`;
export const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Một cụm lá tròn: dưới tối trên sáng, mép lởm chởm. */
function puff(g: G, r: R, x: number, y: number, rx: number, ry: number, dark: C3, light: C3, size: number, base = 0) {
  size *= 1.9; const n = Math.round((rx * ry) / (size * size) * 2.9) + 5;
  for (let i = 0; i < n; i++) {
    const q = Math.sqrt(r()) * (0.86 + r() * 0.22), a = r() * 6.283, px = x + Math.cos(a) * q * rx, py = y + Math.sin(a) * q * ry, up = 0.5 - 0.5 * Math.sin(a) * q;
    g.fillStyle = css(dark, light, clamp(base + up * 0.9 - 0.1 + (i / n - 0.5) * 0.22 + (r() - 0.5) * 0.1));
    g.beginPath(); g.ellipse(px, py, size * (0.8 + r() * 0.45), size * (0.5 + r() * 0.24), r() * 3.14, 0, 7); g.fill();
  }
}
/** Cành từ gốc ra, thon dần. */
function limb(g: G, x0: number, y0: number, x1: number, y1: number, w: number, col: string, bend = 0) {
  g.strokeStyle = col; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) { const at = (t: number) => [x0 + (x1 - x0) * t + Math.sin(t * 3.14) * bend, y0 + (y1 - y0) * t], a = at(i / 6), b = at((i + 1.1) / 6); g.lineWidth = Math.max(1, w * (1 - i * 0.12)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
}

const FOREST: [C3, C3] = [[24, 38, 22], [106, 124, 64]], LUSH: [C3, C3] = [[22, 40, 22], [110, 132, 62]], SWAMP: [C3, C3] = [[22, 38, 24], [102, 124, 62]];
/** Cây lá rộng, tán nhiều tầng. */
const broad = (seed: number, P = LUSH, trunk = 0.2) => (g: G, w: number, h: number) => {
  const r = dice(seed), cx = w / 2, top = h * 0.05, cy = h * (1 - trunk) * 0.52, rx = w * 0.4, ry = h * (1 - trunk) * 0.47;
  for (let i = 0; i < 6; i++) limb(g, cx + (r() - 0.5) * 6, h - 2, cx + (r() - 0.5) * rx * 1.2, cy + (r() - 0.2) * ry * 0.7, w * (i ? 0.018 : 0.04), i % 2 ? '#4a3d2f' : '#5a4a38', (r() - 0.5) * 12);
  const K = Array.from({ length: 21 }, () => { const a = r() * 6.283, q = Math.sqrt(r()) * 0.8 * (0.78 + 0.22 * Math.sin(a * 3 + seed)); return [cx + Math.cos(a) * q * rx, Math.max(top + h * 0.1, cy + Math.sin(a) * q * ry), 0.13 + r() * 0.13]; }).sort((a, b) => a[1] - b[1]);
  puff(g, r, cx, cy, rx * 0.72, ry * 0.76, P[0], P[1], w * 0.024, -0.3);
  for (const [x, y, s] of K) puff(g, r, x, y, w * s, w * s * 0.86, P[0], P[1], w * 0.017, 0.12 - (y - cy) / ry * 0.22);
};
/** Dầu cổ thụ: thân thẳng cao vút, tán gọn từng đám ở ngọn. */
const tallTree = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed), cx = w / 2, tx = (y: number) => cx + Math.sin((y / h) * 2.2 + seed) * 5;
  for (let y = h; y > h * 0.14; y -= 5) { const t = y / h, lw = 5 + t * 10 + Math.max(0, t - 0.93) * 120; g.lineCap = 'butt'; for (let k = 0; k < 4; k++) { g.strokeStyle = css([70, 62, 52], [156, 144, 124], clamp(0.75 - k * 0.2 + (r() - 0.5) * 0.3)); g.lineWidth = lw / 4 + 0.6; g.beginPath(); const x = tx(y) - lw / 2 + (k + 0.5) * lw / 4; g.moveTo(x, y); g.lineTo(x, y - 6); g.stroke(); } }
  const K: [number, number, number][] = [];
  for (let i = 0; i < 30; i++) { const q = r(), y = h * (0.07 + q * 0.4), half = w * 0.33 * Math.sin(3.14 * Math.min(1, 0.2 + q * 0.72)), d = (r() - 0.5) * 2 * half; K.push([tx(y) + d, y - Math.abs(d) * 0.18, w * (0.085 + 0.05 * r())]); if (i % 3 === 0) limb(g, tx(y), y + Math.abs(d) * 0.5 + 14, tx(y) + d, y, 5, '#6b5c4a'); }
  for (let i = 0; i < 6; i++) K.push([tx(h * 0.1) + (r() - 0.5) * w * 0.12, h * (0.07 + i * 0.05), w * 0.12]);
  for (const [x, y, s] of K.sort((a, b) => b[1] - a[1])) puff(g, r, x, y, s, s * 0.62, [34, 48, 28], [128, 144, 80], 5, 0.16 - (y / h) * 0.34);
};
/** Thông: thân cao trơ, tán thưa từng tầng dẹt, lá kim chùm. */
const pine = (seed: number, wide: number, bare: number) => (g: G, w: number, h: number) => {
  const r = dice(seed), cx = w / 2, top = h * 0.03, lean = (r() - 0.5) * 16, tx = (y: number) => cx + lean * (1 - y / h) + Math.sin(y * 0.012 + seed) * 4;
  for (let y = h - 1; y > top; y -= 6) { const t = y / h, lw = 2 + t * t * 9; g.strokeStyle = css([64, 44, 34], [116, 82, 60], 0.3 + r() * 0.6); g.lineWidth = lw; g.beginPath(); g.moveTo(tx(y), y); g.lineTo(tx(y - 8), y - 8); g.stroke(); }
  const T = 15;
  for (let i = T - 1; i >= 0; i--) {
    const q = i / (T - 1), y = top + 8 + q * h * (1 - bare - 0.05), half = w * wide * (0.16 + 0.84 * Math.sin(Math.min(1, 0.1 + q * 0.95) * 2.2)) * (0.66 + r() * 0.5);
    for (const s of [-1, 1]) {
      const L = half * (0.6 + r() * 0.5), ey = y - L * (0.16 + r() * 0.16) + q * 10; limb(g, tx(y), y, tx(y) + s * L * 0.85, ey, 3, '#4c382b');
      const m = 3 + Math.floor(L / 15);
      for (let k = 0; k < m; k++) {
        const u = (k + 0.7) / m, bx = tx(y) + s * L * u + (r() - 0.5) * 8, by = y + (ey - y) * u - 3 + (r() - 0.5) * 9, l = 11 + r() * 8;
        for (let n = 0; n < 13; n++) { const a = (n / 13) * 6.283 + r() * 0.3, up = 0.5 - 0.5 * Math.sin(a); g.strokeStyle = css([34, 54, 32], [116, 142, 78], clamp(up * 0.85 - q * 0.1)); g.lineWidth = 4; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * l * 1.15, by + Math.sin(a) * l * 0.62); g.stroke(); }
      }
    }
  }
};
/** Dải tán rừng nhìn từ xa: nhiều ngọn chen nhau, chân kín. `spike`: phần ngọn nhọn (thông). */
const canopy = (seed: number, P = FOREST, spike = 0, palms = 0) => (g: G, w: number, h: number) => {
  const r = dice(seed), n = 34;
  for (let i = 0; i < n; i++) {
    const back = 1 - i / n, x = w * (0.07 + r() * 0.86), edge = Math.min(1, Math.min(x, w - x) / (w * 0.2)), hh = h * (0.3 + r() * 0.4 + back * 0.2) * (0.45 + 0.55 * edge), s = w * (0.045 + r() * 0.04);
    if (r() < spike) { for (let k = 0; k < 7; k++) puff(g, r, x + (r() - 0.5) * 4, h - hh * (0.4 + k * 0.088), s * (0.92 - k * 0.12), s * 0.36, P[0], P[1], 5, back * -0.12 + k * 0.045 - 0.05); }
    else if (r() < palms) { limb(g, x, h, x + (r() - 0.5) * 16, h - hh * 1.08, 4, '#6a5a44'); for (let k = 0; k < 11; k++) leafArm(g, r, x, h - hh * 1.06, (k / 11) * 6.283, s * 1.5, 0.5, s * 0.5, [34, 52, 22], [132, 150, 66], 1.5); }
    else for (let k = 0; k < 4; k++) puff(g, r, x + (r() - 0.5) * s * 1.3, h - hh * (0.62 + r() * 0.34), s * (0.8 + r() * 0.4), s * (0.55 + r() * 0.3), P[0], P[1], 5.5, back * -0.14 + 0.06);
  }
  for (let x = w * 0.05; x < w * 0.95; x += 13) puff(g, r, x + (r() - 0.5) * 12, h - h * 0.13 * r() - 8, 24, h * 0.13, P[0], P[1], 5.5, -0.18);
};
/** Một tàu lá dừa: gân cong, lá con hai bên rủ xuống. */
function leafArm(g: G, r: R, x0: number, y0: number, a: number, len: number, droop: number, leaf: number, dark: C3, light: C3, lw = 2) {
  const c = Math.cos(a), s = Math.sin(a), at = (u: number) => [x0 + c * len * u, y0 - s * len * u * (1 - u * 0.25) + droop * len * u * u], n = Math.max(7, Math.round(len / 6.4)), tone = clamp(0.42 + s * 0.4 + (r() - 0.5) * 0.12); lw *= 2;
  for (let i = 1; i <= n; i++) {
    const u = i / n, p = at(u), l = leaf * Math.sin(3.14 * (0.12 + 0.8 * u)) * (0.85 + r() * 0.3);
    for (const e of [-1, 1]) {
      const q = Math.atan2(-s + droop * 2 * u, c) + e * (1 - u * 0.45), ex = p[0] + Math.cos(q) * l, ey = p[1] + Math.sin(q) * l * 0.75 + l * 0.42;
      g.strokeStyle = css(dark, light, clamp(tone + (e < 0 ? 0.1 : -0.1))); g.lineWidth = lw; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo((p[0] + ex) / 2, (p[1] + ey) / 2 - l * 0.12, ex, ey); g.stroke();
    }
  }
  g.strokeStyle = css(dark, light, clamp(tone + 0.25)); g.lineWidth = lw * 0.6; g.beginPath(); for (let i = 0; i <= 10; i++) { const p = at(i / 10); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.stroke();
}
/** Cây dừa: thân cong có ngấn, ngọn 22 tàu lá, buồng quả. */
const coconut = (seed: number, lean: number) => (g: G, w: number, h: number) => {
  const r = dice(seed), cx = w / 2 - lean * w * 0.16, tx = cx + lean * w * 0.2, ty = h * 0.235, at = (t: number) => [cx + (tx - cx) * t ** 1.8, h - (h - ty) * t];
  for (let i = 0; i < 74; i++) { const a = at(i / 74), b = at((i + 1.2) / 74), t = i / 74; g.strokeStyle = css([74, 62, 48], [146, 126, 98], clamp(0.4 + (i % 4 < 2 ? 0 : 0.26))); g.lineWidth = 12 - t * 6.5 + (i < 5 ? (5 - i) * 1.6 : 0); g.lineCap = 'butt'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  const arms = Array.from({ length: 17 }, (_, i) => -0.9 + (i / 16) * 4.94 + (r() - 0.5) * 0.24).sort((a, b) => Math.sin(b) - Math.sin(a));
  arms.forEach((a, i) => { const dry = i > 14 && r() < 0.3; leafArm(g, r, tx, ty, a, w * (0.38 + r() * 0.1), 0.34 + r() * 0.34, w * 0.082, dry ? [74, 62, 38] : [30, 46, 24], dry ? [146, 128, 84] : [124, 142, 74], 2.1); });
  for (let i = 0; i < 9; i++) { g.fillStyle = css([64, 74, 28], [150, 140, 62], r()); g.beginPath(); g.ellipse(tx + (r() - 0.5) * 26, ty + 6 + r() * 14, 5.4, 6.4, 0, 0, 7); g.fill(); }
};
/** Khóm tre: vài chục thân chụm gốc, ngọn cong rủ, lá nhỏ từng chùm. */
const bamboo = (seed: number, n: number) => (g: G, w: number, h: number) => {
  const r = dice(seed);
  for (let i = 0; i < n; i++) {
    const back = 1 - i / n, s = (r() - 0.5) * 2, x0 = w / 2 + s * w * 0.13, H = h * (0.72 + r() * 0.24) * (1 - Math.abs(s) * 0.16), out = s * w * (0.17 + r() * 0.13), nod = Math.sign(s || 1) * w * (0.04 + r() * 0.09);
    const at = (t: number) => [x0 + out * t ** 1.7 + nod * Math.max(0, t - 0.7) ** 1.4 * 4.2, h - H * (t - Math.max(0, t - 0.76) ** 2 * 1.9)];
    for (let k = 0; k < 26; k++) { const a = at(k / 26), b = at((k + 1.15) / 26); g.strokeStyle = css([52, 62, 26], [156, 160, 78], clamp(0.28 + (1 - back) * 0.42 + (k % 4 === 0 ? 0.25 : 0) + (r() - 0.5) * 0.12)); g.lineWidth = 4.4 * (1 - k / 32); g.lineCap = 'butt'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    const L = 58;
    for (let k = 0; k < L; k++) {
      const t = 0.26 + (k / L) * 0.74, p = at(t), reach = (10 + r() * 30) * (1.1 - t * 0.5), a = r() * 6.283, bx = p[0] + Math.cos(a) * reach, by = p[1] + Math.sin(a) * reach * 0.5 + 4;
      for (let m = 0; m < 4; m++) { const q = 0.4 + r() * 2.3, l = 11 + r() * 9; g.strokeStyle = css([40, 58, 32], [134, 152, 86], clamp(0.12 + t * 0.5 + (1 - back) * 0.2 + (m - 1.5) * 0.06)); g.lineWidth = 4.2; g.beginPath(); g.moveTo(bx + (r() - 0.5) * 10, by + (r() - 0.5) * 6); g.lineTo(bx + Math.cos(q) * l, by + Math.sin(q) * l); g.stroke(); }
    }
  }
};
/** Cau: thân thẳng mảnh, ngọn ít tàu cong. */
const areca = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed);
  for (const [x, H, k] of [[0.3, 0.8, 0.8], [0.68, 0.93, 1]] as const) {
    const cx = w * x, ty = h * (1 - H) + 34;
    for (let y = h; y > ty; y -= 7) { g.strokeStyle = css([84, 86, 72], [168, 166, 140], clamp(((y / 7) % 3) * 0.24 + r() * 0.2)); g.lineWidth = 6.4 * k; g.lineCap = 'butt'; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx, y - 8); g.stroke(); }
    g.strokeStyle = '#7c9440'; g.lineWidth = 7 * k; g.beginPath(); g.moveTo(cx, ty + 26); g.lineTo(cx, ty); g.stroke();
    for (let i = 0; i < 10; i++) leafArm(g, r, cx, ty, 0.1 + (i / 9) * 2.94, w * 0.26 * k, 0.5, w * 0.1, [32, 54, 20], [140, 164, 68], 2);
  }
};
/** Bụi chuối: tàu lá to rách mép. */
const banana = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed);
  for (const [bx, H] of [[0.32, 0.55], [0.66, 0.6], [0.48, 0.74]] as const) {
    const x = w * bx, ty = h * (1 - H * 0.62); limb(g, x, h, x + (r() - 0.5) * 8, ty, 13, '#7d8450');
    for (let i = 0; i < 9; i++) {
      const a = 0.2 + (i / 8) * 2.74 + (r() - 0.5) * 0.2, L = h * H * (0.4 + r() * 0.12), c = Math.cos(a), s = Math.sin(a), at = (u: number) => [x + c * L * u, ty - s * L * u + L * 0.62 * u * u], tone = 0.4 + s * 0.35;
      for (let k = 2; k < 34; k++) { const u = k / 34, p = at(u), l = h * 0.075 * Math.sin(3.14 * Math.min(1, u * 1.02)) ** 0.6; if (r() < 0.07) continue; for (const e of [-1, 1]) { g.strokeStyle = css([34, 58, 20], [152, 180, 74], clamp(tone + e * 0.12)); g.lineWidth = L / 34 + 1.6; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + e * s * l - c * 2, p[1] + e * c * l * 0.5 + l * 0.5); g.stroke(); } }
    }
  }
};
/** Dừa nước: tàu lá mọc thẳng từ bùn, toả quạt. */
const nipa = (seed: number, n: number) => (g: G, w: number, h: number) => {
  const r = dice(seed);
  for (let i = 0; i < n; i++) {
    const back = 1 - i / n, s = (r() - 0.5) * 2, x0 = w / 2 + s * w * 0.3, a = 1.57 - s * 0.62 + (r() - 0.5) * 0.3, L = h * (0.66 + r() * 0.3) * (1 - Math.abs(s) * 0.18), c = Math.cos(a), sn = Math.sin(a), bend = c * L * 0.34;
    const at = (u: number) => [x0 + c * L * u + bend * u * u, h - sn * L * u + L * 0.16 * u ** 3], tone = 0.25 + (1 - back) * 0.4;
    for (let k = 2; k <= 22; k++) { const u = k / 22, p = at(u), l = h * 0.15 * Math.sin(3.14 * (0.1 + 0.82 * u)) ** 0.7; for (const e of [-1, 1]) { const q = Math.atan2(-sn, c + 0.68 * c * u) + e * 0.72; g.strokeStyle = css([30, 48, 18], [146, 164, 74], clamp(tone + u * 0.2 + e * 0.1)); g.lineWidth = 5.4; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.cos(q) * l, p[1] + Math.sin(q) * l + l * 0.12); g.stroke(); } }
    g.strokeStyle = '#a8a662'; g.lineWidth = 2.4; g.beginPath(); for (let k = 0; k <= 10; k++) { const p = at(k / 10); if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.stroke();
  }
};
/** Đước: rễ chống cong xuống bùn, tán dày bóng. */
const mangrove = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed);
  for (let i = 0; i < 46; i++) { const x = w * (0.14 + r() * 0.72), y = h * (0.58 + r() * 0.12), d = (r() - 0.5) * w * 0.16; g.strokeStyle = css([44, 34, 26], [124, 102, 80], r()); g.lineWidth = 2 + r() * 3.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + d * 0.8, y + h * 0.06, x + d, h); g.stroke(); }
  for (let i = 0; i < 30; i++) { const x = w * (0.12 + r() * 0.76), e = Math.min(1, Math.min(x, w - x) / (w * 0.24)), y = h * (0.62 - (0.1 + r() * 0.42) * (0.5 + 0.5 * e)); puff(g, r, x, y, w * 0.085, h * 0.11, SWAMP[0], SWAMP[1], 6, 0.1 - (y / h - 0.35) * 0.5); }
};
/** Phi lao: tán thưa, lá kim rủ. */
const casuarina = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed), cx = w / 2; limb(g, cx, h, cx + 6, h * 0.08, 11, '#5e4c3c', 5);
  for (let i = 0; i < 88; i++) {
    const q = Math.sqrt(r()), y = h * (0.07 + q * 0.66), half = w * 0.4 * Math.sin(Math.min(1, 0.14 + q) * 2.3) * (0.4 + r() * 0.65), s = r() < 0.5 ? -1 : 1, ex = cx + s * half, ey = y - half * 0.24; limb(g, cx + 3, y, ex, ey, 2, '#54473a');
    for (let k = 0; k < 16; k++) { const u = 0.25 + r() * 0.8, bx = cx + (ex - cx) * u, by = y + (ey - y) * u, l = 16 + r() * 18, a = 1.57 + (r() - 0.5) * 1.5; g.strokeStyle = css([40, 56, 36], [122, 142, 88], clamp(0.62 - q * 0.4 + (k / 16 - 0.5) * 0.3)); g.lineWidth = 3.6; g.beginPath(); g.moveTo(bx, by - 5); g.lineTo(bx + Math.cos(a) * l * 0.6, by + Math.sin(a) * l * 0.62); g.stroke(); }
  }
};
/** Cỏ, lau: lá mảnh cong từ gốc. */
const reeds = (seed: number, n: number, dark: C3, light: C3, plume = 0) => (g: G, w: number, h: number) => {
  const r = dice(seed);
  for (let i = 0; i < n; i++) {
    const x = w * (0.05 + r() * 0.9), e = Math.min(1, Math.min(x, w - x) / (w * 0.22)), l = h * (0.35 + r() * 0.6) * (0.4 + 0.6 * e), d = (r() - 0.5) * h * 0.5, x1 = Math.min(w - 3, Math.max(3, x + d)), hot = r() < plume;
    if (i % 2) continue; g.strokeStyle = css(dark, light, clamp(0.12 + (i / n) * 0.76)); g.lineWidth = 3.6 + r() * 2.4; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + d * 0.2, h - l * 0.8, x1, h - l); g.stroke();
    if (hot) { g.fillStyle = css([150, 128, 96], [226, 212, 184], r()); for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(x1 + d * 0.02 * k, h - l + k * 3 - 6, 2.4, 4, 0.3, 0, 7); g.fill(); } }
  }
};
/** Đám sen: lá tròn đứng cao thấp, vài bông hồng. */
const lotus = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed), L = Array.from({ length: 64 }, () => [w * (0.06 + r() * 0.88), h * (0.28 + r() * 0.58), 0.6 + r() * 0.5, r()]).sort((a, b) => a[1] - b[1]);
  for (const [x, y, s, q] of L) {
    g.strokeStyle = '#5c7040'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, h); g.stroke();
    if (q < 0.16) { for (let p = 0; p < 7; p++) { const a = 3.5 + (p / 6) * 2.4; g.fillStyle = css([206, 92, 128], [250, 206, 216], 0.3 + r() * 0.6); g.beginPath(); g.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 7 - 3, 3.6, 8, a + 1.57, 0, 7); g.fill(); } continue; }
    g.fillStyle = css([40, 68, 34], [128, 160, 84], clamp(0.3 + y / h * 0.35 + (r() - 0.5) * 0.4)); g.beginPath(); g.ellipse(x, y, 20 * s, 7.5 * s, (r() - 0.5) * 0.5, 0, 7); g.fill();
    g.strokeStyle = 'rgba(190,206,140,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 14 * s, y); g.lineTo(x + 14 * s, y); g.stroke();
  }
};
/** Tàu lá dừa nằm ngang cho cây dừa dựng khối: gốc bên trái, ngọn bên phải. */
const frond = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed), c = h / 2;
  for (let i = 0; i < 31; i++) { const u = 0.05 + (i / 31) * 0.93, x = w * u, l = h * 0.5 * Math.sin(3.14 * (0.14 + 0.8 * u)) ** 0.75; for (const e of [-1, 1]) { g.strokeStyle = css([34, 56, 20], [150, 172, 72], clamp(0.5 + e * 0.14)); g.lineWidth = 9.6; g.beginPath(); g.moveTo(x, c); g.quadraticCurveTo(x + l * 0.32, c + e * l * 0.6, x + l * 0.72, c + e * l * (0.93 + r() * 0.06)); g.stroke(); } }
  g.strokeStyle = '#a9a35c'; for (let i = 0; i < 12; i++) { g.lineWidth = 7 - i * 0.5; g.beginPath(); g.moveTo((w * i) / 12.2, c); g.lineTo((w * (i + 1)) / 12.2, c); g.stroke(); }
};
/** Thuyền câu gỗ nhìn ngang: mạn sơn, mắt thuyền, ca bin, cột đèn câu. */
const boat = (hull: string, trim: string, cabin: string) => (g: G, w: number, h: number) => {
  const y = h * 0.62, b = h * 0.97, X = (t: number) => w * t;
  g.fillStyle = hull; g.beginPath(); g.moveTo(X(0.04), y - h * 0.12); g.quadraticCurveTo(X(0.5), y + h * 0.12, X(0.97), y - h * 0.24); g.lineTo(X(0.86), b); g.lineTo(X(0.13), b); g.closePath(); g.fill();
  g.strokeStyle = trim; g.lineWidth = 6; g.beginPath(); g.moveTo(X(0.045), y - h * 0.1); g.quadraticCurveTo(X(0.5), y + h * 0.14, X(0.965), y - h * 0.215); g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(X(0.12), b - h * 0.09, X(0.75), h * 0.09); g.fillStyle = '#f4f1e4'; g.beginPath(); g.ellipse(X(0.86), y + h * 0.08, 6, 4, -0.3, 0, 7); g.fill(); g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(X(0.863), y + h * 0.08, 2, 0, 7); g.fill();
  g.fillStyle = cabin; g.fillRect(X(0.2), y - h * 0.3, X(0.28), h * 0.33); g.fillStyle = trim; g.fillRect(X(0.17), y - h * 0.35, X(0.35), h * 0.06); g.fillStyle = '#26343c'; for (const t of [0.23, 0.31, 0.39]) g.fillRect(X(t), y - h * 0.24, X(0.05), h * 0.11);
  g.strokeStyle = '#54483c'; g.lineWidth = 3.4; for (const [t, k] of [[0.56, 0.56], [0.34, 0.55]] as const) { g.beginPath(); g.moveTo(X(t), y); g.lineTo(X(t), y - h * k); g.stroke(); } g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(0.34), y - h * 0.53); g.lineTo(X(0.56), y - h * 0.54); g.lineTo(X(0.93), y - h * 0.2); g.stroke();
};

export type Cell = readonly [x: number, y: number, w: number, h: number, draw: (g: G, w: number, h: number) => void];
const GRASS: [C3, C3] = [[44, 58, 22], [150, 158, 78]];
const SHEETS = {
  hue: {
    pine0: [0, 0, 256, 512, pine(3, 0.42, 0.42)], pine1: [256, 0, 256, 512, pine(8, 0.36, 0.3)], pine2: [512, 0, 256, 512, pine(14, 0.44, 0.5)],
    tree0: [768, 0, 256, 256, broad(5, FOREST, 0.14)], tree1: [768, 256, 256, 256, broad(11, LUSH, 0.18)],
    wood0: [0, 512, 512, 256, canopy(21, FOREST, 0.15)], wood1: [512, 512, 512, 256, canopy(27, LUSH, 0.05)], pines: [0, 768, 512, 256, canopy(33, FOREST, 0.85)], grass: [512, 768, 512, 256, reeds(41, 420, GRASS[0], GRASS[1], 0.06)],
  },
  ha_noi: {
    bamboo0: [0, 0, 384, 512, bamboo(4, 24)], bamboo1: [384, 0, 384, 512, bamboo(9, 19)], areca: [768, 0, 256, 512, areca(6)],
    tree: [0, 512, 256, 256, broad(17, LUSH)], banana: [256, 512, 256, 256, banana(8)], reed: [512, 512, 512, 128, reeds(43, 300, GRASS[0], GRASS[1], 0.12)], lotus: [512, 640, 512, 128, lotus(12)],
    hedge: [0, 768, 512, 256, canopy(37, [[26, 42, 16], [142, 156, 70]], 0.4)], grove: [512, 768, 512, 256, canopy(39, LUSH, 0, 0.16)],
  },
  sai_gon: {
    coco0: [0, 0, 256, 512, coconut(5, 0.7)], tall: [256, 0, 256, 512, tallTree(4)], nipa0: [512, 0, 512, 256, nipa(7, 26)], frond: [512, 256, 512, 128, frond(8)], reed: [512, 384, 512, 128, reeds(53, 320, GRASS[0], GRASS[1], 0.1)],
    mangrove: [0, 512, 512, 256, mangrove(9)], tree: [512, 512, 256, 256, broad(23, SWAMP)], banana: [768, 512, 256, 256, banana(13)],
    grove: [0, 768, 512, 256, canopy(47, SWAMP, 0, 0.42)], bank: [512, 768, 512, 256, canopy(49, SWAMP, 0, 0.06)],
  },
  da_nang: {
    coco0: [0, 0, 256, 512, coconut(3, 0.8)], coco1: [256, 0, 256, 512, coconut(10, -0.4)], coco2: [512, 0, 256, 512, coconut(18, 0.25)], pine: [768, 0, 256, 512, casuarina(6)],
    frond: [0, 512, 512, 128, frond(4)], bush: [0, 640, 512, 128, reeds(45, 330, [46, 64, 30], [146, 160, 84])], boat0: [512, 512, 256, 256, boat('#2f6f9e', '#c8452e', '#d9cfae')], boat1: [768, 512, 256, 256, boat('#3d7a5a', '#d8a638', '#b9c7c4')],
    wood: [0, 768, 512, 256, canopy(51, LUSH)], tree: [512, 768, 256, 256, broad(29, LUSH)],
  },
} satisfies Record<string, Record<string, Cell>>;
export type SheetId = keyof typeof SHEETS;
/** Tờ ảnh lá khai báo ở nơi khác (cây trong phố: trees/leafArt.ts), dùng chung cách vẽ dần và làm sạch viền ở đây. */
const EXTRA: Record<string, Record<string, Cell>> = {};
export function registerSheet(id: string, cells: Record<string, Cell>): SheetId { EXTRA[id] = cells; return id as SheetId; }
const cellsOf = (id: SheetId) => ((SHEETS as Record<string, unknown>)[id] ?? EXTRA[id]) as Record<string, Cell>;

/** UV [u0, v0, u1, v1] của một ô (v0 ở chân cây). */
export const cellUv = <M extends SheetId>(map: M, id: keyof (typeof SHEETS)[M]): number[] => { const [x, y, w, h] = cellsOf(map)[id as string]; return [(x + 4) / W, 1 - (y + h - 1.5) / W, (x + w - 4) / W, 1 - (y + 10) / W]; };

const done = new Map<SheetId, THREE.DataTexture>(), half = new Map<SheetId, { g: G; left: string[] }>();
/** Vẽ một ô còn thiếu; `false` khi các ô đã vẽ đủ. */
function drawNext(map: SheetId) {
  if (done.has(map)) return false;
  let s = half.get(map);
  if (!s) { const c = document.createElement('canvas'); c.width = c.height = W; half.set(map, s = { g: c.getContext('2d', { willReadFrequently: true })!, left: Object.keys(cellsOf(map)) }); }
  const id = s.left.shift(); if (!id) return false;
  const [x, y, w, h, draw] = cellsOf(map)[id], g = s.g;
  g.save(); g.beginPath(); g.rect(x + 1, y + 1, w - 2, h - 2); g.clip(); g.translate(x, y); draw(g, w, h); g.restore();
  return true;
}
/** Ảnh cây của map; điểm trong suốt được tô màu trung bình của ô để nhìn xa không viền đen. */
export function leafSheet(map: SheetId): THREE.DataTexture {
  const old = done.get(map); if (old) return old;
  if (typeof document === 'undefined') return new THREE.DataTexture(new Uint8Array(4), 1, 1);   // test chạy ngoài trình duyệt
  while (drawNext(map)) { /* vẽ nốt các ô */ }
  const { g } = half.get(map)!, s = g.getImageData(0, 0, W, W).data, o = new Uint8Array(W * W * 4);
  for (const [x0, y0, w, h] of Object.values(cellsOf(map))) {
    let R = 0, G2 = 0, B = 0, n = 0;
    for (let y = y0; y < y0 + h; y += 2) for (let x = x0; x < x0 + w; x += 2) { const i = (y * W + x) * 4; if (s[i + 3] > 128) { R += s[i]; G2 += s[i + 1]; B += s[i + 2]; n++; } }
    n = n || 1; R /= n; G2 /= n; B /= n;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = (y * W + x) * 4, j = ((W - 1 - y) * W + x) * 4, a = s[i + 3], k = a / 255; o[j] = s[i] * k + R * (1 - k); o[j + 1] = s[i + 1] * k + G2 * (1 - k); o[j + 2] = s[i + 2] * k + B * (1 - k); o[j + 3] = a; }
  }
  const t = new THREE.DataTexture(o, W, W, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  done.set(map, t); half.delete(map);
  return t;
}
/** Các bước vẽ sẵn ảnh cây dưới màn hình chờ, mỗi bước một ô. */
export const leafSteps = (map: SheetId): (() => unknown)[] => [...Object.keys(cellsOf(map)).map(() => () => drawNext(map)), () => leafSheet(map)];
