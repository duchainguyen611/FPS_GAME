/**
 * Bot nói trong Đại Dịch (người dùng 2026-12-25: "tôi muốn có chat và radio"): bộ đàm giọng tiếng Anh kèm chữ tiếng Việt,
 * chỉ phe mình nghe; và chat gõ. Lớp này chỉ quyết định ai nói câu gì, sau bao lâu, từ sự kiện của trận. Chạy ở máy chủ phòng;
 * game.ts phát ra và gửi cho máy khách. Câu nói chỉ dùng tin cả phòng đã thấy hoặc tin của chính phe đó.
 */
import type { ChatScope } from '../../ai/chatBot';
import { normalizeChat, parseCommand } from '../../ai/chatBot';
import { HEROES, TALK, type HeroId } from './config';
import type { InfEvent } from './rules';

export type TalkSide = 'human' | 'zombie';
/** Một người trong trận, lúc sự kiện vừa xảy ra. `bot`: máy điều khiển, được phép tự nói. */
export interface TalkMember { id: number; name: string; bot: boolean; alive: boolean; side: TalkSide; boss: boolean; hero: boolean }
export interface TalkView { time: number; survivors: number; members: readonly TalkMember[] }
/** Câu sắp nói. `side`: phe của người nói lúc quyết định; tới lúc nói mà đã đổi phe thì bỏ. */
export type TalkLine = { by: number; side: TalkSide; delay: number } & ({ k: 'radio'; en: string; vi: string } | { k: 'chat'; text: string; scope: ChatScope });

type Pair = readonly [en: string, vi: string];
const HERO_EN: Record<HeroId, string> = { guardian: 'Guardian', blade: 'Blade', thunder: 'Thunder' };

/** Mọi câu bộ đàm: [giọng tiếng Anh, chữ tiếng Việt cùng nghĩa]. {n}: tên hoặc số người, {h}: tên Hero. */
export const RADIO = {
  outbreak: [["They're turning! Get to high ground!", 'Có người hoá quái rồi, chạy lên cao!'], ['It has started! Stay together!', 'Dịch bùng rồi, đi cùng nhau!'], ['Back up and keep shooting!', 'Lùi lại, vừa lùi vừa bắn!']],
  hunt: [['Hunt them down!', 'Đi săn thôi!'], ['Spread out and find them!', 'Tản ra mà tìm người!']],
  mateLost: [['{n} got infected, back off!', '{n} bị nhiễm rồi, lùi lại!'], ['We lost {n}! Watch your back!', 'Mất {n} rồi, để ý sau lưng!']],
  bitten: [['One more for the horde!', 'Thêm một đứa nhập bầy!'], ['Got one! Who is next?', 'Tóm được một đứa, tới ai nữa?']],
  few: [['Only {n} of us left, stick together!', 'Còn {n} Chiến Binh thôi, đứng sát nhau!']],
  fewPrey: [['Only {n} humans left, finish them!', 'Còn {n} Chiến Binh thôi, dứt điểm đi!']],
  lastPrey: [['One human left, get them!', 'Còn đúng một Chiến Binh, bắt lấy!']],
  markMe: [['Parasite on me, shoot it off!', 'Tôi dính ký sinh, bắn gỡ giúp với!']],
  markMate: [['{n} has a parasite, shoot it off!', '{n} dính ký sinh, bắn gỡ giúp đi!']],
  thanks: [['Thanks, {n}!', 'Cảm ơn {n}!']],
  supplies: [['Ammo crates are here!', 'Hòm đạn tới rồi!'], ['Supplies are down, grab them!', 'Có hòm đạn, nhặt đi!']],
  fetchAmmo: [["I'm going for ammo, cover me!", 'Tôi đi nhặt băng đạn, mọi người bảo kê tôi!'], ['Low on ammo, getting a crate, cover me!', 'Tôi sắp hết đạn, đi nhặt hòm đây, bảo kê tôi với!']],
  coverMate: [["Go {n}, I've got you!", '{n} đi đi, tôi bảo kê!'], ["I'm covering you, {n}!", 'Tôi yểm trợ {n} đây!']],
  offer: [['Hero power is ready!', 'Hoá Chiến Giáp được rồi!']],
  hero: [["I'm {h} now, stay behind me!", 'Tôi là {h}, nấp sau tôi!']],
  heroMate: [['We have a hero, push with {n}!', 'Có Chiến Giáp rồi, đánh cùng {n}!']],
  heroFoe: [['A hero! Surround it!', 'Có Chiến Giáp kìa, vây nó lại!']],
  heroLost: [['We lost our hero!', 'Mất Chiến Giáp rồi!']],
  heroSlain: [['The hero is down! Keep going!', 'Hạ được Chiến Giáp rồi, lên tiếp!']],
  bossDown: [['Boss down, but it will be back!', 'Hạ Quái Trùm rồi, nó sẽ hồi sinh đấy!']],
  bossDead: [['The boss is dead for good!', 'Quái Trùm chết hẳn rồi!']],
  pingHuman: [['Copy that!', 'Rõ!'], ['Got it, watching!', 'Rõ, để tôi để ý!']],
  pingZombie: [['Got it!', 'Biết rồi!'], ['I smell them too!', 'Tôi cũng đánh hơi thấy!']],
} as const satisfies Record<string, readonly Pair[]>;

