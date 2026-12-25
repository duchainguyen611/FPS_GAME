// Đại Dịch: 16 bot chơi trọn trận bằng logic game thật, không vẽ hình (đặc tả mục 14). Hạt giống cố định theo số trận.
// Số liệu là BOT ĐẤU BOT, không phải cân bằng với người thật.
// INF_LEARN=1: bot học tiếp từ trận này sang trận khác trên cùng một trang (mặc định: mỗi trận từ kinh nghiệm luyện sẵn). Kết quả .json có `store` để luyện.
// INF_NAIVE=human|zombie|human,zombie: phe đó không dùng phần học, để đo việc học có lợi thật không.
// INF_V4=1: chạy bản luật V4 để đối chứng (mặc định V4.1.1). INF_RUN=1: cả phe người chỉ chạy, không bắn (nhóm "chỉ chạy" của V4.1.1 mục 8).
// Chạy: node scripts/infection-sim.mjs [số vòng=20] [hạt giống đầu=1] [file kết quả .json | -] [số trang song song=4] [biến thể…]
// Biến thể thử số khác mà không sửa file: "tên|KNOCKBACK.maxSpeed=3;INFECTION.gunVsZombie=2" (nhiều biến thể dùng chung một máy chủ, cùng bộ hạt giống).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const PER = 9, rounds = Number(process.argv[2] ?? 20), first = Number(process.argv[3] ?? 1), out = process.argv[4], par = Number(process.argv[5] ?? 4);
const variants = (process.argv.length > 6 ? process.argv.slice(6) : ['|']).map((v) => ({ name: v.split('|')[0], set: v.split('|')[1] ?? '', all: [] }));
const matches = Math.ceil(rounds / PER);
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ }
}
async function open() {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  page.on('pageerror', (e) => console.log('LỖI', e.stack));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
  await page.route('**/src/main.ts*', (route) => route.fulfill({ contentType: 'text/javascript', body: `
    import { Game, DEFAULT_SETTINGS } from './game/game.ts';
    import { Audio3D } from './audio/audio.ts';
    import * as cfg from './game/infection/config.ts';
    import * as tac from './game/infection/tactics.ts';
    window.__cfg = cfg; window.__tac = tac;
    Game.prototype.frame = Game.prototype.prewarm = () => {};
    Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
    // Mô phỏng không cần tiếng: tổng hợp âm thanh chiếm phần lớn CPU và làm các trang chạy song song nghẽn nhau
    Audio3D.prototype.ensure = () => {};
    window.__game = new Game(document.getElementById('game'), { ...DEFAULT_SETTINGS });` }));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  page.setDefaultTimeout(0);
  return page;
}
const t0 = Date.now(), jobs = [];
for (let i = 0; i < matches; i++) for (const v of variants) jobs.push({ v, seed: first + i });
async function work(_, pageNo) {
  const page = await open();
  // Trận đầu trên trang mới khác các trận sau (đồ và bản đồ dựng lần đầu): khởi động bỏ một trận để mỗi hạt giống luôn ra một kết quả
  await page.evaluate(() => { const g = window.__game; g.presentRoundStart = g.presentInfection = () => {}; g.startInfection(); g.running = false; for (let i = 0; i < 60; i++) g.tick(1 / 60); });
  const cdp = process.env.INF_PROF ? await page.context().newCDPSession(page) : null;   // INF_PROF=1: in 25 hàm tốn CPU nhất
  if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
  for (let job; (job = jobs.shift());) {
    const { v, seed } = job;
    const r = await page.evaluate(({ seed, set, learn, naive, PER, v4, runOnly }) => {
      const cfg = { ...window.__cfg, HUMAN: window.__tac.HUMAN_PLANS.hold, ZOMBIE: window.__tac.ZOMBIE_PLANS.chase };
      for (const [o, k, v] of (window.__undo ?? []).reverse()) o[k] = v;
      window.__undo = [];
      for (const x of set.split(';').filter(Boolean)) {
        const [k, v] = x.split('='), p = k.split('.'), last = p.pop();
        let o = cfg;
        for (const q of p) o = o[q];
        if (!o || !(last in o)) throw new Error(`Không có ${k}`);
        window.__undo.push([o, last, o[last]]);
        o[last] = JSON.parse(v);
      }
      let s = seed * 7919;
      Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const g = window.__game;
      document.body.style.display = 'none';
      g.presentRoundStart = g.presentInfection = () => {};
      if (v4) localStorage.setItem('diemNong.daiDich', '4'); else localStorage.removeItem('diemNong.daiDich');
      if (!learn) localStorage.removeItem('diemNong.infectionTactics.v2');   // mỗi trận bắt đầu từ kinh nghiệm luyện sẵn
      g.startInfection();
      g.humans = []; g.player.human = g.player.isPlayer = false;
      g.running = false;
      const m = g.inf, r = m.rules, list = [], ms = [];
      let cur = null, last = '', prev = {};
      const fresh = () => ({ seed, round: r.round, first: 0, hero: 0, heroes: 0, infected: 0, winner: '', length: 0, survive: [], alive: 0, classes: {}, ammo: 0, supplies: 0, kills: 0, perm: 0, spots: [] });
      if (runOnly) { g.__fire ??= g.tryFire; g.tryFire = (c, ...a) => (m.isHuman(c) ? false : g.__fire.call(g, c, ...a)); m.bots.throwNade = () => false; m.bots.shootTarget = () => null; m.bots.knifePrey = () => null; }
      const old = m.onEvent;
      m.onEvent = (e) => {
        if (e.t === 'selected') { cur = fresh(); for (const x of r.all()) if (x.role === 'zombie') cur.classes[x.cls] = (cur.classes[x.cls] ?? 0) + 1; }
        if (!cur) return;
        if (e.t === 'infected') { cur.infected++; if (!cur.first) cur.first = +r.elapsed.toFixed(1); cur.survive.push(+r.elapsed.toFixed(1)); const x = r.get(e.id); cur.classes[x.cls] = (cur.classes[x.cls] ?? 0) + 1; }
        if (e.t === 'hero') { cur.heroes++; if (!cur.hero) cur.hero = +r.elapsed.toFixed(1); }
        if (e.t === 'supplies') cur.supplies += e.list.length;
        if (e.t === 'supplyGone' && e.by !== null) cur.ammo++;
        if (e.t === 'down') { cur.kills++; if (e.permanent) cur.perm++; }
        if (e.t === 'result') {
          const L = structuredClone(m.log); cur.log = { serum: L.firstSerum, infection: L.firstInfection, ...Object.fromEntries(['pushed', 'supplyTaken', 'supplySpawned', 'parasite', 'marks', 'cleansed'].map((k) => [k, L[k] - (prev[k] ?? 0)])), waves: L.waves.filter((x) => x.round === cur.round), heroes: L.heroes.filter((x) => x.round === cur.round).map((x) => ({ hero: x.hero, lived: +((x.to || 180 - r.timeLeft0) - x.from).toFixed(1), kills: x.kills })) }; prev = L; cur.score = r.all().reduce((a, x) => a + x.roundScore, 0); cur.winner = e.winner; cur.length = +(180 - r.timeLeft0).toFixed(1); cur.alive = r.survivors;
          for (const c of g.chars) if (r.get(c.id).role === 'human') cur.spots.push([Math.round(c.pos.x), Math.round(c.pos.y), Math.round(c.pos.z)]);
          list.push(cur); cur = null;
        }
      };
      const T0 = m.bots.tactics, choose0 = T0.choose.bind(T0);
      // INF_NAIVE=human,zombie: phe đó chơi như chưa có phần học (một chiến thuật gốc, không nhớ khu, chủng bốc đều)
      T0.choose = (side, phase) => (naive.includes(side) ? { human: 'hold', zombie: 'chase' }[side] : choose0(side, phase));
      // Biến thể "tên|HUMAN.focus=6" / "ZOMBIE.weave=0.8": chỉnh thẳng chiến thuật gốc hold / chase khi dùng INF_NAIVE
      if (naive.includes('human')) T0.areaBonus = () => 0;
      if (naive.includes('zombie')) { T0.heat = () => 0; T0.pickClass = (ids) => ids[Math.floor(Math.random() * ids.length)]; }
      T0.newRound();
      const plans = {}, T = m.bots.tactics, end0 = T.endRound.bind(T);
      T.endRound = (w, h) => { for (const s of [...T.log, { human: T.human, zombie: T.zombie }]) for (const k of ['human', 'zombie']) { const p = plans[`${k}:${s[k]}`] ??= [0, 0]; p[0]++; if (w === k) p[1]++; } end0(w, h); };
      const tick0 = r.tick.bind(r);
      r.tick = (dt) => { if (r.phase === 'active') r.timeLeft0 = r.timeLeft; tick0(dt); };
      while (r.phase !== 'over' && ms.length < 60 * 210 * PER) { const t = performance.now(); g.tick(1 / 60); ms.push(performance.now() - t); }
      ms.sort((a, b) => a - b);
      return { seed, list, plans, store: learn ? m.bots.tactics.store : null, bot: m.bots.stats, avg: ms.reduce((a, b) => a + b, 0) / ms.length, p99: ms[Math.floor(ms.length * 0.99)], max: ms.at(-1), done: r.phase === 'over' };
    }, { seed, PER, v4: !!process.env.INF_V4, runOnly: !!process.env.INF_RUN, set: v.set, learn: !!process.env.INF_LEARN, naive: (process.env.INF_NAIVE ?? '').split(',') });
    r.page = pageNo;
    v.all.push(r);
    if (variants.length === 1) console.log(`trận ${seed}: ${r.list.map((x) => `${x.winner[0]}${x.length.toFixed(0)}${x.heroes ? `h${x.heroes}` : ''}`).join(' ')} | kẹt ${r.bot.giveUps} | nhịp ${r.avg.toFixed(2)} ms, p99 ${r.p99.toFixed(1)}, max ${r.max.toFixed(0)}${r.done ? '' : ' CHƯA XONG'}`);
  }
  if (cdp) {
    const { profile } = await cdp.send('Profiler.stop'), self = {}, at = new Map(profile.nodes.map((x) => [x.id, x]));
    profile.samples.forEach((id, i) => { const c = at.get(id).callFrame, k = `${c.functionName || '(ẩn)'} ${c.url.split('/').pop().split('?')[0]}:${c.lineNumber + 1}`; self[k] = (self[k] ?? 0) + profile.timeDeltas[i] / 1000; });
    console.log(Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${v.toFixed(0).padStart(7)} ms  ${k}`).join('\n'));
  }
}
await Promise.all(Array.from({ length: Math.min(par, jobs.length) }, work));
const planText = (all) => { const o = {}; for (const m of all) for (const [k, [n, w]] of Object.entries(m.plans)) { const id = k.replace(/new\d+/, 'tự nghĩ'), a = o[id] ??= [0, 0]; a[0] += n; a[1] += w; } return Object.entries(o).sort((a, b) => b[1][0] - a[1][0]).map(([k, [n, w]]) => `${k} ${n} (${(w / n * 100).toFixed(0)}%)`).join(' | '); };
for (const { name, set, all } of variants) {
all.sort((a, b) => a.seed - b.seed);
const R = all.flatMap((x) => x.list), n = R.length, mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN), med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const ci = (k, m) => { const z = 1.96, p = k / m, d = 1 + z * z / m, c = (p + z * z / (2 * m)) / d, h = z * Math.sqrt(p * (1 - p) / m + z * z / (4 * m * m)) / d; return `${k}/${m} = ${(p * 100).toFixed(1)}% (KTC 95%: ${((c - h) * 100).toFixed(1)}–${((c + h) * 100).toFixed(1)}%)`; };
const w = (k) => R.filter((x) => x.winner === k).length, H = R.filter((x) => x.heroes), cls = {}, stuck = {}, spots = {};
for (const r of R) { for (const [k, v] of Object.entries(r.classes)) cls[k] = (cls[k] ?? 0) + v; for (const p of r.spots) { const k = `${Math.round(p[0] / 4) * 4},${p[1]},${Math.round(p[2] / 4) * 4}`; spots[k] = (spots[k] ?? 0) + 1; } }
for (const m of all) for (const k of m.bot.stuckAt) stuck[k] = (stuck[k] ?? 0) + 1;
const top = (o, k = 8) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => `${a}: ${b}`).join(' | ');
const sum = (f) => R.reduce((a, x) => a + f(x), 0);
if (variants.length > 1) console.log(`\n== ${name}: ${set}`);
const text = [`${n} vòng, hạt giống ${first}–${first + matches - 1}, ${((Date.now() - t0) / 1000).toFixed(0)} giây máy`,
  `Người thắng ${ci(w('human'), n)}`, `Zombie thắng ${ci(w('zombie'), n)}`, `Hòa ${ci(w('draw'), n)}`,
  `Lây đầu tiên: TB ${mean(R.filter((x) => x.first).map((x) => x.first)).toFixed(1)} s, trung vị ${med(R.map((x) => x.first))} s; số người bị lây TB ${mean(R.map((x) => x.infected)).toFixed(1)}/13`,
  `Người bị lây sống TB ${mean(R.flatMap((x) => x.survive)).toFixed(1)} s; vòng dài TB ${mean(R.map((x) => x.length)).toFixed(1)} s; còn sống cuối vòng TB ${mean(R.map((x) => x.alive)).toFixed(2)}`,
  `Vòng có Hero ${ci(H.length, n)}; Hero đầu ở TB ${mean(H.map((x) => x.hero)).toFixed(1)} s; người thắng khi có Hero ${H.length ? ci(H.filter((x) => x.winner === 'human').length, H.length) : '—'}`,
  `Vỡ huyết thanh đầu: TB ${mean(R.filter((x) => x.log.serum).map((x) => x.log.serum)).toFixed(1)} s; vòng không ai bị lây ${ci(R.filter((x) => !x.infected).length, n)}; đẩy lùi TB ${(sum((x) => x.log.pushed) / n).toFixed(0)} m/vòng; ký sinh: dấu ${sum((x) => x.log.marks)}, gỡ ${sum((x) => x.log.cleansed)}, lây ${sum((x) => x.log.parasite)}`,
  ...[1, 2, 3].map((k) => { const X = R.filter((x) => x.heroes === k); return `${k} Hero: ${X.length ? `người thắng ${ci(X.filter((x) => x.winner === 'human').length, X.length)}` : '—'}`; }),
  ...['guardian', 'blade', 'thunder'].map((id) => { const X = R.flatMap((x) => x.log.heroes.filter((h) => h.hero === id)); return `${id}: ${X.length} lượt, sống TB ${mean(X.map((h) => h.lived ?? 0)).toFixed(1)} s, hạ TB ${mean(X.map((h) => h.kills ?? 0)).toFixed(2)}`; }),
  `Zombie bị hạ TB ${(sum((x) => x.kills) / n).toFixed(1)}/vòng, loại hẳn ${(sum((x) => x.perm) / n).toFixed(1)}; hộp đạn nhặt ${sum((x) => x.ammo)}/${sum((x) => x.supplies)}`,
  `Chủng: ${top(cls)}`, `Chiến thuật (chặng dùng, % vòng thắng): ${planText(all)}`, `Kẹt: đi lại đường ${(all.reduce((a, x) => a + x.bot.replans, 0) / n).toFixed(2)}/vòng, bỏ đích ${(all.reduce((a, x) => a + x.bot.giveUps, 0) / n).toFixed(2)}/vòng, lên bệ ${(all.reduce((a, x) => a + (x.bot.jumps ?? 0), 0) / n).toFixed(1)} lượt, hụt ${(all.reduce((a, x) => a + (x.bot.jumpFails ?? 0), 0) / n).toFixed(1)}; chỗ: ${top(stuck)}`,
  `Chỗ sống sót nhiều nhất: ${top(spots)}`,
  `Nhịp mô phỏng TB ${mean(all.map((x) => x.avg)).toFixed(2)} ms, p99 TB ${mean(all.map((x) => x.p99)).toFixed(1)} ms, lớn nhất ${Math.max(...all.map((x) => x.max)).toFixed(0)} ms`].join('\n');
console.log(text);
if (out && out !== '-') writeFileSync(out, JSON.stringify({ text, matches: all }));
}
await browser.close(); await server.close();
