import { BOSS_RULES as BR } from './config';
import { KEPT, LOOKS, MADE, RISE, SHATTER, type Device } from './devices';
import type { Character } from '../character';
import type { VucDaMode } from './mode';
import { isLock, PUZZLES, type Puzzle, type Step } from './puzzles';
import { dist, inside, type Shape } from './strikes';
import type { BossKind } from './zodiac';

/** Trạng thái câu đố của pha hiện tại; toàn dữ liệu thuần để lưu lượt và gửi máy khách. */
export interface PuzzleState {
  /** Bước đang làm; −1: đạo cụ đang nghỉ. */ step: number; armedAt: number; /** Hạn làm nốt (0: không đếm). */ deadline: number;
  /** Đạo cụ đã xong trong bước này (dụ hai lần cùng một cái thì ghi hai lần). */ got: string[]; /** Hụt mấy lượt liền. */ misses: number;
  /** Cái đúng (mô thật, gương thật…) và thứ tự phải theo của bước này. */ right: string[]; order: string[];
  locks: Record<string, 'lit' | 'broken'>; hp: Record<string, number>;
  /** Đang chờ hết đòn mới mở bước này. */ wait: boolean; /** Người góp bước cuối. */ by: number; /** Người thật đã ra tay ở bước này. */ hand: boolean; /** Lúc bước này mở ra. */ from: number;
}
const fresh = (misses = 0): PuzzleState => ({ step: -1, armedAt: 0, deadline: 0, got: [], misses, right: [], order: [], locks: {}, hp: {}, wait: false, by: -1, hand: false, from: 0 });

