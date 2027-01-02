import { hash, type V3 } from '../../saPa/kit';
import type { Forge } from '../forge';
import { decal } from '../ground';
import { LINK } from '../layout';
import { CRETE, IRON, LUMP, PAINT, YELLOW } from '../parts';
import { banner, outfit, pumpPipes } from '../props';
import { board } from '../structures';
import type { Yard } from '../yard';
import { bolt, both, dimmer, face, gloom, handwheel, item, lay, stain } from './khe0';
import type { Own } from './types';

/** Sân 3 Nhà bơm số 6: hầm bơm ngập nước. Tường chắn bê tông gờ tràn, lỗ thoát rỉ rêu, miệng cống song sắt; cổng là vòm ống thép mặt bích; máy bơm, bình áp lực, cụm van dọc vách; cầu ống bắc ngang sân. */
const SLAB = 0xb4bab2, WET = 0x8e968e, TEAL = 0x5f8580, DEEP = 0x4c7471, PIPE = 0x9c7a66, MOTOR = 0x5d7f92, STEEL = 0x8d8a84, DIAL = 0xe4e0d2, INK = 0x24282a;

/** Cặp mặt bích ép nhau quanh trục a→b tại p, kèm bu lông. */
function joint(f: Forge, s: Forge, p: V3, d: V3, r: number, hex = TEAL) {
  const at = (t: number): V3 => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t], u: V3 = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], v: V3 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; f.drum(PAINT, at(-0.075), at(-0.01), r, 18, hex); f.drum(PAINT, at(0.01), at(0.075), r, 18, dimmer(hex, 0.92));
  const n = Math.max(6, Math.round(r * 22)); for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, c = Math.cos(a) * r * 0.86, q = Math.sin(a) * r * 0.86, o = (t: number): V3 => { const k = at(t); return [k[0] + u[0] * c + v[0] * q, k[1] + u[1] * c + v[1] * q, k[2] + u[2] * c + v[2] * q]; }; s.strut(IRON, o(-0.105), o(0.105), 0.04, 0.04, 0x4a4542, true); }
}
/** Đồng hồ áp lực quay về +z. */
function dial(f: Forge, x: number, y: number, z: number, r: number, turn: number) { f.drum(PAINT, [x, y, z - 0.06], [x, y, z], r * 1.16, 16, 0x3c4648); f.drum(PAINT, [x, y, z], [x, y, z + 0.006], r, 16, DIAL); for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.55; f.strut(PAINT, [x + Math.sin(a) * r * 0.74, y + Math.cos(a) * r * 0.74, z + 0.009], [x + Math.sin(a) * r * 0.92, y + Math.cos(a) * r * 0.92, z + 0.009], 0.012, 0.004, INK); } f.strut(PAINT, [x, y, z + 0.011], [x + Math.sin(turn) * r * 0.76, y + Math.cos(turn) * r * 0.76, z + 0.011], 0.016, 0.004, 0x1c1f20); }
/** Van cổng đứng trên ống ngang tại (x, y, z), tay quay quay về +z. */
function valve(f: Forge, x: number, y: number, z: number, k: number, wheel = YELLOW) { f.block(PAINT, x - 0.2 * k, y - 0.26 * k, z - 0.2 * k, x + 0.2 * k, y + 0.3 * k, z + 0.2 * k, 0.05 * k, DEEP); f.drum(PAINT, [x, y, z + 0.18 * k], [x, y, z + 0.34 * k], 0.15 * k, 12, TEAL); f.drum(IRON, [x, y, z + 0.3 * k], [x, y, z + 0.62 * k], 0.035 * k, 7, 0x6a6058); handwheel(f, x, y, z + 0.6 * k, 0.3 * k, wheel); }

