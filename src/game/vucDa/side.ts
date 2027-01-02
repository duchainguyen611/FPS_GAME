import { railAt, toWorld } from '../../world/kheVong/layout';
import { raycastWorld } from '../../world/collision';
import type { Character } from '../character';
import { MOBS, SIDE, type SideBlow } from './config';
import type { Mob, Unit } from './mobs';
import { part } from './mobs';
import type { VucDaMode } from './mode';
import { PUZZLES } from './puzzles';
import { isElite } from './rules';
import { along, dist, fwd, inside, wrap, yawTo, type Shape } from './strikes';
import { SIDE_ACTS, SIDE_KINDS, SIDE_LOOKS, SIDE_STATES, SIDE_TEXT, type SideAct, type SideFxKind, type SideKind, type SideLook, type SideNode } from './sideTypes';

/**
 * Luật việc riêng của từng ải (design/gdd/vuot-ai-viec-rieng.md). Chỉ máy chủ phòng chạy `tick`; máy khách dựng lại `m.side` bằng applyNet
 * rồi HUD, hình đọc. Trong hiệp quái, việc riêng chỉ là việc phụ: không đụng nhóm quái, việc của hiệp, làm được nhiều lần.
 * Trong trận boss thì ngược lại (người dùng 2027-01-01): chưa tới `SIDE.fin.at` máu thì món đồ tắt hết; boss hoá điên thì việc này là cách duy nhất để hạ nó,
 * làm xong một lượt là đòn của ải bay tới chỗ boss đang đứng và boss gục.
 */

interface P3 { x: number; y: number; z: number }
/** Vùng gây hại còn kéo dài: than đổ, vòi nước, rãnh xỉ. `every` = 0: mỗi con dính một lần. */
interface Zone { k: 'lat' | 'voi' | 'lo'; s: Extract<Shape, { k: 'strip' }>; yaw: number; from: number; until: number; next: number; hits: number[]; by: number }
/** Phần luật cần nhớ mà hình không cần. Dữ liệu thuần, lưu theo lượt. */
interface Work {
  /** Những người đã góp ở lượt này. */ who: number[];
  /** Bot nào đang nhận việc, tới lúc nào. */ crew: Record<number, number>; /** Từ lúc này bot mới để ý; món giữ F bot đã nhận, làm tới khi xong hoặc hết giờ. */ botAt: number; pick: { id: number; until: number } | null;
  zones: Zone[];
  /** Lúc từng món riêng lẻ dùng lại được (bẫy, nhũ băng). */ back: number[];
  /** Nhũ băng đang rơi. */ fall: { id: number; at: number; by: number }[];
  /** Thứ tự trống; bắt đầu nháy lúc nào. */ seq: number[]; show: number;
  /** Nhịp kéo bễ cuối, nhịp rọi kế. */ beat: number;
  /** Bia đang sáng. */ live: number;
  /** Đá nằm ở mét thứ mấy của vòng ray. */ track: number[];
  /** Toa đang lao: còn mấy mét, đã tông ai, chỗ phải lùi về (−1: khỏi lùi). */ dash: { left: number; hits: number[]; home: number; by: number; /** Trận boss: toa bật khỏi ray, lao thẳng vào boss. */ ram: boolean } | null;
  /** Nạp đạn nhanh tới lúc này. */ quick: number;
  /** Trận boss: đã lỡ hạn mấy lượt. */ late: number;
  /** Đòn kết liễu đang bay: tới nơi lúc nào, ghi công cho ai. */ kill: { at: number; by: number } | null;
  nextId: number;
}
const noWork = (): Work => ({ who: [], crew: {}, botAt: 0, pick: null, zones: [], back: [], fall: [], seq: [], show: 0, beat: 0, live: 0, track: [], dash: null, quick: 0, late: 0, kill: null, nextId: 20 });

/** Cách một việc chạy. Mọi hàm chỉ được gọi khi việc đang mở, trừ `always`. */
interface Play {
  build(q: SideQuest): SideNode[];
  /** Mở lượt mới (cả lần đầu). */ arm?(q: SideQuest): void;
  tick?(q: SideQuest, dt: number): void;
  /** Chạy cả khi đang nghỉ và giữa hai hiệp. */ always?(q: SideQuest, dt: number): void;
  /** Bỏ dở lượt đang bấm giờ khi hết hiệp. */ pause?(q: SideQuest): void;
  /** Sang hiệp mới mà giữ tiến độ. */ wave?(q: SideQuest): void;
  shot?(q: SideQuest, n: SideNode, dmg: number, c: Character): void;
  used?(q: SideQuest, n: SideNode, c: Character): void;
  mob?(q: SideQuest, o: Mob): void;
  /** Món đáng cho bot làm lúc này. */ bot?(q: SideQuest): SideNode | null;
}

const YARD_OF = new Map<number, SideKind>(SIDE_KINDS.map((k) => [SIDE[k].yard, k]));
/** Việc riêng của sân `stage`; null: sân không có. */
export const sideOf = (stage: number): SideKind | null => YARD_OF.get(stage) ?? null;
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Điểm (x, z) nằm trong tam giác, nới ra `pad`. */
export function inTriangle(p: readonly { x: number; z: number }[], x: number, z: number, pad: number): boolean {
  let pos = 0, neg = 0;
  for (let i = 0; i < 3; i++) {
    const a = p[i], b = p[(i + 1) % 3], ex = b.x - a.x, ez = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez))), s = ex * (z - a.z) - ez * (x - a.x);
    if (Math.hypot(x - a.x - ex * k, z - a.z - ez * k) <= pad) return true;
    if (s > 0) pos++; else neg++;
  }
  return !pos || !neg;
}

/** Hai đoạn rãnh xỉ của một bễ: từ bễ tới vách, rồi dọc vách qua hai miệng hang bên đó. */
export function slag(q: SideQuest, n: SideNode): (SideNode & { len: number })[] {
  const S = SIDE.lo, x = S.to[n.id][0], [from, to] = S.turn;
  return [{ ...n, len: S.len }, { ...q.node(n.id, n.look, n.act, [x, from], { to: [x, to] }), len: to - from }];
}
/** Đá trên ray trong trận boss: né mọi đạo cụ phá giáp của cả ba hình thái, vẫn cách nhau đủ xa. */
function clearOf(q: SideQuest, track: number[]): number[] {
  const S = SIDE.ray, props = PUZZLES[q.m.kind].flatMap((p) => Object.values(p.props).map((o) => q.m.spot(o.x, o.y)));
  let last = -Infinity;
  return track.map((s) => { s = Math.max(s, last + S.apart); while (props.some((p) => dist(p, railAt(s)) < S.off)) s += 0.5; return last = s; });
}
/** Số quái quanh dải dọc vách bên một bễ. */
const crowd = (q: SideQuest, n: SideNode) => { const v = slag(q, n)[1]; return q.count(q.strip(v, v.len, SIDE.lo.w * 2)); };

