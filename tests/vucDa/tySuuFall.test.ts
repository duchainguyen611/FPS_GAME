import { type BufferAttribute, Mesh, type Object3D, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { MobKind } from '../../src/game/vucDa/config';
import { mobParts, rayUnit } from '../../src/game/vucDa/mobs';
import { BODIES } from '../../src/game/vucDa/species/bodies';
import { SPECIES as DAN } from '../../src/game/vucDa/species/dan';
import { SPECIES as THIN } from '../../src/game/vucDa/species/hac_long_dia_tam';
import { SPECIES as MAO } from '../../src/game/vucDa/species/mao';
import { SPECIES as SUU } from '../../src/game/vucDa/species/suu';
import { SPECIES as TI } from '../../src/game/vucDa/species/ti_snake';
import { SPECIES as TY } from '../../src/game/vucDa/species/ty_rat';
import type { MobPose } from '../../src/game/vucDa/zodiac';

const ALL = { ...TY, ...SUU, ...DAN, ...MAO, ...THIN, ...TI }, IDS = Object.keys(ALL) as MobKind[], rest: MobPose = { t: 1.07, seed: 0.2, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, dead: 0, stun: 0 };
/** Dải vải, tua, dây, nước và đuôi mềm được phép ép vào đất; còn lại không lún quá `DIG` (m). `SPIN`: bộ phận quay tít nên không đo giật khung. */
const SOFT = /^(dai|tua|day|bac|nuoc)/, SPIN = /^(quat|duoi|dai|tua|day)/, DIG = 0.08, GAP = 0.03, v = new Vector3();

function spawn(id: string) {
  const def = ALL[id], m = def.build(), name = new Map<Object3D, string>(Object.entries(m.nodes).map(([k, o]) => [o, k])), mesh: [string, Mesh][] = [];
  m.root.traverse((o) => { if (!(o instanceof Mesh)) return; let q: Object3D = o; while (!name.has(q)) q = q.parent!; mesh.push([name.get(q)!, o]); });
  const pose = (p: Partial<MobPose>) => { def.animate(m.nodes, { ...rest, ...p }, m.glow); m.root.updateMatrixWorld(true); };
  const each = (fn: (node: string, x: number, y: number, z: number, i: number) => void, step = 1) => mesh.forEach(([k, o], n) => { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i += step) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); fn(k, v.x, v.y, v.z, n * 1e5 + i); } });
  const lows = () => { const low = new Map<string, number>(); each((k, _x, y) => low.set(k, Math.min(low.get(k) ?? Infinity, y))); return low; };
  const points = () => { const out = new Map<number, [string, number, number, number]>(); each((k, x, y, z, i) => out.set(i, [k, x, y, z]), 23); return out; };
  return { def, m, mesh, pose, lows, points };
}
/** Quãng dời xa nhất của một điểm giữa hai lần chụp, bỏ các bộ phận quay tít. */
const moved = (a: ReturnType<ReturnType<typeof spawn>['points']>, b: typeof a) => { let far = 0; for (const [i, p] of a) if (!SPIN.test(p[0])) { const q = b.get(i)!; far = Math.max(far, Math.hypot(p[1] - q[1], p[2] - q[2], p[3] - q[3])); } return far; };

