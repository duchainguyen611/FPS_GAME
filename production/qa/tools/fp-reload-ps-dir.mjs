// Đo hướng nòng (+Z súng) trong hệ camera lúc nghỉ và trong lúc nạp; chụp ảnh lúc nghỉ để so.
// node production/qa/tools/fp-reload-ps-dir.mjs glock18,p90 → production/qa/evidence/fp-reload/pistol-smg/thief/<súng>_nghi.png
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate(() => { const g = window.__game; g.startPractice('hue', 0, 'attack'); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  for (const id of process.argv[2].split(',')) {
    const dur = await page.evaluate(async (id) => { const g = window.__game, me = g.player; const mod = await import('/src/game/character.ts'); const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time); return w.def.reloadTime; }, id);
    await page.waitForTimeout(1800);
    const meas = () => page.evaluate(async (id) => {
      const THREE = await import('/node_modules/.vite/deps/three.js');
      const vm = window.__game.viewmodel;
      let gun = null; vm.root.traverse((o) => { if (!gun && o.name === 'Weapon_' + id) { let v = true; for (let p = o; p; p = p.parent) v = v && p.visible; if (v) gun = o; } });
      if (!gun) return 'no gun';
      const q = gun.getWorldQuaternion(new THREE.Quaternion());
      const cq = vm.camera.getWorldQuaternion(new THREE.Quaternion()).invert();
      const d = new THREE.Vector3(0, 0, 1).applyQuaternion(q).applyQuaternion(cq);
      return d.toArray().map((x) => x.toFixed(2)).join(' ');
    }, id);
    const out = ['nghỉ ' + await meas()];
    writeFileSync(`production/qa/evidence/fp-reload/pistol-smg/thief/${id}_nghi.png`, await page.screenshot());
    await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 1; me.startReload(g.time); });
    const t0 = Date.now();
    for (const f of [0.1, 0.3, 0.5, 0.8, 0.95]) { await page.waitForTimeout(Math.max(0, dur * 1000 * f - (Date.now() - t0))); out.push(`${f}: ${await meas()}`); }
    console.log(id, out.join(' | '));
    await page.waitForTimeout(dur * 1000);
  }
} finally { await browser.close(); await server.close(); }
