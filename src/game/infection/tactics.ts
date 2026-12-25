/**
 * Bot Đại Dịch tự học chiến thuật (người dùng 2026-12-25: "bot người và bot zombie phải biết làm sao để cho phe mình thắng,
 * tự học tự phát triển tìm nhiều chiến thuật hơn"). Chỉ có luật chọn và ghi nhớ, không đụng tới game để test được:
 *
 * - Mỗi phe có một bộ chiến thuật, mỗi chiến thuật là vài con số làm lệch cách bot chọn chỗ / chọn mục tiêu (bots.ts đọc).
 * - Vòng chính chia thành chặng {@link LEARN.segment} giây. Đầu mỗi chặng mỗi phe bốc một chiến thuật: cái nào từng thắng nhiều
 *   thì dễ được bốc, cái ít thử vẫn có cơ hội (Thompson sampling). Hết vòng chấm điểm mọi chặng theo số người giữ được / lây được và phe thắng.
 * - Tự phát triển: sau vài vòng, bộ não lai hai chiến thuật tốt nhất rồi đổi lệch một chút thành chiến thuật mới; cái tự nghĩ nào
 *   thử đủ mà vẫn kém thì bỏ. Chiến thuật gốc không bao giờ mất.
 * - Ngoài ra nhớ: khu nào giữ được lâu (người), khu nào hay có người nấp (zombie), chủng nào lây được nhiều.
 *
 * Học chỉ đổi quyết định. Không đổi máu, sát thương, tốc độ, độ chuẩn, và không cho bot biết điều nó chưa nhìn hay nghe thấy.
 */
import { sampleBeta } from '../../ai/learning';
import { INFECTION_PRIOR } from './tacticsPrior';

/** Chiến thuật của người. Hệ số 1 = như tính cách riêng của từng bot. */
export interface HumanPlan {
  /** Thích chỗ thủ một cửa, thích chỗ cao, thích ở cùng nhau (âm = tản ra). */
  door: number; high: number; crowd: number;
  /** Nhân khoảng cách bắt đầu chạy; > 0,5 ở `roam` thì không tử thủ một chỗ mà đổi chỗ liên tục. */
  danger: number; roam: number;
  /** Dồn đạn vào zombie sắp chết; mét cộng thêm khi lao ra kết liễu bằng dao. */
  finish: number; knife: number;
  /** Con nào đồng đội đang bắn thì "gần" hơn chừng này mét mỗi người (dồn hoả lực; âm = chia nhau mỗi người một con). */
  focus: number;
}
/** Chiến thuật của zombie. */
export interface ZombiePlan {
  /** Mỗi zombie khác đang đuổi cùng người thì mục tiêu đó "xa" thêm chừng này mét (âm = dồn vào một người). */
  spread: number;
  /** Tỉ lệ zombie đi vòng qua khu kề để ép từ nhiều phía. */
  flank: number;
  /** Người có đồng đội đứng quanh thì "xa" thêm chừng này mét mỗi đồng đội (săn người đi lẻ). */
  lone: number;
  /** Đợi đủ chừng này zombie rồi mới cùng xông vào (0–1 = không đợi). */
  gather: number;
  /** Chạy lắt léo khi đang bị bắn: phần lệch ngang so với hướng tới (0 = lao thẳng). */
  weave: number;
  /** Người đã mất huyết thanh (đàn vừa phá) "gần" hơn chừng này mét (âm = ưu tiên phá huyết thanh trước). */
  weak: number;
}
type PlanOf = { human: HumanPlan; zombie: ZombiePlan };
export type TacticSide = keyof PlanOf;
export type TacticPhase = 'early' | 'late';

