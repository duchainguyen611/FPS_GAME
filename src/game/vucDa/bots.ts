import { lineOfSight, supportBelow } from '../../world/collision';
import { inRoom, marks, room, toRoom, toWorld } from '../../world/kheVong/layout';
import type { NavPoint } from '../../world/nav';
import type { Character } from '../character';
import { Boar, Dragon, Shrimp } from './boss';
import { BOTS, MOBS, RULES, type BotRole } from './config';
import type { Mob } from './mobs';
import type { MachineObj, UnitRef, Use, VucDaMode } from './mode';
import { maxHp } from './rules';
import { dist, escape, fwd, inside, wrap, yawTo, type Strike } from './strikes';

/** Cách bot nghĩ và ngắm (mục 09): số chỉnh được gom ở đây, không đổi theo độ khó. */
export const BOT = {
  think: [0.12, 0.2], react: [0.4, 0.75], turn: 5.5, aim: 2 * (Math.PI / 180), /** Phần đòn bot không kịp để ý (như người thật mải bắn). */ blind: 0.18, /** Bắn theo loạt: giây bắn, giây nghỉ. */ burst: [0.9, 0.45], settle: 0.35, fire: 0.05, lease: 1, stuck: 1.5, tries: 3,
  medkit: 0.45, spread: [4, 7], keep: { wave: 9, boss: 13 }, kite: 4.5, finishPad: 0.3, hunt: 4, vent: 0.5, /** Khoảng trống chừa quanh miệng hang quái khi chọn chỗ đứng (m). */ mouth: 4, /** Tới gần chừng này thì dừng lại giữ F: người gục; máy và thùng đạn có hộp chặn nên đứng xa hơn, vẫn trong RULES.useRange. */ reach: { revive: 1.4, prop: 2.1 },
  /**
   * Mỗi ải một thùng đạn: tối đa `team` bot đi lấy một lượt. low: còn dưới phần kho này thì đi; calm: lúc sân sạch quái thì đi sớm hơn, trong `far` m;
   * áp tải xe mà có từ `swarm` con trong `near` m quanh mình thì ở lại đánh tới khi súng chính cạn hẳn.
   */
  ammo: { team: 2, low: 0.25, calm: 0.6, far: 30, swarm: 3, near: 14 },
} as const;

interface P3 { x: number; y: number; z: number }
interface Mind {
  c: Character; role: BotRole; react: number; next: number;
  goal: P3 | null; path: NavPoint[] | null; pi: number; pathAt: number; pathFor: P3 | null;
  use: { kind: Use['kind']; id: number } | null; target: UnitRef | null; targetAt: number; seenAt: number; dodge: P3 | null; task: string;
  mark: { x: number; z: number; t: number }; fails: number; noise: { x: number; y: number; t: number }; side: number; strafeAt: number; avoid: Map<string, number>; nadeAt: number; follow: number;
}
/** Quyền tạm cho một việc: một người cứu một nạn nhân, một người một máy. */
interface Lease { by: number; until: number }

/** Đồng đội bot: điều phối viên giao việc theo quyền tạm, mỗi bot tự né, đi và bắn bằng cùng đường với người thật. */
export class VucDaBots {
  private minds = new Map<number, Mind>();
  private leases = new Map<string, Lease>();
  constructor(private m: VucDaMode) {}

  reset() { this.leases.clear(); for (const b of this.minds.values()) { b.goal = b.path = b.use = b.target = b.dodge = null; b.fails = 0; b.avoid.clear(); } }
  roleIndex(c: Character) { const i = BOTS.findIndex((b) => b.name === c.name); return i >= 0 ? i : Math.max(0, this.m.host.chars.indexOf(c)) % BOTS.length; }
  private mind(c: Character): Mind {
    let b = this.minds.get(c.id);
    if (!b) this.minds.set(c.id, b = {
      c, role: BOTS[this.roleIndex(c)].role, react: BOT.react[0] + this.m.rand() * (BOT.react[1] - BOT.react[0]), next: 0, goal: null, path: null, pi: 0, pathAt: 0, pathFor: null, use: null, target: null, targetAt: 0, seenAt: 0, dodge: null, task: '',
      mark: { x: c.pos.x, z: c.pos.z, t: 0 }, fails: 0, noise: { x: 0, y: 0, t: 0 }, side: this.m.rand() < 0.5 ? -1 : 1, strafeAt: 0, avoid: new Map(), nadeAt: 0, follow: this.roleIndex(c),
    });
    return b;
  }

  update(dt: number) {
    const m = this.m, t = m.time;
    for (const [k, l] of this.leases) if (t > l.until) this.leases.delete(k);
    for (const c of m.host.chars) {
      if (c.human || !c.alive) continue;
      const b = this.mind(c), s = m.slot(c);
      if (s.state === 'down') { m.use(c, false, dt); this.crawl(b, dt); continue; }
      if (s.state !== 'up') continue;
      if (t >= b.next) { b.next = t + BOT.think[0] + m.rand() * (BOT.think[1] - BOT.think[0]); this.think(b); s.task = b.task; }
      this.act(b, dt);
    }
  }

