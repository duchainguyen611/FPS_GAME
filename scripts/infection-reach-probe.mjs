// Đo tầm vươn thật của vuốt / lưỡi và của vệt cào, vệt chém nhìn từ ngoài (mép xa nhất của mô hình tính từ tim người đánh) so với tầm trúng; chụp biển Cũi Sắt và hốc cạnh Đài Tinh Tú.
// Chạy: node scripts/infection-reach-probe.mjs <thư mục ảnh> [dạng, cách nhau dấu phẩy]
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[2] ?? 'production/qa/evidence/infection/tam-danh';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 500)));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(3000);
const rows = await page.evaluate(async (forms) => {
  const { CLAW, HEROES, clawOf, clawRange } = await import('/src/game/infection/config.ts'), { Vector3 } = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
  const g = window.__game, m = g.inf, r = m.rules, p = g.player, c = g.chars.find((o) => o !== p), out = [], v = p.pos.clone();
  g.paused = true; m.bots.update = () => {}; r.phase = 'active'; r.timeLeft = 170;
  g.chars.forEach((o, i) => { o.alive = true; o.pos.set(-30 + i * 1.5, 0, 32.2); o.prevPos.copy(o.pos); });
  p.pos.set(4, 0, -16); p.prevPos.copy(p.pos); p.yaw = Math.PI / 2;
  const root = () => { let best = null; g.scene.traverse((o) => { if (o.isMesh && o.visible) { let q = o, ok = true; while (q) { if (!q.visible) ok = false; q = q.parent; } if (ok) (best ??= []).push(o); } }); return best; };
  for (const f of forms) {
    const s = m.slot(c), hero = f in HEROES;
    Object.assign(s, { role: hero ? 'hero' : 'zombie', hero: hero ? f : null, boss: f === 'boss', cls: hero ? 'mutant' : f, nextCls: hero ? 'mutant' : f, turnUntil: 0, level: 1 });
    hero ? m.makeHero(c) : m.makeZombie(c, false); m.formedAt.clear(); c.alive = true;
    c.pos.set(0, 0, -16); c.prevPos.copy(c.pos); c.yaw = 0; c.pitch = 0; c.vel.set(0, 0, 0); c.onGround = true;
    for (const heavy of [false, true]) {
      const a = hero ? HEROES[f][heavy ? 'heavy' : 'light'] : clawOf(f === 'boss', heavy); let far = 0, trail = 0, wide = 0;
      g.time += 5; r.time += 5; g.render(1, 1 / 60); c.drawEnd = c.nextFire = 0; m.attack(c, heavy);
      for (let i = 0; i < Math.ceil((a.hits.at(-1) + 0.12) * 60); i++) {
        g.time += 1 / 60; r.time += 1 / 60; g.render(1, 1 / 60);
        for (const q of g.infVisuals.cuts) if (q.mesh.visible) { q.mesh.updateWorldMatrix(true, false); const b = q.mesh.geometry.attributes.position; for (let k = 0; k < b.count; k++) { v.fromBufferAttribute(b, k).applyMatrix4(q.mesh.matrixWorld); const z = -16 - v.z; if (z > trail) trail = z; if (z > 0.4) wide = Math.max(wide, Math.abs(Math.atan2(v.x, z)) * 57.3); } }
        if (i % 2) continue;
        for (const o of root()) { const q = o.geometry.attributes.position; if (!q || o.material.transparent || o.material.type === 'ShaderMaterial') continue; o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); v.setFromMatrixPosition(o.matrixWorld); if (o.name.startsWith('colang') || Math.hypot(v.x, v.z + 16) > 3.5) continue;
          const st = Math.max(1, Math.floor(q.count / 900)); for (let k = 0; k < q.count; k += st) { o.isSkinnedMesh ? o.getVertexPosition(k, v) : v.fromBufferAttribute(q, k); v.applyMatrix4(o.matrixWorld); if (Math.abs(v.x) < 0.9 && v.y > 0.5 && v.y < 2.2 && v.z > -20 && -16 - v.z > far) far = -16 - v.z; } }
      }
      out.push({ f, heavy, vuon: +far.toFixed(2), vet: +trail.toFixed(2), rong: Math.round(wide), tam: hero ? a.range : clawRange(f, heavy), goc: hero ? a.arc : CLAW.arc });
      m.swings.clear(); m.lastSwing.clear();
    }
  }
  return out;
}, (process.argv[3] ?? 'boss,mutant,armored,shade,healer,mist,ape,frenzy,guardian,blade,thunder').split(','));
for (const x of rows) console.log(x.f.padEnd(9), x.heavy ? 'mạnh' : 'nhẹ ', 'mô hình vươn', x.vuon, 'm · vệt nhìn từ ngoài tới', x.vet, 'm, rộng ±', x.rong, '° · trúng tới mép thân', x.tam, 'm, ±', x.goc, '°');
await page.addStyleTag({ content: '#hud,#hud *{visibility:hidden!important}' });
for (const [n, p, t] of [['bien_gan', [8.8, 1.65, 23], [12, 2.4, 21.5]], ['bien_xa', [6.5, 1.65, 29.5], [13, 1.9, 21.5]], ['bien_thang', [9.2, 1.7, 21.5], [12, 2.3, 21.5]], ['hoc_dai', [-8.7, 1.65, 27.2], [-10.6, 1.2, 22.4]], ['hoc_dai_ngoai', [-13.4, 1.8, 23.2], [-9.4, 1, 26]]]) {
  const b64 = await page.evaluate(([p, t]) => { const g = window.__game, c = g.camera; c.position.set(...p); c.lookAt(...t); c.fov = 75; c.updateProjectionMatrix(); c.updateMatrixWorld(); g.renderer.setRenderTarget(null); (g.composer ?? g.renderer).render(g.composer ? 0 : g.scene, c); return g.renderer.domElement.toDataURL('image/jpeg', 0.9); }, [p, t]).catch((e) => (console.log(n, e.message), null));
  if (b64 && !process.env.NO_IMG) (await import('node:fs')).writeFileSync(`${dir}/${n}.jpg`, Buffer.from(b64.split(',')[1], 'base64'));
}
await browser.close(); await server.close();
