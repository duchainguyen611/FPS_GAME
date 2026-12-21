// Đo chỗ giao tranh trên map: cho bot đấu bot (logic game thật, không vẽ hình) và ghi vị trí mọi phát súng trúng người
// và mọi lần hạ gục (cả người bắn lẫn người ngã). Ghi ra production/qa/combat-heat/<map>.json để chọn chỗ cắm cờ ít giao tranh.
// Chạy: node scripts/combat-heat.mjs <map> [số vòng=12]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const map = process.argv[2];
const rounds = Number(process.argv[3] ?? 12);
if (!map) throw new Error('cần tên map: hue | ha_noi | sai_gon | da_nang');
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); break; } catch { /* thử tiếp */ }
}
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript((m) => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
  await page.route('**/src/main.ts*', (route) => route.fulfill({
    contentType: 'text/javascript',
    body: `
      import { Game, DEFAULT_SETTINGS } from './game/game.ts';
      Game.prototype.frame = Game.prototype.prewarm = () => {};
      Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
      const settings = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('diem-nong-settings') || '{}') };
      window.__game = new Game(document.getElementById('game'), settings);
    `,
  }));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.evaluate(() => {
    const g = window.__game;
    document.body.style.display = 'none';
    g.presentRoundStart = () => {};
    const startRound = g.startRound.bind(g);
    g.startRound = () => {
      if (g.humans.length) {
        g.humans = [];
        g.player.human = g.player.isPlayer = false;
        g.bots.push(g.brains[g.player.team].createBot(g.player, g.botDifficulty));
      }
      startRound();
    };
    g.startMatch();
  });
  const actual = await page.evaluate(() => window.__game.map.id);
  if (actual !== map) throw new Error(`Muốn ${map}, nạp ${actual}`);
  const out = await page.evaluate(async (rounds) => {
    const g = window.__game;
    const hits = [], kills = [];
    const ad = g.applyDamage.bind(g);
    g.applyDamage = (att, vic, ...rest) => {
      if (att && att !== vic && att.team !== vic.team) hits.push([+att.pos.x.toFixed(1), +att.pos.z.toFixed(1), +vic.pos.x.toFixed(1), +vic.pos.z.toFixed(1)]);
      return ad(att, vic, ...rest);
    };
    const kf = g.kill.bind(g);
    g.kill = (att, vic, ...rest) => {
      kills.push([att ? +att.pos.x.toFixed(1) : null, att ? +att.pos.z.toFixed(1) : null, +vic.pos.x.toFixed(1), +vic.pos.z.toFixed(1)]);
      return kf(att, vic, ...rest);
    };
    let played = 0, last = '', ticks = 0;
    while (played < rounds && ticks < 60 * 60 * 3 * rounds) {
      if (g.match.phase === 'over') g.startMatch();
      g.running = true; g.tick(1 / 60); g.running = false; ticks++;
      const sc = `${g.match.score.blue}-${g.match.score.orange}`;
      if (sc !== last) { if (sc !== '0-0') played++; last = sc; }
      if (ticks % 600 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    return { rounds: played, hits, kills };
  }, rounds);
  mkdirSync('production/qa/combat-heat', { recursive: true });
  writeFileSync(`production/qa/combat-heat/${map}.json`, JSON.stringify(out));
  console.log(`${map}: ${out.rounds} vòng, ${out.hits.length} phát trúng, ${out.kills.length} hạ gục`);
} finally { await browser.close(); await server.close(); }
