import { hash, noise, type V3 } from '../../saPa/kit';
import type { Forge } from '../forge';
import { LINK, type Piece } from '../layout';
import { CRETE, MARBLE } from '../parts';
import { dim } from '../relics';
import type { Yard } from '../yard';
import { cloud, gloom, grid, HALF, inward, limb, mold, rgb, rock, roundFace, sides, stain, stand, TAU, tiles, tri3, tuft, voussoirs, type Vtx } from './khe1';
import type { Own } from './types';

/**
 * Sân 9 Hồ Trăng: bình phong cuốn thư cẩm thạch khoét trăng tròn, lợp ngói; đá trắng ngậm gương tròn; hồ sen bờ đá chạm cánh sen,
 * lan can lọ hoa đầu nụ sen; tường vôi trắng mái ngói, cửa sổ hoa; cổng nguyệt môn. Trắng ngà, xám tím, ánh trăng nhạt.
 */
const WHITE = 0xe6e2ea, PALE = 0xd3cedb, VEIN = 0xb7b1c2, DEEP = 0x8d8799, TILE = 0x6f6c8a, SILVER = 0x9d98ac, LUNAR = 0xcbb8ff, REED = [0x7f9a72, 0x94ab84, 0x6a8568];
const A = LINK.half + 0.02, O4 = [[0, 0], [0, 0], [0, 0], [0, 0]];

/** Mặt trăng phẳng quay ra +z: sáng dịu, tối dần ra mép, vết loang mềm. `rings`: số vòng lưới. */
const SEAS: [number, number, number, number][] = [[-0.34, 0.38, 0.3, 0.42], [0.02, 0.5, 0.2, 0.34], [-0.52, 0.02, 0.24, 0.36], [-0.14, 0.12, 0.22, 0.3], [0.34, 0.3, 0.17, 0.3], [0.44, -0.44, 0.14, 0.2], [-0.2, -0.5, 0.2, 0.14]];
function lune(f: Forge, x: number, y: number, z: number, R: number, lit: number, seg = 36, rings = 7) {
  const col = rgb(0xd9d0f6), V = (i: number, a: number): Vtx => {
    const q = Math.pow(i / rings, 0.86), u = Math.cos(a) * q, v = Math.sin(a) * q; let sea = 0; for (const [cx, cy, r, k] of SEAS) { const wob = 0.75 + noise(u * 4 + 9, v * 4 + 3, 17) * 0.6; sea += k * Math.exp(-(((u - cx) ** 2 + (v - cy) ** 2) / (r * r * wob))); }
    const b = lit * (1.12 - q * q * 0.34) * (1 - Math.min(0.55, sea)) * (0.94 + noise(u * 9, v * 9, 23) * 0.12); return { p: [x + u * R, y + v * R, z], n: [0, 0, 1], u: 0, v: 0, c: [col[0] * b, col[1] * b, col[2] * b * (1 + sea * 0.12)] };
  };
  for (let s = 0; s < seg; s++) { const a = (s / seg) * TAU, b = ((s + 1) / seg) * TAU; tri3(f, 'glow', V(0, 0), V(1, a), V(1, b)); for (let i = 1; i < rings; i++) { const p = V(i, a), q = V(i + 1, a), r = V(i + 1, b), t = V(i, b); tri3(f, 'glow', p, q, r); tri3(f, 'glow', p, r, t); } }
}
/** Đĩa đá lót sau mặt trăng: lớp phát sáng không ghi vào bước tính bóng khe, thiếu đĩa này thì bóng của phần rỗng phía sau in lên trăng. */
function backing(f: Forge, x: number, y: number, z: number, R: number, n = 24) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; f.tri(MARBLE, [x, y, z], [x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, z], [0, 0], [R, 0], [0, R], DEEP); } }
/** Vành tròn nổi mặt +z, tiết diện vát: bán kính trong r, bề rộng w, nhô `h` từ mặt z. */
function hoop(f: Forge, x: number, y: number, z: number, r: number, w: number, h: number, hex: number, n = 32) {
  const P = (a: number, q: number, o: number): V3 => [x + Math.cos(a) * q, y + Math.sin(a) * q, z + o], b = Math.min(w * 0.3, h);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU, u = a * r, v = c * r, up = (t: number) => 0.92 + 0.14 * Math.sin(t); for (const [r0, z0, r1, z1, k] of [[r, 0, r + b, h, 0.72], [r + b, h, r + w - b, h, 1.08], [r + w - b, h, r + w, 0, 0.84]]) f.quad(MARBLE, P(a, r0, z0), P(a, r1, z1), P(c, r1, z1), P(c, r0, z0), [[u, 0], [u, w * 0.4], [v, w * 0.4], [v, 0]], hex, [k * up(a), k * up(a), k * up(c), k * up(c)]); }
}
/** Khung gờ chữ nhật nổi trên mặt +z. */
function frame(f: Forge, x0: number, x1: number, y0: number, y1: number, z: number, w: number, hex: number) { for (const [a, b, c, d] of [[x0, y0, x1, y0 + w], [x0, y1 - w, x1, y1], [x0, y0 + w, x0 + w, y1 - w], [x1 - w, y0 + w, x1, y1 - w]]) f.box(MARBLE, a, b, z - 0.02, c, d, z + 0.022, hex, { skip: 'n' }); }

