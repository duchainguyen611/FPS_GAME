// Chụp vài góc map Huế (Đại Nội, Cổng gỗ, bản đồ lớn) để duyệt sửa đổi.
// Chạy: node scripts/hue-shots.mjs [hậu tố] → production/qa/evidence/hue-fix/<tên><hậu tố>.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? '';
// [tên, mắt x y z, nhìn tới x y z]
const SPOTS = [
  // Huế v4: Đại Nội ở nam (z 45…58,5), Cổng gỗ trên Đường dài (z −37,5…−35,5)
  ['dai_noi_nam', [12, 1.7, 40], [18, 3, 54]],
  ['dai_noi_nam_xa', [12, 6, 34], [18, 2, 54]],
  ['cong_go_bac', [42, 1.7, -46], [40, 1.7, -36]],
  ['cong_go_nam', [30, 1.7, -28], [40, 1.7, -36]],
];
const dir = 'production/qa/evidence/hue-fix';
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
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  // Bản đồ lớn (giữ M) — chụp trước khi tắt vẽ khung hình
  // Bản đồ lớn: vẽ thẳng bằng hàm của HUD lên canvas bản đồ lớn rồi hiện nó (phím M cần khoá chuột)
  await page.evaluate(() => {
    const g = window.__game, h = g.hud, me = g.player;
    const el = h.bigMap; el.style.cssText += ';display:block;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99';
    el.parentElement && (el.parentElement.style.display = 'block');
    for (let p = el.parentElement; p; p = p.parentElement) p.classList?.remove('hidden');
    h.drawBigMap(me, 0, g.chars, () => false, null, [], { x: me.pos.x, z: me.pos.z });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dir}/ban_do_lon${tag}.png` });
  await page.evaluate(() => { window.__game.hud.bigMap.style.display = 'none'; });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps, #buy-menu, .overlay { display: none !important; }' });
  for (const [name, eye, at] of SPOTS) {
    await page.evaluate(async ({ eye, at }) => {
      const g = window.__game;
      const src = await (await fetch('/src/game/meshes.ts')).text();
      const THREE = await import(src.match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
      g.render = () => {};
      for (const c of g.chars) { const md = g.models?.get?.(c.id); if (md) md.root.visible = false; }
      const cam = g.camera.clone();
      cam.position.set(...eye); cam.lookAt(new THREE.Vector3(...at)); cam.fov = 70; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      g.renderer.render(g.scene, cam);
    }, { eye, at });
    await page.screenshot({ path: `${dir}/${name}${tag}.png` });
  }
} finally { await browser.close(); await server.close(); }
