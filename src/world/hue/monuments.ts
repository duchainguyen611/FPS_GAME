import type { AABB } from '../collision';
import MONUMENTS from './monuments.json';

/**
 * Di tích map Huế giữ nguyên từ bản cũ, chỉ dời chỗ theo bản thi đấu v4 (xoay 180° rồi dời): hồ sen + cầu đá + bia đá,
 * bốn cây hoa, bình phong, Cổng Ngọ, Chợ Mái (mái, cột, cổng chợ), Chính điện, đình + bốn chậu bonsai, cảnh hào thành.
 * Hình nằm trong public/assets/map/map_hue.glb (mỗi di tích một nhóm tên `m`), hộp va chạm ở monuments.json
 * (`m`: di tích; dốc đã đổi chiều theo phép xoay). Cả hai tách từ map_hue.glb cũ (bản trước v4, còn trong lịch sử git).
 */
export interface MonumentBox extends AABB { m: string }

/** Hộp va chạm của các di tích (bản sao mới mỗi lần gọi). */
export function monumentBoxes(): AABB[] {
  return (MONUMENTS as unknown as MonumentBox[]).map(({ m: _m, ...b }) => ({ ...b }) as AABB);
}

/** Tên các di tích (nhóm hình trong map_hue.glb). */
export const MONUMENT_NAMES = [...new Set((MONUMENTS as unknown as MonumentBox[]).map((b) => b.m))];