/** Bình phong cuốn thư 5 × 2 × 2,4 m: bệ gờ chỉ, thân khoét trăng tròn, hai ô mây cuộn, cuộn thư hai đầu, mái ngói có bờ nóc. */
function screen(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 3 + p.y);
  stand(yd, p, p.y < yd.D / 2 ? Math.PI : 0, (f, s, X, Z, H) => {
    gloom(f, X, Z, H); mold(f, MARBLE, X + 0.04, Z + 0.04, [[0, 0], [0, 0.15], [0.05, 0.19], [0.05, 0.27], [0.11, 0.33], [0.11, 0.36]], VEIN, { ao: 0.5 });
    const bx = X - 0.07, bz = Z - 0.07, top = H - 0.26, rise = 0.11;   // mái thoai thoải để mép ngói sát đỉnh hộp va chạm
    for (const q of [0, Math.PI]) f.at(0, 0, 0, q, () => s.at(0, 0, 0, 0, () => {
      f.at(0, 0, bz, 0, () => {
        roundFace(f, MARBLE, 1.02, 0.36, top, 0.7, 1.19, 0.09, WHITE, [0.72, 1.02], 36);
        for (const m of [-1, 1]) { const a = Math.min(m * 1.02, m * bx), b = Math.max(m * 1.02, m * bx); f.quad(MARBLE, [a, 0.36, 0], [b, 0.36, 0], [b, top, 0], [a, top, 0], [[a, 0.36], [b, 0.36], [b, top], [a, top]], PALE, [0.68, 0.68, 0.98, 0.98]); }
        backing(f, 0, 1.19, -0.086, 0.71); lune(f, 0, 1.19, -0.075, 0.705, 0.52); hoop(f, 0, 1.19, 0, 0.7, 0.1, 0.045, WHITE);
        // Cành trúc khắc nổi vắt ngang mặt trăng
        for (const [x0, y0, x1, y1] of [[-0.62, 0.86, 0.36, 1.3], [-0.4, 0.7, 0.5, 0.92]]) { limb(f, MARBLE, [[x0, y0, -0.045], [(x0 + x1) / 2, (y0 + y1) / 2 + 0.06, -0.03], [x1, y1, -0.045]], 0.02, 0.009, 5, SILVER, { smooth: 3 }); for (let i = 0; i < 6; i++) { const t = 0.2 + i * 0.15, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + 0.05, a = (i % 2 ? 1 : -1) * (0.6 + hash(i, sd) * 0.4) + 0.3, l = 0.17, c = Math.cos(a), e = Math.sin(a); f.quad(MARBLE, [x, y, -0.035], [x + c * l * 0.5 + e * 0.022, y + e * l * 0.5 - c * 0.022, -0.025], [x + c * l, y + e * l, -0.04], [x + c * l * 0.5 - e * 0.022, y + e * l * 0.5 + c * 0.022, -0.025], O4, SILVER, [0.8, 1, 1.1, 1]); } }
        for (const m of [-1, 1]) {
          const a = m > 0 ? 1.14 : -bx + 0.36, b = m > 0 ? bx - 0.36 : -1.14; frame(f, a, b, 0.5, top - 0.14, 0, 0.05, WHITE); const c = (a + b) / 2;
          cloud(f, MARBLE, c - m * 0.1, 1.42, 0.018, 0.23, m, WHITE, 1.5); cloud(f, MARBLE, c + m * 0.14, 0.98, 0.018, 0.17, -m, WHITE, 1.7); cloud(f, MARBLE, c - m * 0.16, 0.72, 0.018, 0.11, m, PALE, 1.8);
          stain(f, 'water', m * 1.6, top - 0.34, 0.006, 1.3, 0.66, 0.6);
        }
        f.box(MARBLE, -bx, top - 0.1, -0.01, bx, top, 0.045, WHITE, { skip: 'n' }); stain(f, 'moss', 0, 0.41, 0.007, X * 1.9, 0.14, 0.55);
      });
      // Cuộn thư ở hai mép
      for (const m of [-1, 1]) { const x = m * (bx - 0.14); f.lathe(MARBLE, x, 0.36, bz - 0.08, [[0.15, 0], [0.17, 0.03], [0.15, 0.07], [0.15, top - 0.45], [0.17, top - 0.41], [0.15, top - 0.36]], 10, WHITE); }
    }));
    for (const m of [-1, 1]) f.at(m * bx, 0, 0, m * HALF, () => { f.quad(MARBLE, [-bz, 0.36, 0], [bz, 0.36, 0], [bz, top, 0], [-bz, top, 0], [[0, 0.36], [bz * 2, 0.36], [bz * 2, top], [0, top]], PALE, [0.66, 0.66, 0.96, 0.96]); frame(f, -bz + 0.3, bz - 0.3, 0.56, top - 0.18, 0, 0.05, WHITE); cloud(f, MARBLE, 0.02, 1.24, 0.018, 0.26, 1, WHITE, 1.1); stain(f, 'moss', 0, 0.48, 0.007, bz * 2, 0.3, 0.6); });
    mold(f, MARBLE, X, Z, [[0.07, top], [0.0, top + 0.05], [0.0, top + 0.1], [0.1, top + 0.13]], WHITE); f.at(-X - 0.04, 0, 0, 0, () => tiles(f, X * 2 + 0.08, top + 0.1, 0, Z + 0.05, rise, TILE, sd, { pitch: 0.21, ridge: 0.07 }));
    for (const m of [-1, 1]) { const x = m * (X + 0.03), y = top + 0.1; const t: V3[] = [[x, y, -m * -(Z + 0.02)], [x, y, -m * (Z + 0.02)], [x, y + rise, 0]]; f.tri(MARBLE, t[0], t[1], t[2], [0, 0], [2, 0], [1, 0.3], PALE); cloud(f, MARBLE, m * (X - 0.1), H + 0.06, 0, 0.13, -m, WHITE, 1.4); }
    f.lathe(MARBLE, 0, H - 0.04, 0, [[0.17, 0], [0.19, 0.05], [0.09, 0.1], [0.07, 0.14]], 10, WHITE); f.lathe('glow', 0, H + 0.1, 0, [[0.03, 0], [0.09, 0.05], [0.105, 0.11], [0.07, 0.18], [0, 0.21]], 10, dim(LUNAR, 0.62));
    for (let i = 0; i < 9; i++) tuft(s, (hash(i, sd, 4) - 0.5) * X * 2, 0, (i % 2 ? 1 : -1) * (Z + 0.05), 0.24, 6, sd + i, REED, 0.6, 0.02);
  });
}

