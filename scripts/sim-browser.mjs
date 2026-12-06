// Mô phỏng trận bot đấu bot bằng logic game thật, không vẽ hình (docs/AI_BOT_SPEC.md §10.5, §13).
// Chạy: npm run sim -- [số vòng=10] [--map=sai_gon]
// Tự mở máy chủ Vite (chế độ dev để có window.__game), mở Chromium headless, gọi game.tick trực tiếp
// 60 lần/giây-game; nhân vật của người chơi do một bot điều khiển (5 đấu 5 toàn bot). In nhật ký câu báo + hạ gục, kết quả từng vòng,
// thời gian AI mỗi nhịp (trung bình / p99) và các chỉ số hành vi.
import { createServer } from 'vite';
import { chromium } from 'playwright';

const rounds = Number(process.argv[2] ?? 10);
const quiet = process.argv.includes('--quiet');
// Bản đồ: --map=pho_cho | ha_noi | sai_gon (mặc định: bản đồ đang chọn trong cài đặt)
const mapArg = process.argv.find((a) => a.startsWith('--map='))?.slice(6);

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}\n${e.stack}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  if (mapArg) await page.addInitScript((m) => {
    const k = 'diem-nong-settings';
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), map: m }));
  }, mapArg);
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForTimeout(300);

  const out = await page.evaluate(async (rounds) => {
    const g = window.__game;
    g.running = false;
    // Người chơi thật được một bot điều khiển (đủ 5 đấu 5, cả hai đội đều là bot).
    // Chạy lại sau mỗi trận mới (startMatch tạo lại bot và não đội).
    const BotClass = g.bots[0].constructor;
    const log = [];
    const at = () => `${g.match.round}|${g.match.roundElapsed.toFixed(1).padStart(5)}s`;
    const setup = () => {
      g.running = false;
      g.humans = []; // không còn người thật: nhân vật người chơi do bot điều khiển
      g.player.human = false;
      g.player.isPlayer = false;
      g.bots.push(new BotClass(g.player, g.settings.difficulty, g.brains[g.player.team]));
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
    let lastScore = '';
    let ticks = 0;
    let played = 0;
    let endAt = 0;
    while (played < rounds && ticks < 60 * 60 * 3 * rounds) {
      if (g.match.phase === 'over') { g.startMatch(); setup(); lastScore = ''; }
      if (g.match.phase === 'live' && execAt === null && attackBrain().executeAt !== null) { execAt = g.match.roundElapsed; execTimes.push(execAt); }
      if (g.match.phase === 'live' && g.match.roundElapsed < 1 / 30) st.plays.push(`${g.match.round}: ${g.brains.blue.side}=${g.brains.blue.play} / ${g.brains.orange.side}=${g.brains.orange.play}`);
      cur = 0;
      g.running = true;
      g.tick(1 / 60);
      g.running = false;
      ai.push(cur);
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
          const why = !b.c.alive ? 'chết' : g.time > prev.job.until ? 'hết hạn' : !prev.job.lineup ? 'bỏ điểm ném' : !b.c.grenades.includes(prev.job.type) ? 'mất lựu' : 'khác';
          lineupDrops[why] = (lineupDrops[why] ?? 0) + 1;
          if (lineupDropLog.length < 25) lineupDropLog.push(`${l?.purpose ?? prev.purpose} ${why} cách ${prev.dist.toFixed(1)}m trạng thái ${prev.state}`);
        }
        if (cur && (!prev || prev.job !== cur)) lineupWatch.set(b, { job: cur, purpose: cur.lineup.purpose, thrown: false, dist: 0, state: '' });
        else if (!cur) lineupWatch.delete(b);
        const wv = lineupWatch.get(b);
        if (wv && cur?.lineup) { wv.dist = Math.hypot(b.c.pos.x - cur.lineup.from.x, b.c.pos.z - cur.lineup.from.z); wv.state = b.state; }
      }
      if (ticks % 30 === 0) for (const b of g.bots) if (b.c.alive && b.state === 'move') { st.moveSamples++; if (b.angleAim) st.angleAims++; }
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
        execAt = null; carrierDead = false; carrierNote = '';
      }
      if (ticks % 600 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    for (const c of g.chars) { st.kills += c.kills; st.headshots += c.headshots; }
    ai.sort((a, b) => a - b);
    reacts.sort((a, b) => a - b);
    return {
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
      },
    };
  }, rounds);

  if (process.argv.includes('--json')) console.log('SIMJSON ' + JSON.stringify({ metrics: out.metrics, preExec: out.preExec, counts: out.counts, lineups: out.metrics.lineupSuccess }));
  if (!quiet) console.log(out.log.join('\n'));
  console.log('\nLỐI CHƠI\n' + out.plays.join('\n'));
  console.log('\nKẾT QUẢ\n' + out.results.join('\n'));
  console.log('\nNGƯỜI MANG BOM CHẾT\n' + out.carrierLog.join('\n'));
  console.log('\nTẤN CÔNG CHẾT TRƯỚC KHI ẬP KHU (việc của nạn nhân ← vai của kẻ bắn)', out.preExec, '\n  khoảng cách (thập phân vị):', out.preExecDist.join(' '));
  console.log('\nCHỈ SỐ');
  for (const [k, v] of Object.entries(out.metrics)) console.log(`  ${k.padEnd(20)} ${typeof v === 'number' ? (Number.isInteger(v) ? v : v.toFixed(3)) : v}`);
} finally {
  console.log(`\nLỖI (${errors.length})${errors.length ? '\n' + [...new Set(errors)].slice(0, 10).join('\n') : ''}`);
  await browser.close();
  await server.close();
}
process.exit(errors.length ? 1 : 0);
