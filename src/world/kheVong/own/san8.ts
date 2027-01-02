import { hash, noise, type V3 } from '../../saPa/kit';
import type { Forge } from '../forge';
import { decal, scatterPools } from '../ground';
import { CROWN, WALLSIDE } from '../landmarks';
import { LINK, type Piece } from '../layout';
import { CRETE, HEWN, LUMP, WOOD } from '../parts';
import { PAVES } from '../paves';
import { outfit, wallAt, wire, type Own as Ware } from '../props';
import { dim } from '../relics';
import { lantern, ownLamp } from '../style';
import { KIT, LOW } from '../wares';
import type { Yard } from '../yard';
import { culm, gloom, groove, HALF, inward, leaves, limb, lash, rgb, rock, rope, sides, stain, stand, tri3, tuft, type Vtx } from './khe1';
import type { Own } from './types';

/**
 * Sân 8 Rừng Trúc Đỏ: khóm trúc mọc dày bó thừng, thân có đốt phấn trắng, tán lá nhỏ rủ; tảng đá lớn vết vuốt cào sâu, quấn thừng;
 * hàng rào trúc buộc chéo; cổng trúc mái tranh hai dốc. Nâu đỏ của trúc, xanh rêu, vàng rơm của dây.
 */
const REDS = [0xb8755c, 0xa3614c, 0xc98a68, 0x94594a, 0xa8704f, 0x8f7a4a], LEAF = [0xa8442e, 0xbd5a34, 0x8c3528, 0xc9803c, 0x9a4a30, 0x8a7a38], STRAW = 0xc9b48a, CUT = 0xd2b080, STONE = 0xb0a196, SHOOT = [0x8a9a48, 0xa3a94f, 0x77853c];
const A = LINK.half + 0.02, EAST = -HALF;   // roll −90°: thân dựng đứng thành nằm ngang chạy theo +x
const red = (i: number, s: number) => dim(REDS[Math.floor(hash(i, s, 41) * REDS.length)], 0.88 + hash(i, s, 42) * 0.26);
/** Cây trúc cao có tán, từ (x, y, z), ngả (lx, lz). */
const tree = (f: Forge, x: number, y: number, z: number, h: number, r: number, lx: number, lz: number, seed: number, n = 13) => leaves(f, culm(f, x, y, z, h, r, lx, lz, seed, red(seed, 1), { node: 0.8, seg: 5, thin: 0.7, ao: 0.75, lite: true }), 0.42, n, seed, LEAF, 0.36, 0.85);

/** Khóm trúc 4 × 5 m: thân ngoài đứng khít thành vách cao tới mặt hộp, bó hai đai thừng; giữa khóm vươn cao có tán. */
function grove(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 5 + p.y * 3);
  stand(yd, p, 0, (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.box(LUMP, -X + 0.17, 0, -Z + 0.17, X - 0.17, H - 0.42, Z - 0.17, 0x1f1512, { skip: 'b', top: 0x4a3426 });
    sides(f, s, X, Z, (h, i) => {
      let x = -h + 0.05, q = 0; while (x < h - 0.04) {
        const k = hash(q, i, sd), r = 0.052 + k * 0.034, c = Math.min(h - r, x + r), t = H - 0.02 - hash(q, i, sd + 2) * 0.3; culm(f, c, 0, -r - 0.005 - hash(q, i, sd + 3) * 0.03, t, r, (hash(q, i, sd + 4) - 0.5) * 0.1, 0, q * 3 + i * 200 + sd, red(q + i * 60, sd), { node: 0.5, seg: 3, half: true, thin: 0.12, ao: 0.45, lite: true, cut: CUT });
        x = c + r * 0.96; q++;
      }
      for (const y of [0.5, 1.42]) { const sag = (u: number) => y + Math.sin(u * 7 + i + y) * 0.03; for (let o = 0; o < 3; o++) rope(f, Array.from({ length: Math.ceil(h * 2) + 1 }, (_, u): V3 => { const X1 = -h - 0.022 + (u / Math.ceil(h * 2)) * (h * 2 + 0.044); return [X1, sag(X1) + (o - 1) * 0.052, 0.022]; }), 0.028, [0xcdb68c, 0xb39c74, 0xd8c49c][o]); if (i === 0 || i === 2) { const c = (hash(i, y, sd) - 0.5) * h; lash(f, c, y, 0.055, 0.09, STRAW); for (const m of [-1, 1]) limb(f, WOOD, [[c, y - 0.05, 0.06], [c + m * 0.05, y - 0.22, 0.07], [c + m * 0.09, y - 0.42, 0.05]], 0.02, 0.012, 4, STRAW); } }
      stain(f, 'moss', 0, 0.2, 0.012, h * 2, 0.4, 0.8); for (let q2 = 0; q2 < 4; q2++) { const x2 = (hash(q2, i, sd + 9) - 0.5) * h * 1.9; tuft(s, x2, 0, 0.03, 0.3, 6, sd + q2 + i * 9, SHOOT, 0.45, 0.028); }
    });
    for (let i = 0; i < 15; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / 15), x = Math.sin(a) * r * (X - 0.42), z = Math.cos(a) * r * (Z - 0.42); tree(f, x, H - 0.6, z, 4.8 + hash(i, sd, 3) * 3.4, 0.055 + hash(i, sd, 4) * 0.035, x * 0.75 + (hash(i, sd, 5) - 0.5), z * 0.6 + (hash(i, sd, 6) - 0.5), sd * 20 + i); }
    for (let i = 0; i < 9; i++) tuft(f, (hash(i, sd, 7) - 0.5) * X * 1.7, H - 0.42, (hash(i, sd, 8) - 0.5) * Z * 1.7, 0.42, 7, sd + i, [...LEAF, ...SHOOT], 0.7, 0.035);
    f.shade(() => { for (let i = 0; i < 5; i++) { const x = (hash(i, sd) - 0.5) * X, z = (hash(i, sd, 2) - 0.5) * Z; f.box(CRETE, x - 0.9, H + 2.6 + i * 0.3, z - 0.5, x + 0.5, H + 2.7 + i * 0.3, z + 0.6, 0); } });
  });
}

