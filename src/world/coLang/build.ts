import * as THREE from 'three';
import { LAKE, lakeWaterMaterial } from '../lakeWater';
import { hash, Kit, noise, NORMAL, type Face, type Layer, type V3 } from '../saPa/kit';
import { ALTAR, CAGE, CL, DECK, GRILLES, HALL, HUTS, hutDoor, hutWindows, MOUND, POND, POND_BRIDGE, rimBoxes, ROOFS, roofBoxes, solidBoxes, SOLIDS, TOWER, type Roof, type Skin, type Solid } from './layout';
import { ATLAS, atlas, SIGNS, surface, TILE, type Skin as Tex } from './textures';

/**
 * Hình map Di Tích Cổ (đặc tả Đại Dịch mục 7, 12): khu di tích hoàn toàn hư cấu lúc chiều muộn, không chép công trình có thật (người dùng 2026-12-25).
 * Mọi khối lấy thẳng số đo ở layout.ts (cùng nguồn với hộp va chạm); chi tiết thêm chỉ nhô vài cm hoặc nằm trên 3 m.
 */
const LAYER: Record<Skin, Layer> = { stone: 'granite', moss: 'moss', brick: 'brick', plaster: 'plaster', wood: 'deck', lacquer: 'lacquer', bronze: 'bronze', paving: 'court', planks: 'deck' };
const HEX: Record<Skin, number> = { stone: 0xe6e8e2, moss: 0xe4e4d8, brick: 0xf4e4d8, plaster: 0xe0a860, wood: 0x8a6a4c, lacquer: 0xa03224, bronze: 0x7d7048, paving: 0xf2e6da, planks: 0xe8d4c0 };
const GOLD = 0xd8a440, RED = 0xa03224, DARK = 0x5a1a14;
const O4 = [[0, 0], [0, 0], [0, 0], [0, 0]];
/** Sáng bù (phần của màu ảnh) cho mặt khuất nắng: chiều tối vẫn đọc được dáng người. */
export const FILL = 0.1;
/** Màu nhân của phần sáng bù: ảnh sơn son và vôi vàng vẽ gần trắng, màu nằm ở đỉnh. */
const GLOW_TINT: Partial<Record<Layer, number>> = { lacquer: 0xb04030, plaster: 0xe0a860 };
/** Pha lê xanh của khu di tích (hư cấu). */
const CRYSTAL = 0x7fe6e0;
/** Mức sáng đèn lồng (nhân màu, để bloom bắt được). */
const LAMP = 0xffb45a;

/** Thanh gỗ / đá theo trục, bỏ mặt dưới khi chạm đất. */
const bar = (k: Kit, l: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number, o: Parameters<Kit['box']>[8] = {}) => k.box(l, x0, y0, z0, x1, y1, z1, hex, o);

// ───────────── Mái ─────────────

function roof(k: Kit, r: Roof) {
  const [p, q] = roofBoxes(r), X = r.ridge === 'x', royal = r.tier !== 'plain', cover: Layer = royal ? 'royal' : 'slate';
  const lo = X ? r.x0 : r.z0, hi = X ? r.x1 : r.z1, mid = X ? p.maxZ : p.maxX, half = X ? p.maxZ - p.minZ : p.maxX - p.minX, y0 = r.y, y1 = p.maxY, L = Math.hypot(half, y1 - y0);
  const at = (s: number, t: number, side: number, up = 0): V3 => { const o = mid + side * half * (1 - t), y = y0 + (y1 - y0) * t + up; return X ? [s, y, o] : [o, y, s]; };
  for (const side of [1, -1]) {
    const flip = X ? side > 0 : side < 0;
    const quad = (l: Layer, a: V3, b: V3, c: V3, d: V3, uv: number[][], hex: number) => (flip ? k.quad(l, a, b, c, d, uv, hex) : k.quad(l, b, a, d, c, [uv[1], uv[0], uv[3], uv[2]], hex));
    quad(cover, at(lo, 0, side), at(hi, 0, side), at(hi, 1, side), at(lo, 1, side), [[lo, 0], [hi, 0], [hi, L], [lo, L]], 0xffffff);
    // Diềm ngói: hàng đầu ngói tròn dọc mép mái
    const n = Math.round((hi - lo) / 0.21);
    for (let i = 0; i < n; i++) { const s = lo + ((i + 0.5) * (hi - lo)) / n, a = at(s, 0, side, 0.03), b = at(s, 0.05, side, 0.03); k.log('plain', a, b, 0.062, 6, royal ? 0x2f5660 : 0x4c5244, royal ? 0x5f97a0 : 0x686c58); }
  }
  for (const e of [lo, hi]) {   // đầu hồi: ván sơn son, viền vàng
    const a = at(e, 0, 1), c = at(e, 0, -1), top = at(e, 1, 1), w = (v: V3) => [X ? v[2] : v[0], v[1]], out = X ? e === hi : e === lo;
    if (out) k.tri('lacquer', a, c, top, w(a), w(c), w(top), RED); else k.tri('lacquer', c, a, top, w(c), w(a), w(top), RED);
  }
  k.quad('lacquer', [p.minX, y0, p.minZ], [q.maxX, y0, p.minZ], [q.maxX, y0, q.maxZ], [p.minX, y0, q.maxZ], [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]], 0xb86a4c, [0.9, 0.9, 0.9, 0.9]);
  // Rui dưới mái
  for (let s = lo + 0.4; s < hi; s += 0.62) { if (X) bar(k, 'lacquer', s - 0.045, y0 - 0.07, r.z0 + 0.08, s + 0.045, y0 - 0.002, r.z1 - 0.08, DARK, { skip: 't' }); else bar(k, 'lacquer', r.x0 + 0.08, y0 - 0.07, s - 0.045, r.x1 - 0.08, y0 - 0.002, s + 0.045, DARK, { skip: 't' }); }
  // Bờ nóc, đầu đao cong
  const ridge = (a: number, b: number, h: number, t: number, hex: number) => (X ? bar(k, 'plaster', a, y1 - 0.08, mid - t, b, y1 + h, mid + t, hex) : bar(k, 'plaster', mid - t, y1 - 0.08, a, mid + t, y1 + h, b, hex));
  ridge(lo, hi, 0.3, 0.14, 0xe8d2a4); ridge(lo - 0.05, hi + 0.05, 0.36, 0.09, royal ? 0xb9a86c : 0x8a8a76);
  for (const [sx, e] of [[-1, lo], [1, hi]]) for (const side of [1, -1]) {
    let v = at(e, 0, side, 0.08);
    for (let i = 1; i <= 5; i++) { const t = i / 5, base = at(e + sx * 0.55 * t, 0, side, 0.08 + 0.75 * t * t), w: V3 = X ? [base[0], base[1], base[2] + side * 0.35 * t] : [base[0] + side * 0.35 * t, base[1], base[2]]; k.log('plain', v, w, 0.085 * (1 - t * 0.72), 6, royal ? 0x3f6d78 : 0x6e705c, -1); v = w; }
    k.log('plain', at(e - sx * 0.02, 0, side, 0.05), at(e - sx * 0.02, 1, side, 0.05), 0.08, 6, royal ? 0x3f6d78 : 0x6e705c, -1);   // bờ dải
  }
  if (!royal) return;
  // Đỉnh nóc hư cấu: viên pha lê đặt trên trăng khuyết, hai bên là dải lông vũ đá xoè cao dần
  const c = (lo + hi) / 2, P = (s: number, h: number): V3 => (X ? [s, y1 + 0.34 + h, mid] : [mid, y1 + 0.34 + h, s]), big = Math.min(1, (hi - lo) / 12);
  const gem = P(c, 0.3 * big);
  k.lathe('glow', gem[0], gem[1], gem[2], [[0, 0], [0.2 * big, 0.3 * big], [0.14 * big, 0.5 * big], [0, 0.86 * big]], 6, CRYSTAL);
  for (let i = 0; i < 12; i++) {   // trăng khuyết ôm viên pha lê, mỏng dần về hai đầu
    const f = (q: number) => Math.PI * (1.14 + (q / 12) * 0.72 + (q / 12 - 0.5) * 0.62), at2 = (q: number) => P(c + Math.cos(f(q)) * 0.56 * big, (0.62 + Math.sin(f(q)) * 0.56) * big), m = 1 - Math.abs((i + 0.5) / 6 - 1);
    k.log('gilt', at2(i), at2(i + 1), (0.025 + 0.075 * m) * big, 7, 0xd8c890, -1);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const t = i / 8, len = Math.min(3.2, (hi - lo) * 0.28), a = P(c + s * (0.8 * big + t * len), 0), h = (0.95 - 0.7 * t) * big, b = P(c + s * (0.8 * big + t * len + 0.34 * big), h * 0.7), d = P(c + s * (0.8 * big + t * len + 0.5 * big), h);
    k.log('plain', a, b, (0.085 - 0.035 * t) * big + 0.01, 6, i % 2 ? 0x4a5f7a : 0x5d7894, -1); k.log('plain', b, d, 0.035 * big + 0.008, 5, 0xc9b26a, -1);
  }
}

