import type { AABB } from '../../world/collision';
import type { MapData, P } from '../../world/mapData';
import type { NavGrid } from '../../world/nav';
import { MEMORY } from '../config';

/** Một góc khuất địch có thể nấp sẵn (§4.3). */
export interface DangerCorner {
  id: number;
  x: number;
  z: number;
  /** Độ cao đầu khi nấp: vật che cao → đứng (1,6 m), vật che thấp → ngồi (1,1 m). */
  headY: number;
  /** Mức độ phổ biến (ban đầu 1, tăng ở chỗ đứng giữ / góc hay bị bắn chết). */
  popularity: number;
  /** Thời gian chạy (giây) từ khu xuất phát mỗi phe tới góc này. */
  eta: { attack: number; defend: number };
}

/** Lưới không gian thô để lấy nhanh các góc gần một điểm. */
const BUCKET = 8;

/**
 * Bản đồ chiến thuật tính sẵn lúc nạp map: góc nguy hiểm sinh từ mép các hộp va chạm,
 * thời gian chạy từ hai khu xuất phát tới mọi ô đi được (Dijkstra trên lưới 1 m).
 */
export class TacticalMap {
  corners: DangerCorner[] = [];
  /** Khoảng cách đường đi (m) từ khu xuất phát mỗi phe tới từng ô của NavGrid. */
  dist: { attack: Float32Array; defend: Float32Array };
  private buckets = new Map<number, DangerCorner[]>();

  constructor(private map: MapData, private nav: NavGrid) {
    this.dist = { attack: this.distField(map.spawns.attack), defend: this.distField(map.spawns.defend) };
    this.buildCorners(map.shapes); // hộp bọc ngoài: cả chiếc xe là một chỗ nấp
  }

  /** Thời gian (giây) chạy từ khu xuất phát phe `side` tới điểm (x, z). */
  eta(side: 'attack' | 'defend', x: number, z: number): number {
    const d = this.dist[side][this.nav.nearestFree(x, z)];
    return Number.isFinite(d) ? d / MEMORY.runSpeed : Infinity;
  }

  /** Các góc trong bán kính r quanh (x, z). */
  near(x: number, z: number, r: number): DangerCorner[] {
    const out: DangerCorner[] = [];
    const i0 = Math.floor((x - r) / BUCKET), i1 = Math.floor((x + r) / BUCKET);
    const j0 = Math.floor((z - r) / BUCKET), j1 = Math.floor((z + r) / BUCKET);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const list = this.buckets.get(j * 1000 + i);
      if (!list) continue;
      for (const c of list) if (Math.hypot(c.x - x, c.z - z) <= r) out.push(c);
    }
    return out;
  }

  /** Tăng độ phổ biến các góc gần một điểm (học từ chỗ địch hay nấp). */
  bump(p: P, amount: number, radius = 4) {
    for (const c of this.near(p.x, p.z, radius)) c.popularity = Math.min(4, c.popularity + amount);
  }

  private distField(starts: P[]): Float32Array {
    const nav = this.nav, n = nav.n, N = n * n;
    const dist = new Float32Array(N).fill(Infinity);
    // Dijkstra đơn giản với hàng đợi theo "xô" 0,1 m (đủ nhanh cho lưới 120×120)
    const queue: number[][] = [];
    const push = (k: number, d: number) => {
      if (d >= dist[k]) return;
      dist[k] = d;
      const b = Math.round(d * 10);
      (queue[b] ??= []).push(k);
    };
    for (const s of starts) push(nav.nearestFree(s.x, s.z), 0);
    for (let b = 0; b < queue.length; b++) {
      const list = queue[b];
      if (!list) continue;
      for (let q = 0; q < list.length; q++) {
        const k = list[q];
        if (Math.round(dist[k] * 10) !== b) continue;
        const ci = k % n, cj = Math.floor(k / n);
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= n || j >= n) continue;
          const nk = j * n + i;
          if (nav.blocked[nk]) continue;
          if (di && dj && (nav.blocked[cj * n + i] || nav.blocked[j * n + ci])) continue;
          push(nk, dist[k] + (di && dj ? Math.SQRT2 : 1) * nav.res);
        }
      }
    }
    return dist;
  }

  private buildCorners(boxes: AABB[]) {
    const pts: { x: number; z: number; headY: number }[] = [];
    const OFF = 0.75;
    for (const b of boxes) {
      if (b.kind === 'boundary') continue;
      const h = b.maxY - b.minY;
      if (b.minY > 0.5 || h < 1.0) continue;               // không che được người
      if (Math.max(b.maxX - b.minX, b.maxZ - b.minZ) < 0.9) continue; // cột, thân cây: quá nhỏ để nấp
      const headY = h >= 1.7 ? 1.6 : 1.1;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = (sx < 0 ? b.minX : b.maxX) + sx * OFF;
        const z = (sz < 0 ? b.minZ : b.maxZ) + sz * OFF;
        if (!this.nav.isFree(x, z)) continue;
        if (Math.abs(x) > 58 || Math.abs(z) > 58) continue;
        pts.push({ x, z, headY });
      }
    }
    // Gộp các góc quá gần nhau
    const merged: typeof pts = [];
    for (const p of pts) if (!merged.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 2)) merged.push(p);
    // Bỏ góc không phe nào đi tới được (đất trống sau lan can, mặt nước…): không ai đứng đó để mà ngắm
    const reach = merged.filter((p) => Number.isFinite(this.eta('attack', p.x, p.z)) || Number.isFinite(this.eta('defend', p.x, p.z)));
    merged.length = 0; merged.push(...reach);
    const holds = [...this.map.sites.flatMap((s) => [...this.map.holds[s], ...this.map.plantSpots[s]]), ...this.map.holds.mid];
    merged.forEach((p, id) => {
      const nearHold = holds.some((h) => Math.hypot(h.x - p.x, h.z - p.z) < 5);
      const c: DangerCorner = {
        id, x: p.x, z: p.z, headY: p.headY,
        popularity: nearHold ? 1.6 : 1,
        eta: { attack: this.eta('attack', p.x, p.z), defend: this.eta('defend', p.x, p.z) },
      };
      this.corners.push(c);
      const key = Math.floor(c.z / BUCKET) * 1000 + Math.floor(c.x / BUCKET);
      let list = this.buckets.get(key);
      if (!list) this.buckets.set(key, list = []);
      list.push(c);
    });
  }
}

/** Mỗi map chỉ tính một lần (dùng chung cho cả hai đội). */
const cache = new WeakMap<MapData, TacticalMap>();
export function tacticalMapFor(map: MapData, nav: NavGrid): TacticalMap {
  let t = cache.get(map);
  if (!t) cache.set(map, t = new TacticalMap(map, nav));
  return t;
}
