import type { AABB } from '../collision';

/**
 * Vật che thêm ở Phố Biển (người dùng 2027-01-02, sau khi dọn đồ thừa: "làm đi nhưng thay gạch là cái gì đó khác đi cho đỡ xấu và
 * nhàm chán"). Cao khoảng 1,5 m, đặc nên chặn đạn hoàn toàn: ngồi sau thì kín cả đầu (đầu người ngồi cao 1,48 m), đứng thì bắn qua được. Hình: fiction/seaCoverArt.ts,
 * hộp va chạm ở đây ôm theo hình. Chỉ hai món, đúng chỗ hay đấu súng: bản đầu có thêm hai món ở phố sau lưng phe phòng thủ nhưng 136 vòng bot không
 * dùng tới, và người dùng dặn "không cần che nhiều quá". Đổi chỗ thì chạy lại `npm run gen:lineups -- da_nang`.
 */
export type SeaLook = 'boat' | 'shell';
export interface SeaCover {
  /** boat: thuyền gỗ cũ đổ đất trồng hoa; shell: vỏ sò đá trên bãi san hô. */
  look: SeaLook;
  x: number; z: number;
  /** Vì sao đặt ở đây. */
  why: string;
}
/** Mặt đường Phố Biển. */
export const SEA_FLOOR = 4;
export const SEA_COVER: readonly SeaCover[] = [
  { look: 'boat', x: 12.2, z: -10, why: 'Cầu giữa sang khu A: chỗ nấp đầu tiên, trước đây là xe ba gác' },
  { look: 'shell', x: 22.5, z: -20.5, why: 'Cầu giữa sang khu A: chặng nghỉ trước Hẻm A' },
];

/** Hộp va chạm từng loại, khung riêng: [x0, y0, z0, x1, y1, z1], chân ở mặt đường. */
const HULLS: Record<SeaLook, readonly (readonly [number, number, number, number, number, number])[]> = {
  boat: [[-0.95, 0, -0.62, 0.95, 1.52, 0.62], [0.95, 0, -0.46, 1.35, 1.52, 0.46], [1.35, 0, -0.24, 1.7, 1.66, 0.24], [-1.35, 0, -0.48, -0.95, 1.5, 0.48], [-1.65, 0, -0.3, -1.35, 1.5, 0.3]],
  shell: [[-1.35, 0, -0.55, 1.35, 0.55, 0.55], [-1.35, 0.55, -0.28, 1.35, 1.1, 0.28], [-0.95, 1.1, -0.26, 0.95, 1.58, 0.26]],
};

/** Hộp va chạm của mọi vật che, toạ độ thế giới. */
export const seaCoverBoxes = (): AABB[] => SEA_COVER.flatMap((c) => HULLS[c.look].map(([x0, y0, z0, x1, y1, z1]): AABB => (
  { minX: c.x + x0, minY: SEA_FLOOR + y0, minZ: c.z + z0, maxX: c.x + x1, maxY: SEA_FLOOR + y1, maxZ: c.z + z1, kind: 'wall' })));