// ───────────── Khối va chạm → hình ─────────────

/** Mặt trên dốc của thành cầu thang (4 góc theo chiều ngửa lên trời; quay ngược thì bị ẩn, thành thành "thanh tàng hình"). */
export function curbTop(s: Solid): { pts: [V3, V3, V3, V3]; uv: number[][] } {
  const { axis, up, n } = s.stairs!, X = axis === 'x', lo = X ? s.x0 : s.z0, hi = X ? s.x1 : s.z1, a0 = X ? s.z0 : s.x0, a1 = X ? s.z1 : s.x1;
  const st = (s.y1 - s.y0) / n, yLo = s.y0 + st * 0.5 + (s.lift ?? 0), yHi = s.y1 + st * 0.5 + (s.lift ?? 0), [ya, yb] = up > 0 ? [yLo, yHi] : [yHi, yLo], w = a1 - a0;
  return X
    ? { pts: [[lo, ya, a1], [hi, yb, a1], [hi, yb, a0], [lo, ya, a0]], uv: [[lo, 0], [hi, 0], [hi, w], [lo, w]] }
    : { pts: [[a0, ya, lo], [a0, yb, hi], [a1, yb, hi], [a1, ya, lo]], uv: [[lo, 0], [hi, 0], [hi, w], [lo, w]] };
}
/** Cầu thang: bậc có mũi nhạt; thành bậc vẽ dốc liền. */
function stairs(k: Kit, s: Solid) {
  const { axis, up, n } = s.stairs!, X = axis === 'x';
  if (!s.lift) {
    for (const b of solidBoxes(s)) {
      k.box('granite', b.minX, s.y0, b.minZ, b.maxX, b.maxY, b.maxZ, HEX.stone, { skip: 'b', ao: 0.86, top: 0xf6f4ec });
      const f = X ? (up > 0 ? b.minX : b.maxX) : up > 0 ? b.minZ : b.maxZ, d = 0.018 * -up;
      if (X) bar(k, 'granite', Math.min(f, f + d), b.maxY - 0.07, b.minZ, Math.max(f, f + d), b.maxY - 0.004, b.maxZ, 0xffffff, { skip: 'b' }); else bar(k, 'granite', b.minX, b.maxY - 0.07, Math.min(f, f + d), b.maxX, b.maxY - 0.004, Math.max(f, f + d), 0xffffff, { skip: 'b' });
    }
    return;
  }
  const lo = X ? s.x0 : s.z0, hi = X ? s.x1 : s.z1, a0 = X ? s.z0 : s.x0, a1 = X ? s.z1 : s.x1, st = (s.y1 - s.y0) / n;
  const yLo = s.y0 + st * 0.5 + s.lift, yHi = s.y1 + st * 0.5 + s.lift, [ya, yb] = up > 0 ? [yLo, yHi] : [yHi, yLo], P = (t: number, y: number, a: number): V3 => (X ? [t, y, a] : [a, y, t]);
  const face = (a: V3, b: V3, c: V3, d: V3, flip: boolean, hex = HEX.moss) => { const uv = (v: V3) => [X ? v[0] : v[2], v[1]]; if (flip) k.quad('moss', b, a, d, c, [uv(b), uv(a), uv(d), uv(c)], hex); else k.quad('moss', a, b, c, d, [uv(a), uv(b), uv(c), uv(d)], hex); };
  face(P(lo, s.y0, a1), P(hi, s.y0, a1), P(hi, yb, a1), P(lo, ya, a1), !X); face(P(lo, s.y0, a0), P(hi, s.y0, a0), P(hi, yb, a0), P(lo, ya, a0), X);
  const top = curbTop(s);
  k.quad('granite', ...top.pts, top.uv, 0xf0eee4);
  for (const [t, y] of [[lo, ya], [hi, yb]]) { const e = t === lo ? -1 : 1, f: Face = X ? (e < 0 ? 'w' : 'e') : e < 0 ? 'n' : 's'; k.panel('moss', f, X ? t : (a0 + a1) / 2, X ? (a0 + a1) / 2 : t, s.y0, y, a1 - a0, 0, [0, 0, a1 - a0, y - s.y0], HEX.moss); }
  // Đầu thành: khối mây cuộn
  const f = up > 0 ? lo : hi, c = P(f + up * 0.17, s.y0 + (up > 0 ? ya : yb) - s.y0, (a0 + a1) / 2);
  k.lathe('granite', c[0], c[1] - 0.02, c[2], [[0.1, 0], [0.15, 0.08], [0.13, 0.2], [0, 0.26]], 10, 0xe8e6da);
}

function rail(k: Kit, s: Solid) {
  const X = s.x1 - s.x0 > s.z1 - s.z0, a = X ? s.x0 : s.z0, b = X ? s.x1 : s.z1, m = X ? (s.z0 + s.z1) / 2 : (s.x0 + s.x1) / 2, n = Math.max(1, Math.round((b - a) / 1.3));
  const put = (l: Layer, t0: number, t1: number, y0: number, y1: number, h: number, hex: number) => (X ? bar(k, l, t0, s.y0 + y0, m - h, t1, s.y0 + y1, m + h, hex, { rot: t1 - t0 > y1 - y0 }) : bar(k, l, m - h, s.y0 + y0, t0, m + h, s.y0 + y1, t1, hex));
  put('lacquer', a, b, 0.86, 0.95, 0.065, 0xb03a28); put('lacquer', a, b, 0.1, 0.17, 0.045, RED); put('lacquer', a, b, 0.66, 0.71, 0.04, RED);
  for (let i = 0; i <= n; i++) { const t = a + 0.05 + ((b - a - 0.1) * i) / n; put('lacquer', t - 0.05, t + 0.05, 0, 0.94, 0.05, 0x8a281c); }
  for (let i = 0; i < n; i++) {   // ô chữ thọ cách điệu
    const t0 = a + 0.1 + ((b - a - 0.1) * i) / n, w = (b - a - 0.1) / n - 0.1;
    for (const u of [0.25, 0.5, 0.75]) put('lacquer', t0 + w * u - 0.018, t0 + w * u + 0.018, 0.17, 0.66, 0.018, 0xc05a34);
    put('lacquer', t0 + w * 0.25, t0 + w * 0.75, 0.4, 0.44, 0.016, GOLD);
  }
}

