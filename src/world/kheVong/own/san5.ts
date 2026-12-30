import { hash, type V3 } from '../../saPa/kit';
import { markUV } from '../atlas';
import type { Forge } from '../forge';
import { tracks, scatterPools } from '../ground';
import type { Piece } from '../layout';
import { CRETE, HEWN, MARBLE, MARK, PAINT, WOOD } from '../parts';
import { galleries, outfit, vaultDoor, wellApron, type Own as Ware } from '../props';
import { dim } from '../relics';
import { crestOn, HALF, ringOf } from '../structures';
import type { Yard } from '../yard';
import { ashlar, bays, beam, both, carve, core, dragonHead, foot, gloom, lotus, nook, serpent, sides, slab, stain, stand, tongue, tube, wave } from './khe2';
import type { Own } from './types';

/** Giếng Thiên Đồng: đền rồng dưới đáy mỏ. Đá xanh rêu chạm rồng chầu, sóng thuỷ ba, cánh sen; đồng cổ lên xanh; đèn đá vàng nhạt. */
const JADE = 0xa3ada0, PALE = 0xbfc5b6, DEEP = 0x838d82, PATINA = 0x7b7350, PEARL = 0xffe9b4, SHIELD = 0x58c8b4;
const A = 4.02;

/** Ngọc lửa: vầng sáng giữa các lưỡi mây. */
const pearl = (f: Forge, x: number, y: number, z: number, r: number, hex: number) => { f.drum(MARBLE, [x, y, z], [x, y, z + 0.03], r * 1.15, 14, hex); f.lathe('glow', x, y - r * 0.6, z + 0.035, [[0, 0], [r * 0.5, r * 0.18], [r * 0.6, r * 0.6], [r * 0.5, r * 1.02], [0, r * 1.2]], 9, dim(PEARL, 0.8), 1, 0.35); for (let i = 0; i < 6; i++) { const a = 0.5 + i * 0.43; carve(f, MARBLE, tongue(x + Math.cos(a) * r, y + Math.sin(a) * r, a, r * (1.5 + (i % 2) * 0.5), r * 0.42, i < 3 ? 0.7 : -0.7), z, z + 0.035, hex, { bevel: 0.022, soft: true }); } };

