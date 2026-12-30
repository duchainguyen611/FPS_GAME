export type BoxKind = 'wall' | 'crate' | 'car' | 'truck' | 'planter' | 'stall' | 'wood' | 'moto' | 'foliage' | 'boundary';

export interface AABB {
  minX: number; minY: number; minZ: number;
  maxX: number; maxY: number; maxZ: number;
  kind: BoxKind;
  /**
   * Dốc: khối đặc có mặt trên nghiêng, cao minY ở đầu thấp, maxY ở đầu cao.
   * axis: trục dốc chạy theo; up: 1 → càng về +axis càng cao, -1 → càng về −axis càng cao.
   */
  ramp?: { axis: 'x' | 'z'; up: 1 | -1 };
  /** Chỉ chặn người đi (mép hồ nước, phần trên nóc nhà): đạn, tầm nhìn, tiếng động đi qua. */
  noShot?: boolean;
  /** Chỉ chặn đạn / lựu (bộ hộp khoét sát hình nhà): người đi đã có hộp gốc của nhà chặn, bỏ qua khi tính di chuyển. */
  shotOnly?: boolean;
  /** Thanh ngang trên lối chui: đứng thì vướng, ngồi thì qua. Lưới đi của bot coi là lối đi được (bot tự ngồi khi qua). */
  crawl?: boolean;
}

// Danh sách hộp dùng cho di chuyển (bỏ hộp shotOnly), nhớ theo mảng hộp; mảng chỉ thêm phần tử nên so độ dài là đủ
const moveLists = new WeakMap<AABB[], { len: number; list: AABB[] }>();
function solidOf(boxes: AABB[]): AABB[] {
  let m = moveLists.get(boxes);
  if (!m || m.len !== boxes.length) { m = { len: boxes.length, list: boxes.filter((b) => !b.shotOnly) }; moveLists.set(boxes, m); }
  return m.list;
}

/** Độ cao mặt dốc tại (x, z) (đã kẹp trong phạm vi khối). */
export function rampY(b: AABB, x: number, z: number): number {
  const r = b.ramp!;
  const lo = r.axis === 'x' ? b.minX : b.minZ, hi = r.axis === 'x' ? b.maxX : b.maxZ;
  const p = r.axis === 'x' ? x : z;
  let t = (p - lo) / (hi - lo);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  if (r.up < 0) t = 1 - t;
  return b.minY + (b.maxY - b.minY) * t;
}

/** Mặt trên cao nhất của khối trong hình vuông (x ± r, z ± r): hộp → maxY, dốc → chỗ cao nhất của mặt nghiêng. */
export function topIn(b: AABB, x: number, z: number, r: number): number {
  if (!b.ramp) return b.maxY;
  const x0 = Math.max(b.minX, x - r), x1 = Math.min(b.maxX, x + r);
  const z0 = Math.max(b.minZ, z - r), z1 = Math.min(b.maxZ, z + r);
  const up = b.ramp.up > 0;
  return rampY(b, up ? x1 : x0, up ? z1 : z0);
}

/** Độ dốc lớn nhất đi bộ lên được (tan góc: 1 = 45°). */
export const MAX_SLOPE = 1;
/** Độ dốc (tan góc) của khối dốc. */
export function rampSlope(b: AABB): number {
  return (b.maxY - b.minY) / (b.ramp!.axis === 'x' ? b.maxX - b.minX : b.maxZ - b.minZ);
}

/** Pháp tuyến (đơn vị) của mặt dốc, hướng lên. */
export function rampNormal(b: AABB, out: Vec3): Vec3 {
  const r = b.ramp!;
  const run = r.axis === 'x' ? b.maxX - b.minX : b.maxZ - b.minZ;
  const k = (b.maxY - b.minY) / run * r.up;
  const len = Math.hypot(k, 1);
  out.x = r.axis === 'x' ? -k / len : 0;
  out.y = 1 / len;
  out.z = r.axis === 'z' ? -k / len : 0;
  return out;
}

/** Điểm (x, y, z) có nằm trong khối đặc không (dốc: dưới mặt nghiêng). */
export function insideSolid(b: AABB, x: number, y: number, z: number, pad = 0): boolean {
  if (x + pad <= b.minX || x - pad >= b.maxX || z + pad <= b.minZ || z - pad >= b.maxZ || y + pad <= b.minY) return false;
  return y - pad < (b.ramp ? topIn(b, x, z, pad) : b.maxY);
}

/**
 * Cắt khoảng [t0, t1] của tia bằng nửa không gian dưới mặt dốc. Trả về khoảng mới (t0 > t1: trượt);
 * enter = true nếu tia đi vào khối qua mặt dốc tại t0.
 */
