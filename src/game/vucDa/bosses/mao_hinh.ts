import type { XYZ } from '../sculpt';
import { bulong, buou, dai, hop, Khung, may, SIDES, tam, thatLung, tien, vong, type Bind, type Nan } from './ty_rat_khung';
import { bongMeo, chanMeo, dauMeo, tayMeo, type DaMeo } from './dan_meo';

/** Khuôn Mão · Nguyệt Miêu Thực Ảnh: mèo trắng mắt tím, vương miện, chuông đồng dưới cằm, hai đuôi bông; pha 2 có gương và trăng tròn, pha 3 đứng thẳng mặc giáp váy, chót đuôi là lưỡi trăng. */
const FUR = 0xa9a2b2, FUR2 = 0xc2bcc9, SOFT = 0xd6d1da, SHADE = 0x928a9e, BRONZE = 0x5a4a34, STEEL = 0x3a3542, GOLD = 0xa5803f, GILT = 0xe6ca8c, RED = 0x7a1a30, RED2 = 0x4e1020, BLADE = 0x8d8aa0, VIOLET = 0xa04dff, VIOLET2 = 0xe0b8ff;
export const MEO: DaMeo = { fur: FUR, fur2: FUR2, belly: SOFT, mark: FUR, nose: 0xa8606c, eye: 0xb65cff, claw: 0xd8d2c8, metal: BRONZE, gold: GOLD, gilt: GILT, wide: 0.94, snout: 0.8, fang: 0.36, sharp: true, limb: 0.86, big: 1.45 };
export const TAIL = 9;
const two = (n: string, p: [number, number, number], up?: string): Bind => ({ [n.replace('*', 'L')]: up ? [-p[0], p[1], p[2], up.replace('*', 'L')] : [-p[0], p[1], p[2]], [n.replace('*', 'R')]: up ? [...p, up.replace('*', 'R')] : p });
const duoi = (n: string, e: number) => Object.fromEntries(Array.from({ length: TAIL }, (_, i) => [n + i, [e * 0.3, 2.95, 2.55 + i * 0.5] as [number, number, number]]));
export const BONES: Bind = {
  hips: [0, 2.7, 1.85], spine: [0, 2.88, 0.7], chest: [0, 2.8, -0.6], neck: [0, 3.05, -1.55], head: [0, 3.35, -2.3], jaw: [0, 3.05, -2.55],
  ...two('sh*', [1.0, 2.7, -1.0]), ...two('el*', [1.24, 1.62, -0.55]), ...two('ha*', [1.15, 0.6, -1.05]), ...two('fi*', [1.15, 0.26, -1.4]),
  ...two('hi*', [0.8, 2.5, 1.75]), ...two('kn*', [1.1, 1.62, 0.95]), ...two('fo*', [1.02, 0.72, 1.95]), ...two('tai*', [0.5, 4.08, -2.3], 'head'),
  // vương miện (nắp đá trán, tầng trên), chuông và hai nửa vỏ, nút thắt hai đuôi
  napG: [0, 3.95, -3.1, 'head'], mien: [0, 4.2, -2.6, 'head'], chuong: [0, 2.12, -2.12, 'neck'], chL: [0, 2.12, -2.12, 'chuong'], chR: [0, 2.12, -2.12, 'chuong'], nut: [0, 0, 0],
  gi: [1.0, 2.7, -1.0, 'shR'], gi2: [-1.0, 2.7, -1.0, 'shL'], taF: [0, 1.85, 0.75, 'spine'], ...two('ta*', [0.85, 2.4, 1.35], 'hips'), taB: [0, 3.1, 2.3, 'hips'], ...two('va*', [0.6, 3.75, -0.7], 'chest'), ...two('va*1', [1.1, 3.75, 0.7]),
  luoiA: [0, 0, 0], luoiB: [0, 0, 0], nguyet: [0, 0, 0], thuc: [0, 0, 0], bong: [0, 0, 0], ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => ['g' + i, [0, 0, 0] as [number, number, number]])),
  ...duoi('a', -1), ...duoi('b', 1),
};
export const HAND: XYZ = [1.15, 0, -1.6], FOOT: XYZ = [1.02, 0, 1.4];
const T: [number, number, number, number][] = [[2.8, 2.75, 0.3, 0.3], [2.5, 2.72, 0.78, 0.82], [1.85, 2.68, 1.0, 1.02], [0.9, 2.86, 0.9, 0.9], [-0.1, 2.88, 1.02, 1.04], [-0.8, 2.86, 1.08, 1.1], [-1.45, 3.02, 0.84, 0.9], [-2.0, 3.24, 0.66, 0.72], [-2.5, 3.36, 0.42, 0.45]];

