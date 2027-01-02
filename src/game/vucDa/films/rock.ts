import { clamp, span } from './film';

/** Một mảng đá đo sẵn (toạ độ sân): góc đầu `x`, `y`, bước `s` mét, mỗi hàng là một dãy độ cao (xem rockData.ts). */
export interface Patch { x: number; y: number; s: number; rows: readonly string[] }
/** Mặt đá thật dọc đường boss vào sân: để bàn chân và thân đi trên đá chứ không đi trên không (người dùng 2027-01-01: "trâu, hổ, khỉ đi trên không đoạn đầu"). Mảng ghi trước được ưu tiên. */
export class Rock {
  private readonly maps: { x: number; y: number; s: number; w: number; d: number; h: Float32Array }[];
  constructor(patches: readonly Patch[]) {
    this.maps = patches.map((p) => { const w = p.rows[0].length / 2, d = p.rows.length, h = new Float32Array(w * d); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) h[j * w + i] = (parseInt(p.rows[j].slice(i * 2, i * 2 + 2), 36) - 90) / 10; return { x: p.x, y: p.y, s: p.s, w, d, h }; });
  }
  /** Độ cao đá ở điểm (x, y) của sân; ngoài mọi mảng thì lấy mép của mảng cuối. */
  at(x: number, y: number): number {
    let m = this.maps[this.maps.length - 1]; for (const q of this.maps) if (x >= q.x && y >= q.y && x <= q.x + (q.w - 1) * q.s && y <= q.y + (q.d - 1) * q.s) { m = q; break; }
    const u = clamp((x - m.x) / m.s, 0, m.w - 1.001), v = clamp((y - m.y) / m.s, 0, m.d - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * m.w + i, h = m.h;
    return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + m.w] * (1 - a) + h[o + m.w + 1] * a) * b;
  }
  /** Độ cao cho gốc thân: trung bình đá quanh đó trong bán kính `r`, không tính chỗ hụt xuống vực. */
  ride(x: number, y: number, r = 1.3): number {
    const c = this.at(x, y); let s = c, k = 1; for (let n = 0; n < 12; n++) { const a = (n * Math.PI) / 6, e = n % 2 ? r : r * 0.55, h = this.at(x + Math.cos(a) * e, y + Math.sin(a) * e), w = 1 - span(Math.abs(h - c), 1.2, 2.6); s += h * w; k += w; } return s / k;
  }
}
