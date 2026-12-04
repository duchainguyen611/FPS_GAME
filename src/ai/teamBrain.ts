import { Vector3 } from 'three';
import { pick, rand, shuffle } from '../core/math';
import type { Character, Side, Team } from '../game/character';
import type { BuyId } from '../game/economy';
import type { Match } from '../game/match';
import { RULES } from '../game/match';
import { WEAPONS, type GrenadeId } from '../game/weapons';
import type { MapData, P } from '../world/mapData';
import { ROLE_NAME, type Bot, type Role } from './bot';
import type { BotWorld, SiteId } from './types';

export type { SiteId };

export type AssignKind = 'attack' | 'hold' | 'fetchBomb' | 'postPlant' | 'retake' | 'save';

export interface Assignment {
  kind: AssignKind;
  site: SiteId | 'mid';
  route: P[];          // các điểm qua trước khi vào mục tiêu
  goal: P;             // điểm đứng cuối cùng
  fakeSite?: SiteId;   // tấn công giả: đi về khu này trước
  followPlayer?: boolean;
  /** Người mang bom: tới goal thì đặt bom. */
  plant?: boolean;
  /** Người được giao gỡ bom. */
  defuse?: boolean;
  /** Chờ ở điểm tập kết (điểm cuối route) cho tới khi cả đội ập vào. */
  wait?: boolean;
  /** Đánh lén: đi đường vòng, chậm, không tiếng. */
  lurk?: boolean;
}

const NADE_SAY: Record<GrenadeId, string> = { luuKhoi: 'Ném khói', luuChop: 'Chớp', luuNo: 'Ném lựu', luuChay: 'Ném lửa' };
const ROLE_ORDER: Role[] = ['support', 'flex', 'entry', 'lurker', 'sniper'];

/** Tầng đội: kế hoạch vòng, chia người, mua đồ, bom, trí nhớ chung về vị trí địch. */
export class TeamBrain {
  side: Side = 'attack';
  memory = new Map<number, { pos: Vector3; time: number }>();
  plan: SiteId = 'A';
  fake = false;
  fakeSwitchAt = 25;
  successes: Record<SiteId, number> = { A: 1, B: 1 };
  assignments = new Map<number, Assignment>();
  private followDecided = false;
  private lastPlanCheck = 0;
  rotatedTo: SiteId | null = null;
  private rushed = false;
  private planted = false;
  private saving = false;
  private carrierId: number | null = null;
  /** Thời điểm cả đội bắt đầu ập vào khu (null: chưa). */
  executeAt: number | null = null;
  /** Thời điểm người mở đường xông vào (sau khi chớp nổ). */
  goAt: number | null = null;
  /** Chiếm lại khu sau khi bom đặt: thời điểm cả nhóm cùng vào (null: đang tập trung). */
  retakeGoAt: number | null = null;
  /** Số người sống bên mình trừ bên địch. */
  advantage = 0;
  private nadeCooldown = 0;
  private midRotated = false;
  private lastSay = new Map<string, number>();
  private lastSpot = new Map<string, number>();
  /** Bot nói qua bộ đàm (chỉ hiện với đội của người chơi). */
  onSay: (c: Character, text: string) => void = () => {};

  constructor(public team: Team, private map: MapData) {}

  say(c: Character, text: string) {
    const k = c.id + text;
    const now = performance.now();
    if (now - (this.lastSay.get(k) ?? -1e9) < 4000) return;
    this.lastSay.set(k, now);
    this.onSay(c, text);
  }

  /** Báo vị trí địch vừa thấy (theo tên khu vực), mỗi khu vực tối đa 1 lần / 5 giây. */
  spot(c: Character, e: Character) {
    const name = this.placeName(e.pos.x, e.pos.z);
    const now = performance.now();
    if (now - (this.lastSpot.get(name) ?? -1e9) < 5000) return;
    this.lastSpot.set(name, now);
    this.onSay(c, `Địch ở ${name}!`);
  }

  placeName(x: number, z: number): string {
    const zone = this.map.zones.find((zn) => x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ);
    if (zone) return zone.name.split(' · ')[0].replace('Khu ', '');
    let best = this.map.callouts[0], bd = Infinity;
    for (const co of this.map.callouts) { const d = Math.hypot(co.x - x, co.z - z); if (d < bd) { bd = d; best = co; } }
    return best.name;
  }