function parapet(k: Kit, s: Solid) {
  const X = s.x1 - s.x0 > s.z1 - s.z0;
  k.box('moss', s.x0, s.y0, s.z0, s.x1, s.y1 - 0.14, s.z1, HEX.moss, { skip: 'tb', ao: 0.84 });
  k.box('granite', s.x0 - 0.03, s.y1 - 0.14, s.z0 - 0.03, s.x1 + 0.03, s.y1, s.z1 + 0.03, 0xf0eee2, {});
  // Ô thoáng: nan đá bắt chéo, viên pha lê ở giữa (hoa văn hư cấu)
  const a = X ? s.x0 : s.z0, b = X ? s.x1 : s.z1, n = Math.max(1, Math.floor((b - a) / 0.62)), w = (b - a) / n;
  for (let i = 0; i < n; i++) { const c = a + (i + 0.5) * w, y0 = s.y0 + 0.26, y1 = s.y1 - 0.24; for (const e of [-1, 1]) { const f: Face = X ? (e < 0 ? 'n' : 's') : e < 0 ? 'w' : 'e', p = X ? (e < 0 ? s.z0 : s.z1) : e < 0 ? s.x0 : s.x1; k.panel('plain', f, X ? c : p, X ? p : c, y0, y1, w * 0.7, 0.008, [0, 0, 1, 1], 0x2c3a42); const o = NORMAL[f], G = (d: number, y: number): V3 => [(X ? c + d : p) + o[0] * 0.02, y, (X ? p : c + d) + o[2] * 0.02], q = w * 0.3, my = (y0 + y1) / 2; k.log('plain', G(-q, y0), G(q, y1), 0.026, 5, 0x7f8f92, -1); k.log('plain', G(q, y0), G(-q, y1), 0.026, 5, 0x7f8f92, -1); k.log('plain', G(-0.05, my), G(0.05, my), 0.055, 6, 0x5fb3b0, 0x5fb3b0); } }
}

/** Tượng lính gác hư cấu: áo choàng trùm đầu, mắt pha lê, hai tay chống trường đao đá. Vừa trong hộp 0,84 × 0,84 × 2,1 m. */
function statue(k: Kit, s: Solid) {
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, f = x < 0 ? 1 : -1, H = 0xcfd4d2, D = 0x9aa3a4;
  k.box('granite', s.x0, 0, s.z0, s.x1, 0.26, s.z1, 0xf0efe6, { skip: 'b', ao: 0.8 });
  const L = (y: number, pr: number[][], hex = H, seg = 8, dx = 0) => k.lathe('granite', x + f * dx, y, z, pr, seg, hex, 0.9, 1.05);
  L(0.26, [[0.37, 0], [0.34, 0.12], [0.24, 0.7], [0.25, 0.98], [0.34, 1.16], [0.22, 1.34], [0.1, 1.4]]);   // áo choàng xếp cạnh
  L(1.56, [[0.2, 0], [0.2, 0.16], [0.15, 0.34], [0.05, 0.5], [0, 0.54]], H, 8, -0.02);   // mũ trùm nhọn
  k.box('granite', x + (f > 0 ? 0.1 : -0.2), 1.62, z - 0.1, x + (f > 0 ? 0.2 : -0.1), 1.84, z + 0.1, 0x3c4446);   // khoang mặt tối
  for (const e of [-1, 1]) {
    k.box('glow', x + (f > 0 ? 0.2 : -0.215), 1.74, z + e * 0.045 - 0.02, x + (f > 0 ? 0.215 : -0.2), 1.765, z + e * 0.045 + 0.02, CRYSTAL);
    k.log('granite', [x, 1.38, z + e * 0.29], [x + f * 0.29, 1.12, z + e * 0.04], 0.085, 7, H, H);
    k.log('granite', [x - f * 0.05, 1.42, z + e * 0.24], [x - f * 0.12, 1.66, z + e * 0.37], 0.05, 5, D, -1);   // gai vai
  }
  k.box('granite', x + (f > 0 ? 0.29 : -0.33), 0.3, z - 0.045, x + (f > 0 ? 0.33 : -0.29), 1.02, z + 0.045, D); k.box('granite', x + (f > 0 ? 0.27 : -0.35), 1.02, z - 0.15, x + (f > 0 ? 0.35 : -0.27), 1.09, z + 0.15, H); k.log('granite', [x + f * 0.31, 1.09, z], [x + f * 0.31, 1.36, z], 0.03, 6, D, D);
}

function urn(k: Kit, s: Solid) {   // chậu lửa pha lê bốn trụ (hư cấu)
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, h = s.y1;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; k.log('bronze', [x + Math.cos(a) * 0.56, 0, z + Math.sin(a) * 0.56], [x + Math.cos(a) * 0.4, 0.5, z + Math.sin(a) * 0.4], 0.08, 4, 0x4f5a5c, 0x4f5a5c); k.log('bronze', [x + Math.cos(a) * 0.66, 0.62, z + Math.sin(a) * 0.66], [x + Math.cos(a) * 0.7, h, z + Math.sin(a) * 0.7], 0.045, 4, 0x6b7678, 0x6b7678); }
  k.lathe('bronze', x, 0.3, z, [[0.16, 0], [0.42, 0.1], [0.7, 0.44], [0.74, 0.6], [0.72, 0.66], [0.6, 0.66], [0.5, 0.5], [0, 0.44]], 8, 0x5f6a6c);
  k.lathe('gilt', x, 0.86, z, [[0.735, 0], [0.76, 0.03], [0.735, 0.06]], 8, 0xb0a070);
  for (const [dx, dz, r, t] of [[0, 0, 0.17, h - 0.8], [0.22, 0.08, 0.1, 0.28], [-0.16, 0.2, 0.09, 0.24], [-0.08, -0.24, 0.1, 0.3]]) k.lathe('glow', x + dx, 0.76, z + dz, [[r * 0.7, 0], [r, t * 0.45], [0, t]], 5, CRYSTAL);
}

function stele(k: Kit, s: Solid) {   // bia trên bệ đá tám cạnh, chóp pha lê (hư cấu)
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, H = 0xe2e2d6;
  k.box('granite', s.x0, 0, s.z0, s.x1, 0.22, s.z1, H, { skip: 'b', ao: 0.82 });
  k.lathe('granite', x, 0.22, z, [[0.96, 0], [0.96, 0.1], [0.82, 0.1], [0.82, 0.2], [0.68, 0.2], [0.68, 0.3], [0, 0.3]], 8, 0xc8cabb, 0.78, 0.58);
  k.box('granite', x - 0.55, 0.45, z - 0.13, x + 0.55, 2.06, z + 0.13, H); k.lathe('granite', x, 2.0, z, [[0.66, 0], [0.6, 0.12], [0.12, 0.34], [0, 0.4]], 4, H, 1, 0.3); k.lathe('glow', x, 2.02, z - 0.0, [[0.1, 0], [0.12, 0.1], [0, 0.24]], 6, CRYSTAL, 1, 1.7);
  for (const f of ['n', 's'] as Face[]) k.panel('atlas', f, x, f === 'n' ? z - 0.13 : z + 0.13, 0.58, 2.02, 0.98, 0.006, ATLAS.stele);
}