/** Bộ máy giải giáp chung cho 36 pha: dụ đòn → bấm / bắn / đứng đúng chỗ → giáp bật mở. Chỉ báo xong hoặc hụt, boss (beast.ts) quyết định làm gì tiếp. */
export class PuzzleBox {
  s = fresh();
  phase = 0;
  constructor(readonly kind: BossKind, private m: VucDaMode, private solvedFx: () => void) {}
  get def(): Puzzle { return PUZZLES[this.kind][this.phase]; }
  get current(): Step | null { return this.s.step >= 0 ? this.def.steps[this.s.step] ?? null : null; }
  get active() { return this.s.step >= 0; }
  /** Đang làm bước cần tới tay đội (không tính bước dụ). */
  need(st = this.current) { return !st ? 0 : 'real' in st && st.real ? st.real : st.t === 'shoot' && st.last ? 1 : st.t === 'use' && st.pick ? 1 : ('need' in st && st.need) || st.ids.length; }
  /** Bước dụ đang chờ, hoặc ngay sau bước này (vừa bắn móc mái vừa đứng sẵn chỗ dụ). Ngọ pha 1 tự lao vào bãi cát, không cần ai dụ. */
  get bait() { const s = this.s, i = s.step, l = this.def.steps, st = i < 0 ? undefined : l[i].t === 'bait' ? l[i] : l[i + 1]; return st?.t === 'bait' && !(this.kind === 'ngo' && this.phase === 0) ? st : null; }
  /**
   * Nhân vật `c` được làm bước đang chờ không. Người dùng 2027-01-02: "các điểm yếu hay nhiệm vụ bot làm cũng được nhé không bắt buộc tôi làm, cái tôi cần
   * biết là rõ ràng": còn người thật đứng thì bot chờ `BR.read` giây cho họ kịp đọc bước mới, rồi tự làm; người ra tay sớm hơn hoặc chỉ chuột giữa thì bot vào làm cùng ngay.
   */
  mayWork(c: Character, tag = '') {
    const st = this.current, m = this.m, s = this.s;
    if (!st || st.t === 'bait' || s.hand || m.isPerson(c) || m.time >= s.from + BR.read || !m.people().length) return true;
    return !!tag && m.order?.kind === 'use' && this.dev(tag)?.id === m.order.id;
  }
  /** Ghi công người góp bước; người thật đã góp thì bot phụ không giành công. */
  private credit(by: number) { const c = this.m.char(by), was = this.m.char(this.s.by), man = !!c && this.m.isPerson(c); if (man) this.s.hand = true; if (man || !was || !this.m.isPerson(was)) this.s.by = by; }
  /**
   * Sang pha, `from` là lúc sân bắt đầu đổi. Máy móc của pha này lần lượt trồi từ nền lên rồi đứng yên tới hết trận; đồ boss làm thì đợi boss ra tay,
   * riêng món gắn lên máy (lông ghim, băng trên van) đợi máy trồi xong.
   * Đồ boss làm ở pha trước vỡ vụn tại chỗ theo cú đổi hình thái, không biến mất.
   */
  load(phase: number, from = this.m.time) {
    this.phase = phase; this.s = fresh(); const now = this.def.props;
    for (const d of this.m.devices) if (d.tag[0] !== 'W') { const gone = !(d.tag in now) && ((MADE[d.look] && !KEPT[d.look]) || (SHATTER[d.look] && d.state === 'done')); d.act = 'none'; d.tell = 0; d.born = undefined; if (gone) d.state = 'broken'; else if (d.state !== 'broken' && (d.tag in now || d.state !== 'done')) d.state = 'off'; }
    let n = 0, at = from + BR.make.wait; for (const [tag, p] of Object.entries(now)) {
      const had = this.dev(tag); if (!had) this.m.addDevice(tag, p.look, p.x, p.y, p.label); const d = this.dev(tag)!;
      if (!had && (!MADE[p.look] || KEPT[p.look])) { d.up = from + n++ * BR.make.gap; if (KEPT[p.look]) at = Math.max(at, d.up + RISE + 0.1); }
    }
    for (const tag of Object.keys(now)) this.make(tag, at);   // ra tay một lần cho cả bộ
  }
  /** Boss làm ra (hoặc làm lại) món `tag` từ lúc `at`; đồ cứng thì thôi. */
  private make(tag: string, at: number) { const d = this.dev(tag); if (d && MADE[d.look]) d.born = at; }
  private dev(tag: string): Device | undefined { return this.m.devices.find((d) => d.tag === tag); }
  /** Đạo cụ sáng lên trước lượt chiêu chính. */
  arm() {
    this.s = { ...fresh(this.s.misses), armedAt: this.m.time };
    for (const tag of Object.keys(this.def.props)) { const d = this.dev(tag)!; if (d.state !== 'off') this.make(tag, this.m.time + BR.make.wind); d.state = 'off'; d.hp = 1; d.tell = 0; d.act = 'none'; }
    this.enter(0, true);
  }
  private enter(i: number, busy: boolean) {
    const s = this.s, st = this.def.steps[i], m = this.m;
    for (const id of this.def.steps[i - 1]?.ids ?? []) { const d = this.dev(id); if (d?.state === 'ready' && !st.ids.includes(id)) d.state = 'off'; }   // bước trước xong thì tắt dấu của nó
    s.step = i; s.hand = false; s.from = m.time; s.got = []; s.right = []; s.order = []; s.hp = {}; s.wait = busy && 'after' in st && !!st.after;
    if (st.t === 'shoot') {
      if (st.real) s.right = m.shuffled(st.ids).slice(0, st.real);
      if (st.last) s.right = [this.lastBait];
      if (st.order) s.order = st.shuffle ? m.shuffled(st.ids) : [...st.ids];
      for (const id of st.ids) if (isLock(id)) s.locks[id] = 'lit';
    }
    if (st.t === 'use') { if (st.order) s.order = m.shuffledIf(this.kind === 'ngo', st.ids); if (st.pick) s.right = [this.answer(st.ids)]; }
    // Trụ hãm của Hợi: trụ gần người bị nhắm nhất mà không sát boss
    if (st.t === 'bait' && this.kind === 'thiet_giac') {
      const all = m.shuffled(st.ids), c = m.char(m.boss?.target ?? -1), far = all.map((id) => this.dev(id)!).filter((d) => m.boss && dist(d, m.boss) > 9);
      const one = c ? far.sort((p, q) => dist(p, c.pos) - dist(q, c.pos))[0]?.tag ?? all[0] : all[0], at = this.dev(one)!;
      if (this.phase === 0) s.right = [one];
      else s.order = [one, all.filter((id) => id !== one).sort((p, q) => dist(this.dev(p)!, at) - dist(this.dev(q)!, at))[0]];   // hai trụ sáng lần lượt, chọn sẵn từ đầu để chỗ đứng không nhảy qua lại
    }
    this.show();
  }
  /** Vỏ rắn nào đã vỡ thì van đối diện mới đúng; van có ký hiệu thì chọn ngẫu nhiên. */
  private answer(ids: string[]): string { const o = ({ '3A': '4B', '3B': '4A' } as Record<string, string>)[this.lastBait]; return o && ids.includes(o) ? o : this.m.shuffled(ids)[0]; }
  private lastBait = '';
  /** Đặt đèn các đạo cụ và chốt theo bước hiện tại. */
  private show() {
    const s = this.s, st = this.current;
    if (!st) return;
    const next = s.order.find((id) => !s.got.includes(id));
    for (const id of new Set(st.ids)) {
      const done = s.got.filter((x) => x === id).length >= st.ids.filter((x) => x === id).length, lit = !s.wait && !done && (!next || next === id) && (!(st.t === 'bait' && s.right.length) || s.right.includes(id)) && !(st.t === 'shoot' && st.last && !s.right.includes(id));
      if (isLock(id)) { if (!done) { if (lit) s.locks[id] = 'lit'; else delete s.locks[id]; } continue; }
      const d = this.dev(id);
      if (!d) continue;
      d.act = st.t; d.tell = s.right.includes(id) && st.t !== 'bait' ? 1 : 0;
      if (d.state === 'held') continue;
      d.state = done ? 'done' : lit ? 'ready' : 'off';
    }
  }
  /** Chiêu chính vừa nổ một nhịp: xét bước dụ. `stop`: đạo cụ chặn cú lao. */
  onFire(beat: number, shapes: Shape[], centre: { x: number; z: number } | null, stop = '') {
    const st = this.current, s = this.s;
    if (st?.t !== 'bait' || beat < (st.beat ?? 0)) return;
    for (const id of new Set(st.ids)) {
      const d = this.dev(id), want = st.ids.filter((x) => x === id).length;
      if (!d || d.state !== 'ready' || s.got.filter((x) => x === id).length >= want) continue;
      const hit = d.tag === stop || (st.centre ? !!centre && dist(centre, d) <= st.centre : shapes.some((q) => inside(q, d.x, d.z, 0, LOOKS[d.look].r * 0.6)));
      if (!hit) continue;
      this.lastBait = id; s.got.push(id);
      this.m.fx({ k: 'baited', x: d.x, y: d.y + 1, z: d.z, look: d.look });
      if (s.got.length >= this.need(st)) { if (this.m.boss) this.credit(this.m.boss.target); this.advance(true); return; }
      if (st.need && beat === st.beat) break;
    }
    this.show();
  }
  /** Đòn lao phải dừng lại ở đạo cụ nào (cọc, trụ, bãi cát, băng tải). */
  stops(): Device[] { const st = this.current; return st?.t !== 'bait' ? [] : st.ids.map((id) => this.dev(id)).filter((d): d is Device => !!d && d.state === 'ready' && ['post', 'sand', 'belt', 'rod', 'pillar'].includes(d.look)); }
  holdOf(d: Device) { return d.look === 'winch' ? BR.winch.hold : BR.use; }
  latch() { return this.m.up().length < 2 ? BR.winch.solo : BR.winch.latch; }
  /** Giữ F xong ở một đạo cụ, hoặc vừa đứng lên tấm áp lực. */
  used(d: Device, by: number) {
    const st = this.current, s = this.s;
    if (!st || (st.t !== 'use' && st.t !== 'stand') || d.state !== 'ready') return;
    const c = this.m.char(by);
    if (c && !this.mayWork(c, d.tag)) return;
    this.credit(by);
    if (st.t === 'use' && st.pick && !s.right.includes(d.tag)) { d.state = 'broken'; this.miss('Chọn sai, thử lại ở lượt sau'); return; }
    if ((st.t === 'use' && st.winch) || st.t === 'stand') { d.state = 'held'; d.until = this.m.time + (st.t === 'stand' ? (this.m.up().length < 2 ? BR.winch.solo : st.keep) : this.latch()); d.user = by; }
    s.got.push(d.tag); if (st.t === 'use') this.lastBait = this.lastBait || d.tag;
    if (s.got.length >= this.need(st)) this.advance(this.m.boss?.attacking ?? false); else this.show();
  }
  /** Trúng đạn: đạo cụ bắn vỡ hoặc chốt trên thân. Trả về máu bị trừ. */
  shot(id: string, dmg: number, by: number): number {
    const st = this.current, s = this.s, lock = isLock(id), d = lock ? null : this.dev(id);
    if (st?.t !== 'shoot' || !st.ids.includes(id) || s.got.includes(id) || (lock ? s.locks[id] !== 'lit' : d?.state !== 'ready')) return 0;
    const c = this.m.char(by);
    if (c && !this.mayWork(c)) return 0;   // đạn lạc của bot lúc người còn đang đọc bước
    const was = s.hp[id] ?? BR.lockHp, now = Math.max(0, was - dmg);
    s.hp[id] = now; this.credit(by); if (d) d.hp = now / BR.lockHp;
    if (now > 0) return was - now;
    if (st.real && !s.right.includes(id)) { d!.state = 'broken'; this.miss('Bắn nhầm cái giả, thử lại ở lượt sau'); return was; }
    s.got.push(id); this.lastBait = id;
    if (lock) s.locks[id] = 'broken'; else d!.state = 'done';
    const p = d ?? this.m.boss!;
    this.m.fx({ k: 'lockOut', x: p.x, y: (d ? d.y : 0) + 1.4, z: p.z, id });
    if (s.got.length >= this.need(st)) this.advance(this.m.boss?.attacking ?? false); else this.show();
    return was;
  }
  private advance(busy: boolean) {
    const s = this.s, i = s.step + 1;
    if (i >= this.def.steps.length) { this.s.misses = 0; for (const d of this.m.devices) if (d.tag[0] !== 'W' && (d.state === 'ready' || d.state === 'held')) d.state = s.got.includes(d.tag) || d.state === 'held' ? 'done' : 'off'; this.s.step = -1; this.s.deadline = 0; this.solvedFx(); return; }
    this.m.fx({ k: 'step', i });
    this.enter(i, busy);
    if (s.deadline) this.s.deadline = Math.max(s.deadline, this.m.time + this.window());
  }
  private window() { const st = this.current, solo = this.m.up().length < 2 && this.need() > 1; return (solo ? BR.winch.solo : (st && 'secs' in st && st.secs) || BR.solve) + (this.m.people().length ? BR.human : 0) + (this.s.misses >= BR.misses ? BR.help : 0); }
  /** Hết chiêu chính. Trả về số giây boss đứng chờ đội làm nốt; 0: hụt. */
  after(): number {
    const st = this.current, s = this.s;
    if (!st) return 0;
    if (this.def.cut || st.t === 'bait' || (this.kind === 'ngo' && this.phase === 0) || (this.kind === 'tuat' && this.phase === 2)) { this.miss(st.t === 'bait' ? 'Đòn chưa trúng đạo cụ' : 'Chưa làm xong kịp lúc nó ra đòn'); return 0; }
    s.wait = false; this.show();
    const secs = s.step > 0 || s.got.length || ('after' in st && st.after) ? this.window() : this.window() * 0.6;
    s.deadline = this.m.time + secs;
    return secs;
  }
  /** Sai bước hoặc hết giờ: trả đạo cụ, đếm một lần hụt. */
  miss(why: string) {
    const s = this.s, st = this.current;
    if (!st) return;
    const text = st.text; s.step = -1; s.deadline = 0; s.misses++; s.locks = {}; this.m.stats.misses[`${this.kind}${this.phase + 1}`] = (this.m.stats.misses[`${this.kind}${this.phase + 1}`] ?? 0) + 1;
    this.rest();
    this.m.fx({ k: 'missed', why, tip: text });
  }
  /** Tắt mọi đạo cụ (cái vừa vỡ thì để nguyên tới lượt sau). */
  rest() { for (const d of this.m.devices) if (d.tag[0] !== 'W' && d.state !== 'broken') { d.state = d.state === 'done' ? 'done' : 'off'; d.tell = 0; } }
  /** Boss chỉ còn chờ kết liễu: bỏ hẳn các bước phá giáp. */
  quit() { this.s = fresh(); this.rest(); }
  tick() {
    const s = this.s, st = this.current, t = this.m.time;
    if (!st) return;
    if (st.t === 'stand') for (const id of st.ids) { const d = this.dev(id); if (d?.state === 'ready') { const c = this.m.up().find((q) => dist(q.pos, d) < LOOKS.plate.r && Math.abs(q.pos.y - d.y) < 0.6 && this.mayWork(q, id)); if (c) { this.used(d, c.id); if (this.current !== st) return; } } }
    // Tời, tấm áp lực tự nhả khi hết giờ giữ
    for (const d of this.m.devices) if (d.state === 'held' && t >= d.until) { d.state = 'ready'; s.got = s.got.filter((id) => id !== d.tag); this.m.fx({ k: 'latchMiss', x: d.x, z: d.z }); }
    if (s.deadline && t >= s.deadline) this.miss('Hết giờ');
  }
  /** Chỗ người bị nhắm phải đứng ngay lúc này: theo nhịp đòn đang ra, hoặc sau đạo cụ còn chờ. */
  spotNow() { const b = this.m.boss; return this.lure(b && Array.isArray(this.def.lure) && (b.state === 'warn' || b.state === 'active') ? Math.min(b.beat + 1, 3) : 0); }
  /** Chỗ đứng để dụ đòn (tuyến dẫn sau hai lần hụt, và cho bot), `i`: nhịp mấy hoặc người thứ mấy khi cần hai người; null: bước này không cần dụ. */
  lure(i: number): { x: number; z: number } | null {
    const st = this.bait, l = this.def.lure, b = this.m.boss;
    if (!st || !l || !b) return null;
    if (l === 'behind') {
      if (this.s.order.length && st === this.current) { const e = this.dev(this.s.order[Math.min(this.s.got.length + i, this.s.order.length - 1)]); if (!e) return null; const n = dist(e, b) || 1, off = LOOKS[e.look].r + 2.2; return { x: e.x + ((e.x - b.x) / n) * off, z: e.z + ((e.z - b.z) / n) * off }; }
      const left = this.m.devices.filter((d) => st.ids.includes(d.tag) && (d.state === 'ready' || this.def.pair || st !== this.current));
      const near = (o: { x: number; z: number }) => (p: Device, q: Device) => dist(p, o) - dist(q, o), one = left.sort(near(b)).find((q) => dist(q, b) > 5) ?? left[0];
      // Hai trụ khác nhau: người thứ hai đón sẵn ở trụ gần trụ đầu nhất
      const d = this.def.pair ? left.find((q) => q.tag === st.ids[i]) : i > 0 && !this.s.got.length ? left.filter((q) => q !== one).sort(near(one))[0] : one;
      if (!d) return null;
      const k = dist(d, b) || 1, gap = LOOKS[d.look].r + 2.2;
      return { x: d.x + ((d.x - b.x) / k) * gap, z: d.z + ((d.z - b.z) / k) * gap };
    }
    const [x, y] = l[Math.min(i, l.length - 1)];
    return this.m.spot(x, y);
  }
}
