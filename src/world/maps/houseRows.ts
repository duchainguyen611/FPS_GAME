import type { AABB } from '../collision';

/**
 * Dãy nhà phố kéo vào sân để khu đặt lõi bớt rộng: chép phần hình và hộp va chạm của dãy nhà có sẵn trong file .glb (file gốc giữ
 * nguyên) sang chỗ mới, rồi bỏ phần hình bị chúng che kín. Hình (fiction/glbEdit.ts addHouseRows), hộp va chạm, ô lưới và chậu cây trên
 * ban công cùng đọc danh sách này nên luôn khớp nhau. Sửa xong thì chạy lại `node scripts/map-holes.mjs --map=<map> --write` và
 * `npm run gen:lineups -- <map>`.
 */
export interface HouseRow {
  /** Khu được thu hẹp; mỗi khu một nhóm lưới riêng. */
  site: 'A' | 'B';
  /** Chân dãy nhà gốc [minX, minZ, maxX, maxZ], bội số của ô nhà 4 m. */
  from: readonly [number, number, number, number];
  /** Các mặt tiền của dãy gốc (b: bắc, n: nam, t: tây, d: đông): ban công, mái hiên, sạp trước cửa được chép theo. */
  faces: string;
  dx: number;
  dz: number;
  /** Bỏ vỉa hè trước nhà (chỗ mới là mặt nước). */
  noPave?: boolean;
  why: string;
}
/** Ban công, mái hiên, sạp nhô ra khỏi mặt tiền tối đa chừng này (m). */
const REACH = 1.9, TOP = 40;
/** Tường trong file lệch ô nhà tới 1 mm vì làm tròn số: nới khung chép chừng này, không thì mất cả mảng tường. */
const SLACK = 0.02;

export const HOUSE_ROWS: Record<string, readonly HouseRow[]> = {
  // Người dùng 2027-01-02: "site A, B bớt rộng đi vì tôi thấy hơi rộng quá"
  sai_gon: [
    { site: 'A', from: [-84, 4, -80, 32], faces: 'd', dx: 4, dz: 0, why: 'Khu A: dãy nhà phía tây lấn vào 4 m' },
    { site: 'A', from: [-76, 48, -64, 52], faces: 'b', dx: 0, dz: -16, why: 'Khu A: dãy nhà phía nam lên sát ô đặt lõi, bỏ nửa sân trống phía nam' },
    { site: 'A', from: [56, 40, 60, 44], faces: 'bd', dx: -120, dz: -8, noPave: true, why: 'Khu A: nhà góc của dãy phía nam, một mặt ra sân, một mặt ra sông' },
    { site: 'A', from: [-84, 36, -80, 48], faces: 'd', dx: 20, dz: 0, why: 'Khu A: mặt tiền trông ra sông của dãy phía nam' },
    { site: 'B', from: [40, 0, 64, 4], faces: 'nd', dx: 0, dz: 4, why: 'Khu B: dãy quán phía bắc lấn vào 4 m' },
    { site: 'B', from: [72, 0, 76, 4], faces: 'tn', dx: -36, dz: 4, why: 'Khu B: nhà góc tây của dãy phía bắc, lấy căn khác để hai biển quán giống nhau không đứng cạnh nhau' },
    { site: 'B', from: [32, 40, 60, 44], faces: 'bd', dx: 0, dz: -4, why: 'Khu B: dãy quán phía nam lấn vào 4 m' },
    { site: 'B', from: [72, -8, 80, 4], faces: 'tn', dx: 0, dz: 12, why: 'Khu B: khối nhà ở góc bắc sân tháp đồng hồ; cửa sổ tháp vẫn nhìn được miệng Hẻm cá' },
  ],
};
/** Khối đặc sau khi lấn [minX, minZ, maxX, maxZ]: trong này không còn đi được, hình và hộp cũ bị bỏ. */
export const HOUSE_FILLS: Record<string, readonly { site: 'A' | 'B'; rect: readonly [number, number, number, number] }[]> = {
  sai_gon: [
    { site: 'A', rect: [-80, 4, -76, 32] }, { site: 'A', rect: [-80, 32, -60, 48] },
    { site: 'B', rect: [36, 4, 64, 8] }, { site: 'B', rect: [32, 36, 60, 40] }, { site: 'B', rect: [72, 4, 80, 16] },
  ],
};

