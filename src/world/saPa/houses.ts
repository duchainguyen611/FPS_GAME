import type { Coals, Fire, Glowing, Halo, Plume } from '../flame';
import { hash, noise, NORMAL, type Face, type Layer, type V3 } from './kit';
import { HALLS, hallOpenings, hallWalls, hearthBox, PROPS, roofBoxes, SP, WALL_T, wallPieces, type Hall, type House, type Rect2, type Skin } from './layout';
import { Mold, Wall } from './mold';
import { ATLAS } from './textures';

/**
 * Nhà của Bản Mây: tường ván rời / đá hộc / trình đất, mái ngói máng và mái rạ phủ tuyết, cửa sổ, cửa đi thụt vào tường,
 * lò sưởi có lửa. Khối chính lấy thẳng số đo ở layout.ts (cùng nguồn với hộp va chạm); chi tiết ở tầm người chỉ nhô tối đa
 * ~7 cm khỏi hộp hoặc thụt vào trong.
 */
export const SIGN_H = 0.55;
/** Độ nhô của nẹp, cột, ốp dán tường (m). */
const TRIM = 0.05;
const SKIN: Record<Skin, { layer: Layer; hex: number[]; post: number }> = {
  timber: { layer: 'planks', hex: [0xf4e6d4, 0xe6d8c8, 0xfff0dc], post: 0xa88a6c },
  stone: { layer: 'stone', hex: [0xfbf6ee, 0xf0eeec, 0xfff4e6], post: 0x9c7c60 },
  clay: { layer: 'clay', hex: [0xfff0d6, 0xf4e4c8, 0xfff4e0], post: 0x94745a },
};
/** Màu sơn cửa cũ: chàm, xanh rêu, nâu đỏ, gỗ mộc. */
const PAINT = [0x4f7890, 0x4e7a68, 0xa04a38, 0xb08a64];
const IRON = 0x2a2725, WHITE = 0xffffff;

/** Chỗ hứng những thứ động của map: than, lửa, khói, quầng sáng, miệng lò hắt sáng. */
export interface Hearths { coals: Coals[]; fires: Fire[]; plumes: Plume[]; halos: Halo[]; glowing: Glowing[] }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Độ sáng theo độ cao trên tường: chân tường ẩm sẫm, dưới mái tối. */
const wallShade = (h: number) => (y: number) => lerp(0.6, 1, step(0, 0.9, y)) * lerp(1, 0.66, step(h - 0.75, h, y));

// ───────────── Mái ─────────────

interface RoofSpec { x0: number; z0: number; x1: number; z1: number; h: number; ridge: 'x' | 'z' }
/** Mặt nghiêng quay ra ngoài tường bao (không ai thấy). */
const unseen = (b: RoofSpec, side: number) => (b.ridge === 'x' ? (side > 0 ? b.z1 >= SP.halfZ : b.z0 <= -SP.halfZ) : (side > 0 ? b.x1 >= SP.halfX : b.x0 <= -SP.halfX));

/**
 * Mái hai dốc, trùng khối dốc va chạm: sống ngói nổi từng viên (hoặc rạ dày), kèo thò dưới đuôi mái, lớp tuyết dày mỏng
 * không đều có mép tròn, nhũ băng ở chỗ tuyết tràn tới mép.
 */