/** Tường chắn nước: tấm bê tông đúc, sườn đỡ, gờ tràn chìa ra, lỗ thoát rỉ rêu, ống kỹ thuật, thước đo mực nước; tường đầu sân thêm miệng cống song sắt. */
function wall(f: Forge, s: Forge, L: number, H: number, T: number, q: number) {
  const tall = H > 1.8, n = Math.max(1, Math.round(L / 2.6)), w = L / n; gloom(f, 0, 0, -T, L, H - 0.05, -0.1); face(f, CRETE, 0, 0, L, H - 0.1, -0.05, 0x565a56, [0.5, 0.5, 0.6, 0.6]);
  for (let i = 0; i < n; i++) {
    const a = i * w, b = a + w, c = a + w / 2, h = hash(i, q, 1), hex = dimmer(SLAB, 0.92 + h * 0.14); f.block(CRETE, a + 0.012, 0, -0.12, b - 0.012, H - 0.17, 0, 0.022, hex, { ao: 0.45, rough: 0.012, seed: q + i });
    for (const x of [a + w * 0.12, b - w * 0.12]) for (const y of tall ? [0.55, 1.4] : [0.72]) s.drum(CRETE, [x, y, -0.02], [x, y, 0.004], 0.028, 8, 0x6c706a);   // lỗ ti cốp pha
    if (tall && i % 2 === 1) {   // miệng cống
      f.drum(PAINT, [c, 1.02, -0.02], [c, 1.02, 0.05], 0.5, 22, TEAL); f.drum(LUMP, [c, 1.02, 0.045], [c, 1.02, 0.056], 0.39, 22, 0x101516); for (let k = -3; k <= 3; k++) { const x = c + k * 0.105, e = Math.sqrt(Math.max(0, 0.39 ** 2 - (k * 0.105) ** 2)); f.box(IRON, x - 0.014, 1.02 - e, 0.054, x + 0.014, 1.02 + e, 0.082, 0x7c6456, { skip: 'n' }); } f.box(IRON, c - 0.38, 1.0, 0.056, c + 0.38, 1.04, 0.09, 0x7c6456, { skip: 'n' }); for (let k = 0; k < 10; k++) { const t = k * 0.6283 + 0.3; bolt(s, c + Math.sin(t) * 0.445, 1.02 + Math.cos(t) * 0.445, 0.054, 0.024, 0x4a4542); } stain(f, 'moss', c, 0.36, 0.006, 0.9, 0.72, 1); stain(f, 'water', c + 0.05, 0.5, 0.008, 0.7, 0.9, 0.9); f.shade(() => f.box(CRETE, c - 0.4, 0.62, 0, c + 0.4, 1.42, 0.05, 0));
    } else for (const x of [c - w * 0.22, c + w * 0.2]) { const y = tall ? 0.8 : 0.46; f.drum(IRON, [x, y, -0.05], [x, y, 0.075], 0.052, 9, 0x7c6456); f.drum(LUMP, [x, y, 0.07], [x, y, 0.079], 0.038, 9, 0x0e1112); stain(f, 'moss', x, y - 0.28, 0.007, 0.34, 0.56, 1); stain(f, 'rust', x + 0.02, y - 0.12, 0.009, 0.2, 0.34, 0.7); }
    if (h > 0.62) stain(f, 'crack', c + (h - 0.8) * 1.4, H * 0.5, 0.005, 1.1, H * 0.8, 0.8); stain(f, 'water', a + w * (0.2 + h * 0.6), H - 0.52, 0.006, 1.0, 0.7, 0.7); stain(f, 'moss', c, 0.16, 0.01, w * 0.98, 0.4, 1);
    if (!tall && i % 3 === 1) { const x = b - 0.42; f.box(PAINT, x - 0.075, 0.05, 0, x + 0.075, H - 0.2, 0.014, DIAL, { skip: 'n' }); for (let k = 0; k < 10; k++) f.box(PAINT, x - 0.07, 0.1 + k * 0.1, 0.012, x + (k % 5 ? -0.02 : 0.03), 0.116 + k * 0.1, 0.018, k % 5 ? INK : 0x2f5f78, { skip: 'n' }); stain(f, 'rust', x, 0.3, 0.02, 0.2, 0.5, 0.6); }
  }
  for (let i = 0; i <= n; i += 2) { const x = Math.min(L - 0.17, Math.max(0.17, i * w)); f.block(CRETE, x - 0.16, 0, -T, x + 0.16, H - 0.16, 0.075, 0.03, dimmer(SLAB, 0.9), { ao: 0.45, rough: 0.02, seed: q + i }); stain(f, 'moss', x, 0.25, 0.079, 0.3, 0.5, 0.9); }
  // Gờ tràn: máng bê tông chìa ra, mép vát, vệt vôi
  const E = Math.max(1, Math.round(L / 3.9)), v = L / E; for (let i = 0; i < E; i++) { f.block(CRETE, i * v + 0.006, H - 0.12, -T - 0.03, (i + 1) * v - 0.006, H, 0.09, 0.025, dimmer(SLAB, 1.04), { rough: 0.02, seed: q + i * 3 }); } f.quad(CRETE, [0, H - 0.19, 0], [L, H - 0.19, 0], [L, H - 0.12, 0.088], [0, H - 0.12, 0.088], [[0, 0], [L, 0], [L, 0.12], [0, 0.12]], WET, [0.55, 0.55, 0.7, 0.7]);
  if (!tall) { const y = H - 0.27; f.pipe(PAINT, [[0, y, 0.05], [L, y, 0.05]], 0.034, 7, DEEP); for (let i = 0; i < L / 1.3; i++) s.box(IRON, 0.5 + i * 1.3, y - 0.055, 0.0, 0.545 + i * 1.3 > L ? L : 0.545 + i * 1.3, y + 0.055, 0.09, 0x5a5450, { skip: 'n' }); }
}

