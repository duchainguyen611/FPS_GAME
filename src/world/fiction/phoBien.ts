import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { place } from '../hue/mosaic';
import { box, C, paint, tiledRoof } from '../hue/temple';
import type { Drop, Zone } from './glbEdit';
import { ell, flame, limb, slab, tube, V, type P } from './sculpt';
import { lotusBud } from './thuDo';
import { seaCoverGeometry } from './seaCoverArt';

/**
 * Phố Biển: những hình còn giống công trình có thật được thay bằng vật cùng loại, cùng cỡ, cùng chỗ nhưng hư cấu (người dùng
 * 2026-12-30: "thay bằng các vật tương tự nhé chứ không đổi hẳn cái khác"). Làm lúc nạp, không sửa .glb gốc; hộp va chạm
 * (daNang.json) giữ nguyên nên hình mới phải lấp đúng các hộp đó.
 * - rồng vàng trên cầu: kỳ lân men ngọc cùng dáng uốn, một sừng, bờm lửa, chân móng;
 * - tượng giữa đài phun nước: cá chép lao xuống sóng;
 * - tháp gạch khu A: giữ thân gạch bốn tầng, thay góc nhọn và cửa giả bằng mái ngói, ô gốm thuyền buồm, chóp búp sen;
 * - bệ đá khu A: búp sen đá; tượng thú đá: con nghê ngồi;
 * - nhà thờ hồng cuối phố: bỏ hẳn, thay bằng lan can và bãi biển (fiction/northBeach.ts).
 */
const GLAZE = /^(vc_|dragon|taillight)/;
/** Tháp gạch: tâm, và bốn tầng mái (chân mái, nửa cạnh mép mái, đỉnh mái, nửa cạnh vai mái). */
export const BRICK_TOWER = {
  x: 61, z: -51,
  roofs: [
    { y0: 16.4, out: 4.35, y1: 17.7, inn: 2.5, tip: 0.8 },
    { y0: 19.08, out: 3.15, y1: 20.1, inn: 1.79, tip: 0.65 },
    { y0: 21.46, out: 2.4, y1: 22.3, inn: 1.29, tip: 0.5 },
    { y0: 23.53, out: 1.9, y1: 25.3, inn: 0.03, tip: 0.45 },
  ],
  /** Ô gốm bốn mặt: nửa cạnh mặt tường hốc, chân, rộng, cao. */
  niche: { half: 4.1, y: 8.42, w: 1.36, h: 2.2 },
} as const;
const T = BRICK_TOWER;

/** Phần .glb bỏ đi (toạ độ thế giới). Khung của mái góc tháp tính theo tâm tháp. */
export const PHO_BIEN_REMOVE: readonly Drop[] = [
  // Rồng: đầu và râu, thân và đuôi (xe đẩy hàng đỗ sát bên nằm ngoài khung)
  { zone: [-1.15, 3.99, -8.45, 1.15, 7.66, -4.85], mats: GLAZE }, { zone: [-0.62, 3.99, -5.9, 0.62, 8.92, 10.35], mats: GLAZE },
  { zone: [-1.6, 5.55, -17.2, 1.65, 11.45, -14.95], mats: GLAZE },
  // Tháp: bốn cụm góc của ba tầng, chóp, trán cửa giả bốn mặt
  ...([[2.57, 0.5, 19.07, 21], [1.86, 0.4, 21.45, 22.96], [1.36, 0.3, 23.52, 24.62]] as const).flatMap(([d, h, y0, y1]) => [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ zone: [T.x + sx * d - h, y0, T.z + sz * d - h, T.x + sx * d + h, y1, T.z + sz * d + h] as Zone })))),
  { zone: [T.x - 1.25, 23.52, T.z - 1.25, T.x + 1.25, 25.8, T.z + 1.25] },
  ...[-1, 1].flatMap((s) => [{ zone: [T.x - 1.15, 11.59, T.z + s * 3.86 - 0.42, T.x + 1.15, 13.25, T.z + s * 3.86 + 0.42] as Zone }, { zone: [T.x + s * 3.86 - 0.42, 11.59, T.z - 1.15, T.x + s * 3.86 + 0.42, 13.25, T.z + 1.15] as Zone }]),
  // Khu A: khối tròn giữa bệ và máng đá, thú đá
  { zone: [46.6, 6.14, -22.6, 47.4, 7.4, -21.8] }, { zone: [47.9, 5.79, -22.5, 48.5, 6.02, -21.9] }, { zone: [42.72, 4.99, -15.15, 43.68, 6.22, -13.4] },
  // Đầu phố bắc: cả tòa tháp xanh, mặt tường và hai dải tường hồng hai bên, để nhìn thẳng ra biển (fiction/northBeach.ts)
  { zone: [-16.02, 3.99, -76, 16.02, 60, -65.3], mats: /^(plaster_pink|church_trim)$/ }, { zone: [-16.02, 18.9, -76, 16.02, 60, -65.3], mats: /^roof_flat$/ },
  { zone: [-15.5, 3.99, -76, 15.5, 60, -65.7], mats: /^(glass|wood_door)$/ }, { zone: [-14.9, 3.99, -76, 14.9, 60, -65.7], mats: /^(vc_ss|dragon_gold)/ },
  { zone: [-6, 19.5, -76, 6, 60, -63.5] },   // chóp tháp chìa ra trước mặt tường
];
const JADE = 0x3f8f7c, JADE_DARK = 0x2c6f63, JADE_PALE = 0x79b8a0, BELLY = 0xe9dcb4, GOLD = 0xd9a63a, STONE = 0xc4b79c, STONE_DARK = 0x9f9276, IVORY = 0xf0e6cc, INK = 0x1c1916;
const FIRE = [0xb23a20, 0xdc7428, 0xf0bd4c] as const, X = V(1, 0, 0);

