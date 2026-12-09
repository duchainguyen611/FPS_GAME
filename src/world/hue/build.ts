import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AABB } from '../collision';
import { LAKE, lakeWaterMaterial } from '../lakeWater';
import { holePatchBoxes, setMapBounds, siteRec, stairBoxes, type MapData, type SiteId, type P, type Rect, type Zone } from '../mapData';
import { awningBoxes, DAI_NOI_HOUSES, DAI_NOI_SHOPS, planShops } from './frontage';
import HUE_COLLIDERS from './hueColliders.json';
import { ngoMonBoxes } from './ngoMon';
import { BUY, CALLOUTS, HUE_MAP, HUE_Y, MID, MID_HOLDS, OPEN, SITES, SOLIDS, SPAWNS, WALLS, WATER, WINDOW_SILL, type Mat, type Solid } from './layout';

/**
 * Bản đồ Huế dựng bằng code từ layout.ts: hộp va chạm, lưới ô (radar) và hình.
 * Mọi vật vẽ đúng bằng hộp va chạm của nó (kích cỡ nhìn thấy = kích cỡ va chạm).
 */

const toRect = (o: { x0: number; z0: number; x1: number; z1: number }): Rect => ({ minX: o.x0, minZ: o.z0, maxX: o.x1, maxZ: o.z1 });

interface Cut { min: [number, number, number]; max: [number, number, number] }
const EPS = 1e-4;

/** Hộp trừ đi khối đục → các hộp còn lại (giữ loại / cờ của hộp gốc). */
export function subtractBox(b: AABB, c: Cut): AABB[] {
  if (!(b.minX < c.max[0] - EPS && b.maxX > c.min[0] + EPS && b.minY < c.max[1] - EPS && b.maxY > c.min[1] + EPS
    && b.minZ < c.max[2] - EPS && b.maxZ > c.min[2] + EPS)) return [b];
  const out: AABB[] = [];
  const piece = (o: Partial<AABB>) => {
    const p = { ...b, ...o };
    if (p.maxX - p.minX > EPS && p.maxY - p.minY > EPS && p.maxZ - p.minZ > EPS) out.push(p);
  };
  const x0 = Math.max(b.minX, c.min[0]), x1 = Math.min(b.maxX, c.max[0]);
  const y0 = Math.max(b.minY, c.min[1]), y1 = Math.min(b.maxY, c.max[1]);
  piece({ maxX: x0 });
  piece({ minX: x1 });
  piece({ minX: x0, maxX: x1, maxY: y0 });
  piece({ minX: x0, maxX: x1, minY: y1 });
  piece({ minX: x0, maxX: x1, minY: y0, maxY: y1, maxZ: c.min[2] });
  piece({ minX: x0, maxX: x1, minY: y0, maxY: y1, minZ: c.max[2] });
  return out;
}

function hash(a: number, b: number) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const solidBox = (s: Solid): AABB => {
  const b: AABB = { minX: s.x0, minY: s.y0, minZ: s.z0, maxX: s.x1, maxY: s.y1, maxZ: s.z1, kind: s.kind };
  if (s.ramp) b.ramp = s.ramp;
  if (s.noShot) b.noShot = true;
  return b;
};

/** Khối đục: vùng trống (có trần thì giữ nhà phía trên), cửa sổ hầm chỉ khoét từ bậu cửa, tường đá thay nhà. */
function cutsOf(): Cut[] {
  const cuts: Cut[] = OPEN.map((o) => ({
    min: [o.x0, o.name === WINDOW_SILL.name ? WINDOW_SILL.y : -1, o.z0],
    max: [o.x1, o.ceil ?? 100, o.z1],
  }));
  for (const w of WALLS) cuts.push({ min: [w.x0, -1, w.z0], max: [w.x1, 100, w.z1] });
  return cuts;
}

/** Nhà phủ kín vùng chơi (lô 8 × 8 m, cao ngẫu nhiên cố định) rồi khoét vùng trống. */
function houses(): AABB[] {
  const f = HUE_MAP.fill, L = HUE_MAP.lot;
  let list: AABB[] = [];
  for (let x = f.minX; x < f.maxX; x += L) for (let z = f.minZ; z < f.maxZ; z += L) {
    const h = HUE_MAP.houseMin + hash(x, z) * (HUE_MAP.houseMax - HUE_MAP.houseMin);
    list.push({ minX: x, minY: 0, minZ: z, maxX: Math.min(x + L, f.maxX), maxY: Math.round(h * 2) / 2, maxZ: Math.min(z + L, f.maxZ), kind: 'wall' });
  }
  for (const c of cutsOf()) list = list.flatMap((b) => subtractBox(b, c));
  return list;
}

