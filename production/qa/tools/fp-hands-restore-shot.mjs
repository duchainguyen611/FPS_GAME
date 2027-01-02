import { chromium } from 'playwright';
const side = process.argv[2] ?? 'attack', out = process.argv[3], tag = process.argv[4] ?? '';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
await page.goto('http://localhost:5173/play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game && window.__game.map?.id === 'hue', null, { timeout: 180000 });
await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
await page.waitForTimeout(1000);
for (const id of ['knife', 'ak47', 'glock18', 'awp']) {
  const info = await page.evaluate(async (id) => {
    const g = window.__game, me = g.player;
    const mod = await import('/src/game/character.ts');
    if (id === 'knife') me.switchTo('knife', g.time); else { const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time); }
    await new Promise((r) => setTimeout(r, 2000));
    const key = id === 'knife' ? 'dao' : id;
    const v = g.viewmodel.guns.get(id) ?? g.viewmodel.guns.get(key);
    const root = v?.g;
    const hands = ['L', 'R'].map((s) => { const h = root?.getObjectByName('FingerHand_' + s); let vis = !!h; for (let p = h; p; p = p.parent) if (!p.visible) vis = false; return h ? (vis ? 'vis' : 'hidden') : 'none'; });
    return { keys: [...g.viewmodel.guns.keys()].join(','), hasHands: !!v?.glb?.hands, hands };
  }, id);
  console.log(side, id, JSON.stringify(info));
  await page.screenshot({ path: `${out}/${tag}${side}_${id}.png` });
}
console.log('errors:', errs.slice(0, 10));
await browser.close();