describe.each(IDS)('Cú gục của quái con Tý, Sửu, Dần, Mão, Thìn, Tỵ · %s', (id) => {
  const a = spawn(id), down = a.def.down!, frames = Math.round(down.secs * 60);
  it.each([0.2, 0.8])('nằm hẳn xuống đất, không lơ lửng, không lún, không giật khung (hướng ngã %s)', (seed) => {
    let last: ReturnType<typeof a.points> | null = null;
    for (let i = 1; i <= frames; i++) {
      a.pose({ seed, dead: i / frames }); const now = a.points(); if (last) expect(moved(last, now), `khung ${i}`).toBeLessThan(0.45); last = now;
      // Lúc đầu con vật bay còn treo dải thấp hơn gốc thân, độ cao bay do phần chung lo
      if (i % 4 === 0 && i / frames >= (BODIES[id].fly ? down.hit : 0)) for (const [k, y] of a.lows()) if (!SOFT.test(k)) expect(y, `${k} ở ${(i / frames).toFixed(2)}`).toBeGreaterThan(-DIG);
    }
    const low = a.lows(); expect(Math.abs(Math.min(...down.on.map((k) => low.get(k)!)))).toBeLessThan(GAP);
    // Nằm nghiêng thì tay trên gác lên thân, chỉ cần tay dưới chạm đất
    const arms = ['tay', 'tayT'].filter((k) => low.has(k)).map((k) => low.get(k)!); if (arms.length) expect(Math.min(...arms)).toBeLessThan(0.3); for (const k of ['bua', 'liem', 'kich', 'neo', 'kinh', 'gia']) if (low.has(k)) expect(low.get(k)!, k).toBeLessThan(0.15);
  });
  it('ngã hai bên khác nhau', () => { a.pose({ seed: 0.2, dead: 1 }); const p = a.points(); a.pose({ seed: 0.8, dead: 1 }); expect(moved(p, a.points())).toBeGreaterThan(0.1); });
  it.each([['đang đứng', {}], ['đang chạy', { speed: 5, gait: 0.3 }], ['đang vung tay', { swing: 0.7 }], ['đang ra chiêu', { wind: 0.9 }], ['vừa nện xong', { strike: 0.6 }]] as [string, Partial<MobPose>][])('gục lúc %s thì không giật thế', (_, from) => {
    a.pose(from); const p = a.points(); a.pose({ ...from, dead: 0.002 }); expect(moved(p, a.points())).toBeLessThan(0.08);
  });
  it('chết thì mắt và lửa tắt; dựng lại thì sáng và về đúng thế cũ', () => {
    const heat = () => Math.max(...a.mesh.filter(([, o]) => o.material !== a.m.glow).map(([, o]) => { const k = o.geometry.attributes.khac as BufferAttribute; let w = 0; for (let i = 0; i < k.count; i++) w = Math.max(w, k.getW(i)); return w; }));
    a.pose({}); const hot = heat(), p = a.points(); a.pose({ dead: 1 }); expect(heat()).toBeLessThan(Math.max(0.1, hot * 0.2)); a.pose({}); expect(heat()).toBe(hot); expect(moved(p, a.points())).toBeLessThan(1e-6);
  });
  it('đạn bắn vào hình thì trúng hộp', () => {
    const p = mobParts(id), B = BODIES[id], ray = new Raycaster(), list = a.mesh.map(([, o]) => o); let seen = 0, miss = 0;
    for (const pose of [{}, { speed: 4.5, gait: 0.25 }, { wind: 1 }] as Partial<MobPose>[]) {
      a.pose(pose); const unit = { x: 0, y: 0, z: 0, yaw: 0, reach: B.height + 0.9, parts: pose.wind ? p.raised : p.parts, over: pose.wind ? p.cut : undefined };
      for (const an of [0, 0.7, Math.PI / 2]) for (let x = -1.25; x <= 1.25; x += 0.125) for (let y = -0.15; y <= 3; y += 0.15) {
        const c = Math.cos(an), s = Math.sin(an), o = new Vector3(x * c - 6 * s, y, -x * s - 6 * c), d = new Vector3(s, 0, c); ray.set(o, d); if (!ray.intersectObjects(list, false).length) continue; seen++; if (!rayUnit(unit, o, d, 20)) miss++;
      }
    }
    expect(seen).toBeGreaterThan(40); expect(miss / seen).toBeLessThan(0.16);
  });
});

it('nắp Quan Tài: dựng lên thì chắn đạn phía trước, sập xuống thì chạm chứ không lún đất', () => {
  const p = mobParts('ty_rat_v2'), o = new Vector3(0, 2.4, -6), d = new Vector3(0, 0, 1), unit = { x: 0, y: 0, z: 0, yaw: 0, reach: 2.95 }; expect(rayUnit({ ...unit, parts: p.raised }, o, d, 20)?.part).toBe('lid'); expect(rayUnit({ ...unit, parts: p.parts }, o, d, 20)).toBeNull();
  const a = spawn('ty_rat_v2'); let low = Infinity; for (let s = 1; s >= 0; s -= 0.02) { a.pose({ strike: s }); low = Math.min(low, a.lows().get('nap')!); } expect(low).toBeGreaterThan(-0.03); expect(low).toBeLessThan(0.08);
});
