import { describe, expect, it } from 'vitest';
import { lineOfSight, moveCharacter, type Vec3 } from '../src/world/collision';
import { buildMapData } from '../src/world/mapData';
import { hueHouses } from '../src/world/hue/build';
import { BRIDGE_DECK, monumentBoxes } from '../src/world/hue/monuments';
import { NavGrid } from '../src/world/nav';
import * as THREE from 'three';
import { glbTris } from '../scripts/lib/glbTris.mjs';
import { BRIDGE_FIX, plantBridge } from '../src/world/hue/fictional';

// Huế bản thi đấu v4 (world/hue/layout.ts): nhà phố dựng bằng code, di tích lấy nguyên từ bản trước rồi đặt lại.
const { boxes } = buildMapData('hue');
const R = 0.35, H = 1.8, G = 20, JUMP_V = 7, DT = 1 / 60;

/** Chạy người theo (vx, vz) trong `secs` giây, có trọng lực; `jump` thì nhảy mỗi khi chạm đất. Trả về vị trí và độ cao lớn nhất. */
function run(start: Vec3, vx: number, vz: number, secs: number, jump = false) {
  const pos = { ...start };
  let vy = 0, grounded = true, maxY = pos.y, maxX = pos.x, minX = pos.x;
  for (let i = 0; i < secs / DT; i++) {
    if (grounded) vy = jump ? JUMP_V : 0;
    vy -= G * DT;
    const vel: Vec3 = { x: vx, y: vy, z: vz };
    grounded = moveCharacter(boxes, pos, vel, DT, R, H, grounded);
    if (grounded) vy = 0;
    maxY = Math.max(maxY, pos.y); maxX = Math.max(maxX, pos.x); minX = Math.min(minX, pos.x);
  }
  return { pos, maxY, maxX, minX };
}

