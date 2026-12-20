// Camera phụ nhìn tay + súng góc nhìn thứ nhất từ bên ngoài trong suốt clip Reload (kiểm băng đạn xuyên tay / thân súng).
// Chạy: node scripts/weapon-reload-side.mjs [súng=ak47] [v2=on|off]
// → production/qa/evidence/weapon-realism-<súng>/after/reload_side_<phe>_<phần trăm>.png _a (nhìn ngang phải) / _b (chéo dưới trái)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [gun = 'ak47', v2 = 'on', out = 'after'] = process.argv.slice(2);   // out: thư mục con (mặc định after)
const dir = `production/qa/evidence/weapon-realism-${gun}/${out}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  for (const side of ['attack', 'defend']) {
    const team = side === 'attack' ? 'thief' : 'police';
    const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript(({ side, v2 }) => {
      localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' }));
      localStorage.setItem('diem-nong-gun-v2', v2);
    }, { side, v2 });
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.evaluate(async (gun) => {
      const g = window.__game, me = g.player;
      const mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(gun); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
      const THREE = await import('/node_modules/.vite/deps/three.js');
      const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      r.setSize(600, 600, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
      r.setClearColor(0x5a5e66);
      const cam = new THREE.PerspectiveCamera(40, 1, 0.01, 20);
      // Hai góc trong không gian camera góc nhìn thứ nhất (nhìn −Z): ngang bên phải, chéo dưới bên trái
      const views = [[0.95, -0.12, -0.42], [-0.55, -0.75, -0.05]];
      window.__side = () => views.map((p) => {
        const vc = g.vmCamera; vc.updateMatrixWorld(true);
        cam.position.copy(vc.localToWorld(new THREE.Vector3(...p)));
        cam.up.copy(new THREE.Vector3(0, 1, 0).transformDirection(vc.matrixWorld));
        cam.lookAt(vc.localToWorld(new THREE.Vector3(0.12, -0.2, -0.42)));
        r.render(g.vmScene, cam); return r.domElement.toDataURL('image/png');
      });
    }, gun);
    await page.waitForTimeout(2500);
    const rt = await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 5; me.startReload(g.time); return me.weapon.def.reloadTime; });
    let prev = 0;
    for (const f of [0, 0.15, 0.35, 0.55, 0.75, 0.95]) {
      await page.waitForTimeout(Math.max(0, f * rt - prev) * 1000); prev = f * rt;
      const shots = await page.evaluate(() => window.__side());
      shots.forEach((d, i) => writeFileSync(`${dir}/reload_side_${team}_${String(Math.round(f * 100)).padStart(2, '0')}_${'ab'[i]}.png`, Buffer.from(d.split(',')[1], 'base64')));
    }
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
console.log('xong', dir);
