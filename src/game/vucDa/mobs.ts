import { moveCharacter, rayAABB, lineOfSight, type AABB } from '../../world/collision';
import { CAVE, CAVES, type Cave } from '../../world/kheVong/layout';
import type { NavPoint } from '../../world/nav';
import type { Character } from '../character';
import { BODY, MOBS, RULES, TIERS, type MobKind } from './config';
import { ACTS, type Cast } from './mobActs';
import type { VucDaMode } from './mode';
import { BODIES } from './species/bodies';
import { dist, fwd, wrap, yawTo } from './strikes';
import type { Box6 } from './zodiac';

/** Một vùng trúng đạn trong hệ toạ độ của con quái (mặt nhìn về −Z). */
export interface Part { id: string; box: AABB }
/** Thứ bắn trúng được: quái, boss, đạo cụ. `over`: vùng đè lên thân (chỗ ngắt chiêu, điểm yếu, chốt): đạn đã trúng thân mà đường bay đi qua đây thì tính vào đây. */
export interface Unit { x: number; y: number; z: number; yaw: number; reach: number; parts: Part[]; over?: Part[] }
export const part = (id: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Part => ({ id, box: { minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1, kind: 'wall' } });
export const partOf = (id: string, b: Box6): Part => part(id, ...b);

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
  if (u.over) for (const p of u.over) { const lim = best ? best.t + 1.6 : maxT, t = rayAABB(_o, _d, p.box, lim); if (t >= 0 && t < lim) return { part: p.id, t: Math.min(t, best?.t ?? t) }; }
  return best;
}

const PARTS = new Map<MobKind, { parts: Part[]; cut: Part[]; raised: Part[] }>();
/** Vùng trúng đạn của một loài (dựng một lần); `raised`: mọi vùng lúc đang báo đòn. */
export function mobParts(kind: MobKind) {
  let p = PARTS.get(kind);
  if (!p) { const b = BODIES[kind], parts = b.parts.map(([id, ...box]) => partOf(id, box)); PARTS.set(kind, p = { parts, cut: [partOf('cut', b.cut)], raised: b.raised ? [...parts, ...b.raised.map(([id, ...box]) => partOf(id, box))] : parts }); }
  return p;
}
/** Nửa bề ngang và nửa bề dài thân (m), tính từ các vùng trúng đạn. */
const girth = (k: MobKind) => Math.min(CAVE.width / 2 - 0.3, Math.max(...mobParts(k).parts.map((p) => Math.max(-p.box.minX, p.box.maxX))));
const length = (k: MobKind) => Math.max(...mobParts(k).parts.map((p) => Math.max(-p.box.minZ, p.box.maxZ)));
/** Tốc độ lao trong hang: con chậm cũng phải rướn cho kịp hết giờ báo. */
export const lairSpeed = (k: MobKind) => Math.max(MOBS[k].speed, RULES.lair.rush);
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

