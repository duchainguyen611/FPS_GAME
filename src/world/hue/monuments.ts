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
  const all = MONUMENTS as unknown as MonumentBox[];
  return [...all, ...bridgeRamps(all)].map(({ m: _m, ...b }) => ({ ...b }) as AABB);
}

/** Mặt cầu đá ở Hồ sen: tệp ghi thành các lát phẳng dài 0,4 m ngang hết lòng cầu, lát trong cao hơn lát ngoài tới 20 cm. */
export const BRIDGE_DECK = { minX: -12, maxX: -6, slice: 0.4, /** Gờ đá ở hai chân cầu cao chừng này, có tấm vát dẫn lên (layout.ts). */ curb: 0.2, minZ: -24.5, maxZ: -8.5 };

/**
 * Nêm dốc đặt trên từng lát cầu, nối mặt lát đó lên ngang lát cao hơn kế bên. Hình mặt cầu vốn là dốc trơn đúng như vậy; chỉ có hộp
 * lát phẳng thì đi qua giật như leo thang và chân lún dưới mặt đá (người dùng 2027-01-02).
 */
function bridgeRamps(all: readonly MonumentBox[]): MonumentBox[] {
  const D = BRIDGE_DECK, near = (a: number, b: number) => Math.abs(a - b) < 0.01;
  const deck = all.filter((b) => b.m === 'ho-sen' && b.minX === D.minX && b.maxX === D.maxX && near(b.maxZ - b.minZ, D.slice)).sort((a, b) => a.minZ - b.minZ);
  return deck.flatMap((b, i) => {
    const next = [deck[i - 1], deck[i + 1]].find((o) => o && o.maxY > b.maxY);
    return next ? [{ ...b, minY: b.maxY, maxY: next.maxY, ramp: { axis: 'z' as const, up: next.minZ > b.minZ ? 1 as const : -1 as const } }] : [];
  });
}

/** Tên các di tích (nhóm hình trong map_hue.glb). */
export const MONUMENT_NAMES = [...new Set((MONUMENTS as unknown as MonumentBox[]).map((b) => b.m))];
