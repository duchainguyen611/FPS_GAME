import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { groundAt } from '../src/ai/teamBrain';
import { prepareMap } from '../src/world/mapAuto';
import { MAPS } from '../src/world/mapData';
import { inWater, moveCharacter } from '../src/world/collision';
import { RADIUS, STAND_H } from '../src/game/character';

/** Map Đà Nẵng dựng từ DaNang.glb (scripts/import-mesh-map.mjs): cả map nâng 4 m, mặt phố ở y = 4. */
const STREET = 4;

describe('bản đồ Đà Nẵng', () => {
  const { map, nav } = prepareMap('da_nang');

  it('có trong danh sách chọn map, dùng file đã chuyển', () => {
    // Mặc định bản nhẹ map_da_nang_v2.glb (scripts/optimize-danang.mjs); cờ localStorage 'diem-nong-danang-v2'='off' về bản gốc
    expect(MAPS.find((m) => m.id === 'da_nang')?.file).toBe('map_da_nang_v2.glb');
  });

  it('chỗ xuất phát của hai đội đứng trên mặt phố (y = 4), không chôn dưới đất', () => {
    for (const p of [...map.spawns.attack, ...map.spawns.defend]) {
      const hs = nav.heightsAt(p.x, p.z);
      expect(hs.some((y) => Math.abs(y - STREET) < 0.6), `(${p.x}, ${p.z}) ${hs}`).toBe(true);
    }
  });

  it('cả hai đội đi bộ tới được cả hai khu bom; phe Thủ tới khu sớm hơn phe Công', () => {
    for (const s of map.sites) {
      const c = map.siteCenters[s];
      const len = (side: 'attack' | 'defend') => {
        const p = map.spawns[side][0];
        const path = nav.findPath(p.x, p.z, c.x, c.z, STREET);
        expect(path, `${side} → ${s}`).not.toBeNull();
        return path!.reduce((acc, q, i) => acc + Math.hypot(q.x - (i ? path![i - 1].x : p.x), q.z - (i ? path![i - 1].z : p.z)), 0);
      };
      expect(len('defend'), `khu ${s}`).toBeLessThan(len('attack'));
    }
  });

  it('điểm ném lựu không ghi độ cao lấy theo mặt đất trên lưới đi lại, không phải y = 0 (dưới mặt phố 4 m)', () => {
    const p = map.spawns.attack[0];
    expect(groundAt({ nav }, { x: p.x, z: p.z }).y).toBeCloseTo(STREET, 0);
    expect(groundAt({ nav }, { x: p.x, z: p.z, y: 7 }).y).toBe(7);
  });

  it('walks straight out of the east end of Hẻm B into the square (motorbike no longer blocks it)', () => {
    // Người chơi báo kẹt ở đầu đông Hẻm B (cửa cuốn bên trái, xe ba gác xanh, dù đỏ phía trước)
    for (const z of [-26.6, -26.2]) {
      const pos = { x: -24, y: STREET + 0.01, z }, vel = { x: 0, y: 0, z: 0 };
      let ground = true;
      for (let t = 0; t < 240; t++) { vel.x = 5; vel.z = 0; vel.y -= 20 / 60; ground = moveCharacter(map.boxes, pos, vel, 1 / 60, RADIUS, STAND_H, ground); }
      expect(pos.x, `đi thẳng từ z = ${z}`).toBeGreaterThan(-12);
    }
  });

  /** Đi thẳng theo (vx, vz) trong t giây từ (x, z) trên mặt phố; trả về chỗ dừng. */
  const walk = (x: number, z: number, vx: number, vz: number, t: number) => {
    const pos = { x, y: STREET + 0.01, z }, vel = { x: 0, y: 0, z: 0 };
    let ground = true;
    for (let k = 0; k < t * 60; k++) { vel.x = vx; vel.z = vz; vel.y -= 20 / 60; ground = moveCharacter(map.boxes, pos, vel, 1 / 60, RADIUS, STAND_H, ground); }
    return pos;
  };

  it('walks into the two-storey house at Sân Chợ through the west door and out of the north door toward B', () => {
    // Nhà 2 tầng (GLB x 31,5–38, z 55,5–62): cửa tây z −10,4…−8,8; cửa bắc x −46,8…−45,2 (toạ độ game)
    const inside = walk(-51, -9.6, 5, 0, 1.5);
    expect(inside.x, 'vào cửa tây').toBeGreaterThan(-46);
    const out = walk(-46, -9.6, 0, -5, 1.5);
    expect(out.z, 'ra cửa bắc').toBeLessThan(-12.5 - RADIUS);   // ra hẳn ngoài mặt tường bắc
  });

  it('climbs the wooden stairs in the south-east corner of the house to the upper floor (3.45 m up)', () => {
    // Cầu thang x −43,85…−42,35 đi lên từ z −6,3 (sát tường nam) tới z −11,34; sàn tầng 2 ở y 7,45.
    // Từ trong nhà bước ngang (+x) vào chân thang rồi leo (−z).
    const pos = { x: -45.5, y: 4.01, z: -7 }, vel = { x: 0, y: 0, z: 0 };
    let ground = true;
    const go = (vx: number, vz: number, n: number) => { for (let k = 0; k < n; k++) { vel.x = vx; vel.z = vz; vel.y -= 20 / 60; ground = moveCharacter(map.boxes, pos, vel, 1 / 60, RADIUS, STAND_H, ground); } };
    go(4, 0, 40);
    expect(pos.y, 'đứng trên chân thang').toBeGreaterThan(4.2);
    go(0, -4, 120);
    expect(pos.y, 'lên tới sàn tầng 2').toBeGreaterThan(7.3);
    expect(pos.z).toBeLessThan(-11.3);
    // Ra ban công phía tây (x −50,1…−48,5, z −11,4…−7,2): đi −x trên tầng 2 qua cửa ban công z −11…−7,6
    go(-4, 0, 60);
    go(0, 4, 30);
    go(-4, 0, 60);
    expect(pos.y, 'vẫn ở tầng 2').toBeGreaterThan(7.3);
    expect(pos.x, 'ra tới ban công').toBeLessThan(-48.8);
  });

  it('climbs the sandstone stairs by the CẦU MÁI sign from the street beside it (y 4) to the top (y 8) and back down', () => {
    // Người chơi báo phe Công không tự lên được cầu thang này: Terrain/Stairs x 60…66, 17 bậc từ z 36 lên tới z 28;
    // chân thang sát tường nhà phía nam → bước vào từ hông, từ phố x < 60 (y 4)
    const pos = { x: 57.9, y: 4.01, z: 34.8 }, vel = { x: 0, y: 0, z: 0 };
    let ground = true;
    const go = (vx: number, vz: number, n: number) => { for (let k = 0; k < n; k++) { vel.x = vx; vel.z = vz; vel.y -= 20 / 60; ground = moveCharacter(map.boxes, pos, vel, 1 / 60, RADIUS, STAND_H, ground); } };
    go(4, 0, 60);
    expect(pos.x, `bước sang chân thang (dừng ở x ${pos.x.toFixed(2)}, y ${pos.y.toFixed(2)})`).toBeGreaterThan(61.5);
    go(0, -4, 150);
    expect(pos.y, `lên tới đầu cầu thang (dừng ở z ${pos.z.toFixed(2)})`).toBeGreaterThan(7.9);
    expect(pos.z).toBeLessThan(27.6);
    go(0, 4, 200);   // xuống tới tường nhà phía nam (z ≈ 35,6)
    go(0, -4, 12);   // lùi lại lối ra hông như lúc vào (sạp bánh mì chắn sát chân thang)
    go(-4, 0, 90);   // xuống hết đợt bậc hông (chữ L: chiếu nghỉ + 4 bậc từ x 60 về x 58,12)
    expect(pos.y, `xuống lại mặt phố (dừng ở x ${pos.x.toFixed(2)}, z ${pos.z.toFixed(2)})`).toBeLessThan(4.1);
    expect(pos.x).toBeLessThan(60);
  });

  it('walks a bot along its nav path up and down the stairs by site A and by the CẦU MÁI sign without getting stuck', () => {
    // Người dùng báo bot kẹt ở cầu thang khu A (2026-12-13): lưới đi lại cho đi tắt từ hông / cắt góc lên bậc mà va chạm
    // không cho. Đi theo đường lưới bằng đúng moveCharacter, kẹt 0,8 s thì tìm đường lại như bot (src/ai/bot.ts).
    // [x, y, z] đi → [x, y, z] tới: phố, chân đợt thang trái lên lối y 7, lên sàn gỗ y 8, thang CẦU MÁI lên y 8.
    const TRIPS = [[58.1, 4, -30.1, 67.1, 7, -43.1], [48.1, 4, -27.1, 67.1, 7, -43.1], [60.1, 4, -40.1, 67.1, 7, -43.1],
      [58.1, 4, -30.1, 68.6, 8, -29.4], [68.1, 8, -24.1, 48.1, 4, -27.1], [67.1, 7, -43.1, 48.1, 4, -27.1],
      [55.1, 4, 33.1, 63.1, 8, 26.6], [63.1, 8, 26.6, 55.1, 4, 33.1],
      // đợt thang phía tây khu A (x 34…40, người dùng 2026-12-14): từ phố sát hông đông lên lối y 7 rồi xuống
      [41.1, 4, -35.1, 37.1, 7, -44.1], [41.1, 4, -38.1, 36.1, 7, -44.1], [41.1, 4, -41.1, 38.1, 7, -45.1], [37.1, 7, -44.1, 46.1, 4, -30.1]];
    const fails: string[] = [];
    for (const [sx, sy, sz, tx, ty, tz] of TRIPS) {
      let path = nav.findPath(sx, sz, tx, tz, sy, ty);
      if (!path) { fails.push(`${sx},${sz} → ${tx},${tz}: không có đường`); continue; }
      const pos = { x: sx, y: sy + 0.01, z: sz }, vel = { x: 0, y: 0, z: 0 };
      let ground = true, i = 0, stuck = 0, k = 0;
      for (; k < 60 * 20 && i < path.length; k++) {
        const p = path[i], dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz);
        if (d < 0.7) { i++; continue; }
        const ox = pos.x, oz = pos.z;
        vel.x = dx / d * 5; vel.z = dz / d * 5; vel.y -= 20 / 60;
        ground = moveCharacter(map.boxes, pos, vel, 1 / 60, RADIUS, STAND_H, ground);
        stuck = Math.hypot(pos.x - ox, pos.z - oz) * 60 < 0.6 ? stuck + 1 / 60 : Math.max(0, stuck - 1 / 60);
        if (stuck > 0.8) { stuck = 0; const np = nav.findPath(pos.x, pos.z, tx, tz, pos.y, ty); if (np) { path = np; i = 0; } }
      }
      if (i < path.length || Math.abs(pos.y - path[path.length - 1].y) > 0.5)
        fails.push(`${sx},${sz} → ${tx},${tz}: dừng ở (${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)})`);
    }
    expect(fails).toEqual([]);
  });

  it('counts a player standing on the canal bed below the water surface (y 1.75) as wading, and not one on the street', () => {
    // Người dùng muốn xuống nước thì đi chậm, có tiếng lội (2026-12-13): cả map nâng 4 m, đáy kênh là hộp va chạm
    prepareMap('da_nang');
    const bed = Math.min(...nav.heightsAt(-55.1, -3.1));
    expect(bed).toBeLessThan(1.6);
    expect(inWater(-55.1, bed, -3.1)).toBe(true);
    expect(inWater(-55.1, STREET, -20.1)).toBe(false);
    // trên cầu bắc qua kênh (Cầu Rồng y ≥ 4) không phải lội
    expect(inWater(0.1, STREET, 2.1)).toBe(false);
  });

  it('crosses Cầu Mái, the roofed wooden bridge 8 m up, from the Tháp Chăm balcony to the far side and back', () => {
    // Người chơi báo không đi được lối này: mặt cầu đoạn bắc qua kênh (z −4…8) từng thành khối đặc từ đất lên mái
    const walk8 = (x: number, z: number, vz: number, t: number) => {
      const pos = { x, y: 8.01, z }, vel = { x: 0, y: 0, z: 0 };
      let ground = true;
      for (let k = 0; k < t * 60; k++) { vel.x = 0; vel.z = vz; vel.y -= 20 / 60; ground = moveCharacter(map.boxes, pos, vel, 1 / 60, RADIUS, STAND_H, ground); }
      return pos;
    };
    for (const x of [61.5, 63, 64.5]) {
      const there = walk8(x, -20, 5, 7);
      expect(there.z, `sang hết cầu ở x = ${x}`).toBeGreaterThan(10);
      expect(there.y, 'vẫn trên mặt cầu').toBeGreaterThan(7.9);
      const back = walk8(x, 11, -5, 5);
      expect(back.z, `quay về ban công ở x = ${x}`).toBeLessThan(-12);
    }
  });
  it('jumping while running up a site A stair keeps the player on the stair instead of snapping back to its foot', () => {
    // Trước: trên không, mặt dốc phía trước bị coi là tường → đẩy ra mép hộp dốc = chân thang (lùi 5–7 m trong một khung)
    const dt = 1 / 60, run = 5;
    const starts = [[37, -40.5], [38.5, -41], [65, -41], [66, -40.5], [67, -31]];
    for (const [x, z] of starts) {
      const dir = z < -36 ? -1 : 1;   // thang tây / trái lên về phía z giảm, thang phải lên về phía z tăng
      const pos = new Vector3(x, 12, z), vel = new Vector3();
      let g = false;
      for (let i = 0; i < 120 && !g; i++) { vel.y -= 20 * dt; g = moveCharacter(map.boxes, pos, vel, dt, RADIUS, STAND_H, g); }
      vel.y = 7; g = false;
      for (let i = 0; i < 30; i++) {
        const px = pos.x, pz = pos.z;
        vel.z = dir * run; vel.y -= 20 * dt;
        g = moveCharacter(map.boxes, pos, vel, dt, RADIUS, STAND_H, g);
        expect(Math.hypot(pos.x - px, pos.z - pz), `(${x}, ${z}) khung ${i}`).toBeLessThan(0.3);
      }
    }
  });
});
