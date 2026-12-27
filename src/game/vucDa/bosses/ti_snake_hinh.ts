import * as THREE from 'three';
import { bulong, buou, dai, hon, Khung, may, SIDES, tam, tien, tru, vong, type Bind, type Nan } from './ty_rat_khung';

/**
 * Khuôn Tỵ · Xà Hậu Tam Ảnh: hổ mang chúa vảy ngọc, giáp đồng vàng. Cả thân nặn duỗi thẳng theo +Z (đầu ở z = 0, chót đuôi ở cuối, lưng +Y, bụng −Y),
 * gắn vào chuỗi đốt c0…c35; ti_snake.ts đặt các đốt đó theo đường cong nên cuộn, vươn cổ, trườn đều dùng chung một lưới.
 */
export const DOT = 36, KHUC = 0.6, LINH = 10, LK = 0.55;
const JADE = 0x1b5a42, JADE2 = 0x2b7c58, DEEP = 0x0f3429, DARK = 0x0a1f1a, CREAM = 0xc9bd86, CREAM2 = 0xa8985f, BRONZE = 0x6b4f28, GOLD = 0xb48636, GILT = 0xecca7e, RED = 0x7a1a26, RED2 = 0x4e0f1a, BONE = 0xf0e4c0, EYE = 0x1fb84a, EYE2 = 0x6cf07a, HOT = 0xf26a0c, HOT2 = 0xffc040;
const G: [number, number][] = [[0, 0.4], [1, 0.47], [3, 0.52], [6, 0.58], [9, 0.64], [12, 0.6], [15, 0.46], [18, 0.27], [20.6, 0.12], [21.6, 0.07]];
/** Bán kính thân cách đầu `s` mét. */
export const day = (s: number) => { for (let i = 1; i < G.length; i++) if (s <= G[i][0]) { const [a, r] = G[i - 1], [b, q] = G[i]; return r + ((q - r) * (s - a)) / (b - a); } return 0.07; };
const linh = (n: string, e: number): Bind => ({ ...Object.fromEntries(Array.from({ length: LINH }, (_, i) => [n + i, [e * 8, 0, i * LK] as [number, number, number]])), [n + 'H']: [e * 8, 0, 0], [n + 'J']: [e * 8, -0.1, -0.05, n + 'H'] });
export const BONES: Bind = {
  ...Object.fromEntries(Array.from({ length: DOT }, (_, i) => ['c' + i, [0, 0, i * KHUC] as [number, number, number]])),
  head: [0, 0.05, -0.1], jaw: [0, -0.16, -0.15, 'head'], luoi: [0, -0.12, -0.9, 'jaw'], mu: [0, 0.5, -0.35, 'head'],
  bL: [-0.34, 0.04, 1.8, 'c3'], bR: [0.34, 0.04, 1.8, 'c3'],
  // giáp ngực ba pha (y1 ống nọc, y2 đốt bụng, y3 mắt dọc) và hai cánh nắp của mỗi cái
  y1: [0, 0, 0], y1a: [-0.1, 0, -0.6, 'y1'], y1b: [0.1, 0, -0.6, 'y1'], y2: [0, 0, 0], y2a: [0, 0.1, -0.6, 'y2'], y2b: [0, -0.1, -0.6, 'y2'], y3: [0, 0, 0], y3a: [-0.1, 0, -0.62, 'y3'], y3b: [0.1, 0, -0.62, 'y3'],
  daL: [-0.5, 0, 2.4, 'c4'], daR: [0.5, 0, 2.4, 'c4'], ...linh('l', -1), ...linh('r', 1),
};
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), _n = v(0, 0, 0), _p = v(0, 0, 0), _q = v(0, 0, 0);
/** Tam giác luôn quay mặt về phía `o`. */
function mat(s: Nan, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, o: THREE.Vector3, hex: number) { _n.crossVectors(_p.subVectors(b, a), _q.subVectors(c, a)); if (_n.dot(o) >= 0) s.triangle(a, b, c, hex); else s.triangle(a, c, b, hex); }
const chuoi = (i: number) => [i - 1, i, i + 1, i + 2].filter((j) => j >= 0 && j < DOT).map((j) => 'c' + j);

