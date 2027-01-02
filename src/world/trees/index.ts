import * as THREE from 'three';
import type { V3 } from '../outside/common';
import { leafSteps } from '../outside/leaves';
import { RELICS, relicAngle, type Relic } from '../hue/layout';
import { barkTexture, TREE_SHEET, type LeafCell } from './leafArt';
import { buildBeds, type Bed } from './beds';
import { TreeKit, type Room } from './kit';
import POTTED from './potted.json';
import ROOM_JSON from './room.json';
import { addRowPots } from '../maps/houseRows';
import { BIG, leanAt, type TreeMap } from './spots';
import { almond, banyan, bonsai, dipterocarp, flamboyant, willow } from './species';

/**
 * Cây trong ba map Cung Đình, Ngõ Nhỏ, Thành Phố, dựng lại cho đẹp và thật (người dùng 2026-12-30). File .glb gốc giữ nguyên: lúc nạp thì bỏ
 * khối tán đa giác cũ (oldTree) rồi thêm cây mới đúng chỗ thân cũ, nên hộp va chạm không đổi. Dừa Phố Biển ở fiction/streetPalms.ts.
 */
export type { TreeMap } from './spots';
/** Bốn chậu bonsai lớn ở sân chính điện Cung Đình. */
const BONSAI = [[43, 18.25], [32, 18.25], [32, 10.75], [59.25, 33.75]] as const;
/** Ô đất ở gốc cây: tự dựng viền gạch, viền đá chỗ gốc cắm thẳng xuống nền; bồn gạch, chậu, bệ có sẵn thì đổ đất lên mặt. */
export const BEDS: Record<TreeMap, readonly Bed[]> = {
  // Liễu thứ nhất sát vạch sơn khu bom nên ô nhỏ hơn
  ha_noi: [{ x: -2, z: 1, y: 0.95, r: 2.2, stem: 1.15, tufts: 24 }, { x: -10.6, z: 10.6, y: 0, r: 0.78, square: true, curb: 0xa8674c, stem: 0.42 }, ...BIG.ha_noi.slice(2).map(({ x, z }, i): Bed => ({ x, z, y: 0, r: i ? 0.76 : 0.54, curb: 0xa8674c, stem: 0.3, tufts: i ? 7 : 4 }))],
  sai_gon: BIG.sai_gon.map(({ x, z }, i): Bed => i < 2 ? { x, z, y: 0, r: 0.72, square: true, curb: 0x9c988e, stem: 0.54 } : { x, z, y: 0.08, r: 0.62, square: true, stem: 0.54, tufts: 5 }),
  hue: [...BIG.hue.map(({ x, z }): Bed => ({ x, z, y: 0.01, r: 0.92, curb: 0x9a9488, stem: 0.4, tufts: 8, petals: 90 })), ...BONSAI.map(([x, z]): Bed => ({ x, z, y: 2.7, r: 0.47, stem: 0.2, tufts: 5 }))],
};
/** Khối tròn làm cây chậu, bụi sân thượng, giàn hoa giấy: [x, y, z, bán kính, loại]. */
type Pot = readonly [number, number, number, number, number];
export const POTS = POTTED as unknown as Record<'ha_noi' | 'sai_gon', readonly Pot[]>;
/** Khoảng trống đo từ hình nhà (scripts/tree-room.mjs): `big` theo thứ tự BIG, `pots` theo thứ tự POTS: [nhích x, nhích z, bán kính trống, mặt đất, trần]. */
const ROOM = ROOM_JSON as unknown as Record<TreeMap, { big: Room[]; pots: number[][] } | undefined>;
/** Khối tán của cây lớn cũ: [x, y, z, nửa cao, 9, nửa rộng]. */
const CROWNS = (id: MapWithGlbTrees) => (POTTED as unknown as Record<string, readonly (readonly [number, number, number, number, number, number])[]>)[id + '_tan'];
/** Loại trong POTS: chậu ban công (lá, hoa), bụi sân thượng (lá, hoa), giàn hoa giấy (lá, hoa), chậu trước quán, cây trong lồng sắt. */
export const POT = { green: 0, bloom: 1, bush: 2, bushBloom: 3, vine: 4, vineBloom: 5, shop: 6, cage: 7 } as const;

