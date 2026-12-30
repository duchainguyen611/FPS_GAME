// Phần chạy trong trang của canh-ngoai-do.mjs (qua Vite để nhập được three).
import * as THREE from 'three';
import { buildLandmarks } from '/src/world/landmarks.ts';

/** Dãy nhà xa và vành đất của bản cũ (mapBuilder trước 2026-12-30). */
function oldHouses(id, lm) {
  const hash = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }, g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), L = [];
  if (id !== 'da_nang') for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2, r = 95 + hash(i, 7) * 60;
    if (!lm.keepout.every((p) => { let d = Math.abs(Math.atan2(p.z, p.x) - a) % (Math.PI * 2); if (d > Math.PI) d = Math.PI * 2 - d; return d > Math.atan2(p.r, Math.hypot(p.x, p.z)) + 0.04; })) continue;
    L.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, 8, Math.sin(a) * r), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a), new THREE.Vector3(12, 16, 10)));
  }
  if (L.length) { const m = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: 0xc9b79a }), L.length); L.forEach((x, i) => m.setMatrixAt(i, x)); m.frustumCulled = false; g.add(m); const far = new THREE.Mesh(new THREE.RingGeometry(80, 400, 32), new THREE.MeshLambertMaterial({ color: 0x7a7266 })); far.rotation.x = -Math.PI / 2; far.position.y = -0.05; g.add(far); }
  return g;
}

export async function measure(rounds) {
  const g = window.__game, id = g.map.id, neu = g.mapRoot.getObjectByName('canh-ngoai'), lm = buildLandmarks(id), old = new THREE.Group();
  g.frame = () => {}; g.update = () => {}; g.scene.traverse((o) => { if (o.isSkinnedMesh) o.visible = false; });
  old.add(lm.mesh, oldHouses(id, lm)); if (id === 'ha_noi' || id === 'da_nang') old.add(lm.flags); neu.parent.add(old);
  const nav = g.nav, free = []; for (let i = 0; i < nav.nodeY.length; i++) { const c = nav.centerOf(nav.nodeCell[i]); if (nav.isFree(c.x, c.z, nav.nodeY[i])) free.push([c.x, nav.nodeY[i], c.z]); }
  const cam = g.camera, gl = g.renderer.getContext(), px = new Uint8Array(4), views = Array.from({ length: 12 }, (_, i) => [free[Math.floor(((i * 0.618034 + 0.13) % 1) * free.length)], i * 2.399963]);
  const place = ([p, a]) => { cam.position.set(p[0], p[1] + 1.64, p[2]); cam.rotation.set(0.06, a, 0, 'YXZ'); cam.fov = 75; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); if (g.sky) g.sky.position.copy(cam.position); };
  const show = (n) => { neu.visible = n; old.visible = !n; }, frame = () => { const t = performance.now(); g.postfx.render(false, g.time); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  const T = { moi: [], cu: [] }, info = { moi: [0, 0], cu: [0, 0] };
  for (const v of views) for (const n of [true, false]) { place(v); show(n); frame(); g.renderer.info.autoReset = false; g.renderer.info.reset(); frame(); const k = n ? 'moi' : 'cu'; info[k][0] += g.renderer.info.render.calls / views.length; info[k][1] += g.renderer.info.render.triangles / 1000 / views.length; }
  for (let r = 0; r < rounds; r++) { for (const v of views) { place(v); for (const n of r % 2 ? [true, false] : [false, true]) { show(n); frame(); T[n ? 'moi' : 'cu'].push(Math.min(frame(), frame())); } } await new Promise((q) => setTimeout(q, 0)); }
  // Nháy hình: vẽ riêng cảnh ngoài, giờ đứng yên, xê dịch dưới 0,05 điểm ảnh
  show(true); const W = 960, H = 540, rt = new THREE.WebGLRenderTarget(W, H), buf = [0, 1, 2].map(() => new Uint8Array(W * H * 4)), S = [[0, 0, 0], [3e-5, 2e-5, 0.0002], [-3e-5, 3e-5, -0.0003]]; let worst = 0, sum = 0; const asp = cam.aspect;
  neu.traverse((o) => { o.onBeforeRender = () => {}; }); cam.aspect = W / H;
  const root = g.mapRoot, hid = []; for (const o of root.children) if (o !== neu && o.visible) { o.visible = false; hid.push(o); }
  const V = [...views.map((v) => [[v[0][0], v[0][1], v[0][2]], v[1]]), ...[0, 1.57, 3.14, 4.71].map((a) => [[0, 30, 0], a])];
  for (const v of V) {
    S.forEach(([a, b, d], i) => { place(v); cam.position.x += d; cam.position.z -= d; cam.rotation.x += a; cam.rotation.y += b; cam.updateMatrixWorld(true); g.renderer.setRenderTarget(rt); g.renderer.clear(); g.renderer.render(g.scene, cam); g.renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf[i]); });
    const D = new Uint8Array(W * H); for (let k = 0; k < D.length; k++) for (let q = 0; q < 3; q++) { const x = buf[0][k * 4 + q], y = buf[1][k * 4 + q], z = buf[2][k * 4 + q]; D[k] = Math.max(D[k], Math.max(x, y, z) - Math.min(x, y, z)); }
    let n = 0; for (let r = 1; r < H - 1; r++) for (let q = 1; q < W - 1; q++) { const k = r * W + q; if (D[k] <= 22) continue; let c = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (D[k + a * W + b] > 22) c++; if (c > 4) n++; } worst = Math.max(worst, n); sum += n;
  }
  g.renderer.setRenderTarget(null); hid.forEach((o) => { o.visible = true; }); cam.aspect = asp;
  const med = (a, q = 0.5) => { const s = [...a].sort((x, y) => x - y); return +s[Math.floor(s.length * q)].toFixed(2); };
  return { lenhVe: { moi: Math.round(info.moi[0]), cu: Math.round(info.cu[0]) }, tamGiacK: { moi: Math.round(info.moi[1]), cu: Math.round(info.cu[1]) }, ms: { moi: med(T.moi), cu: med(T.cu), moi90: med(T.moi, 0.9), cu90: med(T.cu, 0.9) }, nhay: { gocTeNhat: worst, tong: sum, goc: V.length } };
}
