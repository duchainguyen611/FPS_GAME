// Ảnh hiệu ứng Đại Dịch: biến hình (3 loại, 4 thời điểm), góc nhìn thứ nhất, tên Quái Trùm xuyên tường, bom, khói, dấu ký sinh, sét.
// Thêm hòm đạn, vệt chém Hero và lớp phủ lúc tự biến hình.
// Chạy: node scripts/infection-fx-shots.mjs [thư mục ra] → mặc định production/qa/evidence/infection/fx/
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[2] ?? 'production/qa/evidence/infection/fx';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 500)));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 400)); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(2000);
await page.evaluate(() => {
  const g = window.__game; g.paused = true; g.requestedFrame = () => {};
  window.__set = (c, form) => { const s = g.inf.slot(c); if (form === 'human') { s.role = 'human'; c.team = 'blue'; return; } if (['guardian', 'blade', 'thunder'].includes(form)) { s.role = 'hero'; s.hero = form; } else { s.role = 'zombie'; s.cls = form; s.boss = form === 'boss'; } c.team = s.role === 'hero' ? 'blue' : 'orange'; };
  window.__draw = (p, t, fov) => {
    const c = g.camera; c.position.set(...p); c.lookAt(...t); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(c.position);
    g.shadows.track(g.scene, true); const v = g.viewmodel.root.visible, w = g.vmCreature.root.visible; g.viewmodel.root.visible = g.vmCreature.root.visible = false;
    g.postfx.render(true, performance.now() / 1000); g.viewmodel.root.visible = v; g.vmCreature.root.visible = w;
    return g.renderer.domElement.toDataURL('image/jpeg', 0.9);
  };
  /** Xếp 3 người hàng ngang, dạng cho trước, phần còn lại giấu. */
  window.__row = (forms) => { g.chars.forEach((c) => { const m = g.models.get(c.id); if (m) m.root.visible = false; }); forms.forEach((f, i) => { const c = g.chars[1 + i]; window.__set(c, f); c.alive = true; c.health = g.inf.maxHp(c); c.pitch = 0; c.onGround = true; c.pos.set((i - (forms.length - 1) / 2) * 2.3, 0, -22.2); c.prevPos.copy(c.pos); c.yaw = 0; c.vel.set(0, 0, 0); const m = g.models.get(c.id); for (let k = 0; k < 20; k++) { m.creature = g.inf.look(c); m.update(c, 1, 1 / 60, g.time); } m.root.visible = true; }); };
});
const save = (n, b) => writeFileSync(`${dir}/${n}.jpg`, Buffer.from(b.split(',')[1], 'base64'));
for (const [n, k] of [['1', 0.12], ['2', 0.3], ['2b_chop', 0.47], ['3', 0.58], ['4', 0.8]]) save(`bien_hinh_${n}`, await page.evaluate((k) => {
  const g = window.__game, v = g.infVisuals, t = g.time, forms = k < 0.2 ? ['human', 'ape', 'human'] : ['mutant', 'frenzy', 'thunder'];
  window.__row(forms); v.clearMorphs();
  v.morph(g.chars[1], 'infect', 'mutant', t - k * 1.25); v.morph(g.chars[2], 'form', 'frenzy', t - k * 0.9); v.morph(g.chars[3], 'hero', 'thunder', t - k * 1.2);
  v.update(g.inf, t, g.player, false);
  const b = window.__draw([0, 1.5, -27], [0, 1.1, -22.2], 50); v.clearMorphs(); return b;
}, k));
// Hòm đạn: gần (trước, chéo sau) và cách 9 m trong cảnh thật; vệt chém của ba Hero lúc sáng nhất
for (const [n, p, t, fov] of [['gan', [0.75, 1.0, -23.6], [0, 0.3, -22.2], 40], ['sau', [-1.1, 0.75, -21.2], [0, 0.3, -22.2], 40], ['xa', [0, 1.62, -31], [0, 0.6, -22.2], 60]]) save(`hom_dan_${n}`, await page.evaluate(([p, t, fov]) => {
  const g = window.__game, m = g.inf; window.__row([]); m.rules.supplies = [{ id: 0, x: 0, y: 0, z: -22.2, until: 1e9 }, { id: 3, x: 2.6, y: 0, z: -21, until: 1e9 }];
  g.infVisuals.update(m, g.time, g.player, false); const b = window.__draw(p, t, fov); m.rules.supplies = []; g.infVisuals.update(m, g.time, g.player, false); return b;
}, [p, t, fov]));
save('vet_chem', await page.evaluate(() => {
  const g = window.__game, v = g.infVisuals, t = g.time; window.__row(['guardian', 'blade', 'thunder']);
  ['guardian', 'blade', 'thunder'].forEach((h, i) => v.slash(g.chars[1 + i], h, i === 1 ? 'light' : 'heavy', t, i % 2 === 0));
  for (const a of v.arcs) if (a.at > t - 0.01) a.at = t - 0.03;
  v.update(g.inf, t, g.player, false); return window.__draw([0, 2.2, -28.5], [0, 1.0, -22.6], 52);
}));
// Bom, khói, dấu ký sinh, sét
save('bom_dau_set', await page.evaluate(() => {
  const g = window.__game, v = g.infVisuals, t = g.time, m = g.inf; window.__row(['healer', 'human', 'boss']);
  m.slot(g.chars[2]).markUntil = m.rules.time + 3; m.rules.phase = 'active';
  m.orbs = [{ id: 1, kind: 'impulse', by: 1, x: 5, y: 0.12, z: -20, vx: 0, vy: 0, vz: 0, went: 1, boom: t + 0.3, on: null }, { id: 2, kind: 'parasite', by: 1, x: -5, y: 0.12, z: -20, vx: 0, vy: 0, vz: 0, went: 1, boom: t + 0.4, on: null }];
  v.shock(g.chars[3], t - 0.13, true, false); v.update(m, t, g.player, false); const b = window.__draw([0, 2.4, -29], [0, 0.9, -21], 60); m.orbs = []; m.slot(g.chars[2]).markUntil = 0; m.rules.phase = 'prep'; return b;
}));
// Chơi tiếp: nhìn bằng mắt người chơi
await page.evaluate(() => { const g = window.__game; g.paused = false; g.inf.bots.update = () => {}; const r = g.inf.rules, x = r.get(g.player.id); for (const s of r.all()) { s.role = 'human'; s.hero = null; s.boss = false; g.chars.find((c) => c.id === s.id).team = 'blue'; } x.startedZombie = 99; r.timeLeft = 0.05; });
await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
await page.waitForTimeout(900);
// Quái Trùm sau tường, xa 30 m
await page.evaluate(() => { const g = window.__game, b = g.chars.find((c) => g.inf.slot(c).boss), p = g.player; p.pos.set(-28, 0, 22); p.yaw = Math.atan2(-(14 + 28), -(-14 - 22)); p.pitch = 0; b.pos.set(14, 0, -14); });
await page.waitForTimeout(400); await page.screenshot({ path: `${dir}/ten_chua_dich_xuyen_tuong.png` });
await page.evaluate(() => { const g = window.__game, b = g.chars.find((c) => g.inf.slot(c).boss), p = g.player; p.pos.set(0, 0, -26); p.yaw = Math.PI; b.pos.set(0.5, 0, -21); b.yaw = 0; });
await page.waitForTimeout(400); await page.screenshot({ path: `${dir}/ten_chua_dich_gan.png` });
await page.evaluate(() => { const g = window.__game, b = g.chars.find((c) => g.inf.slot(c).boss); g.inf.rules.zombieDown(b.id, null, 'gun'); g.inf.flush(); b.health = 0; b.alive = false; });
await page.waitForTimeout(250); console.log('Quái Trùm chết, còn dấu tên:', await page.evaluate(() => [...document.querySelectorAll('.inf-marks .boss')].filter((e) => e.style.display !== 'none').length));
await page.evaluate(() => { const g = window.__game, m = g.inf, z = m.rules.all().find((s) => s.role === 'zombie').id; m.rules.get(z).turnUntil = 0; m.rules.roundWins.human = 3; m.rules.roundWins.zombie = 2; m.rules.round = 6; m.rules.claw(z, g.player.id); m.rules.claw(z, g.player.id); m.flush(); });
await page.waitForTimeout(230); await page.screenshot({ path: `${dir}/mat_minh_bi_nhiem.png` });
// Lớp phủ khi tự biến hình: đóng băng hoạt ảnh ở vài thời điểm; `calm` là bản Giảm hiệu ứng
await page.evaluate(() => { const g = window.__game; g.infHud.close(); });
for (const [n, color, hero, calm, ms] of [['quai_som', 0x7dff5a, false, false, 160], ['quai_giua', 0xff5a2a, false, false, 330], ['giap_som', 0xffc34a, true, false, 160], ['giap_giua', 0x35e6a4, true, false, 330], ['giap_giam', 0xffc34a, true, true, 260]]) {
  await page.evaluate(([color, hero, calm, ms]) => { const h = window.__game.infHud, was = h.reduced; h.close(); h.reduced = calm; h.morph(color, hero); h.reduced = was; for (const a of document.querySelector('.inf-morph').getAnimations({ subtree: true })) { a.pause(); a.currentTime = ms; } }, [color, hero, calm, ms]);
  await page.screenshot({ path: `${dir}/tu_bien_hinh_${n}.png` });
}
await browser.close(); await server.close();
