import { clamp } from './film';
import type { Rock } from './rock';

/**
 * Đường từ ngoài map vào sân cho thân boss trong phim ra mắt. Mốc ghi theo toạ độ sân (x sang phải, y đi sâu vào mỏ, h độ cao thật); mốc cuối là chỗ đứng cuối.
 * Giữa các mốc `run` là đường cong trơn, vận tốc liền; `leap` bay theo cung ném, `up` là độ vồng thêm ở giữa cú bay; `stay` đứng yên.
 */
export interface Mark { t: number; x: number; y: number; /** Bỏ trống: đi trên mặt đá thật (`rock`). */ h?: number; /** Cách đi từ mốc trước tới mốc này. */ by?: 'run' | 'leap' | 'stay'; up?: number }
/** Chỗ thân ở một giờ phim: điểm thế giới, hướng đi, độ dốc (dương: đang đi lên), m/giây. `air`: đã bay mấy phần cú nhảy, −1 khi chân chạm đất; `leg`: đang ở chặng tới mốc thứ mấy, `u` đã đi mấy phần chặng đó. */
export interface Step { x: number; y: number; z: number; yaw: number; pitch: number; speed: number; air: number; leg: number; u: number }
type Axis = 'x' | 'y' | 'h';
const EPS = 0.012;

export class Way {
  /** Chặng tới mốc này chạy trên mặt đá. */ private readonly soil: readonly boolean[];
  /** Vận tốc ở từng mốc theo ba trục. */ private readonly v: Record<Axis, number>[];
  readonly marks: readonly (Mark & { h: number })[];
  constructor(marks: readonly Mark[], private readonly rock?: Rock) {
    const m = this.marks = marks.map((p) => ({ ...p, h: p.h ?? rock!.ride(p.x, p.y) })); this.soil = marks.map((p, i) => i > 0 && p.h === undefined && marks[i - 1].h === undefined); const run = (i: number) => i > 0 && i < m.length && (m[i].by ?? 'run') === 'run';
    this.v = m.map((p, i) => {
      const o = { x: 0, y: 0, h: 0 }, before = run(i), after = run(i + 1); if (!before && !after) return o;
      for (const a of ['x', 'y', 'h'] as const) {
        const A = before ? (p[a] - m[i - 1][a]) / (p.t - m[i - 1].t) : 0, B = after ? (m[i + 1][a] - p[a]) / (m[i + 1].t - p.t) : 0;
        if (before && after) { const da = p.t - m[i - 1].t, db = m[i + 1].t - p.t; o[a] = (A * db + B * da) / (da + db); }
        else if (before) o[a] = i === m.length - 1 || m[i + 1].by === 'stay' ? 0 : A;   // dừng hẳn ở mốc cuối; trước cú nhảy thì giữ đà
        else o[a] = m[i].by === 'stay' || i === 0 ? (i === 0 ? B : 0) : B;
      }
      return o;
    });
  }
  /** Điểm theo toạ độ sân ở giờ phim `t`. */
  spot(t: number): { x: number; y: number; h: number; leg: number; u: number } {
    const m = this.marks, n = m.length - 1; if (t <= m[0].t) return { x: m[0].x, y: m[0].y, h: m[0].h, leg: 0, u: 1 }; if (t >= m[n].t) return { x: m[n].x, y: m[n].y, h: m[n].h, leg: n, u: 1 };
    let i = 1; while (m[i].t < t) i++;
    const a = m[i - 1], b = m[i], T = b.t - a.t, u = clamp((t - a.t) / T), by = b.by ?? 'run'; if (by === 'stay') return { x: a.x, y: a.y, h: a.h, leg: i, u };
    if (by === 'leap') return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, h: a.h + (b.h - a.h) * u + 4 * (b.up ?? 2) * u * (1 - u), leg: i, u };
    const q = u * u, c = q * u, at = (k: Axis) => (2 * c - 3 * q + 1) * a[k] + (c - 2 * q + u) * T * this.v[i - 1][k] + (3 * q - 2 * c) * b[k] + (c - q) * T * this.v[i][k];
    const x = at('x'), y = at('y'); return { x, y, h: this.soil[i] ? this.rock!.ride(x, y) : at('h'), leg: i, u };
  }
  /** Chỗ thân của boss `b` ở giờ phim `t`, tính từ chỗ đứng cuối của nó; đứng yên thì giữ hướng `b.yaw`. */
  at(b: { x: number; y: number; z: number; yaw: number }, t: number): Step {
    const p = this.spot(t), e = this.marks[this.marks.length - 1], A = this.spot(t - EPS), B = this.spot(t + EPS), dx = (B.x - A.x) / (2 * EPS), dy = (B.y - A.y) / (2 * EPS), dh = (B.h - A.h) / (2 * EPS), flat = Math.hypot(dx, dy);
    const X = p.x - e.x, Y = p.y - e.y, s = Math.sin(b.yaw), c = Math.cos(b.yaw);
    return { x: b.x + s * Y - c * X, y: b.y + p.h - e.h, z: b.z + c * Y + s * X, yaw: flat > 0.3 ? Math.atan2(-dx, dy) + b.yaw - Math.PI : b.yaw, pitch: Math.atan2(dh, Math.max(flat, 1e-3)), speed: Math.hypot(flat, dh), air: this.marks[p.leg].by === 'leap' && t < this.marks[p.leg].t ? p.u : -1, leg: p.leg, u: p.u };
  }
  /** Đổi điểm thế giới về toạ độ sân, `b` là chỗ đứng cuối. */
  yard(b: { x: number; z: number; yaw: number }, x: number, z: number) { const e = this.marks[this.marks.length - 1], s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = x - b.x, dz = z - b.z; return { x: e.x - c * dx + s * dz, y: e.y + s * dx + c * dz }; }
  /** Độ cao đá thật (thế giới) dưới một điểm thế giới. */
  under(b: { x: number; y: number; z: number; yaw: number }, x: number, z: number) { const p = this.yard(b, x, z); return b.y + this.rock!.at(p.x, p.y) - this.marks[this.marks.length - 1].h; }
  /** Giờ phim của từng cú đáp đất. */
  get lands() { return this.marks.filter((m) => m.by === 'leap').map((m) => m.t); }
}
