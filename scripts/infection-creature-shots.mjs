// Ảnh soi hình zombie / Hero (Đại Dịch), người thứ ba và góc nhìn thứ nhất:
// node scripts/infection-creature-shots.mjs [tp|fp|bom|all] [dạng,dạng] → production/qa/evidence/infection/creatures/
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/infection/creatures', what = process.argv[2] ?? 'all';
const ALL = ['boss', 'mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy', 'guardian', 'blade', 'thunder'], forms = process.argv[3]?.split(',') ?? ALL;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 600)); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const g = window.__game;
  g.paused = true;
  g.requestedFrame = () => {};
  window.__set = (c, form) => { const s = g.inf.slot(c); if (form === 'human') { s.role = 'human'; c.team = 'blue'; return; } if (['guardian', 'blade', 'thunder'].includes(form)) { s.role = 'hero'; s.hero = form; } else { s.role = 'zombie'; s.cls = form; } c.team = s.role === 'hero' ? 'blue' : 'orange'; };
  window.__draw = (p, t, fov, vm) => {
    const c = g.camera; c.position.set(...p); c.lookAt(...t); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
    g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(c.position);
    g.shadows.track(g.scene, true); const v = g.viewmodel.root.visible; g.viewmodel.root.visible = false; if (!vm) g.vmCreature.root.visible = false;
    g.postfx.render(true, performance.now() / 1000); g.viewmodel.root.visible = v;
    return g.renderer.domElement.toDataURL('image/jpeg', 0.92);
  };
});
const save = (n, b) => writeFileSync(`${dir}/${n}.jpg`, Buffer.from(b.split(',')[1], 'base64'));
const near = process.argv.includes('--near');   // chụp cận từng con để soi độ nét
const GROUPS = forms.length > 5 ? [forms.slice(0, 4), forms.slice(4, 8), forms.slice(8)] : [forms];
if (what !== 'fp' && what !== 'bom' && !near) for (const [gi, forms] of GROUPS.entries()) for (const pose of ['dung', 'chay', 'cao', 'lung']) {
  const b = await page.evaluate(([forms, pose]) => {
    const g = window.__game, list = g.chars.slice(1, 1 + forms.length), n = forms.length, t = g.time;
    g.chars.forEach((c) => { const m = g.models.get(c.id); if (m && !list.includes(c)) m.root.visible = false; });
    list.forEach((c, i) => {
      window.__set(c, forms[i]); c.alive = true; c.health = g.inf.maxHp(c); c.pitch = 0; c.onGround = true; c.crouchAmt = 0;
      c.pos.set((i - (n - 1) / 2) * 1.6, 0, -22.2); c.prevPos.copy(c.pos); c.yaw = pose === 'lung' ? Math.PI : 0.0 + (pose === 'chay' ? 0.7 : 0);
      c.vel.set(0, 0, pose === 'chay' ? -6 : 0);
      const m = g.models.get(c.id);
      if (pose === 'cao') g.inf.lastSwing.set(c.id, { at: t - 0.1 - 0.02 * i, heavy: i % 3 === 0, n: 1 }); else g.inf.lastSwing.delete(c.id);
      for (let k = 0; k < 30; k++) { m.creature = g.inf.look(c); m.update(c, 1, 1 / 60 + (k === 29 ? i * 0.05 : 0), t); }
      m.root.visible = true;
    });
    return window.__draw([0, 1.45, -22.2 - (n > 2 ? 3.9 : 3)], [0, 1.02, -22.2], 50, false);
  }, [forms, pose]);
  save(`tp${gi}_${pose}`, b);
}
if (what !== 'fp' && what !== 'bom' && near) for (const [i, f] of forms.entries()) for (const [n, yaw, d, y, ty, fov] of [['can', 0.25, 1.9, 1.75, 1.45, 48], ['ca_nguoi', 0.45, 3.1, 1.5, 1.05, 48], ['lung', 2.7, 3.1, 1.6, 1.05, 48]]) {
  const b = await page.evaluate(([f, yaw, d, y, ty, fov, i]) => {
    const g = window.__game, c = g.chars[1 + (i % 4)], t = g.time;
    g.chars.forEach((o) => { const m = g.models.get(o.id); if (m) m.root.visible = o === c; });
    window.__set(c, f); c.alive = true; c.health = g.inf.maxHp(c); c.alive = true; c.pitch = 0; c.onGround = true; c.crouchAmt = 0; c.vel.set(0, 0, 0); c.pos.set(0, 0, -22.2); c.prevPos.copy(c.pos); c.yaw = Math.PI * 2 - yaw; g.inf.lastSwing.delete(c.id);
    const m = g.models.get(c.id);
    for (let k = 0; k < 30; k++) { m.creature = g.inf.look(c); m.update(c, 1, 1 / 60, t); }
    return window.__draw([0, y, -22.2 - d], [0, ty, -22.2], fov, false);
  }, [f, yaw, d, y, ty, fov, i]);
  save(`near_${f}_${n}`, b);
}
if (what !== 'tp' && what !== 'bom') for (const f of forms) for (const [n, at, heavy] of [['cho', null, false], ['gio', 0.09, false], ['bo', 0.2, false], ['manh', 0.36, true]]) {
  if (n === 'manh' && forms.length > 4) continue;
  const b = await page.evaluate(([f, at, heavy]) => {
    const g = window.__game, c = g.player; g.chars.forEach((o) => { const m = g.models.get(o.id); if (m) m.root.visible = false; });
    window.__set(c, f); c.alive = true; c.vel.set(0, 0, 0);
    if (at === null) g.inf.lastSwing.delete(c.id); else g.inf.lastSwing.set(c.id, { at: g.time - at, heavy, n: 1 });
    g.vmCamera.fov = 60; g.vmCamera.updateProjectionMatrix();
    g.vmCreature.update(g.inf.look(c), c, 0, g.time, 0, 0);
    return window.__draw([3, 1.62, -20], [0, 1.5, 0], 75, true);
  }, [f, at, heavy]);
  save(`fp_${f}_${n}`, b);
}
// Quả bom cầm tay (E): đang cầm, đang ngắm, vừa ném — Dược Thi, Cuồng Thi, cả hai góc nhìn
if (what === 'bom') for (const [f, kind] of [['healer', 'parasite'], ['frenzy', 'impulse']]) for (const [n, aim, thrown] of [['cam', false, 0], ['ngam', true, 0], ['nem', false, 0.9]]) for (const tp of [false, true]) {
  const b = await page.evaluate(([f, kind, aim, thrown, tp]) => {
    const g = window.__game, c = tp ? g.chars[1] : g.player, t = g.time; g.chars.forEach((o) => { const m = g.models.get(o.id); if (m) m.root.visible = tp && o === c; });
    window.__set(c, f); c.alive = true; c.health = g.inf.maxHp(c); c.vel.set(0, 0, 0); c.pitch = 0; g.inf.lastSwing.delete(c.id);
    const look = () => ({ ...g.inf.look(c), swing: null, bomb: { kind, draw: 1, aim, thrown } });
    if (!tp) { g.vmCamera.fov = 60; g.vmCamera.updateProjectionMatrix(); g.vmCreature.update(look(), c, 0, t, 0, 0); return window.__draw([3, 1.62, -20], [0, 1.5, 0], 75, true); }
    c.onGround = true; c.crouchAmt = 0; c.pos.set(0, 0, -22.2); c.prevPos.copy(c.pos); c.yaw = Math.PI * 2 - 0.5;
    const m = g.models.get(c.id); for (let k = 0; k < 30; k++) { m.creature = look(); m.update(c, 1, 1 / 60, t); }
    return window.__draw([0, 1.55, -25.4], [0, 1.1, -22.2], 48, false);
  }, [f, kind, aim, thrown, tp]);
  save(`bom_${f}_${n}_${tp ? 'tp' : 'fp'}`, b);
}
await browser.close(); await server.close();
