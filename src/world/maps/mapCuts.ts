import type { AABB } from '../collision';

/**
 * Đồ thừa bị bỏ hẳn khỏi map (file .glb và .json gốc giữ nguyên): đứng giữa lối đi mà hầu như không che được đạn. Hình
 * (mapBuilder.ts GLB_REMOVE) và hộp va chạm (cutBoxes) cùng đọc danh sách này nên luôn khớp nhau. Khung ôm sát vật
 * [minX, minY, minZ, maxX, maxY, maxZ]. Sửa xong thì chạy lại `npm run gen:lineups -- <map>`.
 */
export const MAP_CUTS: Record<string, readonly (readonly [number, number, number, number, number, number])[]> = {
  // Phố Biển (người dùng duyệt 2027-01-02): "những cái cây thì để sát tường còn đâu xóa hết đi". Ảnh đánh số:
  // production/qa/evidence/pho-bien-do-thua-20270102/
  da_nang: [
    // Bàn ghế nhựa: từ đầu gối trở lên đạn bay qua hết
    [-42.02, 4, 44.98, -39.98, 4.6, 47.02],   // 1 StreetEatery_0
    [-11.99, 4, 19.01, -10.01, 4.6, 20.99],   // 2 StreetEatery_1
    [38.13, 4, 47.13, 39.87, 4.6, 48.87],   // 3 StreetEatery_2
    [14.08, 4, 62.08, 15.92, 4.6, 63.92],   // 4 StreetEatery_3
    [-14.91, 4, -6.91, -13.09, 4.6, -5.09],   // 5 StreetEatery_4
    [11.06, 4, -24.94, 12.94, 4.6, -23.06],   // 6 StreetEatery_5
    [-51.02, 4, -9.02, -48.98, 4.6, -6.98],   // 7 StreetEatery_6
    [45.22, 4, -10.78, 46.78, 4.6, -9.22],   // 8 StreetEatery_7
    // Thùng xốp cá kèm rổ: chỉ che tới ngang đùi
    [-20.35, 4, 53.57, -18.65, 4.88, 54.43],   // 9 FishBoxes_0
    [-18.43, 4, 63.8, -16.69, 4.88, 65.42],   // 10 FishBoxes_1
    [20.65, 4, 64.6, 21.65, 4.88, 66.39],   // 11 FishBoxes_2
    [-42.55, 4, 50.62, -41.11, 4.88, 52.43],   // 12 FishBoxes_3
    [-40.92, 4, 17.14, -39.09, 4.88, 18.35],   // 13 FishBoxes_4
    // Giàn lưới xanh: người không qua được, đạn xuyên hết
    [-22.1, 4, 55.95, -21.9, 6.4, 62.05],   // 14 Gian_Luoi_Tay
    [22.9, 4, 55.95, 23.1, 6.4, 62.05],   // 15 Gian_Luoi_Dong
    // Xe máy đỗ lấn ra đường
    [-22.38, 4, 51.06, -21.62, 5.11, 52.95],   // 16 Motorbike_06
    [-20.38, 4, 51.06, -19.62, 5.11, 52.95],   // 17 Motorbike_07
    [20.58, 4, 51.06, 21.42, 5.11, 52.95],   // 18 Motorbike_08
    [-33.95, 4, -55.36, -32.06, 5.11, -54.64],   // 19 Motorbike_11
    [18.05, 4, -55.36, 19.94, 5.11, -54.64],   // 20 Motorbike_12
    [18.1, 4, -21.61, 19.93, 5.11, -20.39],   // 21 Motorbike_14
    [-19.95, 4, -25.79, -18.05, 5.11, -24.61],   // Motorbike_13 (chỗ đỗ sau khi dời 0,8 m ở import-mesh-map.mjs): chắn miệng lối từ phố giữa vào Hẻm B (người dùng 2027-01-02)
    [-3.95, 4, 53.64, -2.06, 5.11, 54.36],   // 22 Motorbike_19
    // Hàng bao cát cao 0,67 m giữa đường phe phòng thủ
    [-1.48, 4, -34.2, 1.48, 4.67, -33.8],   // 23 Sandbags_CT
    // Thùng phuy xanh giữa đường
    [-20.31, 4, -54.31, -19.69, 4.9, -53.69],   // 24 Barrel_CT
    // Xe kéo thùng gỗ
    [-41.21, 4.01, 31.5, -39.25, 5.25, 32.5],   // 30 Crate_West_DN
    [-46.5, 4.01, -21.55, -45.5, 5.25, -19.59],   // 31 B_XeDay
    // Tượng đá dọc phố nam
    [3.55, 4, 46.15, 4.45, 5.8, 47.05],   // 32 Marble_NonNuoc_0
    [5.55, 4, 46.15, 6.6, 5.7, 47.05],   // 33 Marble_NonNuoc_1
    [7.55, 4, 46.15, 8.45, 6.45, 47.05],   // 34 Marble_NonNuoc_2
    [9.55, 4, 46.15, 10.45, 5.8, 47.05],   // 35 Marble_NonNuoc_3
    [29.55, 4, 46.15, 30.6, 5.7, 47.05],   // 36 Marble_NonNuoc_4
    // Xe ba gác chở thùng hàng (người dùng giao thêm: "những cái chở hàng ở map mà không liên quan đến giao tranh … xóa nốt").
    // Sáu xe đầu: 58 vòng bot đấu gần như không ai bắn vào hay nấp cạnh. Hai xe cuối có giao tranh, người dùng vẫn bảo bỏ nốt.
    [-29.57, 4.01, -52.68, -26.6, 6.1, -51.32],   // CTSpawnRow_Cargo_W
    [18.12, 4.01, 54.6, 19.48, 6.1, 57.57],   // Auto_Street_13
    [0.03, 4.01, -40.68, 3, 6.1, -39.32],   // Auto_Street_21
    [-2.19, 4.01, -0.4, -0.82, 6.1, 2.57],   // CauRong_HangHoa
    [-3.06, 4.01, -56.9, -1.55, 6.1, -53.87],   // DN_Che_43
    [-40.68, 4.01, -23.4, -39.32, 6.1, -20.43],   // B_CargoB2_DN
    [12.43, 4.01, -10.68, 15.4, 6.1, -9.32],   // CargoCrate_Mid_DN
    [-6.18, 4.01, 12.6, -4.82, 6.1, 15.57],   // BachDang_Crates
    // Chân bê tông còn sót của các lá cờ đã bỏ (wallFlags.ts): trơ giữa đường, đạn xuyên qua
    [-14.25, 4, -62.25, -13.75, 4.31, -61.75],   // Flag_0
    [13.75, 4, -62.25, 14.25, 4.31, -61.75],   // Flag_1
    [-58.25, 4, -12.25, -57.75, 4.31, -11.75],   // Flag_3
  ],
};