/** Đường sống của kỳ lân: từ ức (z −5,4) vòng lên cao rồi hạ xuống hông (z 2) và đuôi dài sát đất (z 9,6). */
const SPINE = [
  V(0.02, 5.3, -5.36), V(0.11, 6.29, -4.72), V(0.185, 7, -4.09), V(0.235, 7.54, -3.47), V(0.25, 7.93, -2.85), V(0.23, 8.15, -2.22), V(0.18, 8.19, -1.59),
  V(0.105, 8.06, -0.97), V(0.015, 7.76, -0.34), V(-0.08, 7.29, 0.28), V(-0.16, 6.66, 0.91), V(-0.22, 5.86, 1.53), V(-0.25, 5.25, 2.05), V(-0.24, 5.02, 2.7),
  V(-0.185, 5, 3.57), V(-0.045, 5, 4.66), V(0.045, 5, 5.28), V(0.17, 5, 6.37), V(0.24, 5, 7.31), V(0.195, 5, 8.72), V(0.1, 5.05, 9.45),
];
/** Kỳ lân men ngọc trên Cầu Kỳ Lân, mặt quay về bắc (−z). */
export function unicornGeometry(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [], path = new THREE.CatmullRomCurve3(SPINE, false, 'centripetal');
  const thick = (t: number) => (t < 0.5 ? 0.3 - 0.05 * Math.abs(t - 0.25) * 4 : 0.25 - (t - 0.5) * 0.2);
  const scale = (_t: number, a: number, i: number, k: number) => (Math.sin(a) < -0.45 ? ((i % 2) ? BELLY : 0xd8c795) : (i + k) % 2 ? JADE : Math.sin(a) > 0.6 ? JADE_DARK : 0x378573);
  g.push(tube(SPINE, { side: X, seg: 76, n: 12, radius: (t) => [thick(t), thick(t) * 0.94], color: scale }));
  // Bờm lửa dọc sống lưng, ngọn ngả về sau; thưa và thấp dần về đuôi
  for (let i = 0; i < 27; i++) {
    const t = 0.02 + i * 0.0345, p = path.getPoint(t), d = path.getTangent(t), up = new THREE.Vector3().crossVectors(d, X).normalize(), h = 0.5 - 0.14 * t, r = thick(t) * 0.8;
    const at = (u: number, back: number) => p.clone().addScaledVector(up, r + h * u).addScaledVector(d, back);
    g.push(flame(at(-0.15, 0), at(0.5, 0.05), at(1, 0.3), X, 0.15, 0.06, FIRE));
  }
  // Bốn chân: đùi, cổ chân viền lông vàng, móng
  for (const [z, x0] of [[-5.5, 0], [2, -0.24]] as const) for (const s of [-1, 1]) {
    const x = x0 + s * 0.2; g.push(ell(x, 5.02, z, 0.2, 0.34, 0.32, JADE), limb(V(x, 5, z), V(x, 4.24, z), 0.17, 0.12, JADE), ell(x, 4.3, z, 0.16, 0.09, 0.18, GOLD, 8), limb(V(x, 4.26, z), V(x, 4, z), 0.12, 0.17, INK));
    g.push(flame(V(x + s * 0.06, 4.85, z + 0.18), V(x + s * 0.12, 5.05, z + 0.34), V(x + s * 0.1, 5.32, z + 0.42), V(0, 0, 1), 0.1, 0.05, FIRE));
  }
  // Bệ đá đỡ ức và đỡ đuôi, chạm viền sóng
  for (const [x0, x1, z0, z1, y] of [[-0.6, 0.6, -7, -6.4, 5.2], [-0.12, 0.58, 7.9, 8.6, 4.78]] as const) {
    g.push(box(x0, 4, z0, x1, y - 0.1, z1, STONE_DARK, STONE), box(x0 - 0.04, y - 0.1, z0 - 0.04, x1 + 0.04, y, z1 + 0.04, STONE), box(x0 - 0.04, 4, z0 - 0.04, x1 + 0.04, 4.14, z1 + 0.04, STONE));
    const w = x1 - x0; for (const s of [-1, 1] as const) g.push(...place([waveBand(w - 0.1, 0.3, 0x8b7f66)], (x0 + x1) / 2, 4.3, s > 0 ? z1 : z0, 'z', s));
  }
  // Cổ và đầu
  g.push(tube([V(0.02, 5.2, -5.4), V(0, 5.72, -5.95), V(0, 6.2, -6.45), V(0, 6.44, -6.9)], { side: X, seg: 14, n: 12, radius: (t) => [0.33 + 0.05 * t, 0.32 + 0.02 * t], color: (t, a, i, k) => scale(t, -a, i, k) }));
  g.push(ell(0, 6.44, -6.9, 0.42, 0.34, 0.46, JADE, 12), ell(0, 6.3, -7.35, 0.33, 0.22, 0.38, JADE_PALE, 12), ell(0, 6.42, -7.66, 0.19, 0.12, 0.12, GOLD));
  g.push(ell(0, 6.08, -7.16, 0.27, 0.09, 0.48, 0x7a1f1a), ell(0, 5.96, -7.15, 0.29, 0.1, 0.48, JADE_PALE), ell(0, 6.06, -7.3, 0.15, 0.05, 0.3, 0xc8483c, 8));
  for (const s of [-1, 1]) {
    g.push(ell(s * 0.1, 6.46, -7.76, 0.045, 0.035, 0.03, INK, 6));
    for (const [z, h] of [[-7.6, 0.13], [-7.42, 0.08], [-7.26, 0.08]] as const) g.push(limb(V(s * 0.22, 6.18, z), V(s * 0.23, 6.18 - h, z), 0.035, 0.006, IVORY, 5));
    g.push(ell(s * 0.32, 6.53, -7.2, 0.125, 0.115, 0.13, JADE_DARK), ell(s * 0.35, 6.52, -7.24, 0.105, 0.085, 0.1, 0xe3b04a), ell(s * 0.405, 6.52, -7.29, 0.045, 0.062, 0.05, INK, 8));
    g.push(flame(V(s * 0.26, 6.68, -7.36), V(s * 0.38, 6.84, -7.12), V(s * 0.46, 6.98, -6.82), V(0, 1, 0), 0.07, 0.07, [GOLD, GOLD, 0xf0cf7a]));   // lông mày
    g.push(flame(V(s * 0.34, 6.66, -6.72), V(s * 0.46, 6.98, -6.62), V(s * 0.44, 7.34, -6.4), V(0, 0, 1), 0.1, 0.07, [JADE, JADE_PALE, JADE_PALE]));   // tai
    g.push(tube([V(s * 0.26, 6.2, -7.6), V(s * 0.52, 6.14, -7.86), V(s * 0.8, 5.96, -8.12), V(s * 1.04, 5.88, -8.32), V(s * 1.14, 6.02, -8.32), V(s * 1.05, 6.1, -8.24)], { side: V(0, 1, 0), seg: 12, n: 6, radius: (t) => [0.075 - 0.045 * t, 0.075 - 0.045 * t], color: () => GOLD }));   // râu mép
    // Bờm quanh má và gáy
    for (let i = 0; i < 6; i++) { const u = i / 5, a = V(s * (0.36 - 0.16 * u), 6.1 + 0.62 * u, -6.52); g.push(flame(a, a.clone().add(V(s * (0.17 - 0.1 * u), 0.06 + 0.2 * u, 0.24)), a.clone().add(V(s * (0.2 - 0.12 * u), 0.2 + 0.45 * u, 0.52)), V(s * 0.5, 0.2, -0.4).normalize(), 0.13, 0.07, FIRE)); }
  }
  for (const [x, z, l] of [[0, -7.45, 0.42], [-0.14, -7.25, 0.34], [0.14, -7.25, 0.34], [0, -7.05, 0.3]] as const) g.push(flame(V(x, 5.92, z), V(x * 1.3, 5.92 - l * 0.55, z + 0.03), V(x * 1.2, 5.92 - l, z + 0.16), X, 0.09, 0.06, FIRE));   // chòm râu cằm
  // Một sừng cong giữa trán, có ngấn
  g.push(tube([V(0, 6.7, -6.98), V(0, 7.05, -6.95), V(0, 7.4, -6.78), V(0, 7.7, -6.48)], { side: X, seg: 14, n: 8, radius: (t) => [0.11 * (1 - t) + 0.012, 0.11 * (1 - t) + 0.012], color: (_t, _a, i) => (i % 3 === 2 ? 0xb98a3a : IVORY) }));
  // Chùm lông đuôi xoè như lửa
  for (const [x, y, z, w] of [[0, 5.9, 10.25, 0.2], [-0.26, 5.6, 10.3, 0.17], [0.28, 5.6, 10.3, 0.17], [-0.22, 5.12, 10.32, 0.15], [0.26, 5.12, 10.32, 0.15], [0, 5.45, 10.36, 0.18]] as const) g.push(flame(V(0.1, 5.05, 9.36), V(0.06 + x * 0.7, 5.06 + (y - 5.05) * 0.4, 9.85), V(x, y, z), X, w, 0.12, FIRE));
  return mergeGeometries(g)!;
}

