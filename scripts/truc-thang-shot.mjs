/**
 * Ảnh mô hình trực thăng cứu hộ của Vượt ải → production/qa/evidence/vuot-ai/truc-thang/ :
 *   node scripts/truc-thang-shot.mjs [ngang,truoc,duoi,...]     (góc nào; mặc định tất cả)
 * Trang trống có nắng và nền đất, không cần vào trận.
 */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const only = process.argv[2]?.split(','), dir = 'production/qa/evidence/vuot-ai/truc-thang'; mkdirSync(dir, { recursive: true });
/** tên: [mắt, nhìn vào, góc mở, trạng thái]. Trực thăng treo với sàn khoang cao 10 m, mũi −Z. */
const VIEWS = {
  ngang: [[17, 11.5, 2.4], [0, 11.2, 2.4], 38, {}],
  truoc: [[8.5, 11.4, -11], [0, 11, 0.6], 42, {}],
  sau: [[-9, 13.5, 15], [0, 11.4, 3], 42, {}],
  duoi: [[5.5, 1.6, 6.5], [0.4, 9.6, 1.2], 72, { ladder: 1, crew: true }],
  'dang-tha': [[9, 5, -7.5], [0.9, 8, 0.4], 58, { ladder: 0.35, crew: true }],
  'tha-het': [[10, 2.2, -8], [1, 6.3, 0.6], 66, { ladder: 1, crew: true }],
  'nguoi-toi': [[5.2, 11.2, -2.2], [1.1, 10.3, -0.1], 38, { ladder: 1, crew: true }],
  'cua-trai': [[-5.4, 11.4, -2.4], [-0.6, 10.6, 0.2], 48, { ladder: 0, crew: false }],
  'thang-trai': [[-11, 3, 6], [0, 7, 1], 60, { ladder: 1, crew: true, side: -1 }],
};
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-truc-thang' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); p.setDefaultTimeout(60000); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('LỖI', (e.stack || String(e)).slice(0, 500)); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('LỖI console', m.text().slice(0, 500)); } });
await p.route('**/play/truc-thang.html', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><style>@font-face{font-family:'Saira Semi Condensed';font-weight:800 900;src:url('/assets/fonts/SairaSemiCondensed-ExtraBold.ttf')}body{margin:0}</style><body><script type="module">
import * as THREE from '/@id/three'; import { ChopperModel } from '/src/game/vucDa/chopperModel.ts';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(1100, 700); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; document.body.append(r.domElement);
const s = new THREE.Scene(); s.background = new THREE.Color(0x9db4c4); const sun = new THREE.DirectionalLight(0xffe2ba, 3.4); sun.position.set(14, 30, -9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 80 }); s.add(sun, new THREE.HemisphereLight(0xc0cad8, 0x8a7a68, 1.7));
const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8a7a66 })); g.receiveShadow = true; s.add(g); const man = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.3), new THREE.MeshLambertMaterial({ color: 0x3a5a86 })); man.position.set(3.2, 0.9, 1); man.castShadow = true; s.add(man);
const c = new ChopperModel(); c.root.position.y = 10; s.add(c.root); const cam = new THREE.PerspectiveCamera(50, 1100 / 700, 0.05, 300); await document.fonts.load("800 112px 'Saira Semi Condensed'", 'CỨU HỘ'); await new Promise((k) => setTimeout(k, 200));
let tri = 0, calls = 0; c.root.traverse((o) => { if (o.isMesh) { calls++; tri += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? 26 : 1); } });
window.view = (e, l, f, o) => { c.setSide(o.side ?? 1); c.update({ t: 2.4, dt: 0.01, ladder: o.ladder ?? 0, drop: 9.6, crew: !!o.crew, calm: false }); cam.fov = f; cam.updateProjectionMatrix(); cam.position.set(...e); cam.lookAt(...l); r.render(s, cam); }; window.info = { tri, calls };
</script>` }));
await p.goto(server.resolvedUrls.local[0] + 'play/truc-thang.html'); await p.waitForFunction(() => !!window.info);
console.log('tam giác, lưới:', JSON.stringify(await p.evaluate(() => window.info)));
for (const [name, v] of Object.entries(VIEWS)) { if (only && !only.includes(name)) continue; await p.evaluate((v) => window.view(...v), v); await p.screenshot({ path: `${dir}/${name}.png` }); }
console.log('lỗi', bad); await b.close(); await server.close(); process.exit(bad ? 1 : 0);
