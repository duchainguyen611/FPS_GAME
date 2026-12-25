// Chụp các chỗ hộp va chạm tàng hình: node scripts/invisible-solids-shots.mjs <map> <tên file> "x,y,z>x,y,z" ["mắt>đích"...]
// Mỗi chỗ 2 ảnh: hình thường và hình có khung hộp va chạm (đỏ: chặn người, xanh: chỉ chặn đạn, lựu) → production/qa/evidence/job-b-2026-12-25/<tên>.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map, name, ...views] = process.argv.slice(2), dir = 'production/qa/evidence/job-b-2026-12-25';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), five = map !== 'co_lang' && map !== 'sa_pa';
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
await page.addInitScript((m) => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), five ? map : 'hue');
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__game?.mapRoot?.children.length > 0, null, { timeout: 180000 });
await page.waitForTimeout(2500);
if (map === 'co_lang') await page.evaluate(() => window.__game.startInfection()); else if (map === 'sa_pa') await page.evaluate(() => window.__game.startTeamDeathmatch('sa_pa'));
else await page.click('#play', { timeout: 120000 });
await page.waitForFunction((m) => window.__game.map.id === m && window.__game.mapRoot.children.length > 0, map, { timeout: 120000 });
await page.waitForTimeout(5000);
const png = await page.evaluate(async (views) => {
  const g = window.__game, THREE = await import('three').catch(() => import('/node_modules/three/build/three.module.js'));
  g.paused = true; g.frame = () => {}; g.update = () => {};
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 450 * views.length; const c2 = cv.getContext('2d');
  const all = { move: [], shot: [] };
  for (const b of g.boxes) {
    const pts = b.shotOnly ? all.shot : all.move;
    const X = [b.minX, b.maxX], Y = [b.minY, b.maxY], Z = [b.minZ, b.maxZ];
    for (const i of [0, 1]) for (const j of [0, 1]) pts.push(X[0], Y[i], Z[j], X[1], Y[i], Z[j], X[i], Y[0], Z[j], X[i], Y[1], Z[j], X[i], Y[j], Z[0], X[i], Y[j], Z[1]);
  }
  const lines = new THREE.Group();
  for (const [pts, color] of [[all.move, 0xff2020], [all.shot, 0x20ff40]]) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, fog: false })); l.frustumCulled = false; lines.add(l);
  }
  g.chars.forEach((c) => { const r = c.model?.root ?? c.root; if (r) r.visible = false; });
  views.forEach((v, i) => {
    const [e, t] = v.split('>').map((s) => s.split(',').map(Number)), cam = g.camera;
    cam.position.set(...e); cam.lookAt(...t); cam.fov = 75; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    for (const k of [0, 1]) {
      if (k) g.scene.add(lines); else g.scene.remove(lines);
      g.postfx.render(false, g.time); c2.drawImage(g.renderer.domElement, k * 800, i * 450, 800, 450);
    }
    c2.fillStyle = '#ff0'; c2.font = '20px sans-serif'; c2.fillText(v, 8, i * 450 + 22);
    g.scene.remove(lines);
  });
  return cv.toDataURL('image/png');
}, views);
writeFileSync(`${dir}/${name}.png`, Buffer.from(png.split(',')[1], 'base64'));
await browser.close(); await server.close();
