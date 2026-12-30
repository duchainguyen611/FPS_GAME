import { hash, type V3 } from '../saPa/kit';
import { markUV, type Mark } from './atlas';
import type { Forge } from './forge';
import type { Piece } from './layout';
import { localRect } from './local';
import { CRETE, IRON, LUMP, MARK, PAINT, TIN, WOOD, YELLOW } from './parts';
import { HALF, OXIDE, ringOf } from './structures';
import type { Yard } from './yard';

/**
 * Khối chắn riêng của tám sân thêm (yards.json: grave, block, cart, bamboo, obelisk, ice, pylon, pool), nặn cùng kiểu với đồ mỏ của
 * structures.ts: khối lớn cạnh sắc, đá đẽo, thép tán đinh, một màu nhấn mỗi sân. Mặt đồ bám mặt hộp va chạm (lệch không quá 10 cm ở tầm người).
 */
type Draw = (f: Forge, s: Forge, X: number, Z: number, H: number) => void;
/** Dựng trong khung đặt ở tâm khối, mặt trước +z quay theo `yaw`; X, Z: nửa rộng, nửa sâu trong khung đó. */
function stand(yd: Yard, p: Piece, yaw: number, draw: Draw) {
  const r = localRect(yd.id, p), f = yd.base(p.y), s = yd.small(p.y), turn = Math.abs(Math.sin(yaw)) > 0.5, x = (r.minX + r.maxX) / 2, z = (r.minZ + r.maxZ) / 2;
  f.at(x, 0, z, yaw, () => s.at(x, 0, z, yaw, () => draw(f, s, (turn ? p.d : p.w) / 2, (turn ? p.w : p.d) / 2, p.top)));
}
/** Quay mặt trước về trục giữa sân. */
const inward = (yd: Yard, p: Piece) => (p.x < yd.W / 2 ? HALF : -HALF);
/** Bốn mặt đứng của khối: `draw` vẽ trong khung có mặt là z = 0, `h` nửa rộng mặt đó, `i` số thứ tự (0 trước, 1 phải, 2 sau, 3 trái). */
function sides(f: Forge, s: Forge, X: number, Z: number, draw: (h: number, i: number) => void) {
  for (let i = 0; i < 4; i++) { const a = i * HALF, d = i % 2 ? X : Z, x = Math.sin(a) * d, z = Math.cos(a) * d; f.at(x, 0, z, a, () => s.at(x, 0, z, a, () => draw(i % 2 ? Z : X, i))); }
}
const stain = (f: Forge, m: Mark, x: number, y: number, z: number, w: number, h: number, k: number) => f.sheet(MARK, [x, y, z], [w / 2, 0, 0], [0, h / 2, 0], markUV(m), 0xffffff, k);
const gloom = (f: Forge, X: number, Z: number, H: number, pad = 0.14) => f.shade(() => f.box(CRETE, -X + pad, 0, -Z + pad, X - pad, H - 0.08, Z - pad, 0, { skip: 'b' }));
const bolt = (f: Forge, x: number, y: number, z: number, r = 0.03, hex = 0x5b5048) => f.quad(IRON, [x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z], [[0, 0], [r, 0], [r, r], [0, r]], hex, [0.7, 0.7, 1.25, 1.25]);
/** Đổi độ sáng một mã màu. */
export const dim = (hex: number, k: number) => { const c = (n: number) => Math.min(255, Math.round(((hex >> n) & 255) * k)); return (c(16) << 16) | (c(8) << 8) | c(0); };

/** Mặt tường đá đẽo / gạch xây ở z = 0, từ x0 tới x1, y0 tới y1: mỗi viên một tấm vát cạnh, so le, dày mỏng khác nhau; mạch sâu tối phía sau. */
export function courses(f: Forge, x0: number, x1: number, y0: number, y1: number, rows: number, size: number, seed: number, hex: number, o: { deep?: number; joint?: number; ao?: number } = {}) {
  const D = o.deep ?? 0.055, g = o.joint ?? 0.014, h = (y1 - y0) / rows, b = Math.min(0.035, h * 0.16), dark = dim(hex, 0.34); f.quad(CRETE, [x0, y0, -D], [x1, y0, -D], [x1, y1, -D], [x0, y1, -D], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], dark);
  for (let r = 0; r < rows; r++) {
    const a = y0 + r * h + g, c = a + h - g * 2; let x = x0; let i = 0;
    while (x < x1 - 0.01) {
      const q = hash(i, r, seed); let w = size * (0.62 + q * 0.8); if (i === 0 && r % 2) w *= 0.55; let e = x + w; if (x1 - e < size * 0.4) e = x1;
      const u = x + g, v = e - g, z = -0.018 + hash(i, r, seed + 2) * 0.024, t = [0.86, 1, 1.1, 0.94, 0.78][Math.floor(hash(i, r, seed + 1) * 5)] * ((o.ao ?? 0.7) + (1 - (o.ao ?? 0.7)) * Math.min(1, (r + 0.6) / 2.5)), k = [t * 0.93, t * 0.93, t * 1.03, t * 1.03], P: V3[] = [[u + b, a + b, z], [v - b, a + b, z], [v - b, c - b, z], [u + b, c - b, z]], E: V3[] = [[u, a, z - b - 0.015], [v, a, z - b - 0.015], [v, c, z - b - 0.015], [u, c, z - b - 0.015]], U = (p: V3) => [p[0] + seed * 0.37, p[1]];
      f.quad(CRETE, P[0], P[1], P[2], P[3], P.map(U), hex, k);
      for (let j = 0; j < 4; j++) { const n = (j + 1) % 4, m = t * [0.62, 0.88, 1.25, 0.88][j]; f.quad(CRETE, E[j], E[n], P[n], P[j], [U(E[j]), U(E[n]), U(P[n]), U(P[j])], hex, [m, m, m, m]); }
      x = e; i++;
    }
  }
}
/** Bốn mặt xây đá quanh một khối, thêm mặt trên. */
function masonry(f: Forge, s: Forge, X: number, Z: number, y0: number, y1: number, rows: number, size: number, seed: number, hex: number, top = true) {
  sides(f, s, X, Z, (h, i) => courses(f, -h, h, y0, y1, rows, size, seed + i * 7, hex)); if (top) f.quad(CRETE, [-X, y1, Z], [X, y1, Z], [X, y1, -Z], [-X, y1, -Z], [[-X, Z], [X, Z], [X, -Z], [-X, -Z]], hex, [0.95, 0.95, 0.95, 0.95]);
}
/** Ngọn lửa mặt gãy: ba lưỡi, chân trắng ngọn vàng (đỏ, cam để dành cho dấu báo đòn), đáy ở (x, y, z). */
export function flame(f: Forge, x: number, y: number, z: number, r: number, h: number, seed: number, hues = [0xf0b432, 0xffd450, 0xfff2bc]) {
  [[0, 0, 1], [2.2, 0.5, 0.62], [4.6, 0.46, 0.5]].forEach(([turn, off, k], j) => { const cx = x, cz = z; x = cx + Math.sin(turn + seed) * r * off; z = cz + Math.cos(turn + seed) * r * off; const n = 6 - (j ? 1 : 0), R: [number, number][] = [[0.55, 0], [1, 0.24], [0.62, 0.56], [0.2, 0.82]], P = (i: number, q: number): V3 => { const a = ((i % n) / n) * 6.283 + seed + j + q * 0.45, m = R[q][0] * r * k * (0.8 + hash(i % n, q, seed + j) * 0.45), sway = R[q][1] * 0.18 * r * Math.sin(seed * 3 + j); return [x + Math.sin(a) * m + sway, y + R[q][1] * h * k, z + Math.cos(a) * m]; }, tip: V3 = [x + 0.25 * r * Math.sin(seed * 5), y + h * k, z + 0.2 * r * Math.cos(seed * 7)], O = [0.875, 0.94]; for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) f.quad('glow', P(i, q), P(i + 1, q), P(i + 1, q + 1), P(i, q + 1), [O, O, O, O], hues[[2, 1, 0][q]], q ? [1, 1, 0.85, 0.85] : [0.8, 0.8, 1, 1]); f.tri('glow', P(i, 3), P(i + 1, 3), tip, O, O, O, hues[0], [0.8, 0.8, 0.5]); } x = cx; z = cz; });
}
/** Chảo lửa trên ba chân, đáy chảo ở y. */
export function brazier(f: Forge, x: number, y: number, z: number, r: number, seed: number, hues?: number[], stem = 0) {
  if (stem) { f.lathe(IRON, x, y - stem, z, [[r * 0.5, 0], [r * 0.42, 0.1], [r * 0.16, 0.2], [r * 0.14, stem - 0.12], [r * 0.5, stem]], 6, 0x5d5049); } else for (let i = 0; i < 3; i++) { const a = i * 2.094 + seed; f.strut(IRON, [x + Math.sin(a) * r * 0.95, y - r * 0.5, z + Math.cos(a) * r * 0.95], [x + Math.sin(a) * r * 0.5, y + 0.05, z + Math.cos(a) * r * 0.5], 0.05, 0.05, 0x5d5049, true); }
  f.lathe(IRON, x, y, z, [[r * 0.34, -0.02], [r * 0.82, r * 0.22], [r, r * 0.56], [r * 1.12, r * 0.6], [r * 1.12, r * 0.7], [r * 0.9, r * 0.66], [r * 0.6, r * 0.5], [0, r * 0.46]], 8, 0x6d5a4e);
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + seed; f.lump(LUMP, x + Math.sin(a) * r * 0.6, y + r * 0.62, z + Math.cos(a) * r * 0.6, r * 0.24, r * 0.17, r * 0.22, seed * 10 + i, 0x26211f); } flame(f, x, y + r * 0.55, z, r * 0.72, r * 2.1, seed, hues);
}

