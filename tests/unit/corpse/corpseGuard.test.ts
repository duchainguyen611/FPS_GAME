import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { BodyWorld } from '../../../src/game/bodyGround';
import type { BodyPart } from '../../../src/game/bodyShape';
import { CorpseSolver, Field, seeded, type EndPose, type Slab } from '../../../src/game/corpsePose';

const NAMES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'UpperArm_L', 'LowerArm_L', 'Hand_L', 'UpperArm_R', 'LowerArm_R', 'Hand_R', 'UpperLeg_L', 'LowerLeg_L', 'Foot_L', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R'];
const UP: Record<string, [string, number, number]> = { Spine: ['Hips', 0, 0.1], Chest: ['Spine', 0, 0.2], Neck: ['Chest', 0, 0.24], Head: ['Neck', 0, 0.08] };
for (const [s, k] of [['L', 1], ['R', -1]] as const) Object.assign(UP, { [`UpperArm_${s}`]: ['Chest', 0.19 * k, 0.2], [`LowerArm_${s}`]: [`UpperArm_${s}`, 0, -0.3], [`Hand_${s}`]: [`LowerArm_${s}`, 0, -0.27], [`UpperLeg_${s}`]: ['Hips', 0.1 * k, -0.04], [`LowerLeg_${s}`]: [`UpperLeg_${s}`, 0, -0.44], [`Foot_${s}`]: [`LowerLeg_${s}`, 0, -0.43] });
function person() {
  const root = new THREE.Object3D(), body = new THREE.Object3D(), bones = new Map<string, THREE.Object3D>(), parts: BodyPart[] = []; root.add(body);
  for (const n of NAMES) {
    const o = new THREE.Object3D(), u = UP[n]; o.name = n; o.position.set(u?.[1] ?? 0, u?.[2] ?? 0.98, 0); (u ? bones.get(u[0])! : body).add(o); bones.set(n, o);
    parts.push({ bone: o, points: [-0.05, 0.05].flatMap((x) => [-0.06, 0.06].map((z) => new THREE.Vector3(x, 0, z))) });
  }
  root.updateMatrixWorld(true); return { root, body, bones, parts };
}
const lie: EndPose = { clip: 'Up', hips: new THREE.Vector3(0, 0.12, 0), q: new Map(NAMES.map((n) => [n, n === 'Hips' ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2) : new THREE.Quaternion()])) };
const world: BodyWorld = { boxes: [{ minX: -20, maxX: 20, minY: -1, maxY: 0, minZ: -20, maxZ: 20, kind: 'wall' } as never], surfaces: null };

describe('giữ người đang ngã khỏi lún', () => {
  it('không lục tìm xương theo tên ở mỗi khung, và kéo được thân lên khỏi mặt đất', () => {
    const p = person(), s = new CorpseSolver(p.root, p.body, p.parts), g = s.plan(world, 0, 0, 0, 0, [lie], [], [], seeded(1)); while (!g.next().done) { /* giải tới xong */ }
    const look = vi.spyOn(THREE.Object3D.prototype, 'getObjectByName');
    p.bones.get('Hips')!.position.y = 0.4;   // hông thấp, chân vẫn duỗi thẳng xuống: bàn chân lún ~0,5 m
    s.guard(p.root); expect(look).not.toHaveBeenCalled(); look.mockRestore();
    p.root.updateMatrixWorld(true);
    const low = Math.min(...p.parts.flatMap(({ bone, points }) => points.map((v) => v.clone().applyMatrix4(bone.matrixWorld).y)));
    expect(low).toBeGreaterThan(-0.06); expect(s.bone('Foot_L')).toBe(p.bones.get('Foot_L'));
  });

  it('mặt đỡ nhớ theo ô vẫn là chỗ cao nhất trong bốn góc ô', () => {
    const box = new THREE.Box3(new THREE.Vector3(-0.2, 0, -0.2), new THREE.Vector3(0.2, 0.3, 0.2)), slab: Slab = { inv: new THREE.Matrix4(), box, x: 0, z: 0, r: 0.5 };
    const f = new Field(world, 0, 0, 0, [slab], 0.1);
    for (let i = 0; i < 2; i++) { expect(f.top(0.01, 0.01)).toBeCloseTo(0.3, 6); expect(f.top(0.25, 0.01)).toBeCloseTo(0.3, 6); expect(f.top(0.55, 0.55)).toBeCloseTo(0, 6); }
  });
});