  // ───────────────────────── Nghĩ ─────────────────────────

  /** Vùng đánh bot đã kịp nhận ra (mỗi bot chậm 0,3–0,55 giây từ lúc có dấu báo). */
  private known(b: Mind): Strike[] { const t = this.m.time; return this.m.strikes.filter((s) => !s.mark && t >= s.start + b.react && t < s.until + 0.05 && !this.missed(b, s)); }
  /** Bot có lỡ mắt với đòn này không: cố định theo đòn và người, nên không nhấp nháy giữa các lần nghĩ. Đòn lớn cả sân thì luôn thấy. */
  private missed(b: Mind, s: Strike) { if (s.shape.k === 'flood' || s.shape.k === 'all') return false; const v = Math.sin(s.id * 127.1 + b.c.id * 311.7 + this.m.seed * 0.37) * 43758.5453; return v - Math.floor(v) < BOT.blind; }
  private claim(key: string, c: Character): boolean { const l = this.leases.get(key), t = this.m.time; if (l && l.by !== c.id) return false; this.leases.set(key, { by: c.id, until: t + BOT.lease }); return true; }
  private free(key: string, c: Character) { const l = this.leases.get(key); return !l || l.by === c.id; }
  /** Người thật đang cứu / vận hành thì bot không giành. */
  private taken(kind: Use['kind'], id: number, c: Character) { return this.m.host.chars.some((o) => o !== c && this.m.slots.get(o.id)?.use?.kind === kind && this.m.slots.get(o.id)!.use!.id === id); }

  private think(b: Mind) {
    const m = this.m, c = b.c, t = m.time, s = m.slot(c);
    b.goal = null; b.use = null; b.task = '';
    b.dodge = this.dodge(b);
    if (!m.fighting) { this.offDuty(b); b.target = null; return; }
    this.pickTarget(b);
    if (m.time < s.root) { b.task = 'Bị trói'; return; }
    if (this.special(b)) return;
    const job = this.job(b);
    if (job) { b.goal = job.at; b.use = job.use; b.task = job.task; return; }
    if (this.wantAmmo(b)) return;
    if (c.health < maxHp(s.ups) * BOT.medkit && s.kits > 0 && !b.dodge && this.nearest(c) > 4) { m.startHeal(c); b.task = 'Dùng túi cứu thương'; }
    this.station(b);
    b.goal = this.offMouth(c, b.goal);
    void t;
  }

  /** Tránh đòn: chỗ an toàn gần nhất theo những vùng đã nhận ra. */
  private dodge(b: Mind): P3 | null {
    const m = this.m, c = b.c, t = m.time, seen = this.known(b).filter((s) => s.shape.k !== 'flood' && s.shape.k !== 'all');
    const hot = seen.filter((s) => { if (s.hits.has(c.id) || !inside(s.shape, c.pos.x, c.pos.z, c.pos.y, 0.45)) return false; return !s.from || s.owner >= 0 || !this.covered(s, c.pos); });
    if (!hot.length) return null;
    // Đang giữ F mà xong kịp rồi vẫn thoát được với 0,3 giây dư thì làm nốt
    const e = escape(m.ground, c.pos, seen.map((s) => s.shape)) ?? escape(m.ground, c.pos, hot.map((s) => s.shape));
    const u = m.slot(c).use, fire = Math.min(...hot.map((s) => s.fire));
    if (u && e && t + (u.need - u.held) + e.d / 4.6 + BOT.finishPad < fire) return null;
    if (!e) { const f = fwd(c.yaw); return { x: c.pos.x - f.x * 3, y: c.pos.y, z: c.pos.z - f.z * 3 }; }
    return { x: e.x, y: c.pos.y, z: e.z };
  }
  private covered(s: Strike, p: P3) { return !!s.from && [0.5, 1.2].every((h) => !lineOfSight(this.m.host.boxes, s.from!, { x: p.x, y: p.y + h, z: p.z })); }