const PLAYS: Record<SideKind, Play> = {
  // ── Sân 1 · bốc than lên cân ──
  can: {
    build: (q) => [q.node(0, 'ban', 'touch', SIDE.can.at[0], { hp: 0 })],
    arm(q) { q.nodes[0].hp = 0; },
    mob(q, o) {
      const S = SIDE.can, y = q.m.floorAt(o.x, o.z), loose = q.nodes.filter((n) => n.look === 'sot' && n.by < 0);
      if (isElite(o.kind) || o.lair >= 0 || !q.m.fits(o.x, y, o.z)) return;
      if (loose.length >= S.loose) q.drop(loose[0]);
      q.nodes.push({ id: q.work.nextId++, look: 'sot', act: 'touch', x: o.x, y, z: o.z, yaw: o.yaw, state: 'ready', hp: 1, n: 0, by: -1 });
    },
    tick(q) {
      const S = SIDE.can, ban = q.nodes[0];
      for (const n of q.nodes.filter((v) => v.look === 'sot')) {
        if (n.by < 0) q.dodge(n);
        if (n.by < 0) { const c = q.near(n, SIDE.touch).find((o) => !q.nodes.some((v) => v.by === o.id)); if (c) { n.by = c.id; n.state = 'lit'; } continue; }
        const c = q.m.char(n.by);
        if (!c || !q.m.standing(c)) { n.by = -1; n.state = 'ready'; n.y = q.m.floorAt(n.x, n.z); continue; }
        n.x = c.pos.x; n.y = c.pos.y; n.z = c.pos.z; n.yaw = c.yaw;
        if (dist(n, ban) > S.drop) continue;
        q.drop(n); q.step(ban, c); ban.hp = q.side.got / q.side.need;
        if (q.side.got >= q.side.need) { q.done(ban); q.nova(ban, S.r, S.blow, c.id); q.nodes = [ban]; return; }
      }
    },
  },
  // ── Sân 2 · lật toa ──
  lat: {
    build: (q) => [...SIDE.lat.at.map((p, i) => q.node(i, 'canLat', 'use', p, { to: SIDE.lat.cars[i].at })), ...SIDE.lat.cars.map((c, i) => q.node(2 + i, 'toaLat', 'none', c.at, { to: c.to }))],
    used(q, n, c) {
      const S = SIDE.lat, car = q.nodes[n.id + 2];
      q.step(n, c); n.state = car.state = 'cool'; if (q.side.got >= q.side.need) q.done(car);
      q.zone('lat', car, S.len, S.w, S.lag, S.dur, c.id); q.fx('dump', car, { yaw: r2(car.yaw), len: S.len, w: S.w, dur: S.dur + S.lag });
    },
    bot: (q) => q.nodes.find((n) => n.act === 'use' && q.count(q.strip(q.nodes[n.id + 2], SIDE.lat.len, SIDE.lat.w)) >= SIDE.bot.pair) ?? null,
  },
  // ── Sân 3 · xả van ──
  voi: {
    build: (q) => SIDE.voi.at.map((p, i) => q.node(i, 'van', 'shoot', p, { to: SIDE.voi.to[i] })),
    shot(q, n, dmg, c) {
      const S = SIDE.voi;
      if (!q.wear(n, dmg, S.hp)) return;
      q.step(n, c); n.state = 'cool'; if (q.side.got >= q.side.need) q.done(n);
      q.zone('voi', n, S.len, S.w, 0, S.dur, c.id); q.fx('jet', n, { yaw: r2(n.yaw), len: S.len, w: S.w, dur: S.dur, arc: S.arc });
    },
    bot: (q) => q.nodes.find((n) => q.count({ k: 'fan', x: n.x, z: n.z, yaw: n.yaw, r: SIDE.voi.len, arc: SIDE.voi.arc }) >= SIDE.bot.crowd) ?? null,
  },
  // ── Sân 13 · dọn ray ──
  ray: {
    build: () => SIDE.ray.ahead.map((_, i) => ({ id: i, look: 'da', act: 'shoot', x: 0, y: 0, z: 0, yaw: 0, state: 'ready', hp: 1, n: 0, by: -1 })),
    arm(q) { const S = SIDE.ray, at = q.m.cart!.went; q.work.track = S.ahead.map((a) => at + a); if (q.m.boss) q.work.track = clearOf(q, q.work.track); this.wave!(q); for (const n of q.nodes) { n.state = 'ready'; n.hp = 1; } },
    wave(q) {   // không để đá đè đúng mốc của hiệp: toa phải tới được mốc
      const S = SIDE.ray, goal = q.haul;
      let last = -Infinity;
      q.work.track = q.work.track.map((s) => (last = Math.max(last + S.apart, goal && Math.abs(s - goal) < S.clear ? goal + S.clear : s)));
      q.nodes.forEach((n, i) => { const p = railAt(q.work.track[i]); n.x = p.x; n.z = p.z; n.yaw = p.yaw; n.y = q.m.floorAt(p.x, p.z); });
    },
    always(q, dt) {
      const S = SIDE.ray, w = q.work, d = w.dash, cart = q.m.cart!;
      if (!d) return;
      const stop = q.stone(), goal = q.haul, b = q.boss;
      if (d.ram && b) {   // kết liễu: toa bật khỏi ray, lao thẳng vào boss
        const g = dist(b, cart), v = Math.min(g, S.speed * 1.3 * dt), turn = wrap(yawTo(b.x - cart.x, b.z - cart.z) - cart.yaw);
        cart.x += ((b.x - cart.x) / (g || 1)) * v; cart.z += ((b.z - cart.z) / (g || 1)) * v; cart.yaw = wrap(cart.yaw + turn * Math.min(1, dt * 9)); cart.moving = true;
        if (g - v < S.nose + b.girth) { w.dash = null; cart.moving = false; q.land(); }
      } else if (d.left > 0) {
        const to = Math.min(cart.went + Math.min(d.left, S.speed * dt), stop - S.nose, goal ? goal - 0.05 : Infinity);
        d.left = to <= cart.went ? 0 : d.left - (to - cart.went);
        if (to > cart.went) q.roll(to);
        if (b && dist(b, cart) < S.nose + b.girth) d.left = 0;   // chạm boss thì khựng lại, không chạy xuyên qua
        for (const o of q.foes()) if (!d.hits.includes(o.id) && dist(o, cart) < S.hit + MOBS[o.kind].radius) { d.hits.push(o.id); q.blow(o, S.blow, d.by); }
      } else if (!goal && !q.m.boss && cart.went > d.home) q.roll(Math.max(d.home, cart.went - S.back * dt));   // toa đã vào mốc: tông xong thì lùi về chỗ cũ
      else { w.dash = null; cart.moving = false; }   // đang đẩy: quãng lao được giữ lại
    },
    tick(q, dt) {
      const S = SIDE.ray, cart = q.m.cart!;
      q.nodes.forEach((n, i) => {
        if (n.state !== 'ready' || cart.went <= q.work.track[i] - S.nose) return;
        // Đẩy tới đá mà chưa ai bắn: toa khựng lại, đá mòn dần rồi vỡ, không bao giờ kẹt hẳn
        const push = cart.moving; q.roll(q.work.track[i] - S.nose); cart.moving = push;
        if (push && (n.hp -= dt / S.grind) <= 0) { n.hp = 0; n.state = 'off'; q.fx('step', n); }
      });
      if (q.nodes.every((n) => n.state === 'off')) q.miss(q.nodes[2]);
    },
    shot(q, n, dmg, c) {
      const S = SIDE.ray, w = q.work, cart = q.m.cart!;
      if (!q.wear(n, dmg, S.hp)) return;
      n.state = 'off'; q.step(n, c);
      const last = q.side.got >= q.side.need, len = last ? S.last : S.dash;
      w.dash = { left: len, hits: [], home: w.dash?.home ?? cart.went, by: c.id, ram: last && !!q.boss };
      if (!w.dash.ram) q.fx('dash', { x: cart.x, y: 0, z: cart.z }, { yaw: r2(cart.yaw), len });   // vệt bụi vẽ thẳng, ray thì cong
      if (last) q.done(n);
    },
    bot(q) { const i = q.nodes.findIndex((n) => n.state === 'ready'), went = q.m.cart!.went; return i >= 0 && q.haul && q.work.track[i] - went < SIDE.ray.ahead[0] ? q.nodes[i] : null; },
  },
  // ── Sân 6 · gom hồn ──
  hon: {
    build: (q) => { q.work.live = Math.floor(q.m.rand() * SIDE.hon.at.length); return SIDE.hon.at.map((p, i) => q.node(i, 'bia', 'none', p, { hp: 0 })); },
    arm(q) { if (q.side.done) q.work.live = (q.work.live + 1 + Math.floor(q.m.rand() * (q.nodes.length - 1))) % q.nodes.length; for (const n of q.nodes) { n.hp = 0; n.state = n.id === q.work.live ? 'ready' : 'off'; } },
    mob(q, o) {
      const S = SIDE.hon, n = q.nodes[q.work.live];
      const r = S.gather * (q.boss ? SIDE.fin.wide : 1); if (o.lair >= 0 || dist(o, n) > r) return;
      for (const c of q.near(n, r + 2, false)) q.join(c);
      q.side.got = Math.min(q.side.need, q.side.got + (isElite(o.kind) ? S.big : 1)); n.hp = q.side.got / q.side.need;
      q.fx('step', o, { tx: r2(n.x), ty: r2(n.y), tz: r2(n.z) });
      if (q.side.got >= q.side.need) { q.done(n); q.nova(n, S.r, S.blow); }
    },
  },
  // ── Sân 7 · kéo bễ lò ──
  lo: {
    build: (q) => SIDE.lo.at.map((p, i) => q.node(i, 'be', 'use', p, { to: SIDE.lo.to[i], hp: 0 })),
    arm(q) { for (const n of q.nodes) n.hp = 0; },
    wave(q) { q.work.beat = q.m.time; },   // giờ nghỉ giữa hai hiệp không làm nguội lò
    used(q, n, c) {
      const S = SIDE.lo;
      q.step(n, c); q.work.beat = q.m.time; for (const v of q.nodes) v.hp = q.side.got / q.side.need;
      if (q.side.got < q.side.need) return;
      q.done(n);
      // Xỉ chảy ở bễ vừa kéo nhịp cuối: người chơi chọn chắn hai hang bên trái hay bên phải
      for (const v of slag(q, n)) { q.zone('lo', v, v.len, S.w, 0, S.dur, c.id); q.fx('pour', v, { yaw: r2(v.yaw), len: v.len, w: S.w, dur: S.dur }); }
    },
    tick(q) {
      const s = q.side;
      if (q.busy()) q.work.beat = q.m.time;   // còn người kéo thì lò không nguội
      if (!s.got || q.m.time - q.work.beat < SIDE.lo.cold) return;
      s.got--; q.work.beat += 1; for (const v of q.nodes) v.hp = s.got / s.need;
    },
    bot: (q) => (q.count({ k: 'all', stage: q.m.stage }) > SIDE.bot.crowd ? [...q.nodes].sort((a, b) => crowd(q, b) - crowd(q, a))[0] : null),
  },
  // ── Sân 8 · bẫy trúc ──
  bay: {
    build: (q) => SIDE.bay.at.map((p, i) => q.node(i, 'day', 'shoot', p)),
    arm(q) { q.work.back = []; for (const n of q.nodes) { n.hp = 1; n.state = 'ready'; } },
    tick(q) { q.regrow(); },
    shot(q, n, dmg, c) {
      const S = SIDE.bay;
      if (!q.wear(n, dmg, S.hp)) return;
      n.state = 'cool'; q.work.back[n.id] = q.m.time + S.back;
      const hit = q.within(n, S.r);
      q.fx('trap', n, { r: S.r });
      const n0 = q.boss ? 1 : hit.length;   // kết liễu: đứt dây nào tính dây đó
      if (n0) { q.side.got = Math.min(q.side.need, q.side.got + n0); q.join(c); q.fx('step', n); }
      if (q.side.got >= q.side.need) q.done(n);
      for (const o of hit) q.blow(o, S.blow, c.id);
    },
    bot: (q) => q.nodes.find((n) => n.state === 'ready' && q.within(n, SIDE.bay.r).length >= SIDE.bot.under) ?? null,
  },
  // ── Sân 9 · gương trăng ──
  guong: {
    build: (q) => SIDE.guong.at.map((p, i) => q.node(i, 'guong', 'stand', p)),
    arm(q) { for (const n of q.nodes) { n.hp = 1; n.state = 'ready'; } },
    pause(q) { q.side.beam = null; for (const n of q.nodes) { n.by = -1; if (n.state === 'lit') n.state = 'ready'; } },
    tick(q, dt) {
      const S = SIDE.guong, s = q.side, t = q.m.time;
      const on = q.nodes.find((n) => n.by >= 0) ?? null, stay = on && q.near(on, S.stand).find((c) => c.id === on.by), man = stay && !q.m.isPerson(stay) ? q.nodes.find((v) => v !== on && v.state === 'ready' && q.near(v, S.stand).some((o) => q.m.isPerson(o))) : null, was = stay && !man ? on : null;   // bot đang rọi mà người thật bước vào bệ khác thì bot nhường
      let n = was, c = was && stay ? stay : null;
      if (!n) for (const v of q.nodes) if (v.state === 'ready' && (c = q.near(v, S.stand)[0] ?? null)) { n = v; break; }
      for (const v of q.nodes) if (v !== n) { v.by = -1; v.hp = Math.min(1, v.hp + dt / S.refill); if (v.state === 'lit' || (v.state === 'cool' && v.hp >= 1)) v.state = 'ready'; }
      if (!n || !c) { s.beam = null; return; }
      if (n.by !== c.id) { n.by = c.id; q.work.beat = t + S.every; }
      n.state = 'lit'; n.yaw = c.yaw; n.hp = Math.max(0, n.hp - dt / S.charge);
      const p = Math.cos(c.pitch), f = fwd(c.yaw), d = { x: f.x * p, y: Math.sin(c.pitch), z: f.z * p }, o = { x: n.x, y: n.y + S.lamp, z: n.z }, far = S.len * (q.boss ? 2 : 1), len = raycastWorld(q.m.host.boxes, o, d, far)?.t ?? far;
      s.beam = [o.x, o.y, o.z, o.x + d.x * len, o.y + d.y * len, o.z + d.z * len];
      if (t >= q.work.beat) {
        q.work.beat += S.every;
        const lit = q.foes().filter((m) => { const a = along({ x: o.x, z: o.z, yaw: c!.yaw }, m.x, m.z), y = o.y + (d.y / Math.max(0.2, p)) * a.a, foot = m.y + MOBS[m.kind].fly; return a.a > 0 && a.a < len * p + MOBS[m.kind].radius && Math.abs(a.b) < S.w / 2 + MOBS[m.kind].radius && y > foot - 0.6 && y < foot + MOBS[m.kind].height + 0.8; });
        const b = q.boss, a = b && along({ x: o.x, z: o.z, yaw: c.yaw }, b.x, b.z), y = a ? o.y + (d.y / Math.max(0.2, p)) * a.a : 0, big = !!a && a.a > 0 && a.a < len * p + b!.girth && Math.abs(a.b) < S.w / 2 + b!.girth && y > b!.y - 0.6 && y < b!.y + b!.body.height + 0.8;
        if (lit.length || big) { q.join(c); s.got = Math.min(q.side.need, s.got + lit.length + (big ? SIDE.fin.lit : 0)); }
        const id = c.id;
        if (s.got >= q.side.need) { q.fx('step', n); q.done(n); }
        for (const m of lit) q.blow(m, S.blow, id);
        if (s.cool) return;
      }
      if (n.hp <= 0) { n.state = 'cool'; n.by = -1; s.beam = null; }
    },
  },
  // ── Sân 10 · đua vòng lửa ──
  dua: {
    build: (q) => SIDE.dua.at.map((p, i) => q.node(i, 'moc', 'touch', p, { to: SIDE.dua.at[(i + 1) % SIDE.dua.at.length], n: i + 1 })),
    arm(q) { q.nodes.forEach((n, i) => { n.state = i ? 'off' : 'ready'; }); },
    pause(q) { q.retry(); this.arm!(q); },
    tick(q) {
      const S = SIDE.dua, s = q.side, n = q.nodes[s.got], c = q.near(n, S.reach)[0];
      if (s.until && q.m.time > s.until) { if (s.got > 1) q.miss(n); else { q.work.late++; this.pause!(q); } return; }   // mới chạm mốc 1: chỉ là chạy ngang qua, bỏ lặng lẽ
      if (!c) return;
      n.state = 'lit'; q.step(n, c);
      if (s.got === 1) s.until = q.m.time + S.secs * q.ease;
      if (s.got < q.side.need) { q.nodes[s.got].state = 'ready'; return; }
      q.done(n); q.work.quick = q.m.time + S.keep;
      for (const o of q.m.up()) { const v = q.m.slot(o); if (S.haste >= v.haste.mul || q.m.time >= v.haste.until) v.haste = { mul: S.haste, until: q.m.time + S.keep }; }
    },
    always(q, dt) {   // thay đạn nhanh: kéo giờ nạp xong lại gần
      const G = SIDE.gate, down = q.m.phase === 'boss' && !!q.m.boss && !q.m.boss.fin ? G.sink : 0;
      for (const n of q.nodes) { const y = q.m.floorAt(n.x, n.z) - down; n.y = n.y < y ? Math.min(y, n.y + G.rise * dt) : Math.max(y, n.y - G.rise * dt); }
      if (q.m.time < q.work.quick) for (const c of q.m.up()) if (c.isReloading(q.m.host.time)) c.reloadEnd = Math.max(q.m.host.time, c.reloadEnd - dt * (SIDE.dua.reload - 1));
    },
  },
  // ── Sân 11 · nhũ băng ──
  bang: {
    build: (q) => SIDE.bang.at.map((p, i) => { const n = q.node(i, 'nhu', 'shoot', p); n.y = SIDE.bang.high; return n; }),
    arm(q) { q.work.back = []; for (const n of q.nodes) { n.hp = 1; n.state = 'ready'; } },
    shot(q, n, dmg, c) { if (!q.wear(n, dmg, SIDE.bang.hp)) return; n.state = 'cool'; q.work.back[n.id] = q.m.time + SIDE.bang.back; q.work.fall.push({ id: n.id, at: q.m.time + SIDE.bang.fall, by: c.id }); },
    tick(q) { q.regrow(); },
    always(q) {
      const S = SIDE.bang, w = q.work;
      for (const f of w.fall.filter((v) => q.m.time >= v.at)) {
        w.fall.splice(w.fall.indexOf(f), 1);
        const n = q.nodes[f.id], at = { x: n.x, y: q.m.floorAt(n.x, n.z), z: n.z }, hit = q.within(at, S.r), c = q.m.char(f.by);
        q.fx('ice', at, { r: S.r });
        if ((hit.length || q.boss) && q.open) { if (c) q.join(c); q.side.got++; q.fx('step', at); if (q.side.got >= q.side.need) q.done(at); }
        for (const o of hit) q.blow(o, S.blow, f.by);
      }
    },
    bot: (q) => q.nodes.find((n) => n.state === 'ready' && q.within(n, SIDE.bang.r).length >= SIDE.bot.under) ?? null,
  },
  // ── Sân 12 · nối sét ──
  set: {
    build: (q) => SIDE.set.at.map((p, i) => q.node(i, 'cuon', 'shoot', p)),
    arm(q) { for (const n of q.nodes) { n.hp = 1; n.state = 'ready'; } },
    pause(q) { q.retry(); },
    tick(q) { if (q.side.until && q.m.time > q.side.until) q.miss(q.nodes[0]); },
    shot(q, n, dmg, c) {
      const S = SIDE.set, s = q.side;
      if (!q.wear(n, dmg, S.hp)) return;
      n.state = 'lit'; q.step(n, c);
      if (s.got === 1) s.until = q.m.time + S.secs * q.ease;
      if (s.got < q.side.need) return;
      const big = q.boss, hit = this.caught(q), pts = [...q.nodes.map((v) => [v.x, v.y + 2.2, v.z]), ...(big ? [[big.x, big.y + 2.4, big.z]] : []), ...hit.map((o) => [o.x, o.y + 1, o.z])].flat().map(r2);
      q.done(n); q.fx('chain', n, { pts });
      for (const o of hit) q.blow(o, S.blow, c.id);
    },
    caught: (q: SideQuest) => q.foes().filter((o) => inTriangle(q.nodes, o.x, o.z, SIDE.set.pad)),
  } as Play & { caught(q: SideQuest): Mob[] },
  // ── Sân 5 · trống hiệu ──
  trong: {
    build: (q) => SIDE.trong.at.map((p, i) => q.node(i, 'trong', 'shoot', p, { to: [32, 24] })),
    arm(q) { q.work.seq = q.m.shuffled(q.nodes.map((n) => n.id)); this.pause!(q); },
    pause(q) { q.retry(); q.work.show = q.m.time + SIDE.trong.beat; for (const n of q.nodes) { n.state = 'off'; n.n = 0; } },
    tick(q) {
      const S = SIDE.trong, s = q.side, w = q.work, t = q.m.time - w.show, k = Math.floor(t / S.beat);
      if (s.until && q.m.time > s.until) { q.miss(q.nodes[w.seq[s.got]]); return; }
      if (s.got) return;
      if (k < w.seq.length) { q.nodes.forEach((n) => { n.state = n.id === w.seq[k] && t - k * S.beat < S.lit ? 'lit' : 'off'; }); return; }
      for (const n of q.nodes) n.state = 'ready';
      if (t > w.seq.length * S.beat + S.wait) w.show = q.m.time + S.beat;   // chưa ai đánh: nháy lại đúng thứ tự cũ
    },
    shot(q, n, _dmg, c) {
      const S = SIDE.trong, s = q.side;
      // Tiếng đầu lệch thì bỏ qua (đạn lạc); đã vào nhịp mà sai thì hỏng lượt
      if (n.id !== q.work.seq[s.got]) { if (s.got) q.miss(n); return; }
      n.state = 'lit'; n.n = s.got + 1; q.step(n, c);
      if (s.got === 1) s.until = q.m.time + S.secs * q.ease;
      if (s.got >= q.side.need) { q.done(n); q.nova(n, S.r, S.blow, c.id); }
    },
  },
};