/** Bình phong đá che lửa rồng: hai rồng uốn chầu dấu khiên sáng (chỗ nấp của trận trùm), chân cánh sen và sóng, nóc có rồng nằm. */
function screen(yd: Yard, p: Piece) {
  const sd = Math.round(p.x + p.y * 3);
  stand(yd, p, 0, (f, s, X, Z, H) => {
    gloom(f, X, Z, H, 0.12);
    f.block(HEWN, -X - 0.06, 0, -Z - 0.06, X + 0.06, 0.26, Z + 0.06, 0.06, DEEP, { ao: 0.5, rough: 0.04, seed: sd }); f.block(HEWN, -X + 0.06, 0.24, -Z + 0.06, X - 0.06, 0.66, Z - 0.06, 0.03, dim(DEEP, 0.8), { seed: sd + 1 });
    f.block(MARBLE, -X, 0.62, -Z, X, 0.76, Z, 0.045, PALE, { rough: 0.02, seed: sd + 2 }); f.block(MARBLE, -X + 0.07, 0.7, -Z + 0.07, X - 0.07, H - 0.55, Z - 0.07, 0.04, JADE, { ao: 0.8, seed: sd + 3 });
    f.block(MARBLE, -X + 0.02, H - 0.62, -Z + 0.02, X - 0.02, H - 0.48, Z - 0.02, 0.04, PALE, { rough: 0.02, seed: sd + 4 }); slab(f, HEWN, -X - 0.12, H - 0.26, -Z - 0.12, X + 0.12, H - 0.02, Z + 0.12, 0.09, 0x98a297, { rough: 0.05, seed: sd + 5 }); f.block(HEWN, -X + 0.35, H - 0.06, -Z + 0.3, X - 0.35, H + 0.2, Z - 0.3, 0.14, 0x8c968b, { rough: 0.05, seed: sd + 6 });
    f.box('bronze', -X - 0.02, H - 0.48, -Z - 0.02, X + 0.02, H - 0.42, Z + 0.02, PATINA); f.box(MARBLE, -X + 0.08, H - 0.43, -Z + 0.08, X - 0.08, H - 0.24, Z - 0.08, dim(JADE, 0.7), { skip: 'tb' });
    sides(f, s, X, Z, (h, i) => {
      lotus(s, MARBLE, -h + 0.05, h - 0.05, 0.27, 0.34, -0.055, 0.075, 0xaab2a4); lotus(s, MARBLE, -h, h, H - 0.25, 0.2, -0.05, 0.1, 0xa7afa2, -1, 0.28);
      for (const m of [-1, 1]) f.box(MARBLE, m * (h - 0.09) - 0.07, 0.76, -0.07, m * (h - 0.09) + 0.07, H - 0.6, -0.015, PALE, { skip: 'nb' });
      const z = -0.07; if (i % 2) { for (let q = 0; q < 3; q++) wave(s, MARBLE, -0.52 + q * 0.52, 0.77, z, 0.3, 3, 0.05, PALE); f.sheet(MARK, [0, 2.05, z + 0.012], [0.62, 0, 0], [0, 0.62, 0], markUV('crest'), 0xffffff, 1); ringOf(s, 0, 2.05, z + 0.006, 0.7, 0.03, 20, PATINA, 0.035); stain(s, 'water', 0.2, H - 0.95, z + 0.01, 1.3, 0.8, 0.6); return; }
      const cy = 1.98, S: [number, number][] = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.04], [0, -0.68], [-0.5, -0.04]], R = 0.92;
      f.drum(MARBLE, [0, cy, z - 0.02], [0, cy, z + 0.02], R, 28, 0x7c877d); ringOf(s, 0, cy, z + 0.012, R - 0.02, 0.05, 28, PATINA, 0.045); ringOf(s, 0, cy, z + 0.012, R - 0.13, 0.014, 28, 0x9a8f60, 0.025);
      S.forEach((a, q) => { const b = S[(q + 1) % 5]; f.log('glow', [a[0], cy + a[1], z + 0.055], [b[0], cy + b[1], z + 0.055], 0.042, 4, SHIELD, -1); }); f.log('glow', [-0.24, cy + 0.04, z + 0.055], [-0.05, cy - 0.2, z + 0.055], 0.038, 5, SHIELD, -1); f.log('glow', [-0.05, cy - 0.2, z + 0.055], [0.28, cy + 0.28, z + 0.055], 0.038, 5, SHIELD, -1);
      for (let q = 0; q < 9; q++) wave(s, MARBLE, -2.08 + q * 0.52, 0.77, z, q % 2 ? 0.24 : 0.31, 3, 0.05, q % 2 ? 0xaab2a4 : PALE);
      both((m) => {
        const N = 40, path = Array.from({ length: N }, (_, q): [number, number] => { const t = q / (N - 1), w = Math.min(1, t * 4) * (1 - 0.35 * Math.max(0, t - 0.8) * 5); return [m * (1.72 + Math.sin(t * 15.2 + 0.4) * 0.42 * w - Math.max(0, t - 0.86) * 1.6), 1.02 + t * 1.74]; });
        serpent(s, MARBLE, path, (t) => 0.035 + 0.115 * Math.min(1, t * 2.6) * (1 - 0.25 * Math.max(0, t - 0.7)), 0.085, z, 0xb6beaf, { fin: 0.55, side: m, seg: 5 }); dragonHead(s, MARBLE, m * 1.4, 2.93, z, 0.1, 0.36, -m, 0xc3c9ba, m * -0.12);
        for (const [u, v, a] of [[2.2, 1.35, 0.5], [1.18, 1.2, 2.3], [2.25, 2.35, 1.3]] as const) carve(s, MARBLE, tongue(m * u, v, m > 0 ? a : Math.PI - a, 0.42, 0.12, m * 1.5), z, z + 0.035, 0xa7b0a3, { bevel: 0.022, soft: true });
      });
      stain(s, 'water', -1.5, H - 0.98, z + 0.012, 1.6, 0.8, 0.55); stain(s, 'water', 1.2, H - 1.0, z + 0.012, 1.3, 0.9, 0.55); stain(s, 'moss', 0, 0.84, z + 0.012, X * 1.85, 0.5, 0.75); stain(s, 'crack', i ? 1.9 : -1.9, 1.3, z + 0.011, 0.8, 0.9, 0.6);
    });
    // Rồng nằm vắt trên nóc
    const n = 26, P = Array.from({ length: n }, (_, q): V3 => { const t = q / (n - 1); return [-1.75 + t * 3.3, H + 0.24 + 0.17 * Math.sin(t * 13 + 1) + t * t * 0.12, 0.12 * Math.sin(t * 9)]; }); tube(s, MARBLE, P, P.map((_, q) => { const t = q / (n - 1); return 0.03 + 0.1 * Math.min(1, t * 3); }), 7, 0xaeb6a8, 0.1);
    for (let q = 3; q < n - 2; q += 2) { const a = P[q]; carve(s, MARBLE, [[a[0] - 0.05, a[1] + 0.08], [a[0] + 0.07, a[1] + 0.08], [a[0] - 0.05, a[1] + 0.22]], a[2] - 0.012, a[2] + 0.012, 0xb9c0b1, { bevel: 0.003, back: true }); } dragonHead(s, MARBLE, 1.82, H + 0.44, P[n - 1][2] - 0.1, 0.2, 0.42, 1, 0xb9c0b1, 0.1, true);
  });
}