/** Đá ngậm gương 2 × 3 × 3 m: tảng cẩm thạch mòn, gương bạc tròn mài bóng vành khắc tia, sóng nước cuộn dưới chân. */
function mirror(yd: Yard, p: Piece) {
  const sd = Math.round(p.x + p.y * 3);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.box(MARBLE, -X + 0.35, 0, -Z + 0.35, X - 0.35, H - 0.35, Z - 0.35, 0x4a4656, { skip: 'b' });
    for (const q of [0, Math.PI]) f.at(0, 0, 0, q, () => {
      const at = rock(f, MARBLE, -X, 0, 0.02, X, H, Z, { seed: sd + q, hex: q ? PALE : WHITE, r: 0.3, amp: 0.12, ao: 0.5, moss: 0.28, cell: 0.34, freq: 0.9, skip: 'bn' }), y = 1.72, R = 0.92, z = Z - 0.015;
      f.pipe('bronze', [[0, y, 0.6], [0, y, z]], R + 0.05, 32, 0x837e93); lune(f, 0, y, z + 0.004, R, q ? 0.34 : 0.52, 40, 8); hoop(f, 0, y, z - 0.03, R - 0.01, 0.1, 0.06, SILVER, 36);
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, c = Math.cos(a), e = Math.sin(a), l = i % 3 ? 0.07 : 0.13; f.strut('bronze', [c * (R + 0.09), y + e * (R + 0.09), z + 0.01], [c * (R + 0.09 + l), y + e * (R + 0.09 + l), z - 0.01], 0.05, 0.05, SILVER); }
      for (let i = 0; i < 5; i++) { const x = -X + 0.42 + i * ((X * 2 - 0.84) / 4), m = i < 2 ? 1 : i > 2 ? -1 : 1, yy = 0.36 + (i % 2) * 0.1; cloud(f, MARBLE, x, yy, Math.min(Z + 0.02, at(x, yy) + 0.03), 0.19 + (i % 2) * 0.03, m, WHITE, 1.3); }
      stain(f, 'water', 0.9, H - 0.7, Z + 0.004, 0.9, 0.8, 0.5); stain(f, 'moss', 0, 0.16, Z + 0.006, X * 1.7, 0.36, 0.6);
    });
    for (let i = 0; i < 8; i++) tuft(i % 2 ? s : f, (hash(i, sd) - 0.5) * X * 1.6, i % 2 ? 0 : H - 0.1, i % 2 ? (i % 4 === 1 ? 1 : -1) * (Z + 0.03) : (hash(i, sd, 2) - 0.5) * Z, 0.26, 6, sd + i, REED, 0.7, 0.022);
  });
}

