import { SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SPECIES } from '../../src/game/vucDa/species/than';
import { BODIES } from '../../src/game/vucDa/species/than.body';
import { MOBS, RULES, type MobKind } from '../../src/game/vucDa/config';
import { ACTS, type Cast } from '../../src/game/vucDa/mobActs';
import { HOOK, hookAt } from '../../src/game/vucDa/art/mobs';
import type { MobPose } from '../../src/game/vucDa/zodiac';
import { blank, look } from './silhouette';

const rest: MobPose = { t: 1.07, seed: .18, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, dead: 0, stun: 0 };
const targets = [
  { id: 'than_n1', joints: ['bag'] },
  { id: 'than_n2', joints: ['w2L', 'w2R'] },
  { id: 'than_v1', joints: ['drum'] },
  { id: 'than_v2', joints: ['ring'] },
  { id: 'than_e', joints: ['hookR'] },
];

function spawn(id: string) {
  const def = SPECIES[id], m = def.build();
  const meshes = m.root.children.filter((o): o is SkinnedMesh => o instanceof SkinnedMesh);
  const pose = (values: Partial<MobPose>) => {
    def.animate(m.nodes, { ...rest, ...values }, m.glow);
    m.root.updateMatrixWorld(true);
  };
  return { ...m, pose, meshes };
}

