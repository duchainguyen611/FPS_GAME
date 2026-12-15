// Mô phỏng trận bot đấu bot bằng logic game thật, không vẽ hình (docs/AI_BOT_SPEC.md §10.5, §13).
// Chạy: npm run sim -- [số vòng=10] [--map=sai_gon]
// Tự mở máy chủ Vite (chế độ dev để có window.__game), mở Chromium headless, gọi game.tick trực tiếp
// 60 lần/giây-game; nhân vật của người chơi do một bot điều khiển (5 đấu 5 toàn bot). In nhật ký câu báo + hạ gục, kết quả từng vòng,
// thời gian AI mỗi nhịp (trung bình / p99) và các chỉ số hành vi.
import { createServer } from 'vite';
import { chromium } from 'playwright';

const rounds = Number(process.argv[2] ?? 10);
const quiet = process.argv.includes('--quiet');
const lite = process.argv.includes('--lite');
// --profile: đo CPU từng hàm trong AI (bộ lấy mẫu của trình duyệt) + chia thời gian các nhịp nặng theo phương thức
const profile = process.argv.includes('--profile');
// Bản đồ: --map=hue | ha_noi | sai_gon | da_nang. Dùng --lite để bỏ tải mô hình và dựng cảnh.
const mapArg = process.argv.find((a) => a.startsWith('--map='))?.slice(6);

