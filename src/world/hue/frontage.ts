import type { AABB } from '../collision';
import displays from './shopDisplays.json';
import type { ShopFront } from '../mapData';
import { NOT_FLOOR, OPEN, SOLIDS, type Open } from './layout';

/**
 * Mặt tiền nhà Huế: chia gian, tra chỗ trống trước mặt, chọn gian làm cửa hàng.
 * Dùng chung cho phần va chạm (mái hiên của cửa hàng, build.ts) và phần hình (decor.ts) để hai bên luôn khớp.
 */
export const FRONT = {
  /** Chiều rộng một gian mặt tiền (m). */
  bay: 4,
  /** Điểm dò cách mặt tường ra ngoài (m). */
  probe: 0.4,
};

/** Cửa hàng: tỉ lệ gian ở phố buôn bán thành cửa hàng, kích cỡ, mái hiên vải (hộp va chạm đúng bằng hình). */
export const SHOP = {
  chance: 0.72,
  minBay: 3.2, maxW: 3.6, sideGap: 0.2,
  /** Tủ bày hàng: cao từ nền, cao bao nhiêu. */
  display: { y: 0.55, h: 1.3 },
  /** Biển quán: cách nền, cao tối đa (rộng = bề ngang cửa hàng, tỉ lệ ảnh 4 : 1). */
  sign: { y: 2.85, maxH: 0.85, topGap: 0.6 },
  /** Mái hiên: tỉ lệ có, nhô ra (m), mặt mái ở độ cao, dày, diềm trước rủ xuống tới. */
  awning: { chance: 0.6, depth: 0.9, y: 2.65, thick: 0.1, valance: 2.4, valanceThick: 0.04 },
  /** Phố hẹp: cần khoảng trống phía trước tối thiểu này (m) mới giăng mái hiên. */
  awningClear: 2.4,
};

/** Phố buôn bán: gian quay ra đây có thể thành cửa hàng / có biển quán. */
export const SHOP_STREETS = new Set(['Phố cổ', 'lối Phố cổ', 'Bến sông', 'Đường hào', 'lối Đường hào', 'Chợ Mái', 'Sân Rồng', 'Ngã ba hầm', 'Đường dài']);

/**
 * Dãy nhà phố Nội Thành (dời từ bản Huế cũ, quay mặt về bắc): ba căn 8 × 4 m dựa lưng tường đá phía nam Đại Nội
 * (z 56…60), cao khác nhau, mái ngói; chừa góc đông nam Đại Nội trống để thông sang hành lang Thềm.
 * Tầng trệt mỗi căn hai gian cửa hàng quay về bắc (quán chọn sẵn: chỉ số ảnh biển / ảnh hàng, mái hiên hoặc không).
 * Thân nhà và mái hiên là vật cản thật (build.ts); hình dựng ở decor.ts buildRowHouses.
 */
export const DAI_NOI_ROW = {
  z0: 56, z1: 60,
  /** [x0, x1, cao] từng căn. */
  houses: [[3, 11, 7.5], [11, 19, 9.5], [19, 27, 8]] as [number, number, number][],
  /** [quán, kiểu bày hàng, mái hiên (null: không)] từng gian, trái sang phải. */
  shops: [[21, 0, 3], [36, 1, null], [12, 1, 2], [31, 2, null], [8, 2, 1], [25, 0, null]] as [number, number, number | null][],
};
export const DAI_NOI_HOUSES: AABB[] = DAI_NOI_ROW.houses.map(([x0, x1, h]) =>
  ({ minX: x0, minY: 0, minZ: DAI_NOI_ROW.z0, maxX: x1, maxY: h, maxZ: DAI_NOI_ROW.z1, kind: 'wall' }));
export const DAI_NOI_SHOPS: ShopFront[] = DAI_NOI_ROW.houses.flatMap(([x0, x1]) => [x0 + (x1 - x0) / 4, x0 + (3 * (x1 - x0)) / 4])
  .map((x, i) => {
    const [shop, goods, awning] = DAI_NOI_ROW.shops[i];
    return { x, z: DAI_NOI_ROW.z0, nx: 0, nz: -1, y: 0, w: SHOP.maxW, shop, goods, awning };
  });

/** Số loại cửa hàng trong ảnh biển hiệu / ảnh hàng hóa (42 quán, mỗi quán 3 kiểu bày hàng). */
export const SHOP_KINDS = 42;

// Gian cố định vẫn qua kiểm tra mặt bằng như cửa hàng chọn tự động.
const LOCAL_SHOPS = [
  { x: -53.5, z: -61.5, shop: 1 }, // Bún bò Huế, Phố cổ
  { x: -21.5, z: -63, shop: 27 },  // Chè Hẻm, Bến sông
  { x: -66, z: 10.5, shop: 5 },    // Đặc sản Huế, Chợ Mái
];

