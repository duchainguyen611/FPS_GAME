/**
 * Ảnh soi sân của Vượt ải, không cần vào trận: dựng riêng cảnh map với đúng đèn, sương, bóng nhiều tầng, hậu kỳ của game.
 *   node scripts/vuot-ai-map-shot.mjs <sân,sân|all> [thư mục ảnh] [--goc=vao,boss,hong,cao | tron | bon] [--q=high|low|medium|ultra]
 * Góc: vao (chỗ đội vào nhìn về boss), boss (chỗ boss nhìn lại), hong, cao; tron: đứng giữa sân quay 8 hướng; bon: đứng 4 góc nhìn vào và nhìn ra.
 * Góc riêng: VIEW='{"ten":[sân,[x,y,cao],[x,y,cao]]}' (toạ độ sân: x sang phải, y đi sâu vào mỏ, cao so với sàn).
 * --nguoi: đặt người mẫu cao 1,8 m quanh sân cho thấy tỉ lệ. --khung: vẽ hộp va chạm đè lên hình.
 * OLD=<thư mục src>: dựng khe 0 bằng mã nguồn khác (đối chiếu bản cũ). In số lệnh vẽ, tam giác từng ảnh.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const args = process.argv.slice(2), flag = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v = '1'] = a.slice(2).split('='); return [k, v]; })), [pick = 'all', dir = 'production/qa/evidence/vuot-ai/map'] = args.filter((a) => !a.startsWith('--'));
mkdirSync(dir, { recursive: true });
const OLD = process.env.OLD?.replaceAll('\\', '/'), SRC = OLD ? `/@fs/${OLD}` : '/src';

/** Trang dựng cảnh: cùng cách lắp đèn, sương, hậu kỳ như game.ts. */
const PAGE = `
import * as THREE from 'three';
import * as G from '${SRC}/game/graphics.ts';
import * as L from '${SRC}/world/kheVong/layout.ts';
import * as B from '${SRC}/world/kheVong/build.ts';
import { marketFill } from '${SRC}/world/marketLights.ts';
import { MineAir } from '${SRC}/game/vucDa/mineAir.ts';
import * as MW from '${SRC}/game/vucDa/mineWater.ts';
const q = '${flag.q ?? 'high'}', high = q === 'high' || q === 'ultra', W = 1600, H = 900;
const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.autoClear = false; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = G.LIGHTING.exposure; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.enabled = q !== 'low'; r.shadowMap.autoUpdate = false; r.setSize(W, H); document.body.style.margin = 0; document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(75, W / H, 0.05, 400), vm = new THREE.Scene(), vc = new THREE.PerspectiveCamera(60, W / H, 0.01, 10); cam.rotation.order = 'YXZ'; vm.add(vc); scene.add(cam);
scene.background = new THREE.Color(0xffffff); const fog = scene.fog = new THREE.Fog(0xffffff, 95, 280), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); sun.position.set(...G.LIGHTING.sunPosition); Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, far: 200 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04; sun.shadow.camera.layers.enable(1); scene.add(hemi, sun);
G.installAtmosphere(sun.position); const shadows = new G.SunShadows(scene, cam, sun);
const map = B.buildKheVongMeshes(); scene.add(map);
const m0 = G.moodOf('khe_vong'), sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), G.skyMaterial(new THREE.Vector3(-190, 150, 133), m0)); sky.name = 'sky'; sky.renderOrder = -1; scene.add(sky);
scene.environment = vm.environment = G.viewModelEnvironment(r); G.detailStatic(map);
if (high) await G.loadSurfaceTextures(new URL('/assets/tex/', location.href).href, 1024); G.setSurfaceTextures(high);
const post = new G.PostFX(r, scene, cam, vm, vc); post.setQuality(q, false); post.setSize(W, H);
shadows.configure(q === 'ultra' ? { cascades: 4, size: 2048, maxFar: 150 } : q === 'high' ? { cascades: 3, size: 2048, maxFar: 110 } : null); sun.castShadow = q !== 'low' && !shadows.active; sun.shadow.mapSize.set(2048, 2048);
const air = new MineAir(), water = MW.mineWater(); scene.add(air.root, water); for (let i = 0; i < 40; i++) air.update(0.1);
const crowd = new THREE.Group(), boxes = new THREE.Group(); scene.add(crowd, boxes);
let on = 0;
window.__enter = (stage) => {
  if (stage === on) return; on = stage; const view = B.kheVongView?.(), id = L.gorgeOf ? L.gorgeOf(stage).id : 0; view?.show(stage); air.enter?.(stage); water.visible = stage === 3; MW.setWater(water, 0.3, 4); window.__pools?.removeFromParent(); if (MW.stillWater) { const w = window.__pools = MW.stillWater(stage); if (w) scene.add(w); }
  const a = B.kheVongAir ? B.kheVongAir(stage) : { mood: m0, fill: marketFill('khe_vong') }, m = a.mood;
  sun.color.setHex(m.sun); sun.intensity = m.sunK; hemi.color.setHex(m.sky); hemi.groundColor.setHex(m.ground); hemi.intensity = m.skyK; scene.environmentIntensity = m.env; fog.color.setHex(m.fog); scene.background.setHex(m.mid); G.setAtmosphere(fog, high, 95, 280, m.visibility); G.setLocalFill(a.fill);
  const u = sky.material.uniforms; u.top.value.setHex(m.top); u.mid.value.setHex(m.mid); u.low.value.setHex(m.low); u.sunCol.value.setHex(m.glow); u.cloudCol.value.setHex(m.cloud); shadows.retint(); void id;
  crowd.clear(); if (${!!flag.nguoi}) for (const p of L.marks(stage, 'P').concat(L.marks(stage, 'B'))) { const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 4, 10), new THREE.MeshLambertMaterial({ color: 0x3f6fb0 })); c.position.set(p.x, p.y + 0.9, p.z); c.castShadow = true; crowd.add(c); }
  boxes.clear(); if (${!!flag.khung}) for (const b of L.solidBoxes()) { const g = new THREE.BoxGeometry(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ), e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x30ff60, depthTest: false })); e.position.set((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2); boxes.add(e); }
};
window.__shot = (stage, eye, at, fov = 75) => {
  window.__enter(stage); const P = (p) => { const w = L.toWorld(stage, p[0], p[1]); return new THREE.Vector3(w.x, p[2], w.z); };
  cam.position.copy(P(eye)); cam.lookAt(P(at)); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); sky.position.copy(cam.position); scene.updateMatrixWorld(true);
  shadows.updateFrustums(); shadows.update(); shadows.track(scene, true); r.shadowMap.needsUpdate = true; r.info.autoReset = false;
  let calls = 0, tris = 0; for (let i = 0; i < 2; i++) { r.info.reset(); r.shadowMap.needsUpdate = true; post.render(true, 1 + i); calls = r.info.render.calls; tris = r.info.render.triangles; }
  return [r.domElement.toDataURL('image/jpeg', 0.92), calls + ' lệnh vẽ, ' + Math.round(tris / 1000) + 'k tam giác'];
};
window.__rooms = L.ROOMS.map((q) => [q.id, q.width, q.depth]); window.__ok = true;
`;
const server = await createServer({
  configFile: 'vite.config.ts', logLevel: 'error', cacheDir: 'node_modules/.vite-vuot-ai-map', server: { port: 0, hmr: false, watch: null, fs: { strict: !OLD } }, resolve: { dedupe: ['three'] },
  plugins: [{ name: 'trang-soi', resolveId: (i) => (i === '/__map.js' ? i : null), load: (i) => (i === '/__map.js' ? PAGE : null) }],
}); await server.listen();
let browser, code = 0; for (const channel of ['chrome', 'msedge', undefined]) try { browser = await chromium.launch({ channel, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }); break; } catch { /* thử tiếp */ }
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); page.setDefaultTimeout(150000);
  page.on('pageerror', (e) => { code = 1; console.log('LỖI TRANG', e.stack?.slice(0, 900)); }); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 500)); });
  await page.route('**/__map', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf8"><body><script type="module" src="/__map.js"></script>' }));
  await page.goto(`${server.resolvedUrls.local[0]}__map`); await page.waitForFunction(() => window.__ok || document.querySelector('vite-error-overlay'));
  const rooms = await page.evaluate(() => window.__rooms), own = process.env.VIEW ? JSON.parse(process.env.VIEW) : {}, want = pick === 'all' ? rooms.map((r) => r[0]) : pick.split(',').map(Number), kinds = (flag.goc ?? 'vao,boss,hong,cao').split(',');
  const list = Object.entries(own);
  if (!list.length) for (const s of want) {
    const [, w, d] = rooms[s - 1], c = [w / 2, d / 2], V = {
      vao: [[w / 2, 2.2, 1.7], [w / 2, d - 6, 3.4]], boss: [[w / 2, d - 5, 3.4], [w / 2, 0, 2.2]], hong: [[w - 4.5, d * 0.24, 1.7], [w * 0.16, d * 0.72, 2.6]], cao: [[w / 2, -7, 25], [w / 2, d * 0.5, 0]],
    };
    for (const k of kinds) {
      if (V[k]) list.push([`san${s}_${k}`, [s, ...V[k]]]);
      else if (k === 'tron') for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; list.push([`san${s}_tron${i}`, [s, [...c, 1.7], [c[0] + Math.sin(a) * 9, c[1] + Math.cos(a) * 9, 3.2]]]); }
      else if (k === 'bon') for (const [i, x, y] of [[0, 3, 7], [1, w - 3, 7], [2, 3, d - 7], [3, w - 3, d - 7]]) { list.push([`san${s}_bon${i}v`, [s, [x, y, 1.7], [...c, 2]]]); list.push([`san${s}_bon${i}r`, [s, [x, y, 1.7], [2 * x - c[0], 2 * y - c[1], 5]]]); }
    }
  }
  for (const [n, [s, eye, at, fov]] of list) { const [url, info] = await page.evaluate(([s, e, a, f]) => window.__shot(s, e, a, f), [s, eye, at, fov]); writeFileSync(`${dir}/${n}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log(n, info); }
} catch (e) { code = 1; console.log(String(e).slice(0, 600)); } finally { await browser?.close(); await server.close(); }
process.exit(code);
