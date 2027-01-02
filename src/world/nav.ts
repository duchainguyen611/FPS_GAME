import type { AABB } from './collision';
import { inWater, MAX_SLOPE, STEP_HEIGHT, topIn, underWater } from './collision';
import { MAP_SIZE, ORIGIN } from './mapData';

/** Bán kính thân nhân vật (như character.ts) và chiều cao đứng. */
const BODY_R = 0.4;
const BODY_H = 1.8;
/** Sụt xuống tối đa coi là vẫn đi bộ (bám mặt khi xuống bậc / dốc, như moveCharacter). */
const SNAP_DOWN = STEP_HEIGHT + 0.05;
/** Đoạn đi lên cao hơn mức này (m) thì dò kỹ xem nhân vật có leo được thật không. */
const CLIMB_CHECK = 0.6;
/** Danh sách vật đặt trên một mặt dài hơn chừng này thì dò theo ô gần (covered) thay vì duyệt hết. */
const COVER_SCAN = 12;
/** Nhảy xuống tối đa (chỉ một chiều: từ trên cao xuống). */
const MAX_DROP = 3;
/** Tỉ lệ chỗ đứng tối thiểu của một mức độ cao để coi là mặt đất (điểm bắt đầu loang tìm chỗ đi tới được). */
const GROUND_SHARE = 0.1;
/** Số câu hỏi đường đi nhớ lại (bỏ cái lâu không dùng nhất khi đầy). */
const NAV_MEMO = 512;
/** Đi qua ô dưới nước (lội kênh / hồ) tốn gấp chừng này: chỉ lội khi không có đường cạn nào gần bằng. */
const WATER_COST = 3;
/** Ô trong lối hẹp (vật cản cả hai bên trong NARROW_R ô) tốn thêm chừng này lần: ưu tiên đường thoáng. */
const NARROW_COST = 0.6;
const NARROW_R = 3;

export interface NavPoint { x: number; z: number; y: number }

/** Phần tốn công tính của lưới, cất lại được (navStore.ts). `boxes`: số hộp lúc tính, lệch thì bỏ. */
export interface NavSave {
  n: number; boxes: number; flat: boolean;
  blocked: Uint8Array; wet: Uint8Array; cellStart: Int32Array; nodeY: Float32Array; nodeCell: Int32Array;
  edgeStart: Int32Array; edgeTo: Int32Array; edgeCost: Float32Array;
}

/**
 * Lưới đường đi 1 m nhiều tầng + A* + làm mượt đường.
 * Mỗi ô có thể có nhiều "nút" ở các độ cao khác nhau (mặt đất, mặt sàn tầng trên, mặt dốc, bậc cầu thang).
 * Hai nút ô kề nhau nối với nhau nếu đi bộ qua được (lên / xuống bậc ≤ STEP_HEIGHT, theo mặt dốc thoải);
 * nhảy xuống từ chỗ cao (≤ 3 m) là đường một chiều. Nút không đi tới được từ mặt đất (nóc thùng, nóc xe…) bị bỏ.
 */
export class NavGrid {
  readonly res = 1;
  readonly n!: number;
  /** Ô không có nút đi được nào. */
  readonly blocked!: Uint8Array;
  /** Ô dưới nước (lội): làm mượt đường không được cắt tắt qua nước khi đường tìm được đi vòng trên cạn. */
  private wet!: Uint8Array;
  /** Bản đồ phẳng (mọi nút ở mặt đất): làm mượt đường kiểu 2D cũ, nhanh hơn. */
  readonly flat!: boolean;
  /** Nút trong ô c: cellStart[c] .. cellStart[c+1]-1; nodeY: độ cao mặt đứng. */
  private cellStart!: Int32Array;
  private nodeY!: Float32Array;
  private nodeCell!: Int32Array;
  private edgeStart!: Int32Array;
  private edgeTo!: Int32Array;
  private edgeCost!: Float32Array;
  private near!: AABB[][];
  private g!: Float32Array;
  private f!: Float32Array;
  private parent!: Int32Array;
  private state!: Uint8Array; // 0 chưa xét, 1 mở, 2 đóng (chỉ đúng khi seen[u] = lượt tìm hiện tại)
  private seen!: Uint32Array; // lượt tìm đã chạm nút: khỏi xóa cả mảng state mỗi lần tìm
  private searchId = 0;
  /** Nhớ kết quả các câu hỏi đường đi lặp lại y hệt (lưới không đổi nên kết quả không đổi). */
  private memo = new Map<string, NavPoint[] | null>();
  /** Thời gian (ms) findPath đã tốn từ lần đặt về 0 gần nhất (game đặt về 0 đầu mỗi nhịp; AI chia việc theo số này). */
  spentMs = 0;
  private heap!: Int32Array;
  private heapSize = 0;
  private pad!: number;
  private onTop!: Map<AABB, AABB[]>;
  /** Như onTop nhưng chia theo ô, cho các mặt có nhiều vật đặt lên (covered chỉ xét vật của ô đang hỏi). */
  private onTopCells!: Map<AABB, Map<number, AABB[]>>;

  /** Góc −X −Z của lưới (chụp lúc dựng: nhiều bản đồ có thể dựng trước khi dùng). */
  readonly origin = ORIGIN;