function torso(k: Khung) {
  const o = { at: [0, 0, 0] as XYZ, r: 0.62 }, s = k.part('than', ['hips', 'spine', 'chest', 'neck', 'head'], o);
  s.sweep(FUR, T.map(([z, y, w, h]) => [0, y, z, w, h] as [number, number, number, number, number]), [1, 0, 0], 16, 3, 0.05);
  s.sweep(SOFT, [[0, 2.3, 2.1, 0.3, 0.3], [0, 2.15, 1.5, 0.55, 0.42], [0, 2.3, 0.5, 0.55, 0.4], [0, 2.15, -0.5, 0.72, 0.5], [0, 2.2, -1.1, 0.66, 0.5], [0, 2.6, -1.8, 0.45, 0.4]], [1, 0, 0], 10, 2, 0.1);
  for (const e of SIDES) {
    const c = k.part('than', 'chest', { at: [0, 0, 0] }); buou(c, FUR, [e * 0.82, 2.8, -0.92], [0.56, 0.82, 0.76], [0, 0, -0.2 * e]);
    // lọn lông: sống lưng, sườn, mông, ức
    const m = k.part('than', ['hips', 'spine', 'chest', 'neck'], { at: [0, 0, 0], r: 0.5 });
    for (let i = 0; i < 20; i++) { const r = Math.floor(i / 4), a = 0.18 + (i % 4) * 0.52, z = 2.1 - r * 0.72, x = Math.sin(a) * e, y = Math.cos(a), R = 0.98 + (r === 0 ? 0.04 : r > 2 ? 0.06 : -0.06); m.sweep(i % 3 ? FUR2 : SHADE, [[x * R * 0.85, 2.82 + y * R * 0.85, z - 0.3, 0.1], [x * R, 2.82 + y * R, z, 0.16, 0.08], [x * R * 1.06, 2.8 + y * R * 1.06, z + 0.4, 0.004]], [y, -x, 0], 6, 2, 0.2); }
    const n = k.part('than', ['chest', 'neck', 'head'], { at: [0, 0, 0], r: 0.5 });
    for (let i = 0; i < 12; i++) { const r = Math.floor(i / 6), a = 0.35 + (i % 6) * 0.5, z = -1.95 + r * 0.42, x = Math.sin(a) * e, y = Math.cos(a), R = 0.78 + r * 0.16; n.sweep(i % 6 > 3 ? SOFT : i % 2 ? FUR2 : FUR, [[x * R * 0.8, 3.16 - r * 0.12 + y * R * 0.8, z - 0.28, 0.12], [x * R, 3.16 - r * 0.12 + y * R, z, 0.18, 0.11], [x * R * 1.14, 3.12 - r * 0.12 + y * R * 1.14, z + 0.35, 0.11, 0.07], [x * R * 1.2, 3.02 - r * 0.12 + y * R * 1.22, z + 0.68, 0.004]], [y, -x, 0], 7, 2, 0.2); }
    for (let i = 0; i < 6; i++) n.sweep(i % 2 ? SOFT : FUR2, [[e * (0.08 + i * 0.12), 2.45 + i * 0.03, -1.75, 0.12], [e * (0.12 + i * 0.14), 2.05 + i * 0.08, -1.7, 0.14], [e * (0.14 + i * 0.15), 1.5 + i * 0.16, -1.4, 0.006]], [1, 0, 0], 6, 2, 0.2);
    // bụi lông khuỷu và kheo
    for (const [b, p] of [['elL', [0, 0.1, 0.25]], ['knL', [0, 0.3, 0.45]]] as [string, XYZ][]) { const q = k.part('than', b.replace('L', e > 0 ? 'R' : 'L')); for (let i = 0; i < 3; i++) q.sweep(i % 2 ? FUR2 : SOFT, [[e * (i - 1) * 0.16, p[1], p[2] - 0.05, 0.1], [e * (i - 1) * 0.18, p[1] - 0.14, p[2] + 0.12, 0.08], [e * (i - 1) * 0.2, p[1] - 0.42, p[2] + 0.28, 0.004]], [1, 0, 0], 6, 2, 0.15); }
  }
  // hai đuôi bông
  for (const [n, e] of [['a', -1], ['b', 1]] as const) {
    const names = Array.from({ length: TAIL }, (_, i) => n + i), t = k.part('than', ['hips', ...names], { at: [0, 0, 0], r: 0.26 }), R = [0.24, 0.32, 0.38, 0.42, 0.44, 0.43, 0.38, 0.3, 0.2];
    t.sweep((u) => (u > 0.86 ? SOFT : FUR), [[e * 0.22, 2.9, 2.3, 0.2], ...names.map((_, i) => [e * 0.3, 2.95, 2.55 + i * 0.5, R[i]] as [number, number, number, number]), [e * 0.3, 2.95, 2.55 + TAIL * 0.5, 0.1], [e * 0.3, 2.95, 2.85 + TAIL * 0.5, 0.01]], [1, 0, 0], 9, 2, 0.12);
    for (let i = 0; i < TAIL * 4; i++) { const j = Math.floor(i / 4), a = i * 1.57 + (j % 2) * 0.78, r = R[j], x = Math.sin(a), y = Math.cos(a), z = 2.55 + j * 0.5; t.sweep(i % 3 ? (j > 6 ? SOFT : FUR2) : SHADE, [[e * 0.3 + x * r * 0.75, 2.95 + y * r * 0.75, z - 0.2, 0.12], [e * 0.3 + x * r * 1.08, 2.95 + y * r * 1.08, z + 0.12, 0.13, 0.08], [e * 0.3 + x * r * 1.12, 2.95 + y * r * 1.12, z + 0.6, 0.004]], [y, -x, 0], 5, 1, 0.15); }
  }
}