/** Cổng: vòm ống thép lớn nối mặt bích, van chính ở đỉnh vòm, ống phụ chạy song song, bảng thép treo biển, bệ bê tông ướt. */
function gate(f: Forge, s: Forge) {
  const A = LINK.half + 0.02, X = A + 0.5, Y = 6.15;
  f.pipe(IRON, [[-X, 0.3, 0], [-X, Y, 0], [X, Y, 0], [X, 0.3, 0]], 0.37, 18, PIPE, 1.0); f.pipe(PAINT, [[-X - 0.62, 0.3, -0.12], [-X - 0.62, Y + 0.72, -0.12], [X + 0.62, Y + 0.72, -0.12], [X + 0.62, 0.3, -0.12]], 0.15, 12, 0x6b8a86, 0.6);
  both((m) => {
    f.block(CRETE, m > 0 ? A + 0.02 : -A - 1.4, 0, -0.62, m > 0 ? A + 1.4 : -A - 0.02, 0.46, 0.56, 0.06, WET, { ao: 0.5, rough: 0.04, seed: m + 2 }); f.at(0, 0, 0.56, 0, () => stain(f, 'moss', m * (A + 0.7), 0.24, 0.006, 1.34, 0.46, 1)); for (const y of [0.62, 2.5, 4.35]) joint(f, s, [m * X, y, 0], [0, 1, 0], 0.485); joint(f, s, [m * 1.75, Y, 0], [1, 0, 0], 0.5); for (const y of [1.6, 3.5]) f.box(IRON, m > 0 ? X - 0.05 : -X - 0.75, y, -0.3, m > 0 ? X + 0.75 : -X + 0.05, y + 0.09, 0.42, 0x6a6058);
    valve(f, m * X, 1.95 - 0.35, 0.25, 0.8); f.pipe(PAINT, [[m * (X - 0.05), 3.0, 0.3], [m * (X - 0.05), 3.0, 0.52]], 0.03, 7, 0x6b8a86); dial(f, m * (X - 0.05), 3.0, 0.56, 0.17, m * 0.9); f.box(PAINT, m * 2.6 - 0.05, 5.2, -0.42, m * 2.6 + 0.05, Y + 0.42, 0.42, 0x6a7a76); stain(f, 'rust', m * X, 1.2, 0.376, 0.4, 1.0, 0.7);
  });
  f.block(PAINT, -0.52, Y - 0.56, -0.46, 0.52, Y + 0.56, 0.46, 0.12, DEEP); f.drum(PAINT, [0, Y, 0.44], [0, Y, 0.66], 0.36, 16, TEAL); f.drum(IRON, [0, Y, 0.6], [0, Y, 0.98], 0.06, 9, 0x6a6058); handwheel(f, 0, Y, 0.95, 0.66, YELLOW); joint(f, s, [-0.62, Y, 0], [1, 0, 0], 0.5); joint(f, s, [0.62, Y, 0], [1, 0, 0], 0.5);
  f.box(IRON, -A - 0.1, 4.24, -0.1, A + 0.1, 5.28, 0.2, 0x72787a, { ao: 0.9 }); for (const y of [4.2, 5.24]) f.box(IRON, -A - 0.14, y, -0.2, A + 0.14, y + 0.1, 0.32, STEEL); for (let i = 0; i < 9; i++) { const x = -A + 0.2 + (i * (A * 2 - 0.4)) / 8; f.box(IRON, x - 0.03, 4.3, 0.2, x + 0.03, 5.24, 0.29, STEEL, { skip: 'ntb' }); }
}
/** Cột đèn: ống thép uốn cổ ngỗng từ hộp van, chụp đèn kín nước có lồng, ánh trắng xanh. */
function lamp(f: Forge, s: Forge, q: number) {
  f.block(CRETE, -0.24, 1.14, -0.2, 0.24, 1.32, 0.18, 0.03, WET, { rough: 0.02, seed: q }); f.drum(PAINT, [0, 1.3, 0], [0, 1.36, 0], 0.15, 12, TEAL); f.pipe(PAINT, [[0, 1.3, 0], [0, 4.45, 0], [0, 4.45, 0.62], [0, 4.2, 0.62]], 0.058, 10, 0x6b8a86, 0.28); for (const y of [2.5, 3.9]) f.drum(PAINT, [0, y - 0.05, 0], [0, y + 0.05, 0], 0.085, 10, DEEP);
  f.box(PAINT, -0.13, 1.78, 0.05, 0.13, 2.2, 0.19, 0x55706c); s.box(PAINT, -0.09, 1.95, 0.19, 0.09, 2.14, 0.196, DIAL, { skip: 'n' }); f.lathe(PAINT, 0, 4.08, 0.62, [[0.17, 0], [0.18, 0.05], [0.09, 0.15], [0.075, 0.2]], 12, DEEP); f.lathe('glow', 0, 3.84, 0.62, [[0, 0], [0.08, 0.02], [0.105, 0.1], [0.095, 0.24]], 12, 0x9fb8b0);
  for (let i = 0; i < 6; i++) { const a = i * 1.0472, S = Math.sin(a), C = Math.cos(a); s.pipe(IRON, [[S * 0.15, 4.1, 0.62 + C * 0.15], [S * 0.145, 3.86, 0.62 + C * 0.145], [S * 0.03, 3.78, 0.62 + C * 0.03]], 0.008, 3, 0x4a5050); }
}

