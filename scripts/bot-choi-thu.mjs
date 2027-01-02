// Đóng vai người chơi, chơi cùng bot ở chế độ Đặt lõi bằng logic game thật (không vẽ hình) rồi chấm đồng đội bot.
// Người chơi máy bắn, đi, mua súng như một bot nhưng KHÔNG nghe lệnh đội, và với bot nó là người thật (human = true).
// Kiểu người chơi (mỗi kiểu là một ca người thật hay gặp):
//   doi-y     Công: nhặt lõi trước bot, chần chừ ở bãi 16 giây rồi tự đánh khu KHÁC khu đội định đánh
//   cham-chan Công: nhặt lõi rồi đứng ở bãi tới giây 45 mới đi
//   dung-yen  Công: không làm gì cả, đứng ở bãi
//   mot-minh  Công: không cầm lõi, tự đi khu khác
//   toan-bot  Công: người chơi cũng là bot nghe lệnh đội (5 đấu 5 toàn bot), để xem sửa não có làm lệch công / thủ không
//   giu-khu   Thủ: giữ một khu tới hết vòng
//   thu-yen   Thủ: đứng ở bãi
// Chạy: node scripts/bot-choi-thu.mjs [số vòng mỗi ca=11] [--map=hue,ha_noi,sai_gon,da_nang] [--nguoi=doi-y,giu-khu] [--seed=1,2,3] [--giay=60] [--ca] [--cu]
//   --cu: chạy não bot của bản đã commit để so trước / sau.
//   --giay: trần thời gian cả lượt chạy; hết giờ thì báo trên số vòng đã chơi được.
//   --ca: in thêm từng ca xấu nhất (ai, ở đâu, đang làm việc gì). Mỗi bản đồ một trang, chạy song song.
// Cột nào cũng là "càng thấp càng khôn", trừ Thắng và đặt được lõi. Số là bot chơi với bot, dùng để so trước / sau khi sửa não bot, không phải cân bằng với người thật.
import { botPages } from './lib/bot-page.mjs';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const rounds = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 11), seeds = arg('seed', '1').split(',').map(Number), LIMIT = Number(arg('giay', 60));
const maps = arg('map', 'hue,ha_noi,sai_gon,da_nang').split(','), people = arg('nguoi', 'doi-y,cham-chan,dung-yen,mot-minh,giu-khu,thu-yen').split(',');
const DEFEND = ['giu-khu', 'thu-yen'];

// --cu: não bot của bản đã commit, mọi thứ khác giữ nguyên
const { open, close } = await botPages({ both: process.argv.includes('--cu') && 'HEAD' });

