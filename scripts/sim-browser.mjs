// Mô phỏng trận bot đấu bot bằng logic game thật, không vẽ hình (docs/AI_BOT_SPEC.md §10.5, §13).
// Chạy: npm run sim -- [số vòng=10]
// Tự mở máy chủ Vite (chế độ dev để có window.__game), mở Chromium headless, gọi game.tick trực tiếp
// 60 lần/giây-game; nhân vật của người chơi do một bot điều khiển (5 đấu 5 toàn bot). In nhật ký câu báo + hạ gục, kết quả từng vòng,
// thời gian AI mỗi nhịp (trung bình / p99) và các chỉ số hành vi.
import { createServer } from 'vite';
import { chromium } from 'playwright';

const rounds = Number(process.argv[2] ?? 10);
const quiet = process.argv.includes('--quiet');

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}\n${e.stack}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 30000 });
  await page.click('#play');
  await page.waitForTimeout(300);

  const out = await page.evaluate(async (rounds) => {
    const g = window.__game;
    g.running = false;
    // Người chơi thật được một bot điều khiển (đủ 5 đấu 5, cả hai đội đều là bot)
    const BotClass = g.bots[0].constructor;
    g.playerControl = () => {};
    g.player.isPlayer = false;
    g.bots.push(new BotClass(g.player, g.settings.difficulty, g.brains[g.player.team]));
    // Tỉ lệ trúng đầu tính theo phát trúng (không tính lựu / lửa)
    const hits = { all: 0, head: 0 };
    const ad = g.applyDamage.bind(g);
    g.applyDamage = (att, vic, def, base, pen, group, ...rest) => {
      if (att !== vic && att.team !== vic.team && def.slot !== 'grenade') { hits.all++; if (group === 'head') hits.head++; }
      return ad(att, vic, def, base, pen, group, ...rest);
    };
    const log = [];
    const at = () => `${g.match.round}|${g.match.roundElapsed.toFixed(1).padStart(5)}s`;
    for (const t of ['blue', 'orange']) g.brains[t].onSay = (c, text) => log.push(`${at()} [${t}] ${c.name}: ${text}`);
    const origKill = g.hud.kill.bind(g.hud);
    g.hud.kill = (k, v, w, head, ...rest) => { log.push(`${at()} KILL ${k?.name ?? '?'} → ${v.name} (${w}${head ? ', đầu' : ''})`); return origKill(k, v, w, head, ...rest); };

    // Đo thời gian AI (tầng bot + tầng đội) mỗi nhịp
    const BotP = g.bots[0].constructor.prototype, TeamP = g.brains.blue.constructor.prototype;
    let cur = 0;
    const wrap = (P, name) => { const f = P[name]; P[name] = function (...a) { const s = performance.now(); const r = f.apply(this, a); cur += performance.now() - s; return r; }; };
    wrap(BotP, 'update'); wrap(TeamP, 'update');
    // Phản xạ thực tế: thời điểm phát hiện → được bắn
    const reacts = [];
    const acq = BotP.acquire;
    BotP.acquire = function (w, e) { acq.call(this, w, e); reacts.push(this.reactAt - w.time); };

    const ai = [];
    const results = [];
    const st = { moveSamples: 0, angleAims: 0, headshots: 0, kills: 0, plantedRounds: 0, plays: [] };
    const start = g.match.round;
    let lastScore = '';
    let ticks = 0;
    while (g.match.round < start + rounds && g.match.phase !== 'over' && ticks < 60 * 60 * 3 * rounds) {
      if (g.match.phase === 'live' && g.match.roundElapsed < 1 / 30) st.plays.push(`${g.match.round}: ${g.brains.blue.side}=${g.brains.blue.play} / ${g.brains.orange.side}=${g.brains.orange.play}`);
      cur = 0;
      g.running = true;
      g.tick(1 / 60);
      g.running = false;
      ai.push(cur);
      ticks++;
      if (ticks % 30 === 0) for (const b of g.bots) if (b.c.alive && b.state === 'move') { st.moveSamples++; if (b.angleAim) st.angleAims++; }
      const sc = `${g.match.score.blue}-${g.match.score.orange}`;
      if (sc !== lastScore) {
        lastScore = sc;
        const r = g.match.lastRound;
        if (r) { results.push(`Vòng ${g.match.round}: ${r.winnerSide === 'attack' ? 'Tấn công' : 'Phòng thủ'} thắng (${r.reason}), bom ${r.bombPlanted ? 'ĐÃ đặt' : 'chưa đặt'} — ${sc}`); if (r.bombPlanted) st.plantedRounds++; }
      }
      if (ticks % 600 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    for (const c of g.chars) { st.kills += c.kills; st.headshots += c.headshots; }
    ai.sort((a, b) => a - b);
    reacts.sort((a, b) => a - b);
    return {
      log, results, plays: st.plays,
      metrics: {
        rounds: results.length,
        plantRate: results.length ? st.plantedRounds / results.length : 0,
        headshotHitRate: hits.all ? hits.head / hits.all : 0,
        headshotKillRate: st.kills ? st.headshots / st.kills : 0,
        meanReactionMs: reacts.length ? 1000 * reacts.reduce((s, x) => s + x, 0) / reacts.length : 0,
        angleCheckShare: st.moveSamples ? st.angleAims / st.moveSamples : 0,
        aiAvgMs: ai.reduce((s, x) => s + x, 0) / ai.length,
        aiP99Ms: ai[Math.floor(ai.length * 0.99)],
        aiMaxMs: ai[ai.length - 1],
      },
    };
  }, rounds);

  if (!quiet) console.log(out.log.join('\n'));
  console.log('\nLỐI CHƠI\n' + out.plays.join('\n'));
  console.log('\nKẾT QUẢ\n' + out.results.join('\n'));
  console.log('\nCHỈ SỐ');
  for (const [k, v] of Object.entries(out.metrics)) console.log(`  ${k.padEnd(16)} ${typeof v === 'number' ? (Number.isInteger(v) ? v : v.toFixed(3)) : v}`);
} finally {
  console.log(`\nLỖI (${errors.length})${errors.length ? '\n' + [...new Set(errors)].slice(0, 10).join('\n') : ''}`);
  await browser.close();
  await server.close();
}
process.exit(errors.length ? 1 : 0);
