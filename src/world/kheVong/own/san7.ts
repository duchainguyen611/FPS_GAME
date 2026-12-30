import { hash, type V3 } from '../../saPa/kit';
import type { Forge } from '../forge';
import { LINK, type Piece } from '../layout';
import { BRICK, CRETE, IRON, LUMP, PAINT, YELLOW } from '../parts';
import { flame } from '../relics';
import type { Yard } from '../yard';
import { archFace, gloom, HALF, inward, rgb, sides, stain, stand, tri3, voussoirs, type Vtx } from './khe1';
import type { Own } from './types';

/**
 * Sân 7 Lò Trên Mây: lò nung xây gạch, bốn góc có trụ ốp choãi chân, đai thép siết bu lông, miệng lò cuốn vòm hõm sâu, vòm lò và ống khói thấp trên nóc;
 * toa xỉ thành cong tán đinh, xỉ đông tràn mép; tường gạch cháy sém có hốc thông gió; cổng cuốn gạch nóc giật cấp.
 */
const CLAY = 0xc6ab9d, BURNT = 0x8f7367, FIRE = 0xffcf52, BAND = 0x9a8678;
const A = LINK.half + 0.02, O = [0.875, 0.94];

/** Mặt gạch phẳng tại z, sẫm dần về chân; `k`: độ sáng chân, đỉnh. */
const brick = (f: Forge, x0: number, y0: number, x1: number, y1: number, z: number, hex: number, k: [number, number]) => f.quad(BRICK, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], hex, [k[0], k[0], k[1], k[1]]);
/** Trụ gạch thon: chân nửa rộng `a`, đỉnh nửa rộng `b`; tâm trục (x, z). */
function pier(f: Forge, x: number, z: number, y0: number, y1: number, a: number, b: number, hex: number, k: [number, number], top = false) {
  for (let i = 0; i < 4; i++) f.at(x, 0, z, i * HALF, () => f.quad(BRICK, [-a, y0, a], [a, y0, a], [b, y1, b], [-b, y1, b], [[-a + i, y0], [a + i, y0], [b + i, y1], [-b + i, y1]], hex, [k[0], k[0], k[1], k[1]])); if (top) f.quad(BRICK, [x - b, y1, z + b], [x + b, y1, z + b], [x + b, y1, z - b], [x - b, y1, z - b], [[0, 0], [b * 2, 0], [b * 2, b * 2], [0, b * 2]], hex);
}
/** Bu lông lục giác nhô trên mặt +z. */
function nut(f: Forge, x: number, y: number, z: number, r: number, hex = 0x8a7a6e) { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832, b = ((i + 1) / 6) * 6.2832, P = (t: number, d: number): V3 => [x + Math.cos(t) * r, y + Math.sin(t) * r, z + d]; f.tri(IRON, [x, y, z + r * 0.6], P(a, r * 0.6), P(b, r * 0.6), O, O, O, hex, [1.2, 1, 1]); f.quad(IRON, P(a, 0), P(b, 0), P(b, r * 0.6), P(a, r * 0.6), [O, O, O, O], hex, [0.6, 0.6, 1, 1]); } }

