// Chơi thật một Chiến Giáp (Đại Dịch) bằng chuột và phím trong trình duyệt: đánh một con quái đứng yên, chụp dải ảnh từng đòn, in sát thương và thời gian khung hình.
// node scripts/hero-play-check.mjs <blade|thunder|guardian> [tệp ảnh ra]
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [hero = 'blade', out = `production/qa/evidence/infection/${hero}-chem/choi_that.jpg`] = process.argv.slice(2);
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(60000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 500))); page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 500)); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
// Chuột thật của máy vẫn lọt vào trang khi khoá chuột: chặn lại và đếm, để góc nhìn không bị xoay giữa bài thử
await page.addInitScript(() => { window.__moves = 0; addEventListener('mousemove', (e) => { if (!window.__hold) return; window.__moves += Math.abs(e.movementX) + Math.abs(e.movementY); e.stopImmediatePropagation(); }, true); });
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' }); await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0); await page.waitForTimeout(1000);
await page.evaluate(() => { const g = window.__game; g.paused = false; g.inf.bots.update = () => {}; g.inf.rules.timeLeft = 0.05; });
await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
await page.evaluate((hero) => {
  const g = window.__game, r = g.inf.rules, p = g.player, s = r.get(p.id); s.role = 'hero'; s.hero = hero; s.boss = false; s.turnUntil = s.readyE = s.readyQ = s.activeE = s.activeQ = 0; p.team = 'blue'; p.alive = true; p.health = g.inf.maxHp(p); p.drawEnd = p.nextFire = 0; r.timeLeft = 170;
  p.pos.set(0, 0, -22.2); p.prevPos.copy(p.pos); p.yaw = Math.PI; p.pitch = 0;
  const z = g.chars.find((c) => c !== p), q = r.get(z.id); q.role = 'zombie'; q.cls = 'mutant'; q.boss = false; q.turnUntil = 0; z.team = 'orange'; z.alive = true; z.health = 90000; z.spawnProtectedUntil = 0; z.yaw = 0; window.__z = z;
  for (const c of g.chars) if (c !== p && c !== z) c.pos.set(30, 0, 30);
  window.__rec = null;
  const loop = () => { const R = window.__rec; if (R) { const k = g.inf.look(p), sw = k?.swing; R.dt.push(performance.now()); R.fx = Math.max(R.fx, g.infVisuals.heroes.active); if (R.n++ % R.every === 0 && R.pics.length < 10) { const c = document.createElement('canvas'); c.width = 384; c.height = 216; const x = c.getContext('2d'); x.drawImage(g.renderer.domElement, 0, 0, 384, 216); x.fillStyle = '#fff'; x.font = '14px sans-serif'; x.fillText(sw ? `${sw.skill ? 'E' : sw.heavy ? 'nặng' : 'thường'} ${(sw.step ?? 0) + 1} ${(sw.k / sw.hit).toFixed(2)}` : 'nghỉ', 6, 16); R.pics.push(c); } if (sw) R.kinds.add(sw.skill ? 'E' : sw.heavy ? 'nặng' : 'thường ' + sw.arm); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}, hero);
await page.waitForTimeout(1500);
await page.evaluate(() => { window.__hold = true; });
const rows = [];
const act = async (name, every, go, ms) => {
  await page.evaluate((every) => { const g = window.__game, z = window.__z, p = g.player; p.pos.set(0, 0, -22.2); p.prevPos.copy(p.pos); z.pos.set(0, 0, -20.7); z.prevPos.copy(z.pos); z.vel.set(0, 0, 0); z.health = 90000; window.__me = p.health; window.__rec = { n: 0, every, fx: 0, pics: [], dt: [], kinds: new Set() }; }, every);
  await go(); await page.waitForTimeout(ms);
  const r = await page.evaluate(() => { const g = window.__game, R = window.__rec; window.__rec = null; const s = document.createElement('canvas'); s.width = 3840; s.height = 216; const x = s.getContext('2d'); R.pics.forEach((c, i) => x.drawImage(c, i * 384, 0)); const d = R.dt.slice(1).map((t, i) => t - R.dt[i]).sort((a, b) => a - b); return { url: s.toDataURL('image/jpeg', 0.85), 'đòn': [...R.kinds].join(','), 'sát thương': 90000 - window.__z.health, 'mình mất máu': window.__me - g.player.health, 'đi được': +(g.player.pos.z + 22.2).toFixed(1), 'hiệu ứng nhiều nhất': R.fx, 'góc lệch': +(Math.abs(g.player.yaw - Math.PI) + Math.abs(g.player.pitch)).toFixed(3), 'chuột ngoài': window.__moves, 'số khung': d.length, 'khung giữa ms': +d[d.length >> 1].toFixed(1), 'khung lâu nhất ms': +d.at(-1).toFixed(1) }; });
  rows.push(r.url); delete r.url; console.log(name, JSON.stringify(r));
};
const mouse = (b) => async () => { await page.mouse.down({ button: b }); await page.waitForTimeout(60); await page.mouse.up({ button: b }); };
await page.mouse.move(640, 360); await page.mouse.click(640, 360); await page.waitForTimeout(1300);
await act('khởi động', 3, mouse('left'), 900);
await act('chuột trái', 3, mouse('left'), 1000);
await act('chuột phải', 5, mouse('right'), 1650);
await act('E', 4, () => page.keyboard.press('KeyE'), 1500);
if (hero === 'blade') await act('W rồi Q (không có quái chắn)', 2, async () => { await page.evaluate(() => { window.__z.pos.set(6, 0, -20); window.__z.prevPos.copy(window.__z.pos); }); await page.keyboard.down('KeyW'); await page.waitForTimeout(50); await page.keyboard.press('KeyQ'); await page.waitForTimeout(150); await page.keyboard.up('KeyW'); }, 700);
else await act('Q rồi bị cào', 4, async () => { await page.keyboard.press('KeyQ'); await page.evaluate(() => { const g = window.__game, z = window.__z; z.nextFire = z.drawEnd = 0; g.inf.attack(z, false); }); }, 1100);
await page.waitForTimeout(1500);
console.log('hiệu ứng còn lại sau khi nghỉ', await page.evaluate(() => window.__game.infVisuals.heroes.active + window.__game.infVisuals.shields.active));
const b = await page.evaluate(async (rows) => { const s = document.createElement('canvas'); s.width = 3840; s.height = 216 * rows.length; const x = s.getContext('2d'); for (const [i, u] of rows.entries()) { const im = new Image(); im.src = u; await im.decode(); x.drawImage(im, 0, i * 216); } return s.toDataURL('image/jpeg', 0.85); }, rows);
writeFileSync(out, Buffer.from(b.split(',')[1], 'base64'));
await browser.close(); await server.close(); process.exit();
