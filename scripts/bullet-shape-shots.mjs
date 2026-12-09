// Bắn một lưới đạn vào tán bonsai khu A (Huế), so số phát dừng ở hộp tán cây trước / sau khi đối chiếu hình thật,
// rồi chụp ảnh lỗ đạn. Chạy: node scripts/bullet-shape-shots.mjs → production/qa/evidence/bullet-shape/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const dir = 'production/qa/evidence/bullet-shape';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running && !!window.__game.effects.surfaces, null, { timeout: 90000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps, #buy-menu, .overlay { display: none !important; }' });
  const res = await page.evaluate(async () => {
    const g = window.__game;
    const src = await (await fetch('/src/game/meshes.ts')).text();
    const THREE = await import(src.match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
    for (const b of g.bots ?? []) b.update = () => {};
    const me = g.player, def = me.weapon.def;
    const eye = new THREE.Vector3(-49.3, 3.9, -36.5);
    // Lưới tia quét qua tán bonsai (-50.09..-48.58, y 3..4.22, z -42.39..-41.34) và rộng ra xung quanh
    const rays = [];
    for (let x = -51; x <= -47.6; x += 0.17) for (let y = 2.6; y <= 4.8; y += 0.11) rays.push(new THREE.Vector3(x, y, -41.6).sub(eye).normalize());
    const shoot = (present) => {
      let onFoliage = 0, pen = 0; const kinds = {}; const fx = { imp: [], blood: [] };
      for (const d of rays) {
        const f = { imp: [], blood: [] };
        g.traceShot(me, def, eye, d, false, f);
        onFoliage += f.imp.filter((i) => i[6] === "foliage").length; pen += (f.pen ?? []).filter((p) => p[6] === "foliage").length; for (const i of f.imp) kinds[i[6]] = (kinds[i[6]] ?? 0) + 1;
        if (present) { fx.imp.push(...f.imp); (fx.pen ??= []).push(...(f.pen ?? [])); }
      }
      if (present) g.presentShot(me, def, eye.clone(), fx);
      return { onFoliage, pen, kinds };
    };
    const eff = g.effects;
    Object.defineProperty(eff, 'surfaces', { value: null, configurable: true });
    const before = shoot(false);
    delete eff.surfaces;
    const after = shoot(true);
    g.render = () => {};
    for (const c of g.chars) { const md = g.models?.get?.(c.id); if (md) md.root.visible = false; }
    const shots = [];
    for (const [ex, ey, ez] of [[-49.3, 3.9, -37.8], [-52.3, 3.6, -39.2]]) {
      const cam = g.camera.clone();
      cam.position.set(ex, ey, ez); cam.lookAt(new THREE.Vector3(-49.3, 3.5, -41.8)); cam.fov = 70; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      shots.push(cam);
    }
    window.__cams = shots;
    return { rays: rays.length, before, after };
  });
  console.log(JSON.stringify(res));
  for (let i = 0; i < 2; i++) {
    await page.evaluate((i) => { const g = window.__game; g.effects.update?.(0.016, g.camera); g.renderer.render(g.scene, window.__cams[i]); }, i);
    await page.screenshot({ path: `${dir}/bonsai_A_${i + 1}.png` });
  }
} finally { await browser.close(); await server.close(); }