/** Dải sóng chạm nổi rộng w, cao h (khung riêng: chân ở gốc, mặt quay ra +z), nổi 2 cm. */
function waveBand(w: number, h: number, col: number): THREE.BufferGeometry {
  const n = Math.max(2, Math.round(w / 0.3)), top: P[] = [], N = n * 8;
  for (let i = 0; i <= N; i++) { const u = i / N, k = (u * n) % 1; top.push([-w / 2 + u * w, h * (0.35 + 0.6 * (k < 0.7 ? (k / 0.7) ** 1.6 : ((1 - k) / 0.3) ** 0.8))]); }
  return slab([[w / 2, 0], ...top.reverse(), [-w / 2, 0]], 0.005, 0.017, col);
}

const FISH = [V(0.5, 6.42, -15.92), V(0.43, 6.9, -15.66), V(0.18, 7.36, -15.48), V(-0.1, 7.83, -15.45), V(-0.36, 8.3, -15.56), V(-0.53, 8.76, -15.78), V(-0.56, 9.23, -16.04), V(-0.45, 9.7, -16.3), V(-0.26, 10.16, -16.5), V(-0.13, 10.6, -16.56)];
/** Cá chép lao xuống sóng giữa đài phun nước: đầu ở dưới, đuôi xoè trên cùng, sau lưng là ngọn sóng gốm. */
export function carpFountainGeometry(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [], Z = V(0, 0, 1);
  const girth: P[] = [[0, 0.1], [0.05, 0.24], [0.16, 0.4], [0.34, 0.5], [0.55, 0.43], [0.78, 0.25], [0.93, 0.13], [1, 0.12]];
  const fat = (t: number) => { const i = Math.max(1, girth.findIndex((q) => q[0] >= t)), [a, b] = [girth[i - 1], girth[i]]; return a[1] + ((t - a[0]) / (b[0] - a[0])) * (b[1] - a[1]); };
  /** Mảng đỏ cam trên lưng trắng, theo sóng sin cố định. */
  const patch = (t: number, a: number) => Math.sin(t * 13 + 0.6) + 0.55 * Math.sin(t * 29 + a * 2) + 0.8 * Math.sin(a) > 0.35;
  g.push(tube(FISH, { side: Z, seg: 46, n: 14, radius: (t) => [fat(t) * 0.74, fat(t)], color: (t, a, i, k) => (t < 0.16 ? (Math.sin(a) > 0.2 ? 0xd8602c : 0xf0e4d0) : patch(t, a) ? ((i + k) % 2 ? 0xd4572a : 0xe57a3a) : (i + k) % 2 ? 0xf3ead8 : 0xe0d2b8) }));
  const path = new THREE.CatmullRomCurve3(FISH, false, 'centripetal');
  /** Điểm ở mức t, lệch về lưng `u` và về hông `s` (lần bề dày thân). */
  const on = (t: number, u: number, s: number) => { const p = path.getPoint(t), d = path.getTangent(t), S = Z.clone().addScaledVector(d, -Z.dot(d)).normalize(), U = new THREE.Vector3().crossVectors(d, S); return p.addScaledVector(U, u * fat(t)).addScaledVector(S, s * fat(t) * 0.74); };
  for (const s of [-1, 1]) {
    const e = on(0.085, 0.42, s * 0.82), n = on(0.085, 0.42, s * 1.1); g.push(ell(e.x, e.y, e.z, 0.085, 0.085, 0.06, IVORY, 8), ell(n.x, n.y, n.z, 0.045, 0.045, 0.035, INK, 8));
    g.push(flame(on(0.02, -0.3, s * 0.6), on(0, -1.4, s * 1.6), on(0.07, -2.2, s * 2.2), Z, 0.03, 0.03, [0xd8602c, 0xd8602c, 0xf0bd4c]));   // râu
    g.push(flame(on(0.24, -0.55, s * 0.8), on(0.32, -0.95, s * 1.7), on(0.44, -1.15, s * 2.2), Z, 0.2, 0.045, [0xd4572a, 0xe88a45, 0xf6dcae]));   // vây ngực
  }
  for (let i = 0; i < 9; i++) { const t = 0.3 + i * 0.045; g.push(flame(on(t, 0.86, 0), on(t + 0.03, 1.3, 0), on(t + 0.1, 1.62 - i * 0.04, 0), Z, 0.12, 0.04, [0xd4572a, 0xe88a45, 0xf6dcae])); }   // vây lưng
  for (const t of [0.62, 0.8]) g.push(flame(on(t, -0.85, 0), on(t + 0.05, -1.5, 0), on(t + 0.14, -1.9, 0), Z, 0.14, 0.04, [0xd4572a, 0xe88a45, 0xf6dcae]));
  // Đuôi xoè hai thuỳ, mỗi thuỳ nhiều tia
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const u = i / 4; g.push(flame(V(-0.13, 10.5, -16.55), V(-0.13 + s * (0.18 + 0.36 * u), 10.86 - 0.08 * u, -16.55), V(-0.13 + s * (0.3 + 1.02 * u), 11.42 - 0.32 * u * u, -16.5 - 0.06 * s), Z, 0.17, 0.05, [0xd4572a, 0xe88a45, 0xf6dcae])); }
  // Ngọn sóng gốm sau lưng cá, kín tới 10,5 m như hộp va chạm: thân sóng, ba dải nước cuộn theo, mép bọt trắng (hai mặt như nhau)
  const Wz = -16.68, crest = (x: number) => 10.02 + 0.3 * x + 0.16 * Math.sin(x * 5 + 0.8), N = 14, side = (k: number): P[] => Array.from({ length: N + 1 }, (_, i) => { const x = 1.3 - (2.6 * i) / N; return [x, crest(x) - k]; });
  g.push(slab([[-1.22, 6.15], [1.22, 6.15], [1.4, 7.6], [1.24, 8.8], ...side(0), [-1.2, 8.6], [-1.36, 7.4]], Wz, 0.2, 0x2f6d99));
  /** Dải nước cong từ chân sóng lên ngọn: đường giữa pts, nửa rộng w, nổi e. */
  const band = (pts: readonly P[], w: number, e: number, col: number) => {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0))).getPoints(16), L: P[] = [], R: P[] = [];
    c.forEach((q, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, k = w * Math.sin(Math.PI * Math.min(1, 0.12 + (0.88 * i) / 16)) ** 0.6 + 0.012; L.push([q.x - ((b.y - a.y) / l) * k, q.y + ((b.x - a.x) / l) * k]); R.push([q.x + ((b.y - a.y) / l) * k, q.y - ((b.x - a.x) / l) * k]); });
    g.push(slab([...R, ...L.reverse()], Wz, e, col));
  };
  band([[-1.02, 6.3], [-1.12, 7.5], [-0.9, 8.7], [-0.92, 9.45]], 0.1, 0.225, 0x4f94b8); band([[-0.55, 6.3], [-0.72, 7.4], [-0.42, 8.6], [-0.5, 9.6]], 0.11, 0.23, 0x8cc3d3); band([[-0.05, 6.3], [-0.24, 7.3], [0.06, 8.5], [-0.04, 9.72]], 0.11, 0.225, 0x4f94b8);
  band([[0.46, 6.3], [0.3, 7.3], [0.56, 8.6], [0.42, 9.86]], 0.11, 0.23, 0x8cc3d3); band([[0.98, 6.3], [0.88, 7.4], [1.04, 8.6], [0.9, 10.02]], 0.1, 0.225, 0x4f94b8);
  for (let i = 0; i <= 11; i++) { const x = -1.24 + (2.48 * i) / 11, r = 0.13 + 0.035 * Math.sin(i * 2.3); g.push(ell(x, crest(x) + 0.03, Wz, r, r * 0.95, 0.27, i % 3 ? 0xeef4f2 : 0xd6e8ea, 8)); }
  for (const [x, y, r] of [[-1.3, 7.45, 0.1], [1.34, 7.6, 0.1], [-1.2, 8.7, 0.09], [1.24, 8.85, 0.1]] as const) g.push(ell(x, y, Wz, r, r, 0.24, 0xeef4f2, 8));
  // Nước tung quanh đầu cá trên bệ
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.3, r = 0.8 + 0.16 * Math.sin(i * 2.4), c = Math.cos(a), d = Math.sin(a), h = 0.42 + 0.22 * Math.sin(i * 1.7) ** 2; g.push(flame(V(c * r, 6.14, -16 + d * r), V(c * (r + 0.1), 6.14 + h * 0.6, -16 + d * (r + 0.1)), V(c * (r + 0.26), 6.14 + h * 0.9, -16 + d * (r + 0.26)), V(c, 0, d), 0.24, 0.08, [0x4f94b8, 0x8cc3d3, 0xeef4f2])); }
  g.push(limb(V(0, 6.18, -16), V(0, 6.3, -16), 1.12, 0.9, 0x4f94b8, 18));
  return mergeGeometries(g)!;
}

