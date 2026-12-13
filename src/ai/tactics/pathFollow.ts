import { PATH_FOLLOW } from '../config';

/** Điểm trên mặt phẳng (x, z). */
export interface XZ { x: number; z: number }

/**
 * Điểm bot nên nhắm khi đi theo đoạn đường a → b (b là điểm đường kế tiếp): chiếu vị trí lên đoạn rồi lấy điểm
 * trước đó `look` m dọc theo đoạn (không quá b). Lưới đi lại chỉ bảo đảm đoạn a → b đi được (cách vật cản ≈ 0,1 m
 * hơn thân); bot "tới" một điểm khi còn cách tới 0,7 m nên nhắm thẳng vào b từ chỗ lệch có thể cạ mép tường song
 * song với đoạn và đứng gần như yên. Nhắm theo đoạn kéo bot về đúng đường đã dò.
 */
export function pursuitPoint(a: XZ, b: XZ, pos: XZ, look = PATH_FOLLOW.look): XZ {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  if (len < 1e-6) return b;
  const ux = dx / len, uz = dz / len;
  const s = Math.max(0, Math.min(len, (pos.x - a.x) * ux + (pos.z - a.z) * uz)) + look;
  if (s >= len) return b;
  return { x: a.x + ux * s, z: a.z + uz * s };
}
