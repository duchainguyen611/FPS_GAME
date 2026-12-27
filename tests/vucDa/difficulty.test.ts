import { describe, expect, it } from 'vitest';
import { blockedAt } from '../../src/world/collision';
import { TIERS } from '../../src/game/vucDa/config';
import { SCENES, sceneBoxes, sceneFrame } from '../../src/game/vucDa/cutscene';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';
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
    expect(up('suu_e')).toBeCloseTo(TIERS.kho.hp / TIERS.de.hp, 1);
    expect(kho.pause(10)).toBeCloseTo(10 * TIERS.kho.pace);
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
