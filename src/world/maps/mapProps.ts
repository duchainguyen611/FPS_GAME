import type { BoxKind } from '../collision';

/**
 * Vật cản thêm vào map dựng từ file .glb (Hà Nội, Sài Gòn) để cân bằng: hộp va chạm + hình dựng bằng code
 * (mapBuilder.buildMapProps). Sửa danh sách này thì chạy lại: node scripts/map-holes.mjs --map=<map> --write,
 * npm run gen:lineups -- <map>, và tests/saiGonMid.test.ts (đo đường ngắm mid).
 */
export interface MapProp {
  /** Loại hình: container (thùng hàng có sóng tôn), crates (chồng thùng gỗ). */
  look: 'container' | 'crates';
  /** Loại vật cản của game (quyết định đạn xuyên, hình trên radar). */
  kind: BoxKind;
  min: [number, number, number];
  max: [number, number, number];
  /** Màu thân (container). */
  color?: number;
  /** Vì sao đặt ở đây. */
  why: string;
}

export const MAP_PROPS: Partial<Record<'ha_noi' | 'sai_gon' | 'da_nang', MapProp[]>> = {
  // Sài Gòn bản thi đấu v5 (2026-12-11): vật che đã nằm trong bộ sinh map (tools/map-gen/map_saigon5.py)
};