  /** Chia vai trò: tay ngắm tốt nhất bắn tỉa, liều nhất mở đường, kiên nhẫn nhất yểm trợ, (tấn công) đôi khi 1 người đánh lén. */
  private assignRoles(bots: Bot[], side: Side) {
    for (const b of bots) b.role = 'flex';
    if (!bots.length) return;
    const free = [...bots];
    const take = (key: (b: Bot) => number): Bot | undefined => {
      if (!free.length) return undefined;
      free.sort((a, b) => key(b) - key(a));
      return free.shift();
    };
    if (bots.length >= 3) { const s = take((b) => b.traits.aim); if (s) s.role = 'sniper'; }
    const e = take((b) => b.traits.aggression); if (e) e.role = 'entry';
    const sp = take((b) => b.traits.patience); if (sp) sp.role = 'support';
    if (side === 'attack' && bots.length >= 4 && Math.random() < 0.45) {
      const l = take((b) => b.traits.patience * 0.6 + (1 - b.traits.aggression) * 0.4); if (l) l.role = 'lurker';
    }
    for (const b of bots) b.c.roleName = ROLE_NAME[b.role];
  }

  newRound(side: Side, bots: Bot[], player: Character | null) {
    this.side = side;
    this.memory.clear();
    this.assignments.clear();
    this.followDecided = false;
    this.rotatedTo = null;
    this.rushed = false;
    this.planted = false;
    this.saving = false;
    this.carrierId = null;
    this.lastPlanCheck = -10;
    this.executeAt = null;
    this.goAt = null;
    this.retakeGoAt = null;
    this.fellBack = { A: false, B: false };
    this.advantage = 0;
    this.nadeCooldown = 0;
    this.midRotated = false;
    this.assignRoles(bots, side);
    if (side === 'attack') {
      // Khu nào vòng trước thành công thì hay được chọn lại
      const wA = this.successes.A, wB = this.successes.B;
      this.plan = Math.random() * (wA + wB) < wA ? 'A' : 'B';
      this.fake = Math.random() < 0.25;
      this.fakeSwitchAt = rand(18, 28);
      this.assignAttack(bots, player);
    } else {
      const order: (SiteId | 'mid')[] = ['A', 'B', 'A', 'B', 'mid'];
      const slots = order.slice(0, bots.length);
      // Bắn tỉa giữ B (khu đánh xa), các vai còn lại chia đều
      const ordered = [...bots].sort((a, b) => (b.role === 'sniper' ? 1 : 0) - (a.role === 'sniper' ? 1 : 0));
      if (ordered[0]?.role === 'sniper' && slots.includes('B')) { slots.splice(slots.indexOf('B'), 1); slots.unshift('B'); }
      const used: Record<string, number> = {};
      ordered.forEach((b, i) => {
        const site = slots[i];
        const k = used[site] = (used[site] ?? -1) + 1;
        const list = this.map.holds[site];
        const base = list[k % list.length];
        const goal = { x: base.x + rand(-0.8, 0.8), z: base.z + rand(-0.8, 0.8) };
        this.assignments.set(b.c.id, { kind: 'hold', site, route: [], goal });
      });
    }
  }

  // ───────────────────────── Mua đồ ─────────────────────────