const inR = (r: { x0: number; z0: number; x1: number; z1: number }, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

/**
 * Hộp va chạm từ map_hue.glb (đã sửa ngoài game: thêm / bớt vật). File chỉ giữ loại + kích thước hộp, nên hộp nào
 * trùng (sai lệch < match m) với hộp dựng bằng code thì dùng lại hộp code (giữ dốc, cờ chặn đạn…); hộp mới là khối
 * đặc thường. Vật cao hơn blockH (đứng trên mặt đất) chiếm tâm ô lưới thì ô đó thành tường trong lưới đường đi.
 */
export const HUE_GLB = { match: 0.02, blockH: 0.5 };

type GlbBox = [string, number, number, number, number, number, number];

/**
 * Hộp trong file bỏ đi theo yêu cầu người dùng (hình đi kèm sửa ở mapBuilder.ts). Bệ bát giác giữa cầu đá: khối đặc
 * cao 1,8 m phủ cả lối đi z −14,2…−5,8 nên hai đầu bệ thành bậc nhô trên mặt dốc; các hộp dốc cầu đã đủ chỗ đứng.
 */
export const HUE_COL_DROP: GlbBox[] = [
  ['wall', -3.4, 0, -14.2, 3.4, 1.8, -5.8],
];

/**
 * Hào thành (bể cá koi trên Đường hào, lối phe Tấn công sang A): lan can đá cao 1,3 m, nhưng đứng lên cọc gỗ
 * 2,16 m sát lan can (x −55,5, z 17) rồi nhảy là rơi vào hào → chắn người vô hình phía trên lan can tới 4 m
 * (đỉnh cú nhảy từ cọc ~3,4 m). Chỉ chặn người đi (noShot): đạn, lựu, tầm nhìn vẫn qua.
 * Kiểm tra: node scripts/hue-moat-check.mjs
 */
export const HUE_RAIL_GUARD: AABB[] = [
  { minX: -57, minY: 1.3, minZ: -16, maxX: -56.6, maxY: 4, maxZ: 36, kind: 'planter', noShot: true },
  { minX: -64, minY: 1.3, minZ: -16.4, maxX: -56.6, maxY: 4, maxZ: -16, kind: 'planter', noShot: true },
  { minX: -64, minY: 1.3, minZ: 36, maxX: -56.6, maxY: 4, maxZ: 36.4, kind: 'planter', noShot: true },
];

/**
 * Vật có hình trong map_hue.glb mà chưa có hộp va chạm (đi xuyên được), tìm bằng scripts/hue-audit.mjs:
 * thêm hộp đúng bằng hình (chặn người, đạn, lựu như vật thật).
 */
const HB = (kind: AABB['kind'], x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): AABB =>
  ({ minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1, kind });
export const HUE_SOLID_ADD: AABB[] = [
  // Cột góc nhà (trụ vữa 0,44 m ở góc tường)
  HB('wall', -16, 0, -56.44, -15.56, 10.5, -56), HB('wall', -16, 0, 8, -15.56, 8.5, 8.44), HB('wall', -16, 0, 23.56, -15.56, 7, 24),
  HB('wall', 15.56, 0, -56.44, 16, 8, -56), HB('wall', 15.56, 0, 8, 16, 7.5, 8.44), HB('wall', 15.56, 0, 23.56, 16, 9, 24),
  HB('wall', 35.56, 0, 31.56, 36.44, 10, 32.12), HB('wall', 36, 0, 23.56, 36.44, 10, 24.44),
  HB('wall', 41.56, 0, 23.56, 42, 8.5, 24.44),
  // Cột này có mái hiên cửa hàng (cao 2,65–2,75 m) xuyên qua mép: chia hai đoạn dưới / trên mái hiên
  HB('wall', 41.56, 0, 31.56, 42, 2.65, 32.44), HB('wall', 41.56, 2.75, 31.56, 42, 9, 32.44),
  // Bốn cột cổng bình phong
  HB('wall', -8.05, 0, 20.03, -6.95, 6.6, 20.33), HB('wall', -8.05, 0, 11.67, -6.95, 6.6, 11.97),
  HB('wall', 6.95, 0, 20.03, 8.05, 6.6, 20.33), HB('wall', 6.95, 0, 11.67, 8.05, 6.6, 11.97),
  // Chợ Mái (B): hai chồng nón lá và năm cuộn vải trên quầy
  HB('stall', 36.6, 1.1, -47.4, 37.4, 1.7, -46.6), HB('stall', 38.5, 1.1, -47.4, 39.3, 1.6, -46.6),
  HB('stall', 44.12, 1.1, -39.8, 45.68, 1.38, -36.2),
  // Đình Sân Điện (A): bốn thanh lan can vàng giữa các cột (cao 2,71–2,79 m, sàn 2 m). Thanh mảnh nên chỉ chặn
  // người đi (noShot); chắn từ sàn lên để không chui dưới thanh
  ...([[-45.15, -35.28, -42.85, -35.18], [-46.82, -39.15, -46.72, -36.85], [-45.15, -40.82, -42.85, -40.72], [-41.28, -39.15, -41.18, -36.85]] as const)
    .map(([x0, z0, x1, z1]) => ({ ...HB('wood', x0, 2, z0, x1, 2.79, z1), noShot: true })),
  // Bốn cây bonsai trên chậu viền xanh (khu A): hộp chậu chỉ cao tới 3 m, thân + tán (3–4,22 m) đi xuyên được
  // → nhảy lên chậu là đứng lọt trong tán. Hộp phủ thân + tán: chặn người, nhưng là tán lá (foliage) nên bắn xiên
  // qua được (mất bớt sát thương); chậu bên dưới vẫn chặn đạn
  HB('foliage', -50.09, 3, -42.39, -48.58, 4.22, -41.34), HB('foliage', -39.09, 3, -42.39, -37.58, 4.22, -41.34),
  HB('foliage', -39.09, 3, -34.89, -37.58, 4.22, -33.84), HB('foliage', -55.59, 3, -24.89, -54.08, 4.22, -23.84),
];

function useGlbColliders(boxes: AABB[], shapes: AABB[]): { boxes: AABB[]; shapes: AABB[]; added: AABB[]; removed: AABB[] } {
  const same6 = (a: GlbBox, b: GlbBox) => a[0] === b[0] && a.slice(1).every((v, i) => Math.abs((v as number) - (b[i + 1] as number)) < 1e-3);
  const list = (HUE_COLLIDERS as unknown as { boxes: GlbBox[] }).boxes?.filter((b) => !HUE_COL_DROP.some((d) => same6(b, d)));
  if (!list?.length) return { boxes, shapes, added: [], removed: [] };
  const q = (v: number) => Math.round(v / HUE_GLB.match);
  const key = (k: string, a: number, b: number, c: number, d: number, e: number, f: number) => [k, q(a), q(b), q(c), q(d), q(e), q(f)].join(',');
  const pool = new Map<string, AABB[]>();
  for (const b of boxes) {
    if (b.kind === 'boundary') continue;
    const k = key(b.kind, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ);
    pool.set(k, [...(pool.get(k) ?? []), b]);
  }
  const out: AABB[] = [], added: AABB[] = [], kept = new Set<AABB>();
  for (const [kind, x0, y0, z0, x1, y1, z1] of list) {
    const same = pool.get(key(kind, x0, y0, z0, x1, y1, z1))?.pop();
    if (same) { out.push(same); kept.add(same); continue; }
    const b: AABB = { minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1, kind: kind as AABB['kind'] };
    out.push(b); added.push(b);
  }
  // Hộp bọc ngoài (radar, chỗ nấp của bot): giữ cái còn hộp code nằm trong, thêm các hộp mới
  const inside = (s: AABB, b: AABB) => b.minX >= s.minX - 1e-3 && b.maxX <= s.maxX + 1e-3 && b.minZ >= s.minZ - 1e-3 && b.maxZ <= s.maxZ + 1e-3
    && b.minY >= s.minY - 1e-3 && b.maxY <= s.maxY + 1e-3;
  const keptList = [...kept];
  const keptShapes = shapes.filter((s) => keptList.some((b) => inside(s, b)));
  // Hộp code không còn trong file: vật đã bị xoá trong trình sửa (cổng mở, khối bỏ đi)
  const removed = [...pool.values()].flat();
  return { boxes: out, shapes: [...keptShapes, ...added], added, removed };
}

/** Dữ liệu bản đồ Huế (phần chiến thuật cho bot tính sau bằng prepareMap). */
export function buildHueMapData(): MapData {
  const { origin, grid: n, cell } = HUE_MAP;
  setMapBounds(cell, n, origin);
  const size = cell * n;
  const shapes: AABB[] = [...houses()];
  const boxes: AABB[] = [...shapes];
  for (const s of SOLIDS) {
    const b = solidBox(s);
    shapes.push(b);
    if (s.stairs) boxes.push(...stairBoxes(b, s.stairs)); else boxes.push(b);
  }
  // Cửa hàng mặt phố: mái hiên là vật cản thật (chặn đạn, lựu, đụng đầu khi nhảy) — chỉ thêm vào boxes
  const shops = planShops(shapes.slice(0, shapes.length - SOLIDS.length), boxes);
  for (const sh of shops) boxes.push(...awningBoxes(sh));
  // Hộp va chạm thật theo map_hue.glb
  const glb = useGlbColliders(boxes, shapes);
  boxes.length = 0; boxes.push(...glb.boxes);
  shapes.length = 0; shapes.push(...glb.shapes);
  // Cổng Ngọ dựng lại (world/hue/ngoMon.ts): bệ dày hơn, lầu phía trên, cánh cửa trái
  const ngo = ngoMonBoxes();
  glb.boxes.push(...ngo.boxes); glb.added.push(...ngo.boxes);
  boxes.push(...ngo.boxes); shapes.push(...ngo.shapes);
  boxes.push(...HUE_RAIL_GUARD.map((b) => ({ ...b })));
  boxes.push(...HUE_SOLID_ADD.map((b) => ({ ...b })));
  // Dãy nhà phố dựng thêm trước tường bắc Đại Nội: thân nhà + mái hiên cửa hàng
  boxes.push(...DAI_NOI_HOUSES.map((b) => ({ ...b })), ...DAI_NOI_SHOPS.flatMap(awningBoxes));
  shapes.push(...DAI_NOI_HOUSES.map((b) => ({ ...b })));
  boxes.push(...holePatchBoxes('hue'));
  const E = origin + size;
  for (const r of [[origin - 1, origin - 1, E + 1, origin], [origin - 1, E, E + 1, E + 1], [origin - 1, origin - 1, origin, E + 1], [E, origin - 1, E + 1, E + 1]])
    boxes.push({ minX: r[0], minY: 0, minZ: r[1], maxX: r[2], maxY: 20, maxZ: r[3], kind: 'boundary' });

  // Lưới ô 4 m: '.' đi được, 'w' mặt nước, '#' nhà / tường
  const grid = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => {
    const x = origin + (c + 0.5) * cell, z = origin + (r + 0.5) * cell;
    if (WATER.some((w) => inR(w, x, z))) return 'w';
    // Vật cản (cao ≥ blockH tính từ mặt đứng) che quá nửa ô (lấy mẫu 4 × 4 điểm) → ô không đi được
    const coveredBy = (list: AABB[]) => {
      const blockAt = (px: number, pz: number) => {
        // Mặt đứng tại điểm: nóc sân / bậc / dốc cao nhất (không tính vật mới thêm), không có thì mặt đất
        let floor = 0;
        for (const k of glb.boxes) if (!glb.added.includes(k) && k.maxY <= HUE_Y.terrace + 0.01 && px > k.minX && px < k.maxX && pz > k.minZ && pz < k.maxZ) floor = Math.max(floor, k.maxY);
        return list.some((k) => k.kind !== 'boundary' && k.maxY > HUE_Y.terrace + 0.01 - (glb.added.includes(k) ? 99 : 0)
          && px > k.minX && px < k.maxX && pz > k.minZ && pz < k.maxZ
          && k.minY <= floor + 0.45 && k.maxY - Math.max(k.minY, floor) >= HUE_GLB.blockH);
      };
      let covered = 0;
      if (list.length) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++)
        if (blockAt(x + ((i + 0.5) / 4 - 0.5) * cell, z + ((k + 0.5) / 4 - 0.5) * cell)) covered++;
      return covered > 8;
    };
    if (OPEN.some((o) => o.name !== WINDOW_SILL.name && inR(o, x, z))) return coveredBy(glb.added) ? '#' : '.';
    // Ngoài vùng trống theo bố cục: chỗ vật đã bị xoá trong map_hue.glb (cổng mở, khối bỏ đi) mà nay không còn
    // vật cản nào che quá nửa ô → đi được
    const h = cell / 2;
    if (glb.removed.some((k) => k.maxY > 0.3 && k.minX < x + h && k.maxX > x - h && k.minZ < z + h && k.maxZ > z - h)) return coveredBy(glb.boxes) ? '#' : '.';
    return '#';
  }));

  const sites: SiteId[] = ['A', 'B'];
  const pt = (p: number[]): P => ({ x: p[0], z: p[1], y: 0 });
  const zone = (id: Zone['id'], name: string, r: Rect): Zone => ({ id, name, ...r });
  const grow = (r: Rect, g: number): Rect => ({ minX: r.minX - g, minZ: r.minZ - g, maxX: r.maxX + g, maxZ: r.maxZ + g });
  return {
    id: 'hue',
    name: 'Huế',
    origin,
    size,
    glbShapes: shapes.length,
    auto: true,
    midName: MID.name,
    grid,
    boxes,
    shapes,
    zones: [
      zone('A', SITES.A.name, SITES.A.rect),
      zone('B', SITES.B.name, SITES.B.rect),
      zone('D', 'Xuất phát Phòng thủ', grow(BUY.defend, 2)),
      zone('T', 'Xuất phát Tấn công', grow(BUY.attack, 2)),
      zone('mid', `Giữa · ${MID.name}`, MID.rect),
    ],
    spawns: { defend: SPAWNS.defend.map(pt), attack: SPAWNS.attack.map(pt) },
    sites,
    holds: { ...siteRec(sites, () => [] as P[]), mid: MID_HOLDS.map((h) => ({ ...h })) },
    routes: siteRec(sites, () => []),
    siteCenters: siteRec(sites, (k) => ({ ...SITES[k as 'A' | 'B'].center })),
    utility: siteRec(sites, () => []),
    bombsites: siteRec(sites, (k) => SITES[k as 'A' | 'B'].rect),
    plantSpots: siteRec(sites, () => []),
    buyZones: { defend: BUY.defend, attack: BUY.attack },
    callouts: CALLOUTS.map((c) => ({ ...c })),
    shops,
    radar: {
      floor: OPEN.filter((o) => o.name !== WINDOW_SILL.name).map(toRect),
      covered: OPEN.filter((o) => o.ceil !== undefined && o.name !== WINDOW_SILL.name).map(toRect),
      water: WATER.map(toRect),
    },
  };
}