/** Lò nung 3 × 3 m, cao 2,2 m: miệng lò quay vào giữa sân. */
function kiln(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 7 + p.y), cold = hash(sd, 1) < 0.5;
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.shade(() => f.box(CRETE, -0.5, H, -0.85, 0.05, H + 0.9, -0.3, 0));
    f.block(CRETE, -X - 0.06, 0, -Z - 0.06, X + 0.06, 0.16, Z + 0.06, 0.04, 0x9a9088, { ao: 0.5, rough: 0.05, seed: sd });
    const W = X - 0.1, D = Z - 0.1;   // thân lùi 10 cm sau trụ ốp góc
    sides(f, s, W, D, (h, i) => {
      if (i === 0) {
        const R = 0.6, sill = 0.5, cy = 1.0, N = 10, back = -0.5; archFace(f, BRICK, h, 0.12, H - 0.12, R, sill, cy, CLAY, [0.5, 1], N);
        // Lòng miệng lò: thành cuốn đen khói, gạch nung đỏ vàng phía trong, song thép
        const P = (q: number, z: number): V3 => { const a = Math.PI - (q / N) * Math.PI; return [Math.cos(a) * R, cy + Math.sin(a) * R, z]; };
        for (let q = 0; q < N; q++) f.quad(BRICK, P(q, back), P(q + 1, back), P(q + 1, 0), P(q, 0), [[0, 0], [0.19, 0], [0.19, 0.5], [0, 0.5]], 0xffd9a0, [1.5, 1.5, 0.28, 0.28]); for (const m of [-1, 1]) f.quad(BRICK, ...((m < 0 ? [[-R, sill, back], [-R, cy, back], [-R, cy, 0], [-R, sill, 0]] : [[R, sill, 0], [R, cy, 0], [R, cy, back], [R, sill, back]]) as [V3, V3, V3, V3]), [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5]], 0xffd9a0, m < 0 ? [1.5, 1.5, 0.28, 0.28] : [0.28, 0.28, 1.5, 1.5]); f.quad(CRETE, [-R, sill, 0], [R, sill, 0], [R, sill, back], [-R, sill, back], [[0, 0], [1, 0], [1, 0.5], [0, 0.5]], 0xffd9a0, [0.3, 0.3, 1.4, 1.4]);
        f.quad('glow', [-R, sill, back], [R, sill, back], [R, cy, back], [-R, cy, back], [O, O, O, O], FIRE, [1, 1, 0.75, 0.75]); for (let q = 0; q < N; q++) f.tri('glow', [0, cy, back], P(q + 1, back), P(q, back), O, O, O, FIRE, [0.75, 0.4, 0.4]);
        for (let q = 0; q < 7; q++) { const x = -0.42 + q * 0.14, r = 0.1 + hash(q, sd) * 0.05; f.lump(LUMP, x, sill + 0.04, -0.2 - hash(q, sd, 1) * 0.16, r, r * 0.8, r, sd + q, 0x2a2422); } if (!cold) flame(f, 0, sill + 0.03, -0.3, 0.22, 0.5, sd); for (let q = 0; q < 4; q++) { const x = -0.36 + q * 0.24; f.strut(IRON, [x, sill, -0.09], [x, cy + Math.sqrt(R * R - x * x), -0.09], 0.035, 0.035, 0x5a4a42); } f.strut(IRON, [-R, 1.02, -0.07], [R, 1.02, -0.07], 0.05, 0.035, 0x5a4a42);
        voussoirs(f, BRICK, 0, cy, R, R + 0.26, -0.02, 0.07, 0, Math.PI, 15, sd, 0xd4ab94); voussoirs(f, BRICK, 0, cy, R + 0.265, R + 0.36, -0.02, 0.035, 0.05, Math.PI - 0.05, 21, sd + 3, BURNT); for (const m of [-1, 1]) for (let q = 0; q < 4; q++) f.block(CRETE, Math.min(m * R, m * (R + 0.27)), sill + q * 0.125 + 0.004, -0.02, Math.max(m * R, m * (R + 0.27)), sill + (q + 1) * 0.125 - 0.004, 0.065, 0.015, [0xa39083, 0x8f7d72][q % 2], { rough: 0.012, seed: q + m }); f.block(CRETE, -R - 0.36, 0.36, -0.04, R + 0.36, sill, 0.1, 0.03, 0x9a9088, { rough: 0.02, seed: sd });
        // Cửa thép mở áp vào tường
        f.at(R + 0.3, 0, 0.05, 0, () => { f.box(IRON, 0.02, 0.56, 0, 0.42, 1.42, 0.035, 0x8b7466); for (const y of [0.66, 1.26]) { f.box(IRON, -0.02, y, 0.03, 0.4, y + 0.07, 0.05, 0x6d5a4e); nut(s, 0.33, y + 0.035, 0.05, 0.02); } f.box('glow', 0.14, 0.9, 0.034, 0.3, 0.94, 0.04, FIRE, { skip: 'nb' }); });
        stain(f, 'smear', 0, cy + R + 0.38, 0.076, 1.5, 0.9, 1); stain(f, 'fade', 0, H - 0.4, 0.008, 1.7, 0.55, 0.9);
      } else {
        brick(f, -h, 0.12, h, H - 0.12, 0, [0, CLAY, BURNT, 0xb89080][i], [0.5, 1]);
        if (i === 2) { for (let q = 0; q < 3; q++) { const x = -0.6 + q * 0.6; f.box(IRON, x - 0.2, 0.74, -0.02, x + 0.2, 1.28, 0.03, 0x7b685d, { skip: 'n' }); for (let r = 0; r < 4; r++) f.box(PAINT, x - 0.15, 0.82 + r * 0.11, 0.03, x + 0.15, 0.86 + r * 0.11, 0.034, 0x1c1614, { skip: 'n' }); } }
        else { voussoirs(f, BRICK, 0, 1.0, 0.34, 0.56, -0.02, 0.03, 0, Math.PI, 11, sd + i, 0xd4ab94); brick(f, -0.34, 0.62, 0.34, 1.0, 0.012, 0x3c2e29, [0.6, 0.9]); for (let q = 0; q < 8; q++) { const a = (q / 8) * Math.PI, b = ((q + 1) / 8) * Math.PI; f.tri(BRICK, [0, 1, 0.012], [Math.cos(a) * 0.34, 1 + Math.sin(a) * 0.34, 0.012], [Math.cos(b) * 0.34, 1 + Math.sin(b) * 0.34, 0.012], [0, 1], [Math.cos(a) * 0.34, 1 + Math.sin(a) * 0.34], [Math.cos(b) * 0.34, 1 + Math.sin(b) * 0.34], 0x3c2e29); } for (let q = 0; q < 6; q++) f.lump(LUMP, -0.26 + q * 0.105, 0.68, 0.02, 0.06, 0.05, 0.05, q + sd, 0x37302c); }
        stain(f, 'smear', (hash(sd, i) - 0.5) * h, H - 0.75, 0.014, 1.6, 1.1, 1); stain(f, 'rust', (hash(sd, i, 2) - 0.5) * h * 1.4, H - 0.86, 0.016, 0.9, 0.8, 0.9);
      }
      // Hai đai thép ôm thân, chùng nhẹ, bu lông siết ở giữa
      for (const y of [0.3, H - 0.56]) { f.box(IRON, -h, y, -0.02, h, y + 0.12, 0.03, BAND, { skip: 'nlr' }); if (y > 1) { f.box(IRON, -0.16, y - 0.03, 0.028, -0.04, y + 0.15, 0.085, 0x7a6659); f.box(IRON, 0.04, y - 0.03, 0.028, 0.16, y + 0.15, 0.085, 0x7a6659); f.drum(IRON, [-0.24, y + 0.06, 0.06], [0.24, y + 0.06, 0.06], 0.02, 6, 0x4a403b); } for (const m of [-1, 1]) for (const q of [0.45, 0.8]) nut(s, m * h * q, y + 0.06, 0.03, 0.026); }
    });
    // Trụ ốp bốn góc choãi chân, mũ đá, đai thép chạy vòng
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = a * (X - 0.24), z = b * (Z - 0.24); pier(f, x, z, 0.12, H - 0.14, 0.26, 0.2, a * b > 0 ? 0xbd9582 : CLAY, [0.5, 1.02]); f.block(CRETE, x - 0.25, H - 0.16, z - 0.25, x + 0.25, H - 0.02, z + 0.25, 0.03, 0x9a9088, { rough: 0.02, seed: sd + a + b * 3 }); for (const [y, r] of [[0.3, 0.262], [H - 0.56, 0.226]]) f.box(IRON, x - r, y, z - r, x + r, y + 0.12, z + r, BAND); }
    // Nóc: gờ gạch, vòm lò thấp, ống khói lệch về phía sau, xỉ vụn
    f.block(BRICK, -W - 0.02, H - 0.14, -D - 0.02, W + 0.02, H - 0.045, D + 0.02, 0.03, BURNT); f.lathe(BRICK, 0.2, H - 0.03, 0.2, [[1.0, 0], [0.96, 0.12], [0.78, 0.28], [0.48, 0.4], [0.16, 0.45], [0, 0.45]], 14, 0xb08a7a, 0.8, 1.1); for (const y of [0.1]) f.lathe(IRON, 0.2, H + y - 0.06, 0.2, [[0.99, 0], [1.0, 0.0], [0.99, 0.08], [0.95, 0.08]], 14, BAND);
    pier(f, -0.42, -0.72, H - 0.05, H + 0.95, 0.27, 0.21, BURNT, [0.75, 0.9]); f.block(CRETE, -0.68, H + 0.93, -0.98, -0.16, H + 1.03, -0.46, 0.03, 0x9a9088, { rough: 0.02, seed: sd }); f.block(IRON, -0.6, H + 1.02, -0.9, -0.24, H + 1.2, -0.54, 0.05, 0x5b4d45); f.box(LUMP, -0.55, H + 1.195, -0.85, -0.29, H + 1.21, -0.59, 0x100d0c, { skip: 'b' }); f.box(IRON, -0.66, H + 0.42, -0.96, -0.18, H + 0.5, -0.48, BAND);
    for (let i = 0; i < 7; i++) { const a = hash(i, sd, 5) * 6.28; f.lump(LUMP, Math.sin(a) * 1.18, H + 0.02, Math.cos(a) * 1.18, 0.12 + hash(i, sd, 6) * 0.07, 0.08, 0.11, sd + i, i % 3 ? 0x3a322e : 0x6d5548); }
  });
}

