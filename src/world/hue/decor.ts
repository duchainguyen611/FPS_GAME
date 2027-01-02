import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AABB } from '../collision';
import type { MapData, ShopFront } from '../mapData';
import { paintAtlas } from '../hue';
import { fixZFighting } from '../zFight';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DISPLAY_DEPTH_SCALE, DISPLAY_WALL_GAP, displayKind, displayWidthScale, SHOP, SHOP_STREETS } from './frontage';
import { hueHouses } from './build';
import { cleanMonumentWall, NOT_FLOOR, OPEN, SOLIDS, type Open } from './layout';

/**
 * Trang trí map Huế (bước 3): mặt tiền nhà (cửa, cửa sổ, chân tường, gờ mái, biển quán), mái ngói, đèn trong hầm,
 * (lá sen, đèn lồng chợ nay nằm trong hình di tích map_hue.glb).
 *
 * Không thêm hộp va chạm nào và không làm hình to hơn hộp va chạm ở tầm chơi:
 * - mặt tiền là tấm phẳng dán sát tường (cách 2 cm), chỉ đặt ở mặt nhà quay ra chỗ trống;
 * - mái ngói nằm trên nóc nhà (≥ 6,5 m, không ai đứng / bắn tới được), không chìa ra ngoài tường;
 * - đèn hầm dán sát trần; đèn lồng chợ treo cao 5,4–6,6 m dưới mái 7 m; lá sen phẳng trên mặt nước.
 */
export const DECOR = {
  /** Khoảng cách tấm mặt tiền / vệt sáng tới mặt tường (m). */
  offset: 0.02,
  /** Chiều rộng một gian mặt tiền (m); gian hẹp hơn `minBay` thì để trơn. */
  bay: 4, minBay: 1.8,
  door: { w: 1.5, h: 2.5 },
  window: { w: 1.1, h: 1.4, sill: 1.0 },
  /** Tầng trên: cửa sổ đầu tiên cách nền, mỗi tầng cao thêm. */
  upper: { first: 3.8, step: 3.2, topGap: 0.5 },
  sign: { w: 2.6, h: 0.65, gap: 0.25 },
  plinth: 0.45, cornice: 0.35,
  /** Chân tường ốp trong hầm (m). */
  wainscot: 1.0,
  /** Tỉ lệ gian có cửa ra vào / có biển quán (phố buôn bán). */
  doorChance: 0.45, signChance: 0.65,
  /** Mái ngói: độ dốc (chiều cao / nửa bề ngang), cao tối đa. */
  roof: { pitch: 0.55, maxRise: 2.4 },
  /** Đèn trần hầm: cách nhau (m), bán kính vệt sáng trên sàn / tường. */
  lamp: { every: 5, floorR: 2.6, wallR: 2.2 },
  /** Đèn lồng dưới mái chợ: độ cao đáy đèn, vệt sáng dưới sàn. */
  lantern: { y: 5.4, glowR: 3.2 },
  /** Giấy dán cạnh cửa sổ, biển tên đường: tỉ lệ gian có. */
  posterChance: 0.14, streetChance: 0.07,
};

/** Phố buôn bán: mặt tiền quay ra đây thì có biển quán. */
const SIGNS: [string, string, string][] = [
  ['BÚN BÒ', 'Gia truyền', '#8c1f1a'], ['CƠM HẾN', 'Hến xúc bánh tráng', '#1f4f7a'], ['CHÈ NGỌT', 'Chè hạt sen', '#6a2a6a'],
  ['BÁNH BÈO - NẬM - LỌC', 'Đặc sản cố đô', '#8c1f1a'], ['KẸO MÈ - MỨT GỪNG', 'Quà cố đô', '#7a4a12'],
  ['NÓN LÁ - LỤA TÍM', 'Áo dài tím', '#4a2a6a'], ['TRÀ SEN', 'Trà thảo mộc', '#2a5a2a'], ['NEM LỤI', 'Bánh tráng - Rau sống', '#8c1f1a'],
];

function hash(a: number, b: number) {
  const s = Math.sin(a * 91.7 + b * 247.3) * 43758.5453;
  return s - Math.floor(s);
}

// ───────────────────────── Ảnh mặt tiền (một ảnh chung) ─────────────────────────
// 1024 × 1024: nửa trên 4 × 2 ô 256 (cửa, cửa sổ, ô trắng cho dải màu), nửa dưới 2 × 4 biển 512 × 128.
const CELL = { door: [0, 1, 2], window: [3, 4, 5, 6], white: 7 };

