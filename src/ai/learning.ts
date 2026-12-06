import { gauss } from '../core/math';
import { BANDIT } from './config';
import type { P } from '../world/mapData';
import type { SiteId } from './types';

/**
 * Bot tự học qua từng vòng (kiểu "máy đánh bạc nhiều tay" — multi-armed bandit):
 * - Mỗi vòng đội chọn một lối đánh (Công) / cách xếp người (Thủ), thắng thua cho điểm lối đó.
 * - Chọn bằng lấy mẫu Thompson: lối hay thắng được chọn nhiều hơn nhưng vẫn thử lối khác.
 * - Hai lớp trí nhớ: kinh nghiệm lâu dài (lưu máy, dùng chung mọi trận, phai dần) và
 *   kinh nghiệm trong trận (riêng từng đội, nặng ký hơn: bắt bài đối thủ đang gặp).
 * - Nhớ điểm đứng giữ nào bên Thủ hạ được nhiều / chết nhiều, góc nào bên Công hay bị bắn chết.
 */

export type AttackStyle = 'default' | 'fake' | 'fast' | 'slow' | 'split';
export type AttackPlay = `${SiteId}-${AttackStyle}`;
export type DefendPlay = 'balanced' | 'stackA' | 'stackB' | 'aggro' | 'passive';

export const ATTACK_PLAYS: AttackPlay[] = ['A-default', 'A-fake', 'A-fast', 'A-slow', 'A-split', 'B-default', 'B-fake', 'B-fast', 'B-slow', 'B-split'];
export const DEFEND_PLAYS: DefendPlay[] = ['balanced', 'stackA', 'stackB', 'aggro', 'passive'];

export const PLAY_NAME: Record<AttackStyle | DefendPlay, string> = {
  default: 'default', fake: 'fake the other site', fast: 'rush', slow: 'slow with a lurker', split: 'split, hit together',
  balanced: '2-1-2 standard', stackA: 'stack A', stackB: 'stack B', aggro: 'aggressive early picks', passive: 'play safe, fall back early',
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
  attack: Record<string, Stat>;
  defend: Record<string, Stat>;
  /** Điểm giữ của Thủ: hạ được (k) / bị hạ (d). Khoá "A:3". */
  holds: Record<string, { k: number; d: number }>;
  /** Chỗ người Thủ đứng bắn chết người Công, theo khu. */
  danger: Record<SiteId, P[]>;
  /** Tuyến đường của Công (khoá "A0"): số vòng đi (n) và số vòng có người chết trước khi ập khu (d). */
  routes?: Record<string, { n: number; d: number }>;
  rounds: number;
}

const KEY = 'diemNong.botLearning.v2';
/** Trí nhớ lâu dài phai dần để theo kịp lối chơi mới. */
const DECAY = 0.97;
/** Trọng số: kinh nghiệm lâu dài / trong trận. */
const W_GLOBAL = 0.5, W_MATCH = 1.6;
const DANGER_MAX = 24;

function empty(): Store { return { v: 1, attack: {}, defend: {}, holds: {}, danger: { A: [], B: [] }, rounds: 0 }; }

let store: Store | null = null;
function load(): Store {
  if (store) return store;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    store = s && s.v === 1 ? { ...empty(), ...s } : empty();
  } catch { store = empty(); }
  return store!;
}
let saveTimer: ReturnType<typeof setTimeout> | null = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try { localStorage.setItem(KEY, JSON.stringify(load())); } catch { /* hết chỗ / chế độ riêng tư */ }
  }, 500);
}

/** Xoá toàn bộ kinh nghiệm bot đã học. */
export function resetLearning() {
  store = empty();
  try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ }
}

/** Số vòng bot đã học (để hiện cho người chơi). */
export function learnedRounds() { return load().rounds; }

/** Lấy mẫu gần đúng từ phân phối Beta(a, b) (đủ dùng để chọn lối chơi). */
function sampleBeta(a: number, b: number) {
  const m = a / (a + b);
  const sd = Math.sqrt((a * b) / ((a + b) ** 2 * (a + b + 1)));
  return m + gauss() * sd;
}

/** Bộ học của một đội trong một trận. */
export class Learner {
  private match: { attack: Record<string, Stat>; defend: Record<string, Stat> } = { attack: {}, defend: {} };
  private matchRoutes: Record<string, { n: number; d: number }> = {};
  private matchHolds: Record<string, { k: number; d: number }> = {};
  private matchDanger: Record<SiteId, P[]> = { A: [], B: [] };

  private score(kind: 'attack' | 'defend', play: string) {
    const g = load()[kind][play] ?? { w: 0, n: 0 };
    const m = this.match[kind][play] ?? { w: 0, n: 0 };
    const a = 1 + g.w * W_GLOBAL + m.w * W_MATCH;
    const b = 1 + (g.n - g.w) * W_GLOBAL + (m.n - m.w) * W_MATCH;
    return sampleBeta(a, b);
  }

