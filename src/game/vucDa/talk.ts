import type { Character } from '../character';
import { RULES } from './config';
import data from './data/dong_doi.json';
import { LAST_WORDS, type Moment } from './lines';
import type { VucDaMode, VucFx } from './mode';
import type { Step } from './puzzles';
import { FLOORS } from './run';
import type { BossKind, Skill } from './zodiac';

/** Câu bộ đàm: giọng tiếng Anh, chữ tiếng Việt cùng nghĩa. */
export type Line = readonly [en: string, vi: string];
/** Lời đồng đội theo từng boss: đáp bốn câu của boss, báo từng đòn A–F, chỉ điểm yếu từng pha; X, Y là hai đòn boss nào cũng có; `shoot`: câu tiếng Anh cho từng bước phải bắn. */
export const CALLS = data as unknown as Record<BossKind, { reply: readonly Line[]; spot: readonly Line[] } & Record<Exclude<Skill, 'X' | 'Y'>, Line>> & Record<'X' | 'Y', Line> & { shoot: Record<string, string> };
/** Câu báo vật phải bắn ở một bước phá giáp (chữ y như dòng nhắc trên màn hình); null: bước này không phải bắn. */
export const shootLine = (st: Pick<Step, 't' | 'text'> | null | undefined): Line | null => (st?.t === 'shoot' && CALLS.shoot[st.text] ? [CALLS.shoot[st.text], `${st.text}!`] : null);
export const attackLine = (k: BossKind, a: Skill): Line => (a === 'X' || a === 'Y' ? CALLS[a] : CALLS[k][a]);

export const MATE = {
  /** Boss nói một câu mất chừng này giây; đồng đội chờ nó nói xong. */ boss: 2.4,
  /** Đáp boss chậm thêm chừng này giây; boss cuối thì đợi giọng báo thắng trận nói xong. */ reply: 0.4, final: 4,
  /** Báo đòn trước lúc boss chốt vùng đánh chừng này giây; đòn phụ báo rồi thì chỉ thỉnh thoảng nhắc lại, cách câu báo trước ít nhất `gap` giây. */ ahead: 1.2, gap: 6, again: 0.5,
  /** Lộ điểm yếu: chờ giọng dẫn trận nói xong rồi mới chỉ chỗ bắn. */ spot: 1.4,
} as const;
/** Đọc một câu tiếng Anh mất chừng này giây. */
const secs = (en: string) => 0.5 + en.length * 0.055;
interface Waiting { line: Line; at: number; until: number; rank: number; urgent: boolean; still(m: VucDaMode): boolean }
export interface Said { by: Character; en: string; vi: string; urgent: boolean }

/**
 * Đồng đội nói trong trận boss Vượt ải (người dùng 2026-12-29: "đồng đội cũng đáp lại cho thú vị", "boss đánh kiểu gì hay cần bắn gì có radio và voice
 * đồng đội báo"). Chỉ chạy ở máy chủ phòng; mỗi lúc một người nói, không chen lời boss, câu nào hết đúng thì bỏ.
 */
export class MateTalk {
  private queue: Waiting[] = [];
  private free = -1e9;
  private calledAt = -1e9;
  private told = new Set<string>();
  private step = '';
  private intro: BossKind | null = null;
  private last = -1;
  constructor(private readonly rnd: () => number) {}

  private add(line: Line, at: number, wait: number, rank: number, urgent = false, still: Waiting['still'] = () => true) { this.queue.push({ line, at, until: at + wait, rank, urgent, still }); }
  private reply(k: BossKind, i: Moment, at: number) { this.add(CALLS[k].reply[i], at, 6, 0); }

  /** Sự kiện vừa xảy ra ở máy chủ phòng. */
  on(e: VucFx, m: VucDaMode) {
    const b = m.boss, t = m.time;
    if (!b) return;
    if (e.k === 'phase') {
      this.queue = []; this.step = ''; this.free = Math.max(this.free, t + MATE.boss);
      this.reply(b.kind, e.p === 2 ? 2 : 1, t + MATE.boss + MATE.reply);
    } else if (e.k === 'bossDie') {
      this.queue = [];
      this.reply(b.kind, LAST_WORDS, t + RULES.slain + (m.floor === FLOORS ? MATE.final : MATE.reply));
    } else if (e.k === 'expose') {
      this.queue = this.queue.filter((q) => !q.urgent);
      this.add(CALLS[b.kind].spot[b.phase], t + MATE.spot, 4, 2, true, (n) => n.boss?.state === 'exposed');
    } else if (e.k === 'bossTrack') this.attack(b.kind, e.a as Skill, 'ABC'[b.phase] === e.a, t, Math.max(t, b.until - MATE.ahead));
  }
  /** Boss bắt đầu nhắm: báo kiểu đòn và cách né. Lần đầu gặp đòn nào cũng báo, đòn chính thì lần nào cũng báo. */
  private attack(k: BossKind, a: Skill, main: boolean, t: number, at: number) {
    const key = `${k}:${a}`, first = !this.told.has(key);
    if (!first && !main && (t - this.calledAt < MATE.gap || this.rnd() >= MATE.again)) return;
    this.told.add(key); this.calledAt = at;
    this.add(attackLine(k, a), at, 2.5, 1, true, (m) => m.boss?.action === a && m.boss.state !== 'active');
  }

  /** Gọi mỗi nhịp sau khi luật chạy; trả câu cần nói ngay, nếu có. */
  tick(m: VucDaMode): Said | null {
    const b = m.boss, t = m.time;
    if (b?.state === 'intro') { this.intro = b.kind; this.queue = []; this.told.clear(); return null; }
    if (b && this.intro === b.kind) { this.intro = null; this.reply(b.kind, 0, t + MATE.reply); }
    // Tới bước phải bắn vỡ một vật và vật đó đã bắn được: báo một lần
    const st = b && m.phase === 'boss' ? b.puzzle.current : null, key = st && !b!.puzzle.s.wait ? `${b!.phase}:${b!.puzzle.s.step}` : '';
    if (key !== this.step) {
      this.step = key;
      const l = key ? shootLine(st) : null;
      if (l) this.add(l, t, 5, 2, true, (n) => n.boss?.puzzle.current === st);
    }
    if (!this.queue.length) return null;
    this.queue = this.queue.filter((q) => t <= q.until && (t < q.at || q.still(m)));
    if (t < this.free) return null;
    const q = this.queue.filter((x) => t >= x.at).sort((x, y) => y.rank - x.rank)[0], by = q && this.speaker(m);
    if (!q || !by) return null;
    this.queue.splice(this.queue.indexOf(q), 1);
    this.free = t + secs(q.line[0]); this.last = by.id;
    return { by, en: q.line[0], vi: q.line[1], urgent: q.urgent };
  }
  /** Một bot đang đứng; ưu tiên người không bị boss nhắm và không phải người vừa nói. */
  private speaker(m: VucDaMode): Character | null {
    const cost = (c: Character) => (c.id === m.boss?.target ? 2 : 0) + (c.id === this.last ? 1 : 0) + this.rnd();
    return m.up().filter((c) => !c.human).map((c) => ({ c, k: cost(c) })).sort((x, y) => x.k - y.k)[0]?.c ?? null;
  }
}
