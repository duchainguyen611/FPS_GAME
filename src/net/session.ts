import * as THREE from 'three';
import type { Character, Purchase, Team, WeaponState } from '../game/character';
import { newWeapon } from '../game/character';
import type { Game, NetEvent, OnlineMode, RosterEntry } from '../game/game';
import type { Difficulty } from '../ai/types';
import { v3 } from '../game/game';
import { shotDefinition, WEAPONS, type GrenadeId, type Slot, type WeaponId } from '../game/weapons';
import { NetInput, packInput, type InputPacket } from './netInput';
import { ClientRoom, HostRoom, NET_VERSION } from './room';
import { MAX_PLAYERS } from '../game/teamDeathmatch';
import { isAnyMapId, type MapId } from '../world/mapData';

/**
 * Chơi online kiểu "phòng bạn bè":
 * - Máy chủ phòng chạy toàn bộ trận (luật, bot, trúng đạn) như chơi đơn; người chơi online điều khiển nhân vật
 *   bằng gói phím gửi lên mỗi nhịp.
 * - Máy chủ phòng gửi 30 lần/giây: vị trí mọi người, trạng thái thay đổi (máu, súng, tiền…), trạng thái trận, bom
 *   và các sự kiện hiển thị (tiếng súng, nổ, hạ gục…).
 * - Máy khách tự dự đoán di chuyển của mình (không thấy trễ), vẽ người khác lùi 0,1 giây để chuyển động mượt.
 */

/** Máy khách vẽ người khác lùi lại bao lâu (giây) để luôn có 2 trạng thái mà nội suy. */
const INTERP = 0.1;
const SLOTS: Slot[] = ['primary', 'secondary', 'knife', 'grenade', 'bomb'];

export interface LobbyPlayer { key: string; name: string; team: Team; host?: boolean }
/** Số bot mỗi đội trong phòng chờ. */
export type BotCounts = Record<Team, number>;
/** Số người mỗi đội theo chế độ: đặt bom 5, còn lại 8 (Tử chiến / Vua súng: 8 bộ đồ mỗi phe, vẫn đấu đơn). */
export const teamSize = (mode: OnlineMode) => MAX_PLAYERS[mode] / 2;
export const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard', 'nightmare'];
const isMode = (m: unknown): m is OnlineMode => m === 'bomb' || m === 'dm' || m === 'gg' || m === 'tdm' || m === 'inf' || m === 'vd';
/** Chế độ vào trận được mà không cần bot (Vượt ải: không có đồng đội, quái và boss vẫn đủ). Đại Dịch cần đủ hai phe. */
export const BOTLESS: readonly OnlineMode[] = ['bomb', 'dm', 'gg', 'tdm', 'vd'];
/** Số người thật tối đa của phòng theo chế độ. */
export const maxHumans = (mode: OnlineMode) => MAX_PLAYERS[mode];

const r = (x: number, k: number) => Math.round(x * k) / k;

// ───────────── Mã hoá trạng thái nhân vật ─────────────

/** Trạng thái thay đổi liên tục (gửi mọi lần). */
type Fast = [number, number, number, number, number, number, number, number, number, number, number];

function encodeFast(c: Character): Fast {
  const flags = (c.onGround ? 1 : 0) | (c.walking ? 2 : 0) | (c.wantCrouch ? 4 : 0);
  return [c.id, r(c.pos.x, 1000), r(c.pos.y, 1000), r(c.pos.z, 1000), r(c.vel.x, 100), r(c.vel.y, 100), r(c.vel.z, 100), r(c.yaw, 10000), r(c.pitch, 10000), flags, r(c.crouchAmt, 100)];
}

const buyRec = (b: Purchase | undefined) => (b ? [b.id, b.cost, b.payer.id, b.round] : 0);