export function roof(k: Mold, b: RoofSpec, tint: number, gable: number, o: { thatch?: boolean; under?: Layer; snow?: number; boards?: Layer } = {}) {
  const [p, q] = roofBoxes(b), alongX = b.ridge === 'x', lo = alongX ? p.minX : p.minZ, hi = alongX ? p.maxX : p.maxZ, mid = alongX ? p.maxZ : p.maxX, half = alongX ? p.maxZ - p.minZ : p.maxX - p.minX, y0 = b.h, y1 = p.maxY, L = Math.hypot(half, y1 - y0), S = b.x0 * 1.7 + b.z0 * 0.9;
  const ny = half / L, no = (y1 - y0) / L;
  // Điểm trên mái: s dọc nóc, t = 0 đuôi mái … 1 nóc, up = cao vuông góc mặt mái
  const at = (s: number, t: number, side: number, up = 0): V3 => { const c = mid + side * (half * (1 - t) + no * up), y = y0 + (y1 - y0) * t + ny * up; return alongX ? [s, y, c] : [c, y, s]; };
  const cover: Layer = o.thatch ? 'straw' : 'tiles', amount = o.snow ?? 1;
  for (const side of [1, -1]) {
    const flip = alongX ? side > 0 : side < 0;
    const quad = (l: Layer, a: V3, bb: V3, c: V3, d: V3, uv: number[][], hex: number, kk?: number[]) => (flip ? k.quad(l, a, bb, c, d, uv, hex, kk) : k.quad(l, bb, a, d, c, [uv[1], uv[0], uv[3], uv[2]], hex, kk && [kk[1], kk[0], kk[3], kk[2]]));
    const hid = unseen(b, side), sunny = (alongX ? side > 0 : side < 0) ? 0.1 : -0.04;
    // Mép tuyết: có chỗ tan tới lưng mái, có chỗ tràn tới đuôi mái
    const edge = (s: number) => Math.min(0.72, Math.max(-0.012, (0.7 * noise(s * 0.36 + 30, side * 5 + S, 5) + 0.24 * noise(s * 0.95 + 60, side * 3 + S, 6) - 0.31 + sunny) / Math.max(0.35, amount)));
    if (o.thatch) {
      // Rạ: ba lớp chồng, đuôi mái dày xơ
      const n = Math.max(4, Math.round((hi - lo) / 0.42)), row = [-0.02, 0.36, 0.7, 1];
      for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) {
        const a = lo + ((hi - lo) * i) / n, c = lo + ((hi - lo) * (i + 1)) / n, j = (x: number) => (hash(Math.round(x * 50), r, side + S) - 0.5) * 0.035, t0a = row[r] + j(a) - 0.012, t0b = row[r] + j(c) - 0.012, up = 0.15 - r * 0.015;
        quad('straw', at(a, t0a, side, up), at(c, t0b, side, up), at(c, row[r + 1], side, 0.05), at(a, row[r + 1], side, 0.05), [[a, 0], [c, 0], [c, L * 0.36], [a, L * 0.36]], tint, [0.86, 0.86, 0.62, 0.62]);
        quad('straw', at(a, t0a + 0.012, side, r ? 0.05 : -0.03), at(c, t0b + 0.012, side, r ? 0.05 : -0.03), at(c, t0b, side, up), at(a, t0a, side, up), [[0, a], [0, c], [0.15, c], [0.15, a]], tint, [0.34, 0.34, 0.74, 0.74]);
      }
    } else {
      quad(cover, at(lo, 0, side), at(hi, 0, side), at(hi, 1, side), at(lo, 1, side), [[lo, 0], [hi, 0], [hi, L], [lo, L]], tint, [0.7, 0.7, 0.8, 0.8]);
      if (!hid) for (let i = Math.ceil(lo / 0.25 - 0.3); (i + 0.86) * 0.25 < hi; i++) {
        // Sống ngói úp: từng viên thuôn, đầu dưới đè lên viên dưới
        const s = (i + 0.5) * 0.25; if (s - 0.08 < lo) continue;   // mỗi viên: hai mặt nghiêng và đầu ngói
        const end = Math.min(1, Math.max(edge(s) + 0.13, 0.16)), n = Math.max(1, Math.round((end * L) / 0.66)), v = 0.78 + hash(i, S, side) * 0.36;
        for (let j = 0; j < n; j++) {
          const ta = (j ? 0 : -0.035 / L) + (end * j) / n, tb = (end * (j + 1)) / n + 0.02, dx = (hash(i, j, S) - 0.5) * 0.024, w0 = 0.082, w1 = 0.068, h0 = 0.074, h1 = 0.05, m = v * (0.88 + hash(j, i, S) * 0.22);
          const P0 = [at(s + dx - w0, ta, side, 0.004), at(s + dx, ta, side, h0), at(s + dx + w0, ta, side, 0.004)], P1 = [at(s - w1, tb, side, 0.004), at(s, tb, side, h1), at(s + w1, tb, side, 0.004)], u = (i + 0.5) * 0.25, V0 = ta * L + hash(i, S) * 2, V1 = tb * L + hash(i, S) * 2;
          for (let e = 0; e < 2; e++) quad(cover, P0[e], P0[e + 1], P1[e + 1], P1[e], [[u - 0.05 + e * 0.05, V0], [u + e * 0.05, V0], [u + e * 0.05, V1], [u - 0.05 + e * 0.05, V1]], tint, e ? [m * 1.1, m * 0.74, m * 0.62, m * 0.9] : [m * 0.74, m * 1.1, m * 0.9, m * 0.62]);
          { const [A, B, C] = flip ? [P0[0], P0[2], P0[1]] : [P0[2], P0[0], P0[1]]; k.tri(cover, A, B, C, [u - 0.03, 0.2], [u + 0.03, 0.2], [u, 0.24], tint, [0.34, 0.34, 0.5]); }   // đầu ngói tròn
        }
      }
    }
    // Bịt khe dưới đuôi mái: từ mép trần ra tới đầu ngói / chân rạ. Để hở thì đứng dưới hiên thấy vạch trời sáng đứt đoạn, nhấp nháy (người dùng 2027-01-02)
    if (!hid) {
      const seal = (a: number, c: number, ta: number, tc: number, up: number) => quad(o.under ?? 'planks', at(c, tc, side, up), at(a, ta, side, up), at(a, 0, side), at(c, 0, side), [[0.06, c], [0.06, a], [0, a], [0, c]], 0xd8c4ae, [0.62, 0.62, 0.62, 0.62]);
      if (!o.thatch) seal(lo, hi, -0.035 / L, -0.035 / L, 0.004);
      else { const n = Math.max(4, Math.round((hi - lo) / 0.42)), foot = (x: number) => -0.02 + (hash(Math.round(x * 50), 0, side + S) - 0.5) * 0.035; for (let i = 0; i < n; i++) { const a = lo + ((hi - lo) * i) / n, c = lo + ((hi - lo) * (i + 1)) / n; seal(a, c, foot(a), foot(c), -0.03); } }
    }
    // Lớp tuyết: mặt cắt mép tròn dày, hai đầu hồi vuốt xuống
    if (amount > 0) {
      const n = Math.max(4, Math.round((hi - lo) / (hid ? 1.3 : 0.6))), base = o.thatch ? 0.09 : 0.03, ss = [lo - 0.03, lo + 0.03, lo + 0.14, ...Array.from({ length: n - 1 }, (_, i) => lo + ((hi - lo) * (i + 1)) / n), hi - 0.14, hi - 0.03, hi + 0.03];
      const T = (s: number, t: number) => (0.075 + 0.13 * noise(s * 0.55 + 12, t * 2.2 + side * 9 + S, 8)) * (0.75 + 0.25 * step(0, 0.35, t));
      const rows = ss.map((s, i) => { const g = i === 0 || i === ss.length - 1 ? 0 : i === 1 || i === ss.length - 2 ? 0.62 : 1, e = edge(s) + (g < 1 ? 0.03 : 0), th = T(s, e); return [[e + 0.01, 0], [e - 0.01, 0.5], [e + 0.035, 1]].map(([t, u]) => at(s, t, side, base * (u ? 1 : 0.2) + th * u * g)).concat([[lerp(e, 1, 0.5)], [0.985]].map(([t]) => at(s, t, side, base + T(s, t) * g))); });
      const P = rows[0].map((_, j) => rows.map((r) => r[j]));
      k.soft('snow', P, WHITE, !flip, (_p, _i, j) => (j < 1 ? 0.74 : j < 2 ? 0.88 : 1));
      // Nhũ băng dưới mép tuyết sát đuôi mái
      if (!hid) for (let s = lo + 0.1; s < hi - 0.1; s += 0.15 + hash(s, S, side) * 0.42) {
        if (edge(s) > 0.09 || hash(s, S, 3) < 0.25) continue;
        const l = (0.07 + hash(s, S, 4) ** 2.4 * 0.42) * (b.h < 3.2 ? 0.42 : 1), r = 0.011 + l * 0.026, c = at(s, -0.006, side, o.thatch ? 0.06 : 0.0), t = hash(s, S, 5) * 6;
        const R = (m: number, yy: number): V3[] => [0, 1, 2].map((i) => [c[0] + Math.cos(t - i * 2.094) * r * m, c[1] + yy, c[2] + Math.sin(t - i * 2.094) * r * m]), A = R(1, 0.02), B = R(0.62, -l * 0.42), tip: V3 = [c[0], c[1] - l, c[2]];
        for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; k.quad('lacquer', A[i], A[j], B[j], B[i], ICE4, 0xcfe2ee); k.tri('lacquer', B[i], B[j], tip, ICE4[0], ICE4[1], ICE4[2], 0xe4f2fa); }
      }
    }
  }
  // Đầu hồi: ván đứng, nẹp mép mái; đáy mái, kèo thò
  const under = o.under ?? 'planks', gb = o.boards ?? 'planks', G = alongX ? (['w', 'e'] as Face[]) : (['n', 's'] as Face[]);
  G.forEach((f, gi) => {
    const e = gi ? hi : lo; if (Math.abs(e) >= (alongX ? SP.halfX : SP.halfZ)) return;
    const w = new Wall(k, f, e), n = Math.max(6, Math.round((half * 2) / 0.26));
    { const [l, r] = w.sg > 0 ? [mid - half, mid + half] : [mid + half, mid - half]; k.tri(gb, w.at(l, y0, -0.004), w.at(r, y0, -0.004), w.at(mid, y1, -0.004), [0.03, 0], [0.2, 0], [0.12, 2], 0x4a3a2e, [0.4, 0.4, 0.3]); }   // lót tối sau khe ván
    for (let i = 0; i < n; i++) {
      const a = mid - half + (half * 2 * i) / n + 0.002, c = mid - half + (half * 2 * (i + 1)) / n - 0.002, ha = y0 + (y1 - y0) * (1 - Math.abs(a - mid) / half), hc = y0 + (y1 - y0) * (1 - Math.abs(c - mid) / half), v = 0.74 + hash(a, S, gi) * 0.32, d = hash(a, S) * 0.012, col = Math.floor(hash(a, S, 2) * 8) * 0.25 + 0.02, vo = hash(a, S, 4) * 2;
      const [l, r, hl, hr] = w.sg > 0 ? [a, c, ha, hc] : [c, a, hc, ha];
      k.quad(gb, w.at(l, y0 - 0.02, d), w.at(r, y0 - 0.02, d), w.at(r, hr, d), w.at(l, hl, d), [[col, vo], [col + 0.21, vo], [col + 0.21, vo + hr - y0], [col, vo + hl - y0]], gable, [v * 0.82, v * 0.82, v * 0.66, v * 0.66]);
    }
    // Ván viền chéo theo mép mái
    for (const side of [1, -1]) {
      const A = at(e, -0.02, side, -0.02), B = at(e, 1, side, -0.02), C = at(e, 1, side, -0.2), D = at(e, -0.02, side, -0.2), out = side > 0 ? 0.035 : 0.03, sh = (v: V3, d: number): V3 => [v[0] + w.n[0] * d, v[1], v[2] + w.n[2] * d], uv = [[0.03, 0], [0.03, L], [0.21, L], [0.21, 0]];
      w.pane('planks', [sh(A, out), sh(B, out), sh(C, out), sh(D, out)], w.n, uv, 0x8c6c52); w.pane('planks', [A, sh(A, out), sh(B, out), B], [0, 1, 0], uv, 0x9c7c60); w.pane('planks', [D, sh(D, out), sh(C, out), C], [0, -1, 0], uv, 0x5c4636);
    }
  });
  const X0 = p.minX, X1 = q.maxX, Z0 = p.minZ, Z1 = q.maxZ;
  k.quad(under, [X0, y0, Z0], [X1, y0, Z0], [X1, y0, Z1], [X0, y0, Z1], alongX ? [[Z0, X0], [Z0, X1], [Z1, X1], [Z1, X0]] : [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], 0xd8c4ae, [0.62, 0.62, 0.62, 0.62]);
  if (!o.under) for (let s = lo + 0.3; s < hi - 0.2; s += 1.02) for (const side of [1, -1]) {
    if (unseen(b, side)) continue;
    const c0 = mid + side * half, c1 = mid + side * (half - SP.eave - 0.02), a = Math.min(c0, c1) + (side < 0 ? 0.05 : 0), c = Math.max(c0, c1) - (side > 0 ? 0.05 : 0);
    if (alongX) k.beam('planks', s - 0.04, y0 - 0.1, a, s + 0.04, y0, c, 0x8c6e54, { skip: 't' }); else k.beam('planks', a, y0 - 0.1, s - 0.04, c, y0, s + 0.04, 0x8c6e54, { skip: 't' });
  }
  // Nóc: hàng ngói bò úp, tuyết phủ vòng qua
  const cap = (s: number, up: number, c: number): V3 => (alongX ? [s, y1 + up, mid + c] : [mid + c, y1 + up, s]);
  const n = Math.max(3, Math.round((hi - lo) / 0.45)), thick = (s: number) => (amount > 0 ? 0.13 + 0.11 * noise(s * 0.6 + 12, S + 4, 9) : 0.05), prof = [[-0.34, -0.12], [-0.26, 0.42], [0, 1], [0.26, 0.42], [0.34, -0.12]];
  k.soft(amount > 0 ? 'snow' : cover, Array.from({ length: n + 1 }, (_, i) => { const s = lo - 0.02 + ((hi - lo + 0.04) * i) / n, th = thick(s) * (i === 0 || i === n ? 0.7 : 1); return prof.map(([c, u]) => cap(s, u < 0 ? u : u * th, c)); }), WHITE, alongX);
}
const W0 = [0.875, 0.94], ICE4 = [W0, W0, W0, W0];