function clipRamp(o: Vec3, d: Vec3, b: AABB, t0: number, t1: number): { t0: number; t1: number; enter: boolean } {
  const r = b.ramp!;
  const run = r.axis === 'x' ? b.maxX - b.minX : b.maxZ - b.minZ;
  const k = (b.maxY - b.minY) / run;
  const lo = r.axis === 'x' ? b.minX : b.minZ, hi = r.axis === 'x' ? b.maxX : b.maxZ;
  const po = r.axis === 'x' ? o.x : o.z, pd = r.axis === 'x' ? d.x : d.z;
  // f(p) = y − mặt dốc(p) ≤ 0 là bên trong
  const uo = r.up > 0 ? po - lo : hi - po, ud = r.up > 0 ? pd : -pd;
  const fo = o.y - b.minY - k * uo, fd = d.y - k * ud;
  let enter = false;
  if (Math.abs(fd) < 1e-9) { if (fo > 0) return { t0: 1, t1: 0, enter }; return { t0, t1, enter }; }
  const ts = -fo / fd;
  if (fd > 0) { if (ts < t1) t1 = ts; }
  else if (ts > t0) { t0 = ts; enter = true; }
  return { t0, t1, enter };
}

export interface Vec3 { x: number; y: number; z: number }

/** Bậc cao nhất nhân vật tự bước lên được (bậc cầu thang); dốc thoải đi lên được nhờ bước lên từng chút. */
export const STEP_HEIGHT = 0.45;

/** Vùng mặt đất thấp hơn 0 (hồ nước lội được): trong vùng, mặt đất ở độ cao `y` thay vì 0. */
/**
 * Vùng nước lội được. Hồ Hà Nội: đáy hồ y < 0 (hạ mặt đất trong ô). Kênh Đà Nẵng (cả map nâng 4 m, đáy kênh là hộp va
 * chạm): surf = độ cao mặt nước, không hạ mặt đất — chỉ để biết người đứng dưới mặt nước là đang lội.
 */
export interface Pit { minX: number; maxX: number; minZ: number; maxZ: number; y: number; surf?: number }
let pits: Pit[] = [];
/** Đặt các vùng nước lội được của bản đồ đang chơi (gọi khi dựng dữ liệu bản đồ). */
export function setPits(p: Pit[]) { pits = p; }
/** Các vùng nước lội được đang dùng (để lưu kèm bản đồ đã tính sẵn). */
export const getPits = (): Pit[] => pits;
/** Độ cao mặt đất tại (x, z): 0, hoặc đáy hồ nếu đứng trong vùng nước lội được. */
export function floorAt(x: number, z: number): number {
  for (const p of pits) if (p.surf === undefined && x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) return p.y;
  return 0;
}
/**
 * Lội nước (hồ Hà Nội): speedMul — tốc độ tối đa nhân hệ số này; stepInterval — giây giữa hai bước chân
 * (trên cạn 0,36: lội thì bước nặng, thưa hơn); enterLoud — độ to tiếng "tõm" khi bước từ bờ xuống nước.
 */
export const WADE = { speedMul: 0.6, stepInterval: 0.48, enterLoud: 0.8 };

/** (x, z) nằm trong vùng nước lội được (hồ Hà Nội…) — dưới nước không đặt bom được. */
export function underWater(x: number, z: number): boolean {
  return floorAt(x, z) < -0.1;
}

/** Đang lội nước (chân dưới mặt đất thường trong vùng hồ, hoặc dưới mặt nước kênh có surf). */
export function inWater(x: number, y: number, z: number): boolean {
  if (y < -0.15 && floorAt(x, z) < -0.1) return true;
  for (const p of pits) if (p.surf !== undefined && y < p.surf - 0.15 && x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) return true;
  return false;
}

export interface RayHit {
  t: number;
  nx: number; ny: number; nz: number;
  box: AABB | null; // null = mặt đất
}

