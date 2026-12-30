import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AABB } from '../collision';
import { LAKE, lakeWaterMaterial } from '../lakeWater';
import { moveTrunkBoxes } from '../trees/spots';
import { holePatchBoxes, setMapBounds, siteRec, stairBoxes, type MapData, type SiteId, type P, type Rect, type Zone } from '../mapData';
import { awningBoxes, displayBoxes, DAI_NOI_HOUSES, DAI_NOI_SHOPS, planShops } from './frontage';
import { BUY, CALLOUTS, HUE_MAP, MID, MID_HOLDS, NOT_FLOOR, OPEN, RELICS, SITES, SOLIDS, SPAWNS, TEMPLE_AT, WALLS, WATER, type Mat, type Solid } from './layout';
import { buildStallGoods, goodsBoxes } from './goods';
import { monumentBoxes } from './monuments';
import { buildHueTemple } from './temple';
import { buildHueRelics } from './relics';
import { buildWaterside } from './waterside';

/**
 * Bản đồ Huế dựng bằng code từ layout.ts: hộp va chạm, lưới ô (radar) và hình nhà phố.
 * Mọi vật vẽ đúng bằng hộp va chạm của nó (kích cỡ nhìn thấy = kích cỡ va chạm). Di tích (hình trong map_hue.glb,
 * hộp trong monuments.json) ghép thêm.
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

/** Khối đục: vùng trống (có trần thì giữ nhà phía trên), tường đá thay nhà. */
function cutsOf(): Cut[] {
  const cuts: Cut[] = OPEN.map((o) => ({ min: [o.x0, -1, o.z0], max: [o.x1, o.ceil ?? 100, o.z1] }));
  for (const w of WALLS) cuts.push({ min: [w.x0, -1, w.z0], max: [w.x1, 100, w.z1] });
  return cuts;
}

let housesMemo: AABB[] | null = null;
/** Nhà phủ kín vùng chơi (lô 8 × 8 m, cao ngẫu nhiên cố định) rồi khoét vùng trống. Gọi lại trả cùng danh sách (bản sao). */
export function hueHouses(): AABB[] {
  if (!housesMemo) {
    const f = HUE_MAP.fill, L = HUE_MAP.lot;
    let list: AABB[] = [];
    for (let x = f.minX; x < f.maxX; x += L) for (let z = f.minZ; z < f.maxZ; z += L) {
      const h = HUE_MAP.houseMin + hash(x, z) * (HUE_MAP.houseMax - HUE_MAP.houseMin);
      list.push({ minX: x, minY: 0, minZ: z, maxX: Math.min(x + L, f.maxX), maxY: Math.round(h * 2) / 2, maxZ: Math.min(z + L, f.maxZ), kind: 'wall' });
    }
    for (const c of cutsOf()) list = list.flatMap((b) => subtractBox(b, c));
    housesMemo = list;
  }
  return housesMemo.map((b) => ({ ...b }));
}