// ───────────── Sân 6: mộ đá, bệ bia ─────────────
const TOMB = 0x909a8f, GHOST = 0x46d8c8;
/** Bia đá đầu cung: chân ở y, rộng `w`, cao `h`, dày `d`; mặt trước +z khắc hàng nét và vành tròn. */
export function stele(f: Forge, x: number, y: number, z: number, w: number, h: number, d: number, hex: number, o: { lit?: number; lines?: boolean } = {}) {
  const n = 8, sh = h - w * 0.42, P: [number, number][] = [[-w / 2, 0], [w / 2, 0], [w / 2, sh]]; for (let i = 1; i < n; i++) { const a = (i / n) * Math.PI; P.push([(Math.cos(a) * w) / 2, sh + Math.sin(a) * w * 0.42]); } P.push([-w / 2, sh]);
  f.at(x, y, z, 0, () => {
    const c: V3 = [0, sh * 0.7, d / 2], bev = 0.045, inset = (p: [number, number], k: number): V3 => { const dx = -p[0], dy = sh * 0.7 - p[1], l = Math.hypot(dx, dy) || 1; return [p[0] + (dx / l) * bev * k, Math.max(0, p[1] + (dy / l) * bev * k), d / 2]; };
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], A = inset(a, 1.3), B = inset(b, 1.3); f.tri(CRETE, c, A, B, [c[0], c[1]], [A[0], A[1]], [B[0], B[1]], hex, [1, 0.92, 0.92]); const cb: V3 = [c[0], c[1], -d / 2]; f.tri(CRETE, cb, [b[0], b[1], -d / 2], [a[0], a[1], -d / 2], [0, c[1]], [b[0], b[1]], [a[0], a[1]], hex, [0.7, 0.7, 0.7]);
      f.quad(CRETE, [a[0], a[1], d / 2 - bev], [b[0], b[1], d / 2 - bev], B, A, [[a[0], a[1]], [b[0], b[1]], [b[0], b[1] + 0.05], [a[0], a[1] + 0.05]], hex, [1.12, 1.12, 1.12, 1.12]); f.quad(CRETE, [a[0], a[1], -d / 2], [b[0], b[1], -d / 2], [b[0], b[1], d / 2 - bev], [a[0], a[1], d / 2 - bev], [[a[1] + a[0], 0], [b[1] + b[0], 0], [b[1] + b[0], d], [a[1] + a[0], d]], hex, [0.8, 0.8, 0.95, 0.95]);
    }
    const r = w * 0.27; f.sheet(MARK, [0, sh - r * 0.1, d / 2 + 0.006], [r, 0, 0], [0, r, 0], markUV('crest'), 0xffffff, 1); 
    if (o.lines !== false) for (let i = 0; i < 5; i++) for (let q = 0; q < 7; q++) { const l = 0.05 + hash(i, q, x + z) * 0.05, u = (i - 2) * w * 0.16, v = sh - r * 1.35 - (q + 0.5) * ((sh - r * 1.35 - 0.25) / 7); if (v < 0.2) continue; f.box(PAINT, u - 0.018, v - l / 2, d / 2 - 0.01, u + 0.018, v + l / 2, d / 2 + 0.004, o.lit ?? 0x3d443e, { skip: 'nb' }); }
  });
}
/** Mộ đá: bệ hai cấp, thân có trụ góc và ô khắc, khe sáng lục, mái đá dốc bốn phía vểnh góc. */
function tomb(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 5 + p.y * 3);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    const T = H - 0.72; gloom(f, X, Z, H - 0.3); f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.3, Z + 0.05, 0.06, 0x79827a, { ao: 0.5, rough: 0.05, seed: sd }); f.block(CRETE, -X, 0.26, -Z, X, 0.52, Z, 0.08, 0x88928a, { ao: 0.8, rough: 0.03, seed: sd + 1 });
    f.box(CRETE, -X + 0.1, 0.5, -Z + 0.1, X - 0.1, T, Z - 0.1, dim(TOMB, 0.86), { skip: 'tb', ao: 0.7 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.block(CRETE, a * (X - 0.2) - 0.18, 0.5, b * (Z - 0.2) - 0.18, a * (X - 0.2) + 0.18, T, b * (Z - 0.2) + 0.18, 0.05, 0x9aa499, { ao: 0.8, seed: sd + a + b * 3 });
    f.block(CRETE, -X - 0.02, T - 0.04, -Z - 0.02, X + 0.02, T + 0.16, Z + 0.02, 0.07, 0x9aa499, { rough: 0.03, seed: sd + 2 });
    sides(f, s, X - 0.1, Z - 0.1, (h, i) => {
      const w = h - 0.32, m = (0.62 + T) / 2; for (const [a, b, c, d] of [[-w, 0.6, w, 0.68], [-w, T - 0.16, w, T - 0.08], [-w, 0.6, -w + 0.08, T - 0.08], [w - 0.08, 0.6, w, T - 0.08]]) f.box(CRETE, a, b, 0, c, d, 0.055, 0xa2aca0, { skip: 'n' });
      if (i === 0) { f.sheet(MARK, [0, m, 0.012], [0.52, 0, 0], [0, 0.52, 0], markUV('crest'), 0xffffff, 1); ringOf(f, 0, m, 0.008, 0.55, 0.03, 20, 0x6f7a55, 0.045); for (const q of [-1, 1]) for (let j = 0; j < 3; j++) f.box('glow', q * (0.74 + j * 0.13) - 0.022, 0.86, 0.004, q * (0.74 + j * 0.13) + 0.022, T - 0.3, 0.014, GHOST, { skip: 'nb' }); }
      else if (i === 2) stele(f, 0, 0.55, 0.0, 0.9, T - 0.62, 0.12, 0x9aa499); else for (const q of [-1, 1]) { f.sheet(MARK, [q * w * 0.5, m, 0.01], [0.36, 0, 0], [0, 0.36, 0], markUV('crest'), 0xffffff, 0.9); }
      stain(f, 'moss', 0, 0.86, 0.02, w * 1.9, 0.6, 0.9); stain(f, 'water', (hash(sd, i) - 0.5) * w, T - 0.42, 0.018, 1.1, 0.7, 0.75); if (hash(sd, i, 3) > 0.45) stain(f, 'crack', (hash(sd, i, 4) - 0.5) * w * 1.2, m, 0.019, 1.0, 1.0, 0.9);
    });
    // Mái đá: bốn mặt dốc, góc vểnh; một ngôi mộ nắp xô lệch
    const bad = hash(sd, 9) < 0.45; f.at(0, 0, 0, bad ? 0.05 : 0, () => {
      const E = T + 0.14, up = E + 0.17, R = H + 0.02, a = X + 0.02, b = Z + 0.02, rz = Math.max(0.15, b - 0.95), C: V3[] = [[-a, up, b], [a, up, b], [a, up, -b], [-a, up, -b]], G: V3[] = [[0, R, rz], [0, R, -rz]];
      const slope = (p0: V3, p1: V3, g0: V3, g1: V3, k: number) => { const mid = (u: V3, v: V3, t: number, y: number): V3 => [u[0] + (v[0] - u[0]) * t, y, u[2] + (v[2] - u[2]) * t], e0 = mid(p0, p1, 0.22, E + 0.04), e1 = mid(p0, p1, 0.78, E + 0.04), U = (v: V3) => [v[0] + v[2], v[1] * 1.4]; for (const t of [[p0, e0, g0], [e0, e1, g1], [e0, g1, g0], [e1, p1, g1]]) f.tri(CRETE, t[0], t[1], t[2], U(t[0]), U(t[1]), U(t[2]), 0x808b82, [k, k, k * 1.12]); for (const [q, w] of [[p0, e0], [e0, e1], [e1, p1]]) f.quad(CRETE, [q[0] * 0.985, q[1] - 0.12, q[2] * 0.985], [w[0] * 0.985, w[1] - 0.12, w[2] * 0.985], w, q, [[0, 0], [1, 0], [1, 0.1], [0, 0.1]], 0x6d776f, [0.8, 0.8, 1, 1]); };
      slope(C[0], C[1], G[0], G[0], 1.05); slope(C[1], C[2], G[0], G[1], 0.95); slope(C[2], C[3], G[1], G[1], 0.85); slope(C[3], C[0], G[1], G[0], 0.95);
      f.block(CRETE, -0.13, R - 0.14, -rz - 0.12, 0.13, R + 0.1, rz + 0.12, 0.05, 0x9aa499, { seed: sd + 6 }); for (const q of [-1, 1]) f.lathe(CRETE, 0, R + 0.06, q * rz, [[0.12, 0], [0.16, 0.08], [0.07, 0.2], [0, 0.26]], 6, 0xa2aca0);
    });
    for (let i = 0; i < 5; i++) { const a = hash(i, sd) * 6.28; s.lump(CRETE, Math.sin(a) * (X + 0.24), 0.008, Math.cos(a) * (Z + 0.24), 0.12, 0.024, 0.11, sd + i, 0x7d867e); }
  });
}
/** Bệ bia: nền đá xếp, mặt trong gắn ba tấm bia lớn nhỏ. */
function steleBlock(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 5 + p.y);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); masonry(f, s, X - 0.02, Z - 0.02, 0.24, H - 0.24, 3, 0.9, sd, 0x7f8981); f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.26, Z + 0.05, 0.05, 0x747d75, { ao: 0.5, rough: 0.05, seed: sd }); f.block(CRETE, -X - 0.03, H - 0.26, -Z - 0.03, X + 0.03, H, Z + 0.03, 0.07, 0x97a196, { rough: 0.05, seed: sd + 1 });
    for (const q of [0, Math.PI]) f.at(0, 0, 0, q, () => { stele(f, 0, 0.27, Z - 0.03, 1.15, H - 0.56, 0.14, 0xa2ac9f, { lit: q ? undefined : GHOST }); for (const m of [-1, 1]) stele(f, m * 1.55, 0.27, Z - 0.04, 0.85, H - 0.8, 0.14, 0x939d92); stain(f, 'moss', 0, 0.55, Z + 0.04, X * 1.9, 0.6, 0.9); for (const m of [-1, 1]) stain(f, 'water', m * 0.95, H - 0.6, Z + 0.012, 0.9, 0.7, 0.7); });
    for (let i = 0; i < 6; i++) f.lump(CRETE, (hash(i, sd) - 0.5) * X * 1.7, H + 0.04, (hash(i, sd, 2) - 0.5) * Z * 1.5, 0.2, 0.13, 0.18, sd + i, 0x8a948a);
  });
}