  /**
   * Mua đồ theo tiền cả đội: đa số đủ tiền súng trường thì mua hết,
   * không thì cả đội cùng tiết kiệm (hoặc mua liều khi thua liên tiếp / sắp thua trận).
   */
  buyRound(bots: Bot[], match: Match, buy: (c: Character, id: BuyId) => boolean) {
    const side = this.side;
    const members = bots.map((b) => b.c);
    if (!members.length) return;
    const rifle: BuyId = side === 'attack' ? 'daiBang' : 'kimUng';
    const fullCost = WEAPONS[rifle].price + 1000;

    if (match.pistolRound) {
      for (const c of members) {
        const r = Math.random();
        if (r < 0.45) buy(c, 'vest');
        else if (r < 0.7) buy(c, 'hoMang');
        else if (r < 0.85 && side === 'defend') buy(c, 'kit');
      }
      return;
    }

    const ready = members.filter((c) => (c.slots.primary && c.slots.primary.def.price >= 2000) || c.money >= fullCost).length;
    const avg = members.reduce((s, c) => s + c.money, 0) / members.length;
    const enemy: Team = this.team === 'blue' ? 'orange' : 'blue';
    const desperate = match.lossStreak[this.team] >= 3 || match.score[enemy] === RULES.roundsToWin - 1 || match.round === RULES.halfRounds;
    const mode = ready >= Math.ceil(members.length * 0.6) ? 'full' : avg >= 1800 && desperate ? 'force' : 'eco';

    // Bot có tay ngắm tốt nhất được ưu tiên cầm súng bắn tỉa
    const sniper = [...bots].sort((a, b) => b.traits.aim - a.traits.aim)[0]?.c;
    let kits = 0;
    for (const c of members) {
      const hasGood = !!c.slots.primary && c.slots.primary.def.price >= 2000;
      if (mode === 'full') {
        if (!hasGood) {
          if (c === sniper && c.money >= WEAPONS.dieuHau.price + 1000 && Math.random() < 0.6) buy(c, 'dieuHau');
          else if (c.money >= WEAPONS[rifle as 'daiBang'].price) buy(c, rifle);
          else if (c.money >= 1250 + 650) buy(c, Math.random() < 0.7 ? 'chimSe' : 'buaTa');
        }
        if (!buy(c, 'vestHelmet')) buy(c, 'vest');
        if (side === 'defend' && kits < 2 && buy(c, 'kit')) kits++;
        this.buyNades(bots.find((b) => b.c === c)!, buy, 4);
      } else if (mode === 'force') {
        if (!c.slots.primary) {
          if (c.money >= 1250 + 650) buy(c, Math.random() < 0.65 ? 'chimSe' : 'buaTa');
          else buy(c, 'hoMang');
        }
        buy(c, 'vest');
        this.buyNades(bots.find((b) => b.c === c)!, buy, 1);
      } else {
        // Tiết kiệm: chỉ người còn dư nhiều mới sắm chút ít
        if (c.slots.primary) { if (!buy(c, 'vestHelmet')) buy(c, 'vest'); }
        else if (c.money >= 3200 && Math.random() < 0.4) buy(c, 'hoMang');
      }
    }
  }

  /** Mua lựu theo vai trò (tối đa max quả). */
  private buyNades(b: Bot, buy: (c: Character, id: BuyId) => boolean, max: number) {
    const fire: BuyId = 'luuChay';
    const lists: Record<Role, BuyId[]> = {
      support: ['luuKhoi', 'luuChop', fire, 'luuChop'],
      entry: ['luuChop', 'luuChop', 'luuNo', 'luuKhoi'],
      sniper: ['luuChop', 'luuKhoi'],
      lurker: ['luuChop', 'luuKhoi', 'luuNo'],
      flex: [Math.random() < 0.5 ? 'luuKhoi' : fire, 'luuNo', 'luuChop'],
    };
    let n = 0;
    for (const id of lists[b.role]) {
      if (n >= max) break;
      if (b.c.money < 300) break;
      if (buy(b.c, id)) n++;
    }
  }

  // ───────────────────────── Kế hoạch ─────────────────────────

