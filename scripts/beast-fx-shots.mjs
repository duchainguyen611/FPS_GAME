// Dải ảnh hiệu ứng đòn mạnh và kỹ năng của quái vật Đại Dịch: mỗi hàng một chủng và một việc, mỗi cột một thời điểm; chạy đủ từng khung 1/60 giây như trong trận.
// node scripts/beast-fx-shots.mjs <chủng,chủng|all> [thư mục ra] [fp,tp] [manh,chieu,no] [cỡ ô, mặc định 360] [hậu tố tên tệp]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [who = 'all', dir = 'production/qa/evidence/infection/quai-cao', viewList = 'fp,tp', acts = 'manh,chieu,no', cell = '360', tail = ''] = process.argv.slice(2);
const list = who === 'all' ? ['boss', 'mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy'] : who.split(',');
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 500)));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().replace(/\s+/g, " ").slice(0, 1500)); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(1200);
await page.evaluate(() => { const g = window.__game; g.paused = true; g.requestedFrame = () => {}; });
for (const view of viewList.split(',')) {
  const b = await page.evaluate(async ([view, list, W, acts]) => {
    const g = window.__game, m = g.inf, vis = g.infVisuals, cam = g.camera, H = (W * 9) / 16, sheet = document.createElement('canvas'), x = sheet.getContext('2d');
    const { clawOf, ZOMBIES } = await import('/src/game/infection/config.ts'), C = await import('/src/game/infection/creature.ts');
    const rows = [];
    for (const cls of list) {
      const hit = clawOf(cls === 'boss', true).hits.at(-1), kind = ZOMBIES[cls].kind;
      if (acts.includes('manh')) rows.push({ cls, act: 'manh', name: 'mạnh', at: [hit - 0.02, hit + 0.03, hit + 0.07, hit + 0.12, hit + 0.18, hit + 0.28, hit + 0.42, hit + 0.65] });
      if (acts.includes('chieu') && kind !== 'parasite' && kind !== 'impulse') rows.push({ cls, act: 'chieu', name: ZOMBIES[cls].skill, at: [0.05, 0.12, 0.2, 0.32, 0.5, 0.75, 1.05, 1.35] });
      if (acts.includes('no') && (kind === 'parasite' || kind === 'impulse')) rows.push({ cls, act: 'no', name: ZOMBIES[cls].skill, at: [0.02, 0.06, 0.11, 0.18, 0.28, 0.42, 0.7, 1.2] });
    }
    sheet.width = W * 8; sheet.height = H * rows.length;
    m.rules.phase = 'active';
    g.chars.forEach((o) => { const M = g.models.get(o.id); if (M) M.root.visible = false; });
    const base = g.time, fp = view === 'fp', T = { x: 0, y: 0, z: 0 };
    for (const [r, row] of rows.entries()) {
      const c = fp ? g.player : g.chars[1], s = m.slot(c), M = g.models.get(c.id), t0 = base + 5 + r * 6, run = row.act === 'chieu' && ['dash', 'rush'].includes(ZOMBIES[row.cls].kind) ? 6.5 : 0, jump = row.act === 'chieu' && row.cls === 'ape';
      vis.clearMorphs(); for (const a of vis.cuts) a.at = -9;
      s.role = 'zombie'; s.hero = null; s.cls = row.cls; s.boss = row.cls === 'boss'; s.turnUntil = 0; c.team = 'orange';
      Object.assign(c, { alive: true, health: m.maxHp(c), pitch: fp ? -0.12 : 0, onGround: true, crouchAmt: 0, yaw: Math.PI }); c.vel.set(0, 0, run); c.pos.set(0, 0, -22.2 - (run ? 3 : 0)); c.prevPos.copy(c.pos);
      m.lastSwing.delete(c.id); m.lastCast.delete(c.id); s.activeE = 0;
      let col = 0; const jc = c.jumpCount;
      for (let i = 0; col < 8 && i < 400; i++) {
        const el = i / 60, now = t0 + el; g.time = now; m.rules.time = now;
        c.prevPos.copy(c.pos); c.pos.z += run / 60;
        if (jump) { const a = (el - 0.1) / 1; c.jumpCount = jc + (a >= 0 ? 1 : 0); c.onGround = a < 0 || a >= 1; c.pos.y = c.onGround ? 0 : 8 * a * (1 - a) * 1.05; }
        if (i === 0) {
          if (row.act === 'manh') m.lastSwing.set(c.id, { at: now, heavy: true, n: 1 });
          if (row.act === 'chieu') { s.activeE = now + ZOMBIES[row.cls].duration; m.lastCast.set(c.id, { at: now, key: 'E' }); }
        }
        const k = m.look(c); if (!fp) { M.creature = k; M.update(c, 1, 1 / 60, now); M.root.visible = true; M.root.updateMatrixWorld(true); } else { g.vmCreature.root.visible = true; g.vmCreature.update(k, c, 1 / 60, now, 0, 0); }
        if (i === 0) {
          vis.update(m, now, fp ? c : g.chars[2], fp, false);
          if (row.act === 'manh') { if (!fp) vis.slash(c, row.cls, 'heavy', clawOf(s.boss, true).hits, now, false); vis.beastSwing(c, row.cls, true, now); }
          if (row.act === 'chieu') vis.cast(c, row.cls, now);
          if (row.act === 'no') vis.beasts.boom({ x: T.x, y: 0.12, z: fp ? -16 : -21 }, ZOMBIES[row.cls].kind, now);
        }
        vis.update(m, now, fp ? c : g.chars[2], fp, false);
        if (el < row.at[col] - 1e-6) continue;
        cam.rotation.reorder('YXZ'); cam.fov = fp ? 75 : 60;
        if (fp) { const [px, py, pz] = k.swing && !k.bomb ? C.beastKick(row.cls, k.swing) : [0, 0, 0]; cam.position.set(c.pos.x, c.pos.y + 1.62, c.pos.z); cam.rotation.set(c.pitch + px, Math.PI + py, pz); }
        else { const far = row.act === 'no' ? 1.6 : 1, z = c.pos.z + (run ? 0.6 : 0.5); cam.position.set(2.6 * far, 1.75, z + 2.9 * far); cam.lookAt(0, row.act === 'no' ? 0.8 : 1 + c.pos.y * 0.5, z); }
        cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
        g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(cam.position);
        const shown = g.viewmodel.root.visible; g.viewmodel.root.visible = false; if (!fp) g.vmCreature.root.visible = false;
        g.postfx.render(true, performance.now() / 1000); g.viewmodel.root.visible = shown;
        x.drawImage(g.renderer.domElement, col * W, r * H, W, H); x.fillStyle = '#fff'; x.font = '14px sans-serif'; x.fillText(`${row.cls} ${row.name} ${el.toFixed(2)}s`, col * W + 6, r * H + 16);
        col++;
      }
      if (M) M.root.visible = false; c.jumpCount = jc;
    }
    return sheet.toDataURL('image/jpeg', 0.86);
  }, [view, list, +cell, acts]);
  writeFileSync(`${dir}/hieu-ung-${view}${tail}.jpg`, Buffer.from(b.split(',')[1], 'base64'));
}
await browser.close(); await server.close(); process.exit();