function than(k: Khung) {
  // lõi thân chia khúc 6 đốt để tính trọng số nhanh; chỗ nối nằm dưới vảy
  for (let a = 0; a < DOT; a += 6) { const s = k.part('than', Array.from({ length: 8 }, (_, i) => a - 1 + i).filter((i) => i >= 0 && i < DOT).map((i) => 'c' + i), { at: [0, 0, 0], r: 0.32 }); s.sweep(DARK, Array.from({ length: 7 }, (_, i) => { const z = (a + i) * KHUC, r = day(z) * 0.95; return [0, 0, z, r, r] as [number, number, number, number, number]; }), [1, 0, 0], 10, 1); }
  let row = 0;
  for (let i = 0; i < DOT; i++) {
    const p = k.part('than', chuoi(i), { at: [0, 0, 0], r: 0.32 }), rows = i < 30 ? 2 : 3;
    for (let j = 0; j < rows; j++, row++) {
      const z = (i + j / rows) * KHUC, l = KHUC / rows, R = day(z), N = i > 29 ? 6 : 9, band = Math.floor(row / 5) % 4 === 0;
      // vảy hình thoi gồ sống, lợp chồng về phía đuôi
      for (let q = 0; q < N; q++) {
        const da = 4.1 / N, a = -2.05 + (q + (row % 2 ? 0.75 : 0.25)) * da, w = da * 0.6, at = (g: number, r: number, zz: number) => v(Math.sin(g) * r, Math.cos(g) * r, zz), o = v(Math.sin(a), Math.cos(a), 0);
        const a0 = at(a, R * 0.95, z - l * 0.45), a1 = at(a - w, R * 0.98, z + l * 0.35), a2 = at(a + w, R * 0.98, z + l * 0.35), a3 = at(a, R * 1.09 + 0.02, z + l * 1.4), m = at(a, R * 1.13 + 0.025, z + l * 0.45), c = band ? ((q + row) % 3 ? DEEP : GOLD) : (q * 7 + row * 3) % 5 ? JADE : JADE2, c2 = band ? BRONZE : DEEP;
        mat(p, a0, a1, m, o, c); mat(p, a0, a2, m, o, c); mat(p, a1, a3, m, o, c2); mat(p, a2, a3, m, o, (q + row) % 4 ? JADE : JADE2);
      }
      // phiến bụng
      const g = [-0.98, -0.5, 0, 0.5, 0.98]; for (let q = 0; q < 4; q++) { const f = (x: number, r: number, zz: number) => v(Math.sin(x) * r, -Math.cos(x) * r, zz), o = v(Math.sin((g[q] + g[q + 1]) / 2), -Math.cos((g[q] + g[q + 1]) / 2), 0), A = f(g[q], R * 1.0, z), B = f(g[q + 1], R * 1.0, z), C = f(g[q], R * 1.1 + 0.02, z + l * 0.95), D = f(g[q + 1], R * 1.1 + 0.02, z + l * 0.95), c = q === 0 || q === 3 ? CREAM2 : CREAM; mat(p, A, B, C, o, c); mat(p, B, C, D, o, c); mat(p, C, D, f(g[q], R * 0.95, z + l), v(0, 0, 1), BRONZE); mat(p, D, f(g[q], R * 0.95, z + l), f(g[q + 1], R * 0.95, z + l), v(0, 0, 1), BRONZE); }
    }
    // giáp sống lưng bằng đồng và đai ôm thân
    if (i > 4 && i < 32 && i % 2) { const z = i * KHUC, R = day(z), f = R / 0.6; tam(p, [0, R * 1.02, z - 0.3 * f], [0, 0.1 * f, 0.95 * f], [0, 1, 0], 0.62 * f, 0.08 * f, [[-0.5, 0], [-0.62, 0.45], [-0.3, 0.8], [0, 1.08], [0.3, 0.8], [0.62, 0.45], [0.5, 0], [0, -0.12]], i % 4 === 1 ? BRONZE : 0x45483a, GILT, 1.7); p.sweep(GILT, [[0, R * 1.1, z - 0.05 * f, 0.07 * f, 0.1 * f], [0, R * 1.1 + 0.22 * f, z + 0.18 * f, 0.05 * f, 0.08 * f], [0, R * 1.1 + 0.36 * f, z + 0.52 * f, 0.005]], [1, 0, 0], 6, 2); }
    if (i === 11 || i === 17 || i === 23 || i === 28) { const z = (i + 0.5) * KHUC, R = day(z); dai(k.part('than', 'c' + i, { at: [0, 0, 0] }), (n) => (n === 2 ? BRONZE : GILT), [0, 0, z], [0, 0, 1], R * 1.08, 0.36, 0.07, 14); for (const a of [-1.1, 0.0, 1.1]) buou(p, a ? 0x2f9c5c : GILT, [Math.sin(a) * (R * 1.08 + 0.08), Math.cos(a) * (R * 1.08 + 0.08), z], [0.09, 0.09, 0.12], [0, 0, 0], 6); }
  }
  // chót đuôi: chuông vòng đồng rồi mũi giáo
  const t = k.part('than', 'c35', { at: [0, 0, 0] }), z = 35 * KHUC; for (let i = 0; i < 5; i++) tien(t, [[0.05, -0.12], [0.24 - i * 0.025, -0.06], [0.2 - i * 0.025, 0.07], [0.05, 0.1]], (n) => (n === 1 ? GOLD : GILT), [0, 0, z + 0.05 + i * 0.17], [0, 0, 1], 9);
  t.sweep(GILT, [[0, 0, z + 0.8, 0.07, 0.07], [0, 0.03, z + 1.0, 0.2, 0.05], [0, 0.08, z + 1.35, 0.13, 0.04], [0, 0.16, z + 1.85, 0.004]], [1, 0, 0], 4, 2);
}

