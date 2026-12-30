// Dải ảnh mọi đòn của một Chiến Giáp (Đại Dịch): mỗi hàng một đòn (đòn nhiều nhát thì chụp lần lượt từng nhát), mỗi cột một thời điểm, cả hai góc nhìn; `q`: chiêu Q.
// node scripts/hero-swing-shots.mjs <blade|thunder|guardian> [thư mục ra] [fp,tp,q] [tệp JSON thế chém thử, cùng dạng CUTS, hoặc -] [cỡ ô, mặc định 400] [đòn,đòn: light,heavy,e]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [hero = 'blade', dir = `production/qa/evidence/infection/${hero}-chem`, viewList = 'fp,tp', trialFile = '-', cell = '400', kindList = 'light,heavy,e'] = process.argv.slice(2);
const trial = trialFile.endsWith('.json') ? JSON.parse(readFileSync(trialFile, 'utf8')) : null, views = viewList.split(',');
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
await page.waitForTimeout(1500);
await page.evaluate(async (trial) => {
  const g = window.__game; g.paused = true; g.requestedFrame = () => {};
  if (trial) { const { CUTS } = await import('/src/game/infection/grip.ts'); for (const h of Object.keys(trial)) for (const v of Object.keys(trial[h])) Object.assign(CUTS[h][v], trial[h][v]); }
}, trial);
for (const view of views) {
  const b = await page.evaluate(async ([view, hero, W, kinds]) => {
    const g = window.__game, m = g.inf, vis = g.infVisuals, cam = g.camera, H = (W * 9) / 16, sheet = document.createElement('canvas'), x = sheet.getContext('2d');
    const { HEROES } = await import('/src/game/infection/config.ts'), C = await import('/src/game/infection/creature.ts'), kick = C.heroKick ?? ((_f, sw) => (hero === 'guardian' ? C.swordKick(sw) : [0, 0, 0]));
    const h = HEROES[hero], q = view === 'q', start = (hits, i) => (i ? hits[i - 1] + (hits[i] - hits[i - 1]) * 0.55 : 0), rows = [], F = W > 500 ? [0.45, 0.8, 1, 1.15] : [0.3, 0.52, 0.7, 0.85, 1, 1.12, 1.3, 1.7];
    if (q) for (const v of ['fp', 'tp', 'tp']) rows.push({ v, name: 'Q', at: [0.05, 0.12, 0.2, 0.3, 0.45, 0.6].map((s) => (h.q.kind === 'guard' ? s * 7 : s)), side: rows.length });
    else for (const kind of kinds) { const hits = h[kind].hits; hits.forEach((hit, i) => rows.push({ v: view, name: `${kind} ${i + 1}`, kind, hits, at: F.map((f) => { const from = start(hits, i); return from + (hit - from) * f; }) })); }
    sheet.width = W * rows[0].at.length; sheet.height = H * rows.length;
    m.rules.phase = 'active';
    g.chars.forEach((o) => { const M = g.models.get(o.id); if (M) M.root.visible = false; });
    const t0 = g.time;
    for (const [r, row] of rows.entries()) for (const [col, el] of row.at.entries()) {
      const fp = row.v === 'fp', c = fp ? g.player : g.chars[1], s = m.slot(c), M = g.models.get(c.id), dash = q && h.q.kind === 'dash', go = (e) => (dash ? Math.min(4, (e / 0.22) * 4) : 0), z = (e) => -22.2 - 2 + go(e);
      s.role = 'hero'; s.hero = hero; c.team = 'blue';
      Object.assign(c, { alive: true, health: m.maxHp(c), pitch: 0, onGround: true, crouchAmt: 0, yaw: Math.PI }); c.vel.set(0, 0, 0);
      m.lastSwing.delete(c.id); m.lastCast.delete(c.id); s.activeQ = 0; vis.clearMorphs(); for (const a of vis.cuts) a.at = -9;
      // Chạy lại cả đòn từ đầu theo từng khung 1/60 giây, để hiệu ứng nào nhớ theo khung cũng đúng như lúc chơi
      const from = t0 - el, n = Math.max(1, Math.ceil(el * 60));
      if (q) { m.lastCast.set(c.id, { at: from, key: 'Q' }); s.activeQ = m.rules.time + 9; } else if (row.kind === 'e') m.lastCast.set(c.id, { at: from, key: 'E' }); else m.lastSwing.set(c.id, { at: from, heavy: row.kind === 'heavy', n: 1 });
      cam.rotation.reorder('YXZ');
      for (let i = 0; i <= n; i++) {
        const e = (el * i) / n, now = from + e;
        g.time = now; s.activeQ = q ? m.rules.time + h.q.duration - e : 0;
        c.pos.set(0, 0, q ? z(e) : -22.2); c.prevPos.copy(c.pos); if (dash) c.vel.set(0, 0, e < 0.22 ? 18 : 0);
        const k = m.look(c); if (!fp) { M.creature = k; M.update(c, 1, 1 / 60, now); M.root.visible = true; M.root.updateMatrixWorld(true); } else { g.vmCreature.root.visible = true; g.vmCreature.update(k, c, 1 / 60, now, 0, 0); }
        if (i === 0) { if (!q && !fp) vis.slash(c, hero, row.kind, row.hits, now, k.swing?.arm === 'L'); if (vis.heroSkill && (q || row.kind !== 'light')) vis.heroSkill(c, hero, q ? 'q' : row.kind, now); }
        vis.update(m, now, fp ? c : g.chars[2], fp, false);
        row.k = k;
      }
      g.time = t0;
      cam.fov = fp ? 75 : 55;
      if (fp) { cam.position.set(c.pos.x, 1.62, c.pos.z); const [px, py, pz] = row.k.swing ? kick(hero, row.k.swing) : [0, 0, 0]; cam.rotation.set(px, Math.PI + py, pz); }
      else if (q) { cam.position.set(row.side === 1 ? 3.6 : -2, 1.6, row.side === 1 ? -20.4 : -17.4); cam.lookAt(0, 1, -22.3); }
      else { cam.position.set(2.1, 1.75, -18.1); cam.lookAt(0, 1.05, -21.8); }
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(cam.position);
      const shown = g.viewmodel.root.visible; g.viewmodel.root.visible = false; if (!fp) g.vmCreature.root.visible = false;
      g.postfx.render(true, performance.now() / 1000); g.viewmodel.root.visible = shown; if (M) M.root.visible = false;
      x.drawImage(g.renderer.domElement, col * W, r * H, W, H); x.fillStyle = '#fff'; x.font = '15px sans-serif'; x.fillText(`${row.name} ${el.toFixed(2)}s`, col * W + 8, r * H + 18);
    }
    vis.clearMorphs();
    return sheet.toDataURL('image/jpeg', 0.88);
  }, [view, hero, +cell, kindList.split(',')]);
  writeFileSync(`${dir}/${view}.jpg`, Buffer.from(b.split(',')[1], 'base64'));
}
await browser.close(); await server.close(); process.exit();