/** Đòn kết liễu của từng ải: bay từ món vừa làm xong tới đúng chỗ boss `b`, boss đứng đâu cũng trúng. Chỉ là hình; máu do `VucDaMode.fell` lo. */
const BLOWS: Record<SideKind, (q: SideQuest, b: P3 & { girth: number }, at: P3) => void> = {
  can: (q, b, at) => { q.fx('nova', at, { r: r2(Math.max(SIDE.can.r, dist(at, b) + 3)) }); q.ram('dump', b, at, 9, 6, { dur: 1.4 }); },
  lat: (q, b, at) => q.ram('dump', b, at, 10, 6, { dur: 1.4 }),
  voi: (q, b) => { for (const n of q.nodes) q.fx('jet', n, { yaw: r2(yawTo(b.x - n.x, b.z - n.z)), len: r2(dist(n, b) + 1.5), w: SIDE.voi.w, dur: 1.6, arc: 0 }); },
  ray: () => {},   // toa tự lao tới, chạm boss mới nổ (`land`)
  hon: (q, b, at) => { for (const n of q.nodes) q.fx('step', n, { tx: r2(b.x), ty: r2(b.y), tz: r2(b.z) }); q.fx('nova', at, { r: r2(dist(at, b) + 3) }); },
  lo: (q, b, at) => q.fx('pour', at, { yaw: r2(yawTo(b.x - at.x, b.z - at.z)), len: r2(dist(at, b) + b.girth), w: SIDE.lo.w, dur: 3 }),
  bay: (q, b) => q.fx('trap', b, { r: r2(b.girth + 2.5) }),
  guong: (q, b) => q.fx('nova', b, { r: 7 }),
  dua: (q, b) => q.fx('nova', b, { r: SIDE.dua.flare }),
  bang: (q, b) => q.fx('ice', b, { r: r2(b.girth + 2.5) }),
  set: () => {},   // tia sét nối thẳng vào boss đã vẽ ngay lúc xong
  trong: (q, b, at) => { q.fx('nova', at, { r: SIDE.trong.r }); q.fx('nova', b, { r: 7 }); },
};