// ───────────── Cửa ─────────────

/** Cửa sổ thụt vào tường: má tường, kính có khung con, viền gỗ, bậu đọng tuyết, cánh chớp mở áp tường. */
function windowUnit(k: Mold, w: Wall, c: number, r: Rect2, post: number, lit: boolean, seed: number, shut: number) {
  const { a0, a1, y0, y1 } = r, cx = (a0 + a1) / 2, T = TRIM + 0.012, D = 0.12, H = y1 - y0;
  w.reveal('planks', a0, a1, y0, y1, D, post, 0.8, 0.45);
  w.image('lacquer', a0, a1, y0, y1, -D, lit ? ATLAS.glassLit[Math.floor(hash(seed, 1) * 2)] : ATLAS.glass[Math.floor(hash(seed, 2) * 3)]);
  const paint = PAINT[Math.floor(hash(seed, 3) * 4)], s = 0.045, i0 = -D + 0.004, i1 = -D + 0.05;
  w.bar('planks', a0, a0 + s, y0, y1, i0, i1, paint); w.bar('planks', a1 - s, a1, y0, y1, i0, i1, paint); w.bar('planks', a0 + s, a1 - s, y0, y0 + s, i0, i1, paint); w.bar('planks', a0 + s, a1 - s, y1 - s, y1, i0, i1, paint);
  w.bar('planks', cx - 0.03, cx + 0.03, y0 + s, y1 - s, i0, i1 + 0.012, paint); for (const t of [0.36, 0.68]) w.bar('planks', a0 + s, a1 - s, y0 + H * t - 0.014, y0 + H * t + 0.014, i0, i1 - 0.012, paint);
  const t = 0.09;
  w.bar('planks', a0 - t, a0, y0, y1 + t, 0, T, post); w.bar('planks', a1, a1 + t, y0, y1 + t, 0, T, post); w.bar('planks', a0 - t - 0.04, a1 + t + 0.04, y1, y1 + t + 0.02, 0, T + 0.012, post);
  w.bar('planks', a0 - t - 0.05, a1 + t + 0.05, y0 - 0.075, y0, -D * 0.5, 0.075, post);
  snowSill(k, w, a0 + 0.01, a1 - 0.01, y0, -D + 0.05, 0.07, seed);
  if (shut > 0.1) for (const e of [-1, 1]) {
    const A = e < 0 ? a0 - t - shut : a1 + t, B = A + shut;
    w.k.boards('planks', w.f, w.plane, A, B, y0 - 0.03, y1 + 0.03, paint, { out: 0.03, deep: 0.004, w: 0.17, seed: seed + e });
    w.bar('planks', A + 0.01, B - 0.01, y0 + 0.12, y0 + 0.2, 0.034, 0.056, paint, { vary: 0.1 }); w.bar('planks', A + 0.01, B - 0.01, y1 - 0.2, y1 - 0.12, 0.034, 0.056, paint, { vary: 0.1 });
    w.bar('planks', A - 0.012, A, y0 - 0.03, y1 + 0.03, 0, 0.034, paint); w.bar('planks', B, B + 0.012, y0 - 0.03, y1 + 0.03, 0, 0.034, paint);
  }
  void c;
}
/** Tuyết đọng trên bậu: nêm dốc ra ngoài, mép tròn. */
function snowSill(k: Mold, w: Wall, a0: number, a1: number, y: number, o0: number, o1: number, seed: number) {
  const n = Math.max(2, Math.round((a1 - a0) / 0.36)), P: V3[][] = [];
  for (const [t, u] of [[0, 1], [0.78, 0.66], [1, 0]]) P.push(Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n, g = i === 0 || i === n ? 0.35 : 1; return w.at(a, y + 0.002 + (0.025 + 0.055 * hash(seed, i, 6)) * u * g, o0 + (o1 - o0) * t * (0.86 + 0.14 * hash(seed, i, 7))); }));
  k.soft('snow', P, WHITE, w.f === 's' || w.f === 'w');
}

/** Cửa đi: thụt vào tường, hai cánh ván sơn cũ, nẹp ngang, bản lề sắt, vòng nắm, giấy đỏ dán lanh tô, bậc đá. */
function doorUnit(k: Mold, w: Wall, r: Rect2, post: number, seed: number) {
  const { a0, a1, y1 } = r, D = 0.1, cx = (a0 + a1) / 2, paint = PAINT[Math.floor(hash(seed, 3) * 4)], T = TRIM + 0.02, y0 = 0.05;
  w.reveal('planks', a0, a1, 0, y1, D, post, 0.8, 0.45);
  w.flat('plain', a0, a1, 0, y1, -D, 0x120d0a);
  for (const [A, B, e] of [[a0 + 0.008, cx - 0.004, -1], [cx + 0.004, a1 - 0.008, 1]]) {
    k.boards('planks', w.f, w.plane, A, B, y0, y1 - 0.01, paint, { out: -D + 0.02, deep: 0.008, w: 0.18, seed: seed + e, shade: (y) => 0.72 + 0.3 * step(0, 0.7, y) });
    for (const y of [0.3, 1.08, 1.92]) { w.bar('planks', A + 0.015, B - 0.015, y, y + 0.1, -D + 0.02, -D + 0.055, paint, { vary: 0.12 }); if (y !== 1.08) { const h = e < 0 ? A : B; w.bar('plain', Math.min(h, h - e * 0.34), Math.max(h, h - e * 0.34), y + 0.036, y + 0.064, -D + 0.05, -D + 0.062, IRON); } }
    const hx = cx + e * 0.075, ring = Array.from({ length: 6 }, (_, i) => { const t = (i / 5) * Math.PI * 2; return w.at(hx + Math.sin(t) * 0.042, 1.0 - Math.cos(t) * 0.042, -D + 0.068); });
    for (let i = 0; i < 5; i++) k.log('plain', ring[i], ring[i + 1], 0.008, 3, 0x4a4540, -1);
    w.bar('plain', hx - 0.018, hx + 0.018, 1.03, 1.066, -D + 0.04, -D + 0.072, IRON);
  }
  const t = 0.1;
  w.bar('planks', a0 - t, a0, 0.02, y1 + t, 0, T, post); w.bar('planks', a1, a1 + t, 0.02, y1 + t, 0, T, post); w.bar('planks', a0 - t - 0.05, a1 + t + 0.05, y1, y1 + t + 0.03, 0, T + 0.01, post);
  w.bar('granite', a0 - 0.06, a1 + 0.06, 0, 0.055, -D, 0.075, 0xd2cdc4);
  // Giấy đỏ dán lanh tô ngày Tết
  for (let i = 0; i < 3; i++) { const a = cx + (i - 1) * 0.24 + (hash(seed, i, 8) - 0.5) * 0.02; w.flat('plain', a - 0.075, a + 0.075, y1 + 0.022 + hash(seed, i, 9) * 0.012, y1 + 0.112, T + 0.013, i === 1 ? 0xb83226 : 0xa62a22, 0.9, 1); w.flat('plain', a - 0.03, a + 0.03, y1 + 0.045, y1 + 0.09, T + 0.0155, 0xd8a640); }
}

// ───────────── Nhà đặc ─────────────

/** Mặt nhà nằm sát tường bao (không ai thấy). */
const hidden = (h: House, f: Face) => (f === 'w' && h.x0 <= -SP.halfX) || (f === 'e' && h.x1 >= SP.halfX) || (f === 'n' && h.z0 <= -SP.halfZ) || (f === 's' && h.z1 >= SP.halfZ);