/** Tường: cạnh sân là lan can đá chạm sóng thuỷ ba, trụ búp sen; hai đầu sân mỗi khúc một con rồng dài uốn chầu về cổng / cửa hầm. */
const wall: Own['wall'] = (f, s, L, H, T, q) => {
  core(f, HEWN, L, H, T, 0x515a52, -0.06); f.block(HEWN, 0, 0, -0.08, L, 0.24, 0.06, 0.045, 0x8b958a, { ao: 0.55, rough: 0.02, seed: q }); f.block(HEWN, 0, H - 0.2, -T - 0.04, L, H, 0.08, 0.07, 0xa6afa2, { rough: 0.02, seed: q + 1 }); f.box(MARBLE, 0, H - 0.27, -0.06, L, H - 0.19, 0.035, PALE, { skip: 'nb' });
  if (H < 1.9) {
    bays(L, 2.45, (a, b, i) => {
      const w = b - a, h = H - 0.5; f.quad(MARBLE, [a, 0.22, -0.045], [b, 0.22, -0.045], [b, H - 0.25, -0.045], [a, H - 0.25, -0.045], [[a, 0], [b, 0], [b, H], [a, H]], i % 2 ? 0x8f998e : 0x99a297, [0.75, 0.75, 1, 1]);
      const n = 4, d = (w - 0.3) / n; for (let r = 0; r < 2; r++) for (let j = 0; j < n - r; j++) wave(s, MARBLE, a + 0.15 + (j + 0.5 + r * 0.5) * d, 0.23 + r * h * 0.4, -0.045, d * 0.56, 3, 0.05, (i + j) % 2 ? PALE : 0xaab2a4, r ? 0.95 : 1.05);
      f.block(HEWN, a - 0.13, 0.2, -0.08, a + 0.13, H - 0.18, 0.045, 0.03, 0xa3ac9f, { ao: 0.8, seed: i + q }); if (i % 2 === 0) { f.block(HEWN, a - 0.15, H - 0.02, -T + 0.01, a + 0.15, H + 0.1, 0.01, 0.04, 0xa6afa2, { seed: i }); f.lathe(MARBLE, a, H + 0.09, -T / 2, [[0.09, 0], [0.13, 0.05], [0.14, 0.13], [0.09, 0.25], [0.02, 0.36], [0, 0.37]], 8, PALE); }
      if (hash(i, q) < 0.5) stain(s, 'moss', a + w * 0.5, 0.3, 0.03, w * 0.9, 0.3, 0.8);
    }); return;
  }
  ashlar(f, HEWN, 0, L, 0.22, H - 0.26, 4, 1.25, q, 0x8e988d, { ao: 0.75 });
  const m = q === 598 || q === 994 ? -1 : 1, x0 = m > 0 ? 0.8 : L - 0.8, len = L - 3.2, N = 104, at = (t: number) => x0 + m * t * len, path = Array.from({ length: N }, (_, i): [number, number] => { const t = i / (N - 1); return [at(t), 1.05 + Math.sin(t * 34) * 0.33 * Math.min(1, t * 6) + Math.max(0, t - 0.95) * 4]; });
  serpent(s, MARBLE, path, (t) => 0.04 + 0.14 * Math.min(1, t * 5) * (1 - 0.2 * t), 0.085, 0.005, 0xb9c1b2, { fin: 0.55, side: m, seg: 5 }); dragonHead(s, MARBLE, at(1) + m * 0.32, 1.32, 0.005, 0.1, 0.62, m, 0xc6ccbd, 0.05 * m); pearl(s, at(1) + m * 1.35, 1.35, 0.01, 0.17, PALE);
  for (let i = 0; i < 9; i++) { const t = (i + 0.75) / 9.6, x = at(t), u = i % 2; for (const [g, l] of [[0.5, 0.62], [2.4, 0.5], [1.4, 0.4]]) carve(s, MARBLE, tongue(x + g * 0.12, u ? 1.52 : 0.62, g, l, 0.13, g > 1.6 ? -1.6 : 1.6), 0.0, 0.04, 0xa7b0a3, { bevel: 0.022, soft: true }); }
  for (let j = 0, n = Math.round(L / 0.7); j < n; j++) wave(s, MARBLE, ((j + 0.5) * L) / n, 0.24, 0, j % 2 ? 0.26 : 0.36, 3, 0.05, j % 2 ? 0xa0a99c : 0xb1b9ab); for (let j = 0; j < 4; j++) stain(s, 'water', (hash(j, q) * 0.9 + 0.05) * L, H - 0.65, 0.03, 1.8, 0.8, 0.5);
};

