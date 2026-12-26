import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from '../../world/saPa/kit';

/** Bộ nặn hình cho quái và boss: gom khối vào một lưới, màu nằm ở đỉnh, mặt phẳng cạnh sắc như đá, giáp. */
export type XYZ = [number, number, number];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
export const V = (p: XYZ) => new THREE.Vector3(...p);

/** Vật liệu chung (mọi con dùng chung → ít lệnh đổi trạng thái, biên dịch một lần). */
const mats = new Map<string, THREE.Material>();
export function matte(kind: 'skin' | 'metal' | 'wet'): THREE.MeshLambertMaterial {
  let m = mats.get(kind) as THREE.MeshLambertMaterial | undefined;
  if (!m) {
    mats.set(kind, m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    m.name = `vucda-${kind}`; m.userData.surface = -1; m.userData.roughness = kind === 'skin' ? 0.86 : kind === 'metal' ? 0.45 : 0.3;
    if (kind !== 'skin') m.userData.metalness = kind === 'metal' ? 0.55 : 0.25;
  }
  return m;
}
/** Vật liệu tự sáng riêng từng con (đổi độ sáng theo trạng thái). */
export const glow = (hex: number, k = 1.6) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), fog: false }); m.name = 'light'; m.userData.hex = hex; return m; };
export const setGlow = (m: THREE.MeshBasicMaterial, k: number, hex = m.userData.hex as number) => m.color.setHex(hex).multiplyScalar(k);

export class Sculpt {
  private geos: THREE.BufferGeometry[] = [];
  private n = 0;
  /** Thêm một khối; `jit`: lệch sáng ngẫu nhiên cố định theo từng mặt. */
  add(g: THREE.BufferGeometry, hex: number, at: XYZ = [0, 0, 0], rot: XYZ = [0, 0, 0], scale: XYZ | number = 1, jit = 0.16): this {
    const o = g.index ? g.toNonIndexed() : g.clone(), s = typeof scale === 'number' ? [scale, scale, scale] as XYZ : scale;
    for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'color') o.deleteAttribute(k);
    if (!o.attributes.color) {
      _c.setHex(hex);
      const N = o.attributes.position.count, a = new Float32Array(N * 3), id = this.n++;
      for (let i = 0; i < N; i++) { const k = 1 + (hash(Math.floor(i / 3), id, 3) - 0.5) * 2 * jit; a[i * 3] = _c.r * k; a[i * 3 + 1] = _c.g * k; a[i * 3 + 2] = _c.b * k; }
      o.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    o.applyMatrix4(_m.compose(_p.set(...at), _q.setFromEuler(_e.set(...rot)), _s.set(...s)));
    this.geos.push(o);
    return this;
  }
  box(hex: number, w: number, h: number, d: number, at: XYZ, rot?: XYZ) { return this.add(new THREE.BoxGeometry(w, h, d), hex, at, rot); }
  /** Cục đá / bắp thịt: khối 20 mặt chia nhỏ, méo nhẹ. */
  lump(hex: number, at: XYZ, scale: XYZ, rot?: XYZ, rough = 0.12, detail = 1) {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, id = this.n;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (hash(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50) + id) - 0.5) * 2 * rough; p.setXYZ(i, x * k, y * k, z * k); }
    return this.add(g, hex, at, rot, scale);
  }
  /** Ống thon đi qua các điểm; màu có thể đổi theo đoạn. */
  tube(pts: XYZ[], r0: number, r1: number, hex: number | ((i: number) => number), seg = 7, mid?: number, flat = 1) {
    const c = new THREE.CatmullRomCurve3(pts.map(V)), N = Math.max(4, (pts.length - 1) * 4), P: number[] = [], C: number[] = [], f = c.computeFrenetFrames(N, false);
    const R = (t: number) => (mid === undefined ? r0 + (r1 - r0) * t : t < 0.5 ? r0 + (mid - r0) * t * 2 : mid + (r1 - mid) * (t - 0.5) * 2);
    const ring = (i: number) => { const o = c.getPoint(i / N), r = R(i / N); return Array.from({ length: seg }, (_, j) => { const a = (j / seg) * Math.PI * 2; return o.clone().addScaledVector(f.normals[i], Math.cos(a) * r).addScaledVector(f.binormals[i], Math.sin(a) * r * flat); }); };
    let a = ring(0);
    for (let i = 0; i < N; i++) {
      const b = ring(i + 1); _c.setHex(typeof hex === 'number' ? hex : hex(i / N));
      for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, sh = 1 + (hash(i, j, this.n) - 0.5) * 0.2; for (const v of [a[j], b[j], b[k], a[j], b[k], a[k]]) { P.push(v.x, v.y, v.z); C.push(_c.r * sh, _c.g * sh, _c.b * sh); } }
      a = b;
    }
    this.n++;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    this.geos.push(g);
    return this;
  }
  /** Phiến đá mỏng sứt cạnh, mũi chỉ theo +Y của khối. */
  shard(hex: number, w: number, h: number, t: number, at: XYZ, rot: XYZ) {
    const s = this.n, j = (i: number) => (hash(i, s, 11) - 0.5) * 0.3, o = [[-0.5, 0], [-0.55 + j(1) * 0.3, 0.45 + j(2)], [-0.2 + j(3), 0.86], [0.08 + j(4), 1], [0.4 + j(5) * 0.5, 0.62 + j(6)], [0.5, 0]], P: number[] = [];
    const F = o.map(([x, y]) => [x * w, y * h, t / 2]), B = o.map(([x, y]) => [x * w * 0.92, y * h * 0.95, -t / 2]), tri = (a: number[], b: number[], c: number[]) => P.push(...a, ...b, ...c);
    for (let i = 1; i < 5; i++) { tri(F[0], F[i + 1], F[i]); tri(B[0], B[i], B[i + 1]); }
    for (let i = 0; i < 6; i++) { const k = (i + 1) % 6; tri(F[i], F[k], B[k]); tri(F[i], B[k], B[i]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    return this.add(g, hex, at, rot);
  }
  cyl(hex: number, r0: number, r1: number, h: number, at: XYZ, rot?: XYZ, seg = 12, open = false) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), hex, at, rot); }
  ring(hex: number, r: number, t: number, at: XYZ, rot?: XYZ, seg = 18) { return this.add(new THREE.TorusGeometry(r, t, 6, seg), hex, at, rot); }
  /** Xuất lưới; tính lại pháp tuyến theo mặt phẳng. */
  mesh(m: THREE.Material): THREE.Mesh {
    const g = mergeGeometries(this.geos)!; g.computeVertexNormals(); g.computeBoundingSphere();
    for (const o of this.geos) o.dispose();
    const mesh = new THREE.Mesh(g, m), lit = !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    mesh.castShadow = mesh.receiveShadow = lit; mesh.userData.noBulletHoles = true;
    return mesh;
  }
}
/** Nhóm có khớp tại `at`. */
export function joint(at: XYZ, ...kids: THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); g.position.set(...at); g.add(...kids); return g; }

