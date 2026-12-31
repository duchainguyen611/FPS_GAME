import { SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { MobKind } from '../../src/game/vucDa/config';
import { BODIES } from '../../src/game/vucDa/species/bodies';
import { SPECIES as DAU } from '../../src/game/vucDa/species/dau';
import { SPECIES as MUI } from '../../src/game/vucDa/species/mui';
import { SPECIES as NGO } from '../../src/game/vucDa/species/ngo';
import { SPECIES as HOI } from '../../src/game/vucDa/species/thiet_giac';
import { SPECIES as TUAT } from '../../src/game/vucDa/species/tuat';
import type { MobPose } from '../../src/game/vucDa/zodiac';
import { blank, look, REST } from './silhouette';

const ALL = { ...NGO, ...MUI, ...DAU, ...TUAT, ...HOI }, IDS = Object.keys(ALL) as MobKind[], v = new Vector3();
/**
 * `DIG`: phần cứng được ép vào đất bao nhiêu trong lúc đổ (m); `LYING`: lúc đã nằm yên. `GAP`: phần đỡ thân hở đất tối đa.
 * `JUMP`: một điểm trên mình dời tối đa bao xa trong một khung hình, trừ roi, bánh xe quay và cánh đập.
 */
const DIG = 0.16, LYING = 0.1, GAP = 0.03, JUMP = 0.45, FAST = /^(wheel|w\d|q\d|r\d)/;

function spawn(id: string) {
  const def = ALL[id], m = def.build(), mesh = m.root.children.filter((o): o is SkinnedMesh => o instanceof SkinnedMesh);
  const pose = (p: Partial<MobPose>) => { def.animate(m.nodes, { ...REST, seed: 0.2, ...p }, m.glow); m.root.updateMatrixWorld(true); for (const o of mesh) o.skeleton.update(); };
  const each = (step: number, fn: (bone: string, p: Vector3) => void) => { for (const o of mesh) { const S = o.geometry.attributes.skinIndex; for (let i = 0; i < S.count; i += step) { o.getVertexPosition(i, v); fn(o.skeleton.bones[S.getX(i)].name, v); } } };
  const lows = (step: number) => { const low = new Map<string, number>(); each(step, (b, p) => low.set(b, Math.min(low.get(b) ?? Infinity, p.y))); return low; };
  const points = () => { const out: [string, Vector3][] = []; each(29, (b, p) => out.push([b, p.clone()])); return out; };
  return { ...m, def, pose, lows, points };
}
const moved = (a: [string, Vector3][], b: [string, Vector3][]) => a.reduce((far, [k, p], i) => (FAST.test(k) ? far : Math.max(far, p.distanceTo(b[i][1]))), 0);

describe.each(IDS)('Quái con Ngọ, Mùi, Dậu, Tuất, Hợi · %s', (id) => {
  const a = spawn(id), down = a.def.down!, frames = Math.round(down.secs * 60);
  it.each([0.2, 0.8])('gục: nằm hẳn xuống đất, không lơ lửng, không lún, không giật khung (hướng ngã %s)', (seed) => {
    let last: [string, Vector3][] | null = null;
    for (let i = 1; i <= frames; i++) {
      a.pose({ seed, dead: i / frames }); const now = a.points(); if (last) expect(moved(last, now), `khung ${i}`).toBeLessThan(JUMP); last = now;
      if (i % 5 === 0 && i / frames >= (BODIES[id].fly ? down.hit : 0)) for (const [k, y] of a.lows(7)) expect(y, `${k} ở ${(i / frames).toFixed(2)}`).toBeGreaterThan(-DIG);
    }
    const low = a.lows(1); expect(Math.abs(Math.min(...down.on.map((k) => low.get(k)!)))).toBeLessThan(GAP);
    for (const [k, y] of low) expect(y, `${k} lúc nằm yên`).toBeGreaterThan(-LYING);
  });
  it('ngã hai bên khác nhau, gục từ thế nào cũng không giật', () => {
    a.pose({ seed: 0.2, dead: 1 }); const p = a.points(); a.pose({ seed: 0.8, dead: 1 }); expect(moved(p, a.points())).toBeGreaterThan(0.05);
    for (const from of [{}, { speed: 5, gait: 0.3 }, { swing: 0.7 }, { wind: 0.9 }, { strike: 0.6 }] as Partial<MobPose>[]) { a.pose(from); const q = a.points(); a.pose({ ...from, dead: 0.002 }); expect(moved(q, a.points()), JSON.stringify(from)).toBeLessThan(0.08); }
  });
  it('chết thì đèn và lửa sơn trên thân cùng tắt, con khác vẫn sáng; dựng lại thì về đúng thế cũ', () => {
    const b = spawn(id), tat = a.glow.userData.tat as { value: number } | undefined, kia = b.glow.userData.tat as { value: number } | undefined;
    a.pose({}); b.pose({}); const hot = a.glow.color.r + a.glow.color.g + a.glow.color.b, p = a.points(); a.pose({ dead: 1 });
    expect(a.glow.color.r + a.glow.color.g + a.glow.color.b).toBeLessThan(hot * 0.2); if (tat) { expect(tat.value).toBe(0); expect(kia!.value).toBe(1); }
    a.pose({}); expect(moved(p, a.points())).toBeLessThan(1e-6); if (tat) expect(tat.value).toBe(1);
  });
  it('đạn bắn vào thân đang đứng, đang chạy thì trúng; lấy đà thì chỗ sáng nằm trong vùng ngắt chiêu', () => {
    const o = blank(), w = blank(); for (const p of [{}, { speed: 4, gait: 0.25, t: 1.25 }, { speed: 4, gait: 0.75, t: 1.75 }]) for (const ang of [0, 0.7, Math.PI / 2]) look(id, a.def, p, ang, o, 0.06);
    expect(o.miss / o.seen, JSON.stringify(o.lost)).toBeLessThan(0.15);
    for (const wind of [0.6, 0.95]) for (const ang of [0, 0.5, -0.5]) look(id, a.def, { wind, t: 1 + wind }, ang, w, 0.06); expect(w.miss / w.seen, JSON.stringify(w.lost)).toBeLessThan(0.2); if (w.lamp) expect(w.lampHit / w.lamp).toBeGreaterThan(0.5);
  });
});

it('Phu Xỉ buông kìm thì bàn tay ở lại với cánh tay, không bị kéo dài theo', () => {
  const a = spawn('thiet_giac_v1'), dai = () => { const [x, y] = ['a2R', 'a3R'].map((k) => a.nodes[k].getWorldPosition(new Vector3())); let far = 0; a.points().forEach(([k, p]) => { if (k === 'a3R') far = Math.max(far, p.distanceTo(y)); }); return far + x.distanceTo(y); };
  a.pose({}); const song = dai(); for (const dead of [0.2, 0.5, 1]) { a.pose({ dead }); expect(dai(), `${dead}`).toBeLessThan(song * 1.05); }
});
