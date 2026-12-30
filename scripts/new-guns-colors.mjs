/**
 * Một ảnh ghép xem nhanh màu và dáng nhiều khẩu trong game (góc nhìn thứ nhất, map thật): cầm yên, xem súng, và lúc nạp ở các nấc cho trước.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/new-guns-colors.mjs <tên> <attack|defend> <mã map> <nấc nạp, ví dụ 0.4,0.55 hoặc -> <mã súng…>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [tag, side, map, marks, ...guns] = process.argv.slice(2), base = process.env.SHOT_URL ?? 'http://localhost:5199/', dir = 'production/qa/evidence/new-guns';
const at = marks === '-' ? [] : marks.split(',').map(Number);
mkdirSync(dir, { recursive: true });
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const page = await (await browser.newContext({ viewport: { width: 1120, height: 630 } })).newPage(), shots = [];
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript(([side, map]) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), [side, map]);
await page.goto(base + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await page.evaluate(async ([side, map]) => {
  window.__game.startPractice(map, 0, side);
  const st = document.createElement('style'); st.textContent = 'body > *:not(canvas):not(:has(canvas)), #menu, #hud { display: none !important; }'; document.head.append(st);
  window.__newWeapon = (await import('/src/game/character.ts')).newWeapon;
}, [side, map]);
await page.waitForTimeout(1000);
const snap = async (name) => shots.push([name, (await page.screenshot({ type: 'jpeg', quality: 88, clip: { x: 420, y: 230, width: 700, height: 400 } })).toString('base64')]);
for (const id of guns) {
  await page.evaluate((id) => { const g = window.__game, me = g.player, w = window.__newWeapon(id); w.def = { ...w.def, drawTime: 0.1 }; me.slots.primary = w; me.current = 'knife'; me.switchTo('primary', g.time); }, id);
  await page.waitForTimeout(700); await snap(`${id} cầm`);
  await page.evaluate(() => window.__game.viewmodel.inspect()); await page.waitForTimeout(900); await snap(`${id} xem`);
  if (at.length) { await page.waitForTimeout(1900); await page.evaluate(() => { const g = window.__game; g.player.weapon.mag = 1; g.player.startReload(g.time); });
    for (const f of at) { await page.waitForFunction((f) => { const g = window.__game, me = g.player; return !me.isReloading(g.time) || 1 - (me.reloadEnd - g.time) / me.weapon.def.reloadTime >= f; }, f, { polling: 'raf' }); await snap(`${id} nạp ${f}`); } }
}
const sheet = await (await browser.newContext({ viewport: { width: 1680, height: 100 } })).newPage(), cols = at.length ? 2 + at.length : 4;
await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},1fr);font:bold 16px sans-serif">${shots.map(([n, d]) => `<div style="position:relative"><img style="width:100%;display:block" src="data:image/jpeg;base64,${d}"><b style="position:absolute;left:6px;top:4px;color:#fff;background:#000a;padding:1px 6px">${n}</b></div>`).join('')}`);
writeFileSync(`${dir}/${tag}.jpg`, await sheet.screenshot({ type: 'jpeg', quality: 88, fullPage: true })); console.log(`xong ${dir}/${tag}.jpg`);
await browser.close();