  /**
   * Dựng lưới ngay (chặn luồng tới khi xong). `deferred = true`: chưa dựng gì — dùng {@link NavGrid.steps} để dựng
   * từng phần (prepareMapAsync trong mapAuto.ts chia nhỏ ra nhiều khung, kết quả y hệt dựng một lần).
   * @example const nav = new NavGrid(map.boxes);
   */
  constructor(boxes: AABB[], agentRadius = 0.45, deferred = false) {
    if (!deferred) for (const _ of this.steps(boxes, agentRadius)) { /* chạy hết */ }
  }

  /**
   * Các bước dựng lưới (generator, mỗi `yield` là một chỗ có thể dừng nhường luồng). Chỉ dùng với `deferred = true`,
   * gọi đúng một lần. Kích thước bản đồ (MAP_SIZE) đọc ở bước đầu; vùng nước (setPits) phải là của bản đồ này
   * mỗi lần chạy tiếp.
   * @example const nav = new NavGrid(boxes, 0.45, true); for (const _ of nav.steps(boxes)) {}
   */
  *steps(boxes: AABB[], agentRadius = 0.45, saved?: NavSave): Generator<void, void, void> {
    boxes = boxes.filter((b) => !b.crawl);   // lối chui: bot tự ngồi khi qua
    const self = this as { -readonly [K in 'n' | 'blocked' | 'flat']: NavGrid[K] };
    const ORIGIN = this.origin;
    const n = self.n = Math.round(MAP_SIZE / this.res);
    const N = n * n;
    this.pad = agentRadius + 0.05;
    // Hộp gần từng ô (đã nới theo bán kính) để mọi phép dò chỉ xét vài hộp
    this.near = Array.from({ length: N }, () => []);
    const reach = Math.max(this.pad, BODY_R) + 0.6;
    let done = 0;   // chuẩn bị cho 10–19 nghìn hộp mất ~0,2 giây: cũng dừng được giữa chừng
    for (const b of boxes) {
      if ((++done & 255) === 0) yield;
      const i0 = Math.max(0, Math.floor((b.minX - reach - ORIGIN) / this.res)), i1 = Math.min(n - 1, Math.floor((b.maxX + reach - ORIGIN) / this.res));
      const j0 = Math.max(0, Math.floor((b.minZ - reach - ORIGIN) / this.res)), j1 = Math.min(n - 1, Math.floor((b.maxZ + reach - ORIGIN) / this.res));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.near[j * n + i].push(b);
    }
    // Khối đặt chồng ngay trên mặt mỗi hộp (lát sát hình xếp chồng)
    // Xếp chỉ số hộp theo đáy (minY) rồi tìm nhị phân: chỉ xét hộp có đáy gần mặt trên của b,
    // không so mọi cặp (bản đồ file có 10–19 nghìn hộp: so cặp mất 3–7 giây).
    this.onTop = new Map();
    const byBottom = boxes.map((_, i) => i).sort((p, q) => boxes[p].minY - boxes[q].minY);
    yield;
    for (const b of boxes) {
      if ((++done & 255) === 0) yield;
      if (b.ramp) continue;
      let lo = 0, hi = byBottom.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (boxes[byBottom[mid]].minY < b.maxY - 0.03) lo = mid + 1; else hi = mid; }
      const hits: number[] = [];
      for (let s = lo; s < byBottom.length; s++) {
        const o = boxes[byBottom[s]];
        if (o.minY > b.maxY + 0.03) break;
        if (o !== b && Math.abs(o.minY - b.maxY) <= 0.03 && o.maxX > b.minX && o.minX < b.maxX && o.maxZ > b.minZ && o.minZ < b.maxZ) hits.push(byBottom[s]);
      }
      if (hits.length) this.onTop.set(b, hits.sort((p, q) => p - q).map((i) => boxes[i]));
    }
    // Mặt có nhiều vật đặt lên: chia các vật theo ô (mỗi vật vào mọi ô mà chỗ đứng trong ô có thể chạm nó)
    this.onTopCells = new Map();
    for (const [b, list] of this.onTop) {
      if (list.length <= COVER_SCAN) continue;
      yield;
      const cells = new Map<number, AABB[]>();
      for (const o of list) {
        const i0 = Math.max(0, Math.floor((o.minX - BODY_R - ORIGIN) / this.res)), i1 = Math.min(n - 1, Math.floor((o.maxX + BODY_R - ORIGIN) / this.res));
        const j0 = Math.max(0, Math.floor((o.minZ - BODY_R - ORIGIN) / this.res)), j1 = Math.min(n - 1, Math.floor((o.maxZ + BODY_R - ORIGIN) / this.res));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const k = j * n + i;
          let a = cells.get(k);
          if (!a) cells.set(k, a = []);
          a.push(o);
        }
      }
      this.onTopCells.set(b, cells);
    }

    this.boxCount = boxes.length;
    if (saved && saved.n === n && saved.boxes === boxes.length) {
      const { n: _n, boxes: _b, flat, blocked, ...rest } = saved;
      self.flat = flat; self.blocked = blocked;
      Object.assign(this, rest);
      this.searchArrays();
      return;
    }

    // 1. Nút: các mặt đứng được trong từng ô
    // Dừng được sau mỗi 4 ô: ô giữa chỗ nhiều đồ dò mất cả mili giây, 64 ô một lần thì sảnh đứng hình nửa giây
    const ys: number[][] = Array.from({ length: N }, () => []);
    yield;
    for (let c = 0; c < N; c++) {
      if ((c & 3) === 3) yield;
      const { x, z } = this.centerOf(c);
      const cands = [0];
      for (const b of this.near[c]) {
        if (!(x + BODY_R > b.minX && x - BODY_R < b.maxX && z + BODY_R > b.minZ && z - BODY_R < b.maxZ)) continue;
        if (b.ramp && !walkableRamp(b)) continue;
        const top = topIn(b, x, z, BODY_R);
        if (!this.covered(b, top, x, z)) cands.push(top);
      }
      for (const c0 of cands) {
        const h = this.settle(x, z, c0);
        if (h < c0 - 1e-3) continue;
        if (!this.clear(x, z, h)) continue;
        if (ys[c].some((y) => Math.abs(y - h) < 0.1)) continue;
        ys[c].push(h);
      }
      ys[c].sort((a, b) => a - b);
    }

    // 2. Cạnh nối ô kề (8 hướng): đi bộ được hai chiều, hoặc nhảy xuống một chiều
    const ids: number[][] = [];
    let count = 0;
    for (let c = 0; c < N; c++) { ids.push(ys[c].map(() => count++)); }
    const adj: { to: number; cost: number }[][] = Array.from({ length: count }, () => []);
    yield;
    for (let c = 0; c < N; c++) {
      if ((c & 3) === 3) yield;
      if (!ys[c].length) continue;
      const ci = c % n, cj = Math.floor(c / n);
      const a = this.centerOf(c);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        const k = j * n + i;
        if (!ys[k].length) continue;
        const b = this.centerOf(k);
        const len = di && dj ? Math.SQRT2 : 1;
        // Bãi trống quanh cả hai ô (không hộp nào gần): đi thẳng được, khỏi dò
        if (!this.near[c].length && !this.near[k].length && (!di || !dj || (!this.near[cj * n + i].length && !this.near[j * n + ci].length))) {
          adj[ids[c][0]].push({ to: ids[k][0], cost: len });
          continue;
        }
        ys[c].forEach((ha, ia) => {
          const r = this.trace(a.x, a.z, ha, b.x, b.z, 4);
          if (!r) return;
          const ib = ys[k].findIndex((y) => Math.abs(y - r.y) < 0.15);
          if (ib < 0) return;
          adj[ids[c][ia]].push({ to: ids[k][ib], cost: len + Math.abs(r.y - ha) * 0.5 + (r.drop ? 3 : 0) });
        });
      }
    }

    yield;
    // 3. Bỏ nút không đi tới được từ mặt đất
    const reachable = new Uint8Array(count);
    const queue: number[] = [];
    // Mặt đất: mức độ cao thấp nhất có từ GROUND_SHARE số chỗ đứng trở lên (y = 0 ở các bản đồ thường; bản đồ nâng cả
    // lên như Đà Nẵng: mặt phố 4 m). Mọi chỗ thấp hơn mặt đất + một bậc là điểm bắt đầu loang (như trước: y < 0,46 m).
    // Không lấy mức phổ biến nhất: ở Hà Nội / Sài Gòn mức đó không phải mặt đất, loang từ đó giữ lại cả hốc kín.
    const freq = new Map<number, number>();
    let total = 0;
    for (let c = 0; c < N; c++) for (const y of ys[c]) { const k = Math.round(y * 20); freq.set(k, (freq.get(k) ?? 0) + 1); total++; }
    const level = [...freq.keys()].sort((a, b) => a - b).find((k) => freq.get(k)! >= total * GROUND_SHARE) ?? 0;
    const ground = Math.max(0, level / 20) + STEP_HEIGHT + 0.01;
    for (let c = 0; c < N; c++) ys[c].forEach((y, ia) => { if (y < ground) { reachable[ids[c][ia]] = 1; queue.push(ids[c][ia]); } });
    while (queue.length) {
      const u = queue.pop()!;
      for (const e of adj[u]) if (!reachable[e.to]) { reachable[e.to] = 1; queue.push(e.to); }
    }
    // Nóc thùng / nóc xe: chỉ có đường nhảy xuống, không có đường lên → bỏ; giữ nút lên được (cầu thang, dốc)
    const keep = new Uint8Array(count);
    for (let u = 0; u < count; u++) keep[u] = reachable[u] && adj[u].length ? 1 : 0;
    for (let u = 0; u < count; u++) if (keep[u]) {
      // Ít nhất một nút kề quay lại được nút này (không phải đường cụt chỉ để nhảy xuống)
      let back = false;
      for (const e of adj[u]) if (adj[e.to].some((x) => x.to === u)) { back = true; break; }
      if (!back) keep[u] = 0;
    }

    yield;
    // 4. Đóng gói
    const newId = new Int32Array(count).fill(-1);
    this.cellStart = new Int32Array(N + 1);
    const nodeY: number[] = [], nodeCell: number[] = [];
    for (let c = 0; c < N; c++) {
      this.cellStart[c] = nodeY.length;
      ys[c].forEach((y, ia) => { const u = ids[c][ia]; if (keep[u]) { newId[u] = nodeY.length; nodeY.push(y); nodeCell.push(c); } });
    }
    this.cellStart[N] = nodeY.length;
    const M = nodeY.length;
    this.nodeY = Float32Array.from(nodeY);
    this.nodeCell = Int32Array.from(nodeCell);
    this.edgeStart = new Int32Array(M + 1);
    // Hệ số đi qua từng nút: dưới nước (thấp hơn mặt đất hoặc dưới mặt nước kênh) đắt gấp WATER_COST;
    // lối hẹp (ô trống kẹp giữa vật cản hai bên) đắt thêm NARROW_COST — bot chọn đường thoáng nếu không quá vòng.
    // Lối hẹp tính cả mép nước là vách (đường men bờ kênh giữa nhà và kênh cũng là lối hẹp)
    this.wet = new Uint8Array(N);
    const wetNode = new Uint8Array(count);
    for (let c = 0; c < N; c++) {
      if (!ys[c].length) continue;
      const { x, z } = this.centerOf(c);
      ys[c].forEach((y, ia) => {
        if (y < ground - STEP_HEIGHT - 0.25 || inWater(x, y, z) || (y < ground && underWater(x, z))) { wetNode[ids[c][ia]] = 1; this.wet[c] = 1; }
      });
    }
    const empty = (i: number, j: number) => i < 0 || j < 0 || i >= n || j >= n || !ys[j * n + i].length || this.wet[j * n + i] === 1;
    const side = (ci: number, cj: number, di: number, dj: number) => {
      for (let s = 1; s <= NARROW_R; s++) if (empty(ci + di * s, cj + dj * s)) return true;
      return false;
    };
    const nodeMul = new Float32Array(count);
    for (let c = 0; c < N; c++) {
      if (!ys[c].length) continue;
      const ci = c % n, cj = Math.floor(c / n);
      const narrow = (side(ci, cj, -1, 0) && side(ci, cj, 1, 0)) || (side(ci, cj, 0, -1) && side(ci, cj, 0, 1));
      ys[c].forEach((_, ia) => {
        const u = ids[c][ia];
        nodeMul[u] = wetNode[u] ? WATER_COST : narrow ? 1 + NARROW_COST : 1;
      });
    }
    const to: number[] = [], cost: number[] = [];
    for (let u = 0, m = 0; u < count; u++) {
      if (newId[u] < 0) continue;
      this.edgeStart[m++] = to.length;
      for (const e of adj[u]) if (newId[e.to] >= 0) { to.push(newId[e.to]); cost.push(e.cost * Math.max(nodeMul[u], nodeMul[e.to])); }
    }
    this.edgeStart[M] = to.length;
    this.edgeTo = Int32Array.from(to);
    this.edgeCost = Float32Array.from(cost);
    const blocked = self.blocked = new Uint8Array(N);
    for (let c = 0; c < N; c++) blocked[c] = this.cellStart[c] === this.cellStart[c + 1] ? 1 : 0;
    let flat = true;
    for (let u = 0; u < M; u++) if (this.nodeY[u] > STEP_HEIGHT + 0.01) { flat = false; break; }
    self.flat = flat;
    this.searchArrays();
  }

  private boxCount = 0;
  /** Kết quả đã tính để cất lại (dùng chung mảng, không chép). */
  save(): NavSave {
    const { n, flat, blocked, wet, cellStart, nodeY, nodeCell, edgeStart, edgeTo, edgeCost } = this;
    return { n, boxes: this.boxCount, flat, blocked, wet, cellStart, nodeY, nodeCell, edgeStart, edgeTo, edgeCost };
  }

  /** Mảng nháp cho việc tìm đường. */
  private searchArrays() {
    const M = this.nodeY.length;
    this.g = new Float32Array(M);
    this.f = new Float32Array(M);
    this.parent = new Int32Array(M);
    this.state = new Uint8Array(M);
    this.seen = new Uint32Array(M);
    this.heap = new Int32Array(Math.max(1, this.edgeTo.length + M));
  }

  /** Độ cao đứng thật tại (x, z) khi đứng từ độ cao h: thân hộp đứng trên mặt cao nhất dưới chân, tự bước lên bậc thấp. */
  private settle(x: number, z: number, h: number): number {
    for (let it = 0; it < 4; it++) {
      let best = h;
      for (const b of this.near[this.cellOf(x, z)]) {
        if (!(x + BODY_R > b.minX && x - BODY_R < b.maxX && z + BODY_R > b.minZ && z - BODY_R < b.maxZ)) continue;
        if (b.minY > h + STEP_HEIGHT) continue;
        const top = b.ramp && walkableRamp(b) ? topIn(b, x, z, BODY_R) : b.maxY;
        if (this.covered(b, top, x, z)) continue;
        if (top > best && top <= h + STEP_HEIGHT) best = top;
      }
      if (best === h) return h;
      h = best;
    }
    return h;
  }

  /** Mặt đứng tại (x, z) đi từ độ cao hPrev: cao nhất không quá một bậc trên hPrev; -Infinity nếu không có gì dưới (rơi xa hơn MAX_DROP). */
  private supportAt(x: number, z: number, hPrev: number): number {
    let best = 0 >= hPrev - MAX_DROP && 0 <= hPrev + STEP_HEIGHT ? 0 : -Infinity;
    for (const b of this.near[this.cellOf(x, z)]) {
      if (!(x + BODY_R > b.minX && x - BODY_R < b.maxX && z + BODY_R > b.minZ && z - BODY_R < b.maxZ)) continue;
      const top = b.ramp && walkableRamp(b) ? topIn(b, x, z, BODY_R) : b.maxY;
      // Mặt đang đứng (cùng độ cao) vẫn đỡ chân dù có vật đặt lên chạm thân (thùng trên mặt cầu, lan can mép cầu):
      // vật đó chặn đường (clear), không làm mặt cầu biến mất để "rơi xuyên" xuống dưới
      const same = Math.abs(top - hPrev) < 0.01;
      if (top <= hPrev + STEP_HEIGHT && top >= hPrev - MAX_DROP && top > best && (same || !this.covered(b, top, x, z))) best = top;
    }
    return best;
  }

  /**
   * Mặt trên của b bị khối khác đặt chồng lên (hộp sát hình cắt thành nhiều lát xếp chồng: bồn hoa, xe…):
   * không phải mặt đứng được, như moveCharacter không cho bước lên lát dưới khi lát trên còn chắn.
   */
  private covered(b: AABB, _top: number, x: number, z: number): boolean {
    const list = this.onTop.get(b);
    if (!list) return false;
    if (list.length <= COVER_SCAN) {
      for (const o of list) if (x + BODY_R > o.minX && x - BODY_R < o.maxX && z + BODY_R > o.minZ && z - BODY_R < o.maxZ) return true;
      return false;
    }
    // Mặt lớn có rất nhiều vật đặt lên (nền phố Đà Nẵng: hàng trăm): chỉ xét các vật đã chia sẵn theo ô này
    const here = this.onTopCells.get(b)?.get(this.cellOf(x, z));
    if (here) for (const o of here) if (x + BODY_R > o.minX && x - BODY_R < o.maxX && z + BODY_R > o.minZ && z - BODY_R < o.maxZ) return true;
    return false;
  }

  /** Đứng ở độ cao h tại (x, z) không vướng gì (quanh thân nới thêm bán kính an toàn). */
  private clear(x: number, z: number, h: number): boolean {
    const p = this.pad;
    for (const b of this.near[this.cellOf(x, z)]) {
      if (!(x + p > b.minX && x - p < b.maxX && z + p > b.minZ && z - p < b.maxZ)) continue;
      if (b.minY >= h + BODY_H) continue;
      const top = b.ramp ? topIn(b, x, z, p) : b.maxY;
      if (top > h + STEP_HEIGHT) return false;
    }
    return true;
  }

  /**
   * Rơi thẳng xuống tại (x, z) từ mặt cao `from` xuống mặt `to`: cột thân người (bán kính thật) không quệt hộp nào
   * (mép cầu, lan can… bên cạnh khe hẹp hơn thân người — chỉ xét chỗ đáp thì tưởng lọt khe).
   */
  private fallClear(x: number, z: number, to: number, from: number): boolean {
    for (const b of this.near[this.cellOf(x, z)]) {
      if (!(x + BODY_R > b.minX && x - BODY_R < b.maxX && z + BODY_R > b.minZ && z - BODY_R < b.maxZ)) continue;
      const top = b.ramp ? topIn(b, x, z, BODY_R) : b.maxY;
      if (b.minY >= from + BODY_H || top <= to + STEP_HEIGHT) continue;
      return false;
    }
    return true;
  }

  /**
   * Đi bộ thẳng từ (ax, az) ở độ cao ha tới (bx, bz), lấy mẫu `samples` bước / mét.
   * Trả về độ cao tới nơi và có phải nhảy xuống không; null nếu vướng / không đi được.
   */
  private trace(ax: number, az: number, ha: number, bx: number, bz: number, samples: number): { y: number; drop: boolean } | null {
    const dx = bx - ax, dz = bz - az;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) * samples));
    let h = ha, drop = false;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps, x = ax + dx * t, z = az + dz * t;
      const y = this.supportAt(x, z, h);
      if (y === -Infinity) return null;
      if (y < h - SNAP_DOWN) {
        drop = true;
        if (!this.fallClear(x, z, y, h)) return null;
      }
      h = this.settle(x, z, y);
      if (!this.clear(x, z, h)) return null;
    }
    if (h - ha > CLIMB_CHECK && !this.climbable(ax, az, ha, bx, bz)) return null;
    return { y: h, drop };
  }

  /**
   * Lên cao hơn một bậc: dò lại từng 4 cm đúng luật bước của nhân vật (stepUp trong collision.ts), mỗi bậc phải đứng lọt cả
   * thân rồi mới lên bậc kế. Kệ hàng, vách nhiều tấm chồng nhau thì nhân vật không leo được, mà `settle` lại coi là cầu
   * thang: bot nhận đường đó là đứng kẹt dưới chân kệ (chơi thử 2027-01-02, chợ Thành Phố).
   */
  private climbable(ax: number, az: number, ha: number, bx: number, bz: number): boolean {
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.04);
    let h = ha;
    for (let s = 1; s <= steps; s++) {
      const x = ax + ((bx - ax) * s) / steps, z = az + ((bz - az) * s) / steps, from = h;
      for (let k = 0; ; k++) {
        const top = this.blockTop(x, z, h);
        if (top === -Infinity) break;
        if (k > 4 || top - from > STEP_HEIGHT || (k > 0 && top - h > 0.1)) return false;
        h = top;
      }
      const y = this.supportAt(x, z, h - STEP_HEIGHT + 0.01);
      if (y > -Infinity && y < h) h = y;
    }
    return true;
  }

  /** Mặt trên cao nhất của các khối chạm thân người đứng ở độ cao h; -Infinity nếu không vướng gì. */
  private blockTop(x: number, z: number, h: number): number {
    let best = -Infinity;
    for (const b of this.near[this.cellOf(x, z)]) {
      if (!(x + BODY_R > b.minX && x - BODY_R < b.maxX && z + BODY_R > b.minZ && z - BODY_R < b.maxZ) || b.minY >= h + BODY_H) continue;
      const top = b.ramp && walkableRamp(b) ? topIn(b, x, z, BODY_R) : b.maxY;
      if (top > h + 1e-3 && top > best) best = top;
    }
    return best;
  }

  cellOf(x: number, z: number): number {
    const i = Math.min(this.n - 1, Math.max(0, Math.floor((x - this.origin) / this.res)));
    const j = Math.min(this.n - 1, Math.max(0, Math.floor((z - this.origin) / this.res)));
    return j * this.n + i;
  }

  centerOf(idx: number) {
    const i = idx % this.n, j = Math.floor(idx / this.n);
    return { x: this.origin + (i + 0.5) * this.res, z: this.origin + (j + 0.5) * this.res };
  }

  /** Nút của ô c có độ cao gần y nhất (y bỏ trống: nút thấp nhất); -1 nếu ô không có nút. */
  nodeAt(c: number, y?: number): number {
    const s = this.cellStart[c], e = this.cellStart[c + 1];
    if (s === e) return -1;
    if (y === undefined) return s;
    let best = s, bestD = Infinity;
    for (let u = s; u < e; u++) {
      // Đang đứng trên một mặt: ưu tiên mặt ngay dưới chân hơn mặt phía trên đầu
      const d = this.nodeY[u] > y + STEP_HEIGHT ? (this.nodeY[u] - y) * 3 : Math.abs(this.nodeY[u] - y);
      if (d < bestD) { bestD = d; best = u; }
    }
    return best;
  }

  /** Độ cao mọi chỗ đứng trong ô chứa (x, z) (mặt đất, tầng trên…), thấp tới cao. */
  heightsAt(x: number, z: number): number[] {
    const c = this.cellOf(x, z), out: number[] = [];
    for (let u = this.cellStart[c]; u < this.cellStart[c + 1]; u++) out.push(this.nodeY[u]);
    return out;
  }

  /** Độ cao mặt đứng của nút. */
  heightOf(node: number) { return this.nodeY[node]; }

  /** Ô (x, z) có chỗ đứng được không; có y: chỗ đứng ở gần độ cao y (cùng tầng). */
  isFree(x: number, z: number, y?: number) {
    const c = this.cellOf(x, z);
    if (y === undefined) return !this.blocked[c];
    const u = this.nodeAt(c, y);
    return u >= 0 && Math.abs(this.nodeY[u] - y) <= SNAP_DOWN + 0.3;
  }

  /** Ô có chỗ đứng gần nhất (tìm theo vòng); có y: ưu tiên ô có chỗ đứng cùng tầng. */
  nearestFree(x: number, z: number, y?: number): number {
    const ok = (k: number) => !this.blocked[k] && (y === undefined || Math.abs(this.nodeY[this.nodeAt(k, y)] - y) <= SNAP_DOWN + 0.3);
    const c = this.cellOf(x, z);
    if (ok(c)) return c;
    const ci = c % this.n, cj = Math.floor(c / this.n);
    let fallback = -1;
    for (let rad = 1; rad < 12; rad++) {
      let best = -1, bestD = Infinity;
      for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue;
        const k = j * this.n + i;
        if (this.blocked[k]) continue;
        if (fallback < 0) fallback = k;
        if (!ok(k)) continue;
        const d = di * di + dj * dj;
        if (d < bestD) { bestD = d; best = k; }
      }
      if (best >= 0) return best;
    }
    return fallback >= 0 ? fallback : c;
  }

  /** Đường thẳng giữa 2 điểm có đi bộ được không (lấy mẫu dày). Có ay: đi từ độ cao ay, tới nơi phải ở gần by. */
  walkable(ax: number, az: number, bx: number, bz: number, ay?: number, by?: number): boolean {
    if (this.flat || ay === undefined) {
      const dx = bx - ax, dz = bz - az;
      const len = Math.hypot(dx, dz);
      const steps = Math.ceil(len / (this.res * 0.35));
      for (let s = 0; s <= steps; s++) {
        const t = steps === 0 ? 0 : s / steps;
        if (this.blocked[this.cellOf(ax + dx * t, az + dz * t)]) return false;
      }
      return true;
    }
    const r = this.trace(ax, az, ay, bx, bz, 3);
    return !!r && !r.drop && (by === undefined || Math.abs(r.y - by) < 0.3);
  }

  /**
   * Khoảng cách đi bộ (m, theo lưới) từ chỗ đứng gần (tx, tz) tới mọi nút — Dijkstra một lần, dùng lại mãi
   * (lưới không đổi). Tính theo chiều cạnh đi ra từ đích nên coi như hai chiều; đủ cho việc so xa gần
   * (đọc hướng đi). Nút không tới được: Infinity. Tra bằng `distanceAt`.
   */
  distanceField(tx: number, tz: number, ty?: number): Float32Array {
    const N = this.nodeY.length, dist = new Float32Array(N).fill(Infinity);
    const src = this.nodeAt(this.nearestFree(tx, tz, ty), ty);
    if (src < 0) return dist;
    // Đống nhị phân có phần tử trùng (bỏ phần tử cũ khi lấy ra): đủ chỗ cho mọi lần nới cạnh
    let heap = new Int32Array(Math.max(16, N)), hd = new Float32Array(heap.length), size = 0;
    const push = (k: number, d: number) => {
      if (size === heap.length) {
        const h2 = new Int32Array(size * 2), d2 = new Float32Array(size * 2);
        h2.set(heap); d2.set(hd); heap = h2; hd = d2;
      }
      let i = size++;
      heap[i] = k; hd[i] = d;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (hd[p] <= hd[i]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]]; [hd[p], hd[i]] = [hd[i], hd[p]]; i = p;
      }
    };
    dist[src] = 0; push(src, 0);
    while (size > 0) {
      const u = heap[0], du = hd[0];
      size--; heap[0] = heap[size]; hd[0] = hd[size];
      for (let i = 0; ;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < size && hd[l] < hd[m]) m = l;
        if (r < size && hd[r] < hd[m]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]]; [hd[m], hd[i]] = [hd[i], hd[m]]; i = m;
      }
      if (du > dist[u]) continue;
      for (let e = this.edgeStart[u]; e < this.edgeStart[u + 1]; e++) {
        const k = this.edgeTo[e], nd = du + this.edgeCost[e] * this.res;
        if (nd < dist[k]) { dist[k] = nd; push(k, nd); }
      }
    }
    return dist;
  }

  /** Tra bảng `distanceField` ở chỗ đứng gần (x, z) nhất (cùng tầng nếu có y). */
  distanceAt(field: Float32Array, x: number, z: number, y?: number): number {
    const u = this.nodeAt(this.nearestFree(x, z, y), y);
    return u < 0 ? Infinity : field[u];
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

  /**
   * Tìm đường A*; trả về danh sách điểm (đã làm mượt, có độ cao mặt đứng), không gồm điểm xuất phát.
   * sy: độ cao chân lúc xuất phát; ty: độ cao điểm đến (bỏ trống: tầng thấp nhất ở đó, thường là mặt đất).
   * avoid: vùng tròn nên tránh (đi qua tốn gấp `avoidCost` lần) — vd. tìm lối thứ hai không trùng lối đã có.
   * maxLen: chỉ cần đoạn đầu dài chừng này (nhìn dọc đường, điểm rút…): dừng làm mượt khi đã đủ dài —
   * đoạn trả về giống hệt phần đầu của đường đầy đủ (làm mượt đi từ đầu tới cuối), chỉ bỏ phần sau.
   */
  findPath(sx: number, sz: number, tx: number, tz: number, sy?: number, ty?: number,
    avoid?: { x: number; z: number; r: number }[], avoidCost = 8, maxLen = Infinity): NavPoint[] | null {
    const sc = this.nearestFree(sx, sz, sy), gc = this.nearestFree(tx, tz, ty);
    const start = this.nodeAt(sc, sy ?? 0), goal = this.nodeAt(gc, ty);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [{ x: tx, z: tz, y: this.nodeY[goal] }];
    // Câu hỏi y hệt đã gặp (vd. góc canh từ cùng một chỗ đứng qua các vòng): trả bản sao kết quả cũ
    const key = avoid ? null : `${sx},${sz},${tx},${tz},${sy},${ty},${maxLen}`;
    if (key !== null) {
      const hit = this.memo.get(key);
      if (hit !== undefined) {
        this.memo.delete(key); this.memo.set(key, hit);   // mới dùng: xếp cuối (bỏ cái lâu không dùng trước)
        return hit && hit.map((q) => ({ ...q }));
      }
    }
    const t0 = performance.now();
    const out = this.search(start, goal, gc, sx, sz, tx, tz, avoid, avoidCost, maxLen);
    this.spentMs += performance.now() - t0;
    if (key !== null) {
      this.memo.set(key, out && out.map((q) => ({ ...q })));
      if (this.memo.size > NAV_MEMO) this.memo.delete(this.memo.keys().next().value!);
    }
    return out;
  }

  /** A* từ nút start tới nút goal rồi làm mượt (phần thân của findPath). */
  private search(start: number, goal: number, gc: number, sx: number, sz: number, tx: number, tz: number,
    avoid: { x: number; z: number; r: number }[] | undefined, avoidCost: number, maxLen: number): NavPoint[] | null {
    const n = this.n;
    if (++this.searchId >= 0xffffffff) { this.seen.fill(0); this.searchId = 1; }
    const sid = this.searchId, seen = this.seen, state = this.state;
    const stOf = (u: number) => (seen[u] === sid ? state[u] : 0);
    this.heapSize = 0;
    const gi = gc % n, gj = Math.floor(gc / n), gy = this.nodeY[goal];
    const hfn = (u: number) => {
      const k = this.nodeCell[u];
      const dx = Math.abs((k % n) - gi), dz = Math.abs(Math.floor(k / n) - gj);
      return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz) + Math.abs(this.nodeY[u] - gy) * 0.5;
    };
    this.g[start] = 0;
    this.f[start] = hfn(start);
    this.parent[start] = -1;
    seen[start] = sid; state[start] = 1;
    this.push(start);
    let found = false;
    while (this.heapSize > 0) {
      const cur = this.pop();
      if (stOf(cur) === 2) continue;
      state[cur] = 2;
      if (cur === goal) { found = true; break; }
      for (let e = this.edgeStart[cur]; e < this.edgeStart[cur + 1]; e++) {
        const k = this.edgeTo[e];
        const sk = stOf(k);
        if (sk === 2) continue;
        let ng = this.g[cur] + this.edgeCost[e];
        if (avoid) {
          // Tâm ô (như centerOf, không tạo đối tượng mới mỗi cạnh)
          const kc = this.nodeCell[k], cx = this.origin + ((kc % n) + 0.5) * this.res, cz = this.origin + (Math.floor(kc / n) + 0.5) * this.res;
          for (const a of avoid) if ((cx - a.x) ** 2 + (cz - a.z) ** 2 < a.r * a.r) { ng += this.edgeCost[e] * (avoidCost - 1); break; }
        }
        if (sk === 1 && ng >= this.g[k]) continue;
        this.g[k] = ng;
        this.f[k] = ng + hfn(k);
        this.parent[k] = cur;
        seen[k] = sid; state[k] = 1;
        this.push(k);
      }
    }
    if (!found) return null;
    const nodes: number[] = [];
    for (let u = goal; u !== -1; u = this.parent[u]) nodes.push(u);
    nodes.reverse();
    const pts: NavPoint[] = nodes.map((u) => ({ ...this.centerOf(this.nodeCell[u]), y: this.nodeY[u] }));
    if (this.isFree(tx, tz, gy)) pts[pts.length - 1] = { x: tx, z: tz, y: gy };
    // wetAt[k]: số điểm dưới nước trong pts[0..k] (đoạn i..k của đường gốc có lội thì đi thẳng qua nước được)
    const wetAt = new Int32Array(pts.length);
    nodes.forEach((u, k) => { wetAt[k] = (k ? wetAt[k - 1] : 0) + this.wet[this.nodeCell[u]]; });
    // Làm mượt: bỏ các điểm có thể đi thẳng qua (cùng tầng, không phải nhảy xuống), không cắt tắt qua nước
    const out: NavPoint[] = [];
    let anchor: NavPoint = { x: sx, z: sz, y: this.nodeY[start] };
    let i = 0, len = 0;
    while (i < pts.length && len < maxLen) {
      // Điểm xa nhất đi thẳng tới được: thử điểm xa nhất trước, không được thì tìm nhị phân (≈6 lần dò
      // thay vì lùi từng điểm tới 40 lần); điểm chọn luôn được dò đi thẳng được thật.
      const far = Math.min(pts.length - 1, i + 40);
      const ok = (k: number) => this.walkable(anchor.x, anchor.z, pts[k].x, pts[k].z, anchor.y, pts[k].y)
        && (wetAt[k] - wetAt[i] > 0 || !this.crossesWater(anchor.x, anchor.z, pts[k].x, pts[k].z));
      let j = far;
      if (far > i && !ok(far)) {
        let lo = i, hi = far;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ok(mid)) lo = mid; else hi = mid; }
        j = lo;
      }
      out.push(pts[j]);
      len += Math.hypot(pts[j].x - anchor.x, pts[j].z - anchor.z);
      anchor = pts[j];
      i = j + 1;
    }
    return out;
  }

  /** Đoạn thẳng (ax, az) → (bx, bz) đi qua ô dưới nước nào không (dò mỗi nửa ô). */
  private crossesWater(ax: number, az: number, bx: number, bz: number): boolean {
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) * 2));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      if (this.wet[this.cellOf(ax + (bx - ax) * t, az + (bz - az) * t)]) return true;
    }
    return false;
  }

  /** Độ dài đường đi (để AI so sánh). */
  static pathLength(sx: number, sz: number, path: { x: number; z: number }[]) {
    let len = 0, px = sx, pz = sz;
    for (const q of path) { len += Math.hypot(q.x - px, q.z - pz); px = q.x; pz = q.z; }
    return len;
  }
}

/** Dốc đủ thoải để đi bộ lên. */
function walkableRamp(b: AABB): boolean {
  const run = b.ramp!.axis === 'x' ? b.maxX - b.minX : b.maxZ - b.minZ;
  return (b.maxY - b.minY) / run <= MAX_SLOPE;
}
