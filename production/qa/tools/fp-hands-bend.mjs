// Đo độ gập tay trong game lúc đứng yên (giống hand-lab): góc khuỷu (cánh tay trên ↔ cẳng tay), cổ tay (cẳng tay ↔ trục bàn tay).
// Chạy: [SIDE=attack|defend] node production/qa/tools/fp-hands-bend.mjs <súng,…|luu_no,…>
import { createServer } from 'vite';
import { chromium } from 'playwright';
const guns = (process.argv[2] ?? 'glock18').split(',');
const side = process.env.SIDE ?? 'attack';
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(({ side }) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), { side });
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate(({ side }) => { const g = window.__game; g.startPractice('hue', 0, side); document.getElementById('menu')?.classList.add('hidden'); }, { side });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  for (const id of guns) {
    await page.evaluate(() => { const g = window.__game; g.player.switchTo('knife', g.time); });
    await page.waitForTimeout(400);
    await page.evaluate(async ({ id }) => {
      const g = window.__game, me = g.player;
      if (id.startsWith('luu')) { const gid = id.replace(/_([a-z])/g, (_, c) => c.toUpperCase()); me.grenades = [gid]; me.refreshGrenadeSlot(gid); me.switchTo('grenade', g.time); return; }
      const mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
    }, { id });
    await page.waitForTimeout(2200);
    const res = await page.evaluate(async () => {
      const g = window.__game;
      const THREE = await import('/node_modules/.vite/deps/three.js');
      const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
      const N = {};
      g.vmScene.updateMatrixWorld(true);
      g.vmScene.traverse((o) => { if (/^(UpperArm|LowerArm|Hand)_[LR]$/.test(o.name) && shown(o)) N[o.name] = o; });
      const out = [];
      for (const s of ['L', 'R']) {
        if (!N['Hand_' + s]) continue;
        const p = (n) => N[n + '_' + s].getWorldPosition(new THREE.Vector3());
        const up = p('LowerArm').sub(p('UpperArm')), fo = p('Hand').sub(p('LowerArm'));
        const ax = new THREE.Vector3(0, -1, 0).applyQuaternion(N['Hand_' + s].getWorldQuaternion(new THREE.Quaternion()));
        const deg = (a, b) => THREE.MathUtils.radToDeg(a.angleTo(b)).toFixed(0);
        out.push(`${s}: khuỷu ${deg(up, fo)}° cổ tay ${deg(fo, ax)}°`);
      }
      return out.join('  ');
    });
    console.log(id.padEnd(14), res);
  }
} finally { await browser.close(); await server.close(); }