function dau(k: Khung) {
  const s = k.part('than', 'head'), j = k.part('than', 'jaw'), e1 = k.part('than', 'head', { light: 'mat' });
  s.sweep((u) => (Math.floor(u * 14) % 2 ? DEEP : JADE), [[0, 0, 0.5, 0.42, 0.42], [0, 0.12, 0.1, 0.72, 0.46], [0, 0.14, -0.4, 0.78, 0.43], [0, 0.07, -0.95, 0.58, 0.33], [0, 0.0, -1.4, 0.42, 0.24], [0, -0.03, -1.66, 0.26, 0.14], [0, -0.03, -1.74, 0.02]], [1, 0, 0], 14, 3);
  buou(s, 0x5e1420, [0, -0.16, -0.75], [0.5, 0.1, 0.8]);
  // tấm khiên trên sọ: các mảng ghép có gờ
  tam(s, [0, 0.33, -1.42], [0, 0.2, 0.62], [0, 1, -0.2], 0.5, 0.05, [[-0.3, 0], [-0.55, 0.6], [-0.4, 1], [0.4, 1], [0.55, 0.6], [0.3, 0]], JADE2, DEEP, 1.5); tam(s, [0, 0.52, -0.78], [0, 0.07, 0.62], [0, 1, -0.05], 0.55, 0.06, [[-0.4, 0], [-0.56, 0.5], [0, 1.1], [0.56, 0.5], [0.4, 0]], JADE, GOLD, 1.5);
  for (const e of SIDES) {
    tam(s, [e * 0.3, 0.55, -0.35], [e * 0.1, -0.04, 0.6], [e * 0.4, 1, 0], 0.5, 0.06, [[-0.45, 0], [-0.55, 0.6], [0, 1.1], [0.55, 0.6], [0.45, 0]], JADE2, DEEP, 1.4); tam(s, [e * 0.66, 0.36, -0.25], [e * 0.02, -0.06, 0.6], [e, 0.45, 0], 0.42, 0.06, [[-0.5, 0], [-0.5, 0.7], [0, 1.1], [0.5, 0.7], [0.5, 0]], JADE, DEEP, 1.4);
    // gờ mày vàng xếch, hốc mắt, mắt khe
    s.sweep((u) => (u > 0.75 ? GILT : GOLD), [[e * 0.2, 0.32, -1.36, 0.05, 0.05], [e * 0.44, 0.42, -1.02, 0.12, 0.09], [e * 0.68, 0.5, -0.62, 0.13, 0.09], [e * 0.86, 0.66, -0.15, 0.08, 0.06], [e * 0.98, 0.92, 0.3, 0.005]], [1, 0, 0], 7, 3); s.sweep(GOLD, [[e * 0.46, 0.05, -1.26, 0.03], [e * 0.68, 0.09, -0.95, 0.05], [e * 0.78, 0.19, -0.55, 0.045], [e * 0.76, 0.4, -0.36, 0.02]], [1, 0, 0], 6, 2);
    buou(s, 0x07100d, [e * 0.55, 0.25, -0.86], [0.1, 0.14, 0.25], [0, e * -0.35, 0], 10); e1.sweep((u) => (u > 0.3 && u < 0.7 ? EYE2 : EYE), [[e * 0.52, 0.14, -1.2, 0.01], [e * 0.64, 0.21, -1.0, 0.075, 0.11], [e * 0.72, 0.29, -0.76, 0.07, 0.11], [e * 0.76, 0.4, -0.5, 0.01]], [1, 0, 0], 8, 2); s.sweep(0x050807, [[e * 0.72, 0.13, -0.92, 0.02], [e * 0.76, 0.25, -0.9, 0.025, 0.035], [e * 0.73, 0.38, -0.87, 0.015]], [1, 0, 0], 5, 1);
    buou(s, 0x07100d, [e * 0.2, 0.08, -1.62], [0.05, 0.05, 0.06], [0, 0, 0], 7);
    // vảy môi, răng, nanh
    for (let i = 0; i < 6; i++) { const u = i / 5, x = 0.34 + 0.4 * Math.sin(u * 1.5), z = -1.55 + u * 1.35; tam(s, [e * x, 0.06, z], [0, -0.2, 0], [e, 0, -0.35 + u * 0.3], 0.27, 0.035, [[-0.5, 0], [-0.46, 0.9], [0.46, 0.9], [0.5, 0]], i % 2 ? CREAM : CREAM2, DEEP, 1.4); if (i < 5) { s.sweep(BONE, [[e * (x - 0.09), -0.12, z + 0.1, 0.045], [e * (x - 0.1), -0.32, z + 0.13, 0.004]], [1, 0, 0], 5, 1); j.sweep(BONE, [[e * (x - 0.16), 0.02, z + 0.3, 0.04], [e * (x - 0.17), 0.21, z + 0.31, 0.004]], [1, 0, 0], 5, 1); } }
    s.sweep(BONE, [[e * 0.27, -0.08, -1.42, 0.09], [e * 0.3, -0.42, -1.5, 0.08], [e * 0.28, -0.75, -1.4, 0.045], [e * 0.26, -0.95, -1.27, 0.004]], [1, 0, 0], 7, 3); vong(s, GILT, 0.09, 0.03, [e * 0.27, -0.16, -1.44], [0, 1, 0.1], 10, 4);
    // gai má, khuyên và chuỗi ngọc
    for (let i = 0; i < 3; i++) s.sweep(i % 2 ? GOLD : GILT, [[e * 0.68, 0.18 - i * 0.16, 0.02, 0.09], [e * 0.86, 0.2 - i * 0.2, 0.32, 0.06], [e * (1.02 - i * 0.05), 0.26 - i * 0.26, 0.66, 0.004]], [0, 1, 0], 6, 2);
    vong(s, GILT, 0.1, 0.025, [e * 0.8, -0.22, -0.05], [0, 0, 1], 12, 4); vong(s, GOLD, 0.08, 0.022, [e * 0.8, -0.4, -0.05], [1, 0, 0], 10, 4); buou(s, 0x2f9c5c, [e * 0.8, -0.62, -0.05], [0.09, 0.16, 0.07], [0, 0, 0], 8); vong(s, GILT, 0.12, 0.022, [e * 0.8, -0.6, -0.05], [0, 0, 1], 12, 4);
  }
  j.sweep(JADE, [[0, -0.02, 0.35, 0.5, 0.14], [0, -0.07, -0.2, 0.6, 0.15], [0, -0.05, -0.8, 0.46, 0.13], [0, 0, -1.26, 0.3, 0.1], [0, 0.03, -1.44, 0.03]], [1, 0, 0], 12, 2); buou(j, 0x8a2434, [0, 0.05, -0.55], [0.42, 0.06, 0.72]);
  for (let i = 0; i < 5; i++) j.sweep(i % 2 ? CREAM2 : CREAM, [[-0.42 + i * 0.03, -0.12, -0.05 - i * 0.24, 0.12, 0.03], [0, -0.23 + i * 0.02, -0.05 - i * 0.24, 0.14, 0.04], [0.42 - i * 0.03, -0.12, -0.05 - i * 0.24, 0.12, 0.03]], [0, 0, 1], 5, 2);
  // lưỡi chẻ
  const l = k.part('than', 'luoi'); l.sweep(0xb03448, [[0, 0.1, 0.3, 0.08, 0.03], [0, 0.12, -0.3, 0.07, 0.025], [0, 0.04, -0.75, 0.06, 0.02]], [1, 0, 0], 6, 2); for (const e of SIDES) l.sweep(0xc84a5a, [[e * 0.02, 0.05, -0.7, 0.045, 0.02], [e * 0.1, -0.06, -1.0, 0.03, 0.015], [e * 0.24, -0.08, -1.3, 0.004]], [1, 0, 0], 5, 2);
  // vương miện: đai trán có từ đầu, tháp nhiều tầng chỉ pha 3
  const m = k.part('than', 'mu'); for (let i = -3; i <= 3; i++) { const a = i * 0.42, h = 0.52 - Math.abs(i) * 0.09; m.sweep(i % 2 ? GOLD : GILT, [[Math.sin(a) * 0.5, 0, 0.2 - Math.cos(a) * 0.42, 0.11, 0.05], [Math.sin(a) * 0.58, h * 0.55, 0.22 - Math.cos(a) * 0.46, 0.12, 0.045], [Math.sin(a) * 0.55, h, 0.3 - Math.cos(a) * 0.4, 0.005]], [Math.cos(a), 0, Math.sin(a)], 6, 2); }
  m.sweep(GOLD, Array.from({ length: 9 }, (_, i) => { const a = -1.5 + i * 0.375; return [Math.sin(a) * 0.55, 0.0, 0.2 - Math.cos(a) * 0.47, 0.06, 0.06] as [number, number, number, number, number]; }), [0, 1, 0], 6, 1); buou(m, 0x36b46a, [0, 0.14, -0.32], [0.1, 0.14, 0.07], [0, 0, 0], 8);
  const c = k.part('g3', 'mu'); for (let i = 0; i < 4; i++) { const r = 0.46 - i * 0.1, y = 0.08 + i * 0.27; tien(c, [[r, 0], [r + 0.07, 0.05], [r + 0.03, 0.12], [r - 0.08, 0.28]], (n) => [GOLD, GILT, BRONZE][n], [0, y, 0.18], [0, 1, 0], 14); for (let n = 0; n < 8; n++) { const a = n * 0.785 + i * 0.39, x = Math.sin(a), z = Math.cos(a); c.sweep(GILT, [[x * r, y + 0.04, 0.18 + z * r, 0.06, 0.04], [x * (r + 0.13), y + 0.2, 0.18 + z * (r + 0.13), 0.004]], [z, 0, -x], 4, 1); } } tien(c, [[0.12, 1.1], [0.15, 1.2], [0.05, 1.4], [0.07, 1.46], [0.01, 1.8]], GILT, [0, 0, 0.18], [0, 1, 0], 8);
}