/** Tranh gốm thuyền buồm trên sóng, rộng w, cao h (khung riêng: chân ở gốc, mặt quay ra +z). */
export function sailPanel(w: number, h: number): THREE.BufferGeometry[] {
  const out = [box(-w / 2, 0, -0.03, w / 2, h, 0.03, 0x6d3a28), box(-w / 2 + 0.07, 0.07, 0, w / 2 - 0.07, h - 0.07, 0.045, 0xe9e0c8)];
  const flat = (pts: readonly P[], e: number, col: number) => { const q = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * w, y * h)))); q.translate(0, 0, e); out.push(paint(q, col)); };
  const disc = (x: number, y: number, r: number, e: number, col: number) => flat(Array.from({ length: 20 }, (_, i): P => [x + r * Math.cos((i / 20) * Math.PI * 2), y + (r * w / h) * Math.sin((i / 20) * Math.PI * 2)]), e, col);
  disc(0.2, 0.82, 0.13, 0.055, 0xd8602c);
  flat([[-0.33, 0.37], [0.33, 0.37], [0.4, 0.44], [0.3, 0.42], [-0.28, 0.42], [-0.42, 0.45]], 0.062, 0x5a3422);   // thân thuyền
  flat([[-0.035, 0.42], [-0.015, 0.42], [-0.015, 0.8], [-0.035, 0.8]], 0.058, 0x3f2a1c);
  // Hai cánh buồm nâu có nẹp ngang
  flat([[0, 0.45], [0.3, 0.47], [0.27, 0.6], [0.02, 0.78]], 0.062, 0xa8562e); flat([[-0.05, 0.45], [-0.32, 0.47], [-0.26, 0.6], [-0.06, 0.72]], 0.062, 0xb9683a);
  for (const [y, a, b] of [[0.52, 0.02, 0.285], [0.6, 0.02, 0.265], [0.67, 0.02, 0.17]] as const) flat([[a, y], [b, y], [b, y + 0.008], [a, y + 0.008]], 0.07, 0x5a3422);
  for (const [y, a, b] of [[0.52, -0.295, -0.06], [0.59, -0.26, -0.06]] as const) flat([[a, y], [b, y], [b, y + 0.008], [a, y + 0.008]], 0.07, 0x5a3422);
  [0.34, 0.25, 0.16].forEach((y, k) => { const N = 16, top: P[] = [], low: P[] = []; for (let i = 0; i <= N; i++) { const x = -0.43 + (0.86 * i) / N, v = y + 0.016 * Math.sin(i * 1.55 + k * 1.3); top.push([x, v + 0.026]); low.push([x, v - 0.026]); } flat([...low, ...top.reverse()], 0.066 + k * 0.006, [0x8cc3d3, 0x4f94b8, 0x2f6d99][k]); });
  return out;
}

