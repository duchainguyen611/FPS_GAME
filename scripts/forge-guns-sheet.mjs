// Tờ hình 5 súng lò rèn của Vượt ải (đã sơn, có hoa văn và phần sáng): 5 góc mỗi khẩu, không cần vào game.
// node scripts/forge-guns-sheet.mjs <tên ảnh> [fp|tp] [súng…]  → production/qa/evidence/vuc-da-lo-ren/<tên ảnh>.jpg
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [name = 'to_hinh', mode = 'fp', ...want] = process.argv.slice(2);
const guns = want.length ? want : ['forge_crossbow', 'forge_cannon', 'forge_flame', 'forge_drum', 'forge_ray'];
const dir = 'production/qa/evidence/vuc-da-lo-ren'; mkdirSync(dir, { recursive: true });
const server = await createServer({ cacheDir: 'node_modules/.vite-loren-sheet', server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
let browser; for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }); break; } catch {} }
try {
  const W = 1960, H = 430, page = await browser.newPage({ viewport: { width: W, height: H * guns.length }, deviceScaleFactor: guns.length > 2 ? 1 : 1.5 });
  page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
  await page.route('**/sheet-blank', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#6b6f75"></body>' }));
  await page.goto(server.resolvedUrls.local[0] + 'sheet-blank');
  await page.evaluate(async ({ guns, mode, W, H }) => {
    const THREE = await import('/node_modules/three/build/three.module.js');
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const { RoomEnvironment } = await import('/node_modules/three/examples/jsm/environments/RoomEnvironment.js');
    const { paintGun, patternGun, glowGun, GUN_PAINT, GUN_PATTERN } = await import('/src/game/gunPaint.ts');
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(devicePixelRatio); r.setSize(W, H * guns.length); r.toneMapping = THREE.ACESFilmicToneMapping; r.setScissorTest(true); r.autoClear = false; r.setClearColor(0x6b6f75);
    document.body.append(r.domElement); r.clear();
    const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    for (const [i, g] of guns.entries()) {
      const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.6; s.add(new THREE.HemisphereLight(0xffffff, 0x555048, 0.8));
      const k = new THREE.DirectionalLight(0xffffff, 2.0); k.position.set(-1, 1.4, 0.8); s.add(k); const k2 = new THREE.DirectionalLight(0xffffff, 1.6); k2.position.set(1, 1, -0.6); s.add(k2);
      const m = (await new GLTFLoader().loadAsync(mode === 'fp' ? `/assets/fp/guns/${g}.glb` : `/assets/weapons/${g}.glb`)).scene;
      paintGun(m, GUN_PAINT[g]); patternGun(m, g, GUN_PATTERN[g]); glowGun(m, g); s.add(m);
      const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), L = box.max.z - box.min.z, y = H * (guns.length - 1 - i);
      const shot = (x, w, pos, at, h) => { const cam = new THREE.OrthographicCamera(-h * w / H, h * w / H, h, -h, 0.01, 10); cam.position.copy(pos); cam.lookAt(at); r.setViewport(x, y, w, H); r.setScissor(x, y, w, H); r.render(s, cam); };
      const V = (a, b, d) => new THREE.Vector3(a, b, d);
      shot(0, 860, V(3, c.y, c.z), c, Math.max(0.17, L * 0.262));                       // hông trái (mặt người chơi thấy)
      shot(860, 380, V(1.6, 1.1, c.z + 1.5), c, L * 0.36);                               // chéo trước
      const eye = new THREE.PerspectiveCamera(56, 520 / H, 0.01, 10); eye.position.set(0.135, 0.215, -0.30); eye.lookAt(0.05, 0.02, 0.9);   // gần đúng góc nhìn của người đang cầm
      r.setViewport(1240, y, 520, H); r.setScissor(1240, y, 520, H); r.render(s, eye);
      shot(1760, 200, V(0.35, 0.18, c.z + 3), V(0, c.y, c.z), 0.24);                      // chính diện
    }
  }, { guns, mode, W, H });
  await page.screenshot({ path: `${dir}/${name}.jpg`, quality: 90, type: 'jpeg' }); console.log('xong', `${dir}/${name}.jpg`);
} finally { await browser.close(); await server.close(); }