  private assignAttack(bots: Bot[], _player: Character | null, followIds: number[] = [], direct = false) {
    const site = this.plan;
    const routes = this.map.routes[site];
    const fakeSite: SiteId = site === 'A' ? 'B' : 'A';
    // Cả đội đi chung một đường (để tập kết và ập vào cùng lúc), người đánh lén đi đường còn lại
    const main = Math.floor(Math.random() * routes.length);
    bots.forEach((b, i) => {
      const lurk = !direct && b.role === 'lurker' && !b.c.hasBomb && routes.length > 1;
      const route = direct ? [] : routes[lurk ? (main + 1) % routes.length : main];
      const holds = this.map.holds[site];
      const base = holds[i % holds.length];
      const carrier = b.c.hasBomb;
      const goal = carrier ? pick(this.map.plantSpots[site]) : { x: base.x + rand(-1.2, 1.2), z: base.z + rand(-1.2, 1.2) };
      if (carrier) this.carrierId = b.c.id;
      const follow = !carrier && followIds.includes(b.c.id);
      // Điểm tập kết giữ nguyên (không lệch) để ai cũng đứng sau góc
      const pts = route.map((q, k) => (k === route.length - 1 ? { x: q.x + rand(-0.6, 0.6), z: q.z + rand(-0.6, 0.6) } : { x: q.x + rand(-1, 1), z: q.z + rand(-1, 1) }));
      this.assignments.set(b.c.id, {
        kind: 'attack', site, route: pts,
        goal,
        fakeSite: this.fake && !direct && !lurk ? fakeSite : undefined,
        followPlayer: follow,
        plant: carrier,
        wait: !direct && !follow && this.executeAt === null,
        lurk,
      });
      b.onNewAssignment();
    });
  }

  report(enemy: Character, pos: Vector3, time: number) {
    const m = this.memory.get(enemy.id);
    if (m) { m.pos.copy(pos); m.time = time; }
    else this.memory.set(enemy.id, { pos: pos.clone(), time });
  }

  forget(id: number) { this.memory.delete(id); }

  /** Vị trí địch mới biết gần nhất (trong maxAge giây). */
  freshest(from: Vector3, time: number, maxAge: number, maxDist = Infinity): Vector3 | null {
    let best: Vector3 | null = null, bestD = maxDist;
    for (const m of this.memory.values()) {
      if (time - m.time > maxAge) continue;
      const d = m.pos.distanceTo(from);
      if (d < bestD) { bestD = d; best = m.pos; }
    }
    return best;
  }