function crown(k: Khung) {
  // vương miện trán: nắp đồng che đá tím; đá là điểm yếu pha 2
  const n: XYZ = [0, 0.55, -0.83], s = k.part('than', 'head'), g = k.part('than', 'head', { light: 'yeu2' }), c = k.part('than', 'napG', { at: [0, 3.35, -2.3] });
  tien(g, [[0.47, -0.05], [0.42, 0.14], [0.2, 0.3], [0.02, 0.34]], (i, u) => (i === 1 ? (Math.floor(u * 12) % 2 ? 0xffb42c : 0xf26a0c) : i === 2 ? 0xffc858 : 0xf26a0c), [0, 0.6, -0.72], n, 12, 0.95);
  dai(s, (i) => (i === 2 ? GOLD : GILT), [0, 0.57, -0.68], n, 0.45, 0.14, 0.08, 14, 0.95);
  for (const e of SIDES) { s.sweep(GOLD, [[e * 0.44, 0.62, -0.78, 0.07, 0.04], [e * 0.66, 0.74, -0.5, 0.08, 0.04], [e * 0.74, 0.62, -0.05, 0.06, 0.03], [e * 0.6, 0.55, 0.35, 0.03, 0.02]], [0, 1, 0], 6, 3); s.sweep(GILT, [[e * 0.42, 0.42, -0.98, 0.04], [e * 0.56, 0.5, -0.86, 0.05], [e * 0.66, 0.66, -0.66, 0.045], [e * 0.6, 0.86, -0.56, 0.006]], [0, 1, 0], 5, 2); }
  tien(c, [[0.5, 0.04], [0.52, 0.16], [0.3, 0.36], [0.13, 0.4]], (i, u) => [GILT, Math.floor(u * 12) % 2 ? GOLD : BRONZE, GOLD][i], [0, 0.6, -0.72], n, 12, 0.95); tien(c, [[0.14, 0.38], [0.1, 0.45], [0.02, 0.47]], 0x5a2a8a, [0, 0.6, -0.72], n, 8);
  for (let i = -2; i <= 2; i++) { const a = i * 0.42, h = 0.62 - Math.abs(i) * 0.15; c.sweep(i % 2 ? GOLD : GILT, [[Math.sin(a) * 0.45, 0.6 + Math.cos(a) * 0.36, -0.9 + Math.cos(a) * 0.26, 0.09, 0.04], [Math.sin(a) * 0.62, 0.6 + Math.cos(a) * (0.36 + h * 0.5), -0.84 + Math.cos(a) * 0.3, 0.1, 0.04], [Math.sin(a) * 0.66, 0.6 + Math.cos(a) * (0.36 + h), -0.76 + Math.cos(a) * 0.34, 0.006]], [Math.cos(a), -Math.sin(a), 0], 6, 2); }
  // tầng mũ sau, dựng từ pha 2
  const m = k.part('g2', 'mien'); for (let i = -3; i <= 3; i++) { const a = i * 0.44, h = 0.95 - Math.abs(i) * 0.16; m.sweep(i % 2 ? GOLD : GILT, [[Math.sin(a) * 0.56, -0.05, 0.1 - Math.cos(a) * 0.4, 0.12, 0.045], [Math.sin(a) * 0.66, h * 0.5, 0.12 - Math.cos(a) * 0.42, 0.13, 0.045], [Math.sin(a) * 0.68, h, 0.2 - Math.cos(a) * 0.42, 0.006]], [Math.cos(a), 0, Math.sin(a)], 6, 2); buou(m, 0x5a2a8a, [Math.sin(a) * 0.64, 0.12, 0.06 - Math.cos(a) * 0.46], [0.07, 0.09, 0.05], [0, 0, 0], 6); } m.sweep(GOLD, Array.from({ length: 9 }, (_, i) => { const a = -1.5 + i * 0.375; return [Math.sin(a) * 0.62, -0.06, 0.1 - Math.cos(a) * 0.45, 0.07, 0.05] as [number, number, number, number, number]; }), [0, 1, 0], 6, 1);
}