/** Mang bành: mặt trước da sẫm có gân và hoa văn mây, mặt sau lợp vảy, viền vàng treo ngọc. */
function mang(k: Khung) {
  const N = 9, zi = (i: number) => -1.55 + i * 0.4, w = (i: number) => [0.2, 0.75, 1.12, 1.32, 1.36, 1.24, 0.96, 0.6, 0.16][i];
  for (const e of SIDES) {
    const s = k.part('than', e < 0 ? 'bL' : 'bR'), up = v(0, 1, 0), dn = v(0, -1, 0), P = (i: number, u: number, y: number) => v(e * w(i) * u, y + Math.sin(u * 2.2) * -0.2 * w(i), zi(i) + u * 0.12);
    for (let i = 0; i + 1 < N; i++) for (let j = 0; j < 4; j++) { const a = j / 4, b = (j + 1) / 4, f = (y: number, o: THREE.Vector3, c: number) => { mat(s, P(i, a, y), P(i, b, y), P(i + 1, a, y), o, c); mat(s, P(i, b, y), P(i + 1, a, y), P(i + 1, b, y), o, c); }; f(-0.05, dn, j === 3 ? 0x2c6a50 : (i + j) % 2 ? 0x1a4a3c : 0x153c32); f(0.05, up, DARK); }
    for (let i = 0; i + 1 < N; i++) for (let j = 0; j < 4; j++) { const u = 0.12 + j * 0.23, q = P(i, u, 0.06), W = w(i) / Math.max(w(3), 0.1); tam(s, [q.x, q.y, q.z - 0.05], [e * 0.1, 0.05, 0.52], [e * u * 0.2, 1, 0], 0.36 * Math.max(0.35, W), 0.045, [[-0.45, 0], [-0.55, 0.55], [0, 1.05], [0.55, 0.55], [0.45, 0]], (i + j) % 3 ? JADE : JADE2, j === 3 ? GOLD : DEEP, 1.5); }
    // gân và viền
    for (const i of [1, 3, 5, 7]) s.sweep(GOLD, [0.02, 0.35, 0.7, 1].map((u) => { const q = P(i, u, -0.07); return [q.x, q.y, q.z, 0.028, 0.03] as [number, number, number, number, number]; }), [0, 0, 1], 5, 2);
    s.sweep((u) => (Math.floor(u * 22) % 4 ? GOLD : GILT), Array.from({ length: N }, (_, i) => { const q = P(i, 1, 0); return [q.x, q.y, q.z, 0.085, 0.07] as [number, number, number, number, number]; }), [1, 0, 0], 7, 2);
    for (let i = 1; i < N - 1; i++) { const q = P(i, 1.0, 0); s.sweep(i % 2 ? GILT : GOLD, [[q.x, q.y, q.z, 0.08, 0.05], [q.x + e * 0.17, q.y - 0.02, q.z + 0.03, 0.06, 0.04], [q.x + e * 0.33, q.y + 0.03, q.z - 0.1, 0.004]], [0, 0, 1], 5, 2); }
    const o = P(3, 0.6, -0.09), g = k.part('than', e < 0 ? 'bL' : 'bR', { light: 'ngoc' }); may(s, GILT, [o.x, o.y, o.z + 0.1], [e, 0, 0], [0, 0, 1], 0.32, 1, 0.034); may(s, GILT, [o.x + e * 0.05, o.y, o.z + 0.85], [e, 0, 0], [0, 0, -1], 0.24, 1, 0.03); vong(s, GILT, 0.15, 0.035, [o.x + e * 0.08, o.y - 0.02, o.z - 0.42], [0, 1, 0], 14, 5); buou(g, EYE, [o.x + e * 0.08, o.y - 0.02, o.z - 0.42], [0.11, 0.04, 0.14], [0, 0, 0], 8);
  }
}

