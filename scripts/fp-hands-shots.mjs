// Chụp bàn tay 5 ngón góc nhìn thứ nhất trong trận thật: đứng yên, đang bắn (ngón trỏ bóp cò), kiểm súng, nạp đạn, rút súng,
// kèm camera phụ nhìn tay + súng từ bên ngoài (bên phải, dưới-trái) để soi chỗ cầm.
// Chạy: [HANDS=off] [SIDES=attack,defend] node scripts/fp-hands-shots.mjs <thư mục> [súng=ak47]
// → production/qa/evidence/fp-hands-game/<thư mục>/<phe>_<trạng thái>[_a|_b].png
// HANDS=off ghi localStorage 'diem-nong-fp-hands' = 'off' (tay khối cũ) để so trước/sau.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [tag = 'now', gun = 'ak47'] = process.argv.slice(2);
const dir = `production/qa/evidence/fp-hands-game/${tag}`;
mkdirSync(dir, { recursive: true });
const sides = (process.env.SIDES ?? 'attack,defend').split(',');
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', undefined, 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  for (const side of sides) {
    const team = side === 'attack' ? 'thief' : 'police';
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.log('console.error', m.text()); });
    await page.addInitScript(({ side, hands }) => {
      localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' }));
      if (hands === 'off') localStorage.setItem('diem-nong-fp-hands', 'off');
    }, { side, hands: process.env.HANDS ?? 'on' });
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.evaluate(async ({ gun }) => {
      const g = window.__game, me = g.player;
      const mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(gun); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
      const THREE = await import('/node_modules/.vite/deps/three.js');
      const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      r.setSize(700, 700, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
      r.setClearColor(0x5a5e66);
      const cam = new THREE.PerspectiveCamera(34, 1, 0.01, 20);
      // Hai góc trong hệ camera góc nhìn thứ nhất (nhìn −Z): ngang bên phải, chéo dưới bên trái
      const views = [[[0.8, -0.14, -0.3], [0.08, -0.17, -0.36]], [[-0.45, -0.7, -0.12], [0.06, -0.15, -0.4]]];
      window.__side = () => views.map(([p, t]) => {
        const vc = g.vmCamera; vc.updateMatrixWorld(true);
        cam.position.copy(vc.localToWorld(new THREE.Vector3(...p)));
        cam.up.copy(new THREE.Vector3(0, 1, 0).transformDirection(vc.matrixWorld));
        cam.lookAt(vc.localToWorld(new THREE.Vector3(...t)));
        r.render(g.vmScene, cam); return r.domElement.toDataURL('image/png');
      });
      window.__fireT = 0;
      window.__fire = (on) => { clearInterval(window.__fireT); if (on) { const ms = 60000 / w.def.rpm; g.viewmodel.onShot(); window.__fireT = setInterval(() => g.viewmodel.onShot(), ms); } };
    }, { gun });
    const snap = async (n) => {
      await page.screenshot({ path: `${dir}/${team}_${n}.png` });
      const shots = await page.evaluate(() => window.__side());
      shots.forEach((d, i) => writeFileSync(`${dir}/${team}_${n}_${'ab'[i]}.png`, Buffer.from(d.split(',')[1], 'base64')));
    };
    await page.waitForTimeout(2500);
    await snap('idle');
    // Đang bắn: giữ loạt, chụp giữa loạt (ngón trỏ phải đang bóp)
    await page.evaluate(() => window.__fire(true));
    await page.waitForTimeout(260);
    await snap('fire');
    await page.evaluate(() => window.__fire(false));
    await page.waitForTimeout(500);
    await snap('fire_after');
    await page.evaluate(() => window.__game.viewmodel.inspect());
    for (const t of [500, 1300, 2300]) { await page.waitForTimeout(t - (t === 500 ? 0 : t === 1300 ? 500 : 1300)); await snap(`inspect_${t}`); }
    await page.waitForTimeout(2500);
    const rt = await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 5; me.startReload(g.time); return me.weapon.def.reloadTime; });
    let prev = 0;
    for (const f of [0.25, 0.5, 0.75]) {
      await page.waitForTimeout((f * rt - prev) * 1000); prev = f * rt;
      await snap(`reload_${Math.round(f * 100)}`);
    }
    await page.waitForTimeout((rt - prev) * 1000 + 800);
    // Rút súng: đổi sang dao rồi rút lại
    await page.evaluate(() => { const g = window.__game, me = g.player; me.switchTo('knife', g.time); });
    await page.waitForTimeout(900);
    await page.evaluate(() => { const g = window.__game, me = g.player; me.switchTo('primary', g.time); });
    await page.waitForTimeout(220);
    await snap('draw');
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
console.log('xong', dir);