/** Trạng thái ít thay đổi (chỉ gửi khi khác lần trước). */
function encodeSlow(c: Character) {
  const sl: Record<string, unknown[]> = {};
  for (const s of SLOTS) {
    const w = c.slots[s];
    if (w) sl[s] = [w.def.id, w.mag, w.reserve, buyRec(w.bought), (w.burstMode ? 1 : 0) | (w.suppressorOff ? 2 : 0)];
  }
  return {
    a: c.alive ? 1 : 0, hp: c.health, ar: c.armor, hm: c.helmet ? 1 : 0, kt: c.kit ? 1 : 0, mo: c.money, hu: c.human ? 1 : 0,
    sl, cu: c.current, ls: c.lastSlot, gr: c.grenades, sd: c.side, rn: c.roleName,
    rc: r(c.recoil, 10), sc: c.scope, rl: c.rescopeLevel, sp: r(c.spin, 100), pp: c.pinPulled ? 1 : 0,
    t: [c.lastShotTime, c.nextFire, c.reloadEnd, c.drawEnd, c.rescopeAt, c.blindUntil, c.blindDur, c.deathTime, c.lastHurtTime].map((x) => r(x, 1000)),
    mf: c.muffle ? [r(c.muffle.start, 1000), r(c.muffle.end, 1000)] : 0,
    ac: c.action ? [c.action.kind, r(c.action.start, 1000), r(c.action.end, 1000)] : 0,
    st: [c.kills, c.deaths, c.assists, Math.round(c.damageDealt), c.headshots, c.mvps, c.roundKills, c.roundStartMoney],
    dg: [...c.dmgGiven].map(([id, d]) => [id, d.dmg, d.hits]),
    dt: [...c.dmgTaken].map(([id, d]) => [id, d.dmg, d.hits]),
    dr: [...c.damageThisRound],
    gb: c.gearBuys.map(buyRec),
    rq: c.buyReq ? c.buyReq.id : 0,
    // Vua súng: cấp, số mạng ở cấp, chuỗi hạ; hệ số tốc độ / trọng lực để máy khách tự dự đoán đúng
    gg: [c.gg.level, c.gg.kills, c.ggStreak, r(c.ggStreakUntil, 1000)],
    mu: [r(c.speedMul, 1000), r(c.gravityMul, 1000), r(c.jumpMul, 1000), r(c.jumpForward, 1000), c.glide ? 1 : 0],
  };
}
type Slow = ReturnType<typeof encodeSlow>;

function applySlow(g: Game, c: Character, o: Slow) {
  const byId = (id: number) => g.chars.find((x) => x.id === id);
  const purchase = (b: unknown): Purchase | undefined => {
    if (!Array.isArray(b)) return undefined;
    const payer = byId(b[2]);
    return payer ? { id: b[0], cost: b[1], payer, round: b[3] } : undefined;
  };
  c.alive = !!o.a; c.health = o.hp; c.armor = o.ar; c.helmet = !!o.hm; c.kit = !!o.kt; c.money = o.mo; c.human = !!o.hu;
  c.buyReq = o.rq && WEAPONS[o.rq as WeaponId] ? { id: o.rq as WeaponId, at: 0 } : null;
  const slots: Partial<Record<Slot, WeaponState>> = {};
  for (const s of SLOTS) {
    const e = o.sl[s];
    if (!e) continue;
    const id = e[0] as WeaponId;
    if (!WEAPONS[id]) continue;
    // Giữ nguyên đối tượng súng nếu vẫn là khẩu đó (tay súng không phải dựng lại)
    const w = c.slots[s]?.def.id === id ? c.slots[s]! : newWeapon(id);
    w.mag = e[1] as number; w.reserve = e[2] as number; w.bought = purchase(e[3]);
    const modes = Number(e[4]);
    w.burstMode = !!(modes & 1); w.suppressorOff = !!(modes & 2);
    slots[s] = w;
  }
  c.slots = slots;
  c.current = o.cu as Slot; c.lastSlot = o.ls as Slot; c.grenades = o.gr as GrenadeId[]; c.side = o.sd as Character['side']; c.roleName = o.rn;
  c.recoil = o.rc; c.scope = o.sc; c.rescopeLevel = o.rl; c.spin = o.sp; c.pinPulled = !!o.pp;
  [c.lastShotTime, c.nextFire, c.reloadEnd, c.drawEnd, c.rescopeAt, c.blindUntil, c.blindDur, c.deathTime, c.lastHurtTime] = o.t;
  c.muffle = Array.isArray(o.mf) ? { w: c.weapon, start: o.mf[0], end: o.mf[1] } : null;
  c.action = Array.isArray(o.ac) ? { kind: o.ac[0] as 'plant' | 'defuse', start: o.ac[1] as number, end: o.ac[2] as number } : null;
  [c.kills, c.deaths, c.assists, c.damageDealt, c.headshots, c.mvps, c.roundKills, c.roundStartMoney] = o.st;
  c.dmgGiven = new Map(o.dg.map(([id, dmg, hits]) => [id, { dmg, hits }]));
  c.dmgTaken = new Map(o.dt.map(([id, dmg, hits]) => [id, { dmg, hits }]));
  c.damageThisRound = new Map(o.dr as [number, number][]);
  c.gearBuys = o.gb.map(purchase).filter((b): b is Purchase => !!b);
  if (Array.isArray(o.gg)) [c.gg.level, c.gg.kills, c.ggStreak, c.ggStreakUntil] = o.gg;
  if (Array.isArray(o.mu)) { [c.speedMul, c.gravityMul, c.jumpMul, c.jumpForward] = o.mu; c.glide = !!o.mu[4]; }
}