// ───────────────────────── Hình ─────────────────────────

const MAT_COLOR: Record<Mat, number> = {
  stone: 0xa39a88, plaster: 0xdcc58e, roof: 0x8e4630, wood: 0x8a6440, brick: 0xa9664a, tile: 0x9a5a3c, lacquer: 0x8c2a22,
};
/** Tường vữa vàng kiểu Huế (vài sắc), mái ngói đỏ nâu. */
const WALLS_HUE = [0xe0c27a, 0xd8b66c, 0xe6d3a2, 0xcfae78, 0xd9c9a6];
const ROOFS_HUE = [0x9a4a32, 0x86402c, 0x7a4a3a];

function colorize(g: THREE.BufferGeometry, side: number, top: number, bottomDark = true) {
  const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count;
  const a = new Float32Array(n * 3), cs = new THREE.Color(side), ct = new THREE.Color(top);
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) { minY = Math.min(minY, pos.getY(i)); maxY = Math.max(maxY, pos.getY(i)); }
  for (let i = 0; i < n; i++) {
    const c = nor.getY(i) > 0.5 ? ct : cs;
    // Chân tường tối hơn (ánh sáng nướng sẵn theo độ cao)
    const k = bottomDark && nor.getY(i) < 0.5 ? 0.72 + 0.28 * Math.min(1, (pos.getY(i) - minY) / 4) : 1;
    a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}

