import { gauss } from '../core/math';
import { BANDIT, ECO } from './config';
import { MAPS, type P } from '../world/mapData';
import type { MapId } from '../world/mapData';
import type { SiteId } from './types';
import { BOT_DECISIONS_KEY } from './store';

/**
 * Bot tự học qua từng vòng (kiểu "máy đánh bạc nhiều tay" — multi-armed bandit):
 * - Mỗi vòng đội chọn một lối đánh (Công) / cách xếp người (Thủ), thắng thua cho điểm lối đó.
 * - Chọn bằng lấy mẫu Thompson: lối hay thắng được chọn nhiều hơn nhưng vẫn thử lối khác.
 * - Hai lớp trí nhớ: kinh nghiệm lâu dài (lưu máy, dùng chung mọi trận, phai dần) và
 *   kinh nghiệm trong trận (riêng từng đội, nặng ký hơn: bắt bài đối thủ đang gặp).
 * - Nhớ điểm đứng giữ nào bên Thủ hạ được nhiều / chết nhiều, góc nào bên Công hay bị bắn chết.
 * - Nhớ force hay eco thắng nhiều hơn ở từng mức tiền, và Thủ hay ném khói lên bom rồi gỡ không.
 */

export type AttackStyle = 'default' | 'fake' | 'fast' | 'slow' | 'split';
export type AttackPlay = `${SiteId}-${AttackStyle}`;
export type DefendPlay = 'balanced' | `stack${SiteId}` | 'aggro' | 'passive';

const STYLES: AttackStyle[] = ['default', 'fake', 'fast', 'slow', 'split'];
/** Các lối đánh của phe Công trên bản đồ có các khu `sites`. */
export const attackPlays = (sites: SiteId[]): AttackPlay[] => sites.flatMap((s) => STYLES.map((st) => `${s}-${st}` as AttackPlay));
/** Các cách xếp người của phe Thủ trên bản đồ có các khu `sites`. */
export const defendPlays = (sites: SiteId[]): DefendPlay[] => ['balanced', ...sites.map((s) => `stack${s}` as DefendPlay), 'aggro', 'passive'];
export const ATTACK_PLAYS: AttackPlay[] = attackPlays(['A', 'B']);
export const DEFEND_PLAYS: DefendPlay[] = defendPlays(['A', 'B']);

export const PLAY_NAME: Record<AttackStyle | DefendPlay, string> = {
  default: 'default', fake: 'fake the other site', fast: 'rush', slow: 'slow with a lurker', split: 'split, hit together',
  balanced: '2-1-2 standard', stackA: 'stack A', stackB: 'stack B', stackC: 'stack C', aggro: 'aggressive early picks', passive: 'play safe, fall back early',
};

interface Stat { w: number; n: number }
/** Ghi chép một vòng trong trận. */
export interface RoundNote {
  play: string;
  won: boolean;
  /** Khu bị đánh / đặt bom (null: không rõ, vd. Công chết hết trước khi vào khu). */
  site?: SiteId | null;
  /** Cách vòng kết thúc (elimination, bomb, defuse, time). */
  reason?: string;
  /** Bom đã được đặt. */
  planted?: boolean;
}
interface Store {
  v: 1;
  /** Một mẫu cho mỗi vòng, chỉ phe Công ghi. Dùng kết quả thật, tách khỏi điểm thưởng. */
  attackResults?: number[];
  reactionBiasMs?: number;
  attack: Record<string, Stat>;
  defend: Record<string, Stat>;
  /** Điểm giữ của Thủ: hạ được (k) / bị hạ (d). Khoá "A:3". */
  holds: Record<string, { k: number; d: number }>;
  /** Chỗ người Thủ đứng bắn chết người Công, theo khu. */
  danger: Record<SiteId, P[]>;
  /** Tuyến đường của Công (khoá "A0"): số vòng đi (n) và số vòng có người chết trước khi ập khu (d). */
  routes?: Record<string, { n: number; d: number }>;
  /** Kết quả mua: khoá "attack|next|mid|force" → thắng (w) / số vòng (n). Force chấm vòng đó, eco chấm vòng full buy sau. */
  buys?: Record<string, Stat>;
  /** Vòng Công đã đặt bom: số vòng (n) và số vòng Thủ ném khói phủ bom để gỡ (s). */
  smokeDef?: { s: number; n: number };
  rounds: number;
}