function encodeMatch(g: Game) {
  const m = g.match;
  return {
    r: m.round, sc: [m.score.blue, m.score.orange], ph: m.phase, tl: r(m.timeLeft, 100), re: r(m.roundElapsed, 100), so: m.sideOf.blue,
    lr: m.lastRound, mw: m.matchWinner, bp: m.bombPlanted ? 1 : 0, bt: r(m.bombTimeLeft, 100), ls: [m.lossStreak.blue, m.lossStreak.orange],
  };
}

function applyMatch(g: Game, o: ReturnType<typeof encodeMatch>) {
  const m = g.match;
  m.round = o.r; m.score.blue = o.sc[0]; m.score.orange = o.sc[1]; m.phase = o.ph; m.timeLeft = o.tl; m.roundElapsed = o.re;
  m.sideOf.blue = o.so; m.sideOf.orange = o.so === 'attack' ? 'defend' : 'attack';
  m.lastRound = o.lr; m.matchWinner = o.mw; m.bombPlanted = !!o.bp; m.bombTimeLeft = o.bt;
  m.lossStreak.blue = o.ls[0]; m.lossStreak.orange = o.ls[1];
  g.roundElapsed = o.re;
}

function encodeBomb(g: Game) {
  const b = g.bomb;
  return { st: b.state, c: b.carrier?.id ?? 0, p: v3(b.pos), s: b.site, d: b.defuser?.id ?? 0 };
}

const vec = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);

// ───────────── Máy chủ phòng ─────────────

/** Chủ phòng chờ cả phòng tải xong tối đa chừng này (ms) kể từ lúc máy mình xong. */
const LOAD_WAIT = 60_000;

export class HostSession {
  readonly lobby = new Map<string, LobbyPlayer>();
  inMatch = false;
  /** Chế độ trận và độ khó bot chủ phòng chọn ở phòng chờ. */
  mode: OnlineMode = 'bomb';
  difficulty: Difficulty = 'hard';
  /** Số chỗ bot chủ phòng đã kích khỏi mỗi đội (chỗ trống còn lại vẫn để bot vào thay). */
  private kicked: BotCounts = { blue: 0, orange: 0 };
  /** Chủ phòng chọn "Không có bot" (vào một mình xem map cũng được); chế độ cần bot thì không áp dụng, xem {@link BOTLESS}. */
  private botless = false;
  onLobby: () => void = () => {};
  private keyOf = new Map<number, string>();
  private charOf = new Map<string, Character>();
  private inputs = new Map<string, NetInput>();
  private events: NetEvent[] = [];
  private slowCache = new Map<number, string>();
  private tickN = 0;
  /** Lần cuối nhận tin của từng người (đóng tab / mất mạng: WebRTC báo rất chậm → tự phát hiện). */
  private lastSeen = new Map<string, number>();
  private timer: ReturnType<typeof setInterval>;

  constructor(private game: Game, readonly room: HostRoom, public me: { name: string; team: Team }, public map: MapId = 'hue') {
    room.onMessage = (key, msg) => { this.lastSeen.set(key, Date.now()); this.onMessage(key, msg); };
    room.onJoin = (key) => this.lastSeen.set(key, Date.now());
    room.onLeave = (key) => this.onLeave(key);
    this.timer = setInterval(() => {
      this.room.broadcast({ k: 'ka' });
      const now = Date.now();
      for (const [key, at] of this.lastSeen) if (now - at > 30000) { this.room.kick(key); this.onLeave(key); }
    }, 2000);
  }

  get code() { return this.room.code; }

  /** Mọi người trong phòng (chủ phòng đứng đầu). */
  players(): LobbyPlayer[] {
    return [{ key: '', name: this.me.name, team: this.me.team, host: true }, ...this.lobby.values()];
  }

  setMyTeam(team: Team) { this.me.team = team; this.sendLobby(); }

  /** Chủ phòng đổi bản đồ (người trong phòng thấy ngay và tải sẵn). */
  setMap(map: MapId) { if (this.map !== map) { this.map = map; this.sendLobby(); } }

  /** Chủ phòng đổi chế độ. Phòng hoặc một đội đang đông hơn chế độ mới cho phép thì không đổi được (trả false). */
  setMode(mode: OnlineMode): boolean {
    if (this.inMatch || !isMode(mode)) return false;
    if (this.players().length > maxHumans(mode)) return false;
    // Vượt ải, Đại Dịch: vào trận ai cũng cùng một phe nên không xét số người từng đội ở phòng chờ
    if (mode !== 'vd' && mode !== 'inf' && (['blue', 'orange'] as Team[]).some((t) => this.players().filter((p) => p.team === t).length > teamSize(mode))) return false;
    if (this.mode !== mode) { this.mode = mode; this.kicked = { blue: 0, orange: 0 }; this.sendLobby(); }
    return true;
  }

  /** Độ khó bot (mọi bot trong phòng cùng một mức: đổi một bot là cả phòng đổi theo). */
  setDifficulty(d: Difficulty) {
    if (this.inMatch || !DIFFICULTIES.includes(d) || this.difficulty === d) return;
    this.difficulty = d;
    this.sendLobby();
  }

