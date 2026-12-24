// Ảnh cận cú lên đạn lúc rút súng (fpDraw + FpHands.rackSample): mỗi súng chụp ở p = rackAt − 0.04, rackAt, rackAt + 0.04.
// Chạy: [SIDE=attack|defend] node production/qa/tools/fp-draw-rack-shots.mjs <súng,…> → production/qa/evidence/fp-clip-check/draw-rack/<phe>/
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const guns = (process.argv[2] ?? 'ak47').split(',');
const side = process.env.SIDE ?? 'attack';
const team = side === 'attack' ? 'thief' : 'police';
const dir = `production/qa/evidence/fp-clip-check/draw-rack/${team}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  for (const id of guns) {
    await page.evaluate(async (id) => { const g = window.__game, me = g.player; const mod = await import('/src/game/character.ts'); const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time); }, id);
    await page.waitForTimeout(1500);
    for (const dp of [-0.04, 0, 0.04]) {
      // Dừng đồng hồ game đúng lúc cần chụp: rút lại súng, chạy tới thời điểm, rồi chụp (sai lệch ≈ 1 khung)
      const info = await page.evaluate(async ({ dp }) => {
        const g = window.__game, me = g.player, def = me.weapon.def;
        const { drawStyleFor } = await import('/src/game/fpDraw.ts');
        const ds = drawStyleFor(def.id, def.kind);
        if (!ds) return null;
        const sl = def.slot; me.switchTo('knife', g.time); me.switchTo(sl, g.time + 0.001);
        return { ms: Math.max(0, (ds.rackAt + dp) * def.drawTime * 1000), rackAt: ds.rackAt };
      }, { dp });
      if (!info) { console.log(id, 'không có kiểu rút'); break; }
      await page.waitForTimeout(info.ms);
      writeFileSync(`${dir}/${id}_${dp < 0 ? 'truoc' : dp > 0 ? 'sau' : 'rack'}.png`, await page.screenshot({ clip: { x: 480, y: 240, width: 800, height: 480 } }));
      await page.waitForTimeout(1500);
    }
    console.log('ok', id);
  }
} finally { await browser.close(); await server.close(); }