export function house(k: Mold, h: House, signAt: (t: string) => number, H: Hearths) {
  const S = SKIN[h.skin], seed = h.x0 * 3.1 + h.z0 * 7.7, hex = S.hex[Math.floor(hash(seed, 1) * 3)], small = h.h < 3.2, T = TRIM, E = T - 0.006, foot = small ? 0.3 : 0.5, sh = wallShade(h.h), cuts = [0.35, 0.95, h.h - 0.7, h.h - 0.25];
  for (const f of ['n', 's', 'e', 'w'] as Face[]) {
    const ns = f === 'n' || f === 's', a0 = ns ? h.x0 : h.z0, a1 = ns ? h.x1 : h.z1, plane = f === 'n' ? h.z0 : f === 's' ? h.z1 : f === 'e' ? h.x1 : h.x0, w = new Wall(k, f, plane);
    if (hidden(h, f)) { w.flat(S.layer, a0, a1, 0, h.h, 0, hex); continue; }
    const signs = (h.signs ?? []).filter((s) => s.face === f), holes: Rect2[] = [], open: (() => void)[] = [];
    if (small) {
      const c = (a0 + a1) / 2;
      if (ns) { const r = { a0: c - 2.1, a1: c + 2.1, y0: 1, y1: 1.95 }; holes.push(r); open.push(() => counter(k, w, r, S.post, seed + f.charCodeAt(0))); }
      else { const r = { a0: c - 0.48, a1: c + 0.48, y0: 0, y1: 2 }; holes.push(r); open.push(() => doorUnit(k, w, r, S.post, seed + f.charCodeAt(0))); }
    } else {
      const n = Math.max(1, Math.round((a1 - a0 - 0.6) / 2.3)), step1 = (a1 - a0) / n; let doors = 0;
      for (let i = 0; i < n; i++) {
        const c = a0 + (i + 0.5) * step1, id = seed + i * 3.7 + f.charCodeAt(0);
        // Cột nẹp giữa các gian
        if (i > 0 && h.skin !== 'stone') w.bar('planks', a0 + i * step1 - 0.08, a0 + i * step1 + 0.08, foot, h.h - 0.2, 0, T, S.post, { ao: 0.7 });
        const busy = PROPS.some((p) => (p.y0 ?? 0) < 1 && p.t !== 'lamp' && (ns ? p.x0 < c + 0.75 && p.x1 > c - 0.75 && Math.min(Math.abs(p.z0 - plane), Math.abs(p.z1 - plane)) < 0.4 : p.z0 < c + 0.75 && p.z1 > c - 0.75 && Math.min(Math.abs(p.x0 - plane), Math.abs(p.x1 - plane)) < 0.4));
        if (busy) continue;
        const r = hash(seed + i * 3.7, f.charCodeAt(0));
        if (r < 0.4 && doors < 2) { doors++; const q = { a0: c - 0.575, a1: c + 0.575, y0: 0, y1: 2.25 }; holes.push(q); open.push(() => doorUnit(k, w, q, S.post, id)); }
        else if (r < 0.93) { const q = { a0: c - 0.55, a1: c + 0.55, y0: 1.05, y1: 2.15 }; holes.push(q); open.push(() => windowUnit(k, w, c, q, S.post, hash(seed, i, 6) < 0.42, id, hash(id, 4) < 0.62 ? Math.min(0.5, step1 / 2 - 0.55 - 0.09 - 0.1) : 0)); }
      }
    }
    for (const q of wallPieces(a0, a1, h.h, holes)) {
      if (h.skin === 'timber') { w.flat('planks', q.a0, q.a1, q.y0, q.y1, 0, 0x4a3a2e); k.boards('planks', f, plane, q.a0, q.a1, Math.max(q.y0, foot - 0.05), q.y1, hex, { seed, shade: sh }); }
      else w.course(S.layer, q.a0, q.a1, q.y0, q.y1, hex, sh, cuts);
    }
    for (const g of open) g();
    // Chân đá: hàng đá xây chừa chỗ cửa đi, mặt trên đọng tuyết
    if (h.skin !== 'stone') for (const q of wallPieces(a0 - E, a1 + E, foot, holes.filter((o) => o.y0 < 0.1).map((o) => ({ ...o, a0: o.a0 - 0.1, a1: o.a1 + 0.1 })))) {
      if (q.y1 - q.y0 < 0.1) continue;
      w.bar('stone', q.a0, q.a1, 0, foot, 0, T, 0xd8d2ca, { ao: 0.7, vary: 0 }); let a = q.a0 + 0.04;
      while (a < q.a1 - 0.16) { const l = Math.min(q.a1 - a, 0.24 + hash(a, seed, 3) * 0.3), tall = hash(a, seed, 5); if (tall < 0.45) w.brick('granite', a + l / 2, foot * (0.3 + tall * 0.9), l - 0.03, 0.15 + hash(a, seed, 6) * 0.1, T + 0.022, [0xb8b2a8, 0xa8a49e, 0xc2b8a8][Math.floor(hash(a, seed, 4) * 3)]); a += l; }
      snowSill(k, w, q.a0 + 0.02, q.a1 - 0.02, foot, 0, T + 0.02, seed + a);
    }
    // Đá góc nhà đá, so le dài ngắn
    if (h.skin === 'stone') for (const [e, d] of [[a0, 1], [a1, -1]]) for (let y = 0, i = 0; y < h.h - 0.3; i++) { const hh = 0.24 + hash(y, e, seed) * 0.1, l = (i + (ns ? 0 : 1)) % 2 ? 0.5 : 0.28; w.brick('granite', e + d * (l / 2 - 0.012), y + hh / 2, l, hh - 0.02, 0.032, [0xc4beb4, 0xb4b0aa, 0xcabfae][i % 3], seed); y += hh; }
    // Xà ngang: đầu xà thụt 6 mm sau mặt xà của tường bên, xà giữa nhô hơn cột nẹp 7 mm (bằng nhau thì hai mặt trùng, nhấp nháy)
    w.bar('planks', a0 - E, a1 + E, h.h - 0.2, h.h, 0, T, S.post, { ao: 0.8 }); if (!small && h.skin === 'timber') w.bar('planks', a0 - E, a1 + E, 2.42, 2.54, 0, T + 0.007, S.post);
    for (const s of signs) sign(w, s.at, s.w, small ? h.h - 0.82 : 2.62, SIGN_H, signAt(s.text));
    // Bắp ngô, ớt, gùi phơi dưới mái (trên 2,9 m)
    if (!small && ns) for (let i = 0; i < 7; i++) {
      const a = a0 + 0.8 + hash(seed, i, 11) * (a1 - a0 - 1.6); if (signs.some((s) => Math.abs(s.at - a) < s.w / 2 + 0.3)) continue;
      bunch(k, w.at(a, h.h - 0.1, 0.24 + hash(seed, i, 13) * 0.12), hash(seed, i, 12), seed + i);
    }
  }
  // Cột góc vát cạnh
  if (h.skin !== 'stone') for (const x of [h.x0, h.x1]) for (const z of [h.z0, h.z1]) { const sx = x === h.x0 ? 1 : -1, sz = z === h.z0 ? 1 : -1, pt = T + 0.015, P = 0.24; k.post('planks', Math.min(x - sx * pt, x + sx * P), Math.min(z - sz * pt, z + sz * P), Math.max(x - sx * pt, x + sx * P), Math.max(z - sz * pt, z + sz * P), foot - 0.05, h.h - 0.18, 0.03, S.post); }
  roof(k, h, [0xffffff, 0xf2dccc, 0xe2e6ea][Math.floor(hash(seed, 3) * 3)], 0xe4d2bc, { thatch: h.skin === 'clay', snow: small ? 0.85 : 1 });
  if (!small && hash(seed, 8) < 0.7) chimney(k, h.x0 + (h.x1 - h.x0) * (h.ridge === 'x' ? 0.25 : 0.5), h.z0 + (h.z1 - h.z0) * (h.ridge === 'x' ? 0.5 : 0.3), roofBoxes(h)[0].maxY, 0.35, hash(seed, 9) < 0.55 ? H : null);
}

