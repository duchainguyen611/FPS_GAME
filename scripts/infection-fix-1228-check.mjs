// Kiểm trong game thật các sửa đổi Đại Dịch 2026-12-28: số sát thương, huy hiệu hạ Chiến Giáp, biến hình lúc dính ký sinh, radar, hốc cạnh đài.
// Chạy: node scripts/infection-fix-1228-check.mjs <thư mục ảnh>
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[2] ?? 'production/qa/evidence/infection/fix-2026-12-28';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(90000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 500)));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const g = window.__game, m = g.inf, r = m.rules;
  g.paused = true; m.bots.update = () => {};
  window.__reset = () => { for (const s of r.all()) Object.assign(s, { role: 'human', hero: null, boss: false, cls: 'mutant', nextCls: 'mutant', turnUntil: 0, respawnAt: 0, serum: true, offer: false, markUntil: 0, immuneUntil: 0, readyE: 0 });
    r.phase = 'active'; r.timeLeft = 170; r.heroOpened = false; m.clearTemp(); g.spotted.blue.clear(); g.spotted.orange.clear();
    g.chars.forEach((c, i) => { c.alive = true; m.makeHuman(c); c.health = 100; c.drawEnd = c.nextFire = 0; c.vel.set(0, 0, 0); c.pos.set(-30 + i * 1.5, 0, 32.3); c.prevPos.copy(c.pos); c.pitch = 0; c.yaw = Math.PI; c.onGround = true; }); };
  window.__as = (c, f) => { const s = m.slot(c); if (['guardian', 'blade', 'thunder'].includes(f)) { s.role = 'hero'; s.hero = f; s.serum = false; m.makeHero(c); } else { s.role = 'zombie'; s.boss = f === 'boss'; s.cls = s.nextCls = f; m.makeZombie(c, false); } c.drawEnd = c.nextFire = 0; };
  window.__at = (c, x, z, yaw = 0) => { c.pos.set(x, 0, z); c.prevPos.copy(c.pos); c.yaw = yaw; c.pitch = 0; c.vel.set(0, 0, 0); c.onGround = true; };
  /** Luật + HUD, không chạy bot và di chuyển. */
  window.__go = (sec) => { for (let i = Math.round(sec * 60); i > 0; i--) { g.time += 1 / 60; m.tick(1 / 60); g.render(1, 1 / 60); } };
});
const ev = (f, a) => page.evaluate(f, a), shot = (n) => page.screenshot({ path: `${dir}/${n}.png` });
// 1. Bắn: 2 phát thân, 1 phát đầu
await ev(async () => { const { WEAPONS } = await import('/src/game/weapons.ts'); const g = window.__game, m = g.inf, p = g.player, z = g.chars.find((c) => c !== p); window.__reset(); window.__at(p, 0, -16); window.__as(z, 'mutant'); window.__at(z, 0, -20.5, Math.PI); window.__z = z; window.__go(0.1); m.damage(p, z, WEAPONS.m4a4, 33, 0.7, 'chest', 5, false); window.__go(0.1); m.damage(p, z, WEAPONS.m4a4, 33, 0.7, 'head', 5, false); window.__go(0.1); });
console.log('số sát thương:', await ev(() => [...document.querySelectorAll('#inf-hud .vd-amount')].map((e) => `${e.textContent}${e.classList.contains('head') ? ' (đầu)' : ''} ${e.style.visibility}`)));
await shot('so_sat_thuong_ban');
// 2. Quái hạ Chiến Giáp: số + huy hiệu
await ev(() => { const g = window.__game, p = g.player, o = g.chars.find((c) => c !== p); window.__reset(); window.__as(p, 'boss'); window.__at(p, 0, -16); window.__as(o, 'guardian'); window.__at(o, 0, -18, Math.PI); o.health = 900; window.__go(0.2); window.__log = []; const add = g.infHud.hits.add; g.infHud.hits.add = function (...a) { window.__log.push(a[1]); return add.apply(this, a); }; g.inf.attack(p, false); window.__go(0.2); });
console.log('huy hiệu:', await ev(() => { const b = document.querySelector('.inf-badge'); return [b.hidden, b.querySelector('strong').textContent, b.querySelector('img')?.src.split('/').pop(), b.querySelector('img')?.naturalWidth]; }), 'số:', await ev(() => window.__log));
await shot('huy_hieu_ha_chien_giap');
// 3. Tầm trúng: đứng cách bao xa (tim tới tim) còn trúng
console.log('tầm trúng tim tới tim:', JSON.stringify(await ev(() => { const g = window.__game, p = g.player, o = g.chars.find((c) => c !== p), out = {}; for (const f of ['mutant', 'boss', 'guardian', 'blade', 'thunder']) for (const heavy of [false, true]) { let far = 0; for (let d = 0.9; d < 4; d += 0.05) { window.__reset(); const hero = !['mutant', 'boss'].includes(f); window.__as(p, f); window.__at(p, 0, -16); if (hero) window.__as(o, 'mutant'); window.__at(o, 0, -16 - d, Math.PI); const hp = o.health; g.inf.attack(p, heavy); for (let i = 0; i < 80; i++) { g.time += 1 / 60; g.inf.landSwings(); } const s = g.inf.slot(o); if (hero ? o.health < hp : !s.serum) far = d; } out[f + (heavy ? '+' : '')] = +far.toFixed(2); } return out; })));
// 4. Dính ký sinh rồi bấm E, chọn Hộ Vệ
await ev(() => { const g = window.__game, m = g.inf, p = g.player, z = g.chars.find((c) => c !== p); window.__reset(); window.__at(p, 0, -16); for (const c of g.chars) if (c !== p) window.__as(c, 'mutant'); window.__at(z, 0, -28); m.slot(p).serum = false; window.__go(0.05); m.rules.expose(z.id, p.id); g.infectionPanelInput({ wasPressed: (k) => k === 'KeyE', isDown: () => false, wasClicked: () => false, wasRightClicked: () => false, rawPressed: () => false }); window.__go(0.1); });
console.log('dính dấu:', await ev(() => { const g = window.__game, m = g.inf; return [m.marked(g.player), m.slot(g.player).offer, g.infHud.panel]; })); await shot('ky_sinh_bang_chon');
await ev(() => { window.__game.infHud.chooseHero(1); window.__go(6); });
console.log('sau 6 giây:', await ev(() => { const g = window.__game, s = g.inf.slot(g.player); return [s.role, s.hero, g.inf.marked(g.player)]; }));
// 5. Radar: đồng đội (bot) thấy, mình không thấy
for (const side of ['human', 'mutant']) { await ev((side) => { const g = window.__game, m = g.inf, p = g.player, [a, b, d] = g.chars.filter((c) => c !== p); window.__reset(); window.__at(p, 4, -17, Math.PI); if (side === 'mutant') { window.__as(p, 'mutant'); window.__as(a, 'mutant'); } else { window.__as(b, 'mutant'); } window.__at(a, -4, -17, Math.PI / 2 * 0 ); window.__at(b, -4, -21, 0); window.__at(d, 20, 5); g.infHud.close(); g.humanSightAt = -9; g.simulate = null;
  m.tick = () => {}; const b2 = g.bots; g.bots = []; const vis = g.running; g.tick(1 / 60); g.bots = b2; delete m.tick; g.render(1, 1 / 60); window.__ids = [p.id, a.id, b.id]; }, side);
  console.log('radar', side, await ev(() => { const g = window.__game, t = g.player.team; return { phe: t, thấy: [...g.spotted[t].keys()], 'mình,bạn,địch': window.__ids }; })); await shot(`radar_${side}`); }
// 6. Đi ra khỏi hốc bằng đúng vật lý di chuyển
console.log('ra khỏi hốc:', await ev(() => { const g = window.__game, p = g.player; window.__reset(); window.__at(p, -8.9, 27.2); for (const [x, z] of [[-9.2, 25.55], [-12.4, 25.5]]) for (let i = 0; i < 180; i++) { const dx = x - p.pos.x, dz = z - p.pos.z, l = Math.hypot(dx, dz); if (l < 0.15) break; p.move(dx / l, dz / l, false, 1 / 60, g.boxes); } return [p.pos.x.toFixed(2), p.pos.z.toFixed(2)]; }));
await browser.close(); await server.close();
