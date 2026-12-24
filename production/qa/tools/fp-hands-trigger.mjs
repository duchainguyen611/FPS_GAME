// Đo ngón trỏ phải so với lưỡi cò trong game: khoảng cách từ đệm đốt ngón cuối tới điểm cò (FP_GRIPS[súng].right.trigger,
// hệ súng) lúc đứng yên và lúc đang bắn (cm). Bóp cò đúng: lúc bắn đệm ngón lùi về sau (z giảm) vài mm so với lúc đứng yên.
// Chạy: [SIDE=attack|defend] node production/qa/tools/fp-hands-trigger.mjs <súng,…>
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
  await page.evaluate(async ({ side }) => {
    const g = window.__game; g.startPractice('hue', 0, side); document.getElementById('menu')?.classList.add('hidden');
    const THREE = await import('/node_modules/.vite/deps/three.js');
    const { FP_GRIPS } = await import('/src/game/fpGrips.ts');
    const { HAND } = await import('/src/game/fpHand.ts');
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    window.__trig = (id) => {
      g.vmScene.updateMatrixWorld(true);
      let gun = null, d2 = null;
      g.vmScene.traverse((o) => { if (!shown(o)) return; if (o.name === 'Weapon_' + id) gun = o; if (o.name === 'Finger_R_1_2') d2 = o; });
      const tr = FP_GRIPS[id]?.right?.trigger;
      if (!gun || !d2 || !tr) return null;
      const pad = new THREE.Vector3(0, -HAND.seg[0][2] * 0.5, -HAND.fingerT * 0.45).applyMatrix4(d2.matrixWorld).applyMatrix4(gun.matrixWorld.clone().invert());
      const t = new THREE.Vector3(...tr);
      return { d: pad.distanceTo(t) * 100, p: [pad.x * 100, pad.y * 100, pad.z * 100] };
    };
  }, { side });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  for (const id of guns) {
    await page.evaluate(() => { const g = window.__game; g.player.switchTo('knife', g.time); });
    await page.waitForTimeout(400);
    await page.evaluate(async ({ id }) => {
      const g = window.__game, me = g.player;
      const mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
      window.__rpm = w.def.rpm;
    }, { id });
    await page.waitForTimeout(2200);
    const idle = await page.evaluate(({ id }) => window.__trig(id), { id });
    await page.evaluate(() => { const g = window.__game; g.viewmodel.onShot(); window.__fireT = setInterval(() => g.viewmodel.onShot(), 60000 / window.__rpm); });
    await page.waitForTimeout(260);
    const fire = await page.evaluate(({ id }) => window.__trig(id), { id });
    await page.evaluate(() => clearInterval(window.__fireT));
    await page.waitForTimeout(700);
    const f = (r) => (r ? `cách cò ${r.d.toFixed(1)} cm (đệm x ${r.p[0].toFixed(1)} y ${r.p[1].toFixed(1)} z ${r.p[2].toFixed(1)})` : 'không đo được');
    const dz = idle && fire ? (fire.p[2] - idle.p[2]).toFixed(1) : '?';
    console.log(id.padEnd(14), 'đứng yên:', f(idle), '| bắn:', f(fire), `| lùi z ${dz} cm`);
  }
} finally { await browser.close(); await server.close(); }