/** Lá sen tròn khuyết cuống, mép vểnh, gân sáng. */
function pad(f: Forge, x: number, y: number, z: number, r: number, turn: number, hex: number) {
  const n = 10; for (let q = 0; q < n; q++) { const a = turn + (q / (n + 0.7)) * TAU, b = turn + ((q + 1) / (n + 0.7)) * TAU, h = (t: number) => 0.012 + 0.016 * Math.max(0, Math.sin(t * 3 + turn)); f.tri('plain', [x, y, z], [x + Math.sin(a) * r, y + h(a), z + Math.cos(a) * r], [x + Math.sin(b) * r, y + h(b), z + Math.cos(b) * r], [0, 0], [0, 0], [0, 0], hex, q % 2 ? [1.25, 0.8, 1.05] : [1.25, 1.05, 0.8]); }
}
/** Bông sen: hai lớp cánh khum nhọn đầu hồng tím, đài hạt xanh nhạt. */
function lotus(f: Forge, x: number, y: number, z: number, k: number, seed: number) {
  for (const [n, u, h, w, hue] of [[8, 0.19, 0.11, 0.07, 0xc9a2ea], [6, 0.11, 0.17, 0.06, 0xe9d2fb]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + seed + n, c = Math.cos(a), e = Math.sin(a), B: V3 = [x + e * 0.02, y + 0.01, z + c * 0.02], M = (m: number): V3 => [x + (e * u * 0.75 + c * m * w) * k, y + h * 0.5 * k, z + (c * u * 0.75 - e * m * w) * k], T: V3 = [x + e * u * 1.05 * k, y + h * k, z + c * u * 1.05 * k], O = [0, 0];
    f.tri('plain', B, M(1), T, O, O, O, hue, [0.6, 0.95, 1.3]); f.tri('plain', B, T, M(-1), O, O, O, hue, [0.6, 1.3, 0.95]); f.tri('plain', M(1), B, T, O, O, O, hue, [0.8, 0.5, 1.15]); f.tri('plain', T, B, M(-1), O, O, O, hue, [1.15, 0.5, 0.8]);
  }
  f.lathe('plain', x, y + 0.02, z, [[0.02, 0], [0.045 * k, 0.05], [0.04 * k, 0.065], [0, 0.06]], 6, 0xb9c98a);
}
/** Hồ sen 10 × 12 m: bờ cẩm thạch gờ chỉ chạm cánh sen, lan can trụ nụ sen, đấu lọ hoa đỡ tay vịn. Lòng hồ đúng số đo cũ (mineWater.ts). */
function pond(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 5 + p.y), t = 0.42;
  stand(yd, p, 0, (f, s, X, Z, H) => {
    mold(f, MARBLE, X, Z, [[-0.03, 0], [-0.03, 0.09], [0.04, 0.13], [0.04, 0.33], [-0.02, 0.38], [-0.02, H - 0.03], [0.01, H]], WHITE, { ao: 0.55 });
    sides(f, s, X, Z, (h, i) => {
      const run = (y: number, a: number, b: number, hex: number, k: number[]) => f.quad(MARBLE, [-h + a, y, -a], [h - a, y, -a], [h - b, y, -b], [-h + b, y, -b], [[-h + a, 0], [h - a, 0], [h - b, b - a], [-h + b, b - a]], hex, k); run(H, 0.01, t, PALE, [1.05, 1.05, 0.86, 0.86]);
      const n = Math.round((h * 2) / 0.36), w = (h * 2 - 0.12) / n; for (let q = 0; q < n; q++) { const x = -h + 0.06 + (q + 0.5) * w, T: V3 = [x, 0.325, -0.028], B: V3 = [x, 0.14, -0.012]; for (const m of [-1, 1]) { const K: V3 = [x + m * w * 0.46, 0.27, -0.036], L: V3 = [x + m * w * 0.3, 0.14, -0.036]; if (m > 0) { f.tri(MARBLE, B, K, T, [x, 0], [x + 0.1, 0.1], [x, 0.2], WHITE, [0.72, 0.86, 1.1]); f.tri(MARBLE, B, L, K, [x, 0], [x + 0.1, 0], [x + 0.1, 0.1], WHITE, [0.72, 0.6, 0.86]); } else { f.tri(MARBLE, K, B, T, [x - 0.1, 0.1], [x, 0], [x, 0.2], WHITE, [0.86, 0.72, 1.1]); f.tri(MARBLE, L, B, K, [x - 0.1, 0], [x, 0], [x - 0.1, 0.1], WHITE, [0.6, 0.72, 0.86]); } } }
      const j = Math.round((h * 2) / 1.6); for (let q = 1; q < j; q++) { const x = -h + (q * h * 2) / j + (hash(q, i, sd) - 0.5) * 0.3; stain(f, 'joint', x, H * 0.5, 0.034, 0.1, H, 0.7); f.quad(MARBLE, [x - 0.006, H + 0.002, -0.03], [x + 0.006, H + 0.002, -0.03], [x + 0.006, H + 0.002, -t], [x - 0.006, H + 0.002, -t], O4, 0x55506a); } stain(f, 'moss', 0, 0.12, 0.036, h * 2, 0.26, 0.75);
      // Lan can
      const c = Math.max(1, Math.round((h * 2) / 2)), z = -0.12, step = (h * 2 - 0.24) / c; for (let q = 0; q < c; q++) { const x = -h + 0.12 + q * step; f.block(MARBLE, x - 0.075, H, z - 0.075, x + 0.075, H + 0.8, z + 0.075, 0.018, WHITE, { ao: 0.75 }); f.lathe(MARBLE, x, H + 0.79, z, [[0.06, 0], [0.085, 0.025], [0.045, 0.05], [0.075, 0.09], [0.07, 0.13], [0, 0.2]], 8, WHITE); f.box(MARBLE, x - 0.045, H + 0.2, z + 0.07, x + 0.045, H + 0.66, z + 0.083, PALE, { skip: 'n' }); }
      f.box(MARBLE, -h + 0.12, H + 0.64, z - 0.045, h - 0.12, H + 0.72, z + 0.045, WHITE, { skip: 'ew' }); f.box(MARBLE, -h + 0.12, H + 0.7, z - 0.028, h - 0.12, H + 0.745, z + 0.028, WHITE, { skip: 'ewb' }); f.box(MARBLE, -h + 0.12, H + 0.06, z - 0.035, h - 0.12, H + 0.13, z + 0.035, PALE, { skip: 'ew' });
      for (let q = 0; q < c; q++) for (const u of [1 / 3, 2 / 3]) f.lathe(MARBLE, -h + 0.12 + (q + u) * step, H + 0.13, z, [[0.035, 0], [0.075, 0.12], [0.07, 0.2], [0.03, 0.3], [0.03, 0.36], [0.07, 0.48], [0.075, 0.51]], 7, WHITE);
    });
    f.quad(CRETE, [-X + t, H - 0.32, Z - t], [X - t, H - 0.32, Z - t], [X - t, H - 0.32, -Z + t], [-X + t, H - 0.32, -Z + t], [[0, 0], [X * 2, 0], [X * 2, Z * 2], [0, Z * 2]], 0x3c3a4c);
    for (const [a, b, c, d] of [[-X + t, Z - t, X - t, Z - t], [X - t, -Z + t, -X + t, -Z + t], [-X + t, -Z + t, -X + t, Z - t], [X - t, Z - t, X - t, -Z + t]]) f.quad(MARBLE, [c, H - 0.32, d], [a, H - 0.32, b], [a, H, b], [c, H, d], [[0, 0], [10, 0], [10, 0.32], [0, 0.32]], DEEP, [0.45, 0.45, 1, 1]);
    for (let i = 0; i < 44; i++) {   // lá sen mọc thành đám, để hở mặt nước giữa hồ soi trăng
      const x = (hash(i, sd) - 0.5) * (X * 2 - 1.7), z = (hash(i, sd, 1) - 0.5) * (Z * 2 - 1.7), r = 0.17 + hash(i, sd, 2) * 0.24, y = H - 0.057 + (i % 5) * 0.004; if (noise(x * 0.45 + sd, z * 0.45, 9) < 0.42) continue;
      pad(f, x, y, z, r, hash(i, sd, 3) * TAU, [0x55785a, 0x67865f, 0x466a5a, 0x7a9166][i % 4]); if (i % 3 === 0) lotus(f, x + r * 0.5, y + 0.02, z + r * 0.4, 0.9 + hash(i, sd, 5) * 0.5, i);
    }
  });
}

