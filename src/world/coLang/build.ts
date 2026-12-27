import * as THREE from 'three';
import { buildFlames, type Fire, type Halo, type Plume } from '../flame';
import { LAKE } from '../lakeWater';
import { hash, Kit, noise, NORMAL, type Face, type Layer, type V3 } from '../saPa/kit';
import { aged, hazed, type Age } from './aging';
import { buildGlims, type Pool, type Swarm } from './glim';
import { ALTAR, CAGE, CL, DECK, GRILLES, HALL, HUTS, hutDoor, hutWindows, MOUND, POND, POND_BRIDGE, rimBoxes, ROOFS, solidBoxes, SOLIDS, TOWER, type Skin, type Solid } from './layout';
import { leafTexture, pineTexture } from './leaves';
import { grassField, HAZE, inPond, litter, lotusPond, mistGeometry, mountains, plumeria, scenery, wallGap } from './nature';
import { rimCap, roof } from './roofs';
import { BARK, block, coping, FINE, LEAF, LITTER, oldLime, oldRoof, oldStone, oldWood, PINE, quadN, sheet, smooth, tube, turn, type Weather } from './shape';
import { dropNoise, skin3, type SkinId } from './skins';
import { ATLAS, atlas, SIGNS } from './textures';
import { pondWater } from './water';

/**
 * Hình map Di Tích Cổ (đặc tả Đại Dịch mục 7, 12): khu lăng tẩm hoàn toàn hư cấu lúc chạng vạng, không chép công trình có thật (người dùng 2026-12-25).
 * Mọi khối lấy thẳng số đo ở layout.ts (cùng nguồn với hộp va chạm); chi tiết thêm chỉ nhô vài cm hoặc nằm trên 3 m.
 * Ảnh bề mặt: skins.ts; lá: leaves.ts; mái: roofs.ts; cây, hồ, núi: nature.ts; phong hoá, sương rừng: aging.ts; nước: water.ts; vũng sáng, đom đóm: glim.ts; lửa: ../flame.ts.
 */
const LAYER: Record<Skin, Layer> = { stone: 'stone', moss: 'moss', brick: 'brick', plaster: 'plaster', wood: 'deck', lacquer: 'lacquer', bronze: 'bronze', paving: 'court', planks: 'deck' };
/** Màu nhân lên ảnh: ảnh đã mang màu thật của vật liệu nên để gần trắng. */
const W = 0xffffff, STONE = 0xe6e2d6, PALE = 0xd8d4c6, RED = 0xf2e6e0, POST = 0xc8b4aa, DARK = 0x86726a, GOLD = 0xc89a48;
/** Pha lê xanh, đèn lồng, nến (hư cấu); nhân màu để bloom bắt được. */
const CRYSTAL = 0x7fe6e0, LAMP = 0xffb45a, WARM = 0xffa24c;
/** Sáng bù (phần của màu ảnh) cho mặt khuất: chạng vạng vẫn đọc được dáng người. */
export const FILL = 0.07;

const fires: Fire[] = [], halos: Halo[] = [], plumes: Plume[] = [], pools: Pool[] = [], swarms: Swarm[] = [];
const bar = (k: Kit, l: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number, o: Parameters<Kit['box']>[8] = {}) => k.box(l, x0, y0, z0, x1, y1, z1, hex, o);
const FACES = ['n', 's', 'e', 'w'] as Face[];

/** Cụm nến cháy dở: thân sáp cao thấp, một quầng ấm chung và vũng sáng dưới chân. */
function candles(k: Kit, x: number, y: number, z: number, n: number, sp = 0.16) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + x, d = sp * Math.sqrt(i / n) * 1.2, h = 0.05 + hash(i, x, 3) * 0.1, r = 0.018 + hash(i, z, 4) * 0.01, cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d;
    turn(k, 'plain', cx, y, cz, [[r * 1.4, 0], [r, 0.025], [r * 0.94, h], [0, h]], 6, 0xd8ccb0); fires.push({ kind: 'candle', x: cx, y: y + h + 0.002, z: cz, w: 0.036, h: 0.075, seed: i * 0.37 + x });
  }
  halos.push({ x, y: y + 0.14, z, r: 0.55, hex: WARM, k: 0.3, flick: 1 }); pools.push({ x, y: y + 0.008, z, r: 0.75, hex: WARM, k: 0.22, flick: 1 });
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
/** Cầu thang: mỗi bậc nhiều phiến đá bo mũi; thành bậc dốc liền, mặt trên đá thanh, đầu thành cuộn mây. */
function stairs(k: Kit, s: Solid) {
  const { axis, up, n } = s.stairs!, X = axis === 'x';
  if (!s.lift) {
    for (const b of solidBoxes(s)) coping(k, 'granite', b.minX, b.minZ, b.maxX, b.maxZ, Math.max(s.y0, b.maxY - 0.5), b.maxY, STONE, 1.05, { c: 0.028, skip: X ? (up > 0 ? 'be' : 'bw') : up > 0 ? 'bs' : 'bn' });
    // Lõi dưới bậc: chỉ lộ hai bên khi thang không có thành
    k.box('moss', s.x0 + 0.02, s.y0, s.z0 + 0.02, s.x1 - 0.02, s.y0 + 0.01, s.z1 - 0.02, STONE, { skip: 'b' });
    const run = ((X ? s.x1 - s.x0 : s.z1 - s.z0) / n), hi = (i: number) => s.y0 + ((s.y1 - s.y0) * (i + 1)) / n - 0.5;
    for (let i = 0; i < n; i++) { const y = hi(i); if (y <= s.y0) continue; const a = up > 0 ? (X ? s.x0 : s.z0) + run * i : (X ? s.x1 : s.z1) - run * (i + 1); if (X) k.box('moss', a, s.y0, s.z0 + 0.01, a + run, y, s.z1 - 0.01, STONE, { skip: 'tbew' }); else k.box('moss', s.x0 + 0.01, s.y0, a, s.x1 - 0.01, y, a + run, STONE, { skip: 'tbns' }); }
    return;
  }
  const lo = X ? s.x0 : s.z0, hi = X ? s.x1 : s.z1, a0 = X ? s.z0 : s.x0, a1 = X ? s.z1 : s.x1, st = (s.y1 - s.y0) / n, e = 0.03, th = 0.13;
  const yLo = s.y0 + st * 0.5 + s.lift, yHi = s.y1 + st * 0.5 + s.lift, [ya, yb] = up > 0 ? [yLo, yHi] : [yHi, yLo], P = (t: number, y: number, a: number): V3 => (X ? [t, y, a] : [a, y, t]), M = Math.max(2, Math.round((hi - lo) / 1.1));
  for (const side of [1, -1]) {
    const a = side > 0 ? a1 : a0, o: V3 = X ? [0, 0, side] : [side, 0, 0], N = [o, o, o, o], uv = (v: V3) => [(X ? v[0] : v[2]) + side * 0.7, v[1]];
    for (let i = 0; i < M; i++) {
      const t0 = lo + ((hi - lo) * i) / M, t1 = lo + ((hi - lo) * (i + 1)) / M, y0 = ya + ((yb - ya) * i) / M, y1 = ya + ((yb - ya) * (i + 1)) / M, q = [P(t0, s.y0, a), P(t1, s.y0, a), P(t1, y1 - th, a), P(t0, y0 - th, a)], b = a + side * e, r = [P(t0, y0 - th, b), P(t1, y1 - th, b), P(t1, y1 - 0.012, b), P(t0, y0 - 0.012, b)], w = [P(t0, y0 - 0.012, b), P(t1, y1 - 0.012, b), P(t1, y1, a - side * 0.012), P(t0, y0, a - side * 0.012)], up2: V3 = [0, 1, 0];
      quadN(k, 'moss', q, q.map(uv), N, STONE); quadN(k, 'granite', r, r.map(uv), N, STONE); quadN(k, 'granite', w, w.map(uv), [o, o, up2, up2], STONE);
      quadN(k, 'granite', [P(t0, y0 - th, a), P(t1, y1 - th, a), r[1], r[0]], [[0, 0], [1, 0], [1, 0.1], [0, 0.1]], [[0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]], 0x8c8878);
    }
  }
  const top = curbTop(s);
  k.quad('granite', ...top.pts, top.uv, STONE);
  for (const [t, y] of [[lo, ya], [hi, yb]]) { const q = t === lo ? -1 : 1, f: Face = X ? (q < 0 ? 'w' : 'e') : q < 0 ? 'n' : 's'; k.panel('moss', f, X ? t : (a0 + a1) / 2, X ? (a0 + a1) / 2 : t, s.y0, y, a1 - a0, 0, [0, 0, a1 - a0, y - s.y0], STONE); }
  // Đầu thành: cuộn mây đá
  const f = up > 0 ? lo : hi, c = P(f + up * 0.17, (up > 0 ? ya : yb), (a0 + a1) / 2), r = Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = -2 + t * 6.4, m = 0.14 * (1 - t * 0.66); const u = Math.cos(a) * m * -up; return (X ? [c[0] + u, c[1] + 0.13 + Math.sin(a) * m, c[2]] : [c[0], c[1] + 0.13 + Math.sin(a) * m, c[2] + u]) as V3; });
  tube(k, 'granite', r, r.map((_, i) => 0.055 * (1 - i * 0.06)), 7, STONE, 1, true);
}

