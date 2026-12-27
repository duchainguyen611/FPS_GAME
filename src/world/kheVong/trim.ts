import * as THREE from 'three';
import { hash, noise, type V3 } from '../saPa/kit';
import type { Forge } from './forge';
import { decal, floored, scatterPools, tracks, type Pool } from './ground';
import { CRETE, GRIT, IRON, LUMP, PAINT, WOOD, YELLOW } from './parts';
import { CROWN, WALLSIDE } from './landmarks';
import { PAVES } from './paves';
import { heap, outfit, pennants, wallAt, wire, type Own, type Side } from './props';
import { brazier, cane, coil, courses, COPPER, crystal, dim, flame, insulator, mast, moonDisc, plume, stele, sunDisc, VOLT } from './relics';
import type { Work } from './slice';
import { HALF, ringOf } from './structures';
import { lantern, ownLamp } from './style';
import { smooth } from './textures';
import { KIT, LOW } from './wares';
import type { Yard } from './yard';

/**
 * Trang trí riêng của tám sân thêm. Như props.ts: món nào cũng đứng ngoài chỗ người đi — trên hoặc sau tường lửng, trên đỉnh mỏm đá cao 3 m,
 * treo cao quá 4 m, hoặc nằm bẹt trên đất. Mỗi sân một bộ đồ (wares.ts), một vật mốc (landmarks.ts), một kiểu tường, cổng, đèn (style.ts) và một hoa văn sàn (paves.ts).
 * Màu nhấn: ngọc lam, trắng lò, vàng lục đom đóm, tím trăng, vàng lửa, băng xanh, lam điện, vàng đồng; tránh đỏ, cam của dấu báo đòn.
 */
const GHOST = 0x46d8c8, SLAG = 0xffcf52;
const JADE = [0x1f9a9a, 0x46d8c8, 0xd0fff4];
/** Vật mốc trên hai mỏm góc phía boss. */
const crowns = (yd: Yard, x: number, y: number) => corners(yd, x, y, (a, b, yaw, i) => { if (i > 1) crown(yd, a, b, yaw, (f) => CROWN[yd.id](f, i * 7 + yd.id)); });
/** Bộ đồ của sân: cột đèn, đồ trên tường, đồ thấp và vật mốc sau tường theo mã sân; `more`: món thêm ở file này. */
const wear = (yd: Yard, o: { lamps: number[]; more?: Own[]; grass?: number; cable?: [number, number] }) => outfit(yd, { lamps: o.lamps, grass: o.grass, cable: o.cable, own: KIT[yd.id].flatMap((k, i) => (o.more?.[i] ? [k, o.more[i]] : [k])), low: LOW[yd.id], lamp: (f, s, q) => ownLamp(yd, f, s, q), grand: WALLSIDE[yd.id] && { at: yd.D / 2, ...WALLSIDE[yd.id] } });

/** Dựng trên đỉnh mỏm đá tại (x, y) sân; gốc ở cao độ 3 m, +z quay về giữa sân theo `yaw` (mặc định nhìn ra lối vào). */
const crown = (yd: Yard, x: number, y: number, yaw: number, draw: (f: Forge) => void) => { const f = yd.base(y); f.at(yd.wx(x), 2.95, yd.wz(y), yaw, () => draw(f)); };
/** Bốn góc sân: gọi `draw` với toạ độ đối xứng của (x, y) và hướng nhìn vào giữa sân. */
function corners(yd: Yard, x: number, y: number, draw: (x: number, y: number, yaw: number, i: number) => void) { [[x, y], [yd.W - x, y], [x, yd.D - y], [yd.W - x, yd.D - y]].forEach(([a, b], i) => draw(a, b, Math.atan2(yd.W / 2 - a, b - yd.D / 2), i)); }