/** Giáp ngực: gốc giữa cổ, mặt trước −Z, trên +Y. Mỗi pha một kiểu nắp che lõi khác nhau. */
function nguc(k: Khung) {
  const ring = (s: Nan, y: number, r: number, h: number) => { dai(s, (n) => (n === 2 ? BRONZE : GILT), [0, y, 0], [0, 1, 0], r, h, 0.07, 18); for (let i = 0; i < 6; i++) { const a = 0.6 + i * 0.8; bulong(s, [Math.sin(a) * (r + 0.07), y, -Math.cos(a) * (r + 0.07)], [Math.sin(a), 0, -Math.cos(a)], 0.05, GILT); } };
  // pha 1: ống nọc đứng, hai nửa vỏ đồng mở sang hai bên
  const a = k.part('than', 'y1'), ga = k.part('than', 'y1', { light: 'yeu1' }); ring(a, 0.62, 0.56, 0.16); ring(a, -0.6, 0.56, 0.16);
  tru(ga, HOT, 0.3, 0.3, 0.96, [0, 0, -0.55], [0, 1, 0], 12); for (const y of [-0.34, 0, 0.34]) vong(ga, HOT2, 0.31, 0.045, [0, y, -0.55], [0, 1, 0], 14, 5); for (const y of [-0.52, 0.52]) tien(a, [[0.2, -0.1], [0.37, -0.05], [0.37, 0.05], [0.2, 0.1]], (n) => (n === 1 ? GOLD : GILT), [0, y, -0.55], [0, 1, 0], 12); for (const e of SIDES) a.sweep(GOLD, [[e * 0.2, 0.55, -0.6, 0.05], [e * 0.5, 0.8, -0.5, 0.05], [e * 0.52, 1.1, -0.2, 0.04]], [0, 0, 1], 6, 2);
  for (const e of SIDES) a.sweep((u) => (Math.floor(u * 7) % 2 ? BRONZE : GOLD), [[e * 0.46, 0.6, -0.42, 0.06, 0.2], [e * 0.48, 0, -0.44, 0.06, 0.22], [e * 0.46, -0.6, -0.42, 0.06, 0.2]], [1, 0, 0], 6, 3);
  for (const e of SIDES) { const c = k.part('than', e < 0 ? 'y1a' : 'y1b'); for (let i = 0; i < 3; i++) tam(c, [e * 0.1, 0.5 - i * 0.32, -0.32], [e * 0.06, -0.4, 0], [e * 0.45, 0, -1], 0.52, 0.06, [[-0.5, 0], [-0.55, 0.7], [0, 1.05], [0.55, 0.7], [0.5, 0]], i % 2 ? 0x45483a : BRONZE, GILT, 1.4); may(c, GILT, [e * 0.14, 0, -0.44], [e, 0, 0.3], [0, 1, 0], 0.15, 1, 0.024); }
  // pha 2: đốt bụng thứ ba, hai phiến lật lên và xuống
  const b = k.part('g2', 'y2'), gb = k.part('g2', 'y2', { light: 'yeu2' }); ring(b, 0.78, 0.55, 0.15); ring(b, -0.78, 0.58, 0.15);
  for (let i = 0; i < 3; i++) { gb.sweep((u) => (Math.floor(u * 9) % 3 === 1 ? HOT2 : HOT), Array.from({ length: 7 }, (_, n) => { const g = -0.95 + n * 0.317; return [Math.sin(g) * 0.58, 0.36 - i * 0.36, -Math.cos(g) * 0.58, 0.17, 0.07] as [number, number, number, number, number]; }), [0, 1, 0], 6, 1); } for (const e of SIDES) b.sweep(GILT, [[e * 0.52, 0.72, -0.32, 0.07, 0.05], [e * 0.6, 0, -0.34, 0.09, 0.05], [e * 0.52, -0.72, -0.32, 0.07, 0.05]], [0, 0, 1], 6, 2);
  for (const e of SIDES) { const c = k.part('g2', e < 0 ? 'y2a' : 'y2b'), f = -e; for (let i = -1; i <= 1; i++) tam(c, [i * 0.34, f * 0.55, -0.06 + Math.abs(i) * 0.14], [0, -f * 0.62, 0], [i * 0.5, 0, -1], 0.36, 0.07, [[-0.5, 0], [-0.55, 0.75], [0, 1.1], [0.55, 0.75], [0.5, 0]], i ? 0x45483a : BRONZE, GILT, 1.5); buou(c, 0x2f9c5c, [0, f * 0.34, -0.2], [0.11, 0.13, 0.07], [0, 0, 0], 8); }
  // pha 3: mắt dọc giữa mang, hai mí đồng
  const d = k.part('g3', 'y3'), gd = k.part('g3', 'y3', { light: 'yeu3' }); ring(d, -0.95, 0.58, 0.18); buou(gd, HOT, [0, 0, -0.5], [0.4, 0.64, 0.22], [0, 0, 0], 14); vong(gd, HOT2, 0.24, 0.05, [0, 0, -0.68], [0, 0, 1], 16, 5); buou(d, 0x180a04, [0, 0, -0.68], [0.06, 0.36, 0.07], [0, 0, 0], 8);
  for (const e of SIDES) { d.sweep((u) => (u > 0.4 && u < 0.6 ? GILT : GOLD), [[0, 0.95, -0.52, 0.05], [e * 0.34, 0.56, -0.58, 0.09], [e * 0.5, 0, -0.52, 0.11], [e * 0.34, -0.56, -0.58, 0.09], [0, -0.95, -0.52, 0.05]], [0, 0, 1], 7, 3); for (let i = -1; i <= 1; i++) d.sweep(GILT, [[e * (0.5 - Math.abs(i) * 0.1), i * 0.42, -0.5, 0.07], [e * (0.78 - Math.abs(i) * 0.1), i * 0.6, -0.55, 0.004]], [0, 0, 1], 5, 1); const c = k.part('g3', e < 0 ? 'y3a' : 'y3b'); c.sweep((u) => (Math.floor(u * 9) % 3 ? BRONZE : GOLD), [[e * -0.08, 0.72, 0, 0.03, 0.03], [e * 0.1, 0.36, -0.12, 0.2, 0.07], [e * 0.12, 0, -0.17, 0.25, 0.08], [e * 0.1, -0.36, -0.12, 0.2, 0.07], [e * -0.08, -0.72, 0, 0.03, 0.03]], [1, 0, 0], 8, 3); }
}

