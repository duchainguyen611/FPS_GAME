import { describe, expect, it } from 'vitest';
import { blockedAt } from '../../src/world/collision';
import { RULES, TIERS, type FloorTune } from '../../src/game/vucDa/config';
import { SCENES, sceneBoxes, sceneFrame } from '../../src/game/vucDa/cutscene';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';
import { squadSize } from '../../src/game/vucDa/rules';
import { YARDS } from '../../src/game/vucDa/run';
import { room, toWorld } from '../../src/world/kheVong/layout';
import { bench } from './drive';

describe('độ khó Vượt ải', () => {
  it('mỗi bậc khó hơn bậc trước ở máu, sát thương và nhịp đánh', () => {
    const { de, thuong, kho } = TIERS;
    for (const [a, b] of [[de, thuong], [thuong, kho]]) {
      expect(b.hp).toBeGreaterThan(a.hp); expect(b.hp * b.mob).toBeGreaterThan(a.hp * a.mob - 0.05);
      expect(b.dmg).toBeGreaterThan(a.dmg); expect(b.pace).toBeLessThan(a.pace); expect(b.grit).toBeGreaterThanOrEqual(a.grit);
    }
  });
  it('máu lính nhân thêm theo bậc, Hộ vệ thì không', () => {
    const de = bench('de', 3).mode, kho = bench('kho', 3).mode, up = (k: string) => kho.mobHp(k) / de.mobHp(k);
    expect(up('suu_n1')).toBeCloseTo((TIERS.kho.hp * TIERS.kho.mob) / (TIERS.de.hp * TIERS.de.mob), 1);
    expect(up('suu_e')).toBeCloseTo((TIERS.kho.hp * TIERS.kho.boss) / (TIERS.de.hp * TIERS.de.boss), 1);
    expect(kho.pause(10)).toBeCloseTo(10 * TIERS.kho.pace);
  });
  it('Ải 8 chỉ bớt đòn quái con, đòn boss mèo và quái ải khác giữ nguyên', () => {
    const m = bench('thuong', 3).mode, c = m.host.chars[0], ease = RULES.tune.mao!.dmg!;
    m.jump(8, 'mao');
    const lose = (src: string, boss = false) => { const s = m.slot(c); s.guard = s.big = 0; s.recent = { at: -9, sum: 0 }; c.health = m.maxHp; m.hurt(c, 10, src, { x: 0, z: 0 }, boss); return m.maxHp - c.health; };
    const full = lose('dan_v1');
    expect(ease).toBeLessThan(1);
    expect(full).toBe(10 * TIERS.thuong.dmg);
    for (const k of ['mao_n1', 'mao_n2', 'mao_v1', 'mao_v2', 'mao_e']) expect(lose(k), k).toBe(Math.floor(10 * ease * TIERS.thuong.dmg + 0.5));
    expect(lose('mao:A', true)).toBe(full);
  });
  it('hệ số riêng của một ải ăn vào máu và đòn của cả quái con lẫn boss ải đó, ải để trống thì không đổi', () => {
    const m = bench('thuong', 3).mode, c = m.host.chars[0], keep = RULES.tune.tuat, tune = RULES.tune as Record<string, FloorTune | undefined>;
    const lose = (src: string, boss = false) => { const s = m.slot(c); s.guard = s.big = 0; s.recent = { at: -9, sum: 0 }; c.health = m.maxHp; m.hurt(c, 5, src, { x: 0, z: 0 }, boss); return m.maxHp - c.health; };
    m.jump(11, 'tuat');
    const read = () => ({ mob: m.mobHp('tuat_n1'), boss: m.bossHp(), hit: lose('tuat_n1'), big: lose('tuat:A', true) });
    try {
      tune.tuat = undefined; const old = read();
      tune.tuat = { dmg: 2, hp: 1.5, bossDmg: 3, bossHp: 1.2 }; const now = read();
      expect(now.mob / old.mob).toBeCloseTo(1.5, 1); expect(now.boss / old.boss).toBeCloseTo(1.2, 2);
      expect(Math.abs(now.hit - old.hit * 2)).toBeLessThanOrEqual(1); expect(Math.abs(now.big - old.big * 3)).toBeLessThanOrEqual(1);   // làm tròn từng đòn
    } finally { tune.tuat = keep; }
  });
  it('trần một đòn nới dần theo ải và theo bậc: Ải 1 như nhau ở mọi bậc, về cuối Khó đau nhất, Dễ nới ít nhất', () => {
    const { de, thuong, kho } = TIERS;
    expect(de.swarm).toBeGreaterThan(0);   // mức Dễ: quái yếu nhưng đông hơn
    const size = (t: 'de' | 'thuong') => { const m = bench(t, 1).mode; m.jump(1); return squadSize(m.squadNow); }; expect(size('de')).toBe(size('thuong') + de.swarm);
    expect(de.cap).toBeGreaterThanOrEqual(0); expect(thuong.cap).toBeGreaterThan(de.cap); expect(kho.cap).toBeGreaterThan(thuong.cap);
    const top = (tier: 'de' | 'thuong' | 'kho', floor: number) => {
      const m = bench(tier, 3).mode, c = m.host.chars[0], k = m.run.order[floor - 1], s = m.slot(c);
      m.jump(floor, k); s.guard = s.big = 0; s.recent = { at: -9, sum: 0 }; c.health = m.maxHp; m.hurt(c, 999, `${k}_v2`, { x: 0, z: 0 });
      return 1 - c.health / m.maxHp;
    };
    expect(top('kho', 1)).toBeCloseTo(top('de', 1), 2);
    const last = (['de', 'thuong', 'kho'] as const).map((t) => top(t, 12));
    expect(last[1]).toBeGreaterThan(last[0]); expect(last[2]).toBeGreaterThan(last[1]);
    expect(last[2]).toBeGreaterThan(top('kho', 6));
  });
  it('boss mức Khó trâu hơn và đánh đau hơn ngay từ Ải 1', () => {
    const hit = (tier: 'thuong' | 'kho') => { const m = bench(tier, 3).mode, c = m.host.chars[0], k = m.run.order[0]; m.jump(1, k); m.slot(c).guard = m.slot(c).big = 0; c.health = m.maxHp; m.hurt(c, 999, `${k}:A`, { x: 0, z: 0 }, true); return { lost: 1 - c.health / m.maxHp, hp: m.bossHp() }; };
    const a = hit('thuong'), b = hit('kho');
    expect(b.lost).toBeGreaterThan(a.lost);
    expect(b.hp / a.hp).toBeCloseTo((TIERS.kho.hp * TIERS.kho.boss) / (TIERS.thuong.hp * TIERS.thuong.boss), 2);
  });
  it('không đòn nào của địch hạ một người đang đầy máu chỉ bằng một phát, kể cả ở mức Khó', () => {
    const m = bench('kho', 3).mode, c = m.host.chars[0];
    m.run.order.forEach((k, i) => {
      m.jump(i + 1, k);
      for (const [src, boss] of [[`${k}_v2`, false], [`${k}:A`, true]] as const) { const s = m.slot(c); s.guard = s.big = 0; s.recent = { at: -9, sum: 0 }; c.health = m.maxHp; m.hurt(c, 999, src, { x: 0, z: 0 }, boss); expect(c.health / m.maxHp, src).toBeGreaterThan(0.25); }
    });
  });
});

describe('phim boss', () => {
  it('chỉ xét vật cản gần boss mà vẫn ra đúng hướng quay như xét cả bản đồ', () => {
    const { boxes } = bench('thuong', 1);
    for (const k of BOSS_IDS) for (const id of [k, `chet_${k}`, `ket_${k}`] as const) {
      if (!SCENES[id].follow) continue;
      const s = YARDS[k].boss, c = toWorld(s, room(s).width / 2, room(s).depth / 2), at = { x: c.x, z: c.z, yaw: 0.4 }, near = sceneBoxes(id, at, boxes);
      const pick = (l: typeof boxes) => sceneFrame(id, at, (x, y, z) => !blockedAt(l, x, y - 0.2, z, 0.25, 0.4));
      expect(near.length).toBeLessThan(boxes.length);
      expect(pick(near)).toEqual(pick(boxes));
    }
  });
});