  /** Triều điện (tủ hoặc đảo khô) và Nhật thực (tời hoặc bệ đá). true: đã có việc. */
  private special(b: Mind): boolean {
    const m = this.m, c = b.c, t = m.time, k = this.known(b), flood = k.find((s) => s.shape.k === 'flood'), dark = k.find((s) => s.shape.k === 'all');
    if (flood) {
      const o = m.machines.find((x) => x.kind === 'cabinet' && x.state === 'ready');
      if (o && !this.taken('machine', o.id, c)) {
        // Người tới kịp và gần nhất nhận tủ; không ai kịp thì lên đảo
        const eta = (x: Character) => dist(x.pos, o) * 1.15 / 5 + RULES.hold.cabinet + 0.4;
        const best = this.team().filter((x) => t + eta(x) < flood.fire).sort((p, q) => eta(p) - eta(q))[0];
        if (best === c && this.claim(`machine${o.id}`, c)) { b.goal = o; b.use = { kind: 'machine', id: o.id }; b.task = 'Ngắt tủ điện'; b.dodge = null; return true; }
      }
      if (c.pos.y < 0.55) {
        const u = m.slot(c).use, g = m.dryGoal(c);
        if (u?.kind === 'revive' && g && t + u.need - u.held + g.d / 4.6 + BOT.finishPad < flood.fire) return false;
        if (g && t + g.d / 4.6 + 1.6 > flood.fire - 1.5) { b.goal = g; b.task = 'Lên đảo khô'; b.dodge = null; return true; }
        // Còn sớm: vẫn cứu người nếu kịp quay lên
        const d = this.downed().find((o) => g && t + dist(o.pos, c.pos) / 4.6 + 3 + 14 / 4.6 < flood.fire && this.free(`revive${o.id}`, c));
        if (!d && g) { b.goal = g; b.task = 'Lên đảo khô'; return true; }
      } else if (!this.downed().some((o) => o.pos.y > 0.5)) { b.task = 'Giữ đảo khô'; b.goal = { x: c.pos.x, y: c.pos.y, z: c.pos.z }; b.dodge = null; return true; }
    }
    if (dark) {
      const o = this.winchJob(b, dark.fire);
      if (o) { b.goal = o; b.use = { kind: 'machine', id: o.id }; b.task = 'Kéo tời ngắt Nhật thực'; return true; }
      const g = m.shelterPath(c);
      if (g) { b.goal = { x: g.x, y: 0, z: g.z }; b.task = 'Nấp sau bệ đá'; b.dodge = null; return true; }
    }
    return false;
  }
  private team() { return this.m.up().filter((c) => !c.human && this.m.time >= this.m.slot(c).root); }
  private downed() { return this.m.host.chars.filter((c) => c.alive && this.m.slot(c).state === 'down'); }
  private nearest(c: Character) { return Math.min(99, ...this.m.mobs.list.map((o) => dist(o, c.pos))); }
  private winchJob(b: Mind, by: number): MachineObj | null {
    const c = b.c, t = this.m.time, dragon = this.m.boss instanceof Dragon ? this.m.boss : null;
    if (!dragon) return null;
    const open = dragon.winches.filter((w) => w.state === 'ready'), latched = dragon.winches.some((w) => w.state === 'latched');
    if (!open.length || (!latched && open.length < 2) || (!latched && this.team().length < 2 && by < 1e8)) return null;
    for (const w of open) {
      if (this.taken('machine', w.id, c) || t + dist(w, c.pos) / 5 + RULES.hold.winch + 0.4 > by) continue;
      if (this.best(w, `machine${w.id}`, ['tech', 'front', 'gunner', 'medic']) === c && this.claim(`machine${w.id}`, c)) return w;
    }
    return null;
  }
  /** Bot hợp việc nhất: gần hơn, đúng vai được cộng điểm, bỏ người đang giữ việc khác hoặc đang cứu. */
  private best(at: { x: number; z: number }, key: string, roles: BotRole[]): Character | null {
    const l = this.leases.get(key), hold = l && this.m.char(l.by);
    if (hold && this.m.standing(hold)) return hold;
    const others = [...this.leases].filter(([k]) => k !== key), busy = new Set(others.map(([, v]) => v.by)), tied = new Set(others.filter(([k]) => k !== 'cart' && k !== 'hold' && !k.startsWith('ammo')).map(([, v]) => v.by));
    const v = (c: Character) => dist(c.pos, at) + Math.max(0, roles.indexOf(this.mind(c).role)) * 3 + (c.health < 35 ? 6 : 0);
    const able = this.team().filter((c) => (this.mind(c).avoid.get(key) ?? 0) < this.m.time).sort((a, b) => v(a) - v(b));
    // Hết người rảnh: người đang đi cùng xe / giữ vòng / đi lấy đạn bỏ đó ra làm, không thì bot sống sót cuối cùng đứng chờ mãi
    return able.find((c) => !busy.has(c.id)) ?? able.find((c) => !tied.has(c.id)) ?? null;
  }

