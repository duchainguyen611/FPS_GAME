// Cho 10 bot đấu 5v5 ở chế độ Đặt lõi bằng logic game thật (không vẽ hình) rồi tự chấm: có phối hợp không, có đứng im không, có lia cam linh tinh không, từng bot làm được gì.
// Chạy: node scripts/bot-10.mjs [số vòng mỗi ca=24] [--map=hue,ha_noi,sai_gon,da_nang] [--seed=1,2] [--giay=60] [--cu[=bản git]] [--dau[=bản git]] [--ca]
//   không thêm gì: cả hai đội dùng não bot đang có.
//   --cu:  cả hai đội dùng não của bản git (mặc định HEAD), để so các cột trước / sau.
//   --dau: một đội não đang có, một đội não của bản git, cùng một trận. Đây là cách biết sửa não có giúp THẮNG không: hai đội cùng não thì luôn quanh 50 %.
//   --thu=CALM_LOOK.settle=1,ANGLES.maxOffDeg=90: thử số khác trong src/ai/config.ts mà không sửa tệp (chỉ não đang có, không đụng não --dau).
//   --ca:  in vài ca xấu để lần ra chỗ sai.
// Lia qua lại: lúc không bắn, không ném, quay từ 35° trở lên một phía rồi trong 1,5 giây lại quay từ 35° trở lên về phía kia.
// Chỉ tin khi sai số ± nhỏ hơn mức chênh: 16 trận thì tỉ lệ thắng còn lệch khoảng ±6 điểm, tỉ lệ hạ gọn hơn. Kiểm thước đo: --cu=X --dau=X phải ra 50 %.
import { botPages } from './lib/bot-page.mjs';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, has = (k) => process.argv.includes(`--${k}`);
const rounds = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 24), seeds = arg('seed', '1,2').split(',').map(Number), LIMIT = Number(arg('giay', 60));
const maps = arg('map', 'hue,ha_noi,sai_gon,da_nang').split(','), both = arg('cu', has('cu') && 'HEAD'), rival = arg('dau', has('dau') && 'HEAD'), tune = arg('thu', '');
const t0 = Date.now(), done = [], { open, close } = await botPages({ both, rival });