/** Cổng rồng: hai trụ đá có rồng quấn, hai đầu rồng chầu ngọc trên xà; mái đá cong. */
const gate: Own['gate'] = (f, s) => {
  both((m) => {
    const c = m * (A + 0.56); f.block(HEWN, c - 0.52, 0, -0.62, c + 0.52, 0.5, 0.62, 0.08, 0x8b958a, { ao: 0.5, rough: 0.04, seed: 3 + m }); for (const o of [0, Math.PI]) s.at(c, 0, 0, o, () => lotus(s, MARBLE, -0.46, 0.46, 0.5, 0.3, 0.42, 0.06, PALE, 1, 0.3)); f.block(MARBLE, c - 0.44, 0.48, -0.46, c + 0.44, 0.62, 0.46, 0.04, 0xa8b0a3);
    f.lathe(HEWN, c, 0.6, 0, [[0.36, 0], [0.33, 0.1], [0.31, 4.9], [0.4, 5.05]], 12, 0x99a297); const n = 46, P = Array.from({ length: n }, (_, i): V3 => { const t = i / (n - 1), a = t * 13.4 + (m > 0 ? 0 : 1.2), r = 0.36 + 0.05 * Math.sin(t * 20); return [c + Math.cos(a) * r * 0.98, 0.85 + t * 4.1, Math.sin(a) * r * 1.08]; });
    tube(f, MARBLE, P, P.map((_, i) => { const t = i / (n - 1); return 0.03 + 0.105 * Math.min(1, t * 3.2); }), 7, 0xb9c1b2, 0.12);
    f.at(m * 3.0, 6.55, 0, 0, () => { dragonHead(f, MARBLE, -m * 0.25, 0.05, -0.3, 0.6, 1.0, -m, 0xc0c7b8, 0, true); }); const Q: V3[] = Array.from({ length: 14 }, (_, i) => { const t = i / 13; return [m * (A + 0.55 - t * 1.05), 5.6 + Math.sin(t * Math.PI) * 0.55 + t * 0.75, 0.12 * Math.sin(t * 6)]; }); tube(f, MARBLE, Q, Q.map((_, i) => 0.16 + 0.1 * (i / 13)), 9, 0xb9c1b2, 0.1);
    f.lathe('glow', m * 3.4, 3.62, 0.52, [[0.08, 0], [0.17, 0.08], [0.17, 0.3], [0.08, 0.38]], 6, dim(PEARL, 0.75)); f.lathe('bronze', m * 3.4, 3.98, 0.52, [[0.24, 0], [0.2, 0.05], [0.04, 0.2]], 6, PATINA); f.lathe('bronze', m * 3.4, 3.55, 0.52, [[0.05, 0], [0.19, 0.03], [0.17, 0.08]], 6, PATINA);
  });
  slab(f, HEWN, -A - 1.0, 4.22, -0.38, A + 1.0, 4.5, 0.38, 0.06, 0x98a297); f.block(MARBLE, -A - 0.7, 4.48, -0.26, A + 0.7, 5.3, 0.26, 0.03, 0x99a297); slab(f, HEWN, -A - 1.15, 5.28, -0.5, A + 1.15, 5.5, 0.5, 0.08, 0xa6afa2, { rough: 0.03, seed: 9 });
  for (const o of [0, Math.PI]) s.at(0, 0, 0, o, () => { lotus(s, MARBLE, -A - 0.9, A + 0.9, 5.29, 0.22, 0.27, 0.12, PALE, -1, 0.42); for (let i = 0; i < 13; i++) wave(s, MARBLE, -3.9 + i * 0.65, 4.5, 0.26, i % 2 ? 0.27 : 0.36, 3, 0.06, i % 2 ? 0xaab2a4 : PALE); });
  // Ngọc giữa hai đầu rồng
  f.lathe(MARBLE, 0, 5.48, 0, [[0.62, 0], [0.5, 0.16], [0.3, 0.26], [0.34, 0.4]], 12, PALE); f.lathe('glow', 0, 5.9, 0, [[0, 0], [0.3, 0.1], [0.43, 0.36], [0.4, 0.6], [0.24, 0.8], [0, 0.88]], 14, dim(PEARL, 0.85)); for (let i = 0; i < 5; i++) { const a = HALF + (i - 2) * 0.42; carve(f, MARBLE, tongue(Math.cos(a) * 0.42, 6.32 + Math.sin(a) * 0.42, a, 0.75 - Math.abs(i - 2) * 0.12, 0.24, (i - 2) * -0.35), -0.06, 0.06, PALE, { bevel: 0.02, back: true }); }
};