export function hash(a: number, b: number) {
  const s = Math.sin(a * 91.7 + b * 247.3) * 43758.5453;
  return s - Math.floor(s);
}

const inOpen = (o: Open, x: number, z: number) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1;
/** Vùng trống ngoài trời (không trần, không phải khe cửa sổ) chứa điểm. */
export const openAir = (x: number, z: number) => OPEN.find((o) => o.ceil === undefined && !NOT_FLOOR.has(o.name) && inOpen(o, x, z));
export const inBox = (b: AABB, x: number, y: number, z: number) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && y > b.minY && y < b.maxY;
/** Không vướng hộp nào (trừ tường mép bản đồ) tại điểm. */
export const freeAt = (boxes: AABB[], x: number, y: number, z: number) => !boxes.some((b) => b.kind !== 'boundary' && inBox(b, x, y, z));

/** Mặt nền tại (x, z): nóc cao nhất của khối thấp (nền đá, hiên, sàn hầm) chứa điểm; null nếu là dốc. */
export function floorAt(boxes: AABB[], x: number, z: number, below = 2.1): number | null {
  let f = 0;
  for (const b of boxes) {
    if (b.kind === 'boundary' || !(x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) || b.minY > 0.05 || b.maxY > below) continue;
    if (b.ramp) return null;
    f = Math.max(f, b.maxY);
  }
  return f;
}

const STAIRS = SOLIDS.filter((s) => s.stairs);
/** Gần bậc thang (nền dưới bậc không đều). */
export const onStairs = (x: number, z: number) => STAIRS.some((s) => x > s.x0 - 0.3 && x < s.x1 + 0.3 && z > s.z0 - 0.3 && z < s.z1 + 0.3);

/** Một gian mặt tiền: tâm sát tường (x, z), pháp tuyến ra ngoài, rộng, mặt nền, vùng trống trước mặt. */
export interface Bay {
  house: AABB; nx: number; nz: number; x: number; z: number; w: number; floor: number; open: Open;
  /** Toạ độ điểm cách mặt tường d (m), lệch dọc tường k (m) so với tâm gian. */
  at(d: number, k?: number): [number, number];
}

/** Các gian mặt tiền quay ra chỗ trống ngoài trời, nền phẳng, cùng độ cao trên cả bề ngang. */
export function facadeBays(houses: AABB[], boxes: AABB[]): Bay[] {
  const out: Bay[] = [];
  for (const h of houses) {
    const sides = [
      { nx: 1, nz: 0, at: h.maxX, s0: h.minZ, s1: h.maxZ },
      { nx: -1, nz: 0, at: h.minX, s0: h.minZ, s1: h.maxZ },
      { nx: 0, nz: 1, at: h.maxZ, s0: h.minX, s1: h.maxX },
      { nx: 0, nz: -1, at: h.minZ, s0: h.minX, s1: h.maxX },
    ];
    for (const sd of sides) {
      const L = sd.s1 - sd.s0;
      if (L < 1) continue;
      const n = Math.max(1, Math.round(L / FRONT.bay)), bw = L / n;
      const pt = (s: number, d: number): [number, number] => sd.nx ? [sd.at + sd.nx * d, s] : [s, sd.at + sd.nz * d];
      for (let i = 0; i < n; i++) {
        const sc = sd.s0 + (i + 0.5) * bw;
        const outs = [sd.s0 + i * bw + 0.3, sc, sd.s0 + (i + 1) * bw - 0.3].map((s) => pt(s, FRONT.probe));
        const opens = outs.map(([x, z]) => openAir(x, z));
        if (opens.some((o) => !o) || outs.some(([x, z]) => onStairs(x, z))) continue;
        const fl = outs.map(([x, z]) => floorAt(boxes, x, z));
        if (fl.some((f) => f === null || f !== fl[0])) continue;
        const f = fl[0]!;
        if (f < h.minY - 0.01) continue;   // phần nhà nằm trên hầm / trên cổng
        const [x, z] = pt(sc, 0);
        out.push({
          house: h, nx: sd.nx, nz: sd.nz, x, z, w: bw, floor: f, open: opens[1]!,
          at: (d, k = 0) => pt(sc + k, d),
        });
      }
    }
  }
  return out;
}