// ───────────── Sân 7: toa chắn nhiệt, lò nung ─────────────
const SLAG = 0xffcf52;
/** Gầm toa: bánh thép, khung giá chuyển hướng, dầm bệ; gầm bịt kín tới sát đất. Trả về cao độ mặt sàn toa. */
function bogie(f: Forge, s: Forge, X: number, Z: number, deck = 0.72) {
  f.box(LUMP, -X + 0.12, 0, -Z + 0.16, X - 0.12, deck - 0.1, Z - 0.16, 0x17181a, { skip: 'tb' });
  for (const m of [-1, 1]) f.at(0, 0, m * Z, m > 0 ? 0 : Math.PI, () => s.at(0, 0, m * Z, m > 0 ? 0 : Math.PI, () => {
    for (const c of [-1, 1]) { const x = c * (X - 0.95); for (const o of [-0.42, 0.42]) { f.drum(IRON, [x + o, 0.33, -0.14], [x + o, 0.33, -0.05], 0.33, 12, 0x6d625b); f.drum(IRON, [x + o, 0.33, -0.05], [x + o, 0.33, -0.015], 0.13, 8, 0x3f3a37); } f.block(IRON, x - 0.72, 0.3, -0.12, x + 0.72, 0.52, 0.0, 0.05, 0x7a6456); f.box(PAINT, x - 0.1, 0.2, -0.05, x + 0.1, 0.52, 0.02, 0x2d2f32); for (const o of [-0.6, 0.6]) bolt(s, x + o, 0.42, 0.006, 0.035); }
    f.box(IRON, -X, deck - 0.2, -0.1, X, deck + 0.02, 0.0, 0x86695a, { skip: 'n' }); f.quad(IRON, [-0.5, 0.12, -0.06], [0.5, 0.12, -0.06], [0.62, deck - 0.2, -0.02], [-0.62, deck - 0.2, -0.02], [[0, 0], [1, 0], [1, 0.5], [0, 0.5]], 0x6b5549);
    for (let i = 0; i < Math.floor(X * 2.4); i++) bolt(s, -X + 0.25 + i * 0.42, deck - 0.09, 0.005, 0.026);
  }));
  for (const m of [-1, 1]) { f.box(IRON, m > 0 ? X - 0.02 : -X - 0.05, deck - 0.24, -Z, m > 0 ? X + 0.05 : -X + 0.02, deck + 0.04, Z, 0x7a5f52); f.strut(IRON, [m * X, deck - 0.14, 0], [m * (X + 0.22), deck - 0.14, 0], 0.16, 0.14, 0x4b4440, true); f.box(LUMP, m > 0 ? X - 0.12 : -X + 0.02, 0.04, -Z + 0.2, m > 0 ? X - 0.02 : -X + 0.12, deck - 0.2, Z - 0.2, 0x1d1e20, { skip: 'tb' }); }
  return deck;
}
/** Toa chắn nhiệt: thành thép gân đứng, tấm chịu lửa, nẹp vàng đen, trên chất quặng còn đỏ. */
function hotCar(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 3 + p.y);
  stand(yd, p, 0, (f, s, X, Z, H) => {
    const D = bogie(f, s, X, Z), T = H - 0.38; gloom(f, X, Z, H - 0.2); f.box(IRON, -X + 0.06, D, -Z + 0.06, X - 0.06, T, Z - 0.06, 0x7f6254, { skip: 'tb', ao: 0.7 });
    sides(f, s, X, Z, (h, i) => {
      const n = i % 2 ? 3 : 6, w = (h * 2) / n; for (let q = 0; q <= n; q++) { const x = Math.max(-h + 0.05, Math.min(h - 0.05, -h + q * w)); f.box(IRON, x - 0.055, D, -0.07, x + 0.055, T, 0.0, 0x92705f, { skip: 'nbt', ao: 0.75 }); }
      for (let q = 0; q < n; q++) { const a = -h + q * w + 0.1, b = a + w - 0.2; f.box(TIN, a, D + 0.12, -0.06, b, T - 0.16, -0.028, hash(q, i, sd) < 0.3 ? 0x6f7476 : 0x5d6c70, { skip: 'n', ao: 0.8 }); if (hash(q, i, sd + 1) < 0.45) stain(f, 'rust', (a + b) / 2, T - 0.5, -0.02, w * 0.8, 0.8, 0.9); if (i % 2 === 0 && (q === 1 || q === 4)) for (let j = 0; j < 4; j++) f.box('glow', a + 0.08, D + 0.42 + j * 0.17, -0.028, b - 0.08, D + 0.46 + j * 0.17, -0.02, SLAG, { skip: 'nb' }); }
      f.box(IRON, -h - 0.02, T - 0.12, -0.12, h + 0.02, T + 0.05, 0.025, 0xa2806c, { skip: 'n' }); const m = Math.round((h * 2) / 0.42); for (let q = 0; q < m; q++) f.box(PAINT, -h + (q * h * 2) / m, D + 0.02, -0.01, -h + ((q + 1) * h * 2) / m, D + 0.14, 0.012, q % 2 ? 0x25272b : YELLOW, { skip: 'nb' });
      for (let q = 0; q < n; q++) bolt(s, -h + (q + 0.5) * w, T - 0.035, 0.03, 0.035);
    });
    f.quad(LUMP, [-X, T, Z], [X, T, Z], [X, T, -Z], [-X, T, -Z], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x1d1a19); f.quad('glow', [-X + 0.5, T + 0.05, Z - 0.4], [X - 0.5, T + 0.05, Z - 0.4], [X - 0.5, T + 0.05, -Z + 0.4], [-X + 0.5, T + 0.05, -Z + 0.4], [[0.875, 0.94], [0.875, 0.94], [0.875, 0.94], [0.875, 0.94]], 0xc8901c);
    for (let i = 0; i < 26; i++) { const x = (hash(i, sd) - 0.5) * (X * 2 - 0.5), z = (hash(i, sd, 1) - 0.5) * (Z * 2 - 0.5), q = 0.2 + hash(i, sd, 2) * 0.17; f.lump(LUMP, x, T + 0.06 + (1 - Math.hypot(x / X, z / Z)) * 0.16, z, q, q * 0.7, q, sd * 3 + i, i % 4 ? 0x2b2826 : 0x3d322c); }
  });
}
/** Lò nung gạch chịu lửa đai thép; miệng lò cung tròn đỏ rực quay vào giữa sân. */
function kiln(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 7 + p.y);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.block(CRETE, -X - 0.04, 0, -Z - 0.04, X + 0.04, 0.24, Z + 0.04, 0.05, 0x7c7670, { ao: 0.5, rough: 0.04, seed: sd });
    sides(f, s, X, Z, (h, i) => {
      courses(f, -h, h, 0.22, H - 0.22, 8, 0.5, sd + i, [0x9c6a52, 0xa5735a, 0x916049][i % 3], { deep: 0.04 });
      for (const y of [0.42, H - 0.5]) { f.box(IRON, -h - 0.015, y, -0.02, h + 0.015, y + 0.15, 0.032, 0x7c6455, { skip: 'n' }); for (let q = 0; q < 6; q++) bolt(s, -h + 0.28 + q * ((h * 2 - 0.56) / 5), y + 0.075, 0.038, 0.032); }
      for (const m of [-1, 1]) f.box(IRON, m * (h - 0.06) - 0.09, 0.22, -0.02, m * (h - 0.06) + 0.09, H - 0.2, 0.036, 0x826a5b, { skip: 'nb' });
      if (i === 0) {   // miệng lò: vòm cung gạch, song sắt, lửa bên trong
        const n = 8, R = 0.62, cy = 1.02, A = (t: number, r: number): [number, number] => [Math.cos(t) * r, cy + Math.sin(t) * r], O = [0.875, 0.94], arc = Array.from({ length: n + 1 }, (_, q) => A(Math.PI - (q / n) * Math.PI, R)); f.box('glow', -R, 0.5, 0.012, R, cy, 0.034, SLAG, { skip: 'nbt' }); for (let q = 0; q < n; q++) f.tri('glow', [0, cy, 0.034], [arc[q + 1][0], arc[q + 1][1], 0.034], [arc[q][0], arc[q][1], 0.034], O, O, O, SLAG, [1.15, 0.7, 0.7]);
        for (let q = 0; q < n; q++) { const a = Math.PI - (q / n) * Math.PI, b = Math.PI - ((q + 1) / n) * Math.PI, u = A(a, R), v = A(b, R), w = A(b, R + 0.24), y = A(a, R + 0.24), k = 0.85 + hash(q, sd) * 0.3; f.quad(CRETE, [u[0], u[1], 0.075], [v[0], v[1], 0.075], [w[0], w[1], 0.075], [y[0], y[1], 0.075], [[0, 0], [0.2, 0], [0.2, 0.24], [0, 0.24]], 0x7f7a74, [k, k, k, k].map((e) => e)); f.quad(CRETE, [v[0], v[1], 0.075], [u[0], u[1], 0.075], [u[0], u[1], 0], [v[0], v[1], 0], [[0, 0], [0.2, 0], [0.2, 0.1], [0, 0.1]], 0x6b4a36); f.quad(CRETE, [y[0], y[1], 0.075], [w[0], w[1], 0.075], [w[0], w[1], 0], [y[0], y[1], 0], [[0, 0], [0.2, 0], [0.2, 0.1], [0, 0.1]], 0x7f7a74, [1.1, 1.1, 0.8, 0.8]); }
        for (const m of [-1, 1]) f.box(CRETE, m > 0 ? R : -R - 0.24, 0.42, 0, m > 0 ? R + 0.24 : -R, cy, 0.075, 0x7f7a74, { skip: 'nb' }); f.box(CRETE, -R - 0.3, 0.34, 0, R + 0.3, 0.5, 0.09, 0x6c6864, { skip: 'n' }); for (let q = 0; q < 5; q++) f.strut(IRON, [-0.44 + q * 0.22, 0.5, 0.06], [-0.44 + q * 0.22, cy + Math.sqrt(Math.max(0, R * R - (-0.44 + q * 0.22) ** 2)) - 0.02, 0.06], 0.035, 0.035, 0x231c19); f.strut(IRON, [-R, 0.98, 0.062], [R, 0.98, 0.062], 0.04, 0.03, 0x231c19);
        stain(f, 'fade', 0, H - 0.42, 0.04, 1.6, 0.5, 0.8); stain(f, 'smear', 0, cy + R + 0.32, 0.078, 1.5, 0.7, 0.9);
      } else { stain(f, 'smear', (hash(sd, i) - 0.5) * h, 1.2, 0.02, 1.4, 1.2, 0.8); if (i === 2) { for (let q = 0; q < 3; q++) f.box('glow', -0.5, 0.82 + q * 0.2, 0.012, 0.5, 0.87 + q * 0.2, 0.022, SLAG, { skip: 'nb' }); f.box(IRON, -0.62, 0.7, -0.01, 0.62, 1.38, 0.012, 0x3a332f, { skip: 'n' }); } }
    });
    f.block(IRON, -X - 0.03, H - 0.22, -Z - 0.03, X + 0.03, H, Z + 0.03, 0.05, 0x77645a); f.lathe(IRON, 0, H, 0, [[0.62, 0], [0.6, 0.1], [0.34, 0.14], [0.3, 0.26], [0.18, 0.28]], 10, 0x5d5049); f.lathe('glow', 0, H + 0.24, 0, [[0, 0], [0.22, 0.02]], 8, SLAG); for (const a of [-1, 1]) for (const b of [-1, 1]) f.lump(LUMP, a * (X - 0.4), H + 0.05, b * (Z - 0.4), 0.2, 0.14, 0.18, sd + a + b * 3, 0x2b2826);
  });
}