  private job(b: Mind): { at: P3; use: Mind['use']; task: string } | null {
    const m = this.m, c = b.c, t = m.time, o = m.order;
    // Cứu người: sắp hết giờ trước; hai người gục thì cử hai người
    const down = this.downed().sort((p, q) => m.slot(p).bleed - m.slot(q).bleed);
    for (const d of down) {
      const key = `revive${d.id}`;
      if (this.taken('revive', d.id, c) && !m.slot(c).use) continue;
      const wait = this.m.boss instanceof Boar && m.strikes.some((s) => s.owner === -1 && !s.mark && inside(s.shape, d.pos.x, d.pos.z, d.pos.y, 0.6));
      if (wait && m.slot(d).bleed > 6) continue;
      if (this.best(d.pos, key, o?.kind === 'revive' && o.id === d.id ? [] : ['medic', 'front', 'tech', 'gunner']) === c && this.claim(key, c)) return { at: { x: d.pos.x, y: d.pos.y, z: d.pos.z }, use: { kind: 'revive', id: d.id }, task: `Tới cứu ${d.name} (${Math.round(dist(d.pos, c.pos))} m)` };
    }
    // Máy móc
    const w = this.winchJob(b, Infinity);
    if (w) return { at: w, use: { kind: 'machine', id: w.id }, task: w.label };
    for (const x of m.machines) {
      if (x.kind === 'winch' || x.kind === 'cabinet' || !m.machineOpen(x) || this.taken('machine', x.id, c)) continue;
      if (this.nearest(c) < 3 && !m.slot(c).use) continue;
      if (this.best(x, `machine${x.id}`, ['tech', 'front', 'gunner', 'medic']) === c && this.claim(`machine${x.id}`, c)) return { at: x, use: { kind: 'machine', id: x.id }, task: x.label };
    }
    // Lệnh chuột giữa của người chơi
    if (o?.kind === 'go' && t < o.until) return { at: { x: o.x + Math.sin(b.follow * 1.7) * 2, y: o.y, z: o.z + Math.cos(b.follow * 1.7) * 2 }, use: null, task: 'Tập kết' };
    // Giữ vòng, đi cùng xe: luôn có một bot
    if (m.hold >= 0 && m.hold < RULES.circle.seconds && this.best(m.holdSpot, 'hold', ['front', 'medic', 'tech', 'gunner']) === c && this.claim('hold', c)) return { at: m.holdSpot, use: null, task: 'Giữ vòng' };
    if (m.cart && m.phase === 'wave') { const k = m.cart; if (this.best(k, 'cart', ['front', 'tech', 'medic', 'gunner']) === c && this.claim('cart', c)) return { at: { x: k.x + 2.4 * b.side, y: 0, z: k.z + 1.5 }, use: null, task: 'Đi cùng xe' }; }
    return null;
  }
  private wantAmmo(b: Mind): boolean {
    const m = this.m, c = b.c, p = c.slots.primary, A = BOT.ammo;
    if (!p) return false;
    const left = p.reserve + p.mag, share = left / (p.def.mag * RULES.ammo.primary), calm = !m.boss && !m.mobs.list.length;
    if (share > (calm ? A.calm : A.low)) return false;
    if (left > 0 && m.cart && m.mobs.list.filter((o) => dist(o, c.pos) < A.near).length >= A.swarm) return false;
    if (m.boss instanceof Shrimp && m.strikes.some((s) => s.shape.k === 'flood')) return false;
    if (m.boss?.weak && p.mag > 0) return false;
    const spots = m.ammoSpots().map((at, i) => ({ at, i, d: dist(at, c.pos) })).filter((x) => m.ammoLeft(c, x.i) <= 1.5).sort((a, q) => a.d - q.d);
    if (!spots.length || (share > A.low && spots[0].d > A.far)) return false;
    const mine = Array.from({ length: A.team }, (_, i) => `ammo${i}`), key = mine.find((k) => this.leases.get(k)?.by === c.id) ?? mine.find((k) => this.free(k, c));
    if (!key || !this.claim(key, c)) return false;
    b.goal = spots[0].at; b.use = { kind: 'ammo', id: spots[0].i }; b.task = 'Tiếp đạn';
    return true;
  }