  /** Phòng đang để không có bot. */
  get noBots() { return this.botless && BOTLESS.includes(this.mode); }

  /** Bỏ hết bot, hoặc cho bot lấp đầy chỗ trống trở lại. */
  setNoBots(on: boolean) {
    if (this.inMatch || on && !BOTLESS.includes(this.mode)) return;
    this.botless = on;
    this.kicked = { blue: 0, orange: 0 };
    this.sendLobby();
  }

  /** Số bot sẽ vào mỗi đội khi bắt đầu trận. */
  bots(): BotCounts {
    if (this.noBots) return { blue: 0, orange: 0 };
    const all = this.players();
    const free = (t: Team) => Math.max(0, teamSize(this.mode) - all.filter((p) => p.team === t).length);
    return { blue: Math.max(0, free('blue') - this.kicked.blue), orange: Math.max(0, free('orange') - this.kicked.orange) };
  }

  /** Kích một bot khỏi đội (chỗ đó để trống). */
  kickBot(team: Team) {
    if (this.inMatch || this.bots()[team] <= 0) return;
    this.kicked[team]++;
    this.sendLobby();
  }

  /** Thêm lại một bot vào chỗ trống của đội. */
  addBot(team: Team) {
    if (this.inMatch) return;
    const free = (t: Team) => Math.max(0, teamSize(this.mode) - this.players().filter((p) => p.team === t).length);
    if (this.noBots) { this.botless = false; this.kicked = { blue: free('blue'), orange: free('orange') }; }   // từ không bot: chỉ thêm đúng một con
    this.kicked[team] = Math.min(this.kicked[team], free(team));
    if (this.kicked[team] <= 0) return;
    this.kicked[team]--;
    this.sendLobby();
  }

  private sendLobby() {
    this.room.broadcast({ k: 'lobby', players: this.players().map(({ name, team, host }) => ({ name, team, host })), bots: this.bots(), map: this.map, mode: this.mode, diff: this.difficulty });
    this.onLobby();
  }

