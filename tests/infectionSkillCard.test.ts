import { describe, expect, it } from 'vitest';
import { HERO_LIST, HEROES, PICKABLE, ZOMBIES } from '../src/game/infection/config';
import { coolLeft } from '../src/ui/infectionHud';

// tên mô-đun qua biến: dự án không khai báo kiểu của Node cho tsc
const nodeFs = 'node:fs';
const { existsSync } = (await import(/* @vite-ignore */ nodeFs)) as { existsSync: (p: string) => boolean };
const FORMS = 'public/assets/ui/infection/forms/';

describe('Ô kỹ năng góc phải dưới (Đại Dịch)', () => {
  it('mảng đen phủ kín lúc vừa dùng, lùi dần rồi hết khi dùng được', () => {
    const { cooldown } = HEROES.guardian.e;
    expect(coolLeft(cooldown, cooldown)).toBe(1);
    expect(coolLeft(cooldown / 4, cooldown)).toBeCloseTo(0.25);
    expect(coolLeft(0, cooldown)).toBe(0);
  });

  it('không vượt khỏi ô: chưa dùng lần nào, hồi lâu hơn dự kiến, chiêu không có hồi', () => {
    expect(coolLeft(-30, 14)).toBe(0);
    expect(coolLeft(20, 14)).toBe(1);
    expect(coolLeft(3, 0)).toBe(0);
  });

  it('mọi kỹ năng Chiến Giáp và quái vật đều có thời gian hồi để chạy mảng đen', () => {
    for (const id of HERO_LIST) for (const k of [HEROES[id].e, HEROES[id].q]) expect(k.cooldown).toBeGreaterThan(0);
    for (const id of [...PICKABLE, 'boss'] as const) expect(ZOMBIES[id].cooldown).toBeGreaterThan(0);
  });

  it('mỗi Chiến Giáp có icon vũ khí, mỗi quái vật có icon bàn tay', () => {
    for (const id of HERO_LIST) expect(existsSync(`${FORMS}${id}_weapon.webp`), id).toBe(true);
    for (const id of [...PICKABLE, 'boss']) expect(existsSync(`${FORMS}${id}_hand.webp`), id).toBe(true);
  });
});
