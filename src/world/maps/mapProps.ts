import type { BoxKind } from '../collision';

/**
 * Vật cản thêm vào map dựng từ file .glb (Hà Nội, Sài Gòn) để cân bằng: hộp va chạm + hình dựng bằng code
 * (mapBuilder.buildMapProps). Sửa danh sách này thì chạy lại: node scripts/map-holes.mjs --map=<map> --write,
 * npm run gen:lineups -- <map>, và tests/saiGonMid.test.ts (đo đường ngắm mid).
 */
export interface MapProp {
  /** Loại hình: container (thùng hàng có sóng tôn), crates (chồng thùng gỗ), kiosk (quầy đặc sản có kệ, biển, mái), sacks (bao gạo xếp trên pallet), flowers (sạp hoa bậc gỗ). */
  look: 'container' | 'crates' | 'kiosk' | 'sacks' | 'flowers';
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
  // Sài Gòn bản thi đấu v5 (2026-12-11): vật che khác đã nằm trong bộ sinh map (tools/map-gen/map_saigon5.py).
  // Khu C (người dùng 2026-12-26: "có cái gì đó ở giữa để che và bên Công đến đặt bom dễ hơn"): đống bao gạo của bến
  // kênh nằm ngang giữa khu (người dùng không muốn container) chắn phía Thủ (nam), hai chồng bao thấp ở hai đầu tạo góc khuất mở về bắc. Đo: node scripts/site-c-cover.mjs --thu
  sai_gon: [
    { look: 'sacks', kind: 'wall', min: [-7.1, 0, 31], max: [-1, 2.6, 33.4], why: 'Khu C: chắn tầm nhìn từ Sân sau và ngã phía nam; đi vòng được cả hai đầu' },
    { look: 'sacks', kind: 'planter', min: [-1, 0, 28.8], max: [0.4, 1.4, 31.6], why: 'Khu C: che người quỳ đặt bom khỏi Ngõ thủ (đông); đứng thì bắn qua được' },
    { look: 'sacks', kind: 'planter', min: [-8.5, 0, 28.8], max: [-7.1, 1.4, 31.6], why: 'Khu C: che người quỳ đặt bom khỏi Hẻm C (tây); đứng thì bắn qua được' },
  ],
  // Hà Nội khu A (người dùng 2026-12-26: một người đặt bom không có chỗ an toàn): quầy quà cao đứng giữa khu chắn phía Thủ (bắc), một
  // sạp hoa thấp phía đông; phía nam và tây để trống (người dùng 2026-12-26 bỏ sạp hoa phía tây). Đo: tests/midCover.test.ts
  ha_noi: [
    {
      look: 'kiosk', kind: 'stall', min: [-35, 0, -14.6], max: [-29, 2.6, -13.4], face: [0, 1],
      sign: 'QUÀ PHỐ CỔ', goods: ['CỐM', 'Ô MAI', 'BÁNH CHẢ'],
      why: 'Khu A: chắn tầm nhìn từ hai cầu thang phía bắc; đi vòng được cả hai đầu',
    },
    { look: 'flowers', kind: 'planter', min: [-29, 0, -13.4], max: [-28, 1.3, -10.4], why: 'Khu A: che người quỳ đặt bom khỏi phía đông; đứng thì bắn qua được' },
  ],
  // Đà Nẵng (người dùng 2026-12-20): hai quầy đặc sản che đường ngắm để hai phe không chạm mặt quá sớm.
  // Hộp va chạm cao 2,6 m tới mái, kín (đứng sau không bị thấy, không bắn qua được); biển trên mái chỉ là hình.
  da_nang: [
    {
      look: 'kiosk', kind: 'stall', min: [-17.95, 4, 16.1], max: [-12.95, 6.6, 17.3], face: [0, 1],
      sign: 'ĐẶC SẢN PHỐ BIỂN', goods: ['MÌ GÀ', 'MẮM NÊM', 'CHẢ BÒ'],
      why: 'Trước cửa cuốn quán Nước Mía, dưới bạt đỏ (mặt tiền x −18): quầy dài 5 m chĩa ra phố, mặt quay nam; bạt + biển phía trên đã bỏ (import-mesh-map C.drop); che đường Công ra mid → B.',
    },
    {
      look: 'kiosk', kind: 'stall', min: [-5.97, 4, -29.7], max: [-0.97, 6.15, -28.5], face: [0, -1],
      sign: 'ĐẶC SẢN PHỐ BIỂN', goods: ['BÁNH KHÔ MÈ', 'RONG BIỂN', 'TRÉ'],
      why: 'Trước cổng sắt quán Chả Bò (x −6): quầy dài 5 m chĩa ra phố, mặt quay bắc, lùi 1 m về nam; bạt + biển phía trên đã bỏ; phố từ phía Thủ xuống mid (Thủ ra mid → A).',
    },
  ],
};
