// Toạ độ thế giới của các điểm ảnh trên một góc nhìn: node scripts/pick.mjs <map> ex ey ez tx ty tz px,py px,py ...
// (khung 1280×720, fov 60 — như look-at.mjs)
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map, ...rest] = process.argv.slice(2);
const cam = rest.slice(0, 6).map(Number), pts = rest.slice(6).map((s) => s.split(',').map(Number));
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  const out = await page.evaluate(async ({ cam, pts }) => {
    const g = window.__game;
    const THREE = await import((await (await fetch('/src/game/meshes.ts')).text()).match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
    const c = new THREE.PerspectiveCamera(60, 1280 / 720, 0.05, 500); c.position.set(cam[0], cam[1], cam[2]); c.lookAt(cam[3], cam[4], cam[5]); c.updateMatrixWorld();
    const rc = new THREE.Raycaster();
    for (const ch of g.chars) { const md = g.models?.get?.(ch.id); if (md) md.root.visible = false; }
    return pts.map(([px, py]) => { rc.setFromCamera(new THREE.Vector2(px / 640 - 1, 1 - py / 360), c); const h = rc.intersectObject(g.mapRoot, true).find((i) => i.object.visible); return h ? `${px},${py} → x ${h.point.x.toFixed(1)} y ${h.point.y.toFixed(1)} z ${h.point.z.toFixed(1)}` : `${px},${py} → không trúng`; });
  }, { cam, pts });
  console.log(out.join('\n'));
} finally { await browser.close(); await server.close(); }
