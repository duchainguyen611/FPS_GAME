// Tờ hình các khẩu mới (hoặc bất kỳ khẩu nào) đã sơn màu + hoa văn, 3 góc nhìn mỗi khẩu, không cần vào game (~15 giây).
// node scripts/new-guns-sheet.mjs <tên ảnh> [fp|tp] <súng>...  → production/qa/evidence/new-guns/<tên ảnh>.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [name, mode, ...guns] = process.argv.slice(2);
const dir = 'production/qa/evidence/new-guns'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
let browser; for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }); break; } catch {} }
try {
  const W = 1500, H = 330, page = await browser.newPage({ viewport: { width: W, height: H * guns.length } });
  page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
  await page.route('**/sheet-blank', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#6b6f75"></body>' }));
  await page.goto(server.resolvedUrls.local[0] + 'sheet-blank');
  await page.evaluate(async ({ guns, mode, W, H }) => {
    const THREE = await import('/node_modules/three/build/three.module.js');
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const { RoomEnvironment } = await import('/node_modules/three/examples/jsm/environments/RoomEnvironment.js');
    const { paintGun, patternGun, GUN_PAINT, GUN_PATTERN } = await import('/src/game/gunPaint.ts');
    const { glowGun } = await import('/src/game/gunPaint.ts');
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H * guns.length); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.setScissorTest(true); r.autoClear = false; r.setClearColor(0x6b6f75);
    document.body.append(r.domElement); r.clear();
    const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    for (const [i, g] of guns.entries()) {
      const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.6; s.add(new THREE.HemisphereLight(0xffffff, 0x555048, 0.8));
      const k = new THREE.DirectionalLight(0xffffff, 2.4); k.position.set(-1, 1.4, 0.8); s.add(k); const k2 = new THREE.DirectionalLight(0xffffff, 1.2); k2.position.set(1, 1, -0.6); s.add(k2);
      // old: súng cũ lấy từ file tay phe thief (g = tên file kèm _v2 / _v3), chỉ giữ node súng để so với súng mới
      const file = await new GLTFLoader().loadAsync(mode === 'old' ? `/assets/fp/thief/${g}.glb` : mode === 'fp' ? `/assets/fp/guns/${g}.glb` : `/assets/weapons/${g}.glb`);
      let m = file.scene;
      if (mode === 'old') { m = m.getObjectByName('Weapon_' + g.replace(/_v\d$/, '')); m.removeFromParent(); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); }
      const id = g.replace(/_v\d$/, ''); paintGun(m, GUN_PAINT[id]); patternGun(m, id, GUN_PATTERN[id]); glowGun?.(m, id); s.add(m);
      const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), L = box.max.z - box.min.z;
      const y = H * (guns.length - 1 - i);
      const shot = (x, w, pos, at, h) => { const cam = new THREE.OrthographicCamera(-h * w / H, h * w / H, h, -h, 0.01, 10); cam.position.copy(pos); cam.lookAt(at); r.setViewport(x, y, w, H); r.setScissor(x, y, w, H); r.render(s, cam); };
      shot(0, 750, new THREE.Vector3(-3, c.y, c.z), c, Math.max(0.17, L * 0.235));                                            // hông phải
      shot(750, 400, new THREE.Vector3(1.6, 1.1, c.z + 1.5), c, L * 0.36);                                                    // chéo trước trái
      shot(1150, 350, new THREE.Vector3(-0.45, 0.42, -1.1), new THREE.Vector3(0, 0.02, 0.12), 0.24);                           // từ phía người cầm
    }
  }, { guns, mode, W, H });
  await page.screenshot({ path: `${dir}/${name}.png` }); console.log('xong', `${dir}/${name}.png`);
} finally { await browser.close(); await server.close(); }