// ───────────── Sân 8: rào trúc, bệ đá vuốt ─────────────
const CANE = [0x74463c, 0x643c35, 0x855a49, 0x553631, 0x784f44];
/** Một thân trúc từ chân (x, y, z) lên cao `h`, ngả theo (lx, lz), có đốt; ngọn xoè lá đỏ. */
export function cane(f: Forge, x: number, y: number, z: number, h: number, r: number, lx: number, lz: number, seed: number, leafy = true) {
  const n = Math.max(3, Math.round(h / 1.1)), P = (t: number): V3 => [x + lx * t * t, y + h * t, z + lz * t * t], hex = CANE[Math.floor(hash(seed, 1) * 5)];
  for (let i = 0; i < n; i++) { const a = P(i / n), b = P((i + 1) / n), q = r * (1 - 0.45 * (i / n)); f.pipe(PAINT, [a, b], q, 6, dim(hex, 0.8 + (i / n) * 0.35)); f.drum(PAINT, [b[0], b[1] - 0.025, b[2]], [b[0], b[1] + 0.025, b[2]], q * 1.25, 6, dim(hex, 0.62)); }
  if (!leafy) return; const O = [0, 0], N: V3[] = [[-0.3, 0.9, 0.2], [-0.3, 0.9, 0.2], [-0.3, 0.9, 0.2]];
  for (let i = 0; i < 20; i++) {
    const t = 0.5 + hash(seed, i, 2) * 0.52, c = P(Math.min(1, t)), a = hash(seed, i, 3) * 6.283, l = 0.5 + hash(seed, i, 4) * 0.5, w = 0.07 + hash(seed, i, 5) * 0.05, d = 0.35 + hash(seed, i, 6) * 0.6, dx = Math.sin(a), dz = Math.cos(a), o = 0.2 + hash(seed, i, 7) * 0.5, B: V3 = [c[0] + dx * o * 0.4, c[1] + 0.12, c[2] + dz * o * 0.4], M: V3 = [c[0] + dx * (o + l * 0.5), c[1] + 0.1 - d * 0.2, c[2] + dz * (o + l * 0.5)], T: V3 = [c[0] + dx * (o + l), c[1] - d * 0.8, c[2] + dz * (o + l)], hue = [0x74382f, 0x84503a, 0x5f322b, 0x8c6a4a][Math.floor(hash(seed, i, 8) * 4)], L: V3 = [M[0] - dz * w, M[1], M[2] + dx * w], R: V3 = [M[0] + dz * w, M[1], M[2] - dx * w];
    for (const [p, q, s, k] of [[B, L, T, 1.05], [B, T, L, 0.7], [B, T, R, 0.95], [B, R, T, 0.65]] as [V3, V3, V3, number][]) f.tri('plain', p, q, s, O, O, O, hue, [k * 0.8, k, k * 1.1], N);
  }
}
/** Bụi trúc đỏ: quanh khối là rào thân trúc bó dây cao tới mặt hộp, giữa bụi trúc mọc vượt lên cao. */
function bamboo(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 5 + p.y * 3);
  stand(yd, p, 0, (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.box(LUMP, -X + 0.2, 0, -Z + 0.2, X - 0.2, H - 0.22, Z - 0.2, 0x2c1c19, { skip: 'b', top: 0x3f2a22 });
    sides(f, s, X, Z, (h, i) => {
      const n = Math.round((h * 2) / 0.19), w = (h * 2) / n; for (let q = 0; q < n; q++) { const x = -h + (q + 0.5) * w, k = hash(q, i, sd), r = w * (0.46 + k * 0.08), t = H - 0.03 - k * 0.16; f.pipe(PAINT, [[x, -0.02, -r - 0.012], [x + (k - 0.5) * 0.02, t, -r - 0.012]], r, 6, dim(CANE[Math.floor(hash(q, i, sd + 1) * 5)], 0.72 + k * 0.4)); for (const y of [0.35 + k * 0.3, 1.0 + k * 0.35]) f.drum(PAINT, [x, y - 0.02, -r - 0.012], [x, y + 0.02, -r - 0.012], r * 1.12, 6, 0x5f2a22); f.tri(PAINT, [x - r, t, -r], [x + r, t, -r], [x, t + 0.12, -r * 1.2], [0, 0], [1, 0], [0, 1], 0xc99a6c); }
      for (const y of [0.52, H - 0.42]) for (let q = 0; q < 3; q++) f.pipe(WOOD, [[-h, y + q * 0.05, 0.008], [h, y + q * 0.05 + (hash(q, i, sd) - 0.5) * 0.03, 0.008]], 0.022, 5, [0xa08a62, 0x8a744e, 0xb09a70][q]);
      stain(f, 'moss', 0, 0.28, 0.012, h * 2, 0.5, 0.8);
    });
    for (let i = 0; i < 15; i++) { const x = (hash(i, sd) - 0.5) * (X * 2 - 0.9), z = (hash(i, sd, 2) - 0.5) * (Z * 2 - 0.9); cane(f, x, H - 0.4, z, 4.6 + hash(i, sd, 3) * 3.4, 0.075 + hash(i, sd, 4) * 0.035, x * 0.5 + (hash(i, sd, 5) - 0.5), z * 0.4 + (hash(i, sd, 6) - 0.5), sd * 20 + i); }
    f.shade(() => { for (let i = 0; i < 5; i++) { const x = (hash(i, sd) - 0.5) * X, z = (hash(i, sd, 2) - 0.5) * Z; f.box(CRETE, x - 0.9, H + 2.6 + i * 0.3, z - 0.5, x + 0.5, H + 2.7 + i * 0.3, z + 0.6, 0); } });
  });
}
/** Bệ đá canh cổng rừng: đá đẽo sậm có vết vuốt cào, đai gỗ, khắc huy hiệu Mắt Khe. Hai khối chồng nhau dựng thành một. */
function clawStone(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 5 + p.y);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.28, Z + 0.05, 0.06, 0x6d5d57, { ao: 0.5, rough: 0.05, seed: sd }); masonry(f, s, X, Z, 0.26, H - 0.3, 3, 1.15, sd, 0x8c776d); f.block(CRETE, -X - 0.04, H - 0.34, -Z - 0.04, X + 0.04, H, Z + 0.04, 0.1, 0x9a857a, { rough: 0.06, seed: sd + 2 });
    for (const q of [0, Math.PI]) f.at(0, 0, 0, q, () => { const z = Z + 0.012; f.sheet(MARK, [0, 1.0, z], [0.66, 0, 0], [0, 0.66, 0], markUV('crest'), 0xffffff, 1); ringOf(f, 0, 1.0, z - 0.02, 0.7, 0.035, 22, 0x8a6a48, 0.05); for (const m of [-1, 1]) { f.at(m * X * 0.62, 1.02, z + 0.004, 0, () => { f.sheet(MARK, [0, 0, 0], [0.85, 0, 0], [0, 0.75, 0], markUV('claw'), 0xffffff, 1); f.sheet(MARK, [0.05, 0.02, 0.003], [0.85, 0, 0], [0, 0.75, 0], markUV('claw'), 0xffffff, 0.8); }, 0, m * 0.35); stain(f, 'moss', m * X * 0.5, 0.5, z, X, 0.55, 0.8); } stain(f, 'crack', X * 0.3, 1.1, z + 0.002, 1.3, 1.3, 0.8); });
    for (let i = 0; i < 7; i++) f.lump(CRETE, (hash(i, sd) - 0.5) * X * 1.7, H + 0.05, (hash(i, sd, 2) - 0.5) * Z * 1.5, 0.24, 0.15, 0.2, sd + i, 0x8f7a70);
  });
}