/** Chạy trong trang: chơi `rounds` vòng với một kiểu người chơi, trả các số đếm. */
async function play({ who, rounds, seed, side, budget }) {
  let a = seed * 7919 + 13;
  Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = window.__game, DT = 1 / 60, flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  document.body.style.display = 'none';
  g.presentRoundStart = () => {};
  g.humanControl = () => {};   // tay chân người chơi do script lái
  const s = { rounds: 0, wins: 0, still: 0, stillMax: 0, wait: 0, botSec: 0, core: 0, coreN: 0, deaths: 0, alone: 0, near: 0, untraded: 0, enter: 0, lonely: 0, timeout: 0, stack: 0, slow: 0, plants: 0 };
  const cases = [], note = (k, sec, txt) => cases.push({ k, sec: +sec.toFixed(0), txt });
  let me, ghost, bot, br, round = -1, plan = null, mark = new Map(), trades = [], looks = [], coreAt = 0, entered = false, due = 0, hot = new Set();
  const kill = (window.__kill ??= g.kill.bind(g));
  g.kill = (att, vic, ...r) => {
    if (vic.team === me.team && vic !== me && att && att.team !== vic.team) {
      const mates = g.chars.filter((c) => c !== vic && c.alive && c.team === vic.team);
      if (mates.length) { s.deaths++; const close = mates.filter((c) => c !== me && c.pos.distanceTo(vic.pos) < 22); if (!close.length) s.alone++; else { s.near++; trades.push({ killer: att, until: g.time + 6 }); } }
    }
    return kill(att, vic, ...r);
  };
  const job = (b) => { const x = br.assignments.get(b.c.id); return `${b.c.name} ${b.state}/${x?.kind ?? '-'}/${x?.site ?? '-'} (${b.c.pos.x.toFixed(0)},${b.c.pos.z.toFixed(0)}) vòng ${g.match.round} giây ${g.match.roundElapsed.toFixed(0)}` + (x?.kind === 'fetchBomb' ? `, lõi (${g.bomb.pos.x.toFixed(1)}, ${g.bomb.pos.y.toFixed(1)}, ${g.bomb.pos.z.toFixed(1)}), bot cao ${b.c.pos.y.toFixed(1)}, cách ${flat(b.c.pos, g.bomb.pos).toFixed(1)} m, đường còn ${b.path.length - b.pathIdx}` : ''); };
  const setup = () => {
    me = g.player; br = g.brains[me.team];
    g.humanOf(me).input.isDown = (k) => k === 'KeyE';   // giữ E để đặt lõi, không thì game coi là buông tay
    ghost = new br.constructor(me.team, g.map, undefined, undefined, undefined, g.nav);
    ghost.onSay = ghost.onMapPing = () => {};
    bot = ghost.createBot(me, 'normal');
    if (who === 'toan-bot') { g.humans = []; me.human = me.isPlayer = false; bot = br.createBot(me, 'normal'); g.bots.push(bot); }
  };
  const go = (o) => { const k = JSON.stringify(o); if (plan === k) return; plan = k; ghost.assignments.set(me.id, { route: [], ...o }); bot.onNewAssignment(); };
  /** Người chơi muốn làm gì lúc này. */
  const act = () => {
    const el = g.match.roundElapsed, side = me.side, bomb = g.bomb, sites = Object.keys(g.map.siteCenters), c = g.map.siteCenters;
    if (bomb.state === 'planted') { const q = bomb.pos; return go({ kind: side === 'attack' ? 'postPlant' : 'retake', site: bomb.site, goal: { x: q.x + 3, z: q.z + 2 } }); }
    if (side === 'defend') return who === 'giu-khu' ? go({ kind: 'hold', site: 'A', goal: g.map.holds.A[0] }) : go({ kind: 'hold', site: 'mid', goal: { x: +me.pos.x.toFixed(0), z: +me.pos.z.toFixed(0) } });
    if (who === 'dung-yen') return go({ kind: 'hold', site: 'mid', goal: { x: me.home.x, z: me.home.z } });
    if (!me.pick) me.pick = sites.filter((x) => x !== br.plan)[g.match.round % (sites.length - 1)];
    if (who === 'mot-minh') return go({ kind: 'hold', site: me.pick, goal: c[me.pick] });
    // Cầm lõi: bot vừa được giao đi nhặt là mình nhặt trước
    if (bomb.state === 'dropped' && !me.took && el > 0.6) { me.took = true; me.pos.set(bomb.pos.x, bomb.pos.y + 0.05, bomb.pos.z); return; }
    if (el < (who === 'cham-chan' ? 45 : 16)) return go({ kind: 'hold', site: 'mid', goal: { x: me.home.x, z: me.home.z } });
    const spot = g.map.plantSpots[me.pick][0];
    go({ kind: 'attack', site: me.pick, goal: { x: spot.x, z: spot.z }, plant: me.hasBomb });
  };
  /** Người chơi mang lõi vào khu: 12 giây sau (hoặc lúc gục) có từ 2 bot ở gần không. */
  const near = (mates) => {
    if (!due || (g.time < due && me.alive) || mates.length < 2) return;
    due = 0; s.enter++;
    if (mates.filter((b) => flat(b.c.pos, me.pos) < 30).length < 2) { s.lonely++; note('người chơi vào khu một mình', 0, `vòng ${g.match.round} giây ${g.match.roundElapsed.toFixed(0)}: ${mates.map(job).join(' | ')}`); }
  };
  const measure = (dt) => {
    const t = g.time, el = g.match.roundElapsed, mates = g.bots.filter((b) => b.c.team === me.team && b.c.alive), planted = g.bomb.state === 'planted';
    for (const b of mates) {
      s.botSec += dt;
      const c = b.c, a = br.assignments.get(c.id), k = mark.get(c.id);
      // Việc đáng đứng: canh góc, bắn, đặt / gỡ, ném, lóa mắt. Còn lại mà đứng một chỗ là đứng vô cớ
      const why = c.action || b.state === 'engage' || b.state === 'throw' || b.state === 'hold' || c.blindUntil > t || b.holdingAfterDeath(t);
      if (!k || flat(k, c.pos) > 1 || why) { mark.set(c.id, { x: c.pos.x, z: c.pos.z, t }); }
      else if (t - k.t > 6) { s.still += dt; s.stillMax = Math.max(s.stillMax, t - k.t); if (!k.said) { k.said = true; note('đứng vô cớ', 6, job(b)); } }
      // Công đã vào khu mà lõi không ở đó: ngồi chờ suông
      if (me.side === 'attack' && !planted && a?.kind === 'attack' && b.stage === 1 && b.state === 'hold' && g.bomb.carrier && flat(g.bomb.carrier.pos, c.pos) > 35) { s.wait += dt; if (!b.waited) { b.waited = true; note('chờ suông', 0, job(b) + `, lõi: ${g.bomb.carrier.name} cách ${flat(g.bomb.carrier.pos, c.pos).toFixed(0)} m`); } }
    }
    if (me.side === 'attack') {
      if (g.bomb.state === 'dropped' && mates.length && el > 3) { if (!coreAt) { coreAt = t; s.coreN++; } s.core += dt; } else coreAt = 0;
      if (me.hasBomb && g.inBombsite(me.pos.x, me.pos.z) && !entered) { entered = true; if (mates.length >= 2) due = t + 12; }
      near(mates);
    } else if (!planted) {
      // Từ 2 địch lộ trên radar quanh một khu: 10 giây sau phải có quá nửa đội ở khu đó
      for (const k of Object.keys(g.map.siteCenters)) {
        const at = g.map.siteCenters[k], seen = [...g.spotted[me.team]].filter(([id, v]) => t - v < 2 && g.chars.some((e) => e.id === id && e.alive && flat(e.pos, at) < 30)).length;
        if (seen >= 2 && !hot.has(k) && mates.length >= 3) { hot.add(k); looks.push({ k, at, t: t + 10 }); }
      }
      looks = looks.filter((l) => { if (t < l.t) return true; const left = g.bots.filter((b) => b.c.team === me.team && b.c.alive); if (left.length >= 2 && !g.match.bombPlanted) { s.stack++; if (left.filter((b) => flat(b.c.pos, l.at) < 40).length * 2 < left.length) { s.slow++; note('không kéo về khu bị đánh', 0, `${l.k}: ${left.map(job).join(' | ')}`); } } return false; });
    }
    trades = trades.filter((x) => { if (!x.killer.alive) return false; if (t < x.until) return true; s.untraded++; return false; });
  };
  for (const k of Object.keys(localStorage)) if (k !== 'diem-nong-settings') localStorage.removeItem(k);   // mỗi kiểu bắt đầu từ kinh nghiệm trống
  g.deathMaps.clear(); g.settings.side = side; g.startMatch(); g.running = false; setup();
  const t0 = performance.now();
  for (let i = 0; s.rounds < rounds && performance.now() - t0 < budget; i++) {
    if (g.match.round !== round) {
      round = g.match.round; plan = null; mark = new Map(); trades = []; looks = []; coreAt = 0; entered = false; due = 0; hot = new Set();
      for (const b of g.bots) b.waited = false;
      me.home = { x: me.pos.x, z: me.pos.z }; me.pick = null; me.took = false;
      if (who !== 'toan-bot') {
      ghost.newRound(me.side, [bot], null); ghost.executeAt = ghost.goAt = 0; bot.newRound();
      ghost.buyRound([bot], g.match, (c, id, payer) => g.buy(c, id, false, payer ?? c));
      }
    }
    if (who !== 'toan-bot' && g.match.phase === 'live' && me.alive) { me.semiReady = true; ghost.planted = g.bomb.state === 'planted'; act(); bot.update(g, DT); }
    const was = g.match.history.length;
    g.running = true; g.tick(DT); g.running = false;
    const skip = who === 'toan-bot' && round === 1;   // vòng đầu nhân vật "Bạn" vào đội sau khi chia việc xong
    if (g.match.phase === 'live' && i % 12 === 0 && !skip) measure(0.2);
    if (g.match.history.length > was && !skip) {
      const h = g.match.history.at(-1); s.rounds++;
      if (h.winner === me.team) s.wins++;
      if (h.bombPlanted) s.plants++;
      if (me.side === 'attack' && h.winner !== me.team && !h.bombPlanted && g.chars.filter((c) => c.team === me.team && c.alive && c !== me).length >= 2) { s.timeout++; note('hết giờ chưa đặt', 0, `vòng ${g.match.round}, lõi ${g.bomb.carrier === me ? `người chơi cầm, ${bot.state} (${me.pos.x.toFixed(0)},${me.pos.z.toFixed(0)}) muốn tới ${plan}, trong khu ${g.inBombsite(me.pos.x, me.pos.z)}, chặng ${bot.stage}, đường còn ${bot.path.length - bot.pathIdx}, yên ${(g.time - bot.quietSince).toFixed(0)}s, địch còn ${g.chars.filter((c) => c.team !== me.team && c.alive).length}, đồng đội ${g.chars.filter((c) => c.team === me.team && c.alive).length - 1}` : g.bomb.carrier?.name ?? g.bomb.state}`); }
    }
    if (i % 1800 === 0) await new Promise((f) => setTimeout(f));
  }
  return { s, cases };
}