/** Vật đứng sát đồ bị bỏ mà phải giữ nguyên: hộp va chạm nằm trọn trong khung này không bị bỏ theo. */
const MAP_KEEPS: Record<string, readonly (readonly [number, number, number, number, number, number])[]> = {
  da_nang: [   // bồn gạch gốc dừa
    [21.24, 3.9, 51.24, 22.76, 4.55, 52.76],   // xe máy 18 đỗ chạm vào
    [15.24, 3.9, -10.76, 16.76, 4.55, -9.24],   // xe ba gác đường giữa đỗ chạm vào
  ],
};
/** Vật liệu bồn cây, lan can đá, bậc thềm: không đồ thừa nào làm bằng nó, nên không bao giờ bỏ (từng làm hở một viên gạch ở gốc dừa). */
const NOT_STONE = /^(?!sandstone$|cham_brick$)/;

/** Hộp va chạm dựng từ khối 0,25 m nên phình ra quanh hình chừng này (m). */
const PAD = { side: 0.3, top: 0.35 };
/** Hình trong file nén lệch tối đa vài mm: nới khung chừng này. */
const SLACK = 0.03;

/** Khung bỏ hình, đã nới. */
export const cutZones = (mapId: string) => (MAP_CUTS[mapId] ?? []).map(([x0, y0, z0, x1, y1, z1]) => ({ zone: [x0 - SLACK, y0 - SLACK, z0 - SLACK, x1 + SLACK, y1 + SLACK, z1 + SLACK] as const, mats: NOT_STONE }));

/** Bỏ hộp va chạm của các đồ thừa. Hộp gộp chung với lớp nền bên dưới thì cắt còn phần nền. */
export function cutBoxes(mapId: string, boxes: AABB[]): AABB[] {
  const list = MAP_CUTS[mapId];
  if (!list) return boxes;
  const s = PAD.side, keeps = MAP_KEEPS[mapId] ?? [];
  return boxes.flatMap((b) => {
    if (keeps.some(([x0, y0, z0, x1, y1, z1]) => b.minX >= x0 && b.maxX <= x1 && b.minY >= y0 && b.maxY <= y1 && b.minZ >= z0 && b.maxZ <= z1)) return [b];
    const z = list.find(([x0, y0, z0, x1, y1, z1]) => b.maxX > x0 && b.minX < x1 && b.maxZ > z0 && b.minZ < z1 && b.maxY > y0 + SLACK && b.minY < y1
      && b.minX >= x0 - s && b.maxX <= x1 + s && b.minZ >= z0 - s && b.maxZ <= z1 + s && b.maxY <= y1 + PAD.top);
    if (!z) return [b];
    const floor = Math.floor(z[1] * 4 + 0.1) / 4;
    return b.minY < floor ? [{ ...b, maxY: floor, kind: 'wall' as const }] : [];
  });
}