/** Đèn đá sáu cạnh: thân cột thắt, lồng đèn khoét sáng, mái cong chóp búp sen. */
const lamp: Own['lamp'] = (f) => {
  foot(f, 0x98a297, 0.24, 0.24); f.lathe(HEWN, 0, 1.4, 0, [[0.2, 0], [0.12, 0.14], [0.095, 0.5], [0.095, 1.4], [0.13, 1.62], [0.3, 1.78], [0.32, 1.86], [0.2, 1.9]], 6, 0xa3ac9f);
  f.lathe('glow', 0, 3.32, 0, [[0.19, 0], [0.2, 0.05], [0.2, 0.36], [0.19, 0.4]], 6, dim(PEARL, 0.72)); for (let i = 0; i < 6; i++) { const a = ((i + 0) / 6) * Math.PI * 2; f.strut(HEWN, [Math.sin(a) * 0.23, 3.28, Math.cos(a) * 0.23], [Math.sin(a) * 0.23, 3.76, Math.cos(a) * 0.23], 0.07, 0.07, 0xa3ac9f); }
  f.lathe(HEWN, 0, 3.72, 0, [[0.2, -0.02], [0.52, 0.0], [0.5, 0.07], [0.3, 0.2], [0.14, 0.34], [0.08, 0.38], [0.12, 0.46], [0.07, 0.6], [0, 0.68]], 6, 0x929c91);
};

