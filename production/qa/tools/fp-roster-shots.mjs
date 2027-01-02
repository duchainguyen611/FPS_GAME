// Chụp tay góc nhìn thứ nhất của 8 khủng bố (đổi người liên tục trên CÙNG bộ súng, như lúc xem người khác) + đặc nhiệm.
// Chạy: [SIDE=attack|defend] node production/qa/tools/fp-roster-shots.mjs [thư mục ra] → <T01..T08|CT>_<vật>.png
// Lần 2 của T01 (T01b) phải giống hệt lần đầu: kiểm tra đổi qua đổi lại không lẫn bộ tay.
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const side = process.env.SIDE ?? 'attack', out = process.argv[2] ?? 'production/qa/evidence/roster16/fp';
mkdirSync(out, { recursive: true });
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
  await page.waitForTimeout(800);
  const list = side === 'attack' ? [0, 1, 2, 3, 4, 5, 6, 7, 0] : [4];
  for (const [n, v] of list.entries()) {
    const name = side === 'attack' ? `T0${v + 1}${n === 8 ? 'b' : ''}` : 'CT';
    for (const id of ['ak47', 'glock18', 'dao', 'luuNo', 'bom']) {
      if (id === 'bom' && side !== 'attack') continue;
      const ms = await page.evaluate(async ({ id, v }) => {
        const g = window.__game, me = g.player;
        const R = await import('/src/game/roster.ts'), C = await import('/src/game/character.ts');
        R.assignVariants(g.chars, me.id, v);
        const w = C.newWeapon(id), slot = w.def.slot;
        if (slot === 'grenade') { me.grenades = [id]; me.slots.grenade = w; }
        else me.slots[slot] = w;
        me.switchTo(slot, g.time);
        return w.def.drawTime * 1000;
      }, { id, v });
      await page.waitForTimeout(ms + 500);
      await page.screenshot({ path: `${out}/${name}_${id}.png` });
      if (id !== 'ak47' && id !== 'glock18') continue;
      const rl = await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 1; me.weapon.reserve = 90; me.reloadEnd = 0; me.startReload(g.time); return me.weapon.def.reloadTime * 1000; });
      let at = 0;
      for (const f of [0.2, 0.62]) {
        await page.waitForTimeout(rl * (f - at)); at = f;
        await page.screenshot({ path: `${out}/${name}_${id}_nap${f * 100}.png` });
      }
      await page.waitForTimeout(rl * 0.4 + 300);
    }
    console.log('ok', name);
  }
} finally { await browser.close(); await server.close(); }