type RGB = readonly [number, number, number];
const LEAFY = (c: RGB) => (c[1] > c[0] * 1.03 && c[1] > c[2] * 1.25) || (c[0] > 0.6 && c[0] > c[1] * 2 && c[2] > c[1] * 1.4 && c[2] < c[0] * 0.72) || (Math.abs(c[0] - 0.604) < 0.02 && Math.abs(c[1] - 0.353) < 0.02 && Math.abs(c[2] - 0.204) < 0.02);
const near = (c: RGB, r: number, g: number, b: number) => Math.abs(c[0] - r) + Math.abs(c[1] - g) + Math.abs(c[2] - b) < 0.05;

/**
 * Tam giác của cây cũ trong .glb Ngõ Nhỏ, Thành Phố? `color`: màu đỉnh đầu. Tán: màu lá nằm gọn trong một khối tròn đã biết;
 * thân, cành, rễ: màu vỏ cây trong cột quanh gốc.
 */
export function oldTree(id: MapWithGlbTrees): (a: V3, b: V3, c: V3, mat: string, color: () => RGB) => boolean {
  const cell = new Map<string, Pot[]>(), key = (x: number, y: number, z: number) => `${Math.floor(x / 2)},${Math.floor(y / 2)},${Math.floor(z / 2)}`;
  for (const p of POTS[id]) for (const dx of [-0.9, 0.9]) for (const dy of [-0.9, 0.9]) for (const dz of [-0.9, 0.9]) { const k = key(p[0] + dx, p[1] + dy, p[2] + dz), l = cell.get(k) ?? []; if (!l.includes(p)) l.push(p); cell.set(k, l); }
  const crowns = CROWNS(id);
  /** Cột quanh gốc: [x, z, bán kính, y dưới, y trên]. */
  const cols: readonly (readonly [number, number, number, number, number])[] = BIG[id].map((t, i) => { const [x, z] = t.from ?? [t.x, t.z]; return id === 'sai_gon' ? [x, z, 0.5, 0.05, t.h + 0.2] : i === 0 ? [x, z, 3.5, 0.96, 7.3] : i === 1 ? [x, z, 0.36, 0, 4.4] : [x, z, 0.3, 0, 3.7]; });
  const BARK: readonly RGB[] = id === 'ha_noi' ? [[0.369, 0.29, 0.227], [0.416, 0.337, 0.267], [0.353, 0.282, 0.22]] : [[0.541, 0.478, 0.4]];
  return (a, b, c, mat, color) => {
    if (mat !== 'env') return false;
    if (id === 'ha_noi' && Math.max(a[1], b[1], c[1]) > 1.05 && [a, b, c].every((v) => v[1] > 0.89 && v[1] < 7.3 && Math.hypot(v[0] + 2, v[2] - 1) < 0.95)) return true;   // ruột thân đa cũ
    if (id === 'sai_gon' && BIG.sai_gon.some((t) => t.from && [a, b, c].every((v) => v[1] < 0.1 && Math.abs(v[0] - t.from![0]) < 0.76 && Math.abs(v[2] - t.from![1]) < 0.76))) return true;   // bệ của hai cây đã dời
    for (const [x, z, r, y0, y1] of cols) {
      if (Math.abs(a[0] - x) > r || Math.abs(a[2] - z) > r) continue;
      if (Math.min(a[1], b[1], c[1]) > y0 - 0.07 && Math.max(a[1], b[1], c[1]) < y1 && [a, b, c].every((v) => Math.hypot(v[0] - x, v[2] - z) < r) && BARK.some((q) => near(color(), q[0], q[1], q[2]))) return true;
    }
    const inBall = (p: readonly number[], rx: number, ry: number) => [a, b, c].every((v) => Math.hypot((v[0] - p[0]) / rx, (v[1] - p[1]) / ry, (v[2] - p[2]) / rx) < 1);
    for (const p of crowns) if (Math.abs(a[0] - p[0]) < p[5] * 1.15 && Math.abs(a[2] - p[2]) < p[5] * 1.15 && inBall(p, p[5] * 1.12, p[3] * 1.12) && LEAFY(color())) return true;
    for (const p of cell.get(key(a[0], a[1], a[2])) ?? []) if (inBall(p, p[3] * 1.25, p[3] * 1.25) && LEAFY(color())) return true;   // tâm đo theo khung bao nên lệch vài cm
    return false;
  };
}
type MapWithGlbTrees = 'ha_noi' | 'sai_gon';