// ───────────── Sân 9: bình phong trăng, trụ gương, bể nước ─────────────
const MOONSTONE = 0xaaa5b6, PEARL = 0xcfc4f2, SILVER = 0x9d98ac;
/** Đĩa trăng nổi trên mặt +z: lòng sáng dịu, vành bạc, vết loang mặt trăng. */
export function moonDisc(f: Forge, x: number, y: number, z: number, R: number, lit = 0.62, seg = 28) {
  const O = [0.875, 0.94], P = (a: number, r: number): V3 => [x + Math.sin(a) * r, y + Math.cos(a) * r, z]; for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.28319, b = ((i + 1) / seg) * 6.28319, k = lit * (0.86 + 0.14 * Math.sin(a * 2 + 1)); f.tri('glow', [x, y, z], P(b, R), P(a, R), O, O, O, PEARL, [lit * 1.05, k * 0.72, k * 0.72]); }
  for (const [i, [cx, cy, cr]] of [[-0.34, 0.36, 0.3], [-0.06, 0.5, 0.22], [-0.5, 0.04, 0.24], [-0.2, 0.14, 0.2], [0.42, -0.46, 0.16]].entries()) { const q = R * cr, n = 9; for (let j = 0; j < n; j++) { const u = (j / n) * 6.283, v = ((j + 1) / n) * 6.283, c: V3 = [x + cx * R, y + cy * R, z + i * 0.0006]; f.tri('glow', [c[0], c[1], z + 0.004], [c[0] + Math.cos(u) * q, c[1] + Math.sin(u) * q * 0.8, z + 0.004], [c[0] + Math.cos(v) * q, c[1] + Math.sin(v) * q * 0.8, z + 0.004], O, O, O, 0xb3a8da, [lit * 0.8, lit * 0.7, lit * 0.7]); } }
  ringOf(f, x, y, z - 0.01, R + R * 0.06, R * 0.07, seg, SILVER, 0.07);
}
/** Viền mây cuộn nổi trên mặt +z. */
function cloudBand(f: Forge, x0: number, x1: number, y: number, z: number, hex: number, size = 0.34) {
  const n = Math.max(1, Math.round((x1 - x0) / (size * 2.1))), w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w, m = i % 2 ? 1 : -1, pts: V3[] = []; for (let q = 0; q <= 9; q++) { const t = q / 9, a = t * 7.2, r = size * 0.52 * (1 - t * 0.78); pts.push([x + m * Math.sin(a) * r, y + Math.cos(a) * r, z]); } f.pipe(CRETE, pts, 0.032, 5, hex); f.strut(CRETE, [x - w / 2, y + size * 0.52, z], [x + w / 2, y + size * 0.52, z], 0.06, 0.06, hex); }
}
/** Bình phong đá: đế, thân khắc đĩa trăng giữa hai dải mây, mũ cong. */
function moonScreen(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 3 + p.y);
  stand(yd, p, p.y < yd.D / 2 ? Math.PI : 0, (f, _, X, Z, H) => {
    gloom(f, X, Z, H); f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.34, Z + 0.05, 0.08, 0x87829a, { ao: 0.55, rough: 0.03, seed: sd }); f.block(CRETE, -X + 0.04, 0.3, -Z + 0.04, X - 0.04, H - 0.3, Z - 0.04, 0.1, MOONSTONE, { ao: 0.75, rough: 0.03, seed: sd + 1 }); f.block(CRETE, -X - 0.03, H - 0.42, -Z - 0.03, X + 0.03, H - 0.18, Z + 0.03, 0.07, 0x9a95aa, { rough: 0.03, seed: sd + 2 }); f.block(CRETE, -X + 0.25, H - 0.2, -Z + 0.2, X - 0.25, H, Z - 0.2, 0.1, 0xb4afc0, { rough: 0.02, seed: sd + 3 });
    for (const m of [-1, 1]) f.at(m * (X - 0.24), H - 0.16, 0, 0, () => f.block(CRETE, -0.16, 0, -Z + 0.22, 0.16, 0.34, Z - 0.22, 0.09, 0xa39eb2, { seed: sd + 4 }), 0, -m * 0.5);
    for (const q of [0, Math.PI]) f.at(0, 0, 0, q, () => { const z = Z - 0.03; moonDisc(f, 0, 1.18, z + 0.012, 0.66, 0.55); for (const m of [-1, 1]) { cloudBand(f, m > 0 ? 0.95 : -X + 0.25, m > 0 ? X - 0.25 : -0.95, 0.75, z + 0.01, 0xc0bacd); cloudBand(f, m > 0 ? 1.05 : -X + 0.25, m > 0 ? X - 0.25 : -1.05, 1.42, z + 0.01, 0xb5afc4, 0.28); stain(f, 'water', m * 1.5, H - 0.72, z + 0.008, 1.2, 0.7, 0.6); } stain(f, 'moss', 0, 0.56, z + 0.006, X * 1.9, 0.5, 0.65); });
  });
}
/** Trụ gương: tấm đá đứng gắn gương bạc tròn lớn soi vào giữa sân. */
function mirrorStone(yd: Yard, p: Piece) {
  const sd = Math.round(p.x + p.y * 3);
  stand(yd, p, inward(yd, p), (f, _, X, Z, H) => {
    gloom(f, X, Z, H); f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.36, Z + 0.05, 0.07, 0x858097, { ao: 0.55, rough: 0.03, seed: sd }); f.block(CRETE, -X, 0.32, -Z, X, H, Z, 0.16, MOONSTONE, { ao: 0.75, rough: 0.05, seed: sd + 1 });
    for (const q of [0, Math.PI]) f.at(0, 0, 0, q, () => { const z = Z + 0.01; moonDisc(f, 0, 1.68, z + 0.012, 1.02, q ? 0.3 : 0.7, 32); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; f.strut('bronze', [Math.sin(a) * 1.17, 1.68 + Math.cos(a) * 1.17, z + 0.02], [Math.sin(a) * (i % 2 ? 1.24 : 1.3), 1.68 + Math.cos(a) * (i % 2 ? 1.24 : 1.3), z + 0.02], 0.09, 0.05, 0x8d8798); } cloudBand(f, -X + 0.15, X - 0.15, 0.52, z + 0.01, 0xc0bacd, 0.26); stain(f, 'crack', X * 0.55, 2.5, z + 0.006, 0.9, 0.9, 0.7); });
    for (const m of [-1, 1]) for (const n of [-1, 1]) f.lathe('bronze', m * (X - 0.22), H - 0.02, n * (Z - 0.22), [[0.13, 0], [0.15, 0.08], [0.06, 0.18], [0, 0.26]], 6, SILVER);
  });
}
/** Bể nước thấp: bờ đá quanh khối, lòng chứa nước (mineWater.ts vẽ mặt nước), lá và nụ sen; `frost`: bể băng, bờ bê tông. */
function pool(yd: Yard, p: Piece, frost: boolean) {
  const sd = Math.round(p.x * 5 + p.y), C = frost ? 0xa9b6c0 : 0x9a95aa;
  stand(yd, p, 0, (f, s, X, Z, H) => {
    const t = frost ? 0.22 : 0.42; sides(f, s, X, Z, (h, i) => {
      const n = Math.max(2, Math.round((h * 2) / 1.15)), w = (h * 2) / n; for (let q = 0; q < n; q++) { const a = -h + q * w, k = hash(q, i, sd), m = i % 2 ? t : 0; if (i % 2 && (q === 0 || q === n - 1)) { /* góc do hai cạnh kia dựng */ } const x0 = Math.max(-h + m, a + 0.012), x1 = Math.min(h - m, a + w - 0.012); if (x1 - x0 < 0.05) continue; f.block(CRETE, x0, 0, -t, x1, H + (k - 0.5) * 0.03, 0.0 + (k - 0.5) * 0.02, 0.05, dim(C, 0.88 + k * 0.2), { ao: 0.55, rough: 0.02, seed: sd + q + i * 20 }); }
      if (!frost) for (let q = 0; q < n * 2; q++) { const x = -h + (q + 0.5) * (w / 2); f.tri(CRETE, [x - w * 0.2, 0.06, 0.012], [x + w * 0.2, 0.06, 0.012], [x, 0.36, 0.022], [x, 0], [x + 0.4, 0], [x, 0.4], 0xb9b3c6, [0.7, 0.7, 1.1]); } stain(f, 'moss', 0, 0.16, 0.02, h * 2, 0.3, 0.7);
    });
    f.quad(CRETE, [-X + t, H - 0.32, Z - t], [X - t, H - 0.32, Z - t], [X - t, H - 0.32, -Z + t], [-X + t, H - 0.32, -Z + t], [[0, 0], [X * 2, 0], [X * 2, Z * 2], [0, Z * 2]], frost ? 0x6f8c9c : 0x3c3a4c); for (const [a, b, c, d] of [[-X + t, Z - t, X - t, Z - t], [X - t, -Z + t, -X + t, -Z + t], [-X + t, -Z + t, -X + t, Z - t], [X - t, Z - t, X - t, -Z + t]]) f.quad(CRETE, [c, H - 0.32, d], [a, H - 0.32, b], [a, H, b], [c, H, d], [[0, 0], [1, 0], [1, 0.3], [0, 0.3]], 0x545064, [0.6, 0.6, 1, 1]);
    // Lan can quanh bờ: chỗ không bước qua được phải nhìn thấy được (hộp chặn trong layout.ts)
    sides(f, s, X, Z, (h) => {
      const n = Math.max(1, Math.round((h * 2) / 2)), z = -0.12, wood = frost ? 0x6f7f8a : 0x7a3f34; for (let q = 0; q <= n; q++) { const x = -h + 0.12 + (q * (h * 2 - 0.24)) / n; f.box(frost ? IRON : PAINT, x - 0.055, H, z - 0.055, x + 0.055, H + 0.86, z + 0.055, wood, { skip: 'b' }); f.box(frost ? IRON : 'bronze', x - 0.075, H + 0.86, z - 0.075, x + 0.075, H + 0.93, z + 0.075, frost ? 0xb0c4cc : 0x9a7a4a, { skip: 'b' }); }
      for (const y of [0.4, 0.74]) f.box(frost ? IRON : PAINT, -h + 0.12, H + y - 0.035, z - 0.03, h - 0.12, H + y + 0.035, z + 0.03, wood, { skip: 'lr' });
    });
    if (frost) { for (let i = 0; i < 14; i++) { const x = (hash(i, sd) - 0.5) * (X * 2 - 0.7), z = (hash(i, sd, 1) - 0.5) * (Z * 2 - 0.8); f.lump(PAINT, x, H - 0.05, z, 0.2 + hash(i, sd, 2) * 0.18, 0.07, 0.2, sd + i, 0xb0c4cc); } return; }
    for (let i = 0; i < 26; i++) {
      const x = (hash(i, sd) - 0.5) * (X * 2 - 1.8), z = (hash(i, sd, 1) - 0.5) * (Z * 2 - 1.8), r = 0.2 + hash(i, sd, 2) * 0.24, y = H - 0.055 + (i % 3) * 0.006, a0 = hash(i, sd, 3) * 6.28, hex = [0x4d6a52, 0x5f7a5a, 0x3f5a50][i % 3]; for (let q = 0; q < 8; q++) { const a = a0 + (q / 9) * 6.283, b = a0 + ((q + 1) / 9) * 6.283; f.tri('plain', [x, y, z], [x + Math.sin(a) * r, y + 0.015, z + Math.cos(a) * r], [x + Math.sin(b) * r, y + 0.015, z + Math.cos(b) * r], [0, 0], [0, 0], [0, 0], hex, [0.7, 1.1, 1.1]); }
      if (i % 3 === 0) for (let j = 0; j < 2; j++) for (let q = 0; q < 6; q++) { const a = (q / 6) * 6.283 + j * 0.5, u = 0.15 - j * 0.05, h = 0.12 + j * 0.09, w = 0.055, X1 = x + Math.sin(a) * u, Z1 = z + Math.cos(a) * u, lx = Math.cos(a) * w, lz = -Math.sin(a) * w, hue = j ? 0xf0dcff : 0xc79af0; f.tri('plain', [x, y + 0.02, z], [X1 + lx, y + h * 0.55, Z1 + lz], [X1 * 1 + Math.sin(a) * 0.03, y + h, Z1 + Math.cos(a) * 0.03], [0, 0], [0, 0], [0, 0], hue, [0.6, 1, 1.3]); f.tri('plain', [x, y + 0.02, z], [X1 + Math.sin(a) * 0.03, y + h, Z1 + Math.cos(a) * 0.03], [X1 - lx, y + h * 0.55, Z1 - lz], [0, 0], [0, 0], [0, 0], hue, [0.6, 1.3, 1]); f.tri('plain', [X1 + lx, y + h * 0.55, Z1 + lz], [x, y + 0.02, z], [X1 + Math.sin(a) * 0.03, y + h, Z1 + Math.cos(a) * 0.03], [0, 0], [0, 0], [0, 0], hue, [0.8, 0.5, 1]); }
    }
  });
}