function rail(k: Kit, s: Solid) {
  const X = s.x1 - s.x0 > s.z1 - s.z0, a = X ? s.x0 : s.z0, b = X ? s.x1 : s.z1, m = X ? (s.z0 + s.z1) / 2 : (s.x0 + s.x1) / 2, n = Math.max(1, Math.round((b - a) / 1.3));
  const pw = X ? 0.05 : 0.054;   // hai lan can gặp nhau ở góc dùng chung chỗ trụ: một trụ to hơn 4 mm để mặt không trùng (nháy)
  const put = (l: Layer, t0: number, t1: number, y0: number, y1: number, h: number, hex: number) => { const rot = t1 - t0 > y1 - y0, skip = rot ? (t1 - t0 > b - a - 0.02 ? '' : X ? 'ew' : 'ns') : 'tb'; if (X) bar(k, l, t0, s.y0 + y0, m - h, t1, s.y0 + y1, m + h, hex, { rot, skip }); else bar(k, l, m - h, s.y0 + y0, t0, m + h, s.y0 + y1, t1, hex, { rot, skip }); };
  const A = a + 0.004, B = b - 0.004;   // đầu thanh thụt vào sau mặt trụ
  put('lacquer', A, B, 0.86, 0.945, 0.06, W); put('lacquer', A, B, 0.93, 0.955, 0.075, RED); put('lacquer', A, B, 0.1, 0.17, 0.045, RED); put('lacquer', A, B, 0.66, 0.71, 0.04, RED);
  for (let i = 0; i <= n; i++) { const t = a + 0.05 + ((b - a - 0.1) * i) / n, c: V3 = X ? [t, s.y0 + 0.95, m] : [m, s.y0 + 0.95, t]; put('lacquer', t - pw, t + pw, 0, 0.94, pw, POST); turn(k, 'gilt', c[0], c[1], c[2], [[0.03, 0], [0.045, 0.025], [0, 0.07]], 5, GOLD); }
  for (let i = 0; i < n; i++) {   // ô chữ thọ cách điệu
    const t0 = a + 0.1 + ((b - a - 0.1) * i) / n, w = (b - a - 0.1) / n - 0.1;
    for (const u of [0.2, 0.4, 0.6, 0.8]) put('lacquer', t0 + w * u - 0.014, t0 + w * u + 0.014, 0.17, 0.66, 0.016, RED);
    put('gilt', t0 + w * 0.4, t0 + w * 0.6, 0.4, 0.43, 0.02, GOLD); put('lacquer', t0, t0 + w, 0.54, 0.56, 0.014, POST); put('lacquer', t0, t0 + w, 0.27, 0.29, 0.014, POST);
  }
}

function parapet(k: Kit, s: Solid) {
  const X = s.x1 - s.x0 > s.z1 - s.z0;
  block(k, 'moss', s.x0, s.y0, s.z0, s.x1, s.y1 - 0.14, s.z1, STONE, { skip: 'tb', c: 0.02 }); coping(k, 'granite', s.x0 - 0.03, s.z0 - 0.03, s.x1 + 0.03, s.z1 + 0.03, s.y1 - 0.14, s.y1, STONE, 1.1);
  // Ô thoáng: hốc sâu, nan đá bắt chéo, viên men xanh ở giữa (hoa văn hư cấu)
  const a = X ? s.x0 : s.z0, b = X ? s.x1 : s.z1, n = Math.max(1, Math.floor((b - a) / 0.62)), w = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const c = a + (i + 0.5) * w, y0 = s.y0 + 0.26, y1 = s.y1 - 0.24, my = (y0 + y1) / 2, q = w * 0.33;
    for (const e of [-1, 1]) {
      const f: Face = X ? (e < 0 ? 'n' : 's') : e < 0 ? 'w' : 'e', p = X ? (e < 0 ? s.z0 : s.z1) : e < 0 ? s.x0 : s.x1, o = NORMAL[f], G = (d: number, y: number, h = 0.018): V3 => [(X ? c + d : p) + o[0] * h, y, (X ? p : c + d) + o[2] * h];
      k.panel('plain', f, X ? c : p, X ? p : c, y0, y1, w * 0.7, 0.006, [0, 0, 1, 1], 0x1c1f1d);
      for (const [d0, h0, d1, h1, o2] of [[-q, y0, q, y1, 0.018], [q, y0, -q, y1, 0.022], [-q - 0.02, y0, q + 0.02, y0, 0.026], [-q - 0.02, y1, q + 0.02, y1, 0.026]]) tube(k, FINE, [G(d0, h0, o2), G(d1, h1, o2)], [0.026, 0.026], 3, PALE);
      k.lathe('plain', ...G(0, my - 0.05, 0.02), [[0.012, 0], [0.062, 0.05], [0.012, 0.1]], 4, 0x4f8f88);
    }
  }
}

/** Tượng lính gác hư cấu: áo choàng trùm đầu xếp nếp, mắt pha lê, hai tay chống trường đao đá. Vừa trong hộp 0,84 × 0,84 × 2,1 m. */
function statue(k: Kit, s: Solid) {
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, f = x < 0 ? 1 : -1, H = 0xe4e2d8, yaw = f > 0 ? Math.PI / 2 : -Math.PI / 2;
  block(k, 'granite', s.x0, 0, s.z0, s.x1, 0.16, s.z1, STONE, { skip: 'b', c: 0.02 }); turn(k, 'granite', x, 0.16, z, [[0.4, 0], [0.4, 0.03], [0.35, 0.05], [0.35, 0.08], [0.38, 0.1]], 20, STONE);
  const folds = (a: number, t: number) => 1 + (0.045 * Math.cos(a * 11) + 0.03 * Math.cos(a * 5 + 1.3)) * (1 - smooth(t, 0.5, 0.86)) - 0.1 * Math.exp(-((Math.abs(((a + 3.1416) % 6.2832) - 3.1416)) ** 2) * 9) * (1 - t);
  turn(k, 'granite', x, 0.26, z, [[0.36, 0], [0.365, 0.04], [0.33, 0.16], [0.29, 0.36], [0.255, 0.6], [0.245, 0.8], [0.262, 0.98], [0.3, 1.1], [0.3, 1.18], [0.24, 1.29], [0.13, 1.37], [0.1, 1.4]], 21, H, { wrap: 1, sz: 0.94, fold: folds, yaw, v: 1 });
  for (const e of [-1, 1]) {   // khăn choàng vai hai lớp, tay áo rộng khoanh trước ngực
    tube(k, 'granite', [[x - f * 0.02, 1.44, z + e * 0.2], [x + f * 0.05, 1.32, z + e * 0.31], [x + f * 0.17, 1.17, z + e * 0.25], [x + f * 0.29, 1.12, z + e * 0.07]], [0.1, 0.105, 0.095, 0.085], 9, H, 1, true);
    tube(k, 'granite', [[x + f * 0.2, 1.14, z + e * 0.2], [x + f * 0.22, 0.94, z + e * 0.2], [x + f * 0.2, 0.74, z + e * 0.17]], [0.085, 0.07, 0.02], 8, H, 1);
    k.box('glow', x + (f > 0 ? 0.135 : -0.15), 1.735, z + e * 0.042 - 0.017, x + (f > 0 ? 0.15 : -0.135), 1.757, z + e * 0.042 + 0.017, CRYSTAL);
  }
  turn(k, 'granite', x, 1.5, z, [[0.24, 0], [0.25, 0.05], [0.19, 0.1]], 18, H, { sz: 1.06 });
  turn(k, 'granite', x - f * 0.03, 1.56, z, [[0.17, 0], [0.185, 0.08], [0.185, 0.2], [0.165, 0.32], [0.11, 0.42], [0.045, 0.5], [0, 0.53]], 20, H, { yaw, fold: (a, t) => 1 + 0.12 * Math.cos(a) * (1 - t) * (t > 0.1 ? 1 : 0.4) });
  turn(k, 'plain', x + f * 0.055, 1.62, z, [[0, 0], [0.09, 0.03], [0.115, 0.1], [0.1, 0.2], [0, 0.26]], 12, 0x14181a, { sx: 0.8, sz: 0.94 });
  // Trường đao: lưỡi, chắn tay, chuôi
  block(k, 'granite', x + (f > 0 ? 0.3 : -0.345), 0.26, z - 0.05, x + (f > 0 ? 0.345 : -0.3), 1.0, z + 0.05, PALE, { c: 0.018 }); tube(k, 'granite', [[x + f * 0.322, 1.02, z - 0.15], [x + f * 0.322, 1.0, z], [x + f * 0.322, 1.02, z + 0.15]], [0.026, 0.036, 0.026], 7, H, 1, true); tube(k, 'granite', [[x + f * 0.322, 1.02, z], [x + f * 0.322, 1.34, z]], [0.026, 0.024], 7, H, 1, true); turn(k, 'granite', x + f * 0.322, 1.33, z, [[0.02, 0], [0.042, 0.03], [0.03, 0.065], [0, 0.075]], 9, H);
}

function urn(k: Kit, s: Solid) {   // vạc đồng bốn chân đựng than, khói hương mảnh
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2;
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.7854, c = Math.cos(a), w = Math.sin(a), P = (r: number, y: number): V3 => [x + c * r, y, z + w * r]; tube(k, 'bronze', [P(0.56, 0), P(0.6, 0.06), P(0.5, 0.22), P(0.5, 0.42), P(0.56, 0.56)], [0.1, 0.075, 0.055, 0.075, 0.11], 9, W, 1, true); const h = [P(0.68, 0.76), P(0.8, 0.86), P(0.8, 1.02), P(0.68, 1.1), P(0.62, 1.0)]; if (i % 2) tube(k, 'bronze', h, h.map(() => 0.028), 7, W, 1, true); }
  turn(k, 'bronze', x, 0.32, z, [[0.1, 0], [0.3, 0.03], [0.5, 0.13], [0.64, 0.3], [0.69, 0.46], [0.66, 0.58], [0.68, 0.61], [0.74, 0.63], [0.745, 0.67], [0.7, 0.7], [0.64, 0.69], [0.61, 0.6], [0.52, 0.5], [0, 0.46]], 24, W, { wrap: 3 });
  for (const [r, y] of [[0.672, 0.34], [0.69, 0.4]]) turn(k, 'gilt', x, 0.32 + y, z, [[r - 0.01, 0], [r + 0.016, 0.012], [r - 0.01, 0.024]], 24, 0x8a7440);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; turn(k, 'bronze', x + Math.cos(a) * 0.672, 0.79, z + Math.sin(a) * 0.672, [[0.012, 0], [0.034, 0.014], [0.034, 0.034], [0.012, 0.048]], 6, 0xd8c890); }
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.13 + (i % 3) * 0.13; tube(k, 'plain', [[x + Math.cos(a) * r, 0.8, z + Math.sin(a) * r], [x + Math.cos(a + 0.5) * r * 0.6, 0.96, z + Math.sin(a + 0.5) * r * 0.6]], [0.035, 0.025], 5, 0x1c1512, 1, true); }
  fires.push({ kind: 'bowl', x, y: 0.88, z, w: 0.84, h: 0.46, k: 0.85, seed: x }); plumes.push({ x, y: 1.3, z, size: 0.8, rise: 4.6, n: 9, alpha: 0.17, hex: 0x9aa0ac, wind: [0.24, 0.1] });
  halos.push({ x, y: 1.1, z, r: 1.7, hex: WARM, k: 0.3, flick: 1 }); pools.push({ x, y: 0.02, z, r: 3.6, hex: 0xff8f3c, k: 0.3, flick: 1 });
}

