// Dải ảnh các đòn của Hộ Vệ (chém thường phải / trái, chuột phải, E), mỗi hàng một đòn, mỗi cột một thời điểm, cả hai góc nhìn:
// Thêm `khien`: khiên bao người của chiêu Q lúc mọc, giữa chừng, bị đánh, đang tan, nhìn từ trong và từ ngoài.
// node scripts/guardian-swing-shots.mjs [thư mục ra] [fp,tp,khien] [tệp JSON thế kiếm thử, cùng dạng SWORD, hoặc -] [cỡ ô, mặc định 400] → mặc định production/qa/evidence/infection/ho-ve-chem/
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[2] ?? 'production/qa/evidence/infection/ho-ve-chem', views = (process.argv[3] ?? 'fp,tp').split(','), trial = process.argv[4]?.endsWith('.json') ? JSON.parse(readFileSync(process.argv[4], 'utf8')) : null;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 500)));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 400)); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(1500);
await page.evaluate(async (trial) => {
  const g = window.__game; g.paused = true; g.requestedFrame = () => {};
  if (trial) { const { SWORD } = await import('/src/game/infection/grip.ts'); for (const v of Object.keys(trial)) Object.assign(SWORD[v].moves, trial[v]); }
}, trial);
const CELL = +(process.argv[5] ?? 400), AT = CELL > 500 ? [0.45, 0.8, 0.92, 1.05] : [0.3, 0.52, 0.7, 0.85, 1, 1.12, 1.25, 1.6], MOVES = [['light', 1], ['light', 2], ['heavy', 1], ['e', 1]];
for (const view of views.filter((v) => v !== 'khien')) {
  const b = await page.evaluate(async ([view, AT, MOVES, W]) => {
    const g = window.__game, H = (W * 9) / 16, sheet = document.createElement('canvas'), x = sheet.getContext('2d'), { HEROES } = await import('/src/game/infection/config.ts'), { swordKick } = await import('/src/game/infection/creature.ts');
    sheet.width = W * AT.length; sheet.height = H * MOVES.length;
    const c = view === 'fp' ? g.player : g.chars[1], s = g.inf.slot(c), cam = g.camera;
    s.role = 'hero'; s.hero = 'guardian'; c.team = 'blue';
    g.chars.forEach((o) => { const m = g.models.get(o.id); if (m) m.root.visible = false; });
    Object.assign(c, { alive: true, health: g.inf.maxHp(c), pitch: 0, onGround: true, crouchAmt: 0 }); c.vel.set(0, 0, 0); c.pos.set(0, 0, -22.2); c.prevPos.copy(c.pos); c.yaw = 0;
    const t = g.time;
    for (const [row, [kind, n]] of MOVES.entries()) for (const [col, f] of AT.entries()) {
      const h = HEROES.guardian[kind], el = f * h.hits[0];
      g.inf.lastSwing.delete(c.id); g.inf.lastCast.delete(c.id);
      if (kind === 'e') g.inf.lastCast.set(c.id, { at: t - el, key: 'E' }); else g.inf.lastSwing.set(c.id, { at: t - el, heavy: kind === 'heavy', n });
      const k = g.inf.look(c);
      cam.fov = view === 'fp' ? 75 : 55;
      if (view === 'fp') {
        cam.position.set(3, 1.62, -20); cam.lookAt(0, 1.5, 0); g.vmCreature.root.visible = true; g.vmCreature.update(k, c, 0, t, 0, 0);
        const [px, py, pz] = swordKick(k.swing); cam.rotation.reorder('YXZ'); cam.rotation.x += px; cam.rotation.y += py; cam.rotation.z += pz;
      }
      else {
        cam.position.set(-1.9, 1.75, -26.4); cam.lookAt(0, 1.05, -22.6);
        const m = g.models.get(c.id); m.root.visible = true; for (let i = 0; i < 6; i++) { m.creature = k; m.update(c, 1, 1 / 60, t); }
        for (const a of g.infVisuals.cuts) a.at = -9;
        g.infVisuals.slash(c, 'guardian', kind, h.hits, t - el, k.swing?.arm === 'L'); g.infVisuals.update(g.inf, t, g.player, false);
      }
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(cam.position);
      const v = g.viewmodel.root.visible; g.viewmodel.root.visible = false; if (view === 'tp') g.vmCreature.root.visible = false;
      g.postfx.render(true, performance.now() / 1000); g.viewmodel.root.visible = v;
      x.drawImage(g.renderer.domElement, col * W, row * H, W, H);
      x.fillStyle = '#fff'; x.font = '15px sans-serif'; x.fillText(`${kind}${kind === 'light' ? (k.swing?.arm ?? '') : ''} ${f}`, col * W + 8, row * H + 18);
    }
    return sheet.toDataURL('image/jpeg', 0.88);
  }, [view, AT, MOVES, CELL]);
  writeFileSync(`${dir}/${view}.jpg`, Buffer.from(b.split(',')[1], 'base64'));
}
if (views.includes('khien')) {
  const b = await page.evaluate(async (W) => {
    const g = window.__game, H = (W * 9) / 16, sheet = document.createElement('canvas'), x = sheet.getContext('2d'), m = g.inf, r = m.rules, sh = g.infVisuals.shields, t = g.time, cam = g.camera;
    // [tên, giây từ lúc bật, giây còn lại, giây từ lúc bị đánh]
    const CASES = [['moc', 0.14, 3.86, 9], ['dang bat', 1.3, 2.7, 9], ['bi danh', 1.3, 2.7, 0.12], ['tan', 4.15, -0.15, 9]], ROWS = [['fp', 0], ['fp', -0.75], ['tp', 0.5], ['tp', 2.6]];
    sheet.width = W * CASES.length; sheet.height = H * ROWS.length;
    r.phase = 'active';
    g.chars.forEach((o) => { const q = g.models.get(o.id); if (q) q.root.visible = false; });
    for (const [row, [view, turn]] of ROWS.entries()) for (const [col, [name, el, left, hurt]] of CASES.entries()) {
      const fp = view === 'fp', c = fp ? g.player : g.chars[1], s = m.slot(c);
      s.role = 'hero'; s.hero = 'guardian'; c.team = 'blue';
      Object.assign(c, { alive: true, health: m.maxHp(c), pitch: 0, onGround: true, crouchAmt: 0, yaw: fp ? 0 : turn }); c.vel.set(0, 0, 0); c.pos.set(0, 0, -22.2); c.prevPos.copy(c.pos);
      m.lastSwing.delete(c.id); m.lastCast.delete(c.id);
      for (const o of g.chars) m.slot(o).activeQ = 0;
      sh.clear(); s.activeQ = r.time + 9; sh.update(m, t - el, fp ? c : null, false);
      if (hurt < 1) sh.hit(c, { x: fp ? -0.6 : 0.6, z: fp ? -20 : -24 }, t - hurt);
      s.activeQ = r.time + left; if (left < 0) sh.update(m, t + left, fp ? c : null, false);
      const k = m.look(c), q = g.models.get(c.id);
      cam.rotation.reorder('YXZ'); cam.fov = fp ? 75 : 50;
      if (fp) { cam.position.set(0, c.eyeHeight(), -22.2); cam.rotation.set(turn, Math.PI, 0); g.vmCreature.root.visible = true; g.vmCreature.update(k, c, 0, t, 0, 0); }
      else { cam.position.set(0, 1.6, -26.2); cam.lookAt(0, 1.0, -22.2); q.root.visible = true; for (let i = 0; i < 20; i++) { q.creature = k; q.update(c, 1, 1 / 60, t); } }
      for (const a of g.infVisuals.cuts) a.at = -9;
      sh.update(m, t, fp ? c : null, false);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(cam.position);
      const v = g.viewmodel.root.visible; g.viewmodel.root.visible = false; if (!fp) g.vmCreature.root.visible = false;
      g.postfx.render(true, performance.now() / 1000); g.viewmodel.root.visible = v; q.root.visible = false;
      x.drawImage(g.renderer.domElement, col * W, row * H, W, H); x.fillStyle = '#fff'; x.font = '15px sans-serif'; x.fillText(`${view} ${name}`, col * W + 8, row * H + 18);
    }
    return sheet.toDataURL('image/jpeg', 0.88);
  }, CELL > 500 ? CELL : 780);
  writeFileSync(`${dir}/khien.jpg`, Buffer.from(b.split(',')[1], 'base64'));
}
await browser.close(); await server.close();