/** Bộ điều khiển việc riêng của sân đang đánh. `m.side` là phần HUD và hình đọc; `work` là phần luật giữ riêng. */
export class SideQuest {
  work = noWork();
  constructor(readonly m: VucDaMode) {}

  get side() { return this.m.side!; }
  get nodes() { return this.m.side!.nodes; }
  set nodes(v: SideNode[]) { this.m.side!.nodes = v; }
  private get play() { return PLAYS[this.side.kind]; }
  /** Đang làm được: trong hiệp quái, hoặc boss đã hoá điên chờ kết liễu; và không phải lúc nghỉ. */
  get open() { const s = this.m.side; return !!s && this.live && !s.cool && !this.m.frozen; }
  /** Trận đang cần việc này: hiệp quái, hoặc lúc kết liễu. */
  get live() { return this.m.phase === 'wave' || this.boss?.fin === 1; }
  /** Boss đang chờ kết liễu hoặc đang lãnh đòn đó; trước lúc ấy việc riêng không dính gì tới boss. */
  get boss() { const b = this.m.phase === 'boss' ? this.m.boss : null; return b?.fin && b.state !== 'dead' ? b : null; }
  /** Trận boss mà boss còn nhiều máu: việc riêng chỉ để dành, thẻ thu còn một dòng. */
  get saved() { return this.m.phase === 'boss' && !!this.m.boss && !this.m.boss.fin; }
  /** Lúc kết liễu bằng gom hồn: bia đang sáng, cả đội phải kéo quái về đó. */
  get rally(): P3 | null { return this.boss && this.side.kind === 'hon' ? this.nodes.find((n) => n.state === 'ready') ?? null : null; }
  /** Người này được làm việc riêng không. Bot thì phải là bot đã nhận việc (`send`), kẻo chạy ngang qua lại chạm nhầm; lúc kết liễu mà không còn người chơi nào đứng thì bot nào cũng được. */
  hand(c: Character) { return c.human || (this.work.crew[c.id] ?? 0) > this.m.time || (!!this.boss && (this.m.isPerson(c) || !this.m.people().length)); }
  /** Bot `c` nhận việc, giữ thêm một giây kể từ bây giờ. */
  send(c: Character) { this.work.crew[c.id] = this.m.time + 1; }