/** Chạy trong trang: một trận, trả số đếm theo đội và theo từng bot. */
async function play({ rounds, seed, budget, fresh }) {
  let a = seed * 7919 + 13;
  Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = window.__game, DT = 1 / 60, DEG = Math.PI / 180, flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  document.body.style.display = 'none';
  g.presentRoundStart = () => {};
  for (const k of Object.keys(localStorage)) if (k !== 'diem-nong-settings') localStorage.removeItem(k);   // bắt đầu từ kinh nghiệm trống
  g.deathMaps.clear();
  const Old = window.__OldBrain, make = (window.__make ??= g.makeBrains.bind(g)), newTeam = fresh;
  g.makeBrains = () => { const b = make(); if (Old) { const t = newTeam === 'blue' ? 'orange' : 'blue', n = b[t]; b[t] = new Old(t, g.map, g.decisions, n.opponents, n.deaths, g.nav); } return b; };
  g.settings.side = seed % 2 ? 'attack' : 'defend';
  g.startMatch(); g.running = false; g.humans = [];
  const me = g.player; me.human = me.isPlayer = false;
  g.bots.push(g.brains[me.team].createBot(me, g.bots[0].difficulty));
  const kind = (t) => (Old && t !== newTeam ? 'cũ' : 'mới'), zero = () => ({ rounds: 0, wins: 0, plants: 0, defuses: 0, time: 0, still: 0, stillMax: 0, sec: 0, look: 0, turn: 0, swing: 0, big: 0, near: 0, untraded: 0, alone: 0, deaths: 0, lost: 0, stack: 0, slow: 0 });
  const S = {}, B = {}, cases = [], st = (t) => (S[`${kind(t)}/${g.chars.find((c) => c.team === t).side}`] ??= zero()), one = (c) => (B[c.name] ??= { hạ: 0, chết: 0, mua: 0, ném: 0, đặt: 0, gỡ: 0, lia: 0, 'đứng im': 0, sec: 0 });
  const note = (k, txt) => { if (cases.filter((c) => c.k === k).length < 40) cases.push({ k, txt: `${g.map.id} vòng ${g.match.round} giây ${g.match.roundElapsed.toFixed(0)}: ${txt}` }); };
  const wrapFn = (k, f) => { const was = (window[`__${k}`] ??= g[k].bind(g)); g[k] = (...x) => f(was, ...x); };
  const swings = {};
  let trades = [], looks = [], hot = new Set(), mark = new Map(), cam = new Map(), doing = new Map(), round = -1, bomb = '';
  wrapFn('kill', (was, att, vic, ...r) => {
    one(vic).chết++;
    if (att && att.team !== vic.team) {
      one(att).hạ++; st(vic.team).lost++;
      const s = st(vic.team), mates = g.chars.filter((c) => c !== vic && c.alive && c.team === vic.team);
      if (mates.length) { s.deaths++; if (mates.some((c) => flat(c.pos, vic.pos) < 22)) { s.near++; trades.push({ s, killer: att, until: g.time + 6, txt: () => `${vic.name} bị ${att.name} hạ, đồng đội gần: ${mates.filter((c) => flat(c.pos, vic.pos) < 22).map((c) => { const b = g.bots.find((x) => x.c === c); return `${c.name} ${b.state}/${b.brain.assignments.get(c.id)?.kind} ${flat(c.pos, vic.pos).toFixed(0)}m`; }).join(', ')}` }); } else s.alone++; }
    }
    return was(att, vic, ...r);
  });
  wrapFn('throwFor', (was, c, ...r) => { one(c).ném++; return was(c, ...r); });
  wrapFn('buy', (was, c, ...r) => { const ok = was(c, ...r); if (ok) one(c).mua++; return ok; });
  /** Bot đang nhìn theo cái gì: đúng thứ tự trong Bot.updateAim. */
  const source = (b) => (g.time < b.dodgeUntil ? 'né chớp' : b.state === 'search' ? 'đi tìm' : b.attention && g.time < b.attentionUntil ? 'chú ý' : b.angleAim && b.state === 'move' ? 'soi góc' : b.state === 'hold' ? 'canh' : 'đường đi');
  const camera = (b) => {
    const c = b.c, t = g.time, k = cam.get(c.id), d = k ? wrap(c.yaw - k.yaw) : 0;
    if (!k || b.state === 'engage' || b.state === 'throw' || b.state === 'plant' || b.state === 'defuse' || t < (b.sprayUntil ?? 0)) { cam.set(c.id, { yaw: c.yaw, seg: 0, from: t, at: t, src: '', last: null }); return; }
    const s = st(c.team); s.look += DT; s.turn += Math.abs(d); k.yaw = c.yaw;
    const end = () => {
      if (Math.abs(k.seg) >= 35 * DEG) {
        s.big++;
        if (k.last && Math.sign(k.last.seg) !== Math.sign(k.seg) && k.from - k.last.at < 1.5) { s.swing++; one(c).lia++; const q = `${k.last.src} → ${k.src}`; swings[q] = (swings[q] ?? 0) + 1; }
        k.last = { seg: k.seg, at: k.at, src: k.src };
      }
      k.seg = 0;
    };
    if (Math.abs(d) > 0.25 * DEG) { if (k.seg && Math.sign(d) !== Math.sign(k.seg)) end(); if (!k.seg) { k.from = t; k.src = source(b); } k.seg += d; k.at = t; } else if (k.seg && t - k.at > 0.2) end();
  };
  const measure = (dt) => {
    const t = g.time, planted = g.bomb.state === 'planted';
    for (const b of g.bots) {
      const c = b.c; if (!c.alive) continue;
      const s = st(c.team), k = mark.get(c.id), x = b.brain.assignments.get(c.id);
      s.sec += dt; one(c).sec += dt;
      const why = c.action || b.state === 'engage' || b.state === 'throw' || b.state === 'hold' || c.blindUntil > t || b.holdingAfterDeath(t);
      if (!k || flat(k, c.pos) > 1 || why) mark.set(c.id, { x: c.pos.x, z: c.pos.z, t });
      else if (t - k.t > 6) { s.still += dt; one(c)['đứng im'] += dt; s.stillMax = Math.max(s.stillMax, t - k.t); if (!k.said) { k.said = true; note('đứng im vô cớ', `${c.name} ${b.state}/${x?.kind}/${x?.site} (${c.pos.x.toFixed(1)},${c.pos.y.toFixed(1)},${c.pos.z.toFixed(1)}) đích ${x ? `${x.goal.x.toFixed(1)},${x.goal.y?.toFixed(1)},${x.goal.z.toFixed(1)}` : "-"} còn ${b.path.length - b.pathIdx} chặng, tới ${JSON.stringify(b.path[b.pathIdx] ?? null, (k, v) => (typeof v === "number" ? +v.toFixed(1) : v))}`); } }
    }
    if (!planted) for (const team of ['blue', 'orange']) {
      const mates = g.bots.filter((b) => b.c.team === team && b.c.alive);
      if (mates[0]?.c.side !== 'defend') continue;
      for (const [k, at] of Object.entries(g.map.siteCenters)) {
        const seen = [...g.spotted[team]].filter(([id, v]) => t - v < 2 && g.chars.some((e) => e.id === id && e.alive && flat(e.pos, at) < 30)).length;
        if (seen >= 2 && !hot.has(k) && mates.length >= 3) { hot.add(k); looks.push({ k, at, team, t: t + 10 }); }
      }
    }
    looks = looks.filter((l) => {
      if (t < l.t) return true;
      const left = g.bots.filter((b) => b.c.team === l.team && b.c.alive);
      if (left.length >= 2 && !g.match.bombPlanted) { const s = st(l.team); s.stack++; if (left.filter((b) => flat(b.c.pos, l.at) < 40 || b.brain.assignments.get(b.c.id)?.site === l.k).length * 2 < left.length) { s.slow++; note('không kéo về', `khu ${l.k}: ${left.map((b) => `${b.c.name} ${b.state}/${b.brain.assignments.get(b.c.id)?.site} cách ${flat(b.c.pos, l.at).toFixed(0)}m`).join(', ')}`); } }
      return false;
    });
    trades = trades.filter((x) => { if (!x.killer.alive) return false; if (t < x.until) return true; x.s.untraded++; note('không trả mạng', x.txt()); return false; });
  };
  const start = performance.now();
  let n = 0;
  for (let i = 0; n < rounds && g.match.phase !== 'over' && performance.now() - start < budget; i++) {
    if (g.match.round !== round) { round = g.match.round; trades = []; looks = []; hot = new Set(); mark = new Map(); cam = new Map(); }
    for (const b of g.bots) doing.set(b.c.id, b.c.action?.kind);
    const was = g.match.history.length;
    g.running = true; g.tick(DT); g.running = false;
    // Lõi vừa đặt, hoặc vòng vừa xong vì gỡ được: người đang làm việc đó ở nhịp trước là người làm xong
    const ended = g.match.history.length > was ? g.match.history.at(-1) : null, work = ended?.reason === 'defuse' ? 'defuse' : g.bomb.state === 'planted' && bomb !== 'planted' ? 'plant' : null;
    const hand = work && g.chars.find((x) => doing.get(x.id) === work);
    if (hand) one(hand)[work === 'plant' ? 'đặt' : 'gỡ']++;
    bomb = g.bomb.state;
    const live = g.match.phase === 'live' && round > 1;   // vòng đầu bot thứ 10 vào đội sau khi chia việc xong
    if (live) { for (const b of g.bots) if (b.c.alive) camera(b); if (i % 12 === 0) measure(0.2); }
    if (g.match.history.length > was && round > 1) {
      const h = g.match.history.at(-1); n++;
      for (const t of ['blue', 'orange']) { const s = st(t); s.rounds++; if (h.winner === t) s.wins++; if (h.bombPlanted) s.plants++; if (h.reason === 'defuse') s.defuses++; if (h.reason === 'time') s.time++; }
    }
    if (i % 1800 === 0) await new Promise((f) => setTimeout(f));
  }
  return { S, B, swings, cases };
}

