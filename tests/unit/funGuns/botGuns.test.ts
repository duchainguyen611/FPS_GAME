import { describe, expect, it } from 'vitest';
import { BOT_GUNS, pickBotGun } from '../../../src/game/botGuns';
import { GUN_RIGS, isFunGun } from '../../../src/game/gunRigs';
import { LEVELS } from '../../../src/game/gunGame';
import { DM_BOT_GUNS } from '../../../src/game/match';
import { BOT_POOL } from '../../../src/game/vucDa/config';
import { WEAPONS, type GunId } from '../../../src/game/weapons';

/** Số giả ngẫu nhiên có hạt giống cố định (mulberry32): bài thử luôn cho cùng kết quả. */
const seeded = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const FUN = (Object.keys(GUN_RIGS) as GunId[]).filter((id) => !WEAPONS[id].forge);
/** Nhóm súng của Vua súng. */
const group = (id: string) => LEVELS.find((l) => l.id === id)!.weapons as readonly string[];

describe('bot dùng súng mới ở chế độ giải trí', () => {
  it('Tử chiến: bot có thể cầm đủ 17 khẩu mới', () => {
    for (const id of FUN) expect(DM_BOT_GUNS as readonly string[], id).toContain(id);
  });

  it('bốc được mọi khẩu trong danh sách, phần lớn là súng mới', () => {
    const rnd = seeded(1), got = new Map<string, number>(), n = 4000;
    for (let i = 0; i < n; i++) { const id = pickBotGun(DM_BOT_GUNS, rnd); got.set(id, (got.get(id) ?? 0) + 1); }
    expect([...got.keys()].sort()).toEqual([...DM_BOT_GUNS].sort());
    const fresh = [...got].filter(([id]) => isFunGun(id)).reduce((s, [, k]) => s + k, 0) / n;
    expect(fresh).toBeGreaterThan(BOT_GUNS.newShare - 0.05);
    expect(fresh).toBeLessThan(BOT_GUNS.newShare + 0.05);
  });

  it('nhóm không có súng mới (súng lục, shotgun, dao) vẫn bốc bình thường', () => {
    for (const lv of LEVELS) {
      const pool = lv.weapons as readonly string[];
      for (const r of [0, 0.5, 0.999999]) expect(pool, lv.id).toContain(pickBotGun(pool, () => r));
    }
  });

  it('Vượt ải: bot chỉ bốc súng trường hoặc súng máy, không shotgun, tiểu liên, bắn tỉa', () => {
    for (const id of group('mg')) expect(BOT_POOL as readonly string[], id).toContain(id);
    for (const id of BOT_POOL) { expect(WEAPONS[id].slot).toBe('primary'); expect(group('mg').includes(id) || WEAPONS[id].kind === 'rifle', id).toBe(true); }
  });
});