// ───── Đồ dọc vách ─────
/** Tổ máy bơm ly tâm: động cơ cánh tản nhiệt, khớp nối có chụp vàng, buồng xoắn, ống hút ống đẩy. */
const pump = item(1.55, (f, s, q) => {
  f.block(CRETE, -1.45, 1.12, -1.15, 1.35, 1.42, -0.12, 0.05, WET, { rough: 0.03, seed: q }); f.box(IRON, -1.35, 1.42, -0.95, 0.95, 1.52, -0.32, 0x6a6058); const y = 1.98, z = -0.64; f.drum(PAINT, [-1.28, y, z], [-0.38, y, z], 0.34, 16, MOTOR); for (let i = 0; i < 8; i++) f.drum(PAINT, [-1.16 + i * 0.1, y, z], [-1.13 + i * 0.1, y, z], 0.385, 16, dimmer(MOTOR, 0.85)); f.drum(PAINT, [-1.4, y, z], [-1.26, y, z], 0.37, 16, dimmer(MOTOR, 0.7)); f.box(PAINT, -1.0, y + 0.3, z - 0.16, -0.62, y + 0.54, z + 0.16, dimmer(MOTOR, 0.9)); both((m) => f.box(PAINT, -1.15, 1.5, z + m * 0.24 - 0.05, -0.5, 1.72, z + m * 0.24 + 0.05, dimmer(MOTOR, 0.8)));
  f.box(PAINT, -0.38, 1.76, z - 0.2, -0.02, 2.2, z + 0.2, YELLOW); f.drum(PAINT, [0.02, y, z], [0.34, y, z], 0.46, 18, DEEP); f.drum(PAINT, [0.1, y, z], [0.26, y, z], 0.52, 18, TEAL); f.box(PAINT, -0.02, 1.5, z - 0.3, 0.38, 1.7, z + 0.3, DEEP); f.pipe(IRON, [[0.34, y, z], [1.1, y, z], [1.1, 1.05, z]], 0.17, 12, PIPE, 0.28); joint(f, s, [0.5, y, z], [1, 0, 0], 0.26); f.pipe(IRON, [[0.18, y + 0.2, z - 0.3], [0.18, 3.5, z - 0.3], [0.18, 3.5, -2.4]], 0.15, 12, PIPE, 0.3); joint(f, s, [0.18, 2.72, z - 0.3], [0, 1, 0], 0.25); f.pipe(PAINT, [[0.42, 2.16, -0.35], [0.42, 2.5, -0.35]], 0.018, 5, 0x6a6058); dial(f, 0.42, 2.58, -0.32, 0.1, hash(q, 1) * 3 - 1.5); stain(f, 'rust', 0.6, 1.3, -0.112, 0.9, 0.3, 0.8);
});
/** Cụm van: ống góp ngang, ba nhánh đứng có van tay quay. */
const manifold = item(1.5, (f, s, q) => { f.pipe(IRON, [[-1.4, 1.62, -0.55], [1.4, 1.62, -0.55]], 0.19, 14, PIPE); f.drum(PAINT, [-1.48, 1.62, -0.55], [-1.38, 1.62, -0.55], 0.28, 16, TEAL); f.drum(PAINT, [1.38, 1.62, -0.55], [1.48, 1.62, -0.55], 0.28, 16, TEAL); for (let i = 0; i < 3; i++) { const x = -0.95 + i * 0.95; f.pipe(IRON, [[x, 1.62, -0.55], [x, 3.0 + i * 0.12, -0.55], [x, 3.0 + i * 0.12, -2.2]], 0.12, 11, i === 1 ? 0x6b8a86 : PIPE, 0.25); valve(f, x, 2.32, -0.55, 0.78, i === q % 3 ? 0x3f6f8c : YELLOW); joint(f, s, [x, 1.94, -0.55], [0, 1, 0], 0.2); joint(f, s, [x, 2.7, -0.55], [0, 1, 0], 0.2); } for (const x of [-1.15, 0.48, 1.15]) { f.box(IRON, x - 0.05, 1.14, -0.7, x + 0.05, 1.5, -0.4, 0x6a6058); } f.block(CRETE, -1.45, 1.1, -0.85, 1.45, 1.22, -0.15, 0.03, WET, { seed: q }); });
/** Bình áp lực nằm ngang trên yên thép, đai tán đinh, cửa người chui, đồng hồ. */
const tank = item(1.7, (f, s, q) => { const y = 2.0, z = -0.78, r = 0.56, C = 0x8fa19a; f.drum(PAINT, [-1.25, y, z], [1.25, y, z], r, 22, C); both((m) => { f.drum(PAINT, [m > 0 ? 1.2 : -1.36, y, z], [m > 0 ? 1.36 : -1.2, y, z], r * 0.94, 22, dimmer(C, 0.94)); f.drum(PAINT, [m > 0 ? 1.3 : -1.46, y, z], [m > 0 ? 1.46 : -1.3, y, z], r * 0.72, 20, dimmer(C, 0.88)); f.box(IRON, m * 0.78 - 0.09, 1.14, z - 0.42, m * 0.78 + 0.09, 1.62, z + 0.42, 0x6a6058); f.drum(IRON, [m * 0.78 - 0.05, y, z], [m * 0.78 + 0.05, y, z], r + 0.02, 22, 0x6a6058); }); f.drum(PAINT, [0.1, y, z + 0.5], [0.1, y, z + 0.64], 0.27, 16, TEAL); f.drum(PAINT, [0.1, y, z + 0.63], [0.1, y, z + 0.67], 0.2, 16, DEEP); for (let i = 0; i < 8; i++) { const a = i * 0.7854; bolt(s, 0.1 + Math.sin(a) * 0.235, y + Math.cos(a) * 0.235, z + 0.645, 0.022, 0x4a4542); } f.pipe(IRON, [[-0.4, y + 0.5, z], [-0.4, 3.1, z], [-0.4, 3.1, -2.4]], 0.1, 10, PIPE, 0.22); valve(f, -0.4, 2.86, z, 0.5); f.pipe(PAINT, [[0.62, y + 0.5, z + 0.1], [0.62, 2.78, z + 0.1]], 0.02, 5, 0x6a6058); dial(f, 0.62, 2.88, z + 0.13, 0.12, hash(q, 2) * 3 - 1.5); stain(f, 'rust', -0.6, 1.55, z + 0.57, 0.8, 0.5, 0.7); });
/** Tủ đồng hồ: bảng thép sáu mặt số, công tắc, đèn báo xanh, ống luồn dây. */
const gauges = item(1.1, (f, s, q) => { both((m) => f.box(IRON, m * 0.82 - 0.04, 1.12, -0.42, m * 0.82 + 0.04, 2.95, -0.34, 0x6a6058)); f.block(PAINT, -0.92, 1.75, -0.4, 0.92, 2.95, -0.24, 0.03, 0x6f8580); for (let i = 0; i < 6; i++) dial(f, -0.58 + (i % 3) * 0.58, 2.62 - Math.floor(i / 3) * 0.44, -0.225, 0.155, hash(i, q) * 3.6 - 1.8); for (let i = 0; i < 6; i++) { s.box(PAINT, -0.7 + i * 0.27, 1.84, -0.24, -0.58 + i * 0.27, 1.96, -0.21, 0x2f3638, { skip: 'n' }); s.box('glow', -0.66 + i * 0.27, 1.99, -0.24, -0.62 + i * 0.27, 2.02, -0.215, hash(i, q, 3) < 0.6 ? 0x7fd8a8 : 0x2c4038, { skip: 'n' }); } f.quad(IRON, [-1.0, 2.97, -0.1], [1.0, 2.97, -0.1], [1.0, 3.12, -0.55], [-1.0, 3.12, -0.55], [[0, 0], [2, 0], [2, 0.5], [0, 0.5]], STEEL); for (let i = 0; i < 4; i++) f.pipe(PAINT, [[-0.6 + i * 0.4, 1.76, -0.32], [-0.6 + i * 0.4, 1.12, -0.32]], 0.025, 6, 0x4a5452); });
/** Hai bình lọc đứng nối ống, vòi xả. */
const filters = item(1.2, (f, s, q) => { for (const x of [-0.58, 0.58]) { f.lathe(PAINT, x, 1.16, -0.68, [[0.3, 0], [0.42, 0.14], [0.44, 0.3], [0.44, 1.35], [0.36, 1.55], [0.16, 1.68], [0, 1.7]], 16, x < 0 ? 0x8fa19a : 0x7f9690); for (const y of [1.5, 2.46]) f.drum(PAINT, [x, y, -0.68], [x, y + 0.06, -0.68], 0.465, 16, DEEP); f.pipe(IRON, [[x, 2.84, -0.68], [x, 3.15, -0.68], [x, 3.15, -2.2]], 0.075, 9, PIPE, 0.16); dial(f, x, 2.12, -0.22, 0.11, hash(x, q) * 3 - 1.5); f.pipe(IRON, [[x, 1.34, -0.3], [x, 1.34, -0.1], [x, 1.24, -0.08]], 0.03, 6, 0x6a6058); } f.pipe(IRON, [[-0.58, 1.72, -0.3], [0.58, 1.72, -0.3]], 0.06, 9, PIPE); valve(f, 0, 1.72, -0.3, 0.5); void s; });
/** Giá treo ống mềm cuộn, rọ hút, ống thép dự trữ. */
const hoses = item(1.25, (f, _, q) => { both((m) => f.box(IRON, m * 1.0 - 0.04, 1.12, -0.5, m * 1.0 + 0.04, 2.7, -0.42, 0x6a6058)); f.box(IRON, -1.08, 2.62, -0.5, 1.08, 2.7, -0.3, 0x6a6058); for (const [x, R] of [[-0.45, 0.42], [0.5, 0.36]]) for (let k = 0; k < 3; k++) { const n = 16, r = R - k * 0.015; f.pipe(PAINT, Array.from({ length: n + 1 }, (_v, i): V3 => { const a = (i / n) * 6.28319; return [x + Math.sin(a) * r * 0.86, 2.6 - R + Math.cos(a) * r, -0.36 + k * 0.075]; }), 0.04, 6, [0x33403f, 0x2b3534][k % 2]); } for (let i = 0; i < 4; i++) f.pipe(IRON, [[-1.1, 1.22 + (i % 2) * 0.13, -0.95 + i * 0.12], [1.12, 1.22 + (i % 2) * 0.13, -0.95 + i * 0.12]], 0.065, 9, i % 2 ? PIPE : 0x6b8a86); f.lathe(IRON, 0.1, 1.16, -0.22, [[0.14, 0], [0.17, 0.05], [0.15, 0.32], [0.09, 0.36], [0.09, 0.44]], 10, 0x7c7268); void q; });