function stele(k: Kit, s: Solid) {   // bia trên bệ sen, trán bia vòm, chóp pha lê (hư cấu)
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, H = STONE;
  block(k, 'granite', s.x0, 0, s.z0, s.x1, 0.2, s.z1, H, { skip: 'b' });
  turn(k, 'granite', x, 0.2, z, [[0.78, 0], [0.78, 0.07], [0.7, 0.1], [0.68, 0.18], [0.74, 0.24], [0.74, 0.28], [0, 0.29]], 28, PALE, { sx: 0.98, sz: 0.76, fold: (a, t) => (t > 0.3 && t < 0.72 ? 1 + 0.035 * Math.abs(Math.cos(a * 7)) : 1) });
  block(k, 'granite', x - 0.55, 0.47, z - 0.13, x + 0.55, 2.0, z + 0.13, H, { c: 0.02, skip: 'tb' });
  const N = 12, A = (i: number): V3 => { const a = Math.PI * (i / N); return [x + Math.cos(a) * 0.6, 2.0 + Math.sin(a) * 0.34, 0]; };
  for (let i = 0; i < N; i++) { const a = A(i), b = A(i + 1), P = (v: V3, d: number): V3 => [v[0], v[1], z + d * 0.15], n = (v: V3): V3 => [(v[0] - x) / 0.6, (v[1] - 2) / 0.34 + 0.01, 0]; quadN(k, 'granite', [P(a, -1), P(b, -1), P(b, 1), P(a, 1)], [[i * 0.1, 0], [i * 0.1 + 0.1, 0], [i * 0.1 + 0.1, 0.3], [i * 0.1, 0.3]], [n(a), n(b), n(b), n(a)], H); for (const d of [-1, 1]) { const o: V3 = [0, 0, d], c: V3 = [x, 2.0, z + d * 0.15]; quadN(k, 'granite', [c, P(a, d), P(b, d), c], [c, a, b, c].map((v) => [v[0], v[1]]), [o, o, o, o], H); } }
  for (const d of [-1, 1]) for (let i = 0; i < 3; i++) turn(k, 'granite', x + (i - 1) * 0.32, 2.06 + (i === 1 ? 0.03 : 0), z + d * 0.15, [[0.015, 0], [0.06, 0.03], [0.06, 0.08], [0.015, 0.11]], 8, PALE, { sz: 0.5 });
  k.lathe('glow', x, 2.33, z, [[0.05, 0], [0.075, 0.05], [0, 0.16]], 6, CRYSTAL);
  for (const f of ['n', 's'] as Face[]) k.panel('atlas', f, x, f === 'n' ? z - 0.13 : z + 0.13, 0.58, 1.99, 0.96, 0.006, ATLAS.stele);
  for (const d of [-1, 1]) candles(k, x + d * 0.34, 0.2, z + d * (s.z1 - s.z0) * 0.42, 4, 0.12);
}

function bell(k: Kit, s: Solid) {
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, y = s.y0;
  turn(k, 'bronze', x, y, z, [[0.6, 0], [0.69, 0], [0.69, 0.05], [0.65, 0.12], [0.6, 0.26], [0.575, 0.5], [0.56, 0.85], [0.53, 1.1], [0.45, 1.28], [0.3, 1.42], [0.12, 1.49], [0, 1.5]], 26, W, { wrap: 3 });
  turn(k, 'bronze', x, y + 0.02, z, [[0.6, 0], [0.55, 0.3], [0.5, 0.9], [0, 1.2]].reverse(), 20, 0x5a5444, { wrap: 2 });
  for (const [h, r] of [[0.28, 0.598], [0.33, 0.592], [0.88, 0.556], [0.93, 0.553], [1.12, 0.522]]) turn(k, 'bronze', x, y + h, z, [[r - 0.008, 0], [r + 0.016, 0.012], [r - 0.008, 0.026]], 26, 0xd8cc9a);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.2832 + 0.785, c = Math.cos(a), w = Math.sin(a); turn(k, 'bronze', x + c * 0.57, y + 0.56, z + w * 0.57, [[0.05, 0], [0.09, 0.03], [0.09, 0.1], [0.05, 0.13]], 12, 0xe0d4a4); tube(k, 'bronze', [[x + Math.cos(a + 0.785) * 0.585, y + 0.36, z + Math.sin(a + 0.785) * 0.585], [x + Math.cos(a + 0.785) * 0.558, y + 0.86, z + Math.sin(a + 0.785) * 0.558]], [0.014, 0.014], 5, 0xd8cc9a); }
  tube(k, 'bronze', Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [x + Math.cos(a) * 0.17, y + 1.42 + Math.sin(a) * 0.3, z] as V3; }), Array(9).fill(0.05), 8, W);
  bar(k, 'lacquer', TOWER.x0 + 0.3, 5.92, z - 0.12, TOWER.x1 - 0.3, 6.2, z + 0.12, POST, { rot: true }); tube(k, 'iron', [[x, y + 1.7, z], [x, 5.95, z]], [0.028, 0.028], 6, 0x4a4236);
}

function lantern(k: Kit, s: Solid) {   // đèn đá: bệ sen, thân thắt, lồng đèn giấy, mái nón
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, H = STONE;
  turn(k, 'granite', x, 0, z, [[0.24, 0], [0.24, 0.07], [0.2, 0.1], [0.215, 0.15], [0.14, 0.22], [0.105, 0.32], [0.095, 0.6], [0.11, 0.86], [0.2, 0.96], [0.235, 1.04], [0.19, 1.13], [0, 1.13]], 13, H);
  k.box('glow', x - 0.115, 1.14, z - 0.115, x + 0.115, 1.49, z + 0.115, LAMP, { skip: 'tb' });
  for (const a of [-1, 1]) for (const b of [-1, 1]) block(k, 'granite', x + a * 0.145 - 0.032, 1.12, z + b * 0.145 - 0.032, x + a * 0.145 + 0.032, 1.5, z + b * 0.145 + 0.032, H, { c: 0.01, skip: 'tb' });
  for (const [a, b] of [[0, 1], [1, 0]]) for (const e of [-1, 1]) for (const y of [1.14, 1.3, 1.46]) k.box('plain', x - 0.115 * a - 0.006 * b + e * 0.118 * b, y, z - 0.115 * b - 0.006 * a + e * 0.118 * a, x + 0.115 * a + 0.006 * b + e * 0.118 * b, y + 0.016, z + 0.115 * b + 0.006 * a + e * 0.118 * a, 0x2a2018);
  turn(k, 'granite', x, 1.49, z, [[0.2, 0], [0.24, 0.015], [0.24, 0.05], [0.17, 0.1], [0.1, 0.19], [0.06, 0.24], [0.085, 0.29], [0, 0.4]], 13, H, { fold: (a, t) => (t < 0.5 ? 1 + 0.03 * Math.abs(Math.cos(a * 3)) : 1) });
  halos.push({ x, y: 1.32, z, r: 0.95, hex: WARM, k: 0.26, flick: 0.5 }); pools.push({ x, y: 0.016, z, r: 2.6, hex: WARM, k: 0.26, flick: 0.5 });
}

/** Bồn đá quanh gốc cây, đất và cỏ thấp trong bồn. */
function planter(k: Kit, s: Solid) {
  const w = 0.17, [x0, z0, x1, z1, h] = [s.x0, s.z0, s.x1, s.z1, s.y1];
  block(k, 'moss', x0 + 0.03, 0, z0 + 0.03, x1 - 0.03, h - 0.12, z1 - 0.03, STONE, { skip: 'tb', c: 0.02 });
  for (const [a, c, b, d] of [[x0, z0, x1, z0 + w], [x0, z1 - w, x1, z1], [x0, z0 + w, x0 + w, z1 - w], [x1 - w, z0 + w, x1, z1 - w]]) coping(k, 'granite', a, c, b, d, h - 0.13, h, STONE, 0.8);
  sheet(k, 'grass', [x0 + w, h - 0.04, z1 - w], [x1 - w, h - 0.04, z1 - w], [x0 + w, h - 0.04, z0 + w], [0, 1, 0], (p) => [p[0] * 1.3, p[2] * 1.3], 0xc8c0b0, 0.5);
}

function screen(k: Kit, s: Solid) {   // bình phong đá: đế tạc, lòng chạm, mũ ngói nhỏ
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2;
  coping(k, 'granite', s.x0, s.z0, s.x1, s.z1, 0, 0.2, STONE, 1.4, { skip: 'b' }); coping(k, 'granite', s.x0 + 0.06, s.z0 + 0.08, s.x1 - 0.06, s.z1 - 0.08, 0.2, 0.36, PALE, 1.2, { skip: 'b' });
  block(k, 'stone', s.x0 + 0.2, 0.36, s.z0 + 0.16, s.x1 - 0.2, 2.16, s.z1 - 0.16, STONE, { skip: 'tbew' });   // hai đầu nằm trong trụ: trùng mặt với trụ thì hình nháy
  for (const e of [s.x0 + 0.1, s.x1 - 0.36]) block(k, 'granite', e, 0.36, s.z0 + 0.1, e + 0.26, 2.16, s.z1 - 0.1, STONE, { skip: 'tb' });
  coping(k, 'granite', s.x0, s.z0 + 0.03, s.x1, s.z1 - 0.03, 2.14, 2.27, STONE, 1.1);
  for (const d of [-1, 1]) { const o: V3 = [0, 0.94, d * 0.34]; quadN(k, 'royal', [[s.x0 + 0.05, 2.27, z + d * 0.44], [s.x1 - 0.05, 2.27, z + d * 0.44], [s.x1 - 0.05, 2.46, z], [s.x0 + 0.05, 2.46, z]], [[0.05, 0], [0.05, 0], [0.45, 0.24], [0.45, 0.24]], [o, o, o, o], W); for (let i = 0; i < 34; i++) { const c = s.x0 + 0.12 + (i * (s.x1 - s.x0 - 0.24)) / 33; tube(k, 'royal', [[c, 2.29, z + d * 0.46], [c, 2.47, z + d * 0.02]], [0.04, 0.04], 5, W, 0.5); } }
  tube(k, 'granite', [[s.x0 - 0.02, 2.53, z], [s.x0 + 0.2, 2.47, z], [x, 2.46, z], [s.x1 - 0.2, 2.47, z], [s.x1 + 0.02, 2.53, z]], [0.03, 0.055, 0.055, 0.055, 0.03], 7, PALE, 1, true);
  for (const f of ['n', 's'] as Face[]) { const p = f === 'n' ? s.z0 + 0.16 : s.z1 - 0.16, d = f === 'n' ? -1 : 1; k.panel('atlas', f, x, p, 0.5, 2.06, 5.7, 0.008, ATLAS.screen); for (const [y0, y1] of [[0.4, 0.47], [2.08, 2.14]]) k.box('granite', s.x0 + 0.36, y0, Math.min(p, p + d * 0.035), s.x1 - 0.36, y1, Math.max(p, p + d * 0.035), STONE); }
  for (const e of [-2.9, -0.9, 1.3, 2.7]) candles(k, x + e, 0.2, s.z0 + 0.04 + 0.05, 3 + ((e * 7) & 1), 0.05);
}

