import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ root: 'D:/Code/FPSGame/FPS_GAME', server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate(() => { const g = window.__game; g.startPractice('hue', 0, 'attack'); });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  for (const id of process.argv[2].split(',')) {
    await page.evaluate(async ({ id }) => { const g = window.__game, me = g.player; const mod = await import('/src/game/character.ts'); const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time); }, { id });
    await page.waitForTimeout(1500);
    console.log(id, await page.evaluate(async (id) => { window.__id = id;
      const vm = window.__game.viewmodel; const keys = Object.keys(vm);
      const find = (o, d = 0) => { if (!o || d > 3 || typeof o !== 'object') return null; if (o.constructor?.name === 'FpHands') return o.weapon === window.__id ? o : null; for (const v of (o instanceof Map ? [...o.values()] : Object.keys(o).map((k) => o[k]))) { try { const r = find(v, d + 1); if (r) return r; } catch {} } return null; };
      const h = find(vm.guns) ?? find(vm); if (!h) return 'no hands ' + keys.join(',');
      const THREE = await import('/node_modules/.vite/deps/three.js');
      const { gunGeom } = await import('/src/game/fpReloadPistolSmg.ts');
      const r = h.root, gn = h.gun; const s = new THREE.Vector3(); gn.getWorldScale(s); const rs = new THREE.Vector3(); r.getWorldScale(rs);
      const geo = gunGeom(gn); const f = (v) => v ? v.toArray().map((x) => x.toFixed(3)).join(' ') : null;
      const gp = gn.getWorldPosition(new THREE.Vector3()); r.parent.worldToLocal(gp);
      return { rootName: r.name, rootPos: f(r.position), rootParent: r.parent?.type, gunName: gn.name, gunScale: f(s), rootScale: f(rs), gunInRootParent: f(gp), min: f(geo.min), max: f(geo.max), mag: f(geo.magRest), magParent: h.mag?.parent?.name };
    }, id));
  }
} finally { await browser.close(); await server.close(); }