/** Lối lát đá cũ: phiến thưa dày vài phân, khuyết ngẫu nhiên, chừa chỗ đứng của máy và khối đặc. */
function paving(yd: Yard, x0: number, y0: number, x1: number, y1: number, size: number, tones: number[], miss: number, seed: number, keep: (x: number, y: number) => boolean = () => true) {
  const n = Math.round((y1 - y0) / size); for (let j = 0; j < n; j++) { const m = Math.max(1, Math.round((x1 - x0) / size)), off = j % 2 ? 0.5 : 0; for (let i = -1; i < m; i++) { const a = x0 + ((i + off) * (x1 - x0)) / m, b = a + (x1 - x0) / m, c = y0 + j * size, d = c + size, l = Math.max(x0, a), r = Math.min(x1, b), h = hash(i, j, seed); if (r - l < 0.25 || h < miss * (0.6 + noise(i * 0.4, j * 0.3, seed) * 0.8) || yd.toSolid((l + r) / 2, (c + d) / 2) < size * 0.6 || !floored(yd, (l + r) / 2, (c + d) / 2) || !keep((l + r) / 2, (c + d) / 2)) continue; const f = yd.big(c), g = 0.025, t = 0.012 + h * 0.018; f.at(yd.wx((l + r) / 2), 0, yd.wz((c + d) / 2), (h - 0.5) * 0.05, () => f.box(CRETE, -(r - l) / 2 + g, -0.02, -size / 2 + g, (r - l) / 2 - g, t, size / 2 - g, tones[Math.floor(hash(i, j, seed + 1) * tones.length)], { skip: 'b' })); } }
}
/** Rải lớp mềm (tuyết, tro, cát, lá mục) quanh (x, y): mép loang vào đất. */
function drift(yd: Yard, x: number, y: number, r: number, hex: number, k: number, seed: number, gain = 1) {
  const c = new THREE.Color(hex).multiplyScalar(gain), q = 0.8, a = (X: number, Y: number) => { const d = Math.hypot(X - x, Y - y) / r; return [c.r, c.g, c.b, smooth(1, 0.35, d + (noise(X * 0.8, Y * 0.8, seed) - 0.5) * 0.9) * smooth(1, 0.82, d) * k]; }, n = Math.ceil(r / q);
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { const X = x + i * q, Y = y + j * q, U = X + q, V = Y + q; if (X < 0.3 || Y < 0.2 || U > yd.W - 0.3 || V > yd.D - 0.2 || !floored(yd, X + q / 2, Y + q / 2)) continue; const p = [a(X, V), a(U, V), a(U, Y), a(X, Y)]; if (p.some((e) => e[3] > 0.03)) yd.big(Y).cell(GRIT, yd.wx(X), yd.wz(V), yd.wx(U), yd.wz(Y), 0.0045, p, (i + j) % 2 === 0); }
}
/** Đường ray cong chìm nền chạy qua các điểm (toạ độ sân), nổi dưới 3,5 cm: tà vẹt gỗ, hai thanh ray có mặt bóng. */
export function railPath(yd: Yard, pts: [number, number][], closed: boolean, seed: number) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, 0, y)), closed), L = curve.getLength(), n = Math.round(L / 0.78), at = curve.getSpacedPoints(n), dir = (i: number) => { const a = at[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = at[closed ? (i + 1) % n : Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; };
  for (let i = 0; i < (closed ? n : n + 1); i++) { const p = at[i], [dx, dz] = dir(i), h = hash(i, seed); if (yd.toSolid(p.x, p.z) < 0.2) continue; const f = yd.big(p.z); f.at(yd.wx(p.x), 0, yd.wz(p.z), Math.atan2(dx, -dz), () => f.box(WOOD, -1.4, -0.02, -0.12, 1.4, 0.014 + h * 0.006, 0.12, [0x6e5d4e, 0x5c4d41, 0x7d6b5a][i % 3], { rot: true, skip: 'b' })); }
  for (const m of [-1, 1]) for (let i = 0; i < n; i++) {
    const j = (i + 1) % at.length, a = at[i], b = at[j], u = dir(i), v = dir(j), f = yd.big(a.z), P = (p: THREE.Vector3, d: number[], o: number, y: number): V3 => [yd.wx(p.x - d[1] * (m + o)), y, yd.wz(p.z + d[0] * (m + o))], q = (o0: number, y0: number, o1: number, y1: number, hex: number, l: typeof IRON | 'iron' = IRON) => f.quad(l, P(a, u, o0, y0), P(b, v, o0, y0), P(b, v, o1, y1), P(a, u, o1, y1), [[0, 0], [0.78, 0], [0.78, 0.08], [0, 0.08]], hex);
    q(0.1, 0.004, 0.05, 0.034, 0x7c6456); q(-0.05, 0.034, -0.1, 0.004, 0x7c6456); q(0.05, 0.034, -0.05, 0.034, 0xb4babc, 'iron');
  }
}
/** Rãnh xỉ nóng chảy trên gờ tường lửng, đứt đoạn ở miệng hang. */
function slagGutter(yd: Yard, side: Side, y0: number, y1: number) {
  const n = Math.round((y1 - y0) / 1.2); for (let i = 0; i < n; i++) { const y = y0 + (i + 0.5) * ((y1 - y0) / n), h = (y1 - y0) / n / 2; if (!yd.clear(side, y, 3)) continue; wallAt(yd, side, y, (f) => { f.box(IRON, -h, 1.2, -0.3, h, 1.44, -0.24, 0x6d5a4e, { skip: 'ew' }); f.box(IRON, -h, 1.2, 0.06, h, 1.44, 0.12, 0x7d6656, { skip: 'ew' }); f.quad('glow', [-h, 1.38, 0.06], [h, 1.38, 0.06], [h, 1.38, -0.24], [-h, 1.38, -0.24], [[0, 0], [1, 0], [1, 1], [0, 1]], SLAG, [0.62 + hash(i, 1) * 0.3, 0.62 + hash(i + 1, 1) * 0.3, 0.8, 0.8]); if (i % 2) f.box(IRON, -0.05, 1.18, -0.34, 0.05, 1.5, 0.15, 0x5d4c42); for (let q = 0; q < 2; q++) f.lump(LUMP, (hash(i, q) - 0.5) * h * 1.6, 1.4, -0.09 + (hash(i, q, 2) - 0.5) * 0.16, 0.1, 0.05, 0.08, i * 3 + q, 0x3a2a24); }); }
}
/** Dây treo cao bắc ngang sân, đèn lồng cách đều; đầu dây buộc vào cột gỗ sau tường. */
function lanternLine(yd: Yard, y: number, H: number, sag: number, n: number, seed: number) {
  const f = yd.base(y), a: V3 = [yd.wx(-0.4), H, yd.wz(y)], b: V3 = [yd.wx(yd.W + 0.4), H + 0.3, yd.wz(y + 1.5)]; wire(f, a, b, sag, 0.018, 0x2c2320); for (const p of [a, b]) f.pipe(WOOD, [[p[0], 1.0, p[2]], [p[0], p[1] + 0.3, p[2]]], 0.1, 6, 0x6c5442);
  for (let i = 1; i <= n; i++) { const t = i / (n + 1), x = a[0] + (b[0] - a[0]) * t, h = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), z = a[2] + (b[2] - a[2]) * t, r = 0.26 + hash(i, seed) * 0.06, hue = [0xc6ee6a, 0xd4f48a, 0xb0dc58][i % 3]; f.pipe(PAINT, [[x, h, z], [x, h - 0.2, z]], 0.012, 3, 0x2c2320); f.lathe(PAINT, x, h - 0.3, z, [[0.13, 0], [0.15, 0.06], [0.05, 0.12]], 8, 0x33201c); f.lathe('glow', x, h - 0.9, z, [[0.13, 0], [r, 0.18], [r * 1.06, 0.31], [r, 0.44], [0.13, 0.62]], 8, dim(hue, 0.7)); f.lathe(PAINT, x, h - 0.96, z, [[0.05, 0], [0.14, 0.03], [0.13, 0.08]], 8, 0x33201c); f.strut(PAINT, [x, h - 0.96, z], [x, h - 1.3, z], 0.03, 0.03, 0xc23a24); }
}
/** Đèn đá đứng trên tường: chân, thớt, lồng đèn sáng, mái; cao khoảng 1,6 m trên gờ tường. */
const stoneLamp = (hex: number, lit: number): Own => ({ half: 0.5, draw: (yd, sd, y) => wallAt(yd, sd, y, (f) => { f.block(CRETE, -0.24, 1.18, -0.3, 0.24, 1.36, 0.16, 0.04, dim(hex, 0.9)); f.block(CRETE, -0.12, 1.34, -0.19, 0.12, 2.0, 0.05, 0.03, hex); f.block(CRETE, -0.3, 1.98, -0.37, 0.3, 2.12, 0.23, 0.05, hex); f.box('glow', -0.17, 2.12, -0.24, 0.17, 2.46, 0.1, lit, { skip: 'tb' }); for (const a of [-0.2, 0.2]) for (const b of [-0.27, 0.13]) f.box(CRETE, a - 0.045, 2.12, b - 0.045, a + 0.045, 2.48, b + 0.045, hex, { skip: 'tb' }); f.lathe(CRETE, 0, 2.46, -0.07, [[0.44, 0], [0.46, 0.05], [0.2, 0.26], [0.08, 0.34], [0.1, 0.42], [0, 0.5]], 4, dim(hex, 0.95)); }) });
/** Hàng bia đá sau tường. */
const steles = (n: number, hex: number): Own => ({ half: n * 0.62, draw: (yd, sd, y, q) => wallAt(yd, sd, y, (f, s) => { for (let i = 0; i < n; i++) { const h = 1.7 + hash(i, q) * 1.0; f.at((i - (n - 1) / 2) * 1.18, 1.15, -0.62 - hash(i, q, 1) * 0.3, (hash(i, q, 2) - 0.5) * 0.3, () => { f.block(CRETE, -0.52, 0, -0.26, 0.52, 0.26, 0.26, 0.05, dim(hex, 0.85), { rough: 0.05, seed: q + i }); stele(f, 0, 0.24, 0, 0.8, h, 0.18, hex, { lit: hash(i, q, 3) < 0.35 ? GHOST : undefined }); }, 0, (hash(i, q, 4) - 0.5) * 0.12); } for (let i = 0; i < 4; i++) s.lump(CRETE, (hash(i, q, 5) - 0.5) * n, 1.32, -0.2, 0.14, 0.1, 0.12, q + i, dim(hex, 0.8)); }) });
/** Gò tuyết / tinh thể sau tường. */
const iceShards: Own = { half: 1.3, draw: (yd, sd, y, q) => wallAt(yd, sd, y, (f) => { heap(f, 0, 1.15, -0.8, 1.5, 0.5, 0.6, q, 0, 0xb6c4cc); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.42 + (hash(i, q) - 0.5) * 0.3, b = hash(i, q, 1); crystal(f, x, 1.1, -0.75 - hash(i, q, 3) * 0.4, 0.2 + b * 0.2, 1.3 + b * 2.2, x * 0.35, (hash(i, q, 2) - 0.6) * 0.5, q + i); } }) };
const snowBank: Own = { half: 1.9, draw: (yd, sd, y, q) => wallAt(yd, sd, y, (f) => { heap(f, -0.5, 1.1, -0.8, 1.5, 0.75, 0.75, q, 0, 0xb8c6ce); heap(f, 0.9, 1.1, -0.7, 1.1, 0.5, 0.6, q + 3, 0, 0xaebdc6); }) };
/** Bụi trúc đỏ mọc sau tường. */
const grove: Own = { half: 1.5, draw: (yd, sd, y, q) => wallAt(yd, sd, y, (f) => { for (let i = 0; i < 6; i++) cane(f, (hash(i, q) - 0.5) * 2.4, 1.1, -0.6 - hash(i, q, 1) * 1.1, 4.6 + hash(i, q, 2) * 3.4, 0.07 + hash(i, q, 3) * 0.03, (hash(i, q, 4) - 0.5) * 1.4, 0.3 + hash(i, q, 5) * 0.8, q * 10 + i); for (let i = 0; i < 4; i++) f.lump(CRETE, (hash(i, q, 6) - 0.5) * 2.4, 1.3, -0.5 - hash(i, q, 7) * 0.5, 0.3, 0.2, 0.25, q + i, 0x7d655c); }) };
/** Gáo xỉ thép treo giá, lòng gáo đỏ rực. */
const slagPot: Own = { half: 0.95, draw: (yd, sd, y) => wallAt(yd, sd, y, (f) => { for (const m of [-1, 1]) { f.strut(IRON, [m * 0.8, 1.2, -0.75], [m * 0.72, 2.75, -0.62], 0.12, 0.12, 0x7a6254); f.strut(IRON, [m * 0.8, 1.2, 0.0], [m * 0.72, 2.75, -0.5], 0.1, 0.1, 0x6b5549); f.drum(IRON, [m * 0.58, 2.25, -0.56], [m * 0.84, 2.25, -0.56], 0.09, 8, 0x4b4440); } f.strut(IRON, [-0.86, 2.78, -0.56], [0.86, 2.78, -0.56], 0.14, 0.16, 0x86695a, true); f.lathe(IRON, 0, 1.55, -0.56, [[0.2, 0], [0.36, 0.08], [0.52, 0.62], [0.58, 0.8], [0.62, 0.84], [0.6, 0.94], [0.52, 0.92], [0.5, 0.78]], 10, 0x6a5349); f.lathe('glow', 0, 2.3, -0.56, [[0.52, 0], [0, 0.03]], 10, SLAG); for (const a of [0.8, 2.2, 3.9]) f.box('glow', Math.sin(a) * 0.55 - 0.03, 1.98, -0.56 + Math.cos(a) * 0.55 - 0.03, Math.sin(a) * 0.55 + 0.03, 2.4, -0.56 + Math.cos(a) * 0.55 + 0.03, SLAG); }) };
/** Chồng thỏi thép còn ấm. */
const ingots: Own = { half: 1.1, draw: (yd, sd, y, q) => wallAt(yd, sd, y, (f) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - (r % 2); i++) { const x = -0.8 + i * 0.4 + (r % 2) * 0.2, h = hash(i, r, q); f.block(IRON, x - 0.17, 1.24 + r * 0.19, -0.95, x + 0.17, 1.42 + r * 0.19, -0.1, 0.03, h < 0.25 ? 0xb8603a : [0x7d746c, 0x6a625c, 0x8c8078][Math.floor(h * 3)], { seed: q + i }); } }) };
/** Chiêng đồng treo khung gỗ. */
const gong: Own = { half: 1.35, draw: (yd, sd, y) => wallAt(yd, sd, y, (f) => { for (const m of [-1, 1]) { f.strut(WOOD, [m * 1.12, 1.15, -0.5], [m * 1.05, 4.1, -0.5], 0.2, 0.2, 0x6a4c3c, true); f.strut(WOOD, [m * 1.12, 1.2, -0.1], [m * 1.08, 2.2, -0.45], 0.12, 0.12, 0x5c4234); f.pipe(PAINT, [[m * 0.42, 3.95, -0.5], [m * 0.42, 3.4, -0.48]], 0.025, 4, 0x2c2320); } f.strut(WOOD, [-1.5, 4.08, -0.5], [1.5, 4.08, -0.5], 0.24, 0.22, 0x744f3c, true); f.strut(WOOD, [-1.12, 1.5, -0.5], [1.12, 1.5, -0.5], 0.14, 0.16, 0x5c4234); f.drum('bronze', [0, 2.72, -0.56], [0, 2.72, -0.44], 0.86, 20, 0x9a7244); f.drum('bronze', [0, 2.72, -0.44], [0, 2.72, -0.34], 0.2, 12, 0xc0935a); for (const r of [0.78, 0.5]) ringOf(f, 0, 2.72, -0.445, r, 0.035, 20, 0xc0935a, 0.04); }) };
/** Chồng lốp cũ chắn đường đua. */
const tyres: Own = { half: 1.1, draw: (yd, sd, y, q) => wallAt(yd, sd, y, (f) => { for (let i = 0; i < 3; i++) for (let r = 0; r < 3 + (i % 2); r++) f.lathe(LUMP, -0.75 + i * 0.75, 1.24 + r * 0.24, -0.52, [[0.2, 0.03], [0.31, 0], [0.36, 0.1], [0.36, 0.14], [0.31, 0.24], [0.2, 0.21], [0.2, 0.03]], 10, hash(i, r, q) < 0.35 ? 0xb8452a : hash(i, r, q) < 0.55 ? 0xcfc6b4 : 0x2b2c2f); }) };
/** Biển mũi tên vòng cua. */
const chevrons: Own = { half: 1.5, draw: (yd, sd, y) => wallAt(yd, sd, y, (f) => { for (const m of [-1.2, 1.2]) f.strut(IRON, [m, 1.2, -0.1], [m, 2.95, -0.1], 0.07, 0.07, 0x7d6656, true); f.box(PAINT, -1.45, 1.95, -0.08, 1.45, 2.85, -0.03, 0x25272b); for (let i = 0; i < 4; i++) { const x = -1.08 + i * 0.7, z = -0.024, U = [[0, 0], [1, 0], [1, 1], [0, 1]]; f.quad(PAINT, [x - 0.24, 2.05, z], [x + 0.02, 2.05, z], [x + 0.28, 2.4, z], [x + 0.02, 2.4, z], U, YELLOW); f.quad(PAINT, [x + 0.02, 2.4, z], [x + 0.28, 2.4, z], [x + 0.02, 2.75, z], [x - 0.24, 2.75, z], U, YELLOW); } }) };
/** Giá cuộn đồng và sứ cách điện. */
const coilRack: Own = { half: 1.2, draw: (yd, sd, y) => wallAt(yd, sd, y, (f) => { f.box(IRON, -1.1, 1.22, -0.95, 1.1, 1.36, -0.05, 0x6c6360); for (const x of [-0.72, 0, 0.72]) { coil(f, x, 1.48, -0.5, 0.31, x ? 7 : 10, 0.1); insulator(f, x, x ? 2.26 : 2.56, -0.5, 0.16, 4); f.lathe('bronze', x, x ? 2.72 : 3.02, -0.5, [[0.07, 0], [0.12, 0.09], [0.07, 0.18], [0, 0.2]], 7, COPPER); } wire(f, [-0.72, 2.9, -0.5], [0, 3.2, -0.5], 0.16, 0.018, 0x2b2a2c); wire(f, [0, 3.2, -0.5], [0.72, 2.9, -0.5], 0.16, 0.018, 0x2b2a2c); f.lathe('glow', 0, 2.48, -0.5, [[0.27, 0], [0.27, 0.05]], 10, VOLT); }) };
/** Cọc thu sét nhỏ. */
const rod: Own = { half: 0.6, draw: (yd, sd, y) => wallAt(yd, sd, y, (f) => { f.block(CRETE, -0.32, 1.18, -0.6, 0.32, 1.55, 0.04, 0.05, 0x868a94); f.pipe(IRON, [[0, 1.5, -0.28], [0, 4.2, -0.28]], 0.08, 7, 0x6c6360); insulator(f, 0, 4.15, -0.28, 0.2, 4, 0x6a4c44); coil(f, 0, 4.85, -0.28, 0.22, 5, 0.09); f.lathe('bronze', 0, 5.3, -0.28, [[0.09, 0], [0.16, 0.12], [0.05, 0.28], [0, 1.5]], 7, 0xd9a06a); }) };
/** Chảo gương mặt trời trên cột, ngửa về phía nắng. */
const sunMirror: Own = { half: 1.3, draw: (yd, sd, y, q) => wallAt(yd, sd, y, (f) => { f.block(CRETE, -0.34, 1.18, -0.9, 0.34, 1.5, -0.25, 0.05, 0x9c917c); f.pipe(IRON, [[0, 1.45, -0.58], [0, 3.1, -0.58]], 0.09, 8, 0x7a6254); for (const m of [-1, 1]) f.strut(IRON, [0, 2.3, -0.58], [m * 0.62, 3.05, -0.62], 0.06, 0.06, 0x7a6254); f.at(0, 3.25, -0.5, (hash(q, 1) - 0.5) * 0.5, () => { f.drum('bronze', [0, 0, -0.07], [0, 0, 0.0], 1.12, 22, 0x7d6540); sunDisc(f, 0, 0, 0.004, 1.02, 18, 0xbd9a5e); ringOf(f, 0, 0, 0, 1.1, 0.06, 22, 0xc9a566, 0.07); }, -0.42); }) };
/** Kệ khay đồng xếp nghiêng. */
const trays: Own = { half: 1.2, draw: (yd, sd, y, q) => wallAt(yd, sd, y, (f) => { f.box(WOOD, -1.1, 1.22, -0.8, 1.1, 1.36, -0.1, 0x6f5946, { rot: true }); for (let i = 0; i < 5; i++) f.at(-0.85 + i * 0.42, 1.95, -0.45, 1.15, () => { f.drum('bronze', [0, 0, -0.02], [0, 0, 0.02], 0.6, 16, [0xa8844e, 0x8f7044, 0xb8935a][(i + q) % 3]); ringOf(f, 0, 0, 0.02, 0.54, 0.04, 16, 0xc9a566, 0.03); }, 0, 0); }) };
/** Giàn dây leo rủ chùm hoa tím. */
const wisteria: Own = { half: 1.5, draw: (yd, sd, y, q) => wallAt(yd, sd, y, (f) => { for (const m of [-1.25, 1.25]) f.strut(WOOD, [m, 1.15, -0.3], [m, 3.7, -0.3], 0.13, 0.13, 0x5f5260, true); for (const z of [-1.1, -0.3, 0.42]) f.strut(WOOD, [-1.55, 3.74, z], [1.55, 3.74, z], 0.1, 0.1, 0x6b5d6c, true); for (let i = 0; i < 7; i++) f.strut(WOOD, [-1.4 + i * 0.46, 3.82, -1.3], [-1.4 + i * 0.46, 3.82, 0.6], 0.07, 0.07, 0x5f5260, true); const O = [0, 0], N: V3[] = [[0, 0.8, 0.6], [0, 0.8, 0.6], [0, 0.8, 0.6]]; for (let i = 0; i < 26; i++) { const x = (hash(i, q) - 0.5) * 2.9, z = -1.1 + hash(i, q, 1) * 1.6, l = 0.45 + hash(i, q, 2) * 0.75, r = 0.13 + hash(i, q, 3) * 0.06, hue = [0x9a74c8, 0xb592de, 0x7d5cae, 0xc9aeea][i % 4]; for (let j = 0; j < 4; j++) { const a = j * 1.571 + i, b = a + 1.571, A: V3 = [x + Math.sin(a) * r, 3.68, z + Math.cos(a) * r], B: V3 = [x + Math.sin(b) * r, 3.68, z + Math.cos(b) * r]; f.tri('plain', A, [x, 3.68 - l, z], B, O, O, O, hue, [1.05, 0.7, 1.05], N); f.tri('plain', B, [x, 3.68 - l, z], A, O, O, O, hue, [0.8, 0.5, 0.8], N); } } for (let i = 0; i < 18; i++) { const x = (hash(i, q, 5) - 0.5) * 3, z = -1.2 + hash(i, q, 6) * 1.8, a = hash(i, q, 7) * 6.28, r = 0.32; f.tri('plain', [x, 3.95, z], [x + Math.sin(a) * r, 3.86, z + Math.cos(a) * r], [x + Math.sin(a + 1.3) * r, 3.88, z + Math.cos(a + 1.3) * r], O, O, O, i % 3 ? 0x5a6e58 : 0x8a70ae, [1, 0.8, 0.9], N); } }) };