describe.each(targets)('Quái con của Thân · $id', ({ id, joints }) => {
  it('dùng chung hai lưới nhưng mỗi con có tư thế và độ sáng độc lập', () => {
    const a = spawn(id), b = spawn(id);
    expect(a.meshes).toHaveLength(2);
    a.meshes.forEach((mesh, i) => {
      expect(mesh.geometry).toBe(b.meshes[i].geometry);
      expect(mesh.skeleton).not.toBe(b.meshes[i].skeleton);
      for (const key of ['position', 'normal', 'skinWeight', 'color'])
        expect(mesh.geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
    });
    a.pose({ wind: .93 }); b.pose({});
    expect(a.glow.color.r).toBeGreaterThan(b.glow.color.r);
    expect(a.nodes.head).not.toBe(b.nodes.head);
    a.pose({ dead: 1 });
    expect(a.glow.color.r).toBeLessThan(b.glow.color.r);
  });

  it('tâm phần sáng dùng để ngắt đòn trùng với vùng bắn khi lấy đà', () => {
    const a = spawn(id), box = BODIES[id].cut;
    const lamp = a.meshes.find(o => o.material === a.glow)!;
    const skin = lamp.geometry.getAttribute('skinIndex');
    const v = new Vector3(), center = new Vector3();
    for (const name of joints) {
      const points: number[] = [];
      for (let i = 0; i < skin.count; i++) if (lamp.skeleton.bones[skin.getX(i)].name === name) points.push(i);
      expect(points.length).toBeGreaterThan(0);
      for (const wind of [.47, .65, .85, 1]) {
        a.pose({ wind, t: wind * 1.74 });
        center.set(0, 0, 0);
        for (const i of points) center.add(lamp.getVertexPosition(i, v));
        center.divideScalar(points.length);
        center.toArray().forEach((x, k) => {
          const msg = name + ' ' + wind + ' ' + center.toArray().map(n => n.toFixed(3));
          expect(x, msg).toBeGreaterThanOrEqual(box[k]);
          expect(x, msg).toBeLessThanOrEqual(box[k + 3]);
        });
      }
    }
  });

  it('sau khi chạy, đánh, bị ngắt và ngã, trả đúng thế nghỉ khi tái sử dụng', () => {
    const a = spawn(id);
    a.pose({});
    const restMatrices = Object.values(a.nodes).map(o => o.matrixWorld.clone());
    for (const p of [{ speed: 4, gait: .36 }, { swing: .82 }, { swing: 1.2 }, { wind: .97 }, { strike: .72 }, { stun: 1 }, { dead: 1 }]) {
      a.pose(p);
      for (const o of Object.values(a.nodes)) expect(o.matrixWorld.elements.every(Number.isFinite)).toBe(true);
    }
    a.pose({});
    Object.values(a.nodes).forEach((o, i) => expect(o.matrixWorld.equals(restMatrices[i]), o.name).toBe(true));
  });
});

it('Khỉ Móc kéo cáp từ tời tới gốc từng móc trong suốt cú vung', () => {
  const a = spawn('than_e');
  for (const pose of [{}, { speed: 4, gait: .43 }, { wind: .87 }, { strike: .79 }, { swing: .7 }, { swing: 1 }, { stun: .95 }, { dead: .84 }]) {
    a.pose(pose);
    for (const side of ['R', 'L']) {
      const end = a.nodes['line' + side].localToWorld(new Vector3(0, -1, 0));
      const hook = a.nodes['hook' + side].getWorldPosition(new Vector3());
      expect(end.distanceTo(hook)).toBeLessThan(1e-5);
    }
  }
});

// Đổi hình quái mà quên than.body.ts thì ba số này hỏng ngay: đạn xuyên qua thân, trúng đầu không tính, bắn chỗ sáng không ngắt được chiêu.
const FRONT = [0, 0.7, Math.PI / 2, Math.PI], LOOSE = /^(tail|line|w[12])/;   // đuôi, dây, cánh: mảnh quá, cố ý không tính trúng
const see = (id: string, poses: Partial<MobPose>[], sides = FRONT) => { const o = blank(); for (const p of poses) for (const a of sides) look(id as MobKind, SPECIES[id], p, a, o, 0.05, LOOSE); return o; };
describe.each(targets)('Vùng trúng đạn khớp hình · $id', ({ id }) => {
  const fly = id === 'than_n2';
  it('đứng và chạy: đạn bắn vào thân không bay xuyên qua, bắn vào đầu thì tính trúng đầu', () => {
    const o = see(id, [{}, { t: 3.3 }, ...[0, 0.25, 0.5, 0.75].map((gait) => ({ speed: 4, gait, t: 1 + gait }))]);
    expect(o.miss / o.seen, JSON.stringify(o.lost)).toBeLessThan(fly ? 0.35 : 0.13);
    expect(o.headHit / o.head).toBeGreaterThan(0.65); expect(o.headWrong / o.headBox).toBeLessThan(fly ? 0.45 : 0.25);
    expect(o.air / o.seen).toBeLessThan(0.5);
  });
  it.skipIf(fly)('lấy đà: bắn chỗ sáng từ phía trước là trúng vùng ngắt', () => {
    const o = see(id, [0.5, 0.7, 0.95].map((wind) => ({ wind, t: 1 + wind })), [0, 0.5, -0.5]);
    expect(o.lampHit / o.lamp).toBeGreaterThan(0.93);
  });
});

describe('Chiêu của quái Thân khớp với động tác', () => {
  it.each([0.2, 0.8])('Tượng Đối Trọng (số riêng %s): bên nào nổ vòng trước thì tay bên đó nện trước, một giây sau tới tay kia', (seed) => {
    const a = spawn('than_v2'), v = new Vector3(), low = (n: string) => a.nodes[n].getWorldPosition(v).y;
    const zones = ACTS.than_v2.zones!({ o: { seed }, x: 0, z: 0, yaw: 0, tx: 0, tz: -6, d: 6 } as unknown as Cast), arm = (i: number) => ((zones[i].s as { x: number }).x > 0 ? 'wtR' : 'wtL');
    const [one, two] = [arm(0), arm(1)]; expect(one).not.toBe(two);
    const after = (since: number) => a.pose({ seed, since, strike: Math.max(0, 1 - since / 0.45), t: 1 + since });
    a.pose({ seed, wind: 1 }); expect(low(one) - low(two), 'gồng: tay nện trước đang giơ').toBeGreaterThan(0.8);
    after(0.1); expect(low(one)).toBeLessThan(1);
    after(0.7); expect(low(two) - low(one), 'tay kia đã giơ lên').toBeGreaterThan(0.8);
    after(zones[1].at!); expect(low(two), 'nện đúng lúc vòng hai nổ').toBeLessThan(1);
    after(1.6); const x = low('wtR'); a.pose({ seed, t: 2.6 }); expect(Math.abs(low('wtR') - x)).toBeLessThan(0.02);
    // Quái đứng lại cho hết nhịp hai, đòn thường kế không chen vào
    expect(RULES.mobRest + (ACTS.than_v2.rest ?? 0)).toBeGreaterThan(zones[1].at!);
  });
  it('Khỉ Móc: xích phóng ra từ đúng cái móc đang giơ', () => {
    const a = spawn('than_e'), v = new Vector3(), from = hookAt({ x: 0, y: 0, z: 0 }, 0, 0);
    for (const wind of [HOOK.from + 0.05, 0.6, 0.8, 1]) { a.pose({ wind, t: 1 + 4 * wind }); expect(a.nodes.hookR.getWorldPosition(v).distanceTo(new Vector3(from.x, from.y, from.z)), `gồng ${wind}`).toBeLessThan(0.15); }
    expect(MOBS.than_e.warn).toBeGreaterThan(1);
  });
});