function dress(k: Khung) {
  // vải đỏ thẫm quấn cổ, đai da, chuông
  const s = k.part('than', ['chest', 'neck'], { at: [0, 0, 0], r: 0.4 }), ring = (r: number, z: number, y: number) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [Math.sin(a) * r, y + Math.cos(a) * r * 0.98, z + 0.45 * Math.cos(a) + 0.05 * Math.sin(a * 5), 0.2, 0.1] as [number, number, number, number, number]; });
  s.sweep((t) => (Math.floor(t * 20) % 3 ? RED : RED2), ring(0.98, -1.62, 3.02), [0, 0.3, 1], 7, 2, 0.2); s.sweep(RED2, ring(0.92, -1.84, 3.08), [0, 0.3, 1], 7, 1, 0.2); s.sweep(GILT, ring(1.03, -1.62, 3.02).map(([x, y, z]) => [x * 1.05, 3.02 + (y - 3.02) * 1.05, z, 0.03, 0.03]), [0, 0.3, 1], 4, 1);
  for (const e of SIDES) { const R = e > 0 ? 'R' : 'L', c = k.part('than', ['va' + R, 'va' + R + '1'], { at: [0, 0, 0], r: 0.6 }); for (let j = 0; j < 2; j++) c.sweep((t) => (Math.floor(t * 11) % 3 ? RED : RED2), [[e * 0.45, 3.85 - j * 0.1, -1.0, 0.13, 0.05], [e * (0.8 + j * 0.2), 3.95 - j * 0.35, -0.3, 0.2, 0.035], [e * (1.1 + j * 0.3), 3.75 - j * 0.4, 0.6, 0.18, 0.03], [e * (1.35 + j * 0.4), 3.95 - j * 0.6, 1.5, 0.22, 0.025], [e * (1.7 + j * 0.3), 3.55 - j * 0.5, 2.3, 0.15, 0.02], [e * (1.8 + j * 0.4), 3.6 - j * 0.7, 3.0, 0.008, 0.008]], [0.6, 1, 0], 6, 3, 0.12); }
  const h = k.part('than', 'chuong'), g = k.part('than', 'chuong', { light: 'yeu1' }); vong(h, GOLD, 0.17, 0.05, [0, 0.02, 0], [1, 0, 0], 12, 5); hop(h, GOLD, 0.24, 0.14, 0.24, [0, -0.16, 0]);
  tien(g, [[0.02, -1.0], [0.3, -0.94], [0.46, -0.72], [0.44, -0.5], [0.3, -0.3], [0.02, -0.24]], (i, u) => (i === 2 && Math.floor(u * 10) % 2 ? 0xffc040 : i % 2 ? 0xffb42c : 0xf26a0c), [0, 0, 0], [0, 1, 0], 14); buou(h, BRONZE, [0, -1.02, 0], [0.15, 0.13, 0.15], [0, 0, 0], 8);
  for (const e of SIDES) { const c = k.part('than', e < 0 ? 'chL' : 'chR'), P: [number, number][] = [[0.6, -1.0], [0.63, -0.94], [0.56, -0.84], [0.5, -0.6], [0.43, -0.38], [0.24, -0.24], [0.06, -0.2]]; tien(c, P, (i) => [GILT, GOLD, BRONZE, GOLD, BRONZE, GOLD][i], [0, 0, 0], [0, 1, 0], 16, 1, e < 0 ? Math.PI : 0, 0.5); tien(c, P.map(([r, y]) => [r * 0.94, y] as [number, number]).reverse(), 0x2a2018, [0, 0, 0], [0, 1, 0], 12, 1, e < 0 ? Math.PI : 0, 0.5); for (let i = 0; i < 4; i++) { const a = (e > 0 ? 0 : Math.PI) + 0.4 + i * 0.78; hop(c, GILT, 0.08, 0.14, 0.03, [Math.sin(a) * 0.52, -0.58, -Math.cos(a) * 0.52], [-0.2, -a, 0.4]); } }
  // giáp vai phải (pha 1, 2), vai trái thêm ở pha 3
  const plate = (p: Nan, e: number) => { for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) { const q = j * 0.62; tam(p, [e * (0.04 + i * 0.16), 0.78 - i * 0.24 - Math.abs(j) * 0.06, Math.sin(q) * 0.72], [e * (0.36 - i * 0.03), -0.42 - i * 0.05, Math.sin(q) * 0.14], [e * 0.8, 0.62, Math.sin(q) * 0.75], 0.56 + i * 0.05, 0.07, [[-0.5, 0], [-0.54, 0.7], [-0.25, 0.95], [0, 1.08], [0.25, 0.95], [0.54, 0.7], [0.5, 0]], j ? STEEL : BRONZE, i === 2 ? GILT : GOLD, 1.3); } may(p, GILT, [e * 0.62, 0.52, -0.1], [0, 0, 1], [e * 0.6, -0.7, 0], 0.14, e, 0.024); };
  plate(k.part('than', 'gi'), 1); plate(k.part('g3', 'gi2'), -1);
  thatLung(k.part('than', 'chest', { at: [0, 0, 0] }), STEEL, 0, 2.8, -0.35, 1.08, 1.1, 0.12, 0.06, 0.1); thatLung(k.part('than', 'chest', { at: [0, 0, 0] }), GOLD, 0, 2.8, -0.24, 1.09, 1.11, 0.03, 0.08, 0.1);
}

