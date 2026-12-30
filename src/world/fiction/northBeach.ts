import type { AABB } from '../collision';
import type { Copy } from './glbEdit';

/**
 * Đầu phố phía bắc của Phố Biển (chỗ xuất phát phe Thủ). Người dùng 2026-12-30: bỏ tòa tháp cùng mặt tường cuối phố để ngắm
 * bãi biển phía sau, "thêm lan can vào giống bên khủng bố". Tệp này là phần dữ liệu: lan can đứng đâu, hộp va chạm nào bỏ.
 * Hình: lan can lấy đúng của kè nam (fiction/glbEdit.ts copyGlb), bãi cát ở outside/coast.ts.
 */
export const NORTH_RAIL = {
  /** Lan can chạy từ tường nhà bên này sang tường nhà bên kia. */
  x0: -16, x1: 16,
  /** Lan can kè nam nằm ở z; lan can bắc là ảnh đối xứng: z → mirror − z. */
  mirror: 2,
  /** Mép trong của hộp chặn người (bằng mặt trụ tường cũ, nên lối đi lại không đổi). */
  face: -65.5,
  /** Biên lựu đạn: quá mép này là hộp biên có sẵn của map. */
  far: -73.5,
} as const;
const R = NORTH_RAIL, IN = 15.75, WALL = [-66.01, -63.99] as const;
/** Mảng hình chép trong .glb: lan can; và 2 m tường hông hai nhà đầu phố (file gốc bỏ vì bị mặt tường cũ che) lấy từ ô tường liền kề. */
export const NORTH_COPIES: readonly Copy[] = [
  { from: [-24.01, 3.99, 67.6, 24.01, 5.06, 68.1], mat: /^sandstone$/, mirror: R.mirror, x0: R.x0, x1: R.x1 },
  { from: [15.99, 3.99, WALL[0], 16.21, 18.41, WALL[1]], mat: /^plaster_yellow$/, dz: -2 },
  { from: [-16.21, 3.99, WALL[0], -15.99, 11.81, WALL[1]], mat: /^plaster_blue$/, dz: -2 },
  // gờ tầng và mũ tường mái
  ...([[15.87, 7.17, 16.01, 7.36], [15.87, 10.47, 16.01, 10.66], [15.89, 17.39, 16.01, 17.61], [15.94, 18.39, 16.26, 18.51], [-16.01, 7.17, -15.87, 7.36], [-16.01, 10.79, -15.87, 11.01], [-16.26, 11.79, -15.94, 11.91]] as const)
    .map(([x0, y0, x1, y1]): Copy => ({ from: [x0, y0, -66.06, x1, y1, -63.94], mat: /^concrete_wall$/, dz: -2 })),
];

/** Vây đuôi tượng cá cũ trên đài phun nước (cao trên 10,5 m): tượng mới đuôi mảnh hơn nên hộp này thành khối tàng hình. */
const OLD_FIN = { x: 1.8, y: 10.45, z0: -17.3, z1: -15.9 };
/** Bỏ hộp của tòa tháp, mặt tường cuối phố và vây cá cũ (lan can, nền cát thay vào ở {@link northRailBoxes}). */
export function openNorthBeach(list: AABB[]): AABB[] {
  const out: AABB[] = [];
  for (const b of list) {
    if (b.minY >= OLD_FIN.y && b.minX >= -OLD_FIN.x && b.maxX <= OLD_FIN.x && b.minZ >= OLD_FIN.z0 && b.maxZ <= OLD_FIN.z1) continue;
    const inside = b.maxZ <= R.face && b.minZ >= R.far && b.maxY > 4.01 && b.maxX > -IN && b.minX < IN;
    if (!inside) { out.push(b); continue; }
    // Hộp biên trải cả chiều ngang map: chỉ khoét đoạn trước mặt phố
    if (b.minX < -IN) out.push({ ...b, maxX: -IN });
    if (b.maxX > IN) out.push({ ...b, minX: IN });
  }
  return out;
}

/** Hộp mới ở đầu phố bắc. Ba hàng lan can chép theo hộp `railing` của kè nam: người bị chặn tới 1,25 m, đạn chỉ tới tay vịn 1 m. */
export function northRailBoxes(): AABB[] {
  const box = (y0: number, y1: number, z0: number, z1: number, more: Partial<AABB> & Pick<AABB, 'kind'>): AABB => ({ minX: R.x0, maxX: R.x1, minY: y0, maxY: y1, minZ: z0, maxZ: z1, ...more });
  const f = R.face;
  return [
    box(0, 4, f - 0.75, f, { kind: 'wall' }),              // nền gạch dưới lan can
    box(0, 3.96, R.far, f - 0.75, { kind: 'wall' }),       // bãi cát sau lan can: lựu rơi xuống đây
    box(4, 4.25, f - 0.75, f, { kind: 'wood', noShot: true }), box(4, 4.25, f - 0.5, f, { kind: 'wood', shotOnly: true }),
    box(4.25, 5, f - 0.5, f - 0.25, { kind: 'wood' }),
    box(4.75, 5.25, f - 0.25, f, { kind: 'wood', noShot: true }), box(4.85, 5, f - 0.25, f - 0.18, { kind: 'wood', shotOnly: true }),
    box(5.25, 32, f - 0.5, f - 0.25, { kind: 'boundary', noShot: true }),   // đứng trên bồn cây nhảy cũng không ra ngoài; đạn, lựu bay qua
  ];
}