/** Biển cảnh báo bắt đai lên khung ống uốn. */
const plate = (id: string) => item(0.9, (f, s) => { f.pipe(PAINT, [[-0.62, 1.12, -0.34], [-0.62, 3.0, -0.34], [0.62, 3.0, -0.34], [0.62, 1.12, -0.34]], 0.042, 9, 0x6b8a86, 0.2); for (const y of [1.98, 2.7]) for (const x of [-0.62, 0.62]) s.box(IRON, x - 0.06, y, -0.4, x + 0.06, y + 0.06, -0.27, 0x5a5450); board(f, id, 0, 2.36, -0.27, 1.25); both((m) => f.drum(PAINT, [m * 0.62, 1.12, -0.34], [m * 0.62, 1.2, -0.34], 0.11, 10, TEAL)); });

/** Cầu ống bắc ngang sân: hai ống thép trên giàn, trụ đứng sau tường lửng, đầu ống chui vào vách. */
function bridge(yd: Yard, y: number, H: number) {
  const f = yd.big(y), s = yd.small(y), z = yd.wz(y), a = yd.wx(-4.5), b = yd.wx(yd.W + 4.5), n = 20, x0 = yd.wx(-0.7), x1 = yd.wx(yd.W + 0.7), d = (x1 - x0) / n; f.pipe(IRON, [[a, H, z], [b, H, z]], 0.42, 16, PIPE); f.pipe(PAINT, [[a, H + 0.12, z + 0.82], [b, H + 0.12, z + 0.82]], 0.2, 12, 0x6b8a86); for (let i = 1; i < 8; i++) { const x = x0 + ((x1 - x0) * i) / 8; joint(f, s, [x, H, z], [1, 0, 0], 0.55); f.drum(PAINT, [x + 0.5, H + 0.12, z + 0.82], [x + 0.6, H + 0.12, z + 0.82], 0.28, 14, TEAL); }
  for (const o of [-0.5, 1.1]) for (const h of [H - 0.52, H - 1.62]) f.strut(IRON, [x0 - 1, h, z + o], [x1 + 1, h, z + o], 0.12, 0.12, 0x7c6a5e); for (let i = 0; i < n; i++) { const u = x0 + i * d, v = u + d; for (const o of [-0.5, 1.1]) f.strut(IRON, [u, i % 2 ? H - 0.56 : H - 1.58, z + o], [v, i % 2 ? H - 1.58 : H - 0.56, z + o], 0.08, 0.08, 0x6a5a50); for (const h of [H - 0.5, H - 1.62]) f.strut(IRON, [u, h, z - 0.5], [u, h, z + 1.1], 0.08, 0.1, 0x7c6a5e); }
  for (const m of [-1, 1]) { const x = m < 0 ? x0 : x1; for (const o of [-0.5, 1.1]) f.strut(IRON, [x, 1.0, z + o], [x, H - 1.55, z + o], 0.2, 0.2, 0x7c6a5e); for (let k = 0; k < 3; k++) { const h = 1.3 + k * 1.9; f.strut(IRON, [x, h, z - 0.5], [x, h + 1.9, z + 1.1], 0.07, 0.07, 0x6a5a50); f.strut(IRON, [x, h, z + 1.1], [x, h + 1.9, z - 0.5], 0.07, 0.07, 0x6a5a50); } }
  f.shade(() => { f.strut(IRON, [x0, H, z], [x1, H, z], 0.8, 0.8, 0); f.strut(IRON, [x0, H + 0.1, z + 0.82], [x1, H + 0.1, z + 0.82], 0.4, 0.4, 0); });
}
/** Chi tiết phẳng trên ba bệ bơm: nẹp thép mép bệ, rãnh thoát nước có song, nắp hầm, vạch sơn quanh máy, ống xả ở hai đầu bệ. */
function decks(yd: Yard) {
  for (const c of [8, 25, 42]) {
    const H = 0.6, y0 = 9, y1 = 35, P = (x: number, y: number, h: number): V3 => [yd.wx(x), H + h, yd.wz(y)], flat = (l: typeof CRETE, a: number, b: number, d: number, e: number, h: number, hex: number, k = 1) => lay(yd.big(b), l, [P(a, b, h), P(d, b, h), P(d, e, h), P(a, e, h)], [[a, b], [d, b], [d, e], [a, e]], hex, [k, k, k, k]);
    const busy = c === 25 ? [] : [14, 28], ok = (y: number, r: number) => busy.every((v) => Math.abs(v - y) > r);
    for (const e of [-1, 1]) for (let y = y0 + 0.2; y < y1 - 0.4; y += 3.2) { const t = Math.min(y1 - 0.2, y + 3.17), x = c + e * 3.93; flat(IRON, x - 0.07, y, x + 0.07, t, 0.014, 0x9a8a7c); for (const v of [y + 0.2, t - 0.2]) flat(IRON, x - 0.025, v - 0.025, x + 0.025, v + 0.025, 0.022, 0x5a5048); }
    for (let y = y0 + 1; y < y1 - 1; y += 0.115) { if (!ok(y, 1.5)) continue; flat(LUMP, c - 0.24, y, c + 0.24, y + 0.115, 0.01, 0x15191a); flat(IRON, c - 0.24, y + 0.03, c + 0.24, y + 0.085, 0.024, 0x8a7c70); } for (const e of [-1, 1]) for (let y = y0 + 1; y < y1 - 1.2; y += 1) if (ok(y, 1.5) && ok(y + 1, 1.5)) flat(IRON, c + e * 0.27 - 0.035, y, c + e * 0.27 + 0.035, y + 1, 0.026, 0x7a6c62);
    for (const y of [11.6, 21.8, 32]) { const f = yd.big(y), x = c + (hash(y, c) < 0.5 ? -2.3 : 2.3); f.lathe(IRON, yd.wx(x), H, yd.wz(y), [[0.46, 0], [0.45, 0.012], [0.39, 0.012], [0.385, 0.006], [0.36, 0.006], [0.355, 0.014], [0, 0.014]], 20, 0x8a7f76); for (let i = -2; i <= 2; i++) flat(IRON, x - 0.26, y + i * 0.11 - 0.018, x + 0.26, y + i * 0.11 + 0.018, 0.026, 0xa09488); }
    for (const v of busy) for (const [a, b, d, e] of [[-1.7, -1.6, 1.7, -1.52], [-1.7, 1.52, 1.7, 1.6], [-1.7, -1.52, -1.62, 1.52], [1.62, -1.52, 1.7, 1.52]]) flat(PAINT, c + a, v + b, c + d, v + e, 0.013, 0x9fa88e, 0.8); decal(yd, 'water', c - 1.5, 18, 2.6, 3.4, c, H + 0.003, 0.7);
    for (const [y, yaw] of [[y0, 0], [y1, Math.PI]] as const) { const f = yd.base(y), s = yd.small(y); f.at(yd.wx(c), 0, yd.wz(y), yaw, () => s.at(yd.wx(c), 0, yd.wz(y), yaw, () => { for (const x of [-2.4, 2.4]) { f.drum(PAINT, [x, 0.27, -0.02], [x, 0.27, 0.05], 0.19, 14, TEAL); f.drum(LUMP, [x, 0.27, 0.045], [x, 0.27, 0.056], 0.13, 14, 0x0e1213); for (let i = 0; i < 6; i++) { const t = i * 1.0472; bolt(s, x + Math.sin(t) * 0.162, 0.27 + Math.cos(t) * 0.162, 0.054, 0.014, 0x4a4542); } } })); }
  }
}