/** Cửa sổ hoa tròn trên tường: vành đá, lòng tối, hoa bốn cánh và chấn song. */
function rosette(f: Forge, x: number, y: number, r: number) {
  f.at(x, y, 0, 0, () => { for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, b = ((i + 1) / 20) * TAU; f.tri(CRETE, [0, 0, 0.004], [Math.cos(a) * r, Math.sin(a) * r, 0.004], [Math.cos(b) * r, Math.sin(b) * r, 0.004], [0, 0], [r, 0], [0, r], 0x2f2c3e, [1.1, 0.5, 0.5]); } hoop(f, 0, 0, 0.003, r, 0.075, 0.045, WHITE, 20); hoop(f, 0, 0, 0.006, r * 0.24, 0.035, 0.03, WHITE, 10); for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU, P = (t: number, q: number): V3 => [Math.cos(a + t) * q, Math.sin(a + t) * q, 0.022]; for (const m of [-1, 1]) limb(f, MARBLE, [P(0, r * 0.32), P(m * 0.5, r * 0.62), P(m * 0.32, r * 0.86), P(0, r * 0.99)], 0.018, 0.018, 4, WHITE, { smooth: 1 }); f.strut(MARBLE, P(TAU / 8, r * 0.3), P(TAU / 8, r), 0.03, 0.03, PALE); } });
}

