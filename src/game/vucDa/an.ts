import AN from './data/an.json';
import { FLOORS, Rng, shuffle, type Run } from './run';

/**
 * 74 ấn của Vượt ải (người dùng duyệt 2026-12-29), chia ba mốc như lõi của cờ nhân phẩm: Ấn Bạc yếu, Ấn Vàng vừa, Ấn Kim Cương rất mạnh.
 * Mỗi lượt một người chọn 12 lần: 5 bạc, 4 vàng, 3 kim cương; lần đầu lúc mở màn, theo mức chơi, thứ tự các lần sau ngẫu nhiên (`tierPlan` ở run.ts). Phần thuần, không phụ thuộc trận đấu.
 */
export type SealTier = 'bac' | 'vang' | 'kim';
export type SealGroup = 'fight' | 'guard' | 'speed' | 'heal' | 'ammo' | 'control' | 'team' | 'skill' | 'quest' | 'grow';
export interface Gift {
  id: string; tier: SealTier; group: SealGroup; name: string; /** Lời đã điền số. */ effect: string;
  /** Bấm phím mới chạy; còn lại là tự chạy. */ manual: boolean; p: Record<string, number>;
  /** Tính vào sức công hay sức thủ của đội (xem `might`). */ side: 'attack' | 'guard' | 'both';
  /** Mỗi người chỉ một ấn của mỗi bộ: forge là súng lò rèn, light là ấn cường hóa súng đang cầm. */ set?: 'forge' | 'light';
}
interface RawSeal { id: string; tier: SealTier; group: SealGroup; name: string; effect: string; key?: boolean; side?: Gift['side']; set?: Gift['set']; p: Record<string, number> }

export const SEAL_TIERS = AN.tiers as Record<SealTier, { name: string; foe: number }>;
export const GROUP_NAMES: Record<SealGroup, string> = { fight: 'Giao tranh', guard: 'Phòng thủ', speed: 'Tốc độ', heal: 'Hồi máu, cứu người', ammo: 'Đạn và lựu', control: 'Khống chế quái', team: 'Hỗ trợ đội', skill: 'Kỹ năng', quest: 'Nhiệm vụ', grow: 'Lớn dần, đánh đổi' };
/** Thứ tự mốc từ yếu tới mạnh, cũng là số gửi qua mạng. */
export const TIER_ORDER: readonly SealTier[] = ['bac', 'vang', 'kim'];
/** Trần giảm sát thương và trần tăng tốc của một người, cộng mọi ấn. */
export const CAPS = AN.caps;
/** Lựu tự ném bay bao lâu (giây). */
export const LOB = AN.lob;

const vi = (v: number) => (Math.round(v * 100) / 100).toLocaleString('vi-VN'), pct = (v: number) => `${vi(v * 100)}%`;
/** Điền số vào lời: `{x}` số thường, `{%x}` phần trăm, `{+x}` hệ số tăng thêm bao nhiêu, `{-x}` hệ số giảm đi bao nhiêu. */
const fill = (text: string, p: Record<string, number>) => text.replace(/\{([%+-]?)(\w+)\}/g, (_, k: string, id: string) => (k === '%' ? pct(p[id]) : k === '+' ? pct(p[id] - 1) : k === '-' ? pct(1 - p[id]) : vi(p[id])));
const SIDES: Record<SealGroup, Gift['side']> = { fight: 'attack', ammo: 'attack', skill: 'attack', grow: 'attack', guard: 'guard', speed: 'guard', heal: 'guard', control: 'guard', team: 'both', quest: 'both' };

export const GIFTS: Record<string, Gift> = Object.fromEntries((AN.seals as unknown as RawSeal[]).map((g) => [g.id, { id: g.id, tier: g.tier, group: g.group, name: g.name, effect: fill(g.effect, g.p), manual: !!g.key, p: g.p, side: g.side ?? SIDES[g.group], set: g.set } satisfies Gift]));
/** Số thứ tự cố định của từng ấn, để gửi qua mạng cho gọn. */
export const GIFT_IDS = Object.keys(GIFTS);
/** Mã đổi tên của lượt lưu từ bản 48 bảo vật; mã khác không còn thì bỏ. */
export const OLD_IDS: Record<string, string> = { counter_ty_rat: 'quake_lens', counter_suu: 'anchor', counter_dan: 'padding', counter_hac_long_dia_tam: 'winch_glove' };

/** Mỗi người mang nhiều nhất bấy nhiêu kỹ năng bấm phím (E, Q, C, X); đủ thì chỉ còn được mời ấn tự chạy (người dùng 2026-12-28). */
export const SKILL_MAX = 4;
/** Kỹ năng bấm phím đang có, theo thứ tự ô E, Q, C, X. */
export const keyed = (s: { took: readonly string[] }): string[] => s.took.filter((id) => GIFTS[id]?.manual);
/** Mốc ấn được chọn sau khi qua ải `floor` (1…11) của lượt này; 0 là lần chọn lúc mở màn. */
export const tierAt = (run: Pick<Run, 'tiers'>, floor: number): SealTier => run.tiers[Math.max(0, Math.min(run.tiers.length - 1, floor))];

