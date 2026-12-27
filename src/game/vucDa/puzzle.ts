import { BOSS_RULES as BR } from './config';
import { LOOKS, type Device } from './devices';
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
  /** Đang chờ hết đòn mới mở bước này. */ wait: boolean; /** Người góp bước cuối. */ by: number;
}
const fresh = (misses = 0): PuzzleState => ({ step: -1, armedAt: 0, deadline: 0, got: [], misses, right: [], order: [], locks: {}, hp: {}, wait: false, by: -1 });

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
  /** Sang pha: bày bộ đạo cụ mới, tất cả đang nghỉ. */
  load(phase: number) {
    this.phase = phase; this.s = fresh();
    this.m.devices = this.m.devices.filter((d) => d.tag[0] === 'W');
    for (const [tag, p] of Object.entries(this.def.props)) this.m.addDevice(tag, p.look, p.x, p.y, p.label);
  }
  private dev(tag: string): Device | undefined { return this.m.devices.find((d) => d.tag === tag); }
  /** Đạo cụ sáng lên trước lượt chiêu chính. */
  arm() {
    this.s = { ...fresh(this.s.misses), armedAt: this.m.time };
    for (const tag of Object.keys(this.def.props)) { const d = this.dev(tag)!; d.state = 'off'; d.hp = 1; d.tell = 0; d.act = 'none'; }
    this.enter(0, true);
  }
  private enter(i: number, busy: boolean) {
    const s = this.s, st = this.def.steps[i], m = this.m;
    s.step = i; s.got = []; s.right = []; s.order = []; s.hp = {}; s.wait = busy && 'after' in st && !!st.after;
    if (st.t === 'shoot') {
      if (st.real) s.right = m.shuffled(st.ids).slice(0, st.real);
      if (st.last) s.right = [this.lastBait];
      if (st.order) s.order = st.shuffle ? m.shuffled(st.ids) : [...st.ids];
      for (const id of st.ids) if (isLock(id)) s.locks[id] = 'lit';
    }
    if (st.t === 'use') { if (st.order) s.order = m.shuffledIf(this.kind === 'ngo', st.ids); if (st.pick) s.right = [this.answer(st.ids)]; }
    // Trụ hãm của Hợi: pha 1 chỉ một trụ sáng, xa boss nhất trong các trụ gần người
    if (st.t === 'bait' && this.kind === 'thiet_giac' && this.phase === 0) s.right = [m.shuffled(st.ids)[0]];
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
      if (s.got.length >= this.need(st)) { this.advance(true); return; }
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
    s.by = by;
    if (st.t === 'use' && st.pick && !s.right.includes(d.tag)) { d.state = 'broken'; this.miss('Chọn sai, thử lại ở lượt sau'); return; }
    if ((st.t === 'use' && st.winch) || st.t === 'stand') { d.state = 'held'; d.until = this.m.time + (st.t === 'stand' ? (this.m.up().length < 2 ? BR.winch.solo : st.keep) : this.latch()); d.user = by; }
    s.got.push(d.tag); if (st.t === 'use') this.lastBait = this.lastBait || d.tag;
    if (s.got.length >= this.need(st)) this.advance(this.m.boss?.attacking ?? false); else this.show();
  }
  /** Trúng đạn: đạo cụ bắn vỡ hoặc chốt trên thân. Trả về máu bị trừ. */
  shot(id: string, dmg: number, by: number): number {
    const st = this.current, s = this.s, lock = isLock(id), d = lock ? null : this.dev(id);
    if (st?.t !== 'shoot' || !st.ids.includes(id) || s.got.includes(id) || (lock ? s.locks[id] !== 'lit' : d?.state !== 'ready')) return 0;
    const was = s.hp[id] ?? BR.lockHp, now = Math.max(0, was - dmg);
    s.hp[id] = now; s.by = by; if (d) d.hp = now / BR.lockHp;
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
    if (i >= this.def.steps.length) { this.s.misses = 0; for (const id of this.current!.ids) { const d = this.dev(id); if (d && s.got.includes(id)) d.state = 'done'; } this.s.step = -1; this.s.deadline = 0; this.solvedFx(); return; }
    this.m.fx({ k: 'step', i });
    this.enter(i, busy);
    if (s.deadline) this.s.deadline = Math.max(s.deadline, this.m.time + this.window());
  }
  private window() { const st = this.current, solo = this.m.up().length < 2 && this.need() > 1; return (solo ? BR.winch.solo : (st && 'secs' in st && st.secs) || BR.solve) + (this.s.misses >= BR.misses ? BR.help : 0); }
  /** Hết chiêu chính. Trả về số giây boss đứng chờ đội làm nốt; 0: hụt. */
  after(): number {
    const st = this.current, s = this.s;
    if (!st) return 0;
    if (this.def.cut || st.t === 'bait' || (this.kind === 'ngo' && this.phase === 0) || (this.kind === 'tuat' && this.phase === 2)) { this.miss(st.t === 'bait' ? 'Đòn chưa trúng đạo cụ' : 'Chưa kịp ngắt đòn'); return 0; }
    s.wait = false; this.show();
    const secs = s.step > 0 || s.got.length || ('after' in st && st.after) ? this.window() : BR.solve * 0.6;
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
  tick() {
    const s = this.s, st = this.current, t = this.m.time;
    if (!st) return;
    if (st.t === 'stand') for (const id of st.ids) { const d = this.dev(id); if (d?.state === 'ready') { const c = this.m.up().find((q) => dist(q.pos, d) < LOOKS.plate.r && Math.abs(q.pos.y - d.y) < 0.6); if (c) { this.used(d, c.id); if (this.current !== st) return; } } }
    // Tời, tấm áp lực tự nhả khi hết giờ giữ
    for (const d of this.m.devices) if (d.state === 'held' && t >= d.until) { d.state = 'ready'; s.got = s.got.filter((id) => id !== d.tag); this.m.fx({ k: 'latchMiss', x: d.x, z: d.z }); }
    if (s.deadline && t >= s.deadline) this.miss('Hết giờ');
  }
  /** Chỗ đứng để dụ đòn (tuyến dẫn sau hai lần hụt, và cho bot), `i`: nhịp mấy hoặc người thứ mấy khi cần hai người; null: bước này không cần dụ. */
  lure(i: number): { x: number; z: number } | null {
    const st = this.current, l = this.def.lure, b = this.m.boss;
    if (st?.t !== 'bait' || !l || !b) return null;
    if (l === 'behind') {
      const left = this.m.devices.filter((d) => st.ids.includes(d.tag) && (d.state === 'ready' || this.def.pair));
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
