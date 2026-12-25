import { describe, expect, it } from 'vitest';
import { Character } from '../src/game/character';
import { buildMapData } from '../src/world/mapData';
import { CL } from '../src/world/coLang/layout';

// Người dùng 2026-12-25 (ảnh Quái Trùm đứng trên nóc tường bao): không ai được lên nóc tường bao của Di Tích Cổ.
describe('tường bao Di Tích Cổ', () => {
  const map = buildMapData('co_lang'), { halfX: X, halfZ: Z, rim } = CL;
  /** Đi thẳng về phía tường từ một điểm trên cao (như vừa nhảy khỏi mái miếu); trả về vị trí sau 1,5 giây. */
  const walk = (x: number, y: number, z: number, wx: number, wz: number) => {
    const c = new Character('thử', 'orange', false);
    c.prepareRound('attack', false);
    c.pos.set(x, y, z); c.prevPos.copy(c.pos);
    for (let i = 0; i < 192; i++) c.move(wx, wz, i % 40 === 0, 1 / 128, map.boxes);
    return c.pos;
  };
  it('chạy nhảy từ ngang nóc tường về bốn phía không ra được nóc tường', () => {
    const top = rim.h + 0.8;
    for (const t of [-0.8, -0.3, 0, 0.4, 0.85]) for (const [x, z, wx, wz] of [[-X + 1, t * Z, -1, 0], [X - 1, t * Z, 1, 0], [t * X, -Z + 1, 0, -1], [t * X, Z - 1, 0, 1]]) {
      const p = walk(x, top, z, wx, wz);
      expect(Math.abs(p.x), `x từ ${x},${z}`).toBeLessThan(X);
      expect(Math.abs(p.z), `z từ ${x},${z}`).toBeLessThan(Z);
    }
  });
});
