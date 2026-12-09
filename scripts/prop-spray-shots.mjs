// Bắn một loạt đạn vào các vật nhỏ có hộp va chạm "rỗng" nhiều nhất (tượng, vạc, cây…) rồi chụp ảnh lỗ đạn.
// In thêm các mesh trong suốt (lưới hình không gom: đạn bay qua). Chạy: node scripts/prop-spray-shots.mjs [map] [số vật]
import { createServer } from 'vite';
import { chromium } from 'playwright';
const map = process.argv[2] ?? 'hue', count = +(process.argv[3] ?? 4);
// Tuỳ chọn: chỉ xét vật trong vùng x0 z0 x1 z1
const area = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
const dir = 'production/qa/evidence/bullet-shape';
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running && !!window.__game.effects.surfaces, null, { timeout: 120000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps, #buy-menu, .overlay { display: none !important; }' });
  const props = await page.evaluate(async ({ count, area }) => {
    const g = window.__game, grid = g.effects.surfaces;
    const THREE = await import((await (await fetch('/src/game/meshes.ts')).text()).match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
    const transp = [];
    g.mapRoot.traverse((o) => { if (o.isMesh && o.visible && [].concat(o.material).every((m) => m.transparent && m.opacity < 0.95)) transp.push(o.name || o.type); });
    for (const b of g.bots ?? []) b.update = () => {};
    for (const c of g.chars) { const md = g.models?.get?.(c.id); if (md) md.root.visible = false; }
    g.render = () => {};
    // Vật cỡ người đứng trên nền: đo tỉ lệ tia ngang trúng hộp mà không chạm hình
    const cands = g.boxes.filter((b) => b.kind !== 'boundary' && !b.noShot && b.maxX - b.minX < 6 && b.maxZ - b.minZ < 6 && b.maxY - b.minY > 1.2 && b.maxY - b.minY < 6 && b.minY < 4.5
      && (!area || (b.minX >= area[0] && b.minZ >= area[1] && b.maxX <= area[2] && b.maxZ <= area[3])));
    const D = new THREE.Vector3(), O = new THREE.Vector3(), N = new THREE.Vector3();
    const scored = cands.map((b) => {
      let ghost = 0;
      for (let i = 0; i < 25; i++) {
        const y = b.minY + (b.maxY - b.minY) * ((i % 5) + 0.5) / 5, x = b.minX + (b.maxX - b.minX) * (Math.floor(i / 5) + 0.5) / 5;
        O.set(x, y, b.minZ - 0.5); D.set(0, 0, 1);
        if (grid.along(O, D, b.maxZ - b.minZ + 1, N) === null) ghost++;
      }
      return { b, ghost };
    }).sort((a, b) => b.ghost - a.ghost);
    // Lấy các vật cách nhau xa (không chụp trùng một chỗ)
    const pick = [];
    for (const s of scored) if (pick.length < count && pick.every((p) => Math.hypot(p.b.minX - s.b.minX, p.b.minZ - s.b.minZ) > 6)) pick.push(s);
    const me = g.player, def = me.weapon.def, cams = [];
    window.__sprays = [];
    for (const { b } of pick) {
      const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, cy = (b.minY + b.maxY) / 2;
      // Đứng phía có khoảng trống (thử 4 hướng, chọn hướng mắt tới vật không bị chặn)
      let eye = null;
      for (const [dx, dz] of [[0, 4], [0, -4], [4, 0], [-4, 0], [3, 3], [-3, -3], [3, -3], [-3, 3]]) {
        const e = new THREE.Vector3(cx + dx, cy + 0.3, cz + dz), d = new THREE.Vector3(cx - e.x, cy - e.y, cz - e.z), L = d.length();
        d.normalize();
        const t = grid.along(e, d, L, N);
        if (t === null || t > L - 1.6) { eye = e; break; }
      }
      if (!eye) continue;
      window.__sprays.push(() => {
        const fx = { imp: [], blood: [] };
        for (let i = 0; i < 150; i++) {
          const tgt = new THREE.Vector3(b.minX - 0.4 + Math.random() * (b.maxX - b.minX + 0.8), b.minY + Math.random() * (b.maxY - b.minY + 0.4), b.minZ - 0.4 + Math.random() * (b.maxZ - b.minZ + 0.8));
          g.traceShot(me, def, eye, tgt.sub(eye).normalize(), false, fx);
        }
        g.presentShot(me, def, eye.clone(), fx);
      });
      const cam = g.camera.clone();
      cam.position.copy(eye).add(new THREE.Vector3(eye.x - cx, 0, eye.z - cz).normalize().multiplyScalar(0.8)).add(new THREE.Vector3(0, 0.2, 0));
      cam.lookAt(cx, cy, cz); cam.fov = 60; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      cams.push(cam);
    }
    window.__cams = cams;
    return { transp: [...new Set(transp)].slice(0, 20), picks: pick.map((p) => ({ ghost: p.ghost, kind: p.b.kind, box: [p.b.minX, p.b.minY, p.b.minZ, p.b.maxX, p.b.maxY, p.b.maxZ].map((x) => +x.toFixed(1)) })), cams: cams.length };
  }, { count, area });
  console.log(JSON.stringify(props, null, 1));
  for (let i = 0; i < props.cams; i++) {
    await page.evaluate((i) => { window.__sprays[i](); window.__game.renderer.render(window.__game.scene, window.__cams[i]); }, i);
    await page.screenshot({ path: `${dir}/${map}_vat${area ? '_vung' : ''}_${i + 1}.png` });
  }
} finally { await browser.close(); await server.close(); }