export const HUMAN_PLANS = {
  hold: { door: 1, high: 1, crowd: 1, danger: 1, roam: 0, finish: 1, knife: 0, focus: 0 },
  fort: { door: 2.2, high: 0.6, crowd: 3, danger: 1, roam: 0, finish: 1.5, knife: 0, focus: -2 },
  high: { door: 0.8, high: 2.4, crowd: 1, danger: 1, roam: 0, finish: 1, knife: 0, focus: 0 },
  scatter: { door: 1.2, high: 1, crowd: -3, danger: 1.1, roam: 0, finish: 1, knife: 0, focus: 0 },
  kite: { door: 0, high: 0.6, crowd: -1, danger: 1.5, roam: 1, finish: 1, knife: 0, focus: 0 },
  hunt: { door: 1, high: 0.8, crowd: 2.5, danger: 0.8, roam: 0, finish: 3, knife: 2, focus: 5 },
} satisfies Record<string, HumanPlan>;
export const ZOMBIE_PLANS = {
  chase: { spread: 2.1, flank: 0.28, lone: 0, gather: 0, weave: 0, weak: 0 },
  swarm: { spread: -1.5, flank: 0.1, lone: 0, gather: 0, weave: 0, weak: 2 },
  split: { spread: 5, flank: 0.3, lone: 0, gather: 0, weave: 0.3, weak: 0 },
  pincer: { spread: 0.5, flank: 0.8, lone: 0, gather: 0, weave: 0.3, weak: 0 },
  loners: { spread: 2, flank: 0.3, lone: 4, gather: 0, weave: 0, weak: 3 },
  siege: { spread: -0.5, flank: 0.3, lone: 0, gather: 3, weave: 0, weak: 0 },
} satisfies Record<string, ZombiePlan>;
/** Tên hiện cho người đọc (script đo, ghi chú). */
export const TACTIC_NAME: Record<string, string> = {
  hold: 'Mỗi người một chỗ quen', fort: 'Tập trung tử thủ', high: 'Chiếm chỗ cao', scatter: 'Tản ra nhiều nơi', kite: 'Chạy vòng thả diều', hunt: 'Dồn đạn, kết liễu bằng dao',
  chase: 'Đuổi người gần nhất', swarm: 'Dồn cả đàn vào một người', split: 'Chia nhau mỗi con một người', pincer: 'Ép từ nhiều phía', loners: 'Săn người đi lẻ', siege: 'Tụ đàn rồi cùng xông',
};
const BASE: { [S in TacticSide]: Record<string, PlanOf[S]> } = { human: HUMAN_PLANS, zombie: ZOMBIE_PLANS };
/** Giới hạn từng con số khi lai / đổi lệch. */
const BOUNDS: { [S in TacticSide]: { [K in keyof PlanOf[S]]: readonly [number, number] } } = {
  human: { door: [0, 3], high: [0, 3], crowd: [-4, 4], danger: [0.6, 1.8], roam: [0, 1], finish: [0.5, 4], knife: [0, 3], focus: [-6, 12] },
  zombie: { spread: [-3, 6], flank: [0, 1], lone: [-2, 6], gather: [0, 4], weave: [0, 1.4], weak: [-5, 8] },
};

export const LEARN = {
  /** Giây mỗi chặng; còn từ chừng này người trở xuống tính là cuối vòng (chiến thuật học riêng). */
  segment: 45, lateHumans: 6,
  /** Trí nhớ tối đa mỗi chiến thuật (lần thử): quá thì phai bớt để theo kịp đối thủ đổi cách chơi. */
  memory: 60,
  /** Số chiến thuật tự nghĩ tối đa mỗi phe, nghĩ thêm sau mỗi chừng này vòng, thử ít nhất chừng này lần mới được bỏ. */
  invented: 4, inventEvery: 4, trial: 10,
  /** Độ đổi lệch khi lai (tỉ lệ của khoảng giới hạn). */
  mutate: 0.18,
  /** Khu giữ được lâu / hay có người nấp cộng tối đa chừng này điểm khi chọn; giây (hoặc lượt) để tin một nửa. */
  areaWeight: 10, areaTrust: 900, heatWeight: 14, areaMemory: 6000,
  /** Chủng zombie: xác suất chọn theo số người lây mỗi mạng, kẹp trong khoảng này để đàn vẫn đủ loại. */
  classRange: [0.5, 1.8], classTrust: 12, classMemory: 200,
} as const;

type Arm = [n: number, sum: number];
export interface TacticStore {
  v: 1;
  rounds: number;
  /** `${phe}:${giai đoạn}:${chiến thuật}` → [số lần thử, tổng điểm 0..1]. */
  arms: Record<string, Arm>;
  /** Chiến thuật tự nghĩ. */
  invented: { human: Record<string, HumanPlan>; zombie: Record<string, ZombiePlan> };
  serial: number;
  /** Khu → [giây người đã giữ, số người bị lây ở đó]. */
  areas: Record<string, Arm>;
  /** Chủng → [số mạng, số người lây được]. */
  classes: Record<string, Arm>;
}
export const TACTICS_KEY = 'diemNong.infectionTactics.v2';
export const emptyStore = (): TacticStore => ({ v: 1, rounds: 0, arms: {}, invented: { human: {}, zombie: {} }, serial: 0, areas: {}, classes: {} });