/** Ống khói gạch trên mỏm đá: đai thép, miệng ống đỏ, cao tới khoảng 9 m. */
function chimney(yd: Yard, x: number, y: number, h: number, seed: number) {
  crown(yd, x, y, 0, (f) => { const n = 6; f.block(CRETE, -1.0, -0.2, -1.0, 1.0, 0.5, 1.0, 0.08, 0x7c7670, { rough: 0.06, seed }); for (let i = 0; i < 4; i++) f.at(0, 0, 0, i * HALF, () => { for (let r = 0; r < n; r++) { const a = 0.78 - r * 0.045, y0 = 0.45 + (r * (h - 0.6)) / n, y1 = 0.45 + ((r + 1) * (h - 0.6)) / n; f.at(0, 0, a, 0, () => courses(f, -a, a, y0, y1, 3, 0.42, seed + i * 5 + r, [0x9c6a52, 0x8c5c48, 0xa5735a][(r + i) % 3], { deep: 0.03, ao: 1 })); f.box(IRON, -a - 0.03, y1 - 0.1, a - 0.03, a + 0.03, y1 + 0.02, a + 0.04, 0x6d5a4e, { skip: 'n' }); } }); f.block(CRETE, -0.66, h - 0.2, -0.66, 0.66, h + 0.12, 0.66, 0.06, 0x6c6058); f.box('glow', -0.36, h + 0.05, -0.36, 0.36, h + 0.135, 0.36, SLAG, { skip: 'bnsew' }); f.shade(() => f.box(CRETE, -0.62, 0, -0.62, 0.62, h, 0.62, 0)); });
}
/** Phù điêu cuối khe (mặt +z nhìn về sân): dựng trên nóc hầm nối, ngay sau cổng, để lối đi bên dưới trống. */
const finale = (yd: Yard, draw: (f: Forge) => void) => { const f = yd.base(yd.D); f.at(0, 5, yd.wz(yd.D) - 1.4, 0, () => draw(f)); };
/** Phủ tuyết lên gờ tường lửng và tường hai đầu. */
function snowCaps(yd: Yard) {
  for (const p of yd.r.pieces) { if (p.name !== 'edge' && p.name !== 'wall') continue; const long = p.d > p.w, L = long ? p.d : p.w, n = Math.max(1, Math.round(L / 1.6)); for (let i = 0; i < n; i++) { const u = -L / 2 + (i * L) / n, v = u + L / n, h = 0.07 + hash(i, p.x, p.y) * 0.09, f = yd.big(p.y), x = yd.wx(p.x), z = yd.wz(p.y), t = (long ? p.w : p.d) / 2 + 0.04; if (long) f.block(PAINT, x - t, p.top - 0.02, z + u, x + t, p.top + h, z + v, 0.05, 0xb4c2ca, { rough: 0.05, seed: i }); else f.block(PAINT, x + u, p.top - 0.02, z - t, x + v, p.top + h, z + t, 0.05, 0xb4c2ca, { rough: 0.05, seed: i }); } }
}