const KEY = 'diemNong.botLearning.v2';
/** Trí nhớ lâu dài phai dần để theo kịp lối chơi mới. */
const DECAY = 0.97;
// Giá trị khởi tạo (ms) ước lượng từ mô phỏng 5v5, trước khi có lịch sử trên máy.
const INITIAL_BIAS: Record<MapId, number> = { hue: 120, ha_noi: 45, sai_gon: 115, da_nang: 120, sa_pa: 45, co_lang: 45, khe_vong: 45, truong_ban: 45 };
const MAX_BIAS_MS = 200;
/** Trọng số: kinh nghiệm lâu dài / trong trận. */
const W_GLOBAL = 0.5, W_MATCH = 1.6;
const DANGER_MAX = 24;

function empty(): Store { return { v: 1, attack: {}, defend: {}, holds: {}, danger: { A: [], B: [], C: [] }, rounds: 0 }; }

/**
 * Kinh nghiệm lâu dài lưu riêng từng bản đồ: chỗ giữ ("A:2"), tuyến đường ("A0"), góc nguy hiểm (toạ độ) chỉ có
 * nghĩa trên đúng bản đồ đó. Phố Chợ giữ khóa cũ (không mất kinh nghiệm đã học).
 */
// Huế v4 (2026-12-12) đổi hết vị trí → khoá mới, bỏ kinh nghiệm cũ theo vị trí bản trước
const keyOf = (map: MapId) => (map === 'hue' ? `${KEY}.hue4` : `${KEY}.${map}`);
const stores = new Map<MapId, Store>();
function load(map: MapId): Store {
  let st = stores.get(map);
  if (st) return st;
  try {
    const s = JSON.parse(localStorage.getItem(keyOf(map)) ?? 'null');
    st = s && s.v === 1 ? { ...empty(), ...s } : empty();
  } catch { st = empty(); }
  stores.set(map, st!);
  return st!;
}
const saveTimers = new Map<MapId, ReturnType<typeof setTimeout>>();
function save(map: MapId) {
  if (saveTimers.has(map)) return;
  saveTimers.set(map, setTimeout(() => {
    saveTimers.delete(map);
    try { localStorage.setItem(keyOf(map), JSON.stringify(load(map))); } catch { /* hết chỗ / chế độ riêng tư */ }
  }, 500));
}

/** Xoá toàn bộ kinh nghiệm bot đã học (mọi bản đồ): lối chơi, từng quyết định, hồ sơ đối thủ. */
export function resetLearning() {
  for (const m of MAPS.map((x) => x.id)) {
    stores.set(m, empty());
    try { localStorage.removeItem(keyOf(m)); localStorage.removeItem(`diemNong.opponents.v1.${m}`); localStorage.removeItem(`diemNong.deathMap.v1.${m}`); } catch { /* bỏ qua */ }
  }
  try {
    localStorage.removeItem('diemNong.infectionTactics.v2');
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && (key === BOT_DECISIONS_KEY || key.startsWith(`${BOT_DECISIONS_KEY}:`))) localStorage.removeItem(key);
    }
  } catch { /* bỏ qua */ }
}


/** Lấy mẫu gần đúng từ phân phối Beta(a, b) (đủ dùng để chọn lối chơi). */
export function sampleBeta(a: number, b: number) {
  const m = a / (a + b);
  const sd = Math.sqrt((a * b) / ((a + b) ** 2 * (a + b + 1)));
  return m + gauss() * sd;
}