/**
 * Nhà cũ đứng sau dãy mới, không chỗ đứng nào còn nhìn thấy: bỏ luôn hình [minX, minZ, maxX, maxZ] (người dùng 2027-01-02: "phần nào không
 * dùng nữa thì xóa nó đi"). Mặt tường ở hai đầu dãy vẫn trông ra hẻm nên được giữ. Dò: scripts/house-rows-hidden.mjs
 */
export const HOUSE_GONE: Record<string, readonly (readonly [number, number, number, number])[]> = {
  sai_gon: [[-84, 4, -80, 52], [-80, 48, -60, 52], [36, 0, 64, 4], [32, 40, 60, 44], [72, 0, 80, 4], [80, 4, 84, 16]],
};

/** Khung lấy hình và hộp của dãy gốc, kể cả phần nhô ra ở các mặt tiền. */
export const rowZone = ({ from: [x0, z0, x1, z1], faces }: HouseRow): [number, number, number, number, number, number] => {
  const out = (f: string) => (faces.includes(f) ? REACH : SLACK);
  return [x0 - out('t'), -0.5, z0 - out('b'), x1 + out('d'), TOP, z1 + out('n')];
};

/** Hộp va chạm của map sau khi kéo dãy nhà: chép phần nằm trong khung gốc, lấp đặc khối nhà mới, bỏ hộp cũ bị vùi bên trong. */
export function addRowBoxes(mapId: string, boxes: AABB[]): AABB[] {
  const rows = HOUSE_ROWS[mapId], fills = HOUSE_FILLS[mapId];
  if (!rows) return boxes;
  const copies = rows.flatMap((r) => {
    const z = rowZone(r), [fx0, fz0, fx1, fz1] = [z[0] + SLACK, z[2] + SLACK, z[3] - SLACK, z[5] - SLACK];
    return boxes.flatMap((b): AABB[] => {
      const c = { ...b, minX: Math.max(b.minX, fx0), maxX: Math.min(b.maxX, fx1), minZ: Math.max(b.minZ, fz0), maxZ: Math.min(b.maxZ, fz1) };
      // Hộp nhỏ nằm vắt qua mép khung là của nhà bên cạnh; chỉ thân nhà và phần tường chắn đạn của nó mới bị cắt
      const whole = c.minX === b.minX && c.maxX === b.maxX && c.minZ === b.minZ && c.maxZ === b.maxZ;
      if (c.maxX - c.minX < 1e-3 || c.maxZ - c.minZ < 1e-3 || (!whole && !b.shotOnly && b.maxY < 8)) return [];
      return [{ ...c, minX: c.minX + r.dx, maxX: c.maxX + r.dx, minZ: c.minZ + r.dz, maxZ: c.maxZ + r.dz }];
    });
  });
  const buried = (b: AABB) => fills.some(({ rect: [x0, z0, x1, z1] }) => b.minX >= x0 && b.maxX <= x1 && b.minZ >= z0 && b.maxZ <= z1);
  const solid = fills.map(({ rect: [minX, minZ, maxX, maxZ] }): AABB => ({ minX, minZ, maxX, maxZ, minY: 0, maxY: 15, kind: 'wall', noShot: true }));   // đạn dùng tường chép theo, kẻo hốc ban công thành tường vô hình
  return [...boxes.filter((b) => !buried(b)), ...copies, ...solid];
}

/** Điểm (x, z) nằm trong khối nhà mới. */
export const inFill = (mapId: string, x: number, z: number) => (HOUSE_FILLS[mapId] ?? []).some(({ rect: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 && z < z1);

/** Chậu cây gắn theo nhà [x, y, z, …]: chép theo dãy nhà, bỏ chậu bị vùi. */
export function addRowPots<P extends readonly [number, number, number, ...unknown[]]>(mapId: string, pots: readonly P[]): readonly P[] {
  const rows = HOUSE_ROWS[mapId];
  if (!rows) return pots;
  const copies = rows.flatMap((r) => {
    const z = rowZone(r);
    return pots.filter((p) => p[0] > z[0] && p[0] < z[3] && p[2] > z[2] && p[2] < z[5]).map((p) => { const [x, y, pz, ...rest] = p; return [x + r.dx, y, pz + r.dz, ...rest] as unknown as P; });
  });
  const gone = (p: P) => HOUSE_GONE[mapId].some(([x0, z0, x1, z1]) => p[0] > x0 && p[0] < x1 && p[2] > z0 && p[2] < z1);
  return [...pots.filter((p) => !inFill(mapId, p[0], p[2]) && !gone(p)), ...copies];
}