// ───── Đồ dọc vách ─────
/** Khiên đồng lớn dựng nghiêng trên bệ đá, mặt chạm nổi huy hiệu Mắt Khe. */
const shieldWare: Ware = { half: 1.25, draw: (yd, sd, y, q) => nook(yd, sd, y, (f) => { f.block(HEWN, -0.95, 1.1, -1.25, 0.95, 1.62, -0.22, 0.07, 0x929c91, { rough: 0.04, seed: q }); lotus(f, MARBLE, -0.85, 0.85, 1.24, 0.3, -0.23, 0.05, PALE); f.at(0, 2.42, -0.72, 0, () => { f.at(0, 0, 0, 0, () => f.lathe('bronze', 0, -0.32, 0, [[0.3, 0], [0.7, 0.12], [0.9, 0.26], [0.9, 0.36], [0.8, 0.39], [0, 0.39]], 20, 0x85794e), HALF); ringOf(f, 0, 0, 0.066, 0.84, 0.035, 26, 0xa39560, 0.03); crestOn(f, 0, 0, 0.07, 0.68, 0xa39560, SHIELD, 0.06); }, -0.22); both((m) => f.block(HEWN, m * 0.72 - 0.16, 1.58, -1.1, m * 0.72 + 0.16, 1.86, -0.3, 0.05, 0x8b958a, { seed: q + m })); }) };
/** Đầu rồng đá nhô khỏi khối xây, rót nước xuống vại đá. */
const spout: Ware = { half: 1.15, draw: (yd, sd, y, q) => nook(yd, sd, y, (f) => { f.at(0, 0, -0.55, 0, () => ashlar(f, HEWN, -0.95, 0.95, 1.15, 3.5, 5, 0.7, q, 0x8b958a)); f.box(HEWN, -0.95, 1.1, -1.9, 0.95, 3.5, -0.62, 0x6c766d, { skip: 'bs' }); f.block(HEWN, -1.08, 3.46, -1.75, 1.08, 3.72, -0.42, 0.07, 0xa3ac9f, { rough: 0.04, seed: q }); f.at(0, 2.75, -0.5, -HALF, () => dragonHead(f, MARBLE, 0.32, 0, -0.24, 0.48, 0.78, 1, 0xb9c1b2, 0, true)); f.pipe(PAINT, [[0, 2.5, -0.06], [0, 2.2, -0.3], [0, 1.45, -0.34]], 0.03, 5, 0xbfe0dc); f.lathe(HEWN, 0, 1.2, -0.34, [[0.2, 0], [0.33, 0.1], [0.36, 0.3], [0.31, 0.3], [0.28, 0.24], [0, 0.24]], 10, 0x98a297, 1.2, 0.42); f.lathe(PAINT, 0, 1.45, -0.34, [[0.3, 0], [0, 0.004]], 10, 0x9cc8c4, 1.2, 0.42); }) };
/** Đỉnh đồng ba chân, quai cong, nắp chóp. */
const urn: Ware = { half: 1.0, draw: (yd, sd, y, q) => nook(yd, sd, y, (f) => { f.block(HEWN, -0.75, 1.1, -1.2, 0.75, 1.5, -0.24, 0.07, 0x929c91, { rough: 0.04, seed: q }); const z = -0.72; for (let i = 0; i < 3; i++) { const a = i * 2.094 + Math.PI; tube(f, 'bronze', [[Math.sin(a) * 0.4, 1.48, z + Math.cos(a) * 0.4], [Math.sin(a) * 0.36, 1.75, z + Math.cos(a) * 0.36], [Math.sin(a) * 0.44, 2.05, z + Math.cos(a) * 0.44]], [0.09, 0.07, 0.13], 7, 0x7a6c46); } f.lathe('bronze', 0, 1.95, z, [[0.1, 0], [0.42, 0.08], [0.6, 0.32], [0.62, 0.6], [0.5, 0.82], [0.48, 0.92], [0.6, 1.0], [0.6, 1.07], [0.5, 1.07], [0.36, 1.22], [0.12, 1.36], [0.1, 1.46], [0.14, 1.54], [0, 1.66]], 16, 0x8d7f54); both((m) => f.pipe('bronze', [[m * 0.55, 2.95, z], [m * 0.82, 3.05, z], [m * 0.84, 3.42, z], [m * 0.6, 3.5, z]], 0.045, 6, 0x9a8b5c, 0.12)); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; f.lathe('bronze', Math.sin(a) * 0.615, 2.36, z + Math.cos(a) * 0.615, [[0, 0], [0.04, 0.03], [0, 0.07]], 5, 0xb0a066); } }) };
/** Chồng thỏi đồng trên giá gỗ, dấu mỏ cũ của giếng. */
const ingots: Ware = { half: 1.2, draw: (yd, sd, y, q) => nook(yd, sd, y, (f) => { for (const x of [-0.8, 0.8]) beam(f, WOOD, [x, 1.32, -1.2], [x, 1.32, -0.2], 0.16, 0.16, 0x7a6a58); for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - (r >> 1); i++) { const x = r % 2 ? 0 : (i - (3 - (r >> 1)) / 2) * 0.5, z = r % 2 ? -1.05 + i * 0.27 : -0.7, k = hash(i, r, q), hex = [0x9a8450, 0x86774c, 0xa8925c, 0x6f7a5c][Math.floor(k * 4)]; f.at(x, 1.4 + r * 0.19, z, (k - 0.5) * 0.06 + (r % 2 ? HALF : 0), () => f.block('bronze', -0.11, 0, -0.44 - (r % 2) * 0.4, 0.11, 0.185, 0.44 + (r % 2) * 0.4, 0.04, hex, { seed: i })); } }) };
/** Mảnh đá chạm vỡ sát chân tường. */
const rubble = (f: Forge, _: Forge, q: number) => { for (let i = 0; i < 4; i++) { const x = -0.6 + i * 0.4 + hash(i, q) * 0.15, z = 0.36 + hash(i, q, 1) * 0.2; f.at(x, 0, z, hash(i, q, 2) * 3, () => f.block(HEWN, -0.14, -0.02, -0.1, 0.14, 0.1 + hash(i, q, 3) * 0.12, 0.1, 0.03, i % 2 ? 0x98a297 : 0x838d82, { rough: 0.06, seed: q + i })); } f.at(0.1, 0.02, 0.72, 0.4, () => f.at(0, 0, 0, 0, () => wave(f, MARBLE, 0, 0, 0, 0.2, 2, 0.04, PALE), -HALF)); };