function phu(k: Khung) {
  // da lột rách bên sườn (pha 2), dải lụa đỏ (pha 3)
  for (const e of SIDES) {
    const n = e < 0 ? 'daL' : 'daR', d = k.part('g2', n, { light: 'da' }); for (let i = 0; i < 4; i++) d.sweep((u) => (Math.floor(u * 12 + i) % 3 ? 0x8fae98 : 0xd5e6d2), [[0, 0.1 - i * 0.12, i * 0.3 - 0.5, 0.15, 0.015], [e * 0.35, 0.3 - i * 0.1, i * 0.34 - 0.1, 0.22, 0.012], [e * (0.55 + i * 0.12), 0.5, i * 0.4 + 0.5, 0.16, 0.01], [e * (0.95 + i * 0.1), 0.45 + i * 0.12, i * 0.42 + 1.1, 0.12, 0.008], [e * (0.9 + i * 0.2), 0.8, i * 0.45 + 1.7, 0.004]], [0, 0.3, 1], 4, 2);
    const r = k.part('g3', n); for (let i = 0; i < 2; i++) r.sweep((u) => (Math.floor(u * 9) % 3 ? RED : RED2), [[e * 0.1, 0.1, -0.7 + i * 0.2, 0.14, 0.05], [e * 0.6, 0.35, -0.3 + i * 0.4, 0.24, 0.035], [e * (1.1 + i * 0.2), 0.5, 0.5 + i * 0.4, 0.27, 0.03], [e * (1.35 + i * 0.3), 0.85, 1.4 + i * 0.3, 0.22, 0.02], [e * (1.9 + i * 0.1), 1.0, 2.2 + i * 0.3, 0.005]], [0.4, 0, 1], 6, 3, 0.12);
  }
  // hai xác lột thành đầu rắn trong suốt
  for (const [n, e] of [['l', -1], ['r', 1]] as const) {
    const names = Array.from({ length: LINH }, (_, i) => n + i), X = e * 8, s = k.part('linh', names, { at: [0, 0, 0], r: 0.3 }), h = k.part('linh', n + 'H', { at: [X, 0, 0] }), j = k.part('linh', n + 'J', { at: [X, 0, 0] }), g = k.part('linhs', n + 'H', { at: [X, 0, 0], light: 'mat' });
    s.sweep(0xffffff, Array.from({ length: LINH + 1 }, (_, i) => [X, 0, i * LK, 0.3 + 0.12 * Math.sin((i / LINH) * 2.4), 0.3 + 0.1 * Math.sin((i / LINH) * 2.4)] as [number, number, number, number, number]), [1, 0, 0], 10, 2); for (let i = 0; i < LINH * 2; i++) for (const q of SIDES) s.sweep(0xffffff, [[X + q * 0.3, 0.12, i * 0.27, 0.08, 0.03], [X + q * 0.44, 0.2, i * 0.27 + 0.2, 0.06, 0.02], [X + q * 0.42, 0.3, i * 0.27 + 0.45, 0.004]], [0, 0, 1], 4, 1);
    for (const q of SIDES) s.sweep(0xffffff, [[X + q * 0.2, 0, 0.3, 0.1, 0.06], [X + q * 0.7, 0.05, 0.9, 0.35, 0.05], [X + q * 0.62, 0.05, 1.6, 0.35, 0.05], [X + q * 0.2, 0, 2.3, 0.06, 0.04]], [1, 0, 0], 8, 3);
    h.sweep(0xffffff, [[0, 0, 0.35, 0.3, 0.3], [0, 0.08, -0.1, 0.5, 0.34], [0, 0.06, -0.55, 0.45, 0.26], [0, 0, -1.0, 0.28, 0.17], [0, -0.02, -1.2, 0.02]], [1, 0, 0], 12, 2); j.sweep(0xffffff, [[0, -0.12, 0.1, 0.38, 0.1], [0, -0.12, -0.5, 0.34, 0.09], [0, -0.06, -1.0, 0.03]], [1, 0, 0], 8, 2);
    for (const q of SIDES) { h.sweep(0xffffff, [[q * 0.18, -0.08, -0.98, 0.06], [q * 0.19, -0.35, -1.0, 0.04], [q * 0.17, -0.62, -0.88, 0.004]], [1, 0, 0], 6, 2); h.sweep(0xffffff, [[q * 0.25, 0.2, -0.75, 0.05], [q * 0.45, 0.32, -0.3, 0.08], [q * 0.65, 0.6, 0.25, 0.004]], [1, 0, 0], 6, 2); g.sweep(EYE2, [[q * 0.33, 0.08, -0.78, 0.01], [q * 0.44, 0.15, -0.56, 0.05, 0.06], [q * 0.48, 0.22, -0.36, 0.01]], [1, 0, 0], 6, 2); }
  }
}

let mau: Khung | null = null;
export function xaHinh(): Khung {
  if (!mau) { const k = new Khung('ti_snake', BONES); than(k); dau(k); mang(k); nguc(k); phu(k); mau = k.done(); const old = k.metal.onBeforeCompile; k.metal.onBeforeCompile = (s, r) => { old.call(k.metal, s, r); if (s.defines) delete s.defines.BOAR_ARMOR; }; }
  const k = mau.twin(), m = hon(0x2fbf78, 0.24); for (const o of k.meshes.linh) { o.material = m; o.castShadow = o.receiveShadow = false; }
  return k;
}