  /** Không đứng chặn trước miệng hang: chỗ đứng nào lọt vào đó thì dời ra khỏi, về phía trong sân hoặc dọc vách. */
  private offMouth(c: Character, goal: P3 | null): P3 | null {
    const m = this.m, g = goal ?? { x: c.pos.x, y: c.pos.y, z: c.pos.z }, cave = m.caves.find((v) => dist(v.mouth, g) < BOT.mouth);
    if (!cave) return goal;
    const e = cave.mouth, R = BOT.mouth + 0.3, dz = Math.sqrt(R * R - Math.min(R, Math.abs(g.x - e.x)) ** 2), dx = Math.sqrt(R * R - Math.min(R, Math.abs(g.z - e.z)) ** 2);
    return [{ x: e.x - cave.side * dx, z: g.z }, { x: g.x, z: e.z + dz }, { x: g.x, z: e.z - dz }].map((p) => ({ ...p, y: m.floor(p.x, p.z) }))
      .filter((p) => inRoom(m.stage, p.x, p.z, 1) && m.ground.isFree(p.x, p.z, p.y)).sort((a, b) => dist(a, g) - dist(b, g))[0] ?? goal;
  }
  /** Chỗ đứng bắn khi không có việc: quanh đội / quanh boss, tản ra, có đường bắn, không chen trước mặt nhau. */
  private station(b: Mind) {
    const m = this.m, c = b.c, boss = m.boss;
    b.task ||= boss ? (boss.weak ? 'Bắn điểm yếu' : 'Bắn Boss') : 'Giữ đội hình';
    if (boss instanceof Boar) {
      // Bị nhắm: dẫn boss sao cho trụ hãm nằm trên đường lao
      if (boss.state === 'track' && boss.target === c.id && m.time > boss.at + b.react) {
        const i = boss.baitPillar(c.pos);
        if (i >= 0) { const p = boss.pillars[i], dx = p.x - boss.x, dz = p.z - boss.z, l = Math.hypot(dx, dz) || 1; b.goal = { x: p.x + (dx / l) * 4, y: 0, z: p.z + (dz / l) * 4 }; b.task = `Dụ vào trụ ${i + 1}`; return; }
      }
    }
    const want = boss ? (boss instanceof Dragon ? 0 : BOT.keep.boss) : BOT.keep.wave;
    if (boss instanceof Dragon) {
      const spots = [[17, 19], [27, 19], [37, 19], [47, 19], [32, 14]], q = spots[b.follow % spots.length], p = toWorld(5, q[0], q[1]);
      if (dist(p, c.pos) > 2.5) b.goal = p;
      return;
    }
    if (boss instanceof Shrimp) { const q = toRoom(3, boss.x, boss.z), y = q.y > 22 ? 24 : 20, x = [8, 25, 42, 23, 27][b.follow % 5] + (b.follow > 2 ? 0 : 1.5), p = toWorld(3, x, y, 0.6); if (dist(p, c.pos) > 2) b.goal = p; return; }
    const near = m.mobs.list.map((o) => ({ o, d: dist(o, c.pos) })).sort((p, q) => p.d - q.d)[0];
    if (!boss && near && near.d < BOT.kite) { const g = this.back(b, near.o, 5); if (g) { b.goal = g; return; } }
    const lead = m.up().find((x) => x.human), centre = boss ? { x: boss.x, z: boss.z } : m.cart ? { x: m.cart.x, z: m.cart.z + 2 } : m.hold >= 0 && m.hold < RULES.circle.seconds ? m.holdSpot : lead ? { x: lead.pos.x, z: lead.pos.z } : toWorld(m.stage, room(m.stage).width / 2, room(m.stage).depth * 0.42);
    if (boss) {
      const d = dist(centre, c.pos), a = Math.atan2(c.pos.x - centre.x, c.pos.z - centre.z), crowd = m.up().find((o) => o !== c && dist(o.pos, c.pos) < 3);
      if (d < want - 4 || d > want + 7 || crowd) {
        for (const k of [0, 0.35 * b.side, -0.35 * b.side, 0.8 * b.side, -0.8 * b.side, 1.4]) { const x = centre.x + Math.sin(a + k + (crowd ? 0.4 * b.side : 0)) * want, z = centre.z + Math.cos(a + k + (crowd ? 0.4 * b.side : 0)) * want; if (m.ground.isFree(x, z, 0)) { b.goal = { x, y: 0, z }; return; } }
      }
      return;
    }
    const r = BOT.spread[0] + (b.follow % 2) * (BOT.spread[1] - BOT.spread[0]), a = (b.follow / 5) * Math.PI * 2 + 0.6, gx = centre.x + Math.sin(a) * (m.cart ? 2.6 : r), gz = centre.z + Math.cos(a) * r, g = { x: gx, y: this.m.floor(gx, gz), z: gz };
    if (dist(g, c.pos) > 3 && m.ground.isFree(g.x, g.z, g.y) && !(near && m.time - b.seenAt > BOT.hunt)) b.goal = g;
    else if (!b.target && near) { const o = near.o.lair?.mouth ?? near.o; b.goal = { x: o.x, y: near.o.y, z: o.z }; }   // không thấy ai: ra tìm con gần nhất; con còn trong hang thì chờ ngoài miệng
  }
  private back(b: Mind, o: { x: number; z: number }, len: number): P3 | null {
    const c = b.c, a0 = Math.atan2(c.pos.x - o.x, c.pos.z - o.z), nav = this.m.ground;
    for (const k of [0, 0.6 * b.side, -0.6 * b.side, 1.2 * b.side, -1.2 * b.side]) { const x = c.pos.x + Math.sin(a0 + k) * len, z = c.pos.z + Math.cos(a0 + k) * len; if (nav.walkable(c.pos.x, c.pos.z, x, z, c.pos.y, c.pos.y)) return { x, y: c.pos.y, z }; }
    b.side = -b.side;
    return null;
  }
  /** Ngoài lúc đánh: đi về cửa ra khi qua ải, đứng yên khi chuẩn bị, vẫn cứu người. */
  private offDuty(b: Mind) {
    const m = this.m, c = b.c;
    if (m.phase === 'gather') { const p = marks(m.stage + 1, 'P')[m.host.chars.indexOf(c) % 5]; b.goal = p; b.task = 'Sang sân mới'; return; }
    b.task = 'Chuẩn bị';
  }

  // ───────────────────────── Chọn mục tiêu bắn ─────────────────────────