function bell(k: Kit, s: Solid) {
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, y = s.y0;
  k.lathe('bronze', x, y, z, [[0.6, 0], [0.69, 0], [0.66, 0.12], [0.58, 0.3], [0.54, 0.95], [0.47, 1.25], [0.28, 1.44], [0, 1.5]], 26, 0x8a7a4a);
  k.lathe('bronze', x, y + 0.02, z, [[0, 0.9], [0.5, 0.5], [0.58, 0]], 20, 0x3a3422);
  for (const h of [0.3, 0.86, 1.16]) k.lathe('gilt', x, y + h, z, [[0.56 - (h > 1 ? 0.045 : 0), 0], [0.6 - (h > 1 ? 0.06 : 0), 0.025], [0.56 - (h > 1 ? 0.05 : 0), 0.05]], 24, 0xbfa050);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.785; k.lathe('bronze', x + Math.cos(a) * 0.55, y + 0.52, z + Math.sin(a) * 0.55, [[0.08, 0], [0.09, 0.07], [0.05, 0.15], [0, 0.17]], 8, 0xa8935a); }
  // Quai và dầm treo
  k.log('bronze', [x - 0.16, y + 1.42, z], [x, y + 1.72, z], 0.05, 6, 0x8a7a4a, -1); k.log('bronze', [x + 0.16, y + 1.42, z], [x, y + 1.72, z], 0.05, 6, 0x8a7a4a, -1);
  bar(k, 'lacquer', TOWER.x0 + 0.3, 5.92, z - 0.12, TOWER.x1 - 0.3, 6.2, z + 0.12, 0x8a281c, { rot: true }); k.log('bronze', [x, y + 1.7, z], [x, 5.95, z], 0.03, 5, 0x5a5030, -1);
}

function lantern(k: Kit, s: Solid) {   // đèn đá
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, H = 0xdedfd2;
  k.lathe('granite', x, 0, z, [[0.24, 0], [0.24, 0.12], [0.13, 0.22], [0.11, 0.9], [0.22, 1.04], [0.24, 1.14]], 8, H);
  k.box('glow', x - 0.13, 1.16, z - 0.13, x + 0.13, 1.5, z + 0.13, LAMP, { skip: 'tb' });
  for (const a of [-1, 1]) for (const b of [-1, 1]) bar(k, 'granite', x + a * 0.16 - 0.035, 1.12, z + b * 0.16 - 0.035, x + a * 0.16 + 0.035, 1.52, z + b * 0.16 + 0.035, H);
  k.lathe('granite', x, 1.5, z, [[0.24, 0], [0.24, 0.05], [0.12, 0.2], [0.05, 0.26], [0.07, 0.32], [0, 0.4]], 8, 0xc6c8b8);
}

/** Cây sứ: thân khẳng khiu, tán lá thưa với hoa trắng, bắt đầu từ 2,5 m. */
function tree(k: Kit, s: Solid) {
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, sd = x * 1.7 + z, w = 0.16;
  k.box('granite', s.x0, 0, s.z0, s.x1, s.y1, s.z1, 0xe8e8dc, { skip: 'tb', ao: 0.78 });
  for (const [a, c, b, d] of [[s.x0, s.z0, s.x1, s.z0 + w], [s.x0, s.z1 - w, s.x1, s.z1], [s.x0, s.z0 + w, s.x0 + w, s.z1 - w], [s.x1 - w, s.z0 + w, s.x1, s.z1 - w]]) k.quad('granite', [a, s.y1, d], [b, s.y1, d], [b, s.y1, c], [a, s.y1, c], [[a, d], [b, d], [b, c], [a, c]], 0xf4f3ea);
  k.quad('grass', [s.x0 + w, s.y1 - 0.03, s.z1 - w], [s.x1 - w, s.y1 - 0.03, s.z1 - w], [s.x1 - w, s.y1 - 0.03, s.z0 + w], [s.x0 + w, s.y1 - 0.03, s.z0 + w], [[0, 0], [1.4, 0], [1.4, 1.4], [0, 1.4]], 0xffffff);
  const B = 0x8d8272;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + sd, l = 0.75 + hash(i, sd) * 0.4, m: V3 = [x + Math.cos(a) * l, 3.0 + hash(i, sd, 2) * 0.3, z + Math.sin(a) * l];
    k.log('plain', [x, 2.45, z], m, 0.075, 6, B, -1);
    for (const e of [-0.55, 0.55]) {
      const b = a + e, r = 0.55 + hash(i, e, sd) * 0.4, t: V3 = [m[0] + Math.cos(b) * r, m[1] + 0.5 + hash(i, e, 5) * 0.4, m[2] + Math.sin(b) * r];
      k.log('plain', m, t, 0.042, 5, B, -1);
      for (let q = 0; q < 24; q++) {   // lá dài xoè từ đầu cành
        const c = q * 2.4 + i, up = -0.15 + hash(q, i, e) * 0.95, L = 0.3 + hash(q, i, 6) * 0.24, n: V3 = [t[0] + Math.cos(c) * L, t[1] + up * L, t[2] + Math.sin(c) * L], px = -Math.sin(c) * 0.075, pz = Math.cos(c) * 0.075, mid: V3 = [(t[0] + n[0]) / 2, (t[1] + n[1]) / 2 + 0.05, (t[2] + n[2]) / 2], g = [0x7d9c4c, 0x688a42, 0x93a850][q % 3], U: V3 = [0, 1, 0];
        for (const [u, v] of [[[mid[0] + px, mid[1], mid[2] + pz], [mid[0] - px, mid[1], mid[2] - pz]]] as V3[][]) { k.tri('plain', t, u, v, [0, 0], [0, 0], [0, 0], g, [1, 1, 1], [U, U, U]); k.tri('plain', u, n, v, [0, 0], [0, 0], [0, 0], g, [1, 1, 1], [U, U, U]); k.tri('plain', t, v, u, [0, 0], [0, 0], [0, 0], g, [0.8, 0.8, 0.8], [U, U, U]); k.tri('plain', u, v, n, [0, 0], [0, 0], [0, 0], g, [0.8, 0.8, 0.8], [U, U, U]); }
      }
      if (hash(i, e, 9) < 0.7) for (let q = 0; q < 5; q++) k.lathe('plain', t[0] + Math.cos(q * 1.3) * 0.1, t[1] + 0.09, t[2] + Math.sin(q * 1.3) * 0.1, [[0, 0], [0.055, 0.03], [0, 0.035]], 5, q ? 0xf6f0dc : 0xf2c95a);
    }
  }
}

function screen(k: Kit, s: Solid) {   // bình phong đá
  k.box('granite', s.x0, 0, s.z0, s.x1, 0.35, s.z1, 0xe8e8dc, { skip: 'b', ao: 0.8 });
  k.box('moss', s.x0 + 0.08, 0.35, s.z0 + 0.16, s.x1 - 0.08, 2.2, s.z1 - 0.16, 0xeae8da, { skip: 'b' });
  k.box('granite', s.x0, 2.2, s.z0 + 0.04, s.x1, 2.36, s.z1 - 0.04, 0xf2f0e4); k.box('royal', s.x0 + 0.2, 2.36, s.z0 + 0.2, s.x1 - 0.2, 2.5, s.z1 - 0.2, 0xffffff);
  for (const f of ['n', 's'] as Face[]) k.panel('atlas', f, (s.x0 + s.x1) / 2, f === 'n' ? s.z0 + 0.16 : s.z1 - 0.16, 0.42, 2.14, 5.6, 0.008, ATLAS.screen);
}

