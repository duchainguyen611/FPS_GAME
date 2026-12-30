import type { Mob } from './mobs';
import type { MobPose } from './zodiac';

/** Nhịp một cú đánh thường, tính theo phần của thời gian báo đòn: co tay xong, bắt đầu giáng, tới đích (= 1, đúng lúc mất máu), giữ, thu tay về xong. */
export const SWING = { back: 0.55, go: 0.74, hold: 1.1, end: 1.4 } as const;
/** Tư thế bung chiêu riêng tan trong chừng này giây. */
const BURST = 0.45;

/** Đặt phần đòn đánh của tư thế quái theo trạng thái lúc `t` (giây của trận); `warn`: giây báo đòn đánh thường của cỡ quái này. */
export function attackPose(p: MobPose, o: Pick<Mob, 'state' | 'at' | 'until' | 'struck' | 'swung'>, t: number, warn: number): MobPose {
  const part = Math.min(1, Math.max(0, (t - o.at) / Math.max(0.1, o.until - o.at))), free = o.state !== 'stun' && o.state !== 'leave';
  p.wind = o.state === 'wind' ? part : 0; p.stun = o.state === 'stun' ? 1 - part : 0;
  // Đánh xong quái đi tiếp ngay, nhưng tay còn đà rồi mới thu về
  const over = 1 + (t - o.swung) / warn;   // máy khách nhận số đã làm tròn nên có thể hụt 1 một chút
  p.swing = o.state === 'swing' ? part : o.state === 'walk' && over > 0.9 && over < SWING.end ? Math.max(1, over) : 0;
  const age = t - o.struck; p.strike = age < 0 ? 0 : Math.max(0, 1 - age / BURST); p.since = free && age >= 0 ? age : Infinity;
  return p;
}
