import { beforeAll, describe, expect, it } from 'vitest';
import { buildMapData, type MapData } from '../src/world/mapData';
import { lineOfSight, moveCharacter, traceBullet } from '../src/world/collision';
import { GRAVITY, JUMP_V } from '../src/game/character';

// Lỗi 2026-12-25 "thanh lan can tàng hình": hộp lan can kè cao 1,25 m chặn cả lựu, tầm nhìn, trong khi tay vịn nhìn thấy cao 1,0 m.
// Người thì vẫn phải bị chặn đủ 1,25 m: chân lan can có gờ đứng lên được, thấp hơn là nhảy qua ra kênh.
const GROUND = 4, R = 0.35, H = 1.8, SPEED = 5;
/** Chỗ đứng trong phố, hướng ra kênh (x, z), mép gờ đá chân lan can phía người đứng. */
const SPOTS = [
  { name: 'kè nam', x: 5, z: 66, dx: 0, dz: 1, face: 67.5 },
  { name: 'kè tây', x: -50, z: 4, dx: 1, dz: 0, face: -48.5 },
  { name: 'kè bắc', x: -14, z: -6, dx: 0, dz: 1, face: -4.5 },
];
describe('lan can kè Đà Nẵng', () => {
  let map: MapData;
  beforeAll(() => { map = buildMapData('da_nang'); }, 60_000);

  for (const s of SPOTS) {
    it(`${s.name}: đạn và tầm nhìn đi lọt phía trên tay vịn`, () => {
      for (const y of [1.1, 1.2]) {
        const a = { x: s.x, y: GROUND + y, z: s.z }, b = { x: s.x + s.dx * 4, y: GROUND + y, z: s.z + s.dz * 4 };
        expect(lineOfSight(map.boxes, a, b), `cao ${y}`).toBe(true);
        expect(traceBullet(map.boxes, a, { x: s.dx, y: 0, z: s.dz }, 4, 0).layers.length, `cao ${y}`).toBe(0);
      }
    });
    it(`${s.name}: tay vịn vẫn chặn tầm bắn ngang nó`, () => {
      const y = GROUND + 0.93;
      expect(lineOfSight(map.boxes, { x: s.x, y, z: s.z }, { x: s.x + s.dx * 4, y, z: s.z + s.dz * 4 })).toBe(false);
    });
    it(`${s.name}: người đi tới sát gờ chân lan can, chạy nhảy không qua được`, () => {
      const pos = { x: s.x, y: GROUND, z: s.z }, vel = { x: 0, y: 0, z: 0 }, dt = 1 / 120;
      let ground = true;
      for (let t = 0; t < 4; t += dt) {
        vel.x = s.dx * SPEED; vel.z = s.dz * SPEED;
        if (ground && t > 1) vel.y = JUMP_V;
        vel.y -= GRAVITY * dt;
        ground = moveCharacter(map.boxes, pos, vel, dt, R, H, ground && vel.y <= 0);
      }
      const along = s.dx ? pos.x * s.dx : pos.z * s.dz, face = s.face * (s.dx || s.dz);
      expect(along).toBeLessThan(face);                    // vẫn ở phía phố
      expect(along).toBeGreaterThan(face - R - 0.08);      // không bị đẩy ra xa gờ chân
    });
  }
});