  private eye(c: Character): P3 { return { x: c.pos.x, y: c.pos.y + c.eyeHeight(), z: c.pos.z }; }
  private sees(c: Character, p: P3) { const e = this.eye(c); return this.m.throughMouth(e, p) && lineOfSight(this.m.host.boxes, e, p); }
  private pickTarget(b: Mind) {
    const m = this.m, c = b.c, cand: { ref: UnitRef; v: number }[] = [], add = (kind: UnitRef['kind'], id: number, partId: string, v: number) => { const ref: UnitRef = { kind, id, part: partId, t: 0 }, p = this.aim(ref, c); if (p && (this.sees(c, p) || (kind === 'mob' && partId === 'body' && this.sees(c, this.high(ref, p))))) cand.push({ ref, v }); };
    // Kén, dây cáp nguy hiểm nhất
    for (const o of m.host.chars) if (o.alive && m.slot(o).cocoon > 0) add('cocoon', o.id, 'cocoon', 100 + (b.role === 'gunner' ? 10 : 0) - (o === c ? -20 : dist(o.pos, c.pos) * 0.3));
    for (const o of m.mobs.list) {
      const d = dist(o, c.pos), spec = MOBS[o.kind];
      if (o.pull) add('rope', o.id, 'rope', 90 - d * 0.3);
      let v = 40 - d * 1.4 + (o.target === c.id ? 5 : 0) + (d < 5 ? 10 : 0) + (1 - o.hp / o.max) * 6 + (spec.elite ? 6 : 0);
      if (o.state === 'howl') v += 35 + (b.role === 'gunner' ? 10 : 0);
      if (m.order?.kind === 'attack' && m.order.id === o.id) v += 40;
      if (o.target !== c.id && this.downed().some((x) => dist(x.pos, o) < 5)) v += 8;
      if (o.kind === 'mai_da') { const f = fwd(o.yaw), dx = c.pos.x - o.x, dz = c.pos.z - o.z; if ((dx * f.x + dz * f.z) / (Math.hypot(dx, dz) || 1) > 0.5) v -= 12; }
      add('mob', o.id, o.state === 'howl' ? 'throat' : 'body', v);
    }
    const boss = m.boss;
    if (boss?.vulnerable && boss.units().length) for (const p of this.bossParts(b)) add('boss', 0, p, (boss.weak && p === boss.weak.id ? 75 : 27) + boss.mul(p) * 6 + (m.order?.kind === 'attack' && m.order.id === -1 ? 30 : 0));
    cand.sort((p, q) => q.v - p.v);
    const top = cand[0]?.ref ?? null, cur = b.target;
    if (top && (!cur || cur.kind !== top.kind || cur.id !== top.id || cur.part !== top.part)) b.targetAt = m.time + (cur && top.kind === 'boss' && cur.kind === 'boss' ? 0.15 : b.react);
    b.target = top;
    if (top || !this.m.mobs.list.length) b.seenAt = m.time;
  }
  /** Thân bị lan can che thì ngắm phần nhô lên. */
  private high(ref: UnitRef, p: P3): P3 { const o = this.m.mobs.get(ref.id); return o ? { x: p.x, y: o.y + this.m.mobs.unit(o).parts[0].box.maxY - 0.08, z: p.z } : p; }
  private bossParts(b: Mind): string[] {
    const o = this.m.boss;
    if (o instanceof Boar) return o.weak ? ['vent', 'rear', 'sideL', 'sideR'] : ['rear', 'sideL', 'sideR', 'head'];
    if (o instanceof Shrimp) return o.weak ? ['gill', 'eye', 'body'] : ['eye', 'body'];
    if (o instanceof Dragon) return o.weak ? ['core'] : o.frac < 0.1 ? ['neck', 'wrist', 'joint'] : o.mul('wrist') > 1 ? ['wrist', 'joint'] : ['joint', 'wrist'];
    void b;
    return [];
  }
  /** Điểm ngắm của một vùng trúng trong thế giới (vùng gần / thấy được nhất). */
  private aim(ref: UnitRef, c: Character): P3 | null {
    const m = this.m;
    if (ref.kind === 'cocoon') { const o = m.char(ref.id); return o && m.slot(o).cocoon > 0 ? { x: o.pos.x, y: o.pos.y + 0.8, z: o.pos.z } : null; }
    const o: Mob | undefined = ref.kind === 'boss' ? undefined : m.mobs.get(ref.id);
    if (ref.kind === 'rope') { const v = o?.pull && m.char(o.pull.id); return o && v ? { x: (o.x + v.pos.x) / 2, y: o.y + 1.2, z: (o.z + v.pos.z) / 2 } : null; }
    const units = ref.kind === 'boss' ? m.boss?.units() ?? [] : o ? [m.mobs.unit(o)] : [];
    let best: P3 | null = null, bd = Infinity;
    for (const u of units) for (const p of u.parts) {
      if (p.id !== ref.part && !(ref.kind === 'mob' && ref.part === 'body' && p === u.parts[0])) continue;
      const lx = (p.box.minX + p.box.maxX) / 2, lz = (p.box.minZ + p.box.maxZ) / 2, y = u.y + (ref.kind === 'mob' && ref.part === 'body' ? Math.min(1.1, p.box.maxY * 0.6) : (p.box.minY + p.box.maxY) / 2), cs = Math.cos(u.yaw), sn = Math.sin(u.yaw);
      const w = { x: u.x + lx * cs + lz * sn, y, z: u.z - lx * sn + lz * cs }, d = dist(w, c.pos);
      if (d < bd) { bd = d; best = w; }
    }
    return best;
  }

  // ───────────────────────── Làm ─────────────────────────