  // ── Vòng đời ──
  /** Vào hiệp hoặc vào trận boss: sân mới thì bày món đồ, sân cũ thì giữ nguyên tiến độ. */
  start() {
    const m = this.m, kind = sideOf(m.stage);
    if (!kind || (kind === 'ray' && !m.cart)) { this.clear(); return; }
    if (m.side?.kind === kind) this.play.wave?.(this);
    else {
      this.work = noWork();
      m.side = { kind, yard: m.stage, nodes: [], got: 0, need: SIDE[kind].need, until: 0, cool: 0, beam: null, done: 0, boost: 0 };
      this.nodes = this.play.build(this); this.play.arm?.(this);
    }
    if (m.phase === 'boss') for (const n of this.nodes) n.state = 'off';
    this.work.botAt = m.time + SIDE.bot.first;
  }
  /** Boss hoá điên: món đồ sáng lên, làm xong một lượt là hạ được nó. */
  finale() { const s = this.m.side; if (!s) return; s.need = SIDE.fin.need[s.kind] ?? SIDE[s.kind].need; this.work.late = 0; this.retry(); this.play.arm?.(this); this.work.botAt = this.m.people().length ? this.m.time + SIDE.bot.lead : 0; this.work.pick = null; }
  /** Đòn kết liễu đã tới nơi (toa húc trúng): boss gục ngay nhịp sau. */
  land() { const k = this.work.kill, b = this.boss; if (!k || !b) return; k.at = this.m.time + 0.12; this.ram('dump', b, this.m.cart ? { ...this.m.cart, y: b.y } : b, 9, 6, { dur: 1.4 }); }
  /** Hiệu ứng đổ ập lên boss `b` từ phía `from`: dải dài `len`, boss nằm giữa dải. */
  ram(e: SideFxKind, b: P3, from: P3, len: number, w: number, more: Record<string, unknown> = {}) { const yaw = yawTo(b.x - from.x, b.z - from.z), f = fwd(yaw); this.fx(e, { x: b.x - f.x * len * 0.5, y: b.y, z: b.z - f.z * len * 0.5 }, { yaw: r2(yaw), len, w, ...more }); }
  /** Rời sân, về trạm trước boss, boss gục: cất hết. */
  clear() { this.m.side = null; this.work = noWork(); }
  tick(dt: number) {
    const m = this.m, s = m.side;
    if (!s) return;
    if ((m.phase !== 'wave' && m.phase !== 'gap' && m.phase !== 'boss') || s.yard !== m.stage) { this.clear(); return; }
    this.tickZones(dt); this.play.always?.(this, dt);
    if (m.phase === 'gap') { if (!s.cool && (s.until || s.beam)) this.play.pause?.(this); return; }
    const k = this.work.kill;
    if (k && m.time >= k.at) { this.work.kill = null; m.fell(m.char(k.by) ?? m.up()[0] ?? null); return; }
    if (!this.live) return;
    if (s.cool && m.time >= s.cool) { this.retry(); this.play.arm?.(this); }
    if (this.open) this.play.tick?.(this, dt);
  }
  /** Về đầu lượt, các món sẵn sàng. */
  retry() { const s = this.side; s.got = 0; s.until = s.cool = 0; s.beam = null; this.work.who = []; for (const n of this.nodes) { n.by = -1; n.hp = 1; n.state = 'ready'; } }
  /** Xong việc: thưởng cả đội rồi nghỉ; lúc kết liễu thì đòn của ải bay tới boss. */
  done(at: P3) {
    const m = this.m, s = this.side, S = SIDE[s.kind], ammo = 'ammo' in S ? S.ammo : SIDE.reward.ammo;
    const b = this.boss, by = this.work.who.find((id) => m.char(id)?.human) ?? this.work.who[0] ?? this.lastBy;
    s.done++; s.got = s.need; s.until = 0; s.beam = null; s.cool = m.time + S.rest; s.boost = m.time + SIDE.reward.keep;
    this.rest();
    for (const c of m.up()) { m.giveAmmo(c, ammo); if (c.health < m.hpMax(c)) m.heal(c, SIDE.reward.heal); }
    for (const id of this.work.who) { const v = m.slots.get(id); if (v) { v.score.objectives++; v.tally.steps++; } }
    this.work.who = []; this.work.botAt = s.cool + SIDE.bot.again;
    this.fx('done', at);
    if (!b) return;
    const wait = s.kind === 'ray' ? SIDE.ray.ram : SIDE.fin.lag;
    this.work.kill = { at: m.time + wait, by }; b.brace(wait + 1); BLOWS[s.kind](this, b, at);
  }
  /** Hệ số sát thương súng của cả đội nhờ vừa xong việc. */
  get power() { const s = this.m.side; return s && this.m.time < s.boost ? SIDE.reward.power : 1; }
  /** Hỏng lượt: nghỉ ngắn rồi làm lại từ đầu. */
  /** Trận boss: lỡ mấy lượt thì hạn nới ra bấy nhiêu nấc. */
  get ease() { const F = SIDE.fin; return this.boss ? (F.slack[this.side.kind] ?? 1) * Math.min(F.most, 1 + F.ease * this.work.late) : 1; }
  miss(at: P3) { const s = this.side; this.work.late++; s.got = 0; s.until = 0; s.beam = null; s.cool = this.m.time + (this.boss ? SIDE.fin.miss : SIDE.fail); this.work.who = []; this.rest(); this.fx('fail', at); }
  /** Mọi món vào lúc nghỉ; đá đã vỡ thì vẫn là vỡ. */
  private rest() { for (const n of this.nodes) { n.by = -1; if (n.look !== 'da') n.state = 'cool'; if (n.look === 'trong') n.n = 0; } }

