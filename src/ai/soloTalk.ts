/**
 * Bot gõ chat ở hai chế độ đấu đơn, Tử chiến và Vua súng (người dùng 2026-12-25). Không có đội nên chỉ chat cả phòng, không bộ đàm.
 * Lớp này chỉ quyết định ai gõ câu gì, sau bao lâu; chạy ở máy chủ phòng, game.ts hiện ra và gửi cho máy khách.
 */
export const SOLO_TALK = {
  /** Cả phòng gõ chat cách nhau ngẫu nhiên trong khoảng này (giây); câu mốc (chào, cấp cuối, phút cuối, gg) không đợi. */
  gapSeconds: [10, 20] as readonly [number, number],
  delay: [0.7, 2] as readonly [number, number],
  /** Tỉ lệ gõ: vừa chết, lên cấp súng, lên đầu bảng. */
  deathChance: 0.3, levelChance: 0.3, leadChance: 0.8,
  /** Hạ liên tiếp chừng này mạng không chết thì khoe. */
  streak: [4, 7, 10] as readonly number[],
  /** Dẫn đầu chỉ đáng nói khi người đầu bảng có ít nhất chừng này mạng. */
  leadKills: 5,
  lastSeconds: 60,
  /** Còn chừng này giây thì chào gg (Vua súng thắng sớm thì chào ngay lúc đó). */
  ggSeconds: 5,
} as const;

/** Câu chat. {l}: tên nhóm súng vừa lên. */
export const SOLO_CHAT = {
  start: ['glhf', 'chào cả phòng', 'thân ai nấy lo nhé 😎', 'vào việc thôi'],
  death: ['nt', 'bắn hay đấy', 'từ đâu ra thế 😅', 'pha đó hên thôi', 'đợi đấy, ra liền', 'ui trượt mất', 'đang nạp đạn mà 😭'],
  streak: ['ai cản nổi không 😎', 'đang vào tay', 'xếp hàng đi nào', 'ez'],
  lead: ['lên đầu bảng rồi 😎', 'top 1 đây, tới bắt đi', 'ngôi đầu đổi chủ nhé'],
  level: ['lên {l} rồi', 'tới {l}, coi chừng nhé', '{l} đây rồi 😎'],
  lastLevel: ['tới Dao rồi, chạy đi 😈', 'cấp cuối rồi, ai cản được không'],
  watchOut: ['{n} cầm dao rồi, coi chừng!', 'chặn {n} lại, cấp cuối rồi kìa!'],
  lastMinute: ['còn 1 phút thôi!', 'phút cuối rồi, cháy lên nào'],
  end: ['gg', 'gg wp', 'gg, vui phết'],
} as const satisfies Record<string, readonly string[]>;

export interface SoloMember { id: number; name: string; bot: boolean; alive: boolean; kills: number }
export interface SoloLine { by: number; text: string; delay: number }

export class SoloTalk {
  private next = -1e9;
  private said = new Set<string>();
  private leader: number | null = null;

  constructor(private readonly rnd: () => number) {}

  private pick<T>(a: readonly T[]): T { return a[Math.min(a.length - 1, Math.floor(this.rnd() * a.length))]; }
  private between([a, b]: readonly [number, number]) { return a + this.rnd() * (b - a); }
  private once(k: string) { return !this.said.has(k) && !!this.said.add(k); }

  private say(by: SoloMember | undefined, line: keyof typeof SOLO_CHAT, time: number, o: { must?: boolean; chance?: number; l?: string; n?: string } = {}): SoloLine[] {
    if (!by?.bot || (!o.must && time < this.next) || (o.chance !== undefined && this.rnd() >= o.chance)) return [];
    this.next = time + this.between(SOLO_TALK.gapSeconds);
    return [{ by: by.id, delay: this.between(SOLO_TALK.delay), text: this.pick<string>(SOLO_CHAT[line]).replace('{l}', o.l ?? '').replace('{n}', o.n ?? '') }];
  }
  /** Một bot bất kỳ; ai đang chờ hồi sinh thì rảnh tay nên được ưu tiên. */
  private any(list: readonly SoloMember[], not?: number) {
    const bots = list.filter((m) => m.bot && m.id !== not), dead = bots.filter((m) => !m.alive), pool = dead.length ? dead : bots;
    return pool.length ? this.pick(pool) : undefined;
  }

  /** Mỗi nhịp: chào đầu trận, đổi người dẫn đầu, phút cuối, gg. `ranked` xếp từ hạng nhất; `undecided`: còn đấu dao phân thắng bại (Vua súng) nên chưa chào. */
  tick(time: number, timeLeft: number, ranked: () => readonly SoloMember[], undecided: () => boolean = () => false): SoloLine[] {
    if (this.once('start')) return this.say(this.any(ranked()), 'start', time, { must: true });
    if (timeLeft <= SOLO_TALK.lastSeconds && this.once('last')) return this.say(this.any(ranked()), 'lastMinute', time, { must: true });
    if (timeLeft <= SOLO_TALK.ggSeconds && !undecided()) return this.end(time, ranked());
    return [];
  }
  /** Hết trận: hai bot chào, một lần. */
  end(time: number, list: readonly SoloMember[]): SoloLine[] {
    if (!this.once('end')) return [];
    const a = this.any(list);
    return a ? [...this.say(a, 'end', time, { must: true }), ...this.say(this.any(list, a.id), 'end', time, { must: true })] : [];
  }
  /** Vừa có mạng hạ. `streak`: số mạng liên tiếp của người hạ. */
  kill(time: number, att: number, vic: number, streak: number, ranked: readonly SoloMember[]): SoloLine[] {
    const who = (id: number) => ranked.find((m) => m.id === id), top = ranked[0];
    if (top && top.kills >= SOLO_TALK.leadKills && top.id !== this.leader) {
      const changed = this.leader !== null;
      this.leader = top.id;
      if (changed && top.id === att) { const l = this.say(top, 'lead', time, { chance: SOLO_TALK.leadChance }); if (l.length) return l; }
    }
    if (SOLO_TALK.streak.includes(streak)) { const l = this.say(who(att), 'streak', time); if (l.length) return l; }
    return this.say(who(vic), 'death', time, { chance: SOLO_TALK.deathChance });
  }
  /** Vua súng: `id` vừa lên nhóm súng `level`; `last`: cấp Dao. */
  level(time: number, id: number, level: string, last: boolean, list: readonly SoloMember[]): SoloLine[] {
    const c = list.find((m) => m.id === id);
    if (!c) return [];
    if (!last) return this.say(c, 'level', time, { chance: SOLO_TALK.levelChance, l: level });
    if (!this.once(`last${id}`)) return [];
    return c.bot ? this.say(c, 'lastLevel', time, { must: true }) : this.say(this.any(list, id), 'watchOut', time, { must: true, n: c.name });
  }
}