/** Hộp va chạm mái hiên của cửa hàng: mặt mái và diềm trước (đúng bằng hình vẽ). */
export function awningBoxes(s: ShopFront): AABB[] {
  if (s.awning === null) return [];
  const A = SHOP.awning, hw = s.w / 2, f = s.y;
  const box = (d0: number, d1: number, y0: number, y1: number): AABB => {
    // d: khoảng cách ra khỏi tường; dọc tường ±hw
    const ax = s.nx ? [s.x + s.nx * d0, s.x + s.nx * d1] : [s.x - hw, s.x + hw];
    const az = s.nz ? [s.z + s.nz * d0, s.z + s.nz * d1] : [s.z - hw, s.z + hw];
    return { minX: Math.min(...ax), maxX: Math.max(...ax), minZ: Math.min(...az), maxZ: Math.max(...az), minY: f + y0, maxY: f + y1, kind: 'stall' };
  };
  return [box(0, A.depth, A.y, A.y + A.thick), box(A.depth - A.valanceThick, A.depth, A.valance, A.y)];
}

// Trục cục bộ của mẫu: x dọc mặt tiền, z hướng ra phố.
export const DISPLAY_DEPTH_SCALE = 0.72;
export const DISPLAY_WALL_GAP = 0.08;
export const displayWidthScale = (s: ShopFront) => (s.w - 0.35) / 3.6;
export const displayKind = (s: ShopFront) => displays.kinds[s.shop];

export function displayBoxes(s: ShopFront): AABB[] {
  const sections: Record<string, number[][]> = displays.sections;
  return sections[displayKind(s)].map(([left, bottom, back, right, top, front]) => {
    const point = (k: number, d: number) => [
      s.x + s.nz * k * displayWidthScale(s) + s.nx * d,
      s.z - s.nx * k * displayWidthScale(s) + s.nz * d,
    ];
    const [x0, z0] = point(left, DISPLAY_WALL_GAP + back * DISPLAY_DEPTH_SCALE);
    const [x1, z1] = point(right, DISPLAY_WALL_GAP + front * DISPLAY_DEPTH_SCALE);
    return { minX: Math.min(x0,x1), maxX: Math.max(x0,x1), minZ: Math.min(z0,z1),
      maxZ: Math.max(z0,z1), minY: s.y + bottom, maxY: s.y + top, kind: 'stall' };
  });
}

/** Chọn gian làm cửa hàng (ở phố buôn bán): biển quán, kiểu bày hàng, mái hiên (nếu phố đủ rộng). */
export function planShops(houses: AABB[], boxes: AABB[]): ShopFront[] {
  const shops: ShopFront[] = [], placed: AABB[] = [];
  const clear = (b: Bay, d: number, y: number, k: number) => { const [x, z] = b.at(d, k); return !!openAir(x, z) && freeAt(boxes, x, y, z) && freeAt(placed, x, y, z); };
  const overlaps = (a: AABB) => placed.some((p) => a.minX < p.maxX && a.maxX > p.minX && a.minZ < p.maxZ && a.maxZ > p.minZ && a.minY < p.maxY && a.maxY > p.minY);
  for (const b of facadeBays(houses, boxes)) {
    if (!SHOP_STREETS.has(b.open.name) || b.w < SHOP.minBay) continue;
    // Gian ngay chân Bậc đá trông ra chiếu nghỉ dành cho người qua lại.
    if (b.x === 11 && b.z === 34.5 && b.nz === 1) continue;
    const seed = hash(b.x * 1.3 + 7, b.z * 2.9);
    const local = LOCAL_SHOPS.find((s) => s.x === b.x && s.z === b.z);
    if (!local && seed > SHOP.chance) continue;
    const w = Math.min(SHOP.maxW, b.w - SHOP.sideGap * 2), hw = w / 2 - 0.2, f = b.floor;
    // Mặt tiền cửa hàng trống từ nền tới biển quán
    if (![-hw, 0, hw].every((k) => [f + 0.3, f + 1.5, f + SHOP.sign.y + 0.3].every((y) => clear(b, FRONT.probe, y, k)))) continue;
    if (f + SHOP.sign.y + 0.5 > b.house.maxY - SHOP.sign.topGap) continue;
    const shop = local?.shop ?? Math.floor(hash(seed, 11) * SHOP_KINDS);
    const s: ShopFront = { x: b.x, z: b.z, nx: b.nx, nz: b.nz, y: f, w, shop, goods: Math.floor(hash(seed, 13) * 3), awning: null };
    // Mái hiên: chỉ khi trước mặt trống đủ xa ở độ cao mái (không chạm vật khác, phố không quá hẹp)
    const A = SHOP.awning;
    if (!local && hash(seed, 17) < A.chance
      && [-hw, 0, hw].every((k) => [0.3, A.depth - 0.05, SHOP.awningClear].every((d) => clear(b, d, f + A.y + A.thick / 2, k) && clear(b, d, f + A.valance + 0.05, k)))) {
      s.awning = Math.floor(hash(seed, 19) * 4);
      const ab = awningBoxes(s);
      if (ab.some(overlaps)) s.awning = null; else placed.push(...ab);
    }
    shops.push(s);
  }
  return shops;
}
