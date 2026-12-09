// Chụp các chỗ đã bù hộp va chạm (src/world/maps/holePatch.json): hộp bù vẽ khung đỏ đè lên cảnh.
// Chạy: node scripts/hole-shots.mjs → production/qa/evidence/map-holes/<map>_<tên>.png
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

// [tên, mắt x y z, nhìn tới x y z]
const SPOTS = {
  hue: [
    ['hao_cay_bonsai', [-51, 3.2, 12], [-55, 2.6, 17]],
    ['a_lu_huong', [-42, 3.4, -48], [-42, 2.9, -53.7]],
    ['a_ban_tho', [-40, 3.6, -35], [-44, 2.8, -38]],
  ],
  ha_noi: [
    ['giua_bon_cay', [6, 2.2, 4], [0, 1, 11]],
    ['cay_da_re', [20, 2.4, -6], [26, 2.6, -10.4]],
    ['cong_vom', [-52, 1.8, 26], [-52, 3, 32]],
  ],
  sai_gon: [
    ['chong_thung', [-10, 3.6, -11], [-10, 2, -16.5]],
    ['bon_cay', [37, 2.4, -48], [37, 0.8, -54]],
  ],
};

const patch = JSON.parse(readFileSync('src/world/maps/holePatch.json', 'utf8'));
const dir = 'production/qa/evidence/map-holes';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  for (const [map, spots] of Object.entries(SPOTS)) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript((m) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: m, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction((m) => !!window.__game && window.__game.map.id === m, map, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.addStyleTag({ content: '#hud, #crosshair, #fps, #buy-menu, .overlay { display: none !important; }' });
    await page.waitForTimeout(2500);
    for (const [name, eye, at] of spots) {
      for (const boxes of [false, true]) {
        await page.evaluate(async ({ eye, at, list, boxes }) => {
          const g = window.__game;
          // Lớp three của chính game (cùng bản Vite đã gói), lấy đường dẫn từ một file nguồn
          const src = await (await fetch('/src/game/meshes.ts')).text();
          const THREE = await import(src.match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
          g.render = () => {};
          for (const c of g.chars) { const md = g.models?.get?.(c.id); if (md) md.root.visible = false; }
          const old = g.scene.getObjectByName('hole_dbg');
          if (old) old.parent.remove(old);
          if (boxes) {
            const pos = [];
            for (const [, x0, y0, z0, x1, y1, z1] of list) {
              const c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
              for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) pos.push(...c[a], ...c[b]);
            }
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            const ln = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xff2020, depthTest: false }));
            ln.name = 'hole_dbg'; ln.renderOrder = 999;
            g.scene.add(ln);
          }
          const cam = g.camera.clone();
          cam.position.set(...eye); cam.lookAt(new THREE.Vector3(...at)); cam.fov = 70; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
          g.renderer.render(g.scene, cam);
        }, { eye, at, list: patch[map], boxes }).catch((e) => console.log(name, e.message));
        await page.screenshot({ path: `${dir}/${map}_${name}${boxes ? '_hop' : ''}.png` });
      }
    }
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
