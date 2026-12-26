// Chụp map Sa Pa (Đấu đội) bằng đúng đường vẽ của game: node scripts/sa-pa-shots.mjs [tên góc ...]
// LUA=1: chụp thêm 4 khung cách nhau 0,2 giây (giờ thật) ở mỗi góc để xem lửa động → <tên>_0.png … _3.png.
// → production/qa/evidence/sa-pa/<tên>.png; in số lệnh vẽ, tam giác từng góc. QUALITY=low|medium|high|ultra (mặc định high).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const E = 1.62;
/** [mắt, điểm nhìn, góc nhìn dọc] */
const VIEWS = {
  'tren-cao': [[0, 88, 52], [0, 0, 3], 50],
  'xien-tay-nam': [[-46, 30, 58], [0, 0, 0], 50],
  'san-cho-tu-ban': [[1.6, E, 18.4], [-1, 2.2, 0], 70],
  'san-cho-tu-tram': [[-2, E, -18], [1, 2.2, 0], 70],
  'binh-phong': [[5.6, E, 5.2], [-1, 1.7, 0], 70],
  'nha-go-ngoai': [[-20, E, 19.5], [-24, 1.9, 4], 70],
  'nha-go-trong': [[-19.2, E, 5], [-25, 1.5, -1], 75],
  'pho-go': [[-13.4, E, 9.2], [-16.8, 1.7, -6], 70],
  'nha-da-ngoai': [[20, E, -19.5], [24, 1.9, -4], 70],
  'nha-da-trong': [[19.2, E, -5], [25, 1.5, 1], 75],
  'pho-da': [[12.8, E, -9], [17, 1.6, 5], 70],
  'ban-may': [[-12, E, 37.5], [3, 2.2, 26], 75],
  'tram-kiem-lam': [[12, E, -37.5], [-3, 2.2, -26], 75],
  'ngo-cui': [[-30, E, 10], [-30, 1.6, -6], 70],
  'hanh-lang': [[-26, E, 20.4], [0, 1.8, 19.6], 70],
  'sat-tuong': [[-9, E, 20.6], [-11.8, 1.9, 22], 65],
  'lo-suoi-go': [[-21.9, 1.35, 3.1], [-22.75, 0.75, 0.6], 62],
  'lo-suoi-da': [[21.7, 1.35, -3.1], [22.75, 0.75, -0.6], 62],
  'lua-ngang': [[-20.9, 1.1, 1.75], [-22.7, 0.62, 0.6], 50],
  'ruong-nui': [[2, 5.2, 30], [40, 7, -46], 60],
};
const only = process.argv.slice(2).filter((a) => VIEWS[a]);
const OUT = process.env.OUT ?? 'production/qa/evidence/sa-pa';
mkdirSync(OUT, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error', ...(process.env.CACHE ? { cacheDir: `node_modules/.vite-${process.env.CACHE}` } : {}) });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt khác */ } }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
  await page.addInitScript((quality) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), process.env.QUALITY ?? 'high');
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__game.startTeamDeathmatch('sa_pa'));
  await page.waitForFunction(() => window.__game.map.id === 'sa_pa', null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  await page.addStyleTag({ content: '#hud, #hud *, body > *:not(canvas):not(:has(canvas)), #hud, #hub, #menu, #crosshair, #fps, #buy-menu, .overlay, .screen, .hub { visibility: hidden !important; } canvas { visibility: visible !important; }' });
  await page.evaluate(() => { const g = window.__game; g.render = () => {}; g.update = () => {}; g.renderer.info.autoReset = false; });
  console.log('tam giác từng lớp', JSON.stringify(await page.evaluate(() => { const o = {}; window.__game.scene.getObjectByName('sa-pa').children.forEach((m) => { o[m.name] = m.geometry.attributes.position.count / 3; }); return o; })));
  await page.evaluate(() => { window.__game.scene.children.forEach((c) => { if (c.name !== 'map' && !c.isLight && c.type !== 'Object3D') c.visible = false; }); });
  for (const [name, [eye, to, fov]] of Object.entries(VIEWS)) {
    if (only.length && !only.includes(name)) continue;
    const info = await page.evaluate(({ eye, to, fov }) => {
      const g = window.__game, c = g.camera;
      g.scene.traverse((o) => { if (o.userData.charId !== undefined) o.visible = false; });
      for (const ch of g.chars ?? []) if (ch.mesh?.root) ch.mesh.root.visible = false;
      c.position.set(...eye); c.fov = fov; c.updateProjectionMatrix(); c.up.set(0, 1, 0); c.lookAt(...to); c.updateMatrixWorld(true);
      const sky = g.scene.getObjectByName('sky'); if (sky) sky.position.copy(c.position);
      const post = Object.values(g).find((v) => v && typeof v === 'object' && v.composer && typeof v.render === 'function');
      const csm = Object.values(g).find((v) => v && typeof v === 'object' && Array.isArray(v.lights) && typeof v.update === 'function');
      let r;
      for (let i = 0; i < 3; i++) { csm?.update?.(); g.renderer.info.reset(); post.render(false, 1); r = { ...g.renderer.info.render }; }
      return { calls: r.calls, triangles: r.triangles, post: post.describe() };
    }, { eye, to, fov });
    await page.screenshot({ path: `${OUT}/${name}.png` });
    console.log(name, JSON.stringify(info));
    if (!process.env.LUA) continue;
    const { frames, at } = await page.evaluate(async () => {
      const g = window.__game, post = Object.values(g).find((v) => v && typeof v === 'object' && v.composer && typeof v.render === 'function'), frames = [], at = [], t0 = performance.now();
      while (frames.length < 4) { await new Promise((r) => requestAnimationFrame(r)); post.render(false, 1); const t = performance.now() - t0; if (t >= frames.length * 200) { at.push(Math.round(t)); frames.push(g.renderer.domElement.toDataURL('image/png')); } }
      return { frames, at };
    });
    frames.forEach((f, i) => writeFileSync(`${OUT}/${name}_${i}.png`, Buffer.from(f.split(',')[1], 'base64')));
    console.log(name, 'khung lửa lúc (ms)', at.join(' '));
  }
} finally { await browser.close(); await server.close(); }
