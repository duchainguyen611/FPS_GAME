import type { Tier } from '../../src/game/vucDa/config';
import { Bench } from './host';

export const bench = (tier: Tier = 'thuong', seed = 7, humans = 0) => new Bench(tier, seed, { humans, dt: 1 / 30 });
/** Chạy luật mà không cho bot hành động: người đứng yên, bài kiểm tra tự xếp chỗ. */
export function idle(b: Bench, secs: number, until: () => boolean = () => false) {
  for (const end = b.time + secs - 1e-6; b.time < end;) { b.time += b.dt; b.mode.tick(b.dt); if (until()) return true; }
  return false;
}