  private onMessage(key: string, msg: any) {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.k) {
      case 'ka': if (typeof msg.t === 'number') this.room.send(key, { k: 'ka', t: msg.t }); break;
      case 'hello': {
        if (msg.v !== NET_VERSION) { this.room.send(key, { k: 'err', msg: 'Phiên bản game khác chủ phòng — hãy tải lại trang (Ctrl+F5) rồi vào lại.' }); setTimeout(() => this.room.kick(key), 500); return; }
        if (this.inMatch || this.loading) { this.room.send(key, { k: 'err', msg: 'Phòng đang trong trận — chờ hết trận rồi vào lại.' }); setTimeout(() => this.room.kick(key), 500); return; }
        const all = this.players();
        const cap = maxHumans(this.mode);
        if (all.length >= cap) { this.room.send(key, { k: 'err', msg: `Phòng đã đủ ${cap} người.` }); setTimeout(() => this.room.kick(key), 500); return; }
        const blue = all.filter((p) => p.team === 'blue').length;
        const name = String(msg.name ?? '').trim().slice(0, 16) || `Người ${all.length + 1}`;
        this.lobby.set(key, { key, name, team: blue <= all.length - blue ? 'blue' : 'orange' });
        this.sendLobby();
        break;
      }
      case 'team': {
        const p = this.lobby.get(key);
        if (p && !this.inMatch && (msg.team === 'blue' || msg.team === 'orange')) {
          if (p.team !== msg.team && this.players().filter((x) => x.team === msg.team).length >= teamSize(this.mode)) return;
          p.team = msg.team;
          this.sendLobby();
        }
        break;
      }
      case 'ready': this.loading?.waiting.delete(key); this.loading?.check(); break;
      case 'in': this.inputs.get(key)?.push(msg.p as InputPacket); break;
      case 'bye': this.room.kick(key); this.onLeave(key); break;
      case 'cmd': { const c = this.charOf.get(key); if (c && msg.c && typeof msg.c === 'object') this.game.hostCommand(c, msg.c); break; }
    }
  }

  private onLeave(key: string) {
    this.lastSeen.delete(key);
    this.loading?.waiting.delete(key);
    this.loading?.check();
    const c = this.charOf.get(key);
    if (this.inMatch && c) {
      this.game.humanLeft(c);
      this.charOf.delete(key);
      this.inputs.delete(key);
      this.events.push({ t: 'left', c: c.id });
    }
    if (this.lobby.delete(key)) this.sendLobby();
  }

  /** Cả phòng đang ở màn hình tải trận: ai chưa tải xong, và việc cần làm mỗi khi danh sách đó đổi. */
  private loading: { waiting: Set<string>; check: () => void } | null = null;
  /** Bắt đầu tải trận: báo mọi máy khách cùng tải chế độ, bản đồ này (người mới không vào được nữa). */
  load(map: MapId) {
    this.loading = { waiting: new Set(this.lobby.keys()), check: () => {} };
    this.room.broadcast({ k: 'load', map, mode: this.mode });
  }
  /** Thôi không vào trận nữa (tải lỗi): cả phòng về phòng chờ. */
  cancelLoad() {
    this.loading?.waiting.clear();
    this.loading?.check();
    this.loading = null;
    this.room.broadcast({ k: 'unload' });
  }
  /**
   * Xong khi mọi người đã tải xong, hoặc sau {@link LOAD_WAIT} ms: máy ai còn tải dở thì vào trận sau. `onWait(số người còn thiếu)`.
   * Người rời phòng giữa chừng không bị chờ.
   */
  everyoneReady(onWait: (left: number) => void): Promise<void> {
    const l = this.loading;
    if (!l) return Promise.resolve();
    return new Promise((done) => {
      const timer = setTimeout(done, LOAD_WAIT);
      l.check = () => { if (l.waiting.size) onWait(l.waiting.size); else { clearTimeout(timer); done(); } };
      l.check();
    });
  }

  /** Bắt đầu trận với những người đang trong phòng (thiếu người thì bot vào thay). */
  start() {
    const g = this.game;
    this.loading = null;
    this.events = [];
    this.slowCache.clear();
    this.tickN = 0;
    this.keyOf.clear(); this.charOf.clear(); this.inputs.clear();
    // Móc nối trước khi dựng trận: sự kiện đầu vòng (bom nằm dưới đất…) cũng phải tới máy khách
    g.netEmit = (e) => this.events.push(e);
    g.netUi = (c, m, a) => { const key = this.keyOf.get(c.id); if (key) this.room.send(key, { k: 'ui', m, a }); };
    g.onHostTick = (force) => this.tick(force);
    g.ground.onDrop = (it, ry) => {
      // Làm tròn như khi gửi đi: máy khách tự mô phỏng món đồ rơi y hệt
      it.pos.set(r(it.pos.x, 1000), r(it.pos.y, 1000), r(it.pos.z, 1000));
      it.vel.set(r(it.vel.x, 1000), r(it.vel.y, 1000), r(it.vel.z, 1000));
      this.events.push({ t: 'drop', i: it.id, w: it.w.def.id, p: v3(it.pos, 1000), v: v3(it.vel, 1000), by: it.droppedBy, ry, sp: it.spin, u: it.w.suppressorOff ? 1 : undefined });
    };
    g.ground.onRemove = (it) => this.events.push({ t: 'rm', i: it.id });
    const online = [...this.lobby.values()].map(({ key, name, team }) => ({ key, name, team }));
    const roster = g.startHosted(online, this.me, this.bots(), this.mode, this.map, this.difficulty);
    for (const h of g.humans) {
      if (h.local) continue;
      const key = roster.find((x) => x.id === h.c.id)?.key;
      if (!key) continue;
      this.keyOf.set(h.c.id, key);
      this.charOf.set(key, h.c);
      this.inputs.set(key, h.input as NetInput);
    }
    const list: RosterEntry[] = roster.map(({ id, name, team, human }) => ({ id, name, team, human }));
    for (const [id, key] of this.keyOf) this.room.send(key, { k: 'start', roster: list, me: id, blue: g.match.sideOf.blue, map: g.map.id, mode: this.mode, lk: g.lookSeed });
    this.inMatch = true;
    this.tick(true);
  }

  /** Cuối mỗi nhịp mô phỏng: 30 lần/giây gửi trạng thái + sự kiện cho mọi máy khách. */
  private tick(force = false) {
    const g = this.game;
    if (!this.inMatch) return;
    if (++this.tickN % 2 && !force) return;
    const slow: Record<number, Slow> = {};
    for (const c of g.chars) {
      const o = encodeSlow(c);
      const js = JSON.stringify(o);
      if (this.slowCache.get(c.id) !== js) { this.slowCache.set(c.id, js); slow[c.id] = o; }
    }
    const sp: Record<string, number[]> = {};
    for (const t of ['blue', 'orange'] as Team[]) sp[t] = [...g.spotted[t]].filter(([, at]) => g.time - at < 2).map(([id]) => id);
    const ak: Record<number, number> = {};
    for (const [key, inp] of this.inputs) { const c = this.charOf.get(key); if (c) ak[c.id] = inp.ack; }
    this.room.broadcast({ k: 't', tm: r(g.time, 1000), f: g.chars.map(encodeFast), s: slow, m: encodeMatch(g), b: encodeBomb(g), sp, ak, gg: g.netGg(), inf: g.inf?.net(force), vd: g.vuc?.net(), e: this.events });
    this.events = [];
    if (!g.running) this.inMatch = false; // hết trận: về phòng chờ, chơi lại được
  }

  /** Hết trận / thoát: thôi gửi (phòng vẫn mở để chơi lại). */
  stop() { this.inMatch = false; }

  close() {
    this.inMatch = false;
    this.loading?.waiting.clear();
    this.loading?.check();
    clearInterval(this.timer);
    this.room.broadcast({ k: 'bye' });
    setTimeout(() => this.room.close(), 200);
  }
}

