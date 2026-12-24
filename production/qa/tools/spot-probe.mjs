// QA: soi 1 điểm trên map — tên khu, ô nav đi được không, đi được sang 8 hướng (2 m) không.
// node production/qa/tools/spot-probe.mjs <map> x z [x z ...]
import { createServer } from 'vite'; import { chromium } from 'playwright';
const [map, ...nums] = process.argv.slice(2); const pts = []; for (let i = 0; i < nums.length; i += 2) pts.push([+nums[i], +nums[i + 1]]);
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
let browser; for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel }); break; } catch {} }
const page = await browser.newPage();
await page.addInitScript((m) => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m })), map);
await page.route('**/src/main.ts*', (r) => r.fulfill({ contentType: 'text/javascript', body: `import { Game, DEFAULT_SETTINGS } from './game/game.ts';
Game.prototype.frame = Game.prototype.prewarm = () => {}; Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
window.__game = new Game(document.getElementById('game'), { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('diem-nong-settings')) });` }));
await page.goto(server.resolvedUrls.local[0] + 'play/'); await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
console.log(JSON.stringify(await page.evaluate((pts) => { const g = window.__game, n = g.nav; return pts.map(([x, z]) => {
  const y = undefined; const dirs = [];
  for (let a = 0; a < 8; a++) { const tx = x + 2 * Math.cos(a * Math.PI / 4), tz = z + 2 * Math.sin(a * Math.PI / 4); let ok; try { ok = n.walkable(x, z, tx, tz, y, y); } catch (e) { ok = 'err ' + e.message; } dirs.push(ok ? 1 : 0); }
  let cell; try { cell = n.cellOf(x, z); } catch { cell = '?'; }
  return { x, z, y, place: g.brains.blue.placeName(x, z), cell, walk8: dirs.join('') }; }); }, pts), null, 1));
await browser.close(); await server.close();
