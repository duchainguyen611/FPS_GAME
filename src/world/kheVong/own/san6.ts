import { hash, type V3 } from '../../saPa/kit';
import { markUV } from '../atlas';
import type { Forge } from '../forge';
import { LINK, type Piece } from '../layout';
import { HEWN, MARK, WOOD } from '../parts';
import { brazier } from '../relics';
import type { Yard } from '../yard';
import { gloom, inward, limb, rock, rubble, sides, stain, stand, TAU, tuft, voussoirs } from './khe1';
import type { Own } from './types';

/**
 * Sân 6 Hầm Mộ Đá: mộ cự thạch ghép bằng đá tảng, nắp đá nứt đôi xô lệch, rễ si ôm quanh; bệ bia nứt; tường đá tảng xếp khan;
 * cổng hai trụ đá chồng đội xà đá gãy. Đá xám lục mòn cạnh, rêu ở mặt ngửa và chân.
 */
const STONE = 0xa9b1a3, PALE = 0xbcc2b1, DEEP = 0x8f988c, ROOT = 0x9c9a86, GHOST = 0x46d8c8;
const A = LINK.half + 0.02, FERN = [0x6f8a3e, 0x5c7a38, 0x88994a];

/** Tấm bia đầu cung có chữ khắc mờ và vết nứt, đứng trên mặt +z; `tilt`: nghiêng. */
function slab(f: Forge, x: number, y: number, w: number, h: number, d: number, seed: number, hex: number, tilt = 0) {
  f.at(x, y, 0, 0, () => {
    const N = 10, sh = h - w * 0.36, P: [number, number][] = [[w / 2, 0], [w / 2, sh]]; for (let i = 1; i < N; i++) { const a = (i / N) * Math.PI; P.push([(Math.cos(a) * w) / 2, sh + Math.sin(a) * w * 0.36]); } P.push([-w / 2, sh], [-w / 2, 0]);
    const chip = P.map((q, i): [number, number] => [q[0] * (1 - hash(i, seed) * 0.05), q[1] - (q[1] > 0 ? hash(i, seed, 1) * 0.03 : 0)]), c: [number, number] = [0, sh * 0.6], I = chip.map((q): [number, number] => { const dx = c[0] - q[0], dy = q[1] > 0 ? c[1] - q[1] : 0, l = Math.hypot(dx, dy) || 1; return [q[0] + (dx / l) * 0.05, q[1] + (dy / l) * 0.05]; });
    for (let i = 0; i < chip.length; i++) { const j = (i + 1) % chip.length, a = chip[i], b = chip[j], u = I[i], v = I[j], K = (y: number) => 0.62 + 0.42 * Math.min(1, y / 0.8); f.tri(HEWN, [c[0], c[1], d], [u[0], u[1], d], [v[0], v[1], d], c, u, v, hex, [1.02, K(u[1]), K(v[1])]); f.quad(HEWN, [a[0], a[1], d - 0.05], [b[0], b[1], d - 0.05], [v[0], v[1], d], [u[0], u[1], d], [a, b, v, u], hex, [1.1, 1.1, 1.18, 1.18]); f.quad(HEWN, [a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], d - 0.05], [a[0], a[1], d - 0.05], [[a[1] + a[0], 0], [b[1] + b[0], 0], [b[1] + b[0], d], [a[1] + a[0], d]], hex, [0.5, 0.5, 0.85, 0.85]); }
    // Cột chữ khắc: nét chìm sẫm, so le, có chỗ mòn mất
    const cols = Math.max(3, Math.round(w / 0.15)), cut = (x0: number, y0: number, x1: number, y1: number) => f.quad(HEWN, [x0, y0, d + 0.003], [x1, y0, d + 0.003], [x1, y1, d + 0.003], [x0, y1, d + 0.003], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0x565f54);
    for (let q = 0; q < cols; q++) for (let r = 0; r < Math.floor((sh - 0.4) / 0.105); r++) { const e = hash(q, r, seed); if (e < 0.2) continue; const X = -w * 0.37 + (q + 0.5) * ((w * 0.74) / cols), Y = 0.26 + r * 0.105, u = 0.03 + e * 0.008; cut(X - u, Y + 0.02, X + u, Y + 0.029); if (e > 0.4) cut(X - u * 0.8, Y - 0.006, X + u * 0.8, Y + 0.003); if (e < 0.75) cut(X - u, Y - 0.034, X + u, Y - 0.025); const v = X + (hash(q, r, seed + 1) - 0.5) * 0.04; cut(v - 0.0045, Y - 0.036, v + 0.0045, Y + 0.034); }
    f.sheet(MARK, [0, sh + 0.02, d + 0.006], [w * 0.2, 0, 0], [0, w * 0.2, 0], markUV('crest'), 0xffffff, 0.85); stain(f, 'crack', w * 0.12, sh * 0.62, d + 0.008, w * 1.1, h * 0.95, 1); stain(f, 'moss', 0, 0.2, d + 0.009, w * 1.1, 0.5, 0.95); stain(f, 'water', -w * 0.2, sh * 0.8, d + 0.007, w * 0.5, 0.7, 0.8);
  }, 0, tilt);
}
/** Rễ si bò từ nắp mộ xuống một mặt đứng (khung `sides`: mặt là z = 0), toè ra ở chân; không thò quá 9 cm. */
function roots(f: Forge, h: number, H: number, top: number, n: number, seed: number) {
  const keep = (x: number) => Math.max(-h + 0.05, Math.min(h - 0.05, x));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5 + (hash(i, seed) - 0.5) * 0.9) / n - 0.5) * h * 2, y1 = 0.02 + hash(i, seed, 1) ** 2 * 0.7, r = 0.026 + hash(i, seed, 2) * 0.034, drift = (hash(i, seed, 3) - 0.5) * 0.9, pts: V3[] = [[keep(x * 0.8), H - 0.02, -0.5], [keep(x * 0.9), H - 0.06, -0.04], [keep(x * 0.95), top + 0.16, 0.075], [keep(x), top - 0.14, 0.02]], N = 6;
    for (let q = 1; q <= N; q++) { const t = q / N; pts.push([keep(x + drift * t * t + (hash(i, q, seed) - 0.5) * 0.17), top - 0.14 - (top - 0.14 - y1) * t, 0.012 + hash(q, i, seed + 1) * 0.02 - 0.02 * t]); } limb(f, WOOD, pts, r, r * 0.3, 5, ROOT, { seed: seed + i, knot: 0.16, ao: [1.05, 0.5], tip: 0x5d6a44 });
    for (let k = 0; k < (r > 0.036 ? 3 : 1); k++) { const b = pts[4 + k * 2], m = (k + i) % 2 ? 1 : -1, e = 0.1 + hash(i, k, seed + 5) * 0.2, d = 0.3 + hash(i, k, seed + 6) * 0.35; limb(f, WOOD, [b, [keep(b[0] + m * e * 0.35), b[1] - d * 0.3, 0.014], [keep(b[0] + m * e * 0.95), b[1] - d * 0.55, 0.006], [keep(b[0] + m * e * 0.85), Math.max(0.02, b[1] - d), -0.004]], r * 0.55, 0.008, 4, ROOT, { seed: i + k * 5, knot: 0.12, ao: [0.95, 0.55], tip: 0x5d6a44 }); }
  }
}