function tomb(k: Kit, s: Solid) {   // bệ thờ, quách đá, bửu thành: đế – cổ thắt – mặt bệ
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, X = s.x1 - s.x0, D = s.z1 - s.z0, h = s.y1 - s.y0, l = LAYER[s.skin], hex = s.skin === 'lacquer' ? RED : W, cap = h * 0.12, big = s.skin === 'stone' ? 'granite' : l;
  block(k, big, s.x0, s.y0, s.z0, s.x1, s.y0 + cap, s.z1, hex, { skip: 'b' }); block(k, big, s.x0 + 0.05, s.y0 + cap, s.z0 + 0.05, s.x1 - 0.05, s.y0 + cap * 1.6, s.z1 - 0.05, hex, { skip: 'b' });
  block(k, l, s.x0 + 0.1, s.y0 + cap, s.z0 + 0.1, s.x1 - 0.1, s.y1 - cap, s.z1 - 0.1, hex, { skip: 'tb' }); block(k, big, s.x0 + 0.05, s.y1 - cap * 1.5, s.z0 + 0.05, s.x1 - 0.05, s.y1 - cap, s.z1 - 0.05, hex, { skip: 't' }); block(k, big, s.x0, s.y1 - cap, s.z0, s.x1, s.y1, s.z1, hex, { c: 0.03 });
  const y0 = s.y0 + cap * 1.6 + 0.03, ph = h - cap * 3.1 - 0.06;
  for (const f of FACES) { const ns = f === 'n' || f === 's', w = Math.min(ph, (ns ? X : D) - 0.3); k.panel('atlas', f, f === 'e' ? s.x1 - 0.1 : f === 'w' ? s.x0 + 0.1 : x, f === 'n' ? s.z0 + 0.1 : f === 's' ? s.z1 - 0.1 : z, y0, y0 + ph, w, 0.008, ATLAS.drum); }
  if (s.skin === 'lacquer') {   // hương án: chỉ vàng, lư hương, chân nến, nến
    for (const y of [s.y0 + cap + 0.01, s.y1 - cap - 0.03]) for (const f of FACES) { const ns = f === 'n' || f === 's'; k.panel('gilt', f, f === 'e' ? s.x1 - 0.05 : f === 'w' ? s.x0 + 0.05 : x, f === 'n' ? s.z0 + 0.05 : f === 's' ? s.z1 - 0.05 : z, y, y + 0.022, (ns ? X : D) - 0.1, 0.004, [0, 0, 1, 1], GOLD); }
    turn(k, 'bronze', x, s.y1, z, [[0.12, 0], [0.09, 0.03], [0.17, 0.08], [0.2, 0.16], [0.15, 0.24], [0.17, 0.29], [0.13, 0.29], [0, 0.25]], 20, W, { wrap: 2 });
    for (let i = 0; i < 7; i++) tube(k, 'plain', [[x + (i - 3) * 0.02, s.y1 + 0.24, z + ((i * 5) % 3 - 1) * 0.02], [x + (i - 3) * 0.032, s.y1 + 0.5, z + ((i * 5) % 3 - 1) * 0.03]], [0.004, 0.003], 3, 0x8a3a28);
    plumes.push({ x, y: s.y1 + 0.5, z, size: 0.22, rise: 1.3, n: 6, alpha: 0.2, hex: 0xb4bac4, wind: [0.06, 0.04] });
    for (const e of [-1, 1]) if (X > 1.8) { const cx = x + e * 0.75; turn(k, 'bronze', cx, s.y1, z, [[0.1, 0], [0.09, 0.02], [0.03, 0.05], [0.024, 0.16], [0.04, 0.2], [0.024, 0.25], [0.08, 0.33], [0.075, 0.34], [0, 0.33]], 12, 0xe8dca0); turn(k, 'plain', cx, s.y1 + 0.33, z, [[0.026, 0], [0.024, 0.13], [0, 0.128]], 8, 0xc2402c); fires.push({ kind: 'candle', x: cx, y: s.y1 + 0.46, z, w: 0.05, h: 0.12 }); halos.push({ x: cx, y: s.y1 + 0.52, z, r: 0.7, hex: WARM, k: 0.34, flick: 1 }); candles(k, x + e * 1.45, s.y1, z + 0.2, 5, 0.16); }
    if (X <= 1.8) candles(k, x + 0.45, s.y1, z, 5, 0.14);
    pools.push({ x, y: s.y1 + 0.006, z, r: Math.min(1.1, D * 0.8), hex: WARM, k: 0.22, flick: 1 });
  } else { candles(k, x - X * 0.3, s.y1, z + D * 0.24, 5, 0.16); if (X > 2) candles(k, x + X * 0.32, s.y1, z - D * 0.2, 4, 0.14); }
}

/** Hòm gỗ bậc nhảy: nẹp sẫm, mặt trên sơn đỏ viền vàng để nhìn xa biết là nhảy lên được. */
function crate(k: Kit, s: Solid) {
  const e = 0.09, d = 0.02, n = Math.max(1, Math.round((s.y1 - s.y0) / 0.9)), h = (s.y1 - s.y0) / n;
  k.box('planks', s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, W, { skip: 'b' });
  for (const x of [s.x0, s.x1]) for (const z of [s.z0, s.z1]) { const a = x < s.x1 ? x - d : x - e, c = z < s.z1 ? z - d : z - e; bar(k, 'lacquer', a, s.y0, c, a + e + d, s.y1 + 0.004, c + e + d, DARK, { skip: 'b' }); }
  for (let i = 0; i < n; i++) for (const y of [s.y0 + h * i + 0.012, s.y0 + h * (i + 1) - e]) {   // mỗi hòm một cặp nẹp ngang, hở khe giữa hai hòm chồng
    for (const z of [s.z0 - d, s.z1]) bar(k, 'lacquer', s.x0 + e, y, z, s.x1 - e, y + e - 0.012, z + d, DARK, { rot: true, skip: z < s.z0 ? 'sew' : 'new' });
    for (const x of [s.x0 - d, s.x1]) bar(k, 'lacquer', x, y, s.z0 + e, x + d, y + e - 0.012, s.z1 - e, DARK, { rot: true, skip: x < s.x0 ? 'ens' : 'wns' });
  }
  for (let i = 0; i < n; i++) for (const f of FACES) {   // miếng đồng khoá hòm, đinh góc
    const ns = f === 'n' || f === 's', cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, y = s.y0 + h * (i + 0.5) - 0.1, px = ns ? cx : f === 'e' ? s.x1 : s.x0, pz = ns ? (f === 's' ? s.z1 : s.z0) : cz;
    k.panel('bronze', f, px, pz, y, y + 0.2, 0.2, 0.012, [0, 0, 0.2, 0.2], 0xf0dc9c); k.panel('plain', f, px, pz, y + 0.07, y + 0.13, 0.045, 0.014, [0, 0, 1, 1], 0x1a1410);
  }
  bar(k, 'gilt', s.x0 + 0.07, s.y1, s.z0 + 0.07, s.x1 - 0.07, s.y1 + 0.008, s.z1 - 0.07, GOLD, { skip: 'b' });
  bar(k, 'lacquer', s.x0 + 0.13, s.y1 + 0.004, s.z0 + 0.13, s.x1 - 0.13, s.y1 + 0.014, s.z1 - 0.13, W, { skip: 'b' });
}
/** Bệ đá cao: chân và gờ mũ đá sáng, mặt lát. */
function plinth(k: Kit, s: Solid) {
  const d = 0.05;
  block(k, 'moss', s.x0, s.y0, s.z0, s.x1, s.y1 - 0.2, s.z1, W, { skip: 'tb', step: 0.9, shift: s.x0 * 0.37 });
  for (const [a, c, b, e] of [[s.x0 - d, s.z0 - d, s.x1 + d, s.z0 + 0.2], [s.x0 - d, s.z1 - 0.2, s.x1 + d, s.z1 + d], [s.x0 - d, s.z0 + 0.2, s.x0 + 0.2, s.z1 - 0.2], [s.x1 - 0.2, s.z0 + 0.2, s.x1 + d, s.z1 - 0.2]]) { coping(k, 'granite', a, c, b, e, s.y0, s.y0 + 0.26, STONE, 0.9, { skip: 'b' }); coping(k, 'granite', a, c, b, e, s.y1 - 0.2, s.y1, STONE, 0.85); }
  sheet(k, 'court', [s.x0 + 0.2, s.y1 - 0.004, s.z1 - 0.2], [s.x1 - 0.2, s.y1 - 0.004, s.z1 - 0.2], [s.x0 + 0.2, s.y1 - 0.004, s.z0 + 0.2], [0, 1, 0], (p) => [p[0], p[2]], W, 0.8);
}

/**
 * Bục nhảy của chín tuyến parkour: thân đá, bốn nẹp đồng ở góc, đai đồng dưới mũ, mặt lát có viền vàng và sao tám cánh để nhìn xa biết là nhảy lên được.
 * Hình nằm trọn trong hộp va chạm, chi tiết nhô tối đa 1 cm.
 */
