import { moveCharacter, rayAABB, lineOfSight, type AABB } from '../../world/collision';
import { CAVE, room, type Cave } from '../../world/kheVong/layout';
import type { NavPoint } from '../../world/nav';
import type { Character } from '../character';
import { BODY, MOB_FX as FX, MOBS, RULES, BALANCE, PACE, type MobKind } from './config';
import type { VucDaMode } from './mode';
import { dist, fwd, wrap, yawTo } from './strikes';

/** Một vùng trúng đạn trong hệ toạ độ của con quái (mặt nhìn về −Z). */
export interface Part { id: string; box: AABB }
/** Thứ bắn trúng được: quái, boss, dây cáp, kén. */
export interface Unit { x: number; y: number; z: number; yaw: number; reach: number; parts: Part[] }
export const part = (id: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Part => ({ id, box: { minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1, kind: 'wall' } });

const _o = { x: 0, y: 0, z: 0 }, _d = { x: 0, y: 0, z: 0 };
/** Tia (đơn vị) trúng vùng nào của `u` trước nhất trong maxT. */
export function rayUnit(u: Unit, o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, maxT: number): { part: string; t: number } | null {
  const dx = u.x - o.x, dy = u.y + u.reach * 0.5 - o.y, dz = u.z - o.z, k = dx * d.x + dy * d.y + dz * d.z;
  if (k < -u.reach || k > maxT + u.reach || dx * dx + dy * dy + dz * dz - k * k > u.reach * u.reach) return null;
  const c = Math.cos(u.yaw), s = Math.sin(u.yaw), ox = -dx, oz = -dz;
  _o.x = ox * c - oz * s; _o.z = ox * s + oz * c; _o.y = o.y - u.y;
  _d.x = d.x * c - d.z * s; _d.z = d.x * s + d.z * c; _d.y = d.y;
  let best: { part: string; t: number } | null = null;
  for (const p of u.parts) { const t = rayAABB(_o, _d, p.box, best?.t ?? maxT); if (t >= 0 && t < (best?.t ?? maxT)) best = { part: p.id, t }; }
  return best;
}

export const MOB_PARTS: Record<MobKind, Part[]> = {
  bat_nhay: [part('body', -0.38, 0, -0.42, 0.38, 0.78, 0.42)],
  tho_lo: [part('body', -0.45, 0, -0.32, 0.45, 1.5, 0.32), part('lamp', -0.2, 1.5, -0.25, 0.2, 1.9, 0.22)],
  phun_bun: [part('body', -0.55, 0, -0.6, 0.55, 1.25, 0.35), part('hump', -0.42, 0.85, 0.1, 0.42, 1.65, 0.75)],
  keo_cap: [part('body', -0.5, 0, -0.38, 0.5, 2.25, 0.38)],
  mai_da: [part('shell', -1.05, 0, -1, 1.05, 3.2, 1)],
  be_tru: [part('body', -0.9, 0, -0.7, 0.9, 4, 0.7), part('elbow', -1.6, 1.5, -0.6, -0.9, 2.6, 0.5), part('elbow', 0.9, 1.5, -0.6, 1.6, 2.6, 0.5)],
  goi_bay: [part('body', -0.62, 0, -0.45, 0.62, 2.6, 0.5), part('throat', -0.3, 1.75, -0.75, 0.3, 2.3, -0.4)],
};

/** Nửa bề ngang thân (m), tính từ các vùng trúng đạn. */
const girth = (k: MobKind) => Math.max(...MOB_PARTS[k].map((p) => Math.max(-p.box.minX, p.box.maxX)));
const length = (k: MobKind) => Math.max(...MOB_PARTS[k].map((p) => Math.max(-p.box.minZ, p.box.maxZ)));
/** Tốc độ lao trong hang: con chậm cũng phải rướn cho kịp hết giờ báo. */
export const lairSpeed = (k: MobKind) => Math.max(BALANCE.enemies[k].speedMps, RULES.lair.rush);
/** Con cao hơn trần hang phải khom khi còn trong hang (tỷ lệ chiều cao, 1 = đứng thẳng), ra tới sân thì đứng dần lên. Hình và vùng trúng đạn dùng chung. */
export function stoop(kind: MobKind, stage: number, x: number): number {
  const low = (CAVE.height - RULES.lair.stoop) / MOBS[kind].height;
  return low >= 1 ? 1 : 1 - (1 - low) * Math.min(1, Math.max(0, Math.abs(x) - (room(stage).width / 2 - 2.5)) / 1.5);
}
/** Chỗ và lúc ra đời của một con trong nhóm: `lat` lệch ngang, `deep` cách mặt vách, `at` giây so với lúc hết giờ báo (âm: sớm hơn). */
export interface LairSpot { kind: MobKind; lat: number; deep: number; at: number }
/** Xếp nhóm quái trong lòng hang: con nhanh, con gọn đi trước; mỗi hàng một hoặc hai con so le; hàng sau ra đời khi hàng trước đã chạy khỏi chỗ. Hàng đầu tới miệng đúng lúc hết giờ báo. */
export function lineUp(g: MobKind[]): LairSpot[] {
  const list = [...g].sort((a, b) => lairSpeed(b) - lairSpeed(a) || girth(a) - girth(b)), gap = RULES.lair.gap, out: LairSpot[] = [];
  let at = list.length ? -CAVE.from / lairSpeed(list[0]) : 0;
  for (let i = 0; i < list.length;) {
    const a = list[i], b = list[i + 1], wide = b ? 2 * (girth(a) + girth(b)) + gap : Infinity, row = wide <= CAVE.width - gap ? [a, b] : [a];
    if (row.length > 1) { out.push({ kind: a, lat: girth(a) - wide / 2, deep: CAVE.from, at }, { kind: b, lat: wide / 2 - girth(b), deep: CAVE.from + gap, at }); } else out.push({ kind: a, lat: 0, deep: CAVE.from, at });
    i += row.length;
    if (i < list.length) at += (Math.max(...row.map(length)) + length(list[i]) + 2 * gap) / Math.min(...row.map(lairSpeed));
  }
  return out;
}

export type MobState = 'walk' | 'wind' | 'act' | 'howl' | 'pull';
export interface Mob {
  id: number; kind: MobKind; x: number; y: number; z: number; yaw: number; hp: number; max: number;
  state: MobState; at: number; until: number; next: number; born: number;
  vel: { x: number; y: number; z: number }; ground: boolean;
  target: number; retarget: number; path: NavPoint[] | null; pi: number; pathAt: number;
  strike: number; howls: number; howlAt: number; howlDmg: number; openUntil: number;
  pull: { id: number; hp: number; left: number; x: number; z: number } | null;
  mark: { x: number; z: number; t: number }; summoned: boolean; seed: number;
  /** Lần cuối ra đòn hoặc trúng đạn: im quá lâu là đang kẹt ở đâu đó. */
  busy: number;
  /** Hang đang ở trong; null: đã ra sân. */
  lair: Cave | null;
}

/** Bảy loại quái: đi đường, chọn mục tiêu, ra đòn (mục 04). Chỉ chạy ở máy chủ phòng. */
export class Mobs {
  list: Mob[] = [];
  private nextId = 1;
  private commits: { id: number; t: number }[] = [];
  private paths = 0;
  constructor(private m: VucDaMode) {}

  clear() { this.list = []; this.commits = []; }
  get(id: number) { return this.list.find((o) => o.id === id); }
  unit(o: Mob): Unit {
    const k = stoop(o.kind, this.m.stage, o.x), parts = MOB_PARTS[o.kind];
    return { x: o.x, y: o.y, z: o.z, yaw: o.yaw, reach: MOBS[o.kind].height + 0.6, parts: k < 1 ? parts.map((p) => ({ id: p.id, box: { ...p.box, minY: p.box.minY * k, maxY: p.box.maxY * k } })) : parts };
  }
  /** Thả một con. `old`: con kẹt được thay bằng con này, giữ máu và số lần đã hú. */
  add(kind: MobKind, x: number, z: number, summoned = false, old?: Pick<Mob, 'hp' | 'howls'>): Mob {
    const max = this.m.hpOf(BALANCE.enemies[kind].hp), t = this.m.time, lair = this.m.caveAt(x, z), run = lair ? -lair.side * lairSpeed(kind) : 0;
    const o: Mob = {
      id: this.nextId++, kind, x, y: this.m.floor(x, z), z, yaw: lair ? yawTo(-lair.side, 0) : 0, hp: old?.hp ?? max, max, state: 'walk', at: t, until: 0, next: t + RULES.lair.grace, born: t, vel: { x: run, y: 0, z: 0 }, ground: true,
      target: -1, retarget: 0, path: null, pi: 0, pathAt: 0, strike: 0, howls: old?.howls ?? 0, howlAt: t + FX.howl.first, howlDmg: 0, openUntil: 0, pull: null, mark: { x, z, t }, summoned, seed: this.m.rand(), busy: t, lair,
    };
    this.list.push(o);
    return o;
  }
  lampOn(o: Mob) { return o.state === 'wind' || (this.m.time * 0.6 + o.seed * 7) % 1 < 0.62; }

  /** Hệ số của vùng trúng; `dir`: hướng đạn bay. */
  mul(o: Mob, p: string, dir: { x: number; z: number }): number {
    if (p === 'lamp') return this.lampOn(o) ? FX.lamp : 1;
    if (p === 'hump') return FX.hump;
    if (p === 'elbow') return this.m.time < o.openUntil ? FX.elbow.mul : 1;
    if (p === 'shell') { const f = fwd(o.yaw), l = Math.hypot(dir.x, dir.z) || 1, k = (dir.x * f.x + dir.z * f.z) / l; return k < -0.5 ? FX.shell.front : k > 0.5 ? FX.shell.back : FX.shell.side; }
    return 1;
  }
  /** Trừ máu; trả về sát thương hữu hiệu. */
  hurt(o: Mob, dmg: number, p: string): number {
    const real = Math.min(o.hp, dmg);
    o.hp -= dmg; o.busy = this.m.time;
    if (o.state === 'howl' && p === 'throat') { o.howlDmg += dmg; if (o.howlDmg >= FX.howl.interrupt) { o.state = 'walk'; o.next = this.m.time + 1; this.m.fx({ k: 'stun', x: o.x, y: o.y + 2, z: o.z }); } }
    if (o.hp <= 0) this.die(o);
    return real;
  }
  private die(o: Mob) {
    const i = this.list.indexOf(o);
    if (i >= 0) this.list.splice(i, 1);
    this.m.cancelStrikes((s) => s.owner === o.id && s.fire > this.m.time);
    this.m.fx({ k: 'mobDie', id: o.id, mob: o.kind, x: o.x, y: o.y, z: o.z, yaw: o.yaw });
  }

  update(dt: number) {
    const t = this.m.time;
    this.paths = 2;
    this.commits = this.commits.filter((c) => t - c.t < RULES.commit.window);
    for (const o of [...this.list]) if (o.hp > 0) this.step(o, dt);
    // Tách nhau
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) {
      const a = this.list[i], b = this.list[j], r = MOBS[a.kind].radius + MOBS[b.kind].radius, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d >= r || Math.abs(a.y - b.y) > 2) continue;
      const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0, k = Math.min(3, (r - d) * 6) * dt, wa = MOBS[a.kind].big ? 0.2 : 1, wb = MOBS[b.kind].big ? 0.2 : 1;
      this.nudge(a, -nx * k * wa, -nz * k * wa); this.nudge(b, nx * k * wb, nz * k * wb);
    }
  }
  private nudge(o: Mob, dx: number, dz: number) { if (o.lair ? this.m.fitsLair(o.x + dx, o.y, o.z + dz) : this.m.fits(o.x + dx, o.y, o.z + dz)) { o.x += dx; o.z += dz; } }

  /** Còn trong hang: chỉ lao thẳng ra miệng, chưa săn ai, chưa ra đòn, nên không bao giờ đánh qua vách. Vào hẳn trong sân mới thành quái thường (và lưới chắn không cho lùi lại vào hang). */
  private emerge(o: Mob, c: Cave, dt: number) {
    const m = this.m, t = m.time, R = RULES.lair, aim = Math.max(c.minZ + BODY.radius + 0.2, Math.min(c.maxZ - BODY.radius - 0.2, o.z)), speed = lairSpeed(o.kind), k = Math.min(1, dt * 10);
    o.vel.x += (-c.side * speed - o.vel.x) * k; o.vel.z += ((aim - o.z) * 3 - o.vel.z) * k; o.vel.y -= 20 * dt;
    o.ground = moveCharacter(m.lairBoxes, o, o.vel, dt, BODY.radius, Math.min(BODY.height, MOBS[o.kind].height), o.ground);
    this.face(o, yawTo(-c.side, 0), dt);
    if ((c.wall - o.x) * c.side >= R.exit) { o.lair = null; o.next = t + R.grace; o.howlAt = t + FX.howl.first; o.busy = t; o.mark = { x: o.x, z: o.z, t }; } else if (t - o.born > R.giveUp) this.move(o);
  }
  private step(o: Mob, dt: number) {
    if (o.lair) { this.emerge(o, o.lair, dt); return; }
    const m = this.m, t = m.time, spec = MOBS[o.kind], bal = BALANCE.enemies[o.kind];
    const c = this.pickTarget(o);
    let want: { x: number; z: number } | null = null, speed = bal.speedMps;
    if (o.state === 'wind') {
      if (t >= o.until) this.release(o, c);
    } else if (o.state === 'act') {
      if (o.kind === 'bat_nhay') { const f = fwd(o.yaw); want = f; speed = spec.reach / FX.leapTime; }
      if (t >= o.until) o.state = 'walk';
    } else if (o.state === 'howl') {
      if (t >= o.until) { o.state = 'walk'; o.next = t + 1; m.summon('bat_nhay', FX.howl.count, { x: o.x, z: o.z }); }
    } else if (o.state === 'pull') this.pulling(o, dt);
    else if (c) {
      const dx = c.pos.x - o.x, dz = c.pos.z - o.z, d = Math.hypot(dx, dz);
      if (o.kind === 'goi_bay' && t >= o.howlAt && o.howls < FX.howl.max) {
        o.howls++; o.howlAt = t + FX.howl.every; o.howlDmg = 0; o.state = 'howl'; o.at = t; o.until = t + FX.howl.time;
        m.fx({ k: 'howl', x: o.x, y: o.y + 2, z: o.z });
      } else {
        const ranged = o.kind === 'phun_bun' || o.kind === 'keo_cap', stop = o.kind === 'phun_bun' ? 11 : o.kind === 'keo_cap' ? 8 : spec.reach * 0.7;
        const near = d < (o.kind === 'bat_nhay' ? 3.6 : o.kind === 'mai_da' ? 2.6 : spec.reach) + 0.2, see = Math.abs(c.pos.y - o.y) < 1.6 && lineOfSight(m.host.boxes, { x: o.x, y: o.y + Math.min(1.4, spec.height * 0.8), z: o.z }, { x: c.pos.x, y: c.pos.y + 1, z: c.pos.z });
        if (d > stop || !see) want = this.route(o, c.pos, d, see);
        this.face(o, want && !(near && see) ? yawTo(want.x, want.z) : yawTo(dx, dz), dt);
        const aligned = Math.abs(wrap(yawTo(dx, dz) - o.yaw)) < 0.35;
        if (near && see && aligned && t >= o.next && this.mayCommit(o, c)) { this.windUp(o, c); want = null; }
        else if (ranged && d < 5 && see && t < o.next) { want = { x: -dx / d, z: -dz / d }; speed *= 0.7; if (!m.host.nav.isFree(o.x + want.x, o.z + want.z, o.y)) want = null; }
      }
    }
    // Bẻ Trụ ưu tiên chặn xe
    if (o.kind === 'be_tru' && m.cart && o.state === 'walk' && (!c || dist(c.pos, o) > 5)) {
      const g = { x: m.cart.x, y: 0, z: m.cart.z - 2.6 }, d = dist(g, o);
      want = d > 1 ? this.route(o, g, d, false) : null;
      if (want) this.face(o, yawTo(want.x, want.z), dt);
    }
    const k = Math.min(1, dt * 10), l = want ? Math.hypot(want.x, want.z) || 1 : 1;
    const vx = want ? (want.x / l) * speed : 0, vz = want ? (want.z / l) * speed : 0;
    o.vel.x += (vx - o.vel.x) * (o.state === 'act' ? 1 : k); o.vel.z += (vz - o.vel.z) * (o.state === 'act' ? 1 : k);
    o.vel.y -= 20 * dt;
    const px = o.x, pz = o.z, py = o.y, reach = Math.hypot(o.vel.x, o.vel.z) * dt + BODY.radius * 2;
    o.ground = moveCharacter(m.host.boxes, o, o.vel, dt, BODY.radius, Math.min(BODY.height, spec.height), o.ground);
    // Va chạm hất đi xa hơn sức đi (chen vào sườn dốc, mép bệ): giữ nguyên chỗ, tìm đường lại; vẫn vướng sau 1 giây thì đưa về hang
    if (Math.hypot(o.x - px, o.z - pz) > reach) { o.x = px; o.z = pz; o.y = Math.max(0, py); o.vel.x = o.vel.y = o.vel.z = 0; o.path = null; if (t - o.mark.t > 1) { this.move(o); return; } }
    if (o.y < py - 0.6 && o.y < -0.3 || o.y < -0.5) { o.x = px; o.z = pz; o.y = Math.max(0, py); o.vel.y = 0; o.path = null; }   // không tự rơi xuống khe
    // Mắc kẹt lâu: thay bằng cá thể khác cùng máu ra từ hang gần nhất, không cộng thưởng
    if (dist(o, o.mark) > 1 || o.state !== 'walk' || (c && dist(c.pos, o) < spec.reach + 3 && t - o.busy < 6)) o.mark = { x: o.x, z: o.z, t };
    else if (t - o.mark.t > 7) { this.move(o); return; }
    if (t - o.busy > RULES.idleMob) this.move(o);
  }
  /** Đưa con quái kẹt về hang gần nhất để chạy ra lại, giữ nguyên máu. */
  private move(o: Mob) {
    const m = this.m, i = this.list.indexOf(o);
    if (i < 0) return;
    m.stats.mobStuck++; m.log(`quái kẹt ${o.kind} (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`);
    if (o.pull) this.cutRope(o);
    this.list.splice(i, 1);
    m.cancelStrikes((s) => s.owner === o.id && s.fire > m.time);
    m.resend(o);
  }
  private face(o: Mob, yaw: number, dt: number) { const d = wrap(yaw - o.yaw), k = MOBS[o.kind].turn * dt; o.yaw = wrap(o.yaw + Math.max(-k, Math.min(k, d))); }

  private pickTarget(o: Mob): Character | null {
    const m = this.m, cur = m.char(o.target);
    if (o.state !== 'walk') return cur;   // đòn đã khoá thì không đổi mục tiêu
    if (cur && m.standing(cur) && m.time < o.retarget) return cur;
    o.retarget = m.time + 1.6 + o.seed;
    let best: Character | null = null, bv = Infinity;
    for (const c of m.up()) {
      const v = dist(c.pos, o) + this.list.filter((x) => x !== o && x.target === c.id).length * 1.8 - (c.id === o.target ? 2 : 0);
      if (v < bv) { bv = v; best = c; }
    }
    o.target = best?.id ?? -1;
    return best;
  }
  /** Tối đa 2 quái nhỏ cùng cam kết đòn vào một người trong 0,6 giây. */
  private mayCommit(o: Mob, c: Character) {
    if (MOBS[o.kind].big) return true;
    if (this.commits.filter((x) => x.id === c.id).length >= RULES.commit.max) { o.next = this.m.time + 0.3 + o.seed * 0.3; return false; }
    if (o.kind === 'keo_cap' && (this.m.time < this.m.slot(c).pullFree || this.m.bossBusy(c))) return false;
    this.commits.push({ id: c.id, t: this.m.time });
    return true;
  }

  private windUp(o: Mob, c: Character) {
    const m = this.m, t = m.time, spec = MOBS[o.kind], fire = t + spec.wind, dmg = BALANCE.enemies[o.kind].damage;
    o.state = 'wind'; o.at = o.busy = t; o.until = fire; o.next = t + Math.max(BALANCE.enemies[o.kind].cycleSeconds * PACE[m.tier].cycleMul, spec.wind + 0.3);
    o.yaw = yawTo(c.pos.x - o.x, c.pos.z - o.z);
    const base = { x: o.x, z: o.z, yaw: o.yaw }, from = { x: o.x, y: o.y + 1, z: o.z };
    const add = (shape: Parameters<VucDaMode['strike']>[1], active = 0.15) => { o.strike = m.strike(o.kind, shape, { fire, active, dmg, owner: o.id, from }).id; };
    if (o.kind === 'bat_nhay') add({ k: 'strip', ...base, len: spec.reach + 0.5, w: FX.leapWidth }, FX.leapTime);
    else if (o.kind === 'tho_lo') add({ k: 'fan', ...base, r: spec.reach + 0.35, arc: FX.fan });
    else if (o.kind === 'phun_bun') { add({ k: 'circle', x: c.pos.x, z: c.pos.z, r: FX.mudRadius }); m.fx({ k: 'mud', x: o.x, y: o.y + 1.2, z: o.z, tx: c.pos.x, ty: c.pos.y, tz: c.pos.z, at: t, until: fire }); }
    else if (o.kind === 'keo_cap') add({ k: 'strip', ...base, len: spec.reach, w: FX.cableWidth });
    else if (o.kind === 'mai_da') add({ k: 'fan', ...base, r: spec.reach + 0.6, arc: 1.9 });
    else if (o.kind === 'be_tru') add({ k: 'circle', x: o.x, z: o.z, r: spec.reach });
    else add({ k: 'fan', ...base, r: spec.reach + 0.3, arc: FX.fan });
  }
  private release(o: Mob, _c: Character | null) {
    const t = this.m.time;
    o.state = 'act'; o.at = t; o.until = t + (o.kind === 'bat_nhay' ? FX.leapTime : 0.3);
    if (o.kind === 'be_tru') o.openUntil = t + FX.elbow.seconds;
    if (o.kind === 'mai_da' || o.kind === 'be_tru') this.m.fx({ k: 'slam', x: o.x, y: o.y, z: o.z, r: MOBS[o.kind].reach });
  }
  /** Dây cáp vừa trúng người: bắt đầu kéo. */
  hook(o: Mob, c: Character) {
    o.state = 'pull'; o.at = this.m.time; o.until = this.m.time + 1.2;
    o.pull = { id: c.id, hp: FX.ropeHp, left: FX.pullMax, x: c.pos.x, z: c.pos.z };
  }
  cutRope(o: Mob) { const c = o.pull && this.m.char(o.pull.id); if (c) this.m.slot(c).pullFree = this.m.time + RULES.pullImmune; o.pull = null; o.state = 'walk'; o.next = Math.max(o.next, this.m.time + 2); }
  private pulling(o: Mob, dt: number) {
    const p = o.pull, m = this.m, c = p && m.char(p.id);
    if (!p || !c || !m.standing(c) || p.left <= 0 || m.time >= o.until) { this.cutRope(o); return; }
    const dx = o.x - c.pos.x, dz = o.z - c.pos.z, d = Math.hypot(dx, dz), s = Math.min(p.left, FX.pullSpeed * dt), nx = c.pos.x + (dx / (d || 1)) * s, nz = c.pos.z + (dz / (d || 1)) * s;
    if (d < 1.6 || !m.fits(nx, c.pos.y, nz) || !lineOfSight(m.host.boxes, { x: o.x, y: o.y + 1.4, z: o.z }, { x: c.pos.x, y: c.pos.y + 1, z: c.pos.z })) { this.cutRope(o); return; }   // không kéo qua tường hoặc vực
    c.pos.x = nx; c.pos.z = nz; p.left -= s; p.x = nx; p.z = nz;
  }

  /** Hướng đi tới đích: thẳng nếu trống, không thì theo lưới. */
  private route(o: Mob, g: { x: number; y: number; z: number }, d: number, see: boolean): { x: number; z: number } | null {
    const nav = this.m.host.nav, t = this.m.time;
    if (see && d < 14 && nav.walkable(o.x, o.z, g.x, g.z, o.y, g.y)) { o.path = null; return { x: (g.x - o.x) / (d || 1), z: (g.z - o.z) / (d || 1) }; }
    if ((!o.path || t > o.pathAt) && this.paths > 0) {
      this.paths--;
      o.pathAt = t + 0.8 + o.seed * 0.6;
      o.path = nav.findPath(o.x, o.z, Math.round(g.x * 2) / 2, Math.round(g.z * 2) / 2, o.y, g.y) ?? nav.findPath(o.x, o.z, g.x, g.z, o.y, g.y);
      o.pi = 0;
    }
    const p = o.path;
    if (!p?.length) return null;
    // Chỉ bỏ mốc khi đã đứng đúng chỗ, hoặc từ đây đi thẳng được tới mốc sau (không cắt góc vào thành bệ)
    for (let q = Math.hypot(p[o.pi].x - o.x, p[o.pi].z - o.z); o.pi < p.length - 1 && (q < 0.25 || (q < 0.7 && nav.walkable(o.x, o.z, p[o.pi + 1].x, p[o.pi + 1].z, o.y, p[o.pi + 1].y))); q = Math.hypot(p[o.pi].x - o.x, p[o.pi].z - o.z)) o.pi++;
    const w = p[o.pi], dx = w.x - o.x, dz = w.z - o.z, l = Math.hypot(dx, dz);
    return l < 0.2 ? null : { x: dx / l, z: dz / l };
  }
}
