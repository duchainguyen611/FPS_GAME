// Chụp nhân vật phe cảnh sát ở chế độ Tử chiến (variant 0..8) đứng thành hàng trước máy ảnh.
// node dm-chars.mjs <thư mục ra tuyệt đối>
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const server = await createServer({ root: process.cwd(), server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  for (const [name, dm, from, n] of [['dm_police', true, 0, 9], ['thief', false, 0, 5]]) {
    await page.evaluate(async ({ dm, from, n }) => {
      const g = window.__game;
      const A = await import('/src/game/assets.ts');
      A.setLocalPlayerCharacter(null);
      const THREE = await import((await (await fetch('/src/game/meshes.ts')).text()).match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
      g.render = () => {};
      const sc = new THREE.Scene();
      sc.background = new THREE.Color(0x9ab0c0);
      sc.add(new THREE.HemisphereLight(0xffffff, 0x666655, 1.6));
      const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 6, 8); sc.add(d);
      for (let i = 0; i < n; i++) {
        const m = A.characterModel(dm ? 'police' : 'thief', from + i, dm);
        if (!m) continue;
        m.scene.position.set((i - (n - 1) / 2) * 1.1, 0, 0);
        sc.add(m.scene);
        const mixer = new THREE.AnimationMixer(m.scene);
        const idle = m.animations.find((a) => /idle/i.test(a.name)) ?? m.animations[0];
        if (idle) { mixer.clipAction(idle).play(); mixer.update(0.1); }
      }
      const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 100);
      cam.position.set(0, 1.3, 11); cam.lookAt(0, 1.0, 0);
      g.renderer.render(sc, cam);
    }, { dm, from, n });
    await page.screenshot({ path: `${out}/${name}.png` });
  }
} finally { await browser.close(); await server.close(); }