function tomb(k: Kit, s: Solid) {   // bệ thờ, quách đá, bửu thành
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, W = s.x1 - s.x0, D = s.z1 - s.z0, h = s.y1 - s.y0, l = LAYER[s.skin], hex = s.skin === 'bronze' ? 0x8a7c4e : HEX[s.skin], cap = h * 0.12;
  k.box(l, s.x0, s.y0, s.z0, s.x1, s.y0 + cap, s.z1, hex, { skip: 'b', ao: 0.85 }); k.box(l, s.x0 + 0.1, s.y0 + cap, s.z0 + 0.1, s.x1 - 0.1, s.y1 - cap, s.z1 - 0.1, hex, { skip: 'tb' }); k.box(l, s.x0, s.y1 - cap, s.z0, s.x1, s.y1, s.z1, hex, {});
  const ph = h - cap * 2 - 0.06, py = s.y0 + cap + 0.03;
  for (const f of ['n', 's', 'e', 'w'] as Face[]) { const ns = f === 'n' || f === 's', w = Math.min(ph, (ns ? W : D) - 0.3); k.panel('atlas', f, f === 'e' ? s.x1 - 0.1 : f === 'w' ? s.x0 + 0.1 : x, f === 'n' ? s.z0 + 0.1 : f === 's' ? s.z1 - 0.1 : z, py, py + ph, w, 0.008, ATLAS.drum); }
  if (s.skin === 'lacquer') {   // hương án: lư hương, chân nến trên mặt bệ
    k.lathe('bronze', x, s.y1, z, [[0.1, 0], [0.2, 0.06], [0.22, 0.2], [0.15, 0.26], [0.18, 0.32]], 14, 0x9a8446);
    for (const e of [-1, 1]) { k.lathe('bronze', x + e * 0.75, s.y1, z, [[0.1, 0], [0.03, 0.06], [0.03, 0.3], [0.08, 0.34]], 8, 0xa8904e); k.lathe('glow', x + e * 0.75, s.y1 + 0.34, z, [[0.03, 0], [0.035, 0.05], [0.02, 0.12], [0, 0.17]], 6, 0xffc060); }
  }
}

/** Hòm gỗ bậc nhảy: nẹp sẫm, mặt trên sơn đỏ viền vàng để nhìn xa biết là nhảy lên được. */
function crate(k: Kit, s: Solid) {
  const e = 0.09, d = 0.02, n = Math.max(1, Math.round((s.y1 - s.y0) / 0.9)), h = (s.y1 - s.y0) / n;
  k.box('planks', s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, 0xb98a56, { skip: 'b', ao: 0.8 });
  for (const x of [s.x0, s.x1]) for (const z of [s.z0, s.z1]) bar(k, 'lacquer', x < s.x1 ? x - d : x - e, s.y0, z < s.z1 ? z - d : z - e, x < s.x1 ? x + e : x + d, s.y1, z < s.z1 ? z + e : z + d, DARK);
  for (let i = 0; i < n; i++) for (const y of [s.y0 + h * i + 0.012, s.y0 + h * (i + 1) - e]) {   // mỗi hòm một cặp nẹp ngang, hở khe giữa hai hòm chồng
    for (const z of [s.z0 - d, s.z1]) bar(k, 'lacquer', s.x0, y, z, s.x1, y + e - 0.012, z + d, DARK);
    for (const x of [s.x0 - d, s.x1]) bar(k, 'lacquer', x, y, s.z0, x + d, y + e - 0.012, s.z1, DARK);
  }
  for (let i = 0; i < n; i++) for (const f of ['n', 's', 'e', 'w'] as Face[]) {   // miếng đồng khoá hòm
    const ns = f === 'n' || f === 's', cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, y = s.y0 + h * (i + 0.5) - 0.1;
    k.panel('gilt', f, ns ? cx : f === 'e' ? s.x1 : s.x0, ns ? (f === 's' ? s.z1 : s.z0) : cz, y, y + 0.2, 0.2, 0.012, [0, 0, 1, 1], GOLD);
  }
  bar(k, 'gilt', s.x0 + 0.02, s.y1, s.z0 + 0.02, s.x1 - 0.02, s.y1 + 0.008, s.z1 - 0.02, GOLD, { skip: 'b' });
  bar(k, 'lacquer', s.x0 + 0.13, s.y1 + 0.004, s.z0 + 0.13, s.x1 - 0.13, s.y1 + 0.016, s.z1 - 0.13, 0xb03a28, { skip: 'b' });
}
/** Bệ đá cao: chân và gờ mũ đá sáng, mặt lát. */
function plinth(k: Kit, s: Solid) {
  const d = 0.05;
  k.box('moss', s.x0, s.y0, s.z0, s.x1, s.y1 - 0.2, s.z1, HEX.moss, { skip: 'tb', ao: 0.8 });
  k.box('granite', s.x0 - d, s.y0, s.z0 - d, s.x1 + d, s.y0 + 0.28, s.z1 + d, 0xe4e4d8, { skip: 'b', ao: 0.85 });
  k.box('granite', s.x0 - d, s.y1 - 0.2, s.z0 - d, s.x1 + d, s.y1, s.z1 + d, 0xf0eee2, { topLayer: LAYER.paving, top: HEX.paving });
}

function pillar(k: Kit, s: Solid) {
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, h = s.y1 - s.y0, r = (s.x1 - s.x0) / 2;
  if (s.skin !== 'lacquer') { k.lathe('plain', x, s.y0, z, [[r, 0], [r * 0.86, h * 0.5], [r, h]], 9, 0x8d8272); return; }
  k.lathe('granite', x, s.y0, z, [[r, 0], [r, 0.08], [r * 0.88, 0.2]], 14, 0xeceadf); k.lathe('lacquer', x, s.y0 + 0.16, z, [[r * 0.84, 0], [r * 0.84, h - 0.16]], 14, RED);
  for (const y of [0.24, h - 0.34]) k.lathe('gilt', x, s.y0 + y, z, [[r * 0.86, 0], [r * 0.9, 0.05], [r * 0.86, 0.1]], 14, GOLD);
}

function solid(k: Kit, s: Solid) {
  if (s.stairs) { stairs(k, s); return; }
  switch (s.shape) {
    case 'rail': rail(k, s); return;
    case 'parapet': parapet(k, s); return;
    case 'statue': statue(k, s); return;
    case 'urn': urn(k, s); return;
    case 'stele': stele(k, s); return;
    case 'bell': bell(k, s); return;
    case 'lantern': lantern(k, s); return;
    case 'tree': tree(k, s); return;
    case 'screen': screen(k, s); return;
    case 'tomb': tomb(k, s); return;
    case 'crate': crate(k, s); return;
    case 'plinth': plinth(k, s); return;
  }
  if (s.round) { pillar(k, s); return; }
  const l = LAYER[s.skin], hex = s.hex ?? HEX[s.skin], low = s.y0 < 0.05;
  k.box(l, s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, hex, { skip: low ? 'b' : '', ao: low ? 0.78 : 1, topLayer: s.top ? LAYER[s.top] : undefined, top: s.top ? HEX[s.top] : undefined });
  // Vật nấp thấp: mũ đá
  if (s.skin === 'moss' && !s.top && s.y1 <= 1.3 && low) k.box('granite', s.x0 - 0.03, s.y1 - 0.1, s.z0 - 0.03, s.x1 + 0.03, s.y1 + 0.004, s.z1 + 0.03, 0xf0eee2, { skip: 'b' });
  if (s.skin === 'plaster' && low) { const d = 0.035, w = s.x1 - s.x0, t = s.z1 - s.z0; if (w > 0.8 || t > 0.8) k.box('granite', s.x0 - d, 0, s.z0 - d, s.x1 + d, 0.42, s.z1 + d, 0xe4e4d8, { skip: 'b', ao: 0.82 }); }
}

// ───────────── Chi tiết riêng từng công trình ─────────────

