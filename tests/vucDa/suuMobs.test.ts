import { Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SPECIES } from '../../src/game/vucDa/species/suu';
import { MOBS, type MobKind } from '../../src/game/vucDa/config';
import { mobParts, rayUnit } from '../../src/game/vucDa/mobs';
import { BODIES } from '../../src/game/vucDa/species/suu.body';
import { thap } from '../../src/game/vucDa/species/khungA';
import type { MobPose } from '../../src/game/vucDa/zodiac';

const rest: MobPose = { t: 1.07, seed: .18, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, dead: 0, stun: 0 };
const poses = [{}, { speed: 4, gait: .36 }, { swing: .82 }, { wind: .97 }, { strike: .72 }, { stun: 1 }, { dead: 1 }];
const targets: { id: MobKind; joint: string }[] = [
  { id: 'suu_n1', joint: 'loi' },
  { id: 'suu_n2', joint: 'truc' },
  { id: 'suu_v1', joint: 'cang' },
  { id: 'suu_v2', joint: 'loi' },
  { id: 'suu_e', joint: 'loi' },
];

function spawn(id: string) {
  const def = SPECIES[id], m = def.build(), meshes: Mesh[] = [];
  m.root.traverse(o => { if (o instanceof Mesh) meshes.push(o); });
  function pose(values: Partial<MobPose>) {
    def.animate(m.nodes, { ...rest, ...values }, m.glow);
    m.root.updateMatrixWorld(true);
  }
  return { ...m, pose, meshes };
}

describe.each(targets)('Quái con tầng Sửu · $id', ({ id, joint }) => {
  it('dùng lại hình học, vẫn có ánh sáng và tư thế riêng', () => {
    const a = spawn(id), b = spawn(id);
    expect(a.nodes.than).not.toBe(b.nodes.than);
    expect(a.glow).not.toBe(b.glow);
    a.meshes.forEach((mesh, i) => {
      expect(mesh.geometry).toBe(b.meshes[i].geometry);
      for (const attr of Object.values(mesh.geometry.attributes)) expect(attr.array.every(Number.isFinite)).toBe(true);
    });
    a.pose({ wind: .92 }); b.pose({});
    expect(a.glow.color.r).toBeGreaterThan(b.glow.color.r);
    a.pose({ dead: 1 });
    expect(a.glow.color.r).toBeLessThan(b.glow.color.r);
  });

  it('tâm từng bộ phận báo chiêu nằm trong vùng bắn ngắt khi lấy đà', () => {
    const a = spawn(id), box = BODIES[id].cut;
    const { parts, cut } = mobParts(id);
    const unit = { x: 0, y: 0, z: 0, yaw: 0, parts, over: cut, reach: MOBS[id].height + .9 };
    const eye = new Vector3(0, 1.58 - (BODIES[id].fly ?? 0), -6);
    const v = new Vector3(), center = new Vector3();
    const mesh = a.nodes[joint].children.find((o): o is Mesh => o instanceof Mesh && o.material === a.glow)!;
    const points = mesh.geometry.getAttribute('position');
    for (let i = 0; i < points.count; i++) center.add(v.fromBufferAttribute(points, i));
    center.divideScalar(points.count);
    for (const seed of [0, .18, .49, .78]) for (const wind of [.45, .65, .85, 1]) {
      a.pose({ seed, wind, t: wind * 1.74 });
      const aim = center.clone().applyMatrix4(mesh.matrixWorld);
      const msg = joint + ' ' + wind + ' ' + aim.toArray().map(n => n.toFixed(3));
      const dir = aim.clone().sub(eye).normalize();
      expect(rayUnit(unit, eye, dir, 10)?.part, msg).toBe('cut');
      // Kiểm cả đường nhìn, tránh cửa lò che lửa khi hộp ngắt vẫn nhận đạn.
      const first = new Raycaster(eye, dir).intersectObjects(a.meshes, false)[0];
      expect(first?.object === mesh, msg).toBe(true);
      aim.toArray().forEach((x, k) => {
        expect(x, msg).toBeGreaterThanOrEqual(box[k]);
        expect(x, msg).toBeLessThanOrEqual(box[k + 3]);
      });
    }
  });

  it('đứng trên mặt đất, đổ không chìm và có thể trở về thế nghỉ', () => {
    const a = spawn(id);
    a.pose({});
    const mat = Object.values(a.nodes).map(o => o.matrixWorld.clone());
    if (!BODIES[id].fly) expect(Math.abs(thap(a.root))).toBeLessThan(.045);
    for (const p of poses) {
      a.pose(p);
      for (const o of Object.values(a.nodes)) expect(o.matrixWorld.elements.every(Number.isFinite)).toBe(true);
    }
    expect(Math.abs(thap(a.root))).toBeLessThan(.046);
    a.pose({});
    Object.values(a.nodes).forEach((o, i) => expect(o.matrixWorld.equals(mat[i]), o.name).toBe(true));
  });
});

it('Thợ Rèn giữ chặt búa khi còn sống; lúc gục búa rời tay, bàn tay vẫn liền cánh tay', () => {
  const a = spawn('suu_v1');
  for (const pose of poses) {
    a.pose(pose);
    const p = a.nodes.cang.localToWorld(new Vector3(0, -.432, 0));
    expect(p.distanceTo(a.nodes.ban.getWorldPosition(new Vector3()))).toBeLessThan(1e-5);
    if (pose.dead) { expect(p.distanceTo(a.nodes.bua.getWorldPosition(new Vector3()))).toBeGreaterThan(.2); continue; }
    const grip = a.nodes.bua.getWorldPosition(new Vector3());
    expect(p.distanceTo(grip)).toBeLessThan(1e-5);
  }
});
