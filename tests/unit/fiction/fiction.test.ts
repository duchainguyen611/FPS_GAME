import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { glbTris } from '../../../scripts/lib/glbTris.mjs';
import { buildMapData } from '../../../src/world/mapData';
import type { Zone } from '../../../src/world/fiction/glbEdit';
import { copyGlb } from '../../../src/world/fiction/glbEdit';
import { NORTH_COPIES, NORTH_RAIL, northRailBoxes } from '../../../src/world/fiction/northBeach';
import { BEACH_PALMS, beachPalmBoxes, OLD_SPOTS, PALM_Y, streetPalmBoxes, STREET_PALMS, trunkAt } from '../../../src/world/fiction/palmSpots';
import { OLD_PALMS, trunkGeometry } from '../../../src/world/fiction/streetPalms';
import { buildCoast } from '../../../src/world/outside/coast';
import { surfaceKindOf } from '../../../src/game/surfaceGrid';
import { lineOfSight, moveCharacter, traceBullet } from '../../../src/world/collision';
import { GRAVITY, JUMP_V } from '../../../src/game/character';
import { LAKE_TOWER, THU_DO_REMOVE, bridgeGeometry, gatePanelsGeometry, lakeTowerGeometry } from '../../../src/world/fiction/thuDo';
import { BRICK_TOWER, PHO_BIEN_REMOVE, brickTowerGeometry, carpFountainGeometry, stoneworkGeometry, unicornGeometry } from '../../../src/world/fiction/phoBien';

const cache = new Map<string, ReturnType<typeof buildMapData>['boxes']>();
const solids = (id: 'ha_noi' | 'da_nang') => { let c = cache.get(id); if (!c) cache.set(id, (c = buildMapData(id).boxes.filter((b) => b.kind !== 'boundary'))); return c; };
const box3 = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!; };

/** Tỉ lệ hộp va chạm nằm trọn trong khung mà tia ngang xuyên tâm hộp (dọc x hoặc dọc z) gặp hình mới: hộp không gặp gì là tường tàng hình. */
function covered(map: 'ha_noi' | 'da_nang', zone: Zone, geo: THREE.BufferGeometry): { boxes: number; rate: number } {
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
  const inside = solids(map).filter((b) => b.minX >= zone[0] && b.minY >= zone[1] && b.minZ >= zone[2] && b.maxX <= zone[3] && b.maxY <= zone[4] && b.maxZ <= zone[5]);
  const hit = inside.filter((b) => {
    const c = new THREE.Vector3((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);
    return [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)].some((d) => { ray.set(c.clone().addScaledVector(d, -4), d); ray.far = 8; return ray.intersectObject(mesh).length > 0; });
  });
  return { boxes: inside.length, rate: hit.length / Math.max(1, inside.length) };
}

describe('Ngõ Nhỏ: hình hư cấu cùng cỡ vật cũ', () => {
  it('tháp giữa hồ đứng đúng chỗ, lấp khung thân tháp cũ và không tràn ra hồ', () => {
    const b = box3(lakeTowerGeometry()), t = LAKE_TOWER;
    expect(b.min.y).toBeCloseTo(t.base, 2); expect(b.max.y).toBeGreaterThan(7.3); expect(b.max.y).toBeLessThan(8.6);
    expect(b.min.x).toBeLessThanOrEqual(t.x - 1.3); expect(b.max.x).toBeLessThan(t.x + 2.4); expect(b.min.x).toBeGreaterThan(t.x - 2.4);
    const [z] = THU_DO_REMOVE;
    expect(covered('ha_noi', [z.zone[0], 0, z.zone[2], z.zone[3], 9, z.zone[5]], lakeTowerGeometry()).rate).toBe(1);
  });

  it('lan can cầu và tranh cổng không chìa vào lối đi', () => {
    const p = bridgeGeometry().getAttribute('position');
    for (let i = 0; i < p.count; i++) expect(Math.min(Math.abs(p.getZ(i) + 3.9), Math.abs(p.getZ(i) + 0.1))).toBeLessThan(0.2);
    const q = box3(gatePanelsGeometry());
    expect(q.min.z).toBeGreaterThan(27.6); expect(q.max.z).toBeLessThan(28.4);
  });
});