/** Trang trí từng sân; trả về danh sách vũng nước. */
export const TRIM: Record<number, (yd: Yard) => Work<Pool[]>> = {
  // Hầm Mộ Đá: lối phiến đá cũ, bia đứng thành hàng, chảo lửa lục trên mỏm đá
  6: function* (yd) {
    PAVES[6](yd); const T = [0x8a938a, 0x757f77, 0x99a297, 0x68726b]; paving(yd, 23.4, 1.2, 28.6, 43, 1.3, T, 0.22, 61); paving(yd, 5, 20.7, 47, 23.3, 1.3, T, 0.34, 67); for (const [x, y] of [[14, 14], [14, 30], [38, 14], [38, 30]]) drift(yd, x, y, 4.2, 0x4a5348, 0.75, x + y); yield 'trang trí';
    crowns(yd, 2.5, 2.1); corners(yd, 2.3, 1.2, (x, y, a, i) => { if (i < 2) crown(yd, x, y, a, (f) => { f.block(CRETE, -0.9, -0.3, -0.5, 0.9, 0.35, 0.5, 0.08, 0x79827a, { rough: 0.06, seed: i }); stele(f, 0, 0.3, 0, 1.45, 4.2, 0.34, 0x98a297, { lit: GHOST }); }); crown(yd, x + (x < 26 ? 2.3 : -2.3), y - (y < 22 ? 0.3 : -0.3), 0, (f) => brazier(f, 0, 0.75, 0, 0.42, i + 1, JADE, 0.9)); crown(yd, x < 26 ? 1.1 : 50.9, y < 22 ? 4.6 : 39.4, a, (f) => stele(f, 0, -0.15, 0, 0.9, 1.9, 0.24, 0x88928a)); }); yield 'trang trí';
    yield* wear(yd, { lamps: [8, 17.6, 26.4, 37], more: [steles(3, 0x8f998f), , steles(2, 0x9aa499)] as Own[], grass: 0.9 }); return scatterPools(yd, 8, 71, 8, 44, 1.1);
  },
  // Lò Trên Mây: ray nối hai toa, ống khói gạch, rãnh xỉ đỏ trên gờ tường
  7: function* (yd) {
    railPath(yd, [[14.6, 30], [21, 30], [28, 30], [35, 30], [41.4, 30]], false, 3); PAVES[7](yd); yield 'trang trí';
    tracks(yd, [[28, 0.8], [27.6, 14], [28.6, 28], [28, 47]], 21, 0.6); tracks(yd, [[28, 3], [22, 12], [15.4, 21], [12, 24.2]], 23, 0.5); tracks(yd, [[28, 3], [34, 12], [40.6, 21], [44, 24.2]], 25, 0.5); for (const [x, y] of [[12, 19], [12, 29], [44, 19], [44, 29]]) decal(yd, 'smear', x + (x < 28 ? 2.4 : -2.4), y, 2.6, 3.2, x, 0.0065, 0.9); yield 'trang trí';
    crowns(yd, 2.6, 2.4); corners(yd, 2.2, 1.6, (x, y, _, i) => { if (i < 2) chimney(yd, x, y, 6.8, i * 9 + 2); crown(yd, x < 28 ? 5.4 : 50.6, y < 24 ? 1.1 : 46.9, 0, (f) => { heap(f, 0, -0.15, 0, 1.3, 0.8, 0.8, i + 5, 0, 0x6c594d); for (let q = 0; q < 9; q++) f.lump(CRETE, (hash(q, i, 9) - 0.5) * 2, 0.12 + hash(q, i, 8) * 0.3, (hash(q, i, 7) - 0.5) * 1.1, 0.24, 0.18, 0.22, q + i * 9, q % 3 ? 0x7a6355 : 0x94583f); }); }); yield 'trang trí';
    for (const s of [-1, 1] as Side[]) slagGutter(yd, s, 9, 39.5); yield 'trang trí'; yield* wear(yd, { lamps: [9.5, 19, 29, 39], more: [slagPot, , ingots] as Own[], grass: 0.2 }); return scatterPools(yd, 6, 73, 8, 48, 1.0);
  },
  // Rừng Trúc Đỏ: trúc mọc khắp mỏm đá và sau tường, đèn lồng giăng ngang, lá rụng
  8: function* (yd) {
    PAVES[8](yd); crowns(yd, 2.5, 2.2); for (const [i, y] of [9.5, 19.5, 31, 42.5].entries()) lanternLine(yd, y, 6.4 + (i % 2) * 0.4, 0.75, 7, i); yield 'trang trí';
    const grow = (x: number, y: number, n: number, rx: number, ry: number, s: number) => crown(yd, x, y, 0, (f) => { for (let i = 0; i < n; i++) cane(f, (hash(i, s) - 0.5) * rx, -0.15, (hash(i, s, 1) - 0.5) * ry, 4.2 + hash(i, s, 2) * 3.6, 0.07 + hash(i, s, 3) * 0.035, (x < 26 ? 1 : -1) * (0.3 + hash(i, s, 4) * 1.1), (hash(i, s, 5) - 0.5) * 1.2, s * 10 + i); });
    corners(yd, 2.4, 1.6, (x, y, _, i) => { if (i < 2) grow(x, y, 11, 3.6, 2.4, i + 31); }); grow(2.4, 26, 14, 3.2, 9.5, 37); grow(49.6, 26, 14, 3.2, 9.5, 38); for (const x of [5.1, 46.9]) for (const y of [21.4, 30.6]) crown(yd, x, y, 0, (f) => { f.block(CRETE, -0.34, -0.15, -0.34, 0.34, 0.35, 0.34, 0.06, 0x7d6a62, { rough: 0.04, seed: x }); lantern(f, 0, 1.5, 0, 0.34, 0.72, 0xc6ee6a, 0x33201c); }); yield 'trang trí';
    const f0 = [0x86463a, 0x9a6240, 0x6c3c32, 0x9c7a4c], O = [0, 0]; for (let i = 0; i < 620; i++) { const x = 0.8 + hash(i, 81) * 50.4, y = 0.6 + hash(i, 82) * 50.8; if (yd.toSolid(x, y) < 0.1 || noise(x * 0.3, y * 0.3, 83) < 0.34) continue; const a = hash(i, 84) * 6.28, l = 0.09 + hash(i, 85) * 0.08, w = l * 0.34, X = yd.wx(x), Z = yd.wz(y), c = Math.cos(a), s = Math.sin(a), h = 0.012 + hash(i, 86) * 0.012, f = yd.small(y); f.quad('plain', [X - c * l, 0.01, Z - s * l], [X - s * w, h, Z + c * w], [X + c * l, 0.012, Z + s * l], [X + s * w, h, Z - c * w], [O, O, O, O], f0[i % 4], [0.8, 1, 1.1, 1]); }
    for (const [x, y, r] of [[14, 14, 5], [38, 14, 5], [14, 38, 5], [38, 38, 5], [8, 24, 4], [44, 28, 4]]) drift(yd, x, y, r, 0x5e4a3e, 0.6, x * 3 + y); yield 'trang trí';
    yield* wear(yd, { lamps: [8.4, 19, 32.6, 44], more: [grove, , grove] as Own[] }); return scatterPools(yd, 7, 77, 9, 43, 1.0);
  },
  // Hồ Trăng: lối đá trắng tím giữa hai hồ, giàn hoa tím, cổng trăng tròn đóng cuối khe
  9: function* (yd) {
    const T = [0xa39eb0, 0x8f8a9e, 0xb2adbf, 0x7f7a8e]; paving(yd, 23.6, 0.8, 32.4, 43.4, 1.45, T, 0.1, 91, (x, y) => Math.hypot(x - 28, y - 22) > 4.6); PAVES[9](yd);
    finale(yd, (f) => {
      const R = 3.15, C = 3.55, N = 26; for (const m of [-1, 1]) { f.block(CRETE, m * 3.98 - 0.5, 0, -0.6, m * 3.98 + 0.5, 7.4, 0.22, 0.12, 0xa49fb2, { ao: 0.6, rough: 0.04, seed: m + 4 }); f.block(CRETE, m * 3.98 - 0.62, 7.3, -0.7, m * 3.98 + 0.62, 7.62, 0.32, 0.08, 0xb4afc0, { seed: 5 }); f.lathe('bronze', m * 3.98, 7.6, -0.18, [[0.34, 0], [0.4, 0.2], [0.18, 0.5], [0, 0.75]], 8, 0x9d98ac); }
      f.quad(CRETE, [-3.6, 0, 0.02], [3.6, 0, 0.02], [3.6, 7.3, 0.02], [-3.6, 7.3, 0.02], [[0, 0], [7.2, 0], [7.2, 7.3], [0, 7.3]], 0x6e697e, [0.6, 0.6, 1, 1]); moonDisc(f, 0, C, 0.06, R, 0.85, 40);
      for (let i = 0; i < N; i++) { const a = (i / N) * 6.28319, b = ((i + 1) / N) * 6.28319, P = (t: number, r: number, z: number): V3 => [Math.sin(t) * r, Math.max(0.0, C + Math.cos(t) * r), z], k = 0.85 + hash(i, 7) * 0.3, U = [[0, 0], [0.8, 0], [0.8, 0.5], [0, 0.5]], h = 0xb0abbe; f.quad(CRETE, P(b, R + 0.12, 0.34), P(b, R + 0.62, 0.3), P(a, R + 0.62, 0.3), P(a, R + 0.12, 0.34), U, h, [k, k, k, k]); f.quad(CRETE, P(a, R + 0.12, 0.34), P(a, R + 0.12, 0.04), P(b, R + 0.12, 0.04), P(b, R + 0.12, 0.34), U, h, [k * 0.8, k * 0.55, k * 0.55, k * 0.8]); f.quad(CRETE, P(b, R + 0.62, 0.3), P(b, R + 0.62, 0), P(a, R + 0.62, 0), P(a, R + 0.62, 0.3), U, h, [k * 0.9, k * 0.7, k * 0.7, k * 0.9]); }
      f.block(CRETE, -4.8, 7.55, -0.8, 4.8, 8.0, 0.36, 0.12, 0xb4afc0, { rough: 0.03, seed: 9 }); for (const m of [-1, 1]) f.at(m * 4.7, 7.9, -0.2, 0, () => f.block(CRETE, -0.28, 0, -0.4, 0.28, 0.7, 0.4, 0.14, 0xa49fb2), 0, -m * 0.55); f.shade(() => f.box(CRETE, -4.4, 0, -0.5, 4.4, 7.9, 0.1, 0));
    }); yield 'trang trí';
    yield* wear(yd, { lamps: [5, 16.4, 27.6, 38.6], more: [wisteria, stoneLamp(0xa39eb0, 0xcbb8ff), wisteria] }); return [];
  },
  // Trường Đua Lửa: vòng ray bầu dục, nhánh rẽ vào bãi cát, chiêng, cờ, rãnh lửa
  10: function* (yd) {
    PAVES[10](yd); railPath(yd, Array.from({ length: 24 }, (_, i): [number, number] => { const a = (i / 24) * 6.28319; return [32 + Math.sin(a) * 18.6, 24 - Math.cos(a) * 17.4]; }), true, 5); railPath(yd, [[14.4, 17.6], [13.2, 20], [12.0, 22.6], [11.2, 25]], false, 7); yield 'trang trí';
    drift(yd, 10.6, 25.4, 4, 0xd8b27a, 1, 3); for (const [x, y, r] of [[32, 24, 6], [32, 7, 5], [32, 41, 5], [51, 24, 5], [20, 14, 4], [44, 34, 4]]) drift(yd, x, y, r, 0x40332b, 0.75, x + y); tracks(yd, [[32, 0.8], [31.4, 14], [32.6, 28], [32, 47]], 31, 0.6); tracks(yd, [[24, 22], [32, 25], [40, 22], [46, 24], [40, 27], [32, 23], [24, 26], [18, 24], [24, 22]], 33, 0.4); yield 'trang trí';
    crowns(yd, 5.2, 4.0); corners(yd, 5.4, 3.4, (x, y, _, i) => { if (i < 2) crown(yd, x, y, 0, (f) => { f.block(CRETE, -0.8, -0.3, -0.8, 0.8, 0.6, 0.8, 0.1, 0x7a6b61, { rough: 0.06, seed: i }); brazier(f, 0, 1.0, 0, 0.95, i + 2); }); crown(yd, x < 32 ? 13.6 : 50.4, y < 24 ? 1.3 : 46.7, 0, (f) => { heap(f, 0, -0.1, 0, 1.5, 0.7, 0.8, i + 3, 0, 0x6c594d); for (let q = 0; q < 8; q++) f.lump(CRETE, (hash(q, i, 9) - 0.5) * 2.3, 0.1 + hash(q, i, 8) * 0.25, (hash(q, i, 7) - 0.5) * 1.1, 0.26, 0.2, 0.24, q + i * 9, 0x7a6558); flame(f, 0.2, 0.46, 0, 0.34, 1.0, i + 4); }); }); yield 'trang trí';
    pennants(yd.big(12), [yd.wx(-0.3), 6.6, yd.wz(12.4)], [yd.wx(64.3), 6.9, yd.wz(11)], 1.0, 4); pennants(yd.big(37), [yd.wx(-0.3), 6.8, yd.wz(36)], [yd.wx(64.3), 6.5, yd.wz(37.4)], 1.0, 6); for (const [x, y] of [[-0.3, 12.4], [64.3, 11], [-0.3, 36], [64.3, 37.4]]) yd.big(y).pipe(WOOD, [[yd.wx(x), 1, yd.wz(y)], [yd.wx(x), 7.1, yd.wz(y)]], 0.09, 6, 0x6a4c3c); yield 'trang trí';
    for (const s of [-1, 1] as Side[]) slagGutter(yd, s, 19.5, 28.5); yield* wear(yd, { lamps: [19.8, 24, 28.2], more: [chevrons, tyres, gong], grass: 0.5 }); return [];
  },
  // Mỏ Băng: tuyết phủ gờ tường và nền, tinh thể mọc sau tường
  11: function* (yd) {
    PAVES[11](yd); snowCaps(yd); for (const [x, y, r, k] of [[4, 4, 5, 1], [48, 5, 5, 1], [4, 44, 5, 1], [48, 43, 5, 1], [13, 16, 5, 1], [39, 16, 5, 1], [13, 32, 5, 1], [39, 32, 5, 1], [8, 24, 4.2, 0.9], [44, 24, 4.2, 0.9], [26, 12, 4.4, 0.6], [22, 36, 4, 0.7], [31, 27, 3.6, 0.6], [26, 45, 4, 0.8], [20, 22, 3, 0.5]]) drift(yd, x, y, r, 0xe2eaf2, k * 0.95, x * 2 + y, 1.5); yield 'trang trí';
    tracks(yd, [[26, 0.8], [25.4, 14], [26.8, 30], [26, 47]], 41, 0.7); yield 'trang trí';
    for (const [x, y, w] of [[26, 0.3, 14], [26, 47.7, 14]] as const) for (let i = 0; i < 22; i++) { const u = (hash(i, y) - 0.5) * w, l = 0.25 + hash(i, y, 1) * 0.7; if (Math.abs(u) > 4.1) continue; yd.big(y).lathe(PAINT, yd.wx(x + u), 4.14 - l, yd.wz(y) + (y < 9 ? 0.33 : 0.02), [[0, 0], [0.04, l * 0.6], [0.075, l]], 5, 0xc9e6f2); } yield 'trang trí';
    corners(yd, -0.6, 5.5, (x, y, _, i) => { const f = yd.base(Math.max(0, y)), X = yd.wx(x), Z = yd.wz(y); for (let q = 0; q < 5; q++) crystal(f, X + (hash(q, i) - 0.5) * 1.6 * 0.6, 0.9, Z + (q - 2) * 0.62, 0.36 + hash(q, i, 1) * 0.3, 3.2 + hash(q, i, 2) * 3, (x < 26 ? 1 : -1) * hash(q, i, 3) * 0.5, (q - 2) * 0.35, i * 9 + q); }); yield 'trang trí';
    yield* wear(yd, { lamps: [6, 19.2, 28.8, 42], more: [iceShards, snowBank], grass: 0 }); return [];
  },
  // Trạm Sét: cáp căng giữa bốn trụ, cột thu sét trên mỏm đá, tấm thép che mương cáp
  12: function* (yd) {
    const top = 4 + 2.6 + 1.5, P: [number, number][] = [[28, 13], [42, 24], [28, 35], [14, 24]], f = yd.base(24), at = ([x, y]: [number, number], dx: number, h = top): V3 => [yd.wx(x) + dx, h, yd.wz(y)];
    P.forEach((a, i) => { const b = P[(i + 1) % 4]; for (const o of [-0.14, 0.14]) wire(f, at(a, o), at(b, o), 0.55 + o, 0.022, 0x24262b); }); corners(yd, 2.4, 1.4, (x, y, _, i) => { crown(yd, x, y, 0, (g) => { g.block(CRETE, -1.0, -0.3, -1.0, 1.0, 0.3, 1.0, 0.1, 0x7d818b, { rough: 0.06, seed: i }); mast(g, 0, 0.3, 0, 6.2, i); }); const n = P[i < 2 ? 0 : 2], m = P[x < 28 ? 3 : 1]; for (const q of [n, m]) wire(f, [yd.wx(x), 3.25 + 3.1 + 1.5, yd.wz(y)], at(q, 0), 0.8, 0.02, 0x24262b); }); yield 'trang trí';
    const plate = (x0: number, y0: number, x1: number, y1: number) => { const X = Math.abs(x1 - x0) > Math.abs(y1 - y0), L = X ? x1 - x0 : y1 - y0, n = Math.round(Math.abs(L) / 1.2); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, w = Math.abs(L) / n / 2 - 0.02; if (yd.toSolid(x, y) < 0.05) continue; const g = yd.big(y), a = X ? w : 0.42, b = X ? 0.42 : w; g.box(IRON, yd.wx(x) - a, -0.01, yd.wz(y) - b, yd.wx(x) + a, 0.022, yd.wz(y) + b, [0x6d6a68, 0x5f5d5c, 0x787472][i % 3], { skip: 'b' }); for (const m of [-1, 1]) g.sheet(PAINT, X ? [yd.wx(x), 0.0235, yd.wz(y) + m * 0.36] : [yd.wx(x) + m * 0.36, 0.0235, yd.wz(y)], X ? [w * 0.9, 0, 0] : [0.035, 0, 0], X ? [0, 0, -0.035] : [0, 0, -w * 0.9], [0, 0, 1, 1], i % 2 ? YELLOW : 0x25272b, 0.8); } };
    plate(12, 16, 12, 24); plate(12, 32, 12, 24.6); plate(44, 16, 44, 24); plate(44, 32, 44, 24.6); plate(15.8, 24, 26, 24); plate(40.2, 24, 30, 24); plate(28, 15, 28, 22.8); plate(28, 33, 28, 25.2); for (const [x, y] of P) drift(yd, x, y, 3.6, 0x34363d, 0.8, x + y); PAVES[12](yd); yield 'trang trí';
    yield* wear(yd, { lamps: [9.5, 19, 28.8, 39], more: [coilRack, rod], grass: 0.4, cable: [COPPER, 5.35] }); return scatterPools(yd, 8, 79, 8, 48, 1.15);
  },
  // Sân Mặt Trời: ray vàng nắng, gương đồng trên tường, cổng mặt trời đóng cuối khe
  13: function* (yd) {
    const T = [0xb8a888, 0xa39474, 0xc6b692, 0x948666]; paving(yd, 17.2, 0.8, 22.8, 37.4, 1.4, T, 0.16, 97, (x, y) => Math.hypot(x - 20, y - 19.4) > 3.3); PAVES[13](yd); for (const y of [11, 24]) { railPath(yd, [[4.6, y], [10, y], [16, y]], false, y); railPath(yd, [[24, y], [30, y], [35.4, y]], false, y + 1); }
    { const f = yd.base(19); f.at(0, 0.03, yd.wz(19.4), 0, () => { ringOf(f, 0, 0, 0, 2.35, 0.08, 36, 0xa88a56, 0.012); ringOf(f, 0, 0, 0, 1.55, 0.05, 30, 0xa88a56, 0.012); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28319, w = 0.12, P = (t: number, r: number): V3 => [Math.sin(t) * r, Math.cos(t) * r, 0.01]; f.tri('bronze', P(a - w, 1.62), P(a + w, 1.62), P(a, i % 2 ? 2.0 : 2.24), [0, 0], [1, 0], [0, 1], 0xa88a56); f.tri('bronze', P(a + w, 1.62), P(a - w, 1.62), P(a, i % 2 ? 2.0 : 2.24), [0, 0], [1, 0], [0, 1], 0xa88a56); } }, -HALF); }
    finale(yd, (f) => {
      for (const m of [-1, 1]) { f.block(CRETE, m * 3.95 - 0.55, 0, -0.6, m * 3.95 + 0.55, 6.6, 0.24, 0.12, 0xb09f7e, { ao: 0.6, rough: 0.04, seed: m + 4 }); for (const y of [1.2, 3.2, 5.2]) f.box('bronze', m * 3.95 - 0.57, y, -0.3, m * 3.95 + 0.57, y + 0.2, 0.275, 0x9a7c4c); f.block(CRETE, m * 3.95 - 0.7, 6.5, -0.7, m * 3.95 + 0.7, 6.9, 0.36, 0.1, 0xc0b08c, { seed: 6 }); }
      f.box('bronze', -3.45, 0, -0.1, 3.45, 6.7, 0.03, 0x6f5a38, { skip: 'n', ao: 0.7 }); f.box(IRON, -0.05, 0, 0.0, 0.05, 6.7, 0.07, 0x4b3d2c, { skip: 'n' }); for (const y of [0.5, 5.9]) f.box('bronze', -3.45, y, 0, 3.45, y + 0.22, 0.09, 0x9a7c4c, { skip: 'n' }); for (let i = 0; i < 12; i++) for (const y of [0.61, 6.01]) f.lathe('bronze', -3.2 + i * 0.582, y - 0.06, 0.09, [[0.07, 0], [0.05, 0.1], [0, 0.12]], 6, 0xc9a566);
      sunDisc(f, 0, 3.4, 0.05, 2.75, 28, 0xbd9a5e); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.28319, b = ((i + 1) / 20) * 6.28319, c: V3 = [0, 3.4, 0.32], p = (t: number): V3 => [Math.sin(t) * 0.62, 3.4 + Math.cos(t) * 0.62, 0.28]; f.tri('glow', c, p(b), p(a), [0, 0], [0, 0], [0, 0], 0xffb648, [1, 0.7, 0.7]); } ringOf(f, 0, 3.4, 0.2, 0.68, 0.07, 24, 0xc9a566, 0.1);
      f.block(CRETE, -4.9, 6.85, -0.9, 4.9, 7.3, 0.42, 0.12, 0xc0b08c, { rough: 0.03, seed: 9 }); for (let i = 0; i < 7; i++) { const u = (i - 3) * 0.95; plume(f, u, 7.2, -0.1, 3.4 - Math.abs(i - 3) * 0.42, 0.42, u * 0.42, 0xbd9a5e); } f.shade(() => f.box(CRETE, -4.4, 0, -0.5, 4.4, 7.2, 0.1, 0));
    }); yield 'trang trí';
    for (const m of [-1, 1]) for (let i = 0; i < 3; i++) { const f = yd.base(yd.D), x = m * (8 + i * 3.6); f.at(x, 2.0, yd.wz(yd.D) - 0.35, 0, () => { f.block(CRETE, -0.4, -0.1, -0.3, 0.4, 0.4, 0.3, 0.06, 0xb09f7e); plume(f, 0, 0.35, 0, 3.6 - i * 0.5, 0.4, m * 0.3, 0xbd9a5e); }); } yield 'trang trí';
    yield* wear(yd, { lamps: [3.2, 15, 23.8, 34.6], more: [sunMirror, , trays] as Own[], grass: 0.4 }); return scatterPools(yd, 3, 83, 4, 36, 0.9);
  },
};
