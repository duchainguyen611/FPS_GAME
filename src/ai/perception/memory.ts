import { Vector3 } from 'three';
import { MEMORY } from '../config';

/** Nguồn tin về vị trí địch: tự thấy, nghe, đồng đội báo, bị bắn (biết hướng). */
export type InfoSource = 'seen' | 'heard' | 'team' | 'hurt';

export interface EnemyInfo {
  /** Vị trí (đã thấy hoặc ước lượng). */
  pos: Vector3;
  /** Lúc có thông tin. */
  time: number;
  /** Vận tốc ước lượng (chỉ có khi thấy liên tiếp). */
  vel: Vector3;
  source: InfoSource;
  /** Độ tin cậy lúc có tin (giảm dần theo thời gian). */
  conf0: number;
}

interface Pending { id: number; pos: Vector3; time: number; source: InfoSource; at: number }

/** Độ tin cậy hiện tại của một tin (giảm theo chu kỳ bán rã của nguồn tin). */
export function confidence(m: EnemyInfo, now: number): number {
  const age = Math.max(0, now - m.time);
  return m.conf0 * Math.pow(0.5, age / MEMORY.halfLife[m.source]);
}

/** Bán kính vùng địch có thể đang đứng: chạy từ chỗ cũ trong khoảng thời gian đã qua. */
export function possibleRadius(m: EnemyInfo, now: number): number {
  return Math.max(0, now - m.time) * MEMORY.runSpeed;
}

/**
 * Trí nhớ chung của đội về địch (§3.3) — bảng thông tin (blackboard).
 * Là một Map id → tin mới nhất, kèm hàng chờ: tin đồng đội báo chỉ tới sau độ trễ gọi.
 * Tin tốt hơn (tự thấy) không bị tin kém hơn (nghe) mới hơn một chút ghi đè.
 */
export class TeamMemory extends Map<number, EnemyInfo> {
  private pending: Pending[] = [];

  /** Ghi một tin; delay > 0: tin tới bảng sau delay giây (độ trễ người báo). */
  report(id: number, pos: Vector3, time: number, source: InfoSource, delay = 0) {
    if (delay > 0) { this.pending.push({ id, pos: pos.clone(), time, source, at: time + delay }); return; }
    this.apply(id, pos, time, source);
  }

  /** Đưa các tin đã hết độ trễ lên bảng. */
  flush(now: number) {
    if (!this.pending.length) return;
    const keep: Pending[] = [];
    for (const p of this.pending) {
      if (p.at <= now) this.apply(p.id, p.pos, p.time, p.source);
      else keep.push(p);
    }
    this.pending = keep;
  }

  private apply(id: number, pos: Vector3, time: number, source: InfoSource) {
    const conf0 = MEMORY.initial[source];
    const m = this.get(id);
    if (!m) {
      this.set(id, { pos: pos.clone(), time, vel: new Vector3(), source, conf0 });
      return;
    }
    if (time < m.time) return;
    // Tin kém hơn không ghi đè tin tốt còn mới
    if (conf0 < confidence(m, time) * 0.9 && time - m.time < 0.8) return;
    const dt = time - m.time;
    if (source === 'seen' && m.source === 'seen' && dt > 0.05 && dt < 1) {
      m.vel.set((pos.x - m.pos.x) / dt, 0, (pos.z - m.pos.z) / dt);
    } else m.vel.set(0, 0, 0);
    m.pos.copy(pos);
    m.time = time;
    m.source = source;
    m.conf0 = conf0;
  }

  forget(id: number) {
    this.delete(id);
    this.pending = this.pending.filter((p) => p.id !== id);
  }

  reset() {
    this.clear();
    this.pending = [];
  }

  /** Các tin còn tin được (độ tin cậy ≥ minConf). */
  *live(now: number, minConf = 0.15): Generator<[number, EnemyInfo, number]> {
    for (const [id, m] of this) {
      const c = confidence(m, now);
      if (c >= minConf) yield [id, m, c];
    }
  }
}