/** Hoành phi: tấm gỗ sơn, khung vàng, treo trên lối. */
function sign(k: Kit, t: (typeof SIGNS)[number], f: Face, x: number, z: number, y: number, w: number) {
  const h = (w * 200) / 1024, [nx, , nz] = NORMAL[f], d = 0.07;
  if (nz) bar(k, 'lacquer', x - w / 2 - 0.05, y - 0.05, Math.min(z, z + nz * d), x + w / 2 + 0.05, y + h + 0.05, Math.max(z, z + nz * d), DARK); else bar(k, 'lacquer', Math.min(x, x + nx * d), y - 0.05, z - w / 2 - 0.05, Math.max(x, x + nx * d), y + h + 0.05, z + w / 2 + 0.05, DARK);
  k.panel('atlas', f, x, z, y, y + h, w, d + 0.008, ATLAS.sign(t));
}
/** Đèn lồng treo dưới mái, đáy cao hơn đầu người. */
function paper(k: Kit, x: number, y: number, z: number, hex = 0xff7a3c) {
  k.log('plain', [x, y, z], [x, y - 0.3, z], 0.012, 4, 0x2a1a12, -1); k.lathe('plain', x, y - 0.36, z, [[0.1, 0], [0.1, 0.06]], 8, GOLD);
  k.lathe('glow', x, y - 0.8, z, [[0.08, 0], [0.19, 0.09], [0.22, 0.22], [0.19, 0.35], [0.08, 0.44]], 12, hex); k.lathe('plain', x, y - 1.04, z, [[0.012, 0], [0.03, 0.2], [0.05, 0.24]], 5, 0xc23a24);
}
function details(k: Kit) {
  const H = HALL, T = TOWER, M = MOUND;
  sign(k, 'DI TÍCH CỔ', 'n', 0, -27, 4.0, 3.6); sign(k, 'DI TÍCH CỔ', 's', 0, -24, 4.0, 3.6);
  sign(k, 'ĐIỆN U MINH', 'n', 0, H.z0 + 0.3 - 0.21, 5.55, 3.2); sign(k, 'GÁC VỌNG NGUYỆT', 'w', T.x0 + 0.2, -9.5, 5.75, 2.8);
  sign(k, 'HẦM HUYỀN THẠCH', 'w', M.x0, 14, 2.56, 1.6); sign(k, 'HẦM HUYỀN THẠCH', 'e', M.x1, 20.8, 2.56, 1.6); sign(k, 'ĐÀI TINH TÚ', 's', 0, ALTAR.z1, 0.5, 2.4);
  // Khám thờ giữa lầu + vách sau bệ thờ: cửa chạm
  for (const f of ['n', 's'] as Face[]) k.panel('atlas', f, 0, f === 'n' ? 3.9 : 5.7, DECK + 0.05, DECK + 2.05, 3.8, 0.008, ATLAS.carved);
  k.panel('atlas', 'n', 0, 6.6, 1.3, 3.1, 4.6, 0.008, ATLAS.carved); k.panel('atlas', 's', 0, 7, 0.1, 3.1, 4.6, 0.008, ATLAS.carved);
  // Cổng giữa: đinh cửa, khung vòm
  for (const [a, b, h, z0, z1] of [[-2, 2, 3.7, -27, -24], [-7.4, -5, 2.9, -27, -24], [5, 7.4, 2.9, -27, -24]]) for (const [z, n] of [[z0, -1], [z1, 1]]) { const e = z + n * 0.04, lo = Math.min(z, e), hi = Math.max(z, e); bar(k, 'granite', a - 0.18, 0, lo, a, h + 0.18, hi, 0xf0eee2); bar(k, 'granite', b, 0, lo, b + 0.18, h + 0.18, hi, 0xf0eee2); bar(k, 'granite', a, h, lo, b, h + 0.18, hi, 0xf0eee2); }
  // Khung cửa điện
  const door = (ns: boolean, plane: number, a: number, b: number, h: number) => { const t = 0.12, p0 = plane - 0.04, p1 = plane + 0.64, put = (q0: number, y0: number, q1: number, y1: number) => (ns ? bar(k, 'lacquer', q0, y0, p0, q1, y1, p1, 0x8a281c) : bar(k, 'lacquer', p0, y0, q0, p1, y1, q1, 0x8a281c)); put(a - t, 0, a + 0.03, h + t); put(b - 0.03, 0, b + t, h + t); put(a + 0.03, h - 0.03, b - 0.03, h + t); };
  door(true, H.z0, -8.4, -6, 2.6); door(true, H.z0, -1.7, 1.7, 2.8); door(true, H.z0, 6, 8.4, 2.6); door(true, H.z1 - 0.6, -6.6, -3.6, 2.6); door(true, H.z1 - 0.6, 3.6, 6.6, 2.6); door(false, H.x0, 7.4, 10, 2.6); door(false, H.x1 - 0.6, 1.3, 3.9, 2.6);
  // Viền sàn lầu, dầm dưới sàn (sát trần)
  for (const [x0, z0, x1, z1] of [[H.x0, H.z0, H.x1, H.z1], [T.x0, T.z0, T.x1, T.z1]]) for (const [a, c, b, d] of [[x0 - 0.05, z0 - 0.05, x1 + 0.05, z0], [x0 - 0.05, z1, x1 + 0.05, z1 + 0.05], [x0 - 0.05, z0, x0, z1], [x1, z0, x1 + 0.05, z1]]) bar(k, 'lacquer', a, DECK - 0.28, c, b, DECK - 0.03, d, 0x8a281c, { rot: b - a > d - c });
  for (let x = T.x0 + 1; x < T.x1; x += 1.5) bar(k, 'lacquer', x - 0.08, DECK - 0.45, T.z0 + 0.1, x + 0.08, DECK - 0.3, T.z1 - 0.1, DARK);
  for (let x = 12.4; x < 30; x += 1.6) bar(k, 'lacquer', x - 0.07, DECK - 0.44, 1.05, x + 0.07, DECK - 0.3, 4.15, DARK);
  // Sàn trong điện: gạch lát
  k.quad('court', [H.x0 + 0.1, 0.012, H.z1 - 0.1], [H.x1 - 0.1, 0.012, H.z1 - 0.1], [H.x1 - 0.1, 0.012, H.z0 + 0.1], [H.x0 + 0.1, 0.012, H.z0 + 0.1], [[H.x0, H.z1], [H.x1, H.z1], [H.x1, H.z0], [H.x0, H.z0]], 0xffffff);
  // Đèn lồng
  for (const x of [-9.4, -4.8, 4.8, 9.4]) { paper(k, x, 6.36, H.z0 - 0.6); paper(k, x, 6.36, H.z1 + 0.6); }
  for (const x of [-6, 6]) for (const z of [0.6, 9.4]) paper(k, x, 3.18, z, 0xffa050);
  for (const x of [28, 34]) for (const z of [T.z0 - 0.5, T.z1 + 0.5]) paper(k, x, 6.66, z);
  for (const x of [-28, -24, -20]) paper(k, x, 3.3, 6.6, 0xffa050);
  for (const [x, z] of [[-23.5, -14.2], [-23.5, -8.8], [20.5, -21.2], [20.5, -15.8]]) paper(k, x, 3.4, z, 0xffa050);
  for (const x of [-3, 3]) for (const z of [-27.6, -23.4]) paper(k, x, 5.18, z);
  // Đuốc trong hầm: bát dầu gắn tường, cao 2 m
  for (const [x, z, f] of [[22, 11.4, 's'], [27, 11.4, 's'], [32.6, 11.4, 's'], [22, 23.6, 'n'], [27, 23.6, 'n'], [32.6, 23.6, 'n']] as [number, number, Face][]) { const n = NORMAL[f][2]; k.log('bronze', [x, 1.95, z], [x, 2.05, z + n * 0.18], 0.025, 5, 0x5a5030, -1); k.lathe('bronze', x, 2.02, z + n * 0.2, [[0.03, 0], [0.11, 0.07], [0.12, 0.1]], 10, 0x7a6a3c); k.lathe('glow', x, 2.1, z + n * 0.2, [[0.05, 0], [0.09, 0.08], [0.05, 0.22], [0, 0.34]], 8, 0xffa040); }
  // Cũi sắt: song đứng, đai ngang, nóc song; đèn lồng và biển
  const C = CAGE, IR = 0x4a4c4e;
  for (const g of GRILLES) {
    const w = g.maxX - g.minX, d = g.maxZ - g.minZ, X = w > d, m = X ? (g.minZ + g.maxZ) / 2 : (g.minX + g.maxX) / 2, a = X ? g.minX : g.minZ, b = X ? g.maxX : g.maxZ;
    if (g.maxY - g.minY < 0.2) {
      for (let i = 1; i < 12; i++) { const x = C.x0 + ((C.x1 - C.x0) * i) / 12; k.log('iron', [x, C.h - 0.05, C.z0], [x, C.h - 0.05, C.z1], 0.018, 5, IR, IR); }
      for (const z of [C.z0 + 1.7, C.z1 - 1.7]) bar(k, 'iron', C.x0, C.h - 0.09, z - 0.03, C.x1, C.h - 0.02, z + 0.03, IR);
      continue;
    }
    const n = Math.max(2, Math.round((b - a) / 0.2)), P = (t: number, y: number): V3 => (X ? [t, y, m] : [m, y, t]);
    for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n; k.log('iron', P(t, g.minY), P(t, g.maxY), 0.017, 6, IR, IR); }
    for (const y of [g.minY + 0.08, (g.minY + g.maxY) / 2, g.maxY - 0.06]) if (X) bar(k, 'iron', a, y - 0.03, m - 0.028, b, y + 0.03, m + 0.028, 0x5c5e60); else bar(k, 'iron', m - 0.028, y - 0.03, a, m + 0.028, y + 0.03, b, 0x5c5e60);
  }
  for (const x of [C.x0, C.x1 - C.bar]) bar(k, 'iron', x - 0.02, C.doorH, C.door[0], x + C.bar + 0.02, C.doorH + 0.12, C.door[1], 0x6a6c70);   // đà sắt ngang cửa: phải ngồi mới chui qua
  sign(k, 'CŨI SẮT', 'w', C.x0 - 0.03, (C.door[0] + C.door[1]) / 2, 2.34, 1.5); paper(k, (C.x0 + C.x1) / 2, C.h, (C.z0 + C.z1) / 2, 0xffa050);
  k.quad('granite', [C.x0, 0.012, C.z1], [C.x1, 0.012, C.z1], [C.x1, 0.012, C.z0], [C.x0, 0.012, C.z0], [[C.x0, C.z1], [C.x1, C.z1], [C.x1, C.z0], [C.x0, C.z0]], 0xffffff);
  // Miếu Sơn Linh, nhà bia: biển trên cửa, khung cửa, bậu ô bắn, đèn
  for (const h of HUTS) {
    const [d0, d1] = hutDoor(h), dx = h.side > 0 ? h.x1 : h.x0, fz = h.face > 0 ? h.z1 : h.z0, x0 = h.side > 0 ? dx - 0.54 : dx - 0.04, x1 = x0 + 0.58;
    sign(k, h.sign, h.side > 0 ? 'e' : 'w', dx, (d0 + d1) / 2, 2.6, 1.7);
    bar(k, 'lacquer', x0, 0, d0 - 0.1, x1, 2.6, d0 + 0.03, 0x8a281c); bar(k, 'lacquer', x0, 0, d1 - 0.03, x1, 2.6, d1 + 0.1, 0x8a281c); bar(k, 'lacquer', x0, 2.47, d0 + 0.03, x1, 2.6, d1 - 0.03, 0x8a281c);
    for (const [a, b] of hutWindows(h)) for (const [y0, y1] of [[1.09, 1.16], [1.94, 2.01]]) bar(k, 'granite', a - 0.08, y0, Math.min(fz, fz - h.face * 0.5) - 0.04, b + 0.08, y1, Math.max(fz, fz - h.face * 0.5) + 0.04, 0xf0eee2);
    paper(k, (h.x0 + h.x1) / 2, 2.98, (h.z0 + h.z1) / 2, 0xffa050); paper(k, (h.x0 + h.x1) / 2, 2.98, fz + h.face * 0.35);
    k.quad('court', [h.x0, 0.012, h.z1], [h.x1, 0.012, h.z1], [h.x1, 0.012, h.z0], [h.x0, 0.012, h.z0], [[h.x0, h.z1], [h.x1, h.z1], [h.x1, h.z0], [h.x0, h.z0]], 0xffffff);
  }
  // Nền hầm
  k.quad('granite', [M.x0 + 0.1, 0.012, M.z1 - 0.1], [M.x1 - 0.1, 0.012, M.z1 - 0.1], [M.x1 - 0.1, 0.012, M.z0 + 0.1], [M.x0 + 0.1, 0.012, M.z0 + 0.1], [[M.x0, M.z1], [M.x1, M.z1], [M.x1, M.z0], [M.x0, M.z0]], 0xe0ddd0);
}

