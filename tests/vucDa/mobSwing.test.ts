import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MOBS, RULES, squad, type MobKind } from '../../src/game/vucDa/config';
import { attackPose } from '../../src/game/vucDa/mobPose';
import type { MobState } from '../../src/game/vucDa/mobs';
import { SPECIES } from '../../src/game/vucDa/species';
import { bench } from './drive';
import { REST } from './silhouette';

const FPS = 60, WALKERS = (Object.keys(SPECIES) as MobKind[]).filter((k) => MOBS[k].fly === 0);

/** Diễn một cú đánh thường ở 60 khung hình mỗi giây như trong trận; trả về chỗ của mọi khớp theo từng khung, `t` tính từ lúc mất máu. */
function play(kind: MobKind) {
  const def = SPECIES[kind], m = def.build(), warn = RULES.melee[MOBS[kind].size][2], frames: { t: number; at: Vector3[] }[] = [];
  const o = { state: 'swing' as MobState, at: 0, until: warn, struck: -9, swung: -9 };
  for (let i = 0; i <= Math.round((warn + 0.7) * FPS); i++) {
    const t = i / FPS; if (o.state === 'swing' && t >= warn - 1e-9) { o.state = 'walk'; o.swung = warn; }
    def.animate(m.nodes, attackPose({ ...REST, t: 1 + t }, o, t, warn), m.glow); m.root.updateMatrixWorld(true);
    frames.push({ t: t - warn, at: Object.values(m.nodes).map((n) => n.getWorldPosition(new Vector3())) });
  }
  return frames;
}

describe('Đòn đánh thường của quái con', () => {
  it.each(WALKERS)('%s: tay tới đích đúng lúc người chơi mất máu, không giật hình', (kind) => {
    const F = play(kind), joints = F[0].at.map((_, j) => j);
    // Không khớp nào nhảy cóc giữa hai khung hình liền nhau
    let jump = 0, when = 0;
    for (let i = 1; i < F.length; i++) for (const j of joints) { const d = F[i].at[j].distanceTo(F[i - 1].at[j]); if (d > jump) { jump = d; when = F[i].t; } }
    expect(jump, `nhảy ${jump.toFixed(2)} m lúc ${when.toFixed(2)} s`).toBeLessThan(0.1 + 0.13 * MOBS[kind].height);
    // Khớp vung mạnh nhất: từ thế co tay (0,28 giây trước) tới chỗ xa nhất phải xong đúng lúc mất máu
    const back = F.findIndex((f) => f.t >= -0.28), far = (i: number, j: number) => F[i].at[j].distanceTo(F[back].at[j]), after = F.map((_, i) => i).filter((i) => i >= back);
    let hand = 0, most = 0; for (const j of joints) for (const i of after) if (far(i, j) > most) { most = far(i, j); hand = j; }
    const hit = F[after.find((i) => far(i, hand) >= 0.97 * most)!].t;
    expect(hit, 'lúc tay tới đích').toBeGreaterThan(-0.07); expect(hit, 'lúc tay tới đích').toBeLessThan(0.05);
  });

  it('trong trận: đòn thường không bị coi là vừa nổ chiêu riêng, máy bạn bè cũng thấy tay thu về', () => {
    const h = bench('thuong', 7, 5), m = h.mode, me = h.chars[0]; m.jump(3, 'than'); m['startWave'](0);
    m['groups'] = [[squad('than', 'N1')]]; m['nextGroup'] = 1e9; m['pendingMobs'] = []; m.mobs.clear();
    const o = m.mobs.add(squad('than', 'N1'), me.pos.x, me.pos.z - 1.6); o.lair = -1; o.next = 1e9; o.hitAt = 0;
    let fire = 0;
    for (let i = 0; i < 600 && !(fire && o.state === 'walk'); i++) { h.step(); if (o.state === 'swing') fire = m.strikes.find((s) => s.owner === o.id)?.fire ?? fire; }
    expect(fire).toBeGreaterThan(0); expect(o.swung).toBeCloseTo(fire, 5); expect(o.struck).toBeLessThan(0);
    const g = bench('thuong', 9).mode; g.applyNet(JSON.parse(JSON.stringify(m.net()))); const far = g.mobs.get(o.id)!, pose = (q: typeof o, t: number) => attackPose({ ...REST }, q, t, RULES.melee.small[2]);
    expect(pose(o, m.time).swing).toBeGreaterThanOrEqual(1); expect(pose(o, m.time).strike).toBe(0);
    expect(pose(far, g.time).swing).toBeCloseTo(pose(o, m.time).swing, 1);
  });
});