/** Toa xỉ: gầm hai giá bánh, thành thép tôn cong ngoài tán đinh, gân chữ U, mép dày; xỉ đông tràn qua mép thành lưỡi. */
function slagCar(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 3 + p.y);
  stand(yd, p, 0, (f, s, X, Z, H) => {
    const D = 0.7, T = H - 0.32; gloom(f, X, Z, H - 0.2); f.box(LUMP, -X + 0.14, 0, -Z + 0.2, X - 0.14, D, Z - 0.2, 0x151617, { skip: 'tb' });
    for (const m of [-1, 1]) f.at(0, 0, m * Z, m > 0 ? 0 : Math.PI, () => s.at(0, 0, m * Z, m > 0 ? 0 : Math.PI, () => {
      for (const c of [-1, 1]) { const x = c * (X - 0.98); for (const o of [-0.46, 0.46]) { f.drum(IRON, [x + o, 0.34, -0.17], [x + o, 0.34, -0.06], 0.34, 18, 0x9a8b80); f.drum(PAINT, [x + o, 0.34, -0.07], [x + o, 0.34, -0.045], 0.27, 16, 0x2c2826); f.drum(IRON, [x + o, 0.34, -0.06], [x + o, 0.34, -0.005], 0.1, 10, 0x6d5f55); for (let q = 0; q < 5; q++) { const a = q * 1.2566; f.strut(IRON, [x + o, 0.34, -0.035], [x + o + Math.cos(a) * 0.27, 0.34 + Math.sin(a) * 0.27, -0.035], 0.05, 0.03, 0x84766c); } }
        f.strut(IRON, [x - 0.78, 0.5, -0.02], [x - 0.3, 0.42, 0], 0.05, 0.13, 0x8a7566, true); f.strut(IRON, [x + 0.78, 0.5, -0.02], [x + 0.3, 0.42, 0], 0.05, 0.13, 0x8a7566, true); f.box(IRON, x - 0.32, 0.36, -0.06, x + 0.32, 0.5, 0.015, 0x9a8272); for (let q = 0; q < 4; q++) f.box(PAINT, x - 0.13, 0.5 + q * 0.035, -0.05, x + 0.13, 0.525 + q * 0.035, 0.0, 0x34302d); for (const o of [-0.22, 0.22]) nut(s, x + o, 0.43, 0.015, 0.028); }
      f.box(IRON, -X, D - 0.08, -0.12, X, D + 0.1, -0.0, 0x93796a, { skip: 'n' }); f.box(IRON, -X, D - 0.1, -0.12, X, D - 0.07, 0.03, 0xa18878, { skip: 'n' }); f.box(IRON, -X, D + 0.09, -0.12, X, D + 0.12, 0.03, 0xa18878, { skip: 'n' }); for (let i = 0; i < 11; i++) nut(s, -X + 0.25 + i * 0.45, D + 0.01, 0.0, 0.022);
      const n = Math.round((X * 2) / 0.36); for (let q = 0; q < n; q++) { const a = -X + (q * X * 2) / n, b = -X + ((q + 1) * X * 2) / n; if (Math.abs((a + b) / 2) > 0.75) continue; f.quad(PAINT, [a, D - 0.07, 0.004], [b, D - 0.07, 0.004], [b, D + 0.09, 0.004], [a, D + 0.09, 0.004], [O, O, O, O], q % 2 ? 0x25272b : YELLOW); }
    }));
    // Thành toa: tôn dày uốn phồng nhẹ, hàng đinh tán, gân đứng, chân sẫm; vệt xỉ chảy
    const steel = rgb(0xa8988c), hot = rgb(0x6a4a3c), B = 5; sides(f, s, X, Z, (h, i) => {
      const n = i % 2 ? 2 : 4, w = (h * 2) / n, bend = (t: number) => -0.045 - 0.05 * (1 - Math.sin(t * Math.PI)), V = (x: number, t: number): Vtx => { const e = Math.cos(t * Math.PI) * -0.17, q = hash(Math.round(x * 5), Math.round(t * 9), sd + i), k = (0.55 + t * 0.4) * (0.9 + q * 0.2); return { p: [x, D + 0.1 + t * (T - D - 0.1), bend(t)], n: [0, e, 1], u: x + i, v: t * 1.7, c: [0, 1, 2].map((r) => (steel[r] + (hot[r] - steel[r]) * Math.max(0, t - 0.72) * 2.6) * k) as [number, number, number] }; };
      for (let q = 0; q < n * 2; q++) for (let r = 0; r < B; r++) { const a = V(-h + (q * w) / 2, r / B), b = V(-h + ((q + 1) * w) / 2, r / B), c = V(-h + ((q + 1) * w) / 2, (r + 1) / B), d = V(-h + (q * w) / 2, (r + 1) / B); tri3(f, IRON, a, b, c); tri3(f, IRON, a, c, d); }
      for (let q = 0; q <= n; q++) { const x = Math.max(-h + 0.07, Math.min(h - 0.07, -h + q * w)); f.box(IRON, x - 0.07, D + 0.1, -0.1, x + 0.07, T, -0.012, 0xb09c8e, { skip: 'nbt', ao: 0.7 }); f.box(IRON, x - 0.03, D + 0.1, -0.02, x + 0.03, T, 0.012, 0x8f7c70, { skip: 'nbt', ao: 0.7 }); for (let r = 0; r < 7; r++) for (const m of q === 0 ? [1] : q === n ? [-1] : [-1, 1]) nut(s, x + m * 0.12, D + 0.22 + r * 0.2, -0.05, 0.017); }
      f.block(IRON, -h - 0.02, T - 0.13, -0.16, h + 0.02, T + 0.07, 0.04, 0.03, 0xb4a092); for (let q = 0; q < n * 2; q++) nut(s, -h + (q + 0.5) * (w / 2), T - 0.03, 0.04, 0.024);
      // Lưỡi xỉ đông tràn mép
      for (let q = 0; q < (i % 2 ? 1 : 3); q++) { const x = (hash(q, i, sd) - 0.5) * h * 1.6, l = 0.35 + hash(q, i, sd + 1) * 0.55, r = 0.12 + hash(q, i, sd + 2) * 0.1; for (let u = 0; u < 6; u++) { const t = u / 5; f.lump(LUMP, x + Math.sin(u * 1.7 + q) * 0.05, T + 0.08 - l * t, 0.03 - t * 0.035, r * (1 - t * 0.55), 0.12, 0.055, sd * 7 + q * 9 + u, u % 2 ? 0x3b332f : 0x4a3e38); } }
      stain(f, 'rust', (hash(sd, i) - 0.5) * h, T - 0.62, -0.006, 1.4, 1.1, 1); stain(f, 'water', (hash(sd, i, 1) - 0.5) * h * 1.6, T - 0.5, -0.004, 1.2, 0.9, 0.8);
      if (i % 2) { for (let r = 0; r < 5; r++) f.drum(IRON, [-0.2, D + 0.26 + r * 0.27, 0.05], [0.2, D + 0.26 + r * 0.27, 0.05], 0.016, 5, 0x7c6c62); for (const m of [-1, 1]) f.strut(IRON, [m * 0.2, D + 0.14, 0.05], [m * 0.2, T - 0.1, 0.05], 0.035, 0.02, 0x8f7c70); }
    });
    for (const m of [-1, 1]) { f.box(IRON, m > 0 ? X - 0.02 : -X - 0.06, D - 0.12, -Z + 0.02, m > 0 ? X + 0.06 : -X + 0.02, D + 0.12, Z - 0.02, 0x93796a); f.strut(IRON, [m * X, D, 0], [m * (X + 0.2), D, 0], 0.16, 0.16, 0x5b4f48, true); for (const o of [-0.8, 0.8]) f.drum(IRON, [m * (X + 0.05), D, o], [m * (X + 0.16), D, o], 0.13, 10, 0x6d5f55); }
    // Mặt xỉ: vỏ nguội nứt, lõi vàng ánh lên qua khe
    f.quad('glow', [-X + 0.12, T - 0.02, Z - 0.12], [X - 0.12, T - 0.02, Z - 0.12], [X - 0.12, T - 0.02, -Z + 0.12], [-X + 0.12, T - 0.02, -Z + 0.12], [O, O, O, O], 0xe0a52e); for (let i = 0; i < 40; i++) { const x = -X + 0.35 + ((i % 10) + hash(i, sd) * 0.7) * ((X * 2 - 0.7) / 10), z = -Z + 0.35 + (Math.floor(i / 10) + hash(i, sd, 1) * 0.7) * ((Z * 2 - 0.7) / 4), q = 0.26 + hash(i, sd, 2) * 0.12, c = 1 - Math.hypot(x / X, z / Z); f.lump(LUMP, x, T + 0.0 + Math.max(0, c) * 0.2, z, q, q * 0.55, q, sd * 3 + i, [0x35302d, 0x2a2624, 0x4a4039][i % 3]); }
  });
}