  /** Chạy 2 lần/giây. */
  update(w: BotWorld, bots: Bot[], player: Character | null) {
    const time = w.time, elapsed = w.roundElapsed;
    if (time - this.lastPlanCheck < 0.5) return;
    this.lastPlanCheck = time;
    if (w.phase !== 'live') return;
    const alive = bots.filter((b) => b.c.alive);
    const myAlive = alive.length + (player && player.alive && player.team === this.team ? 1 : 0);
    const enemyAlive = w.chars.filter((c) => c.alive && c.team !== this.team).length;
    this.advantage = myAlive - enemyAlive;

    if (this.side === 'attack' && !this.planted) {
      // Đọc hướng đi của người chơi trong 15 giây đầu vòng
      if (player && player.alive && !this.followDecided && elapsed > 4 && elapsed < 15) {
        const x = player.pos.x, z = player.pos.z;
        let site: SiteId | null = null;
        if (x < -38 || (x < -12 && z < -4)) site = 'A';      // Đường lớn hoặc lối ngắn
        else if (x > 30 || (x > 12 && z < 0)) site = 'B';    // Hẻm hoặc lối giữa → B
        if (site) {
          this.followDecided = true;
          this.plan = site;
          this.fake = false;
          // 1–2 đồng đội gần nhất đi theo yểm trợ
          const near = [...alive].filter((b) => !b.c.hasBomb).sort((a, b) => a.c.pos.distanceTo(player.pos) - b.c.pos.distanceTo(player.pos)).slice(0, 2).map((b) => b.c.id);
          this.assignAttack(alive, player, near);
        }
      }
      // Bom rơi → người gần nhất đi nhặt
      if (w.bomb.state === 'dropped') {
        const cur = alive.find((b) => this.assignments.get(b.c.id)?.kind === 'fetchBomb');
        const fetcher = cur ?? [...alive].sort((a, b) => a.c.pos.distanceTo(w.bomb.pos) - b.c.pos.distanceTo(w.bomb.pos))[0];
        if (fetcher) {
          const a = this.assignments.get(fetcher.c.id);
          const goal = { x: w.bomb.pos.x, z: w.bomb.pos.z };
          if (a?.kind !== 'fetchBomb' || Math.hypot(a.goal.x - goal.x, a.goal.z - goal.z) > 1) {
            this.assignments.set(fetcher.c.id, { kind: 'fetchBomb', site: this.plan, route: [], goal });
            fetcher.onNewAssignment();
          }
        }
      }
      // Bot vừa nhặt được bom → đi đặt
      const carrier = w.bomb.state === 'carried' ? w.bomb.carrier : null;
      if (carrier && !carrier.isPlayer && carrier.team === this.team && carrier.id !== this.carrierId) {
        const b = alive.find((x) => x.c === carrier);
        if (b) {
          this.carrierId = carrier.id;
          this.assignments.set(carrier.id, { kind: 'attack', site: this.plan, route: [], goal: pick(this.map.plantSpots[this.plan]), plant: true });
          b.onNewAssignment();
        }
      }
      // Cả nhóm đã tập kết (hoặc chờ quá lâu) → ập vào cùng lúc
      if (this.executeAt === null && !this.saving) {
        const group = alive.filter((b) => { const a = this.assignments.get(b.c.id); return a?.kind === 'attack' && a.wait && !a.lurk; });
        const ready = group.filter((b) => b.atStaging).length;
        if (group.length && (ready >= Math.ceil(group.length * 0.6) || elapsed > 55 || w.timeLeft < 48)) this.startExecute(w, alive);
      }
      // Sắp hết giờ mà chưa đặt bom → cả đội dồn vào khu
      if (!this.rushed && !this.saving && w.timeLeft < 38) {
        this.rushed = true;
        this.fake = false;
        if (this.executeAt === null) { this.executeAt = time; this.goAt = time; }
        this.assignAttack(alive.filter((b) => this.assignments.get(b.c.id)?.kind !== 'fetchBomb'), player, [], true);
      }
      // Biết lượng sức: còn 1 chọi nhiều, ít giờ → rút về giữ súng
      if (!this.saving && ((myAlive === 1 && enemyAlive >= 3 && w.timeLeft < 40) || (myAlive <= enemyAlive - 3 && w.timeLeft < 25))) {
        this.saving = true;
        for (const b of alive) {
          const g = pick(this.map.spawns.attack);
          this.assignments.set(b.c.id, { kind: 'save', site: 'mid', route: [], goal: { x: g.x + rand(-2, 2), z: g.z + rand(-1, 1) } });
          b.onNewAssignment();
          this.say(b.c, 'Một mình không nổi, rút giữ súng!');
        }
      }
    }

    if (this.side === 'defend' && !this.planted) {
      // Bị ập đông người (địch hơn từ 2 người) → người giữ khu lùi về chờ đồng đội rồi cùng chiếm lại
      for (const s of ['A', 'B'] as SiteId[]) {
        if (this.fellBack[s]) continue;
        const c0 = this.map.siteCenters[s];
        let enemies = 0;
        for (const m of this.memory.values()) if (time - m.time < 4 && Math.hypot(m.pos.x - c0.x, m.pos.z - c0.z) < 24) enemies++;
        const holders = alive.filter((b) => Math.hypot(b.c.pos.x - c0.x, b.c.pos.z - c0.z) < 26);
        if (enemies < 3 || enemies < holders.length + 2 || !holders.length) continue;
        this.fellBack[s] = true;
        const fb = this.fallbackPoint(w, s);
        for (const b of holders) {
          if (b.state === 'engage' && b.c.health > 60 && Math.random() < 0.4) continue; // đang đấu súng thì có khi đánh tiếp
          this.assignments.set(b.c.id, { kind: 'hold', site: s, route: [], goal: { x: fb.x + rand(-1.5, 1.5), z: fb.z + rand(-1.5, 1.5) } });
          b.onNewAssignment();
          b.retreat();
          this.say(b.c, `Đông quá, lùi khỏi ${s} chờ đồng đội!`);
        }
      }
      // Nghe tiếng súng ở một khu → người giữ giữa sang hỗ trợ
      if (!this.midRotated && !this.rotatedTo) {
        for (const s of ['A', 'B'] as SiteId[]) {
          const c0 = this.map.siteCenters[s];
          const hot = w.sounds.some((snd) => snd.kind === 'shot' && snd.team !== this.team && time - snd.time < 1 && Math.hypot(snd.pos.x - c0.x, snd.pos.z - c0.z) < 28);
          if (!hot) continue;
          this.midRotated = true;
          for (const b of alive.filter((x) => this.assignments.get(x.c.id)?.site === 'mid')) {
            const g = pick(this.map.holds[s]);
            this.assignments.set(b.c.id, { kind: 'hold', site: s, route: [], goal: { x: g.x + rand(-1.5, 1.5), z: g.z + rand(-1.5, 1.5) } });
            b.onNewAssignment();
            this.say(b.c, `Có súng ở ${s}, mình sang!`);
          }
          break;
        }
      }
      // Địch đang áp sát khu → ném lửa / lựu / khói chặn lối
      if (time >= this.nadeCooldown && elapsed < 100) {
        for (const s of ['A', 'B'] as SiteId[]) {
          const c0 = this.map.siteCenters[s];
          let target: Vector3 | null = null;
          for (const m of this.memory.values()) {
            if (time - m.time < 1.5 && Math.hypot(m.pos.x - c0.x, m.pos.z - c0.z) < 26) { target = m.pos; break; }
          }
          if (!target) continue;
          const util = alive[0]?.d.utility ?? 0;
          if (Math.random() > util * 0.7) { this.nadeCooldown = time + 2; break; }
          const near = alive.filter((b) => b.state !== 'engage' && !b.busyThrowing && b.c.pos.distanceTo(target!) < 35 && b.c.pos.distanceTo(target!) > 7)
            .sort((a, b) => a.c.pos.distanceTo(target!) - b.c.pos.distanceTo(target!));
          for (const b of near) {
            const type = (['luuChay', 'luuNo', 'luuKhoi'] as GrenadeId[]).find((g) => b.hasNade(g));
            if (type && b.queueThrow(type, target, time + 3, `${NADE_SAY[type]} chặn ${s}!`)) { this.nadeCooldown = time + 6; break; }
          }
          break;
        }
      }
    }

    if (this.side === 'defend' && !this.planted && !this.rotatedTo) {
      // Thấy nhiều địch dồn về một khu → xoay quân
      const count: Record<SiteId, number> = { A: 0, B: 0 };
      for (const m of this.memory.values()) {
        if (time - m.time > 8) continue;
        // Gần khu hơn khu kia và trong 42 m (đang đi trên đường dẫn vào khu)
        const dA = Math.hypot(m.pos.x - this.map.siteCenters.A.x, m.pos.z - this.map.siteCenters.A.z);
        const dB = Math.hypot(m.pos.x - this.map.siteCenters.B.x, m.pos.z - this.map.siteCenters.B.z);
        if (dA < 42 && dA < dB) count.A++;
        else if (dB < 42 && dB < dA) count.B++;
      }
      const hot: SiteId | null = count.A >= 2 ? 'A' : count.B >= 2 ? 'B' : null;
      if (hot) {
        this.rotatedTo = hot;
        if (alive[0]) this.say(alive[0].c, `Địch dồn ${hot}, xoay sang ${hot}!`);
        const other: SiteId = hot === 'A' ? 'B' : 'A';
        const movers = alive.filter((b) => this.assignments.get(b.c.id)?.site === 'mid');
        const fromOther = alive.filter((b) => this.assignments.get(b.c.id)?.site === other);
        if (fromOther.length > 1) movers.push(fromOther[0]);
        for (const b of movers) {
          const g = pick(this.map.holds[hot]);
          this.assignments.set(b.c.id, { kind: 'hold', site: hot, route: [], goal: { x: g.x + rand(-1.5, 1.5), z: g.z + rand(-1.5, 1.5) } });
          b.onNewAssignment();
        }
      }
    }

    // Chiếm lại khu: chờ cả nhóm tập trung rồi cùng vào (hoặc sắp hết giờ thì vào luôn)
    if (this.side === 'defend' && this.planted && !this.saving && this.retakeGoAt === null) {
      const group = alive.filter((b) => this.assignments.get(b.c.id)?.wait);
      const ready = group.filter((b) => b.atStaging).length;
      const kit = alive.some((b) => b.c.kit);
      const late = w.bombTimeLeft < (kit ? 5 : 10) + 13;
      if (!group.length || ready >= Math.max(1, group.length - (group.length >= 3 ? 1 : 0)) || late) {
        this.retakeGoAt = time + 0.3;
        const lead = group.find((b) => b.atStaging) ?? alive[0];
        if (lead) this.say(lead.c, `Lấy lại ${w.bomb.site ?? ''}! Cùng vào!`);
      }
    }
    // Biết lượng sức: bom đã đặt, còn 1 chọi nhiều → rút
    if (this.side === 'defend' && this.planted && !this.saving && myAlive === 1 && enemyAlive >= 3 && alive.length === 1) {
      this.saving = true;
      const b = alive[0];
      const g = pick(this.map.spawns.defend);
      this.assignments.set(b.c.id, { kind: 'save', site: 'mid', route: [], goal: { x: g.x + rand(-2, 2), z: g.z + rand(-1, 1) } });
      b.onNewAssignment();
      this.say(b.c, 'Một chọi ba, mình giữ súng!');
    }
    // Phòng thủ sau khi bom đặt: đi gỡ, hết kịp thì rút để giữ súng
    if (this.side === 'defend' && this.planted && !this.saving) {
      const bomb = w.bomb.pos;
      let defuser = alive.find((b) => this.assignments.get(b.c.id)?.defuse);
      if (!defuser) {
        defuser = [...alive].sort((a, b) => (a.c.pos.distanceTo(bomb) - (a.c.kit ? 8 : 0)) - (b.c.pos.distanceTo(bomb) - (b.c.kit ? 8 : 0)))[0];
        if (defuser) {
          this.assignments.set(defuser.c.id, { kind: 'retake', site: w.bomb.site ?? 'A', route: [], goal: { x: bomb.x, z: bomb.z }, defuse: true });
          defuser.onNewAssignment();
        }
      }
      const humanNear = player && player.alive && player.team === this.team && player.pos.distanceTo(bomb) < 12;
      if (defuser && !humanNear) {
        const need = (defuser.c.kit ? RULES.defuseKitTime : RULES.defuseTime) + defuser.c.pos.distanceTo(bomb) / 5 + 0.5;
        if (w.bombTimeLeft < need && !defuser.c.action) {
          // Không kịp gỡ → rút về để giữ súng cho vòng sau
          this.saving = true;
          for (const b of alive) {
            const g = pick(this.map.spawns.defend);
            this.assignments.set(b.c.id, { kind: 'save', site: 'mid', route: [], goal: { x: g.x + rand(-2, 2), z: g.z + rand(-1, 1) } });
            b.onNewAssignment();
          }
        }
      }
    }
  }

