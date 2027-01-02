import type { AABB } from '../../world/collision';
import { room, toRoom, toWorld } from '../../world/kheVong/layout';
import { fwd, type P2Like } from './strikes';

/** Một khối của thân boss: [x0, y0, z0, x1, y1, z1] quanh chỗ đứng, mặt boss nhìn về −Z (như BOSS_BODY). */
export type Hull = readonly [number, number, number, number, number, number];
/** Vật cản: hình chữ nhật trên mặt sàn, từ `lo` tới `hi` mét. */
interface Block { x0: number; z0: number; x1: number; z1: number; lo: number; hi: number; /** Mỏm đá mọc ra từ vách: giữ khoảng cách như với vách. */ crag?: boolean; /** Đạo cụ câu đố. */ prop?: boolean; /** Món của việc riêng: lối đi chừa cả vật boss kéo theo, quay quanh người. */ job?: boolean }
/** Hình thật cao hơn hộp va chạm: tre, mái nhà, vách đá trên ụ góc sân; ao sen tính tới tay vịn lan can. */
const TALL: Record<string, number> = { bamboo: 5.5, shed: 4.8, rock: 9, pool: 1.5 };
/** Thấp hơn chừng này thì boss bước lên được. */
const STEP = 0.7;
/** Thân boss cách vách sân ít nhất chừng này: vách đá thật lồi lõm quanh mép sân. */
const RIM = 0.35;
const CELL = 1;
/** Vật cao từ chừng này trở lên thì chặn được chiêu bắn thẳng. */
const COVER = 1.9;
/** Nhà, tường, vách đá cao từ chừng này: lối đi thoáng chừa thêm `BERTH` mét. */
const HIGH = 3, BERTH = 1;
/** Chóp cánh, vạt áo lướt qua đầu cột câu đố thấp hơn chừng này mét thì coi như lọt. */
const SKIM = 0.8;

/**
 * Chỗ đứng của boss trong một sân: đẩy thân ra khỏi vật che, dò cú lao bằng cả thân, tìm đường đủ rộng và chỗ trống để đáp hoặc ngã xuống.
 * Chỉ đọc dữ liệu sân nên kiểm được bằng test, không cần trình duyệt.
 */