/** Tháp gạch khu A: mái ngói bốn tầng, ô gốm và mái hắt bốn mặt, chóp búp sen. Thân gạch của .glb giữ nguyên. */
export function brickTowerGeometry(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [], N = T.niche;
  for (const r of T.roofs) g.push(...tiledRoof(T.x, T.z, r.y0, r.out, r.out, r.y1, r.inn, r.inn, r.tip));
  g.push(...lotusBud(T.x, 25.2, T.z, 0.26, C.lime, 0xc9bfa4));
  for (const s of [-1, 1] as const) for (const axis of ['x', 'z'] as const) {
    const at = (q: THREE.BufferGeometry[], out: number, y: number) => g.push(...place(q, T.x + (axis === 'x' ? s * out : 0), y, T.z + (axis === 'z' ? s * out : 0), axis, s));
    at(sailPanel(N.w, N.h), N.half + 0.02, N.y);
    // Mái hắt trên ô gốm: hai lớp ngói dốc ra ngoài, tựa vào tường
    const lean: THREE.BufferGeometry[] = [box(-1.05, 0, -0.62, 1.05, 0.14, 0.14, C.woodDark)];
    const pts = [[-1.25, 0.14, 0.26], [1.25, 0.14, 0.26], [0.95, 1.35, -0.6], [-0.95, 1.35, -0.6]].map(([x, y, z]) => V(x, y, z)), q = new THREE.BufferGeometry();
    const f = (a: number, b: number, c: number) => [pts[a], pts[b], pts[c]].flatMap((v) => v.toArray()), L = V(-1.25, 0.14, -0.62), R = V(1.25, 0.14, -0.62);
    q.setAttribute('position', new THREE.Float32BufferAttribute([...f(0, 1, 2), ...f(0, 2, 3), ...[pts[0], pts[3], L, pts[1], R, pts[2]].flatMap((v) => v.toArray()), ...[L, R, pts[1], L, pts[1], pts[0]].flatMap((v) => v.toArray())], 3)); q.computeVertexNormals();
    lean.push(paint(q, C.tile));
    for (let i = 0; i <= 6; i++) { const u = i / 6 - 0.5; lean.push(limb(V(u * 2.46, 0.17, 0.27), V(u * 1.88, 1.37, -0.58), 0.055, 0.045, C.tileRib, 6)); }
    lean.push(box(-0.98, 1.3, -0.62, 0.98, 1.48, -0.5, C.lime));
    at(lean, N.half, 11.6);
  }
  return mergeGeometries(g)!;
}