  private act(b: Mind, dt: number) {
    const m = this.m, c = b.c, t = m.time, s = m.slot(c);
    let step: { x: number; z: number } | null = null, walkTo = b.dodge ?? b.goal;
    // Tới chỗ làm việc: đứng lại giữ F
    const u = b.use, near = u && b.goal && !b.dodge && dist(b.goal, c.pos) < (u.kind === 'revive' ? BOT.reach.revive : BOT.reach.prop) && Math.abs(b.goal.y - c.pos.y) < 0.9;
    const can = near && u ? m.usable(c, u) : null, using = !!can && can.kind === u!.kind && can.id === u!.id;
    m.use(c, using, dt, u ?? undefined);
    if (using) walkTo = null;
    if (walkTo) step = b.dodge && dist(b.dodge, c.pos) < 8 && m.ground.walkable(c.pos.x, c.pos.z, b.dodge.x, b.dodge.z, c.pos.y, b.dodge.y) ? this.straight(c, b.dodge) : this.follow(b, walkTo);
    if (!s.use) this.shoot(b, dt, step);
    else if (u?.kind === 'revive') { const o = m.char(u.id); if (o) this.turn(c, yawTo(o.pos.x - c.pos.x, o.pos.z - c.pos.z), -0.5, dt); }
    // Đang bắn mà đứng tại chỗ: né ngang nhẹ, không bước hụt
    if (!step && b.target && !s.use && !s.heal && m.fighting && !(m.boss instanceof Shrimp)) {
      if (t > b.strafeAt) { b.strafeAt = t + 0.6 + m.rand() * 0.9; b.side = -b.side; }
      const x = Math.cos(c.yaw) * b.side * 0.35, z = -Math.sin(c.yaw) * b.side * 0.35;
      if (m.ground.isFree(c.pos.x + x * 3, c.pos.z + z * 3, c.pos.y) && !this.known(b).some((k) => inside(k.shape, c.pos.x + x * 3, c.pos.z + z * 3, c.pos.y, 0.5))) step = { x, z };
    }
    // Không bước vào vùng đánh sắp nổ khi đang đứng ngoài
    if (step && !b.dodge) { const ax = c.pos.x + step.x * 0.9, az = c.pos.z + step.z * 0.9; if (this.known(b).some((k) => k.shape.k !== 'flood' && k.shape.k !== 'all' && k.fire - t < 1.4 && inside(k.shape, ax, az, c.pos.y, 0.35) && !inside(k.shape, c.pos.x, c.pos.z, c.pos.y, 0.35))) { step = null; b.mark.t = t; } }
    c.walking = false; c.wantCrouch = false;
    if (step) step = this.rim(c, step, b.side);
    c.move(step?.x ?? 0, step?.z ?? 0, false, dt, m.host.boxes);
    this.unstick(b, !!step && !m.scene);   // đang chiếu phim thì ai cũng đứng yên, không phải kẹt
  }
  /** Bước tới có sàn không (khe ray, miệng giếng). */
  private solid(c: Character, s: { x: number; z: number }) { return [0.35, 0.8].every((d) => supportBelow(this.m.host.boxes, c.pos.x + s.x * d, c.pos.y + 0.3, c.pos.z + s.z * d, 0.1, 1.4) > -1.5); }
  /** Sắp bước ra mép khe: men theo mép thay vì bước hụt; không còn hướng nào thì đứng lại. */
  private rim(c: Character, s: { x: number; z: number }, side: number) {
    for (const a of [0, 0.5 * side, -0.5 * side, 1.1 * side, -1.1 * side, 1.6 * side, -1.6 * side]) { const cs = Math.cos(a), sn = Math.sin(a), v = { x: s.x * cs - s.z * sn, z: s.x * sn + s.z * cs }; if (this.solid(c, v)) return v; }
    return null;
  }
  private straight(c: Character, g: P3) { const dx = g.x - c.pos.x, dz = g.z - c.pos.z, d = Math.hypot(dx, dz); return d < 0.15 ? null : { x: dx / d, z: dz / d }; }
  private follow(b: Mind, g: P3): { x: number; z: number } | null {
    const c = b.c, nav = this.m.host.nav, t = this.m.time, d = dist(g, c.pos);
    if (d < 0.5) return null;
    if (d < 9 && nav.walkable(c.pos.x, c.pos.z, g.x, g.z, c.pos.y, g.y)) { b.path = null; return this.straight(c, g); }
    if (!b.path || !b.pathFor || dist(b.pathFor, g) > 1.2 || t > b.pathAt + 3) {
      b.path = nav.findPath(c.pos.x, c.pos.z, Math.round(g.x * 2) / 2, Math.round(g.z * 2) / 2, c.pos.y, g.y); b.pathAt = t; b.pathFor = { ...g }; b.pi = 0;
    }
    const p = b.path;
    if (!p?.length) return this.straight(c, g);
    while (b.pi < p.length - 1 && (dist(p[b.pi], c.pos) < 0.25 || (dist(p[b.pi], c.pos) < 0.7 && nav.walkable(c.pos.x, c.pos.z, p[b.pi + 1].x, p[b.pi + 1].z, c.pos.y, p[b.pi + 1].y)))) b.pi++;
    return this.straight(c, p[b.pi]);
  }
  /** 1,5 giây không tiến: tìm đường khác; 3 lần: nhả việc, để bot khác nhận. */
  private unstick(b: Mind, moving: boolean) {
    const c = b.c, t = this.m.time;
    if (!moving || dist(b.mark, c.pos) > 0.7) { b.mark = { x: c.pos.x, z: c.pos.z, t }; if (!moving) b.fails = 0; return; }
    if (t - b.mark.t < BOT.stuck) return;
    b.mark.t = t; b.path = null; b.fails++; b.side = -b.side;
    if (b.fails < BOT.tries) return;
    b.fails = 0; this.m.stats.botStuck++;
    this.m.log(`bot ${c.name} kẹt (${c.pos.x.toFixed(1)}, ${c.pos.z.toFixed(1)}) khi "${b.task}"`);
    for (const [k, l] of this.leases) if (l.by === c.id) { this.leases.delete(k); b.avoid.set(k, t + 6); }
    b.goal = b.use = null;
  }
  private crawl(b: Mind, dt: number) {
    const c = b.c, m = this.m, by = m.up().sort((p, q) => dist(p.pos, c.pos) - dist(q.pos, c.pos))[0];
    m.slot(c).task = 'Chờ cứu';
    const s = by && dist(by.pos, c.pos) > 1.2 ? this.straight(c, { x: by.pos.x, y: 0, z: by.pos.z }) : null;
    c.move(s && this.solid(c, s) ? s.x : 0, s && this.solid(c, s) ? s.z : 0, false, dt, m.host.boxes);
  }

