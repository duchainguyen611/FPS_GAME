import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GIFTS } from '../../src/game/vucDa/an';
import { GAP, SealStats, STAT_ART, type StatArt } from '../../src/game/vucDa/art/sealStats';
import type { Brush } from '../../src/game/vucDa/art/kit';
import type { SealFrame } from '../../src/game/vucDa/art/seals';
import { MOBS } from '../../src/game/vucDa/config';
import type { Mob } from '../../src/game/vucDa/mobs';
import { arena } from './drive';

/** Bộ bút giả: ghi lại mọi nét vẽ và chỗ vẽ, màn diễn chạy theo giờ như thật. */
class Pen {
  t = 0; dt = 1 / 30; calm = false; ink: { what: string; x: number; y: number; z: number; r: number }[] = []; private plays: { at: number; life: number; draw(age: number): void }[] = [];
  play(life: number, draw: (age: number) => void, wait = 0) { this.plays.push({ at: this.t + wait, life, draw }); }
  begin(t: number) { this.t = t; this.plays = this.plays.filter((p) => { const age = t - p.at; if (age > p.life) return false; if (age >= 0) p.draw(age); return true; }); }
  private put(what: string, x: number, y: number, z: number, r = 0) { for (const v of [x, y, z, r]) expect(Number.isFinite(v), what).toBe(true); this.ink.push({ what, x, y, z, r }); }
  decal(k: string, o: any) { if ((o.k ?? 1) > 0.004) this.put(k, o.x, o.y, o.z, o.r); }
  wall(k: string, o: any) { if ((o.k ?? 1) > 0.004) this.put(k, o.x, o.y, o.z, o.r); }
  bolt(p: any, q: any, o: any) { if ((o.k ?? 1) > 0.004) { this.put('bolt', p.x, p.y, p.z); this.put('bolt', q.x, q.y, q.z); } }
  sprite(k: string, x: number, y: number, z: number, o: any) { if ((o.k ?? 1) > 0.004) this.put(k, x, y, z); }
  solid(k: string, o: any) { this.put(k, o.x, o.y, o.z); }
  sparks(x: number, y: number, z: number) { this.put('sparks', x, y, z); }
  smoke(_: string, x: number, y: number, z: number) { this.put('smoke', x, y, z); }
  slash() { this.put('slash', 0, 0, 0); }
  often() { return 0; }
  focus() {}
}
/** Sân tập có thêm bộ hình; `own`: xem bằng mắt người giữ ấn, không thì bằng mắt đồng đội đứng cạnh. */
function stage(took: string[], own: boolean, o: { boss?: boolean } = {}) {
  const a = arena(took, o), pen = new Pen(), art = new SealStats(pen as unknown as Brush), pal = a.mates[0]; a.put(pal, 3, 2);
  const view = own ? a.me : pal, show = a.m.onFx; a.m.onFx = (e) => { show(e); art.event(e); };
  const frame = () => { pen.begin(a.b.time); art.frame({ m: a.m, t: a.b.time, dt: a.b.dt, chars: a.b.chars, view, ground: () => 0, mobAt: (id) => a.m.mobs.get(id) ?? null, jet() {} } as SealFrame); };
  const run = (secs: number, each: () => void = () => {}) => a.play(secs, () => { each(); frame(); });
  frame(); run(0.2); pen.ink.length = 0;
  /** Bắn thẳng vào một con cách `d` mét trước mặt, đúng phần `part`. */
  const fire = (q: Mob | null, part?: string) => { const p = q ?? a.m.boss!, eye = q ? q.y + MOBS[q.kind].fly + MOBS[q.kind].height * 0.5 : a.me.pos.y + a.me.eyeHeight(), trace = a.m.trace.bind(a.m); if (part) a.m.trace = (...v: Parameters<typeof trace>) => { const r = trace(...v); return r ? { ...r, part } : r; }; art.shot(a.me, a.gun(), new THREE.Vector3(p.x, eye, p.z)); a.m.trace = trace; };
  return { a, pen, art, pal, run, frame, fire };
}
type Stage = ReturnType<typeof stage>;
const drew = (s: Stage) => s.pen.ink.length;
const walk = (s: Stage) => s.run(1.2, () => { s.a.me.pos.x += 5 * s.a.b.dt; });
const bitten = (boss: boolean) => (s: Stage) => { s.a.open(s.a.me); s.a.bite(s.a.me, 20, boss); s.run(0.2); };
const wave = (s: Stage) => { s.a.m.fx({ k: 'state', p: 'wave', s: s.a.m.stage, f: 3, w: 0 }); s.run(0.6); };
const back = (s: Stage) => { s.a.s.took.unshift('whirlwind'); expect(s.a.press()).toBe(true); s.run(0.1); s.pen.ink.length = 0; s.a.s.g.whirlwind.cd = s.a.b.time + 0.05; s.run(0.4); };
const mobShot = (role: 'N1' | 'V1', dz: number, part?: string) => (s: Stage) => { s.fire(s.a.mob(role, 0, dz), part); s.run(0.1); };

