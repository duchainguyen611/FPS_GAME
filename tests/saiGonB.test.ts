import { describe, expect, it } from 'vitest';
import { buildMapData } from '../src/world/mapData';
import { lineOfSight, PENETRABLE, traceBullet, type AABB } from '../src/world/collision';

/**
 * Khu B Sài Gòn (Chợ), bản 2026-12-12 lần 2 theo yêu cầu người dùng (tools/map-gen/cho_b.py): trong chợ chỉ còn
 * 4 sạp chữ L ở 4 góc một hình vuông 20 × 20 m (tâm x 48, z 22) + 1 sạp tròn ở tâm; bỏ cột bê tông, tủ đông, bao gạo,
 * quầy tính tiền. Tháp đồng hồ bắn lên được từ 2 hướng và có cửa sổ ném lựu vào.
 */
const map = buildMapData('sai_gon');
/** Lòng chợ (m): mép tây x 32, đông x 64; hai dãy quán bắc, nam kéo vào tới z 8 và z 36 (maps/houseRows.ts, 2027-01-02). */
const HALL = { minX: 32, maxX: 64, minZ: 8, maxZ: 36 };
/** Hình vuông 4 sạp chữ L: tâm, nửa cạnh. */
const SQ = { x: 48, z: 22, h: 10 };
const EYE = 1.6;
const inHall = (b: AABB, pad = 1.2) => b.minX >= HALL.minX + pad && b.maxX <= HALL.maxX - pad && b.minZ >= HALL.minZ + pad && b.maxZ <= HALL.maxZ - pad;
const solids = map.boxes.filter((b) => !b.noShot);
/** Kệ hàng che tầm nhìn (gỗ, đạn xuyên được, cao tới ngang đầu). */
const racks = solids.filter((b) => inHall(b) && PENETRABLE[b.kind] && b.minY < 1.2 && b.maxY >= 2);   // kệ sạp tròn đứng trên quầy (đáy ~1 m)
const at = (b: AABB) => ({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 });

describe('Sài Gòn · khu B (Chợ)', () => {
  it('trong chợ không còn vật đạn không xuyên đủ to để nấp (bỏ cột, tủ đông, bao gạo)', () => {
    const hard = solids.filter((b) => inHall(b) && b.minY < 0.5 && b.maxY >= 0.6 && !PENETRABLE[b.kind]
      && b.maxX - b.minX >= 0.6 && b.maxZ - b.minZ >= 0.6);
    expect(hard).toEqual([]);
  });

  it('chỉ có sạp ở 4 góc hình vuông và một sạp ở tâm', () => {
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => racks.filter((b) => {
      const p = at(b);
      return Math.sign(p.x - SQ.x) === sx && Math.sign(p.z - SQ.z) === sz && Math.hypot(p.x - SQ.x, p.z - SQ.z) > 5;
    }).length);
    // mỗi góc một sạp chữ L = 2 dãy kệ
    expect(corners).toEqual([2, 2, 2, 2]);
    // sạp tròn: kệ tròn giữa tách thành nhiều hộp sát hình, đều trong bán kính ~1 m quanh tâm
    const dc = (b: AABB) => Math.hypot(at(b).x - SQ.x, at(b).z - SQ.z);
    expect(racks.filter((b) => dc(b) < 1.2).length).toBeGreaterThanOrEqual(1);
    // ngoài 4 góc và tâm không còn sạp nào
    expect(racks.filter((b) => dc(b) >= 1.2 && dc(b) <= 5)).toEqual([]);
    expect(racks.filter((b) => dc(b) > 5).length).toBe(8);
  });

  it('sạp trong chợ bắn xuyên được bằng súng trường', () => {
    // Bắn ngang qua một kệ hàng ở tầm ngực: đạn đi tiếp, không dừng ở kệ
    const k = racks[0];
    const thinX = k.maxX - k.minX < k.maxZ - k.minZ;
    const y = 1.5, cx = (k.minX + k.maxX) / 2, cz = (k.minZ + k.maxZ) / 2;
    const o = thinX ? { x: k.minX - 1.5, y, z: cz } : { x: cx, y, z: k.minZ - 1.5 };
    const d = thinX ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 };
    const tr = traceBullet(solids, o, d, 3, 2);
    expect(tr.layers.some((l) => l.box === k)).toBe(true);
  });

  it('giữa mỗi cạnh có lối vào; sạp tròn ở tâm chắn đường ngắm thẳng giữa hai lối đối diện', () => {
    const eye = (x: number, z: number) => ({ x, y: EYE, z });
    const d = SQ.h + 2;
    // đi thẳng từ ngoài vào tâm qua lối giữa cạnh: không vướng (dừng trước sạp tròn)
    for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      expect(lineOfSight(solids, eye(SQ.x + dx * d, SQ.z + dz * d), eye(SQ.x + dx * 3, SQ.z + dz * 3))).toBe(true);
    }
    // bắc ↔ nam, tây ↔ đông qua tâm: sạp tròn chắn
    expect(lineOfSight(solids, eye(SQ.x, SQ.z - d), eye(SQ.x, SQ.z + d))).toBe(false);
    expect(lineOfSight(solids, eye(SQ.x - d, SQ.z), eye(SQ.x + d, SQ.z))).toBe(false);
  });

  it('chỗ cắm bom ở tâm có vật che nửa người (quầy sạp tròn cao 0,8–1,2 m)', () => {
    const site = map.bombsites.B;
    const half = solids.filter((b) => b.minY < 0.2 && b.maxY >= 0.8 && b.maxY <= 1.2 && Math.hypot(at(b).x - SQ.x, at(b).z - SQ.z) < 3);
    expect(half.length).toBeGreaterThanOrEqual(1);
    expect(SQ.x).toBeGreaterThan(site.minX); expect(SQ.x).toBeLessThan(site.maxX);
    expect(SQ.z).toBeGreaterThan(site.minZ); expect(SQ.z).toBeLessThan(site.maxZ);
  });

  describe('tháp đồng hồ', () => {
    // Phòng chân tháp trên bục 1,8 m: x 75,6..80, z 35,6..40
    const FLOOR = 1.8;
    const head = (x: number, z: number) => ({ x, y: FLOOR + EYE, z });
    it('bắn lên được người trong phòng từ 2 hướng: lề đông (bắc) qua cửa sổ, và từ chân bậc (tây) qua cửa', () => {
      expect(lineOfSight(solids, { x: 77, y: EYE, z: 18 }, head(77.8, 36.6))).toBe(true);
      expect(lineOfSight(solids, { x: 66, y: EYE, z: 37.8 }, head(76.6, 37.8))).toBe(true);
    });
    it('có cửa sổ ném lựu vào phòng từ lề đông', () => {
      // đường ném vồng qua cửa sổ (bậu 1,1 m, đỉnh 2,3 m trên sàn phòng) rơi vào giữa phòng
      expect(lineOfSight(solids, { x: 77.8, y: 4.0, z: 28 }, { x: 77.8, y: FLOOR + 1.0, z: 38.4 })).toBe(true);
      // tường bắc ngoài cửa sổ thì chặn
      expect(lineOfSight(solids, { x: 76.2, y: 4.0, z: 28 }, { x: 76.2, y: FLOOR + 1.0, z: 38.4 })).toBe(false);
    });
  });
});
