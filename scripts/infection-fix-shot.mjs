// Ảnh soi các sửa đổi Đại Dịch 2026-12-27: mắt Quái Trùm, xác Chiến Giáp, biến hình và kỹ năng ở góc nhìn thứ nhất / thứ ba.
// Chạy: node scripts/infection-fix-shot.mjs <thư mục ra> [boss,hero,morph,skill,throw,prep,buff]
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[2] ?? 'production/qa/evidence/infection/fix-2026-12-27', only = (process.argv[3] ?? 'boss,hero,morph,skill,throw,prep,buff').split(',');
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(90000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 500)));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(2500);
/** Dừng đồng hồ của game: tự bước từng nhịp rồi vẽ, ảnh nào cũng đúng thời điểm. */
await page.evaluate(() => {
  const g = window.__game, m = g.inf, r = m.rules;
  g.paused = true; m.bots.update = () => {}; r.maxStill = true;
  window.__reset = () => { for (const s of r.all()) Object.assign(s, { role: 'human', hero: null, boss: false, cls: 'mutant', turnUntil: 0, respawnAt: 0, serum: true, offer: false, level: 1, infections: 0, readyE: 0, activeE: 0, readyQ: 0, activeQ: 0, markUntil: 0 });
    r.phase = 'active'; r.timeLeft = 170; r.heroOpened = false; m.clearTemp(); g.infVisuals.clearMorphs(); g.grenades.clear(); g.infHud.close(); g.infHud.veil.innerHTML = ''; g.infHud.endCast(); window.__acc = 0; m.lastSwing.clear(); m.lastCast.clear(); m.formedAt.clear(); g.deathCam.id = -1;
    g.chars.forEach((c, i) => { c.alive = true; c.team = 'blue'; m.makeHuman(c); c.health = 100; c.drawEnd = c.nextFire = 0; c.pitch = 0; c.vel.set(0, 0, 0); c.pos.set(-30 + i * 1.5, 0, 34); c.prevPos.copy(c.pos); }); };
  window.__as = (c, form) => { const s = m.slot(c); if (['guardian', 'blade', 'thunder'].includes(form)) { s.role = 'hero'; s.hero = form; m.makeHero(c); m.formedAt.clear(); } else if (form !== 'human') { s.role = 'zombie'; s.boss = form === 'boss'; s.cls = s.nextCls = form; m.makeZombie(c, false); } c.drawEnd = c.nextFire = 0; };
  window.__at = (c, x, z, yaw = 0, pitch = 0) => { c.pos.set(x, 0, z); c.prevPos.copy(c.pos); c.yaw = yaw; c.pitch = pitch; c.vel.set(0, 0, 0); c.onGround = true; };
  window.__go = (sec) => { for (let i = Math.round(sec * 60); i > 0; i--) { g.time += 1 / 60; g.simulate ? 0 : 0; r.time += 1 / 60; m.landSwings(); m.updateThrows(1 / 60); m.updateSpeeds(); g.render(1, 1 / 60); } };
  /** Hoạt ảnh CSS theo giờ của game đang dừng. */
  window.__css = (t) => { window.__acc += t * 1000; for (const el of document.querySelectorAll('.inf-morph, .inf-cast')) for (const a of el.getAnimations({ subtree: true })) { a.pause(); const T = a.effect.getComputedTiming(); a.currentTime = Math.min(window.__acc, T.endTime === Infinity ? 1e9 : T.endTime - 0.01); } };
});
export const shot = (n, o = {}) => page.screenshot({ path: `${dir}/${n}.png`, ...o });
const ev = (f, a) => page.evaluate(f, a);
if (only.includes('boss')) {
  await ev(() => { const g = window.__game, p = g.player; window.__reset(); window.__as(p, 'boss'); window.__at(p, 0, -27, Math.PI); const o = g.chars.filter((c) => c !== p); window.__at(o[0], 0.8, -23, 0); window.__at(o[1], -3, -14, 0); window.__at(o[2], 3, -6, 0); window.__at(o[3], 14, 14, 0); window.__as(o[4], 'mutant'); window.__at(o[4], -1.6, -23, 0); window.__go(0.3); });
  await shot('boss_mat');
  await ev(() => { const g = window.__game, o = g.chars.filter((c) => c !== g.player); window.__at(g.player, 0, -31, Math.PI); g.player.team = 'blue'; const s = g.inf.slot(g.player); s.role = 'human'; s.boss = false; window.__as(o[5], 'boss'); window.__at(o[5], 0.9, -27.4, 0); window.__at(o[0], -0.4, -27.4, 0); window.__go(0.3); });
  await shot('boss_ngoai');
}
if (only.includes('hero')) {
  for (const h of ['guardian', 'thunder']) {
    await ev((h) => { const g = window.__game, m = g.inf, p = g.player, o = g.chars.filter((c) => c !== p); window.__reset(); window.__at(p, 0, -28, Math.PI, -0.15); window.__as(o[0], h); window.__at(o[0], 0, -24.5, 0); window.__as(o[1], 'boss'); window.__at(o[1], 1.6, -23.5, 0); window.__go(0.2); o[0].health = 0; m.rules.heroDown(o[0].id, o[1].id); m.flush(); window.__go(0.45); }, h);
    await shot(`xac_${h}_1`); await ev(() => window.__go(1.5)); await shot(`xac_${h}_2`);
  }
}
if (only.includes('morph')) {
  for (const [n, kind] of [['giap', 'hero'], ['nhiem', 'infect'], ['chung', 'form']]) for (const self of [false, true]) {
    await ev(([kind, self]) => { const g = window.__game, m = g.inf, r = m.rules, p = g.player, o = g.chars.filter((c) => c !== p); window.__reset(); window.__at(p, 0, -28, Math.PI, -0.05); window.__at(o[0], 0, -24.3, 0); window.__as(o[1], 'boss'); window.__at(o[1], 9, -20, 0);
      const c = self ? p : o[0], s = m.slot(c); window.__go(0.1); if (kind === 'hero') { s.offer = true; r.offerUntil = r.time + 99; r.chooseHero(c.id, 'guardian'); } else if (kind === 'infect') { s.serum = false; r.claw(o[1].id, c.id); } else { r.infect(m.slot(o[1]), s, 'claw'); m.flush(); window.__go(0.2); r.chooseClass(c.id, 'frenzy'); } m.flush(); g.infHud.close(); window.__css(0); }, [kind, self]);
    for (const [i, t] of [0.2, 0.25, 0.3, 0.3].entries()) { await ev((t) => { window.__go(t); window.__css(t); }, t); await shot(`bien_${n}_${self ? 'g1' : 'g3'}_${i + 1}`); }
  }
}
if (only.includes('skill')) {
  for (const f of (process.argv[4] ?? 'boss,mutant,armored,shade,healer,mist,ape,frenzy').split(',')) for (const self of [false, true]) {
    await ev(([f, self]) => { const g = window.__game, m = g.inf, p = g.player, o = g.chars.filter((c) => c !== p); window.__reset(); window.__at(p, 0, -28, Math.PI, -0.05); window.__at(o[0], 0, -24, 0); const c = self ? p : o[0]; window.__as(c, f); if (self) window.__at(o[0], 0, -12, 0); window.__go(0.3); if (m.throws(c)) { m.holdBomb(c); window.__go(0.4); } m.skill(c, 'E'); if (f === 'ape') { c.jumpCount++; c.pos.y = 0; } window.__css(0); }, [f, self]);
    for (const [i, t] of [0.12, 0.2, 0.5].entries()) { await ev((t) => { window.__go(t); window.__css(t); }, t); await shot(`skill_${f}_${self ? 'g1' : 'g3'}_${i + 1}`); }
  }
}
if (only.includes('run')) {   // chạy ngang trước mặt lúc đang dùng kỹ năng
  for (const f of ['mutant', 'armored', 'boss', 'ape']) {
    await ev((f) => { const g = window.__game, m = g.inf, p = g.player, c = g.chars.find((o) => o !== p); window.__reset(); window.__at(p, 0, -16, 0, -0.08); window.__as(c, f); window.__at(c, -1.4, -21, -Math.PI / 2); window.__go(0.2); m.skill(c, 'E'); for (let i = 0; i < 24; i++) { c.prevPos.copy(c.pos); c.pos.x += 0.09; c.vel.set(7, 0, 0); if (f === 'ape') { if (i === 6) c.jumpCount++; c.pos.y = Math.max(0, (i - 5) * 0.11); } window.__go(1 / 60); } }, f);
    await shot(`chay_${f}`);
  }
}
if (only.includes('throw')) {
  for (const [n, power] of [['xa', 1], ['gan', 0.35]]) for (const self of [false, true]) {
    await ev(([power, self]) => { const g = window.__game, m = g.inf, p = g.player, o = g.chars.filter((c) => c !== p); window.__reset(); window.__at(p, 0, -28, Math.PI, -0.05); window.__at(o[0], 0.4, -25, self ? 0 : Math.PI / 2); const c = self ? p : o[0]; window.__as(c, 'frenzy'); if (self) { window.__at(p, 0, -28, Math.PI, 0.05); window.__at(o[0], 0, -8, 0); } window.__go(0.2); m.holdBomb(c); m.setPower(c, power); m.aim.get(c.id).st = 'on'; window.__go(0.4); window.__cc = c; }, [power, self]);
    await shot(`nem_${n}_${self ? 'g1' : 'g3'}_1`);
    await ev(() => { window.__game.inf.skill(window.__cc, 'E'); window.__go(0.1); }); await shot(`nem_${n}_${self ? 'g1' : 'g3'}_2`);
    await ev(() => window.__go(0.12)); await shot(`nem_${n}_${self ? 'g1' : 'g3'}_3`); await ev(() => window.__go(0.25)); await shot(`nem_${n}_${self ? 'g1' : 'g3'}_4`);
  }
}
if (only.includes('buff')) {
  for (const f of ['human', 'mutant', 'guardian']) { await ev((f) => { const g = window.__game, m = g.inf, r = m.rules, p = g.player; window.__reset(); window.__at(p, 0, -28, Math.PI); window.__as(p, f); r.infectedCount = 6; if (f === 'human') { m.slot(p).offer = true; r.heroOpened = true; } g.chars.filter((c) => c !== p).slice(0, 5).forEach((c, i) => { window.__as(c, 'mutant'); window.__at(c, 8 + i, 0); }); window.__go(0.2); }, f); await shot(`sat_thuong_${f}`); }
}
if (only.includes('prep')) {
  const out = await ev(() => { const g = window.__game, m = g.inf, r = m.rules, p = g.player; window.__reset(); r.phase = 'prep'; r.timeLeft = 12; window.__at(p, 0, -28, Math.PI); window.__go(0.1); const w = p.weapon, a = w.mag; for (let i = 0; i < 40; i++) { p.semiReady = true; g.tryFire(p, true); window.__go(1 / 60); } const shot = a - w.mag; return { shot }; });
  console.log('đếm lùi: bắn được', out.shot, 'viên'); await shot('dem_lui_ban');
}
await browser.close(); await server.close();
