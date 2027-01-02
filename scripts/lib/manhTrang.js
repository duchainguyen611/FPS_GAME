// Phần chạy trong trang của scripts/chi-tiet-manh.mjs: chỗ nháy là chi tiết mảnh, mép vật hay giữa mặt phẳng, và của vật nào.
// Soi bằng hai lượt vẽ (mặt trước, mặt ngay sau nó) ghi số vật, khoảng cách và pháp tuyến từng điểm ảnh, nên xét được mọi điểm nháy.
import * as THREE from 'three';
import './nhayTrang.js';
const W = 1920, H = 1080, N = window.__nhay;
N.total = function (from, to) { let a = 0, w = 0; for (let i = from; i < to; i++) { const f = this.found[i]; if (!f) break; a += this.shake(f.v).length; w += this.walk(f.v).length; } return [a, w]; };
N.toggle = function (what, on) {
  const P = this.g.postfx; if (what === 'ao') P.gtao.enabled = on; if (what === 'bloom') P.bloom.enabled = on;
  if (what === 'bong') this.g.scene.traverse((o) => { if (o.isDirectionalLight && o.shadow) o.shadow.intensity = on ? 1 : 0; });
  if (what === 'day') this.g.mapRoot.traverse((o) => { const t = o.geometry?.attributes.dnThin; if (!t) return; if (!on && !t.keep) { t.keep = t.array.slice(); t.array.fill(0); t.needsUpdate = true; } else if (on && t.keep) { t.array.set(t.keep); t.keep = null; t.needsUpdate = true; } });
  this.paint(-1);
};
const VERT = `attribute vec4 dnThin; varying float vB; varying vec3 vV; varying vec2 vU;
void main() { vec4 p = vec4(position, 1.0); vU = uv; vB = dot(abs(dnThin.xyz), vec3(1.0)) > 0.01 ? 0.5 : 0.0;
#ifdef USE_INSTANCING
 p = instanceMatrix * p;
#endif
 vec4 m = modelViewMatrix * p; vV = m.xyz; gl_Position = projectionMatrix * m; }`;
const FRAG = `varying float vB; varying vec3 vV; varying vec2 vU; uniform float id, cut, two; uniform sampler2D map, prev; uniform mat3 uvT;
void main() { if (cut > 0.0 && texture2D(map, (uvT * vec3(vU, 1.0)).xy).a < cut) discard; vec3 n = normalize(cross(dFdx(vV), dFdy(vV)));
 if (two > 0.5) { vec4 q = texelFetch(prev, ivec2(gl_FragCoord.xy), 0); if (-vV.z < q.y + 2e-5 + q.y * 1e-6) discard; } gl_FragColor = vec4(id + (vB > 0.25 ? 0.5 : 0.0), -vV.z, n.xy); }`;
