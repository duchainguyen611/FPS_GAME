import type { Character } from '../character';
import type { Mob } from './mobs';
import type { VucDaMode } from './mode';
import { dist, fwd, yawTo, type Shape } from './strikes';

/**
 * Chiêu riêng của 60 loài quái (So_Quai.md): hình học khoá lúc bắt đầu báo và việc xảy ra khi chiêu nổ ra / trúng người.
 * Giây báo, hồi chiêu, sát thương, tầm chọn lấy từ data/enemies.json; ở đây chỉ có hình và hiệu ứng.
 */
export interface Cast { m: VucDaMode; o: Mob; c: Character; /** Chỗ quái đứng, hướng và khoảng cách tới mục tiêu. */ x: number; z: number; yaw: number; d: number; tx: number; tz: number }
/** Một vùng của chiêu: `at` giây sau khi hết báo thì đánh; `active` giây còn gây sát thương; `mark` chỉ là vạch dẫn. */
export interface Zone { s: Shape; at?: number; active?: number; mark?: boolean }
export interface MobAct {
  /** Đủ điều kiện để ra chiêu (ngoài tầm và tầm nhìn). */ ok?(k: Cast): boolean;
  zones?(k: Cast): Zone[];
  /** Quái chạy / lăn theo các đoạn này lúc chiêu nổ ra. */ run?(k: Cast): { yaw: number; len: number }[];
  /** Hết báo mà không bị ngắt. */ done?(k: Cast): void;
  /** Trúng một người. */ hit?(m: VucDaMode, o: Mob | null, c: Character): void;
  /** Phần sát thương còn ăn khi bắn từ phía trước lúc đang báo đòn. */ front?: number;
  /** Đứng nghỉ thêm sau chiêu (giây). */ rest?: number;
  /** Không nhìn thấy mục tiêu vẫn ra chiêu được. */ blind?: boolean;
}
const D = Math.PI / 180;
const at = (x: number, z: number, yaw: number, a: number, b = 0) => { const f = fwd(yaw); return { x: x + f.x * a - f.z * b, z: z + f.z * a + f.x * b }; };
const strip = (p: { x: number; z: number }, yaw: number, len: number, w: number): Shape => ({ k: 'strip', x: p.x, z: p.z, yaw, len, w });
const circle = (p: { x: number; z: number }, r: number): Shape => ({ k: 'circle', x: p.x, z: p.z, r });
const fan = (p: { x: number; z: number }, yaw: number, r: number, deg: number): Shape => ({ k: 'fan', x: p.x, z: p.z, r, yaw, arc: deg * D });
const ring = (p: { x: number; z: number }, r0: number, r1: number, yaw: number, deg: number): Shape => ({ k: 'ring', x: p.x, z: p.z, r0, r1, yaw, arc: deg * D });
/** Đoạn thẳng nằm ngang trước mặt, tâm tại p. */
const bar = (p: { x: number; z: number }, yaw: number, len: number, w: number): Shape => strip(at(p.x, p.z, yaw + Math.PI / 2, -len / 2), yaw + Math.PI / 2, len, w);
const T = (k: Cast) => ({ x: k.tx, z: k.tz }), O = (k: Cast) => ({ x: k.x, z: k.z });
const slow = (m: VucDaMode, _o: Mob | null, c: Character) => m.slowDown(c);
/** Vách chắn đạn thường dựng giữa quái và mục tiêu. */
const wall = (len: number, ahead: number) => (k: Cast) => { const p = at(k.x, k.z, k.yaw, Math.min(ahead, k.d * 0.5)); k.m.barrier({ x: p.x, z: p.z, yaw: k.yaw, w: len, h: 2, secs: 5, owner: k.o.id, look: k.o.kind }); };
/** Bên lệch cố định theo từng con, để chiêu hai phía không luôn nghiêng về một bên. */
const side = (k: Cast) => (k.o.seed < 0.5 ? -1 : 1);