/** walk: đi săn; wind: báo chiêu riêng; act: chiêu đang diễn ra; swing: vung đòn thường; stun: choáng vì bị ngắt; leave: Hộ vệ đang rút. */
export type MobState = 'walk' | 'wind' | 'act' | 'swing' | 'stun' | 'leave';
export const MOB_STATES: readonly MobState[] = ['walk', 'wind', 'act', 'swing', 'stun', 'leave'];
export interface Mob {
  id: number; kind: MobKind; x: number; y: number; z: number; yaw: number; hp: number; max: number;
  state: MobState; at: number; until: number;
  /** Lúc được ra chiêu riêng / đánh thường kế. */ next: number; hitAt: number; born: number;
  vel: { x: number; y: number; z: number }; ground: boolean;
  target: number; retarget: number; path: NavPoint[] | null; pi: number; pathAt: number;
  mark: { x: number; z: number; t: number }; summoned: boolean; seed: number;
  /** Lần cuối ra đòn hoặc trúng đạn: im quá lâu là đang kẹt ở đâu đó. */ busy: number;
  /** Hang đang ở trong (chỉ số trong CAVES); −1: đã ra sân. */ lair: number;
  /** Các đoạn còn phải lao trong chiêu. */ run: { yaw: number; len: number }[];
  /** Sát thương đã ăn vào chỗ ngắt trong lần báo này. */ broken: number;
  /** Được giảm sát thương tới lúc này (Xà Y); đi chậm tới lúc này và hệ số; chiêu nổ lần cuối. */ shield: number; chill: number; chillMul: number; struck: number;
  /** Đòn đánh thường gần nhất trúng đích lúc này (để thu tay về). */ swung: number;
  /** Gà Canh đã gáy. */ called: boolean;
  /** Bóng dụ của Chuông Ảo Ảnh: tới lúc này thì đuổi theo bóng. */ fooled: number;
  /** Đang cháy vì Họng Lửa: tới lúc này, nhịp kế, ai đốt, sát thương mỗi giây. */ burn?: number; burnNext?: number; burnBy?: number; burnDps?: number;
  /** Số phát trúng đang đếm cho Đinh Lôi, theo từng người bắn. */ pins?: Record<number, { n: number; at: number; last: number }>;
}

const RUN = 12;
/** Quái: đi đường, chọn mục tiêu, ra chiêu (So_Quai.md). Chỉ chạy ở máy chủ phòng. */
export class Mobs {
  list: Mob[] = [];
  nextId = 1;
  private paths = 0;
  constructor(private m: VucDaMode) {}

  clear() { this.list = []; }
  get(id: number) { return this.list.find((o) => o.id === id); }
  unit(o: Mob): Unit { const p = mobParts(o.kind); return { x: o.x, y: o.y + MOBS[o.kind].fly, z: o.z, yaw: o.yaw, reach: MOBS[o.kind].height + 0.9, parts: o.state === 'wind' ? p.raised : p.parts, over: o.state === 'wind' ? p.cut : undefined }; }
  /** Thả một con. `old`: con kẹt hoặc Hộ vệ trở lại, giữ máu và số riêng. */
  add(kind: MobKind, x: number, z: number, summoned = false, old?: Pick<Mob, 'hp' | 'max' | 'id' | 'called'>): Mob {
    const m = this.m, t = m.time, max = old?.max ?? m.mobHp(kind), lair = CAVES.findIndex((c) => c.stage === m.stage && x > c.minX - 0.01 && x < c.maxX + 0.01 && z > c.minZ && z < c.maxZ), side = lair < 0 ? 0 : CAVES[lair].side;
    const o: Mob = {
      id: old?.id ?? this.nextId++, kind, x, y: m.floorAt(x, z), z, yaw: side ? yawTo(-side, 0) : 0, hp: old?.hp ?? max, max, state: 'walk', at: t, until: 0, next: t + RULES.lair.grace + 1 + m.rand() * 2, hitAt: 0, born: t, vel: { x: -side * lairSpeed(kind), y: 0, z: 0 }, ground: true,
      target: -1, retarget: 0, path: null, pi: 0, pathAt: 0, mark: { x, z, t }, summoned, seed: m.rand(), busy: t, lair, run: [], broken: 0, shield: 0, chill: 0, chillMul: 1, struck: -9, swung: -9, called: old?.called ?? false, fooled: 0,
    };
    this.list.push(o);
    return o;
  }