/** Mộ cự thạch: bệ hai cấp, vách là những phiến đá dựng, mặt trước hõm khắc huy hiệu Mắt Khe; nắp đá dày. `kind` 0: nắp nứt đôi, rễ si; 1: nắp xếp tầng có bia. */
function tomb(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 5 + p.y * 3), kind = (p.x < yd.W / 2) === (p.y < yd.D / 2) ? 0 : 1;
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    const T = 1.98; gloom(f, X, Z, H - 0.15);
    // Bệ: bốn tảng dài ghép góc
    for (const [a, b, c, d, q] of [[-X - 0.06, Z - 0.52, X * 0.18, Z + 0.06, 0], [X * 0.18 + 0.02, Z - 0.5, X + 0.06, Z + 0.05, 1], [-X - 0.05, -Z - 0.06, -X * 0.12, -Z + 0.52, 2], [-X * 0.12 + 0.02, -Z - 0.05, X + 0.06, -Z + 0.5, 3], [-X - 0.05, -Z + 0.54, -X + 0.5, Z - 0.54, 4], [X - 0.5, -Z + 0.52, X + 0.05, Z - 0.52, 5]]) rock(f, HEWN, a, 0, b, c, 0.36 + hash(sd, q) * 0.05, d, { seed: sd + q, hex: DEEP, r: 0.07, amp: 0.05, ao: 0.42, moss: 0.95, cell: 0.42 });
    f.box(HEWN, -X + 0.26, 0.2, -Z + 0.26, X - 0.26, T, Z - 0.26, 0x4c534b, { skip: 'tb', ao: 0.5 });
    // Vách: phiến đá dựng bề rộng không đều, khe tối giữa các phiến
    sides(f, s, X, Z, (h, i) => {
      const n = i % 2 ? 3 : 4, cut = Array.from({ length: n + 1 }, (_, q) => -h + (h * 2 * q) / n + (q > 0 && q < n ? (hash(q, i, sd) - 0.5) * 0.24 : 0)), front = i === 0;
      for (let q = 0; q < n; q++) { const lo = cut[q] + (q ? 0.018 : i % 2 ? 0.3 : 0.0), hi = cut[q + 1] - (q < n - 1 ? 0.018 : i % 2 ? 0.3 : 0.0), mid = front && (q === 1 || q === 2); rock(f, HEWN, lo, 0.35, -0.3, hi, T + 0.02 - hash(q, i, sd + 1) * 0.03, mid ? -0.13 : -0.005 - hash(q, i, sd + 2) * 0.03, { seed: sd * 3 + i * 9 + q, hex: q % 2 ? STONE : PALE, r: 0.07, amp: 0.055, ao: 0.6, moss: 0.7, foot: 0, cell: 0.4, skip: 'bnt' }); }
      if (front) { voussoirs(f, HEWN, 0, 1.17, 0.56, 0.72, -0.16, -0.045, 0, TAU, 18, sd, STONE); f.drum(HEWN, [0, 1.17, -0.2], [0, 1.17, -0.105], 0.58, 28, DEEP); f.sheet(MARK, [0, 1.17, -0.1], [0.55, 0, 0], [0, 0.55, 0], markUV('crest'), 0xffffff, 1); f.box('glow', -0.012, 0.42, -0.128, 0.012, 0.62, -0.115, GHOST, { skip: 'nb' }); stain(f, 'moss', 0, 0.62, -0.11, 1.9, 0.7, 0.9); }
      else if (i === 2) stain(f, 'claw', h * 0.3, 1.2, 0.004, 1.3, 1.0, 0.75);
      stain(f, 'water', h * 0.52, T - 0.42, 0.004, 0.9, 0.85, 0.8); if (hash(sd, i) > 0.35) stain(f, 'crack', -h * 0.55, 1.15, 0.005, 1.1, 1.4, 0.9);
      if (front) for (const m of kind ? [1] : [-1, 1]) f.at(m * (h - 0.32), 0, 0, 0, () => roots(f, 0.32, H, T, 2, sd + m)); else roots(f, h, H, T, kind ? 2 : i % 2 ? 4 : 5, sd + i * 5);
    });
    if (kind === 0) {   // nắp nứt làm đôi: nửa sau kê ngay, nửa trước xô lệch, chếch xuống
      rock(f, HEWN, -X - 0.05, T - 0.02, -Z - 0.05, X * 0.16, H - 0.06, Z + 0.05, { seed: sd + 40, hex: PALE, r: 0.13, amp: 0.09, moss: 1, foot: 0, cell: 0.42, skip: '' });
      f.at(X * 0.6, T + 0.01, 0, 0.045, () => rock(f, HEWN, -X * 0.4, -0.02, -Z - 0.03, X * 0.43, H - T - 0.08, Z + 0.03, { seed: sd + 41, hex: STONE, r: 0.13, amp: 0.09, moss: 0.95, foot: -2, cell: 0.42, skip: '' }), 0, -0.035);
      // Gốc si trên nắp: ụ rễ xoắn, vài chồi thấp
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + sd, r = 0.55 + hash(i, sd, 7) * 0.45; limb(f, WOOD, [[-0.45, H + 0.24, -0.25], [-0.45 + Math.sin(a) * r * 0.4, H + 0.16, -0.25 + Math.cos(a) * r * 0.35], [-0.45 + Math.sin(a) * r, H - 0.05, -0.25 + Math.cos(a) * r * 0.8], [-0.45 + Math.sin(a) * r * 1.35, H - 0.13, -0.25 + Math.cos(a) * r]], 0.11, 0.03, 5, ROOT, { seed: sd + i, knot: 0.15 }); }
      limb(f, WOOD, [[-0.45, H, -0.25], [-0.5, H + 0.34, -0.22], [-0.38, H + 0.62, -0.3]], 0.17, 0.08, 7, ROOT, { seed: sd, knot: 0.15 }); for (let i = 0; i < 4; i++) tuft(f, -0.42 + (hash(i, sd) - 0.5) * 0.5, H + 0.45 + hash(i, sd, 1) * 0.2, -0.27 + (hash(i, sd, 2) - 0.5) * 0.4, 0.42, 9, sd + i, FERN, 0.9, 0.05);
    } else {   // nắp xếp tầng: hai phiến, bia thấp gãy ngọn, hai chóp đá
      rock(f, HEWN, -X - 0.06, T - 0.02, -Z - 0.06, X + 0.06, T + 0.27, Z + 0.06, { seed: sd + 42, hex: PALE, r: 0.1, amp: 0.06, moss: 0.95, foot: 0, cell: 0.46, skip: '' }); rock(f, HEWN, -X + 0.42, T + 0.24, -Z + 0.36, X - 0.42, H + 0.02, Z - 0.36, { seed: sd + 43, hex: STONE, r: 0.12, amp: 0.08, moss: 1, foot: 0, cell: 0.46 });
      for (const m of [-1, 1]) f.lathe(HEWN, m * (X - 0.26), T + 0.24, Z - 0.26, [[0.17, 0], [0.19, 0.06], [0.11, 0.13], [0.15, 0.22], [0.12, 0.34], [0, 0.45]], 8, PALE); f.at(0, 0, -0.1, 0, () => slab(f, 0, H - 0.02, 0.86, 0.5, 0.16, sd, PALE, 0.06));
    }
    for (let i = 0; i < 7; i++) { const a = hash(i, sd, 11) * 6.28; tuft(s, Math.sin(a) * (X + 0.02), kind ? 0.38 : 0.36, Math.cos(a) * (Z + 0.02) * 0.98, 0.2, 5, sd + i, FERN); }
  });
}
/** Bệ bia: nền đá tảng hai hàng, hai mặt dài hõm đặt ba tấm bia chữ khắc đã nứt; mặt trên vỡ, cỏ mọc. */
function steles(yd: Yard, p: Piece) {
  const sd = Math.round(p.x * 5 + p.y);
  stand(yd, p, inward(yd, p), (f, s, X, Z, H) => {
    gloom(f, X, Z, H); f.box(HEWN, -X + 0.4, 0, -Z + 0.4, X - 0.4, H - 0.2, Z - 0.4, 0x454b44, { skip: 'tb', ao: 0.5 });
    for (const m of [-1, 1]) for (let r = 0; r < 2; r++) for (let q = 0; q < 2; q++) { const z0 = q ? 0.02 : -Z, z1 = q ? Z : -0.02, y0 = r * 0.86, off = r ? 0.18 : -0.12; rock(f, HEWN, m > 0 ? X - 0.62 : -X, y0, z0 + (q ? off : 0), m > 0 ? X : -X + 0.62, y0 + 0.85, z1 + (q ? 0 : off), { seed: sd + m * 7 + r * 3 + q, hex: r ? PALE : STONE, r: 0.1, amp: 0.07, ao: 0.45, moss: 0.85, foot: 0, cell: 0.42, skip: r ? '' : 'b' }); }
    for (const q of [0, Math.PI]) f.at(0, 0, 0, q, () => {
      const w = X - 0.62; rock(f, HEWN, -w, 0, Z - 0.5, w, 0.42, Z + 0.03, { seed: sd + 20 + q, hex: DEEP, r: 0.08, amp: 0.05, ao: 0.42, moss: 0.95, cell: 0.42, skip: 'bn' }); f.quad(HEWN, [-w, 0.3, Z - 0.3], [w, 0.3, Z - 0.3], [w, H - 0.2, Z - 0.3], [-w, H - 0.2, Z - 0.3], [[-w, 0], [w, 0], [w, 1.6], [-w, 1.6]], 0x5d655b, [0.4, 0.4, 0.75, 0.75]);
      f.at(0, 0, Z - 0.3, 0, () => { slab(f, 0, 0.4, 1.12, 1.36, 0.27, sd + q, PALE, 0.012); slab(f, -1.13, 0.4, 0.86, 1.2, 0.24, sd + 3 + q, STONE, 0.05); slab(f, 1.14, 0.4, 0.84, q ? 0.78 : 1.24, 0.25, sd + 5 + q, 0xa0a798, -0.03); });
    });
    for (const [a, b, q] of [[-X - 0.05, -0.85, 0], [-0.83, 0.98, 1], [1.0, X + 0.05, 2]]) rock(f, HEWN, a, H - 0.29, -Z - 0.05, b, H + 0.03 - hash(q, sd) * 0.05, Z + 0.05, { seed: sd + 30 + q, hex: PALE, r: 0.09, amp: 0.07, moss: 1, foot: 0, cell: 0.46, skip: '' });
    for (let i = 0; i < 6; i++) tuft(f, (hash(i, sd, 4) - 0.5) * X * 1.7, H - 0.04, (hash(i, sd, 5) - 0.5) * Z * 1.5, 0.24, 7, sd + i, FERN);
    void s;
  });
}