/** Kinh nghiệm đã lưu trên máy; chưa có thì dùng kinh nghiệm luyện sẵn. */
export function loadTactics(): TacticStore {
  try {
    const s = JSON.parse(localStorage.getItem(TACTICS_KEY) ?? 'null') as TacticStore | null;
    if (s?.v === 1 && s.arms && s.invented?.human && s.invented.zombie && s.areas && s.classes) return s;
  } catch { /* hỏng hoặc bị chặn: dùng bản luyện sẵn */ }
  return structuredClone(INFECTION_PRIOR);
}
export function saveTactics(s: TacticStore) { try { localStorage.setItem(TACTICS_KEY, JSON.stringify(s)); } catch { /* hết chỗ / chế độ riêng tư */ } }

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));
const mean = (a: Arm | undefined) => ((a?.[1] ?? 0) + 0.5) / ((a?.[0] ?? 0) + 1);

export class InfectionTactics {
  human = 'hold';
  zombie = 'chase';
  /** Các chặng đã qua của vòng này, chờ chấm điểm. */
  private log: { phase: TacticPhase; human: string; zombie: string; from: number; to: number }[] = [];
  private phase: TacticPhase = 'early';
  private from = 0;
  private until = 0;

  constructor(readonly store: TacticStore, private rnd: () => number = Math.random) {}

  plans<S extends TacticSide>(side: S): Record<string, PlanOf[S]> { return { ...BASE[side], ...this.store.invented[side] } as Record<string, PlanOf[S]>; }
  get humanPlan(): HumanPlan { return this.store.invented.human[this.human] ?? (HUMAN_PLANS as Record<string, HumanPlan>)[this.human] ?? HUMAN_PLANS.hold; }
  get zombiePlan(): ZombiePlan { return this.store.invented.zombie[this.zombie] ?? (ZOMBIE_PLANS as Record<string, ZombiePlan>)[this.zombie] ?? ZOMBIE_PLANS.chase; }

  /** Bốc chiến thuật: lấy mẫu độ tốt của từng cái, cao nhất thì dùng. */
  choose(side: TacticSide, phase: TacticPhase): string {
    let best = '', score = -Infinity;
    for (const id of Object.keys(this.plans(side))) {
      const [n, sum] = this.store.arms[`${side}:${phase}:${id}`] ?? [0, 0], v = sampleBeta(1 + sum, 1 + n - sum);
      if (v > score) { score = v; best = id; }
    }
    return best;
  }

  /** Đầu vòng (lúc chuẩn bị): người bàn cách thủ trước khi dịch bùng. */
  newRound() { this.log = []; this.phase = 'early'; this.until = 0; this.human = this.choose('human', 'early'); this.zombie = this.choose('zombie', 'early'); }
  /** Bùng dịch: bắt đầu chặng đầu. */
  start(humans: number, elapsed = 0) { this.from = humans; this.until = elapsed + LEARN.segment; }
  /** Gọi mỗi nhịp trong vòng chính. Trả true khi vừa sang chặng mới (hai phe có thể đổi chiến thuật). */
  tick(elapsed: number, humans: number): boolean {
    if (!this.until || (elapsed < this.until && !(this.phase === 'early' && humans <= LEARN.lateHumans))) return false;
    this.close(humans);
    this.phase = humans <= LEARN.lateHumans ? 'late' : 'early';
    this.human = this.choose('human', this.phase);
    this.zombie = this.choose('zombie', this.phase);
    this.start(humans, elapsed);
    return true;
  }
  private close(humans: number) { this.log.push({ phase: this.phase, human: this.human, zombie: this.zombie, from: this.from, to: humans }); }

  /** Hết vòng: chấm điểm mọi chặng. Nửa điểm theo số người giữ được trong chặng, nửa điểm theo phe thắng. */
  endRound(winner: 'human' | 'zombie' | 'draw', humans: number) {
    if (!this.until) return;
    this.close(humans);
    this.until = 0;
    for (const s of this.log) {
      const kept = s.from ? clamp(s.to / s.from, [0, 1]) : 0, won = winner === 'human' ? 1 : winner === 'draw' ? 0.5 : 0, good = 0.5 * kept + 0.5 * won;
      this.score(this.store.arms, `human:${s.phase}:${s.human}`, 1, good, LEARN.memory);
      this.score(this.store.arms, `zombie:${s.phase}:${s.zombie}`, 1, 1 - good, LEARN.memory);
    }
    this.log = [];
    if (++this.store.rounds % LEARN.inventEvery === 0) for (const side of ['human', 'zombie'] as const) this.invent(side);
  }
  private score(o: Record<string, Arm>, k: string, n: number, sum: number, memory: number) {
    const a = (o[k] ??= [0, 0]);
    a[0] += n; a[1] += sum;
    if (a[0] > memory) { a[1] *= memory / a[0]; a[0] = memory; }
  }