// ───────────── Máy khách ─────────────

interface Sample { tm: number; f: Fast }

export class ClientSession {
  onLobby: (players: { name: string; team: Team; host?: boolean }[], bots?: BotCounts, map?: MapId, mode?: OnlineMode, diff?: Difficulty) => void = () => {};
  onStart: () => void = () => {};
  /** Chủ phòng bấm bắt đầu: hiện màn hình tải, tải và dựng trận này; xong khi sẵn sàng vào. */
  onLoad: (mode: OnlineMode, map: MapId) => Promise<void> = () => Promise.resolve();
  /** Chủ phòng thôi không vào trận nữa. */
  onUnload: () => void = () => {};
  private prep: Promise<void> | null = null;
  /** Đang tải dở mà trận đã bắt đầu: tin của chủ phòng giữ lại, tải xong xử lý tiếp theo đúng thứ tự. */
  private held: any[] | null = null;
  onError: (msg: string) => void = () => {};
  onClosed: () => void = () => {};
  private myId = 0;
  private seq = 0;
  private pending: InputPacket[] = [];
  private predictor = new NetInput();
  private samples = new Map<number, Sample[]>();
  private synced = false;
  private lastMine: Fast | null = null;
  private closed = false;
  private lastHeard = Date.now();
  private timer: ReturnType<typeof setInterval>;

  constructor(private game: Game, private room: ClientRoom, name: string) {
    room.onMessage = (msg) => { this.lastHeard = Date.now(); this.onMessage(msg); };
    room.onClose = () => this.lost();
    room.send({ k: 'hello', v: NET_VERSION, name });
    // Báo "còn đây" cả khi cửa sổ game bị thu nhỏ (khung hình dừng, không gửi phím); chủ phòng im lặng lâu = mất kết nối
    this.timer = setInterval(() => {
      this.room.send({ k: 'ka', t: performance.now() });   // chủ phòng gửi trả nguyên `t` để đo ping
      if (Date.now() - this.lastHeard > 30000) this.lost();
    }, 1000);
  }

  private lost() {
    if (this.closed) return;
    this.closed = true; this.game.ping = 0;
    clearInterval(this.timer);
    this.onClosed();
  }

  setTeam(team: Team) { this.room.send({ k: 'team', team }); }

  close() {
    this.closed = true; this.game.ping = 0;
    clearInterval(this.timer);
    this.room.send({ k: 'bye' });
    setTimeout(() => this.room.close(), 100);
  }

