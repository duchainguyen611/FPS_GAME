import { DEATH_MAP } from '../config';
import { debouncedSave, readJson, type KV } from '../store';

/**
 * Bản đồ chỗ chết (người dùng 2026-12-11: "mình chết nhiều ở đâu thì nên cẩn trọng chỗ đó").
 * Mỗi lần một người bị bắn hạ, ghi theo PHE của người chết (Công / Thủ): chết ở ô nào, kẻ bắn đứng ở đâu.
 * Gom theo ô lưới DEATH_MAP.cell m; lưu máy theo bản đồ (toạ độ chỉ có nghĩa trên đúng bản đồ đó),
 * mỗi trận mới các ô cũ phai dần (decay) để bot thích nghi khi người chơi đổi cách chơi.
 * Chỉ đưa ra quan sát (ô này chết bao nhiêu lần, địch hay bắn từ đâu); bot tự quyết làm gì.
 */
type Side = 'attack' | 'defend';
interface P { x: number; z: number }

/** Một ô: số lần chết (đã phai) + tổng toạ độ người chết / kẻ bắn (để lấy trung bình). */
interface Cell { n: number; vx: number; vz: number; kx: number; kz: number }
interface Store { v: 1; cells: Record<Side, Record<string, Cell>> }

const KEY = 'diemNong.deathMap.v1';
const emptyCells = (): Record<Side, Record<string, Cell>> => ({ attack: {}, defend: {} });

/** Chỗ nguy hiểm quanh một điểm: mức (số lần chết gần đó, đã trừ theo khoảng cách), tâm chỗ chết, chỗ kẻ bắn hay đứng. */
export interface DeathDanger { level: number; at: P; from: P; key: string }

export class DeathMap {
  private cells: Record<Side, Record<string, Cell>>;
  private save: () => void;
  private storeKey: string;

  /** mapId: bản đồ; kv: kho lưu (null = chỉ nhớ trong trận). */
  constructor(mapId: string, private kv: KV | null = null) {
    this.storeKey = `${KEY}.${mapId}`;
    const st = readJson<Store>(kv, this.storeKey);
    this.cells = st && st.v === 1 ? st.cells : emptyCells();
    this.cells.attack ??= {};
    this.cells.defend ??= {};
    this.save = debouncedSave(kv, this.storeKey, () => ({ v: 1, cells: this.cells } satisfies Store));
  }

  /** Bắt đầu trận mới: chỗ chết đã nhớ phai đi một bậc (DEATH_MAP.decay), ô quá mờ thì quên. */
  newMatch() {
    for (const side of ['attack', 'defend'] as Side[]) {
      for (const [k, c] of Object.entries(this.cells[side] ?? {})) {
        const f = DEATH_MAP.decay;
        c.n *= f; c.vx *= f; c.vz *= f; c.kx *= f; c.kz *= f;
        if (c.n < DEATH_MAP.forget) delete this.cells[side][k];
      }
    }
    this.save();
  }

  private static keyOf(x: number, z: number) { return `${Math.floor(x / DEATH_MAP.cell)},${Math.floor(z / DEATH_MAP.cell)}`; }

  /** Người phe `side` bị bắn hạ ở `victim`, kẻ bắn đứng ở `killer`. */
  note(side: Side, victim: P, killer: P) {
    const k = DeathMap.keyOf(victim.x, victim.z);
    const c = this.cells[side][k] ??= { n: 0, vx: 0, vz: 0, kx: 0, kz: 0 };
    c.n++; c.vx += victim.x; c.vz += victim.z; c.kx += killer.x; c.kz += killer.z;
    // Giới hạn số ô: bỏ ô ít chết nhất
    const keys = Object.keys(this.cells[side]);
    if (keys.length > DEATH_MAP.maxCells) {
      const weakest = keys.reduce((a, b) => (this.cells[side][a].n <= this.cells[side][b].n ? a : b));
      delete this.cells[side][weakest];
    }
    this.save();
  }

  /**
   * Phe `side` đến gần (x, z) có nguy hiểm không: cộng các ô trong bán kính DEATH_MAP.radius, ô càng xa càng nhẹ.
   * null nếu chưa đủ DEATH_MAP.careful lần chết (ngưỡng để bắt đầu cẩn trọng).
   */
  danger(side: Side, x: number, z: number): DeathDanger | null {
    const R = DEATH_MAP.radius;
    let level = 0, ax = 0, az = 0, fx = 0, fz = 0, best: { k: string; n: number } | null = null;
    for (const [k, c] of Object.entries(this.cells[side])) {
      const cx = c.vx / c.n, cz = c.vz / c.n;
      const d = Math.hypot(cx - x, cz - z);
      if (d > R) continue;
      // Trong một ô tính đủ; xa hơn nhẹ dần, tới mép bán kính còn một nửa
      const w = c.n * (d <= DEATH_MAP.cell ? 1 : 1 - 0.5 * (d - DEATH_MAP.cell) / Math.max(0.01, R - DEATH_MAP.cell));
      level += w;
      ax += cx * w; az += cz * w; fx += (c.kx / c.n) * w; fz += (c.kz / c.n) * w;
      if (!best || c.n > best.n) best = { k, n: c.n };
    }
    if (level < DEATH_MAP.careful || !best) return null;
    return { level, at: { x: ax / level, z: az / level }, from: { x: fx / level, z: fz / level }, key: best.k };
  }

  /** Các chỗ hay chết nhất của phe `side` (≥ DEATH_MAP.careful lần), nhiều nhất trước: tâm chỗ chết + chỗ kẻ bắn hay đứng. */
  hotspots(side: Side, max = 6): { at: P; from: P; n: number }[] {
    return Object.values(this.cells[side])
      .filter((c) => c.n >= DEATH_MAP.careful)
      .sort((a, b) => b.n - a.n)
      .slice(0, max)
      .map((c) => ({ at: { x: c.vx / c.n, z: c.vz / c.n }, from: { x: c.kx / c.n, z: c.kz / c.n }, n: c.n }));
  }

  /** Quên hết (nút xoá kinh nghiệm). */
  reset() { this.cells = emptyCells(); this.kv?.remove(this.storeKey); }
}