/** Hết giờ đếm ngược: giọng quái vật vang khắp phòng, chữ hiện ở bộ đàm của mọi người (người dùng 2026-12-29). `file` trong announcer_v2. */
export const OPENING = { file: 'hunt_begin', en: 'Let the hunt begin!', vi: 'Bắt đầu đi săn!' } as const;

/** Những câu quái vật nói; giọng quái vật thu sẵn cho đủ từng câu (tools/creature-voices), {n} là số người còn lại. */
export const HORDE = ['hunt', 'bitten', 'fewPrey', 'lastPrey', 'heroFoe', 'heroSlain', 'pingZombie'] as const;
export const HORDE_LINES: readonly string[] = HORDE.flatMap((k) => (RADIO[k] as readonly Pair[]).flatMap(([en]) => (en.includes('{n}') ? Array.from({ length: TALK.few - 1 }, (_, i) => en.replace('{n}', String(i + 2))) : [en])));

/** Câu chat gõ. */
export const CHAT = {
  start: ['chào cả phòng', 'glhf', 'ai hoá quái thì nhẹ tay nhé 😅', 'mong đừng trúng tôi'],
  infected: ['thôi xong 😅', 'giờ tới lượt tôi đi cào', 'vừa quay lưng cái là dính', 'hết đường chạy rồi'],
  winHuman: ['sống rồi 😎', 'hú hồn', 'giữ chắc quá'],
  winZombie: ['không ai thoát 😈', 'ngon, cào sạch', 'bầy mình đông quá'],
  lose: ['nt', 'suýt thì được', 'vòng sau gỡ lại'],
  end: ['gg', 'gg wp', 'gg, vui phết'],
} as const satisfies Record<string, readonly string[]>;

