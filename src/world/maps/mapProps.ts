import type { BoxKind } from '../collision';

/**
 * Vật cản thêm vào map dựng từ file .glb (Hà Nội, Sài Gòn) để cân bằng: hộp va chạm + hình dựng bằng code
 * (mapBuilder.buildMapProps). Sửa danh sách này thì chạy lại: node scripts/map-holes.mjs --map=<map> --write,
 * npm run gen:lineups -- <map>, và tests/saiGonMid.test.ts (đo đường ngắm mid).
 */
export interface MapProp {
  /** Loại hình: container (thùng hàng có sóng tôn), crates (chồng thùng gỗ), kiosk (quầy đặc sản có kệ, biển, mái). */
  look: 'container' | 'crates' | 'kiosk';
  /** Loại vật cản của game (quyết định đạn xuyên, hình trên radar). */
  kind: BoxKind;
  min: [number, number, number];
  max: [number, number, number];
  /** Màu thân (container). */
  color?: number;
  /** Quầy (kiosk): hướng mặt quầy (vector ngang đơn vị), chữ trên biển, các món bày (tên ngắn). */
  face?: [number, number];
  sign?: string;
  goods?: string[];
  /** Vì sao đặt ở đây. */
  why: string;
}

export const MAP_PROPS: Partial<Record<'ha_noi' | 'sai_gon' | 'da_nang', MapProp[]>> = {
  // Sài Gòn bản thi đấu v5 (2026-12-11): vật che đã nằm trong bộ sinh map (tools/map-gen/map_saigon5.py)
  // Đà Nẵng (người dùng 2026-12-20): hai quầy đặc sản che đường ngắm để hai phe không chạm mặt quá sớm.
  // Hộp va chạm cao 2,6 m tới mái, kín (đứng sau không bị thấy, không bắn qua được); biển trên mái chỉ là hình.
  da_nang: [
    {
      look: 'kiosk', kind: 'stall', min: [-17.95, 4, 16.1], max: [-12.95, 6.6, 17.3], face: [0, 1],
      sign: 'ĐẶC SẢN ĐÀ NẴNG', goods: ['MÌ QUẢNG', 'MẮM NÊM', 'CHẢ BÒ'],
      why: 'Trước cửa cuốn quán Nước Mía, dưới bạt đỏ (mặt tiền x −18): quầy dài 5 m chĩa ra phố, mặt quay nam; bạt + biển phía trên đã bỏ (import-mesh-map C.drop); che đường Công ra mid → B.',
    },
    {
      look: 'kiosk', kind: 'stall', min: [-5.97, 4, -29.7], max: [-0.97, 6.15, -28.5], face: [0, -1],
      sign: 'ĐẶC SẢN ĐÀ NẴNG', goods: ['BÁNH KHÔ MÈ', 'RONG BIỂN', 'TRÉ'],
      why: 'Trước cổng sắt quán Chả Bò (x −6): quầy dài 5 m chĩa ra phố, mặt quay bắc, lùi 1 m về nam; bạt + biển phía trên đã bỏ; phố từ phía Thủ xuống mid (Thủ ra mid → A).',
    },
  ],
};