/** Bệ sen đá giữa khu A và con nghê đá ngồi ở mép nam. */
export function stoneworkGeometry(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [], cx = 47, cz = -22.2;
  // Mặt bệ có gờ quanh, toà cánh sen rồi búp sen
  g.push(box(45.9, 5.86, -23.3, 48.4, 6.1, -21.05, STONE, 0xd2c7ad));
  g.push(limb(V(cx, 6.1, cz), V(cx, 6.3, cz), 0.5, 0.56, STONE_DARK, 16));
  for (const [n, r, tilt, len, ph, col] of [[12, 0.34, 0.95, 0.24, 0, STONE], [8, 0.2, 0.42, 0.42, 0.5, 0xd2c7ad], [6, 0.08, 0.16, 0.5, 0, STONE]] as const) for (let i = 0; i < n; i++) {
    const p = new THREE.SphereGeometry(1, 7, 5); p.scale(0.17, len, 0.07); p.translate(0, len * 0.9, 0); p.rotateX(tilt); p.translate(0, 0, r); p.rotateY(((i + ph) / n) * Math.PI * 2); p.translate(cx, 6.26, cz); g.push(paint(p, col));
  }
  g.push(ell(cx, 6.72, cz, 0.2, 0.5, 0.2, 0xd2c7ad), limb(V(cx, 7.1, cz), V(cx, 7.38, cz), 0.12, 0.01, STONE, 8));
  // Nghê ngồi, mặt quay về nam
  const x = 43.2, S = STONE, D = STONE_DARK, L = 0xd2c7ad;
  g.push(box(x - 0.42, 4.98, -15.18, x + 0.42, 5.08, -13.48, L));
  g.push(ell(x, 5.4, -14.72, 0.34, 0.36, 0.42, S), ell(x, 5.52, -14.28, 0.29, 0.42, 0.28, S), ell(x, 5.52, -14.12, 0.2, 0.3, 0.2, L));
  for (const s of [-1, 1]) {
    g.push(ell(x + s * 0.28, 5.28, -14.72, 0.16, 0.24, 0.32, S), ell(x + s * 0.3, 5.13, -14.42, 0.11, 0.08, 0.2, L), limb(V(x + s * 0.17, 5.6, -14.1), V(x + s * 0.19, 5.12, -13.92), 0.12, 0.09, S), ell(x + s * 0.19, 5.13, -13.84, 0.11, 0.07, 0.15, L));
    g.push(ell(x + s * 0.125, 5.975, -13.69, 0.062, 0.05, 0.05, L, 9), ell(x + s * 0.132, 5.972, -13.652, 0.028, 0.03, 0.02, 0x5c5240, 7));   // mắt đục chìm, không tô đen
    g.push(flame(V(x + s * 0.04, 6.03, -13.66), V(x + s * 0.17, 6.08, -13.66), V(x + s * 0.31, 6.2, -13.82), V(0, 0, 1), 0.05, 0.06, [D, S, L]));   // lông mày
    g.push(flame(V(x + s * 0.17, 6.06, -13.95), V(x + s * 0.26, 6.2, -14), V(x + s * 0.27, 6.36, -14.08), V(0, 0, 1), 0.08, 0.05, [S, S, D]));   // tai
    // Bờm: hai lớp búp nhọn toả quanh mặt, ngả ra sau
    for (const [r0, z0, n, k] of [[0.23, -13.86, 6, 0], [0.22, -14.02, 6, 1]] as const) for (let i = 0; i < n; i++) {
      const a = -1.15 + (i + k * 0.5) * 0.44, c = Math.cos(a), d = Math.sin(a), at = (r: number, z: number) => V(x + s * c * r, 5.88 + d * r, z);
      g.push(flame(at(r0, z0), at(r0 + 0.1, z0 - 0.08), at(r0 + 0.15, z0 - 0.24), V(-s * d, c, 0), 0.075, 0.05, k ? [D, D, S] : [S, L, D]));
    }
    g.push(tube([V(x, 5.8, -13.525), V(x + s * 0.07, 5.785, -13.545), V(x + s * 0.13, 5.8, -13.6), V(x + s * 0.17, 5.85, -13.68)], { side: V(0, 1, 0), seg: 8, n: 5, radius: () => [0.012, 0.012], color: () => 0x6e634c }));   // khoé miệng
  }
  g.push(ell(x, 5.92, -13.92, 0.27, 0.25, 0.26, S, 14), ell(x, 5.83, -13.68, 0.18, 0.1, 0.155, L, 12), ell(x, 5.735, -13.7, 0.13, 0.05, 0.12, S, 10), ell(x, 5.9, -13.555, 0.072, 0.045, 0.05, D, 9));
  g.push(flame(V(x, 5.72, -13.68), V(x, 5.6, -13.72), V(x, 5.48, -13.84), X, 0.09, 0.05, [D, S, L]), flame(V(x, 6.12, -13.86), V(x, 6.27, -13.98), V(x, 6.36, -14.2), X, 0.1, 0.07, [S, L, D]));
  for (const [dx, h] of [[0, 0.52], [-0.14, 0.38], [0.14, 0.38]] as const) g.push(flame(V(x + dx * 0.4, 5.3, -15.02), V(x + dx, 5.3 + h * 0.7, -15.16), V(x + dx * 1.2, 5.3 + h + 0.12, -15.04), X, 0.13, 0.09, [D, S, L]));
  return mergeGeometries(g)!;
}