  /** Điểm chung của một chiến thuật (cả đầu lẫn cuối vòng). */
  value(side: TacticSide, id: string): { n: number; v: number } {
    const a = this.store.arms[`${side}:early:${id}`] ?? [0, 0], b = this.store.arms[`${side}:late:${id}`] ?? [0, 0];
    return { n: a[0] + b[0], v: mean([a[0] + b[0], a[1] + b[1]]) };
  }
  /** Lai hai chiến thuật tốt nhất rồi đổi lệch. Hết chỗ thì thay cái tự nghĩ kém nhất đã thử đủ. */
  private invent(side: TacticSide) {
    const pool = this.store.invented[side] as unknown as Record<string, Record<string, number>>, ids = Object.keys(pool);
    if (ids.length >= LEARN.invented) {
      const all = Object.keys(this.plans(side)).map((id) => this.value(side, id).v), avg = all.reduce((x, y) => x + y, 0) / all.length;
      const bad = ids.map((id) => ({ id, ...this.value(side, id) })).filter((x) => x.n >= LEARN.trial && x.v < avg).sort((x, y) => x.v - y.v)[0];
      if (!bad) return;
      delete pool[bad.id];
      delete this.store.arms[`${side}:early:${bad.id}`];
      delete this.store.arms[`${side}:late:${bad.id}`];
    }
    const plans = this.plans(side) as unknown as Record<string, Record<string, number>>;
    const [a, b] = Object.keys(plans).sort((x, y) => this.value(side, y).v - this.value(side, x).v);
    const child: Record<string, number> = {}, bounds = BOUNDS[side] as Record<string, readonly [number, number]>;
    for (const k of Object.keys(bounds)) {
      const [lo, hi] = bounds[k], from = this.rnd() < 0.5 ? plans[a][k] : plans[b][k];
      child[k] = +clamp(from + (this.rnd() + this.rnd() - 1) * (hi - lo) * LEARN.mutate, bounds[k]).toFixed(2);
    }
    pool[`new${++this.store.serial}`] = child;
  }

  // ───────── Khu và chủng ─────────

  /** Người giữ một khu thêm `seconds` giây / bị lây ở đó. */
  held(area: string, seconds: number) { this.score(this.store.areas, area, seconds, 0, LEARN.areaMemory); }
  lost(area: string) { (this.store.areas[area] ??= [0, 0])[1]++; }
  /** Điểm cộng cho khu khi người chọn chỗ: giữ lâu mà ít mất người thì dương, tệ hơn trung bình thì âm. */
  areaBonus(area: string): number {
    const a = this.store.areas[area];
    if (!a) return 0;
    let t = 0, l = 0;
    for (const x of Object.values(this.store.areas)) { t += x[0]; l += x[1]; }
    const avg = l / Math.max(1, t);
    if (!avg) return 0;
    // Kéo về trung bình khi còn ít số liệu
    const rate = (a[1] + avg * LEARN.areaTrust) / (a[0] + LEARN.areaTrust);
    return LEARN.areaWeight * clamp(1 - rate / avg, [-1, 1]);
  }
  /** Zombie đi lục: khu nào đàn từng cào được nhiều người thì đáng ghé hơn. */
  heat(area: string): number {
    let top = 0;
    for (const x of Object.values(this.store.areas)) top = Math.max(top, x[1]);
    return top ? LEARN.heatWeight * (this.store.areas[area]?.[1] ?? 0) / top : 0;
  }

  life(cls: string) { this.score(this.store.classes, cls, 1, 0, LEARN.classMemory); }
  infected(cls: string) { (this.store.classes[cls] ??= [0, 0])[1]++; }
  /** Chọn chủng: chủng lây được nhiều thì hay được chọn hơn, nhưng vẫn đủ loại. */
  pickClass<T extends string>(ids: readonly T[]): T {
    let n = 0, s = 0;
    for (const id of ids) { n += this.store.classes[id]?.[0] ?? 0; s += this.store.classes[id]?.[1] ?? 0; }
    const avg = n ? s / n : 0;
    const w = ids.map((id) => { const a = this.store.classes[id] ?? [0, 0]; return avg ? clamp((a[1] + avg * LEARN.classTrust) / (a[0] + LEARN.classTrust) / avg, LEARN.classRange) : 1; });
    let r = this.rnd() * w.reduce((x, y) => x + y, 0);
    for (let i = 0; i < ids.length; i++) if ((r -= w[i]) < 0) return ids[i];
    return ids[ids.length - 1];
  }
}