/** Tảng đá canh rừng 3 × 6 m (hai khối chồng nhau dựng một lần): ba tảng tự nhiên tựa nhau, vết vuốt cào sâu, thừng quấn ngang. */
function clawed(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 5 + p.y);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.box(HEWN, -X + 0.35, 0, -Z + 0.35, X - 0.35, H - 0.3, Z - 0.35, 0x3a322d, { skip: 'b' });
    for (const q of [0, Math.PI]) f.at(0, 0, 0, q, () => {
      const u = q ? -0.55 : 0.4, a = rock(f, HEWN, -X, 0, 0.02, u - 0.03, H - 0.06, Z, { seed: sd + q, hex: STONE, r: 0.24, amp: 0.1, ao: 0.42, moss: 0.75, cell: 0.36, freq: 1.1, skip: 'bn' }), b = rock(f, HEWN, u + 0.03, 0, 0.02, X, H + 0.0, Z - 0.01, { seed: sd + 9 + q, hex: 0x9f9187, r: 0.24, amp: 0.1, ao: 0.42, moss: 0.8, cell: 0.36, freq: 1.1, skip: 'bn' });
      // Hai cú vồ: bốn rãnh song song cong, sâu, mép sứt sáng
      for (const [cx, cy, len, m, z, w] of [[(-X + u) / 2, 1.16, 1.25, 1, a, 0.05], [(X + u) / 2 + 0.1, 1.0, 1.05, -1, b, 0.042]] as [number, number, number, number, (x: number, y: number) => number, number][]) for (let j = 0; j < 4; j++) { const o = (j - 1.5) * 0.19, l = len * [0.8, 1, 0.96, 0.7][j]; groove(f, HEWN, Array.from({ length: 9 }, (_, i): [number, number] => { const t = i / 8 - 0.5; return [cx + o + m * t * l * 0.55 + Math.sin(t * 5) * 0.03, cy - t * l + (t * t) * 0.12 + (hash(i, j, sd) - 0.5) * 0.025]; }), w * [0.8, 1, 1, 0.75][j], z, 0xc9bdb0); }
      const hang = (x: number) => 1.58 - 0.09 * Math.cos((x / X) * 2.6); rope(f, Array.from({ length: 11 }, (_, i): V3 => { const x = -X + 0.04 + (i / 10) * (X * 2 - 0.08); return [x, hang(x), (x < u ? a : b)(x, hang(x)) + 0.035]; }), 0.05, 0xc9b48a, 6);
      for (const x of [-X * 0.62, -X * 0.1, X * 0.38, X * 0.78]) { const z = (x < u ? a : b)(x, hang(x) - 0.2) + 0.045; for (let i = 0; i < 5; i++) limb(s, WOOD, [[x + (i - 2) * 0.018, hang(x) - 0.03, z + 0.02], [x + (i - 2) * 0.028, hang(x) - 0.2, z + 0.02], [x + (i - 2) * 0.034, hang(x) - 0.34 - hash(i, x) * 0.08, z]], 0.012, 0.007, 3, 0xd8c49c); }
      stain(f, 'water', u + 0.5, H - 0.6, Z + 0.004, 1.1, 0.9, 0.7);
    });
    for (let i = 0; i < 4; i++) limb(f, WOOD, [[-X * 0.7 + i * X * 0.45, H - 0.12, 0.2], [-X * 0.6 + i * X * 0.45, H + 0.03, 0.45 - i * 0.2], [-X * 0.45 + i * X * 0.45, H + 0.0, -0.1 + i * 0.12]], 0.05, 0.02, 5, 0x9a8a76, { seed: i, knot: 0.15 });
    // Bát hương đá trên đỉnh, lá đỏ rụng
    f.lathe(HEWN, 0.1, H - 0.07, 0, [[0.24, 0], [0.26, 0.05], [0.16, 0.1], [0.3, 0.24], [0.33, 0.34], [0.27, 0.35], [0.24, 0.29], [0, 0.28]], 12, 0xb8aa9c); for (let i = 0; i < 3; i++) f.strut(WOOD, [0.06 + i * 0.04, H + 0.2, (i - 1) * 0.04], [0.05 + i * 0.05, H + 0.62 + i * 0.05, (i - 1) * 0.06], 0.012, 0.012, 0xb06a50); for (let i = 0; i < 8; i++) tuft(f, (hash(i, sd, 2) - 0.5) * X * 1.7, H - 0.1, (hash(i, sd, 3) - 0.5) * Z * 1.6, 0.26, 6, sd + i, SHOOT, 0.8, 0.03);
  });
}

