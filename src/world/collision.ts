export type BoxKind = 'wall' | 'crate' | 'car' | 'truck' | 'planter' | 'stall' | 'wood' | 'moto' | 'boundary';

export interface AABB {
  minX: number; minY: number; minZ: number;
  maxX: number; maxY: number; maxZ: number;
  kind: BoxKind;
}

export interface Vec3 { x: number; y: number; z: number }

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
  if (outN) {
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
  if (tmax < 0 || tmin > maxT) return null;
  return [Math.max(0, tmin), tmax];
}

/**
 * Vật liệu xuyên được: hệ số độ dày cho phép (gỗ mỏng dễ xuyên nhất).
 * Tường, xe, bồn hoa thì chặn hẳn.
 */
export const PENETRABLE: Partial<Record<BoxKind, number>> = { wood: 1, stall: 0.6, crate: 0.35, moto: 0.45 };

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

/** Đường đạn có xuyên: power = sức xuyên của súng (CS: súng trường 2). */
export function traceBullet(boxes: AABB[], o: Vec3, d: Vec3, maxDist: number, power: number): BulletTrace {
  const spans: { b: AABB; t0: number; t1: number }[] = [];
  let floorT = Infinity;
  if (d.y < -1e-6) floorT = -o.y / d.y;
  for (const b of boxes) {
    const s = rayAABBSpan(o, d, b, Math.min(maxDist, floorT));
    if (s) spans.push({ b, t0: s[0], t1: s[1] });
  }
  spans.sort((a, b) => a.t0 - b.t0);
  const layers: TraceLayer[] = [];
  const muls: number[] = [];
  let mul = 1;
  let left = power;
  for (const s of spans) {
    const k = PENETRABLE[s.b.kind];
    const thick = s.t1 - s.t0;
    const allowed = left * 0.55 * (k ?? 0);
    if (!k || thick > allowed || layers.length >= 2) {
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
    mul *= 0.78 - 0.4 * (thick / allowed);
    muls.push(mul);
    left -= thick / (0.55 * k);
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
  for (const b of boxes) {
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
  for (const box of boxes) {
    if (rayAABB(a, d, box, len) >= 0) return false;
  }
  return true;
}

export const STEP_HEIGHT = 0.45;

function overlaps(x: number, y: number, z: number, r: number, h: number, b: AABB) {
  return x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ && y + h > b.minY && y < b.maxY;
}

/**
 * Di chuyển nhân vật hình hộp đứng (bán kính r, cao h) theo từng trục.
 * pos là vị trí chân. Trả về true nếu đang đứng trên mặt đỡ.
 */
export function moveCharacter(boxes: AABB[], pos: Vec3, vel: Vec3, dt: number, r: number, h: number, wasGrounded: boolean): boolean {
  const eps = 1e-4;
  // Trục X
  pos.x += vel.x * dt;
  for (const b of boxes) {
    if (!overlaps(pos.x, pos.y, pos.z, r, h, b)) continue;
    if (wasGrounded && b.maxY - pos.y <= STEP_HEIGHT && !blockedAt(boxes, pos.x, b.maxY + eps, pos.z, r, h)) { pos.y = b.maxY + eps; continue; }
    if (vel.x > 0) pos.x = b.minX - r - eps; else if (vel.x < 0) pos.x = b.maxX + r + eps;
    else pos.x = pos.x < (b.minX + b.maxX) / 2 ? b.minX - r - eps : b.maxX + r + eps;
    vel.x = 0;
  }
  // Trục Z
  pos.z += vel.z * dt;
  for (const b of boxes) {
    if (!overlaps(pos.x, pos.y, pos.z, r, h, b)) continue;
    if (wasGrounded && b.maxY - pos.y <= STEP_HEIGHT && !blockedAt(boxes, pos.x, b.maxY + eps, pos.z, r, h)) { pos.y = b.maxY + eps; continue; }
    if (vel.z > 0) pos.z = b.minZ - r - eps; else if (vel.z < 0) pos.z = b.maxZ + r + eps;
    else pos.z = pos.z < (b.minZ + b.maxZ) / 2 ? b.minZ - r - eps : b.maxZ + r + eps;
    vel.z = 0;
  }
  // Trục Y
  pos.y += vel.y * dt;
  let grounded = false;
  if (pos.y <= 0) { pos.y = 0; if (vel.y < 0) vel.y = 0; grounded = true; }
  for (const b of boxes) {
    if (!overlaps(pos.x, pos.y, pos.z, r, h, b)) continue;
    if (vel.y <= 0 && pos.y > b.maxY - 0.6) { pos.y = b.maxY; vel.y = 0; grounded = true; }
    else if (vel.y > 0) { pos.y = b.minY - h - eps; vel.y = 0; }
  }
  // Dò mặt đỡ ngay dưới chân
  if (!grounded) {
    for (const b of boxes) {
      if (pos.x + r > b.minX && pos.x - r < b.maxX && pos.z + r > b.minZ && pos.z - r < b.maxZ && Math.abs(pos.y - b.maxY) < 0.02) { grounded = true; break; }
    }
  }
  return grounded;
}

export function blockedAt(boxes: AABB[], x: number, y: number, z: number, r: number, h: number): boolean {
  for (const b of boxes) if (overlaps(x, y, z, r, h, b)) return true;
  return false;
}