/** Nạp trang là phần chậm (~15 giây), chơi thì rất nhanh: mỗi bản đồ một trang, chơi lần lượt mọi kiểu người; đổi seed thì mở trang mới vì chơi dồn nhiều trận một trang dễ hết bộ nhớ. */
async function run(map) {
  // Chia đều phần giờ còn lại cho các kiểu chưa chơi: máy bận thì ít vòng hơn chứ không kéo dài
  const list = seeds.flatMap((seed) => people.map((who) => ({ who, seed })));
  let tab, last, load = 0;
  for (const [i, { who, seed }] of list.entries()) for (let again = 0; again < 2; again++) try {
    if (Date.now() - t0 > LIMIT * 1000) { console.log('hết giờ, bỏ', map, who, seed); break; }
    if (!tab || last !== seed) { const at = Date.now(); await tab?.ctx.close(); tab = await open(map); last = seed; load = Date.now() - at; }
    // Trừ trước thời gian mở trang cho các seed còn lại
    const budget = Math.max(3000, (t0 + LIMIT * 1000 - Date.now() - load * (seeds.length - 1 - seeds.indexOf(seed))) / (list.length - i));
    done.push({ map, who, seed, ...(await tab.page.evaluate(play, { who, rounds, seed, budget, side: DEFEND.includes(who) ? 'defend' : 'attack' })) });
    break;
  } catch (e) {
    await tab?.ctx.close().catch(() => {}); tab = null;
    console.log(again ? 'HỎNG' : 'chơi lại', map, who, seed, e.message.split('\n')[0]);
  }
  await tab?.ctx.close();
}
const t0 = Date.now(), done = [];
await Promise.all(maps.map(run));
await close();

