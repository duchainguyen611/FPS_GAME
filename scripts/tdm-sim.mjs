// Đấu đội: 16 bot đấu trọn trận bằng logic game thật, không vẽ hình. Đo cân bằng hai khu (mục 5, 8 của đặc tả).
// Hạt giống cố định theo số trận; mỗi hạt giống chạy hai lượt, lượt sau đội Xanh đổi khu.
// Chạy: node scripts/tdm-sim.mjs [số hạt giống=5] [hạt giống đầu=1]
import { createServer } from 'vite';
import { chromium } from 'playwright';
const seeds = Number(process.argv[2] ?? 5), first = Number(process.argv[3] ?? 1);
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); break; } catch { /* thử tiếp */ }
}
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('LỖI', e.stack));
await page.route('**/src/main.ts*', (route) => route.fulfill({ contentType: 'text/javascript', body: `
  import { Game, DEFAULT_SETTINGS } from './game/game.ts';
  Game.prototype.frame = Game.prototype.prewarm = () => {};
  Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
  window.__game = new Game(document.getElementById('game'), { ...DEFAULT_SETTINGS });` }));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
page.setDefaultTimeout(0);
const all = [];
for (let seed = first; seed < first + seeds; seed++) for (const side of ['defend', 'attack']) {
  const r = await page.evaluate(({ seed, side }) => {
    let s = seed * 7919;
    Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const g = window.__game;
    document.body.style.display = 'none';
    g.presentRoundStart = () => {};
    g.settings.dmSide = side;
    g.startTeamDeathmatch();
    g.humans = []; g.player.human = g.player.isPlayer = false;
    g.bots.push(g.brains[g.player.team].createBot(g.player, g.botDifficulty));
    g.running = false;
    const ms = [], slow = []; let firstKill = 0, half = null, spawnDeaths = 0; const spawnAt = new Map(), was = new Map();
    const at = g.match.sideOf.blue === 'attack' ? 'blue' : 'orange', de = at === 'blue' ? 'orange' : 'blue';
    while (g.match.phase !== 'over' && ms.length < 60 * 760) {
      const t = performance.now(); g.tick(1 / 60); ms.push(performance.now() - t);
      if (ms.at(-1) > 100) slow.push(`${g.match.phase} ${g.match.roundElapsed.toFixed(1)}s: ${ms.at(-1).toFixed(0)}ms (tìm đường ${(g.nav.spentMs ?? 0).toFixed(0)}ms)`);
      const e = g.match.roundElapsed;
      if (!firstKill && g.match.score.blue + g.match.score.orange) firstKill = e;
      if (half === null && g.match.phase === 'live' && e >= 360) half = { a: g.match.score[at], d: g.match.score[de] };
      for (const c of g.chars) { if (c.alive && !was.get(c.id)) spawnAt.set(c.id, g.time); if (!c.alive && was.get(c.id) && g.time - spawnAt.get(c.id) < 4) spawnDeaths++; was.set(c.id, c.alive); }
    }
    ms.sort((a, b) => a - b);
    const kills = g.chars.reduce((n, c) => n + c.kills, 0);
    return { seed, blue: side, xanh: g.match.score.blue, cam: g.match.score.orange, attack: g.match.score[at], defend: g.match.score[de], half, winner: g.match.matchWinner ? g.match.sideOf[g.match.matchWinner] : 'hòa', kills, firstKill: +firstKill.toFixed(1), spawnDeaths, tickMs: +(ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(2), p99: +ms[Math.floor(ms.length * 0.99)].toFixed(1), max: +ms.at(-1).toFixed(1), slow };
  }, { seed, side });
  all.push(r);
  console.log(JSON.stringify(r));
}
const n = all.length, w = (x) => all.filter((r) => r.winner === x).length;
const a = all.reduce((t, r) => t + r.attack, 0), d = all.reduce((t, r) => t + r.defend, 0);
console.log(`Khu Tấn công thắng ${w('attack')}/${n}, khu Phòng thủ ${w('defend')}/${n}, hòa ${w('hòa')}; mạng ${a} - ${d} (${(a / (a + d) * 100).toFixed(1)}% khu Tấn công)`);
await browser.close(); await server.close();
