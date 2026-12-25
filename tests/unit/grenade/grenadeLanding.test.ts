import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Character } from '../../../src/game/character';
import { GRENADE_RULES, Grenades, integrateGrenade, simulateGrenade, throwOrigin } from '../../../src/game/grenades';
import { R } from '../../../src/game/grenadePhysics';
import { insideSolid, type AABB } from '../../../src/world/collision';

const DT = 1 / 60;
/** Tường nhà cao 8 m, mặt tường ở z = 0 (người ném đứng phía z > 0, ném về −z). */
const wall: AABB = { minX: -20, maxX: 20, minY: 0, maxY: 8, minZ: -1, maxZ: 0, kind: 'wall' };
/** Mắt người đứng áp sát tường (bán kính người 0,35 m). */
const hugging = { x: 0, y: 1.65, z: 0.36 };
const toWall = { x: 0, y: 0, z: -1 };

function run(type: 'luuNo' | 'luuChop', origin: THREE.Vector3, vel: THREE.Vector3, boxes: AABB[]) {
  let boom: { pos: THREE.Vector3; time: number } | null = null, t = 0;
  const g = new Grenades(new THREE.Scene(), {
    detonate: (_ty, pos) => { boom ??= { pos: pos.clone(), time: t }; },
    bounce() {}, smokePop() {}, fireSound() {}, decoyShot() {},
  });
  g.throw({} as Character, type, origin, vel);
  while (!boom && t < 8) { t += DT; g.update(DT, t, boxes); }
  return boom as { pos: THREE.Vector3; time: number } | null;
}

describe('lựu nổ chạm mặt phẳng mới nổ', () => {
  it('hết ngòi khi còn đang bay thì chưa nổ, chạm đất mới nổ', () => {
    const b = run('luuNo', new THREE.Vector3(0, 1.65, 5), new THREE.Vector3(3, 14, 0), [wall]);
    expect(b).not.toBeNull();
    expect(b!.time).toBeGreaterThan(GRENADE_RULES.fuse + 0.5);
    expect(b!.pos.y).toBeCloseTo(R, 3);
  });

  it('đập tường giữa trời: rơi xuống đất rồi mới nổ', () => {
    const b = run('luuNo', new THREE.Vector3(0, 1.65, 12), new THREE.Vector3(0, 9, -12), [wall]);
    expect(b!.pos.y).toBeLessThan(0.5)   // đã chạm đất, có thể đang nảy thấp
    expect(b!.pos.z).toBeGreaterThan(R);
  });

  it('chạm đất sớm thì vẫn đợi đủ ngòi', () => {
    const b = run('luuNo', new THREE.Vector3(0, 1.65, 5), new THREE.Vector3(0, -4, 0), [wall]);
    expect(b!.time).toBeCloseTo(GRENADE_RULES.fuse, 1);
  });

  it('mô phỏng của bot khớp quả lựu thật', () => {
    const b = run('luuNo', new THREE.Vector3(0, 1.65, 12), new THREE.Vector3(0, 9, -12), [wall])!;
    const s = simulateGrenade('luuNo', { x: 0, y: 1.65, z: 12 }, { x: 0, y: 9, z: -12 }, [wall])!;
    expect(s.time).toBeCloseTo(b.time, 5);
    expect(s.pos.z).toBeCloseTo(b.pos.z, 5);
  });

  it('lựu chớp vẫn nổ trên không đúng giờ', () => {
    const b = run('luuChop', new THREE.Vector3(0, 1.65, 5), new THREE.Vector3(3, 14, 0), [wall]);
    expect(b!.time).toBeCloseTo(GRENADE_RULES.fuse, 1);
    expect(b!.pos.y).toBeGreaterThan(5);
  });
});

describe('lựu không dính tường', () => {
  it('đứng áp tường ném vào tường: điểm thả nằm ngoài tường, lựu bật ra rồi rơi xuống đất', () => {
    const o = throwOrigin(hugging, toWall, 0.35, [wall]);
    expect(insideSolid(wall, o.x, o.y, o.z, R)).toBe(false);
    const b = run('luuNo', new THREE.Vector3(o.x, o.y, o.z), new THREE.Vector3(0, 0, -19), [wall]);
    expect(b!.pos.y).toBeCloseTo(R, 3);
    expect(b!.pos.z).toBeGreaterThan(0.5);
  });

  it('chỗ trống thì điểm thả giữ nguyên', () => {
    expect(throwOrigin({ x: 0, y: 1.65, z: 5 }, toWall, 0.35, [wall])).toEqual({ x: 0, y: 1.65, z: 4.65 });
  });

  it('khe giữa mái dốc và tường: lựu lăn vào rồi nằm yên, không treo với vận tốc còn nguyên', () => {
    // Mái dốc thấp dần về phía tường
    const roof: AABB = { minX: -5, maxX: 5, minY: 3, maxY: 5, minZ: 0, maxZ: 4, kind: 'wall', ramp: { axis: 'z', up: 1 } };
    const pos = { x: 0, y: 5.5, z: 3 }, vel = { x: 0, y: 0, z: -3 };
    for (let i = 0; i < 480; i++) integrateGrenade(pos, vel, DT, [wall, roof]);
    expect(Math.hypot(vel.x, vel.y, vel.z)).toBeLessThan(0.3);
    expect(pos.y).toBeLessThan(3.4);
  });
});
