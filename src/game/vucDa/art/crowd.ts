/**
 * Chia độ sáng cho hình của các ấn ở mắt chính mình. Cầm đủ 11 ấn thì có lúc 6–7 ấn cùng chạy một lúc và hình chồng lên nhau
 * (người dùng 2026-12-30: "các effect ấn có đè lên nhau ở góc nhìn thứ nhất quá nhiều không"). Ở đây chỉ hình quan trọng nhất sáng trọn,
 * các hình sau mờ dần theo {@link SHARE}, không hình nào mất hẳn. Một ấn chạy một mình thì hiện nguyên như cũ; hình trên người khác không bị mờ.
 */

/** Phần sáng của hình thứ nhất, thứ hai, thứ ba, và từ thứ tư trở đi. */
export const SHARE = [1, 0.65, 0.35, 0.2] as const;
/** Tia lửa thả một lần thì giữ ít nhất chừng này, để ấn chỉ có tia lửa vẫn thấy được. */
export const LEAST = 0.35;
/** Mỗi giây độ sáng đi được chừng này phần về mức mới: đổi êm, không giật. */
const EASE = 10;

/** Chỗ hình nằm trên màn hình: quanh người mình, hay ở chỗ đạn trúng. Hai chỗ không che nhau nên tính riêng. */
export type Spot = 'me' | 'hit';
/** Ấn vừa bấm phím, ấn tự chạy, ấn cộng chỉ số: bậc cao được sáng trước. */
export const WEIGHT = { key: 2, auto: 1, stat: 0 } as const;

interface Group { id: string; spot: Spot; weight: number; at: number; until: number; share: number }

export class Crowd {
  private list: Group[] = [];
  clear() { this.list.length = 0; }
  /** Hình của ấn `id` sắp vẽ ở giây `t`. Trả về phần tia lửa được thả. */
  enter(id: string, weight: number, spot: Spot, t: number): number {
    const ahead = this.list.reduce((n, o) => n + (o.id !== id && o.spot === spot && o.weight >= weight && o.until > t ? 1 : 0), 0), o = this.list.find((q) => q.id === id && q.spot === spot);
    if (o) { o.at = t; o.weight = weight; o.until = Math.max(o.until, t + 0.1); } else this.list.push({ id, spot, weight, at: t, until: t + 0.1, share: -1 });
    return Math.max(LEAST, SHARE[Math.min(ahead, SHARE.length - 1)]);
  }
  /** Hình của ấn này còn chạy tới giây `until`. */
  hold(id: string, until: number) { for (const o of this.list) if (o.id === id) o.until = Math.max(o.until, until); }
  /** Xếp lại thứ tự ở đầu mỗi khung: bậc cao trước, cùng bậc thì cái mới trước, cùng lúc thì cái gọi trước. */
  step(t: number, dt: number) {
    if (!this.list.length) return;
    this.list = this.list.filter((o) => t <= o.until && t >= o.at - 1);
    for (const spot of ['me', 'hit'] as const) this.list.filter((o) => o.spot === spot).sort((p, q) => q.weight - p.weight || q.at - p.at).forEach((o, i) => {
      const to = SHARE[Math.min(i, SHARE.length - 1)]; o.share = o.share < 0 ? to : o.share + (to - o.share) * Math.min(1, dt * EASE);
    });
  }
  /** Phần sáng của ấn này ở khung đang vẽ. */
  share(id: string | null): number { if (id === null) return 1; const o = this.list.find((q) => q.id === id); return o && o.share >= 0 ? o.share : 1; }
}