  /** Hệ số của vùng trúng; `dir`: hướng đạn bay. */
  mul(o: Mob, p: string, dir: { x: number; z: number }): number {
    let k = p === 'head' ? 1.5 : 1;
    const front = o.state === 'wind' ? ACTS[o.kind]?.front : undefined;
    if (front && p !== 'cut') { const f = fwd(o.yaw), l = Math.hypot(dir.x, dir.z) || 1; if ((dir.x * f.x + dir.z * f.z) / l < -0.35) k *= front; }
    if (this.m.time < o.shield) k *= 0.7;
    return k;
  }
  /** Trừ máu; trả về sát thương hữu hiệu. `brk`: phần tính vào việc ngắt chiêu. */
  hurt(o: Mob, dmg: number, p: string, brk = dmg): { real: number; cut: boolean } {
    const m = this.m, spec = MOBS[o.kind], t = m.time;
    let floor = 0, cut = false;
    // Hộ vệ ở hiệp thường: chạm ngưỡng thì chặn phần thừa và rút lui
    if (spec.role === 'E' && !m.boss) { floor = Math.ceil(o.max * RULES.elite.retreat); if (o.state === 'leave') return { real: 0, cut: false }; }
    const real = Math.min(o.hp - floor, dmg);
    o.hp -= real; o.busy = t;
    if (o.state === 'wind' && p === 'cut') { o.broken += brk; if (o.broken >= spec.breakHP * TIERS[m.tier].grit) { cut = true; this.interrupt(o); } }
    if (floor && o.hp <= floor) { this.stop(o); o.state = 'leave'; o.at = t; o.until = t + RULES.elite.leave; m.fx({ k: 'leave', x: o.x, y: o.y, z: o.z, mob: o.kind }); } else if (o.hp <= 0) this.die(o);
    return { real, cut };
  }
  /** Ngắt chiêu đang báo: huỷ vùng, choáng. */
  interrupt(o: Mob) { this.stun(o, RULES.stun[MOBS[o.kind].size]); o.next = o.until + this.m.pause(MOBS[o.kind].cool); this.m.stats.cuts++; }
  /** Choáng tại chỗ `secs` giây, đòn đang báo bị huỷ. */
  stun(o: Mob, secs: number) { if (o.state === 'leave') return; const until = Math.max(this.m.time + secs, o.state === 'stun' ? o.until : 0); this.stop(o); o.state = 'stun'; o.at = this.m.time; o.until = until; this.m.fx({ k: 'stun', x: o.x, y: o.y + MOBS[o.kind].height * 0.8, z: o.z }); }
  /** Đi chậm còn `mul` lần trong `secs` giây; đang chậm hơn thì giữ mức cũ. */
  slow(o: Mob, mul: number, secs: number) { const t = this.m.time; if (t < o.chill && o.chillMul < mul) return; o.chill = t + secs; o.chillMul = mul; }
  private stop(o: Mob) { o.run = []; this.m.cancelStrikes((s) => s.owner === o.id && s.fire > this.m.time); }
  private die(o: Mob) {
    const i = this.list.indexOf(o);
    if (i >= 0) this.list.splice(i, 1);
    this.stop(o);
    this.m.barriers = this.m.barriers.filter((b) => b.owner !== o.id);
    this.m.mobGone(o);
    this.m.fx({ k: 'mobDie', id: o.id, mob: o.kind, x: o.x, y: o.y, z: o.z, yaw: o.yaw, seed: o.seed });
  }