describe('Phố Biển: hình hư cấu cùng cỡ vật cũ', () => {
  it('kỳ lân, đài cá chép và tượng đá lấp gần hết hộp va chạm cũ', () => {
    const lan = covered('da_nang', [-0.76, 4, -8.5, 0.76, 9, 10.55], unicornGeometry()), ca = covered('da_nang', [-1.8, 5.9, -17.3, 1.8, 12.1, -14.9], carpFountainGeometry());
    expect(lan.boxes).toBeGreaterThan(40); expect(lan.rate).toBeGreaterThan(0.8);   // phần hở là gai lưng cũ cao 25 cm trên đuôi; đạn so với hình thật nên vẫn bay qua
    expect(ca.boxes).toBeGreaterThan(5); expect(ca.rate).toBeGreaterThan(0.9);
    const da = [[46.4, 6.1, -22.9, 47.6, 7.5, -21.5], [42.7, 4.95, -15.3, 43.7, 6.3, -13.3]] as const;
    for (const z of da) expect(covered('da_nang', z, stoneworkGeometry()).rate).toBeGreaterThan(0.9);
  });

  it('kỳ lân chừa lối chui dưới vòm và không chạm đất ngoài bốn chân', () => {
    const p = unicornGeometry().getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > -4.6 && p.getZ(i) < 1) expect(p.getY(i)).toBeGreaterThan(5.6);
  });

  it('mái tháp gạch ôm quanh thân, chóp không cao hơn 27 m', () => {
    const b = box3(brickTowerGeometry()), t = BRICK_TOWER;
    expect((b.min.x + b.max.x) / 2).toBeCloseTo(t.x, 1); expect((b.min.z + b.max.z) / 2).toBeCloseTo(t.z, 1);
    expect(b.max.y).toBeLessThan(27); expect(b.min.y).toBeGreaterThan(8);
  });

  it('khung bỏ hình cũ không chạm mặt đất (nền phố cao 4 m bị giữ lại)', () => {
    // Mặt đất phủ rộng hơn khung nên không nằm trọn trong khung nào; khung sát đất phải lọc theo vật liệu
    for (const d of PHO_BIEN_REMOVE) if (d.zone[1] <= 4) expect(d.mats).toBeDefined();
  });

  it('chép hình: chỉ lấy tam giác nằm trọn trong khung, cắt đúng hai đầu, quay 180° hoặc dời theo z', () => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-10, 0, 1, 10, 0, 1, 0, 1, 1, 30, 0, 1, 31, 0, 1, 30, 1, 1], 3));
    const mat = new THREE.MeshStandardMaterial(); mat.name = 'sandstone';
    const root = new THREE.Group(); root.add(new THREE.Mesh(geo, mat));
    const [turned] = copyGlb(root, { from: [-11, -1, 0, 11, 2, 2], mat: /^sandstone$/, mirror: 2, x0: -4, x1: 4 }), b = box3(turned.geometry);
    expect([b.min.x, b.max.x, b.min.z, b.max.z]).toEqual([-4, 4, 1, 1]); expect(turned.material).toBe(mat);
    const [moved] = copyGlb(root, { from: [-11, -1, 0, 11, 2, 2], mat: /^sandstone$/, dz: -2 }), c = box3(moved.geometry);
    expect([c.min.x, c.max.x, c.min.z]).toEqual([-10, 10, -1]); expect(moved.geometry.getAttribute('position').count).toBe(3);
    expect(geo.getAttribute('position').count).toBe(6);   // hình gốc giữ nguyên
  });
});