/** Ống khói đá trên nóc, mũ tuyết, khói bay nhẹ (nếu nhà đang đun bếp). */
function chimney(k: Mold, x: number, z: number, y: number, r: number, H: Hearths | null, tall = 0.75) {
  k.box('stone', x - r, y - 0.5, z - r, x + r, y + tall, z + r, 0xd0c8be, { skip: 'bt', ao: 0.8 });
  k.box('granite', x - r - 0.07, y + tall, z - r - 0.07, x + r + 0.07, y + tall + 0.1, z + r + 0.07, 0xb8b2a8, { top: 0x2a2725 });
  k.box('plain', x - r * 0.5, y + tall + 0.1, z - r * 0.5, x + r * 0.5, y + tall + 0.104, z + r * 0.5, 0x0c0a09, { skip: 'b' });
  const w = r * 0.5; for (const [a, b, c, d] of [[-1, -1, 1, 0], [-1, 1, 1, 0], [-1, -1, 0, 1], [1, -1, 0, 1]]) { const x0 = c ? x - r - 0.05 : x + a * (r + 0.05) - (a > 0 ? w : 0), z0 = d ? z - r - 0.05 : z + b * (r + 0.05) - (b > 0 ? w : 0); k.snowCap(x0, z0, c ? x + r + 0.05 : x0 + w, d ? z + r + 0.05 : z0 + w, y + tall + 0.1, 0.09, { step: 0.4 }); }
  H?.plumes.push({ x, y: y + tall + 0.12, z, size: r * 3.1, rise: 6.5, n: 10, alpha: 0.30, hex: 0xd4dae2, wind: [0.42, 0.16] });
}

/** Biển gỗ dày có khung, hai đai sắt treo. */
export function sign(w: Wall, at: number, wd: number, y: number, h: number, i: number) {
  w.bar('planks', at - wd / 2 - 0.05, at + wd / 2 + 0.05, y - 0.04, y + h + 0.04, 0, 0.07, 0x7a5a42, { vary: 0.05 });
  w.image('atlas', at - wd / 2, at + wd / 2, y, y + h, 0.0725, ATLAS.sign(i));
  for (const e of [-1, 1]) w.bar('plain', at + e * (wd / 2 - 0.22) - 0.018, at + e * (wd / 2 - 0.22) + 0.018, y - 0.045, y + h + 0.1, 0.07, 0.079, IRON);
}

/** Quầy quán chợ: hốc sâu, hai kệ hàng, mặt quầy dày, bạt thổ cẩm dưới quầy. */
function counter(k: Mold, w: Wall, r: Rect2, post: number, seed: number) {
  const { a0, a1, y0, y1 } = r, D = 0.42, c = (a0 + a1) / 2;
  w.reveal('planks', a0, a1, y0, y1, D, 0x9a7a5c, 0.72, 0.3);
  w.image('atlas', a0, a1, y0, y1, -D, ATLAS.shelf, 0x9c948c);
  for (const y of [y0 + 0.3, y0 + 0.62]) w.bar('planks', a0, a1, y, y + 0.025, -D, -D + 0.17, 0xb08c68);
  // Chum rượu, lọ, giỏ bày trên quầy và kệ (nằm trọn trong hốc)
  for (let i = 0; i < 26; i++) {
    const row = i % 3, a = a0 + 0.14 + ((Math.floor(i / 3) + 0.25 + hash(seed, i, 2) * 0.5) / 9) * (a1 - a0 - 0.28), y = row === 0 ? y0 : y0 + (row === 1 ? 0.325 : 0.645), p = w.at(a, y, row === 0 ? -0.17 - hash(seed, i, 3) * 0.12 : -D + 0.085), q = hash(seed, i, 4), s = row === 0 ? 1.25 : 0.92, R = 0.062 * s;
    if (q < 0.4) k.lathe('brick', p[0], p[1], p[2], [[R * 0.62, 0], [R, 0.07 * s], [R * 0.45, 0.17 * s], [R * 0.52, 0.2 * s]], 8, [0x7a4a34, 0x5a4a40, 0x8c6a4c][i % 3]);
    else if (q < 0.7) k.lathe('plain', p[0], p[1], p[2], [[R * 0.8, 0], [R * 0.8, 0.13 * s], [R * 0.3, 0.17 * s], [R * 0.3, 0.215 * s]], 6, [0x3c5a40, 0x74452a, 0xc2b48c][i % 3]);
    else { k.lathe('straw', p[0], p[1], p[2], [[R, 0], [R * 1.35, 0.075 * s]], 9, 0xc8a270); k.lathe('plain', p[0], p[1] + 0.055 * s, p[2], [[R * 1.25, 0], [R * 0.8, 0.045 * s], [0, 0.06 * s]], 7, [0xb8452c, 0xd8a03c, 0x7c8c4a][i % 3]); }
  }
  w.bar('planks', a0 - 0.12, a1 + 0.12, y0 - 0.07, y0 + 0.006, -0.05, 0.078, post); const t = 0.1;
  w.bar('planks', a0 - t, a0, y0, y1 + t, 0, 0.06, post); w.bar('planks', a1, a1 + t, y0, y1 + t, 0, 0.06, post); w.bar('planks', a0, a1, y1, y1 + t, 0, 0.06, post);
  w.image('atlas', c - 2.3, c + 2.3, 0.34, 0.92, 0.062, ATLAS.brocade[Math.floor(hash(seed, 7) * 4)]);
}

/** Chùm ngô, chùm ớt hoặc gùi treo dưới mái: `p` là chỗ buộc. */
function bunch(k: Mold, p: V3, kind: number, seed: number) {
  const corn = kind < 0.6, chili = !corn && kind < 0.84, L = corn ? 0.46 : 0.42, R = corn ? 0.115 : 0.072;
  k.log('plain', p, [p[0], p[1] - 0.1, p[2]], 0.008, 4, 0x6a5238, -1);
  const prof = corn ? [[0.1, 0], [1, 0.32], [0.84, 0.74], [0.08, 1]] : chili ? [[0.3, 0], [0.92, 0.3], [1, 0.74], [0.25, 1]] : [[0.72, 0], [0.84, 0.3], [1.05, 0.72], [1.28, 1]];
  if (!corn && !chili) { k.lathe('straw', p[0], p[1] - 0.1 - 0.4, p[2], prof.map(([r, h]) => [r * 0.13, h * 0.4]), 8, 0xc09868); return; }
  wrap(k, p[0], p[1] - 0.1 - L, p[2], prof.map(([r, h]) => [r * R, h * L]), 7, corn ? ATLAS.corn : ATLAS.chilli, (corn ? 0.8 : 0.52) + hash(seed, 5) * 0.22);
  if (corn) k.lathe('straw', p[0], p[1] - 0.17, p[2], [[0.05, 0], [0.03, 0.05], [0.055, 0.1]], 6, 0xe6d4a4);
}
/** Khối tròn xoay phủ ảnh trong ô `t` của ảnh gộp. */
export function wrap(k: Mold, x: number, y: number, z: number, prof: number[][], seg: number, t: number[], v = 1, l: Layer = 'atlas') {
  const H = prof[prof.length - 1][1] || 1;
  for (let i = 0; i + 1 < prof.length; i++) for (let s = 0; s < seg; s++) {
    const a = (s / seg) * Math.PI * 2, b = ((s + 1) / seg) * Math.PI * 2, [r0, h0] = prof[i], [r1, h1] = prof[i + 1], P = (q: number, r: number, h: number): V3 => [x + Math.sin(q) * r, y + h, z + Math.cos(q) * r], nl = Math.hypot(h1 - h0, r0 - r1) || 1, N = (q: number): V3 => [Math.sin(q) * (h1 - h0) / nl, (r0 - r1) / nl, Math.cos(q) * (h1 - h0) / nl], u = (q: number) => t[0] + (t[2] - t[0]) * (q / seg), w = (h: number) => t[1] + (t[3] - t[1]) * (h / H);
    k.quad(l, P(a, r0, h0), P(b, r0, h0), P(b, r1, h1), P(a, r1, h1), [[u(s), w(h0)], [u(s + 1), w(h0)], [u(s + 1), w(h1)], [u(s), w(h1)]], 0xffffff, [v, v, v, v], [N(a), N(b), N(b), N(a)]);
  }
}

// ───────────── Nhà vào được ─────────────

