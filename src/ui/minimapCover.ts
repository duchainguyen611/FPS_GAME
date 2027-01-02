import type { AABB } from '../world/collision';
import type { MinimapFloor } from './minimap';

/** Số chỉnh để phân biệt vật che với nhà trên minimap và bản đồ lớn. */
export const COVER = {
  /** Cao hơn sàn cạnh nó từ `low` tới `high` mét thì là vật che; cao hơn nữa là nhà, để trong suốt. */
  low: 0.35, high: 3.2,
  /** Cả cụm rộng hơn chừng này (m²) là nhà, tường bao hay bờ kè. Khối đứng riêng giữa lối đi (cây, cột, bùng binh) nhỏ hơn mức này thì cao mấy cũng là vật che. */
  area: 60,
  /** Khe hở không ai đứng được giữa các vật che: nhỏ hơn chừng này (m²) thì lấp luôn. */
  gap: 4,
  /** Chỉ tô phần cách lối đi không quá chừng này (m): tường thấp chạy tiếp ra ngoài map thì cắt. */
  reach: 3,
};

/**
 * Ô nào là vật che (thùng, sạp, xe, chậu, cột…): được tô đặc, còn nhà và chỗ ngoài map để trong suốt như Valorant.
 */
export function minimapCover({ origin, size, cells, level }: MinimapFloor, boxes: readonly AABB[]): Uint8Array {
  const total = size * size, cover = new Uint8Array(total), ground = new Float32Array(total).fill(NaN), away = new Uint8Array(total);
  const around = (c: number, visit: (d: number) => void) => {
    const x = c % size;
    if (x) visit(c - 1);
    if (x < size - 1) visit(c + 1);
    if (c >= size) visit(c - size);
    if (c < total - size) visit(c + size);
  };
  // Cao độ sàn lan từ lối đi vào các ô trống sát nó
  let ring: number[] = [];
  for (let c = 0; c < total; c++) if (cells[c]) { ground[c] = level?.[c] ?? 0; ring.push(c); }
  for (let step = 0; step < 8 && ring.length; step++) {
    const next: number[] = [];
    for (const c of ring) around(c, (d) => { if (Number.isNaN(ground[d])) { ground[d] = ground[c]; away[d] = step + 1; next.push(d); } });
    ring = next;
  }
  // Độ cao của chồng vật đứng trên sàn ở từng ô. Mái che, tán cây lơ lửng phía trên không tính
  const stacks = new Map<number, AABB[]>();
  for (const b of boxes) {
    if (b.noShot) continue;   // tường vô hình
    const x0 = Math.max(0, Math.floor(b.minX - origin + 0.05)), x1 = Math.min(size - 1, Math.ceil(b.maxX - origin - 0.05) - 1);
    const z0 = Math.max(0, Math.floor(b.minZ - origin + 0.05)), z1 = Math.min(size - 1, Math.ceil(b.maxZ - origin - 0.05) - 1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const c = z * size + x;
      if (cells[c] || !(b.maxY > ground[c] + COVER.low)) continue;
      const list = stacks.get(c);
      if (list) list.push(b); else stacks.set(c, [b]);
    }
  }
  const height = new Float32Array(total);
  for (const [c, list] of stacks) {
    list.sort((a, b) => a.minY - b.minY);
    let top = ground[c] + COVER.low;
    for (const b of list) { if (b.minY > top + 0.3) break; top = Math.max(top, b.maxY); }
    if (top > ground[c] + COVER.low) height[c] = top - ground[c];
  }
  const seen = new Uint8Array(total);
  /** Cụm ô liền nhau cùng thỏa `same`; `open`: cụm ra tới mép lưới. */
  const group = (start: number, same: (c: number) => boolean) => {
    const list = [start]; let open = false; seen[start] = 1;
    for (let i = 0; i < list.length; i++) {
      const c = list[i], x = c % size;
      if (!x || x === size - 1 || c < size || c >= total - size) open = true;
      around(c, (d) => { if (!seen[d] && same(d)) { seen[d] = 1; list.push(d); } });
    }
    return { list, open };
  };
  const low = (c: number) => !cells[c] && height[c] > 0 && height[c] <= COVER.high;
  for (let c = 0; c < total; c++) {
    if (seen[c] || !low(c)) continue;
    const { list } = group(c, low);
    if (list.length <= COVER.area && list.some((i) => { let touch = false; around(i, (d) => { touch ||= cells[d] > 0; }); return touch; })) for (const i of list) if (away[i] <= COVER.reach) cover[i] = 1;
  }
  // Phần còn trống nằm gọn giữa lối đi: cây, cột, khối cao đứng riêng, khe hở giữa các thùng
  seen.fill(0);
  const empty = (c: number) => !cells[c] && !cover[c];
  for (let c = 0; c < total; c++) {
    if (seen[c] || !empty(c)) continue;
    const { list, open } = group(c, empty);
    if (open) continue;
    if (list.length <= COVER.gap || (list.length <= COVER.area && list.some((i) => stacks.has(i)))) for (const i of list) cover[i] = 1;
  }
  return cover;
}