// ───────────── Sân 10: chắn đường đua, trụ lửa ─────────────
/** Ụ chắn đường đua: bê tông cháy sém, mũi tên vàng đen chỉ chiều chạy, khung thép góc, lốp cũ trên nóc. */
function raceBlock(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 3 + p.y), dir = p.y < yd.D / 2 ? 1 : -1;
  stand(yd, p, 0, (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.3, Z + 0.05, 0.06, 0x7f756c, { ao: 0.5, rough: 0.05, seed: sd }); f.block(CRETE, -X + 0.04, 0.26, -Z + 0.04, X - 0.04, H - 0.05, Z - 0.04, 0.08, 0xa1958a, { ao: 0.65, rough: 0.04, seed: sd + 1 }); f.block(IRON, -X, H - 0.16, -Z, X, H, Z, 0.04, 0x80695b);
    sides(f, s, X, Z, (h, i) => {
      for (const m of [-1, 1]) f.box(IRON, m * (h - 0.09) - 0.09, 0.28, -0.05, m * (h - 0.09) + 0.09, H - 0.14, 0.0, 0x8d7363, { skip: 'nb' }); f.box(IRON, -h, 0.98, -0.05, h, 1.06, 0.002, 0x7a6153, { skip: 'n' }); f.box(IRON, -h, 1.9, -0.05, h, 1.98, 0.002, 0x7a6153, { skip: 'n' }); f.box(PAINT, -h + 0.18, 1.06, -0.05, h - 0.18, 1.9, -0.022, 0x222428, { skip: 'n' });
      const n = Math.round((h * 2 - 0.4) / 0.62), w = (h * 2 - 0.4) / n, d = (i === 0 ? 1 : i === 2 ? -1 : i === 1 ? 1 : -1) * dir; for (let q = 0; q < n; q++) { const x = -h + 0.2 + (q + 0.5) * w, k = 0.75 + hash(q, i, sd) * 0.35, t = 0.15, z = -0.012, A = (u: number, v: number): V3 => [x + d * u * w, 1.48 + v * 0.38, z], quad = (a: V3, b: V3, c: V3, e: V3) => (d > 0 ? f.quad(PAINT, a, b, c, e, [[0, 0], [1, 0], [1, 1], [0, 1]], YELLOW, [k, k, k, k]) : f.quad(PAINT, b, a, e, c, [[1, 0], [0, 0], [0, 1], [1, 1]], YELLOW, [k, k, k, k])); quad(A(-0.42, -1), A(-0.42 + t * 3, -1), A(0.42, 0), A(0.42 - t * 3, 0)); quad(A(0.42 - t * 3, 0), A(0.42, 0), A(-0.42 + t * 3, 1), A(-0.42, 1)); }
      for (const m of [-1, 1]) for (const y of [0.5, 0.8, 2.1]) bolt(s, m * (h - 0.09), y, 0.004, 0.035); stain(f, 'smear', (hash(sd, i) - 0.5) * h, 0.6, 0.004, h * 1.6, 0.8, 0.95); stain(f, 'fade', 0, 1.3, 0.003, h * 1.9, 1.6, 0.55); stain(f, 'rust', h * 0.4, 0.72, 0.004, 0.9, 0.5, 0.8);
    });
    for (let i = 0; i < 4; i++) f.lathe(LUMP, (hash(i, sd) - 0.5) * (X * 2 - 1.4), H + (i % 2) * 0.02, (hash(i, sd, 1) - 0.5) * (Z * 2 - 1.3), [[0.26, 0.03], [0.42, 0], [0.48, 0.1], [0.42, 0.22], [0.26, 0.2], [0.26, 0.03]], 11, i % 2 ? 0x2a2b2e : 0x36373b);
  });
}
/** Trụ lửa: đế đá đẽo, thân khung thép ốp tấm đồng, chảo lửa trên đỉnh hộp. */
function firePost(yd: Yard, p: Piece) {
  const sd = Math.round(p.x + p.y * 7);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.4, Z + 0.05, 0.08, 0x6f6259, { ao: 0.5, rough: 0.05, seed: sd }); masonry(f, s, X, Z, 0.36, H - 0.3, 5, 0.75, sd, 0x857468, false);
    f.block(CRETE, -X - 0.06, H - 0.34, -Z - 0.06, X + 0.06, H, Z + 0.06, 0.1, 0x7a6b61, { rough: 0.05, seed: sd + 1 }); sides(f, s, X, Z, (h, i) => { f.sheet(MARK, [0, 1.55, 0.03], [0.52, 0, 0], [0, 0.52, 0], markUV('crest'), 0xffffff, 1); ringOf(f, 0, 1.55, 0.0, 0.55, 0.045, 20, 0xa06a3c, 0.055); for (const m of [-1, 1]) f.box('bronze', m * (h - 0.1) - 0.06, 0.4, 0, m * (h - 0.1) + 0.06, H - 0.34, 0.035, 0x8f5f38, { skip: 'n' }); for (let q = 0; q < 3; q++) f.box('glow', -0.3 + q * 0.27, 0.58, 0.008, -0.24 + q * 0.27, 0.86, 0.02, SLAG, { skip: 'nb' }); stain(f, 'smear', 0, 2.4, 0.03, h * 1.8, 0.8, 0.9); void i; });
    brazier(f, 0, H + 0.02, 0, 0.72, sd, undefined, 0);
  });
}

// ───────────── Sân 11: tảng băng, đồng hồ cát ─────────────
const ICE = [0x7fa9ba, 0x6f9db2, 0x92b7c4, 0x648fa6];
/** Tinh thể băng sáu cạnh vát nhọn từ (x, y, z), cao `h`, nghiêng (lx, lz). */
export function crystal(f: Forge, x: number, y: number, z: number, r: number, h: number, lx: number, lz: number, seed: number) {
  const n = 6, a0 = hash(seed, 1) * 6.28, P = (i: number, t: number, k: number): V3 => { const a = a0 + ((i % n) / n) * 6.283, q = r * k * (0.8 + hash(seed, i % n, 2) * 0.4); return [x + lx * t + Math.sin(a) * q, y + h * t + (t > 0.5 ? (hash(seed, i % n, 3) - 0.5) * h * 0.16 : 0), z + lz * t + Math.cos(a) * q]; }, tip: V3 = [x + lx + (hash(seed, 7) - 0.5) * r * 0.7, y + h, z + lz + (hash(seed, 8) - 0.5) * r * 0.7];
  for (let i = 0; i < n; i++) { const hex = ICE[Math.floor(hash(seed, i, 4) * 4)], k = 0.8 + hash(seed, i, 5) * 0.32, a = P(i, 0, 1), b = P(i + 1, 0, 1), c = P(i + 1, 0.72, 0.86), d = P(i, 0.72, 0.86), U = [[0, 0], [1, 0], [1, 1], [0, 1]]; f.quad(FROST, a, b, c, d, U, hex, [k * 0.62, k * 0.62, k * 1.12, k * 1.12]); f.tri(FROST, d, c, tip, U[0], U[1], U[2], hex, [k * 1.12, k * 1.12, k * 1.4]); }
}
/** Lớp băng dùng chung vật liệu sơn trơn. */
const FROST = PAINT;
/** Tảng băng: thân đa diện lớn lấp đầy hộp, tinh thể nhọn vượt lên trên. */
function iceBlock(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 5 + p.y * 3);
  stand(yd, p, 0, (f, _, X, Z, H) => {
    gloom(f, X, Z, H); const N = 5, R = [0, 0.34, 0.72, 1];
    /** Mặt đứng gãy khúc: lưới 5 × 3 ô lệch trong tầm 10 cm, góc vát. */
    const V = (i: number, q: number, r: number): V3 => { const u = -1 + (2 * q) / N, edge = q === 0 || q === N, k = (hash(i * 7 + q, r, sd) - 0.5) * 2, d = edge ? 0.13 : 0.05 + 0.05 * k, a = i * HALF, w = i % 2 ? Z : X, D = (i % 2 ? X : Z) - d - (r === 3 ? 0.22 : 0), l = u * (w - (edge ? 0.13 + (r === 3 ? 0.22 : 0) : 0)) + (edge ? 0 : k * 0.16), y = R[r] * H - (r === 3 ? 0.1 + hash(q, i, sd + 1) * 0.12 : 0) + (r === 1 || r === 2 ? (hash(q, i * 5 + r, sd) - 0.5) * 0.42 : 0); return [Math.cos(a) * l + Math.sin(a) * D, y, -Math.sin(a) * l + Math.cos(a) * D]; };
    const at = (i: number, q: number, r: number) => (q === N ? V((i + 1) % 4, 0, r) : V(i, q, r)), U = [[0, 0], [1, 0], [1, 1], [0, 1]], rim: V3[] = [];
    for (let i = 0; i < 4; i++) for (let q = 0; q < N; q++) { rim.push(at(i, q, 3)); for (let r = 0; r < 3; r++) { const h = hash(i * 9 + q, r, sd + 4), hex = ICE[Math.floor(h * 4)], k = (0.66 + r * 0.17) * (0.88 + hash(q, i + r * 3, sd + 5) * 0.22), a = at(i, q, r), b = at(i, q + 1, r), c = at(i, q + 1, r + 1), d = at(i, q, r + 1); if ((i + q + r) % 2) { f.tri(FROST, a, b, c, U[0], U[1], U[2], hex, [k, k, k * 1.1]); f.tri(FROST, a, c, d, U[0], U[2], U[3], ICE[Math.floor(hash(q, r, sd + 6 + i) * 4)], [k * 1.15, k * 1.2, k * 1.2]); } else { f.tri(FROST, a, b, d, U[0], U[1], U[3], hex, [k, k, k * 1.1]); f.tri(FROST, b, c, d, U[1], U[2], U[3], ICE[Math.floor(hash(q, r, sd + 6 + i) * 4)], [k * 1.2, k * 1.15, k * 1.2]); } } }
    const mid: V3 = [0, H + 0.12, 0]; rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length], k = 0.95 + hash(i, sd) * 0.2; f.tri(FROST, a, b, mid, U[0], U[1], U[2], 0xb4c6ce, [k, k, k]); });
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + hash(i, sd), r = 0.3 + hash(i, sd, 1) * 0.75, big = i < 3; crystal(f, Math.sin(a) * X * r * 0.7, H - 0.45, Math.cos(a) * Z * r * 0.7, big ? 0.46 : 0.24 + hash(i, sd, 2) * 0.14, big ? 2.1 + hash(i, sd, 3) * 1.4 : 0.75 + hash(i, sd, 4) * 0.7, Math.sin(a) * (0.25 + hash(i, sd, 5) * 0.5), Math.cos(a) * (0.25 + hash(i, sd, 6) * 0.5), sd * 7 + i); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, x = Math.max(-X, Math.min(X, Math.sin(a) * X * 1.5)), z = Math.max(-Z, Math.min(Z, Math.cos(a) * Z * 1.5)); f.lump(PAINT, x * 1.02, 0.0, z * 1.02, 0.34, 0.032, 0.34, sd + i, 0xb8c6ce); }
  });
}
const AMBER = 0xffe08c;
/** Bệ đồng hồ cát: khung đá thép, mỗi mặt một hốc khắc đồng hồ cát sáng cam trên nền băng. */
function hourglass(yd: Yard, p: Piece) {
  const sd = Math.round(p.x + p.y);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.4, Z + 0.05, 0.08, 0x8b969e, { ao: 0.55, rough: 0.04, seed: sd }); f.box(PAINT, -X + 0.1, 0.36, -Z + 0.1, X - 0.1, H - 0.36, Z - 0.1, 0x33505f, { skip: 'tb', ao: 0.8 }); f.block(CRETE, -X - 0.04, H - 0.4, -Z - 0.04, X + 0.04, H - 0.06, Z + 0.04, 0.08, 0x9aa5ad, { rough: 0.03, seed: sd + 1 }); f.block(PAINT, -X + 0.05, H - 0.1, -Z + 0.05, X - 0.05, H + 0.14, Z - 0.05, 0.12, 0xaebcc4, { rough: 0.12, seed: sd + 2 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.block(CRETE, a * (X - 0.2) - 0.2, 0.36, b * (Z - 0.2) - 0.2, a * (X - 0.2) + 0.2, H - 0.36, b * (Z - 0.2) + 0.2, 0.06, 0xa3aeb6, { ao: 0.8, seed: sd + a * 2 + b });
    sides(f, s, X - 0.1, Z - 0.1, (h, i) => {
      const c = (0.4 + H - 0.4) / 2, R = 0.44, V = 0.72, O = [0.875, 0.94], w = 0.05; for (const m of [-1, 1]) { const y = c + m * V, N = 6, prof: [number, number][] = [[0.03, 0], [0.12, 0.16], [0.34, 0.4], [R, 0.62], [R, 0.86], [R * 0.92, 1]]; for (let q = 0; q + 1 < prof.length; q++) { const [r0, t0] = prof[q], [r1, t1] = prof[q + 1], fill = m > 0 ? t1 <= 0.62 : t0 >= 0.4, y0 = c + m * V * t0, y1 = c + m * V * t1, z = 0.03, P: V3[] = m > 0 ? [[-r0, y0, z], [r0, y0, z], [r1, y1, z], [-r1, y1, z]] : [[-r1, y1, z], [r1, y1, z], [r0, y0, z], [-r0, y0, z]]; if (fill) f.quad('glow', P[0], P[1], P[2], P[3], [O, O, O, O], AMBER, [0.9, 0.9, 1, 1]); else f.quad(PAINT, P[0], P[1], P[2], P[3], [O, O, O, O], 0x8fc8de, [1, 1, 1.2, 1.2]); for (const e of [-1, 1]) f.strut('bronze', [e * r0, y0, z + 0.02], [e * r1, y1, z + 0.02], w, 0.05, 0xb98a4c); } void N; f.box('bronze', -R - 0.14, y - 0.06, 0, R + 0.14, y + 0.06, 0.09, 0xb98a4c, { skip: 'n' }); }
      f.box('glow', -0.018, c - V * 0.4, 0.03, 0.018, c, 0.036, AMBER, { skip: 'nb' }); for (const m of [-1, 1]) f.box('bronze', m * (R + 0.09) - 0.035, c - V, 0, m * (R + 0.09) + 0.035, c + V, 0.07, 0xa67a42, { skip: 'n' }); for (let q = 0; q < 6; q++) { const x = -h + 0.3 + q * ((h * 2 - 0.6) / 5), l = 0.18 + hash(q, i, sd) * 0.32; f.at(x, H - 0.4, 0.08, 0, () => f.lathe(PAINT, 0, -l, 0, [[0, 0], [0.045, l * 0.7], [0.07, l]], 5, 0xd2ecf6)); } stain(f, 'water', 0.4, H - 0.75, 0.012, 1.2, 0.7, 0.6);
    });
  });
}