/** Bộ học của một đội trong một trận. */
export class Learner {
  /** map: bản đồ đang chơi (kinh nghiệm lâu dài đọc / ghi theo bản đồ này). */
  constructor(readonly map: MapId = 'hue') {}

  /** Mức ưu tiên kinh nghiệm cho phe yếu hơn theo lịch sử bản đồ. */
  support(kind: 'attack' | 'defend') {
    const results = load(this.map).attackResults;
    if (!results || results.length < 24) return 0;
    const margin = results.reduce((sum, win) => sum + win - 0.5, 0);
    const deficit = (kind === 'attack' ? -margin : margin) / (results.length + 24);
    return Math.min(1, Math.max(0, (deficit - 0.03) / 0.1));
  }

  /** Hiệu chỉnh đối xứng, chỉ cho tương tác giữa bot với bot. */
  reactionOffset(kind: 'attack' | 'defend') {
    const ms = load(this.map).reactionBiasMs ?? INITIAL_BIAS[this.map];
    return (kind === 'attack' ? ms : -ms) / 1000;
  }

  private match: { attack: Record<string, Stat>; defend: Record<string, Stat> } = { attack: {}, defend: {} };
  private matchRoutes: Record<string, { n: number; d: number }> = {};
  private matchHolds: Record<string, { k: number; d: number }> = {};
  private matchDanger: Record<SiteId, P[]> = { A: [], B: [], C: [] };

  private score(kind: 'attack' | 'defend', play: string) {
    const g = load(this.map)[kind][play] ?? { w: 0, n: 0 };
    const m = this.match[kind][play] ?? { w: 0, n: 0 };
    const a = 1 + g.w * W_GLOBAL + m.w * W_MATCH;
    const b = 1 + (g.n - g.w) * W_GLOBAL + (m.n - m.w) * W_MATCH;
    const sample = sampleBeta(a, b);
    // Khi phe này yếu, giảm nhiễu chọn bài nhưng luôn giữ cơ hội khám phá.
    return sample + this.support(kind) * 0.55 * (a / (a + b) - sample);
  }

  /** Các vòng gần đây trong trận (lối đã chọn, thắng hay không, khu bị đánh, cách thua) — chống bị đoán bài. */
  private history: Record<'attack' | 'defend', RoundNote[]> = { attack: [], defend: [] };

  /** Vòng gần nhất của một phe trong trận (null: chưa có). */
  last(kind: 'attack' | 'defend'): RoundNote | null { return this.history[kind].at(-1) ?? null; }

  /** Dự đoán từ chuỗi khu đã xác nhận. Không nối hai lần thấy qua một vòng mất dấu. */
  nextSite(): SiteId | null {
    const recent = this.history.defend;
    const last = recent.at(-1)?.site;
    if (!last) return null;
    const tally = new Map<SiteId, number>();
    let total = 0, samples = 0;
    for (let i = 1; i < recent.length; i++) {
      const site = recent[i].site;
      if (recent[i - 1].site !== last || !site) continue;
      const weight = 0.8 ** (recent.length - 1 - i);
      tally.set(site, (tally.get(site) ?? 0) + weight);
      total += weight;
      samples++;
    }
    if (samples < 2) return null;
    for (const [site, weight] of tally) if (weight >= total * 0.75) return site;
    return null;
  }

  /**
   * Thua BANDIT.lossStreak vòng liên tiếp (cùng phe, trong trận) → trả về các vòng thua đó: vòng sau phải
   * đổi sang lối khác, không lặp lại lối của các vòng ấy. Null nếu không phải đổi.
   */
  lostStreak(kind: 'attack' | 'defend'): RoundNote[] | null {
    const t = this.history[kind].slice(-BANDIT.lossStreak);
    return t.length === BANDIT.lossStreak && t.every((r) => !r.won) ? t : null;
  }