export const own: Own = {
  cover: (yd, p) => { if (p.name === 'grave') { tomb(yd, p); return true; } if (p.name === 'block') { steles(yd, p); return true; } return false; },
  // Tường đá tảng xếp khan, đá mũ thô to nhỏ khác nhau, chỗ lở để lộ khe, dương xỉ mọc từ khe
  wall: (f, s, L, H, T, q) => {
    const cap = H > 1.6 ? 0.34 : 0.26; rubble(f, HEWN, 0, L, 0, H - cap, { rows: H > 1.6 ? 5 : 3, size: H > 1.6 ? 0.74 : 0.66, seed: q, hex: STONE, moss: 0.9, tones: [0xa9b1a3, 0x949c90, 0xbcc2b1, 0xa2a290] });
    let x = 0, i = 0; while (x < L - 0.05) { let e = x + 0.9 + hash(i, q, 2) * 0.9; if (L - e < 0.6) e = L; rock(f, HEWN, x + 0.008, H - cap - 0.02, -T - 0.06, e - 0.008, H + (hash(i, q, 3) - 0.5) * 0.08, 0.05 + hash(i, q, 4) * 0.02, { seed: q + i, hex: i % 3 ? PALE : STONE, r: 0.08, amp: 0.06, moss: 0.95, foot: 0, cell: 0.6, skip: 'b' }); x = e; i++; }
    for (let j = 0; j < L / 1.7; j++) { const X = hash(j, q, 5) * L, k = hash(j, q, 6); tuft(k < 0.5 ? f : s, X, k < 0.5 ? H - 0.02 : 0.02 + k * (H - cap) * 0.8, k < 0.5 ? -0.12 : 0.0, 0.2 + k * 0.12, 6, q + j, FERN); } for (let j = 0; j < L / 5; j++) stain(f, 'water', (j + 0.2 + hash(j, q, 7) * 0.6) * 5, H - cap - 0.32, 0.016, 1.2, 0.7, 0.8);
  },
  // Hai trụ đá chồng, xà đá gãy có rễ si vắt qua, chậu lửa ngọc lam
  gate: (f) => {
    for (const m of [-1, 1]) {
      const c = m * (A + 0.36), y = [0, 0.95, 2.1, 3.2, 4.22]; for (let i = 0; i < 4; i++) { const w = 0.34 + hash(i, m + 5) * 0.04, o = (hash(i, m + 5, 1) - 0.5) * 0.05; rock(f, HEWN, Math.max(m > 0 ? A : -99, c + o - w), y[i] + 0.004, -0.42 + o, Math.min(m > 0 ? 99 : -A, c + o + w), y[i + 1] - 0.004, 0.38 + o * 0.3, { seed: i * 5 + m + 60, hex: [STONE, PALE, DEEP, STONE][i], r: 0.1, amp: 0.06, ao: 0.45, moss: 0.85, foot: 0, cell: 0.42, skip: i ? '' : 'b' }); }
      rock(f, HEWN, m * (A + 1.55) - 0.55, 1.9, -0.7, m * (A + 1.55) + 0.55, 5.4, 0.1, { seed: m + 71, hex: DEEP, r: 0.22, amp: 0.1, moss: 0.95, foot: 0, cell: 0.6 });   // phiến đá dựng sau tường, giữ xà
      f.lathe(HEWN, m * (A + 0.36), 5.92, -0.02, [[0.42, 0], [0.46, 0.1], [0.24, 0.24], [0.22, 0.5], [0.36, 0.62]], 9, STONE); brazier(f, m * (A + 0.36), 6.62, -0.02, 0.34, m + 3, [0x1f9a9a, 0x46d8c8, 0xd0fff4]);
      for (let i = 0; i < 4; i++) { const x = m * (A - 0.1 + i * 0.22), b = 2.4 - i * 0.35; limb(f, WOOD, [[m * (1.6 + i * 0.7), 5.98, 0.1], [x - m * 0.4, 5.75, 0.36], [x + m * 0.12, 4.6, 0.4], [m * (A + 0.16 + i * 0.14), 3.5, 0.41], [m * (A + 0.1 + i * 0.16), b, 0.38]], 0.075, 0.018, 5, ROOT, { seed: i + m * 9, knot: 0.15 }); }
    }
    rock(f, HEWN, -A - 0.86, 4.2, -0.44, 0.62, 5.3, 0.37, { seed: 81, hex: STONE, r: 0.13, amp: 0.09, moss: 0.95, foot: 0, cell: 0.5, skip: '' }); f.at(0.66, 4.21, 0, 0, () => rock(f, HEWN, 0.0, 0.02, -0.44, A + 0.2, 1.08, 0.36, { seed: 82, hex: PALE, r: 0.13, amp: 0.09, moss: 0.95, foot: -4, cell: 0.5, skip: '' }), 0, 0.012);
    rock(f, HEWN, -A - 1.1, 5.28, -0.56, -0.9, 5.94, 0.42, { seed: 83, hex: PALE, r: 0.13, amp: 0.09, moss: 1, foot: 0, cell: 0.5, skip: '' }); rock(f, HEWN, -0.86, 5.29, -0.54, A + 1.1, 5.92, 0.4, { seed: 84, hex: STONE, r: 0.13, amp: 0.09, moss: 1, foot: 0, cell: 0.5, skip: '' });
    f.at(0, 5.86, -0.1, 0, () => { slab(f, 0, 0, 1.5, 1.7, 0.3, 90, PALE, 0.02); f.at(0, 0, 0, Math.PI, () => slab(f, 0, 0, 1.5, 1.7, 0.02, 91, STONE, -0.02)); }); for (let i = 0; i < 12; i++) tuft(f, (hash(i, 93) - 0.5) * 8.4, 5.86, (hash(i, 94) - 0.5) * 0.6, 0.32, 8, i + 95, FERN);
  },
};
