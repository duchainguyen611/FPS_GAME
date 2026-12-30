import type { Character } from '../character';
import { RULES } from './config';
import data from './data/dong_doi.json';
import { SCENES } from './cutscene';
import { LAST_WORDS, TAUNTS, bossLine, lineSecs, tauntLine, type Cue, type Moment } from './lines';
import type { VucDaMode, VucFx } from './mode';
import type { Step } from './puzzles';
import { mainOf } from './moves';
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
  /** Đáp boss chậm thêm chừng này giây; boss cuối thì đợi giọng báo thắng trận nói xong. */ reply: 0.4, final: 4,
  /** Báo đòn trước lúc boss chốt vùng đánh chừng này giây; đòn phụ báo rồi thì chỉ thỉnh thoảng nhắc lại, cách câu báo trước ít nhất `gap` giây. */ ahead: 1.2, gap: 6, again: 0.5,
  /** Lộ điểm yếu: chờ giọng dẫn trận nói xong rồi mới chỉ chỗ bắn. */ spot: 1.4,
} as const;
/** Đọc một câu tiếng Anh mất chừng này giây. */
const secs = (en: string) => 0.5 + en.length * 0.055;
/** Câu ra mắt của boss nói xong lúc nào, tính từ đầu phim ra mắt. */
export const openEnd = (k: BossKind) => (SCENES[k].beats.find((q) => q.k === 'roar')?.at ?? 0) + lineSecs(bossLine(k, 0));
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

  /** Đang có đồng đội nói, hoặc đang nhường boss nói. */
  busy(t: number) { return t < this.free; }

  /** Sự kiện vừa xảy ra ở máy chủ phòng. */
  on(e: VucFx, m: VucDaMode) {
    const b = m.boss, t = m.time;
    if (!b) return;
    if (e.k === 'bossSay') this.free = Math.max(this.free, t + lineSecs(tauntLine(b.kind, e.c as Cue, e.i as number)));
    else if (e.k === 'phase') {
      const i = e.p === 2 ? 2 : 1, end = t + lineSecs(bossLine(b.kind, i));   // boss đang nói câu sang pha
      this.queue = []; this.step = ''; this.free = Math.max(this.free, end); this.reply(b.kind, i, end + MATE.reply);
    } else if (e.k === 'bossDie') {
      this.queue = []; this.free = t + lineSecs(bossLine(b.kind, LAST_WORDS));
      this.reply(b.kind, LAST_WORDS, Math.max(this.free, t + RULES.slain) + (m.floor === FLOORS ? MATE.final : MATE.reply));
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
    if (b?.state === 'intro') { this.intro = b.kind; this.queue = []; this.told.clear(); this.free = t - b.introT + openEnd(b.kind); return null; }
    if (b && this.intro === b.kind) { this.intro = null; this.reply(b.kind, 0, Math.max(t, this.free) + MATE.reply); }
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

export const BOSS = {
  /** Hai câu của boss cách nhau ít nhất chừng này giây, tính từ lúc nói xong câu trước (người dùng 2026-12-30: "voice của boss không được liên tục"). */ gap: 14,
  /** Đòn phụ báo rất nhanh nên boss nói trước lúc ra chiêu từng này giây (câu dài thì sớm hơn), để đồng đội còn kịp chỉ cách né. */ lead: [1.7, 2.4], over: 1.3,
  /** Đợi đồng đội nói xong lâu nhất chừng này giây, quá thì thôi câu đó. */ wait: 1.2, /** Có người gục: chờ giọng "Man down!" xong. */ kill: 1.4,
} as const;
/** Boss nói thêm một câu: dịp nào, câu thứ mấy của dịp đó. */
export interface Taunt { c: Cue; i: number }

/**
 * Boss nói lúc ra chiêu, lúc giáp khép lại và lúc hạ được người (người dùng 2026-12-30: "nói nhiều hơn, dùng chiêu nói"). Chỉ chạy ở máy chủ phòng,
 * các máy khác nghe theo sự kiện `bossSay`. Không chen lời đồng đội; các câu của một dịp thay nhau.
 */
export class BossTalk {
  private wish: { c: Cue; at: number; until: number } | null = null;
  private free = 0;
  private turn = new Map<string, number>();
  private was = '';
  private last = '';
  /** Lượt nghỉ (giờ hết nghỉ) đã xét xong đòn phụ kế tiếp. */ private seen = -1;
  constructor(private readonly mates: MateTalk) {}

  on(e: VucFx, m: VucDaMode) {
    const b = m.boss, t = m.time;
    if (!b) return;
    if (e.k === 'phase' || e.k === 'bossDie') { this.wish = null; this.free = t + lineSecs(bossLine(b.kind, e.k === 'bossDie' ? LAST_WORDS : e.p === 2 ? 2 : 1)) + BOSS.gap; }   // câu sang pha, câu trăn trối nói ở chỗ khác
    else if (e.k === 'expose') this.wish = null;
    else if (e.k === 'bossTrack' && e.a === mainOf(b.phase)) this.want(e.a as Cue, t, t);
    else if (e.k === 'down') this.want('kill', t + BOSS.kill, t);
  }
  /** Chưa hết quãng nghỉ thì bỏ luôn câu này, không để dành nói bù. */
  private want(c: Cue, at: number, t: number) { if (at >= this.free && !(this.wish && t <= this.wish.until)) this.wish = { c, at, until: at + BOSS.wait }; }

  /** Gọi mỗi nhịp sau khi luật chạy; trả câu boss nói ngay, nếu có. */
  tick(m: VucDaMode): Taunt | null {
    const b = m.boss, t = m.time, was = this.was;
    this.was = b?.state ?? '';
    if (!b || m.phase !== 'boss' || b.state === 'dead' || b.state === 'shift') { this.wish = null; return null; }
    if (b.state === 'intro') { this.wish = null; this.turn.clear(); this.last = ''; this.free = Math.max(t, t - b.introT + openEnd(b.kind)) + BOSS.gap / 2; return null; }
    if (was === 'exposed' && b.state === 'recover') this.want('shut', t, t);
    const c = b.upcoming;
    if ((b.state === 'recover' || b.state === 'ready') && c !== mainOf(b.phase) && c !== 'X' && c !== 'Y' && this.seen !== b.until) {
      const l = TAUNTS[b.kind][c], i = (this.turn.get(`${b.kind}:${c}`) ?? 0) % l.length, lead = Math.min(BOSS.lead[1], Math.max(BOSS.lead[0], lineSecs(tauntLine(b.kind, c, i)) - BOSS.over));
      if (t >= b.until - lead) { this.seen = b.until; this.want(c, t, t); }
    }
    const w = this.wish;
    if (!w || t < w.at) return null;
    if (t > w.until) { this.wish = null; return null; }
    if (this.mates.busy(t)) return null;
    const l = TAUNTS[b.kind][w.c], key = `${b.kind}:${w.c}`, n = this.turn.get(key) ?? 0, i = n % l.length;
    this.wish = null;
    if (l.length === 1 && this.last === key) return null;   // vừa nói đúng câu này xong: thôi, đợi dịp khác
    this.last = key; this.turn.set(key, n + 1); this.free = t + lineSecs(tauntLine(b.kind, w.c, i)) + BOSS.gap;
    return { c: w.c, i };
  }
}
