import { describe, expect, it } from 'vitest';
import { blockedAt, floorAt, MAX_SLOPE, moveCharacter, rampSlope, STEP_HEIGHT, supportBelow, topIn, type AABB, type Vec3 } from '../src/world/collision';
import { buildMapData, type MapId } from '../src/world/mapData';

// ───── Bản tham chiếu duyệt hết các hộp, dùng cùng luật di chuyển với bản chia ô ─────
const solid = (boxes: AABB[]) => boxes.filter((b) => !b.shotOnly);
function overlapsRef(x: number, y: number, z: number, r: number, h: number, b: AABB) {
  if (!(x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ && y + h > b.minY)) return false;
  return y < (b.ramp ? topIn(b, x, z, r) : b.maxY);
}
function supportBelowRef(boxes: AABB[], x: number, y: number, z: number, r: number, below: number, above = 0.02): number {
  const fl = floorAt(x, z);
  let best = y - below <= fl && y + above >= fl ? fl : -Infinity;
  for (const b of boxes) {
    if (!(x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ)) continue;
    const top = b.ramp ? topIn(b, x, z, r) : b.maxY;
    if (top <= y + above && top >= y - below && top > best) best = top;
  }
  return best;
}
function blockingTopRef(boxes: AABB[], x: number, y: number, z: number, r: number, h: number) {
  let highest: number | null = null;
  for (const b of boxes) {
    if (!overlapsRef(x, y, z, r, h, b)) continue;
    const top = b.ramp && rampSlope(b) <= MAX_SLOPE ? topIn(b, x, z, r) : b.maxY;
    if (highest === null || top > highest) highest = top;
  }
  return highest;
}
function blockedAtRef(boxes: AABB[], x: number, y: number, z: number, r: number, h: number) {
  return blockingTopRef(boxes, x, y, z, r, h) !== null;
}
function moveRef(boxes: AABB[], pos: Vec3, vel: Vec3, dt: number, r: number, h: number, wasGrounded: boolean): boolean {
  const eps = 1e-4;
  const stepUp = (b: AABB) => {
    const walkableRamp = b.ramp && rampSlope(b) <= MAX_SLOPE;
    if (!wasGrounded && !walkableRamp) return false;
    let top = walkableRamp ? topIn(b, pos.x, pos.z, r) : b.maxY;
    if (top - pos.y > STEP_HEIGHT) return false;
    for (let k = 0; k < 4; k++) {
      const hit = blockingTopRef(boxes, pos.x, top + eps, pos.z, r, h);
      if (hit === null) { pos.y = top + eps; return true; }
      if (hit - top > 0.1 || hit - pos.y > STEP_HEIGHT) return false;
      top = hit;
    }
    return false;
  };
  pos.x += vel.x * dt;
  for (const b of boxes) {
    if (!overlapsRef(pos.x, pos.y, pos.z, r, h, b)) continue;
    if (stepUp(b)) continue;
    if (vel.x > 0) pos.x = b.minX - r - eps; else if (vel.x < 0) pos.x = b.maxX + r + eps;
    else pos.x = pos.x < (b.minX + b.maxX) / 2 ? b.minX - r - eps : b.maxX + r + eps;
    vel.x = 0;
  }
  pos.z += vel.z * dt;
  for (const b of boxes) {
    if (!overlapsRef(pos.x, pos.y, pos.z, r, h, b)) continue;
    if (stepUp(b)) continue;
    if (vel.z > 0) pos.z = b.minZ - r - eps; else if (vel.z < 0) pos.z = b.maxZ + r + eps;
    else pos.z = pos.z < (b.minZ + b.maxZ) / 2 ? b.minZ - r - eps : b.maxZ + r + eps;
    vel.z = 0;
  }
  pos.y += vel.y * dt;
  let grounded = false;
  const fl = floorAt(pos.x, pos.z);
  if (pos.y <= fl) { pos.y = fl; if (vel.y < 0) vel.y = 0; grounded = true; }
  for (const b of boxes) {
    if (!overlapsRef(pos.x, pos.y, pos.z, r, h, b)) continue;
    const top = b.ramp ? topIn(b, pos.x, pos.z, r) : b.maxY;
    if (vel.y <= 0 && pos.y > top - 0.6) { pos.y = top; vel.y = 0; grounded = true; }
    else if (vel.y > 0) { pos.y = b.minY - h - eps; vel.y = 0; }
  }
  if (!grounded) {
    const snap = wasGrounded && vel.y <= 0 ? STEP_HEIGHT + 0.05 : 0.02;
    const s = supportBelowRef(boxes, pos.x, pos.y, pos.z, r, snap);
    if (s > -Infinity) { pos.y = s; if (vel.y < 0) vel.y = 0; grounded = true; }
  }
  return grounded;
}