  private onMessage(msg: any) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.k === 'ka') { if (typeof msg.t === 'number') { const rtt = Math.max(0, performance.now() - msg.t); this.game.ping = this.game.ping ? this.game.ping * 0.6 + rtt * 0.4 : rtt; } return; }
    if (this.held) { this.held.push(msg); return; }
    const g = this.game;
    switch (msg.k) {
      case 'lobby': this.onLobby(msg.players, msg.bots, msg.map, isMode(msg.mode) ? msg.mode : 'bomb', DIFFICULTIES.includes(msg.diff) ? msg.diff : 'hard'); break;
      case 'err': this.onError(msg.msg); break;
      case 'bye': this.lost(); break;
      case 'load': this.prep = this.load(msg).then(() => { if (!this.closed) this.room.send({ k: 'ready' }); }); break;
      case 'unload': this.prep = null; this.onUnload(); break;
      case 'start': {
        const held: any[] = this.held = [], prep = this.prep ?? this.load(msg);
        this.prep = null;
        void prep.then(() => {
          this.held = null;
          if (this.closed) return;
          this.startMatch(msg, isAnyMapId(msg.map) ? msg.map : 'hue');
          for (const m of held) this.onMessage(m);
        });
        break;
      }
      case 'ui': if (g.running) g.runUi(msg.m, msg.a); break;
      case 't': if (g.mode === 'client' && g.chars.length) this.applyTick(msg); break;
    }
  }

  private load(msg: any): Promise<void> {
    return this.onLoad(isMode(msg.mode) ? msg.mode : 'bomb', isAnyMapId(msg.map) ? msg.map : 'hue').catch((e) => console.warn('Chưa chuẩn bị xong trận', e));
  }

  private startMatch(msg: any, map: MapId) {
    const g = this.game;
    g.startClient(msg.roster, msg.me, msg.blue, map, isMode(msg.mode) ? msg.mode : 'bomb', typeof msg.lk === 'number' ? msg.lk : null);
    this.myId = msg.me;
    this.seq = 0;
    this.pending = [];
    this.samples.clear();
    this.synced = false;
    this.lastMine = null;
    g.clientTick = (dt) => this.tick(dt);
    g.netCmd = (cmd) => this.room.send({ k: 'cmd', c: cmd });
    this.onStart();
  }

  /** Một nhịp mô phỏng trên máy khách. */
  private tick(dt: number) {
    const g = this.game;
    g.time += dt;
    const p = g.player;
    const block = g.clientLocal();
    const pk = packInput(g.input, ++this.seq, p.yaw, p.pitch, g.time - INTERP, block);
    this.room.send({ k: 'in', p: pk });
    if (p.alive && this.synced) {
      // Tự dự đoán di chuyển của mình ngay (máy chủ phòng xác nhận sau)
      p.prevPos.copy(p.pos);
      this.predictor.push(pk);
      this.predictor.step();
      g.moveHuman(p, this.predictor, g.match.phase !== 'freeze', dt);
      this.pending.push(pk);
      if (this.pending.length > 120) this.pending.shift();
    }
    this.interpolate();
    for (const c of g.chars) if (c.alive) g.feet(c, dt);
    g.ground.update(dt, g.boxes);
    g.grenades.update(dt, g.time, g.boxes);
    if (g.bomb.state === 'carried' && g.bomb.carrier) g.bomb.pos.copy(g.bomb.carrier.pos);
    g.input.endTick();
  }

  /** Vẽ người khác lùi INTERP giây, nội suy giữa 2 trạng thái máy chủ phòng gửi. */
  private interpolate() {
    const g = this.game;
    const t = g.time - INTERP;
    for (const c of g.chars) {
      if (c.id === this.myId) continue;
      const list = this.samples.get(c.id);
      if (!list?.length) continue;
      while (list.length > 2 && list[1].tm <= t) list.shift();
      const a = list[0], b = list[1] ?? list[0];
      const k = b.tm > a.tm ? Math.min(1, Math.max(0, (t - a.tm) / (b.tm - a.tm))) : 1;
      c.prevPos.copy(c.pos);
      c.pos.set(a.f[1] + (b.f[1] - a.f[1]) * k, a.f[2] + (b.f[2] - a.f[2]) * k, a.f[3] + (b.f[3] - a.f[3]) * k);
      // Vừa dịch chỗ xa (hồi sinh đầu vòng): không nội suy vệt dài
      if (c.prevPos.distanceToSquared(c.pos) > 9) c.prevPos.copy(c.pos);
      c.vel.set(b.f[4], b.f[5], b.f[6]);
      let dy = b.f[7] - a.f[7];
      if (dy > Math.PI) dy -= Math.PI * 2; else if (dy < -Math.PI) dy += Math.PI * 2;
      c.yaw = a.f[7] + dy * k;
      c.pitch = a.f[8] + (b.f[8] - a.f[8]) * k;
      const fl = b.f[9];
      c.onGround = !!(fl & 1); c.walking = !!(fl & 2); c.wantCrouch = !!(fl & 4);
      c.crouchAmt = a.f[10] + (b.f[10] - a.f[10]) * k;
    }
  }

  private applyTick(msg: any) {
    const g = this.game;
    const byId = (id: number) => g.chars.find((c) => c.id === id) ?? null;
    // Đồng hồ: theo giờ máy chủ phòng (chỉnh dần, lệch nhiều thì nhảy luôn)
    if (!this.synced || Math.abs(msg.tm - g.time) > 0.3) g.time = msg.tm;
    else g.time += (msg.tm - g.time) * 0.05;
    const me = g.player, prevLevel = me.gg.level, wasAlive = me.alive;
    for (const [id, o] of Object.entries(msg.s as Record<string, Slow>)) { const c = byId(+id); if (c) applySlow(g, c, o); }
    g.applyNetGg(msg.gg);
    g.inf?.applyNet(msg.inf);
    g.vuc?.applyNet(msg.vd);
    if (this.synced) g.clientGgWatch(prevLevel, wasAlive);
    applyMatch(g, msg.m);
    const b = msg.b;
    g.bomb.state = b.st; g.bomb.carrier = byId(b.c); g.bomb.site = b.s; g.bomb.defuser = byId(b.d);
    if (b.st !== 'carried') g.bomb.pos.set(b.p[0], b.p[1], b.p[2]);
    for (const t of ['blue', 'orange'] as Team[]) for (const id of msg.sp?.[t] ?? []) g.spotted[t].set(id, g.time);
    for (const f of msg.f as Fast[]) {
      if (f[0] === this.myId) { this.lastMine = f; continue; }
      let list = this.samples.get(f[0]);
      if (!list) this.samples.set(f[0], (list = []));
      list.push({ tm: msg.tm, f });
      if (list.length > 30) list.shift();
    }
    this.reconcile(msg.ak?.[this.myId] ?? 0);
    this.synced = true;
    for (const e of msg.e as NetEvent[]) this.onEvent(e, byId);
  }

  /** Lấy vị trí máy chủ phòng xác nhận cho nhân vật của mình, chạy lại các phím chưa được xác nhận. */
  private reconcile(ack: number) {
    const g = this.game, p = g.player, f = this.lastMine;
    if (!f) return;
    this.pending = this.pending.filter((pk) => pk.s > ack);
    const before = p.pos.clone();
    p.pos.set(f[1], f[2], f[3]);
    p.vel.set(f[4], f[5], f[6]);
    p.onGround = !!(f[9] & 1);
    p.crouchAmt = f[10];
    if (!p.alive || !this.synced) { p.prevPos.copy(p.pos); this.pending = []; return; }
    const yaw = p.yaw, pitch = p.pitch, land = p.landImpact;
    const canMove = g.match.phase !== 'freeze';
    for (const pk of this.pending) {
      this.predictor.push(pk);
      this.predictor.step();
      p.yaw = pk.y;
      g.moveHuman(p, this.predictor, canMove, 1 / 60);
    }
    p.yaw = yaw; p.pitch = pitch; p.landImpact = land;
    // Lệch xa (bị đẩy, hồi sinh): nhảy luôn, không kéo camera vệt dài
    if (before.distanceToSquared(p.pos) > 4) p.prevPos.copy(p.pos);
  }

  private onEvent(e: NetEvent, byId: (id: number) => Character | null) {
    const g = this.game;
    const c = typeof e.c === 'number' ? byId(e.c) : null;
    switch (e.t) {
      case 'round':
        g.clientRound();
        // Đầu vòng: quay mặt theo hướng máy chủ phòng đặt
        if (this.lastMine) { g.player.yaw = this.lastMine[7]; g.player.pitch = this.lastMine[8]; }
        break;
      case 'match': g.presentMatchEvent(e.e, e.info ?? {}); break;
      case 'shot': if (c && WEAPONS[e.w as WeaponId]) g.presentShot(c, shotDefinition(WEAPONS[e.w as WeaponId], !!e.u), vec(e.e), { imp: e.i ?? [], blood: e.b ?? [], pen: e.p, arc: e.z }); break;
      case 'inf': g.inf?.onEvent(e.ev); break;
      case 'vuc': g.vuc?.onFx(e.ev); break;
      case 'infx': if (c) g.inf?.presentFx(c, e.fx); break;
      case 'melee': if (c) g.presentMelee(c, !!e.h, e.s ?? null); break;
      case 'nade': if (c) { g.grenades.throw(c, e.ty, vec(e.o), vec(e.v)); g.presentThrow(c, e.ty, !!e.l); } break;
      case 'plant': if (c) g.presentPlant(c, vec(e.p), e.s); break;
      case 'defuse': g.presentDefuse(); break;
      case 'boom': g.presentExplode(vec(e.p)); break;
      case 'kill': { const v = byId(e.v); if (v && WEAPONS[e.w as WeaponId]) g.presentKill(byId(e.a), v, WEAPONS[e.w as WeaponId], !!e.h, byId(e.as), e.p === 2 ? 'body' : !!e.p); break; }
      case 'cs': if (c) g.charSound(c, e.k, e.a, false); break;
      case 'chat': if (c) g.showChat(c, e.tx, e.sc, false); break;
      case 'radio': if (c) g.teamRadio(c, e.tx, e.pg ? vec(e.pg) : null, false, typeof e.vi === 'string' ? e.vi : undefined, typeof e.ur === 'boolean' ? e.ur : undefined); break;
      case 'ping': if (c) g.addPing(c, vec(e.p), e.k, e.l, false); break;
      case 'beep': if (c) g.pingBeep(c, !!e.en); break;
      case 'drop': if (WEAPONS[e.w as WeaponId]) g.ground.drop({ ...newWeapon(e.w), suppressorOff: !!e.u }, vec(e.p), vec(e.v), e.by, g.time, e.i, e.ry, e.sp); break;
      case 'rm': { const it = g.ground.list.find((x) => x.id === e.i); if (it) g.ground.remove(it); break; }
      case 'left': if (c) { c.human = false; g.hud.message(`<small>${c.name} đã rời phòng — bot chơi thay</small>`, 2.5); } break;
    }
  }
}

// ───────────── Tạo / vào phòng ─────────────

export async function hostRoom(game: Game, me: { name: string; team: Team }, map: MapId = 'hue') {
  const room = await HostRoom.create();
  return new HostSession(game, room, me, map);
}

export async function joinRoom(game: Game, code: string, name: string) {
  const room = await ClientRoom.join(code);
  return new ClientSession(game, room, name);
}