function moon(k: Khung) {
  // trăng tròn (pha 2), nhật thực tím (pha 3)
  const z: XYZ = [0, 0, -1], g = k.part('g2', 'nguyet', { light: 'nguyet' }); tien(g, [[1.15, 0], [1.05, 0.05], [0.6, 0.1], [0.02, 0.11]], (i, u) => (i === 0 ? 0xffffff : Math.floor(u * 9 + i * 3) % 4 ? 0xe9e2ff : 0xc9bdec), [0, 0, 0], z, 28); tien(g, [[1.15, 0], [0.02, -0.01]].reverse() as [number, number][], 0xd8cff5, [0, 0, 0], [0, 0, 1], 28); vong(g, 0x8a63d8, 1.32, 0.03, [0, 0, 0], z, 36, 4);
  const t = k.part('g3', 'thuc', { light: 'thuc' }); vong(t, VIOLET2, 1.3, 0.07, [0, 0, 0], z, 36, 6); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), m = 0.35 + 0.35 * ((i * 7) % 5) / 4; t.sweep(i % 2 ? VIOLET : VIOLET2, [[x * 1.28, y * 1.28, 0.03, 0.17, 0.03], [x * (1.3 + m * 0.5) + y * 0.12, y * (1.3 + m * 0.5) - x * 0.12, 0.03, 0.1, 0.03], [x * (1.35 + m) + y * 0.05, y * (1.35 + m) - x * 0.05, 0.03, 0.004]], [y, -x, 0], 5, 2); }
  const d = k.part('g3', 'thuc', { light: 'toi' }); tien(d, [[1.3, 0], [1.15, 0.05], [0.7, 0.07], [0.02, 0.08]], (i, u) => (Math.floor(u * 11 + i * 4) % 3 ? 0x1c1030 : 0x2a1a44), [0, 0, 0], z, 28);
  for (const [x, y, q] of [[-0.45, 0.4, 0.2], [0.3, -0.5, 0.26], [-0.2, -0.25, 0.12], [0.55, 0.3, 0.13]]) tien(d, [[q, 0.075], [0.02, 0.1]], 0x120a20, [x, y, 0], z, 12);
  // vành trăng còn sót một bên: nhìn ra trăng đang bị che, không phải cái đĩa đen
  t.sweep((u) => (u > 0.2 && u < 0.8 ? 0xffffff : VIOLET2), Array.from({ length: 13 }, (_, i) => { const a = 0.15 + i * 0.2, w = Math.sin((i / 12) * Math.PI); return [Math.sin(a) * (1.24 - w * 0.13), Math.cos(a) * (1.24 - w * 0.13), -0.09, 0.012 + w * 0.17, 0.02] as [number, number, number, number, number]; }), [1, 1, 0], 6, 1); tien(d, [[0.02, 0.05], [1.3, 0.04]], 0x140a1e, [0, 0, 0], [0, 0, 1], 28);
  // bóng đen dưới chân bản sao thật
  tien(k.part('bong', 'bong', { light: 'toi' }), [[1.9, 0.02], [0.02, 0.03]], 0x060308, [0, 0, 0], [0, 1, 0], 20, 1.2);
  // sáu gương khung đồng, trong gương có mắt mèo
  for (let i = 0; i < 6; i++) { const f = i < 2 ? 1 : 0.5, L = i < 2 ? 'guong' : 'g2', s = k.part(L, 'g' + i), m = k.part(L, 'g' + i, { light: 'kinh' }); const N = i < 2 ? 20 : 12, W = 0.72 * f, H = 1.12 * f, el = (r: number, y0 = 0) => Array.from({ length: N + 1 }, (_, j) => { const a = (j / N) * Math.PI * 2; return [Math.sin(a) * W * r, y0 + Math.cos(a) * H * r, 0, 0.09 * f, 0.07 * f] as [number, number, number, number, number]; });
    s.sweep((u) => (Math.floor(u * 16) % 4 ? GOLD : GILT), el(1), [0, 0, 1], 6, 1); for (let j = 0; j < (i < 2 ? 5 : 3); j++) { const a = (j - (i < 2 ? 2 : 1)) * 0.3; s.sweep(GILT, [[Math.sin(a) * W, Math.cos(a) * H, 0, 0.1 * f, 0.04], [Math.sin(a) * W * 1.15, Math.cos(a) * H * 1.18, 0, 0.09 * f, 0.03], [Math.sin(a) * W * 1.2, Math.cos(a) * (H * 1.2 + 0.2 * f), 0, 0.004]], [1, 0, 0], 5, 1); } tien(s, [[0.02, 0.06], [0.98 * W, 0.05]], STEEL, [0, 0, 0], [0, 0, 1], N, H / W);
    tien(m, [[0.96 * W, 0.0], [0.02, 0.02]], (_, u) => (Math.floor(u * N) % 5 === 1 ? 0x6b4aa8 : 0x3e2a6a), [0, 0, 0], z, N, H / W); if (i < 2) for (const e of SIDES) { m.sweep(VIOLET2, [[e * 0.1, -0.02, -0.05, 0.01], [e * 0.22, 0.05, -0.06, 0.06, 0.02], [e * 0.36, 0.16, -0.05, 0.006]], [0, 1, 0], 5, 1); m.sweep(0x8a63d8, [[e * 0.16, 0.32, -0.04, 0.09, 0.01], [e * 0.3, 0.72, -0.04, 0.006]], [1, 0, 0], 4, 1); m.sweep(VIOLET2, [[e * 0.1, -0.3, -0.05, 0.03, 0.01], [e * 0.1, -0.5, -0.05, 0.003]], [1, 0, 0], 4, 1); } }
}