// ───────────── Đất, hồ, cảnh xa ─────────────

const inPond = (x: number, z: number) => x > POND.x0 && x < POND.x1 && z > POND.z0 && z < POND.z1;
function ground(k: Kit) {
  const X = CL.halfX, Z = CL.halfZ;
  const paved = (x: number, z: number) => (Math.abs(x) < 15 && z > -22 && z < -1) || (Math.abs(x) < 3 && z < -22) || (Math.abs(x) < 14 && z > 11 && z < 28) || (x > -31 && x < -11 && z > 6 && z < 12) || (x > 11 && x < 19 && z > 1 && z < 10) || (x > 15 && x < 37 && z > -14 && z < -4) || (x > -34 && x < -15 && Math.abs(z + 11.5) < 1.5);
  const sh = (x: number, z: number) => 0.76 + 0.34 * noise(x * 0.21, z * 0.21, 4);
  for (let x = -X; x < X; x++) for (let z = -Z; z < Z; z++) {
    if (inPond(x + 0.5, z + 0.5)) continue;
    k.quad(paved(x + 0.5, z + 0.5) ? 'court' : 'grass', [x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x, 0, z], [[x, z + 1], [x + 1, z + 1], [x + 1, z], [x, z]], 0xffffff, [sh(x, z + 1), sh(x + 1, z + 1), sh(x + 1, z), sh(x, z)]);
  }
  // Hồ sen: đáy bùn, bờ đá kè, lá và hoa sen (chỉ là hình)
  const P = POND;
  for (const [a, b] of [[P.x0, POND_BRIDGE.x0], [POND_BRIDGE.x1, P.x1]]) {
    k.quad('grass', [a, P.floor, P.z1], [b, P.floor, P.z1], [b, P.floor, P.z0], [a, P.floor, P.z0], [[a, P.z1], [b, P.z1], [b, P.z0], [a, P.z0]], 0x6a6a50);
    k.panel('moss', 's', (a + b) / 2, P.z0, P.floor, 0, b - a, 0, [a, 0, b, 0.4], HEX.moss); k.panel('moss', 'n', (a + b) / 2, P.z1, P.floor, 0, b - a, 0, [a, 0, b, 0.4], HEX.moss);
  }
  k.panel('moss', 'e', P.x0, (P.z0 + P.z1) / 2, P.floor, 0, P.z1 - P.z0, 0, [0, 0, 13, 0.4], HEX.moss); k.panel('moss', 'w', P.x1, (P.z0 + P.z1) / 2, P.floor, 0, P.z1 - P.z0, 0, [0, 0, 13, 0.4], HEX.moss);
  for (let i = 0; i < 74; i++) {
    const x = P.x0 + 0.6 + hash(i, 1) * (P.x1 - P.x0 - 1.2), z = P.z0 + 0.6 + hash(i, 2) * (P.z1 - P.z0 - 1.2), r = 0.24 + hash(i, 3) * 0.26;
    if (x > POND_BRIDGE.x0 - 0.6 && x < POND_BRIDGE.x1 + 0.6) continue;
    const y = P.water + 0.012 + hash(i, 4) * 0.05, a0 = hash(i, 5) * 6, U: V3 = [0, 1, 0], g = [0x47663a, 0x587a42, 0x3c5a38][i % 3];
    for (let s = 0; s < 11; s++) { const a = a0 + (s / 12) * Math.PI * 2, b = a0 + ((s + 1) / 12) * Math.PI * 2; k.tri('plain', [x, y - 0.01, z], [x + Math.cos(b) * r, y + 0.012, z + Math.sin(b) * r], [x + Math.cos(a) * r, y + 0.012, z + Math.sin(a) * r], [0, 0], [0, 0], [0, 0], g, [0.8, 1.05, 1.05], [U, U, U]); }
    if (hash(i, 6) < 0.3) { const h = 0.12 + hash(i, 7) * 0.25; k.log('plain', [x + r * 0.5, P.water - 0.1, z], [x + r * 0.5, y + h, z], 0.012, 4, 0x4c6a3a, -1); k.lathe('plain', x + r * 0.5, y + h, z, [[0.02, 0], [0.11, 0.06], [0.1, 0.13], [0.03, 0.2]], 8, 0xe89ab0); k.lathe('plain', x + r * 0.5, y + h + 0.05, z, [[0.13, 0.05], [0.05, 0]], 7, 0xf6c6d2); }
  }
}

