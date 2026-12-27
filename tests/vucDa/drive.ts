import type { Tier } from '../../src/game/vucDa/config';
import type { VucDaMode } from '../../src/game/vucDa/mode';
import { BODY, RULES } from '../../src/game/vucDa/config';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';
import { YARDS } from '../../src/game/vucDa/run';
import { Bench } from './host';

export const bench = (tier: Tier = 'thuong', seed = 7, humans = 0) => new Bench(tier, seed, { humans, dt: 1 / 30 });
/** Chạy luật mà không cho bot hành động: người đứng yên, bài kiểm tra tự xếp chỗ. */
export function idle(b: Bench, secs: number, until: () => boolean = () => false) {
  for (const end = b.time + secs - 1e-6; b.time < end;) { b.time += b.dt; b.mode.tick(b.dt); if (until()) return true; }
  return false;
}
/** Chỗ người đứng sát một món đồ (thùng đạn, máy) theo bốn phía, trong tầm bấm; phía bị chắn thì bỏ. */
export function sidesOf(m: VucDaMode, p: { x: number; y: number; z: number }) {
  const out: { x: number; y: number; z: number; side: string }[] = [];
  for (const [side, dx, dz] of [['phải', 1, 0], ['trái', -1, 0], ['sau', 0, 1], ['trước', 0, -1]] as const) for (let r = BODY.radius; r <= RULES.useRange - 0.05; r += 0.05) {
    const x = p.x + dx * r, z = p.z + dz * r, y = m.floorAt(x, z);
    if (Math.abs(y - p.y) < 0.5 && m.fits(x, y, z)) { out.push({ x, y, z, side }); break; }
  }
  return out;
}

/** Đưa đội tới đúng sân bất kể đang ở tầng nào. */
export function yard(m: VucDaMode, stage: number) {
  const kind = BOSS_IDS.find((k) => YARDS[k].waves === stage || YARDS[k].boss === stage)!;
  m.jump(1, kind);
  if (stage !== m.stage) { m['moveTo'](stage); m['startStation'](); }
}
