// Phần chạy trong trang của scripts/nhay-that.mjs: đo nhấp nháy bằng đúng đường vẽ của game (bóng, AO, khử răng cưa, cảnh ngoài map).
import * as THREE from 'three';
const now0 = performance.now.bind(performance); let clock = 0; const W = 1920, H = 1080;
window.__nhay = {
  async setup() {
    const g = window.__game; g.frame = g.render = g.advance = () => {}; await new Promise((q) => setTimeout(q, 250)); clock = now0(); performance.now = () => clock;
    for (const o of g.scene.children) if (o !== g.mapRoot && !o.isLight && !o.target && o.type !== 'Object3D') o.visible = false;
    this.g = g; this.cam = g.camera; this.gl = g.renderer.getContext(); this.far = []; g.mapRoot.traverse((o) => { if (o.userData.far) this.far.push(o); });
    const nav = g.nav, a = g.map.spawns.attack[0], all = [], pick = [];
    for (let i = 0; i < nav.nodeY.length; i++) { const c = nav.centerOf(nav.nodeCell[i]); if (nav.isFree(c.x, c.z, nav.nodeY[i])) all.push([c.x, nav.nodeY[i], c.z]); }
    for (let i = 0; i < all.length && pick.length < 110; i++) { const q = all[Math.floor(((i * 0.618034) % 1) * all.length)]; if (pick.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) < 5)) continue; const e = nav.findPath(a.x, a.z, q[0], q[2], a.y ?? 0, q[1])?.at(-1); if (e && Math.hypot(e.x - q[0], e.z - q[2]) < 1.5) pick.push(q); }
    this.spots = pick; this.found = []; this.buf = [0, 1, 2, 3].map(() => new Uint8Array(W * H * 4)); this.cam.fov = 75; this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); g.shadows.updateFrustums();
    return { cho: pick.length, ngoai: this.far.map((o) => o.name) };
  },
  at(v, m) { const c = this.cam; c.position.set(v[0] + m[2], v[1] + 1.64 + m[2] / 2, v[2] - m[2]); c.rotation.set(v[4] + m[0], v[3] + m[1], 0, 'YXZ'); c.updateMatrixWorld(true); this.g.sky?.position.copy(c.position); },
  paint(i, stagger = false) {
    const g = this.g, sm = g.renderer.shadowMap; if (sm.enabled) { sm.needsUpdate = true; g.shadows.update(stagger); }
    g.scene.updateMatrixWorld(); g.shadeNow(); g.scene.matrixWorldAutoUpdate = false; try { g.renderWater(1, 0); g.postfx.render(false, clock / 1000); } finally { g.scene.matrixWorldAutoUpdate = true; }
    if (i >= 0) this.gl.readPixels(0, 0, W, H, this.gl.RGBA, this.gl.UNSIGNED_BYTE, this.buf[i]);
  },
  // Các tam giác đi qua điểm P (sai số `tol` mét): tìm hai mặt trùng nhau
  tri(P, tol = 0.004) {
    const V = new THREE.Vector3(...P), a = new THREE.Vector3(), b = a.clone(), c = a.clone(), n = a.clone(), q = a.clone(), T = new THREE.Triangle(), box = new THREE.Box3(), out = {}; this.g.mapRoot.updateMatrixWorld(true);
    this.g.mapRoot.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.userData.shadeProxy || o.material.name === 'do-sau-truoc' || !o.geometry.attributes.position) return; for (let p = o; p; p = p.parent) if (!p.visible) return;
      const A = o.geometry.attributes.position, I = o.geometry.index; o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).expandByScalar(0.02); if (!box.containsPoint(V)) return; const C = o.geometry.attributes.color, R = o.geometry.drawRange, N = Math.min((I ?? A).count, R.start + R.count);
      for (let i = R.start; i + 2 < N; i += 3) { const k = [0, 1, 2].map((j) => (I ? I.getX(i + j) : i + j)); [a, b, c].forEach((v, j) => v.fromBufferAttribute(A, k[j]).applyMatrix4(o.matrixWorld)); T.set(a, b, c); T.closestPointToPoint(V, q); if (q.distanceTo(V) > tol || T.getArea() < 1e-7) continue; T.getNormal(n);
        const L = new THREE.Box3().setFromPoints([a, b, c]), r = (v) => v.toArray().map((x) => +x.toFixed(3)).join(','), e = `${o.name || o.parent?.name}/${o.material.name} n(${n.toArray().map((x) => +x.toFixed(2)).join(',')}) [${r(L.min)} → ${r(L.max)}]${C ? ' màu ' + [C.getX(k[0]), C.getY(k[0]), C.getZ(k[0])].map((x) => x.toFixed(2)).join() : ''}`; out[e] = (out[e] ?? 0) + 1; } });
    return Object.entries(out).map(([k, v]) => (v > 1 ? v + '× ' : '') + k).slice(0, 14);
  },
  // Góc tối cộng dồn qua các khung (calmAo): vừa nhảy tới góc mới thì vẽ vài khung cho ổn định, mỗi khung trộn vào 11 % như lúc chơi ở 144 FPS.
  // Góc nào cũng đo ở cùng một giờ, giờ đứng yên lúc nhích: cỏ, lửa đung đưa không bị tính là nháy và hai bản so được với nhau
  calm(v) {
    clock = this.t0 ??= clock; const m = this.g.postfx.gtao.calmAo; if (!m) return;
    if (!this.held) { Object.defineProperty(m.uniforms.k, 'value', { get: () => (this.soon ? 0.4 : 0.11), set() {} }); this.held = true; }
    this.soon = true; for (let i = 0; i < 9; i++) { this.at(v, [0, 0, 0]); this.paint(-1); } this.soon = false; this.paint(-1);
  },
  // Nhích dưới 0,05 điểm ảnh: mặt bình thường không đổi màu
  shake(v, thr = 20) {
    const J = [[0, 0, 0], [3e-5, 2e-5, 1e-5], [-3e-5, 3e-5, -1e-5]], B = this.buf; this.calm(v); J.forEach((m, i) => { this.at(v, m); this.paint(i); });
    const D = this.D ??= new Uint8Array(W * H); let n = 0;
    for (let k = 0, p = 0; k < D.length; k++, p += 4) { let d = 0; for (let q = 0; q < 3; q++) { const a = B[0][p + q], b = B[1][p + q], c = B[2][p + q], x = Math.max(a, b, c) - Math.min(a, b, c); if (x > d) d = x; } D[k] = d; }
    return this.mass(D, thr);
  },
  // Liếc 0,25 điểm ảnh mỗi khung: sáng lên rồi tắt lại ngay khung sau là nháy
  walk(v, stagger = true, thr = 26) {
    const B = this.buf, D0 = 0; this.calm([v[0], v[1], v[2], v[3] - 4 * 3.5e-4, v[4] - 4 * 1.5e-4]); for (let i = -3; i < 3; i++) { const w = [v[0], v[1], v[2], v[3] + i * 3.5e-4, v[4] + i * 1.5e-4]; this.at(w, [0, 0, 0]); clock += 5; this.paint(i, stagger); }
    const D = this.E ??= new Uint8Array(W * H);
    for (let k = 0, p = 0; k < D.length; k++, p += 4) { let d = 0; for (let q = 0; q < 3; q++) { const a = B[0][p + q], b = B[1][p + q], c = B[2][p + q], u = b - a, w = b - c; if (u * w > 0) { const x = Math.min(Math.abs(u), Math.abs(w)); if (x > d) d = x; } } D[k] = d; }
    return this.mass(D, thr);
  },
  mass(D, thr) { const out = []; for (let r = 2; r < H - 2; r++) for (let q = 2; q < W - 2; q++) { const k = r * W + q; if (D[k] <= thr) continue; let c = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (D[k + a * W + b] > thr) c++; if (c > 4) out.push(k); } return out; },
  who(v, ks) {
    this.at(v, [0, 0, 0]); const rc = this.rc ??= new THREE.Raycaster(); rc.far = 1e5; rc.layers.mask = 1; const T = {};
    for (let i = 0; i < ks.length; i += Math.max(1, Math.ceil(ks.length / 24))) { const k = ks[i]; rc.setFromCamera(new THREE.Vector2(((k % W) + 0.5) / W * 2 - 1, (Math.floor(k / W) + 0.5) / H * 2 - 1), this.cam); rc.camera = this.cam;
      const h = rc.intersectObject(this.g.mapRoot, true).filter((o) => { let p = o.object; for (; p; p = p.parent) if (!p.visible) return false; return !o.object.userData.shadeProxy && o.object.parent?.name !== 'sky'; });
      const f = h[0], n = f ? `${f.object.name || f.object.parent?.name}/${(Array.isArray(f.object.material) ? f.object.material[0] : f.object.material).name}${h[1] && h[1].distance - f.distance < 0.03 ? ` ~ ${h[1].object.name}/${(Array.isArray(h[1].object.material) ? h[1].object.material[0] : h[1].object.material).name} cách ${((h[1].distance - f.distance) * 1000).toFixed(0)}mm` : ''}` : 'trời';
      const e = T[n] ??= { n: 0, d: [], p: null }; e.n++; if (f) { e.d.push(f.distance); e.p ??= f.point.toArray().map((x) => +x.toFixed(2)); } }
    return Object.entries(T).sort((a, b) => b[1].n - a[1].n).slice(0, 4).map(([n, e]) => `${n} ×${e.n} ${e.d.length ? Math.min(...e.d).toFixed(0) + '–' + Math.max(...e.d).toFixed(0) + ' m' : ''} ${e.p ?? ''}`);
  },
  scan(from, to, mode) {
    if (!from) { this.shake([...this.spots[0], 0, 0]); this.walk([...this.spots[0], 0, 0]); }
    for (let i = from; i < Math.min(to, this.spots.length); i++) { const q = this.spots[i], v = [...q, (i * 2.399963) % 6.2832, ((i * 0.37) % 1) * 0.35 - 0.15], a = this.shake(v), w = mode === 'nhanh' ? [] : this.walk(v); this.found.push({ i, v, a: a.length, w: w.length, ak: a.slice(0, 4000), wk: w.slice(0, 4000) }); }
    return this.found.length;
  },
  // Tắt từng phần ở góc nháy nhất để biết phần nào gây ra
  blame(v, kind) {
    const g = this.g, P = g.postfx, run = () => (kind === 'w' ? this.walk(v) : this.shake(v)).length, out = { goc: run() }, far = this.far, L = []; g.scene.traverse((o) => { if (o.isDirectionalLight && o.shadow) L.push(o); });
    const t = (n, off, on) => { off(); this.paint(-1); out[n] = run(); on(); this.paint(-1); };
    if (far.length) t('ngoài', () => far.forEach((o) => { o.visible = false; }), () => far.forEach((o) => { o.visible = true; }));
    t('bóng', () => L.forEach((l) => { l.shadow.intensity = 0; }), () => L.forEach((l) => { l.shadow.intensity = 1; }));
    if (P.gtao.enabled) t('ao', () => { P.gtao.enabled = false; }, () => { P.gtao.enabled = true; });
    if (P.bloom.enabled) t('bloom', () => { P.bloom.enabled = false; }, () => { P.bloom.enabled = true; });
    const pre = []; g.mapRoot.traverse((o) => { if (o.material?.name === 'do-sau-truoc') pre.push(o); }); if (pre.length) t('độ sâu trước', () => pre.forEach((o) => { o.layers.disable(2); }), () => pre.forEach((o) => { o.layers.enable(2); }));
    const hq = []; g.mapRoot.traverse((o) => { if (o.userData.hq && o.visible) hq.push(o); }); if (hq.length) t('vết dán/nước', () => hq.forEach((o) => { o.visible = false; }), () => hq.forEach((o) => { o.visible = true; }));
    const near = this.cam.near; t('near 0,2', () => { this.cam.near = 0.2; this.cam.updateProjectionMatrix(); }, () => { this.cam.near = near; this.cam.updateProjectionMatrix(); });
    if (kind === 'w') out['bóng vẽ đủ mọi khung'] = this.walk(v, false).length;
    return out;
  },
  report(top) {
    const s = (k) => this.found.reduce((t, f) => t + f[k], 0), pick = (k) => [...this.found].sort((a, b) => b[k] - a[k]).slice(0, top).filter((f) => f[k] > 30);
    return { goc: this.found.length, nhich: s('a'), di: s('w'), gocNhich: this.found.filter((f) => f.a > 30).length, gocDi: this.found.filter((f) => f.w > 30).length,
      A: pick('a').map((f) => ({ v: f.v.map((x) => +x.toFixed(3)), n: f.a, who: this.who(f.v, f.ak), blame: this.blame(f.v, 'a') })), W: pick('w').map((f) => ({ v: f.v.map((x) => +x.toFixed(3)), n: f.w, who: this.who(f.v, f.wk), blame: this.blame(f.v, 'w') })) };
  },
  shot(v, kind) { const ks = kind === 'w' ? this.walk(v) : this.shake(v); this.at(v, [0, 0, 0]); this.paint(-1); this.paint(-1); const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d'); x.drawImage(this.g.renderer.domElement, 0, 0, 1280, 720); x.fillStyle = 'rgba(255,0,200,.9)'; for (const k of ks) x.fillRect((k % W) / 1.5, (H - 1 - Math.floor(k / W)) / 1.5, 1.4, 1.4); return c.toDataURL('image/jpeg', 0.88); },
};
