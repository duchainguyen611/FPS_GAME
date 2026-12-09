// Chụp một góc nhìn bất kỳ: node scripts/look-at.mjs <map> <tên> ex ey ez tx ty tz → production/qa/evidence/bullet-shape/<tên>.png (EXPOSURE=0.66: thử mức phơi sáng khác)
// In thêm các mesh có tam giác trong hộp quanh điểm nhìn (±1 m) để biết hình ở đó là gì.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map, name, ...n] = process.argv.slice(2); const [ex, ey, ez, tx, ty, tz] = n.map(Number);
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: '#hud, #crosshair, #fps, #buy-menu, .overlay { display: none !important; }' });
  const info = await page.evaluate(async ({ e, t, exposure }) => {
    const g = window.__game;
    const THREE = await import((await (await fetch('/src/game/meshes.ts')).text()).match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
    g.render = () => {};
    if (exposure) g.renderer.toneMappingExposure = exposure;
    const cam = g.camera.clone(); cam.position.set(...e); cam.lookAt(new THREE.Vector3(...t)); cam.fov = 60; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    g.renderer.render(g.scene, cam);
    const box = new THREE.Box3(new THREE.Vector3(t[0] - 1, t[1] - 1, t[2] - 1), new THREE.Vector3(t[0] + 1, t[1] + 1, t[2] + 1));
    const found = [];
    g.scene.traverse((o) => { if (o.isMesh && o.geometry) { const b = new THREE.Box3().setFromObject(o); if (b.intersectsBox(box)) found.push(`${o.name || o.type} inst=${!!o.isInstancedMesh} vis=${o.visible} transp=${[].concat(o.material).map((m) => m.transparent + '/' + m.opacity).join(',')}`); } });
    return found.slice(0, 15);
  }, { e: [ex, ey, ez], t: [tx, ty, tz], exposure: Number(process.env.EXPOSURE ?? 0) });
  console.log(info.join('\n'));
  await page.screenshot({ path: `production/qa/evidence/${process.env.OUT ?? "bullet-shape"}/${name}.png` });
} finally { await browser.close(); await server.close(); }