export function hall(k: Mold, h: Hall, name: 'A' | 'B', H: Hearths) {
  const S = SKIN[h.skin], hex = S.hex[0], T = TRIM, cx = (h.x0 + h.x1) / 2, timber = h.skin === 'timber', inner: Layer = timber ? 'planksIn' : 'stoneIn', sh = wallShade(h.h), inShade = (y: number) => lerp(0.72, 1, step(0, 0.8, y)) * lerp(1, 0.8, step(h.h - 0.6, h.h, y));
  for (const { box: b } of hallWalls(h)) {
    const fin: Face = b.maxZ < h.z0 + 0.7 ? 's' : b.minZ > h.z1 - 0.7 ? 'n' : b.maxX < h.x0 + 0.7 ? 'e' : 'w', fout = ({ n: 's', s: 'n', e: 'w', w: 'e' } as Record<Face, Face>)[fin], ns = fin === 'n' || fin === 's', a0 = ns ? b.minX : b.minZ, a1 = ns ? b.maxX : b.maxZ, pl = (f: Face) => (f === 'n' ? b.minZ : f === 's' ? b.maxZ : f === 'e' ? b.maxX : b.minX), cuts = [0.35, 0.95, h.h - 0.7, h.h - 0.25];
    const ends = (['n', 's', 'e', 'w'] as Face[]).filter((f) => f !== fin && f !== fout);
    k.box(timber ? 'planks' : S.layer, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, timber ? 0x4a3a2e : hex, { skip: timber ? '' : fin + fout, faces: { [fin]: inner, [ends[0]]: S.layer, [ends[1]]: S.layer } });
    if (timber) { k.boards('planks', fout, pl(fout), a0, a1, b.minY, b.maxY, hex, { seed: 3, shade: sh, rag: b.minY < 0.1 ? 0.03 : 0 }); k.boards('planksIn', fin, pl(fin), a0, a1, b.minY, b.maxY, 0xf0dcc6, { seed: 7, shade: inShade }); }
    else { new Wall(k, fout, pl(fout)).course(S.layer, a0, a1, b.minY, b.maxY, hex, sh, cuts); new Wall(k, fin, pl(fin)).course(inner, a0, a1, b.minY, b.maxY, 0xf4e8da, inShade, cuts); }
  }
  // Khung cửa, bậu cửa: ốp quanh lỗ, dày hơn tường 5 cm mỗi bên, lọt trong mép lỗ 4 cm
  const frame = (ns: boolean, plane: number, o: Rect2) => {
    const p0 = plane - T, p1 = plane + WALL_T + T, w = 0.13, i = 0.04, b = (a0: number, y0: number, a1: number, y1: number, l: Layer = 'planks', c = S.post) => (ns ? k.beam(l, a0, y0, p0, a1, y1, p1, c, { ao: 0.75 }) : k.beam(l, p0, y0, a0, p1, y1, a1, c, { ao: 0.75 }));
    const foot = o.y0 > 0.1 ? o.y0 + 0.02 : o.y0; b(o.a0 - w, foot, o.a0 + i, o.y1 + w); b(o.a1 - i, foot, o.a1 + w, o.y1 + w); b(o.a0 + i, o.y1 - i, o.a1 - i, o.y1 + w);
    if (o.y0 > 0.1) b(o.a0 - w, o.y0 - w, o.a1 + w, o.y0 + 0.02); else b(o.a0 + i, 0, o.a1 - i, 0.035, 'granite', 0xb8b2a8);
  };
  const street = h.street > 0 ? h.x1 - WALL_T : h.x0, alley = h.street > 0 ? h.x0 : h.x1 - WALL_T;
  for (const o of hallOpenings(h, 'n')) { frame(true, h.z0, o); frame(true, h.z1 - WALL_T, o); }
  for (const o of hallOpenings(h, 'street')) frame(false, street, o);
  for (const o of hallOpenings(h, 'alley')) frame(false, alley, o);
  // Cánh cửa mở áp tường, cánh chớp cửa sổ
  const leaf = (w: Wall, a0: number, a1: number, y0: number, y1: number, hx: number, s: number) => { k.boards('planks', w.f, w.plane, a0, a1, y0, y1, hx, { out: 0.034, deep: 0.004, w: 0.2, seed: s, shade: (y) => 0.74 + 0.28 * step(0, 0.8, y) }); for (const y of [y0 + 0.16, y1 - 0.26]) w.bar('planks', a0 + 0.02, a1 - 0.02, y, y + 0.1, 0.034, 0.06, hx, { vary: 0.1 }); for (const a of [a0 - 0.012, a1]) w.bar('planks', a, a + 0.012, y0, y1, 0, 0.036, hx); };
  for (const [f, z] of [['n', h.z0], ['s', h.z1]] as [Face, number][]) for (const e of [-1, 1]) leaf(new Wall(k, f, z), e < 0 ? cx - 3.02 : cx + 1.66, e < 0 ? cx - 1.66 : cx + 3.02, 0.06, 2.42, timber ? PAINT[2] : PAINT[0], z + e);
  { const f: Face = h.street > 0 ? 'e' : 'w', w = new Wall(k, f, h.street > 0 ? h.x1 : h.x0), a = new Wall(k, h.street > 0 ? 'w' : 'e', h.street > 0 ? h.x0 : h.x1); for (const o of hallOpenings(h, 'street')) if (o.y0 > 0.1) for (const e of [-1, 1]) leaf(w, e < 0 ? o.a0 - 0.84 : o.a1 + 0.15, e < 0 ? o.a0 - 0.15 : o.a1 + 0.84, o.y0 - 0.04, o.y1 + 0.04, PAINT[1], o.a0 + e); for (const o of hallOpenings(h, 'alley')) for (const e of [-1, 1]) leaf(a, e < 0 ? o.a0 - 1.14 : o.a1 + 0.15, e < 0 ? o.a0 - 0.15 : o.a1 + 1.14, o.y0 - 0.04, o.y1 + 0.04, PAINT[1], e); }
  // Cột góc, xà quanh nhà
  for (const x of [h.x0, h.x1]) for (const z of [h.z0, h.z1]) {
    const sx = x === h.x0 ? 1 : -1, sz = z === h.z0 ? 1 : -1;
    if (timber) k.post('planks', Math.min(x - sx * T, x + sx * 0.34), Math.min(z - sz * T, z + sz * 0.34), Math.max(x - sx * T, x + sx * 0.34), Math.max(z - sz * T, z + sz * 0.34), 0, h.h - 0.17, 0.035, S.post);
    else for (const f of [z === h.z0 ? 'n' : 's', x === h.x0 ? 'w' : 'e'] as Face[]) { const w = new Wall(k, f, f === 'n' || f === 's' ? z : x), ns = f === 'n' || f === 's'; for (let y = 0, i = 0; y < h.h - 0.35; i++) { const hh = 0.25 + hash(y, x, z) * 0.1, l = (i + (ns ? 0 : 1)) % 2 ? 0.56 : 0.32; w.brick('granite', ns ? x + sx * (l / 2 - 0.012) : z + sz * (l / 2 - 0.012), y + hh / 2, l, hh - 0.02, 0.036, [0xc4beb4, 0xb4b0aa, 0xcabfae][i % 3], x); y += hh; } }
  }
  for (const z of [h.z0 - T, h.z1 - WALL_T - T]) k.beam('planks', h.x0 - T, h.h - 0.18, z, h.x1 + T, h.h - 0.005, z + WALL_T + 2 * T, S.post);
  for (const x of [h.x0 - T, h.x1 - WALL_T - T]) k.beam('planks', x, h.h - 0.18, h.z0 + WALL_T + T, x + WALL_T + 2 * T, h.h - 0.005, h.z1 - WALL_T - T, S.post);
  // Sàn: ván rời dài ngắn so le / đá phiến
  const y = 0.02, X0 = h.x0 + 0.1, X1 = h.x1 - 0.1, Z0 = h.z0 + 0.1, Z1 = h.z1 - 0.1;
  if (timber) for (let i = 0, n = 44; i < n; i++) { const a = X0 + ((X1 - X0) * i) / n, b = X0 + ((X1 - X0) * (i + 1)) / n; let z = Z0; while (z < Z1) { const e = Math.min(Z1, z + 2.2 + hash(i, z) * 2.6), c = Math.floor(hash(i, z, 2) * 8) * 0.25 + 0.012, v = 0.78 + hash(i, z, 3) * 0.3, o = hash(i, z, 4) * 2, yy = y + hash(i, z, 5) * 0.006; k.quad('planksIn', [a + 0.002, yy, e - 0.003], [b - 0.002, yy, e - 0.003], [b - 0.002, yy, z + 0.003], [a + 0.002, yy, z + 0.003], [[c, o], [c + 0.226, o], [c + 0.226, o + e - z], [c, o + e - z]], 0xdcbf9f, [v, v, v, v]); z = e; } }
  const base = y - (timber ? 0.003 : 0.006);   // nền tối sát dưới ván: sâu hơn thì khe ván dày lên vì góc tối, nhấp nháy từng hàng điểm ảnh
  k.quad(timber ? 'planksIn' : 'pavingIn', [X0, base, Z1], [X1, base, Z1], [X1, base, Z0], [X0, base, Z0], [[X0, -Z1], [X1, -Z1], [X1, -Z0], [X0, -Z0]], timber ? 0x3a2c22 : 0xf4ecdf);
  // Trần: dầm tròn cong nhẹ gác ngang, thanh dọc
  for (let z = h.z0 + 1.2, i = 0; z < h.z1; z += 1.2, i++) if (Math.abs(z) > 1) k.beam('planksIn', h.x0 + WALL_T + T, h.h - 0.18, z - 0.075 - hash(i, 3) * 0.02, h.x1 - WALL_T - T, h.h - 0.01, z + 0.075 + hash(i, 4) * 0.02, 0xc0a07e, { skip: 't' });
  hearth(k, h, name, H);
  // Thổ cẩm treo tường: thanh treo, tua rua
  for (const sz of [-1, 1]) { const w = new Wall(k, sz < 0 ? 's' : 'n', sz < 0 ? h.z0 + WALL_T : h.z1 - WALL_T); for (const sx of [-1, 1]) cloth(w, cx + sx * 3.1, 1.3, 2.12, 1.9, (sx + 1) / 2 + (sz < 0 ? 1 : 2)); }
  roof(k, { ...h, ridge: 'z' }, WHITE, 0xe4d2bc, { under: 'planksIn' });
  chimney(k, cx, 0, roofBoxes({ ...h, ridge: 'z' })[0].maxY, 0.55, H, 0.95);
}
/** Tấm thổ cẩm treo: thanh gỗ trên, mép dưới có tua. */
function cloth(w: Wall, c: number, y0: number, y1: number, wd: number, i: number) {
  w.image('atlas', c - wd / 2, c + wd / 2, y0, y1, 0.022, ATLAS.brocade[i % 4]);
  w.bar('planksIn', c - wd / 2 - 0.06, c + wd / 2 + 0.06, y1 - 0.01, y1 + 0.03, 0.005, 0.045, 0x9a7a5c);
  for (let a = c - wd / 2 + 0.02; a < c + wd / 2; a += 0.085) w.flat('plain', a, a + 0.03, y0 - 0.07 - hash(a, i) * 0.02, y0, 0.018, [0xb03a34, 0xd8a848, 0x3a5a80][Math.floor(hash(a, 3) * 3)], 0.7, 1);
}