  // ── Nối với bộ điều khiển trận ──
  /** Quái gục ở đâu đó trong sân. */
  mobGone(o: Mob) { if (this.open) this.play.mob?.(this, o); }
  /** Món bắn được đang chờ, dạng khối trúng đạn. */
  targets(): { id: number; unit: Unit }[] {
    if (!this.open) return [];
    return this.nodes.filter((n) => n.act === 'shoot' && n.state === 'ready').map((n) => { const [r, y0, y1] = SIDE.hit[n.look]!; return { id: n.id, unit: { x: n.x, y: n.y + y0, z: n.z, yaw: 0, reach: y1 - y0 + r, parts: [part('side', -r, 0, -r, r, y1 - y0, r)] } }; });
  }
  /** Tâm chỗ ngắm của một món bắn được; null: không còn bắn được. */
  aim(id: number): (P3 & { r: number }) | null { const n = this.open ? this.nodes.find((v) => v.id === id && v.act === 'shoot' && v.state === 'ready') : null, h = n && SIDE.hit[n.look]; return n && h ? { x: n.x, y: n.y + (h[1] + h[2]) / 2, z: n.z, r: h[0] } : null; }
  /** Một viên trúng món đồ; trả về món đã vỡ hay chưa, null: không tính. Đạn lạc của bot không tính, kẻo hỏng nhịp của người thật. */
  shot(id: number, dmg: number, c: Character): boolean | null {
    const n = this.open ? this.nodes.find((v) => v.id === id && v.act === 'shoot' && v.state === 'ready') : null;
    if (!n || !(this.hand(c) || (!this.boss && this.tempt()?.id === n.id))) return null;
    this.play.shot?.(this, n, dmg, c);
    const gone = n.state !== 'ready';
    if (gone && !c.human && !this.boss && (n.look === 'day' || n.look === 'nhu')) this.work.botAt = Math.max(this.work.botAt, this.m.time + SIDE.bot.gap);   // không làm dồn dập
    return gone;
  }
  /** Món giữ F được trong tầm tay. */
  usable(c: Character, range: number): { id: number; need: number; label: string; d: number }[] {
    if (!this.open || (this.boss && !this.hand(c))) return [];
    const S = SIDE[this.side.kind];
    return this.nodes.filter((n) => n.act === 'use' && n.state === 'ready' && Math.abs(n.y - c.pos.y) < SIDE.level && dist(n, c.pos) <= range).map((n) => ({ id: n.id, need: 'hold' in S ? S.hold : 1, label: SIDE_TEXT[this.side.kind].name, d: dist(n, c.pos) }));
  }
  used(id: number, c: Character) { const n = this.open ? this.nodes.find((v) => v.id === id && v.act === 'use' && v.state === 'ready') : null; if (n) this.play.used?.(this, n, c); }
  /** Hệ số tốc độ của người đang vác sọt (máy khách tính y hệt). */
  pace(id: number) { return this.m.side?.kind === 'can' && this.nodes.some((n) => n.look === 'sot' && n.by === id) ? SIDE.can.slow : 1; }
  /** Món đáng làm lúc này: món giữ F thì bot kỹ thuật lo, món bắn thì bot nào thấy cũng bắn. */
  tempt(): SideNode | null {
    if (!this.open || this.boss || (this.m.time < this.work.botAt && this.side.kind !== 'ray')) return null;   // đá chắn ray làm toa khựng: bắn ngay, khỏi chờ
    const w = this.work, old = w.pick && this.m.time < w.pick.until ? this.nodes.find((v) => v.id === w.pick!.id && v.state === 'ready') : null, n = old ?? this.play.bot?.(this) ?? null;
    if (n?.act === 'use' && !old) w.pick = { id: n.id, until: this.m.time + SIDE.bot.hold };
    return n;
  }
  /**
   * Việc riêng mà bot `c` làm được lúc này: đi tới đâu, giữ F món nào, bắn món nào, hay nhìn vào boss. null: chưa tới lúc.
   * Lúc kết liễu boss thì ải nào cũng có; trong hiệp quái chỉ các việc phải vác, chạm, đứng vào hoặc làm liền một mạch (việc khác đã có `tempt`).
   */
  chore(c: Character): { go?: P3; use?: SideNode; shoot?: SideNode; look?: true } | null {
    if (!this.open || (!this.boss && this.play.bot) || (!this.hand(c) && this.m.time < this.work.botAt)) return null;
    const s = this.side, ready = s.nodes.filter((n) => n.state === 'ready'), near = (l: SideNode[]) => l.reduce<SideNode | null>((a, n) => (!a || dist(n, c.pos) < dist(a, c.pos) ? n : a), null), go = (n: SideNode | null | undefined) => (n ? { go: n } : null), fire = (n: SideNode | null | undefined) => (n ? { shoot: n } : null);
    switch (s.kind) {
      case 'can': return s.nodes.some((n) => n.look === 'sot' && n.by === c.id) ? go(s.nodes[0]) : go(near(s.nodes.filter((n) => n.look === 'sot' && n.by < 0)));
      case 'lat': case 'lo': { const n = near(ready.filter((v) => v.act === 'use')); return n ? { go: n, use: n } : null; }
      case 'hon': { const n = ready[0]; return n ? { go: { x: n.x, y: n.y, z: n.z + 2 } } : null; }
      case 'guong': { const n = s.nodes.find((v) => v.by === c.id) ?? near(ready.filter((v) => v.hp > 0.4)); return n ? { go: n, look: true } : null; }
      case 'dua': return go(s.nodes[s.got]);
      case 'trong': return s.got || ready.length === s.nodes.length ? fire(s.nodes[this.work.seq[s.got]]) : null;
      case 'ray': return fire(ready[0]);
      default: return fire(near(ready));
    }
  }