let drumTex: THREE.CanvasTexture | null = null;
/** Mặt trống đồng: ngôi sao 14 cánh, vòng răng cưa, vòng tròn chấm giữa, chim Lạc bay ngược chiều kim đồng hồ. */
export function drumFace(): THREE.CanvasTexture {
  if (drumTex) return drumTex;
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!, C = S / 2, ink = '#3b2a14', line = '#d9b36a';
  g.fillStyle = '#8f713c'; g.fillRect(0, 0, S, S);
  g.save(); g.translate(C, C);
  const ring = (r: number, w: number, c = line) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
  g.fillStyle = '#fff2c4'; g.beginPath(); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = i % 2 ? 46 : 150; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
  for (const r of [160, 172, 210, 222, 262, 274, 398, 410, 452, 464, 500]) ring(r, 4);
  g.fillStyle = line;
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; g.beginPath(); for (const [r, d] of [[178, -0.036], [206, 0], [178, 0.036]]) g.lineTo(Math.cos(a + d) * r, Math.sin(a + d) * r); g.fill(); }
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; for (const [r, q] of [[242, 11], [431, 13]]) { g.strokeStyle = line; g.lineWidth = 3; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, q, 0, 7); g.stroke(); g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 3.5, 0, 7); g.fill(); } }
  for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; g.fillRect(0, 0, 0, 0); g.lineWidth = 4; g.strokeStyle = line; g.beginPath(); g.moveTo(Math.cos(a) * 470, Math.sin(a) * 470); g.lineTo(Math.cos(a) * 494, Math.sin(a) * 494); g.stroke(); }
  for (let i = 0; i < 12; i++) {   // chim Lạc: mỏ dài, mào, cánh xoè, đuôi
    g.save(); g.rotate((i / 12) * Math.PI * 2); g.translate(0, -336); g.scale(1.05, 1.05); g.strokeStyle = ink; g.lineWidth = 2; g.fillStyle = line; g.beginPath();
    for (const [x, y] of [[-74, 2], [-34, -6], [-26, -20], [-14, -10], [4, -8], [20, -48], [34, -44], [26, -6], [72, 8], [70, 20], [22, 10], [30, 44], [16, 46], [4, 10], [-16, 6], [-30, 4]]) g.lineTo(x, y);
    g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  g.restore();
  drumTex = new THREE.CanvasTexture(cv); drumTex.colorSpace = THREE.SRGBColorSpace; drumTex.anisotropy = 4;
  return drumTex;
}
/** Mảnh vành trống (từ góc a0 tới a1, dày t), UV ăn vào {@link drumFace}. */
export function drumArc(a0: number, a1: number, r0: number, r1: number, t: number): THREE.BufferGeometry {
  const P: number[] = [], U: number[] = [], N = Math.max(4, Math.round((a1 - a0) * 9)), R = 1;
  const v = (a: number, r: number, z: number) => { P.push(Math.cos(a) * r, Math.sin(a) * r, z); const u = (r / r1) * 0.488 * R; U.push(0.5 + Math.cos(a) * u, 0.5 + Math.sin(a) * u); };
  for (let i = 0; i < N; i++) {
    const a = a0 + ((a1 - a0) * i) / N, b = a0 + ((a1 - a0) * (i + 1)) / N, c = (k: number) => r1 - (hash(k, a0 * 10) < 0.3 ? 0.14 * (r1 - r0) * hash(k, 3) : 0), ra = c(i), rb = c(i + 1);
    v(a, r0, -t); v(b, rb, -t); v(b, r0, -t); v(a, r0, -t); v(a, ra, -t); v(b, rb, -t);
    v(a, r0, t); v(b, r0, t); v(b, rb, t); v(a, r0, t); v(b, rb, t); v(a, ra, t);
    v(a, ra, -t); v(a, ra, t); v(b, rb, t); v(a, ra, -t); v(b, rb, t); v(b, rb, -t);
    v(a, r0, t); v(a, r0, -t); v(b, r0, -t); v(a, r0, t); v(b, r0, -t); v(b, r0, t);
  }
  for (const [a, s] of [[a0, 1], [a1, -1]] as const) { if (s > 0) { v(a, r0, -t); v(a, r0, t); v(a, r1, t); v(a, r0, -t); v(a, r1, t); v(a, r1, -t); } else { v(a, r0, t); v(a, r0, -t); v(a, r1, -t); v(a, r0, t); v(a, r1, -t); v(a, r1, t); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
  return g;
}