async function run(map) {
  const list = seeds.flatMap((seed) => (rival ? ['blue', 'orange'] : ['blue']).map((fresh) => ({ seed, fresh })));
  let tab, load = 0;
  for (const [i, { seed, fresh }] of list.entries()) for (let again = 0; again < 2; again++) try {
    if (Date.now() - t0 > LIMIT * 1000) break;
    if (!tab || i % 4 === 0) { const at = Date.now(); await tab?.ctx.close(); tab = await open(map); load = Date.now() - at; if (tune) await tab.page.evaluate(async (l) => { const c = await import('/src/ai/config.ts'); for (const q of l.split(',')) { const [k, v] = q.split('='), at = k.split('.'), f = at.pop(), o = at.reduce((x, y) => x[y], c); if (!(f in o)) throw new Error(`không có ${k}`); o[f] = JSON.parse(v); } }, tune); }   // chơi dồn quá nhiều trận một trang thì hết bộ nhớ
    done.push({ map, ...(await tab.page.evaluate(play, { rounds, seed, fresh, budget: Math.max(3000, (t0 + LIMIT * 1000 - Date.now() - load * (Math.ceil(list.length / 4) - 1 - Math.floor(i / 4))) / (list.length - i)) })) });
    break;
  } catch (e) { await tab?.ctx.close().catch(() => {}); tab = null; console.log(again ? 'HỎNG' : 'chơi lại', map, seed, e.message.split('\n')[0]); }
  await tab?.ctx.close();
}
await Promise.all(maps.map(run));
await close();
if (!done.length) process.exit(1);