function leapPad(k: Kit, s: Solid) {
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, X = s.x1 - s.x0, D = s.z1 - s.z0, i = 0.05, y = s.y1;
  block(k, 'moss', s.x0 + i, s.y0, s.z0 + i, s.x1 - i, y - 0.2, s.z1 - i, STONE, { skip: 'tb', step: 0.75, shift: s.x0 * 0.37 });
  coping(k, 'granite', s.x0, s.z0, s.x1, s.z1, s.y0, s.y0 + 0.2, STONE, 0.9, { skip: 'b' });
  for (const a of [-1, 1]) for (const b of [-1, 1]) {   // nẹp đồng góc và miếng ốp vàng dưới mũ
    const cx = a < 0 ? s.x0 + 0.02 : s.x1 - 0.13, cz = b < 0 ? s.z0 + 0.02 : s.z1 - 0.13;
    block(k, 'bronze', cx, s.y0 + 0.2, cz, cx + 0.11, y - 0.25, cz + 0.11, 0xc89a5c, { skip: 'tb', c: 0.012 });
    bar(k, 'gilt', cx - 0.012, y - 0.36, cz - 0.012, cx + 0.122, y - 0.3, cz + 0.122, GOLD);
  }
  block(k, 'bronze', s.x0 + 0.02, y - 0.25, s.z0 + 0.02, s.x1 - 0.02, y - 0.17, s.z1 - 0.02, 0xc89a5c, { skip: 'tb', c: 0.012 });
  coping(k, 'granite', s.x0, s.z0, s.x1, s.z1, y - 0.17, y, PALE, 0.85);
  // Viền vàng chìm sát mép và hoa văn giữa mặt bục
  const e = 0.13, t = 0.045, h = 0.007;
  for (const [a, c, b, d] of [[s.x0 + e, s.z0 + e, s.x1 - e, s.z0 + e + t], [s.x0 + e, s.z1 - e - t, s.x1 - e, s.z1 - e], [s.x0 + e, s.z0 + e + t, s.x0 + e + t, s.z1 - e - t], [s.x1 - e - t, s.z0 + e + t, s.x1 - e, s.z1 - e - t]]) bar(k, 'gilt', a, y, c, b, y + h, d, 0xf0c468, { skip: 'b' });
  const R = Math.min(X, D) * 0.2, up: V3 = [0, 1, 0];
  for (let n = 0; n < 8; n++) {
    const a = (n / 8) * 6.28319, P = (q: number, r: number): V3 => [x + Math.sin(q) * r, y + h, z + Math.cos(q) * r];
    quadN(k, 'gilt', [P(a, R * 0.28), P(a + 0.2, R * 0.6), P(a, R), P(a - 0.2, R * 0.6)], [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], [up, up, up, up], 0xf0c468);
  }
}

/** Cột sơn son: tảng đá sen, thân phình nhẹ, đai mây thếp vàng gần đỉnh và chân. */
function pillar(k: Kit, s: Solid) {
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, h = s.y1 - s.y0, r = (s.x1 - s.x0) / 2;
  if (s.skin !== 'lacquer') return;   // thân cây: plumeria() vẽ
  turn(k, 'granite', x, s.y0, z, [[r, 0], [r, 0.07], [r * 0.97, 0.13], [r * 0.82, 0.19]], 12, PALE);
  turn(k, 'lacquer', x, s.y0 + 0.17, z, [[r * 0.8, 0], [r * 0.84, h * 0.3], [r * 0.82, h * 0.62], [r * 0.76, h - 0.17]], 16, W, { wrap: 2 });
  for (const [y, b] of [[0.42, 0.035], [h - 0.72, 0.035]]) turn(k, 'gilt', x, s.y0 + y, z, [[r * 0.8, 0], [r * 0.9, b * 0.5], [r * 0.8, b]], 10, 0x9c7838);
  for (const [y0, y1, q] of [[0.25, 0.42, 0.835], [h - 0.69, h - 0.3, 0.8]]) for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28319, b = ((i + 1) / 16) * 6.28319, P = (t: number, y: number): V3 => [x + Math.sin(t) * r * (q + 0.015), s.y0 + y, z + Math.cos(t) * r * (q + 0.015)], N = (t: number): V3 => [Math.sin(t), 0, Math.cos(t)], [u0, v0, u1, v1] = ATLAS.band, U = (t: number) => u0 + (u1 - u0) * (t / 16); k.quad('atlas', P(a, y0), P(b, y0), P(b, y1), P(a, y1), [[U(i), v0], [U(i + 1), v0], [U(i + 1), v1], [U(i), v1]], W, [1, 1, 1, 1], [N(a), N(b), N(b), N(a)]); }
}

/** Vài viên gạch xô lệch lồi khỏi mặt tường 1,5–3,5 cm. */
function looseBricks(k: Kit, s: Solid) {
  for (const f of FACES) {
    const ns = f === 'n' || f === 's', o = NORMAL[f], a = ns ? s.x0 : s.z0, L = ns ? s.x1 - s.x0 : s.z1 - s.z0, p = f === 'n' ? s.z0 : f === 's' ? s.z1 : f === 'w' ? s.x0 : s.x1, n = Math.round(L * (s.y1 - s.y0) * 0.45); if (L < 0.8) continue;
    for (let i = 0; i < n; i++) {
      const t = a + 0.16 + hash(i, p, 81) * (L - 0.32), y = s.y0 + 0.1 + Math.floor(hash(i, a, 82) * ((s.y1 - s.y0 - 0.4) / 0.126)) * 0.126, d = 0.014 + hash(i, p, 83) * 0.022, w = 0.115 + hash(i, a, 84) * 0.015, q = [0.15 + 0.3 * ((hash(i, 85) * 10) | 0), 0.15 + 0.3 * ((hash(i, 86) * 10) | 0)], hex = hash(i, p, 87) < 0.3 ? 0x8c6250 : 0xc08468;
      const P = (e: number, h: number, g: number): V3 => { const r = (hash(i, e + 2, 88) - 0.5) * 0.01; return ns ? [t + e * w, y + h * 0.05 + r, p + o[2] * (g ? d : -0.01)] : [p + o[0] * (g ? d : -0.01), y + h * 0.05 + r, t + e * w]; }, U = (e: number, h: number) => [q[0] + e * 0.1, q[1] + h * 0.045];
      quadN(k, 'court', [P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], [U(-1, -1), U(1, -1), U(1, 1), U(-1, 1)], [o, o, o, o], hex);
      for (const [A, B, m] of [[[-1, 1], [1, 1], [0, 1, 0]], [[-1, -1], [1, -1], [0, -1, 0]], [[-1, -1], [-1, 1], ns ? [-1, 0, 0] : [0, 0, -1]], [[1, -1], [1, 1], ns ? [1, 0, 0] : [0, 0, 1]]] as [number[], number[], V3][]) quadN(k, 'court', [P(A[0], A[1], 0), P(B[0], B[1], 0), P(B[0], B[1], 1), P(A[0], A[1], 1)], [U(A[0], A[1]), U(B[0], B[1]), U(B[0] * 0.8, B[1] * 0.8), U(A[0] * 0.8, A[1] * 0.8)], [m, m, m, m], hex, m[1] < 0 ? [0.4, 0.4, 0.6, 0.6] : [0.7, 0.7, 1, 1]);
    }
  }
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
    case 'tree': planter(k, s); plumeria(k, s); return;
    case 'screen': screen(k, s); return;
    case 'tomb': tomb(k, s); return;
    case 'crate': crate(k, s); return;
    case 'plinth': plinth(k, s); return;
    case 'leap': leapPad(k, s); return;
  }
  if (s.round) { pillar(k, s); return; }
  const l = LAYER[s.skin], low = s.y0 < 0.05, w = s.x1 - s.x0, d = s.z1 - s.z0, h = s.y1 - s.y0, thin = Math.min(w, d), sk = low ? 'b' : '', X = w >= d;
  if (s.skin === 'planks') { block(k, l, s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, W, { c: 0.01, step: 1.6 }); return; }
  if (s.skin === 'stone' && thin < 0.3) { block(k, 'granite', s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, PALE, { skip: sk, c: 0.02 }); return; }   // cột góc cũi
  if (s.skin === 'plaster') {
    block(k, l, s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, W, { skip: sk, c: 0.012, step: 0.8 });
    if (low && (w > 0.8 || d > 0.8)) { const u = X ? 0 : 0.004, e = 0.035 + u, r = Math.min(0.3, thin / 2); for (const [a, c, b, g] of [[s.x0 - e, s.z0 - e, s.x1 + e, s.z0 + r], [s.x0 - e, s.z1 - r, s.x1 + e, s.z1 + e], [s.x0 - e, s.z0 + r, s.x0 + r, s.z1 - r], [s.x1 - r, s.z0 + r, s.x1 + e, s.z1 - r]]) if (b - a > 0.05 && g - c > 0.05) coping(k, 'granite', a, c, b, g, 0, 0.42 + u, STONE, 1.1, { skip: 'b', c: 0.02 }); }
    if (s.y1 > 4) for (const [y, e, t] of [[s.y1 - 0.22, 0.06, 0.1], [s.y1 - 0.42, 0.035, 0.05]]) block(k, 'granite', s.x0 - e, y, s.z0 - e, s.x1 + e, y + t, s.z1 + e, PALE, { c: 0.02 });   // gờ chỉ dưới mái cổng
    return;
  }
  if (s.skin === 'lacquer') {   // vách, khám thờ, sập: ván sơn đóng khung, chỉ vàng
    block(k, l, s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, 0xd8c8c0, { skip: sk, c: 0.02, step: 1 }); const e = 0.022;
    for (const y of [s.y0 + 0.02, s.y1 - 0.12]) block(k, l, s.x0 - e, y, s.z0 - e, s.x1 + e, y + 0.1, s.z1 + e, POST, { c: 0.01 });
    for (const y of [s.y0 + 0.13, s.y1 - 0.15]) for (const f of FACES) k.panel('gilt', f, f === 'e' ? s.x1 : f === 'w' ? s.x0 : (s.x0 + s.x1) / 2, f === 'n' ? s.z0 : f === 's' ? s.z1 : (s.z0 + s.z1) / 2, y, y + 0.022, f === 'n' || f === 's' ? w : d, 0.006, [0, 0, 1, 1], GOLD);
    if (h < 1.2) for (const f of ['n', 's'] as Face[]) for (const e2 of [-0.5, 0.5]) k.panel('atlas', f, (s.x0 + s.x1) / 2 + e2 * w * 0.48, f === 'n' ? s.z0 : s.z1, s.y0 + 0.2, s.y1 - 0.2, Math.min(h - 0.4, w * 0.4), 0.007, ATLAS.drum);
    return;
  }
  // Đá, gạch: thân khối xây + phiến mũ rời; khối lát mặt thì gờ phiến quanh mép
  const cap = Math.min(0.13, h * 0.2), over = 0.035, shift = (s.x0 * 0.31 + s.z0 * 0.17) % 3;
  if (s.top) {
    const r = 0.36; block(k, l, s.x0, s.y0, s.z0, s.x1, s.y1 - 0.16, s.z1, W, { skip: 'tb', step: 1, shift });   // mặt đáy vẽ riêng ở dưới, vẽ hai lần là nháy
    for (const [i, [a, c, b, g]] of [[s.x0 - over, s.z0 - over, s.x1 + over, s.z0 + r], [s.x0 - over, s.z1 - r, s.x1 + over, s.z1 + over], [s.x0 - over, s.z0 + r, s.x0 + r, s.z1 - r], [s.x1 - r, s.z0 + r, s.x1 + over, s.z1 - r]].entries()) coping(k, 'granite', a, c, b, g, s.y1 - 0.16 - i * 0.004, s.y1 - (i === 3 ? 0.012 : 0), STONE, 1.1, { c: 0.024 });   // mỗi cạnh lệch vài mm: sàn ghép nhiều mảnh không trùng mặt
    sheet(k, LAYER[s.top], [s.x0 + r, s.y1 - 0.004, s.z1 - r], [s.x1 - r, s.y1 - 0.004, s.z1 - r], [s.x0 + r, s.y1 - 0.004, s.z0 + r], [0, 1, 0], (p) => [p[0], p[2]], W, 1);
    if (!low) k.box(l, s.x0, s.y0, s.z0, s.x1, s.y0 + 0.01, s.z1, 0xb0aca0, { skip: 'tnsew' });
    return;
  }
  if (s.skin === 'brick') looseBricks(k, s);
  const flush = h > 3.3 || !low && s.y0 > 2.4 && thin > 1.3;   // chiếu nghỉ cao, trần hầm: mặt đi lại, không mũ nhô
  block(k, l, s.x0, s.y0, s.z0, s.x1, flush ? s.y1 : s.y1 - cap, s.z1, W, { skip: flush ? sk : sk + 't', c: 0.03, step: 1, shift });
  if (!flush) coping(k, 'granite', s.x0 - over, s.z0 - over, s.x1 + over, s.z1 + over, s.y1 - cap - (X ? 0 : 0.004) - (Math.abs(Math.round(s.z0 * 7)) % 3) * 0.0085, s.y1 + 0.003, STONE, X || d > 0.6 ? 0.95 : 0.6);
  if (low && h > 2) { const e = 0.04; coping(k, FINE, s.x0 - e, s.z0 - e, s.x1 + e, s.z1 + e, 0, 0.24, 0xc4c0b0, 1.2, { skip: 'bt', c: 0.02 }); }
}