N.kinds = function () {
  const r = this.g.renderer, mesh = [], keep = [], out = {}, sum = { manh: 0, mep: 0, phang: 0, sat: 0, troi: 0 }, rt = [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
  const S = new THREE.Scene(); S.matrixWorldAutoUpdate = false; const A = new Float32Array(W * H * 4), B = new Float32Array(W * H * 4), cam = this.cam, hidden = [];
  this.g.mapRoot.updateMatrixWorld(true);
  this.g.mapRoot.traverse((o) => { if (!o.isMesh || !o.layers.test(cam.layers) || o.userData.shadeProxy || o.parent?.name === 'sky') return; for (let p = o; p; p = p.parent) if (!p.visible) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.name === 'do-sau-truoc' || m.colorWrite === false) return; mesh.push(o); });
  const hide = new Set(mesh); this.g.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && !hide.has(o) && o.visible) { o.layers.mask0 = o.layers.mask; o.layers.mask = 0; hidden.push(o); } });
  const mat = mesh.map((o, i) => { const m = Array.isArray(o.material) ? o.material[0] : o.material, cut = m.alphaTest > 0 && m.map ? m.alphaTest : m.transparent && m.map ? 0.5 : 0; if (m.map) m.map.updateMatrix(); return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: m.side, uniforms: { id: { value: i + 1 }, cut: { value: cut }, two: { value: 0 }, map: { value: m.map ?? null }, prev: { value: null }, uvT: { value: m.map?.matrix ?? new THREE.Matrix3() } } }); });
  mesh.forEach((o, i) => { keep.push(o.material); o.material = mat[i]; });
  const bg = this.g.scene.background, was = r.getRenderTarget(), cc = new THREE.Color(), ca = r.getClearAlpha(); r.getClearColor(cc); this.g.scene.background = null; r.setClearColor(0, 0); const sm = r.shadowMap.enabled; r.shadowMap.enabled = false;
  const tx = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, ty = Math.tan(cam.fov * Math.PI / 360), px = 2 * ty / H;
  for (const f of this.found) {
    if (!f.ak.length && !f.wk.length) continue; this.at(f.v, [0, 0, 0]);
    for (const k of [0, 1]) { mat.forEach((m) => { m.uniforms.two.value = k; m.uniforms.prev.value = k ? rt[0].texture : null; }); r.setRenderTarget(rt[k]); r.clear(); r.render(this.g.scene, cam); r.readRenderTargetPixels(rt[k], 0, 0, W, H, k ? B : A); }
    const at = (q, s) => { const i = (s * W + q) * 4, z = A[i + 1]; if (!A[i]) return null; const a = A[i + 2], b = A[i + 3]; return { id: Math.floor(A[i]), bar: A[i] % 1 > 0.25, z, x: ((q + 0.5) / W * 2 - 1) * tx * z, y: ((s + 0.5) / H * 2 - 1) * ty * z, n: [a, b, Math.sqrt(Math.max(0, 1 - a * a - b * b))] }; };
    const off = (c, s) => !s || s.n[0] * c.n[0] + s.n[1] * c.n[1] + s.n[2] * c.n[2] < 0.94 || Math.abs((s.x - c.x) * c.n[0] + (s.y - c.y) * c.n[1] - (s.z - c.z) * c.n[2]) > 0.004 + c.z * 0.0006;
    for (const [kind, L] of [['a', f.ak], ['w', f.wk]]) for (const p of L) {
      const q = p % W, s = Math.floor(p / W), c = at(q, s); if (!c) { sum.troi++; continue; } let t = 'phang', wide = 9;
      for (const [x, y] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { let a = 1, b = 1; while (a < 5 && !off(c, at(q + x * a, s + y * a))) a++; while (b < 5 && !off(c, at(q - x * b, s - y * b))) b++; if (a + b - 1 < 5 && a < 5 && b < 5) { t = 'manh'; wide = Math.min(wide, a + b - 1); } else if (t === 'phang' && (a < 3 || b < 3)) t = 'mep'; }
      const i = (s * W + q) * 4, gap = B[i] ? B[i + 1] - A[i + 1] : 9, near = gap < 0.02 + c.z * 2e-4; if (near && t === 'phang') t = 'sat'; sum[t]++; if (t === 'manh' && c.bar) sum.thanh = (sum.thanh ?? 0) + 1;
      const o = mesh[c.id - 1]; if (!o) { sum.troi++; continue; } const e = out[`${o.name || o.parent?.name || '?'}/${(Array.isArray(keep[c.id - 1]) ? keep[c.id - 1][0] : keep[c.id - 1]).name}`] ??= { n: 0, t: {}, d: [], v: new Map(), w: 0 }; e.n++; if (t === 'manh' && c.bar) e.bar = (e.bar ?? 0) + 1; if (kind === 'w') e.w++; e.t[t] = (e.t[t] ?? 0) + 1; e.d.push(c.z); const key = f.v.map((x) => +x.toFixed(3)).join(' '), v = e.v.get(key) ?? { n: 0, p: null }; v.n++; v.p ??= [c.x, c.y, -c.z]; e.v.set(key, v);
      if (t === 'manh') { e.mm ??= []; e.mm.push(wide * px * c.z * 1000); }
    }
  }
  mesh.forEach((o, i) => { o.material = keep[i]; mat[i].dispose(); }); for (const o of hidden) o.layers.mask = o.layers.mask0; rt.forEach((t) => t.dispose()); this.g.scene.background = bg; r.setClearColor(cc, ca); r.setRenderTarget(was); r.shadowMap.enabled = sm;
  const q = (L, k) => L.sort((a, b) => a - b)[Math.floor(k * (L.length - 1))];
  return { sum, top: Object.entries(out).sort((a, b) => b[1].n - a[1].n).slice(0, 12).map(([n, e]) => { const [key, v] = [...e.v].sort((a, b) => b[1].n - a[1].n)[0]; const P = key.split(' ').map(Number); this.at(P, [0, 0, 0]); const w = new THREE.Vector3(...v.p).applyMatrix4(cam.matrixWorld).toArray().map((x) => +x.toFixed(2)); return `${e.n} ${n} ${JSON.stringify(e.t).replace(/"/g, '')}${e.bar ? ` nới được ${e.bar}` : ''} | ${q(e.d, 0.1).toFixed(0)}–${q(e.d, 0.5).toFixed(0)}–${q(e.d, 0.9).toFixed(0)} m${e.mm ? ` | mảnh ≤ ${q(e.mm, 0.5).toFixed(0)} mm` : ''} | nhiều nhất ${v.n} ở góc ${key}, tại ${w}`; }) };
};
