// Đo góc (độ) của súng / ổ súng / gốc viewmodel so với camera tay súng lúc nghỉ và giữa lượt nạp: tìm lớp nào làm súng chĩa lên.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const id = process.argv[2] ?? 'ak47';
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { timeout: 180000 });
  await page.waitForFunction(() => window.__game?.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate(() => { const g = window.__game; g.startPractice('hue', 0, 'attack'); for (const i of ['menu', 'practice-setup']) document.getElementById(i)?.classList.add('hidden'); });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.evaluate(async (id) => { const g = window.__game, me = g.player, mod = await import('/src/game/character.ts'); const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time); }, id);
  await page.waitForTimeout(1800);
  const m = () => page.evaluate(async (id) => {
    const THREE = await import('/node_modules/.vite/deps/three.js'); const g = window.__game, e = g.viewmodel.guns.get(id), cam = g.vmCamera;
    const ci = cam.getWorldQuaternion(new THREE.Quaternion()).invert();
    const d = (o) => { if (!o) return '-'; const q = o.getWorldQuaternion(new THREE.Quaternion()).premultiply(ci); const eu = new THREE.Euler().setFromQuaternion(q); return [eu.x, eu.y, eu.z].map((v) => (v * 57.3).toFixed(0)).join(','); };
    const s = e.glb.gun; const names = ['g', 'root', 'FP', 'Root', 'WeaponSocket', 'gun'];
    const objs = [e.g, g.viewmodel.root, e.g.children[0], s.parent?.parent, s.parent, s];
    const st = e.glb.steady; return 'k=' + (st ? st.k.toFixed(2) + ' same=' + (st.g === e.g) + ' gq=' + e.g.quaternion.toArray().map(v=>v.toFixed(2)) : 'none') + ' ' + names.map((n, i) => n + '=' + d(objs[i]) + (objs[i]?.name ? '(' + objs[i].name + ')' : '')).join('  ');
  }, id);
  console.log('nghi  ', await m());
  await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 1; me.reloadEnd = 0; me.startReload(g.time); });
  await page.waitForTimeout(900); console.log('nap   ', await m());
} finally { await browser.close(); await server.close(); }