// ───────────── Chi tiết riêng từng công trình ─────────────

/** Hoành phi: tấm gỗ sơn, khung vàng, treo trên lối. */
function sign(k: Kit, t: (typeof SIGNS)[number], f: Face, x: number, z: number, y: number, w: number) {
  const h = (w * 200) / 1024, [nx, , nz] = NORMAL[f], d = 0.07, e = 0.05;
  if (nz) block(k, 'lacquer', x - w / 2 - e, y - e, Math.min(z, z + nz * d), x + w / 2 + e, y + h + e, Math.max(z, z + nz * d), DARK, { c: 0.015 }); else block(k, 'lacquer', Math.min(x, x + nx * d), y - e, z - w / 2 - e, Math.max(x, x + nx * d), y + h + e, z + w / 2 + e, DARK, { c: 0.015 });
  k.panel('atlas', f, x, z, y, y + h, w, d + 0.008, ATLAS.sign(t));
}
/** Đèn lồng treo dưới mái, đáy cao hơn đầu người; `floor`: độ cao sàn bên dưới để đặt vũng sáng. */
function paper(k: Kit, x: number, y: number, z: number, hex = 0xff6a30, floor = 0) {
  tube(k, 'plain', [[x, y, z], [x, y - 0.3, z]], [0.008, 0.008], 3, 0x2a1a12); turn(k, 'gilt', x, y - 0.37, z, [[0.09, 0], [0.105, 0.015], [0.105, 0.05], [0.05, 0.07]], 8, GOLD); turn(k, 'gilt', x, y - 0.85, z, [[0.05, 0], [0.1, 0.02], [0.1, 0.05]], 8, GOLD);
  k.lathe('glow', x, y - 0.8, z, [[0.09, 0], [0.185, 0.07], [0.226, 0.17], [0.226, 0.27], [0.185, 0.37], [0.09, 0.44]], 10, hex);
  k.lathe('plain', x, y - 0.79, z, [[0.08, 0], [0.2, 0.13], [0.2, 0.29], [0.08, 0.42]], 7, 0x3a1a0c);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; tube(k, 'plain', [[x + Math.cos(a) * 0.016, y - 0.86, z + Math.sin(a) * 0.016], [x + Math.cos(a) * 0.024, y - 1.05, z + Math.sin(a) * 0.024]], [0.007, 0.004], 3, 0xa8321e); }
  halos.push({ x, y: y - 0.58, z, r: 1.15, hex, k: 0.3, flick: 0.25 }); if (floor > -5 && y - floor < 4.4) pools.push({ x, y: floor + 0.02, z, r: 2.4, hex: WARM, k: 0.2, flick: 0.25 });
}
function details(k: Kit) {
  const H = HALL, T = TOWER, M = MOUND, flatUv = (p: V3) => [p[0], p[2]], UP: V3 = [0, 1, 0], floorOf = (l: Layer, x0: number, z0: number, x1: number, z1: number, hex: number) => sheet(k, l, [x0, 0.012, z1], [x1, 0.012, z1], [x0, 0.012, z0], UP, flatUv, hex, 1.2);
  sign(k, 'DI TÍCH CỔ', 'n', 0, -27, 4.0, 3.6); sign(k, 'DI TÍCH CỔ', 's', 0, -24, 4.0, 3.6);
  sign(k, 'ĐIỆN U MINH', 'n', 0, H.z0 + 0.3 - 0.21, 5.55, 3.2); sign(k, 'GÁC VỌNG NGUYỆT', 'w', T.x0 + 0.2, -9.5, 5.75, 2.8);
  sign(k, 'HẦM HUYỀN THẠCH', 'w', M.x0, 14, 2.56, 1.6); sign(k, 'HẦM HUYỀN THẠCH', 'e', M.x1, 20.8, 2.56, 1.6); sign(k, 'ĐÀI TINH TÚ', 's', 0, ALTAR.z1, 0.5, 2.4);
  // Khám thờ giữa lầu + vách sau bệ thờ: cửa chạm
  for (const f of ['n', 's'] as Face[]) k.panel('atlas', f, 0, f === 'n' ? 3.9 : 5.7, DECK + 0.18, DECK + 1.93, 3.7, 0.01, ATLAS.carved);
  k.panel('atlas', 'n', 0, 6.6, 1.36, 3.02, 4.5, 0.01, ATLAS.carved); k.panel('atlas', 's', 0, 7, 0.17, 3.02, 4.5, 0.01, ATLAS.carved);
  // Cổng: khung vòm đá
  for (const [a, b, h, z0, z1] of [[-2, 2, 3.7, -27, -24], [-7.4, -5, 2.9, -27, -24], [5, 7.4, 2.9, -27, -24]]) for (const [z, n] of [[z0, -1], [z1, 1]]) { const e = z + n * 0.05, lo = Math.min(z, e), hi = Math.max(z, e), t = 0.24; for (const x of [a - t, b]) for (let y = 0.42, i = 0; y < h - 0.01; i++) { const q = Math.min(h, y + 0.5 + hash(i, x) * 0.25); block(k, FINE, x, y + 0.004, lo, x + t, q - 0.004, hi, STONE, { c: 0.015, shift: i }); y = q; } const n2 = Math.round((b - a + t * 2) / 0.55) | 1, w = (b - a + t * 2) / n2; for (let i = 0; i < n2; i++) { const key = i === (n2 - 1) / 2; block(k, FINE, a - t + i * w + 0.004, h, lo, a - t + (i + 1) * w - 0.004, h + t + (key ? 0.08 : 0), hi, key ? W : STONE, { c: 0.015, shift: i }); } }
  // Khung cửa điện
  const door = (ns: boolean, plane: number, a: number, b: number, h: number) => { const t = 0.12, p0 = plane - 0.04, p1 = plane + 0.64, put = (q0: number, y0: number, q1: number, y1: number, l: Layer = 'lacquer', hex = RED, g = 0) => (ns ? bar(k, l, q0, y0, p0 - g, q1, y1, p1 + g, hex, { rot: q1 - q0 > y1 - y0 }) : bar(k, l, p0 - g, y0, q0, p1 + g, y1, q1, hex, { rot: q1 - q0 > y1 - y0 })); put(a - t, 0, a + 0.03, h + t); put(b - 0.03, 0, b + t, h + t); put(a + 0.03, h - 0.03, b - 0.03, h + t); put(a - t, h + t, b + t, h + t + 0.03, 'gilt', GOLD, 0.01); };
  door(true, H.z0, -8.4, -6, 2.6); door(true, H.z0, -1.7, 1.7, 2.8); door(true, H.z0, 6, 8.4, 2.6); door(true, H.z1 - 0.6, -6.6, -3.6, 2.6); door(true, H.z1 - 0.6, 3.6, 6.6, 2.6); door(false, H.x0, 7.4, 10, 2.6); door(false, H.x1 - 0.6, 1.3, 3.9, 2.6);
  // Viền sàn lầu, dầm dưới sàn (sát trần)
  for (const [x0, z0, x1, z1] of [[H.x0, H.z0, H.x1, H.z1], [T.x0, T.z0, T.x1, T.z1]]) for (const [a, c, b, d] of [[x0 - 0.05, z0 - 0.05, x1 + 0.05, z0], [x0 - 0.05, z1, x1 + 0.05, z1 + 0.05], [x0 - 0.05, z0, x0, z1], [x1, z0, x1 + 0.05, z1]]) { bar(k, 'lacquer', a, DECK - 0.28, c, b, DECK - 0.03, d, POST, { rot: true }); }
  for (let x = T.x0 + 1; x < T.x1; x += 1.5) bar(k, 'lacquer', x - 0.08, DECK - 0.45, T.z0 + 0.1, x + 0.08, DECK - 0.3, T.z1 - 0.1, DARK);
  for (let x = 12.4; x < 30; x += 1.6) bar(k, 'lacquer', x - 0.07, DECK - 0.44, 1.05, x + 0.07, DECK - 0.3, 4.15, DARK);
  for (const z of [2.6, 7.4]) block(k, 'lacquer', H.x0 + 0.6, DECK - 0.52, z - 0.11, H.x1 - 0.6, DECK - 0.3, z + 0.11, POST, { c: 0.02, skip: 't' });
  for (let x = H.x0 + 1.4; x < H.x1 - 0.8; x += 1.05) if (x < 8.5) bar(k, 'lacquer', x - 0.05, DECK - 0.4, H.z0 + 0.6, x + 0.05, DECK - 0.301, H.z1 - 0.6, DARK, { skip: 't' });
  floorOf('court', H.x0 + 0.1, H.z0 + 0.1, H.x1 - 0.1, H.z1 - 0.1, 0xf0ece4);
  // Đèn lồng
  for (const x of [-9.4, -4.8, 4.8, 9.4]) { paper(k, x, 6.36, H.z0 - 0.6, undefined, x < -8 ? -9 : 0); paper(k, x, 6.36, H.z1 + 0.6); }
  for (const x of [-6, 6]) for (const z of [0.6, 9.4]) paper(k, x, 3.18, z, 0xff9a48);
  for (const x of [28, 34]) for (const z of [T.z0 - 0.5, T.z1 + 0.5]) paper(k, x, 6.66, z, undefined, -9);
  for (const x of [-28, -24, -20]) paper(k, x, 3.3, 6.6, 0xff9a48);
  for (const [x, z] of [[-23.5, -14.2], [-23.5, -8.8], [20.5, -21.2], [20.5, -15.8]]) paper(k, x, 3.4, z, 0xff9a48);
  for (const x of [-3, 3]) for (const z of [-27.6, -23.4]) paper(k, x, 5.18, z);
  // Đuốc trong hầm: bát dầu gắn tường, cao 2 m
  for (const [x, z, f] of [[22, 11.4, 's'], [27, 11.4, 's'], [32.6, 11.4, 's'], [22, 23.6, 'n'], [27, 23.6, 'n'], [32.6, 23.6, 'n']] as [number, number, Face][]) { const n = NORMAL[f][2], c = z + n * 0.2; tube(k, 'iron', [[x, 1.88, z], [x, 1.9, z + n * 0.14], [x, 2.02, c]], [0.022, 0.02, 0.018], 6, 0x4a4236); turn(k, 'bronze', x, 2.01, c, [[0.02, 0], [0.08, 0.02], [0.12, 0.07], [0.125, 0.095], [0.1, 0.09], [0, 0.07]], 14, W); fires.push({ kind: 'bowl', x, y: 2.07, z: c, w: 0.17, h: 0.3, k: 1 }); halos.push({ x, y: 2.2, z: c, r: 1.3, hex: WARM, k: 0.4, flick: 1 }); pools.push({ x, y: 0.024, z: z + n * 0.7, r: 2.6, hex: 0xff9440, k: 0.34, flick: 1 }); }
  // Cũi sắt: song đứng, đai ngang, nóc song; đèn lồng và biển
  const C = CAGE, IR = 0x5a4c42, posts = SOLIDS.filter((s) => s.skin === 'stone' && s.y1 === C.h && s.x1 - s.x0 < 0.3 && s.x0 > C.x0 - 0.1 && s.x1 < C.x1 + 0.1 && s.z0 > C.z0 - 0.1 && s.z1 < C.z1 + 0.1);   // song nằm trong cột góc thì bỏ
  for (const g of GRILLES) {
    const w = g.maxX - g.minX, d = g.maxZ - g.minZ, X = w > d, m = X ? (g.minZ + g.maxZ) / 2 : (g.minX + g.maxX) / 2, a = X ? g.minX : g.minZ, b = X ? g.maxX : g.maxZ;
    if (g.maxY - g.minY < 0.2) {
      for (let i = 1; i < 12; i++) { const x = C.x0 + ((C.x1 - C.x0) * i) / 12; k.log('iron', [x, C.h - 0.05, C.z0], [x, C.h - 0.05, C.z1], 0.018, 6, IR, -1); }
      for (const z of [C.z0 + 1.7, C.z1 - 1.7]) bar(k, 'iron', C.x0, C.h - 0.09, z - 0.03, C.x1, C.h - 0.02, z + 0.03, IR);
      continue;
    }
    const n = Math.max(2, Math.round((b - a) / 0.2)), P = (t: number, y: number): V3 => (X ? [t, y, m] : [m, y, t]);
    for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n, q = P(t, 0); if (posts.some((s) => q[0] > s.x0 - 0.02 && q[0] < s.x1 + 0.02 && q[2] > s.z0 - 0.02 && q[2] < s.z1 + 0.02)) continue; k.log('iron', P(t, g.minY), P(t, g.maxY), 0.017, 7, hash(i, a) < 0.3 ? 0x6e4e3a : IR, -1); }
    for (const y of [g.minY + 0.08, (g.minY + g.maxY) / 2, g.maxY - 0.06]) if (X) bar(k, 'iron', a + 0.01, y - 0.03, m - 0.028, b - 0.01, y + 0.03, m + 0.028, 0x6a5a4e); else bar(k, 'iron', m - 0.028, y - 0.03, a + 0.01, m + 0.028, y + 0.03, b - 0.01, 0x6a5a4e);
  }
  for (const x of [C.x0, C.x1 - C.bar]) bar(k, 'iron', x - 0.02, C.doorH, C.door[0], x + C.bar + 0.02, C.doorH + 0.12, C.door[1], 0x7a6a5c);   // đà sắt ngang cửa: phải ngồi mới chui qua
  sign(k, 'CŨI SẮT', 'w', C.x0 - 0.03, (C.door[0] + C.door[1]) / 2, 2.34, 1.5); paper(k, (C.x0 + C.x1) / 2, C.h, (C.z0 + C.z1) / 2, 0xff9a48);
  floorOf('stone', C.x0, C.z0, C.x1, C.z1, 0xf0ece0);
  // Miếu Sơn Linh, nhà bia: biển trên cửa, khung cửa, bậu ô bắn, đèn
  for (const h of HUTS) {
    const [d0, d1] = hutDoor(h), dx = h.side > 0 ? h.x1 : h.x0, fz = h.face > 0 ? h.z1 : h.z0, x0 = h.side > 0 ? dx - 0.54 : dx - 0.04, x1 = x0 + 0.58;
    sign(k, h.sign, h.side > 0 ? 'e' : 'w', dx, (d0 + d1) / 2, 2.6, 1.7);
    bar(k, 'lacquer', x0, 0, d0 - 0.1, x1, 2.6, d0 + 0.03, RED); bar(k, 'lacquer', x0, 0, d1 - 0.03, x1, 2.6, d1 + 0.1, RED); bar(k, 'lacquer', x0, 2.47, d0 + 0.03, x1, 2.6, d1 - 0.03, RED, { rot: true });
    for (const [a, b] of hutWindows(h)) for (const [y0, y1] of [[1.09, 1.16], [1.94, 2.01]]) block(k, 'granite', a - 0.08, y0, Math.min(fz, fz - h.face * 0.5) - 0.04, b + 0.08, y1, Math.max(fz, fz - h.face * 0.5) + 0.04, STONE, { c: 0.012 });
    paper(k, (h.x0 + h.x1) / 2, 2.98, (h.z0 + h.z1) / 2, 0xff9a48); paper(k, (h.x0 + h.x1) / 2, 2.98, fz + h.face * 0.35);
    floorOf('court', h.x0, h.z0, h.x1, h.z1, 0xf0ece4);
  }
  floorOf('stone', M.x0 + 0.1, M.z0 + 0.1, M.x1 - 0.1, M.z1 - 0.1, 0xd8d4c8);   // nền hầm
  // Đom đóm quanh hồ, gốc cây, chân tường tây
  swarms.push({ x: -25, y: 0.4, z: 20.5, r: 8, n: 26 }, { x: -29, y: 0.5, z: -3, r: 5, n: 10 }, { x: 30, y: 0.5, z: -21, r: 6, n: 12 }, { x: 15, y: 0.5, z: 28.5, r: 5, n: 10 }, { x: -13, y: 0.4, z: -29.5, r: 5, n: 8 }, { x: -36, y: 0.5, z: 27, r: 4, n: 8 });
}