// Số ngẫu nhiên lặp lại được
let seed = 777;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 0x100000000);

const R = 0.4, H = 1.8, DT = 1 / 60;
/** Bản duyệt hết chỉ xét hộp trong NEAR m quanh người (map có hàng nghìn hộp), gom lại mỗi khi đi quá REGATHER m.
 * Bị đẩy xa hơn REGATHER m trong một bước thì duyệt hết mọi hộp. Sót hộp nào thì hai bản lệch nhau, bài thử hỏng ngay. */
const NEAR = 12, REGATHER = 4;
const nearBoxes = (boxes: AABB[], p: Vec3) => boxes.filter((b) => b.maxX > p.x - NEAR && b.minX < p.x + NEAR && b.maxZ > p.z - NEAR && b.minZ < p.z + NEAR);
const far = (p: Vec3, q: Vec3) => Math.hypot(p.x - q.x, p.z - q.z) > REGATHER;

describe('lưới chia ô cho di chuyển nhân vật', () => {
  for (const id of ['hue', 'ha_noi', 'sai_gon', 'da_nang'] as MapId[]) {
    it(`${id}: đi, nhảy, va tường cho kết quả giống hệt bản duyệt hết hộp`, () => {
      const map = buildMapData(id);
      const ref = solid(map.boxes);
      const half = map.size / 2, c = map.origin + half;
      let steps = 0, blocked = 0;
      for (let k = 0; k < 150; k++) {
        // Hai bản cùng xuất phát; nhiều chỗ nằm sẵn trong / trên hộp (thử cả đường đẩy ra khỏi hộp lớn)
        const start = { x: c + (rnd() * 2 - 1) * half, y: rnd() < 0.5 ? 0 : rnd() * 8, z: c + (rnd() * 2 - 1) * half };
        const a = { pos: { ...start }, vel: { x: 0, y: 0, z: 0 }, g: true };
        const b = { pos: { ...start }, vel: { x: 0, y: 0, z: 0 }, g: true };
        let yaw = rnd() * Math.PI * 2;
        let at = { ...start }, near = nearBoxes(ref, at);
        for (let s = 0; s < 120; s++) {
          if (rnd() < 0.05) yaw = rnd() * Math.PI * 2;
          const sp = rnd() < 0.1 ? 0 : 5 + rnd() * 3;   // có lúc đứng yên (đẩy ra theo tâm hộp)
          const jump = a.g && rnd() < 0.03 ? 7 : 0;
          for (const o of [a, b]) {
            o.vel.x = Math.cos(yaw) * sp; o.vel.z = Math.sin(yaw) * sp;
            o.vel.y = jump || (o.g ? 0 : o.vel.y - 20 * DT);
          }
          a.g = moveCharacter(map.boxes, a.pos, a.vel, DT, R, H, a.g);
          if (far(b.pos, at)) { at = { ...b.pos }; near = nearBoxes(ref, at); }
          const was = { pos: { ...b.pos }, vel: { ...b.vel }, g: b.g };
          b.g = moveRef(near, b.pos, b.vel, DT, R, H, was.g);
          if (far(b.pos, was.pos)) {
            b.pos = was.pos; b.vel = was.vel;
            b.g = moveRef(ref, b.pos, b.vel, DT, R, H, was.g);
          }
          if (a.vel.x === 0 && sp > 0 && Math.abs(Math.cos(yaw)) > 0.1) blocked++;
          expect(a.pos).toEqual(b.pos);
          expect(a.vel).toEqual(b.vel);
          expect(a.g).toBe(b.g);
          steps++;
        }
      }
      expect(steps).toBe(150 * 120);
      expect(blocked).toBeGreaterThan(50);   // bài thử thật sự va vào tường nhiều lần
    }, 30000);   // 18 000 bước, mỗi bước so với bản duyệt hết hộp quanh người

    it(`${id}: blockedAt và supportBelow trả về như bản duyệt hết hộp`, () => {
      const map = buildMapData(id);
      const ref = solid(map.boxes);
      const half = map.size / 2, c = map.origin + half;
      let hits = 0;
      for (let i = 0; i < 3000; i++) {
        const x = c + (rnd() * 2 - 1) * half, y = rnd() * 8, z = c + (rnd() * 2 - 1) * half;
        const bl = blockedAt(map.boxes, x, y, z, R, H);
        if (bl) hits++;
        expect(bl).toBe(blockedAtRef(ref, x, y, z, R, H));
        expect(supportBelow(map.boxes, x, y, z, R, 3)).toBe(supportBelowRef(ref, x, y, z, R, 3));
      }
      expect(hits).toBeGreaterThan(100);
    });
  }
});
