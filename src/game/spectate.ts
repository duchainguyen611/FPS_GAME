/**
 * Người đang được xem lúc mình đã chết. Nhớ theo người chứ không theo số thứ tự:
 * đồng đội khác gục thì hình vẫn ở người đang xem, và chuột trái / phải đi tới lui đúng thứ tự.
 */
export class SpectatePick<T extends { id: number }> {
  /** Id người đang xem; -1: chưa xem ai. */
  id = -1;

  reset() { this.id = -1; }

  /** Người đang xem trong `pool`; người đó không xem được nữa thì sang người kế tiếp theo thứ tự `all`. Không còn ai thì null. */
  of(all: readonly T[], pool: readonly T[]): T | null {
    return pool.find((c) => c.id === this.id) ?? this.step(all, pool, 1);
  }

  /** Sang người kế tiếp (1) hoặc về người trước (-1) trong `pool`, hết hàng thì vòng lại. */
  step(all: readonly T[], pool: readonly T[], dir: 1 | -1): T | null {
    const n = all.length, at = all.findIndex((c) => c.id === this.id), from = at < 0 && dir < 0 ? 0 : at;
    for (let i = 1; i <= n; i++) {
      const c = all[(from + dir * i + n) % n];
      if (pool.includes(c)) { this.id = c.id; return c; }
    }
    return null;
  }
}