  /** Các vòng gần đây trong trận (lối đã chọn, thắng hay không, khu bị đánh, cách thua) — chống bị đoán bài. */
  private history: Record<'attack' | 'defend', RoundNote[]> = { attack: [], defend: [] };

  /** Vòng gần nhất của một phe trong trận (null: chưa có). */
  last(kind: 'attack' | 'defend'): RoundNote | null { return this.history[kind].at(-1) ?? null; }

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
    const g = load()[kind][play] ?? { w: 0, n: 0 };
    const m = this.match[kind][play] ?? { w: 0, n: 0 };
    const n = g.n * W_GLOBAL + m.n * W_MATCH;
    return n < 1.5 ? null : (g.w * W_GLOBAL + m.w * W_MATCH) / n;
  }

  /** Ghi kết quả vòng: reward 0..1, weight: độ tin của vòng (vòng tiết kiệm thua thì ít ý nghĩa). */
  record(kind: 'attack' | 'defend', play: string, reward: number, weight: number, won?: boolean, note: Omit<RoundNote, 'play' | 'won'> = {}) {
    const s = load();
    for (const st of Object.values(s[kind])) { st.w *= DECAY; st.n *= DECAY; }
    const g = s[kind][play] ??= { w: 0, n: 0 };
    g.w += reward * weight; g.n += weight;
    const m = this.match[kind][play] ??= { w: 0, n: 0 };
    m.w += reward * weight; m.n += weight;
    this.history[kind].push({ ...note, play, won: won ?? reward >= 0.999 });
    if (this.history[kind].length > 8) this.history[kind].shift();
    s.rounds++;
    save();
  }

  // ─── Điểm đứng giữ của Thủ ───

  holdKill(key: string) { this.bumpHold(key, 'k'); }
  holdDeath(key: string) { this.bumpHold(key, 'd'); }
  private bumpHold(key: string, f: 'k' | 'd') {
    const s = load();
    (s.holds[key] ??= { k: 0, d: 0 })[f] += 1;
    (this.matchHolds[key] ??= { k: 0, d: 0 })[f] += 1;
    save();
  }
  /** Điểm của một chỗ đứng (cao = hay hạ được, ít chết). Có nhiễu để vẫn thử chỗ khác. */
  holdScore(key: string) {
    const g = load().holds[key] ?? { k: 0, d: 0 };
    const m = this.matchHolds[key] ?? { k: 0, d: 0 };
    const k = 1 + g.k * W_GLOBAL + m.k * W_MATCH, d = 1 + g.d * W_GLOBAL + m.d * W_MATCH;
    return sampleBeta(k, d);
  }

  // ─── Tuyến đường của Công ───

  /** Kết thúc một vòng đi tuyến `idx` tới khu `site`: có người chết trước khi ập khu không. */
  routeResult(site: SiteId, idx: number, died: boolean) {
    const key = `${site}${idx}`;
    const s = load();
    const g = ((s.routes ??= {})[key] ??= { n: 0, d: 0 });
    const m = (this.matchRoutes[key] ??= { n: 0, d: 0 });
    g.n++; m.n++;
    if (died) { g.d++; m.d++; }
    save();
  }
  /** Chọn tuyến: lấy mẫu Thompson theo tỉ lệ đi an toàn tới điểm tập kết. */
  pickRoute(site: SiteId, count: number): number {
    let best = 0, bs = -1;
    for (let i = 0; i < count; i++) {
      const key = `${site}${i}`;
      const g = load().routes?.[key] ?? { n: 0, d: 0 }, m = this.matchRoutes[key] ?? { n: 0, d: 0 };
      const safe = 1 + (g.n - g.d) * W_GLOBAL + (m.n - m.d) * W_MATCH, bad = 1 + g.d * W_GLOBAL + m.d * W_MATCH;
      const v = sampleBeta(safe, bad);
      if (v > bs) { bs = v; best = i; }
    }
    return best;
  }

  // ─── Góc nguy hiểm của Công ───

  danger(site: SiteId, at: P) {
    const s = load();
    for (const list of [s.danger[site], this.matchDanger[site]]) {
      list.push({ x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10 });
      if (list.length > DANGER_MAX) list.shift();
    }
    save();
  }
  /** Góc người Công hay bị bắn chết nhất ở một khu (≥ 2 lần trong bán kính 4 m), null nếu chưa rõ. */
  hotspot(site: SiteId): P | null {
    const pts = [...this.matchDanger[site], ...this.matchDanger[site], ...load().danger[site]];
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