/** Sức đội: cộng sức của từng ấn công và ấn thủ (bạc 1%, vàng 3%, kim cương 10%), chia đều theo đầu người, để địch mạnh lên tương xứng. */
export function might(team: readonly { took: readonly string[] }[]): { attack: number; guard: number } {
  let attack = 0, guard = 0;
  for (const s of team) for (const id of s.took) { const g = GIFTS[id]; if (!g) continue; const v = SEAL_TIERS[g.tier].foe; attack += g.side === 'attack' ? v : g.side === 'both' ? v / 2 : 0; guard += g.side === 'guard' ? v : g.side === 'both' ? v / 2 : 0; }
  const n = Math.max(1, team.length);
  return { attack: attack / n, guard: guard / n };
}

/** Bốn ấn mời phải thuộc ít nhất chừng này nhóm khác nhau. */
const GROUPS_MIN = 3;
const groupsOf = (l: readonly string[]) => new Set(l.map((id) => GIFTS[id].group)).size;
/** Hai ấn chỉ cho tốc độ: người đang chạy gần trần rồi mà lấy thêm thì mất quá nửa tác dụng, nên không mời nữa. */
const PURE_SPEED: Record<string, (p: Record<string, number>) => number> = { drum: (p) => p.speed, whirlwind: (p) => p.speedMul - 1 };
const capped = (id: string, own: readonly string[]) => { const f = PURE_SPEED[id]; if (!f) return false; const add = f(GIFTS[id].p), now = own.reduce((k, o) => k + (GIFTS[o]?.p.speed ?? 0), 0); return Math.min(add, CAPS.speed - now) < add / 2; };
/** Còn mời được ấn này cho người đang có `own` không: chưa có, không trùng bộ súng, ấn hồi chiêu thì phải có sẵn kỹ năng, ấn tốc độ thì chưa chạm trần. */
const allowed = (id: string, own: readonly string[]) => { const g = GIFTS[id]; return !own.includes(id) && !(g.set && own.some((o) => GIFTS[o]?.set === g.set)) && (g.group !== 'skill' || own.some((o) => GIFTS[o]?.manual)) && !capped(id, own); };
const pool = (run: Run, floor: number, own: readonly string[], gone: readonly string[]) => GIFT_IDS.filter((id) => GIFTS[id].tier === tierAt(run, floor) && !gone.includes(id) && allowed(id, own));
const dice = (run: Run, floor: number, who: number, turn: number) => new Rng(run.seed ^ Math.imul(floor, 0x9e3779b1) ^ Math.imul(who + 1, 0x85ebca6b) ^ Math.imul(turn, 0xc2b2ae35)).next;

/**
 * Bốn ấn mời người ở chỗ `who` sau khi qua ải `floor` (1…11; 0: lúc mở màn), cùng mốc cho cả đội. `own`: ấn đang có.
 * Chưa đủ 4 kỹ năng thì có một hoặc hai ấn bấm phím, còn lại tự chạy; đủ rồi thì cả bốn tự chạy. Luôn thuộc ít nhất ba nhóm khác nhau.
 */
export function offers(run: Run, floor: number, who = 0, own: readonly string[] = []): string[] {
  if (floor < 0 || floor >= FLOORS) return [];
  const rand = dice(run, floor, who, 0), all = pool(run, floor, own, []), keys = all.filter((id) => GIFTS[id].manual), autos = all.filter((id) => !GIFTS[id].manual);
  const n = keyed({ took: own }).length >= SKILL_MAX ? 0 : Math.min(keys.length, rand() < 0.5 ? 1 : 2);
  let out: string[] = [];
  for (let i = 0; i < 40; i++) { out = [...shuffle(keys, rand).slice(0, n), ...shuffle(autos, rand).slice(0, 4 - n)]; if (groupsOf(out) >= GROUPS_MIN) break; }
  return shuffle(out, rand);
}
/**
 * Người khác vừa lấy mất ấn ở ô `i`: rút một ấn khác thế vào đúng ô đó. `gone`: mọi ấn đã bị lấy ở lượt chọn này.
 * Vẫn giữ hai luật của lượt mời (ít nhất ba nhóm; một hoặc hai ấn bấm phím khi còn ô phím), rồi mới ưu tiên cùng loại với ấn vừa mất.
 */
export function redraw(run: Run, floor: number, who: number, own: readonly string[], offer: readonly string[], i: number, gone: readonly string[]): string {
  const rest = offer.filter((_, k) => k !== i), was = GIFTS[offer[i]]?.manual, full = keyed({ took: own }).length >= SKILL_MAX;
  const list = shuffle(pool(run, floor, own, gone).filter((id) => !offer.includes(id) && !(full && GIFTS[id].manual)), dice(run, floor, who, gone.length + 1));
  const good = (id: string) => { const l = [...rest, id], keys = l.filter((q) => GIFTS[q].manual).length; return (groupsOf(l) >= GROUPS_MIN ? 2 : 0) + (full || (keys >= 1 && keys <= 2) ? 2 : 0) + (GIFTS[id].manual === was ? 1 : 0); };
  return list.sort((a, b) => good(b) - good(a))[0] ?? '';
}