// ───────────── Sân 12: trụ thu lôi, máy biến áp ─────────────
export const COPPER = 0xc07a48, VOLT = 0x7fb4ff;
/** Cuộn đồng quấn quanh trục đứng: các vành chồng nhau. */
export function coil(f: Forge, x: number, y: number, z: number, r: number, n: number, th = 0.1, hex = COPPER) { f.lathe(PAINT, x, y - 0.08, z, [[r * 0.72, 0], [r * 0.72, n * th + 0.16]], 8, 0x2c3036); for (let i = 0; i < n; i++) f.lathe('bronze', x, y + i * th, z, [[r * 0.8, 0], [r, th * 0.25], [r, th * 0.72], [r * 0.8, th * 0.96]], 12, dim(hex, i % 2 ? 1.05 : 0.85)); }
/** Chuỗi sứ cách điện: các đĩa chồng, chân ở y. */
export function insulator(f: Forge, x: number, y: number, z: number, r: number, n: number, hex = 0x8d5a44) { for (let i = 0; i < n; i++) f.lathe(PAINT, x, y + i * r * 0.75, z, [[r * 0.4, 0], [r, r * 0.12], [r * 0.85, r * 0.34], [r * 0.4, r * 0.72]], 9, hex); }
/** Trụ thu lôi: chân đá đẽo choãi nhẹ, đai thép, cửa lưới lóe xanh; trên đỉnh cột thép quấn đồng, kim thu sét. */
function pylon(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 3 + p.y);
  stand(yd, p, p.y < yd.D / 2 ? Math.PI : 0, (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.42, Z + 0.05, 0.08, 0x6d7078, { ao: 0.5, rough: 0.05, seed: sd }); masonry(f, s, X, Z, 0.4, 2.3, 4, 0.95, sd, 0x868a94, false); f.block(CRETE, -X - 0.03, 2.26, -Z - 0.03, X + 0.03, 2.56, Z + 0.03, 0.08, 0x979ba4, { rough: 0.03, seed: sd + 1 }); masonry(f, s, X - 0.16, Z - 0.16, 2.54, H - 0.28, 2, 0.85, sd + 40, 0x7d818b, false); f.block(CRETE, -X - 0.02, H - 0.32, -Z - 0.02, X + 0.02, H, Z + 0.02, 0.1, 0x9296a0, { rough: 0.04, seed: sd + 2 });
    sides(f, s, X, Z, (h, i) => {
      for (const m of [-1, 1]) f.box(IRON, m * (h - 0.12) - 0.1, 0.42, -0.04, m * (h - 0.12) + 0.1, 2.28, 0.03, 0x66605f, { skip: 'nb' }); f.box(IRON, -h, 1.98, -0.03, h, 2.14, 0.034, 0x716966, { skip: 'n' }); for (let q = 0; q < 6; q++) bolt(s, -h + 0.25 + q * ((h * 2 - 0.5) / 5), 2.06, 0.04, 0.035);
      f.box(PAINT, -0.52, 0.62, -0.02, 0.52, 1.82, 0.03, 0x1d2530, { skip: 'n' }); for (let q = 0; q < 4; q++) f.box('glow', -0.4 + q * 0.23, 0.74, 0.03, -0.29 + q * 0.23, 1.7, 0.036, VOLT, { skip: 'nb' }); for (const y of [0.98, 1.24, 1.5]) f.box(IRON, -0.5, y, 0.03, 0.5, y + 0.05, 0.05, 0x4f4a49, { skip: 'n' }); for (const [a, b, c, d] of [[-0.6, 0.54, 0.6, 0.64], [-0.6, 1.8, 0.6, 1.9], [-0.6, 0.6, -0.5, 1.82], [0.5, 0.6, 0.6, 1.82]]) f.box('bronze', a, b, 0, c, d, 0.06, COPPER, { skip: 'n' });
      stain(f, 'water', h * 0.55, 2.0, 0.036, 0.9, 0.8, 0.7); stain(f, 'rust', -h * 0.62, 1.6, 0.032, 0.6, 0.9, 0.8); stain(f, 'moss', 0, 0.55, 0.032, h * 1.9, 0.4, 0.6); if (i === 0) f.sheet(PAINT, [0, 3.0, -0.1], [0.3, 0, 0], [0, 0.3, 0], [0, 0, 1, 1], YELLOW);
      if (i === 0) for (const [a, b, c] of [[[0.05, 3.22], [-0.13, 2.97], [0.03, 2.97]], [[-0.03, 3.03], [0.13, 3.03], [-0.05, 2.78]]] as [number, number][][]) f.tri(PAINT, [a[0], a[1], -0.092], [b[0], b[1], -0.092], [c[0], c[1], -0.092], [0, 0], [1, 0], [1, 1], 0x201d18);
    });
    mast(f, 0, H, 0, 5.2, sd);
  });
}
/** Cột thu sét trên đỉnh trụ: bốn chân thép giằng, sứ, cuộn đồng, quả cầu và kim. */
export function mast(f: Forge, x: number, y: number, z: number, h: number, seed: number) {
  f.at(x, y, z, 0, () => {
    const a = 0.72, b = 0.24, m = h * 0.5, n = 4; for (let i = 0; i < 4; i++) f.at(0, 0, 0, i * HALF, () => { f.strut(IRON, [-a, -0.05, a], [-b, m, b], 0.1, 0.1, 0x6c6360); for (let q = 0; q < n; q++) { const t = q / n, u = (q + 1) / n, r = a + (b - a) * t, w = a + (b - a) * u; f.strut(IRON, [-r, m * t, r], [w, m * u, w], 0.05, 0.05, 0x5c5452); f.strut(IRON, [-w, m * u, w], [w, m * u, w], 0.06, 0.06, 0x5c5452); } });
    f.box(IRON, -0.4, m, -0.4, 0.4, m + 0.1, 0.4, 0x6c6360); insulator(f, 0, m + 0.1, 0, 0.26, 3, 0x6a4c44); coil(f, 0, m + 0.75, 0, 0.36, 8, 0.11); f.lathe('bronze', 0, m + 1.66, 0, [[0.12, 0], [0.34, 0.12], [0.42, 0.3], [0.34, 0.48], [0.1, 0.58]], 10, 0xd08a54); f.lathe('glow', 0, m + 1.9, 0, [[0.424, -0.03], [0.424, 0.03]], 10, VOLT); f.lathe('bronze', 0, m + 2.2, 0, [[0.07, 0], [0.045, 0.5], [0, h - m - 2.2]], 6, 0xd9a06a); void seed;
  });
}
/** Máy biến áp: thùng thép có cánh tản nhiệt kín bốn mặt, sứ đồng trên nắp. */
function transformer(yd: Yard, p: Piece) {
  const sd = Math.round(p.x + p.y * 3);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.26, Z + 0.05, 0.05, 0x7b7f86, { ao: 0.5, rough: 0.04, seed: sd }); f.box(PAINT, -X + 0.14, 0.24, -Z + 0.14, X - 0.14, H - 0.16, Z - 0.14, 0x33434b, { skip: 'tb', ao: 0.7 }); f.block(PAINT, -X, H - 0.22, -Z, X, H, Z, 0.05, 0x5c727b);
    sides(f, s, X, Z, (h, i) => {
      const w = i === 0 ? 0.62 : 0, n = Math.round((h * 2) / 0.17); for (let q = 0; q < n; q++) { const x = -h + (q + 0.5) * ((h * 2) / n); if (Math.abs(x) < w + 0.06) continue; f.box(PAINT, x - 0.028, 0.34, -0.14, x + 0.028, H - 0.3, 0, 0x54707a, { skip: 'n', ao: 0.65 }); } for (const y of [0.3, H - 0.36]) f.box(PAINT, -h, y, -0.13, h, y + 0.1, -0.02, 0x455b64, { skip: 'n' });
      if (i === 0) { f.box(PAINT, -w, 0.3, -0.12, w, H - 0.24, -0.005, 0x617a83, { skip: 'n' }); f.box(PAINT, -w + 0.07, 0.38, -0.005, w - 0.07, H - 0.34, 0.012, 0x6f8a93, { skip: 'n' }); f.sheet(PAINT, [0, 1.22, 0.018], [0.2, 0, 0], [0, 0.18, 0], [0, 0, 1, 1], YELLOW); for (const [a, b, c] of [[[0.03, 1.36], [-0.09, 1.2], [0.02, 1.2]], [[-0.02, 1.24], [0.09, 1.24], [-0.03, 1.08]]] as [number, number][][]) f.tri(PAINT, [a[0], a[1], 0.023], [b[0], b[1], 0.023], [c[0], c[1], 0.023], [0, 0], [1, 0], [1, 1], 0x201d18); for (const x of [-0.34, 0, 0.34]) { f.drum(PAINT, [x, 0.72, 0.012], [x, 0.72, 0.04], 0.1, 10, 0xd8d4c4); f.lathe('glow', x, 0.5, 0.02, [[0, 0], [0.035, 0.03], [0, 0.06]], 6, x ? VOLT : 0xa5eaff); } }
      stain(f, 'rust', (hash(sd, i) - 0.5) * h, H - 0.5, 0.004, 1.1, 0.5, 0.6);
    });
    for (const x of [-1, 0, 1]) { insulator(f, x * X * 0.55, H, -Z * 0.4, 0.13, 3, 0x8d5a44); f.lathe('bronze', x * X * 0.55, H + 0.28, -Z * 0.4, [[0.05, 0], [0.05, 0.06], [0, 0.07]], 6, COPPER); } f.lathe(PAINT, X * 0.5, H, Z * 0.35, [[0.3, 0], [0.3, 0.2], [0.24, 0.26], [0, 0.28]], 10, 0x5c727b);
  });
}