  /**
   * Chọn lối chơi (Thompson sampling); prior: điểm cộng thêm theo suy luận sẵn có (vd. thói quen địch).
   * - Không dùng một lối quá BANDIT.maxRepeat vòng liên tiếp, trừ khi lối đó thắng cả các vòng ấy.
   * - Thua BANDIT.lossStreak vòng liên tiếp → cấm hẳn các lối của những vòng thua đó (bắt buộc đổi bài).
   * - ban: điều kiện cấm thêm (vd. Công thua 2 lần cùng một khu → cấm cả khu đó).
   * Nếu cấm hết thì bỏ bớt luật cấm theo thứ tự ngược lại.
   */
  choose<T extends string>(kind: 'attack' | 'defend', plays: T[], prior: Partial<Record<T, number>> = {}, ban?: (p: T) => boolean): T {
    const h = this.history[kind];
    const rep = h.slice(-BANDIT.maxRepeat);
    const repeated = rep.length === BANDIT.maxRepeat && rep.every((r) => r.play === rep[0].play) && !rep.every((r) => r.won) ? rep[0].play : null;
    const lost = new Set((this.lostStreak(kind) ?? []).map((r) => r.play));
    const rules: ((p: T) => boolean)[] = [(p) => p === repeated, (p) => lost.has(p), ...(ban ? [ban] : [])];
    let pool = plays;
    for (let n = rules.length; n >= 0; n--) {
      pool = plays.filter((p) => !rules.slice(0, n).some((r) => r(p)));
      if (pool.length) break;
    }
    let best = pool[0], bs = -Infinity;
    for (const p of pool) {
      const s = this.score(kind, p) + (prior[p] ?? 0);
      if (s > bs) { bs = s; best = p; }
    }
    return best;
  }

  /** Tỉ lệ thắng ước tính của một lối (để bot nói lý do chọn). */
  rate(kind: 'attack' | 'defend', play: string) {
    const g = load(this.map)[kind][play] ?? { w: 0, n: 0 };
    const m = this.match[kind][play] ?? { w: 0, n: 0 };
    const n = g.n * W_GLOBAL + m.n * W_MATCH;
    return n < 1.5 ? null : (g.w * W_GLOBAL + m.w * W_MATCH) / n;
  }

  /** Ghi kết quả vòng: reward 0..1, weight: độ tin của vòng (vòng tiết kiệm thua thì ít ý nghĩa). */
  record(kind: 'attack' | 'defend', play: string, reward: number, weight: number, won?: boolean, note: Omit<RoundNote, 'play' | 'won'> = {}) {
    const s = load(this.map);
    if (kind === 'attack' && won !== undefined) {
      const results = s.attackResults ??= [];
      results.push(Number(won));
      // Hiệu chỉnh chậm theo kết quả. Không tích lũy vượt ngưỡng khi thắng liên tiếp.
      const next = (s.reactionBiasMs ?? INITIAL_BIAS[this.map]) + (won ? 7 : -7);
      s.reactionBiasMs = Math.max(-MAX_BIAS_MS, Math.min(MAX_BIAS_MS, next));
      if (results.length > 96) results.shift();
    }
    for (const st of Object.values(s[kind])) { st.w *= DECAY; st.n *= DECAY; }
    const g = s[kind][play] ??= { w: 0, n: 0 };
    g.w += reward * weight; g.n += weight;
    const m = this.match[kind][play] ??= { w: 0, n: 0 };
    m.w += reward * weight; m.n += weight;
    this.history[kind].push({ ...note, play, won: won ?? reward >= 0.999 });
    if (this.history[kind].length > 8) this.history[kind].shift();
    s.rounds++;
    save(this.map);
  }

  // ─── Tiền: force hay eco ───

  private matchBuys: Record<string, Stat> = {};

