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

export const MAP_PROPS: Partial<Record<'ha_noi' | 'sai_gon', MapProp[]>> = {
  sai_gon: [
    {
      look: 'container', kind: 'truck', min: [-16, 0, 18.6], max: [-3.8, 2.6, 21], color: 0xb08a2e,
      why: 'Mid: chắn đường ngắm thẳng từ khu C / hẻm tây bắc xuống hẻm phía nam và chỗ xuất phát phe Công (> 50 m); '
        + 'đầu tây áp sát tường nhà (x −16), phe Công nấp sau thùng và vòng qua đầu đông ra quảng trường.',
    },
    {
      look: 'crates', kind: 'crate', min: [-7.4, 0, -17.2], max: [-5.6, 2, -15.8],
      why: 'Lấp khe giữa hai chồng thùng sẵn có ở nam khu C (tia chéo từ chỗ xuất phát qua dốc đông vào hẻm tây bắc); '
        + 'vẫn còn lối 1,8 m giữa hai hàng thùng để đi từ Phố giữa sang hẻm.',
    },
  ],
};
