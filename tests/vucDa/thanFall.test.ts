import { SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SPECIES } from '../../src/game/vucDa/species/than';
import type { MobPose } from '../../src/game/vucDa/zodiac';

const rest: MobPose = { t: 1.07, seed: 0.2, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, dead: 0, stun: 0 };
/** Vạt lá, đuôi và ngón tay mềm được phép ép vào đất; còn lại không lún quá `DIG` (m). */
const SOFT = /^(body|tail|a3)/, DIG = 0.06, GAP = 0.03;
const v = new Vector3();

/** Điểm thấp nhất của từng khớp ở phần `dead` của cú gục, và tâm khối thân. */
function lows(id: string, seed: number, dead: number, from: Partial<MobPose> = {}) {
  const def = SPECIES[id], m = def.build(), mesh = m.root.children.find((o): o is SkinnedMesh => o instanceof SkinnedMesh)!;
  def.animate(m.nodes, { ...rest, seed, ...from, dead }, m.glow); m.root.updateMatrixWorld(true); mesh.skeleton.update();
  const low = new Map<string, number>(), P = mesh.geometry.attributes.position, S = mesh.geometry.attributes.skinIndex; let top = 0;
  for (let i = 0; i < P.count; i++) { mesh.getVertexPosition(i, v); const b = mesh.skeleton.bones[S.getX(i)].name; low.set(b, Math.min(low.get(b) ?? Infinity, v.y)); if (b === 'head') top = Math.max(top, v.y); }
  return { low, top, nodes: m.nodes };
}

describe.each(['than_n1', 'than_n2', 'than_v1', 'than_v2', 'than_e'])('Cú gục của quái con Thân · %s', (id) => {
  const down = SPECIES[id].down!;
  it.each([0.2, 0.8])('nằm hẳn xuống đất, không lơ lửng, không lún (hướng ngã %s)', (seed) => {
    const { low } = lows(id, seed, 1);
    const held = Math.min(...down.on.map((b) => low.get(b)!));
    expect(Math.abs(held)).toBeLessThan(GAP);
    for (const [bone, y] of low) if (!SOFT.test(bone)) expect(y, bone).toBeGreaterThan(-DIG);
    for (const foot of ['l3L', 'l3R']) if (low.has(foot)) expect(low.get(foot)!, foot).toBeLessThan(0.05);
  });
  it('đầu rơi thấp hơn nửa tầm đứng', () => { if (id !== 'than_n2') expect(lows(id, 0.2, 1).top).toBeLessThan(lows(id, 0.2, 0).top * 0.62); });
  it('ngã hai bên khác nhau', () => { const a = lows(id, 0.2, 1).nodes, b = lows(id, 0.8, 1).nodes; expect(a.body.quaternion.angleTo(b.body.quaternion)).toBeGreaterThan(0.05); });
  it.each([['đang đứng', {}], ['đang chạy', { speed: 5, gait: 0.3 }], ['đang vung tay', { swing: 0.7 }], ['đang ra chiêu', { wind: 0.9 }]] as [string, Partial<MobPose>][])('gục lúc %s thì không giật thế', (_, from) => {
    const a = lows(id, 0.2, 0, from).nodes, b = lows(id, 0.2, 0.002, from).nodes;
    for (const k in a) if (!/^(line|reel)/.test(k)) expect(a[k].getWorldPosition(new Vector3()).distanceTo(b[k].getWorldPosition(new Vector3())), k).toBeLessThan(0.08);
  });
});