  /**
   * Ca lưỡng lự force / eco: lấy mẫu Thompson từ kinh nghiệm (lâu dài + trong trận), bắt đầu nghiêng theo luật
   * (ruleMode được ECO.learnRounds vòng ảo thắng 55%). Trả về lựa chọn.
   */
  chooseBuy(side: 'attack' | 'defend', key: string, ruleMode: 'force' | 'eco'): 'force' | 'eco' {
    const s = load(this.map).buys ?? {};
    const pick = (mode: 'force' | 'eco') => {
      const k = `${side}|${key}|${mode}`;
      const g = s[k] ?? { w: 0, n: 0 }, m = this.matchBuys[k] ?? { w: 0, n: 0 };
      const rn = ECO.learnRounds, rw = rn * (mode === ruleMode ? 0.55 : 0.45);
      return sampleBeta(1 + rw + g.w * W_GLOBAL + m.w * W_MATCH, 1 + (rn - rw) + (g.n - g.w) * W_GLOBAL + (m.n - m.w) * W_MATCH);
    };
    return pick('force') >= pick('eco') ? 'force' : 'eco';
  }

  /** Ghi kết quả một lựa chọn mua (force: vòng đó thắng không; eco: vòng full buy kế tiếp thắng không). */
  recordBuy(side: 'attack' | 'defend', key: string, mode: 'force' | 'eco', won: boolean) {
    const s = load(this.map);
    const buys = s.buys ??= {};
    for (const st of Object.values(buys)) { st.w *= DECAY; st.n *= DECAY; }
    const k = `${side}|${key}|${mode}`;
    for (const t of [buys, this.matchBuys]) { const st = t[k] ??= { w: 0, n: 0 }; st.w += won ? 1 : 0; st.n += 1; }
    save(this.map);
  }

  /** Tỉ lệ thắng đã học của một lựa chọn mua (null: chưa đủ dữ liệu) — để bot nói lý do. */
  buyRate(side: 'attack' | 'defend', key: string, mode: 'force' | 'eco'): number | null {
    const k = `${side}|${key}|${mode}`;
    const g = load(this.map).buys?.[k] ?? { w: 0, n: 0 }, m = this.matchBuys[k] ?? { w: 0, n: 0 };
    const n = g.n * W_GLOBAL + m.n * W_MATCH;
    return n < 1.5 ? null : (g.w * W_GLOBAL + m.w * W_MATCH) / n;
  }

  // ─── Thủ khói bom rồi gỡ ───

  private matchSmokeDef = { s: 0, n: 0 };

  /** Cuối một vòng Công đặt được bom: Thủ có ném khói phủ bom không. */
  noteSmokeDefuse(smoked: boolean) {
    const s = load(this.map);
    const st = s.smokeDef ??= { s: 0, n: 0 };
    st.s = st.s * DECAY + (smoked ? 1 : 0); st.n = st.n * DECAY + 1;
    this.matchSmokeDef.s += smoked ? 1 : 0; this.matchSmokeDef.n += 1;
    save(this.map);
  }

  /** Thủ hay khói bom rồi gỡ cỡ nào (0..1; ít dữ liệu thì kéo về 0,3). */
  smokeDefuseHabit(): number {
    const g = load(this.map).smokeDef ?? { s: 0, n: 0 }, m = this.matchSmokeDef;
    const s = g.s * W_GLOBAL + m.s * W_MATCH, n = g.n * W_GLOBAL + m.n * W_MATCH;
    return (s + 0.6) / (n + 2);
  }

  // ─── Điểm đứng giữ của Thủ ───

