import { floorAt, type AABB } from '../world/collision';
import type { MinimapFloor } from './minimap';

/** Hộp va chạm theo từng ô lưới, chỉ cho các ô cần xét. */
function boxesByCell({ origin, size }: MinimapFloor, boxes: readonly AABB[], want: (c: number) => boolean) {
  const at = new Map<number, AABB[]>();
  for (const b of boxes) {
    const x0 = Math.max(0, Math.floor(b.minX - origin)), x1 = Math.min(size - 1, Math.ceil(b.maxX - origin) - 1);
    const z0 = Math.max(0, Math.floor(b.minZ - origin)), z1 = Math.min(size - 1, Math.ceil(b.maxZ - origin) - 1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const c = z * size + x;
      if (!want(c)) continue;
      const list = at.get(c);
      if (list) list.push(b); else at.set(c, [b]);
    }
  }
  return at;
}

/** Số chỉnh để vẽ lối đi tới sát tường thật trên minimap và bản đồ lớn. */
export const OPEN = {
  /** Vật cao hơn sàn chừng này tới chừng này (m) thì chặn người: bước qua được phần thấp hơn, chui qua được phần cao hơn. */
  step: 0.45, head: 1.7,
  /** Dưới chân phải có sàn cao ngang lối đi bên cạnh, lệch không quá chừng này (m). */
  level: 0.5,
  /** Ô lưới được tô khi ít nhất chừng này phần diện tích là chỗ trống. */
  share: 0.6,
  /** Mỗi cạnh ô xét chừng này điểm. */
  samples: 4,
  /** Hai ô cạnh nhau chênh quá chừng này (m) là mép phải nhảy xuống, không phải bậc thềm. */
  ledge: 0.9,
} as const;

/**
 * Lưới đi lại chừa nửa thân người quanh mọi vật nên lối hẹp bị vẽ nhỏ hơn thật, có chỗ thành bịt kín (người dùng 2027-01-02:
 * lối giữa sang B của Phố Biển). Tô thêm một vòng ô sát lối đi mà trong map thật là sàn trống, tới đúng chân tường.
 */
export function openToWalls(floor: MinimapFloor & Required<Pick<MinimapFloor, 'level' | 'top' | 'wet'>>, boxes: readonly AABB[]) {
  const { origin, size, cells, level, top, wet } = floor, walk = cells.slice();
  const edge = (c: number) => {
    const x = c % size, z = Math.floor(c / size), list: number[] = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dz) && x + dx >= 0 && z + dz >= 0 && x + dx < size && z + dz < size && walk[c + dx + dz * size]) list.push(c + dx + dz * size);
    }
    return list.sort((a, b) => Math.abs(a % size - x) + Math.abs(Math.floor(a / size) - z) - Math.abs(b % size - x) - Math.abs(Math.floor(b / size) - z));
  };
  const rim = new Map<number, number[]>();
  for (let c = 0; c < walk.length; c++) if (!walk[c]) { const near = edge(c); if (near.length) rim.set(c, near); }
  const n = OPEN.samples, at = boxesByCell(floor, boxes, (c) => rim.has(c));
  const open = (c: number, y: number) => {
    const list = at.get(c) ?? [], x0 = origin + c % size, z0 = origin + Math.floor(c / size);
    let free = 0;
    for (let k = 0; k < n * n; k++) {
      const x = x0 + (k % n + .5) / n, z = z0 + (Math.floor(k / n) + .5) / n;
      let stand = Math.abs(y - floorAt(x, z)) <= OPEN.level, clear = true;   // mặt đất và đáy hồ không có hộp riêng
      for (const b of list) {
        if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
        if (b.maxY > y + OPEN.step && b.minY < y + OPEN.head) { clear = false; break; }
        if (!b.noShot && Math.abs(b.maxY - y) <= OPEN.level) stand = true;
      }
      if (clear && stand) free++;
    }
    return free >= OPEN.share * n * n;
  };
  for (const [c, near] of rim) {
    const from = near.find((d) => open(c, level[d]));
    if (from === undefined) continue;
    cells[c] = walk[from]; level[c] = level[from]; top[c] = top[from]; wet[c] = wet[from];
  }
}

/** Vách giữa hai ô đi được nằm cạnh nhau: ô `c` với ô bên phải (`down` sai) hoặc ô bên dưới (`down` đúng). `tall`: tường; không thì lan can, rào thấp, mép bậc nhảy xuống. */
export interface Barrier { c: number; down: boolean; tall: boolean }

/** Tường mỏng, lan can, mép sàn nằm giữa hai ô đều đi được: không vẽ thì nhìn như đi thẳng qua được. */
export function barriers(floor: MinimapFloor & Required<Pick<MinimapFloor, 'level' | 'linked'>>, boxes: readonly AABB[]): Barrier[] {
  const { origin, size, cells, level, linked } = floor, out: Barrier[] = [], at = boxesByCell(floor, boxes, (c) => !!cells[c]);
  const LANES = 8, STEPS = 8;
  for (let c = 0; c < cells.length; c++) if (cells[c]) for (const down of [false, true]) {
    const d = c + (down ? size : 1);
    if (d >= cells.length || (!down && d % size === 0) || !cells[d] || linked[c] & (down ? 2 : 1)) continue;
    const y = Math.max(level[c], level[d]);
    if (Math.abs(level[c] - level[d]) > OPEN.ledge) { out.push({ c, down, tall: false }); continue; }
    const near = [...new Set([...(at.get(c) ?? []), ...(at.get(d) ?? [])])].filter((b) => b.maxY > y + OPEN.step && b.minY < y + OPEN.head);
    if (!near.length) continue;
    const x0 = origin + c % size, z0 = origin + Math.floor(c / size);
    let open = 0, tall = 0;
    for (let lane = 0; lane < LANES; lane++) {
      const side = (lane + .5) / LANES;
      let stop = 0;
      for (let k = 0; k <= STEPS; k++) {   // từ giữa ô này sang giữa ô kia
        const along = .5 + k / STEPS, x = x0 + (down ? side : along), z = z0 + (down ? along : side);
        for (const b of near) if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) stop = Math.max(stop, b.maxY - y);
      }
      if (!stop) open++; else if (stop > OPEN.head) tall++;
    }
    if (!open) out.push({ c, down, tall: tall * 2 >= LANES });
  }
  return out;
}