function phase3(k: Khung) {
  // giáp eo, váy nhiều lớp treo đồng xu
  const b = k.part('g3', ['spine', 'hips'], { at: [0, 0, 0], r: 0.4 }); thatLung(b, STEEL, 0, 2.86, 0.62, 0.98, 0.98, 0.34, 0.09, 0.05); for (const z of [0.26, 0.62, 1.0]) thatLung(b, z === 0.62 ? GOLD : GILT, 0, 2.86, z, 0.98, 0.98, 0.05, 0.13, 0.05);
  const m = k.part('g3', 'spine', { at: [0, 1.78, 0.62] }), n: XYZ = [0, -1, 0]; tien(m, [[0.02, 0.24], [0.24, 0.2], [0.3, 0.12], [0.48, 0.1], [0.56, 0]], (i, u) => (i === 3 ? (Math.floor(u * 16) % 2 ? GOLD : BRONZE) : GILT), [0, 0, 0], n, 16); buou(m, 0x5a2a8a, [0, -0.24, 0], [0.13, 0.06, 0.13], [0, 0, 0], 8);
  const skirt = (s: Nan, dir: (x: number) => [XYZ, XYZ, XYZ], cols: number, w: number) => { for (let j = 0; j < cols; j++) for (let i = 0; i < 4; i++) { const u = cols > 1 ? j / (cols - 1) - 0.5 : 0, [at, al, out] = dir(u); tam(s, [at[0] + al[0] * i * 0.82 + out[0] * i * 0.05, at[1] + al[1] * i * 0.82, at[2] + al[2] * i * 0.82 + out[2] * i * 0.05], al, out, w + i * 0.05, 0.05, [[-0.5, 0], [-0.54, 0.75], [0, 1.12], [0.54, 0.75], [0.5, 0]], (i + j) % 2 ? STEEL : 0x2c2834, i === 3 ? GILT : GOLD, 1.3); if (i % 2 && j % 2 === 0) tien(s, [[0.02, 0.05], [0.13, 0.04], [0.13, -0.04]], GILT, [at[0] + al[0] * (i * 0.82 + 0.9) + out[0] * 0.14, at[1] + al[1] * (i * 0.82 + 0.9), at[2] + al[2] * (i * 0.82 + 0.9) + out[2] * 0.14], out, 9); } };
  skirt(k.part('g3', 'taF'), (u) => [[u * 1.0, 0, -0.05 + Math.abs(u) * 0.35], [u * 0.12, -0.5, -0.06], [u * 0.9, 0.12, -1]], 3, 0.5);
  for (const e of SIDES) { const s = k.part('g3', e < 0 ? 'taL' : 'taR'); skirt(s, (u) => [[e * (0.18 - Math.abs(u) * 0.16), 0.1, u * 1.15], [e * 0.1, -0.5, u * 0.14], [e, 0.12, u * 0.8]], 3, 0.52); s.sweep((t) => (Math.floor(t * 8) % 3 ? RED : RED2), [[e * -0.1, 0.1, -0.95, 0.24, 0.04], [e * 0.15, -0.6, -1.0, 0.28, 0.035], [e * 0.1, -1.3, -0.95, 0.24, 0.03], [e * 0.3, -1.9, -1.15, 0.015, 0.01]], [1, 0, 0.3], 6, 3, 0.15); }
  skirt(k.part('g3', 'taB'), (u) => [[u * 1.0, -0.15, 0.1 - Math.abs(u) * 0.35], [u * 0.12, -0.5, 0.08], [u * 0.9, 0.12, 1]], 3, 0.5);
  // lưỡi trăng ở chót đuôi: đai đồng, lưỡi cong, mép sáng tím
  for (const n2 of ['luoiA', 'luoiB']) { const w = k.part('g3', n2), l = k.part('g3', n2, { light: 'thuc' }); dai(w, (i) => (i === 2 ? BRONZE : GILT), [0, 0, 0.05], [0, 0, 1], 0.26, 0.42, 0.08, 12); w.sweep((t) => (t < 0.25 ? GOLD : BLADE), [[0, -0.02, 0.1, 0.13, 0.3], [0, 0.06, 0.7, 0.09, 0.46], [0, 0.42, 1.45, 0.07, 0.42], [0, 1.05, 2.05, 0.05, 0.28], [0, 1.8, 2.35, 0.03, 0.12], [0, 2.35, 2.36, 0.004]], [1, 0, 0], 6, 4); l.sweep(VIOLET, [[0, -0.44, 0.72, 0.02, 0.012], [0, -0.03, 1.72, 0.035, 0.03], [0, 0.78, 2.4, 0.035, 0.03], [0, 1.72, 2.52, 0.025, 0.02], [0, 2.35, 2.38, 0.004]], [1, 0, 0], 5, 3); for (const e of SIDES) { may(w, GILT, [e * 0.1, 0.2, 0.85], [0, 0, 1], [0, 1, 0], 0.2, 1, 0.022); may(w, GILT, [e * 0.085, 0.62, 1.45], [0, 0.6, 0.8], [0, 0.8, -0.6], 0.17, -1, 0.02); } w.sweep(GOLD, [[0, 0.42, 0.5, 0.05, 0.12], [0, 0.72, 0.42, 0.04, 0.09], [0, 0.95, 0.2, 0.004]], [1, 0, 0], 5, 2); bulong(w, [0, 0.36, 0.05], [0, 1, 0], 0.07, GILT); }
  // nút thắt giữa hai đuôi: lõi sáng, vòng lông xoắn, nơ đỏ
  const s = k.part('g3', 'nut'), g = k.part('g3', 'nut', { light: 'yeu3' }); buou(g, 0xf26a0c, [0, 0, 0], [0.5, 0.46, 0.46], [0, 0, 0], 14); for (const a of [0.6, -0.6]) vong(g, 0xffc040, 0.47, 0.06, [0, 0, 0], [a, 0.8, 0], 18, 5); vong(g, 0xffc040, 0.24, 0.05, [0, 0, -0.42], [0, 0, 1], 12, 5);
  for (const e of SIDES) { vong(s, FUR2, 0.62, 0.15, [e * 0.2, 0, 0.12], [e * 0.9, 0.35, 0.35], 16, 6); s.sweep(RED, [[e * 0.5, 0.1, 0.1, 0.1, 0.05], [e * 1.0, 0.42, 0.15, 0.3, 0.05], [e * 1.3, 0.2, 0.2, 0.26, 0.04], [e * 0.9, -0.1, 0.2, 0.1, 0.03], [e * 0.5, 0, 0.12, 0.06, 0.03]], [0, 1, 0], 6, 2, 0.15); s.sweep(RED2, [[e * 0.35, -0.3, 0.1, 0.12, 0.03], [e * 0.6, -0.8, 0.2, 0.17, 0.025], [e * 0.7, -1.3, 0.3, 0.01]], [1, 0, 0], 6, 2); }
}

/** Lông trắng: bỏ lớp sứt mẻ của giáp than, không thì cả con lấm chấm như gỉ. */
function sach(k: Khung) { const old = k.metal.onBeforeCompile; k.metal.onBeforeCompile = (s, r) => { old.call(k.metal, s, r); if (s.defines) delete s.defines.BOAR_ARMOR; }; }
let mau: Khung | null = null, bong: Khung | null = null;
export function maoHinh(): Khung {
  if (!mau) { const k = new Khung('mao', BONES); torso(k); dauMeo(k, MEO); for (const e of SIDES) { tayMeo(k, e > 0 ? 'R' : 'L', e, MEO, 'than', { bracer: 0.7 }); chanMeo(k, e, MEO); } crown(k); dress(k); moon(k); phase3(k); mau = k.done(); sach(k); }
  return mau.twin();
}
export function maoBong(): Khung {
  if (!bong) { const k = new Khung('mao-bong', BONES); bongMeo(k, MEO, 'a', TAIL, 0.36, T.map(([z, y, w, h]) => [0, y, z, w, h])); bong = k.done(); }
  return bong;
}
