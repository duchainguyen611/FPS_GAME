import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { BodyWorld } from '../../../src/game/bodyGround';
import { support, withSides, type BodyPart } from '../../../src/game/bodyShape';
import { CORPSE, CorpseSolver, Field, restSlope, seeded, slabTop, type EndPose, type Person, type Rest, type Slab } from '../../../src/game/corpsePose';
import type { AABB } from '../../../src/world/collision';

// ---------- Người giả: đúng khớp của mô hình .glb, mỗi khúc là một hộp ----------
const RIG: [name: string, parent: string | null, at: [number, number, number], box: [number, number, number, number, number, number]][] = [
  ['Hips', null, [0, 0.98, 0], [-0.16, -0.1, -0.1, 0.16, 0.1, 0.1]], ['Spine', 'Hips', [0, 0.1, 0], [-0.16, 0, -0.1, 0.16, 0.2, 0.1]],
  ['Chest', 'Spine', [0, 0.2, 0], [-0.19, 0, -0.12, 0.19, 0.24, 0.12]], ['Neck', 'Chest', [0, 0.24, 0], [-0.05, 0, -0.05, 0.05, 0.08, 0.05]],
  ['Head', 'Neck', [0, 0.08, 0], [-0.1, 0, -0.11, 0.1, 0.24, 0.11]],
  ...([['L', 1], ['R', -1]] as const).flatMap(([s, k]) => [
    [`UpperArm_${s}`, 'Chest', [0.19 * k, 0.2, 0], [-0.05, -0.3, -0.05, 0.05, 0.04, 0.05]], [`LowerArm_${s}`, `UpperArm_${s}`, [0, -0.3, 0], [-0.045, -0.27, -0.045, 0.045, 0, 0.045]],
    [`Hand_${s}`, `LowerArm_${s}`, [0, -0.27, 0], [-0.02, -0.17, -0.045, 0.02, 0, 0.045]],
    [`UpperLeg_${s}`, 'Hips', [0.1 * k, -0.04, 0], [-0.075, -0.44, -0.08, 0.075, 0, 0.08]], [`LowerLeg_${s}`, `UpperLeg_${s}`, [0, -0.44, 0], [-0.06, -0.43, -0.06, 0.06, 0, 0.06]],
    [`Foot_${s}`, `LowerLeg_${s}`, [0, -0.43, 0], [-0.05, -0.08, -0.08, 0.05, 0.03, 0.18]],
  ] as [string, string, [number, number, number], [number, number, number, number, number, number]][]),
];
function dummy() {
  const root = new THREE.Object3D(), body = new THREE.Object3D(), bones = new Map<string, THREE.Object3D>(), parts: BodyPart[] = [];
  root.add(body);
  for (const [name, parent, at, b] of RIG) {
    const o = new THREE.Object3D(); o.name = name; o.position.set(...at); (parent ? bones.get(parent)! : body).add(o); bones.set(name, o);
    const pts: THREE.Vector3[] = []; for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) pts.push(new THREE.Vector3(x, y, z));
    parts.push({ bone: o, points: withSides(support(pts)) });
  }
  root.updateMatrixWorld(true);
  return { root, body, bones, parts };
}
const quat = (x: number, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
/** Hai kiểu ngã phẳng: ngửa và úp, tay hơi dang. */
const pose = (face: 1 | -1): EndPose => ({ clip: face > 0 ? 'Up' : 'Down', hips: new THREE.Vector3(0, 0.12, 0), q: new Map(RIG.map(([n]) => [n, n === 'Hips' ? quat(-face * Math.PI / 2) : /UpperArm/.test(n) ? quat(0, 0, n.endsWith('L') ? 0.7 : -0.7) : quat(0)])) });

const box = (minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number, more: Partial<AABB> = {}): AABB => ({ minX, maxX, minY, maxY, minZ, maxZ, kind: 'wall' as AABB['kind'], ...more });
const FLOOR = box(-20, 20, -1, 0, -20, 20);
const RISE = 0.17, RUN = 0.3;
/** Cầu thang 14 bậc lên dần theo −z: mỗi bậc một hộp thật (như Hà Nội, Sài Gòn). */
const STAIRS = Array.from({ length: 14 }, (_, i) => box(-3, 3, 0, RISE * (i + 1), -9, 2 - RUN * i));
const stairY = (z: number) => Math.max(0, Math.min(14, Math.floor((2 - z) / RUN) + 1)) * RISE;
const RAMP = box(-3, 3, 0, 2, -2, 2, { ramp: { axis: 'z', up: -1 } }), rampY = (z: number) => THREE.MathUtils.clamp((2 - z) / 4, 0, 1) * 2;
const flat = (boxes: AABB[] = []): BodyWorld => ({ boxes: [FLOOR, ...boxes], surfaces: null });

function solve(w: BodyWorld, x: number, y: number, z: number, yaw: number, slabs: Slab[] = [], people: Person[] = [], seed = 1, d = dummy()) {
  const s = new CorpseSolver(d.root, d.body, d.parts), g = s.plan(w, x, y, z, yaw, [pose(1), pose(-1)], slabs, people, seeded(seed));
  let n = g.next(), steps = 0; while (!n.done) { n = g.next(); steps++; }
  const rest = n.value as Rest;
  // Dựng lại dáng nằm trên bộ xương riêng của bài kiểm tra: đo độc lập với số bộ giải tự báo
  d.root.position.copy(rest.at); d.root.rotation.y = rest.yaw; d.bones.get('Hips')!.position.copy(rest.hips);
  for (const [k, q] of rest.q) d.bones.get(k)!.quaternion.copy(q);
  d.root.updateMatrixWorld(true);
  const pts = d.parts.flatMap(({ bone, points }) => points.map((p) => p.clone().applyMatrix4(bone.matrixWorld)));
  const at = (n: string) => new THREE.Vector3().setFromMatrixPosition(d.bones.get(n)!.matrixWorld);
  /** Chỗ hở nhỏ nhất (m) giữa mặt đất và một chi (cả chi, tính từ khớp trên cùng). */
  const gapOf = (names: string[], ground: (p: THREE.Vector3) => number) => Math.min(...d.parts.filter((x) => names.includes(x.bone.name)).flatMap(({ bone, points }) => points.map((p) => p.clone().applyMatrix4(bone.matrixWorld))).map((p) => p.y - ground(p)));
  return { rest, pts, at, steps, gapOf };
}
/** Độ lún sâu nhất dưới mặt đất `ground` (m). */
const sink = (pts: THREE.Vector3[], ground: (p: THREE.Vector3) => number) => Math.max(0, ...pts.map((p) => ground(p) - p.y));

describe('restSlope: thân tựa lên mặt đất', () => {
  const t = Array.from({ length: 21 }, (_, i) => i * 0.04 - 0.14);
  it('đất phẳng thì nằm ngang', () => expect(restSlope(t, t.map(() => 1), 0.2, 1)).toBe(0));
  it('dốc đều thì nghiêng đúng bằng dốc', () => expect(restSlope(t, t.map((x) => x * 0.4), 0.2, 1)).toBeCloseTo(0.4, 6));
  it('cầu thang thì nằm trên các mũi bậc, nghiêng gần bằng độ dốc cầu thang', () => {
    const h = t.map((x) => Math.floor((x + 0.14) / RUN) * RISE), s = restSlope(t, h, 0.2, 1);
    expect(s).toBeGreaterThan(0.6 * RISE / RUN); expect(s).toBeLessThan(1.4 * RISE / RUN);
    // Đường tựa không cắt qua mũi bậc nào
    const i = t.findIndex((_, k) => t.every((x, j) => h[j] <= h[k] + s * (x - t[k]) + 1e-6));
    expect(i).toBeGreaterThanOrEqual(0);
  });
  it('không nghiêng quá mức cho phép', () => expect(restSlope(t, t.map((x) => x * 5), 0.2, 0.7)).toBe(0.7));
});

describe('Field: mặt đất quanh chỗ chết', () => {
  it('đi theo cầu thang từng bậc và không nhảy lên trần phía trên', () => {
    const w = flat([...STAIRS, box(-3, 3, 4.5, 4.7, -9, 9)]), f = new Field(w, 0, stairY(0), 0);
    for (const z of [1.2, 0.6, 0, -0.6, -1.1]) expect(f.ground(0, z)).toBeCloseTo(stairY(Math.round(z / 0.03) * 0.03), 5);
  });
  it('xác đang nằm là một phần của mặt đỡ', () => {
    const s: Slab = { inv: new THREE.Matrix4(), box: new THREE.Box3(new THREE.Vector3(-0.2, 0, -0.2), new THREE.Vector3(0.2, 0.25, 0.2)), x: 0, z: 0, r: 0.4 };
    const f = new Field(flat(), 0, 0, 0, [s]);
    expect(f.top(0, 0)).toBeCloseTo(0.25, 6); expect(f.ground(0, 0)).toBe(0); expect(f.corpse(0, 0)).toBe(true);
    expect(f.top(0.6, 0)).toBe(0); expect(f.corpse(0.6, 0)).toBe(false);
  });
  it('slabTop: hộp nghiêng cho mặt trên đúng, ngoài hộp thì không đỡ', () => {
    const m = new THREE.Matrix4().makeRotationZ(0.3), s: Slab = { inv: m.clone().invert(), box: new THREE.Box3(new THREE.Vector3(-1, -0.1, -1), new THREE.Vector3(1, 0.1, 1)), x: 0, z: 0, r: 2 };
    expect(slabTop(s, 0, 0)).toBeCloseTo(0.1 / Math.cos(0.3), 6); expect(slabTop(s, 0.5, 0)).toBeCloseTo(0.1 / Math.cos(0.3) + 0.5 * Math.tan(0.3), 6);
    expect(slabTop(s, 3, 0)).toBe(-Infinity);
  });
});

describe('CorpseSolver: chỗ nằm', () => {
  const YAWS = [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4];
  it.each(YAWS)('đất phẳng, hướng %f: không lún, nằm sát đất', (yaw) => {
    const { pts } = solve(flat(), 0, 0, 0, yaw);
    expect(sink(pts, () => 0)).toBeLessThan(0.003);
    expect(Math.min(...pts.map((p) => p.y))).toBeLessThan(0.02);
    expect(Math.max(...pts.map((p) => p.y))).toBeLessThan(0.45);
  });
  it.each(YAWS)('cầu thang, hướng %f: không cắm vào bậc, thân nghiêng theo thang', (yaw) => {
    const { pts, at, gapOf } = solve(flat(STAIRS), 0, stairY(0), 0, yaw);
    expect(sink(pts, (p) => stairY(p.z))).toBeLessThan(0.02);
    // Chân, tay bám bậc: đầu chi chạm bậc, không giơ lên trời
    for (const s of ['L', 'R']) { expect(gapOf([`LowerLeg_${s}`, `Foot_${s}`], (p) => stairY(p.z))).toBeLessThan(0.05); expect(gapOf([`LowerArm_${s}`, `Hand_${s}`], (p) => stairY(p.z))).toBeLessThan(0.05); }
    // Mọi phần thân nằm gần bậc, không lơ lửng: chỗ hở của mỗi khớp thân không quá một bậc
    for (const n of ['Hips', 'Chest', 'Head', 'Foot_L', 'Foot_R']) { const p = at(n); expect(p.y - stairY(p.z)).toBeLessThan(RISE + 0.28); }
    // Nằm dọc thang bao nhiêu thì đầu và hông chênh độ cao đúng cỡ độ dốc bấy nhiêu
    const a = at('Hips'), b = at('Neck'), along = a.z - b.z;
    if (Math.abs(along) > 0.35) { const tan = (b.y - a.y) / along; expect(tan).toBeGreaterThan(0.45 * RISE / RUN); expect(tan).toBeLessThan(1.6 * RISE / RUN); }
  });
  it.each([[1.9, 0], [1.9, Math.PI], [-2.1, 0], [-2.1, Math.PI], [-2.1, 1.2]])('chân thang / đầu thang (z = %f, hướng %f): người gập theo chỗ gãy, đùi và tay chân đều chạm', (z, yaw) => {
    const { pts, gapOf, rest } = solve(flat(STAIRS), 0, stairY(z), z, yaw), g = (p: THREE.Vector3) => stairY(p.z);
    expect(sink(pts, g)).toBeLessThan(0.02);
    for (const s of ['L', 'R']) {
      expect(gapOf([`UpperLeg_${s}`], g)).toBeLessThan(0.12);
      // Nằm úp mà chân chìa khỏi mép thềm: gối không gập ngược được, nên đùi tựa mép, cẳng chân thẳng hết cỡ rồi hở ra là đúng
      const straight = rest.clip === 'Down' && Math.abs(rest.q.get(`LowerLeg_${s}`)!.x) < 0.03;
      expect(gapOf([`LowerLeg_${s}`, `Foot_${s}`], g)).toBeLessThan(straight ? 0.2 : 0.05);
      expect(gapOf([`UpperArm_${s}`, `LowerArm_${s}`, `Hand_${s}`], g)).toBeLessThan(0.05);
    }
  });
  it.each([0, Math.PI])('dốc phẳng, nằm dọc dốc (%f): thân nghiêng bằng dốc', (yaw) => {
    const { pts, at } = solve(flat([RAMP]), 0, rampY(0), 0, yaw), a = at('Hips'), b = at('Neck');
    expect(sink(pts, (p) => rampY(p.z))).toBeLessThan(0.01);
    const lean = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)), want = Math.atan(0.5 * (a.z - b.z) / Math.hypot(b.x - a.x, b.z - a.z));
    expect(Math.abs(lean - want)).toBeLessThan(0.12);
  });
  it.each(YAWS)('sát tường 0,4 m, hướng %f: không thò vào tường', (yaw) => {
    const { pts, rest } = solve(flat([box(-6, 6, 0, 3, 0.4, 0.8)]), 0, 0, 0, yaw);
    expect(Math.max(...pts.map((p) => p.z))).toBeLessThan(0.4 + CORPSE.fine + 0.01); expect(rest.wall).toBeLessThanOrEqual(CORPSE.fine);
    expect(sink(pts, () => 0)).toBeLessThan(0.003);
  });
  it('bốn người chết cùng một chỗ: không ai lún đất, người sau tránh ra hoặc gác lên người trước', () => {
    const slabs: Slab[] = []; const mids: THREE.Vector3[] = [];
    for (let i = 0; i < 4; i++) {
      const { rest, pts, at } = solve(flat(), 0.1 * i, 0, 0, i * 1.1, slabs.slice(), [], i + 1);
      expect(sink(pts, () => 0)).toBeLessThan(0.003);
      expect(rest.sink).toBeLessThan(0.05);   // so với mặt đất CỘNG các xác đã nằm
      mids.push(at('Chest')); slabs.push(...rest.slabs);
    }
    for (let a = 0; a < 4; a++) for (let b = 0; b < a; b++) expect(mids[a].distanceTo(mids[b])).toBeGreaterThan(0.24);
  });
  it('tránh người đang đứng cạnh khi có hướng khác', () => {
    const who = { x: 0, y: 0, z: -0.8 }, { pts } = solve(flat(), 0, 0, 0, 0, [], [who]);
    expect(Math.min(...pts.map((p) => Math.hypot(p.x - who.x, p.z - who.z)))).toBeGreaterThan(0.15);
  });
  it.each([0, 1.3, 2.6])('kiếm dài liền bàn tay (Hero), hướng %f: nằm xuống đất, không dựng đứng', (yaw) => {
    const d = dummy(), hand = d.parts.find((p) => p.bone.name === 'Hand_R')!;
    for (const z of [0.3, 0.6, 0.9, 1.2]) for (const x of [-0.02, 0.02]) hand.points.push(new THREE.Vector3(x, -0.08, z));
    const { pts } = solve(flat(), 0, 0, 0, yaw, [], [], 1, d);
    expect(sink(pts, () => 0)).toBeLessThan(0.005);
    expect(Math.max(...hand.points.map((p) => p.clone().applyMatrix4(hand.bone.matrixWorld).y))).toBeLessThan(0.35);
  });
  it.each(YAWS)('mặt vẽ thấp hơn hộp va chạm gần một bậc (đầu thang Đà Nẵng), hướng %f: bậc đang đỡ người không bị coi là tường', (yaw) => {
    // Hộp bậc trên cùng cao 0,25 m nhưng hình vẽ ở đó là sàn thấp hơn; bên kia là bậc vẽ thấp hơn sàn va chạm 0,23 m
    const seen = (z: number) => (z < 0 && z > -0.75 ? 0 : z > 0.4 && z < 0.9 ? -0.23 : 0);
    const under = (o: THREE.Vector3, max: number, n?: THREE.Vector3) => { const t = o.y - seen(o.z); n?.set(0, 1, 0); return t >= 0 && t <= max ? t : null; };
    const w: BodyWorld = { boxes: [FLOOR, box(-5, 1.2, 0, 0.25, -0.75, 0)], surfaces: { under } }, f = new Field(w, 0, seen(-0.2), -0.2);
    for (const z of [-0.6, -0.3, -0.05, 0.2, 0.6, 0.8]) { expect(f.wall(0, z, 0)).toBe(false); expect(f.wall(0, z)).toBe(false); }
    const { pts, rest } = solve(w, 0, 0.25, -0.2, yaw);
    expect(rest.wall).toBe(0);
    expect(sink(pts, (p) => seen(p.z))).toBeLessThan(0.02);
    expect(Math.min(...pts.map((p) => p.y - seen(p.z)))).toBeLessThan(0.012);   // nằm sát, không hở bậc
  });
  it('bệ cao hơn một bậc ngay cạnh vẫn là tường', () => {
    const f = new Field(flat([box(0.3, 3, 0, 0.44, -3, 3)]), 0, 0, 0);
    expect(f.wall(0.5, 0, 0)).toBe(true); expect(f.wall(0.25, 0, 0.08)).toBe(true); expect(f.wall(0.1, 0, 0.08)).toBe(false);
  });
  it.each([[0, 1], [1.3, 2], [2.6, 3], [4, 4]])('quái có cánh sau lưng, hướng %f: ngã úp chứ không bị cánh kê lơ lửng; người khác không nằm lên khoảng rỗng của cánh', (yaw, seed) => {
    const d = dummy(), chest = d.parts.find((p) => p.bone.name === 'Chest')!;
    for (const x of [-0.7, 0.7]) for (const y of [0.1, 0.6]) chest.points.push(new THREE.Vector3(x, y, -0.8));   // hai cánh vươn ra sau 0,8 m
    const { rest, at } = solve(flat(), 0, 0, 0, yaw, [], [], seed, d);
    expect(rest.clip).toBe('Down');
    expect(Math.max(at('Hips').y, at('Chest').y)).toBeLessThan(0.3);
    const f = new Field(flat(), 0, 0, 0, rest.slabs), c = at('Chest');
    let high = 0; for (let x = -1.4; x <= 1.4; x += 0.05) for (let z = -1.4; z <= 1.4; z += 0.05) high = Math.max(high, f.top(c.x + x, c.z + z));
    expect(high).toBeGreaterThan(0.2); expect(high).toBeLessThan(0.55);
  });
  it('cùng hạt giống thì máy nào cũng ra một dáng; việc được chia thành nhiều bước', () => {
    const a = solve(flat(STAIRS), 0, stairY(0), 0, 1.3, [], [], 42), b = solve(flat(STAIRS), 0, stairY(0), 0, 1.3, [], [], 42);
    expect(b.rest.yaw).toBe(a.rest.yaw); expect(b.rest.at.toArray()).toEqual(a.rest.at.toArray()); expect(b.rest.q.get('Hips')!.toArray()).toEqual(a.rest.q.get('Hips')!.toArray());
    expect(a.steps).toBeGreaterThan(5);
  });
});
