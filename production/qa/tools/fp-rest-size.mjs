// Đo cỡ súng góc nhìn thứ nhất ở tư thế nghỉ: chiếu Box3 của Weapon_<id> qua vmCamera ra khung 1280x720, in bbox (px) + chụp ảnh.
// cwd = gốc dự án hoặc worktree cũ. SIDE=attack|defend OUT=<thư mục ảnh> node fp-rest-size.mjs ak47,mp5sd
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const guns = process.argv[2].split(','); const side = process.env.SIDE ?? 'attack', out = process.env.OUT; if (out) mkdirSync(out, { recursive: true });
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript((s) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: s, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((s) => { const g = window.__game; g.startPractice('hue', 0, s); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const id of guns) {
    await page.evaluate(async (id) => { const g = window.__game, me = g.player, mod = await import('/src/game/character.ts'); me.yaw = 0; me.pitch = 0.05; const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time); }, id);
    await page.waitForTimeout(2500);
    const r = await page.evaluate(async (id) => {
      const g = window.__game, THREE = await import('/node_modules/.vite/deps/three.js');
      g.vmScene.updateMatrixWorld(true);
      let gun = null; g.vmScene.traverse((o) => { if (!gun && o.name === 'Weapon_' + id) gun = o; });
      if (!gun) return null;
      const cam = g.vmCamera; const v = new THREE.Vector3(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
      gun.traverse((o) => { if (!o.isMesh || !o.visible) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(cam); const X = (v.x + 1) * 640, Y = (1 - v.y) * 360; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); n++; } });
      const c = new THREE.Vector3(); new THREE.Box3().setFromObject(gun).getCenter(c);
      return { x0: Math.round(x0), x1: Math.round(x1), y0: Math.round(y0), y1: Math.round(y1), w: Math.round(x1 - x0), h: Math.round(y1 - y0), dist: +c.length().toFixed(3), n };
    }, id);
    if (out) await page.screenshot({ path: `${out}/${id}_${side}_rest.png` });
    console.log(JSON.stringify({ id, side, ...r }));
  }
} finally { await browser.close(); await server.close(); }