/** Miệng lò: nửa rộng, đáy, đỉnh, sâu (m). Hộp va chạm lò đặc nên phần khoét chỉ là hình. */
const FIREBOX = { half: 0.62, y0: 0.15, y1: 1.04, depth: 0.5, back: 0.44 };

/**
 * Lò sưởi đá giữa nhà, hai mặt: vòm đá xây quanh miệng lò, lòng lò khoét sâu ám khói, vỉ sắt, củi cháy dở trên lớp than hồng,
 * lửa cháy ({@link Fire}); hốc củi bên cạnh, kệ gỗ, vệt khói bám trên miệng lò. Lòng lò là lưới thường để đạn bay vào thì để
 * vết trên vách trong, không lơ lửng trước ngọn lửa.
 */
function hearth(k: Mold, h: Hall, name: 'A' | 'B', H: Hearths) {
  const b = hearthBox(h), cx = (h.x0 + h.x1) / 2, B = FIREBOX, stone: Layer = 'stoneIn', warm = 0xf0e4d6, sh = (y: number) => lerp(0.78, 1, step(0, 0.6, y)) * lerp(1, 0.78, step(h.h - 0.7, h.h, y));
  for (const f of ['e', 'w'] as Face[]) new Wall(k, f, f === 'e' ? b.maxX : b.minX).course(stone, b.minZ, b.maxZ, 0, b.maxY, warm, sh, [0.6, 2.4]);
  for (const f of ['n', 's'] as Face[]) {
    const z = f === 'n' ? b.minZ : b.maxZ, w = new Wall(k, f, z), nz = NORMAL[f][2], side = f === 'n' ? -1 : 1, wood = { a0: cx + side * 1.62 - 0.5, a1: cx + side * 1.62 + 0.5, y0: 0.15, y1: 0.98 }, box = { a0: cx - B.half, a1: cx + B.half, y0: B.y0, y1: B.y1 }, id = cx + z * 7;
    for (const q of wallPieces(b.minX, b.maxX, b.maxY, [box, wood])) {
      // Vệt khói bám: tường ngay trên miệng lò sẫm đen rồi nhạt dần
      const over = q.y0 > 1 && Math.abs((q.a0 + q.a1) / 2 - cx) < 0.3, soot = (y: number) => sh(y) * (over ? lerp(0.3, 1, step(B.y1, 2.1, y)) : 1);
      w.course(stone, q.a0, q.a1, q.y0, q.y1, warm, soot, over ? [1.25, 1.5, 1.8, 2.2] : [0.6, 2.4]);
    }
    // Lòng lò: vách thót vào trong, gạch ám khói
    const D = B.depth, bk = B.back, sootK = [0.42, 0.42, 0.13, 0.07], P = w.at, A0 = box.a0, A1 = box.a1, Y0 = B.y0, Y1 = B.y1, back: V3 = NORMAL[f];
    const wall = (p: V3[], want: V3, lx: number, ly: number, kk: number[]) => w.pane(stone, p, want, [[0, 0], [lx * 1.6, 0], [lx * 1.6, ly * 1.6], [0, ly * 1.6]], 0xe8d4c0, kk);
    wall([P(cx - bk, Y0, -D), P(cx + bk, Y0, -D), P(cx + bk, Y1 + 0.25, -D * 0.72), P(cx - bk, Y1 + 0.25, -D * 0.72)], back, bk * 2, 1.1, [0.34, 0.34, 0.05, 0.05]);
    wall([P(A0, Y0), P(cx - bk, Y0, -D), P(cx - bk, Y1 + 0.25, -D * 0.72), P(A0, Y1)], [w.R[0] * w.sg, 0, w.R[2] * w.sg], D, 1, [sootK[0], 0.3, 0.05, 0.14]);
    wall([P(A1, Y0), P(cx + bk, Y0, -D), P(cx + bk, Y1 + 0.25, -D * 0.72), P(A1, Y1)], [-w.R[0] * w.sg, 0, -w.R[2] * w.sg], D, 1, [sootK[0], 0.3, 0.05, 0.14]);
    wall([P(A0, Y0), P(A1, Y0), P(cx + bk, Y0, -D), P(cx - bk, Y0, -D)], [0, 1, 0], 1.2, D, [0.6, 0.6, 0.22, 0.22]);
    w.flat('plain', A0, A1, Y1, Y1 + 0.02, -0.3, 0x050403); w.pane(stone, [P(A0, Y1), P(A1, Y1), P(A1, Y1 + 0.06, -D * 0.7), P(A0, Y1 + 0.06, -D * 0.7)], [0, -1, 0], [[0, 0], [1, 0], [1, 0.3], [0, 0.3]], 0xc8b8a8, [0.12, 0.12, 0.02, 0.02]);
    // Đá xây quanh miệng lò: hai trụ, vòm lanh tô chữ V
    for (const e of [-1, 1]) for (let y = 0.02, i = 0; y < 1.0; i++) { const hh = 0.2 + hash(id, i, e) * 0.08; w.brick('granite', cx + e * (B.half + 0.125), y + hh / 2, i % 2 ? 0.3 : 0.24, hh - 0.018, 0.055, [0xb4aa9e, 0xc4b8a8, 0xa49c94][(i + (e > 0 ? 1 : 0)) % 3], id); y += hh; }
    for (let i = -3; i <= 3; i++) w.brick('granite', cx + i * 0.225, Y1 + 0.135 - Math.abs(i) * 0.006, 0.215, i ? 0.25 : 0.32, i ? 0.055 : 0.068, i % 2 ? 0x9c948a : 0x877f76, id);
    w.bar('granite', cx - 0.98, cx + 0.98, 0.02, Y0, 0, 0.07, 0xb0a698); w.bar('granite', A0, A1, 0.02, Y0 + 0.004, -0.06, 0.05, 0x8c8278);
    // Kệ gỗ dày, hai con sơn
    w.bar('planksIn', cx - 1.5, cx + 1.5, 1.44, 1.56, 0, 0.078, 0xb08a66); for (const e of [-1, 1]) w.bar('planksIn', cx + e * 1.2 - 0.06, cx + e * 1.2 + 0.06, 1.26, 1.44, 0, 0.062, 0x9a7856);
    // Hốc củi: củi chẻ xếp đầy, đầu củi so le
    w.reveal(stone, wood.a0, wood.a1, wood.y0, wood.y1, 0.4, warm, 0.6, 0.16, 1.4); w.flat('plain', wood.a0, wood.a1, wood.y0, wood.y1, -0.4, 0x0e0a08);
    for (let r = 0, y = wood.y0 + 0.065; y < wood.y1 - 0.05; r++, y += 0.108) for (let a = wood.a0 + 0.07 + (r % 2) * 0.06; a < wood.a1 - 0.05; a += 0.122) firewood(k, w, a + (hash(a, r, id) - 0.5) * 0.02, y, 0.058 + hash(a, r) * 0.012, -0.35, -0.015 - hash(r, a, id) * 0.07, id + r);
    w.bar('granite', wood.a0 - 0.05, wood.a1 + 0.05, wood.y1 - 0.005, wood.y1 + 0.13, -0.05, 0.05, 0xa89e92); w.bar('granite', wood.a0 - 0.05, wood.a1 + 0.05, 0.02, wood.y0 + 0.005, -0.05, 0.05, 0xb0a698);
    cloth(w, cx - side * 1.72, 1.86, 2.68, 1.3, (side + 1) / 2 + (name === 'A' ? 0 : 2)); cloth(w, cx + side * 1.72, 1.86, 2.68, 1.3, (side + 1) / 2 + (name === 'A' ? 1 : 3));
    // Vỉ sắt: thanh ngang trước, chân chống hai bên, chấn song dọc
    const G = 0.235, iron = (p: V3, q: V3, r: number) => k.log('plain', p, q, r, 5, 0x1c1917, 0x1c1917);
    for (let i = -4; i <= 4; i++) iron(P(cx + i * 0.098, G, -0.42), P(cx + i * 0.098, G, -0.1), 0.009);
    for (const o of [-0.4, -0.12]) iron(P(cx - 0.42, G, o), P(cx + 0.42, G, o), 0.011);
    for (const e of [-1, 1]) { iron(P(cx + e * 0.4, Y0, -0.1), P(cx + e * 0.4, 0.46, -0.1), 0.013); const c = P(cx + e * 0.4, 0.45, -0.1); k.lathe('plain', c[0], c[1], c[2], [[0.004, 0], [0.026, 0.015], [0.026, 0.035], [0.004, 0.052]], 8, 0x2a2522); iron(P(cx + e * 0.4, G, -0.42), P(cx + e * 0.4, G, -0.1), 0.013); }
    coals(P, cx, G, id, H);
    const c = P(cx, G + 0.03, -0.25);
    H.fires.push({ kind: 'hearth', x: c[0], y: c[1], z: c[2], w: 0.92, h: 0.76, d: 0.3, k: 0.86, yaw: nz > 0 ? 0 : Math.PI, seed: Math.abs(id) * 0.173 });
    H.glowing.push({ x: c[0], y: 0.5, z: c[2], k: 2.3, yaw: nz > 0 ? 0 : Math.PI, seed: Math.abs(id) * 0.173 });
    H.plumes.push({ x: c[0], y: 0.85, z: c[2] - nz * 0.05, size: 0.2, rise: 0.55, n: 5, alpha: 0.12, hex: 0x3a3634, wind: [0, -nz * 0.1] });
  }
}
/** Tiết diện củi chẻ tư (góc, bán kính): một góc nhọn, hai mặt chẻ phẳng, lưng cong còn vỏ. */
const WEDGE = [[0, 1.12], [1.5, 0.8], [2.55, 1.06], [3.6, 1.06], [4.75, 0.8]];
/** Khúc củi: để tròn hoặc chẻ tư, đầu củi có vân. */
function firewood(k: Mold, w: Wall, a: number, y: number, r: number, o0: number, o1: number, seed: number) {
  const split = hash(a, y, seed) < 0.62, n = split ? 5 : 8, t0 = hash(y, a, seed) * 6.28, t = ATLAS.ring, v = 0.72 + hash(a, y, 3) * 0.36, C = (i: number): [number, number] => { const q = t0 + (split ? WEDGE[i][0] : (i / n) * Math.PI * 2), e = split ? WEDGE[i][1] : 1; return [Math.cos(q) * r * e, Math.sin(q) * r * e]; }, u = (t[0] + t[2]) / 2, q = (t[1] + t[3]) / 2, s = (t[2] - t[0]) / 2 / (r * 1.2), S = (t[3] - t[1]) / 2 / (r * 1.2);
  for (let i = 0; i < n; i++) {
    const [c, d] = C(i), [e, f] = C((i + 1) % n), A = w.at(a + w.sg * c, y + d, o1), B = w.at(a + w.sg * e, y + f, o1);
    k.tri('atlas', w.at(a, y, o1 + 0.004), A, B, [u, q], [u + c * s, q + d * S], [u + e * s, q + f * S], 0xffffff, [v, v * 0.92, v * 0.92]);
    k.quad('moss', w.at(a + w.sg * c, y + d, o0), w.at(a + w.sg * e, y + f, o0), B, A, [[i * 0.06, 0], [i * 0.06 + 0.06, 0], [i * 0.06 + 0.06, 0.34], [i * 0.06, 0.34]], 0xd8c0a4, [0.2, 0.2, v * 0.8, v * 0.8]);
  }
}
/** Lớp than hồng và các khúc củi cháy dở trên vỉ. */
function coals(P: (a: number, y: number, o?: number) => V3, cx: number, G: number, id: number, H: Hearths) {
  const c: Coals = { p: [], n: [], uv: [], heat: [], seed: Math.abs(id) * 0.37 % 1 }, put = (p: V3, n: V3, u: number, v: number, h: number) => { c.p.push(...p); c.n.push(...n); c.uv.push(u, v); c.heat.push(h); };
  // Đống than: gò lổn nhổn, giữa rực, rìa phủ tro
  const I = 22, J = 11, y = (i: number, j: number) => { const a = i / I, b = j / J, dome = Math.sin(a * Math.PI) ** 0.6 * Math.sin(b * Math.PI) ** 0.6; return 0.158 + dome * (0.045 + 0.055 * hash(i, j, id)); }, V = (i: number, j: number) => P(cx - 0.5 + i / I, y(i, j), -0.46 + (j / J) * 0.44), ht = (i: number, j: number) => Math.max(0.05, (Math.sin((i / I) * Math.PI) * Math.sin((j / J) * Math.PI)) ** 0.7 * (0.75 + 0.45 * hash(i, j, 3)));
  for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) { const dx = y(Math.max(0, a - 1), b) - y(Math.min(I, a + 1), b), l = Math.hypot(dx * 11, 1); put(V(a, b), [dx * 11 / l, 1 / l, 0], a / I * 1.1, b / J * 0.5, ht(a, b)); }
  // Củi: bốn khúc gác chéo, giữa cháy đỏ, đầu còn đen
  const L: [number, number, number, number, number, number, number][] = [[-0.38, 0.30, -0.37, 0.36, 0.33, -0.33, 0.062], [-0.33, 0.29, -0.17, 0.40, 0.315, -0.22, 0.056], [-0.27, 0.40, -0.24, 0.30, 0.41, -0.35, 0.05], [0.05, 0.36, -0.12, -0.36, 0.45, -0.31, 0.043]];
  L.forEach(([a0, y0, o0, a1, y1, o1, r], q) => {
    const A = P(cx + a0, y0 + G - 0.235, o0), B = P(cx + a1, y1 + G - 0.235, o1), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], len = Math.hypot(...d), D = d.map((v) => v / len), U: V3 = [-D[2], 0, D[0]], ul = Math.hypot(...U), u = U.map((v) => v / ul), v = [D[1] * u[2] - D[2] * u[1], D[2] * u[0] - D[0] * u[2], D[0] * u[1] - D[1] * u[0]], N = 10, M = 9;
    const at = (i: number, j: number): [V3, V3] => { const t = i / M, g = (j / N) * Math.PI * 2, R = r * (0.86 + 0.3 * hash(i, j % N, q + id)) * (i === 0 || i === M ? 0.9 : 1), n: V3 = [u[0] * Math.cos(g) + v[0] * Math.sin(g), u[1] * Math.cos(g) + v[1] * Math.sin(g), u[2] * Math.cos(g) + v[2] * Math.sin(g)]; return [[A[0] + d[0] * t + n[0] * R, A[1] + d[1] * t + n[1] * R, A[2] + d[2] * t + n[2] * R], n]; };
    const heat = (i: number, n: V3) => Math.max(0.04, (Math.sin((i / M) * Math.PI) ** 0.9) * (0.62 - 0.36 * n[1]) + 0.05);
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) { const [p, n] = at(a, b); put(p, n, (a / M) * len * 1.6 + q * 0.3, (b / N) * 0.42 + q * 0.4, heat(a, n)); }
    for (const [i, C, s] of [[0, A, -1], [M, B, 1]] as [number, V3, number][]) for (let j = 0; j < N; j++) for (const p of [C, at(i, j)[0], at(i, j + 1)[0]]) put(p, [D[0] * s, D[1] * s, D[2] * s], p[0] * 3, p[1] * 3, 0.12);
  });
  H.coals.push(c);
}
export { HALLS };