/** Bộ đẻ số ngẫu nhiên riêng: bot nói nhiều hay ít cũng không làm lệch trận chạy theo hạt giống. */
export function talkRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class InfectionTalk {
  private radioAt: Record<TalkSide, number> = { human: -1e9, zombie: -1e9 };
  private chatNext = -1e9;
  /** Câu chỉ nói một lần mỗi vòng. */
  private said = new Set<string>();
  private greeted = false;
  /** Lần cuối mỗi bot báo đi nhặt đạn. */
  private fetchAt = new Map<number, number>();

  constructor(private readonly rnd: () => number) {}

  private pick<T>(a: readonly T[]): T { return a[Math.min(a.length - 1, Math.floor(this.rnd() * a.length))]; }
  private between([a, b]: readonly [number, number]) { return a + this.rnd() * (b - a); }

  /** Phe này được nói bộ đàm lúc này không; được thì giữ lượt luôn. */
  radioFree(side: TalkSide, time: number): boolean {
    if (time - this.radioAt[side] < TALK.radioGapSeconds) return false;
    this.radioAt[side] = time;
    return true;
  }

  /** Một sự kiện vừa xảy ra: các câu bot sẽ nói (thường là không có câu nào). */
  on(e: InfEvent, v: TalkView): TalkLine[] {
    const out: TalkLine[] = [], who = (id: number | null) => v.members.find((m) => m.id === id);
    const bots = (side?: TalkSide, not: number | null = null) => v.members.filter((m) => m.bot && m.id !== not && (!side || m.side === side));
    /** must: tin quan trọng, không đợi khoảng cách. from: người nên nói (là bot còn sống thì nói, không thì bot khác cùng phe). */
    const radio = (side: TalkSide, line: keyof typeof RADIO, o: { from?: number | null; not?: number | null; n?: string; h?: HeroId; must?: boolean; chance?: number; wait?: number } = {}) => {
      const pool = bots(side, o.not).filter((m) => m.alive), first = pool.find((m) => m.id === o.from), by = first ?? (pool.length ? this.pick(pool) : null);
      if (!by || (o.chance !== undefined && this.rnd() >= o.chance)) return;
      if (o.must) this.radioAt[side] = v.time; else if (!this.radioFree(side, v.time)) return;
      const [en, vi] = this.pick<Pair>(RADIO[line]);
      out.push({ k: 'radio', by: by.id, side, delay: (o.wait ?? 0) + this.between(TALK.radioDelay), en: en.replace('{n}', o.n === 'Bạn' ? 'our teammate' : o.n ?? '').replace('{h}', o.h ? HERO_EN[o.h] : ''), vi: vi.replace('{n}', o.n ?? '').replace('{h}', o.h ? HEROES[o.h].name : '') });
    };
    const chat = (by: TalkMember | undefined, line: keyof typeof CHAT, must = false) => {
      if (!by || !by.bot || (!must && v.time < this.chatNext)) return;
      this.chatNext = v.time + this.between(TALK.chatGapSeconds);
      out.push({ k: 'chat', by: by.id, side: by.side, delay: this.between(TALK.chatDelay), text: this.pick<string>(CHAT[line]), scope: 'all' });
    };
    const any = (l: TalkMember[]) => (l.length ? this.pick(l) : undefined);
    const once = (k: string) => !this.said.has(k) && !!this.said.add(k);

    switch (e.t) {
      case 'prep':
        this.said.clear();
        if (!this.greeted) { this.greeted = true; chat(any(bots()), 'start', true); }
        break;
      case 'selected': radio('human', 'outbreak', { must: true, wait: TALK.outbreakWait }); radio('zombie', 'hunt', { must: true, wait: TALK.outbreakWait }); break;
      case 'infected': {
        const vic = who(e.id), n = v.survivors;
        if (!vic) break;
        if (n >= 2 && n <= TALK.few && once('few')) { radio('human', 'few', { n: String(n), must: true, not: e.id }); radio('zombie', 'fewPrey', { n: String(n), must: true, not: e.id }); }
        else if (n === 1 && once('last')) radio('zombie', 'lastPrey', { must: true, not: e.id });
        else if (n > 1) { radio('human', 'mateLost', { n: vic.name, chance: TALK.lostChance, not: e.id }); radio('zombie', 'bitten', { from: e.by, chance: TALK.lostChance, not: e.id }); }
        if (this.rnd() < TALK.infectedChat) chat(vic, 'infected');
        break;
      }
      case 'mark': { const c = who(e.id); if (c) radio('human', c.bot ? 'markMe' : 'markMate', { from: e.id, n: c.name, must: true }); break; }
      case 'cleansed': { const by = who(e.by), c = who(e.id); if (by && c?.bot && c.alive && by.id !== c.id) radio('human', 'thanks', { from: c.id, n: by.name, chance: TALK.thanksChance }); break; }
      case 'supplies': radio('human', 'supplies', { chance: TALK.supplyChance }); break;
      case 'offer': if (once('offer')) radio('human', 'offer', { from: e.ids.find((id) => who(id)?.bot) }); break;
      case 'hero': {
        const c = who(e.id);
        if (c && once('hero')) { if (c.bot) radio('human', 'hero', { from: e.id, h: e.hero, must: true }); else radio('human', 'heroMate', { n: c.name, must: true }); radio('zombie', 'heroFoe', { must: true }); }
        break;
      }
      case 'heroDown': radio('human', 'heroLost', { not: e.id }); radio('zombie', 'heroSlain', { from: e.by }); break;
      case 'down': if (who(e.id)?.boss) radio('human', e.permanent ? 'bossDead' : 'bossDown', { from: e.by, must: e.permanent }); break;
      case 'result': {
        const won: TalkSide | null = e.winner === 'human' ? 'human' : e.winner === 'zombie' ? 'zombie' : null;
        if (!won) break;
        chat(any(bots(won)), won === 'human' ? 'winHuman' : 'winZombie', true);
        if (this.rnd() < TALK.loseChat) chat(any(bots(won === 'human' ? 'zombie' : 'human')), 'lose', true);
        break;
      }
      case 'over': { const l = bots(), a = any(l); chat(a, 'end', true); chat(any(l.filter((m) => m !== a)), 'end', true); break; }
    }
    return out;
  }

  /** Bot `id` sắp hết đạn, bắt đầu đi nhặt hòm. `cover`: bot đang thật sự đi theo bảo kê (null: không ai rảnh thì không ai hứa). */
  fetching(id: number, cover: number | null, v: TalkView): TalkLine[] {
    const c = v.members.find((m) => m.id === id), out: TalkLine[] = [];
    if (!c?.bot || !c.alive || c.side !== 'human' || v.time - (this.fetchAt.get(id) ?? -1e9) < TALK.fetchGapSeconds || !this.radioFree('human', v.time)) return out;
    this.fetchAt.set(id, v.time);
    const say = (by: number, line: 'fetchAmmo' | 'coverMate', wait: number) => { const [en, vi] = this.pick<Pair>(RADIO[line]); out.push({ k: 'radio', by, side: 'human', delay: wait, en: en.replace('{n}', c.name), vi: vi.replace('{n}', c.name) }); };
    say(id, 'fetchAmmo', this.between(TALK.radioDelay));
    if (v.members.some((m) => m.id === cover && m.bot && m.alive && m.side === 'human')) say(cover!, 'coverMate', TALK.coverDelay);
    return out;
  }

  /** Bot cùng phe đáp ping của người chơi (null: không đáp). */
  pingReply(side: TalkSide): Pair | null {
    return this.rnd() < TALK.pingReply ? this.pick<Pair>(RADIO[side === 'human' ? 'pingHuman' : 'pingZombie']) : null;
  }

  /** Bot cùng phe đáp chat đội. `place`: chỗ bot trả lời đang đứng thật; '' khi nó đã chết. Bot không nhận lệnh qua chat nên không hứa sẽ tới. */
  teamReply(text: string, side: TalkSide, place: string): string | null {
    const t = normalizeChat(text), has = (re: string) => new RegExp(`(?:^|\\s)(?:${re})(?=[\\s!.?,]|$)`).test(t);
    if (parseCommand(text)?.kind === 'help' || has('o dau|dau roi|where')) return !place ? 'Tôi vừa bị hạ, chưa giúp được.' : side === 'human' ? `Tôi ở ${place}, chạy qua đây!` : `Tôi đang ở ${place}, qua đây đi săn!`;
    if (has('nt|nice try')) return this.pick(['ty', 'lần sau gỡ lại', 'cảm ơn bro']);
    if (has('ns|nice|ngon|hay|dinh')) return this.pick(['ty 😎', 'chuyện nhỏ', 'ez']);
    if (has('gg')) return 'gg';
    if (has('chao|hello|hi|alo')) return this.pick(['chào', 'hi 👋', 'chào bro']);
    return this.rnd() < TALK.teamReply ? this.pick(side === 'human' ? ['ok', 'rõ', '👍', 'ok, giữ chắc nhé'] : ['ok', 'grr, rõ 😈', '👍', 'ok, vây tụi nó']) : null;
  }
}
