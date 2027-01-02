import { describe, expect, it } from 'vitest';
import { BOSSES, BOSS_RULES, RULES, TIERS } from '../../src/game/vucDa/config';
import { beatsBetween, SCENES, sceneCam, sceneFrame, type SceneId } from '../../src/game/vucDa/cutscene';
import { VucDaMode } from '../../src/game/vucDa/mode';
import { bossHpAt, half, FLOORS, YARDS } from '../../src/game/vucDa/run';
import { introSecs } from '../../src/game/vucDa/entrance';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';
import { inRoom } from '../../src/world/kheVong/layout';
import { bench, idle } from './drive';

describe('Mười hai boss Vượt ải', () => {
  it.each(BOSS_IDS)('%s · ba pha, không bỏ phim, đồng bộ máy khách', (k) => {
    const h = bench('thuong', 8, 1), m = h.mode;
    m.jump(5, k, 'boss');
    const b = m.boss!, guest = new VucDaMode(h, 'de', 42, true);
    expect(m.stage).toBe(YARDS[k].boss);
    expect(b.max).toBe(half(bossHpAt(5, TIERS.thuong.hp) * TIERS.thuong.boss * (RULES.tune[k]?.bossHp ?? 1)));
    expect(b.hurt(100)).toBe(0);
    m.request(h.chars[0], 'ready', true);
    idle(h, introSecs(k) - 0.2); expect(b.state).toBe('intro');
    idle(h, 0.3); expect(b.vulnerable).toBe(true);
    for (const [i, threshold] of BOSSES[k].thresholds.entries()) {
      b.hurt(b.hp - b.max * threshold / 100);
      idle(h, BOSS_RULES.shift + 0.2);
      expect(b.phase).toBe(i + 1);
      expect(b.puzzle.phase).toBe(i + 1);
      guest.applyNet(JSON.parse(JSON.stringify(m.net())));
      expect(guest.boss?.kind).toBe(k);
      expect(guest.boss?.phase).toBe(i + 1);
      expect(guest.boss?.hp).toBe(Math.ceil(b.hp));
      expect(guest.devices.map((d) => d.tag)).toEqual(m.devices.map((d) => d.tag));
      expect(guest.run.order).toEqual(m.run.order.slice(0, 5));
    }
    for (const id of [k, 'chet_' + k, 'ket_' + k] as SceneId[]) {
      const s = SCENES[id], frame = sceneFrame(id, b, () => true);
      expect(s.title).toBeLessThan(s.secs);
      expect(beatsBetween(id, -1 - (s.open ?? 0), s.secs)).toEqual(s.beats);
      for (let t = -(s.open ?? 0); t < s.secs; t += 0.2) {
        const cam = sceneCam(id, t, frame);
        expect(Object.values(cam).every(Number.isFinite)).toBe(true);
        expect(inRoom(m.stage, cam.x, cam.z), id + ' ' + t).toBe(true);
      }
    }
  });
  it('sau phim gục chỉ lộ boss kế, mỗi người chốt một ấn riêng rồi sang tầng', () => {
    const h = bench('thuong', 7, 2), m = h.mode;
    m.jump(3,'suu','boss'); m.boss!.skipIntro(); idle(h, 0.1);
    m.fell(h.chars[0]); idle(h, RULES.slain + 0.3);
    expect(m.phase).toBe('hint'); expect(m.run.seals).toBe(3);
    expect(m.net().o).toHaveLength(4);
    expect(m.request(h.chars[0], 'gift', 0)).toBe(false);
    idle(h, RULES.hint); expect(m.phase).toBe('gift');
    const first = m.slot(h.chars[0]).offer.slice(), taken = first[2]; m.slot(h.chars[1]).offer = first.slice();   // cả hai cùng thấy bốn ấn như nhau
    expect(m.request(h.chars[0], 'gift', 4)).toBe(false);
    expect(m.request(h.chars[0], 'gift', 2)).toBe(true);
    const second = m.slot(h.chars[1]).offer.slice(); expect(second).not.toContain(taken);   // người chậm hơn thấy ô đổi ngay
    idle(h, RULES.gift + RULES.march);
    expect(m.floor).toBe(4);
    expect(m.slot(h.chars[0]).gift).toBe(taken);
    expect(m.slot(h.chars[1]).gift, 'hết giờ thì lấy ô đầu').toBe(second[0]);
    expect(new Set(h.chars.map((c) => m.slot(c).gift)).size).toBe(5);
    expect(m.request(h.chars[0], 'gift', 0)).toBe(false);
  });
  it('hạ boss cuối cùng tick với cả đội gục thì thắng, không có quà tầng 13', () => {
    const h = bench(), m = h.mode;
    const first = m.slot(h.chars[0]).offer.slice(); m.jump(FLOORS,'mao','boss'); m.boss!.skipIntro(); idle(h, 0.1);
    for (const c of h.chars) m.hurt(c, 999, 'fall', c.pos);
    m.fell(h.chars[0]); idle(h, 0.1);
    expect(m.ended).toBe('cleared'); expect(m.run.seals).toBe(FLOORS);
    idle(h, RULES.slain + RULES.outro + 0.1);
    expect(m.phase).toBe('over'); expect(m.slot(h.chars[0]).offer, 'vẫn là thẻ mời lúc mở màn, không mời thêm').toEqual(first);
  });
});