/** Tia vs AABB (phương pháp slab). Trả về t vào hộp, hoặc -1. */
export function rayAABB(o: Vec3, d: Vec3, b: AABB, maxT: number, outN?: Vec3): number {
  let tmin = 0, tmax = maxT;
  let axis = -1, sign = 0;
  // X
  if (Math.abs(d.x) < 1e-9) { if (o.x < b.minX || o.x > b.maxX) return -1; }
  else {
    const inv = 1 / d.x;
    let t1 = (b.minX - o.x) * inv, t2 = (b.maxX - o.x) * inv, s = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
    if (t1 > tmin) { tmin = t1; axis = 0; sign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  // Y
  if (Math.abs(d.y) < 1e-9) { if (o.y < b.minY || o.y > b.maxY) return -1; }
  else {
    const inv = 1 / d.y;
    let t1 = (b.minY - o.y) * inv, t2 = (b.maxY - o.y) * inv, s = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
    if (t1 > tmin) { tmin = t1; axis = 1; sign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  // Z
  if (Math.abs(d.z) < 1e-9) { if (o.z < b.minZ || o.z > b.maxZ) return -1; }
  else {
    const inv = 1 / d.z;
    let t1 = (b.minZ - o.z) * inv, t2 = (b.maxZ - o.z) * inv, s = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
    if (t1 > tmin) { tmin = t1; axis = 2; sign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (b.ramp) {
    const c = clipRamp(o, d, b, tmin, tmax);
    if (c.t0 > c.t1) return -1;
    tmin = c.t0;
    if (c.enter) { axis = 3; if (outN) rampNormal(b, outN); }
  }
  if (outN && axis !== 3) {
    outN.x = axis === 0 ? sign : 0;
    outN.y = axis === 1 ? sign : 0;
    outN.z = axis === 2 ? sign : 0;
  }
  return tmin;
}

/** Tia vs AABB: trả về [t vào, t ra] hoặc null (dùng cho đạn xuyên). */
export function rayAABBSpan(o: Vec3, d: Vec3, b: AABB, maxT: number): [number, number] | null {
  let tmin = -Infinity, tmax = Infinity;
  for (const ax of ['x', 'y', 'z'] as const) {
    const lo = ax === 'x' ? b.minX : ax === 'y' ? b.minY : b.minZ;
    const hi = ax === 'x' ? b.maxX : ax === 'y' ? b.maxY : b.maxZ;
    if (Math.abs(d[ax]) < 1e-9) { if (o[ax] < lo || o[ax] > hi) return null; continue; }
    let t1 = (lo - o[ax]) / d[ax], t2 = (hi - o[ax]) / d[ax];
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (b.ramp) {
    const c = clipRamp(o, d, b, tmin, tmax);
    if (c.t0 > c.t1) return null;
    tmin = c.t0; tmax = c.t1;
  }
  if (tmax < 0 || tmin > maxT) return null;
  return [Math.max(0, tmin), tmax];
}

/**
 * Vật liệu xuyên được: hệ số độ dày cho phép (gỗ mỏng dễ xuyên nhất; tán lá cây cảnh rất dễ: súng lục bắn xiên
 * qua tán 1,5 m vẫn lọt). Tường, xe, bồn hoa thì chặn hẳn.
 */
export const PENETRABLE: Partial<Record<BoxKind, number>> = { wood: 1, stall: 0.6, crate: 0.35, moto: 0.45, foliage: 4 };

export interface TraceLayer { box: AABB; tIn: number; tOut: number; nIn: Vec3; nOut: Vec3 }
export interface BulletTrace {
  /** Nơi đạn dừng (va vào vật không xuyên được hoặc hết tầm). */
  stopT: number;
  stopHit: RayHit | null;
  /** Các lớp vật đã xuyên qua (theo thứ tự). */
  layers: TraceLayer[];
  /** Hệ số sát thương còn lại sau mỗi lớp (cùng thứ tự layers). */
  muls: number[];
}

// ───── Lưới chia ô cho tia (đạn, tầm nhìn): mỗi tia chỉ xét các hộp trong những ô nó đi qua ─────
// Bản đồ có vài nghìn hộp sát hình; duyệt hết cho từng tia (bot kiểm tra tầm nhìn liên tục) thì quá chậm.
interface RayGrid { len: number; cells: Int32Array[]; minX: number; minZ: number; nx: number; nz: number; stamp: Uint32Array; tick: number }
const RAY_CELL = 4;
const rayGrids = new WeakMap<AABB[], RayGrid>();
const _cand: AABB[] = [];
function rayGridOf(boxes: AABB[]): RayGrid {
  let g = rayGrids.get(boxes);
  if (g && g.len === boxes.length) return g;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const b of boxes) { minX = Math.min(minX, b.minX); minZ = Math.min(minZ, b.minZ); maxX = Math.max(maxX, b.maxX); maxZ = Math.max(maxZ, b.maxZ); }
  const nx = Math.max(1, Math.ceil((maxX - minX) / RAY_CELL)), nz = Math.max(1, Math.ceil((maxZ - minZ) / RAY_CELL));
  const lists: number[][] = Array.from({ length: nx * nz }, () => []);
  boxes.forEach((b, i) => {
    if (b.noShot || b.kind === 'boundary') return;   // tường mép bản đồ vô hình: chỉ chặn người đi / lựu, đạn bay ra ngoài
    const c0 = Math.max(0, Math.floor((b.minX - minX) / RAY_CELL)), c1 = Math.min(nx - 1, Math.floor((b.maxX - minX) / RAY_CELL));
    const r0 = Math.max(0, Math.floor((b.minZ - minZ) / RAY_CELL)), r1 = Math.min(nz - 1, Math.floor((b.maxZ - minZ) / RAY_CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) lists[r * nx + c].push(i);
  });
  g = { len: boxes.length, cells: lists.map((l) => Int32Array.from(l)), minX, minZ, nx, nz, stamp: new Uint32Array(boxes.length), tick: 0 };
  rayGrids.set(boxes, g);
  return g;
}
/**
 * Các hộp (chặn đạn) có thể nằm trên đoạn tia o + d·t, t ∈ [0, maxT]: đi theo các ô lưới tia cắt qua trên mặt
 * bằng (DDA). Trả về mảng dùng chung — dùng xong trước khi gọi lần nữa.
 */
function rayCandidates(boxes: AABB[], o: Vec3, d: Vec3, maxT: number): AABB[] {
  _cand.length = 0;
  if (boxes.length < 64) { for (const b of boxes) if (!b.noShot && b.kind !== 'boundary') _cand.push(b); return _cand; }
  const g = rayGridOf(boxes);
  if (++g.tick >= 0xffffffff) { g.stamp.fill(0); g.tick = 1; }
  const W = g.nx * RAY_CELL, H = g.nz * RAY_CELL;
  // Cắt đoạn tia vào khung lưới (mặt bằng)
  let t0 = 0, t1 = Math.min(maxT, 1e6);
  for (const [p, v, lo, hi] of [[o.x, d.x, g.minX, g.minX + W], [o.z, d.z, g.minZ, g.minZ + H]] as const) {
    if (Math.abs(v) < 1e-12) { if (p < lo || p > hi) return _cand; continue; }
    let a = (lo - p) / v, b = (hi - p) / v;
    if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a; if (b < t1) t1 = b;
  }
  if (t0 > t1) return _cand;
  const px = o.x + d.x * t0 - g.minX, pz = o.z + d.z * t0 - g.minZ;
  let cx = Math.min(g.nx - 1, Math.max(0, Math.floor(px / RAY_CELL))), cz = Math.min(g.nz - 1, Math.max(0, Math.floor(pz / RAY_CELL)));
  const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
  const dtx = Math.abs(d.x) < 1e-12 ? Infinity : RAY_CELL / Math.abs(d.x), dtz = Math.abs(d.z) < 1e-12 ? Infinity : RAY_CELL / Math.abs(d.z);
  let tx = Math.abs(d.x) < 1e-12 ? Infinity : t0 + ((d.x > 0 ? (cx + 1) * RAY_CELL - px : px - cx * RAY_CELL) / Math.abs(d.x));
  let tz = Math.abs(d.z) < 1e-12 ? Infinity : t0 + ((d.z > 0 ? (cz + 1) * RAY_CELL - pz : pz - cz * RAY_CELL) / Math.abs(d.z));
  for (;;) {
    for (const i of g.cells[cz * g.nx + cx]) if (g.stamp[i] !== g.tick) { g.stamp[i] = g.tick; _cand.push(boxes[i]); }
    if (tx < tz) { if (tx > t1) break; cx += sx; tx += dtx; } else { if (tz > t1) break; cz += sz; tz += dtz; }
    if (cx < 0 || cz < 0 || cx >= g.nx || cz >= g.nz) break;
  }
  return _cand;
}

/**
 * Đạn đối chiếu MỌI hộp với hình thật (khi lưới hình đã dựng): hộp chỉ là vỏ bọc thô — tán cây, tượng, vạc, sạp
 * to hơn hình; tường vô hình chặn người đi (mép sân thượng), hộp bù lỗ va chạm không có hình. Đạn chỉ dừng / để lỗ
 * ở chỗ chạm hình thật; đoạn trong hộp không có hình thì bay qua. Hộp mép bản đồ (boundary) không chặn đạn sẵn.
 */
export function shapeChecked(b: AABB): boolean {
  return b.kind !== 'boundary';
}
/**
 * Đối chiếu một đoạn đạn đi trong hộp [tIn, tOut] với hình thật. Trả về t chỗ chạm mặt hình (pháp tuyến ghi vào
 * outN), null nếu đoạn đó chỉ đi qua khoảng trống (hộp “ảo”: bỏ qua), hoặc undefined nếu không biết (giữ hộp).
 */
export type ShapeCheck = (box: AABB, o: Vec3, d: Vec3, tIn: number, tOut: number, outN: Vec3) => number | null | undefined;

/** Đạn thường xuyên tối đa 2 lớp vật mỏng; đạn hạng nặng (`wall` > 0) tối đa 4 lớp, giữ được 92% → 72% sát thương mỗi lớp tuỳ độ dày. */
const PIERCE_LAYERS = { thin: 2, heavy: 4 }, WALL_KEEP = { max: 0.92, loss: 0.2 };

/**
 * Đường đạn có xuyên: power = sức xuyên của súng (CS: súng trường 2). shape: đối chiếu hộp thô với hình thật.
 * wall: số mét TƯỜNG ĐẶC đạn hạng nặng còn xuyên được ({@link WeaponDef.wallPierce}), cộng dồn cả đường đạn; vật mỏng chỉ tốn một nửa.
 */
export function traceBullet(boxes: AABB[], o: Vec3, d: Vec3, maxDist: number, power: number, shape?: ShapeCheck, floorY = 0, wall = 0): BulletTrace {
  const spans: { b: AABB; t0: number; t1: number }[] = [];
  let floorT = Infinity;
  if (d.y < -1e-6 && o.y >= floorY) floorT = (floorY - o.y) / d.y;
  for (const b of rayCandidates(boxes, o, d, Math.min(maxDist, floorT))) {
    const s = rayAABBSpan(o, d, b, Math.min(maxDist, floorT));
    if (s) spans.push({ b, t0: s[0], t1: s[1] });
  }
  spans.sort((a, b) => a.t0 - b.t0);
  const layers: TraceLayer[] = [];
  const muls: number[] = [];
  let mul = 1;
  let left = power, wallLeft = wall;
  const maxLayers = wall > 0 ? PIERCE_LAYERS.heavy : PIERCE_LAYERS.thin;
  const sn = { x: 0, y: 0, z: 0 };
  for (const s of spans) {
    // Hộp thô: đạn chỉ dừng / xuyên ở chỗ chạm hình thật; đoạn trong hộp mà không chạm hình thì bay thẳng qua
    let real: number | null | undefined;
    if (shape && shapeChecked(s.b)) {
      real = shape(s.b, o, d, s.t0, s.t1, sn);
      if (real === null) continue;
    }
    const k = PENETRABLE[s.b.kind];
    const thick = s.t1 - s.t0;
    const allowed = left * 0.55 * (k ?? 0);
    const solid = thick * (k ? 0.5 : 1), heavy = wallLeft > 0 && solid <= wallLeft;
    if ((!heavy && (!k || thick > allowed)) || layers.length >= maxLayers) {
      if (real != null) return { stopT: real, stopHit: { t: real, nx: sn.x, ny: sn.y, nz: sn.z, box: s.b }, layers, muls };
      const n = { x: 0, y: 0, z: 0 };
      rayAABB(o, d, s.b, maxDist, n);
      return { stopT: s.t0, stopHit: { t: s.t0, nx: n.x, ny: n.y, nz: n.z, box: s.b }, layers, muls };
    }
    const nIn = { x: 0, y: 0, z: 0 };
    rayAABB(o, d, s.b, maxDist, nIn);
    // Pháp tuyến mặt ra: bắn ngược từ phía bên kia
    const far = { x: o.x + d.x * (s.t1 + 0.01), y: o.y + d.y * (s.t1 + 0.01), z: o.z + d.z * (s.t1 + 0.01) };
    const nOut = { x: 0, y: 0, z: 0 };
    rayAABB(far, { x: -d.x, y: -d.y, z: -d.z }, s.b, 1, nOut);
    layers.push({ box: s.b, tIn: s.t0, tOut: s.t1, nIn, nOut });
    if (heavy) { mul *= WALL_KEEP.max - WALL_KEEP.loss * (solid / wall); wallLeft -= solid; }
    else { mul *= 0.78 - 0.4 * (thick / allowed); left -= thick / (0.55 * k!); }
    muls.push(mul);
  }
  if (floorT < maxDist) return { stopT: floorT, stopHit: { t: floorT, nx: 0, ny: 1, nz: 0, box: null }, layers, muls };
  return { stopT: maxDist, stopHit: null, layers, muls };
}

/** Hệ số sát thương tại khoảng cách t dọc đường đạn. */
export function traceMulAt(tr: BulletTrace, t: number): number {
  let m = 1;
  for (let i = 0; i < tr.layers.length; i++) if (tr.layers[i].tOut <= t) m = tr.muls[i];
  return m;
}

const _n = { x: 0, y: 0, z: 0 };

/** Bắn tia vào thế giới (các hộp + mặt đất y=0). */
export function raycastWorld(boxes: AABB[], o: Vec3, d: Vec3, maxDist: number): RayHit | null {
  let best: RayHit | null = null;
  let bestT = maxDist;
  if (d.y < -1e-6) {
    const t = -o.y / d.y;
    if (t >= 0 && t < bestT) { bestT = t; best = { t, nx: 0, ny: 1, nz: 0, box: null }; }
  }
  for (const b of rayCandidates(boxes, o, d, bestT)) {
    const t = rayAABB(o, d, b, bestT, _n);
    if (t >= 0 && t < bestT) {
      bestT = t;
      best = { t, nx: _n.x, ny: _n.y, nz: _n.z, box: b };
    }
  }
  return best;
}

/** Có đường nhìn thẳng giữa 2 điểm không. */
export function lineOfSight(boxes: AABB[], a: Vec3, b: Vec3): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return true;
  const d = { x: dx / len, y: dy / len, z: dz / len };
  for (const box of rayCandidates(boxes, a, d, len)) {
    if (rayAABB(a, d, box, len) >= 0) return false;
  }
  return true;
}


function overlaps(x: number, y: number, z: number, r: number, h: number, b: AABB) {
  if (!(x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ && y + h > b.minY)) return false;
  return y < (b.ramp ? topIn(b, x, z, r) : b.maxY);
}

// ───── Lưới chia ô cho di chuyển: mỗi nhân vật chỉ xét các hộp quanh mình ─────
// Bản đồ có vài nghìn hộp; duyệt hết 3 lần (trục X, Z, Y) cho mỗi nhân vật mỗi nhịp chiếm phần lớn thời gian của bot.
// Kết quả giống hệt duyệt hết: hộp ngoài vùng hỏi không thể chạm thân, và các hộp vẫn được xét theo đúng thứ tự cũ.
interface MoveGrid { len: number; cells: Int32Array[]; minX: number; minZ: number; nx: number; nz: number; stamp: Uint32Array; tick: number }
const MOVE_CELL = 4;
const moveGrids = new WeakMap<AABB[], MoveGrid>();
function moveGridOf(list: AABB[]): MoveGrid {
  let g = moveGrids.get(list);
  if (g && g.len === list.length) return g;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const b of list) { minX = Math.min(minX, b.minX); minZ = Math.min(minZ, b.minZ); maxX = Math.max(maxX, b.maxX); maxZ = Math.max(maxZ, b.maxZ); }
  const nx = Math.max(1, Math.ceil((maxX - minX) / MOVE_CELL)), nz = Math.max(1, Math.ceil((maxZ - minZ) / MOVE_CELL));
  const lists: number[][] = Array.from({ length: nx * nz }, () => []);
  list.forEach((b, i) => {
    const c0 = Math.max(0, Math.floor((b.minX - minX) / MOVE_CELL)), c1 = Math.min(nx - 1, Math.floor((b.maxX - minX) / MOVE_CELL));
    const r0 = Math.max(0, Math.floor((b.minZ - minZ) / MOVE_CELL)), r1 = Math.min(nz - 1, Math.floor((b.maxZ - minZ) / MOVE_CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) lists[r * nx + c].push(i);
  });
  g = { len: list.length, cells: lists.map((l) => Int32Array.from(l)), minX, minZ, nx, nz, stamp: new Uint32Array(list.length), tick: 0 };
  moveGrids.set(list, g);
  return g;
}
// Hai bộ đệm: một cho lượt quét trục, một cho câu hỏi lồng bên trong (blockedAt khi bước lên bậc, supportBelow)
let _passBuf = new Int32Array(256), _pointBuf = new Int32Array(256);
/**
 * Chỉ số các hộp có thể giao vùng [x0, x1] × [z0, z1] trên mặt bằng, tăng dần (đúng thứ tự trong list).
 * Trả về số phần tử trong bộ đệm `which` (0: lượt quét trục, 1: câu hỏi lồng).
 */
function nearIdx(list: AABB[], x0: number, z0: number, x1: number, z1: number, which: 0 | 1): number {
  const g = moveGridOf(list);
  if (++g.tick >= 0xffffffff) { g.stamp.fill(0); g.tick = 1; }
  const c0 = Math.max(0, Math.floor((x0 - g.minX) / MOVE_CELL)), c1 = Math.min(g.nx - 1, Math.floor((x1 - g.minX) / MOVE_CELL));
  const r0 = Math.max(0, Math.floor((z0 - g.minZ) / MOVE_CELL)), r1 = Math.min(g.nz - 1, Math.floor((z1 - g.minZ) / MOVE_CELL));
  let buf = which ? _pointBuf : _passBuf, n = 0;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    for (const i of g.cells[r * g.nx + c]) {
      if (g.stamp[i] === g.tick) continue;
      g.stamp[i] = g.tick;
      if (n === buf.length) { const nb = new Int32Array(n * 2); nb.set(buf); buf = nb; if (which) _pointBuf = nb; else _passBuf = nb; }
      buf[n++] = i;
    }
  }
  if (!which && n > 1) buf.subarray(0, n).sort();
  return n;
}
const GRID_MIN = 64;   // ít hộp hơn thế: duyệt hết còn nhanh hơn
const Q_PAD = 0.05;    // nới vùng hỏi một chút quanh thân

/**
 * Lượt quét một trục: gọi fn với từng hộp theo đúng thứ tự trong list, nhưng chỉ những hộp quanh vùng hỏi.
 * Nếu bị đẩy ra khỏi vùng hỏi (hiếm: kẹt sâu trong hộp lớn), các hộp còn lại được xét đủ như cũ.
 */
function sweepPass(list: AABB[], pos: Vec3, r: number, x0: number, z0: number, x1: number, z1: number, fn: (b: AABB) => void) {
  if (list.length < GRID_MIN) { for (const b of list) fn(b); return; }
  const n = nearIdx(list, x0, z0, x1, z1, 0);
  const buf = _passBuf;
  for (let k = 0; k < n; k++) {
    const i = buf[k];
    fn(list[i]);
    if (pos.x - r <= x0 || pos.x + r >= x1 || pos.z - r <= z0 || pos.z + r >= z1) {
      for (let j = i + 1; j < list.length; j++) fn(list[j]);
      return;
    }
  }
}

/** Mặt đỡ cao nhất dưới chân trong khoảng [y − below, y + above] (mặt đất y = 0, mặt hộp, mặt dốc); -Infinity nếu không có. */
export function supportBelow(boxes: AABB[], x: number, y: number, z: number, r: number, below: number, above = 0.02): number {
  boxes = solidOf(boxes);
  const fl = floorAt(x, z);
  let best = y - below <= fl && y + above >= fl ? fl : -Infinity;
  const test = (b: AABB) => {
    if (!(x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ)) return;
    const top = b.ramp ? topIn(b, x, z, r) : b.maxY;
    if (top <= y + above && top >= y - below && top > best) best = top;
  };
  if (boxes.length < GRID_MIN) { for (const b of boxes) test(b); return best; }
  const n = nearIdx(boxes, x - r - Q_PAD, z - r - Q_PAD, x + r + Q_PAD, z + r + Q_PAD, 1);
  for (let k = 0; k < n; k++) test(boxes[_pointBuf[k]]);
  return best;
}

/**
 * Di chuyển nhân vật hình hộp đứng (bán kính r, cao h) theo từng trục.
 * pos là vị trí chân. Trả về true nếu đang đứng trên mặt đỡ.
 * Bậc thấp hơn STEP_HEIGHT (bậc cầu thang) và mặt dốc: tự bước lên; đang đứng trên đất mà đi xuống
 * dốc / xuống bậc thì bám theo mặt (không nảy lơ lửng từng nấc).
 */
export function moveCharacter(boxes: AABB[], pos: Vec3, vel: Vec3, dt: number, r: number, h: number, wasGrounded: boolean): boolean {
  boxes = solidOf(boxes);
  const eps = 1e-4, m = r + Q_PAD;
  const stepUp = (b: AABB) => {
    // Trên không: chỉ mặt dốc đi được mới bước lên. Không thì mặt dốc nhô lên trước chân khi nhảy lúc chạy lên cầu thang
    // bị coi là tường → đẩy ra mép hộp dốc, tức chân thang: lùi 5–7 m trong một khung (người dùng 2026-12-14, khu A
    // Đà Nẵng: "nhảy về chỗ cũ").
    if (!wasGrounded && !(b.ramp && rampSlope(b) <= MAX_SLOPE)) return false;
    // Dốc quá đứng (> 45°) coi như tường: chỉ bước lên được nếu cả khối thấp hơn một bậc
    let top = b.ramp && rampSlope(b) <= MAX_SLOPE ? topIn(b, pos.x, pos.z, r) : b.maxY;
    if (top - pos.y > STEP_HEIGHT) return false;
    // Chỗ nối hai mặt dốc / bậc sát nhau: vật vướng ở độ cao mới chỉ nhô hơn ≤ 0,1 m (vẫn trong tầm bước) → đứng lên
    // mặt đó luôn, không coi là tường (trước đây bị đẩy lùi ra khỏi dốc thứ nhất)
    for (let k = 0; k < 4; k++) {
      const hit = blockingTop(boxes, pos.x, top + eps, pos.z, r, h);
      if (hit === null) { pos.y = top + eps; return true; }
      if (hit - top > 0.1 || hit - pos.y > STEP_HEIGHT) return false;
      top = hit;
    }
    return false;
  };
  // Trục X
  const ox = pos.x;
  pos.x += vel.x * dt;
  sweepPass(boxes, pos, r, Math.min(ox, pos.x) - m, pos.z - m, Math.max(ox, pos.x) + m, pos.z + m, (b) => {
    if (!overlaps(pos.x, pos.y, pos.z, r, h, b)) return;
    if (stepUp(b)) return;
    if (vel.x > 0) pos.x = b.minX - r - eps; else if (vel.x < 0) pos.x = b.maxX + r + eps;
    else pos.x = pos.x < (b.minX + b.maxX) / 2 ? b.minX - r - eps : b.maxX + r + eps;
    vel.x = 0;
  });
  // Trục Z
  const oz = pos.z;
  pos.z += vel.z * dt;
  sweepPass(boxes, pos, r, pos.x - m, Math.min(oz, pos.z) - m, pos.x + m, Math.max(oz, pos.z) + m, (b) => {
    if (!overlaps(pos.x, pos.y, pos.z, r, h, b)) return;
    if (stepUp(b)) return;
    if (vel.z > 0) pos.z = b.minZ - r - eps; else if (vel.z < 0) pos.z = b.maxZ + r + eps;
    else pos.z = pos.z < (b.minZ + b.maxZ) / 2 ? b.minZ - r - eps : b.maxZ + r + eps;
    vel.z = 0;
  });
  // Trục Y
  pos.y += vel.y * dt;
  let grounded = false;
  const fl = floorAt(pos.x, pos.z);
  if (pos.y <= fl) { pos.y = fl; if (vel.y < 0) vel.y = 0; grounded = true; }
  sweepPass(boxes, pos, r, pos.x - m, pos.z - m, pos.x + m, pos.z + m, (b) => {
    if (!overlaps(pos.x, pos.y, pos.z, r, h, b)) return;
    const top = b.ramp ? topIn(b, pos.x, pos.z, r) : b.maxY;
    if (vel.y <= 0 && pos.y > top - 0.6) { pos.y = top; vel.y = 0; grounded = true; }
    else if (vel.y > 0) { pos.y = b.minY - h - eps; vel.y = 0; }
  });
  if (!grounded) {
    // Dò mặt đỡ ngay dưới chân; vừa đứng trên đất mà không nhảy lên thì bám xuống mặt thấp hơn một chút
    // (xuống dốc, xuống bậc cầu thang)
    const snap = wasGrounded && vel.y <= 0 ? STEP_HEIGHT + 0.05 : 0.02;
    const s = supportBelow(boxes, pos.x, pos.y, pos.z, r, snap);
    if (s > -Infinity) { pos.y = s; if (vel.y < 0) vel.y = 0; grounded = true; }
  }
  return grounded;
}

/**
 * Nhân vật đứng ở (x, y, z) có vướng khối nào không: null nếu không; có thì trả về mặt trên cao nhất của các khối vướng
 * (dốc đứng quá 45° coi như hộp: maxY).
 */
function blockingTop(boxes: AABB[], x: number, y: number, z: number, r: number, h: number): number | null {
  let best: number | null = null;
  const test = (b: AABB) => {
    if (!overlaps(x, y, z, r, h, b)) return;
    const t = b.ramp && rampSlope(b) <= MAX_SLOPE ? topIn(b, x, z, r) : b.maxY;
    if (best === null || t > best) best = t;
  };
  if (boxes.length < GRID_MIN) { for (const b of boxes) test(b); return best; }
  const n = nearIdx(boxes, x - r - Q_PAD, z - r - Q_PAD, x + r + Q_PAD, z + r + Q_PAD, 1);
  for (let k = 0; k < n; k++) test(boxes[_pointBuf[k]]);
  return best;
}

export function blockedAt(boxes: AABB[], x: number, y: number, z: number, r: number, h: number): boolean {
  boxes = solidOf(boxes);
  if (boxes.length < GRID_MIN) { for (const b of boxes) if (overlaps(x, y, z, r, h, b)) return true; return false; }
  const n = nearIdx(boxes, x - r - Q_PAD, z - r - Q_PAD, x + r + Q_PAD, z + r + Q_PAD, 1);
  for (let k = 0; k < n; k++) if (overlaps(x, y, z, r, h, boxes[_pointBuf[k]])) return true;
  return false;
}