// ───────────── Sân 13: toa khay đồng ─────────────
const GOLD = 0xae9668;
/** Mặt trời đồng nổi trên mặt +z: đĩa, vành, tia nhọn. */
export function sunDisc(f: Forge, x: number, y: number, z: number, R: number, rays = 20, hex = GOLD, core = 0.5) {
  const U = [0, 0], P = (a: number, r: number, o = 0): V3 => [x + Math.sin(a) * r, y + Math.cos(a) * r, z + o], n = 24; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319, k = i % 2 ? 1.08 : 0.92; f.tri('bronze', P(0, 0, 0.08), P(b, R * core, 0.03), P(a, R * core, 0.03), U, [1, 0], [0, 1], hex, [1.25, k, k]); }
  for (let i = 0; i < rays; i++) { const a = (i / rays) * 6.28319, w = 2.6 / rays, r1 = R * (i % 2 ? 0.82 : 1), c = P(a, R * core * 1.1, 0.05), t = P(a, r1, 0.01); f.tri('bronze', c, t, P(a - w, R * core * 1.08, 0.004), U, [1, 0], [0, 1], hex, [1.2, 1, 0.75]); f.tri('bronze', c, P(a + w, R * core * 1.08, 0.004), t, U, [0, 1], [1, 0], hex, [1.2, 0.95, 1]); } ringOf(f, x, y, z, R * core * 1.05, R * 0.045, n, 0xc9a566, 0.055);
}
/** Lông đuôi đồng xoè lên từ (x, y, z), cao `h`, ngả (lx, lz); mặt rộng theo trục x của khung. */
export function plume(f: Forge, x: number, y: number, z: number, h: number, w: number, lean: number, hex = GOLD) {
  const n = 7, C = (t: number): V3 => [x + lean * t * t, y + h * t, z], W = (t: number) => w * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.92)) ** 0.7 * (1 - t * 0.25); for (const o of [1, -1]) for (let i = 0; i < n; i++) { const a = C(i / n), b = C((i + 1) / n), u = W(i / n), v = W((i + 1) / n), k = i % 2 ? 1.08 : 0.9, d = 0.05 * o; for (const m of [-1, 1]) { const q: V3[] = [[a[0], a[1], z + d], [a[0] + m * u, a[1] + u * 0.35, z], [b[0] + m * v, b[1] + v * 0.35, z], [b[0], b[1], z + d]], r = m * o > 0 ? q : [q[1], q[0], q[3], q[2]]; f.quad('bronze', r[0], r[1], r[2], r[3], [[0, 0], [0.3, 0], [0.3, 0.5], [0, 0.5]], hex, [k, k * 0.85, k * 0.9, k * 1.1]); } }
}
/** Toa chở khay đồng: hai mặt là tấm đồng dựng đứng dập mặt trời, khung thép tán đinh; góc cắm lông đồng cao quá đầu người. */
function sunCar(yd: Yard, p: Piece) {
  stand(yd, p, p.y < yd.D / 2 ? Math.PI : 0, (f, s, X, Z, H) => {
    const D = bogie(f, s, X, Z, 0.68), T = H - 0.14; gloom(f, X, Z, H); f.box('bronze', -X + 0.05, D, -Z + 0.07, X - 0.05, T, Z - 0.07, 0x5c4f40, { skip: 'b', ao: 0.7 });
    sides(f, s, X, Z, (h, i) => {
      const long = i % 2 === 0, n = long ? 3 : 1, w = (h * 2) / n; for (let q = 0; q <= n; q++) { const x = Math.max(-h + 0.07, Math.min(h - 0.07, -h + q * w)); f.box(IRON, x - 0.07, D, -0.08, x + 0.07, T, 0.0, 0x846a58, { skip: 'nbt' }); for (let j = 0; j < 6; j++) bolt(s, x, D + 0.2 + j * 0.44, 0.005, 0.03, 0xb58a4e); } for (const y of [D + 0.02, T - 0.02]) f.box(IRON, -h - 0.01, y, -0.09, h + 0.01, y + 0.16, 0.012, 0x937562, { skip: 'n' });
      if (long) { for (let q = 0; q < n; q++) { const c = -h + (q + 0.5) * w, k = q === 1 ? 1 : 0.62; f.box('bronze', c - w / 2 + 0.12, D + 0.24, -0.07, c + w / 2 - 0.12, T - 0.1, -0.045, q === 1 ? 0x6a5a48 : 0x5f5244, { skip: 'n' }); sunDisc(f, c, q === 1 ? 2.05 : 2.35, -0.045, Math.min(w * 0.44, 0.95) * k + (q === 1 ? 0 : 0.08), q === 1 ? 20 : 12); if (q !== 1) for (let j = 0; j < 3; j++) f.box('bronze', c - w * 0.3, 1.1 + j * 0.2, -0.05, c + w * 0.3, 1.18 + j * 0.2, -0.015, 0x94815e, { skip: 'n' }); } } else sunDisc(f, 0, 2.05, -0.05, 0.72, 14);
      stain(f, 'water', -h * 0.4, T - 0.6, 0.0, 1.1, 1.0, 0.5);
    });
    for (const m of [-1, 1]) for (const [o, h] of [[0.25, 1.7], [0.62, 1.25]]) plume(f, m * (X - o), H - 0.1, 0, h, 0.2, m * 0.35 * h);
  });
}

/** Khối của sân thêm: true nếu đã dựng. `rock` do crag.ts nặn chung. */
export function relic(yd: Yard, p: Piece): boolean {
  if (yd.id < 6 || p.kind !== 'solid') return false;
  switch (p.name) {
    case 'grave': if (yd.id === 6) tomb(yd, p); else if (Math.abs(p.y - 25) < 0.01) clawStone(yd, { ...p, y: p.y + 1, d: p.d + 2 }); return true;
    case 'block': [steleBlock, kiln, steleBlock, moonScreen, raceBlock, hourglass, transformer][yd.id - 6](yd, p); return true;
    case 'cart': (yd.id === 13 ? sunCar : hotCar)(yd, p); return true;
    case 'bamboo': bamboo(yd, p); return true;
    case 'obelisk': (yd.id === 9 ? mirrorStone : firePost)(yd, p); return true;
    case 'pool': pool(yd, p, yd.id === 11); return true;
    case 'ice': iceBlock(yd, p); return true;
    case 'pylon': pylon(yd, p); return true;
    default: return false;
  }
}
/** Lớp tôn, màu gỉ dùng chung với phần trang trí. */
export { OXIDE };
