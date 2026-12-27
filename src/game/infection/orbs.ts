/**
 * Hai quả ném của Đại Dịch (V4.1.1 mục 3.1): bom ký sinh của Dược Thi, bom xung lực của Cuồng Thi. Chỉ có đường bay và va chạm;
 * nổ thì làm gì nằm ở mode.ts. Đường ngắm trên màn hình dùng đúng hai hàm này nên khớp quả thật.
 */
import { dirFromAngles } from '../../core/math';
import { Vector3 } from 'three';
import { rayAABB, raycastWorld, type AABB } from '../../world/collision';
import { GRILLES } from '../../world/coLang/layout';
import type { Character } from '../character';
import { GRENADE_RULES } from '../grenadePhysics';
import { THROW } from './config';

export type OrbKind = 'parasite' | 'impulse';
export interface Orb {
  id: number; kind: OrbKind; by: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** Đã bay (m); nổ lúc nào (0 = còn bay). */
  went: number; boom: number;
  /** Dính vào ai, lệch so với chân người đó. */
  on: number | null; ox: number; oy: number; oz: number;
}

const _d = new Vector3(), _eye = new Vector3();
const bars: AABB[] = GRILLES.map((g) => ({ ...g, kind: 'wall' as const }));
/** Vật cản đầu tiên trên đoạn từ `o` theo hướng đơn vị `d`: thế giới và song sắt (quả to hơn khe). */
function wallAt(boxes: AABB[], o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, len: number) {
  const n = { x: 0, y: 0, z: 0 }, hit = raycastWorld(boxes, o, d, len);
  let best = hit ? { t: hit.t, nx: hit.nx, ny: hit.ny, nz: hit.nz } : null;
  for (const b of bars) { const t = rayAABB(o, d, b, best?.t ?? len, n); if (t >= 0 && t < (best?.t ?? len)) best = { t, nx: n.x, ny: n.y, nz: n.z }; }
  return best;
}

/** Quả rơi như lựu đạn của người. */
const GRAVITY = GRENADE_RULES.gravity;
/**
 * Quả ở tay người ném: từ mắt ra tay mà vướng tường thì lùi về phía mắt. `power`: lực ném 0..1; `carry`: cộng đà đang chạy, nhảy
 * (bot ngắm trước rồi vừa chạy vừa ném nên không cộng, khỏi lệch chỗ đã tính).
 */
export function launch(c: Character, kind: OrbKind, boxes: AABB[], id: number, power = 1, carry = true): Orb {
  const dir = dirFromAngles(c.yaw, c.pitch, _d), eye = c.eye(_eye), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);
  const h = { x: dir.x * THROW.handFront + rx * THROW.handSide, y: dir.y * THROW.handFront - THROW.handDrop, z: dir.z * THROW.handFront + rz * THROW.handSide }, l = Math.hypot(h.x, h.y, h.z);
  const u = { x: h.x / l, y: h.y / l, z: h.z / l }, wall = wallAt(boxes, eye, u, l + THROW.radius), t = wall ? Math.max(0, wall.t - THROW.radius) : l;
  const fly = dirFromAngles(c.yaw, c.pitch + THROW.lift, _d), speed = THROW.min + THROW.gain * power, k = carry ? THROW.carry : 0;
  return { id, kind, by: c.id, x: eye.x + u.x * t, y: eye.y + u.y * t, z: eye.z + u.z * t, vx: fly.x * speed + c.vel.x * k, vy: fly.y * speed + c.vel.y * k, vz: fly.z * speed + c.vel.z * k, went: 0, boom: 0, on: null, ox: 0, oy: 0, oz: 0 };
}

/** Bay một nhịp, va chạm liên tục. 'hit': chạm mặt hoặc thân địch, quả dính lại; 'gone': hết tầm. */
export function stepOrb(o: Orb, dt: number, boxes: AABB[], foes: readonly Character[]): 'fly' | 'hit' | 'gone' {
  const dx = o.vx * dt, dy = o.vy * dt - 0.5 * GRAVITY * dt * dt, dz = o.vz * dt, full = Math.hypot(dx, dy, dz), len = Math.min(full, THROW.range - o.went);
  if (full < 1e-6 || len <= 0) return 'gone';
  const d = { x: dx / full, y: dy / full, z: dz / full }, wall = wallAt(boxes, o, d, len + THROW.radius);
  let at = wall ? Math.max(0, wall.t - THROW.radius) : len, who: Character | null = null;
  for (const c of foes) for (const { box: b } of c.hitboxes()) {
    const r = THROW.radius, t = rayAABB(o, d, { ...b, minX: b.minX - r, maxX: b.maxX + r, minY: b.minY - r, maxY: b.maxY + r, minZ: b.minZ - r, maxZ: b.maxZ + r }, at);
    if (t >= 0 && t < at) { at = t; who = c; }
  }
  o.x += d.x * at; o.y += d.y * at; o.z += d.z * at;
  o.went += at;
  o.vy -= GRAVITY * dt;
  if (who) { o.on = who.id; o.ox = o.x - who.pos.x; o.oy = o.y - who.pos.y; o.oz = o.z - who.pos.z; return 'hit'; }
  if (wall) return 'hit';
  return len < full ? 'gone' : 'fly';
}