function boxGeo(b: AABB): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ).toNonIndexed();
  g.translate((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);
  return g;
}

/** Dốc: khối nêm, mặt trên nghiêng đúng như hộp va chạm. */
function rampGeo(b: AABB): THREE.BufferGeometry {
  const r = b.ramp!, g = boxGeo(b), p = g.attributes.position;
  const lo = r.axis === 'x' ? b.minX : b.minZ, hi = r.axis === 'x' ? b.maxX : b.maxZ;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < b.maxY - 1e-3) continue;
    const s = r.axis === 'x' ? p.getX(i) : p.getZ(i);
    const atLow = r.up > 0 ? Math.abs(s - lo) < 1e-3 : Math.abs(s - hi) < 1e-3;
    if (atLow) p.setY(i, b.minY + 0.01);
  }
  g.computeVertexNormals();
  return g;
}

/** Ánh dội lên mặt quay xuống: pháp tuyến y dưới ngưỡng này thì tự sáng thêm màu emissive. */
export const HUE_UNDERSIDE = { normalY: -0.5, emissive: 0x4a3f30 };

/** Tách hình (không chỉ số) thành [mặt còn lại, mặt quay xuống]. */
function splitByNormal(g: THREE.BufferGeometry, ny: number): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const names = Object.keys(g.attributes), nor = g.attributes.normal;
  const pick = (down: boolean) => {
    const out = new THREE.BufferGeometry();
    for (const n of names) {
      const a = g.attributes[n] as THREE.BufferAttribute, sz = a.itemSize, src = a.array as Float32Array;
      const vals: number[] = [];
      for (let t = 0; t < a.count; t += 3) {
        if ((nor.getY(t) < ny) !== down) continue;
        for (let k = 0; k < 3 * sz; k++) vals.push(src[t * sz + k]);
      }
      out.setAttribute(n, new THREE.BufferAttribute(new Float32Array(vals), sz));
    }
    return out;
  };
  return [pick(false), pick(true)];
}

