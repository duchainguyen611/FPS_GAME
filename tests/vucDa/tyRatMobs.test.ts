import { Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SPECIES } from '../../src/game/vucDa/species/ty_rat';
import { MOBS, type MobKind } from '../../src/game/vucDa/config';
import { mobParts, rayUnit } from '../../src/game/vucDa/mobs';
import { BODIES } from '../../src/game/vucDa/species/ty_rat.body';
import { thap } from '../../src/game/vucDa/species/khungA';
import type { MobPose } from '../../src/game/vucDa/zodiac';

const rest: MobPose = { t: 1.07, seed: .18, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, dead: 0, stun: 0 };
const poses = [{}, { speed: 4, gait: .36 }, { swing: .82 }, { wind: .97 }, { strike: .72 }, { stun: 1 }, { dead: 1 }];
const targets: { id: MobKind; joints: string[] }[] = [
  { id: 'ty_rat_n1', joints: ['duoi'] },
  { id: 'ty_rat_n2', joints: ['bac'] },
  { id: 'ty_rat_v1', joints: ['tay'] },
  { id: 'ty_rat_v2', joints: ['than'] },
  { id: 'ty_rat_e', joints: ['k0', 'k1'] },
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

describe.each(targets)('Quái con tầng Tý · $id', ({ id, joints }) => {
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
    for (const name of joints) {
      const mesh = a.nodes[name].children.find((o): o is Mesh => o instanceof Mesh && o.material === a.glow)!;
      const points = mesh.geometry.getAttribute('position');
      // Hai bản lề cùng lưới, đo riêng từng bên để tránh trung bình triệt tiêu sai lệch.
      const sides = id === 'ty_rat_v2' ? [1, -1] : [0];
      for (const side of sides) for (const wind of [.45, .65, .85, 1]) {
        a.pose({ wind, t: wind * 1.74 });
        let count = 0;
        center.set(0, 0, 0);
        for (let i = 0; i < points.count; i++) {
          if (side && side * points.getX(i) < 0) continue;
          center.add(v.fromBufferAttribute(points, i));
          count++;
        }
        expect(count).toBeGreaterThan(0);
        center.divideScalar(count).applyMatrix4(mesh.matrixWorld);
        const msg = name + ' ' + wind + ' ' + center.toArray().map(n => n.toFixed(3));
        const dir = center.clone().sub(eye).normalize();
        expect(rayUnit(unit, eye, dir, 10)?.part, msg).toBe('cut');
        // Nắp dựng có thể che bản lề dù phép dò đạn vẫn cho ngắt chiêu.
        if (id === 'ty_rat_v2') {
          const first = new Raycaster(eye, dir).intersectObjects(a.meshes, false)[0];
          expect(first?.object === mesh, msg).toBe(true);
        }
        center.toArray().forEach((x, k) => {
          expect(x, msg).toBeGreaterThanOrEqual(box[k]);
          expect(x, msg).toBeLessThanOrEqual(box[k + 3]);
        });
      }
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

it('Chuột chũi giữ dây ở cả hai trục kéo khi chạy, mở và khép lưỡi', () => {
  const a = spawn('ty_rat_e');
  for (const pose of poses) {
    a.pose(pose);
    for (const i of [0, 1]) {
      const end = a.nodes['day' + i].localToWorld(new Vector3(0, 1, 0));
      const pivot = a.nodes['k' + i].getWorldPosition(new Vector3());
      expect(end.distanceTo(pivot)).toBeLessThan(1e-5);
    }
  }
});
