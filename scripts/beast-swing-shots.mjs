// Dải ảnh cú cào của quái vật Đại Dịch: mỗi hàng một chủng và một đòn (thường phải, thường trái, mạnh), mỗi cột một thời điểm.
// node scripts/beast-swing-shots.mjs <chủng,chủng|all> [thư mục ra] [fp,tp] [tệp JSON thế thử dạng RAKES hoặc -] [cỡ ô, mặc định 320] [hậu tố tên tệp]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [who = 'all', dir = 'production/qa/evidence/infection/quai-cao', viewList = 'fp,tp', trialFile = '-', cell = '320', tail = ''] = process.argv.slice(2);
const list = who === 'all' ? ['boss', 'mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy'] : who.split(',');
const trial = trialFile.endsWith('.json') ? JSON.parse(readFileSync(trialFile, 'utf8')) : null;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 500)));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 600)); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(1200);
await page.evaluate(async (trial) => {
  const g = window.__game; g.paused = true; g.requestedFrame = () => {};
  if (trial) { const { RAKES } = await import('/src/game/infection/rake.ts'); for (const v of Object.keys(trial)) Object.assign(RAKES[v], trial[v]); }
}, trial);
for (const view of viewList.split(',')) {
  const b = await page.evaluate(async ([view, list, W]) => {
    const g = window.__game, m = g.inf, vis = g.infVisuals, cam = g.camera, H = (W * 9) / 16, sheet = document.createElement('canvas'), x = sheet.getContext('2d');
    const { clawOf } = await import('/src/game/infection/config.ts'), C = await import('/src/game/infection/creature.ts');
    const rows = [], F = [0.3, 0.6, 0.78, 0.9, 1, 1.12, 1.3, 1.7], start = (hits, i) => (i ? hits[i - 1] + (hits[i] - hits[i - 1]) * 0.55 : 0);
    for (const cls of list) for (const [name, heavy, n] of [['phải', false, 1], ['trái', false, 2], ['mạnh', true, 1]]) { const hits = clawOf(cls === 'boss', heavy).hits; hits.forEach((hit, i) => rows.push({ cls, name: `${cls} ${name}${hits.length > 1 ? ' ' + (i + 1) : ''}`, heavy, n, hits, at: F.map((f) => { const from = start(hits, i); return from + (hit - from) * f; }) })); }
    sheet.width = W * F.length; sheet.height = H * rows.length;
    m.rules.phase = 'active';
    g.chars.forEach((o) => { const M = g.models.get(o.id); if (M) M.root.visible = false; });
    const t0 = g.time, fp = view === 'fp';
    for (const [r, row] of rows.entries()) for (const [col, el] of row.at.entries()) {
      const c = fp ? g.player : g.chars[1], s = m.slot(c), M = g.models.get(c.id);
      s.role = 'zombie'; s.hero = null; s.cls = row.cls; s.boss = row.cls === 'boss'; s.turnUntil = 0; c.team = 'orange';
      Object.assign(c, { alive: true, health: m.maxHp(c), pitch: 0, onGround: true, crouchAmt: 0, yaw: Math.PI }); c.vel.set(0, 0, 0);
      m.lastSwing.delete(c.id); m.lastCast.delete(c.id); s.activeE = 0; vis.clearMorphs(); for (const a of vis.cuts) a.at = -9;
      const from = t0 - el, n = Math.max(1, Math.ceil(el * 60));
      m.lastSwing.set(c.id, { at: from, heavy: row.heavy, n: row.n });
      cam.rotation.reorder('YXZ');
      for (let i = 0; i <= n; i++) {
        const now = from + (el * i) / n;
        g.time = now; c.pos.set(0, 0, -22.2); c.prevPos.copy(c.pos);
        const k = m.look(c); if (!fp) { M.creature = k; M.update(c, 1, 1 / 60, now); M.root.visible = true; M.root.updateMatrixWorld(true); } else { g.vmCreature.root.visible = true; g.vmCreature.update(k, c, 1 / 60, now, 0, 0); }
        if (i === 0 && !fp) vis.slash(c, row.cls, row.heavy ? 'heavy' : 'light', row.hits, now, k.swing?.arm === 'L');
        if (i === 0 && vis.beastSwing) vis.beastSwing(c, row.cls, row.heavy, now);
        vis.update(m, now, fp ? c : g.chars[2], fp, false);
        row.k = k;
      }
      g.time = t0;
      cam.fov = fp ? 75 : 55;
      if (fp) { const [px, py, pz] = row.k.swing && C.beastKick ? C.beastKick(row.cls, row.k.swing) : [0, 0, 0]; cam.position.set(c.pos.x, 1.62, c.pos.z); cam.rotation.set(px, Math.PI + py, pz); } else { cam.position.set(1.9, 1.7, -19.3); cam.lookAt(0, 1.05, -21.9); }
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(cam.position);
      const shown = g.viewmodel.root.visible; g.viewmodel.root.visible = false; if (!fp) g.vmCreature.root.visible = false;
      g.postfx.render(true, performance.now() / 1000); g.viewmodel.root.visible = shown; if (M) M.root.visible = false;
      x.drawImage(g.renderer.domElement, col * W, r * H, W, H); x.fillStyle = '#fff'; x.font = '14px sans-serif'; x.fillText(`${row.name} ${el.toFixed(2)}s`, col * W + 6, r * H + 16);
    }
    return sheet.toDataURL('image/jpeg', 0.86);
  }, [view, list, +cell]);
  writeFileSync(`${dir}/${view}${tail}.jpg`, Buffer.from(b.split(',')[1], 'base64'));
}
await browser.close(); await server.close(); process.exit();