/** Lan can đá quanh miệng giếng: ốp mặt ngoài gờ chắn (gờ và va chạm có sẵn ở cliffs.ts, layout.ts) bằng tấm chạm sóng, trụ búp sen thấp. */
function wellRail(yd: Yard) {
  const run = (x: number, y: number, yaw: number, L: number) => { const f = yd.big(y); f.at(yd.wx(x), 0, yd.wz(y), yaw, () => { bays(L, 2.4, (a, b, i) => { const n = 4, d = (b - a - 0.26) / n; f.box(MARBLE, a + 0.12, 0.02, 0, b - 0.12, 0.62, 0.02, i % 2 ? 0x929c91 : 0x9ca599, { skip: 'nb', ao: 0.7 }); for (let j = 0; j < n; j++) wave(f, MARBLE, a + 0.13 + (j + 0.5) * d, 0.09, 0.02, d * 0.5, 3, 0.04, j % 2 ? PALE : 0xaab2a4); f.block(HEWN, a - 0.14, 0, -0.33, a + 0.14, 0.76, 0.06, 0.03, 0xa3ac9f, { ao: 0.6, seed: i }); f.lathe(MARBLE, a, 0.75, -0.15, [[0.09, 0], [0.12, 0.05], [0.09, 0.14], [0, 0.22]], 7, PALE); }); f.box(HEWN, 0, 0, 0, L, 0.1, 0.075, 0x8b958a, { skip: 'nb' }); }); };
  run(17.65, 24.65, 0, 28.7); run(17.65, 48, -HALF, 23.35); run(46.35, 24.65, HALF, 23.35);
}
/** Hai cột rồng khổng lồ hai bên cửa hầm, đỉnh ngậm ngọc sáng. */
function columns(yd: Yard) {
  const f = yd.base(47); both((m) => f.at(m * 12.6, 0, yd.wz(48.15), 0, () => {
    f.block(HEWN, -1.0, 1.9, -1.2, 1.0, 2.9, 0.42, 0.12, 0x8b958a, { ao: 0.8, rough: 0.06, seed: 5 + m }); lotus(f, MARBLE, -0.9, 0.9, 2.3, 0.5, 0.4, 0.07, PALE, 1, 0.45); f.lathe(HEWN, 0, 2.85, -0.4, [[0.72, 0], [0.6, 0.2], [0.55, 6.4], [0.75, 6.7], [0.8, 6.9], [0, 6.9]], 14, 0x97a196);
    const n = 64, P = Array.from({ length: n }, (_, i): V3 => { const t = i / (n - 1), a = m * (14.5 * (1 - t) + 0.3), r = 0.68 + 0.06 * Math.sin(t * 31); return [Math.sin(a) * r, 3.1 + t * 5.6, -0.4 + Math.cos(a) * r]; }); tube(f, MARBLE, P, P.map((_, i) => { const t = i / (n - 1); return 0.05 + 0.19 * Math.min(1, t * 3); }), 8, 0xb9c1b2, 0.14); const e = P[n - 1];
    f.at(e[0], e[1] + 0.3, e[2], Math.atan2(-0.72, -0.7 * m), () => dragonHead(f, MARBLE, 0.5, 0, -0.36, 0.72, 1.4, 1, 0xc3c9ba, 0.1, true)); f.lathe('glow', 0, 9.8, -0.4, [[0, 0], [0.35, 0.12], [0.5, 0.42], [0.46, 0.7], [0.26, 0.94], [0, 1.04]], 14, dim(PEARL, 0.85)); f.shade(() => f.box(CRETE, -0.6, 1.9, -1, 0.6, 9.8, 0.2, 0));
  }));
}

export const own: Own = {
  cover: (yd, p) => { if (p.name !== 'shelter') return false; screen(yd, p); return true; }, wall, gate, lamp,
  dress: function* (yd) {
    wellApron(yd); yield 'giếng'; galleries(yd); yield 'giếng'; vaultDoor(yd); yield 'giếng'; wellRail(yd); columns(yd); yield 'giếng'; tracks(yd, [[32, 0.8], [31.6, 8], [30, 14], [22, 22], [14, 27]], 17, 0.45);
    yield* outfit(yd, { lamps: [5, 15, 29, 37], lamp: lamp!, own: [shieldWare, urn, spout, ingots], low: rubble, grass: 0.7 });
    return [[31, 9.6, 1.7, 0.8, 0.3], ...scatterPools(yd, 10, 53, 1.8, 62, 1.1)];
  },
};