export const own: Own = {
  cover: (yd, p) => { if (p.name === 'block') { screen(yd, p); return true; } if (p.name === 'obelisk') { mirror(yd, p); return true; } if (p.name === 'pool') { pond(yd, p); return true; } return false; },
  // Tường vôi trắng ố nước, chân cẩm thạch, cửa sổ hoa tròn, mái ngói ống
  wall: (f, s, L, H, T, q) => {
    const hi = H > 1.6, e = H - 0.2; f.box(CRETE, 0, 0, -T, L, e, -0.05, DEEP, { skip: 'bs' });
    const nx = Math.max(2, Math.round(L / 0.8)), ny = hi ? 5 : 3, lime = rgb(0xffffff), damp = rgb(0x8e8a96);
    grid(f, CRETE, nx, ny, (i, j) => { const x = (i / nx) * L, y = 0.24 + ((e - 0.24) * j) / ny, k = noise(x * 0.8 + q, y * 1.4, 7), low = Math.max(0, 1 - (y - 0.24) / 0.5), run = Math.max(0, noise(x * 2.6 + q, 3, 11) - 0.45) * 1.6 * ((y - 0.2) / e), m = Math.min(1, low * (0.4 + k * 0.6) + run + k * 0.18), b = 1.42 - 0.3 * low; return { p: [x, y, 0], n: [0, 0, 1], u: x, v: y, c: [0, 1, 2].map((c) => (lime[c] + (damp[c] - lime[c]) * m) * b) as [number, number, number] }; });
    f.quad(MARBLE, [0, 0, 0.05], [L, 0, 0.05], [L, 0.21, 0.05], [0, 0.21, 0.05], [[0, 0], [L, 0], [L, 0.21], [0, 0.21]], VEIN, [0.55, 0.55, 1, 1]); f.quad(MARBLE, [0, 0.21, 0.05], [L, 0.21, 0.05], [L, 0.245, 0], [0, 0.245, 0], [[0, 0], [L, 0], [L, 0.06], [0, 0.06]], WHITE, [1.1, 1.1, 0.95, 0.95]);
    const n = Math.max(1, Math.round(L / 3.1)), w = L / n; for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * w; if (i) f.box(MARBLE, i * w - 0.11, 0.2, -0.03, i * w + 0.11, e, 0.05, PALE, { skip: 'nb' }); stain(f, 'water', c + (hash(i, q) - 0.5) * 1.6, e - 0.3, 0.008, 1.5, 0.6, 0.7);
      if (hi) { hoop(f, c, 1.08, 0.002, 0.5, 0.08, 0.045, WHITE, 26); lune(f, c, 1.08, 0.012, 0.505, 0.34, 26, 5); for (const m of [-1, 1]) cloud(f, MARBLE, c + m * 0.86, 0.96, 0.014, 0.16, m, VEIN, 1.3); } else rosette(f, c, 0.68, 0.27);
      stain(f, 'moss', c, 0.12, 0.056, w, 0.24, 0.6); if (i % 2) tuft(s, c + w * 0.3, 0, 0.08, 0.24, 6, q + i, REED, 0.5, 0.02);
    }
    tiles(f, L, e, -T / 2, T / 2 + 0.085, 0.15, TILE, q, { pitch: 0.225, ridge: 0.055, back: !hi });
  },
  // Nguyệt môn: vòng cẩm thạch lớn ôm ngoài lòng cổng 8 × 4,1 m, trụ và xà đá đứng bên trong, song toả tia quanh vầng trăng nhỏ
  gate: (f, s) => {
    const C = 2.6, R = 5.02, W = 0.66, a0 = -Math.asin((C - 0.0) / R), Rx = (y: number) => Math.sqrt(Math.max(0, R * R - (y - C) * (y - C)));
    for (const q of [0, Math.PI]) f.at(0, 0, 0, q, () => {
      voussoirs(f, MARBLE, 0, C, R, R + W, 0, 0.25, a0, Math.PI - a0, 34, 5 + q, PALE, { gap: 0.014 });
      for (const r of [R + 0.1, R + W - 0.14]) for (let i = 0; i < 44; i++) { const a = a0 + ((Math.PI - 2 * a0) * i) / 44, b = a0 + ((Math.PI - 2 * a0) * (i + 1)) / 44, P = (t: number, d: number, z: number): V3 => [Math.cos(t) * d, C + Math.sin(t) * d, z]; f.quad(MARBLE, P(a, r, 0.275), P(a, r + 0.045, 0.275), P(b, r + 0.045, 0.275), P(b, r, 0.275), O4, WHITE, [1.05, 1.05, 1.05, 1.05]); f.quad(MARBLE, P(a, r, 0.24), P(a, r, 0.275), P(b, r, 0.275), P(b, r, 0.24), O4, WHITE, [0.7, 0.8, 0.8, 0.7]); f.quad(MARBLE, P(a, r + 0.045, 0.275), P(a, r + 0.045, 0.24), P(b, r + 0.045, 0.24), P(b, r + 0.045, 0.275), O4, WHITE, [0.9, 0.7, 0.7, 0.9]); }
      for (const m of [-1, 1]) for (let i = 0; i < 6; i++) { const a = HALF - m * (0.34 + i * 0.27), r = R + W * 0.52; f.at(Math.cos(a) * r, C + Math.sin(a) * r, 0.255, 0, () => cloud(f, MARBLE, 0, 0, 0, 0.13, m, WHITE, 1.5), 0, a - HALF); }
      // Tường vôi kẹp giữa trụ và vòng
      for (const m of [-1, 1]) { const N = 6; for (let i = 0; i < N; i++) { const y0 = (i / N) * 4.24, y1 = ((i + 1) / N) * 4.24, x0 = A + 0.5, u = Rx(y0) + 0.06, v = Rx(y1) + 0.06; const Q: V3[] = m > 0 ? [[x0, y0, 0.1], [Math.max(x0, u), y0, 0.1], [Math.max(x0, v), y1, 0.1], [x0, y1, 0.1]] : [[-Math.max(x0, u), y0, 0.1], [-x0, y0, 0.1], [-x0, y1, 0.1], [-Math.max(x0, v), y1, 0.1]]; f.quad(CRETE, Q[0], Q[1], Q[2], Q[3], Q.map((v2) => [v2[0], v2[1]]), WHITE, [0.7, 0.7, 0.9, 0.9]); } }
      // Song toả từ vầng trăng nhỏ trên xà
      const my = 6.42, mr = 0.5; backing(f, 0, my, 0.088, mr + 0.05); lune(f, 0, my, 0.1, mr + 0.04, 0.8, 28, 5); hoop(f, 0, my, 0.06, mr + 0.03, 0.1, 0.1, WHITE, 26);
      for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + TAU / 40, c = Math.cos(a), e = Math.sin(a), b = c * 0 + e * (my - C), far = -b + Math.sqrt(b * b - (my - C) ** 2 + R * R), low = e < 0 ? (my - 5.42) / -e : 99, l = Math.min(far, low) + 0.05; f.strut(MARBLE, [c * (mr + 0.1), my + e * (mr + 0.1), 0.05], [c * l, my + e * l, 0.05], 0.075, 0.1, i % 2 ? PALE : WHITE); }
      // Đèn lồng ngọc trai treo hai bên biển
      for (const m of [-1, 1]) { f.strut('bronze', [m * 3.72, 4.62, 0.34], [m * 3.72, 4.62, 0.62], 0.03, 0.03, SILVER); s.pipe('bronze', [[m * 3.72, 4.6, 0.58], [m * 3.72, 4.4, 0.58]], 0.008, 3, SILVER); f.lathe('glow', m * 3.72, 4.12, 0.58, [[0, 0], [0.09, 0.03], [0.14, 0.11], [0.12, 0.2], [0.05, 0.27]], 10, dim(LUNAR, 0.68)); f.lathe('bronze', m * 3.72, 4.36, 0.58, [[0.12, 0], [0.05, 0.06], [0, 0.07]], 8, SILVER); }
    });
    for (const m of [-1, 1]) f.at(m * (A + 0.33), 0, 0, 0, () => {
      mold(f, MARBLE, 0.36, 0.42, [[0.03, 0], [0.03, 0.34], [0.07, 0.4], [0.07, 0.46], [0.1, 0.54]], VEIN, { ao: 0.5 }); f.block(MARBLE, -0.26, 0.5, -0.32, 0.26, 3.94, 0.32, 0.05, WHITE, { ao: 0.8 }); mold(f, MARBLE, 0.36, 0.42, [[0.1, 3.72], [0.06, 3.8], [0.06, 3.88], [0.02, 3.98], [0.02, 4.22]], WHITE);
      for (const q of [0, Math.PI]) f.at(0, 0, 0, q, () => { frame(f, -0.18, 0.18, 0.78, 3.5, 0.32, 0.035, PALE); cloud(f, MARBLE, 0, 2.9, 0.335, 0.1, 1, WHITE, 1.2); cloud(f, MARBLE, 0, 1.2, 0.335, 0.1, -1, WHITE, 1.2); stain(f, 'moss', 0, 0.2, 0.40, 0.66, 0.36, 0.6); });
    });
    f.block(MARBLE, -A - 0.42, 4.2, -0.3, A + 0.42, 5.3, 0.3, 0.05, PALE); f.box(MARBLE, -A - 0.3, 5.28, -0.36, A + 0.3, 5.42, 0.36, WHITE, { skip: '' });
    // Đỉnh vòng: đá khoá chạm mây đôi
    for (const q of [0, Math.PI]) f.at(0, C + R + W * 0.5, 0, q, () => { f.block(MARBLE, -0.27, -W * 0.5 - 0.1, 0, 0.27, W * 0.5 + 0.12, 0.33, 0.05, WHITE); for (const m of [-1, 1]) cloud(f, MARBLE, m * 0.11, 0, 0.335, 0.1, m, SILVER, 1); });
  },
};