export const own: Own = {
  cover: (yd, p) => { if (p.name === 'block') { kiln(yd, p); return true; } if (p.name === 'cart') { slagCar(yd, p); return true; } return false; },
  // Tường gạch cháy sém: trụ liền tường, gờ gạch nhô, hốc thông gió có chấn song, neo chữ X, mũ đá đúc
  wall: (f, s, L, H, T, q) => {
    const hi = H > 1.6, n = Math.max(1, Math.round(L / 3)), w = L / n; f.box(BRICK, 0, 0, -T, L, H - 0.1, -0.1, 0x6a5148, { skip: 'sb' });
    for (let i = 0; i < n; i++) {
      const a = i * w, b = a + w, c = (a + b) / 2, k = hash(i, q), hex = [CLAY, 0xb89080, 0xa98273][Math.floor(k * 3)], top = H - 0.24; f.at(c, 0, -0.045, 0, () => { archFace(f, BRICK, w / 2, 0, top, 0.3, hi ? 0.8 : 0.34, hi ? 1.05 : 0.56, hex, [0.42, 1], 6); brick(f, -0.32, 0.3, 0.32, hi ? 1.4 : 0.9, -0.05, 0x2a211e, [0.5, 0.8]); voussoirs(f, BRICK, 0, hi ? 1.05 : 0.56, 0.3, 0.42, -0.05, 0.035, 0, Math.PI, 9, q + i, 0xd4ab94); for (const x of [-0.18, 0, 0.18]) f.strut(IRON, [x, hi ? 0.8 : 0.34, -0.02], [x, (hi ? 1.05 : 0.56) + Math.sqrt(0.09 - x * x), -0.02], 0.022, 0.022, 0x7b685d); });
      f.box(BRICK, a - 0.19, 0, -0.06, a + 0.19, H - 0.16, 0.03, 0xb48c7b, { skip: 'nb', ao: 0.5 }); f.block(CRETE, a - 0.23, H - 0.17, -T - 0.06, a + 0.23, H + 0.05, 0.07, 0.03, 0xa59b92, { rough: 0.02, seed: q + i });
      stain(f, 'smear', c + (k - 0.5) * w * 0.5, H * 0.62, -0.036, 1.8, hi ? 1.7 : 1.1, 1); if (k > 0.5) stain(f, 'fade', a + w * 0.24, H * 0.4, -0.034, 1.1, 0.8, 0.8);
      if (hi) { const x = a + w * 0.2; for (const m of [-1, 1]) f.strut(IRON, [x - 0.14, 1.42 - m * 0.14, -0.03], [x + 0.14, 1.42 + m * 0.14, -0.03], 0.045, 0.03, 0x7b685d); nut(s, x, 1.42, -0.015, 0.035); }
    }
    // Gờ gạch nhô hai hàng rồi mũ đá
    f.box(BRICK, 0, H - 0.3, -T, L, H - 0.2, -0.005, 0xd4ab94, { skip: 'n' }); f.box(BRICK, 0, H - 0.2, -T - 0.02, L, H - 0.1, 0.03, 0xb48c7b, { skip: 'n' }); let x = 0, i = 0; while (x < L - 0.05) { let e = x + 0.85 + hash(i, q, 2) * 0.25; if (L - e < 0.5) e = L; f.block(CRETE, x + 0.006, H - 0.1, -T - 0.05, e - 0.006, H, 0.055, 0.025, hash(i, q, 3) < 0.3 ? 0x877d75 : 0x9a9088, { rough: 0.02, seed: q + i }); x = e; i++; }
  },
  // Cổng cuốn gạch: hai trụ choãi, cuốn dẹt ba lớp gạch trên lòng cổng, tường nóc giật cấp gắn neo chữ X, hai ống khói gạch
  gate: (f, s) => {
    const N = 26, half = A, rise = 0.32, base = 4.16, rad = (half * half + rise * rise) / (2 * rise), yc = base + rise - rad, a1 = Math.asin(half / rad);
    for (const m of [-1, 1]) {
      const c = m * (A + 0.42); pier(f, c, 0, 0.3, 5.6, 0.41, 0.38, CLAY, [0.5, 1]); f.block(CRETE, c - 0.42, 0, -0.5, c + 0.46, 0.32, 0.46, 0.05, 0x9a9088, { ao: 0.5, rough: 0.03, seed: m }); f.block(CRETE, c - 0.41, 3.86, -0.46, c + 0.44, 4.1, 0.42, 0.04, 0xa59b92, { rough: 0.02, seed: m + 2 }); for (const y of [1.25, 2.75]) { f.box(IRON, c - 0.41, y, -0.42, c + 0.42, y + 0.13, 0.42, BAND); for (const x of [-0.25, 0, 0.25]) nut(s, c + x, y + 0.065, 0.42, 0.03); }
      f.block(CRETE, c - 0.46, 5.58, -0.46, c + 0.46, 5.78, 0.46, 0.04, 0xa59b92, { rough: 0.02, seed: m + 3 }); pier(f, c, 0, 5.76, 7.7, 0.34, 0.25, BURNT, [0.8, 0.95]); f.block(CRETE, c - 0.33, 7.66, -0.33, c + 0.33, 7.82, 0.33, 0.04, 0x9a9088, { seed: m + 4 }); f.lathe(IRON, c, 7.8, 0, [[0.2, 0], [0.2, 0.3], [0.26, 0.32], [0.26, 0.4], [0.16, 0.4], [0.15, 0.2]], 9, 0x5b4d45); f.box(IRON, c - 0.31, 6.7, -0.31, c + 0.31, 6.8, 0.31, BAND); f.at(0, 0, 0.4, 0, () => stain(f, 'smear', c, 2.2, 0.024, 0.9, 1.6, 0.9));
      f.lathe('glow', m * (A - 0.32), 3.6, 0.55, [[0, 0], [0.1, 0.04], [0.12, 0.2], [0.08, 0.3], [0, 0.32]], 8, 0xfff0c0); f.lathe(IRON, m * (A - 0.32), 3.9, 0.55, [[0.17, 0], [0.05, 0.13], [0, 0.15]], 8, 0x4a3f3a); f.pipe(IRON, [[m * (A - 0.32), 4.0, 0.55], [m * (A - 0.32), 4.3, 0.5], [m * (A + 0.02), 4.3, 0.4]], 0.022, 5, 0x4a3f3a, 0.12);
    }
    for (const z of [1, -1]) f.at(0, 0, 0, z > 0 ? 0 : Math.PI, () => {
      voussoirs(f, BRICK, 0, yc, rad, rad + 0.3, 0, 0.38, HALF - a1, HALF + a1, 44, 7 + z, 0xd4ab94); voussoirs(f, BRICK, 0, yc, rad + 0.305, rad + 0.46, 0, 0.34, HALF - a1 * 0.98, HALF + a1 * 0.98, 40, 9 + z, BURNT, { inner: false });
      for (let i = 0; i < N; i++) { const x0 = -half + (i * half * 2) / N, x1 = x0 + (half * 2) / N, Y = (x: number) => yc + Math.sqrt((rad + 0.45) ** 2 - x * x), top = 5.62; f.quad(BRICK, [x0, Y(x0), 0.3], [x1, Y(x1), 0.3], [x1, top, 0.3], [x0, top, 0.3], [[x0, Y(x0)], [x1, Y(x1)], [x1, top], [x0, top]], CLAY, [0.8, 0.8, 1, 1]); }
      // Tường nóc giật cấp
      for (const [x, y0, y1] of [[2.9, 5.76, 6.35], [1.8, 6.35, 6.95], [0.8, 6.95, 7.5]]) { brick(f, -x, y0 - 0.02, x, y1, 0.24, CLAY, [0.9, 1]); f.block(CRETE, -x - 0.06, y1 - 0.02, z > 0 ? -0.3 : -0.29, x + 0.06, y1 + 0.1, 0.3, 0.03, 0xa59b92, { rough: 0.02, seed: x }); } f.box(BRICK, -half, 5.6, 0, half, 5.7, 0.33, 0xd4ab94, { skip: 'nlr' }); f.box(CRETE, -half, 5.7, 0, half, 5.78, 0.37, 0xa59b92, { skip: 'nlr' });
      for (const x of [-2.1, 2.1]) { for (const m of [-1, 1]) f.strut(IRON, [x - 0.2, 6.06 - m * 0.18, 0.26], [x + 0.2, 6.06 + m * 0.18, 0.26], 0.06, 0.035, 0x7b685d); nut(f, x, 6.06, 0.275, 0.05); } voussoirs(f, BRICK, 0, 6.5, 0.36, 0.55, 0.2, 0.29, 0, Math.PI * 2, 18, 3, 0xd4ab94); f.drum(IRON, [0, 6.5, 0.2], [0, 6.5, 0.25], 0.36, 16, 0x4a3f3a); stain(f, 'smear', 1.4, 6.2, 0.248, 2.4, 1.2, 0.9); stain(f, 'smear', -1.6, 6.6, 0.248, 2.0, 1.3, 0.8);
    });
    for (const m of [-1, 1]) for (const [x, y0, y1] of [[2.9, 5.76, 6.35], [1.8, 6.35, 6.95], [0.8, 6.95, 7.5]]) f.at(m * x, 0, 0, m * HALF, () => brick(f, -0.24, y0, 0.24, y1, 0, 0xb48c7b, [0.8, 0.95]));
  },
};