describe('Huế v4', () => {
  it('di tích đặt lại không chồng lên nhà phố ở tầm người', () => {
    // Chỉ xét phần dưới 2,6 m: mái Cổng Ngọ (y 4,5–5,3) cố ý gác lên hai dãy nhà hai bên Đường giữa
    const houses = hueHouses().filter((h) => h.minY === 0);
    const bad: string[] = [];
    for (const m of monumentBoxes()) for (const h of houses) {
      const ox = Math.min(m.maxX, h.maxX) - Math.max(m.minX, h.minX);
      const oz = Math.min(m.maxZ, h.maxZ) - Math.max(m.minZ, h.minZ);
      if (ox > 0.05 && oz > 0.05 && m.minY < 2.6) bad.push(`${m.minX.toFixed(1)},${m.minZ.toFixed(1)}`);
    }
    expect(bad).toEqual([]);
  });

  it('Bậc đá: từ Sân Ngọ đi bộ lên Sân Điện được (không cần nhảy)', () => {
    // Bậc dọc mép bắc Sân Ngọ (x 13,5…18, z 33…36), chiếu nghỉ trong khe x 18…19,5 rồi vào Sân Điện
    for (const z of [33.6, 34.5, 35.4]) {
      const r = run({ x: 12, y: 0, z }, 5, 0, 3);
      expect(r.pos.x, `z ${z}`).toBeGreaterThan(21);
      expect(r.pos.y).toBeGreaterThan(1.9);
    }
  });

  it('Bậc đá: từ Sân Điện đi xuống Sân Ngọ được', () => {
    const r = run({ x: 24, y: 2, z: 35.25 }, -5, 0, 3);
    expect(r.pos.x).toBeLessThan(13);
    expect(r.pos.y).toBeLessThan(0.1);
  });

  it('cầu đá Hồ sen: đi bộ qua cả hai chiều êm, không nhấc lên từng nấc (người dùng 2027-01-02)', () => {
    const D = BRIDGE_DECK, v = 5, slope = 0.55;   // dốc nhất ở chân cầu: 0,2 m trên 0,4 m
    for (const dir of [1, -1]) for (const x of [-11, -9, -7]) {
      const pos: Vec3 = { x, y: 0, z: dir > 0 ? D.minZ - 2.5 : D.maxZ + 2.5 }, vel: Vec3 = { x: 0, y: 0, z: 0 };
      let grounded = true, vy = 0, top = 0, jump = 0;
      for (let t = 0; t < 6 && (dir > 0 ? pos.z < D.maxZ + 2 : pos.z > D.minZ - 2); t += DT) {
        const y = pos.y; vy -= 20 * DT; Object.assign(vel, { x: 0, y: vy, z: dir * v });
        grounded = moveCharacter(boxes, pos, vel, DT, R, H, grounded); if (grounded) vy = 0;
        jump = Math.max(jump, Math.abs(pos.y - y)); top = Math.max(top, pos.y);
      }
      expect(dir > 0 ? pos.z : -pos.z, `x ${x} chiều ${dir} sang được bờ bên kia`).toBeGreaterThan(dir > 0 ? D.maxZ + 1.9 : -D.minZ + 1.9);
      expect(top).toBeCloseTo(1.8, 1);
      expect(jump, `x ${x} chiều ${dir}`).toBeLessThan(v * DT * slope + 0.02);
    }
  });

  it('Góc hào: đứng trên nền góc đông bắc Sân Điện, không nhảy qua lan can xuống hào được', () => {
    // Lan can z 3…3,35 (x 48…57) trên nền +2 m; nhảy liên tục về phía bắc vẫn đứng lại sau lan can
    for (const x of [50, 54]) {
      const r = run({ x, y: 2, z: 8 }, 0, -5, 3, true);
      expect(r.pos.z, `x ${x}`).toBeGreaterThan(3.35);
      expect(r.pos.y).toBeGreaterThan(1.9);
    }
  });

  it('không nhảy qua lan can xuống hào thành được', () => {
    // Đường hào (z −61,5…−55,5) và dọc Đường hào (x 39…46,5, z −54…−34,5) sát mép tây hào (lan can x 48…51);
    // người nhảy liên tục về phía đông vẫn đứng lại trước lan can
    for (const z of [-58, -50, -42, -36]) {
      const r = run({ x: 43, y: 0, z }, 5, 0, 3, true);
      expect(r.maxX, `z ${z}`).toBeLessThan(48);
    }
  });

  it('Hiên cao: từ Sân Hồ sen đi thẳng lên bậc về đông, rồi chạy về nam tới tận đầu hiên sát Sân Điện (khu A)', () => {
    // Arrange: bậc r26-29 (z −27…−21) lên về đông x 12…16,5, chiếu nghỉ 2 m ở x 16,5…18
    const start = { x: 8, y: 0, z: -22.5 };   // tránh cột đèn gỗ ở (9,5; −24,5)
    // Act: đi về đông lên hết bậc, rồi về nam trên sàn hiên
    const a = run(start, 5, 0, 2.2);
    const r = run(a.pos, 0, 5, 8);
    // Assert
    expect(a.pos.y).toBeGreaterThan(1.9);
    expect(r.pos.y).toBeGreaterThan(1.9);
    expect(r.pos.z).toBeGreaterThan(9);
  });

  it('Hiên cao: bot tìm đường từ khắp Sân Hồ sen rồi bước theo đều lên được hiên, không kẹt ở sườn bậc', () => {
    // Arrange: lưới đường đi của bot, các chỗ đứng trống trên Sân Hồ sen phía tây bậc
    const nav = new NavGrid(boxes);
    const goal = { x: 15, y: 2, z: -12 };
    const free = (x: number, z: number) => !boxes.some((b) => b.minY < 1.7 && b.maxY > 0.05
      && x > b.minX - R && x < b.maxX + R && z > b.minZ - R && z < b.maxZ + R);
    const starts: Vec3[] = [];
    for (let x = 4.5; x <= 11; x += 1.5) for (let z = -26.25; z <= -13; z += 1.5) if (free(x, z)) starts.push({ x, y: 0, z });
    // Act: bước theo từng điểm của đường (vật lý thật: va chạm, bước bậc ≤ 0,45 m), tối đa 15 giây
    const stuck: string[] = [];
    for (const s of starts) {
      const path = nav.findPath(s.x, s.z, goal.x, goal.z, s.y, goal.y)!;
      const pos = { ...s };
      let grounded = true, i = 0;
      for (let t = 0; t < 15 / DT && i < path.length; t++) {
        const dx = path[i].x - pos.x, dz = path[i].z - pos.z, d = Math.hypot(dx, dz);
        if (d < 0.5) { i++; continue; }
        grounded = moveCharacter(boxes, pos, { x: (dx / d) * 5, y: -G * DT * 6, z: (dz / d) * 5 }, DT, R, H, grounded);
      }
      if (!(pos.y > 1.9 && Math.hypot(pos.x - goal.x, pos.z - goal.z) < 1)) stuck.push(`${s.x},${s.z}`);
    }
    // Assert
    expect(starts.length).toBeGreaterThan(20);
    expect(stuck).toEqual([]);
  });

  it('Hiên cao: không còn cọc của cây cảnh cay-3 dựng giữa mặt bậc (hình không có va chạm, người đi xuyên)', () => {
    // Arrange: mọi tam giác của cây cay-3 trong map_hue.glb, bỏ tam giác rỗng (ba đỉnh trùng nhau)
    const tris = glbTris('public/assets/map/map_hue.glb').filter((t) => t.path.includes('cay-3'));
    const solid = tris.filter((t) => Math.hypot(t.p[3] - t.p[0], t.p[4] - t.p[1], t.p[5] - t.p[2]) > 1e-4
      || Math.hypot(t.p[6] - t.p[0], t.p[7] - t.p[1], t.p[8] - t.p[2]) > 1e-4);
    // Act: phần gỗ (không tính lá, cánh hoa) nằm hẳn trong mặt bằng bậc (x 12…16,5, z −27…−21) và xuống tới tầm người;
    // đầu cành trong tán (cao 6,5–7 m) vẫn giữ
    const onStairs = solid.filter((t) => t.mat === 'h2_env'
      && [0, 3, 6].every((i) => t.p[i] > 12.2 && t.p[i] < 16.5 && t.p[i + 2] > -27 && t.p[i + 2] < -21)
      && [1, 4, 7].some((i) => t.p[i] < 4.5));
    // Assert: cây vẫn còn, cọc thì không
    expect(solid.length).toBeGreaterThan(1000);
    expect(onStairs).toEqual([]);
  });

  it('Cầu đá hồ sen: cột lan can ngoài thành hồ cắm xuống đất, không còn khúc vành vòm thò ra', () => {
    // Arrange: hình đá của nhóm hồ sen trong map_hue.glb
    const tris = glbTris('public/assets/map/map_hue.glb').filter((t) => t.path.includes('ho-senhue2_static_1'));
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap((t) => [...t.p]), 3));
    const lowest = (x: number, z: number) => { let y = Infinity; const p = geo.getAttribute('position'); for (let i = 0; i < p.count; i++) if (Math.abs(Math.abs(p.getX(i) - x) - BRIDGE_FIX.half) < 0.012 && Math.abs(Math.abs(p.getZ(i) - z) - BRIDGE_FIX.half) < 0.012) y = Math.min(y, p.getY(i)); return y; };
    const posts = BRIDGE_FIX.postX.flatMap((x) => BRIDGE_FIX.postZ.map((z) => [x, z] as const)), before = posts.map(([x, z]) => lowest(x, z));
    const flank = () => { const p = geo.getAttribute('position'), idx = geo.index, n = (idx ? idx.count : p.count) / 3; let k = 0; for (let t = 0; t < n; t++) if ([-12, -6].some((x) => [0, 1, 2].every((j) => Math.abs(p.getX(idx ? idx.getX(t * 3 + j) : t * 3 + j) - x) < 0.005))) k++; return k; }, sides = flank();
    // Act
    const [moved, cut] = plantBridge(geo);
    // Assert: trước thì cột nào cũng hở đất, sau thì cột nào cũng dưới mặt đất
    expect(before.every((y) => y > 0.1 && y < 1)).toBe(true);
    expect(posts.map(([x, z]) => lowest(x, z)).every((y) => y < 0)).toBe(true);
    expect(moved).toBeGreaterThan(0);
    expect(cut).toBe(4 * 3 * 8);   // bốn góc cầu, mỗi góc ba khúc vành 8 tam giác
    expect(sides).toBeGreaterThan(20);
    expect(flank()).toBe(sides);   // hông cầu còn nguyên, không thủng nhìn xuyên ra cỏ
  });

  it('Hào thành: không còn hai khối nhỏ của di tích hào lơ lửng giữa không trung trên mặt nước (x ≈ 58, z ≈ −37,5)', () => {
    // Arrange: tam giác của nhóm di tích hào trong map_hue.glb, bỏ tam giác rỗng (ba đỉnh trùng nhau)
    const tris = glbTris('public/assets/map/map_hue.glb').filter((t) => t.path.includes('/hao'));
    const solid = tris.filter((t) => Math.hypot(t.p[3] - t.p[0], t.p[4] - t.p[1], t.p[5] - t.p[2]) > 1e-4
      || Math.hypot(t.p[6] - t.p[0], t.p[7] - t.p[1], t.p[8] - t.p[2]) > 1e-4);
    // Act: tam giác nằm hẳn trong khoảng không trên mặt hào quanh chỗ hai khối (cao 2–4,5 m, cách xa tường và hiên)
    const floating = solid.filter((t) => [0, 3, 6].every((i) => t.p[i] > 56 && t.p[i] < 61 && t.p[i + 1] > 2 && t.p[i + 1] < 4.5 && t.p[i + 2] > -40 && t.p[i + 2] < -35));
    // Assert: hào vẫn còn hình, hai khối thì không
    expect(solid.length).toBeGreaterThan(100);
    expect(floating).toEqual([]);
  });

  it('Góc hào (Thủ) nhìn được mặt hào nhưng không thấy người đứng ở Đường hào, dọc Đường hào (Công)', () => {
    // Mắt cao 1,6 m; Góc hào là nền +2 m. Thủy tạ vắt ngang hào chắn tầm nhìn dọc mặt nước
    const eye = (x: number, y: number, z: number): Vec3 => ({ x, y: y + 1.6, z });
    // Góc hào và góc Hố hào nhìn dọc hiên trường lang (khe giữa mái và nền hiên)
    const def = [eye(46, 2, 4.5), eye(50, 2, 4.5), eye(54, 2, 4.2), eye(56.5, 2, 5.5), eye(52, 2, 3.4), eye(47.3, 2, 3.2), eye(47.5, 2, 1)];
    const att = [eye(46.5, 0, -58), eye(42, 0, -57), eye(47, 0, -50), eye(46.5, 0, -40), eye(44, 0, -36), eye(47.3, 0, -35), eye(47.6, 0, -34.8)];
    const seen = def.flatMap((a) => att.filter((b) => lineOfSight(boxes, a, b)).map((b) => `${a.x},${a.z} → ${b.x},${b.z}`));
    expect(seen).toEqual([]);
    // Mặt hào ngay trước Góc hào vẫn nhìn thấy (nhìn được hồ cá)
    for (const a of def) expect(lineOfSight(boxes, a, { x: 58, y: 0.4, z: -8 })).toBe(true);
  });
});