/** Ảnh gốm chạm vỏ sò trên sóng thay hoa văn bánh xe ở tường gạch khu A (vật liệu `carving`). */
export function shellTile(): THREE.CanvasTexture {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d')!, line = (w: number, col: string) => { g.lineWidth = w; g.strokeStyle = col; };
  g.fillStyle = '#a5654a'; g.fillRect(0, 0, N, N); g.fillStyle = '#7d4632'; g.fillRect(26, 26, N - 52, N - 52); g.fillStyle = '#92563e'; g.fillRect(40, 40, N - 80, N - 80);
  g.lineCap = g.lineJoin = 'round';
  // Vỏ sò quạt: gân toả từ bản lề, mép lượn
  const ox = N / 2, oy = 330, R = 232, K = 9, A0 = Math.PI * 1.14, A1 = Math.PI * 1.86;
  g.beginPath(); g.moveTo(ox - 26, oy + 18); for (let i = 0; i < K; i++) { const a = A0 + ((A1 - A0) * i) / K, b = A0 + ((A1 - A0) * (i + 1)) / K, m = (a + b) / 2; if (!i) g.lineTo(ox + Math.cos(a) * R, oy + Math.sin(a) * R); g.quadraticCurveTo(ox + Math.cos(m) * R * 1.14, oy + Math.sin(m) * R * 1.14, ox + Math.cos(b) * R, oy + Math.sin(b) * R); } g.lineTo(ox + 26, oy + 18); g.closePath();
  g.fillStyle = '#c98a68'; g.fill(); line(12, '#5f3223'); g.stroke();
  for (let i = 0; i <= K; i++) { const a = A0 + ((A1 - A0) * i) / K; g.beginPath(); g.moveTo(ox + Math.cos(a) * 26, oy + Math.sin(a) * 26); g.lineTo(ox + Math.cos(a) * R * 0.97, oy + Math.sin(a) * R * 0.97); line(9, '#8a4c35'); g.stroke(); }
  for (const r of [0.5, 0.78]) { g.beginPath(); g.arc(ox, oy, R * r, A0, A1); line(5, '#a5654a'); g.stroke(); }
  // Ba hàng sóng dưới vỏ sò
  for (let k = 0; k < 3; k++) { const y = 372 + k * 38; g.beginPath(); for (let x = 52; x <= N - 52; x += 4) { const v = y + 11 * Math.sin((x / 34) + k * 1.4); if (x === 52) g.moveTo(x, v); else g.lineTo(x, v); } line(17, '#5f3223'); g.stroke(); line(9, ['#d29a78', '#c98a68', '#b97a5a'][k]); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Thay ảnh hoa văn tường khu A. */
export function retileWalls(glb: THREE.Object3D): void {
  glb.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    // Cửa cuốn: gờ nan bắt nắng quá gắt (độ nhám 0,5), vệt sáng mảnh hơn một điểm ảnh nên quầng sáng chớp cả mảng khi nhích chuột (2027-01-02)
    if (m?.name === 'rolling') m.roughness = Math.max(m.roughness, 0.62);
    if (!m || m.name !== 'carving' || !m.map || m.userData.shell) return;
    const t = shellTile(); t.flipY = m.map.flipY; t.wrapS = m.map.wrapS; t.wrapT = m.map.wrapT; t.channel = m.map.channel;
    m.map = t; m.normalMap = null; m.userData.shell = true; m.needsUpdate = true;
  });
}

/** Mọi hình thay thế của Phố Biển: một mesh, một lệnh vẽ. */
export function buildPhoBien(): THREE.Mesh {
  const mesh = new THREE.Mesh(mergeGeometries([unicornGeometry(), carpFountainGeometry(), brickTowerGeometry(), stoneworkGeometry(), seaCoverGeometry()])!, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'pho-bien-hu-cau';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