/** Cây chậu và bụi hoa: vài nhành lá đứng bắt chéo từ mặt chậu, hoặc một cụm lá buông. `fit`: nhích (dx, dz), bán kính còn trống quanh chậu, độ cao mặt đất trong bồn và trần ngay trên đầu. */
function potted(k: TreeKit, [px, y, pz, r, kind]: Pot, i: number, [dx, dz, room, soil, roof]: readonly number[]) {
  k.begin(5000 + i); k.ground = soil + 0.004;
  const x = px + dx, z = pz + dz, wide = { [POT.vine]: 1.95, [POT.vineBloom]: 1.95, [POT.bush]: 1.6, [POT.bushBloom]: 1.6, [POT.bloom]: 1.6 }[kind as 4] ?? (kind === POT.shop ? 0.43 / r : 1.3), q = Math.min(1, (room - 0.03) / (r * wide));   // q: thu cây lại cho vừa chỗ
  if (room < 0.1) return;
  const R = r * q, tall = 0.45 + 0.55 * q;
  const cross = (cell: LeafCell, w: number, h: number, y0: number, n = 3, light = 0.95) => { const a0 = k.rnd() * 3.14; for (let j = 0; j < n; j++) { const a = a0 + (j / n) * 3.1416 + (k.rnd() - 0.5) * 0.3, c = Math.cos(a), s = Math.sin(a), g = Math.max(y0, soil + 0.004), H = Math.min(h * (0.86 + k.rnd() * 0.24), roof - g - 0.05); k.leaf([x, g + H / 2, z], [c * w / 2, 0, s * w / 2], [0, H / 2, 0], [0, 1, 0.2], cell, light * (0.9 + 0.2 * k.rnd()), [0.02, 0]); } };
  const u = k.rnd();
  if (kind === POT.vine || kind === POT.vineBloom) return k.cluster([x, y, z], [R, r * 1.05 * tall, R], 9, R * 2.1, kind === POT.vine ? ['dau0', 'fig1'] : ['paper'], [x, y - 0.4, z], { sway: 0.012, loose: 0 });
  if (kind === POT.bush || kind === POT.bushBloom) { cross('shrub', R * 2.3, r * 2 * tall, y - r * 0.62); return k.cluster([x, y + r * 0.05, z], [R * 0.85, r * 0.62 * tall, R * 0.85], 12, R * 1.25, kind === POT.bush ? ['fig0', 'dau0'] : ['paper'], [x, y - r, z], { sway: 0.012, loose: 0 }); }
  if (kind === POT.shop) return cross(u < 0.5 ? 'shrub' : 'croton', 0.86 * q, 0.98 * tall, y - 0.37, 4);
  const base = y - r * 0.92, floor = y - r - 0.02, pw = Math.min(1, (room - 0.02) / 0.17);
  if (kind === POT.cage || kind === POT.bloom) k.tube([[x, floor, z], [x, floor + 0.22, z], [x, floor + 0.2, z]], [0.12 * pw, 0.165 * pw, 0.14 * pw], 9, [0.9, 0.44, 0.28], 0), k.tube([[x, floor + 0.19, z], [x, floor + 0.2, z]], [0.15 * pw, 0.01], 9, [0.3, 0.2, 0.13], 0);   // trong lồng sắt cũ cây không có chậu
  const y0 = kind === POT.cage || kind === POT.bloom ? floor + 0.18 : base;
  if (kind === POT.bloom) return k.cluster([x, y0 + r * 0.95 * tall, z], [R * 0.85, r * 0.75 * tall, R * 0.85], 9, R * 1.5, ['paper'], [x, y0, z], { sway: 0.012, loose: 0 });
  cross(u < 0.42 ? 'strap' : u < 0.86 ? 'shrub' : 'croton', R * 2.5, r * 2.7 * tall, y0);
}