const inR = (r: { x0: number; z0: number; x1: number; z1: number }, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

/** Lưới ô: vật cản cao ≥ blockH (tính từ mặt đứng) che quá nửa ô (lấy mẫu 4 × 4 điểm) thì ô không đi được. */
export const HUE_GRID = { blockH: 0.5, step: 0.45 };

/** Dữ liệu bản đồ Huế (phần chiến thuật cho bot tính sau bằng prepareMap). */
export function buildHueMapData(): MapData {
  const { origin, grid: n, cell } = HUE_MAP;
  setMapBounds(cell, n, origin);
  const size = cell * n;
  const houses = hueHouses();
  const shapes: AABB[] = [...houses];
  const boxes: AABB[] = [...houses];
  const floors: AABB[] = [];
  for (const s of SOLIDS) {
    const b = solidBox(s);
    if (!s.hidden) shapes.push(b);
    const list = s.stairs ? stairBoxes(b, s.stairs) : [b];
    boxes.push(...list);
    if (s.floor) floors.push(...list);
  }
  // Hàng bày trên sạp chợ (nón lá, lụa, hũ, hộp bánh): chặn người đi như sạp
  boxes.push(...goodsBoxes(SOLIDS));
  // Di tích dời từ bản Huế cũ (hồ sen, cầu đá, bình phong, Cổng Rồng, Chợ Mái, Chính điện, đình, cây cảnh); thêm trước
  // khi chọn cửa hàng để mái hiên không đâm vào cột cổng chợ. Nền phẳng / dốc của di tích (cầu đá) tính là sàn.
  const mon = moveTrunkBoxes('hue', monumentBoxes());   // thân phượng ngả về phía trống: trees/spots.ts
  boxes.push(...mon); shapes.push(...mon.map((b) => ({ ...b })));
  for (const b of mon) if (b.ramp || (b.maxY <= 2.01 && b.kind === 'wall' && b.minY < 0.05 && b.maxX - b.minX > 2 && b.maxZ - b.minZ > 2)) floors.push(b);
  // Cửa hàng mặt phố: mái hiên là vật cản thật (chặn đạn, lựu, đụng đầu khi nhảy) — chỉ thêm vào boxes
  const shops = planShops(houses, boxes);
  for (const sh of shops) boxes.push(...awningBoxes(sh), ...displayBoxes(sh));
  // Dãy nhà phố Nội Thành: thân nhà + mái hiên cửa hàng
  boxes.push(...DAI_NOI_HOUSES.map((b) => ({ ...b })), ...DAI_NOI_SHOPS.flatMap(awningBoxes), ...DAI_NOI_SHOPS.flatMap(displayBoxes));
  shapes.push(...DAI_NOI_HOUSES.map((b) => ({ ...b })));
  boxes.push(...holePatchBoxes('hue'));
  const E = origin + size;
  for (const r of [[origin - 1, origin - 1, E + 1, origin], [origin - 1, E, E + 1, E + 1], [origin - 1, origin - 1, origin, E + 1], [E, origin - 1, E + 1, E + 1]])
    boxes.push({ minX: r[0], minY: 0, minZ: r[1], maxX: r[2], maxY: 20, maxZ: r[3], kind: 'boundary' });

  // Lưới ô 1,5 m: '.' đi được, 'w' mặt nước, '#' nhà / tường / vật cản
  const blockers = boxes.filter((b) => b.kind !== 'boundary' && !floors.includes(b));
  const floorAt = (x: number, z: number) => {
    let f = 0;
    for (const k of floors) if (x > k.minX && x < k.maxX && z > k.minZ && z < k.maxZ) f = Math.max(f, k.maxY);
    return f;
  };
  const blockAt = (near: typeof blockers, x: number, z: number) => {
    const f = floorAt(x, z);
    return near.some((k) => x > k.minX && x < k.maxX && z > k.minZ && z < k.maxZ
      && k.minY <= f + HUE_GRID.step && k.maxY - Math.max(k.minY, f) >= HUE_GRID.blockH);
  };
  const walkable = OPEN.filter((o) => !NOT_FLOOR.has(o.name));
  const grid = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => {
    const x = origin + (c + 0.5) * cell, z = origin + (r + 0.5) * cell;
    if (WATER.some((w) => inR(w, x, z))) return 'w';
    if (!walkable.some((o) => inR(o, x, z))) return '#';
    let covered = 0;
    const h = cell / 2, near = blockers.filter((k) => k.maxX > x - h && k.minX < x + h && k.maxZ > z - h && k.minZ < z + h);   // chỉ hộp chạm ô này
    if (near.length) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++)
      if (blockAt(near, x + ((i + 0.5) / 4 - 0.5) * cell, z + ((k + 0.5) / 4 - 0.5) * cell)) covered++;
    return covered > 8 ? '#' : '.';
  }));

  const sites: SiteId[] = ['A', 'B'];
  const pt = (p: number[]): P => ({ x: p[0], z: p[1], y: 0 });
  const zone = (id: Zone['id'], name: string, r: Rect): Zone => ({ id, name, ...r });
  const grow = (r: Rect, g: number): Rect => ({ minX: r.minX - g, minZ: r.minZ - g, maxX: r.maxX + g, maxZ: r.maxZ + g });
  return {
    id: 'hue',
    name: 'Cung Đình',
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
    letterAt: { A: SITES.A.letter },
    plantSpots: siteRec(sites, () => []),
    buyZones: { defend: BUY.defend, attack: BUY.attack },
    callouts: CALLOUTS.map((c) => ({ ...c })),
    shops,
    radar: {
      floor: walkable.map(toRect),
      covered: OPEN.filter((o) => o.ceil !== undefined).map(toRect),
      water: WATER.map(toRect),
    },
  };
}

// ───────────────────────── Hình ─────────────────────────