export class BossRoom {
  private fixed: Block[] = []; private live: AABB[] = []; private x0: number; private x1: number; private z0: number; private z1: number;
  private grids = new Map<number, Uint8Array>(); private sig = ''; private slim = 0; private tail = 0; private w: number; private d: number; private org: P2Like;
  /** `extra`: vật đặc thay đổi theo trận (đạo cụ), dạng tâm và bán kính. */
  constructor(readonly stage: number, boxes: readonly AABB[], private floor: (x: number, z: number) => number, private extra: () => readonly { x: number; z: number; r: number; top: number; job?: boolean }[] = () => []) {
    const r = room(stage), a = toWorld(stage, 0, 0), b = toWorld(stage, r.width, r.depth);
    this.x0 = Math.min(a.x, b.x); this.x1 = Math.max(a.x, b.x); this.z0 = Math.min(a.z, b.z); this.z1 = Math.max(a.z, b.z); this.w = Math.ceil(r.width / CELL); this.d = Math.ceil(r.depth / CELL); this.org = { x: this.x0, z: this.z0 };
    for (const p of r.pieces) if (p.kind === 'solid' || p.name === 'pool') { const c = toWorld(stage, p.x, p.y); this.fixed.push({ x0: c.x - p.w / 2, x1: c.x + p.w / 2, z0: c.z - p.d / 2, z1: c.z + p.d / 2, lo: Math.max(0, p.top - p.thick), hi: Math.max(p.top, TALL[p.name] ?? 0), crag: p.name === 'rock' }); }
    // Thùng đạn, máy: hộp lên xuống theo trận nên đọc lại độ cao mỗi lần hỏi
    this.live = boxes.filter((q) => q.kind === 'crate' && q.minX < this.x1 && q.maxX > this.x0 && q.minZ < this.z1 && q.maxZ > this.z0 && !this.fixed.some((f) => Math.abs(f.x0 - q.minX) < 0.01 && Math.abs(f.z0 - q.minZ) < 0.01));
  }
  private blocks(but?: P2Like): Block[] {
    const out = this.fixed.slice();
    for (const q of this.live) if (q.maxY > 0) out.push({ x0: q.minX, x1: q.maxX, z0: q.minZ, z1: q.maxZ, lo: q.minY, hi: q.maxY });
    for (const e of this.extra()) if (!but || Math.hypot(e.x - but.x, e.z - but.z) > 0.1) out.push({ x0: e.x - e.r, x1: e.x + e.r, z0: e.z - e.r, z1: e.z + e.r, lo: 0, hi: e.top, prop: true, job: e.job });
    return out;
  }
  /**
   * Phải dời thân bao xa thì hết chạm: quãng dời, và chỗ chìm sâu nhất trước khi dời.
   * `slack`: bỏ qua phần chìm nông hơn chừng này mét.
   */
  push(hulls: readonly Hull[], x: number, z: number, yaw: number, y = this.floor(x, z), slack = 0, list = this.blocks()): { x: number; z: number; deep: number } {
    const c = Math.cos(yaw), s = Math.sin(yaw), ox = x, oz = z, X = x, Z = z; let deep = 0;
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (const h of hulls) {
        const mx = (h[0] + h[3]) / 2, mz = (h[2] + h[5]) / 2, hx = Math.max(0.05, (h[3] - h[0]) / 2 - slack), hz = Math.max(0.05, (h[5] - h[2]) / 2 - slack), ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
        const at = () => ({ x: x + mx * c + mz * s, z: z - mx * s + mz * c });
        const shift = (dx: number, dz: number) => { x += dx; z += dz; moved = true; if (!pass) deep = Math.max(deep, Math.hypot(dx, dz)); };
        // Mép sân
        let q = at(); const wx = Math.max(0, this.x0 + RIM - (q.x - ex)) - Math.max(0, q.x + ex - (this.x1 - RIM)), wz = Math.max(0, this.z0 + RIM - (q.z - ez)) - Math.max(0, q.z + ez - (this.z1 - RIM));
        if (Math.abs(wx) > 1e-3 || Math.abs(wz) > 1e-3) shift(wx, wz);
        for (const b of list) {
          if (b.hi - y < STEP || h[1] + y > b.hi - (b.prop ? SKIM : 0.1) || h[4] + y < b.lo) continue;
          q = at(); const bx = (b.x0 + b.x1) / 2, bz = (b.z0 + b.z1) / 2, rx = (b.x1 - b.x0) / 2, rz = (b.z1 - b.z0) / 2;
          if (Math.abs(q.x - bx) >= ex + rx || Math.abs(q.z - bz) >= ez + rz) continue;
          // Bốn trục tách; chiều đẩy lấy theo chỗ đứng của boss so với vật, để đầu thò qua vật mỏng vẫn rút về đúng phía
          let best = Infinity, px = 0, pz = 0, free = false;
          for (const [ax, az, half] of [[1, 0, ex + rx], [0, 1, ez + rz], [c, -s, hx + Math.abs(c) * rx + Math.abs(s) * rz], [s, c, hz + Math.abs(s) * rx + Math.abs(c) * rz]] as const) {
            const gap = (q.x - bx) * ax + (q.z - bz) * az; if (Math.abs(gap) >= half) { free = true; break; }
            const side = Math.sign((X - bx) * ax + (Z - bz) * az) || 1, need = half - gap * side;
            if (need < best) { best = need; px = ax * side; pz = az * side; }
          }
          if (!free && best > 1e-3) shift(px * best, pz * best);
        }
      }
      if (!moved) break;
    }
    return { x: x - ox, z: z - oz, deep };
  }
  /** Thân đặt ở đây có trống không. */
  fits(hulls: readonly Hull[], x: number, z: number, yaw: number, slack = 0.1): boolean { return this.push(hulls, x, z, yaw, undefined, slack).deep < 0.02; }
  /** Chỗ trống gần (x, z) nhất cho thân quay hướng này; không tìm ra trong `far` mét thì trả chỗ đỡ chìm nhất. */
  clear(hulls: readonly Hull[], x: number, z: number, yaw: number, far = 8, /** Nền dưới cả thân phải cùng một mức. */ flat = false): P2Like {
    const list = this.blocks(), deep = (px: number, pz: number) => this.push(hulls, px, pz, yaw, undefined, 0.05, list).deep + (flat && !this.level(hulls, px, pz, yaw) ? 1 : 0), p = this.push(hulls, x, z, yaw, undefined, 0, list);
    if (Math.hypot(p.x, p.z) <= far && deep(x + p.x, z + p.z) < 0.02) return { x: x + p.x, z: z + p.z };
    let best = { x, z }, least = deep(x, z);
    for (let r = 0.5; r <= far && least >= 0.02; r += 0.5) for (let i = 0, n = Math.max(8, Math.ceil(r * 6)); i < n; i++) { const a = (i / n) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, v = deep(px, pz); if (v < least - 1e-6) { least = v; best = { x: px, z: pz }; if (v < 0.02) break; } }
    return best;
  }
  /** Bốn góc và tâm của các khối nằm trên cùng một mức nền. */
  private level(hulls: readonly Hull[], x: number, z: number, yaw: number): boolean {
    const c = Math.cos(yaw), s = Math.sin(yaw), y = this.floor(x, z);
    return hulls.every((h) => [[h[0], h[2]], [h[3], h[2]], [h[0], h[5]], [h[3], h[5]], [(h[0] + h[3]) / 2, h[2]], [(h[0] + h[3]) / 2, h[5]]].every(([lx, lz]) => Math.abs(this.floor(x + lx * c + lz * s, z - lx * s + lz * c) - y) < 0.1));
  }
  /** Chiêu bắn thẳng rộng `w` đi được bao xa trước khi gặp vật che cao quá đầu người hoặc vách sân. */
  beam(from: P2Like, yaw: number, max: number, w: number): number {
    const f = fwd(yaw), h: Hull[] = [[-w * 0.3, 1.9, -0.1, w * 0.3, 2.1, 0.1]], list = this.blocks().filter((b) => b.hi >= COVER);
    for (let s = 0.25; s <= max; s += 0.25) if (this.push(h, from.x + f.x * s, from.z + f.z * s, yaw, 0, 0, list).deep > 0) return Math.max(1, s);
    return max;
  }
  /**
   * Chỗ gục cho phim: gần chỗ đang đứng, cả thân nằm gọn trên một mức nền, trước mặt còn trống cho máy quay.
   * Chấm điểm bằng mét phải dời: xoay 1 rad tính `turn`, trước mặt bí hoàn toàn trong `see` mét tính `blind`. Không chỗ nào nằm gọn trong `far` mét thì trả null.
   */
  bed(hull: Hull, from: P2Like, yaw: number, far: number, view: { see: number; blind: number; turn: number }): { x: number; z: number; yaw: number } | null {
    const S = 0.5, w = Math.ceil((this.x1 - this.x0) / S), d = Math.ceil((this.z1 - this.z0) / S), wall = new Uint8Array(w * d), list = this.blocks();
    // Ô nào có vật cao từ ngang hông thì vừa che máy quay vừa vướng thân nằm
    for (const b of list) if (b.hi >= 1.1 && b.lo < 3) for (let j = Math.max(0, Math.floor((b.z0 - this.z0) / S)); j < d && this.z0 + j * S < b.z1; j++) for (let i = Math.max(0, Math.floor((b.x0 - this.x0) / S)); i < w && this.x0 + i * S < b.x1; i++) wall[j * w + i] = 1;
    const shut = (x: number, z: number) => { const i = Math.floor((x - this.x0) / S), j = Math.floor((z - this.z0) / S); return i < 0 || j < 0 || i >= w || j >= d || !!wall[j * w + i]; };
    const lies = (x: number, z: number, c: number, s: number) => { for (let k = 0; k <= 4; k++) for (let l = 0; l <= 4; l++) { const lx = hull[0] + 0.3 + ((hull[3] - hull[0] - 0.6) * k) / 4, lz = hull[2] + 0.3 + ((hull[5] - hull[2] - 0.6) * l) / 4; if (shut(x + lx * c + lz * s, z - lx * s + lz * c)) return false; } return true; };
    // Bảy tia trước mặt: tia nào bị chặn cũng tính ít nhất nửa phần, vì vật ở xa vẫn che máy quay
    const blind = (x: number, z: number, a: number) => { let n = 0; for (let k = -3; k <= 3; k++) { const f = fwd(a + k * 0.32); for (let t = 1; t <= view.see; t += S) if (shut(x + f.x * t, z + f.z * t)) { n += 1 - t / view.see / 2; break; } } return n / 7; };
    let best: { x: number; z: number; yaw: number } | null = null, least = Infinity;
    for (let r = 0; r <= far && r < least; r++) for (let i = 0, n = r ? Math.ceil(r * 5) : 1; i < n; i++) {
      const u = (i / n) * Math.PI * 2, x = from.x + Math.sin(u) * r, z = from.z + Math.cos(u) * r;
      for (let k = 0; k < 16; k++) {
        const t = Math.ceil(k / 2) * (Math.PI / 8), cost = r + t * view.turn; if (cost >= least) break;
        const a = yaw + (k % 2 ? t : -t); if (!lies(x, z, Math.cos(a), Math.sin(a))) continue;
        const v = cost + blind(x, z, a) * view.blind; if (v >= least || !this.level([hull], x, z, a)) continue;
        const p = this.push([hull], x, z, a, undefined, 0.05, list); if (p.deep < 0.02) { least = v; best = { x, z, yaw: a }; }
      }
    }
    return best;
  }
  /** Lao thẳng theo `yaw` trước khi thân chạm vật hoặc mép sân; `but`: bỏ qua đạo cụ đặt ở đây. */
  run(hulls: readonly Hull[], from: P2Like, yaw: number, max: number, but?: P2Like): number {
    const f = fwd(yaw), list = this.blocks(but);
    for (let s = 0.25; s <= max; s += 0.25) { const x = from.x + f.x * s, z = from.z + f.z * s; if (this.push(hulls, x, z, yaw, undefined, 0.25, list).deep > 0.02) return s - 0.25; }
    return max;
  }
  // ── Giữ khoảng cách với vách sân ──
  private away(p: P2Like, b: Block): number { return Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.z0 - p.z, 0, p.z - b.z1)); }
  /** Tâm cách vách gần nhất bao nhiêu mét; mỏm đá ở góc sân cũng là vách. */
  rim(p: P2Like): number { return this.fixed.reduce((d, b) => (b.crag ? Math.min(d, this.away(p, b)) : d), Math.min(p.x - this.x0, this.x1 - p.x, p.z - this.z0, this.z1 - p.z)); }
  /** Tâm cách nhà, cột, tường cao gần nhất bao nhiêu mét (không tính vách). */
  tower(p: P2Like): number { return this.fixed.reduce((d, b) => (b.hi >= HIGH && !b.crag ? Math.min(d, this.away(p, b)) : d), Infinity); }
  /** Điểm gần nhất cách vách ít nhất `m` mét và cách nhà, cột cao ít nhất `t` mét; `r`: nửa bề rộng thân, để không chọn chỗ có vật thấp chiếm mất. */
  inward(p: P2Like, m: number, t = 0, r = 0): P2Like {
    const ok = (q: P2Like) => this.rim(q) >= m && (!t || this.tower(q) >= t); if (ok(p)) return { x: p.x, z: p.z };
    const n = this.near(this.grid(r, m, Math.max(0, t - r)), p); if (n < 0) return { x: p.x, z: p.z };
    const q = this.cell(n), k = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.1));
    for (let i = 1; i < k; i++) { const c = { x: p.x + ((q.x - p.x) * i) / k, z: p.z + ((q.z - p.z) * i) / k }; if (ok(c)) return c; }
    return q;
  }
  /** Đi thẳng được bao xa mà không áp vào vách gần hơn `m` mét; đang đứng trong dải sát vách thì chỉ được đi ra. */
  glide(from: P2Like, yaw: number, max: number, m: number): number {
    const f = fwd(yaw); let was = this.rim(from);
    for (let s = 0.25; s <= max; s += 0.25) { const d = this.rim({ x: from.x + f.x * s, z: from.z + f.z * s }); if (d < m && d < was - 1e-4) return s - 0.25; was = d; }
    return max;
  }
  // ── Đường đi đủ rộng cho thân ──
  /** Đo lại phần thân lách giữa các cột câu đố: khối nào nằm cao hơn đầu cột thì không tính vào bề rộng. */
  fitProps(hulls: readonly Hull[], /** Vật kéo theo, quay quanh người. */ trail: readonly Hull[] = []) {
    const list = this.extra(), wide = (a: readonly Hull[], top: number, least: number) => Math.max(least, ...a.filter((h) => h[1] <= top - SKIM).map((h) => Math.max(-h[0], h[3]))) + 0.1;
    this.slim = wide(hulls, Math.max(0, ...list.map((e) => e.top)), 1); this.tail = trail.length ? wide(trail, Math.max(0, ...list.filter((e) => e.job).map((e) => e.top)), 0) : 0;
  }
  private cell(n: number): P2Like { return { x: this.org.x + ((n % this.w) + 0.5) * CELL, z: this.org.z + (((n / this.w) | 0) + 0.5) * CELL }; }
  /** `m`: tâm phải cách vách sân chừng này mét; `tall`: chừa thêm chừng này quanh nhà, tường cao. Cả hai là 0: chỉ cần lọt thân. */
  private grid(r: number, m = 0, tall = m ? BERTH : 0): Uint8Array {
    // Đạo cụ, thùng đạn cũng chắn đường; chúng đổi theo trận nên vật nào hiện, mất thì dựng lại lưới
    const props = r ? this.blocks().slice(this.fixed.length).filter((b) => b.hi >= STEP && b.lo < HIGH) : [], sig = `${this.slim.toFixed(1)} ${this.tail.toFixed(1)} ` + props.map((b) => `${b.x0.toFixed(1)},${b.z0.toFixed(1)}`).join(' ');
    if (r && sig !== this.sig) { this.sig = sig; this.grids.clear(); }
    const key = Math.round(r * 10) + Math.round(m * 10) * 1000 + Math.round(tall * 10) * 1e6; let g = this.grids.get(key); if (g) return g;
    g = new Uint8Array(this.w * this.d); const list = [...this.fixed.filter((b) => b.hi >= STEP), ...props].map((b) => ({ ...b, r: b.crag ? Math.max(r, m) : b.prop && this.slim ? Math.max(Math.min(r, this.slim), b.job ? this.tail : 0) : r + (b.hi >= HIGH ? tall : 0) })), e = Math.max(r, m);
    for (let j = 0; j < this.d; j++) for (let i = 0; i < this.w; i++) { const x = this.org.x + (i + 0.5) * CELL, z = this.org.z + (j + 0.5) * CELL; if (x - e < this.x0 || x + e > this.x1 || z - e < this.z0 || z + e > this.z1) g[j * this.w + i] = 1; }
    // Mỗi vật chỉ tô các ô quanh nó: dựng lưới giữa trận không được làm khựng hình
    for (const b of list) for (let j = Math.max(0, Math.floor((b.z0 - b.r - this.org.z) / CELL)), j1 = Math.min(this.d - 1, Math.floor((b.z1 + b.r - this.org.z) / CELL)); j <= j1; j++) for (let i = Math.max(0, Math.floor((b.x0 - b.r - this.org.x) / CELL)), i1 = Math.min(this.w - 1, Math.floor((b.x1 + b.r - this.org.x) / CELL)); i <= i1; i++) if (this.away({ x: this.org.x + (i + 0.5) * CELL, z: this.org.z + (j + 0.5) * CELL }, b) < b.r) g[j * this.w + i] = 1;
    this.grids.set(key, g); return g;
  }
  private near(g: Uint8Array, p: P2Like): number {
    const ci = Math.max(0, Math.min(this.w - 1, Math.floor((p.x - this.org.x) / CELL))), cj = Math.max(0, Math.min(this.d - 1, Math.floor((p.z - this.org.z) / CELL))); let best = -1, least = Infinity;
    for (let r = 0; r < 14 && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (i < 0 || j < 0 || i >= this.w || j >= this.d || Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || g[j * this.w + i]) continue; const d = Math.hypot(this.org.x + (i + 0.5) * CELL - p.x, this.org.z + (j + 0.5) * CELL - p.z); if (d < least) { least = d; best = j * this.w + i; } }
    return best;
  }
  /** Hai chỗ nối thẳng được mà thân rộng `r` không chạm gì. */
  open(a: P2Like, b: P2Like, r: number, m = 0, tall?: number): boolean {
    const g = this.grid(r, m, tall), n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4);
    for (let k = 1; k <= n; k++) { const i = Math.floor((a.x + ((b.x - a.x) * k) / n - this.org.x) / CELL), j = Math.floor((a.z + ((b.z - a.z) * k) / n - this.org.z) / CELL); if (i < 0 || j < 0 || i >= this.w || j >= this.d || g[j * this.w + i]) return false; }
    return true;
  }
  /**
   * Các điểm rẽ từ a tới chỗ đứng được gần b nhất, cho thân có nửa bề rộng `r`; rỗng khi không có lối.
   * Sân chật không có lối nào giữ đủ `m` mét cả đường thì đi lối ít lấn vào dải sát vách nhất.
   */
  path(a: P2Like, b: P2Like, r: number, m = 0, tall?: number): P2Like[] {
    const free = this.grid(r, m, tall), out = this.route(free, a, b, (p, q) => this.open(p, q, r, m, tall)); if (out.length || !m) return out;
    const hard = this.grid(r), deep = this.grid(r, m * 0.7, 0), goal = this.near(free, b);
    return this.route(hard, a, goal < 0 ? b : this.cell(goal), (p, q) => this.open(p, q, r, m, tall), (n) => 1 + (free[n] ? 3 : 0) + (deep[n] ? 6 : 0));
  }
  /** `sees`: hai điểm nối thẳng được; `toll`: giá đi qua một ô, từ 1. */
  private route(g: Uint8Array, a: P2Like, b: P2Like, sees: (p: P2Like, q: P2Like) => boolean, toll: (n: number) => number = () => 1): P2Like[] {
    const from = this.near(g, a), to = this.near(g, b); if (from < 0 || to < 0) return [];
    const W = this.w, cost = new Float32Array(g.length).fill(Infinity), back = new Int32Array(g.length).fill(-1), ti = to % W, tj = (to / W) | 0, h = (n: number) => Math.hypot((n % W) - ti, ((n / W) | 0) - tj), heap: [number, number][] = [[h(from), from]]; cost[from] = 0;
    while (heap.length) {
      let o = 0; for (let k = 1; k < heap.length; k++) if (heap[k][0] < heap[o][0]) o = k;
      const [, n] = heap[o]; heap[o] = heap[heap.length - 1]; heap.pop(); if (n === to) break;
      const i = n % W, j = (n / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a2 = i + di, b2 = j + dj; if ((!di && !dj) || a2 < 0 || b2 < 0 || a2 >= W || b2 >= this.d) continue; const q = b2 * W + a2; if (g[q] || (di && dj && (g[j * W + a2] || g[b2 * W + i]))) continue; const v = cost[n] + Math.hypot(di, dj) * toll(q); if (v < cost[q] - 1e-4) { cost[q] = v; back[q] = n; heap.push([v + h(q), q]); } }
    }
    if (from !== to && back[to] < 0) return [];
    const cells: P2Like[] = []; for (let n = to; n >= 0; n = back[n]) cells.unshift(this.cell(n));
    const out: P2Like[] = []; let at: P2Like = cells[0]; for (let k = 1; k < cells.length; k++) if (!sees(at, cells[k])) { at = cells[k - 1]; out.push(at); }
    out.push(cells[cells.length - 1]); return out;
  }
  /** Toạ độ sân của một chỗ (cho công cụ đo). */
  local(p: P2Like) { return toRoom(this.stage, p.x, p.z); }
}
