// Phần chạy của vuc-da-side-sim.mjs: <mức> <seed,seed,…> <cách,cách> <boss,boss | tat-ca>, mỗi trận in một dòng JSON.
// Chỉ đo năm hiệp của ải (việc riêng không có trong trận boss). Đội như chơi thật: đúng thứ tự ải, mỗi người đã nhận đủ ấn của các ải trước.
import { Bench } from '../tests/vucDa/host.ts';
import { SIDE } from '../src/game/vucDa/config.ts';
import { inTriangle } from '../src/game/vucDa/side.ts';
import { dist } from '../src/game/vucDa/strikes.ts';
import { CAVES } from '../src/world/kheVong/layout.ts';
const [tier, seeds, arms, only] = process.argv.slice(2);
// Thử số khác mà không sửa file: SIDE='can.blow.hurt=0.4,lat.rest=30'
for (const [k, v] of (process.env.SIDE ?? '').split(',').filter(Boolean).map((q) => q.split('='))) { const p = k.split('.'), last = p.pop(), at = p.reduce((o, i) => o[i], SIDE); if (!(last in at)) throw Error(`SIDE không có ${k}`); at[last] = +v; }

/** Người chơi giả: nghĩ và bắn bằng đúng đường của bot (nên hai cách đo chỉ khác nhau ở việc riêng), nhưng mang cờ người thật và `work` thì làm việc riêng ngay khi hết nghỉ. */
class Player {
  aimed = { id: -1, at: 0 };
  constructor(b, work) {
    this.m = b.mode; this.bots = b.mode.bots; this.c = b.chars[4]; this.work = work; this.c.human = true;
    const up = this.bots.update.bind(this.bots);
    this.bots.update = (dt) => { up(dt); this.drive(dt); };
  }
  drive(dt) {
    const { m, c, bots } = this, t = m.time, s = m.slot(c);
    if (m.frozen || !c.alive) return;
    const b = bots.mind(c);
    if (s.state === 'down') { m.use(c, false, dt); bots.crawl(b, dt); return; }
    if (s.state !== 'up') return;
    if (t >= b.next) {
      b.next = t + 0.12 + m.rand() * 0.08;
      c.human = false;   // lúc nghĩ thì đóng vai bot để cùng điều phối viên chia việc cứu người, máy, tiếp đạn
      try { bots.think(b); } finally { c.human = true; }
      if (this.work) this.plan(b);
    }
    bots.act(b, dt);
  }
  plan(b) {
    const { m, c, bots } = this, q = m.quest, s = m.side;
    if (!q.open || b.use?.kind === 'revive' || b.use?.kind === 'ammo' || c.health < 35) return;
    const foes = q.foes(), near = Math.min(99, ...foes.map((o) => dist(o, c.pos))), move = s.kind === 'dua' || s.kind === 'can';
    if (near < 2.2 && !move) return;   // quái áp sát thì lo thân trước
    const a = this.want(s, q, foes);
    if (!a) return;
    // Việc của hiệp nhường cho đồng đội
    for (const [k, l] of bots.leases) if (l.by === c.id && !k.startsWith('revive')) { bots.leases.delete(k); b.avoid.set(k, m.time + 1.5); }
    if (b.use && !a.shoot) b.use = null;
    if (a.go) { b.goal = { x: a.go.x, y: m.floorAt(a.go.x, a.go.z), z: a.go.z }; b.use = a.use ? { kind: 'side', id: a.go.id } : null; b.task = 'Việc riêng'; }
    if (a.foe) { b.target = { kind: 'mob', id: a.foe.id, part: 'body', t: 0 }; }
    if (a.shoot) {
      const n = a.shoot, p = q.aim(n.id);
      if (!p) return;
      if (this.aimed.id !== n.id) this.aimed = { id: n.id, at: m.time + 0.3 };
      if (bots.sees(c, p) && dist(p, c.pos) < 26) { b.target = { kind: 'side', id: n.id, part: 'side', t: 0 }; b.targetAt = this.aimed.at; if (!a.keep) { b.use = null; b.goal = null; } }
      else if (!a.keep) { b.use = null; b.goal = { x: n.x, y: m.floorAt(n.x, n.z), z: n.z }; }
    } else this.aimed.id = -1;
  }
  /** Muốn làm gì với việc riêng lúc này. Món bẫy, vòi, sét thì chờ có quái trong vùng như người biết chơi. */
  want(s, q, foes) {
    const { m, c } = this, enough = Math.max(1, Math.min(2, foes.length)), ready = s.nodes.filter((n) => n.state === 'ready'), close = (l) => [...l].sort((x, y) => dist(x, c.pos) - dist(y, c.pos))[0], most = (l, f) => { const r = l.map((n) => ({ n, v: f(n) })).sort((x, y) => y.v - x.v)[0]; return r && r.v >= enough ? r.n : null; };
    switch (s.kind) {
      case 'can': { if (s.nodes.some((n) => n.look === 'sot' && n.by === c.id)) return { go: s.nodes[0] }; const n = close(s.nodes.filter((v) => v.look === 'sot' && v.by < 0)); return n ? { go: n } : null; }
      case 'lat': { if (!foes.length) return null; const S = SIDE.lat, n = ready.filter((v) => v.act === 'use').map((v) => ({ v, k: q.count(q.strip(s.nodes[v.id + 2], S.len, S.w * 1.5)) })).sort((x, y) => y.k - x.k || dist(x.v, c.pos) - dist(y.v, c.pos))[0]; return n ? { go: n.v, use: n.k >= enough } : null; }
      case 'voi': { const n = most(ready, (v) => q.count({ k: 'fan', x: v.x, z: v.z, yaw: v.yaw, r: SIDE.voi.len, arc: SIDE.voi.arc })); return n ? { shoot: n } : null; }
      case 'ray': return ready.length ? { shoot: ready[0], keep: true } : null;
      case 'hon': { const n = ready[0]; if (!n) return null; const foe = close(foes.filter((o) => dist(o, n) < SIDE.hon.gather)); return { go: { ...n, z: n.z + 2 }, foe }; }
      case 'lo': { const all = m.mobs.list, mid = (s.nodes[0].x + s.nodes[1].x) / 2, load = (n) => all.filter((o) => (o.x > mid) === (n.x > mid)).length - dist(n, c.pos) / 3, w = [...ready].sort((x, y) => load(y) - load(x))[0]; return w ? { go: w, use: true } : null; }   // phía nào đông quái thì kéo bễ phía đó
      case 'bay': case 'bang': { const r = SIDE[s.kind].r, soon = (v) => m.mobs.list.filter((o) => o.lair >= 0 && dist(CAVES[o.lair].mouth, v) < r + 1.5).length, n = most(ready, (v) => q.within(v, r).length + soon(v)); return n ? { shoot: n } : null; }   // thấy quái chạy trong hang thì bắn đón
      case 'guong': { const on = s.nodes.find((n) => n.by === c.id) ?? close(ready.filter((n) => n.hp > 0.4)); return on && foes.length ? { go: on } : null; }
      case 'dua': return { go: s.nodes[s.got] };
      case 'set': return ready.length && (s.got || foes.filter((o) => inTriangle(s.nodes, o.x, o.z, SIDE.set.pad)).length >= enough) ? { shoot: close(ready) } : null;
      case 'trong': return s.got || ready.length === s.nodes.length ? { shoot: s.nodes[q.work.seq[s.got]] } : null;
    }
    return null;
  }
}

