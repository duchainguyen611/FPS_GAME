import { room, toRoom, toWorld, marks } from '../../world/kheVong/layout';
import type { BossKind } from './zodiac';

/** Chỗ gốc khi khác mốc 'B' của sân (toạ độ sân). Rồng mọc từ giếng nên đúng chỗ giếng; chó đứng sau cột đá, rắn đứng sau bờ đất cao (hết ở y = 35) nên không lùi vào thêm được. */
const SPOTS: Partial<Record<BossKind, readonly [number, number]>> = { than: [24, 30], tuat: [28, 42], ti_snake: [25, 38.3], hac_long_dia_tam: [32, 36.5] };
/** Tâm chỗ gốc cách vách sân ít nhất chừng này mét: mốc 'B' của map chỉ cách vách 5–6 m, thân boss dài gần 5 m nên trông như dựa lưng vào vách. */
export const HOME_RIM = 8;
/** Chỗ boss đứng đầu trận và về lại trước chiêu chính. Chỗ núp của chiêu phát xung cũng tính từ đây. */
export function homeOf(kind: BossKind, stage: number): { x: number; z: number } {
  const s = SPOTS[kind]; if (s) return toWorld(stage, s[0], s[1]);
  const r = room(stage), b = marks(stage, 'B')[0], p = b ? toRoom(stage, b.x, b.z) : { x: r.width / 2, y: r.depth / 2 };
  return toWorld(stage, Math.max(HOME_RIM, Math.min(r.width - HOME_RIM, p.x)), Math.max(HOME_RIM, Math.min(r.depth - HOME_RIM, p.y)));
}