// ───────────── Đất, tường bao ─────────────

/** Ô 1 m có lát gạch không. */
const paved = (x: number, z: number) => (Math.abs(x) < 15 && z > -22 && z < -1) || (Math.abs(x) < 3 && z < -22) || (Math.abs(x) < 14 && z > 11 && z < 28) || (x > -31 && x < -11 && z > 6 && z < 12) || (x > 11 && x < 19 && z > 1 && z < 10) || (x > 15 && x < 37 && z > -14 && z < -4) || (x > -34 && x < -15 && Math.abs(z + 11.5) < 1.5);
function ground(k: Kit) {
  const X = CL.halfX, Z = CL.halfZ;
  for (let x = -X; x < X; x++) for (let z = -Z; z < Z; z++) if (!inPond(x + 0.5, z + 0.5)) k.quad(paved(x + 0.5, z + 0.5) ? 'court' : 'grass', [x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x, 0, z], [[x, z + 1], [x + 1, z + 1], [x + 1, z], [x, z]], W);
  lotusPond(k);
}
/** Tường bao: đá xây to nhỏ, chân gờ, trụ ốp nông, đai gạch, mũ ngói. */
function ramparts(k: Kit) {
  const { halfX: X, halfZ: Z, rim: { t, h } } = CL;
  for (const b of rimBoxes()) {
    const side: Face = b.maxZ <= -Z ? 's' : b.minZ >= Z ? 'n' : b.maxX <= -X ? 'e' : 'w', ns = side === 's' || side === 'n', o = NORMAL[side], p = side === 's' ? b.maxZ : side === 'n' ? b.minZ : side === 'e' ? b.maxX : b.minX, a = ns ? -X : -Z, e = ns ? X : Z, sg = ns ? o[2] : o[0];
    const P = (s: number, y: number, d = 0): V3 => (ns ? [s, y, p + o[2] * d] : [p + o[0] * d, y, s]), uv = (q: V3) => [(ns ? q[0] * o[2] : -q[2] * o[0]) + (ns ? 0 : 1.7), q[1]];
    const bays = Math.round((e - a) / 8);
    for (let i = 0; i < bays; i++) { const s0 = a + ((e - a) * i) / bays, s1 = a + ((e - a) * (i + 1)) / bays, du = hash(i, p, 91) * 4.2, dv = hash(i, p, 92) * 4.2, fl = hash(i, p, 93) < 0.5 ? -1 : 1; sheet(k, 'moss', P(s0, 0), P(s1, 0), P(s0, h), o as V3, (q) => { const t = uv(q); return [t[0] * fl + du, t[1] + dv]; }, W, 1.7); }
    const back = ns ? (sg > 0 ? b.minZ : b.maxZ) : sg > 0 ? b.minX : b.maxX, B = (s: number, y: number): V3 => (ns ? [s, y, back] : [back, y, s]), m: V3 = [-o[0], 0, -o[2]]; sheet(k, 'moss', B(a - t, 0), B(e + t, 0), B(a - t, h), m, uv, 0xb0aca0, 6);
    const strip = (l: Layer, s0: number, s1: number, y0: number, y1: number, d: number, hex: number, len = 1.3) => { const q0 = Math.min(p, p + sg * d), q1 = Math.max(p, p + sg * d); if (ns) coping(k, l, s0, q0, s1, q1, y0, y1, hex, len, { c: 0.018, skip: sg > 0 ? 'n' : 's' }); else coping(k, l, q0, s0, q1, s1, y0, y1, hex, len, { c: 0.018, skip: sg > 0 ? 'w' : 'e' }); };
    strip(FINE, a, e, 0, 0.32, 0.05, 0xc0bcac, 1.9); strip(FINE, a, e, 4.62, 4.8, 0.06, PALE, 3); strip('brick', a, e, 4.36, 4.62, 0.035, W, 9);
    for (let i = 1, n = bays; i < n; i++) { const c = a + ((e - a) * i) / n; if (ns) block(k, 'stone', c - 0.42, 0.32, Math.min(p, p + sg * 0.06), c + 0.42, 4.36, Math.max(p, p + sg * 0.06), W, { c: 0.02, step: 1, shift: i * 0.7, skip: 'tb' + (sg > 0 ? 'n' : 's') }); else block(k, 'stone', Math.min(p, p + sg * 0.06), 0.32, c - 0.42, Math.max(p, p + sg * 0.06), 4.36, c + 0.42, W, { c: 0.02, step: 1, shift: i * 0.7, skip: 'tb' + (sg > 0 ? 'w' : 'e') }); }
    rimCap(k, b.minX, b.minZ, b.maxX, b.maxZ, h, side);
  }
}