function paintFacadeAtlas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d')!;
  const cell = (i: number) => [(i % 4) * 256, Math.floor(i / 4) * 256] as const;
  // Cửa gỗ hai cánh (sơn son / xanh rêu / gỗ mộc), khung, ô kính trên, tay nắm
  const door = (i: number, body: string, panel: string, frame: string) => {
    const [x, y] = cell(i);
    g.fillStyle = frame; g.fillRect(x, y, 256, 256);
    g.fillStyle = body; g.fillRect(x + 14, y + 12, 228, 244);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 126, y + 12, 4, 244);
    for (const sx of [x + 28, x + 142]) {
      g.fillStyle = 'rgba(40,40,50,0.85)'; g.fillRect(sx, y + 26, 86, 50);           // ô kính trên
      g.strokeStyle = panel; g.lineWidth = 4; g.strokeRect(sx, y + 26, 86, 50);
      g.beginPath(); g.moveTo(sx + 43, y + 26); g.lineTo(sx + 43, y + 76); g.stroke();
      g.fillStyle = panel; g.fillRect(sx, y + 92, 86, 70); g.fillRect(sx, y + 176, 86, 66);   // ô pa-nô
      g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 3; g.strokeRect(sx + 6, y + 98, 74, 58); g.strokeRect(sx + 6, y + 182, 74, 54);
    }
    g.fillStyle = '#d8b040'; g.fillRect(x + 114, y + 150, 6, 18); g.fillRect(x + 136, y + 150, 6, 18);
  };
  door(0, '#7a241c', '#8e2e24', '#3a2a1e');
  door(1, '#3f5a48', '#4a6a54', '#3a2a1e');
  door(2, '#6a4a2c', '#7a5634', '#2e2218');
  // Cửa sổ chớp (lá sách) hai cánh mở hé, khung vữa
  const shutter = (i: number, col: string, dark: string) => {
    const [x, y] = cell(i);
    g.fillStyle = '#e8dcc0'; g.fillRect(x, y, 256, 256);                                  // khung vữa
    g.fillStyle = '#1e1a18'; g.fillRect(x + 30, y + 24, 196, 208);                        // lòng cửa tối
    for (const sx of [x + 30, x + 128]) {
      g.fillStyle = col; g.fillRect(sx, y + 24, 98, 208);
      g.fillStyle = dark;
      for (let k = 0; k < 13; k++) g.fillRect(sx + 8, y + 36 + k * 15, 82, 5);           // lá sách
      g.strokeStyle = dark; g.lineWidth = 6; g.strokeRect(sx + 3, y + 27, 92, 202);
    }
    g.fillStyle = '#cbbd9e'; g.fillRect(x + 18, y + 232, 220, 16);                        // bậu cửa
  };
  shutter(3, '#3f7a6a', '#2c5a4c');
  shutter(4, '#4a6a9a', '#34507a');
  shutter(5, '#7a5a34', '#5a4024');
  // Cửa sổ song gỗ, rèm sáng bên trong
  {
    const [x, y] = cell(6);
    g.fillStyle = '#e4d6b4'; g.fillRect(x, y, 256, 256);
    g.fillStyle = '#c8a46a'; g.fillRect(x + 30, y + 24, 196, 208);
    g.fillStyle = 'rgba(255,240,200,0.35)'; g.fillRect(x + 30, y + 24, 196, 90);
    g.fillStyle = '#4a3220';
    for (let k = 0; k < 7; k++) g.fillRect(x + 36 + k * 30, y + 24, 9, 208);
    g.strokeStyle = '#4a3220'; g.lineWidth = 10; g.strokeRect(x + 30, y + 24, 196, 208);
    g.fillStyle = '#cbbd9e'; g.fillRect(x + 18, y + 232, 220, 16);
  }
  { const [x, y] = cell(CELL.white); g.fillStyle = '#ffffff'; g.fillRect(x, y, 256, 256); }
  // Biển quán: nền màu, viền vàng, chữ lớn + dòng nhỏ
  SIGNS.forEach(([big, small, bg], i) => {
    const x = (i % 2) * 512, y = 512 + Math.floor(i / 2) * 128;
    g.fillStyle = '#d8b450'; g.fillRect(x, y, 512, 128);
    g.fillStyle = bg; g.fillRect(x + 7, y + 7, 498, 114);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${big.length > 14 ? 46 : 56}px 'Segoe UI', Arial, sans-serif`;
    g.fillStyle = '#f6e3a8'; g.fillText(big, x + 256, y + 50, 480);
    g.font = "24px 'Segoe UI', Arial, sans-serif";
    g.fillStyle = '#f0e6d2'; g.fillText(small, x + 256, y + 102, 480);
  });
  return c;
}

/** Ô ảnh → [u0, v0, u1, v1] (ảnh canvas lật dọc khi lên card: v = 1 − y). */
function cellUV(i: number): [number, number, number, number] {
  const x = (i % 4) * 256, y = Math.floor(i / 4) * 256;
  const p = 2;   // chừa mép để mipmap không lem sang ô bên
  return [(x + p) / 1024, 1 - (y + 256 - p) / 1024, (x + 256 - p) / 1024, 1 - (y + p) / 1024];
}
function signUV(i: number): [number, number, number, number] {
  const x = (i % 2) * 512, y = 512 + Math.floor(i / 2) * 128;
  return [(x + 2) / 1024, 1 - (y + 126) / 1024, (x + 510) / 1024, 1 - (y + 2) / 1024];
}

// ───────────────────────── Dựng tấm phẳng ─────────────────────────

class Quads {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = [];
  /** Tấm chữ nhật: tâm đáy (cx, y0, cz), hướng phải r, pháp tuyến n, rộng w, cao h. */
  wall(cx: number, cz: number, y0: number, h: number, w: number, nx: number, nz: number, uv: [number, number, number, number], color = 0xffffff) {
    const rx = nz, rz = -nx, hw = w / 2;
    const P = [
      [cx - rx * hw, y0, cz - rz * hw], [cx + rx * hw, y0, cz + rz * hw],
      [cx + rx * hw, y0 + h, cz + rz * hw], [cx - rx * hw, y0 + h, cz - rz * hw],
    ];
    const U = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    this.push(P, U, [nx, 0, nz], color);
  }
  /** Tấm nằm ngang (sàn: hướng lên; trần: hướng xuống), tâm (cx, y, cz), cạnh s. */
  flat(cx: number, y: number, cz: number, sx: number, sz: number, up: boolean, uv: [number, number, number, number], color = 0xffffff) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const P = up ? [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]] : [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
    const U = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    this.push(P, U, [0, up ? 1 : -1, 0], color);
  }
  /** Tấm bốn góc bất kỳ (theo thứ tự ngược kim đồng hồ nhìn từ phía pháp tuyến n). */
  push(P: number[][], U: number[][], n: number[], color: number) {
    const c = new THREE.Color(color);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...P[i]); this.nor.push(...n); this.uv.push(...U[i]); this.col.push(c.r, c.g, c.b);
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
  get empty() { return this.pos.length === 0; }
}

// ───────────────────────── Tra cứu chỗ trống ─────────────────────────

const inOpen = (o: Open, x: number, z: number) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1;
/** Vùng trống ngoài trời (không trần, không phải khe cửa sổ) chứa điểm. */
const openAir = (x: number, z: number) => OPEN.find((o) => o.ceil === undefined && !NOT_FLOOR.has(o.name) && inOpen(o, x, z));
const inBox = (b: AABB, x: number, y: number, z: number) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && y > b.minY && y < b.maxY;

/** Mặt nền tại (x, z): nóc cao nhất của khối thấp (nền đá, hiên, sàn hầm) chứa điểm; null nếu là dốc / bậc thang. */
function floorAt(boxes: AABB[], x: number, z: number, below = 2.1): number | null {
  let f = 0;
  for (const b of boxes) {
    if (b.kind === 'boundary' || !(x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) || b.minY > 0.05 || b.maxY > below) continue;
    if (b.ramp) return null;
    f = Math.max(f, b.maxY);
  }
  return f;
}

// ───────────────────────── Dựng ─────────────────────────

/**
 * Đồ gắn sát tường thắng mặt tường ngay sau nó. Chỉ đẩy một khoảng cố định (`Units`), không đẩy theo độ nghiêng (`Factor`): đẩy theo độ nghiêng thì mặt khuất
 * của khung cửa, gầm mái hiên lòi ra trước mép tới 3 điểm ảnh và nháy khi nhích chuột (2027-01-02).
 */
const NUDGE = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8 };

/** Trang trí Huế: trả về nhóm hình (không va chạm). */
export function buildHueDecor(map: MapData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hue-decor';
  const houses = hueHouses();
  const boxes = map.boxes;
  // Bậc thang tách thành nhiều hộp nhỏ: nền dưới bậc không đều → không đặt mặt tiền
  const stairs = SOLIDS.filter((s) => s.stairs);
  const onStairs = (x: number, z: number) => stairs.some((s) => x > s.x0 - 0.3 && x < s.x1 + 0.3 && z > s.z0 - 0.3 && z < s.z1 + 0.3);
  const free = (x: number, y: number, z: number) => !boxes.some((b) => b.kind !== 'boundary' && inBox(b, x, y, z));

  const face = new Quads();
  const key = (x: number, z: number) => `${x.toFixed(2)},${z.toFixed(2)}`;
  const shopKeys = new Set((map.shops ?? []).map((sh) => key(sh.x, sh.z)));
  /** Tấm nhỏ dùng ảnh biển hiệu cũ (số nhà, giấy cho thuê, biển tên đường). */
  const small: SmallSign[] = [];
  const OUT = 0.4;   // điểm dò: cách mặt tường ra ngoài
  for (const h of houses) {
    const sides = [
      { nx: 1, nz: 0, at: h.maxX, s0: h.minZ, s1: h.maxZ },
      { nx: -1, nz: 0, at: h.minX, s0: h.minZ, s1: h.maxZ },
      { nx: 0, nz: 1, at: h.maxZ, s0: h.minX, s1: h.maxX },
      { nx: 0, nz: -1, at: h.minZ, s0: h.minX, s1: h.maxX },
    ];
    for (const sd of sides) {
      const L = sd.s1 - sd.s0;
      if (L < DECOR.minBay) continue;
      const n = Math.max(1, Math.round(L / DECOR.bay)), bw = L / n;
      // Toạ độ thế giới của điểm cách mặt tường d, vị trí s dọc tường
      const pt = (s: number, d: number): [number, number] => sd.nx ? [sd.at + sd.nx * d, s] : [s, sd.at + sd.nz * d];
      for (let i = 0; i < n; i++) {
        const sc = sd.s0 + (i + 0.5) * bw;
        const ends = [sd.s0 + i * bw + 0.3, sc, sd.s0 + (i + 1) * bw - 0.3];
        const outs = ends.map((s) => pt(s, OUT));
        // Gian phải quay ra chỗ trống ngoài trời trên cả bề ngang, nền phẳng và cùng độ cao
        const opens = outs.map(([x, z]) => openAir(x, z));
        if (opens.some((o) => !o) || outs.some(([x, z]) => onStairs(x, z))) continue;
        const fl = outs.map(([x, z]) => floorAt(boxes, x, z));
        if (fl.some((f) => f === null || f !== fl[0])) continue;
        const f = fl[0]!;
        if (f < h.minY - 0.01) continue;   // phần nhà nằm trên hầm / trên cổng: không có mặt đất trước mặt
        const clear = (y: number) => outs.every(([x, z]) => free(x, y, z));
        const [qx, qz] = pt(sc, DECOR.offset);
        const seed = hash(qx * 3.1, qz * 1.7);
        const [bx, bz] = pt(sc, 0);
        const isShop = shopKeys.has(key(bx, bz));
        const wall = (y0: number, hgt: number, w: number, uv: [number, number, number, number], col?: number) =>
          face.wall(qx, qz, y0, hgt, w, sd.nx, sd.nz, uv, col);
        // Tấm nhỏ trên tường (số nhà, giấy dán, biển tên đường): lệch k dọc tường, đáy ở f + y
        const at = (k: number, y: number) => { const [x, z] = pt(sc + k, DECOR.offset * 2); return { x, z, y: f + y, nx: sd.nx, nz: sd.nz }; };
        const upper = () => {
          const W = DECOR.window;
          for (let y = f + DECOR.upper.first; y + W.h <= h.maxY - DECOR.upper.topGap; y += DECOR.upper.step) {
            if (!clear(y + W.h / 2) || hash(seed, y) < 0.12) continue;
            wall(y, W.h, W.w, cellUV(CELL.window[Math.floor(hash(seed, y + 1) * CELL.window.length)]));
          }
        };
        // Chân tường tối và gờ dưới mái (cả gian)
        // Gian có cửa: chân tường chừa chỗ cho cửa. Để chồng lên nhau trên cùng một mặt phẳng thì chân cửa nhấp nháy (người dùng 2027-01-02)
        const door = bw >= DECOR.minBay && !isShop && seed < DECOR.doorChance && clear(f + 1) && clear(f + DECOR.door.h - 0.1);
        if (clear(f + 0.2)) {
          const side = (bw - DECOR.door.w) / 2;
          if (!door) wall(f, DECOR.plinth, bw, cellUV(CELL.white), 0x6a5a48);
          else if (side > 0.02) for (const k of [-1, 1]) {
            const [x, z] = pt(sc + k * (bw - side) / 2, DECOR.offset);
            face.wall(x, z, f, DECOR.plinth, side, sd.nx, sd.nz, cellUV(CELL.white), 0x6a5a48);
          }
        }
        if (h.maxY - 0.2 > f + 3 && clear(h.maxY - 0.2)) wall(h.maxY - DECOR.cornice, DECOR.cornice, bw, cellUV(CELL.white), 0xf0e4c4);
        if (bw < DECOR.minBay) continue;
        // Gian cửa hàng: tầng trệt do buildShops vẽ (tủ hàng, biển quán, mái hiên); ở đây chỉ còn tầng trên
        const D = DECOR.door, W = DECOR.window;
        if (isShop) { upper(); continue; }
        // Tầng trệt: cửa ra vào (có thể kèm biển quán, số nhà) hoặc cửa sổ (có thể kèm giấy dán)
        if (door) {
          wall(f, D.h, D.w, cellUV(CELL.door[Math.floor(hash(seed, 2) * CELL.door.length)]));
          if (clear(f + 2)) small.push({ ...at(D.w / 2 + 0.3, 2.0), w: 0.34, h: 0.16, uv: numberUV(Math.floor(hash(seed, 23) * 16)) });
          const S = DECOR.sign, sy = f + D.h + S.gap;
          if (SHOP_STREETS.has(opens[1]!.name) && hash(seed, 5) < DECOR.signChance && bw >= S.w + 0.4 && clear(sy + S.h / 2) && sy + S.h < h.maxY - 0.8)
            face.wall(...pt(sc, DECOR.offset * 2), sy, S.h, S.w, sd.nx, sd.nz, signUV(Math.floor(hash(seed, 7) * SIGNS.length)));
        } else if (clear(f + W.sill + W.h / 2)) {
          wall(f + W.sill, W.h, W.w, cellUV(CELL.window[Math.floor(hash(seed, 3) * CELL.window.length)]));
          if (bw >= 3.2 && hash(seed, 29) < DECOR.posterChance && clear(f + 1.5)) {
            const poster = at(W.w / 2 + 0.55, 1.35);
            if (!cleanMonumentWall(poster.x, poster.z)) small.push({ ...poster, w: 0.62, h: 0.3, uv: posterUV(Math.floor(hash(seed, 31) * 4)) });
          }
        }
        // Biển tên đường (xanh) trên tường, ít gian có; cao hơn biển quán (đỉnh 3,4 m) để không chồng
        if (hash(seed, 37) < DECOR.streetChance && f + 3.85 < h.maxY - 0.6 && clear(f + 3.7)) small.push({ ...at(-bw / 2 + 0.9, 3.55), w: 1.1, h: 0.28, uv: streetUV(Math.floor(hash(seed, 41) * 8)) });
        upper();
      }
    }
  }
  // Hầm, cổng có trần: chân tường ốp gạch dọc hai vách dài (từng đoạn 2 m theo mặt sàn, bỏ qua đoạn dốc / bậc)
  for (const o of OPEN) {
    if (o.ceil === undefined) continue;
    const w = o.x1 - o.x0, d = o.z1 - o.z0, alongX = w >= d, len = Math.max(w, d);
    if (Math.min(w, d) < 1.5) continue;
    const n = Math.max(1, Math.round(len / 2)), seg = len / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * seg;
      const x = alongX ? o.x0 + t : (o.x0 + o.x1) / 2, z = alongX ? (o.z0 + o.z1) / 2 : o.z0 + t;
      if (onStairs(x, z)) continue;
      const f = floorAt(boxes, x, z, o.ceil - 1);
      if (f === null) continue;
      const off = DECOR.offset, y = f + 0.5;
      // Chỉ ốp nơi có vách thật sau lưng (cả đoạn), không ốp ngang cửa thông ra ngoài
      const wallAt = (px: number, pz: number) => !free(px, y, pz);
      const half = seg / 2 - 0.2;
      const sides = alongX
        ? [{ px: x, pz: o.z0 - 0.1, qx: x, qz: o.z0 + off, nx: 0, nz: 1 }, { px: x, pz: o.z1 + 0.1, qx: x, qz: o.z1 - off, nx: 0, nz: -1 }]
        : [{ px: o.x0 - 0.1, pz: z, qx: o.x0 + off, qz: z, nx: 1, nz: 0 }, { px: o.x1 + 0.1, pz: z, qx: o.x1 - off, qz: z, nx: -1, nz: 0 }];
      for (const sd of sides) {
        const ok = alongX ? [-half, 0, half].every((k) => wallAt(sd.px + k, sd.pz)) : [-half, 0, half].every((k) => wallAt(sd.px, sd.pz + k));
        if (ok) face.wall(sd.qx, sd.qz, f, DECOR.wainscot, seg, sd.nx, sd.nz, cellUV(CELL.white), 0x7a5a44);
      }
    }
  }
  if (!face.empty) {
    const tex = new THREE.CanvasTexture(paintFacadeAtlas());
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const mat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, ...NUDGE });
    mat.name = 'hue-facade';
    const m = new THREE.Mesh(face.geometry(), mat);
    m.receiveShadow = true;
    group.add(m);
  }

  // Mái cao (chợ, điện: ≥ 6 m, không ai đứng tới) cũng lợp ngói; mái hiên thấp giữ phẳng như hộp va chạm
  const highRoofs: AABB[] = SOLIDS.filter((s) => s.mat === 'roof' && s.y0 >= 6)
    .map((s) => ({ minX: s.x0, minY: s.y0, minZ: s.z0, maxX: s.x1, maxY: s.y1, maxZ: s.z1, kind: s.kind }));
  group.add(buildRoofs([...houses, ...highRoofs], boxes));
  group.add(buildShops(map.shops ?? [], small, boxes));
  group.add(buildLights(boxes));
  return group;
}

/** Tường vữa vàng kiểu Huế (cùng bảng màu nhà trong build.ts). */
const ROW_WALLS = [0xe0c27a, 0xd8b66c, 0xe6d3a2, 0xcfae78, 0xd9c9a6];

/**
 * Dãy nhà phố dựng thêm (Đại Nội): thân nhà vữa vàng, chân tường, gờ dưới mái, cửa sổ tầng trên ở mặt quay ra
 * cửa hàng, mái ngói. Trả về [nhà, cửa hàng] riêng để chỉnh màu nhà theo map (gradeHue) mà không đụng ảnh biển quán
 * (tải không đồng bộ).
 */
export function buildRowHouses(houses: AABB[], shops: ShopFront[]): [THREE.Group, THREE.Group] {
  const group = new THREE.Group();
  group.name = 'hue-row-houses';
  const body: THREE.BufferGeometry[] = [];
  const face = new Quads();
  for (const h of houses) {
    const w = h.maxX - h.minX, d = h.maxZ - h.minZ, ht = h.maxY - h.minY;
    const g = new THREE.BoxGeometry(w, ht, d).toNonIndexed();
    g.translate((h.minX + h.maxX) / 2, (h.minY + h.maxY) / 2, (h.minZ + h.maxZ) / 2);
    const c = new THREE.Color(ROW_WALLS[Math.floor(hash(h.minX + 3, h.minZ) * ROW_WALLS.length)]);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
    g.deleteAttribute('uv');
    body.push(g);
    // Mặt tiền: các mặt có cửa hàng
    for (const s of shops.filter((sh) => sh.x > h.minX && sh.x < h.maxX && Math.abs(sh.z - (sh.nz > 0 ? h.maxZ : h.minZ)) < 0.01)) {
      const qx = s.x + s.nx * DECOR.offset, qz = s.z + s.nz * DECOR.offset, bw = w / 2;
      const seed = hash(s.x * 3.1, s.z * 1.7);
      // Gờ dưới mái, cửa sổ tầng trên (cửa hàng ở tầng trệt do buildShops vẽ)
      face.wall(qx, qz, h.maxY - DECOR.cornice, DECOR.cornice, bw, s.nx, s.nz, cellUV(CELL.white), 0xf0e4c4);
      const W = DECOR.window;
      for (let y = DECOR.upper.first; y + W.h <= h.maxY - DECOR.upper.topGap; y += DECOR.upper.step)
        face.wall(qx, qz, y, W.h, W.w, s.nx, s.nz, cellUV(CELL.window[Math.floor(hash(seed, y + 1) * CELL.window.length)]));
    }
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.name = 'hue-row-wall';
  const m = new THREE.Mesh(mergeGeometries(body)!, mat);
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  if (!face.empty) {
    const tex = new THREE.CanvasTexture(paintFacadeAtlas());
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const fm = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, ...NUDGE });
    fm.name = 'hue-facade';
    const f = new THREE.Mesh(face.geometry(), fm);
    f.receiveShadow = true;
    group.add(f);
  }
  group.add(buildRoofs(houses, houses));
  return [group, buildShops(shops)];
}

/** Mái ngói bốn mái trên nóc mỗi khối nhà (không chìa ra ngoài tường). */
function buildRoofs(houses: AABB[], boxes: AABB[]): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], col: number[] = [];
  const ROOF_COLORS = [0x9a4a32, 0x86402c, 0x7a4a3a, 0x8e5236];
  for (const h of houses) {
    const w = h.maxX - h.minX, d = h.maxZ - h.minZ;
    if (w < 0.8 || d < 0.8) continue;
    // Nóc bị khối khác đè lên (mái chợ, tường thành) thì thôi
    const cxm = (h.minX + h.maxX) / 2, czm = (h.minZ + h.maxZ) / 2;
    if (boxes.some((b) => b !== h && b.kind !== 'boundary' && inBox(b, cxm, h.maxY + 0.05, czm))) continue;
    const y = h.maxY, short = Math.min(w, d), rise = Math.min(DECOR.roof.maxRise, (short / 2) * DECOR.roof.pitch);
    const c = new THREE.Color(ROOF_COLORS[Math.floor(hash(h.minX, h.minZ + 9) * ROOF_COLORS.length)]);
    const A = [h.minX, y, h.minZ], B = [h.maxX, y, h.minZ], C = [h.maxX, y, h.maxZ], D = [h.minX, y, h.maxZ];
    let R1: number[], R2: number[];
    if (w >= d) { R1 = [h.minX + d / 2, y + rise, czm]; R2 = [h.maxX - d / 2, y + rise, czm]; }
    else { R1 = [cxm, y + rise, h.minZ + w / 2]; R2 = [cxm, y + rise, h.maxZ - w / 2]; }
    const tris: number[][][] = w >= d
      ? [[A, R1, B], [B, R1, R2], [C, R2, D], [D, R2, R1], [D, R1, A], [B, R2, C]]
      : [[A, R1, B], [D, R2, C], [B, R1, R2], [B, R2, C], [D, R1, A], [D, R2, R1]];
    for (const t of tris) {
      // Quay mặt lên trên (pháp tuyến y > 0)
      const [p, q, r] = t;
      const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
      const ny = uz * vx - ux * vz;
      const tri = ny >= 0 ? [p, q, r] : [p, r, q];
      // Ảnh ngói: u dọc mái hiên, v theo độ cao (hàng ngói chạy ngang)
      const nxv = uy * vz - uz * vy, nzv = ux * vy - uy * vx;
      const alongX = Math.abs(nzv) >= Math.abs(nxv);
      for (const v of tri) {
        pos.push(v[0], v[1], v[2]);
        uv.push((alongX ? v[0] : v[2]) * 0.9, (v[1] - y) * 2.2);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const tex = new THREE.CanvasTexture(paintTiles());
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true });
  mat.name = 'hue-roof';
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Ngói âm dương: rãnh dọc theo chiều dốc, hàng ngói chồng ngang (ảnh xám để tô theo màu mái). */
function paintTiles(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 32) {
    const gr = g.createLinearGradient(x, 0, x + 32, 0);
    gr.addColorStop(0, '#8a8a8a'); gr.addColorStop(0.5, '#f4f4f4'); gr.addColorStop(1, '#8a8a8a');
    g.fillStyle = gr; g.fillRect(x, 0, 32, 128);
  }
  for (let y = 0; y < 128; y += 32) { g.fillStyle = 'rgba(40,30,25,0.45)'; g.fillRect(0, y, 128, 4); }
  return c;
}

/** Đèn trần trong hầm / cổng có trần, đèn lồng dưới mái chợ, vệt sáng dưới đèn (vẽ cộng sáng, không tính ánh sáng). */
function buildLights(boxes: AABB[]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'hue-lights';
  const glow = new Quads(), lamps: THREE.BufferGeometry[] = [];
  const FULL: [number, number, number, number] = [0, 0, 1, 1];
  const tint = (geo: THREE.BufferGeometry, color: number) => {
    const n = geo.toNonIndexed(), c = new THREE.Color(color), a = new Float32Array(n.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
    n.setAttribute('color', new THREE.BufferAttribute(a, 3));
    n.deleteAttribute('uv');
    return n;
  };
  // Hầm, cổng có trần: đèn dọc theo trục dài, vệt sáng trên sàn, hai vách và trần
  for (const o of OPEN) {
    if (o.ceil === undefined) continue;
    const w = o.x1 - o.x0, d = o.z1 - o.z0, alongX = w >= d, len = Math.max(w, d);
    if (Math.min(w, d) < 1.5) continue;   // khe cửa hẹp: không đèn
    const n = Math.max(1, Math.round(len / DECOR.lamp.every));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = alongX ? o.x0 + w * t : (o.x0 + o.x1) / 2, z = alongX ? (o.z0 + o.z1) / 2 : o.z0 + d * t;
      const f = floorAt(boxes, x, z, o.ceil - 1) ?? 0;
      const lamp = new THREE.BoxGeometry(alongX ? 0.6 : 0.28, 0.06, alongX ? 0.28 : 0.6);
      lamp.translate(x, o.ceil - 0.03, z);
      lamps.push(tint(lamp, 0xfff0c8));
      const R = DECOR.lamp.floorR;
      glow.flat(x, f + 0.03, z, alongX ? R * 2 : Math.min(R * 2, w), alongX ? Math.min(R * 2, d) : R * 2, true, FULL, 0x5a4228);
      glow.flat(x, o.ceil - 0.02, z, alongX ? 2.4 : Math.min(2.4, w), alongX ? Math.min(2.4, d) : 2.4, false, FULL, 0x4a3820);
      const WR = DECOR.lamp.wallR, hgt = o.ceil - f, off = DECOR.offset + 0.01;
      // Vệt sáng trên vách: chỉ khi có vách thật sau cả vệt (không hắt lên khoảng trống ở cửa thông)
      const solidAt = (px: number, pz: number) => boxes.some((b) => b.kind !== 'boundary' && inBox(b, px, f + 1, pz));
      const sides = alongX
        ? [{ z: o.z0, nz: 1 }, { z: o.z1, nz: -1 }].filter((sd) => [-WR + 0.2, 0, WR - 0.2].every((k) => solidAt(x + k, sd.z - sd.nz * 0.1)))
            .map((sd) => () => glow.wall(x, sd.z + sd.nz * off, f, hgt, WR * 2, 0, sd.nz, FULL, 0x3a2c1a))
        : [{ x: o.x0, nx: 1 }, { x: o.x1, nx: -1 }].filter((sd) => [-WR + 0.2, 0, WR - 0.2].every((k) => solidAt(sd.x - sd.nx * 0.1, z + k)))
            .map((sd) => () => glow.wall(sd.x + sd.nx * off, z, f, hgt, WR * 2, sd.nx, 0, FULL, 0x3a2c1a));
      for (const add of sides) add();
    }
  }
  // Chợ Mái: đèn lồng đỏ giữa các hàng cột, treo bằng dây từ mái
  const market = OPEN.find((o) => o.name === 'Chợ Mái');
  const roof = SOLIDS.find((s) => s.mat === 'roof' && s.kind === 'wall' && market && s.x0 >= market.x0 && s.x1 <= market.x1);
  if (market && roof) {
    const ly = DECOR.lantern.y;
    for (let x = roof.x0 + 4; x < roof.x1 - 1; x += 8) for (let z = roof.z0 + 4; z < roof.z1 - 1; z += 8) {
      const body = new THREE.SphereGeometry(0.3, 10, 8); body.scale(1, 1.3, 1); body.translate(x, ly + 0.45, z);
      lamps.push(tint(body, 0xd8301e));
      for (const [yy, r0, r1] of [[ly + 0.86, 0.12, 0.16], [ly + 0.04, 0.16, 0.12]] as const) {
        const cap = new THREE.CylinderGeometry(r0, r1, 0.08, 8); cap.translate(x, yy, z);
        lamps.push(tint(cap, 0x3a2414));
      }
      const cord = new THREE.CylinderGeometry(0.012, 0.012, roof.y0 - (ly + 0.9), 4); cord.translate(x, (roof.y0 + ly + 0.9) / 2, z);
      lamps.push(tint(cord, 0x1a1410));
      const R = DECOR.lantern.glowR;
      glow.flat(x, 0.03, z, R * 2, R * 2, true, FULL, 0x4a2a18);
    }
  }
  if (lamps.length) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xff9a50, emissiveIntensity: 0.55 });
    mat.name = 'hue-lamp';
    g.add(new THREE.Mesh(mergeGeometries(lamps)!, mat));
  }
  if (!glow.empty) {
    // Vệt sáng: ảnh tròn mờ dần, cộng vào màu bên dưới (không ghi độ sâu, không nhận bóng)
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const cg = c.getContext('2d')!;
    const gr = cg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    cg.fillStyle = gr; cg.fillRect(0, 0, 64, 64);
    const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mat.name = 'hue-glow';
    const m = new THREE.Mesh(glow.geometry(), mat);
    m.renderOrder = 1;
    g.add(m);
  }
  return g;
}

// ───────────────────────── Cửa hàng (ảnh biển hiệu + ảnh hàng hóa của map Huế cũ) ─────────────────────────

/** Tấm nhỏ dán tường dùng ảnh biển hiệu: số nhà, giấy cho thuê, biển tên đường. */
interface SmallSign { x: number; z: number; y: number; nx: number; nz: number; w: number; h: number; uv: UV }
type UV = [number, number, number, number];

const SIGN_PX = 2048;
/** Ô trên ảnh biển hiệu (toạ độ ảnh, chưa lật) → UV, chừa mép p px. */
const atlasUV = (x: number, y: number, w: number, h: number, size = SIGN_PX, p = 3): UV =>
  [(x + p) / size, 1 - (y + h - p) / size, (x + w - p) / size, 1 - (y + p) / size];
/** Biển quán i (4 cột × 11 hàng ô 512 × 128). */
const shopSignUV = (i: number) => atlasUV((i % 4) * 512, Math.floor(i / 4) * 128, 512, 128);
/** Số nhà i (8 × 2 ô 128 × 64). */
const numberUV = (i: number) => atlasUV(1028 + (i % 8) * 128, 1860 + Math.floor(i / 8) * 64, 120, 62);
/** Giấy dán i (cho thuê nhà, bán nhà, cho thuê phòng, cần sang quán). */
const posterUV = (i: number) => atlasUV(4 + i * 256, 1860, 248, 120);
/** Biển tên đường i (đã vẽ lại tên kiểu Huế). */
const streetUV = (i: number) => atlasUV(6 + i * 256, 1670, 244, 52);
/** Ô trắng tự vẽ thêm vào chỗ trống của ảnh (để tô màu đặc). */
const WHITE = { x: 1900, y: 1996, w: 120, h: 40 };
const whiteUV = atlasUV(WHITE.x, WHITE.y, WHITE.w, WHITE.h, SIGN_PX, 8);
/** Màu cửa hàng: khung gỗ, lòng quán (quét vôi vàng, trước là nâu đen nên nhìn thành mảng đen bên đường), quầy; mái hiên sọc (2 màu) theo kiểu. */
const SHOP_COLORS = {
  frame: 0x5c4430, inside: 0xb39a6e, counter: 0x7a5634,
  awning: [[0xb8322a, 0xeee4cc], [0x2f6a4a, 0xeee4cc], [0x2f5a8e, 0xf2eadc], [0xc89a2a, 0x8a3a24]] as [number, number][],
  stripe: 0.3,
};

/** Tải ảnh tĩnh thành texture; vẽ thêm (paint) lên canvas trước khi đưa lên card. Mesh ẩn tới khi ảnh về. */
function loadAtlas(file: string, meshes: THREE.Object3D[], paint?: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = SIGN_PX;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  for (const m of meshes) m.visible = false;
  const img = new Image();
  img.onload = () => {
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, SIGN_PX, SIGN_PX);
    paint?.(g);
    tex.needsUpdate = true;
    for (const m of meshes) m.visible = true;
  };
  img.src = new URL(`../assets/tex/${file}`, location.href).href;
  return tex;
}

let displayModels: ReturnType<GLTFLoader['loadAsync']> | undefined;
const FOOD_COUNTERS = new Set(['pho', 'snail', 'banhmi', 'coffee', 'cakes', 'beer', 'hotpot',
  'rolls', 'jars', 'tea', 'sugarcane', 'che', 'grill', 'fry']);

async function addShopDisplays(group: THREE.Group, shops: ShopFront[]) {
  displayModels ??= new GLTFLoader().loadAsync(new URL('../assets/map/hue_shop_displays_v1.glb', location.href).href)
    // Mặt chè trùng miệng tô: tách ra cho khỏi nháy. Từng món một: trong tệp mọi món nằm chồng nhau ở gốc tọa độ, tách cả tệp thì nắp nồi lẩu bị đẩy vì vướng món khác
    .then((g) => { for (const model of g.scene.children) fixZFighting(model); return g; })
    .catch((error) => { displayModels = undefined; throw error; });
  const { scene } = await displayModels;
  const transform = new THREE.Object3D();
  for (const model of scene.children) {
    if (!(model instanceof THREE.Mesh)) continue;
    const sites = shops.filter((s) => displayKind(s) === model.name);
    if (!sites.length) continue;
    const batch = new THREE.InstancedMesh(model.geometry, model.material, sites.length);
    sites.forEach((s, index) => {
      transform.position.set(s.x + s.nx * DISPLAY_WALL_GAP, s.y, s.z + s.nz * DISPLAY_WALL_GAP);
      transform.rotation.y = Math.atan2(s.nx, s.nz);
      transform.scale.set(displayWidthScale(s), 1, DISPLAY_DEPTH_SCALE);
      transform.updateMatrix();
      batch.setMatrixAt(index, transform.matrix.multiply(model.matrix));
    });
    batch.name = 'wares-' + model.name;
    batch.castShadow = batch.receiveShadow = true;
    group.add(batch);
  }
}

/**
 * Cửa hàng ở tầng trệt các gian `shops` (planShops chọn): khung gỗ, lòng quán, tủ hàng, quầy, biển quán và mái hiên sọc.
 * Mái hiên vẽ đúng bằng hộp va chạm awningBoxes (mặt mái + diềm trước); khung và quầy nổi sát tường.
 */
export function buildShops(shops: ShopFront[], small: SmallSign[] = [], _boxes: AABB[] = []): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hue-shops';
  const sq = new Quads();
  const A = SHOP.awning;
  for (const s of shops) {
    const f = s.y, rx = s.nz, rz = -s.nx;   // r: hướng phải khi đứng nhìn vào tường (giống Quads.wall)
    const P = (d: number, k: number, y: number) => [s.x + s.nx * d + rx * k, y, s.z + s.nz * d + rz * k];
    const wall = (d: number, y0: number, h: number, w: number, uv: UV, col?: number) => {
      const [x, , z] = P(d, 0, 0);
      sq.wall(x, z, y0, h, w, s.nx, s.nz, uv, col);
    };
    // Khung, lòng quán, quầy, tủ hàng
    wall(0.02, f, SHOP.sign.y - 0.1, s.w, whiteUV, SHOP_COLORS.frame);
    wall(0.025, f + 0.12, SHOP.sign.y - 0.4, s.w - 0.24, whiteUV, SHOP_COLORS.inside);
    // Khung và mặt kệ dùng chung lưới với biển quán.
    const trim = (k: number, y: number, width: number, height: number, depth: number, color: number) => {
      const [cx, , cz] = P(depth, k, 0);
      sq.wall(cx, cz, f + y, height, width, s.nx, s.nz, whiteUV, color);
      const [mx, , mz] = P(depth / 2, k, 0);
      sq.flat(mx, f + y + height, mz, s.nx ? depth : width, s.nz ? depth : width, true, whiteUV, color);
      for (const side of [-1, 1]) {
        const [x, , z] = P(depth / 2, k + side * width / 2, 0);
        sq.wall(x, z, f + y, height, depth, rx * side, rz * side, whiteUV, color);
      }
    };
    const inner = s.w - 0.24;
    if (FOOD_COUNTERS.has(displayKind(s))) {
      // Chân tường ốp gạch men phía sau tủ thức ăn.
      wall(0.031, f + 0.04, 1.57, inner, whiteUV, 0xccc4a9);
      for (let row = 1; row < 5; row++) {
        wall(0.034, f + row * 0.32, 0.012, inner, whiteUV, 0x998e77);
      }
      for (let k = -inner / 2 + 0.46; k < inner / 2; k += 0.46) {
        const [x, , z] = P(0.035, k, 0);
        sq.wall(x, z, f + 0.04, 1.57, 0.012, s.nx, s.nz, whiteUV, 0x998e77);
      }
    }
    for (const side of [-1, 1]) trim(side * (s.w / 2 - 0.06), 0, 0.12, A.y, 0.12, SHOP_COLORS.frame);
    trim(0, A.y - 0.16, inner, 0.16, 0.12, 0x756c5a);
    // Cửa cuốn kéo lưng chừng ở một số gian, để lộ hàng bên dưới.
    if (s.goods === 2) {
      const top = A.y - 0.16;
      wall(0.075, f + top - 0.48, 0.48, inner, whiteUV, 0x988f7e);
      for (let slat = 1; slat <= 6; slat++) {
        wall(0.08, f + top - slat * 0.08, 0.018, inner, whiteUV, 0x675e50);
      }
    }
    // Biển quán (ảnh 4 : 1) trên mái hiên
    const sh = Math.min(s.w / 4, SHOP.sign.maxH);
    wall(0.04, f + SHOP.sign.y, sh, sh * 4, shopSignUV(s.shop));
    if (s.awning === null) continue;
    // Mái hiên: hai hộp đúng như awningBoxes, sơn sọc dọc theo chiều ra khỏi tường
    const [c0, c1] = SHOP_COLORS.awning[s.awning];
    const hw = s.w / 2, n = Math.max(1, Math.round(s.w / SHOP_COLORS.stripe)), sw = s.w / n;
    const box = (d0: number, d1: number, y0: number, y1: number, shade: number) => {
      for (let i = 0; i < n; i++) {
        const k0 = -hw + i * sw, k1 = k0 + sw;
        const col = new THREE.Color(i % 2 ? c1 : c0).multiplyScalar(shade).getHex();
        const U = [[whiteUV[0], whiteUV[1]], [whiteUV[2], whiteUV[1]], [whiteUV[2], whiteUV[3]], [whiteUV[0], whiteUV[3]]];
        // trên, dưới, trước (mặt ngoài d1), sau (d0, chỉ cho diềm)
        sq.push([P(d0, k0, f + y1), P(d0, k1, f + y1), P(d1, k1, f + y1), P(d1, k0, f + y1)].reverse(), U, [0, 1, 0], col);
        sq.push([P(d0, k0, f + y0), P(d0, k1, f + y0), P(d1, k1, f + y0), P(d1, k0, f + y0)], U, [0, -1, 0], new THREE.Color(col).multiplyScalar(0.7).getHex());
        sq.push([P(d1, k0, f + y0), P(d1, k1, f + y0), P(d1, k1, f + y1), P(d1, k0, f + y1)], U, [s.nx, 0, s.nz], col);
        if (d0 > 0) sq.push([P(d0, k1, f + y0), P(d0, k0, f + y0), P(d0, k0, f + y1), P(d0, k1, f + y1)], U, [-s.nx, 0, -s.nz], new THREE.Color(col).multiplyScalar(0.6).getHex());
      }
      // hai đầu
      for (const [k, sgn] of [[-hw, -1], [hw, 1]] as const) {
        const U = [[whiteUV[0], whiteUV[1]], [whiteUV[2], whiteUV[1]], [whiteUV[2], whiteUV[3]], [whiteUV[0], whiteUV[3]]];
        const pts = [P(d0, k, f + y0), P(d1, k, f + y0), P(d1, k, f + y1), P(d0, k, f + y1)];
        sq.push(sgn > 0 ? pts : [pts[1], pts[0], pts[3], pts[2]], U, [rx * sgn, 0, rz * sgn], new THREE.Color(c0).multiplyScalar(0.8).getHex());
      }
    };
    box(0, A.depth, A.y, A.y + A.thick, 1);
    box(A.depth - A.valanceThick, A.depth, A.valance, A.y, 1);
  }
  for (const t of small) sq.wall(t.x, t.z, t.y, t.h, t.w, t.nx, t.nz, t.uv);
  const mk = (q: Quads, name: string) => {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, ...NUDGE, side: name === 'hue-shop' ? THREE.DoubleSide : THREE.FrontSide });
    mat.name = name;
    const m = new THREE.Mesh(q.geometry(), mat);
    m.receiveShadow = true; m.castShadow = name === 'hue-shop';
    group.add(m);
    return m;
  };
  if (!sq.empty) {
    const m = mk(sq, 'hue-shop');
    (m.material as THREE.MeshLambertMaterial).map = loadAtlas('hue_signs.png', [m], (g) => {
      paintAtlas(g);
      g.fillStyle = '#ffffff'; g.fillRect(WHITE.x, WHITE.y, WHITE.w, WHITE.h);
    });
  }
  if (shops.length) void addShopDisplays(group, shops).catch((error) => console.error('Đồ bày cửa hàng Huế', error));
  return group;
}