const MAT_COLOR: Record<Mat, number> = {
  stone: 0xa39a88, plaster: 0xdcc58e, roof: 0x8e4630, wood: 0x8a6440, brick: 0xa9664a, tile: 0x9a5a3c, lacquer: 0x8c2a22, bronze: 0x6e5428,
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

/** Lư hương đồng (vừa trong hộp va chạm): bệ đá thấp, thân đỉnh tròn, miệng loe, hai quai. */
function luHuongGeos(b: AABB): THREE.BufferGeometry[] {
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, R = Math.min(b.maxX - b.minX, b.maxZ - b.minZ) / 2;
  const out: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, dx: number, y: number, side: number, top = side) => {
    g.translate(cx + dx, b.minY + y, cz);
    out.push(colorize(g.toNonIndexed(), side, top));
  };
  add(new THREE.BoxGeometry(R * 2, 0.35, R * 2), 0, 0.175, 0x8f877a, 0xa39a88);
  add(new THREE.CylinderGeometry(R * 0.78, R * 0.6, 0.75, 20), 0, 0.725, MAT_COLOR.bronze, 0x4a3818);
  add(new THREE.CylinderGeometry(R * 0.92, R * 0.8, 0.14, 20), 0, 1.17, 0x8a6a30, 0x3a2c14);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.14, 0.34, 0.5), sx * R * 0.86, 1.41, 0x8a6a30);
  return out;
}

/** Hình bản đồ Huế: mặt đất, nhà, vật cản, mặt nước (di tích vẽ từ map_hue.glb). */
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
    if (NOT_FLOOR.has(op.name)) continue;
    const g = new THREE.PlaneGeometry(op.x1 - op.x0, op.z1 - op.z0).toNonIndexed();
    g.rotateX(-Math.PI / 2);
    g.translate((op.x0 + op.x1) / 2, 0.01, (op.z0 + op.z1) / 2);
    const grass = op.name === MID.name;
    geos.push(colorize(g, 0, grass ? 0x7f9a5a : (hash(op.x0, op.z0) < 0.5 ? 0xb4a88e : 0xaa9d84), false));
  }
  // Nhà (từ hộp va chạm, đúng kích cỡ), rồi vật cản riêng
  for (const b of hueHouses()) {
    const k = Math.floor(hash(b.minX + 3, b.minZ) * WALLS_HUE.length);
    const roof = b.minY > 0.5 ? WALLS_HUE[k] : ROOFS_HUE[k % ROOFS_HUE.length];   // phần nhà trên hầm: trần cùng màu tường
    geos.push(colorize(boxGeo(b), WALLS_HUE[k], roof));
  }
  for (const s of SOLIDS) {
    if (s.hidden || s.external) continue;
    const b = solidBox(s), col = MAT_COLOR[s.mat];
    const top = s.mat === 'roof' ? col : s.mat === 'stone' ? 0xb3aa96 : col;
    if (s.mat === 'bronze') geos.push(...luHuongGeos(b));
    else if (s.stairs) for (const st of stairBoxes(b, s.stairs)) geos.push(colorize(boxGeo(st), col, top));
    else if (s.ramp) geos.push(colorize(rampGeo(b), col, top));
    else geos.push(colorize(boxGeo(b), col, top));
  }
  // Mặt quay xuống (trần hầm, gầm mái hiên) không có nắng chiếu: tách riêng, tự sáng nhẹ như ánh dội
  const all = mergeGeometries(geos)!;
  const [lit, under] = splitByNormal(all, HUE_UNDERSIDE.normalY);
  const mesh = new THREE.Mesh(lit, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = mesh.receiveShadow = true;
  const ceil = new THREE.Mesh(under, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: HUE_UNDERSIDE.emissive }));
  ceil.receiveShadow = true;
  group.add(mesh, ceil);
  // Chính điện và hàng bày trên sạp chợ: hình riêng (hộp va chạm đã nằm trong SOLIDS / goodsBoxes)
  group.add(buildHueTemple(TEMPLE_AT.x, TEMPLE_AT.y, TEMPLE_AT.z));
  const goods = buildStallGoods(SOLIDS);
  if (goods) group.add(goods);
  // Bể sen, chum sành trên lối đi (hộp va chạm trong SOLIDS)
  const relics = buildHueRelics(RELICS);
  if (relics) group.add(relics);
  group.add(buildWaterside());
  return group;
}

/**
 * Mặt nước khi không có map_hue.glb (bình thường mặt nước + lòng hồ nằm trong hình di tích): lòng tối, mặt nước động.
 */
export function buildHueWater(): THREE.Group {
  const group = new THREE.Group();
  const water = lakeWaterMaterial();
  for (const w of WATER) {
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0), new THREE.MeshLambertMaterial({ color: 0x3e4a3c }));
    bed.rotation.x = -Math.PI / 2; bed.position.set((w.x0 + w.x1) / 2, 0.015, (w.z0 + w.z1) / 2);
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0), water);
    surf.rotation.x = -Math.PI / 2; surf.position.set((w.x0 + w.x1) / 2, 0.32, (w.z0 + w.z1) / 2);
    surf.onBeforeRender = () => { water.uniforms.uTime.value = (performance.now() / 1000) * LAKE.speed; };
    group.add(bed, surf);
  }
  return group;
}