  /** Xoay có giới hạn tốc độ; trả về góc còn lệch. */
  private turn(c: Character, yaw: number, pitch: number, dt: number) {
    const dy = wrap(yaw - c.yaw), dp = pitch - c.pitch, k = Math.min(1, dt * 9), max = BOT.turn * dt;
    c.yaw = wrap(c.yaw + Math.max(-max, Math.min(max, dy * k * 1.6))); c.pitch += Math.max(-max, Math.min(max, dp * k * 1.6));
    return Math.hypot(wrap(yaw - c.yaw), pitch - c.pitch);
  }
  private shoot(b: Mind, dt: number, step: { x: number; z: number } | null) {
    const m = this.m, c = b.c, t = m.time, p = c.slots.primary, q = c.slots.secondary, mid = b.target && t >= b.targetAt ? this.aim(b.target, c) : null, at = mid && b.target!.kind === 'mob' && b.target!.part === 'body' && !this.sees(c, mid) ? this.high(b.target!, mid) : mid;
    // Đạn: đổi súng phụ khi băng chính cạn lúc quái ở sát, nạp khi rảnh
    if (p && c.current !== 'primary' && p.mag + p.reserve > 0 && (!at || (c.weapon.mag === 0 || this.nearest(c) > 7)) && !c.isReloading(t)) m.host.switchWeapon(c, 'primary');
    else if (p && q && c.current === 'primary' && p.mag === 0 && q.mag > 0 && (p.reserve === 0 || (this.nearest(c) < 4 && b.target?.kind === 'mob'))) m.host.switchWeapon(c, 'secondary');
    const w = c.weapon;
    if (w.def.kind !== 'knife' && w.reserve > 0 && !c.isReloading(t) && (w.mag === 0 || (!at && w.mag < w.def.mag * 0.55) || (m.boss && !m.boss.weak && w.mag < w.def.mag * 0.2))) m.host.startReload(c);
    if (!at) { if (step) this.turn(c, yawTo(step.x, step.z), 0, dt); return; }
    // Lựu đạn vào cụm quái
    if (m.fighting && c.grenades.length && t > b.nadeAt && b.target?.kind === 'mob') {
      const o = m.mobs.get(b.target.id), d = o ? dist(o, c.pos) : 0;
      if (o && d > 7 && d < 15 && m.mobs.list.filter((x) => dist(x, o) < 3.2).length >= 3) { b.nadeAt = t + 12; const yaw = c.yaw, pitch = c.pitch; c.yaw = yawTo(o.x - c.pos.x, o.z - c.pos.z); c.pitch = Math.min(0.5, 0.012 * d + 0.02); m.throwNade(c); c.yaw = yaw; c.pitch = pitch; }
      else b.nadeAt = t + 0.6;
    }
    if (t > b.noise.t) { const e = BOT.aim * (1 + c.hSpeed() * 0.12); b.noise = { x: (m.rand() + m.rand() - 1) * e, y: (m.rand() + m.rand() - 1) * e * 0.7, t: t + BOT.settle }; }
    const e = this.eye(c), dx = at.x - e.x, dz = at.z - e.z, d = Math.hypot(dx, dz) || 0.1, kick = Math.min(5, c.recoil) * 0.004;
    const off = this.turn(c, yawTo(dx, dz) + b.noise.x, Math.atan2(at.y - e.y, d) + b.noise.y - kick, dt);
    if (off < Math.max(BOT.fire, Math.atan2(b.target!.kind === 'boss' ? 0.9 : 0.3, d)) && m.canShoot(c) && (t + b.follow * 0.31) % (BOT.burst[0] + BOT.burst[1]) < BOT.burst[0]) { c.semiReady = true; m.host.tryFire(c, true); }
  }
}
