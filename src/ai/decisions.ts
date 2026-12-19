import { DECISION_LEARN } from './config';
import { sampleBeta } from './learning';
import { BOT_DECISIONS_KEY, debouncedSave, readJson, type KV } from './store';

/**
 * Bot học từng quyết định nhỏ trong lúc đánh (bổ sung cho learning.ts vốn chỉ chấm điểm cả vòng):
 * - chase: mất dấu địch → đuổi theo (push) hay đứng canh (hold).
 * - fallback: thế yếu → lùi về đồng đội (retreat) hay đánh tiếp (fight).
 * - investigate: nghe tiếng súng gần → đi tìm (go) hay giữ chỗ (stay).
 * - smokeDefuse: (Công) khói phủ bom, địch đang gỡ → đứng ngoài xả vào khói (spray) hay đi vào tìm (walk).
 *
 * Mỗi lần chọn ghi lại tình huống (phe, máu, thế quân, loại súng). Trong DECISION_LEARN.window giây sau đó:
 * bot hạ được địch → lựa chọn được 1 điểm; bot bị hạ → 0; không có gì → điểm trung tính của lựa chọn đó.
 * Lần sau gặp tình huống giống thế, bot nghiêng về lựa chọn từng có kết quả tốt (lấy mẫu Thompson),
 * khởi đầu nghiêng theo luật sẵn có nên khi chưa học gì bot vẫn chơi gần như cũ.
 * Mỗi bot lưu và chấm điểm các lựa chọn của mình. Kinh nghiệm cũ là điểm khởi đầu cho hồ sơ mới.
 */
export type DecisionKind = 'chase' | 'fallback' | 'investigate' | 'smokeDefuse';

export interface DecisionCtx {
  side: 'attack' | 'defend';
  hp: number;
  /** Số người sống đội mình − đội địch. */
  advantage: number;
  /** Loại súng chính đang có (rifle, smg, sniper…; không có thì pistol). */
  weapon: string;
}

interface Stat { w: number; n: number }
interface Pending { decision: DecisionKind; keys: string[]; action: string; until: number }
interface Store { v: 1; s: Record<string, Stat> }

/** Khóa tình huống chi tiết và thô (chỉ phe + thế quân) của một quyết định. */
export function ctxKeys(d: DecisionKind, c: DecisionCtx): [string, string] {
  const hp = c.hp >= 60 ? 'H' : c.hp >= 30 ? 'M' : 'L';
  const adv = c.advantage < 0 ? '-' : c.advantage > 0 ? '+' : '0';
  return [`${d}|${c.side}|${adv}|${hp}|${c.weapon}`, `${d}|${c.side}|${adv}`];
}

export class DecisionLearner {
  private stats: Record<string, Stat>;
  private pending = new Map<number, Pending[]>();
  private nextAsk = new Map<string, number>();
  private save: () => void;

  /** kv: kho lưu (null = chỉ nhớ trong bộ nhớ). */
  constructor(private kv: KV | null = null, private key = BOT_DECISIONS_KEY) {
    const st = readJson<Store>(kv, key)
      ?? (key !== BOT_DECISIONS_KEY ? readJson<Store>(kv, BOT_DECISIONS_KEY) : null);
    this.stats = st && st.v === 1 ? st.s : {};
    this.save = debouncedSave(kv, key, () => ({ v: 1, s: this.stats } satisfies Store));
  }

  forBot(team: string, name: string) {
    return new DecisionLearner(this.kv, `${BOT_DECISIONS_KEY}:${JSON.stringify([team, name])}`);
  }

  /** Bot `id` được hỏi lại quyết định này chưa (mỗi loại cách nhau DECISION_LEARN.cooldown giây). */
  canAsk(id: number, d: DecisionKind, t: number) { return t >= (this.nextAsk.get(`${id}|${d}`) ?? -Infinity); }