/** Chậu sứ trên đôn đá ở lối đi Cung Đình: cây cảnh dáng trực, thân cong, bốn mâm tán. */
function relicBonsai(k: TreeKit, r: Relic, seed: number) {
  const a = relicAngle(r), c = Math.cos(a), s = Math.sin(a), y = r.y ?? 0, W = (u: number, h: number, v: number): V3 => [r.cx + u * c + v * s, y + h, r.cz - u * s + v * c];
  bonsai(k, [W(0, 1, 0), W(0.1, 1.3, 0.03), W(-0.07, 1.6, 0), W(0.06, 1.92, 0.02), W(0, 2.2, 0.02)], 0.075,
    ([[0.3, 1.5, 0.05, 0.36], [-0.27, 1.76, -0.02, 0.32], [0.2, 1.98, 0.08, 0.25], [0, 2.26, 0.02, 0.27]] as const).map(([u, h, v, q]) => [...W(u, h, v), q] as [number, number, number, number]), seed);
}

/** Mọi cây của map: lưới thân + lưới lá (đổ bóng), cây chậu ban công ở lưới riêng không đổ bóng cho nhẹ. Tán ép theo room.json nên không chạm nhà. */
export function buildTrees(id: TreeMap): THREE.Mesh[] {
  const big = new TreeKit(), small = new TreeKit(), fit = ROOM[id];
  BIG[id].forEach((t, i) => {
    big.frame({ x: t.x, z: t.z, lean: (y) => leanAt(t, y), reach: t.reach, room: fit?.big[i] });
    if (id === 'hue') flamboyant(big, t.x, t.z, 21 + i);
    else if (id === 'sai_gon') dipterocarp(big, t.x, t.z, t.h, 11 + i);
    else if (i === 0) banyan(big, t.x, t.z, t.y, 1);
    else if (i === 1) almond(big, t.x, t.z, 2);
    else willow(big, t.x, t.z, 1 + i);
  });
  big.frame(null);
  if (id === 'hue') {
    // Bốn chậu bonsai lớn: tán nằm trọn trong hộp "foliage" cũ (x −0,92…+0,59, y 3…4,22, z −0,66…+0,39 quanh tâm chậu)
    BONSAI.forEach(([x, z], i) => bonsai(big, [[x + 0.06, 2.62, z], [x - 0.2, 2.95, z - 0.08], [x + 0.12, 3.32, z - 0.14], [x - 0.16, 3.68, z - 0.08], [x - 0.08, 4, z]], 0.1, [[x - 0.52, 3.3, z - 0.18, 0.4], [x + 0.26, 3.56, z - 0.14, 0.33], [x - 0.5, 3.82, z - 0.06, 0.29], [x - 0.08, 4.08, z, 0.33]], 31 + i));
    RELICS.filter((r) => r.kind === 'chau').forEach((r, i) => relicBonsai(big, r, 41 + i));
  } else for (const [x, y, z, p, i] of addRowPots(id, POTS[id].map((q, k) => [q[0], q[1], q[2], q, k] as const))) potted(small, [x, y, z, p[3], p[4]], i, fit?.pots[i] ?? [0, 0, 1, -99, 99]);   // chậu đi theo dãy nhà kéo vào sân
  small.ground = -Infinity;
  const bed = buildBeds(BEDS[id], small);
  return [...big.meshes('cay-pho'), ...small.meshes('cay-chau', false), ...(bed ? [bed] : [])];
}
/** Vẽ sẵn ảnh lá, vỏ cây dưới màn hình chờ, mỗi bước một ô. */
export const treeSteps = (): (() => unknown)[] => [...leafSteps(TREE_SHEET), barkTexture];