/** Đồi thông và núi mờ ngoài tường; không ai tới được. Nắng chiều nướng sẵn vào màu đỉnh, một lệnh vẽ. */
function scenery(k: Kit) {
  const P = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r], N = 120;
  const base = (a: number) => { const c = Math.abs(Math.cos(a)) / 45, s = Math.abs(Math.sin(a)) / 38; return (c ** 5 + s ** 5) ** -0.2; };
  const hill = (a: number, d: number) => (d < 3 ? 0 : (d - 3) * 0.16 * (0.5 + noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9, 2)) + noise(Math.cos(a) * 9, Math.sin(a) * 9 + d * 0.06, 3) * Math.min(5, d * 0.12));
  const D = [-14, 0, 6, 14, 24, 38, 56];
  for (let s = 0; s < N; s++) { const a = (s / N) * Math.PI * 2, b = ((s + 1) / N) * Math.PI * 2; for (let j = 0; j + 1 < D.length; j++) { const p = (t: number, d: number) => P(t, base(t) + d, d < 0 ? -0.08 : hill(t % (Math.PI * 2), d) - 0.08); k.quad('far', p(a, D[j]), p(b, D[j]), p(b, D[j + 1]), p(a, D[j + 1]), O4, [0x5c6040, 0x525a3c, 0x656844][Math.floor(hash(s, j) * 3)]); } }
  for (let i = 0; i < 250; i++) {   // thông: thân cao, tán dẹt nhiều tầng
    const a = hash(i, 11) * Math.PI * 2, d = 5 + hash(i, 12) ** 1.4 * 46, [x, , z] = P(a, base(a) + d, 0), y = hill(a, d), h = 8 + hash(i, 13) * 7;
    k.lathe('far', x, y - 0.4, z, [[0.24, 0], [0.12, h * 0.75]], 5, 0x4a3a30);
    for (let t = 0; t < 4; t++) k.lathe('far', x + (hash(i, t) - 0.5) * 1.2, y + h * (0.46 + t * 0.13), z + (hash(t, i) - 0.5) * 1.2, [[0.1, -0.2], [h * (0.16 - t * 0.025), 0.1], [h * 0.06, h * 0.07], [0, h * 0.13]], 7, [0x33442c, 0x3c4c30, 0x2c3c2a][i % 3]);
  }
  for (const [R, lo, hi, hex, sd] of [[125, 14, 30, 0x4e5a58, 5], [205, 30, 66, 0x5e6878, 6]]) for (let s = 0; s < N * 2; s++) { const f = (q: number) => { const a = (q / (N * 2)) * Math.PI * 2; return { a, h: lo + (hi - lo) * noise(Math.cos(a) * 4 + 20, Math.sin(a) * 4 + 20, sd) + noise(Math.cos(a) * 22 + 60, Math.sin(a) * 22 + 60, sd) * 5 }; }, p = f(s), q = f((s + 1) % (N * 2)), qa = ((s + 1) / (N * 2)) * Math.PI * 2; k.quad('far', P(p.a, R, -4), P(qa, R, -4), P(qa, R + 14, q.h), P(p.a, R + 14, p.h), O4, hex); }
  const SUN = [-0.538, 0.753, 0.377], HAZE = [0.36, 0.24, 0.24];
  k.tint('far', (x, z, c, n) => { const l = 0.34 + 0.5 * Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]), t = 1 - Math.exp(-Math.max(0, Math.hypot(x, z) - 42) / 105); return c.map((v, i) => v * l * [1.1, 0.92, 0.86][i] * (1 - t) + HAZE[i] * t); });
}

/** Dựng toàn bộ hình Di Tích Cổ, mỗi lớp vật liệu một lưới. */
export function buildCoLangMeshes(): THREE.Group {
  const k = new Kit(), group = new THREE.Group();
  group.name = 'co-lang';
  ground(k);
  for (const s of SOLIDS) solid(k, s);
  for (const r of ROOFS) roof(k, r);
  details(k);
  for (const b of rimBoxes()) {   // tường bao: đá rêu, mũ ngói
    k.box('moss', b.minX, 0, b.minZ, b.maxX, b.maxY, b.maxZ, HEX.moss, { ao: 0.74, skip: 'b' });
    k.box('slate', b.minX - 0.12, b.maxY, b.minZ - 0.12, b.maxX + 0.12, b.maxY + 0.2, b.maxZ + 0.12, 0xffffff);
  }
  scenery(k);

  const mat = (l: Layer): THREE.Material => {
    if (l === 'glow') { const m = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.5, 1.5) }); m.name = 'light'; return m; }
    if (l === 'far') { const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); m.name = 'colang-far'; return m; }
    const map = l === 'atlas' ? atlas() : l in TILE ? surface(l as Tex) : null, m = new THREE.MeshLambertMaterial({ map, vertexColors: true });
    if (map) { m.emissive.setHex(GLOW_TINT[l] ?? 0xffffff); m.emissiveMap = map; m.emissiveIntensity = l === 'atlas' ? 0.16 : FILL; }
    m.name = l === 'atlas' ? 'sign' : `colang-${l}`;
    if (!map) m.userData.surface = -1;
    m.userData.roughness = l === 'royal' ? 0.42 : l === 'lacquer' ? 0.5 : l === 'bronze' || l === 'iron' ? 0.45 : l === 'gilt' ? 0.35 : l === 'slate' ? 0.8 : 0.92;
    if (l === 'bronze' || l === 'iron') m.userData.metalness = 0.55; else if (l === 'gilt') m.userData.metalness = 0.7;
    return m;
  };
  for (const l of k.layers) {
    const mesh = new THREE.Mesh(k.geometry(l)!, mat(l)), flat = l === 'glow' || l === 'far';
    mesh.name = `colang-${l}`;
    mesh.receiveShadow = !flat;
    mesh.castShadow = !flat && l !== 'grass' && l !== 'court';
    if (flat) mesh.userData.noBulletHoles = true;
    group.add(mesh);
  }
  const water = lakeWaterMaterial(0x2c4038, undefined, 0.86);
  for (const [a, b] of [[POND.x0, POND_BRIDGE.x0], [POND_BRIDGE.x1, POND.x1]]) {
    const g = new THREE.PlaneGeometry(b - a, POND.z1 - POND.z0); g.rotateX(-Math.PI / 2);
    const w = new THREE.Mesh(g, water); w.position.set((a + b) / 2, POND.water, (POND.z0 + POND.z1) / 2); w.name = 'colang-water'; w.renderOrder = 1; w.userData.noBulletHoles = true;
    w.onBeforeRender = () => { water.uniforms.uTime.value = (performance.now() / 1000) * LAKE.speed; };
    group.add(w);
  }
  return group;
}
