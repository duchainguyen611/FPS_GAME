import { describe, expect, it } from 'vitest';
import { Character } from '../../src/game/character';
import { lineOfSight, type AABB } from '../../src/world/collision';
import { buildMapData } from '../../src/world/mapData';
import { holes, KV, overHole } from '../../src/world/kheVong/layout';

// Người dùng 2027-01-02: không cho người chơi nhảy xuống hang rồng.
describe('miệng giếng rồng', () => {
  const map = buildMapData('khe_vong'), [g] = holes(), cx = (g.minX + g.maxX) / 2, cz = (g.minZ + g.maxZ) / 2, blocks = (b: AABB) => !(b.noShot && b.kind === 'boundary' && b.maxY === KV.wallH);
  /** Chạy nhảy liên tục về phía giếng trong 3 giây; `up` là sức nhảy, `run` là tốc độ. Trả về đã ló qua miệng giếng chưa. */
  const leap = (boxes: AABB[], x: number, y: number, z: number, wx: number, wz: number, up: number, run: number) => {
    const c = new Character('thử', 'orange', false); c.prepareRound('attack', false); c.jumpMul = up; c.speedMul = run;
    c.pos.set(x, y, z); c.prevPos.copy(c.pos);
    for (let i = 0; i < 384; i++) { c.move(wx, wz, i % 24 === 0, 1 / 128, boxes); if (overHole(c.pos.x, c.pos.z)) return true; }
    return false;
  };
  const from = (gap: number): [number, number, number, number][] => [-0.9, -0.4, 0, 0.5, 0.9].flatMap((t): [number, number, number, number][] => {
    const x = cx + t * 13, z = cz + t * 10; return [[x, g.maxZ + gap, 0, -1], [x, g.maxZ + gap, 0.6, -0.8], [g.minX - gap, z, 1, 0], [g.maxX + gap, z, -1, 0], [g.maxX + gap, z, -0.8, -0.6]]; });
  it('chạy nhảy từ mọi phía, kể cả có ấn nhảy cao hay đứng trên cao, không ai qua được gờ', () => {
    const bad: string[] = [];
    for (const gap of [0.9, 4]) for (const y of [0, 3.9]) for (const up of [1, 1.6]) for (const run of [1, 1.6]) for (const [x, z, wx, wz] of from(gap)) if (leap(map.boxes, x, y, z, wx, wz, up, run)) bad.push(`${x.toFixed(1)},${y},${z.toFixed(1)} nhảy ×${up} chạy ×${run}`);
    expect(bad).toEqual([]);
  });
  it('bỏ hàng chắn vô hình thì nhảy qua được: phép thử trên có thử đúng chỗ', () => {
    const open = map.boxes.filter(blocks); expect(map.boxes.length - open.length).toBe(3);
    expect(from(4).some(([x, z, wx, wz]) => leap(open, x, 0, z, wx, wz, 1, 1))).toBe(true);
  });
  it('tầm nhìn và đạn vẫn qua miệng giếng như cũ', () => {
    for (const [x, z] of [[cx, g.maxZ + 2], [g.minX - 2, cz], [g.maxX + 2, cz]]) expect(lineOfSight(map.boxes, { x, y: 1.5, z }, { x: cx, y: 2, z: cz })).toBe(true);
  });
});