/** Mái tranh một dốc: từng hàng cọng rơm so le từ chân (y0, z0) lên nóc (y1, z1), x từ −W tới W. */
function thatch(f: Forge, W: number, y0: number, z0: number, y1: number, z1: number, rows: number, seed: number) {
  const m = z0 > z1 ? 1 : -1, len = Math.hypot(y1 - y0, z1 - z0), ny = Math.abs(z0 - z1) / len, nz = (m * (y1 - y0)) / len, n = Math.round((W * 2) / 0.11), hues = [rgb(0xb09a6c), rgb(0x94805a), rgb(0xc2ac7c), rgb(0x7d7048)];
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const k = hash(i, r, seed), x = -W + (i + 0.5 + (k - 0.5) * 0.7) * ((W * 2) / n), t0 = (r - 0.35 - hash(i, r, seed + 1) * 0.45) / rows, t1 = Math.min(1, (r + 1.1) / rows), w = 0.075, c = hues[Math.floor(hash(i, r, seed + 2) * 4)], P = (dx: number, t: number, o: number, b: number): Vtx => ({ p: [x + dx, y0 + (y1 - y0) * t + ny * o, z0 + (z1 - z0) * t + nz * o], n: [(k - 0.5) * 0.7, ny, nz], u: x * 0.7 + dx, v: t * len, c: [c[0] * b, c[1] * b, c[2] * b] });
    const a = P(-w * 0.7, t0, 0.1, 0.62), b = P(w * 0.7, t0, 0.1, 0.62), d = P(-w, t1, 0.03, 1.05), e = P(w, t1, 0.03, 1.05); if (m > 0) { tri3(f, WOOD, a, b, e); tri3(f, WOOD, a, e, d); } else { tri3(f, WOOD, b, a, d); tri3(f, WOOD, b, d, e); }
  }
  // Mặt dưới mái
  const q: V3[] = [[-W, y0, z0], [W, y0, z0], [W, y1, z1], [-W, y1, z1]], U = [[0, 0], [W * 2, 0], [W * 2, len], [0, len]]; if (m > 0) f.quad(WOOD, q[3], q[2], q[1], q[0], U, 0x5a4a34, [0.5, 0.5, 0.8, 0.8]); else f.quad(WOOD, q[0], q[1], q[2], q[3], U, 0x5a4a34, [0.8, 0.8, 0.5, 0.5]);
}
/** Thân trúc nằm ngang từ x0 tới x1. */
const beam = (f: Forge, x0: number, x1: number, y: number, z: number, r: number, seed: number) => f.at(x0, y, z, 0, () => culm(f, 0, 0, 0, x1 - x0, r, 0, 0, seed, red(seed, 5), { node: 0.6, seg: 6, thin: 0.12, ao: 1, lite: true }), 0, EAST);

