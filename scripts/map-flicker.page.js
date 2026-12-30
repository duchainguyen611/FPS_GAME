// Phần chạy trong trang của map-flicker.mjs (qua Vite để nhập được three).
import * as THREE from 'three';
import { loadMapModel } from '/src/game/assets.ts';
const W = 960, H = 540;
let S;
export async function setup(id, stage) {
  const g = window.__game;
  await loadMapModel(id).catch(() => {});
  g.running = false; g.frame = () => {}; g.useMap(id);
  if (stage && g.showYard) g.showYard(stage);
  await new Promise((r) => setTimeout(r, 1500));
  const root = g.mapRoot;
  for (const o of g.scene.children) if (o !== root && !o.isLight) o.visible = false;
  // Bỏ thứ trong suốt, động: không phải mặt đặc nên không tranh chiều sâu
  root.traverse((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m && (o.isPoints || o.isLine || m.type === 'ShaderMaterial' || (m.transparent && !m.alphaTest && !m.polygonOffset))) o.visible = false; o.onBeforeRender = () => {}; });
  const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true }), pt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType });
  const pm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position,1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying vec3 p; void main(){ gl_FragColor = vec4(p, 1.); }' });
  const n = g.nav, nodes = []; for (let i = 0; i < n.nodeCell.length; i++) nodes.push([n.centerOf(n.nodeCell[i]), n.nodeY[i]]);
  g.renderer.shadowMap.autoUpdate = false; g.renderer.shadowMap.enabled = true;
  S = { g, root, rt, pt, pm, nodes, spots: new Map(), hits: 0, buf: [0, 1, 2].map(() => new Uint8Array(W * H * 4)), f: new Float32Array(W * H * 4) };
  cam = g.camera; cam.parent?.remove(cam); cam.fov = 75; cam.aspect = W / H; cam.near = 0.05; cam.far = 400; cam.updateProjectionMatrix();
  g.shadows.updateFrustums(); g.shadows.track(g.scene);
  S.lights = []; g.scene.traverse((o) => { if (o.isDirectionalLight && o.shadow) S.lights.push(o); });
  return { nodes: nodes.length, csm: !!g.shadows.csm, lights: S.lights.length };
}
let cam;
function draw(to, { shade = true, target = S.rt } = {}) {
  const r = S.g.renderer; cam.updateMatrixWorld();
  if (shade) { S.g.shadows.update(); r.shadowMap.needsUpdate = true; }
  r.setRenderTarget(target); r.clear(); r.render(S.g.scene, cam); r.readRenderTargetPixels(target, 0, 0, W, H, to); r.setRenderTarget(null);
}
const STEP = [[0, 0, 0], [3e-5, 2e-5, 0.0002], [-3e-5, 3e-5, -0.0003]];   // xoay (rad), dời (m): dưới 0,05 điểm ảnh
/** Vẽ ba khung xê dịch rất nhỏ, trả mức đổi màu lớn nhất mỗi điểm ảnh. */
function shake(shade) {
  const [x, y, z] = cam.position.toArray(), rx = cam.rotation.x, ry = cam.rotation.y, D = new Uint8Array(W * H);
  STEP.forEach(([a, b, d], i) => { cam.position.set(x + d, y + d / 2, z - d); cam.rotation.set(rx + a, ry + b, 0, 'YXZ'); draw(S.buf[i], { shade }); });
  cam.position.set(x, y, z); cam.rotation.set(rx, ry, 0, 'YXZ'); cam.updateMatrixWorld();
  for (let k = 0; k < D.length; k++) for (let q = 0; q < 3; q++) { const u = S.buf[0][k * 4 + q], v = S.buf[1][k * 4 + q], w = S.buf[2][k * 4 + q]; D[k] = Math.max(D[k], Math.max(u, v, w) - Math.min(u, v, w)); }
  return D;
}
const shadeOn = (v) => { for (const l of S.lights) l.shadow.intensity = v; };
/** Quét các góc [from, to) trong tổng `count`. */
export function scan(from, to, count) {
  const { nodes, f, spots } = S;
  for (let i = from; i < to; i++) {
    const [c, y] = nodes[Math.floor(((i * 0.618034) % 1) * nodes.length)];
    cam.position.set(c.x, y + 1.65, c.z); cam.rotation.set(((i * 0.37) % 1) * 0.5 - 0.3, i * 2.399963, 0, 'YXZ');
    const D = shake(true), bad = []; 
    // Mảng (≥ 5 trong 9 điểm quanh đó cùng nháy): bỏ răng cưa ở mép vật, thứ khử răng cưa của game đã lo
    for (let r = 1; r < H - 1; r++) for (let q = 1; q < W - 1; q++) { const k = r * W + q; if (D[k] <= 22) continue; let c = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (D[k + a * W + b] > 22) c++; if (c > 4) bad.push(k); }
    if (bad.length < 4) continue;
    shadeOn(0); const E = shake(false); shadeOn(1);
    S.g.scene.overrideMaterial = S.pm; draw(f, { shade: false, target: S.pt }); S.g.scene.overrideMaterial = null;
    for (const n of bad) {
      const k = n * 4, p = [f[k], f[k + 1], f[k + 2]], d = Math.hypot(p[0] - cam.position.x, p[1] - cam.position.y, p[2] - cam.position.z);
      if (d < 0.3 || d > 90 || !f[k + 3]) continue;
      const key = p.map((x) => Math.round(x / 1.5)).join(','), s = spots.get(key) ?? { n: 0, face: 0, near: 99, p, eye: null, views: new Set() };
      s.n++; if (E[n] > 14) s.face++; s.views.add(i); if (d < s.near) { s.near = d; s.p = p; s.eye = [...cam.position.toArray(), cam.rotation.x, cam.rotation.y]; } spots.set(key, s); S.hits++;
    }
  }
}
/** Gộp, tìm các lưới có mặt gần song song sát nhau tại từng chỗ. */
export function report(top) {
  const list = [...S.spots.values()].sort((a, b) => b.n - a.n), out = [], pick = list.slice(0, top), found = pick.map(() => []);
  const v = [0, 1, 2].map(() => new THREE.Vector3()), t = new THREE.Triangle(), q = new THREE.Vector3(), n = new THREE.Vector3(), im = new THREE.Matrix4(), mw = new THREE.Matrix4();
  S.root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const g = o.geometry, p = g.attributes.position, ix = g.index, len = ix ? ix.count : p.count;
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      mw.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, im); mw.multiply(im); }
      if (o.isInstancedMesh) { g.boundingSphere ?? g.computeBoundingSphere(); q.copy(g.boundingSphere.center).applyMatrix4(mw); if (!pick.some((s) => q.distanceTo(n.fromArray(s.p)) < g.boundingSphere.radius * 4 + 1)) continue; }
      for (let i = 0; i < len; i += 3) {
        for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(mw);
        const x0 = Math.min(v[0].x, v[1].x, v[2].x) - 0.03, x1 = Math.max(v[0].x, v[1].x, v[2].x) + 0.03;
        pick.forEach((s, z) => { const [a, b, c] = s.p; if (a < x0 || a > x1) return; if (b < Math.min(v[0].y, v[1].y, v[2].y) - 0.03 || b > Math.max(v[0].y, v[1].y, v[2].y) + 0.03 || c < Math.min(v[0].z, v[1].z, v[2].z) - 0.03 || c > Math.max(v[0].z, v[1].z, v[2].z) + 0.03) return;
          t.set(v[0], v[1], v[2]); n.fromArray(s.p); t.closestPointToPoint(n, q); const d = q.distanceTo(n); if (d > 0.03) return; t.getNormal(q); found[z].push(`${o.name || o.parent?.name || '?'}/${(Array.isArray(o.material) ? o.material[0] : o.material).name}#${i / 3} n(${q.toArray().map((x) => x.toFixed(1))}) cách ${(d * 1000).toFixed(1)}mm`); });
      }
    }
  });
  pick.forEach((s, z) => out.push({ n: s.n, face: s.face, views: s.views.size, near: +s.near.toFixed(1), at: s.p.map((x) => +x.toFixed(2)), eye: s.eye, faces: [...new Set(found[z])].slice(0, 7) }));
  return { spots: list.length, pixels: S.hits, facePx: list.reduce((a, x) => a + x.face, 0), near10: list.filter((s) => s.near < 10).length, out };
}
/** Ảnh một chỗ: khung game và bản đồ điểm nháy (trắng = nháy). */
export function shot(eye) {
  cam.position.set(eye[0], eye[1], eye[2]); cam.rotation.set(eye[3], eye[4], 0, 'YXZ'); const D = shake(true);
  const c = document.createElement('canvas'); c.width = W * 2; c.height = H; const x = c.getContext('2d');
  for (const z of [0, 1]) { const im = x.createImageData(W, H); for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) { const a = (H - 1 - r) * W + q, b = (r * W + q) * 4; for (let e = 0; e < 3; e++) im.data[b + e] = z ? Math.min(255, D[a] * 5) : 255 * (S.buf[0][a * 4 + e] / 255) ** 0.5; im.data[b + 3] = 255; } x.putImageData(im, z * W, 0); }
  return c.toDataURL('image/jpeg', 0.9);
}