  private fellBack: Record<SiteId, boolean> = { A: false, B: false };

  /** Điểm lùi về khi bỏ khu: trên đường từ chỗ xuất phát Phòng thủ tới khu, cách tâm khu ~20 m. */
  private fallbackPoint(w: BotWorld, s: SiteId): P {
    const sp = this.map.spawns.defend[2], c0 = this.map.siteCenters[s];
    const path = w.nav.findPath(sp.x, sp.z, c0.x, c0.z) ?? [];
    for (let i = path.length - 1; i >= 0; i--) if (Math.hypot(path[i].x - c0.x, path[i].z - c0.z) >= 20) return path[i];
    return { x: (sp.x + c0.x) / 2, z: (sp.z + c0.z) / 2 };
  }

  /** Bắt đầu ập vào khu: giao lựu theo bản đồ (khói chặn lối, lửa đốt góc, chớp), mở đường xông vào khi chớp nổ. */
  private startExecute(w: BotWorld, alive: Bot[]) {
    const time = w.time;
    this.executeAt = time;
    const site = this.plan;
    const util = alive[0]?.d.utility ?? 0;
    let flash = false;
    const spots = shuffle([...this.map.utility[site]]).sort((a, b) => (a.type === 'luuChop' ? 1 : 0) - (b.type === 'luuChop' ? 1 : 0));
    const crew = alive.filter((b) => { const a = this.assignments.get(b.c.id); return a?.kind === 'attack' && !a.lurk && !a.followPlayer; })
      .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
    for (const sp of spots) {
      if (Math.random() > util) continue;
      const target = new Vector3(sp.at.x, sp.y, sp.at.z);
      for (const b of crew) {
        if (sp.type === 'luuChop' && b.role === 'entry') continue; // người mở đường không tự chớp mình
        if (b.queueThrow(sp.type, target, time + (sp.type === 'luuChop' ? 6 : 10), `${NADE_SAY[sp.type]} ${sp.name}!`)) {
          if (sp.type === 'luuChop') flash = true;
          break;
        }
      }
    }
    // Có chớp: chờ chớp nổ rồi mới xông
    this.goAt = time + (flash ? 2.6 : 0.8);
    const lead = crew.find((b) => b.role === 'entry') ?? crew[0];
    if (lead) this.say(lead.c, `Vào ${site}! Vào ${site}!`);
  }

