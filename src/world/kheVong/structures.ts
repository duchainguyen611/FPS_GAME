import { hash, noise, type V3 } from '../saPa/kit';
import { boardAspect, boardUV, markUV, onSigns, type Mark } from './atlas';
import { CREST_FACETS } from './crest';
import type { Forge } from './forge';
import { creteFloor, decal } from './ground';
import { LINK, type Piece } from './layout';
import { localRect } from './local';
import { BOARD, CRETE, GLASS, hazard, IRON, LAMP, LUMP, MARK, PAINT, SIGN, TIN, WOOD, YELLOW } from './parts';
import type { Yard } from './yard';

/** Từng khối của layout.json dựng thành đồ thật, vừa khít hộp va chạm (lệch không quá khoảng 8 cm ở tầm người). */
const HALF = Math.PI / 2, TEAL = 0x7fa6a6, OXIDE = 0x97705c, PATINA = 0x7b7350;
/** Vết dán trên mặt đứng của khung `at` đang dựng (mặt trước +z): tâm (x, y), rộng `w`, cao `h`. */
const stain = (f: Forge, m: Mark, x: number, y: number, z: number, w: number, h: number, k: number) => f.sheet(MARK, [x, y, z], [w / 2, 0, 0], [0, h / 2, 0], markUV(m), 0xffffff, k);
/** Biển chữ mặt trước +z, có viền thép và lưng. */
export function board(f: Forge, id: string, x: number, y: number, z: number, w: number, back = true) { const h = w / boardAspect(id); f.sheet(onSigns(id) ? SIGN : BOARD, [x, y, z + 0.022], [w / 2, 0, 0], [0, h / 2, 0], boardUV(id), 0xffffff); if (back) f.box(PAINT, x - w / 2 - 0.02, y - h / 2 - 0.02, z - 0.02, x + w / 2 + 0.02, y + h / 2 + 0.02, z + 0.018, 0x6a6f70); }
/** Khối đổ bóng hình hộp (Forge.shade). */
const gloom = (f: Forge, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => f.shade(() => f.box(CRETE, x0, y0, z0, x1, y1, z1, 0, { skip: 'b' }));
const NUL = [[0, 0], [0, 0], [0, 0], [0, 0]];
/** Bu lông đầu tròn trên mặt +z. */
const bolt = (f: Forge, x: number, y: number, z: number, r = 0.025, hex = 0x5b5048) => f.quad(IRON, [x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z], [[0, 0], [r, 0], [r, r], [0, r]], hex, [0.7, 0.7, 1.25, 1.25]);

/**
 * Tường bê tông cũ dài `L`, cao `H`, dày `T`, dựng trong khung có mặt trong là z = 0 (thân lùi về −z): ô tấm lõm, trụ, gờ mũ sứt mẻ lòi cốt thép.
 */
export function panelWall(f: Forge, fine: Forge, L: number, H: number, T: number, seed: number) {
  const n = Math.max(1, Math.round(L / 2.7)), w = L / n, C = 0xb2b4ae; gloom(f, 0, 0, -T, L, H - 0.06, Math.min(-0.09, -T / 2));
  for (let i = 0; i < n; i++) {
    const a = i * w, b = a + w, h = hash(i, seed, 1), tint = [0xaeb1ab, 0xb8b6ac, 0xa3a8a5, 0xb0aca0][Math.floor(hash(i, seed, 2) * 4)], y = H - 0.13, m = H * 0.42;
    f.quad(CRETE, [a, 0, -0.05], [b, 0, -0.05], [b, m, -0.05], [a, m, -0.05], [[a, 0], [b, 0], [b, m], [a, m]], tint, [0.5, 0.5, 0.94, 0.94]);
    f.quad(CRETE, [a, m, -0.05], [b, m, -0.05], [b, y, -0.05], [a, y, -0.05], [[a, m], [b, m], [b, y], [a, y]], tint, [0.94, 0.94, 0.8, 0.8]);
    stain(f, 'moss', a + w / 2, 0.3, -0.043, w, 0.62 + h * 0.3, 0.7);
    if (h < 0.42) stain(f, h < 0.2 ? 'rust' : 'water', a + w * (0.25 + hash(i, seed, 3) * 0.5), y - 0.34, -0.042, 0.5 + h, 0.7, 0.8); else if (h > 0.76) stain(f, h > 0.88 ? 'crack' : 'split', a + w / 2, H * 0.5, -0.042, H * 0.8, H * 0.8, 0.85);
    // Gờ mũ: sứt một đoạn thì hụt xuống, lòi cốt thép
    const bad = hash(i, seed, 4) < 0.2, c0 = bad ? a + w * (0.2 + hash(i, seed, 5) * 0.3) : b, c1 = bad ? c0 + 0.35 + hash(i, seed, 6) * 0.45 : b, cap = (p: number, q: number) => { f.box(CRETE, p, y, -T - 0.02, q, H - 0.03, 0.035, C, { skip: 'tb' }); f.quad(CRETE, [p, H - 0.03, 0.035], [q, H - 0.03, 0.035], [q, H, 0], [p, H, 0], [[p, 0], [q, 0], [q, 0.05], [p, 0.05]], C, [1.1, 1.1, 1.1, 1.1]); f.quad(CRETE, [p, H, 0], [q, H, 0], [q, H, -T - 0.02], [p, H, -T - 0.02], [[p, 0], [q, 0], [q, T], [p, T]], C, [0.95, 0.95, 0.8, 0.8]); };
    cap(a + 0.004, c0); if (c1 < b) cap(c1, b);
    if (bad) { f.quad(CRETE, [c0, y + 0.02, 0.01], [c1, y + 0.03, 0.01], [c1, y + 0.02, -T], [c0, y + 0.05, -T], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x8c857a); for (const q of [0.3, 0.7]) fine.pipe(IRON, [[c0 - 0.02, y + 0.07, -T * q], [c0 + 0.16, y + 0.1 + q * 0.05, -T * q], [c0 + 0.3, y + 0.2 * q, -T * q + 0.06]], 0.011, 4, OXIDE); }
  }
  for (let i = 0; i <= n; i++) { const x = Math.min(L - 0.15, Math.max(0.15, i * w)); const e = i % n ? 0.15 : 0.13; f.box(CRETE, x - e, 0, -T, x + e, H - 0.13, 0, hash(i, seed, 8) < 0.3 ? 0x9da19c : C, { ao: 0.55, skip: 'nbt' }); }
}
/** Dây thép gai hai sợi trên cọc nghiêng, dựng trong khung của panelWall. */
export function barbed(f: Forge, L: number, H: number, T: number) {
  const n = Math.max(1, Math.round(L / 4)); for (let i = 0; i <= n; i++) { const x = Math.min(L - 0.1, Math.max(0.1, (i * L) / n)); f.strut(IRON, [x, H - 0.1, -T / 2], [x, H + 0.5, -T / 2 - 0.12], 0.05, 0.05, OXIDE, true); if (i < n) for (const q of [0.22, 0.46]) { const a: V3 = [x, H + q, -T / 2 - q * 0.22], b: V3 = [Math.min(L - 0.1, ((i + 1) * L) / n), H + q, -T / 2 - q * 0.22]; f.pipe(IRON, [a, b], 0.009, 3, 0x7a6a5e); } }
}

/** Vách tôn sóng dài `L` từ y0 tới y1, mặt gờ ở z = 0; `hue`: màu sơn. */
function tinWall(f: Forge, L: number, y0: number, y1: number, seed: number, hue: number) {
  const n = Math.round(L / 0.32), w = L / n, mid = y0 + (y1 - y0) * 0.56, D = 0.045;
  for (let i = 0; i < n; i++) {
    const s = Math.floor(i / 4), x = i * w, P: [number, number][] = [[x, 0], [x + w * 0.34, 0], [x + w * 0.5, -D], [x + w * 0.84, -D], [x + w, 0]];
    for (const [a, b, j, off] of [[y0, mid, 0, 0], [mid - 0.05, y1, 1, 0.01]] as const) {
      const h = hash(s, j, seed), hex = h < 0.09 ? OXIDE : h < 0.17 ? 0x8a8f8e : hue, m = 0.88 + hash(s, j, seed + 3) * 0.2;
      for (let q = 0; q < 4; q++) { const [u, z] = P[q], [v, t] = P[q + 1], k = m * (q === 2 ? 0.72 : 1); f.quad(TIN, [u, a, z + off], [v, a, t + off], [v, b, t + off], [u, b, z + off], [[u + s * 0.37, a], [v + s * 0.37, a], [v + s * 0.37, b], [u + s * 0.37, b]], hex, [k * (j ? 0.94 : 0.62), k * (j ? 0.94 : 0.62), k, k]); }
    }
  }
}
/** Cửa sổ khung thép có song, sáu ô kính bẩn hắt đèn ấm, mái hắt tôn; tâm (x, y) trên mặt +z. */
function window_(f: Forge, fine: Forge, x: number, y: number, seed: number, lit = true) {
  const w = 1.35, h = 0.92, t = boardUV('kinh'), z = 0.02, fr = 0x6b5a48;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const a = x - w / 2 + (i * w) / 3, b = a + w / 3, c = y - h / 2 + (j * h) / 2, d = c + h / 2, q = hash(i + j * 3, seed), k = !lit ? 0.12 : q < 0.14 ? 0.1 : 0.55 + q * 0.5, U = (p: number) => t[0] + (t[2] - t[0]) * p, V = (p: number) => t[1] + (t[3] - t[1]) * p;
    f.quad(GLASS, [a, c, z], [b, c, z], [b, d, z], [a, d, z], [[U(i / 3), V(j / 2)], [U((i + 1) / 3), V(j / 2)], [U((i + 1) / 3), V((j + 1) / 2)], [U(i / 3), V((j + 1) / 2)]], 0xffffff, [k, k, k, k]);
  }
  for (const [a, b, c, d] of [[-w / 2 - 0.07, -h / 2 - 0.07, w / 2 + 0.07, -h / 2], [-w / 2 - 0.07, h / 2, w / 2 + 0.07, h / 2 + 0.07], [-w / 2 - 0.07, -h / 2, -w / 2, h / 2], [w / 2, -h / 2, w / 2 + 0.07, h / 2], [-w / 2, -0.02, w / 2, 0.02], [-w / 6 - 0.018, -h / 2, -w / 6 + 0.018, h / 2], [w / 6 - 0.018, -h / 2, w / 6 + 0.018, h / 2]]) f.box(PAINT, x + a, y + b, -0.03, x + c, y + d, z + (Math.abs(b) < 0.03 || Math.abs(a) < 0.3 ? 0.02 : 0.045), fr, { skip: 'n' });
  for (let i = 0; i < 7; i++) fine.strut(IRON, [x - w / 2 + ((i + 0.5) * w) / 7, y - h / 2, 0.06], [x - w / 2 + ((i + 0.5) * w) / 7, y + h / 2, 0.06], 0.018, 0.018, 0x5c4a3e);
  f.quad(TIN, [x - w / 2 - 0.15, y + h / 2 + 0.1, 0.42], [x + w / 2 + 0.15, y + h / 2 + 0.1, 0.42], [x + w / 2 + 0.15, y + h / 2 + 0.3, 0], [x - w / 2 - 0.15, y + h / 2 + 0.3, 0], [[0, 0], [1.6, 0], [1.6, 0.5], [0, 0.5]], OXIDE); f.quad(TIN, [x + w / 2 + 0.15, y + h / 2 + 0.1, 0.42], [x - w / 2 - 0.15, y + h / 2 + 0.1, 0.42], [x - w / 2 - 0.15, y + h / 2 + 0.3, 0], [x + w / 2 + 0.15, y + h / 2 + 0.3, 0], [[1.6, 0], [0, 0], [0, 0.5], [1.6, 0.5]], OXIDE, [0.45, 0.45, 0.35, 0.35]);
  stain(f, 'rust', x - 0.2, y - h / 2 - 0.42, 0.012, 1.3, 0.7, 0.85);
}
/** Nhà cân: chân bê tông, vách tôn sóng, khung thép, cửa sổ, cửa ra vào quay vào giữa sân, mái tôn dốc có máng. `side`: hướng cửa (1 = +x). */
function shed(yd: Yard, p: Piece, no: number) {
  const r = localRect(yd.id, p), f = yd.base(p.y), s = yd.small(p.y), X = p.w / 2, Z = p.d / 2, H = p.top, side = p.x < yd.W / 2 ? 1 : -1, hue = [TEAL, 0x8dab9f, 0x7ba0ac, 0x93a898][no - 1];
  f.at((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2, side > 0 ? HALF : -HALF, () => {   // khung nhà: mặt trước +z là phía cửa, rộng 2Z theo x, sâu 2X
    s.at((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2, side > 0 ? HALF : -HALF, () => {
      f.block(CRETE, -Z - 0.03, 0, -X - 0.03, Z + 0.03, 0.36, X + 0.03, 0.04, 0xa8a89e, { ao: 0.5, rough: 0.02, seed: no });
      const wall = (yaw: number, L: number, off: number, q: number) => f.at(Math.sin(yaw) * off + Math.cos(yaw) * (-L / 2), 0, Math.cos(yaw) * off - Math.sin(yaw) * (-L / 2), yaw, () => tinWall(f, L, 0.3, H - 0.02, no * 10 + q, hue));
      wall(0, Z * 2, X - 0.01, 0); wall(Math.PI, Z * 2, X - 0.01, 1); wall(HALF, X * 2, Z - 0.01, 2); wall(-HALF, X * 2, Z - 0.01, 3);
      for (const yaw of [0, Math.PI]) f.at(0, 0, 0, yaw, () => f.box(PAINT, -Z - 0.01, H - 0.1, X - 0.08, Z + 0.01, H + 0.05, X + 0.035, 0x556866, { skip: 'nb' }));   // nẹp chân đầu hồi, che mép sóng tôn
      for (const a of [-1, 1]) for (const b of [-1, 1]) f.box(IRON, a > 0 ? Z - 0.09 : -Z - 0.02, 0.1, b > 0 ? X - 0.09 : -X - 0.02, a > 0 ? Z + 0.02 : -Z + 0.09, H, b > 0 ? X + 0.02 : -X + 0.09, 0x8f7564, { skip: 'bt', ao: 0.7 });
      // Hai mặt dài: cửa sổ
      for (const yaw of [HALF, -HALF]) f.at(Math.sin(yaw) * Z, 0, 0, yaw, () => s.at(Math.sin(yaw) * Z, 0, 0, yaw, () => { for (const x of [-2.2, 1.6]) window_(f, s, x, 1.85, no * 7 + x + yaw); stain(f, 'rust', -0.3, 2.9, 0.012, 1.8, 1.2, 0.8); stain(f, 'water', 3.1, 2.7, 0.012, 1.4, 1.5, 0.7); f.box(IRON, -X, 3.0, 0, X, 3.09, 0.05, 0x8a6a54, { skip: 'n' }); }));
      // Mặt cửa: cửa sắt hai cánh, biển số, đèn chụp, bảng ghi cân
      f.at(0, 0, X, 0, () => s.at(0, 0, X, 0, () => {
        f.box(PAINT, -0.62, 0.06, -0.06, -0.52, 2.32, 0.06, 0x5b5148, { skip: 'nb' }); f.box(PAINT, 0.52, 0.06, -0.06, 0.62, 2.32, 0.06, 0x5b5148, { skip: 'nb' }); f.box(PAINT, -0.62, 2.2, -0.06, 0.62, 2.32, 0.06, 0x5b5148, { skip: 'n' });
        for (const a of [-1, 1]) { f.box(PAINT, a < 0 ? -0.52 : 0.005, 0.1, -0.02, a < 0 ? -0.005 : 0.52, 2.2, 0.03, 0x7d4a35, { skip: 'n', ao: 0.6 }); for (const [y0, y1] of [[0.25, 0.95], [1.08, 2.05]]) f.box(PAINT, a < 0 ? -0.45 : 0.075, y0, 0.03, a < 0 ? -0.075 : 0.45, y1, 0.042, 0x8d5740, { skip: 'nb' }); s.strut(IRON, [a * 0.06, 1.0, 0.07], [a * 0.06, 1.25, 0.07], 0.025, 0.025, 0x2c2c2c, true); }
        f.box(CRETE, -0.8, 0, 0, 0.8, 0.07, 0.45, 0x9b9a90, { skip: 'nb' });
        board(f, `can${no}`, 0, 2.62, 0.03, 1.45); board(f, no % 2 ? 'mu' : 'noiquy', 1.65, 1.62, 0.02, 0.86); board(f, no % 2 ? 'so' : 'tai', -1.85, 1.75, 0.02, no % 2 ? 1.7 : 1.3);
        f.pipe(IRON, [[0, 3.05, 0], [0, 3.22, 0.2], [0, 3.1, 0.42]], 0.02, 5, 0x3f4448, 0.1); f.lathe(PAINT, 0, 2.95, 0.42, [[0.19, 0], [0.05, 0.16], [0, 0.17]], 9, 0x33474a); f.lathe('glow', 0, 2.93, 0.42, [[0, 0], [0.09, 0.05]], 8, LAMP);
        stain(f, 'rust', -1.9, 3.05, 0.012, 1.6, 0.9, 0.7); stain(f, 'water', 2.3, 2.9, 0.012, 1.2, 1.2, 0.7);
      }));
      stainBack(f, X, no);
      // Mái tôn dốc hai bên, nẹp nóc, máng nước, ống thoát
      const E = Z + 0.28, top = H + 0.62, eave = H + 0.03, len = Math.hypot(E, top - eave), tilt = Math.atan2(top - eave, E);
      for (const m of [1, -1]) f.at(m * E, eave, 0, m * HALF, () => f.at(0, 0, 0, 0, () => { const n = Math.round((X * 2 + 0.6) / 0.32), w = (X * 2 + 0.6) / n; for (let i = 0; i < n; i++) { const x = -X - 0.3 + i * w, S = Math.floor(i / 4), h = hash(S, no, m + 5), hex = h < 0.2 ? 0xa86a50 : h < 0.42 ? 0x9a9c98 : 0xb0826a, P = [[0, 0.04], [0.34, 0.04], [0.5, 0], [0.84, 0], [1, 0.04]]; for (let q = 0; q < 4; q++) { const [a, c] = P[q], [b, d] = P[q + 1], k = q === 2 ? 0.75 : q === 3 ? 1.08 : 1; f.quad(TIN, [x + a * w, c, 0], [x + b * w, d, 0], [x + b * w, d, -len], [x + a * w, c, -len], [[x + a * w, S * 0.4], [x + b * w, S * 0.4], [x + b * w, S * 0.4 + len], [x + a * w, S * 0.4 + len]], hex, [k * 0.8, k * 0.8, k, k]); } } f.quad(TIN, [X + 0.3, 0, 0], [-X - 0.3, 0, 0], [-X - 0.3, 0, -len], [X + 0.3, 0, -len], [[0, 0], [8, 0], [8, 3], [0, 3]], 0x4c4640, [0.5, 0.5, 0.5, 0.5]); }, tilt));
      for (const m of [1, -1]) f.tri(TIN, [m * -Z, H, m * X], [m * Z, H, m * X], [0, top - 0.03, m * X], [0, 0], [6, 0], [3, 0.6], hue, [0.75, 0.75, 0.9]);
      f.strut(IRON, [0, top + 0.02, -X - 0.32], [0, top + 0.02, X + 0.32], 0.34, 0.07, 0x9a7a66, true);
      for (const m of [1, -1]) { f.strut(PAINT, [m * (E + 0.05), eave - 0.05, -X - 0.32], [m * (E + 0.05), eave - 0.05, X + 0.32], 0.13, 0.1, 0x7d8886, true); f.pipe(PAINT, [[m * (E + 0.05), eave - 0.08, -X + 0.1], [m * (Z + 0.06), eave - 0.4, -X + 0.1], [m * (Z + 0.06), 0.25, -X + 0.1], [m * (Z + 0.12), 0.08, -X + 0.1]], 0.045, 7, 0x7d8886, 0.12); }
      roofJunk(f, s, no, H, top, E); gloom(f, -Z + 0.12, 0, -X + 0.12, Z - 0.12, H, X - 0.12);
      f.shade(() => { for (const m of [1, -1]) { f.quad(TIN, [m * E, eave - 0.06, -X - 0.3], [m * E, eave - 0.06, X + 0.3], [0, top - 0.06, X + 0.3], [0, top - 0.06, -X - 0.3], NUL, 0); f.tri(TIN, [-Z, H, m * (X - 0.12)], [Z, H, m * (X - 0.12)], [0, top - 0.06, m * (X - 0.12)], NUL[0], NUL[0], NUL[0], 0); } if (no % 2) { const z = no === 1 ? 2.2 : -2.2; f.box(TIN, -0.4, top + 0.6, z - 0.4, 0.4, top + 1.4, z + 0.4, 0); } });
    });
  });
}
const stainBack = (f: Forge, X: number, no: number) => f.at(0, 0, -X, Math.PI, () => { stain(f, 'rust', 1.2, 2.8, 0.012, 2.2, 1.4, 0.85); stain(f, 'water', -1.6, 2.6, 0.012, 1.6, 1.7, 0.7); stain(f, 'moss', 0.4, 0.62, 0.012, 3.6, 0.6, 0.6); f.box(PAINT, -0.35, 1.3, -0.02, 0.35, 2.15, 0.07, 0x5d7276, { skip: 'n' }); f.box(PAINT, -0.3, 1.36, 0.07, 0.3, 2.09, 0.08, 0x6c8286, { skip: 'n' }); f.pipe(IRON, [[-0.2, 2.15, 0.03], [-0.2, 3.4, 0.03]], 0.022, 5, 0x42484c); if (no % 2) f.pipe(IRON, [[0.15, 2.15, 0.03], [0.15, 3.0, 0.03], [2.6, 3.0, 0.03]], 0.018, 5, 0x42484c, 0.1); });
/** Đồ trên nóc nhà cân (không ai lên được): bồn nước, lốp đè tôn, ống khói, cột ăng ten. */
function roofJunk(f: Forge, s: Forge, no: number, H: number, top: number, E: number) {
  const roof = (x: number) => H + 0.05 + (top - H) * (1 - Math.abs(x) / E);
  if (no % 2) { const z = no === 1 ? 2.2 : -2.2, y = top + 0.5; for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) f.strut(IRON, [a, roof(a) - 0.05, z + b], [a, y, z + b], 0.06, 0.06, OXIDE); f.box(WOOD, -0.62, y, z - 0.62, 0.62, y + 0.06, z + 0.62, 0x8c7a66); f.lathe(PAINT, 0, y + 0.06, z, [[0.55, 0], [0.57, 0.04], [0.55, 0.08], [0.55, 0.42], [0.575, 0.46], [0.55, 0.5], [0.55, 0.86], [0.57, 0.9], [0.5, 0.95], [0, 1.04]], 14, 0x71808a); f.pipe(PAINT, [[0.55, y + 0.15, z], [0.9, y + 0.1, z], [0.95, roof(0.95), z]], 0.03, 5, 0x6c7478, 0.12); }
  else { f.pipe(IRON, [[-1.4, roof(1.4) - 0.1, 1.9], [-1.4, top + 0.9, 1.9]], 0.13, 9, 0x6a5a50); f.lathe(IRON, -1.4, top + 0.87, 1.9, [[0.26, 0], [0.02, 0.2]], 9, 0x5c4c42); s.pipe(IRON, [[1.2, roof(1.2), -2.6], [1.2, top + 2.6, -2.6]], 0.025, 5, 0x9aa0a2); for (const y of [1.6, 2.0, 2.4]) s.strut(IRON, [0.75, top + y, -2.6], [1.65, top + y, -2.6], 0.02, 0.02, 0x9aa0a2); }
  for (const [x, z, i] of [[1.7, -1.2, 0], [-1.9, 0.6, 1], [1.5, 1.4, 2]]) { const q = x + hash(no, i) * 0.4, t = Math.atan2(top - H, E) * -Math.sign(q); s.at(q, roof(q) + 0.1, z, 0, () => s.lathe(LUMP, 0, 0, 0, [[0.2, 0.02], [0.3, 0], [0.33, 0.07], [0.3, 0.15], [0.2, 0.13]], 12, 0x34363a), 0, t); }
}

/** Băng tải: khung thép hình, con lăn, mặt băng cao su trũng, than cục, tang cuốn hai đầu. */
function belt(yd: Yard, p: Piece) {
  const r = localRect(yd.id, p), f = yd.base(p.y), s = yd.small(p.y), Z = p.d / 2, X = p.w / 2, H = p.top;
  f.at((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2, 0, () => s.at((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2, 0, () => {
    for (const m of [-1, 1]) {
      const x = m * (X - 0.07); f.box(PAINT, x - 0.07, H - 0.36, -Z, x + 0.07, H - 0.06, Z, 0xb8892e, { ao: 0.75 }); f.box(IRON, x - 0.09, H - 0.08, -Z, x + 0.09, H - 0.04, Z, 0x8b7a68, { skip: 'b' });
      // Tấm che hông thép gỉ, chân chữ A, giằng chéo
      f.at(m * (X - 0.12), 0, 0, m * HALF, () => { f.quad(IRON, [-Z + 0.1, 0.02, 0], [Z - 0.1, 0.02, 0], [Z - 0.1, H - 0.34, 0], [-Z + 0.1, H - 0.34, 0], [[0, 0], [7.8, 0], [7.8, 0.64], [0, 0.64]], 0x8c7a6e, [0.45, 0.45, 0.85, 0.85]); stain(f, 'rust', -1.4, 0.4, 0.006, 2.4, 0.5, 0.8); stain(f, 'rust', 2.2, 0.4, 0.006, 1.8, 0.5, 0.8); for (let i = 0; i <= 4; i++) { const u = -Z + 0.12 + (i * (Z * 2 - 0.24)) / 4; f.box(IRON, u - 0.06, 0, 0, u + 0.06, H - 0.34, 0.09, OXIDE, { skip: 'nbt' }); f.box(CRETE, u - 0.16, 0, 0, u + 0.16, 0.07, 0.12, 0x9a9890, { skip: 'nb' }); if (i < 4) { const w = (Z * 2 - 0.24) / 4; f.strut(IRON, [u, i % 2 ? H - 0.4 : 0.08, 0.04], [u + w, i % 2 ? 0.08 : H - 0.4, 0.04], 0.07, 0.02, 0x7d6656); } } for (let i = 0; i < 9; i++) bolt(s, -Z + 0.5 + i * 0.86, H - 0.21, 0.131, 0.028); });
      hazardStrip(f, m * (X + 0.008), H - 0.21, Z, m);
    }
    gloom(f, -X + 0.12, 0, -Z + 0.12, X - 0.12, H - 0.2, Z - 0.12);
    // Mặt băng: hai mép vểnh, giữa trũng
    for (const [a, b, c, d] of [[-0.86, -0.02, -0.4, -0.13], [-0.4, -0.13, 0.4, -0.13], [0.4, -0.13, 0.86, -0.02]]) f.quad(LUMP, [a, H + b, Z - 0.1], [c, H + d, Z - 0.1], [c, H + d, -Z + 0.1], [a, H + b, -Z + 0.1], [[0, 0], [1, 0], [1, 8], [0, 8]], 0x26282b, [0.9, 0.9, 0.9, 0.9]);
    for (const m of [-1, 1]) { f.drum(IRON, [-0.84, H - 0.2, m * (Z - 0.14)], [0.84, H - 0.2, m * (Z - 0.14)], 0.17, 12, 0x7b7672); f.quad(LUMP, [m * -0.86, 0.06, m * (Z - 0.1)], [m * 0.86, 0.06, m * (Z - 0.1)], [m * 0.86, H - 0.12, m * (Z - 0.05)], [m * -0.86, H - 0.12, m * (Z - 0.05)], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x232528, [0.5, 0.5, 1, 1]); }
    f.box(PAINT, X - 0.42, 0.18, Z - 0.75, X + 0.05, 0.62, Z - 0.12, 0x4f6f74, { ao: 0.8 }); f.drum(PAINT, [X + 0.05, 0.4, Z - 0.44], [X + 0.075, 0.4, Z - 0.44], 0.16, 10, 0x3a4a4e);
    for (let i = 0; i < 32; i++) { const z = (hash(i, p.x) - 0.5) * (Z * 2 - 0.5), x = (hash(i, 7, p.x) - 0.5) * 1.1, q = 0.07 + hash(i, 9, p.x) * 0.1, F = i % 3 ? s : f; F.lump(LUMP, x, H - 0.09 + q * 0.35, z, q, q * 0.75, q, i + p.x * 50, i % 4 ? 0x1f2024 : 0x2f3136); }
    for (let i = 0; i < 16; i++) { const m = i % 2 ? 1 : -1, q = 0.04 + hash(i, 3, p.x) * 0.06; s.lump(LUMP, m * (X + 0.08 + hash(i, 5, p.x) ** 2 * 0.9), q * 0.4, (hash(i, 6, p.x) - 0.5) * Z * 2.2, q, q * 0.8, q, i + 900, 0x222327); }
  }));
}
function hazardStrip(f: Forge, x: number, y: number, Z: number, m: number) { const n = 20; for (let i = 0; i < n; i++) { const z0 = -Z + (i * Z * 2) / n, z1 = z0 + (Z * 2) / n, sk = 0.14, a: V3 = [x, y - 0.1, z0 - sk / 2], b: V3 = [x, y - 0.1, z1 - sk / 2], c: V3 = [x, y + 0.1, z1 + sk / 2], d: V3 = [x, y + 0.1, z0 + sk / 2]; if (hash(i, m, 77) < 0.12) continue; const cl = (v: V3): V3 => [v[0], v[1], Math.max(-Z, Math.min(Z, v[2]))], q = [a, b, c, d].map(cl), k = 0.7 + hash(i, m, 78) * 0.3; if (m < 0) f.quad(PAINT, q[0], q[1], q[2], q[3], [[0, 0], [1, 0], [1, 1], [0, 1]], i % 2 ? 0x24262a : YELLOW, [k, k, k, k]); else f.quad(PAINT, q[1], q[0], q[3], q[2], [[0, 0], [1, 0], [1, 1], [0, 1]], i % 2 ? 0x24262a : YELLOW, [k, k, k, k]); } }

/** Trụ hãm: lõi bê tông sứt, thép góc, đai có bu lông, băng vàng đen mòn. Chừa mặt đèn trạng thái ở y 1,95 và chóp y 3,03 (VucDaVisuals). */
function brake(yd: Yard, p: Piece) {
  const r = localRect(yd.id, p), f = yd.base(p.y), s = yd.small(p.y), H = p.top, sd = p.x * 3 + p.y;
  f.at((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2, 0, () => s.at((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2, 0, () => {
    f.block(CRETE, -0.95, 0, -0.95, 0.95, H - 0.06, 0.95, 0.07, 0xaeb0a9, { ao: 0.5, rough: 0.03, seed: sd }); f.block(CRETE, -1.07, 0, -1.07, 1.07, 0.28, 1.07, 0.06, 0x9b9d96, { ao: 0.5, rough: 0.03, seed: sd + 1 });
    gloom(f, -0.88, 0, -0.88, 0.88, H - 0.08, 0.88); f.block(IRON, -0.72, H - 0.08, -0.72, 0.72, H + 0.02, 0.72, 0.04, 0xa08a78);
    for (let i = 0; i < 4; i++) f.at(0, 0, 0, i * HALF, () => s.at(0, 0, 0, i * HALF, () => {
      for (const y of [0.42, 2.36]) { f.box(IRON, -0.99, y, 0.9, 0.99, y + 0.2, 0.985, 0x8d7565, { skip: 'new' }); for (const x of [-0.75, -0.25, 0.25, 0.75]) bolt(s, x, y + 0.1, 0.993, 0.03); }
      f.box(IRON, -1, 0.28, 0.9, -0.86, H - 0.1, 1, 0x87705f, { skip: 'nbw' }); f.box(IRON, 0.86, 0.28, 0.9, 1, H - 0.1, 1, 0x87705f, { skip: 'nbe' });
      const n = 7; for (let j = 0; j < n; j++) { const a = -0.98 + (j * 1.96) / n, b = a + 1.96 / n, c = (v: number) => Math.max(-0.98, Math.min(0.98, v)), k = 0.72 + hash(j, i, sd) * 0.34; f.quad(PAINT, [c(a - 0.12), 1.02, 1.013], [c(b - 0.12), 1.02, 1.013], [c(b + 0.12), 1.56, 1.013], [c(a + 0.12), 1.56, 1.013], [[a, 0], [b, 0], [b, 0.5], [a, 0.5]], j % 2 ? 0x25272b : YELLOW, [k * 0.8, k * 0.8, k, k]); }
      f.box(IRON, -0.985, 1.0, 0.9, 0.985, 1.58, 1.007, 0x857063, { skip: 'n' }); f.box(PAINT, -0.33, 1.84, 0.9, 0.33, 2.06, 0.995, 0x33383c, { skip: 'n' });
      stain(f, 'rust', -0.3, 2.05, 0.958, 0.9, 0.6, 0.9); stain(f, 'crack', 0.45, 0.76, 0.958, 0.6, 0.5, 0.9); stain(f, 'rust', 0.2, 0.86, 0.96, 1.3, 0.32, 0.8); stain(f, 'moss', 0, 0.42, 0.957, 1.7, 0.5, 0.5); if (i % 2) stain(f, 'chip', 0.42, 2.68, 0.958, 0.6, 0.4, 0.9);
    }));
    for (const a of [-0.55, 0.55]) s.pipe(IRON, [[a, H, 0.42], [a, H + 0.12, 0.42], [a, H + 0.12, 0.14], [a, H, 0.14]], 0.03, 6, OXIDE, 0.05);
  }));
}

/** Bệ đá trú: bia đá xanh khắc huy hiệu Mắt Khe, đai đồng, khiên sáng ở cả hai mặt cho dễ nhận chỗ trú. */
function shelter(yd: Yard, p: Piece) {
  const r = localRect(yd.id, p), f = yd.base(p.y), s = yd.small(p.y), X = p.w / 2, Z = p.d / 2, H = p.top, sd = p.x + p.y * 3, ST = 0xa4aca4;
  f.at((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2, 0, () => s.at((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2, 0, () => {
    f.block(CRETE, -X - 0.05, 0, -Z - 0.05, X + 0.05, 0.3, Z + 0.05, 0.07, 0x8f968f, { ao: 0.5, rough: 0.04, seed: sd }); f.block(CRETE, -X, 0.24, -Z, X, 0.52, Z, 0.09, 0x9ba29a, { rough: 0.03, seed: sd + 1 });
    f.block(CRETE, -X + 0.07, 0.4, -Z + 0.07, X - 0.07, H - 0.3, Z - 0.07, 0.16, ST, { ao: 0.72, rough: 0.05, seed: sd + 2 });
    f.block(CRETE, -X, H - 0.42, -Z, X, H - 0.12, Z, 0.08, 0x98a098, { rough: 0.03, seed: sd + 3 }); f.block(CRETE, -X + 0.3, H - 0.14, -Z + 0.22, X - 0.3, H + 0.2, Z - 0.22, 0.2, 0x8b938b, { rough: 0.05, seed: sd + 4 });
    gloom(f, -X + 0.14, 0, -Z + 0.14, X - 0.14, H - 0.16, Z - 0.14); f.box('bronze', -X - 0.03, H - 0.47, -Z - 0.03, X + 0.03, H - 0.4, Z + 0.03, PATINA); f.box('bronze', -X - 0.025, 0.51, -Z - 0.025, X + 0.025, 0.57, Z + 0.025, PATINA);
    for (const yaw of [0, Math.PI]) f.at(0, 0, 0, yaw, () => {
      const z = Z - 0.07, cy = 1.95, R = 1.24, S: [number, number][] = [[-0.56, 0.56], [0.56, 0.56], [0.56, -0.05], [0, -0.76], [-0.56, -0.05]];
      f.sheet(MARK, [0, cy, z + 0.012], [R, 0, 0], [0, R, 0], markUV('crest'), 0xffffff, 1); ringOf(f, 0, cy, z + 0.01, R + 0.06, 0.035, 24);
      for (const m of [-1, 1]) { f.box('bronze', m * 1.75 - 0.035, 0.75, z, m * 1.75 + 0.035, H - 0.65, z + 0.035, PATINA, { skip: 'n' }); for (let i = 0; i < 4; i++) { const y = 0.95 + i * 0.6; for (const [u, v] of [[0, 0.2], [0.13, 0], [0, -0.2], [-0.13, 0]].map((_, j, a) => [a[j], a[(j + 1) % 4]]) as [number, number][][]) f.strut('bronze', [m * 2.06 + u[0], y + u[1], z + 0.012], [m * 2.06 + v[0], y + v[1], z + 0.012], 0.03, 0.03, 0x6d6848); } }
      S.forEach((a, i) => { const b = S[(i + 1) % 5]; f.log('glow', [a[0], cy + a[1], z + 0.06], [b[0], cy + b[1], z + 0.06], 0.045, 4, 0x58c8b4, -1); }); f.log('glow', [-0.27, cy + 0.05, z + 0.06], [-0.05, cy - 0.22, z + 0.06], 0.04, 5, 0x58c8b4, -1); f.log('glow', [-0.05, cy - 0.22, z + 0.06], [0.31, cy + 0.31, z + 0.06], 0.04, 5, 0x58c8b4, -1);
      stain(f, 'water', -1.2, H - 0.9, z + 0.01, 1.8, 0.9, 0.6); stain(f, 'water', 1.5, H - 0.95, z + 0.01, 1.4, 1.0, 0.6); stain(f, 'moss', 0, 0.8, z + 0.009, X * 1.8, 0.6, 0.8); stain(f, 'crack', yaw ? 1.3 : -1.4, 1.2, z + 0.011, 1.1, 1.1, 0.8);
    });
  }));
}
/** Vành đồng tròn nổi trên mặt +z: bán kính `r`, bản rộng `w`. */
export function ringOf(f: Forge, x: number, y: number, z: number, r: number, w: number, seg: number, hex = PATINA, th = 0.03) {
  for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.28319, b = ((i + 1) / seg) * 6.28319, P = (t: number, q: number, o: number): V3 => [x + Math.sin(t) * q, y + Math.cos(t) * q, z + o]; f.quad('bronze', P(b, r - w, th), P(b, r + w, th), P(a, r + w, th), P(a, r - w, th), [[0, 0], [w, 0], [w, 1], [0, 1]], hex, [0.9, 1.15, 1.15, 0.9]); f.quad('bronze', P(b, r + w, th), P(b, r + w, 0), P(a, r + w, 0), P(a, r + w, th), [[0, 0], [w, 0], [w, 1], [0, 1]], hex, [0.8, 0.6, 0.6, 0.8]); f.quad('bronze', P(a, r - w, th), P(a, r - w, 0), P(b, r - w, 0), P(b, r - w, th), [[0, 0], [w, 0], [w, 1], [0, 1]], hex, [0.8, 0.6, 0.6, 0.8]); }
}
/** Huy hiệu Mắt Khe (crest.ts) chạm nổi trên mặt +z, tâm (x, y, z), bán kính `r`, gờ cao `th`; `eye`: màu con ngươi phát sáng (0: cùng chất đồng). */
export function crestOn(f: Forge, x: number, y: number, z: number, r: number, hex = PATINA, eye = 0x58c8b4, th = r * 0.09) {
  for (const q of CREST_FACETS) { const lamp = q.glow && eye > 0, k = q.lit ? 1.18 : 0.76, p = q.p.map(([a, b, c]): V3 => [x + a * r, y + b * r, z + 0.004 + c * th]); f.quad(lamp ? 'glow' : 'bronze', p[0], p[1], p[2], p[3], q.p.map(([a, b]) => [a * r, b * r]), lamp ? eye : hex, [k, k, k, k]); }
}

/** Lan can che khe: cọc thép, ba thanh ván ốp kín, tay vịn ống sơn vàng đen mòn. */
function guard(yd: Yard, p: Piece) {
  const x = yd.wx(p.x), y0 = p.y - p.d / 2, n = Math.max(1, Math.round(p.d / 1.5)), w = p.d / n; gloom(yd.base(p.y), x - 0.02, 0, yd.wz(y0 + p.d), x + 0.02, 0.93, yd.wz(y0));
  for (let i = 0; i < n; i++) {
    const a = y0 + i * w, b = a + w, f = yd.base(a), z0 = yd.wz(b), z1 = yd.wz(a), h = hash(i, p.x, p.y);
    for (let j = 0; j < 3; j++) { const lo = 0.03 + j * 0.3, sag = (hash(i, j, p.x + p.y) - 0.5) * 0.03, hex = [0x9c8a74, 0x857665, 0xa89880][Math.floor(hash(i, j, 3 + p.x) * 3)]; f.box(WOOD, x - 0.045, lo + sag, z0 + 0.01, x + 0.045, lo + 0.275 + sag, z1 - 0.01, hex, { rot: true, ao: j ? 0.9 : 0.6, skip: 'nsb' }); }
    f.box(IRON, x - 0.08, 0, z1 - 0.05, x + 0.08, 0.98, z1 + 0.03, 0x9a765c, { skip: 'b', ao: 0.6 });
    const q = 2; for (let j = 0; j < q; j++) f.log(PAINT, [x, 0.985, z1 - (j * w) / q], [x, 0.985, z1 - ((j + 1) * w) / q], 0.042, 5, (i * q + j) % 2 ? 0x2a2c30 : h < 0.2 ? 0xa8893e : YELLOW, -1);
  }
  const z = yd.wz(p.y + p.d / 2); yd.base(p.y).box(IRON, x - 0.08, 0, z - 0.01, x + 0.08, 0.98, z + 0.07, 0x9a765c, { skip: 'b', ao: 0.6 });
}

/** Cầu ván: tấm gỗ rời có khe hở và đinh, bản thép kín bên dưới (nhìn qua khe ván không lọt trời), thanh chống xuống vách khe. */
function bridge(yd: Yard, p: Piece) {
  const f = yd.base(p.y), s = yd.small(p.y), X = yd.wx(p.x), n = Math.round(p.d / 0.3), w = p.d / n, y0 = p.y - p.d / 2, A = X - p.w / 2, B = X + p.w / 2;
  for (let i = 0; i < n; i++) {
    const z1 = yd.wz(y0 + i * w) - 0.013, z0 = z1 - w + 0.026, h = hash(i, p.x, p.y), hex = [0xa08c76, 0x8a7763, 0xb09c84, 0x7c6c5a, 0x94826e][Math.floor(h * 5)], y = -0.004 - hash(i, p.y) * 0.01, e = hash(i, 5, p.y) * 0.07;
    f.box(WOOD, A - 0.05 + e, y - 0.06, z0, B + 0.05 - hash(i, 6, p.y) * 0.07, y, z1, hex, { rot: true, skip: 'b' }); for (const x of [A + 0.22, B - 0.22]) s.sheet(LUMP, [x, y + 0.004, z0 + (z1 - z0) * (0.35 + h * 0.3)], [0.012, 0, 0], [0, 0, -0.012], [0, 0, 1, 1], 0x2c2622);
  }

  const zn = yd.wz(y0 + p.d), zs = yd.wz(y0); f.box(IRON, A - 0.12, -0.44, zn - 0.02, B + 0.12, -0.1, zs + 0.02, 0x3d3833); for (const [u, v] of [[A - 0.45, A + 0.06], [B - 0.06, B + 0.45]]) f.box(IRON, u, -0.1, zn - 0.02, v, -0.03, zs + 0.02, 0x5c4f46, { skip: 'b' });
  for (const z of [zs - 0.12, zn + 0.12]) { f.strut(IRON, [A, -0.52, z], [B, -0.52, z], 0.14, 0.12, 0x6d5648); f.strut(IRON, [A, -2.3, z], [X, -0.56, z], 0.1, 0.1, 0x6d5648); f.strut(IRON, [B, -2.3, z], [X, -0.56, z], 0.1, 0.1, 0x6d5648); }
  decal(yd, 'smear', p.x, p.y, 2.4, 3.4, 0.5, 0.006, 0.5);
}

/** Đường ray thật: tà vẹt gỗ cách đều 0,75 m, bản đệm, ray có đế – thân – nấm, mối nối. Tim ray `cx`, từ y0 tới y1. */
export function railway(yd: Yard, cx: number, y0: number, y1: number) {
  const X = yd.wx(cx), n = Math.round((y1 - y0) / 0.75);
  for (let i = 0; i <= n; i++) {
    const y = y0 + i * 0.75; if (yd.toSolid(cx, y) < 0.1) continue; const z = yd.wz(y) + (hash(i, cx) - 0.5) * 0.06, f = yd.big(y), s = yd.small(y), hex = [0x6e5d4e, 0x5c4d41, 0x7d6b5a][i % 3];
    f.at(X + (hash(i, 3, cx) - 0.5) * 0.1, 0, z, (hash(i, 4, cx) - 0.5) * 0.05, () => { f.box(WOOD, -1.42, -0.02, -0.12, 1.42, 0.04, 0.12, hex, { rot: true, skip: 'b' }); });
    for (const m of [-1, 1]) { f.box(IRON, X + m - 0.17, 0.02, z - 0.075, X + m + 0.17, 0.05, z + 0.075, 0x8a6c58, { skip: 'bew' }); const e = (i + (m > 0 ? 1 : 0)) % 2 ? 0.12 : -0.12; s.box(IRON, X + m + e - 0.022, 0.05, z - 0.022, X + m + e + 0.022, 0.074, z + 0.022, 0x5a4a40, { skip: 'bnew' }); }
  }
  const L = 7.5, m = Math.round((y1 - y0) / L), P: [number, number][] = [[0.075, 0.045], [0.07, 0.054], [0.014, 0.06], [0.014, 0.08], [0.036, 0.085], [0.036, 0.1], [0.026, 0.106]];
  for (let j = 0; j < m; j++) for (const sd of [-1, 1]) {
    const a = y0 + ((y1 - y0) * j) / m, b = y0 + ((y1 - y0) * (j + 1)) / m - 0.012, f = yd.big(a), za = yd.wz(a), zb = yd.wz(b), x = X + sd;
    for (const q of [-1, 1]) for (let i = 0; i + 1 < P.length; i++) { const [u, h] = P[i], [v, g] = P[i + 1], A: V3 = [x + q * u, h, q > 0 ? za : zb], B: V3 = [x + q * u, h, q > 0 ? zb : za], C: V3 = [x + q * v, g, q > 0 ? zb : za], D: V3 = [x + q * v, g, q > 0 ? za : zb]; f.quad(IRON, A, B, C, D, [[0, 0], [L, 0], [L, 0.05], [0, 0.05]], i > 3 ? 0xb8a89a : 0x96705a, [1, 1, 1, 1]); }
    f.quad('iron', [x - 0.026, 0.106, za], [x + 0.026, 0.106, za], [x + 0.026, 0.106, zb], [x - 0.026, 0.106, zb], [[0, 0], [1, 0], [1, 1], [0, 1]], 0xc4cacc); if (j) f.box(IRON, x - 0.03, 0.056, za - 0.3, x + 0.03, 0.082, za + 0.3, 0x7d6456, { skip: 'b' });
  }
}

/** Bệ bê tông ải 3: mặt tấm nứt, mép bọc thép góc sơn vàng mòn, ngấn nước rêu ở hông. */
function island(yd: Yard, p: Piece) {
  const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, y0 = p.y - p.d / 2, y1 = p.y + p.d / 2, H = p.top; creteFloor(yd, x0, y0, x1, y1, H, 0xc2c4ba, 2.6, 0.5); gloom(yd.base(p.y), yd.wx(x0) + 0.05, 0, yd.wz(y1) + 0.1, yd.wx(x1) - 0.05, H - 0.08, yd.wz(y0) - 0.1);
  for (const [y, yaw] of [[y0, 0], [y1, Math.PI]] as const) {
    const f = yd.base(y); f.at(yd.wx(p.x), 0, yd.wz(y), yaw, () => {
      f.quad(CRETE, [-p.w / 2, 0, 0], [p.w / 2, 0, 0], [p.w / 2, H, 0], [-p.w / 2, H, 0], [[0, 0], [p.w, 0], [p.w, H], [0, H]], 0xa9ada4, [0.42, 0.42, 1, 1]); for (let i = 0; i < 3; i++) stain(f, 'moss', -p.w / 3 + (i * p.w) / 3, 0.25, 0.006, p.w / 3 + 0.2, 0.62, 1);
      const n = 16; for (let i = 0; i < n; i++) { if (hash(i, p.x, yaw) < 0.12) continue; const a = -p.w / 2 + (i * p.w) / n, b = a + p.w / n, c = i % 2 ? 0x2b2d30 : YELLOW, k = 0.62 + hash(i, 4, p.x) * 0.36; f.quad(PAINT, [a, H - 0.12, 0.012], [b, H - 0.12, 0.012], [b, H + 0.008, 0.012], [a, H + 0.008, 0.012], [[a, 0], [b, 0], [b, 0.12], [a, 0.12]], c, [k, k, k, k]); f.quad(PAINT, [a, H + 0.008, 0.012], [b, H + 0.008, 0.012], [b, H + 0.008, -0.16], [a, H + 0.008, -0.16], [[a, 0], [b, 0], [b, 0.16], [a, 0.16]], c, [k, k, k, k]); }
    });
  }
}
/** Dốc lên bệ: khía chống trượt ngang, hai má bê tông. */
function ramp(yd: Yard, p: Piece) {
  const r = localRect(yd.id, p), up = p.slope > 0, hi = up ? r.maxX : r.minX, lo = up ? r.minX : r.maxX, H = p.top, n = Math.round(p.d / 1.6);
  for (let j = 0; j < n; j++) {
    const z1 = r.maxZ - ((r.maxZ - r.minZ) * j) / n, z0 = r.maxZ - ((r.maxZ - r.minZ) * (j + 1)) / n, f = yd.base(p.y), M = 3;
    for (let i = 0; i < M; i++) { const a = r.minX + ((r.maxX - r.minX) * i) / M, b = r.minX + ((r.maxX - r.minX) * (i + 1)) / M, Y = (x: number) => (H * (x - lo)) / (hi - lo), k = (x: number, z: number) => (0.62 + 0.4 * (Y(x) / H)) * (0.8 + noise(x * 0.8, z * 0.8, 71) * 0.36); f.quad(CRETE, [a, Y(a), z1], [b, Y(b), z1], [b, Y(b), z0], [a, Y(a), z0], [[a, z1], [b, z1], [b, z0], [a, z0]], 0xb9bcb2, [k(a, z1), k(b, z1), k(b, z0), k(a, z0)]); }
    if (hash(j, p.x) < 0.5) yd.base(p.y).sheet(MARK, [(r.minX + r.maxX) / 2, H / 2 + 0.008, (z0 + z1) / 2], [(r.maxX - r.minX) / 2 * 0.9, (up ? 1 : -1) * H / 2 * 0.9, 0], [0, 0, -(z1 - z0) / 2], markUV(hash(j, p.x) < 0.25 ? 'crack' : 'smear'), 0xffffff, 0.7);
  }
  const f = yd.base(p.y), C = 0xa9ada4; for (let i = 1; i < 9; i++) { const x = lo + ((hi - lo) * i) / 9, y = (H * i) / 9 + 0.006, d = 0.035 * (hi > lo ? 1 : -1), g = (H / 3) * 0.035; f.quad(MARK, ...((up ? [[x - d, y - g, r.maxZ - 0.15], [x + d, y + g, r.maxZ - 0.15], [x + d, y + g, r.minZ + 0.15], [x - d, y - g, r.minZ + 0.15]] : [[x + d, y + g, r.maxZ - 0.15], [x - d, y - g, r.maxZ - 0.15], [x - d, y - g, r.minZ + 0.15], [x + d, y + g, r.minZ + 0.15]]) as [V3, V3, V3, V3]), quadUV('joint'), 0xffffff, [0.6, 0.6, 0.6, 0.6]); }
  for (const z of [r.minZ, r.maxZ]) if ((z === r.maxZ) === up) f.tri(CRETE, [lo, 0, z], [hi, 0, z], [hi, H, z], [lo, 0], [hi, 0], [hi, H], C, [0.5, 0.5, 1]); else f.tri(CRETE, [hi, 0, z], [lo, 0, z], [hi, H, z], [hi, 0], [lo, 0], [hi, H], C, [0.5, 0.5, 1]);
}
const quadUV = (m: Mark) => { const t = markUV(m); return [[t[0], t[3]], [t[0], t[1]], [t[2], t[1]], [t[2], t[3]]]; };

/** Dựng một khối của layout (đất, tà vẹt, ray làm riêng ở rooms.ts). */
export function structure(yd: Yard, p: Piece, no: number) {
  if (p.kind === 'ramp') return ramp(yd, p);
  if (p.kind === 'floor') { if (p.top > 0) island(yd, p); else if (p.name === 'bridge') bridge(yd, p); return; }
  if (p.kind !== 'solid') return;
  if (p.name === 'shed') return shed(yd, p, no);
  if (p.name === 'belt') return belt(yd, p);
  if (p.name === 'brake') return brake(yd, p);
  if (p.name === 'shelter') return shelter(yd, p);
  if (p.name === 'guard') return guard(yd, p);
  // Tường lửng dọc sân, tường hai đầu, tường hành lang: mặt trong là mặt nhìn từ sân
  const r = localRect(yd.id, p), long = p.d > p.w, seed = Math.round(p.x * 7 + p.y * 3 + yd.id * 100), H = p.top;
  if (long) {
    const link = p.y > yd.D, left = link ? p.x < yd.W / 2 : p.x < yd.W / 2, step = 25, n = Math.max(1, Math.ceil(p.d / step));   // khúc dài cắt theo khúc sân
    for (let i = 0; i < n; i++) { const a = p.y - p.d / 2 + (p.d * i) / n, b = a + p.d / n, f = yd.base((a + b) / 2), s = yd.small((a + b) / 2), y = left ? a : b; f.at(left ? r.maxX : r.minX, 0, yd.wz(y), left ? HALF : -HALF, () => s.at(left ? r.maxX : r.minX, 0, yd.wz(y), left ? HALF : -HALF, () => panelWall(f, s, b - a, H, p.w, seed + i * 17))); }
    return;
  }
  const front = p.y > yd.D / 2, f = yd.base(p.y), s = yd.small(p.y), yaw = front ? 0 : Math.PI; f.at(front ? r.minX : r.maxX, 0, front ? r.maxZ : r.minZ, yaw, () => s.at(front ? r.minX : r.maxX, 0, front ? r.maxZ : r.minZ, yaw, () => { panelWall(f, s, p.w, H, p.d, seed); barbed(s, p.w, H, p.d); }));
}

/** Khung cổng: tháp nâng cửa hai trụ thép giằng chéo cao 8 m, puli trên đỉnh, đèn báo, biển tên sân. `into`: z của phía người đi tới (1 = +z). */
export function gate(yd: Yard, y: number, into: number, sign: string | null) {
  const f = yd.base(y), s = yd.small(y), Z = yd.wz(y), H = 8.3, A = LINK.half + 0.02, C = 0x8c7466;
  f.at(0, 0, Z, into > 0 ? 0 : Math.PI, () => s.at(0, 0, Z, into > 0 ? 0 : Math.PI, () => {
    for (const m of [-1, 1]) {
      const x0 = m * A, x1 = m * (A + 0.46), lo = Math.min(x0, x1), hi = Math.max(x0, x1);
      f.block(CRETE, lo - 0.06, 0, -0.42, hi + 0.08, 0.34, 0.42, 0.05, 0x9c9e96, { ao: 0.55, rough: 0.03, seed: m + 5 });
      for (const x of [lo + 0.05, hi - 0.05]) for (const z of [-0.28, 0.28]) f.box(IRON, x - 0.05, 0.3, z - 0.05, x + 0.05, H, z + 0.05, C, { skip: 'b' });
      const n = 5, h = (H - 0.4) / n; for (let i = 0; i < n; i++) { const a = 0.36 + i * h, b = a + h; for (const z of [-0.28, 0.28]) { f.strut(IRON, [lo + 0.05, i % 2 ? b : a, z], [hi - 0.05, i % 2 ? a : b, z], 0.05, 0.03, 0x7c6456); if (i % 2) f.strut(IRON, [lo + 0.05, a, z], [hi - 0.05, a, z], 0.05, 0.03, 0x7c6456); } { const x = m > 0 ? lo + 0.05 : hi - 0.05; f.strut(IRON, [x, i % 2 ? b : a, -0.28], [x, i % 2 ? a : b, 0.28], 0.03, 0.05, 0x7c6456); } }
      for (let i = 0; i < 6; i++) { const u = 0.4 + i * 0.26; f.box(PAINT, lo - 0.004, u, 0.29, hi + 0.004, u + 0.26, 0.345, i % 2 ? 0x26282c : YELLOW, { skip: 'nbt' }); }
      for (const u of [0.42, 1.94]) for (const x of [lo + 0.1, hi - 0.1]) bolt(s, x, u, 0.35, 0.03);
      // Chân chống ra sau, chỉ ở trên cao
      f.strut(IRON, [m * (A + 0.3), 7.4, 0], [m * (A + 2.6), 2.1, 0], 0.16, 0.16, 0x8a6852); f.strut(IRON, [m * (A + 0.3), 4.6, 0], [m * (A + 1.42), 4.6, 0], 0.09, 0.09, 0x8a6852);
      f.lathe('glow', m * 3.4, 3.98, 0.42, [[0, 0], [0.1, 0.05], [0.1, 0.16], [0, 0.22]], 8, 0xff7a2a); f.lathe(PAINT, m * 3.4, 4.18, 0.42, [[0.15, 0], [0.04, 0.12]], 8, 0x30363a);
    }
    for (const z of [-0.33, 0.33]) { f.strut(IRON, [-A, 4.22, z], [A, 4.22, z], 0.1, 0.16, C); f.strut(IRON, [-A, 5.16, z], [A, 5.16, z], 0.1, 0.14, C); const n = 6; for (let i = 0; i < n; i++) { const a = -A + (i * A * 2) / n, b = a + (A * 2) / n; f.strut(IRON, [a, i % 2 ? 5.12 : 4.26, z], [b, i % 2 ? 4.26 : 5.12, z], 0.06, 0.04, 0x7c6456); } }
    for (const z of [-0.28, 0.28]) f.strut(IRON, [-A - 0.4, H, z], [A + 0.4, H, z], 0.12, 0.2, C, true);
    f.shade(() => { for (const m of [-1, 1]) { const a = m * (A + 0.05), b = m * (A + 0.41); for (const x of [a, b]) for (const z of [-0.28, 0.28]) f.strut(IRON, [x, 0, z], [x, H, z], 0.09, 0.09, 0); f.strut(IRON, [m * (A + 0.3), 7.4, 0], [m * (A + 2.6), 2.1, 0], 0.15, 0.15, 0); } f.box(IRON, -A, 4.3, -0.3, A, 5.1, 0.3, 0); f.strut(IRON, [-A - 0.4, H, 0], [A + 0.4, H, 0], 0.6, 0.16, 0); });
    // Puli và cáp nâng cửa
    for (const m of [-2.4, 2.4]) { ringWheel(f, m, H + 0.62, 0, 0.5); f.drum(IRON, [m, H + 0.62, -0.34], [m, H + 0.62, 0.34], 0.06, 8, 0x4c4a48); for (const z of [-0.28, 0.28]) { f.strut(IRON, [m - 0.4, H + 0.05, z], [m, H + 0.68, z], 0.08, 0.08, C); f.strut(IRON, [m + 0.4, H + 0.05, z], [m, H + 0.68, z], 0.08, 0.08, C); } s.pipe(IRON, [[m + 0.5, H + 0.62, 0], [m + 0.5, 5.3, 0]], 0.014, 4, 0x3c3a38); }
    hazard(f, -A, 0.36, A, 0.39, 4.15, 4.285, PAINT);
    if (sign) board(f, sign, 0, 4.7, 0.42, 7.2);
  }));
}
/** Bánh puli: vành và nan hoa, trục ngang z. */
function ringWheel(f: Forge, x: number, y: number, z: number, r: number) { const n = 10; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, P = (t: number): V3 => [x + Math.sin(t) * r, y + Math.cos(t) * r, z]; f.strut(IRON, P(a), P(b), 0.12, 0.07, 0x5b5450); if (i % 2 === 0) f.strut(IRON, [x, y, z], P(a), 0.045, 0.045, 0x5b5450); } }
export { OXIDE, HALF };