/** Bụi trúc mọc sau tường. */
const hedge: Ware = { half: 1.5, draw: (yd, sd, y, q) => wallAt(yd, sd, y, (f) => { for (let i = 0; i < 6; i++) tree(f, (hash(i, q) - 0.5) * 2.4, 1.1, -0.6 - hash(i, q, 1) * 1.1, 4.6 + hash(i, q, 2) * 3.4, 0.055 + hash(i, q, 3) * 0.03, (hash(i, q, 4) - 0.5) * 1.6, 0.3 + hash(i, q, 5) * 0.8, q * 10 + i, 11); for (let i = 0; i < 3; i++) rock(f, HEWN, -1.2 + i * 0.85, 1.08, -1.0, -0.5 + i * 0.85, 1.4 + hash(i, q) * 0.2, -0.25, { seed: q + i, hex: STONE, r: 0.14, amp: 0.08, moss: 0.95, cell: 0.4 }); }) };

export const own: Own = {
  cover: (yd, p) => { if (p.name === 'bamboo') { grove(yd, p); return true; } if (p.name === 'grave') { if (Math.abs(p.y - 25) < 0.01) clawed(yd, { ...p, y: p.y + 1, d: p.d + 2 }); return true; } return false; },
  // Hàng rào trúc: thân to nhỏ khít nhau, đỉnh cao thấp, hai nẹp trúc chẻ buộc dây chéo
  wall: (f, s, L, H, T, q) => {
    const hi = H > 1.6; f.box(LUMP, 0, 0, -T, L, H - 0.16, -0.12, 0x241814, { skip: 'b' });
    let x = 0, i = 0; while (x < L - 0.03) { const k = hash(i, q), r = 0.05 + k * 0.034, c = Math.min(L - r * 0.5, x + r), t = H - 0.04 + (hash(i, q, 1) - 0.62) * 0.18; culm(f, c, 0, -r - 0.022, t, r, (hash(i, q, 2) - 0.5) * 0.06, 0, i + q * 100, red(i, q), { node: 0.62, seg: 3, half: true, thin: 0.1, ao: 0.42, lite: true, cut: CUT }); x = c + r * 0.94; i++; }
    for (const y of hi ? [0.45, 1.5] : [0.3, 0.98]) { for (let a = 0, j = 0; a < L - 0.01; j++) { const b = Math.min(L, a + 3.1); f.at(a, y + (hash(j, q, y) - 0.5) * 0.03, 0.006, 0, () => culm(f, 0, 0, 0, b - a, 0.032, 0, 0, j + q, 0xc79a70, { node: 0.55, seg: 3, half: true, thin: 0.05, ao: 1, lite: true }), 0, EAST); a = b; } for (let j = 0; j < L / 0.7; j++) { const X = 0.25 + j * 0.7 + (hash(j, q, y) - 0.5) * 0.2; if (X < L - 0.1) for (const m of [-1, 1]) s.strut(WOOD, [X - 0.045, y - m * 0.055, 0.043], [X + 0.045, y + m * 0.055, 0.043], 0.026, 0.014, STRAW); } }
    for (let j = 0; j < L / 2.4; j++) { stain(f, 'moss', (j + 0.5) * 2.4, 0.17, 0.012, 2.3, 0.36, 0.75); tuft(s, hash(j, q, 8) * L, 0, 0.03, 0.26, 6, q + j, SHOOT, 0.5, 0.026); }
  },
  // Cổng trúc: hai bó cột, xà đôi, mái tranh hai dốc, đòn nóc bắt chéo; đèn đom đóm vàng lục
  gate: (f, s) => {
    for (const m of [-1, 1]) {
      const c = m * (A + 0.34); rock(f, HEWN, c - 0.33, 0, -0.46, c + 0.36, 0.42, 0.42, { seed: m + 5, hex: STONE, r: 0.1, amp: 0.05, ao: 0.45, moss: 0.85, cell: 0.35 });
      for (let i = 0; i < 7; i++) { const a = (i / 6) * 6.2832, r = i === 6 ? 0 : 0.2; culm(f, c + Math.sin(a) * r, 0.3, Math.cos(a) * r * 1.2, 5.3 + hash(i, m + 2) * 0.25, 0.105, 0, 0, i * 3 + m * 9 + 30, red(i, m + 7), { node: 0.62, seg: 6, thin: 0.12, ao: 0.6 }); }
      for (const y of [0.85, 2.4, 3.8]) for (let o = 0; o < 4; o++) rope(f, Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * 6.2832; return [c + Math.sin(a) * 0.318, y + o * 0.05, Math.cos(a) * 0.36]; }), 0.027, [0xcdb68c, 0xb39c74][o % 2], 4);
      for (const z of [-0.62, 0.62]) f.strut(WOOD, [c, 3.9, z * 0.35], [c, 5.35, z * 1.5], 0.1, 0.1, 0x9a6a4e); lantern(f, m * 3.3, 4.26, 0.62, 0.22, 0.4, 0xc6ee6a, 0x3a2a22, 0xc9b48a); tree(f, m * (A + 1.5), 1.0, 0.03, 7.6, 0.085, m * 0.9, 0, m + 60, 15); tree(f, m * (A + 1.05), 1.0, -0.03, 6.6, 0.07, m * 0.3, 0, m + 64, 13);
    }
    for (const [y, z] of [[4.3, 0.3], [5.24, 0.3], [4.3, -0.3], [5.24, -0.3]]) beam(f, -A - 0.95, A + 0.95, y, z, 0.1, Math.round(y * 3 + z * 9)); for (let i = 0; i < 11; i++) culm(f, -3.9 + i * 0.78, 4.3, 0, 0.95, 0.055, 0, 0, i + 80, red(i, 80), { node: 0.5, seg: 5, thin: 0.05, ao: 1, lite: true }); for (const x of [-A - 0.34, -2.0, 0, 2.0, A + 0.34]) for (const y of [4.3, 5.24]) lash(s, x, y, 0.41, 0.12, STRAW);
    const W = A + 1.35, R = 7.0, E = 5.42, D = 1.55; thatch(f, W, E, D, R, 0.0, 8, 5); thatch(f, W, E, -D, R, 0.0, 8, 9); for (const x of [-W + 0.1, -2.7, 0, 2.7, W - 0.1]) for (const z of [-1, 1]) f.strut(WOOD, [x, E - 0.08, z * D], [x + 0.0, R - 0.06, 0], 0.09, 0.09, 0x9a6a4e); for (const x of [-W + 0.12, W - 0.12]) { f.strut(WOOD, [x, 5.3, 0], [x, R, 0], 0.1, 0.1, 0x9a6a4e); f.strut(WOOD, [x, E, -D], [x, E, D], 0.09, 0.09, 0x9a6a4e); }
    beam(f, -W - 0.15, W + 0.15, R + 0.05, 0, 0.09, 91); for (const m of [-1, 1]) { beam(f, -W - 0.05, W + 0.05, R - 0.22, m * 0.27, 0.05, 92 + m); } for (let i = 0; i < 7; i++) { const x = -W + 0.5 + (i * (W * 2 - 1)) / 6; for (const m of [-1, 1]) f.strut(WOOD, [x + m * 0.02, R - 0.4, m * 0.5], [x + m * 0.02, R + 0.52, -m * 0.28], 0.07, 0.07, red(i, 95), true); lash(s, x, R + 0.1, 0.12, 0.1, STRAW); }
    f.shade(() => { for (const m of [-1, 1]) f.quad(CRETE, [-W, E, m * D], [W, E, m * D], [W, R, 0], [-W, R, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], 0); });
  },
  dress: function* (yd) {
    PAVES[8](yd); const W = yd.W, D = yd.D, corner = (x: number, y: number, draw: (x: number, y: number, i: number) => void) => [[x, y], [W - x, y], [x, D - y], [W - x, D - y]].forEach(([a, b], i) => draw(a, b, i)), top = (x: number, y: number, yaw: number, draw: (f: Forge) => void) => { const f = yd.base(y); f.at(yd.wx(x), 2.95, yd.wz(y), yaw, () => draw(f)); };
    corner(2.5, 2.2, (x, y, i) => { if (i > 1) top(x, y, Math.atan2(W / 2 - x, y - D / 2), (f) => CROWN[8](f, i * 7 + 8)); });
    // Dây đèn đom đóm bắc ngang sân, treo cao hơn 5,6 m; dây cuối phải cách cổng trên 12 m, không thì Hổ phóng ra xuyên qua dây
    for (const [i, y] of [9.5, 19.5, 31, 37.8].entries()) { const H = 6.4 + (i % 2) * 0.4, f = yd.base(y), a: V3 = [yd.wx(-0.4), H, yd.wz(y)], b: V3 = [yd.wx(W + 0.4), H + 0.3, yd.wz(y + 1.5)]; wire(f, a, b, 0.75, 0.018, 0x3a2c22); for (const p of [a, b]) culm(f, p[0], 1.0, p[2], p[1] - 0.7, 0.085, 0, 0, i + p[0], red(i, 99), { node: 0.62, thin: 0.2 }); for (let q = 1; q <= 7; q++) { const t = q / 8; lantern(f, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 3 * t * (1 - t), a[2] + (b[2] - a[2]) * t, 0.23 + hash(q, i) * 0.06, 0.46, [0xc6ee6a, 0xd4f48a, 0xb0dc58][q % 3], 0x3a2a22, 0xc9b48a); } } yield 'trang trí';
    const grow = (x: number, y: number, n: number, rx: number, ry: number, s: number) => top(x, y, 0, (f) => { for (let i = 0; i < n; i++) tree(f, (hash(i, s) - 0.5) * rx, -0.15, (hash(i, s, 1) - 0.5) * ry, 4.2 + hash(i, s, 2) * 3.6, 0.055 + hash(i, s, 3) * 0.03, (x < W / 2 ? 1 : -1) * (0.3 + hash(i, s, 4) * 1.1), (hash(i, s, 5) - 0.5) * 1.4, s * 10 + i, 12); });
    corner(2.4, 1.6, (x, y, i) => { if (i < 2) grow(x, y, 10, 3.6, 2.4, i + 31); }); yield 'trang trí'; grow(2.4, 26, 13, 3.2, 9.5, 37); grow(W - 2.4, 26, 13, 3.2, 9.5, 38); yield 'trang trí';
    for (const x of [5.1, W - 5.1]) for (const y of [21.4, 30.6]) top(x, y, 0, (f) => { rock(f, HEWN, -0.36, -0.15, -0.36, 0.36, 0.38, 0.36, { seed: x + y, hex: STONE, r: 0.1, amp: 0.05, moss: 0.9 }); f.lathe(HEWN, 0, 0.34, 0, [[0.12, 0], [0.09, 0.3], [0.24, 0.42], [0.26, 0.5]], 8, STONE); f.lathe('glow', 0, 0.84, 0, [[0.15, 0], [0.2, 0.2], [0.15, 0.4]], 8, 0x9fbe58); f.lathe(HEWN, 0, 1.22, 0, [[0.42, 0], [0.4, 0.07], [0.12, 0.26], [0.1, 0.36], [0, 0.42]], 8, STONE); });
    // Lá trúc rụng
    const O = [0, 0]; for (let i = 0; i < 620; i++) { const x = 0.8 + hash(i, 81) * (W - 1.6), y = 0.6 + hash(i, 82) * (D - 1.2); if (yd.toSolid(x, y) < 0.1 || noise(x * 0.3, y * 0.3, 83) < 0.34) continue; const a = hash(i, 84) * 6.28, l = 0.09 + hash(i, 85) * 0.08, w = l * 0.22, X = yd.wx(x), Z = yd.wz(y), c = Math.cos(a), s = Math.sin(a), h = 0.012 + hash(i, 86) * 0.012, f = yd.small(y); f.quad('plain', [X - c * l, 0.01, Z - s * l], [X - s * w, h, Z + c * w], [X + c * l, 0.012, Z + s * l], [X + s * w, h, Z - c * w], [O, O, O, O], LEAF[i % 6], [0.8, 1, 1.1, 1]); } yield 'trang trí';
    for (const [x, y] of [[14, 14], [38, 14], [14, 38], [38, 38]]) decal(yd, 'moss', x, y - 3, 4.6, 1.6, x + y, 0.006, 0.6);
    const lamp = (f: Forge, s: Forge, q: number) => ownLamp(yd, f, s, q), more = [hedge, undefined, hedge]; yield* outfit(yd, { lamps: [8.4, 19, 32.6, 44], own: KIT[8].flatMap((k, i) => { const m = more[i]; return m ? [k, m] : [k]; }), low: LOW[8], lamp, grand: WALLSIDE[8] && { at: D / 2, ...WALLSIDE[8] } }); return scatterPools(yd, 7, 77, 9, 43, 1.0);
  },
};