  update(dt: number) {
    this.paths = 2;
    for (const o of [...this.list]) if (o.hp > 0) this.step(o, dt);
    // Tách nhau
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) {
      const a = this.list[i], b = this.list[j], r = MOBS[a.kind].radius + MOBS[b.kind].radius, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d >= r || Math.abs(a.y - b.y) > 2) continue;
      const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0, k = Math.min(3, (r - d) * 6) * dt, wa = MOBS[a.kind].size === 'elite' ? 0.2 : 1, wb = MOBS[b.kind].size === 'elite' ? 0.2 : 1;
      this.nudge(a, -nx * k * wa, -nz * k * wa); this.nudge(b, nx * k * wb, nz * k * wb);
    }
  }
  nudge(o: Mob, dx: number, dz: number) { if (o.lair >= 0 ? this.m.fitsLair(o.x + dx, o.y, o.z + dz) : this.m.fits(o.x + dx, o.y, o.z + dz)) { o.x += dx; o.z += dz; return true; } return false; }

  /** Còn trong hang: chỉ lao thẳng ra miệng, chưa săn ai, chưa ra đòn, nên không bao giờ đánh qua vách. Vào hẳn trong sân mới thành quái thường (và lưới chắn không cho lùi lại vào hang). */
  private emerge(o: Mob, c: Cave, dt: number) {
    const m = this.m, t = m.time, R = RULES.lair, aim = Math.max(c.minZ + BODY.radius + 0.2, Math.min(c.maxZ - BODY.radius - 0.2, o.z)), speed = lairSpeed(o.kind), k = Math.min(1, dt * 10);
    o.vel.x += (-c.side * speed - o.vel.x) * k; o.vel.z += ((aim - o.z) * 3 - o.vel.z) * k; o.vel.y -= 20 * dt;
    o.ground = moveCharacter(m.lairBoxes, o, o.vel, dt, BODY.radius, Math.min(BODY.height, MOBS[o.kind].height), o.ground);
    this.face(o, yawTo(-c.side, 0), dt);
    if ((c.wall - o.x) * c.side >= R.exit) { o.lair = -1; o.hitAt = t + R.grace; o.busy = t; o.mark = { x: o.x, z: o.z, t }; } else if (t - o.born > R.giveUp) this.move(o);
  }
  private step(o: Mob, dt: number) {
    if (o.lair >= 0) { this.emerge(o, CAVES[o.lair], dt); return; }
    const m = this.m, t = m.time, spec = MOBS[o.kind], act = ACTS[o.kind], c = this.pickTarget(o);
    let want: { x: number; z: number } | null = null, speed = spec.speed * m.foeSpeed * (t < o.chill ? o.chillMul : 1), sharp = false;
    if (o.state === 'leave') { if (t >= o.until) { const i = this.list.indexOf(o); if (i >= 0) this.list.splice(i, 1); m.keepGuardian(o); return; } }
    else if (o.state === 'stun') { if (t >= o.until) o.state = 'walk'; }
    else if (o.state === 'wind') { if (t >= o.until) this.release(o, c); }
    else if (o.state === 'swing') { if (t >= o.until) { o.state = 'walk'; o.swung = o.until; } }
    else if (o.state === 'act') {
      const r = o.run[0];
      if (r) { want = fwd(r.yaw); speed = RUN; sharp = true; o.yaw = r.yaw; r.len -= RUN * dt; if (r.len <= 0) o.run.shift(); } else if (t >= o.until) o.state = 'walk';
    } else if (c || t < o.fooled) {
      const goal = t < o.fooled && m.decoy ? { x: m.decoy.x, y: o.y, z: m.decoy.z } : c!.pos, dx = goal.x - o.x, dz = goal.z - o.z, d = Math.hypot(dx, dz), see = Math.abs(goal.y - o.y) < 2 && this.see(o, goal);
      const far = spec.range > 9 ? spec.range * 0.62 : Math.min(spec.range * 0.75, 5), stop = spec.dmg === 0 ? Math.min(9, far) : t < o.next && spec.size === 'small' ? 1.1 : far;
      if (d > Math.max(1.1, t < o.next ? Math.min(stop, 4) : stop) || !see) want = this.route(o, goal, d, see);
      const yaw = yawTo(dx, dz);
      this.face(o, want && !(d < spec.range && see) ? yawTo(want.x, want.z) : yaw, dt);
      const aligned = Math.abs(wrap(yaw - o.yaw)) < 0.35;
      if (c && t >= o.fooled && aligned && t >= o.hitAt && m.mobsMayAct(o)) {
        const k: Cast = { m, o, c, x: o.x, z: o.z, yaw, d, tx: c.pos.x, tz: c.pos.z };
        if (t >= o.next && (see || act.blind) && d <= spec.range && this.mayCommit(o, c) && m.mobsMayCast(o) && (!act.ok || act.ok(k))) { this.cast(o, k); want = null; }
        else if (see && d < RULES.melee.reach + spec.radius * 0.5 && spec.fly === 0 && this.mayCommit(o, c)) { this.swing(o, c, yaw); want = null; }
      }
    }
    const k = Math.min(1, dt * 10), l = want ? Math.hypot(want.x, want.z) || 1 : 1, vx = want ? (want.x / l) * speed : 0, vz = want ? (want.z / l) * speed : 0;
    o.vel.x += (vx - o.vel.x) * (sharp ? 1 : k); o.vel.z += (vz - o.vel.z) * (sharp ? 1 : k); o.vel.y -= 20 * dt;
    const px = o.x, pz = o.z, py = o.y, reach = Math.hypot(o.vel.x, o.vel.z) * dt + BODY.radius * 2;
    o.ground = moveCharacter(m.host.boxes, o, o.vel, dt, BODY.radius, Math.min(BODY.height, spec.height), o.ground);
    // Va chạm hất đi xa hơn sức đi (chen vào sườn dốc, mép bệ): giữ nguyên chỗ, tìm đường lại; vẫn vướng sau 1 giây thì đưa về hang
    if (Math.hypot(o.x - px, o.z - pz) > reach) { o.x = px; o.z = pz; o.y = Math.max(0, py); o.vel.x = o.vel.y = o.vel.z = 0; o.path = null; if (t - o.mark.t > 1) { this.move(o); return; } }
    if (o.y < py - 0.6 && o.y < -0.3 || o.y < -0.5) { o.x = px; o.z = pz; o.y = Math.max(0, py); o.vel.y = 0; o.path = null; o.run = []; }   // không tự rơi xuống khe
    // Kẹt 4 giây tìm đường khác, 8 giây đưa lại qua cửa với đúng máu cũ
    const stuck = t - o.mark.t;
    if (dist(o, o.mark) > 1 || o.state !== 'walk' || (c && dist(c.pos, o) < spec.range && t - o.busy < 8)) o.mark = { x: o.x, z: o.z, t };
    else if (stuck > 8) { this.move(o); return; }
    else if (stuck > 4) o.path = null;
    if (t - o.busy > RULES.idleMob) this.move(o);
  }
  see(o: Mob, p: { x: number; y: number; z: number }) { return lineOfSight(this.m.host.boxes, { x: o.x, y: o.y + MOBS[o.kind].fly + Math.min(1.4, MOBS[o.kind].height * 0.8), z: o.z }, { x: p.x, y: p.y + 1, z: p.z }); }
  /** Đưa con quái kẹt về hang gần nhất để chạy ra lại, giữ nguyên máu. */
  private move(o: Mob) {
    const m = this.m, i = this.list.indexOf(o);
    if (i < 0) return;
    m.stats.mobStuck++; m.log(`quái kẹt ${o.kind} (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`);
    this.list.splice(i, 1);
    this.stop(o);
    m.resend(o);
  }
  private face(o: Mob, yaw: number, dt: number) { const d = wrap(yaw - o.yaw), k = MOBS[o.kind].turn * dt; o.yaw = wrap(o.yaw + Math.max(-k, Math.min(k, d))); }

  /** Người bị nhắm: N1 người gần nhất, N2 và V1 người ở sau, V2 nơi đông người, E gần nhất; người dính phấn thì Cầy Gai đuổi trước; người trong khói lam thì quái thường ở ngoài không thấy. */
  private pickTarget(o: Mob): Character | null {
    const m = this.m, cur = m.char(o.target), role = MOBS[o.kind].role;
    if (o.state !== 'walk') return cur;   // đòn đã khoá thì không đổi mục tiêu
    const lost = (c: Character) => MOBS[o.kind].size !== 'elite' && m.smoked(c.pos) && !m.smoked(o);   // khói lam: quái thường ở ngoài mất dấu cả người đang đuổi
    if (cur && m.standing(cur) && m.time < o.retarget && !lost(cur)) return cur;
    o.retarget = m.time + 1.6 + o.seed;
    let best: Character | null = null, bv = Infinity;
    const up = m.up(), mid = role === 'V2' ? up.reduce((s, c) => ({ x: s.x + c.pos.x / up.length, z: s.z + c.pos.z / up.length }), { x: 0, z: 0 }) : null;
    for (const c of up) {
      if (lost(c)) continue;
      const d = dist(c.pos, o);
      let v = (role === 'N2' || role === 'V1' ? -Math.min(d, MOBS[o.kind].range * 1.4) * 0.6 + Math.max(0, d - MOBS[o.kind].range * 1.4) : d) + this.list.filter((x) => x !== o && x.target === c.id).length * 1.8 - (c.id === o.target ? 2 : 0);
      if (mid) v += dist(c.pos, mid) * 0.6;
      if (o.kind === 'dan_n1' && m.time < m.slot(c).scent) v -= 30;
      if (v < bv) { bv = v; best = c; }
    }
    o.target = best?.id ?? -1;
    return best;
  }
  /** Cùng lúc tối đa hai quái báo đòn vào một người, khi có boss chỉ một. */
  private mayCommit(o: Mob, c: Character) {
    const n = this.list.filter((x) => x !== o && x.target === c.id && (x.state === 'wind' || x.state === 'swing')).length;
    if (n < (this.m.boss ? 1 : 2) + TIERS[this.m.tier].crowd) return true;
    o.hitAt = this.m.time + 0.3 + o.seed * 0.3;
    return false;
  }
  private cast(o: Mob, k: Cast) {
    const m = this.m, spec = MOBS[o.kind], act = ACTS[o.kind], fire = m.time + spec.warn, hits = new Set<number>(), from = { x: o.x, y: o.y + spec.fly + 1, z: o.z };
    o.state = 'wind'; o.at = o.busy = m.time; o.until = fire; o.yaw = k.yaw; o.broken = 0; o.run = act.run?.(k) ?? [];
    const zones = act.zones?.(k) ?? [];
    for (const q of zones) m.strike(o.kind, q.s, { fire: fire + (q.at ?? 0), active: q.active ?? 0.15, dmg: spec.dmg, owner: o.id, from, hits, mark: q.mark });
    o.next = fire + Math.max(0, ...zones.map((q) => (q.at ?? 0) + (q.active ?? 0))) + m.pause(spec.cool);
    m.fx({ k: 'cast', id: o.id, mob: o.kind, x: o.x, y: o.y + 1, z: o.z, tx: k.tx, tz: k.tz, until: fire });
  }
  private swing(o: Mob, c: Character, yaw: number) {
    const m = this.m, [dmg, every, warn] = RULES.melee[MOBS[o.kind].size], t = m.time;
    o.state = 'swing'; o.at = o.busy = t; o.until = t + warn; o.yaw = yaw; o.hitAt = t + every;
    m.strike(o.kind, { k: 'fan', x: o.x, z: o.z, yaw, r: RULES.melee.reach + MOBS[o.kind].radius, arc: 1.7 }, { fire: o.until, active: 0.12, dmg, owner: o.id, from: { x: o.x, y: o.y + 1, z: o.z }, melee: true });
    void c;
  }
  private release(o: Mob, c: Character | null) {
    const t = this.m.time, act = ACTS[o.kind], who = c ?? this.m.up()[0];
    o.state = 'act'; o.at = o.struck = t; o.until = t + RULES.mobRest + (act.rest ?? 0); o.hitAt = o.until + 0.2;
    if (act.done && who) act.done({ m: this.m, o, c: who, x: o.x, z: o.z, yaw: o.yaw, d: dist(who.pos, o), tx: who.pos.x, tz: who.pos.z });
    this.m.fx({ k: 'slam', x: o.x, y: o.y, z: o.z, r: 2, mob: o.kind });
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