  /** Đồng đội vừa ngã: 1–2 người gần nhất lao tới đổi mạng. */
  onDeath(w: BotWorld, bots: Bot[], victim: Character, killer: Character | null) {
    if (!killer || killer.team === this.team) return;
    const near = bots.filter((b) => b.c.alive && b.c !== victim && b.c.pos.distanceTo(victim.pos) < 25 && b.traits.aggression > 0.25)
      .sort((a, b) => a.c.pos.distanceTo(victim.pos) - b.c.pos.distanceTo(victim.pos)).slice(0, 2);
    let said = false;
    for (const b of near) {
      if (b.trade(w, killer.pos) && !said) { said = true; this.say(b.c, `${victim.name} ngã! Đổi mạng!`); }
    }
  }

  /** Bom vừa đặt: phe Tấn công đứng canh quanh bom, phe Phòng thủ dồn về gỡ. */
  onBombPlanted(w: BotWorld, bots: Bot[]) {
    this.planted = true;
    const site = w.bomb.site ?? 'A';
    const bomb = w.bomb.pos;
    const alive = bots.filter((b) => b.c.alive);
    if (this.side === 'attack') {
      const holds = this.map.holds[site];
      alive.forEach((b, i) => {
        const h = holds[i % holds.length];
        // Đứng ở các điểm giữ của khu, hơi kéo về phía bom
        const goal = { x: h.x * 0.7 + bomb.x * 0.3 + rand(-1, 1), z: h.z * 0.7 + bomb.z * 0.3 + rand(-1, 1) };
        this.assignments.set(b.c.id, { kind: 'postPlant', site, route: [], goal });
        b.onNewAssignment();
      });
    } else {
      // Điểm tập trung: trên đường từ chỗ xuất phát tới bom, cách bom ~14 m
      const sp = this.map.spawns.defend[2];
      const path = w.nav.findPath(sp.x, sp.z, bomb.x, bomb.z) ?? [];
      let stage: P = { x: (sp.x + bomb.x) / 2, z: (sp.z + bomb.z) / 2 };
      for (let i = path.length - 1; i >= 0; i--) {
        if (Math.hypot(path[i].x - bomb.x, path[i].z - bomb.z) >= 14) { stage = path[i]; break; }
      }
      // Ai đang có bộ gỡ bom hoặc gần nhất thì gỡ, còn lại yểm trợ
      const order = [...alive].sort((a, b) => (a.c.pos.distanceTo(bomb) - (a.c.kit ? 8 : 0)) - (b.c.pos.distanceTo(bomb) - (b.c.kit ? 8 : 0)));
      order.forEach((b, i) => {
        const goal = i === 0 ? { x: bomb.x, z: bomb.z } : { x: bomb.x + rand(-5, 5), z: bomb.z + rand(-5, 5) };
        // Người đã ở sát bom thì không chạy ngược ra; còn lại gom về điểm tập trung
        const near = b.c.pos.distanceTo(bomb) < 15;
        const st = { x: stage.x + rand(-1.2, 1.2), z: stage.z + rand(-1.2, 1.2) };
        this.assignments.set(b.c.id, { kind: 'retake', site, route: near ? [] : [st], goal, defuse: i === 0, wait: !near });
        b.onNewAssignment();
      });
    }
  }

  roundResult(won: boolean) {
    if (this.side !== 'attack') return;
    if (won) this.successes[this.plan] += 1;
    else this.successes[this.plan] = Math.max(0.5, this.successes[this.plan] * 0.7);
  }
}