// Người dùng 2026-12-30: bỏ tòa tháp cuối phố để ngắm bãi biển, "thêm lan can vào giống bên khủng bố".
describe('Phố Biển: đầu phố bắc nhìn ra biển', () => {
  const G = 4, eye = (x: number, y: number, z: number) => ({ x, y: G + y, z });

  it('khung bỏ hình lấy hết tòa tháp và mặt tường cũ, không sót mảnh lơ lửng', () => {
    const left = glbTris('public/assets/map/map_da_nang.glb').filter((t) => {
      const c = [0, 1, 2].map((k) => (t.p[k] + t.p[k + 3] + t.p[k + 6]) / 3);
      // trong lòng khoảng trống mới: giữa hai nhà, từ lan can trở ra, cao hơn mặt phố; ngoài mép −68,4 đã có removeGlbOutside lo
      if (Math.abs(c[0]) > 15.1 || c[1] < 4.02 || c[2] > -64.8 || c[2] < -68.4) return false;
      return !PHO_BIEN_REMOVE.some(({ zone: z, mats }) => (!mats || mats.test(t.mat)) && [0, 3, 6].every((k) => t.p[k] >= z[0] && t.p[k + 1] >= z[1] && t.p[k + 2] >= z[2] && t.p[k] <= z[3] && t.p[k + 1] <= z[4] && t.p[k + 2] <= z[5]));
    });
    // chỉ còn tàu lá của hai cây cọ trong phố (x ±10)
    expect(left.filter((t) => !(/^vc_ds/.test(t.mat) && Math.abs(Math.abs(t.p[0]) - 10) < 3.5 && t.p[1] < 13)).map((t) => `${t.mat} ${t.p.map((v) => v.toFixed(1)).join(' ')}`)).toEqual([]);
  }, 60_000);

  it('không còn tường tàng hình của tháp: nhìn, bắn từ chỗ xuất phát phe Thủ ra biển đều thông', () => {
    const boxes = buildMapData('da_nang').boxes;
    for (const x of [-15, -8, -3, 0, 5, 9, 15]) for (const y of [1.1, 1.6, 6, 12]) {
      expect(lineOfSight(boxes, eye(x, y, -62.5), eye(x, y, -95)), `x ${x} cao ${y}`).toBe(true);
      expect(traceBullet(boxes, eye(x, y, -62.5), { x: 0, y: 0, z: -1 }, 40, 0).layers.length, `x ${x} cao ${y}`).toBe(0);
    }
    expect(lineOfSight(boxes, eye(0, 0.93, -62.5), eye(0, 0.93, -95))).toBe(false);   // tay vịn vẫn chắn
  });

  it('người chạy nhảy không vượt lan can, kể cả nhảy từ bồn cây cạnh đó', () => {
    const boxes = buildMapData('da_nang').boxes, dt = 1 / 120;
    for (const [x, y, z] of [[0, 4, -62], [-14.5, 4, -64], [14.5, 4, -64.4], [10, 4.55, -64.9], [-10, 4.55, -64.9]] as const) {
      const pos = { x, y, z }, vel = { x: 0, y: 0, z: 0 }; let ground = true;
      for (let t = 0; t < 4; t += dt) {
        vel.z = -5; if (ground && t > 0.2) vel.y = JUMP_V;
        vel.y -= GRAVITY * dt; ground = moveCharacter(boxes, pos, vel, dt, 0.35, 1.8, ground && vel.y <= 0);
      }
      expect(pos.z, `từ ${x}, ${z}`).toBeGreaterThan(NORTH_RAIL.face - 0.45);
    }
  });

  it('hộp lan can cao bằng hộp kè nam và nền sau lan can có chỗ cho lựu rơi', () => {
    const all = northRailBoxes(), person = all.filter((b) => b.kind === 'wood' && !b.shotOnly);
    expect(Math.max(...person.map((b) => b.maxY))).toBe(5.25);
    expect(Math.max(...all.filter((b) => b.kind === 'wood' && !b.noShot).map((b) => b.maxY))).toBe(5);
    expect(all.some((b) => b.kind === 'wall' && b.maxY > 3.9 && b.minZ <= -73)).toBe(true);
    expect(NORTH_COPIES.length).toBeGreaterThan(3);
  });
});