const add = (l) => l.reduce((o, r) => { for (const [k, v] of Object.entries(r)) o[k] = k === 'stillMax' ? Math.max(o[k] ?? 0, v) : (o[k] ?? 0) + v; return o; }, {}), pct = (x, y) => (y ? `${Math.round((100 * x) / y)}% (${x}/${y})` : '-');
const pick = (f, l = done) => add(l.flatMap((d) => Object.entries(d.S).filter(([k]) => f(k)).map(([, v]) => v)));
const row = (s) => ({ vòng: s.rounds, thắng: pct(s.wins, s.rounds), 'đặt được lõi': pct(s.plants, s.rounds), 'gỡ được': pct(s.defuses, s.plants), 'hết giờ': s.time, 'đứng im': `${(s.still / s.rounds).toFixed(1)}s/vòng, max ${s.stillMax.toFixed(0)}s`, 'lia qua lại': `${((60 * s.swing) / s.look).toFixed(1)}/phút`, 'quay lớn': `${((60 * s.big) / s.look).toFixed(1)}/phút`, 'tốc độ quay': `${((s.turn / s.look) * 180 / Math.PI).toFixed(0)}°/s`, 'không trả mạng': pct(s.untraded, s.near), 'chết lẻ': pct(s.alone, s.deaths), 'không kéo về': pct(s.slow, s.stack) });
const print = (name, s) => console.log(`${name.padEnd(12)} ${Object.entries(row(s)).map(([k, v]) => `${k}: ${v}`).join(' | ')}`);
console.log(`${done.length} trận, ${((Date.now() - t0) / 1000).toFixed(0)} giây`);
for (const b of rival ? ['mới', 'cũ'] : ['mới']) for (const side of ['attack', 'defend']) { const s = pick((k) => k === `${b}/${side}`); if (s.rounds) print(`${rival ? `não ${b} ` : ''}${side === 'attack' ? 'công' : 'thủ'}`, s); }
if (rival) {
  // Sai số tính theo TRẬN, không theo vòng: các vòng trong một trận dính nhau (tiền, tỉ số), tính theo vòng thì tưởng chắc mà không chắc
  const share = (f) => { const x = done.map(f).filter((v) => Number.isFinite(v)), m = x.reduce((a, b) => a + b, 0) / x.length, sd = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1)); return [m, (1.96 * sd) / Math.sqrt(x.length)]; };
  const of = (d, b, k) => Object.entries(d.S).filter(([q]) => q.startsWith(b)).reduce((a, [, v]) => a + v[k], 0);
  const [p, e] = share((d) => of(d, 'mới', 'wins') / of(d, 'mới', 'rounds')), [q, f] = share((d) => of(d, 'cũ', 'lost') / (of(d, 'cũ', 'lost') + of(d, 'mới', 'lost')));
  console.log(`NÃO MỚI THẮNG ${(100 * p).toFixed(1)}% ± ${(100 * e).toFixed(1)} vòng, HẠ ${(100 * q).toFixed(1)}% ± ${(100 * f).toFixed(1)} số mạng (${done.length} trận, ${done.reduce((a, d) => a + of(d, 'mới', 'rounds'), 0)} vòng) → ${p - e > 0.5 ? 'hơn não cũ' : p + e < 0.5 ? 'KÉM não cũ' : 'chưa phân biệt được'}`);
}
for (const m of maps) { const l = done.filter((d) => d.map === m); if (l.length) print(m, pick((k) => !rival || k.startsWith('mới'), l)); }
const swings = Object.entries(add(done.map((d) => d.swings))).sort((x, y) => y[1] - x[1]).slice(0, 8);
console.log('lia qua lại do:', swings.map(([k, v]) => `${k} ×${v}`).join(', '));
if (!rival) { const by = {}; for (const d of done) for (const [k, v] of Object.entries(d.B)) by[k] = add([by[k] ?? {}, v]); for (const [k, v] of Object.entries(by)) console.log(`  ${k.padEnd(8)} ${Object.entries(v).filter(([x]) => x !== 'sec').map(([x, y]) => `${x} ${Math.round(y)}`).join(' | ')}`); }
if (has('ca')) { const all = done.flatMap((d) => d.cases); for (const k of new Set(all.map((c) => c.k))) { const l = all.filter((c) => c.k === k); console.log(`\n# ${k}: ${l.length}`); for (let i = 0; i < Math.min(8, l.length); i++) console.log('  ' + l[Math.floor((i * l.length) / Math.min(8, l.length))].txt); } }