/** Hình bản đồ Huế: mặt đất, nhà, vật cản, mặt nước. */
export function buildHueMeshes(map: MapData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hue';
  const geos: THREE.BufferGeometry[] = [];
  // Mặt đất: đường lát đá (ô trống), sân cỏ quanh hồ, đất dưới nhà
  const size = map.size, o = map.origin;
  const ground = new THREE.PlaneGeometry(size, size).toNonIndexed();
  ground.rotateX(-Math.PI / 2);
  ground.translate(o + size / 2, 0, o + size / 2);
  geos.push(colorize(ground, 0x8d8576, 0x8d8576, false));
  for (const op of OPEN) {
    if (op.name === WINDOW_SILL.name) continue;
    const g = new THREE.PlaneGeometry(op.x1 - op.x0, op.z1 - op.z0).toNonIndexed();
    g.rotateX(-Math.PI / 2);
    g.translate((op.x0 + op.x1) / 2, 0.01, (op.z0 + op.z1) / 2);
    const grass = op.name === MID.name;
    geos.push(colorize(g, 0, grass ? 0x7f9a5a : (hash(op.x0, op.z0) < 0.5 ? 0xb4a88e : 0xaa9d84), false));
  }
  // Nhà (từ hộp va chạm, đúng kích cỡ), rồi vật cản riêng
  const houseCount = map.shapes.length - SOLIDS.length;
  map.shapes.slice(0, houseCount).forEach((b) => {
    const k = Math.floor(hash(b.minX + 3, b.minZ) * WALLS_HUE.length);
    const roof = b.minY > 0.5 ? WALLS_HUE[k] : ROOFS_HUE[k % ROOFS_HUE.length];   // phần nhà trên hầm: trần cùng màu tường
    geos.push(colorize(boxGeo(b), WALLS_HUE[k], roof));
  });
  for (const s of SOLIDS) {
    const b = solidBox(s), col = MAT_COLOR[s.mat];
    const top = s.mat === 'roof' ? col : s.mat === 'stone' ? 0xb3aa96 : col;
    if (s.stairs) for (const st of stairBoxes(b, s.stairs)) geos.push(colorize(boxGeo(st), col, top));
    else if (s.ramp) geos.push(colorize(rampGeo(b), col, top));
    else geos.push(colorize(boxGeo(b), col, top));
  }
  // Mặt quay xuống (trần hầm, gầm mái chợ, gầm hiên) không có nắng chiếu: tách riêng, tự sáng nhẹ như ánh dội
  const all = mergeGeometries(geos)!;
  const [lit, under] = splitByNormal(all, HUE_UNDERSIDE.normalY);
  const mesh = new THREE.Mesh(lit, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = mesh.receiveShadow = true;
  const ceil = new THREE.Mesh(under, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: HUE_UNDERSIDE.emissive }));
  ceil.receiveShadow = true;
  group.add(mesh, ceil);
  // Mặt nước (dưới mặt đất một chút, lòng hồ tối)
  const water = lakeWaterMaterial();
  for (const w of WATER) {
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0), new THREE.MeshLambertMaterial({ color: 0x3e4a3c }));
    bed.rotation.x = -Math.PI / 2; bed.position.set((w.x0 + w.x1) / 2, 0.015, (w.z0 + w.z1) / 2);
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0), water);
    surf.rotation.x = -Math.PI / 2; surf.position.set((w.x0 + w.x1) / 2, 0.03, (w.z0 + w.z1) / 2);
    surf.onBeforeRender = () => { water.uniforms.uTime.value = (performance.now() / 1000) * LAKE.speed; };
    group.add(bed, surf);
  }
  return group;
}