// Người dùng 2026-12-30: "sửa các cây dừa trong map sao cho giống ngoài map".
describe('Phố Biển: dừa trong phố', () => {
  it('vẫn 16 cây ở chỗ cũ: chỉ cây có thân nằm trong mặt tường nhích ra dưới 1 m, thân cũ bị bỏ hết', () => {
    const old = glbTris('public/assets/map/map_da_nang.glb').filter((t) => t.mat === 'palm_trunk');
    expect(STREET_PALMS).toHaveLength(OLD_SPOTS.length);
    let moved = 0;
    STREET_PALMS.forEach((p, i) => {
      const o = OLD_SPOTS[i], d = Math.hypot(p.x - o.x, p.z - o.z); expect(d, `cây ${i}`).toBeLessThan(1); if (d > 0) moved++;
      const foot = old.flatMap((t) => [0, 3, 6].map((k) => t.p.slice(k, k + 3))).filter((v) => v[1] < 4.12 && Math.hypot(v[0] - o.x, v[2] - o.z) < 1.5);
      expect(Math.hypot(foot.reduce((q, v) => q + v[0], 0) / foot.length - o.x, foot.reduce((q, v) => q + v[2], 0) / foot.length - o.z), `gốc cũ ${i}`).toBeLessThan(0.12);
      const b = box3(trunkGeometry(p, i)); expect(b.min.y).toBeLessThan(p.soil); expect(b.max.y).toBeCloseTo(PALM_Y + p.h, 5);
      expect(PALM_Y + p.h - p.soil, `cao ${i}`).toBeGreaterThan(5);   // tán ở trên đầu người
    });
    expect(moved).toBe(1);
    expect(OLD_PALMS.some((d) => d.mats!.test('palm_trunk') && d.zone[0] <= -80 && d.zone[3] >= 80)).toBe(true);
  }, 60_000);

  it('thân dừa chắn đạn suốt từ mặt bồn tới ngọn, hộp không phình ra ngoài thân quá 40 cm', () => {
    const boxes = streetPalmBoxes(), map = solids('da_nang');
    for (const b of boxes) expect(Math.max(b.maxX - b.minX, b.maxZ - b.minZ)).toBeLessThan(1.25);
    for (const [i, p] of STREET_PALMS.entries()) for (let y = p.soil + 0.1; y < PALM_Y + p.h; y += 0.4) {
      const [x, z] = trunkAt(p, (y - PALM_Y) / p.h);
      expect(map.some((b) => !b.noShot && x > b.minX && x < b.maxX && y >= b.minY && y <= b.maxY && z > b.minZ && z < b.maxZ), `cây ${i} cao ${y.toFixed(1)}`).toBe(true);
    }
  });

  it('hộp thân dừa cũ đứng thẳng không còn: bắn sát cạnh thân, ở chỗ thân cũ đứng mà thân mới đã ngả đi, thì đạn bay qua', () => {
    const map = solids('da_nang'), bad: string[] = [];
    STREET_PALMS.forEach((p, i) => { const y = 7, [x, z, r] = trunkAt(p, (y - PALM_Y) / p.h), gone = map.filter((b) => b.minY >= 4.45 && b.maxY <= 7.6 && b.minY < y && b.maxY > y && Math.abs((b.minX + b.maxX) / 2 - p.x) < 0.4 && Math.abs((b.minZ + b.maxZ) / 2 - p.z) < 0.4 && b.maxX - b.minX < 0.8); for (const b of gone) if (b.maxX < x - r - 0.3 || b.minX > x + r + 0.3 || b.maxZ < z - r - 0.3 || b.minZ > z + r + 0.3) bad.push(`cây ${i}`); });
    expect(bad).toEqual([]);
  });

  it('dừa ngoài bãi: thân chắn đạn và nhận vết như dừa trong phố, không cản người', () => {
    const boxes = beachPalmBoxes(), stem = buildCoast().find((o) => o.name === 'ngoai-dua-than') as THREE.Mesh;
    expect(boxes.every((b) => b.shotOnly)).toBe(true); expect(stem.userData.noBulletHoles).toBe(false); expect(surfaceKindOf(stem, [stem.material].flat()[0])).toBe('bark');
    stem.updateMatrixWorld(true); const ray = new THREE.Raycaster(), side = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), m = new THREE.Mesh(stem.geometry, side);
    for (const [seed, x, y, z] of BEACH_PALMS) {   // bắn ngang ngực vào từng cây: gặp cả hộp lẫn hình, cách nhau dưới 20 cm
      const south = z > 0, o = new THREE.Vector3(x, y + 1.6, z + (south ? -6 : 6)), d = new THREE.Vector3(0, 0, south ? 1 : -1); ray.set(o, d); ray.far = 9;
      const seen = ray.intersectObject(m)[0], hit = traceBullet(boxes, o, d, 9, 0); expect(seen, `cây ${seed}`).toBeTruthy(); expect(Math.abs((hit.stopHit?.t ?? 99) - seen.distance), `cây ${seed}`).toBeLessThan(0.2);
    }
  });
});
