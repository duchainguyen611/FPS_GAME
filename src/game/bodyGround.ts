import * as THREE from 'three';
import { blockedAt, supportBelow, type AABB } from '../world/collision';
import type { SurfaceGrid } from './surfaceGrid';

/**
 * Mặt đất dưới thân người, cho phần HÌNH (xác nằm, người quỳ đặt / gỡ bom): hộp va chạm cho biết sàn và dốc, lưới hình thật
 * cho biết từng bậc thang nằm trên mặt dốc đó. Không dùng cho luật chơi.
 */
export interface BodyWorld { boxes: AABB[]; surfaces: Pick<SurfaceGrid, 'under'> | null }
/** Bản đồ đang chơi (game.ts gán trước khi cập nhật mô hình mỗi khung hình). */
export const bodyWorld: BodyWorld = { boxes: [], surfaces: null };

/**
 * Hình thật được lệch khỏi mặt va chạm bấy nhiêu mét (thấp hơn, cao hơn); lệch hơn nữa là vật trang trí, không đỡ người. Trên mặt dốc
 * thì cho nhô cao hơn (`step`): mũi bậc thang thật có thể vượt mặt dốc va chạm gần trọn một bậc.
 */
const SHAPE_BAND = { below: 0.3, above: 0.12, step: 0.27, probe: 0.12 };
const _o = new THREE.Vector3(), _n = new THREE.Vector3();

/** Độ cao mặt đỡ ở (x, z) trong khoảng [y − down, y + up]; null: không có gì đỡ (mép cao, hố). */
export function groundY(w: BodyWorld, x: number, y: number, z: number, up = 0.5, down = 1.2): number | null {
  const box = supportBelow(w.boxes, x, y, z, 0.01, down, up);
  if (box === -Infinity) return null;
  if (!w.surfaces) return box;
  // Mặt va chạm nghiêng đều quanh điểm này: đang ở trên dốc
  const e = SHAPE_BAND.probe, slope = Math.max(Math.abs(supportBelow(w.boxes, x + e, box, z, 0.01, 0.2, 0.2) - box), Math.abs(supportBelow(w.boxes, x, box, z + e, 0.01, 0.2, 0.2) - box));
  const above = slope > 0.012 && slope < e * 1.05 ? SHAPE_BAND.step : SHAPE_BAND.above;
  _o.set(x, box + above, z);
  const t = w.surfaces.under(_o, above + SHAPE_BAND.below, _n);
  return t !== null && _n.y > 0.3 ? _o.y - t : box;
}

/** Khối thấp hơn chừng này (m) so với mặt đỡ là bậc để nằm lên, không phải tường (cùng mức bước lên khi dò mặt đất). */
export const LEDGE = 0.42;
/**
 * Chỗ (x, z) có tường, thùng, cột ở ngang tầm thân nằm không (`y`: mặt đỡ ở đó). Dò từ mặt va chạm đang đỡ chỗ này: có nơi hình vẽ
 * thấp hơn hộp va chạm gần một bậc (đầu cầu thang Đà Nẵng 0,25 m), tính từ mặt vẽ thì chính cái bậc đỡ người bị coi là tường.
 */
export function wallAt(w: BodyWorld, x: number, y: number, z: number, r = 0.08): boolean {
  if (!blockedAt(w.boxes, x, y + 0.12, z, r, 0.35)) return false;
  const base = supportBelow(w.boxes, x, y, z, Math.max(r, 0.01), 0, LEDGE);
  return !(base > y) || blockedAt(w.boxes, x, base + 0.12, z, r, 0.35);
}

/** Còn trống bao xa (m) từ (x, y, z) theo hướng (dx, dz), dò từng `step`, tối đa `max`. */
export function clearAhead(w: BodyWorld, x: number, y: number, z: number, dx: number, dz: number, max: number, r: number, h = 0.8, step = 0.04): number {
  for (let s = step; s <= max + 1e-6; s += step) if (blockedAt(w.boxes, x + dx * s, y + 0.3, z + dz * s, r, h)) return s - step;
  return max;
}