export const ACTS: Record<string, MobAct> = {
  // Tý
  ty_rat_n1: { zones: (k) => [{ s: strip(O(k), k.yaw, 7, 1.4), active: 0.5 }], run: (k) => [{ yaw: k.yaw, len: 6.4 }] },
  ty_rat_n2: { zones: (k) => [{ s: circle(T(k), 1.8) }], hit: (m, _o, c) => m.fx({ k: 'grey', c: c.id }) },
  ty_rat_v1: { zones: (k) => { const e = at(k.x, k.z, k.yaw, 9); return [{ s: strip(O(k), k.yaw, 9, 2) }, { s: strip(e, k.yaw + Math.PI + 0.62 * side(k), 9, 2), at: 0.6 }]; } },
  ty_rat_v2: { front: 0.35, zones: (k) => [{ s: strip(O(k), k.yaw, 4.6, 3) }] },
  ty_rat_e: { blind: true, done: (k) => k.m.fx({ k: 'dim', secs: 5 }) },
  // Sửu
  suu_n1: { zones: (k) => [1, 2, 3].map((i) => ({ s: circle(at(k.x, k.z, k.yaw, -1.5 * i + 0.4), 0.9), at: i * 0.1, active: 2 })), run: (k) => [{ yaw: k.yaw, len: Math.min(3, k.d) }] },
  suu_n2: { zones: (k) => [{ s: strip(O(k), k.yaw, 5.4, 1.3), active: 0.4 }], run: (k) => [{ yaw: k.yaw, len: 5 }] },
  suu_v1: { zones: (k) => [{ s: strip(O(k), k.yaw, 6, 1.5) }, { s: bar(at(k.x, k.z, k.yaw, 5.6), k.yaw, 5, 1.5) }] },
  suu_v2: { zones: (k) => [{ s: fan(O(k), k.yaw, 8, 70), active: 0.5 }] },
  suu_e: { done: wall(4, 3) },
  // Dần
  dan_n1: { zones: (k) => [{ s: circle(T(k), 1.6), active: 0.35 }], run: (k) => [{ yaw: k.yaw, len: Math.max(0, k.d - 0.4) }] },
  dan_n2: { zones: (k) => [{ s: circle(T(k), 2), active: 3 }], hit: (m, _o, c) => { m.slot(c).scent = m.time + 4; } },
  dan_v1: { zones: (k) => [{ s: strip(O(k), k.yaw, 17, 1) }], hit: (m, o, c) => { m.strike('dan_v1', circle(c.pos, 1), { fire: m.time + 1.2, active: 0.2, dmg: 0, owner: o?.id ?? 0, slow: true }); } },
  dan_v2: { zones: (k) => [-1, 1].map((s) => ({ s: strip(at(k.x, k.z, k.yaw, 1, s * 2.4), k.yaw, 9, 1.8) })) },
  dan_e: { ok: (k) => k.m.up().length > 1 && !k.m.up().some((o) => o !== k.c && dist(o.pos, k.c.pos) < 7), zones: (k) => [{ s: strip(O(k), k.yaw, Math.min(16, k.d + 2), 2), active: 0.7 }], run: (k) => [{ yaw: k.yaw, len: Math.min(15, k.d + 1) }] },
  // Mão
  mao_n1: { zones: (k) => { const a = at(k.x, k.z, k.yaw + 0.79 * side(k), 3), b = at(a.x, a.z, k.yaw - 0.79 * side(k), 3); return [{ s: strip(O(k), k.yaw + 0.79 * side(k), 3, 0.8), mark: true }, { s: strip(a, k.yaw - 0.79 * side(k), 3, 0.8), mark: true }, { s: circle(b, 1.5), at: 0.45 }]; }, run: (k) => [{ yaw: k.yaw + 0.79 * side(k), len: 3 }, { yaw: k.yaw - 0.79 * side(k), len: 3 }] },
  mao_n2: { zones: (k) => { const y = k.yaw + (Math.PI / 2) * side(k), q = at(k.tx, k.tz, k.yaw, -4); return [{ s: ring(q, 3.4, 4.6, y, 185) }]; } },
  mao_v1: { zones: (k) => [-1, 1].map((s) => ({ s: fan(O(k), k.yaw - s * 38 * D, 12, 42) })) },
  mao_v2: { zones: (k) => [{ s: ring(O(k), 3, 6, 0, 360) }] },
  mao_e: { done: (k) => { const p = at(k.x, k.z, k.yaw + 1.2 * side(k), 3); k.m.fx({ k: 'decoy', id: k.o.id, x: p.x, z: p.z, yaw: k.yaw, secs: 6 }); } },
  // Thìn
  hac_long_dia_tam_n1: { zones: (k) => [{ s: circle(O(k), 2), at: 1 }], run: (k) => [{ yaw: k.yaw + 2.2 * side(k), len: 4 }] },
  hac_long_dia_tam_n2: { zones: (k) => [{ s: strip(O(k), k.yaw, 15, 1.2) }] },
  hac_long_dia_tam_v1: { zones: (k) => [{ s: circle(T(k), 2), active: 2 }], hit: slow },
  hac_long_dia_tam_v2: { zones: (k) => [-1, 1].map((s) => ({ s: strip(O(k), k.yaw + s * 15 * D, 12, 1.1) })) },
  hac_long_dia_tam_e: { done: wall(3, 1.6) },
  // Tỵ
  ti_snake_n1: { zones: (k) => [{ s: circle(at(k.x, k.z, k.yaw, k.d * 0.55), 1), mark: true }, { s: circle(T(k), 1.8), at: 0.4 }] },
  ti_snake_n2: { zones: (k) => { let p = O(k); return [0.6, -0.6, 0.4].map((a, i) => { const y = k.yaw + a * side(k), s = strip(p, y, 2.2, 1); p = at(p.x, p.z, y, 2); return { s, at: i * 0.15, active: 0.25 }; }); }, run: (k) => [0.6, -0.6, 0.4].map((a) => ({ yaw: k.yaw + a * side(k), len: 2 })) },
  ti_snake_v1: { zones: (k) => [{ s: ring(at(k.tx, k.tz, k.yaw + (Math.PI / 2) * side(k), 2.6), 1.6, 4, k.yaw - (Math.PI / 2) * side(k), 170), active: 3 }] },
  ti_snake_v2: { zones: (k) => [{ s: strip(O(k), k.yaw, Math.min(9, k.d), 0.5), mark: true }], done: (k) => { if (!k.m.standing(k.c) || dist(k.c.pos, k.o) > 9 || !k.m.sees(k.o, k.c)) return; if (k.m.hurt(k.c, k.m.mobDmg(k.o), k.o.kind, k.o)) k.o.hp = Math.min(k.o.max, k.o.hp + 30); } },
  ti_snake_e: { blind: true, done: (k) => { for (const o of k.m.mobs.list) if (o !== k.o && dist(o, k.o) <= 8) o.shield = k.m.time + 5; k.m.fx({ k: 'aura', x: k.x, z: k.z, r: 8 }); } },
  // Ngọ
  ngo_n1: { zones: (k) => [{ s: circle(at(k.x, k.z, k.yaw, k.d * 0.33), 0.8), mark: true }, { s: circle(at(k.x, k.z, k.yaw, k.d * 0.66), 0.8), mark: true }, { s: circle(T(k), 2), at: 0.35 }], run: (k) => [{ yaw: k.yaw, len: Math.max(0, k.d - 0.5) }] },
  ngo_n2: { zones: (k) => [{ s: ring(T(k), 0.9, 3, k.yaw + Math.PI * (0.5 + k.o.seed), 260), active: 0.8 }] },
  ngo_v1: { zones: (k) => { const e = at(k.x, k.z, k.yaw, 10); return [{ s: strip(O(k), k.yaw, 10, 1.6), active: 0.8 }, { s: strip(e, k.yaw + 0.7 * side(k), 4, 1.6), at: 0.75, active: 0.35 }]; }, run: (k) => [{ yaw: k.yaw, len: 9.6 }, { yaw: k.yaw + 0.7 * side(k), len: 3.6 }] },
  ngo_v2: { zones: (k) => [{ s: ring(O(k), 5, 8, k.yaw, 80) }] },
  ngo_e: { zones: (k) => [{ s: strip(O(k), k.yaw, 14, 2), active: 3 }], run: (k) => [{ yaw: k.yaw, len: 13 }] },
  // Mùi
  mui_n1: { zones: (k) => [0, 1, 2, 3, 4, 5].map((i) => ({ s: strip(O(k), k.yaw + (i * Math.PI) / 3, 6, 0.7) })) },
  mui_n2: { zones: (k) => [{ s: fan(O(k), k.yaw, 7, 75), active: 0.3 }], hit: slow },
  mui_v1: { zones: (k) => [-1, 1].map((s) => ({ s: strip(O(k), k.yaw + s * 24 * D, 7, 1.3) })) },
  mui_v2: { zones: (k) => [{ s: strip(O(k), k.yaw, 10, 4), active: 0.5 }] },
  mui_e: { done: wall(4, 4) },
  // Thân
  than_n1: { zones: (k) => [{ s: bar(T(k), k.yaw, 4, 1.2), active: 3 }] },
  than_n2: { zones: (k) => [{ s: bar(T(k), k.yaw, 5, 1), active: 0.3 }] },
  than_v1: { zones: (k) => [0, 1, 2, 3].map((i) => ({ s: circle(i ? at(k.tx, k.tz, k.yaw + (i * Math.PI * 2) / 3 + k.o.seed * 6, 3.6) : T(k), 1.6), at: 0.25 })) },
  /** Đứng lại cho hết nhịp nện thứ hai rồi mới đi. */
  than_v2: { rest: 0.4, zones: (k) => [-1, 1].map((s, i) => ({ s: circle(at(k.tx, k.tz, k.yaw, 0, s * side(k) * 2), 2.5), at: i })) },
  than_e: { ok: (k) => !!k.m.stallable(k.o), done: (k) => k.m.stall(k.o, 4) },
  // Dậu
  dau_n1: { rest: 1, zones: (k) => [{ s: strip(O(k), k.yaw, 5.4, 1.5), active: 0.5 }], run: (k) => [{ yaw: k.yaw, len: 5 }] },
  dau_n2: { zones: (k) => { const p = k.m.cart ?? k.m.midYard(); return [{ s: { k: 'wave', x: k.x, z: k.z, a: 0.5, b: 6, secs: 1.1, w: 1, gaps: [yawTo(p.x - k.x, p.z - k.z)], gw: 4.4 }, active: 1.1 }]; } },
  dau_v1: { zones: (k) => { const v = k.c.vel, l = Math.hypot(v.x, v.z), y = l > 1 ? yawTo(-v.x, -v.z) : k.yaw; return [0, 1, 2].map((i) => ({ s: circle(at(k.tx, k.tz, y, i * 1.6), 1.5), at: i * 0.35 })); } },
  dau_v2: { front: 0.4, zones: (k) => [-1, 1].map((s) => ({ s: strip(at(k.x, k.z, k.yaw, 0.4, s * 0.8), k.yaw - s * 20 * D, 7, 1.4), active: 0.5 })) },
  dau_e: { blind: true, ok: (k) => !k.o.called, done: (k) => { k.o.called = true; if (k.m.boss) k.m.summon('dau_n1', 2); } },
  // Tuất
  tuat_n1: { zones: (k) => [{ s: circle(at(k.x, k.z, k.yaw, 1.3), 1.6) }], hit: (m, o, c) => { const v = m.up().filter((q) => q !== c && dist(q.pos, c.pos) < 3).sort((a, b) => dist(a.pos, c.pos) - dist(b.pos, c.pos))[0]; if (!v || !o) return; m.fx({ k: 'arc', x: c.pos.x, y: c.pos.y + 1, z: c.pos.z, tx: v.pos.x, ty: v.pos.y + 1, tz: v.pos.z }); m.hurt(v, m.mobDmg(o), 'tuat_n1', o); } },
  tuat_n2: { zones: (k) => [-1, 1].map((s) => ({ s: strip(at(k.tx, k.tz, k.yaw + Math.PI / 2, s * 0.9), k.yaw + (Math.PI / 2) * s, 2.2, 1.2), active: 0.3 })) },
  tuat_v1: { zones: (k) => [...[-1, 1].map((s) => ({ s: strip(at(k.x, k.z, k.yaw, 0.6, s * 1.75), k.yaw, 8, 1.1) })), { s: strip(at(k.x, k.z, k.yaw, 0.6, side(k) * 1.75), k.yaw, 8, 1.1), at: 0.7 }] },
  tuat_v2: { zones: (k) => [0, 1, 2, 3].flatMap((i) => { const y = k.yaw + (i * Math.PI) / 2, p = at(k.tx, k.tz, y, 2.5); return i === (k.o.seed * 4 | 0) ? [-1, 1].map((s) => ({ s: bar(at(p.x, p.z, y + Math.PI / 2, s * 1.9), y, 1.3, 0.8), active: 2 })) : [{ s: bar(p, y, 5, 0.8), active: 2 }]; }) },
  tuat_e: { zones: (k) => [{ s: bar(at(k.tx, k.tz, k.yaw, -1.5), k.yaw, 10, 1), active: 4 }] },
  // Hợi
  thiet_giac_n1: { zones: (k) => [{ s: fan(O(k), k.yaw, 6, 50) }] },
  thiet_giac_n2: { zones: (k) => { const e = at(k.x, k.z, k.yaw, 6); return [{ s: strip(O(k), k.yaw, 6, 1.4), active: 0.5 }, { s: strip(e, k.yaw + 0.785 * side(k), 4, 1.4), at: 0.5, active: 0.35 }]; }, run: (k) => [{ yaw: k.yaw, len: 6 }, { yaw: k.yaw + 0.785 * side(k), len: 3.6 }] },
  thiet_giac_v1: { zones: (k) => [{ s: strip(O(k), k.yaw, 7, 1.6), active: 3 }] },
  thiet_giac_v2: { zones: (k) => [5, 3, 1].map((a, i) => ({ s: strip(at(k.x, k.z, k.yaw, a), k.yaw, 2, 2), at: i * 0.45 })) },
  thiet_giac_e: { done: wall(3.4, 2) },
};
