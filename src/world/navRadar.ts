import { blockedAt } from './collision';
import { MAP_SIZE, ORIGIN, type MapData, type Rect } from './mapData';
import type { NavGrid } from './nav';

/** Ngưỡng phân loại ô radar dựng từ lưới đi lại (m). */
export const NAV_RADAR = {
  /** Chỗ đứng cao hơn mặt đất từ chừng này trở lên: vẽ là chỗ cao (sân thượng, tầng trên). */
  raised: 1.5,
  /** Chỉ có chỗ đứng thấp hơn mặt đất từ chừng này trở lên: lòng kênh / hồ. */
  low: 1.5,
  /** Có vật chắn trong khoảng này phía trên đầu (tính từ chỗ đứng cao nhất): ô có mái / cầu che. */
  roofFrom: 1.9,
  roofSpan: 10,
  /** Khối không đi được nằm lọt giữa đường, nhỏ hơn chừng này ô (1 m²): vật cản (sạp, xe, thùng), không phải nhà. */
  propCells: 12,
  /** Ô "có mái" chỉ giữ khi ít nhất chừng này trong 3 × 3 ô quanh nó cũng có mái (mái chợ, gầm cầu; bỏ mái hiên lẻ). */
  coverMin: 7,
};

type Kind = 'floor' | 'raised' | 'covered' | 'water' | 'prop';

/**
 * Mặt bằng radar từ lưới đi lại (ô 1 m): ô đi được là sàn / chỗ cao / chỗ có mái / lòng kênh; ô không đi được để nền
 * (nhà, tường). Mặt đất = độ cao chỗ xuất phát (bản đồ nâng cả lên như Đà Nẵng: 4 m) — không giả định y = 0.
 */
export function buildNavRadar(map: MapData, nav: NavGrid): NonNullable<MapData['radar']> {
  const spawnY = [...map.spawns.attack, ...map.spawns.defend].map((p) => p.y ?? 0).sort((a, b) => a - b);
  const ground = spawnY[Math.floor(spawnY.length / 2)] ?? 0;
  const n = Math.round(MAP_SIZE);
  const kind: (Kind | null)[] = new Array(n * n).fill(null);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ORIGIN + i + 0.5, z = ORIGIN + j + 0.5;
    const hs = nav.heightsAt(x, z);
    if (!hs.length) continue;
    const top = hs[hs.length - 1];
    let k: Kind = 'floor';
    if (top <= ground - NAV_RADAR.low) k = 'water';
    else if (blockedAt(map.boxes, x, top + NAV_RADAR.roofFrom, z, 0.15, NAV_RADAR.roofSpan)) k = 'covered';
    else if (top >= ground + NAV_RADAR.raised) k = 'raised';
    kind[j * n + i] = k;
  }
  smooth(kind, n);
  keepBlocks(kind, n, 'covered', NAV_RADAR.coverMin);
  markProps(kind, n);
  // Gộp ô cùng loại thành hình chữ nhật: dải theo hàng, rồi nối dải y hệt ở hàng kế tiếp
  const out: Record<Kind, Rect[]> = { floor: [], raised: [], covered: [], water: [], prop: [] };
  const open = new Map<string, Rect>();
  for (let j = 0; j <= n; j++) {
    const seen = new Set<string>();
    for (let i = 0; j < n && i < n;) {
      const k = kind[j * n + i];
      if (!k) { i++; continue; }
      let e = i;
      while (e + 1 < n && kind[j * n + e + 1] === k) e++;
      const key = `${k}:${i}:${e}`;
      const r = open.get(key);
      if (r) r.maxZ = ORIGIN + j + 1;
      else open.set(key, { minX: ORIGIN + i, maxX: ORIGIN + e + 1, minZ: ORIGIN + j, maxZ: ORIGIN + j + 1 });
      seen.add(key);
      i = e + 1;
    }
    for (const [key, r] of open) if (!seen.has(key)) { out[key.split(':')[0] as Kind].push(r); open.delete(key); }
  }
  const { prop, ...rest } = out;
  return { ...rest, props: prop, full: true };
}

/**
 * Làm mịn: ô đi được lấy loại chiếm đa số trong 3 × 3 ô quanh nó (mái hiên sạp, ban công lẻ không thành chấm "có mái"
 * lốm đốm); ô không đi được lẻ loi giữa đường (cột, chân biển hiệu: cả 4 ô kề đi được) vẽ như đường.
 */
function smooth(kind: (Kind | null)[], n: number) {
  const src = kind.slice();
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= n || j >= n ? null : src[j * n + i]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const self = src[j * n + i];
    if (!self && !(at(i - 1, j) && at(i + 1, j) && at(i, j - 1) && at(i, j + 1))) continue;
    const count = new Map<Kind, number>();
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const k = at(i + di, j + dj);
      if (k) count.set(k, (count.get(k) ?? 0) + (di || dj ? 1 : 2));
    }
    let best: Kind | null = self, bestN = self ? count.get(self) ?? 0 : 0;
    for (const [k, c] of count) if (c > bestN) { best = k; bestN = c; }
    kind[j * n + i] = best;
  }
}

/** Khối ô không đi được nhỏ (≤ NAV_RADAR.propCells), không chạm mép bản đồ: vật cản giữa đường. */
function markProps(kind: (Kind | null)[], n: number) {
  const seen = new Uint8Array(n * n);
  for (let s0 = 0; s0 < n * n; s0++) {
    if (kind[s0] || seen[s0]) continue;
    const cells = [s0], stack = [s0];
    seen[s0] = 1;
    let edge = false;
    while (stack.length && cells.length <= NAV_RADAR.propCells) {
      const c = stack.pop()!, i = c % n, j = Math.floor(c / n);
      if (i === 0 || j === 0 || i === n - 1 || j === n - 1) edge = true;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= n || b >= n) continue;
        const k = b * n + a;
        if (!kind[k] && !seen[k]) { seen[k] = 1; cells.push(k); stack.push(k); }
      }
    }
    if (!edge && !stack.length && cells.length <= NAV_RADAR.propCells) for (const c of cells) kind[c] = 'prop';
  }
}

/** Ô loại k mà quanh nó (3 × 3, kể cả nó) có ít hơn `min` ô cùng loại → thành sàn. */
function keepBlocks(kind: (Kind | null)[], n: number, k: Kind, min: number) {
  const src = kind.slice();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (src[j * n + i] !== k) continue;
    let c = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < n && b < n && src[b * n + a] === k) c++;
    }
    if (c < min) kind[j * n + i] = 'floor';
  }
}