function play(seed, floor, arm) {
  const b = new Bench(tier, seed, { dt: 1 / 30, humans: 0 }), m = b.mode, kind = m.run.order[floor - 1];
  if (arm === 'tat') m.quest.start = () => {};
  new Player(b, arm === 'nguoi');
  for (let f = 1; f < floor; f++) { m.floor = f; m.run.seals = f; m.reward(); m.takeGifts(); }   // nhận ấn của từng ải trước bằng đúng luật của trận (không trùng nhau trong một lượt chọn, súng rèn thay súng chính)
  m.jump(floor, kind);
  let done = 0, steps = 0, fail = 0, side = 0, lost = 0; const f = m.onFx, blow = m.quest.blow.bind(m.quest), hp = b.chars.map((c) => c.health), t0 = performance.now(), from = b.time;
  m.onFx = (e) => { f(e); if (e.k === 'side') { if (e.e === 'done') done++; else if (e.e === 'step') steps++; else if (e.e === 'fail') fail++; } };
  m.quest.blow = (o, w, by) => { const h = o.hp; blow(o, w, by); side += (h - Math.max(0, o.hp)) / o.max; };
  b.run(900, () => { b.chars.forEach((c, i) => { if (c.health < hp[i]) lost += hp[i] - c.health; hp[i] = c.health; }); return m.phase === 'station' || m.phase === 'boss' || m.phase === 'defeat' || m.phase === 'over'; });
  const s = m.stats, sum = (o) => Object.values(o).reduce((a, v) => a + v, 0);
  console.log(JSON.stringify({ seed, floor, kind, yard: m.stage, arm, end: m.phase, wave: m.wave + 1, t: +(b.time - from).toFixed(1), downs: sum(s.downs), hits: sum(s.hits), lost: Math.round(lost), done, steps, fail, side: +side.toFixed(2), stuck: s.botStuck, ms: Math.round(performance.now() - t0) }));
}

const all = new Bench(tier, 1).mode.run.order, floors = only === 'tat-ca' ? all.map((_, i) => i + 1) : only.split(',').map((k) => all.indexOf(k) + 1);
for (const seed of seeds.split(',').map(Number)) for (const floor of floors) for (const arm of arms.split(',')) play(seed * 100 + floor, floor, arm);
