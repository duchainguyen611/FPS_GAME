import type { VucDaMode } from './mode';

type Pose = [time: number, x: number, y: number, z: number, yaw: number];
/** Dời xa hơn chừng này mét trong một nhịp là nhảy chỗ, không phải đi. */ const LEAP = 2;

/**
 * Hình giữa hai nhịp luật (người dùng 2027-01-01: "chưa mượt từng khung hình"): luật chạy 60 nhịp mỗi giây, màn hình vẽ tới 240 khung. Vẽ thẳng theo nhịp thì boss và quái
 * đổi dáng từng nấc 1/60 giây trong khi máy quay trôi liền nên trông rung. Ở đây nhớ giờ trận và chỗ boss của nhịp trước, mỗi khung vẽ trả ra chỗ ở giữa.
 */
export class Between {
  private was: Pose | null = null; private now: Pose | null = null;
  private tick = NaN; private who = '';

  /** Chạy `draw` với giờ trận và chỗ boss của đúng khung này; xong thì trả luật về như cũ. `alpha`: phần của nhịp luật đã trôi (0…1). */
  show(m: VucDaMode, alpha: number, draw: () => void) {
    const b = m.boss, who = b ? `${b.kind}${b.born}` : '', at: Pose = [m.time, b?.x ?? 0, b?.y ?? 0, b?.z ?? 0, b?.yaw ?? 0], tick = m.host.time;
    if (tick !== this.tick || !this.now) {
      const old = this.now, n = Math.max(1, Math.round((tick - this.tick) * 60)), move = old ? Math.hypot(at[1] - old[1], at[3] - old[3]) : 0, dt = old ? at[0] - old[0] : 0;
      // Máy chậm thì một khung có vài nhịp: lùi đúng một nhịp tính từ chỗ mới
      this.was = old && this.who === who && move < LEAP * n && dt >= 0 && dt < 0.2 ? at.map((v, i) => { const d = i === 4 ? Math.atan2(Math.sin(v - old[i]), Math.cos(v - old[i])) : v - old[i]; return v - d / n; }) as Pose : at;
      this.now = at; this.tick = tick; this.who = who;
    }
    const k = Math.min(1, Math.max(0, alpha)), w = this.was!, v = at.map((e, i) => w[i] + (e - w[i]) * k);
    m.lag = v[0] - at[0]; if (b) [b.x, b.y, b.z, b.yaw] = [v[1], v[2], v[3], v[4]];
    try { draw(); } finally { m.lag = 0; if (b) [b.x, b.y, b.z, b.yaw] = [at[1], at[2], at[3], at[4]]; }
  }
}
