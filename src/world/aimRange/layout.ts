/**
 * Thao trường (map của chế độ Luyện aim): mọi số đo ở đây, hộp va chạm (data.ts) và hình (build.ts) cùng đọc nên luôn khớp nhau.
 * Đơn vị mét. Người chơi đứng giữa sân (0, 0). Bắc (−Z): bảng ghìm súng. Đông (+X): dãy vách phản xạ. Tây, nam: bậc khán đài cho bia đứng cao thấp.
 */
import type { AABB, BoxKind } from '../collision';

export interface Block { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
export const AR = { cell: 4, grid: 16, origin: -32, half: 30, wall: { t: 1, h: 5 } } as const;

/** Bảng trắng của bài ghìm súng: mặt bảng quay về nam. `cy`: cao tâm bảng. */
export const BOARD = { x0: -5.5, x1: 5.5, y0: 0.3, y1: 8.3, z: -28.9, cx: 0, cy: 2.6 } as const;
/** Tường chắn đạn dày sau bảng. */
export const BACKSTOP: Block = { x0: -8, y0: 0, z0: -31, x1: 8, y1: 9, z1: -29 };

/** Dãy vách của bài phản xạ (tâm z, nửa bề ngang, cao): vách cao để ló sang bên, vách thấp để nhô đầu. */
export const SCREENS = { x: 21, t: 0.4 } as const;
export interface Screen { z: number; half: number; h: number; low: boolean }
export const PANELS: readonly Screen[] = [
  { z: -13.5, half: 1.1, h: 2.7, low: false }, { z: -9, half: 1, h: 1.5, low: true }, { z: -4.5, half: 1.1, h: 2.7, low: false }, { z: 0, half: 1, h: 1.5, low: true },
  { z: 4.5, half: 1.1, h: 2.7, low: false }, { z: 9, half: 1, h: 1.5, low: true }, { z: 13.5, half: 1.1, h: 2.7, low: false },
];
export const panelBlock = (p: Screen): Block => ({ x0: SCREENS.x - SCREENS.t / 2, y0: 0, z0: p.z - p.half, x1: SCREENS.x + SCREENS.t / 2, y1: p.h, z1: p.z + p.half });

/** Bậc khán đài: mỗi bậc cao 0,4 m, bước lên được. */
const STEP = 0.4;
export const TIERS: readonly Block[] = [
  ...[0, 1, 2].map((i): Block => ({ x0: -30, y0: i * STEP, z0: -17, x1: -20 - i * 3.2, y1: (i + 1) * STEP, z1: 17 })),
  ...[0, 1, 2].map((i): Block => ({ x0: -14, y0: i * STEP, z0: 20 + i * 3.2, x1: 14, y1: (i + 1) * STEP, z1: 30 })),
];
/** Bục bê tông cao ở hai góc bắc, có bậc lên phía trong. */
export const DECKS: readonly Block[] = [-1, 1].flatMap((s) => {
  const at = (a: number, b: number) => (s < 0 ? { x0: -b, x1: -a } : { x0: a, x1: b });
  return [
    { ...at(13, 25), y0: 0, z0: -27, y1: 1.6, z1: -21 },
    ...[0, 1, 2].map((i): Block => ({ ...at(13, 16), y0: 0, z0: -21 + i * 0.9, y1: 1.2 - i * STEP, z1: -21 + (i + 1) * 0.9 })),
  ];
});

/** Bốn góc công sự bao cát quanh chỗ đứng: thấp hơn mắt lúc ngồi, chừa bốn lối đi ra. */
export const BAG_H = 0.88;
export const BAGS: readonly Block[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([sx, sz]) => {
  const run = (a: number, b: number, s: number) => (s < 0 ? [-b, -a] : [a, b]), [xa, xb] = run(0.9, 2.5, sx), [za, zb] = run(2.05, 2.5, sz), [xc, xd] = run(2.05, 2.5, sx), [zc, zd] = run(0.9, 2.05, sz);
  return [{ x0: xa, y0: 0, z0: za, x1: xb, y1: BAG_H, z1: zb }, { x0: xc, y0: 0, z0: zc, x1: xd, y1: BAG_H, z1: zd }];
});

/** Đồ đặt ở góc sân, không chắn hướng tập nào: thùng gỗ, đống lốp, thùng phuy. */
export type PropKind = 'crate' | 'tires' | 'drum';
export interface Prop extends Block { kind: PropKind }
const crate = (x: number, z: number, s: number, y = 0): Prop => ({ kind: 'crate', x0: x - s / 2, x1: x + s / 2, z0: z - s / 2, z1: z + s / 2, y0: y, y1: y + s });
const round = (kind: PropKind, x: number, z: number, r: number, h: number): Prop => ({ kind, x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: 0, y1: h });
export const PROPS: readonly Prop[] = [
  crate(-26.6, 25.6, 1.5), crate(-25, 26.4, 1.3), crate(-26.2, 25.9, 1.1, 1.5), crate(26.4, 25.8, 1.5), crate(24.8, 26.6, 1.2),
  round('tires', -22.4, 26.8, 0.45, 1), round('tires', -21.4, 26.2, 0.45, 0.75), round('tires', 22.2, 26.6, 0.45, 1), round('tires', 27.2, -26.6, 0.45, 1), round('tires', -27.2, -26.6, 0.45, 1),
  round('drum', 27.6, 22.8, 0.32, 0.9), round('drum', 26.9, 22.3, 0.32, 0.9), round('drum', -27.8, 22.4, 0.32, 0.9), round('drum', -28, -24.6, 0.32, 0.9), round('drum', 28, -24.8, 0.32, 0.9),
];

/** Tường bao quanh sân (bắc chừa chỗ cho tường chắn đạn). */
const H = AR.half, W = AR.wall;
export const WALLS: readonly Block[] = [
  { x0: -H - W.t, y0: 0, z0: -H - W.t, x1: BACKSTOP.x0, y1: W.h, z1: -H }, { x0: BACKSTOP.x1, y0: 0, z0: -H - W.t, x1: H + W.t, y1: W.h, z1: -H },
  { x0: -H - W.t, y0: 0, z0: H, x1: H + W.t, y1: W.h, z1: H + W.t },
  { x0: -H - W.t, y0: 0, z0: -H, x1: -H, y1: W.h, z1: H }, { x0: H, y0: 0, z0: -H, x1: H + W.t, y1: W.h, z1: H },
];

const box = (b: Block, kind: BoxKind): AABB => ({ minX: b.x0, minY: b.y0, minZ: b.z0, maxX: b.x1, maxY: b.y1, maxZ: b.z1, kind });
export const rangeBoxes = (): AABB[] => [
  ...WALLS.map((b) => box(b, 'wall')), box(BACKSTOP, 'wall'), box({ ...BOARD, z0: BACKSTOP.z1, z1: BOARD.z }, 'wall'),
  ...PANELS.map((p) => box(panelBlock(p), 'wall')), ...TIERS.map((b) => box(b, 'wall')), ...DECKS.map((b) => box(b, 'wall')),
  ...BAGS.map((b) => box(b, 'wall')), ...PROPS.map((p) => box(p, p.kind === 'crate' ? 'crate' : 'wall')),
];

/** Chỗ đứng của từng bài: hạ bia ở giữa sân; ghìm súng cách bảng đúng số mét; phản xạ cách dãy vách đúng số mét. */
export const stand = {
  clear: { x: 0, z: 0, yaw: 0 },
  spray: (m: number) => ({ x: 0, z: BOARD.z + m, yaw: 0 }),
  reflex: (m: number) => ({ x: SCREENS.x - SCREENS.t / 2 - m, z: 0, yaw: -Math.PI / 2 }),
};
