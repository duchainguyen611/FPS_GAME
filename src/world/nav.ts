import type { AABB } from './collision';
import { STEP_HEIGHT } from './collision';
import { MAP_SIZE, ORIGIN } from './mapData';

/** Lưới đường đi 1 m + A* + làm mượt đường bằng kiểm tra đường thẳng. */
export class NavGrid {
  readonly res = 1;
  readonly n: number;
  readonly blocked: Uint8Array;
  private g: Float32Array;
  private f: Float32Array;
  private parent: Int32Array;
  private state: Uint8Array; // 0 chưa xét, 1 mở, 2 đóng
  private heap: Int32Array;
  private heapSize = 0;

  constructor(boxes: AABB[], agentRadius = 0.45) {
    this.n = Math.round(MAP_SIZE / this.res);
    const N = this.n * this.n;
    this.blocked = new Uint8Array(N);
    this.g = new Float32Array(N);
    this.f = new Float32Array(N);
    this.parent = new Int32Array(N);
    this.state = new Uint8Array(N);
    this.heap = new Int32Array(N);
    const pad = agentRadius + 0.05;
    for (const b of boxes) {
      if (b.maxY <= STEP_HEIGHT) continue;
      const i0 = Math.max(0, Math.floor((b.minX - pad - ORIGIN) / this.res));
      const i1 = Math.min(this.n - 1, Math.floor((b.maxX + pad - ORIGIN) / this.res));
      const j0 = Math.max(0, Math.floor((b.minZ - pad - ORIGIN) / this.res));
      const j1 = Math.min(this.n - 1, Math.floor((b.maxZ + pad - ORIGIN) / this.res));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = ORIGIN + (i + 0.5) * this.res, z = ORIGIN + (j + 0.5) * this.res;
        if (x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) this.blocked[j * this.n + i] = 1;
      }
    }
  }

  cellOf(x: number, z: number): number {
    const i = Math.min(this.n - 1, Math.max(0, Math.floor((x - ORIGIN) / this.res)));
    const j = Math.min(this.n - 1, Math.max(0, Math.floor((z - ORIGIN) / this.res)));
    return j * this.n + i;
  }

  centerOf(idx: number) {
    const i = idx % this.n, j = Math.floor(idx / this.n);
    return { x: ORIGIN + (i + 0.5) * this.res, z: ORIGIN + (j + 0.5) * this.res };
  }

  isFree(x: number, z: number) { return !this.blocked[this.cellOf(x, z)]; }

  /** Ô trống gần nhất (tìm theo vòng). */
  nearestFree(x: number, z: number): number {
    const c = this.cellOf(x, z);
    if (!this.blocked[c]) return c;
    const ci = c % this.n, cj = Math.floor(c / this.n);
    for (let rad = 1; rad < 12; rad++) {
      let best = -1, bestD = Infinity;
      for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue;
        const k = j * this.n + i;
        if (this.blocked[k]) continue;
        const d = di * di + dj * dj;
        if (d < bestD) { bestD = d; best = k; }
      }
      if (best >= 0) return best;
    }
    return c;
  }

  /** Đường thẳng giữa 2 điểm có đi được không (lấy mẫu dày). */
  walkable(ax: number, az: number, bx: number, bz: number): boolean {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    const steps = Math.ceil(len / (this.res * 0.35));
    for (let s = 0; s <= steps; s++) {
      const t = steps === 0 ? 0 : s / steps;
      if (this.blocked[this.cellOf(ax + dx * t, az + dz * t)]) return false;
    }
    return true;
  }

  private push(k: number) {
    const h = this.heap, f = this.f;
    let i = this.heapSize++;
    h[i] = k;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (f[h[p]] <= f[h[i]]) break;
      const t = h[p]; h[p] = h[i]; h[i] = t; i = p;
    }
  }

  private pop(): number {
    const h = this.heap, f = this.f;
    const top = h[0];
    h[0] = h[--this.heapSize];
    let i = 0;
    for (;;) {
      const l = i * 2 + 1, r = l + 1;
      let m = i;
      if (l < this.heapSize && f[h[l]] < f[h[m]]) m = l;
      if (r < this.heapSize && f[h[r]] < f[h[m]]) m = r;
      if (m === i) break;
      const t = h[m]; h[m] = h[i]; h[i] = t; i = m;
    }
    return top;
  }

  /** Tìm đường A*; trả về danh sách điểm (đã làm mượt), không gồm điểm xuất phát. */
  findPath(sx: number, sz: number, tx: number, tz: number): { x: number; z: number }[] | null {
    const n = this.n;
    const start = this.nearestFree(sx, sz);
    const goal = this.nearestFree(tx, tz);
    if (start === goal) return [{ x: tx, z: tz }];
    this.state.fill(0);
    this.heapSize = 0;
    const gi = goal % n, gj = Math.floor(goal / n);
    const hfn = (k: number) => {
      const dx = Math.abs((k % n) - gi), dz = Math.abs(Math.floor(k / n) - gj);
      return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
    };
    this.g[start] = 0;
    this.f[start] = hfn(start);
    this.parent[start] = -1;
    this.state[start] = 1;
    this.push(start);
    let found = false;
    while (this.heapSize > 0) {
      const cur = this.pop();
      if (this.state[cur] === 2) continue;
      this.state[cur] = 2;
      if (cur === goal) { found = true; break; }
      const ci = cur % n, cj = Math.floor(cur / n);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        const k = j * n + i;
        if (this.blocked[k] || this.state[k] === 2) continue;
        if (di && dj && (this.blocked[cj * n + i] || this.blocked[j * n + ci])) continue; // không cắt góc
        const ng = this.g[cur] + (di && dj ? Math.SQRT2 : 1);
        if (this.state[k] === 1 && ng >= this.g[k]) continue;
        this.g[k] = ng;
        this.f[k] = ng + hfn(k);
        this.parent[k] = cur;
        this.state[k] = 1;
        this.push(k);
      }
    }
    if (!found) return null;
    const cells: number[] = [];
    for (let k = goal; k !== -1; k = this.parent[k]) cells.push(k);
    cells.reverse();
    const pts = cells.map((k) => this.centerOf(k));
    pts[pts.length - 1] = this.isFree(tx, tz) ? { x: tx, z: tz } : pts[pts.length - 1];
    // Làm mượt: bỏ các điểm có thể đi thẳng qua
    const out: { x: number; z: number }[] = [];
    let anchor = { x: sx, z: sz };
    let i = 0;
    while (i < pts.length) {
      let j = Math.min(pts.length - 1, i + 40);
      while (j > i && !this.walkable(anchor.x, anchor.z, pts[j].x, pts[j].z)) j--;
      out.push(pts[j]);
      anchor = pts[j];
      i = j + 1;
    }
    return out;
  }

  /** Độ dài đường đi (để AI so sánh). */
  static pathLength(sx: number, sz: number, path: { x: number; z: number }[]) {
    let len = 0, px = sx, pz = sz;
    for (const q of path) { len += Math.hypot(q.x - px, q.z - pz); px = q.x; pz = q.z; }
    return len;
  }
}