  // ── Đồ nghề cho từng việc ──
  node(id: number, look: SideLook, act: SideAct, at: readonly [number, number], o: { to?: readonly [number, number]; hp?: number; n?: number } = {}): SideNode {
    const m = this.m, p = toWorld(m.stage, at[0], at[1]);
    return { id, look, act, x: p.x, y: m.floorAt(p.x, p.z), z: p.z, yaw: o.to ? yawTo(o.to[0] - at[0], at[1] - o.to[1]) : 0, state: 'ready', hp: o.hp ?? 1, n: o.n ?? 0, by: -1 };
  }
  drop(n: SideNode) { this.nodes = this.nodes.filter((v) => v !== n); }
  /** Người được làm việc này đang đứng trong tầm một món (`hand`); `real` = false: cả bot. */
  near(at: P3, r: number, real = true) { return this.m.up().filter((c) => (!real || this.hand(c)) && dist(c.pos, at) <= r && Math.abs(c.pos.y - at.y) < SIDE.level).sort((a, b) => dist(a.pos, at) - dist(b.pos, at)); }
  join(c: Character) { if (!this.work.who.includes(c.id)) this.work.who.push(c.id); }
  step(n: SideNode, c: Character) { this.side.got++; this.join(c); this.fx('step', n); }
  /** Trừ độ bền món đồ; true: vỡ. */
  wear(n: SideNode, dmg: number, hp: number) { n.hp = Math.max(0, n.hp - dmg / (hp * (this.boss ? SIDE.fin.tough[this.side.kind] ?? 1 : 1))); return n.hp <= 0; }
  /** Món riêng lẻ hồi lại (dây căng, nhũ băng mọc). */
  regrow() { for (const n of this.nodes) if (n.state === 'cool' && this.m.time >= (this.work.back[n.id] ?? 0)) { n.state = 'ready'; n.hp = 1; } }
  /** Có người đang giữ F ở món của việc riêng. */
  busy() { return [...this.m.slots.values()].some((s) => s.use?.kind === 'side'); }
  /** Quái đã ra sân; con còn trong hang thì không dính. */
  foes() { return this.m.mobs.list.filter((o) => o.lair < 0 && o.hp > 0 && o.state !== 'leave'); }
  count(s: Shape) { return this.foes().filter((o) => inside(s, o.x, o.z, 0, MOBS[o.kind].radius)).length; }
  within(at: { x: number; z: number }, r: number) { return this.foes().filter((o) => dist(o, at) < r + MOBS[o.kind].radius); }
  strip(n: SideNode, len: number, w: number): Extract<Shape, { k: 'strip' }> { return { k: 'strip', x: n.x, z: n.z, yaw: n.yaw, len, w }; }
  /** Gây hại một con: phần máu tối đa, choáng, làm chậm. `by`: người được tính công. */
  blow(o: Mob, b: SideBlow, by: number) {
    if (o.hp <= 0) return;
    const m = this.m, big = isElite(o.kind), t = m.time, who = m.char(by) ?? m.up()[0] ?? m.host.chars[0];
    if (b.stun && !big) { m.mobs.interrupt(o); o.until = t + b.stun; }
    if (b.chill) { o.chill = Math.max(o.chill, t + b.chill[1]); o.chillMul = big ? (1 + b.chill[0]) / 2 : b.chill[0]; }
    if (who) m.direct(who, o, o.max * (big ? b.elite : b.hurt));
  }
  /** Món nằm đất dưới chân boss thì dạt ra mép thân; phía đó vướng thì thử chếch dần sang hai bên. */
  dodge(n: SideNode) {
    const b = this.m.boss, r = b?.hp && b.solid ? b.solid + SIDE.kick : 0, d = b ? dist(n, b) : 0; if (!b || d >= r) return;
    const a = d > 0.01 ? Math.atan2(n.x - b.x, n.z - b.z) : b.yaw;
    for (const t of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6]) { const x = b.x + Math.sin(a + t) * r, z = b.z + Math.cos(a + t) * r, y = this.m.floorAt(x, z); if (Math.abs(y - n.y) < 1 && this.m.fits(x, y, z)) { n.x = r2(x); n.y = y; n.z = r2(z); return; } }
  }
  /** Món mà boss phải tránh lúc đi lại, lao và gục. */
  solids(): { x: number; z: number; r: number; top: number }[] {
    if (!this.m.boss?.hp || !this.m.side) return [];   // boss gục thì món được cất ngay
    const c = this.m.cart, out = c ? [{ x: c.x, z: c.z, r: 1.1, top: 1.6 }] : [];
    for (const n of this.nodes) {
      const s = SIDE.solid[n.look], g = SIDE.gate; if (s && !(n.look === 'da' && n.state === 'off')) out.push({ x: n.x, z: n.z, r: s[0], top: n.y + s[1] });
      if (n.look === 'moc' && n.y > this.m.floorAt(n.x, n.z) - g.sink / 2) for (const x of g.at) out.push({ x: n.x + Math.cos(n.yaw) * x, z: n.z - Math.sin(n.yaw) * x, r: g.r, top: n.y + g.top });
    }
    return out;
  }
  nova(at: P3, r: number, b: SideBlow, by = this.lastBy) { if (!this.boss) this.fx('nova', at, { r }); for (const o of this.within(at, r)) this.blow(o, b, by); }
  /** Người được tính công của đòn lan: ai cũng được, miễn còn đứng. */
  private get lastBy() { return this.m.up().find((c) => c.human)?.id ?? this.m.up()[0]?.id ?? -1; }
  zone(k: Zone['k'], n: SideNode, len: number, w: number, lag: number, dur: number, by: number) { const t = this.m.time; this.work.zones.push({ k, s: this.strip(n, len, w), yaw: n.yaw, from: t + lag, until: t + lag + dur, next: t + lag, hits: [], by }); }
  private tickZones(dt: number) {
    const t = this.m.time, w = this.work, burnt = new Set<number>();   // hai đoạn rãnh xỉ giao nhau ở góc: mỗi nhịp một con chỉ bỏng một lần
    w.zones = w.zones.filter((z) => t < z.until);
    for (const z of w.zones) {
      if (t < z.from) continue;
      const S = SIDE[z.k], tick = 'every' in S && t >= z.next;
      if (z.k === 'voi') { const k = (t - z.from) / (z.until - z.from); z.s.yaw = z.yaw + SIDE.voi.arc * (k - 0.5) * (z.yaw > 0 ? 1 : -1); }
      for (const o of this.foes()) {
        if (!inside(z.s, o.x, o.z, 0, MOBS[o.kind].radius)) continue;
        if (z.k === 'voi' && !isElite(o.kind)) { const f = fwd(z.s.yaw), d = SIDE.voi.push * dt; this.m.mobs.nudge(o, f.x * d, f.z * d); }
        if (tick ? !burnt.has(o.id) : !('every' in S) && !z.hits.includes(o.id)) { if (tick) burnt.add(o.id); else z.hits.push(o.id); this.blow(o, S.blow, z.by); }
      }
      if (tick) z.next = t + SIDE.lo.every;
    }
  }
  // Toa trên ray
  /** Mốc mét hiệp này phải đẩy tới; 0: hiệp này không phải đẩy. */
  get haul() { const k = this.m.task; return k?.kind === 'cart' && k.got < k.need ? k.need : 0; }
  /** Mét của viên đá gần nhất còn chắn phía trước toa. */
  stone() { return Math.min(Infinity, ...this.nodes.map((n, i) => (n.look === 'da' && n.state === 'ready' ? this.work.track[i] : Infinity))); }
  /** Đặt toa ở mét thứ `went`; việc đẩy của hiệp chép theo. */
  roll(went: number) { const m = this.m, c = m.cart!, k = m.task, haul = this.haul; Object.assign(c, m.cartSpot(went)); c.went = went; c.moving = true; if (k && (k.kind === 'cart' || k.kind === 'guard')) { k.x = c.x; k.z = c.z; } if (k && haul) k.got = went; }

  fx(e: SideFxKind, at: P3, more: Record<string, unknown> = {}) { this.m.fx({ k: 'side', e, s: this.side.kind, x: r2(at.x), y: r2(at.y), z: r2(at.z), ...more }); }

  // ── Lưu lượt, mạng ──
  dump() { return this.m.side && { side: this.m.side, work: this.work }; }
  /** `id`: đổi mã người của lượt cũ sang phòng này. Lượt lưu trước khi có việc riêng thì hiệp sau mới bày. */
  load(d: ReturnType<SideQuest['dump']> | undefined, id: (v: number) => number) {
    this.clear();
    if (!d) return;
    this.m.side = { ...d.side, boost: d.side.boost ?? 0, nodes: d.side.nodes.map((n) => ({ ...n, by: n.by < 0 ? -1 : id(n.by) })) };
    const w = d.work, by = <T extends { by: number }>(v: T): T => ({ ...v, by: id(v.by) });
    this.work = { ...noWork(), ...w, crew: {}, who: w.who.map(id), zones: w.zones.map(by), fall: w.fall.map(by), dash: w.dash && { ...by(w.dash), ram: !!w.dash.ram }, kill: w.kill ? by(w.kill) : null };
  }
  /** Gói gọn cho máy khách: giờ gửi dạng "còn bao lâu"; 0: không có việc. */
  net() {
    const s = this.m.side, L = (v: number) => (v > this.m.time ? r2(v - this.m.time) : 0);
    return s ? [SIDE_KINDS.indexOf(s.kind), s.yard, s.got, s.need, L(s.until), L(s.cool), s.done, s.beam ? s.beam.map(r2) : 0, s.nodes.map((n) => [n.id, SIDE_LOOKS.indexOf(n.look), SIDE_ACTS.indexOf(n.act), r2(n.x), r2(n.y), r2(n.z), r2(n.yaw), SIDE_STATES.indexOf(n.state), r2(n.hp), n.n, n.by]), L(s.boost)] : 0;
  }
  applyNet(a: any) {
    const t = this.m.time;
    this.m.side = Array.isArray(a) && SIDE_KINDS[a[0]] ? { kind: SIDE_KINDS[a[0]], yard: a[1], got: a[2], need: a[3], until: a[4] ? t + a[4] : 0, cool: a[5] ? t + a[5] : 0, done: a[6], beam: a[7] || null, boost: a[9] ? t + a[9] : 0, nodes: a[8].map((n: number[]) => ({ id: n[0], look: SIDE_LOOKS[n[1]], act: SIDE_ACTS[n[2]], x: n[3], y: n[4], z: n[5], yaw: n[6], state: SIDE_STATES[n[7]], hp: n[8], n: n[9], by: n[10] })) } : null;
  }
}
