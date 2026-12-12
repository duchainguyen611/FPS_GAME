import { describe, expect, it } from 'vitest';
import { lineOfSight, moveCharacter, type Vec3 } from '../src/world/collision';
import { buildMapData } from '../src/world/mapData';
import { hueHouses } from '../src/world/hue/build';
import { monumentBoxes } from '../src/world/hue/monuments';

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

  it('Hiên cao: lên bậc phía bắc rồi đi tới tận đầu nam, sát Sân Điện (khu A)', () => {
    // Từ Sân Hồ sen đi sang chân bậc (r26-29, z −27…−22,5, lên về phía nam), rồi chạy về nam trên sàn 2 m
    const a = run({ x: 8, y: 0, z: -26.2 }, 5, 0, 1.2);
    expect(a.pos.x).toBeGreaterThan(13);
    const r = run(a.pos, 0, 5, 8);
    expect(r.pos.y).toBeGreaterThan(1.9);
    expect(r.pos.z).toBeGreaterThan(9);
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