// ───────────── Vật liệu ─────────────

interface Look { skin?: SkinId; normal?: number; rough?: number; metal?: number; weather?: Weather; cast?: boolean; fill?: number; age?: Age }
const near = new Map<number, number>();
/** Đất, sân gạch: loang lớn, tối dần sát chân tường. */
const oldGround: Weather = (x, y, z) => { const key = Math.round(x * 4) * 4096 + Math.round(z * 4); let g = near.get(key); if (g === undefined) near.set(key, g = y < 0.05 ? wallGap(x, z) : 9); const a = noise(x * 0.17 + 9, z * 0.17 + 5, 4), b = noise(x * 0.55, z * 0.55, 6), k = (0.84 + a * 0.38) * (0.88 + b * 0.26) * (0.72 + 0.28 * smooth(g, 0, 1.4)); return [k * (1.02 - a * 0.04), k, k * (0.96 + a * 0.04)]; };
const LOOK: Partial<Record<Layer, Look>> = {
  moss: { skin: 'ashlar', weather: oldStone, cast: true, age: [1, 1, 1, 1] }, stone: { skin: 'block', weather: oldStone, cast: true, age: [0.9, 0.9, 0.9, 1] }, granite: { skin: 'slab', weather: oldStone, cast: true, normal: 0.8, age: [0.6, 0.6, 0.6, 1] }, [FINE]: { skin: 'slab', weather: oldStone, normal: 0.8, age: [0.6, 0.6, 0.7, 1] }, brick: { skin: 'vo', weather: oldStone, cast: true, age: [0.8, 1, 0.8, 1] },
  plaster: { skin: 'lime', weather: oldLime, cast: true, age: [0.45, 0.4, 0.22, 0] }, court: { skin: 'court', weather: oldGround, age: [0.45, 0, 0.35, 1] }, grass: { skin: 'turf', weather: oldGround }, deck: { skin: 'floor', weather: oldWood, cast: true }, planks: { skin: 'chest', weather: oldWood, cast: true },
  lacquer: { skin: 'son', weather: oldWood, cast: true, normal: 0.7 }, royal: { skin: 'tile', weather: oldRoof }, slate: { skin: 'clay', weather: oldRoof }, bronze: { skin: 'verdigris', metal: 0.55, cast: true },
  gilt: { rough: 0.36, metal: 0.7 }, iron: { rough: 0.62, metal: 0.4, cast: true, weather: oldWood }, plain: { rough: 0.85 },
};
const leafMat = (name: string) => { const map = leafTexture(), m = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.42, transparent: true, forceSinglePass: true, side: THREE.DoubleSide, roughness: 0.78, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.15 }); m.name = name; m.userData.surface = -1; return m; };
function material(l: Layer): THREE.Material {
  if (l === 'glow') { const m = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.6, 1.6, 1.6) }); m.name = 'light'; return m; }
  if (l === 'far') { const m = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x9a8f94 }); m.name = 'colang-far'; return m; }
  if (l === PINE) { const m = new THREE.MeshBasicMaterial({ map: pineTexture(), vertexColors: true, color: 0xa39ba6, alphaTest: 0.4, side: THREE.DoubleSide }); m.name = 'colang-thong'; return hazed(m, HAZE); }
  if (l === LEAF || l === LITTER) return leafMat(`colang-${l}`);
  if (l === 'atlas') { const map = atlas(), m = new THREE.MeshLambertMaterial({ map, vertexColors: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 }); m.name = 'sign'; m.userData.roughness = 0.62; return m; }
  const o: Look = l === BARK ? { skin: 'bark', cast: true } : LOOK[l] ?? {}, s = o.skin ? skin3(o.skin) : null, m = new THREE.MeshLambertMaterial({ map: s?.map ?? null, vertexColors: true });
  if (l === 'lacquer') { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -1; }   // gờ gỗ ốp sát mặt tường: luôn thắng tường, khỏi nháy
  m.name = `colang-${l}`; m.userData.roughness = o.rough ?? 1; if (o.metal) m.userData.metalness = o.metal;
  if (s) { m.emissive.setHex(0xffffff); m.emissiveMap = s.map; m.emissiveIntensity = o.fill ?? FILL; m.userData.normalMap = s.normalMap; m.userData.normalScale = o.normal ?? 1; m.userData.roughnessMap = s.roughnessMap; } else m.userData.surface = -1;
  return o.age ? aged(m, o.age) : m;
}
/** Nhân màu phong hoá theo chỗ vào màu đỉnh. */
function weather(g: THREE.BufferGeometry, f: Weather) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array as Float32Array;
  for (let i = 0; i < p.length; i += 3) { const w = f(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]); c[i] *= w[0]; c[i + 1] *= w[1]; c[i + 2] *= w[2]; }
}

/** Dựng toàn bộ hình Di Tích Cổ, mỗi lớp vật liệu một lưới. */
export function buildCoLangMeshes(): THREE.Group {
  const k = new Kit(), group = new THREE.Group();
  group.name = 'co-lang';
  for (const a of [fires, halos, plumes, pools, swarms]) a.length = 0;
  ground(k);
  for (const s of SOLIDS) solid(k, s);
  for (const r of ROOFS) roof(k, r);
  details(k); ramparts(k); litter(k, paved); scenery(k);
  const put = (g: THREE.BufferGeometry, m: THREE.Material, name: string, o: { cast?: boolean; receive?: boolean; hit?: boolean; order?: number } = {}) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = !!o.cast; q.receiveShadow = !!o.receive; if (!o.hit) q.userData.noBulletHoles = true; q.renderOrder = o.order ?? 0; group.add(q); return q; };
  for (const l of k.layers) {
    const g = k.geometry(l)!, o = LOOK[l], w = o?.weather, lit = l !== 'glow' && l !== 'far' && l !== PINE;
    if (w) weather(g, w);
    put(g, material(l), `colang-${l}`, { cast: o?.cast ?? l === BARK, receive: lit, hit: !!o || l === 'atlas' || l === BARK });
  }
  dropNoise(); near.clear();
  { const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); m.name = 'colang-nui'; put(mountains(), m, 'colang-nui'); }
  { const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true }); m.name = 'colang-suong'; put(mistGeometry(), m, 'colang-suong', { order: -1 }); }
  group.add(grassField(leafMat('colang-co'), paved), buildFlames({ fires, plumes, halos }), buildGlims(pools, swarms));
  const water = pondWater(), u = water.uniforms;
  for (const [a, b] of [[POND.x0, POND_BRIDGE.x0], [POND_BRIDGE.x1, POND.x1]]) {
    const g = new THREE.PlaneGeometry(b - a, POND.z1 - POND.z0); g.rotateX(-Math.PI / 2);
    const w = put(g, water, 'colang-water', { order: 1 }); w.position.set((a + b) / 2, POND.water, (POND.z0 + POND.z1) / 2);
    w.onBeforeRender = () => { u.uTime.value = (performance.now() / 1000) * LAKE.speed; };
  }
  return group;
}