const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
// Chromium của Playwright; chưa cài thì dùng Edge / Chrome có sẵn trên máy
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', ...(process.env.SIM_TRACE_GC ? ['--js-flags=--trace-gc'] : [])] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
if (!browser) throw new Error('Không mở được trình duyệt');
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}\n${e.stack}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  if (mapArg) await page.addInitScript((m) => {
    const k = 'diem-nong-settings';
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), map: m }));
  }, mapArg);
  // Chỉ thay phần khởi động trình duyệt. Game.tick, dữ liệu map và AI giữ nguyên.
  if (lite) await page.route('**/src/main.ts*', route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      import { Game, DEFAULT_SETTINGS } from './game/game.ts';
      Game.prototype.frame = Game.prototype.prewarm = () => {};
      Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
      const settings = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('diem-nong-settings') || '{}') };
      window.__game = new Game(document.getElementById('game'), settings);
    `,
  }));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.evaluate((lite) => {
    const g = window.__game;
    if (lite) {
      document.body.style.display = 'none';
      g.presentRoundStart = () => {};
    }
    // Tạo bot thứ mười trước khi chia vai và mua đồ, cả khi chuyển trận.
    const startRound = g.startRound.bind(g);
    g.startRound = () => {
      if (g.humans.length) {
        g.humans = [];
        g.player.human = g.player.isPlayer = false;
        g.bots.push(g.brains[g.player.team].createBot(g.player, g.botDifficulty));
      }
      if (g.bots.length !== 10) throw new Error('Expected 10 bots');
      startRound();
    };
  }, lite);
  if (lite) await page.evaluate(() => { window.__game.startMatch(); });
  else await page.click('#play', { timeout: 120000 });
  await page.waitForTimeout(300);
  let cdp = null;
  if (profile) {
    await page.evaluate(() => { window.__simProfile = true; });
    cdp = await page.context().newCDPSession(page);
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
    await cdp.send('Profiler.start');
  }

  const actualMap = await page.evaluate(() => window.__game.map.id);
  if (mapArg && actualMap !== mapArg) throw new Error(`Expected ${mapArg}, loaded ${actualMap}`);
  const out = await page.evaluate(async (rounds) => {
    const g = window.__game;
    g.running = false;
    const log = [];
    const at = () => `${g.match.round}|${g.match.roundElapsed.toFixed(1).padStart(5)}s`;
    const setup = () => {
      g.running = false;
      for (const t of ['blue', 'orange']) g.brains[t].onSay = (c, text) => log.push(`${at()} [${t}] ${c.name}: ${text}`);
    };
    setup();
    // Tỉ lệ trúng đầu tính theo phát trúng (không tính lựu / lửa)
    const hits = { all: 0, head: 0 };
    const ad = g.applyDamage.bind(g);
    g.applyDamage = (att, vic, def, base, pen, group, ...rest) => {
      if (att !== vic && att.team !== vic.team && def.slot !== 'grenade') { hits.all++; if (group === 'head') hits.head++; }
      return ad(att, vic, def, base, pen, group, ...rest);
    };
    const origKill = g.hud.kill.bind(g.hud);
    g.hud.kill = (k, v, w, head, ...rest) => { log.push(`${at()} KILL ${k?.name ?? '?'} → ${v.name} (${w}${head ? ', đầu' : ''})`); return origKill(k, v, w, head, ...rest); };

    // Đo thời gian AI (tầng bot + tầng đội) mỗi nhịp
    const BotP = g.bots[0].constructor.prototype, TeamP = g.brains.blue.constructor.prototype;
    let cur = 0;
    const wrap = (P, name) => { const f = P[name]; P[name] = function (...a) { const s = performance.now(); const r = f.apply(this, a); cur += performance.now() - s; return r; }; };
    wrap(BotP, 'update'); wrap(TeamP, 'update');
    // --profile: thời gian riêng (trừ hàm con) của từng phương thức, tách riêng các nhịp AI > 2 ms
    const prof = { all: {}, spike: {}, tickNow: {}, spikes: 0, depth: 0 };
    if (window.__simProfile) {
      const stack = [];
      const deep = (P, tag) => {
        for (const name of Object.getOwnPropertyNames(P)) {
          if (name === 'constructor') continue;
          const d = Object.getOwnPropertyDescriptor(P, name);
          if (!d || typeof d.value !== 'function') continue;
          const f = d.value, key = `${tag}.${name}`;
          P[name] = function (...a) {
            if (!prof.depth && tag !== 'Bot' && tag !== 'Team') return f.apply(this, a);
            prof.depth++; const fr = { s: performance.now(), child: 0 }; stack.push(fr);
            try { return f.apply(this, a); } finally {
              const el = performance.now() - fr.s; stack.pop(); prof.depth--;
              if (stack.length) stack[stack.length - 1].child += el;
              const self = el - fr.child;
              prof.tickNow[key] = (prof.tickNow[key] ?? 0) + self;
            }
          };
        }
      };
      // Ai gọi tìm đường: số lần + tổng thời gian theo hàm gọi
      const NavP = Object.getPrototypeOf(g.nav), fp0 = NavP.findPath;
      prof.callers = {};
      NavP.findPath = function (...a) {
        const fr = new Error().stack.split('\n').slice(2).find((l) => !/<computed>|P\.\w+ \(|NavP\./.test(l)) ?? '';
        const who = (fr.match(/at (?:new )?([\w$.]+) /)?.[1] ?? '?') + (a[6] ? '(avoid)' : '');
        const t0 = performance.now(); const r = fp0.apply(this, a); const el = performance.now() - t0;
        const e = (prof.callers[who] ??= { n: 0, ms: 0, max: 0, len: 0 }); e.n++; e.ms += el; e.max = Math.max(e.max, el); e.len += r ? r.length : 0;
        return r;
      };
      deep(BotP, 'Bot'); deep(TeamP, 'Team'); deep(Object.getPrototypeOf(g.nav), 'Nav'); deep(Object.getPrototypeOf(g), 'Game');
      const b0 = g.bots[0];
      for (const [k, v] of Object.entries(b0)) if (v && typeof v === 'object' && v.constructor && v.constructor !== Object && v.constructor !== Array && !(v instanceof Map) && !(v instanceof Set) && /^[A-Z]/.test(v.constructor.name) && !['Vector3', 'Bot', 'TeamBrain', 'NavGrid', 'Game', 'Character'].includes(v.constructor.name) && !v.constructor.prototype.__wrapped) { v.constructor.prototype.__wrapped = true; deep(v.constructor.prototype, v.constructor.name); }
      const tb = g.brains.blue;
      for (const [k, v] of Object.entries(tb)) if (v && typeof v === 'object' && v.constructor && v.constructor !== Object && v.constructor !== Array && !(v instanceof Map) && !(v instanceof Set) && /^[A-Z]/.test(v.constructor.name) && !['Vector3', 'Bot', 'TeamBrain', 'NavGrid', 'Game', 'Character'].includes(v.constructor.name) && !v.constructor.prototype.__wrapped) { v.constructor.prototype.__wrapped = true; deep(v.constructor.prototype, v.constructor.name); }
    }
    // Đầu dò di chuyển: lực đi thật mỗi nhịp và trạng thái lúc gọi updateMove
    const um = BotP.updateMove;
    BotP.updateMove = function (w, dt) {
      const c = this.c, mv = c.move; let wish = -1;
      c.move = function (wx, wz, ...r) { wish = Math.hypot(wx, wz); return mv.call(this, wx, wz, ...r); };
      try { return um.call(this, w, dt); } finally { delete c.move; this._wish = wish; this._moveState = this.state; this._moveT = w.time; this._tgt = !!this.target; }
    };
    // Điểm ném sinh sẵn: số lần ném, tỉ lệ thành công theo loại
    const lu = { thrown: 0, byType: {} };
    const lineupWatch = new Map(), lineupDrops = {}, lineupDropLog = [];
    const lt = TeamP.lineupThrown, fl = TeamP.finishLineup;
    const ql = BotP.queueLineup;
    BotP.queueLineup = function (...a) { const r = ql.apply(this, a); if (r) lu.queued = (lu.queued ?? 0) + 1; return r; };
    TeamP.lineupThrown = function (c, l, t) { for (const [b, v] of lineupWatch) if (b.c === c && v.purpose === l.purpose) v.thrown = true; lu.thrown++; if (l.site === 'mid') lu.mid = (lu.mid ?? 0) + 1; return lt.call(this, c, l, t); };
    TeamP.finishLineup = function (l, ok) { const k = l.site === 'mid' ? 'khóiGiữa' : l.type; const b = (lu.byType[k] ??= { n: 0, ok: 0 }); b.n++; if (ok) b.ok++; return fl.call(this, l, ok); };
    // Phản xạ thực tế: thời điểm phát hiện → được bắn
    const reacts = [];
    const acq = BotP.acquire;
    BotP.acquire = function (w, e) { acq.call(this, w, e); reacts.push(this.reactAt - w.time); };

    // Vì sao vòng kết thúc mà chưa đặt bom
    const why = { attackElim: 0, defendBeforeExec: 0, defendAfterExec: 0, carrierDied: 0, time: 0 };
    let execAt = null, carrierDead = false, carrierNote = '';
    const execTimes = [];
    const killFn = g.kill.bind(g);
    const defDeaths = {}, defPhase = {}, atkPhase = {};
    let carrierEarly = 0, carrierDeaths = 0; const carrierLog = []; const preExec = {}; const preExecDist = [];
    g.kill = (att, vic, ...rest) => {
      // Phe Tấn công chết trước khi ập khu: đang làm gì, ai bắn
      const ab = attackBrain();
      if (vic.team === ab.team && ab.executeAt === null && !g.match.bombPlanted && att && att !== vic) {
        const vb = g.bots.find((x) => x.c === vic), kb = g.bots.find((x) => x.c === att);
        const key = `${ab.placeName(vic.pos.x, vic.pos.z)} ← ${kb ? kb.brain.placeName(att.pos.x, att.pos.z) : '?'}${vb?.atStaging ? ' (tập kết)' : ''}`;
        preExec[key] = (preExec[key] ?? 0) + 1;
        preExecDist.push(att.pos.distanceTo(vic.pos));
      }
      // Phe Thủ chết: ở đâu, đang làm gì (việc · trạng thái), ai bắn từ đâu, trước hay sau khi Công ập khu
      if (vic.team !== ab.team && att && att !== vic) {
        const vb = g.bots.find((x) => x.c === vic), as = vb ? vb.brain.assignments.get(vic.id) : null;
        const kb = g.bots.find((x) => x.c === att);
        const phase = g.match.bombPlanted ? 'sau đặt' : ab.executeAt === null ? 'trước ập' : 'khi ập';
        const key = `${phase}: ${ab.placeName(vic.pos.x, vic.pos.z)} [${as?.kind ?? '?'}${as?.early && !vb?.earlyDone ? ' sớm' : ''} ${vb?.state ?? '?'}] ← ${kb ? ab.placeName(att.pos.x, att.pos.z) : '?'}`;
        defDeaths[key] = (defDeaths[key] ?? 0) + 1;
        defPhase[phase] = (defPhase[phase] ?? 0) + 1;
      }
      if (vic.team === ab.team && att && att !== vic) {
        const phase = g.match.bombPlanted ? 'sau đặt' : ab.executeAt === null ? 'trước ập' : 'khi ập';
        atkPhase[phase] = (atkPhase[phase] ?? 0) + 1;
      }
      if (vic.hasBomb && !g.match.bombPlanted) {
        carrierDead = true; carrierDeaths++;
        // Người mang bom chết trong khi còn ≥ 3 đồng đội sống: không được bảo vệ (đi đầu / đi lẻ)
        if (g.chars.filter((c) => c.alive && c.team === vic.team && c !== vic).length >= 3) carrierEarly++;
        const b = g.bots.find((x) => x.c === vic);
        const mates = g.chars.filter((c) => c.alive && c.team === vic.team && c !== vic).map((c) => c.pos.distanceTo(vic.pos));
        const site = g.inBombsite(vic.pos.x, vic.pos.z);
        carrierLog.push(`${g.match.round}|${g.match.roundElapsed.toFixed(0)}s ${b ? b.state + ' st' + b.stage : '?'}${site ? ' khu ' + site : ''} exec=${attackBrain().executeAt !== null} kẻ bắn ${att ? att.pos.distanceTo(vic.pos).toFixed(0) : '?'}m, đồng đội gần nhất ${mates.length ? Math.min(...mates).toFixed(0) : '-'}m, ${mates.filter((d) => d < 10).length} người <10m`);
      }
      return killFn(att, vic, ...rest);
    };
    const attackBrain = () => (g.brains.blue.side === 'attack' ? g.brains.blue : g.brains.orange);
    const ai = [];
    const results = [];
    const st = { moveSamples: 0, angleAims: 0, headshots: 0, kills: 0, plantedRounds: 0, plays: [] };
    let roundPlaces = {}; const lanes = {}, stuck = {}, holdAt = {}; const moveWatch = new Map(); let holdNoted = false;
    let lastScore = '';
    let ticks = 0;
    let played = 0;
    let endAt = 0;
    while (played < rounds && ticks < 60 * 60 * 3 * rounds) {
      if (g.match.phase === 'over') { g.startMatch(); setup(); lastScore = ''; }
      if (g.match.phase === 'live' && execAt === null && attackBrain().executeAt !== null) { execAt = g.match.roundElapsed; execTimes.push(execAt); }
      if (g.match.phase === 'live' && g.match.roundElapsed < 1 / 30 && st.plays.length === played) st.plays.push(`${g.match.round}: ${g.brains.blue.side}=${g.brains.blue.play} / ${g.brains.orange.side}=${g.brains.orange.play}`);
      cur = 0;
      g.running = true;
      g.tick(1 / 60);
      g.running = false;
      ai.push(cur);
      if (window.__simProfile) {
        const tgt = cur > 2 ? prof.spike : null; if (tgt) prof.spikes++;
        if (cur > (prof.worstMs ?? 0)) { prof.worstMs = cur; prof.worst = { ...prof.tickNow }; prof.worstAt = `${g.match.round}|${g.match.phase}|${g.match.roundElapsed.toFixed(2)}s`; }
        for (const k in prof.tickNow) { prof.all[k] = (prof.all[k] ?? 0) + prof.tickNow[k]; if (tgt) tgt[k] = (tgt[k] ?? 0) + prof.tickNow[k]; }
        prof.tickNow = {};
      }
      ticks++;
      if (g.match.phase === 'live') {
        endAt = g.match.roundElapsed;
        // Vị trí người mang bom lúc gần cuối vòng (để biết vì sao chưa đặt)
        const car = g.bomb?.carrier ?? g.chars.find((c) => c.alive && c.hasBomb);
        if (car) {
          const b = g.bots.find((x) => x.c === car);
          const site = g.inBombsite?.(car.pos.x, car.pos.z);
          carrierNote = `mang bom: ${b ? b.state + '/' + (b.brain.assignments.get(car.id)?.kind ?? '?') + ' stage ' + b.stage : '?'}${site ? ' trong khu ' + site : ''}`;
        } else if (g.bomb?.state === 'dropped') carrierNote = 'bom rơi';
      }
      // Theo dõi việc ném theo kho bị bỏ dở: lúc việc biến mất mà chưa ném
      for (const b of g.bots) {
        const cur = b.jobs[0]?.lineup ? b.jobs[0] : null;
        const prev = lineupWatch.get(b);
        if (prev && prev.job !== cur && !prev.thrown) {
          const l = prev.job.lineup;
          const why = !b.c.alive ? 'chết' : g.time > prev.job.until ? 'hết hạn' : !prev.job.lineup ? 'bỏ điểm ném/' + (prev.job.dropWhy ?? '?') : !b.c.grenades.includes(prev.job.type) ? 'mất lựu' : 'khác';
          lineupDrops[why] = (lineupDrops[why] ?? 0) + 1;
          if (lineupDropLog.length < 25) lineupDropLog.push(`${l?.purpose ?? prev.purpose} ${why} cách ${prev.dist.toFixed(1)}m trạng thái ${prev.state}`);
        }
        if (cur && (!prev || prev.job !== cur)) lineupWatch.set(b, { job: cur, purpose: cur.lineup.purpose, thrown: false, dist: 0, state: '' });
        else if (!cur) lineupWatch.delete(b);
        const wv = lineupWatch.get(b);
        if (wv && cur?.lineup) { wv.dist = Math.hypot(b.c.pos.x - cur.lineup.from.x, b.c.pos.z - cur.lineup.from.z); wv.state = b.state; }
      }
      if (ticks % 30 === 0) for (const b of g.bots) if (b.c.alive && b.state === 'move') { st.moveSamples++; if (b.angleAim) st.angleAims++; }
      // Bản đồ: nơi phe Tấn công đi qua (mỗi bot đếm mỗi nơi một lần mỗi vòng), nơi phe Thủ đứng lúc 20 giây,
      // bot đang đi mà đứng yên > 6 giây (kẹt) — để biết lối nào được dùng, chỗ nào bot mắc
      if (g.match.phase === 'live' && ticks % 30 === 0) {
        const ab = attackBrain();
        for (const b of g.bots) {
          if (!b.c.alive) continue;
          const place = ab.placeName(b.c.pos.x, b.c.pos.z);
          if (b.c.team === ab.team) (roundPlaces[b.c.id] ??= new Set()).add(place);
          // Kẹt thật: muốn đi (lực đi > 0,1) mà nửa giây không nhích quá 0,3 m, liên tục > 4 giây
          const m = moveWatch.get(b) ?? { x: b.c.pos.x, z: b.c.pos.z, s: 0 };
          const moved = Math.hypot(b.c.pos.x - m.x, b.c.pos.z - m.z);
          m.s = (b._wish ?? 0) > 0.1 && moved < 0.3 ? m.s + 0.5 : 0;
          m.x = b.c.pos.x; m.z = b.c.pos.z; moveWatch.set(b, m);
          if (m.s > 4 && !m.noted) {
            m.noted = true;
            const gl = b.pathGoal, as = b.brain.assignments.get(b.c.id), wp = b.path?.[b.pathIdx];
            const k = `${b.c.team === ab.team ? 'Công' : 'Thủ'} ${place} (${b.c.pos.x.toFixed(1)}, ${b.c.pos.y.toFixed(1)}, ${b.c.pos.z.toFixed(1)}) → ${gl ? gl.x.toFixed(0) + ',' + gl.z.toFixed(0) : '-'} [${as?.kind ?? '-'} ${b.state}]${wp ? ` qua (${wp.x.toFixed(1)}, ${wp.y?.toFixed(1)}, ${wp.z.toFixed(1)}) điểm ${b.pathIdx + 1}/${b.path.length}` : ''}`;
            stuck[k] = (stuck[k] ?? 0) + 1;
          }
        }
        if (!holdNoted && g.match.roundElapsed >= 20) {
          holdNoted = true;
          for (const b of g.bots) if (b.c.alive && b.c.team !== ab.team) { const k = ab.placeName(b.c.pos.x, b.c.pos.z); holdAt[k] = (holdAt[k] ?? 0) + 1; }
        }
      }
      const sc = `${g.match.score.blue}-${g.match.score.orange}`;
      if (sc !== lastScore) {
        lastScore = sc;
        const r = g.match.lastRound;
        if (r && sc !== '0-0') {
          played++;
          results.push(`Vòng ${g.match.round}: ${r.winnerSide === 'attack' ? 'Tấn công' : 'Phòng thủ'} thắng (${r.reason}), bom ${r.bombPlanted ? 'ĐÃ đặt' : 'chưa đặt'}, ập khu ${execAt === null ? '—' : execAt.toFixed(0) + 's'}, hết vòng ${endAt.toFixed(0)}s${carrierDead ? ', người mang bom chết' : ''}${!r.bombPlanted && carrierNote ? ' [' + carrierNote + ']' : ''} — ${sc}`);
          if (r.bombPlanted) st.plantedRounds++;
          else if (r.reason === 'time') why.time++;
          else if (r.winnerSide === 'attack') why.attackElim++;
          else if (carrierDead) why.carrierDied++;
          else if (execAt === null) why.defendBeforeExec++;
          else why.defendAfterExec++;
          if (r.winnerSide === 'attack') st.attackWins = (st.attackWins ?? 0) + 1;
        }
        for (const set of Object.values(roundPlaces)) for (const pl of set) lanes[pl] = (lanes[pl] ?? 0) + 1;
        roundPlaces = {}; moveWatch.clear(); holdNoted = false;
        execAt = null; carrierDead = false; carrierNote = '';
      }
      if (ticks % 600 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    for (const c of g.chars) { st.kills += c.kills; st.headshots += c.headshots; }
    ai.sort((a, b) => a - b);
    reacts.sort((a, b) => a - b);
    return {
      lanes, stuck, holdAt, defDeaths, defPhase, atkPhase,
      prof: window.__simProfile ? { all: prof.all, spike: prof.spike, spikes: prof.spikes, ticks: ai.length, worst: prof.worst, worstMs: prof.worstMs, worstAt: prof.worstAt, callers: prof.callers } : null,
      log, results, plays: st.plays, carrierLog, lineupDropLog, preExec, preExecDist: preExecDist.sort((a, b) => a - b).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 10)) === 0).map((x) => x.toFixed(0)),
      counts: { rounds: results.length, planted: st.plantedRounds, attackWins: st.attackWins ?? 0, ...why, carrierDeaths, carrierEarly, lineupThrown: lu.thrown, lineupQueued: lu.queued ?? 0 },
      metrics: {
        rounds: results.length,
        plantRate: results.length ? st.plantedRounds / results.length : 0,
        attackWinRate: results.length ? (st.attackWins ?? 0) / results.length : 0,
        noPlantAttackElim: why.attackElim,
        noPlantCarrierDied: why.carrierDied,
        noPlantBeforeExec: why.defendBeforeExec,
        noPlantAfterExec: why.defendAfterExec,
        noPlantTime: why.time,
        carrierDeaths: carrierDeaths,
        carrierDiedEarly: carrierEarly,
        meanExecuteAt: execTimes.length ? execTimes.reduce((a, b) => a + b, 0) / execTimes.length : 0,
        headshotHitRate: hits.all ? hits.head / hits.all : 0,
        headshotKillRate: st.kills ? st.headshots / st.kills : 0,
        meanReactionMs: reacts.length ? 1000 * reacts.reduce((s, x) => s + x, 0) / reacts.length : 0,
        angleCheckShare: st.moveSamples ? st.angleAims / st.moveSamples : 0,
        lineupThrows: `${lu.thrown} (giữa ${lu.mid ?? 0}), giao ${lu.queued ?? 0}`,
        lineupDrops: JSON.stringify(lineupDrops) + '\n    ' + lineupDropLog.join('\n    '),
        lineupSuccess: Object.entries(lu.byType).map(([k, v]) => `${k} ${v.ok}/${v.n}`).join(', '),
        aiAvgMs: ai.reduce((s, x) => s + x, 0) / ai.length,
        aiP99Ms: ai[Math.floor(ai.length * 0.99)],
        aiMaxMs: ai[ai.length - 1],
        aiOver2ms: ai.filter((x) => x > 2).length,
        aiOver5ms: ai.filter((x) => x > 5).length,
        aiOver16ms: ai.filter((x) => x > 16).length,
      },
    };
  }, rounds);

  if (cdp) {
    const { profile: pr } = await cdp.send('Profiler.stop');
    // Thời gian riêng theo hàm, chỉ trong cây con của Bot.update / TeamBrain.update
    const byId = new Map(pr.nodes.map((n) => [n.id, n]));
    const parent = new Map(); for (const n of pr.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
    const inAi = new Map();
    const isRoot = (n) => n.callFrame.functionName === 'update' && /ai\/(bot|teamBrain)\.ts/.test(n.callFrame.url);
    const under = (id) => { if (inAi.has(id)) return inAi.get(id); const n = byId.get(id); const p = parent.get(id); const r = isRoot(n) || (p !== undefined && under(p)); inAi.set(id, r); return r; };
    const self = {}; let tot = 0;
    for (let i = 0; i < pr.samples.length; i++) {
      const id = pr.samples[i]; const dt = (pr.timeDeltas[i + 1] ?? 0) / 1000;
      if (!under(id)) continue;
      const n = byId.get(id), f = n.callFrame;
      const k = `${f.functionName || '(anon)'} ${f.url.replace(/^.*\/src\//, '').replace(/\?.*$/, '')}:${f.lineNumber + 1}`;
      self[k] = (self[k] ?? 0) + dt; tot += dt;
    }
    {
      // Dọn rác (GC) rơi vào giữa lúc AI chạy: mẫu "(garbage collector)" kẹp giữa hai mẫu trong AI
      let run = 0, before = false; const runs = [];
      for (let i = 0; i < pr.samples.length; i++) {
        const id = pr.samples[i], dt = (pr.timeDeltas[i + 1] ?? 0) / 1000, name = byId.get(id).callFrame.functionName;
        if (name === '(garbage collector)') { run += dt; continue; }
        const ai = under(id);
        if (run > 0 && before && ai) runs.push(run);
        run = 0; before = ai;
      }
      runs.sort((a, b) => b - a);
      // Khoảng trống giữa hai mẫu liên tiếp trong AI (luồng bị hệ điều hành tạm dừng / máy bận việc khác)
      const gaps = [];
      for (let i = 1; i < pr.samples.length - 1; i++) { const dt = pr.timeDeltas[i + 1] / 1000; if (dt > 5 && under(pr.samples[i]) && under(pr.samples[i + 1])) gaps.push(dt); }
      gaps.sort((a, b) => b - a);
      console.log(`KHOẢNG TRỐNG LẤY MẪU GIỮA LÚC AI CHẠY: > 5 ms: ${gaps.length}, > 16 ms: ${gaps.filter((x) => x > 16).length}, lâu nhất: ${gaps.slice(0, 8).map((x) => x.toFixed(1)).join(' ')}`);
      console.log(`DỌN RÁC GIỮA LÚC AI CHẠY: ${runs.length} lần, tổng ${runs.reduce((a, b) => a + b, 0).toFixed(0)} ms, > 5 ms: ${runs.filter((x) => x > 5).length}, > 16 ms: ${runs.filter((x) => x > 16).length}, lâu nhất: ${runs.slice(0, 8).map((x) => x.toFixed(1)).join(' ')}`);
    }
    console.log(`
CPU AI (mẫu trình duyệt) tổng ${tot.toFixed(0)} ms — hàm tốn nhất (thời gian riêng):`);
    for (const [k, v] of Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(`  ${(100 * v / tot).toFixed(1).padStart(5)}%  ${v.toFixed(0).padStart(6)} ms  ${k}`);
  }
  if (out.prof) {
    const show = (o, title, per) => { console.log(title); for (const [k, v] of Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${(v / per).toFixed(4).padStart(8)} ms  ${k}`); };
    show(out.prof.all, `
PHƯƠNG THỨC (thời gian riêng, ms mỗi nhịp, ${out.prof.ticks} nhịp)`, out.prof.ticks);
    show(out.prof.spike, `
NHỊP NẶNG > 2 ms (${out.prof.spikes} nhịp, ms mỗi nhịp nặng)`, Math.max(1, out.prof.spikes));
    console.log('\nAI GỌI TÌM ĐƯỜNG (số lần · tổng ms · lâu nhất ms · số điểm TB)');
    for (const [k, v] of Object.entries(out.prof.callers ?? {}).sort((a, b) => b[1].ms - a[1].ms)) console.log(`  ${String(v.n).padStart(6)} · ${v.ms.toFixed(0).padStart(6)} · ${v.max.toFixed(1).padStart(6)} · ${(v.len / v.n).toFixed(1).padStart(5)}  ${k}`);
    show(out.prof.worst ?? {}, `
NHỊP NẶNG NHẤT ${out.prof.worstMs?.toFixed(1)} ms (vòng|giai đoạn|thời điểm ${out.prof.worstAt})`, 1);
  }
  if (out.counts.rounds !== rounds) throw new Error(`Only completed ${out.counts.rounds}/${rounds} rounds`);
  const stuckCount = Object.values(out.stuck).reduce((total, n) => total + n, 0);
  if (process.argv.includes('--json')) console.log('SIMJSON ' + JSON.stringify({ map: actualMap, stuckCount, metrics: out.metrics, preExec: out.preExec, counts: out.counts, lineups: out.metrics.lineupSuccess }));
  if (!quiet) console.log(out.log.join('\n'));
  console.log('\nLỐI CHƠI\n' + out.plays.join('\n'));
  console.log('\nKẾT QUẢ\n' + out.results.join('\n'));
  console.log('\nNGƯỜI MANG BOM CHẾT\n' + out.carrierLog.join('\n'));
  console.log('\nTẤN CÔNG CHẾT TRƯỚC KHI ẬP KHU (việc của nạn nhân ← vai của kẻ bắn)', out.preExec, '\n  khoảng cách (thập phân vị):', out.preExecDist.join(' '));
  const sorted = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join(', ');
  console.log('\nNƠI PHE TẤN CÔNG ĐI QUA (lượt bot-vòng)\n  ' + sorted(out.lanes));
  console.log('\nSỐ NGƯỜI CHẾT THEO GIAI ĐOẠN  Thủ:', JSON.stringify(out.defPhase), ' Công:', JSON.stringify(out.atkPhase));
  console.log('PHE THỦ CHẾT (giai đoạn: nơi [việc trạng thái] ← nơi kẻ bắn)');
  for (const [k, v] of Object.entries(out.defDeaths).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${v}  ${k}`);
  console.log('\nPHE THỦ ĐỨNG Ở ĐÂU LÚC 20 GIÂY\n  ' + sorted(out.holdAt));
  console.log('\nBOT KẸT (muốn đi mà không nhích > 4 giây)\n  ' + (sorted(out.stuck) || 'không có'));
  console.log('\nCHỈ SỐ');
  for (const [k, v] of Object.entries(out.metrics)) console.log(`  ${k.padEnd(20)} ${typeof v === 'number' ? (Number.isInteger(v) ? v : v.toFixed(3)) : v}`);
} finally {
  console.log(`\nLỖI (${errors.length})${errors.length ? '\n' + [...new Set(errors)].slice(0, 10).join('\n') : ''}`);
  await browser.close();
  await server.close();
}
process.exit(errors.length ? 1 : 0);