export const own: Own = {
  wall, gate, lamp,
  dress: function* (yd) {
    pumpPipes(yd); yield 'ống bơm';
    // Bệ bê tông dưới hai van ở mái dốc lòng bể: chân van phẳng mà sàn nghiêng, không có bệ thì một bên hở
    for (const x of [19, 31]) { const f = yd.base(22); f.at(yd.wx(x), 0, yd.wz(22), 0, () => { f.block(CRETE, -0.66, -0.35, -0.54, 0.66, 0.255, 0.54, 0.03, WET, { ao: 0.4, rough: 0.015, seed: x }); stain(f, 'moss', 0, 0.08, 0.545, 1.2, 0.3, 0.8); }); } yield 'bệ van'; bridge(yd, 31, 8.9); yield 'cầu ống'; decks(yd); yield 'bệ bơm';
    yield* outfit(yd, { lamps: [6.6, 16.8, 30, 36], lamp: (f, s, q) => { lamp(f, s, q); f.shade(() => f.box(CRETE, -0.07, 1.2, -0.07, 0.07, 4.5, 0.07, 0, { skip: 'b' })); }, own: [pump, plate('dien'), manifold, tank, gauges, filters, hoses], low: () => {}, grass: 0 }); banner(yd, 39.5, true, 'bang1', 8);
    return [[8, 12, 1.1, 0.7, 0.4, 0.6], [6.4, 24.5, 0.8, 1.2, 0.2, 0.6], [25.6, 15.4, 1.4, 0.8, 1.1, 0.6], [23.4, 27.5, 1.0, 1.5, 0.5, 0.6], [43.4, 21, 1.2, 0.8, 2.1, 0.6], [40.2, 31.5, 0.9, 1.3, 0.3, 0.6]];
  },
};