const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}% (${a}/${b})` : '-'), sum = (l) => l.reduce((o, r) => { for (const [k, v] of Object.entries(r.s)) o[k] = k === 'stillMax' ? Math.max(o[k] ?? 0, v) : (o[k] ?? 0) + v; return o; }, {});
const row = (name, s) => ({ ca: name, vòng: s.rounds, Thắng: pct(s.wins, s.rounds), 'đứng vô cớ': `${(s.still / s.rounds).toFixed(1)}s/vòng, max ${s.stillMax.toFixed(0)}s`, 'chờ suông': `${(s.wait / s.rounds).toFixed(1)}s/vòng`, 'lõi nằm đất': s.coreN ? `${(s.core / s.coreN).toFixed(1)}s` : '-', 'chết lẻ': pct(s.alone, s.deaths), 'không trả mạng': pct(s.untraded, s.near), 'người chơi vào khu một mình': pct(s.lonely, s.enter), 'đặt được lõi': pct(s.plants, s.rounds), 'hết giờ': pct(s.timeout, s.rounds), 'không kéo về': pct(s.slow, s.stack) });
console.log(`${done.length} ca, ${((Date.now() - t0) / 1000).toFixed(0)} giây`);
if (!done.length) process.exit(1);
for (const r of [...people.filter((w) => done.some((d) => d.who === w)).map((w) => row(w, sum(done.filter((d) => d.who === w)))), ...maps.filter((m) => done.some((d) => d.map === m)).map((m) => row(m, sum(done.filter((d) => d.map === m))))]) console.log(Object.entries(r).map(([k, v]) => `${k}: ${v}`).join(' | '));
if (process.argv.includes('--ca')) { const all = done.flatMap((d) => d.cases.map((c) => ({ ...c, ca: `${d.map}/${d.who}` }))); for (const k of new Set(all.map((c) => c.k))) { const l = all.filter((c) => c.k === k); console.log(`\n# ${k}: ${l.length}`); for (const c of l.slice(0, 6)) console.log(`  [${c.ca}] ${c.txt}`); } }