  holdKill(key: string) { this.bumpHold(key, 'k'); }
  holdDeath(key: string) { this.bumpHold(key, 'd'); }
  private bumpHold(key: string, f: 'k' | 'd') {
    const s = load(this.map);
    (s.holds[key] ??= { k: 0, d: 0 })[f] += 1;
    (this.matchHolds[key] ??= { k: 0, d: 0 })[f] += 1;
    save(this.map);
  }
  /** Điểm của một chỗ đứng (cao = hay hạ được, ít chết). Có nhiễu để vẫn thử chỗ khác. */
  holdScore(key: string) {
    const g = load(this.map).holds[key] ?? { k: 0, d: 0 };
    const m = this.matchHolds[key] ?? { k: 0, d: 0 };
    const k = 1 + g.k * W_GLOBAL + m.k * W_MATCH, d = 1 + g.d * W_GLOBAL + m.d * W_MATCH;
    return sampleBeta(k, d);
  }

  // ─── Tuyến đường của Công ───

  /** Kết thúc một vòng đi tuyến `idx` tới khu `site`: có người chết trước khi ập khu không. */
  routeResult(site: SiteId, idx: number, died: boolean) {
    const key = `${site}${idx}`;
    const s = load(this.map);
    const g = ((s.routes ??= {})[key] ??= { n: 0, d: 0 });
    const m = (this.matchRoutes[key] ??= { n: 0, d: 0 });
    g.n++; m.n++;
    if (died) { g.d++; m.d++; }
    save(this.map);
  }
  /** Tỉ lệ đi an toàn tới điểm tập kết của một tuyến (kỳ vọng, 0..1; chưa có dữ liệu = 0,5). */
  routeSafety(site: SiteId, idx: number): number {
    const key = `${site}${idx}`;
    const g = load(this.map).routes?.[key] ?? { n: 0, d: 0 }, m = this.matchRoutes[key] ?? { n: 0, d: 0 };
    const safe = 1 + (g.n - g.d) * W_GLOBAL + (m.n - m.d) * W_MATCH, bad = 1 + g.d * W_GLOBAL + m.d * W_MATCH;
    return safe / (safe + bad);
  }
  /** Chọn tuyến: lấy mẫu Thompson theo tỉ lệ đi an toàn tới điểm tập kết. */
  pickRoute(site: SiteId, count: number): number {
    let best = 0, bs = -1;
    for (let i = 0; i < count; i++) {
      const key = `${site}${i}`;
      const g = load(this.map).routes?.[key] ?? { n: 0, d: 0 }, m = this.matchRoutes[key] ?? { n: 0, d: 0 };
      const safe = 1 + (g.n - g.d) * W_GLOBAL + (m.n - m.d) * W_MATCH, bad = 1 + g.d * W_GLOBAL + m.d * W_MATCH;
      const v = sampleBeta(safe, bad);
      if (v > bs) { bs = v; best = i; }
    }
    return best;
  }

  // ─── Góc nguy hiểm của Công ───

  danger(site: SiteId, at: P) {
    const s = load(this.map);
    for (const list of [s.danger[site] ??= [], this.matchDanger[site]]) {
      list.push({ x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10 });
      if (list.length > DANGER_MAX) list.shift();
    }
    save(this.map);
  }
  /** Góc người Công hay bị bắn chết nhất ở một khu (≥ 2 lần trong bán kính 4 m), null nếu chưa rõ. */
  hotspot(site: SiteId): P | null {
    const pts = [...this.matchDanger[site], ...this.matchDanger[site], ...(load(this.map).danger[site] ?? [])];
    let best: P | null = null, bn = 1;
    for (const p of pts) {
      const n = pts.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 4).length;
      if (n > bn) { bn = n; best = p; }
    }
    return best;
  }
}

/**
 * Điểm thưởng của một vòng (§10.1): thắng 1,0 + 0,3 × (số địch hạ − số đồng đội chết)/5
 * + 0,2 nếu đặt được bom (Công) / gỡ được bom (Thủ); kẹp trong 0..1.
 */
export function roundReward(won: boolean, enemyDead: number, allyDead: number, objective: boolean): number {
  const r = (won ? 1 : 0) + 0.3 * (enemyDead - allyDead) / 5 + (objective ? 0.2 : 0);
  return Math.min(1, Math.max(0, r));
}