  /**
   * Chọn giữa `yes` và `no`; ruleYes: luật sẵn có khuyên `yes`. Ghi lại lựa chọn để chấm điểm sau.
   * Trả về true nếu chọn `yes`.
   */
  decide(id: number, d: DecisionKind, ctx: DecisionCtx, t: number, yes: string, no: string, ruleYes: boolean): boolean {
    const keys = ctxKeys(d, ctx);
    const pick = this.score(keys, yes, ruleYes) >= this.score(keys, no, !ruleYes) ? yes : no;
    this.nextAsk.set(`${id}|${d}`, t + DECISION_LEARN.cooldown);
    const list = this.pending.get(id) ?? [];
    list.push({ decision: d, keys, action: pick, until: t + DECISION_LEARN.window });
    this.pending.set(id, list);
    return pick === yes;
  }

  /** Mẫu điểm của một lựa chọn: kinh nghiệm chi tiết + thô + vòng ảo theo luật. */
  private score(keys: string[], action: string, ruleFavors: boolean) {
    const { ruleN, ruleShare, coarseWeight } = DECISION_LEARN;
    const f = this.stats[`${keys[0]}|${action}`] ?? { w: 0, n: 0 };
    const c = this.stats[`${keys[1]}|${action}`] ?? { w: 0, n: 0 };
    const rw = ruleN * (ruleFavors ? ruleShare : 1 - ruleShare);
    const w = f.w + c.w * coarseWeight + rw;
    const n = f.n + c.n * coarseWeight + ruleN;
    return sampleBeta(1 + w, 1 + n - w);
  }

  /** Bot `id` vừa hạ được địch: các lựa chọn còn trong hạn của nó được 1 điểm. */
  kill(id: number, t: number) { this.resolve(id, t, () => 1); }
  /** Bot `id` vừa bị hạ: các lựa chọn còn trong hạn được 0 điểm. */
  death(id: number, t: number) { this.resolve(id, t, () => 0); }

  /** Hết hạn mà không có gì xảy ra: điểm trung tính. Gọi đều đặn (vd. 2 lần/giây). */
  tick(t: number) {
    for (const [id, list] of this.pending) {
      const done = list.filter((p) => t > p.until);
      if (!done.length) continue;
      for (const p of done) this.record(p, DECISION_LEARN.neutral[p.action] ?? 0.5);
      const rest = list.filter((p) => t <= p.until);
      if (rest.length) this.pending.set(id, rest); else this.pending.delete(id);
    }
  }

  /** Vòng mới: bỏ các lựa chọn đang chờ (không chấm điểm). */
  newRound() { this.pending.clear(); this.nextAsk.clear(); }

  private resolve(id: number, t: number, reward: () => number) {
    const list = this.pending.get(id);
    if (!list) return;
    for (const p of list) if (t <= p.until) this.record(p, reward());
    this.pending.delete(id);
  }

  private record(p: Pending, reward: number) {
    for (const st of Object.values(this.stats)) { st.w *= DECISION_LEARN.decay; st.n *= DECISION_LEARN.decay; }
    for (const k of p.keys) {
      const st = this.stats[`${k}|${p.action}`] ??= { w: 0, n: 0 };
      st.w += reward; st.n += 1;
    }
    this.save();
  }

  /** Điểm trung bình đã học của một lựa chọn trong tình huống (null: chưa có dữ liệu). */
  rate(d: DecisionKind, ctx: DecisionCtx, action: string): number | null {
    const st = this.stats[`${ctxKeys(d, ctx)[0]}|${action}`];
    return st && st.n >= 1 ? st.w / st.n : null;
  }

  /** Số lựa chọn đang chờ chấm điểm của bot `id` (để test / gỡ lỗi). */
  pendingOf(id: number) { return this.pending.get(id)?.length ?? 0; }

  /** Quên hết (nút xoá kinh nghiệm). */
  reset() { this.stats = {}; this.pending.clear(); this.kv?.remove(this.key); }
}