/** Mỗi ấn: khoảnh khắc nó có ích. */
const WHEN: Record<StatArt, { boss?: boolean; act(s: Stage): void }> = {
  quake_lens: { boss: true, act(s) { s.fire(null); s.run(0.1); } }, sealbreaker: { boss: true, act(s) { s.fire(null, 'weak'); s.run(0.1); } },
  guard_round: { act: mobShot('V1', -6, 'cut') }, hunt_mark: { act: mobShot('V1', -6) }, fog_scope: { act: mobShot('N1', -GIFTS.fog_scope.p.rangeMin - 2) }, gamble: { act: mobShot('N1', -6) }, miner_guide: { act: mobShot('N1', -6) },
  padding: { act: bitten(false) }, tether: { act: bitten(false) }, anchor: { boss: true, act: bitten(true) }, east_spirit: { act: wave },
  drum: { act: walk }, thousand_mile: { act: walk }, iron_horse: { act: walk },
  loader: { act(s) { const w = s.a.me.slots.primary!; w.mag = 1; w.reserve = 90; s.a.me.startReload(s.a.b.time); s.run(w.def.reloadTime + 0.2); } },
  belt: { act(s) { s.a.m.gifts.event('pickup', s.a.me); s.run(0.3); } }, winch_glove: { act(s) { s.a.s.use = { kind: 'machine', id: 0, held: 0.2, need: 2, label: '' }; s.frame(); } },
  rapid_aid: { act(s) { s.a.m.fx({ k: 'revive', c: s.pal.id, by: s.a.me.id }); s.run(0.2); } },
  incense: { act: back }, time_seal: { act: back }, twin_seal: { act: back }, piggy: { act: wave }, dragon_grow: { act: wave }, war_flag: { act: wave },
  sky_hammer: { boss: true, act(s) { s.a.m.fx({ k: 'expose', x: s.a.at.x, y: 0, z: s.a.at.z - 6 }); s.run(0.4); } },
};

describe('Vượt ải: hình của các ấn cộng chỉ số', () => {
  it('đủ 25 ấn, đều có trong bảng ấn', () => { expect(STAT_ART).toHaveLength(25); expect(new Set(STAT_ART).size).toBe(25); for (const id of STAT_ART) expect(GIFTS[id], id).toBeTruthy(); });
  it.each(STAT_ART.flatMap((id) => [[id, true], [id, false]] as const))('%s thấy được (mắt mình: %s), không có ấn thì không vẽ gì', (id, own) => {
    const s = stage([id], own, WHEN[id]); WHEN[id].act(s); expect(drew(s), 'có ấn').toBeGreaterThan(0);
    const z = stage([], own, WHEN[id]); WHEN[id].act(z); expect(drew(z), 'không có ấn').toBe(0);
  });
  it('mắt mình: hình gắn với người không nằm sát mắt và không chắn giữa màn hình', () => {
    for (const id of ['padding', 'tether', 'anchor', 'east_spirit', 'drum', 'thousand_mile', 'iron_horse', 'winch_glove', 'loader', 'piggy', 'dragon_grow', 'incense', 'time_seal', 'twin_seal'] as const) {
      const s = stage([id], true, WHEN[id]), c = s.a.me, look: number[] = []; WHEN[id].act({ ...s, run: (secs, each) => s.run(secs, () => { each?.(); for (const p of s.pen.ink.splice(0)) { const dx = p.x - c.pos.x, dy = p.y - c.pos.y - c.eyeHeight(), dz = p.z - c.pos.z, ahead = -dz; if (ahead > 0.5 && ahead < 5) look.push(Math.hypot(dx, dy) / ahead); } }) } as Stage);
      for (const q of look) expect(q, `${id}: lệch khỏi tâm ngắm`).toBeGreaterThan(0.1);
    }
  });
  it('hình đỡ đòn, trúng đạn có nhịp tối thiểu: bắn liên tục không loé liên tục', () => {
    const s = stage(['gamble'], true), q = s.a.mob('N1', 0, -6); let n = 0; for (let i = 0; i < 30; i++) { s.pen.ink.length = 0; s.fire(q); n += s.pen.ink.some((p) => p.what === 'sparks') ? 1 : 0; s.run(1 / 30); } expect(n).toBeLessThanOrEqual(Math.ceil(1 / GAP.gamble!) + 1); expect(n).toBeGreaterThan(1);
  });
  it('Cờ Lệnh: vành đầu hiệp đúng bán kính của luật; đồng đội bước vào vùng thì loé ở chân người đó', () => {
    const s = stage(['war_flag'], false); wave(s); expect(Math.max(...s.pen.ink.map((p) => p.r))).toBe(GIFTS.war_flag.p.radius);
    const o = s.a.mates[1]; s.run(2); s.pen.ink.length = 0; s.run(0.2); expect(drew(s), 'đứng yên thì thôi').toBe(0); s.a.put(o, 2, -2); s.run(0.2); expect(s.pen.ink.some((p) => Math.hypot(p.x - o.pos.x, p.z - o.pos.z) < 0.6)).toBe(true);
  });
  it('hình nào cũng tắt sau một lúc, không cái nào lặp mãi', () => { for (const id of STAT_ART) { const s = stage([id], true, WHEN[id]); WHEN[id].act(s); s.a.s.use = null; s.run(1.6); s.pen.ink.length = 0; s.run(0.3); expect(drew(s), id).toBe(0); } });
});
