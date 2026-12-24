import type { Vector3 } from 'three';
import type { Character } from '../../game/character';
import { MEMORY } from '../config';

/** Câu báo vị trí địch (tiếng Anh): "One Alley!", "Three pushing A site!" (§3.3). */
const NUM = ['', 'One', 'Two', 'Three', 'Four', 'Five'];
export function spotText(count: number, place: string, isSite: boolean): string {
  const n = NUM[count] ?? String(count);
  return isSite && count >= 2 ? `${n} pushing ${place}!` : `${n} ${place}!`;
}

/** Bị bắn mà không thấy người bắn. */
export const hurtText = (place: string) => `Taking fire, ${place}!`;

/** Vừa hạ một địch: báo số còn lại, kèm thằng yếu máu nếu biết. */
export function killText(left: number, weakAt: string | null): string {
  if (left <= 0) return 'Got the last one!';
  if (weakAt && left === 1) return `Got one, last one is weak, ${weakAt}!`;
  if (weakAt) return `Got one, ${left} left! One weak, ${weakAt}`;
  return `Got one, ${left} left!`;
}

/** Đấu đội (có hồi sinh nên không đếm số còn lại): báo chỗ vừa hạ địch / chỗ đồng đội vừa ngã. */
export const respawnKillText = (place: string) => `Got him, ${place}!`;
export const mateDownText = (name: string, place: string) => `${name} down, ${place}!`;

interface Pending { at: number; who: Character; place: string; isSite: boolean; ping: Vector3 }

/**
 * Hàng chờ báo vị trí: thấy địch → sau 0,3–0,8 giây mới nói (giống người gọi), đếm số địch
 * cả đội đã thấy ở cùng nơi trong 2,5 giây, mỗi nơi tối đa 1 lần mỗi 5 giây.
 */
export class CalloutQueue {
  private pending: Pending[] = [];
  private seen = new Map<string, Map<number, number>>();
  private lastAt = new Map<string, number>();
  /** Địch đã được báo ở đâu, lúc nào (không báo lại khi không có gì mới). */
  private called = new Map<number, { place: string; t: number }>();

  reset() { this.pending = []; this.seen.clear(); this.lastAt.clear(); this.called.clear(); }

  /** Ghi nhận một lần thấy địch ở `place`; xếp lịch báo nếu nơi này chưa báo gần đây. */
  sighting(who: Character, enemyId: number, place: string, isSite: boolean, at: Vector3, t: number, teamwork = 0.5) {
    let m = this.seen.get(place);
    if (!m) this.seen.set(place, m = new Map());
    m.set(enemyId, t);
    // Địch này vừa được báo ở đúng nơi này → không có tin mới
    const prev = this.called.get(enemyId);
    if (prev && prev.place === place && t - prev.t < MEMORY.calloutRepeat * 2.5) return;
    if (t - (this.lastAt.get(place) ?? -1e9) < MEMORY.calloutRepeat) return;
    if (this.pending.some((p) => p.place === place)) return;
    const [a, b] = MEMORY.calloutDelay;
    // Người làm việc nhóm tốt báo nhanh hơn
    const delay = a + (b - a) * Math.min(1, Math.max(0, Math.random() * (1.3 - teamwork * 0.6)));
    this.pending.push({ at: t + delay, who, place, isSite, ping: at.clone() });
  }

  /** Các câu báo đã tới giờ nói. */
  due(t: number): { who: Character; text: string; ping: Vector3 }[] {
    if (!this.pending.length) return [];
    const out: { who: Character; text: string; ping: Vector3 }[] = [];
    this.pending = this.pending.filter((p) => {
      if (p.at > t) return true;
      if (!p.who.alive) return false;
      const m = this.seen.get(p.place);
      let n = 0;
      if (m) for (const [id, time] of m) if (t - time < 2.5) { n++; this.called.set(id, { place: p.place, t }); }
      this.lastAt.set(p.place, t);
      out.push({ who: p.who, text: spotText(Math.max(1, n), p.place, p.isSite), ping: p.ping });
      return false;
    });
    return out;
  }
}
