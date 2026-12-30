import * as THREE from 'three';
import { hash, noise, type V3 } from '../outside/common';
import { leafSheet } from '../outside/leaves';
import { barkTexture, leafUv, TREE_SHEET, type LeafCell } from './leafArt';

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
/** Khoảng trống quanh trục cây: `d[i][k]` mét ở độ cao y + 0,5·i, hướng thứ k (chia đều một vòng từ +x). */
export interface Room { y: number; d: readonly (readonly number[])[] }
export interface Frame { x: number; z: number; /** Trục cây lệch khỏi gốc ở độ cao y. */ lean: (y: number) => readonly [number, number]; /** Tán rộng nhất khi không vướng. */ reach: number; room?: Room }
/** Bộ gom hình của cây trong map: thân và cành thành một lưới vỏ cây, mọi nhành lá thành một lưới lá. */
export class TreeKit {
  private bp: number[] = []; private bn: number[] = []; private bu: number[] = []; private bc: number[] = []; private bi: number[] = [];
  private lp: number[] = []; private ln: number[] = []; private lu: number[] = []; private lc: number[] = []; private ls: number[] = []; private li: number[] = [];
  private seed = 0;
  private fr: Frame | null = null;
  /** Mặt đất trong bồn, trong chậu: nhành nào thò xuống dưới thì nâng lên cho khỏi chui qua thành bồn. */
  ground = -Infinity;
  /** Cây sắp dựng ngả theo trục nào, chung quanh trống tới đâu; mọi thân, cành, lá dựng sau đó được uốn và ép cho vừa. `null`: để nguyên. */
  frame(f: Frame | null) { this.fr = f; }
  /** Khoảng trống (m) quanh trục ở hướng `a`, độ cao `y`: nội suy êm giữa các hướng, luôn lấy phía chật hơn. */
  private room(a: number, y: number, tight = false): number {
    const R = this.fr?.room; if (!R) return Infinity;
    const N = R.d[0].length, u = (((a % 6.28319) + 6.28319) % 6.28319) / 6.28319 * N - 0.5, i = Math.floor(u), f = u - i, v = (y - R.y) / 0.5, j = Math.floor(v);
    if (v < -0.2) return Infinity;
    const at = (h: number, k: number) => R.d[Math.max(0, Math.min(R.d.length - 1, h))][(k + N) % N];
    if (tight) return Math.min(at(j, Math.round(u)), at(Math.floor(v - 0.1), Math.round(u)), at(Math.floor(v + 0.1), Math.round(u)));
    const lo = (k: number) => Math.min(at(j - 1, k), at(j, k), at(j + 1, k)), m = (k: number) => Math.min(lo(k - 1), lo(k), lo(k + 1));
    return m(i) * (1 - f) + m(i + 1) * f;
  }
  /** Điểm (x, y, z) của cây đứng thẳng → chỗ thật sau khi thân ngả và tán ép vào phần trống. `pad`: nửa cỡ của vật đặt ở đó. */
  private put(x: number, y: number, z: number, pad: number): V3 {
    const F = this.fr; if (!F) return [x, y, z];
    const [lx, lz] = F.lean(y), dx = x - F.x, dz = z - F.z, r = Math.hypot(dx, dz); let k = 1;
    if (F.room && r > 0.05) { const L = this.room(Math.atan2(dz, dx), y) - 0.14 - pad, c = Math.min(0.45, L * 0.6), E = F.reach - pad; if (L < E && r > c) k = Math.max(0, c + ((r - c) * (L - c)) / (E - c)) / r; }
    return [F.x + lx + dx * k, y, F.z + lz + dz * k];
  }
  /** Điểm đã đặt có nằm ngoài phần trống không (chừa 6 cm cho lá đung đưa). */
  private out(x: number, y: number, z: number): boolean {
    const F = this.fr; if (!F?.room) return false;
    const [lx, lz] = F.lean(y), dx = x - F.x - lx, dz = z - F.z - lz; return Math.hypot(dx, dz) > this.room(Math.atan2(dz, dx), y, true) - 0.06;
  }
  /** Số ngẫu nhiên lặp lại được 0…1. */
  rnd() { return hash(++this.seed, 7.31, 3); }
  /** Bắt đầu một cây: cùng `seed` thì ra đúng cây cũ. */
  begin(seed: number) { this.seed = seed * 100000; }
  get leafCount() { return this.li.length / 12; }

  /** Ống theo đường `path`, bán kính từng điểm `radii`; `lobe`: múi lồi lõm quanh thân (phần của bán kính). */
  tube(line: readonly V3[], radii: readonly number[], sides: number, tint: V3, lobe = 0.05) {
    const path = line.map((p, i) => this.put(p[0], p[1], p[2], radii[i])), N = path.length, b = this.bp.length / 3, q = this.rnd() * 50, rep = Math.max(1, Math.round((radii[0] * 6.283) / 0.9)), t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
    let v = q % 1;
    for (let k = 0; k < N; k++) {
      const a = path[Math.max(0, k - 1)], c = path[Math.min(N - 1, k + 1)], p = path[k];
      t.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
      if (!k) u.set(Math.abs(t.y) > 0.8 ? 1 : 0, Math.abs(t.y) > 0.8 ? 0 : 1, 0);
      u.addScaledVector(t, -u.dot(t)).normalize(); w.crossVectors(t, u);
      if (k) v += Math.hypot(p[0] - path[k - 1][0], p[1] - path[k - 1][1], p[2] - path[k - 1][2]) / 1.8;
      const n = noise(q + v * 1.7, q, 5);
      for (let s = 0; s <= sides; s++) {
        const an = ((s % sides) / sides) * 6.2832, cs = Math.cos(an), sn = Math.sin(an), r = radii[k] * (1 + lobe * (Math.sin(an * 3 + q) * 0.6 + Math.sin(an * 5 + q * 2 + v * 0.8) * 0.4) + lobe * (n - 0.5) * 0.6), m = 0.88 + 0.24 * noise(an * 1.1 + q, v * 2.2, 9);
        const x = u.x * cs + w.x * sn, y = u.y * cs + w.y * sn, z = u.z * cs + w.z * sn;
        this.bp.push(p[0] + x * r, p[1] + y * r, p[2] + z * r); this.bn.push(x, y, z); this.bu.push((s / sides) * rep, v); this.bc.push(tint[0] * m, tint[1] * m, tint[2] * m);
      }
    }
    for (let k = 0; k + 1 < N; k++) for (let s = 0; s < sides; s++) { const A = b + k * (sides + 1) + s, B = A + sides + 1; this.bi.push(A, A + 1, B, A + 1, B + 1, B); }
  }
  /** Cành cong từ `a` tới `b`, vồng lên `arch` mét ở giữa, thon từ `r0` còn `r1`. Trả về các điểm trên cành. */
  limb(a: V3, b: V3, r0: number, r1: number, arch: number, tint: V3, sides = 7, steps = 6): V3[] {
    const jx = (this.rnd() - 0.5) * 0.24, jz = (this.rnd() - 0.5) * 0.24, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), path: V3[] = [], rad: number[] = [];
    for (let k = 0; k <= steps; k++) { const t = k / steps, m = Math.sin(t * 3.1416); path.push([a[0] + (b[0] - a[0]) * t + jx * m * L * 0.4, a[1] + (b[1] - a[1]) * t + arch * m, a[2] + (b[2] - a[2]) * t + jz * m * L * 0.4]); rad.push(r0 + (r1 - r0) * t ** 0.8); }
    this.tube(path, rad, sides, tint); return path;
  }

  /** Một nhành lá: tấm ảnh hai mặt tâm `at`, trục ngang `x`, trục dọc `y` (đã nhân nửa cạnh). `n`: pháp tuyến để tính nắng; `sway`: mức đung đưa ở mép trên, mép dưới. */
  leaf(c: V3, x: V3, y: V3, n: V3, cell: LeafCell, shade: number, sway: readonly [number, number] = [0.03, 0.03], tint: V3 = [1, 1, 1]) {
    const at = this.put(c[0], c[1], c[2], Math.min(0.5, Math.hypot(x[0], x[2]) + Math.hypot(y[0], y[2])));
    if (this.fr?.room) {   // góc nào của nhành còn thò vào tường thì thu nhành lại, thu hai lần vẫn chạm thì bỏ
      const bad = () => CORNERS.some(([i, j]) => this.out(at[0] + x[0] * i + y[0] * j, at[1] + x[1] * i + y[1] * j, at[2] + x[2] * i + y[2] * j));
      for (let q = 0; bad(); q++) { if (q > 1) return; x = [x[0] * 0.72, x[1] * 0.72, x[2] * 0.72]; y = [y[0] * 0.72, y[1] * 0.72, y[2] * 0.72]; }
    }
    at[1] += Math.max(0, this.ground - (at[1] - Math.abs(x[1]) - Math.abs(y[1])));
    const [u0, v0, u1, v1] = leafUv(cell), flip = this.rnd() < 0.5, b = this.lp.length / 3;
    for (const [i, j] of CORNERS) {
      this.lp.push(at[0] + x[0] * i + y[0] * j, at[1] + x[1] * i + y[1] * j, at[2] + x[2] * i + y[2] * j);
      const nx = n[0] + (x[0] * i + y[0] * j) * 0.5, ny = n[1] + (x[1] * i + y[1] * j) * 0.5, nz = n[2] + (x[2] * i + y[2] * j) * 0.5, l = Math.hypot(nx, ny, nz) || 1;
      this.ln.push(nx / l, ny / l, nz / l); this.lu.push((i < 0) !== flip ? u0 : u1, j < 0 ? v0 : v1); this.lc.push(shade * tint[0], shade * tint[1], shade * tint[2]); this.ls.push(j > 0 ? sway[0] : sway[1]);
    }
    this.li.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);   // hai mặt cùng một pháp tuyến: mặt sau không tối đen
  }
  /** Mành lá buông dọc theo `path` (điểm đầu ở trên): dải ảnh uốn theo đường cong, đuôi đung đưa mạnh nhất. `side`: nửa bề ngang; `core`: tâm tán để tính nắng. */
  strand(line: readonly V3[], side: V3, cell: LeafCell, shade: number, core: V3, sway: number, tint: V3 = [1, 1, 1]) {
    const path = line.map((p) => this.put(p[0], p[1], p[2], 0.25));
    if (path.some((p) => this.out(p[0] + side[0], p[1], p[2] + side[2]) || this.out(p[0] - side[0], p[1], p[2] - side[2]))) return;
    const [u0, v0, u1, v1] = leafUv(cell), flip = this.rnd() < 0.5, b = this.lp.length / 3, N = path.length - 1;
    path.forEach((p, k) => {
      const t = k / N, dx = p[0] - core[0], dz = p[2] - core[2], l = Math.hypot(dx, dz) || 1, up = 1.1 - t * 0.75, m = Math.hypot(1, up), w = 0.55 + 0.45 * Math.min(1, t * 3), g = shade * (1.08 - 0.3 * t);
      for (const i of [-1, 1]) {
        this.lp.push(p[0] + side[0] * i * w, p[1], p[2] + side[2] * i * w); this.ln.push(dx / l / m, up / m, dz / l / m); this.lu.push((i < 0) !== flip ? u0 : u1, v1 + (v0 - v1) * t);
        this.lc.push(g * tint[0], g * tint[1], g * tint[2]); this.ls.push(sway * t * t);
      }
    });
    for (let k = 0; k < N; k++) { const q = b + k * 2; this.li.push(q, q + 1, q + 3, q, q + 3, q + 2, q, q + 3, q + 1, q, q + 2, q + 3); }
  }
  /**
   * Cụm lá hình bầu dục tâm `c`, bán kính `r`: các nhành rải quanh vỏ cụm, sáng ở trên, tối ở dưới và phía trong.
   * `core`: tâm cả tán (nắng đổ theo khối tán lớn); `flat`: 0 nhành quay ra ngoài, 1 nằm ngang như tầng lá bàng.
   */
  cluster(c: V3, r: V3, n: number, size: number, cells: readonly LeafCell[], core: V3, o: { flat?: number; light?: number; sway?: number; tint?: V3; loose?: number } = {}) {
    const { flat = 0, light = 1, sway = 0.035, tint = [1, 1, 1], loose = 0.24 } = o, q = this.rnd() * 6.283, warm = (this.rnd() - 0.5) * 0.08;
    for (let i = 0; i < n; i++) {
      const dy = 1 - (2 * (i + 0.5)) / n, h = Math.sqrt(1 - dy * dy), a = i * 2.39996 + q, d: V3 = [Math.cos(a) * h, dy, Math.sin(a) * h], far = dy > -0.25 && this.rnd() < loose, k = far ? 1 + 0.17 * this.rnd() : 0.5 + 0.5 * Math.sqrt(this.rnd());   // `loose`: phần nhành chìa khỏi cụm cho viền tán lởm chởm
      const at: V3 = [c[0] + d[0] * r[0] * k, c[1] + d[1] * r[1] * k, c[2] + d[2] * r[2] * k], j = 0.95 - flat * 0.6, N = new THREE.Vector3(d[0] * (1 - flat) + (this.rnd() - 0.5) * j, d[1] * (1 - flat) + flat + (this.rnd() - 0.5) * j, d[2] * (1 - flat) + (this.rnd() - 0.5) * j).normalize();
      const X = new THREE.Vector3(this.rnd() - 0.5, this.rnd() - 0.5, this.rnd() - 0.5).cross(N).normalize(), Y = new THREE.Vector3().crossVectors(N, X), s = size * 0.5 * (0.78 + 0.44 * this.rnd()) * (far ? 0.72 : 1);
      const ox = at[0] - core[0], oy = at[1] - core[1], oz = at[2] - core[2], ol = Math.hypot(ox, oy, oz) || 1, e = 0.22 * (1 - flat * 0.5), nn: V3 = [d[0] * 0.4 + (ox / ol) * 0.4 + (this.rnd() - 0.5) * e, d[1] * 0.4 + (oy / ol) * 0.3 + 0.45 + (this.rnd() - 0.5) * e * 0.6, d[2] * 0.4 + (oz / ol) * 0.4 + (this.rnd() - 0.5) * e];
      const hue = warm + (this.rnd() - 0.5) * 0.05, col: V3 = [tint[0] * (1 + hue), tint[1] * (1 + hue * 0.25), tint[2] * (1 - hue * 0.7)];   // mỗi nhành ngả vàng hoặc ngả xanh một chút
      this.leaf(at, [X.x * s, X.y * s, X.z * s], [Y.x * s, Y.y * s, Y.z * s], nn, cells[Math.floor(this.rnd() * cells.length)], light * (0.76 + 0.26 * dy) * (0.6 + 0.4 * Math.min(1, k)) * (0.94 + 0.12 * this.rnd()), [sway, sway], col);
    }
  }

  /** Lưới vỏ cây (nhận và đổ bóng) và lưới lá; lưới nào rỗng thì không có. */
  meshes(name: string, cast = true): THREE.Mesh[] {
    const out: THREE.Mesh[] = [], F = (a: number[], s: number) => new THREE.Float32BufferAttribute(a, s);
    if (this.bi.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', F(this.bp, 3)); g.setAttribute('normal', F(this.bn, 3)); g.setAttribute('uv', F(this.bu, 2)); g.setAttribute('color', F(this.bc, 3)); g.setIndex(this.bi);
      out.push(Object.assign(new THREE.Mesh(g, barkMaterial()), { name: name + '-than' }));
    }
    if (this.li.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', F(this.lp, 3)); g.setAttribute('normal', F(this.ln, 3)); g.setAttribute('uv', F(this.lu, 2)); g.setAttribute('color', F(this.lc, 3)); g.setAttribute('aSway', F(this.ls, 1)); g.setIndex(this.li);
      const m = Object.assign(new THREE.Mesh(g, leafMaterial()), { name: name + '-la' }); m.userData.keepMaterial = true; m.onBeforeRender = tick;
      out.push(m);
    }
    for (const m of out) { m.castShadow = cast; m.receiveShadow = true; }
    return out;
  }
}

const time = { value: 0 }, tick = () => { time.value = (performance.now() / 1000) % 7200; };
let barkMat: THREE.MeshStandardMaterial | null = null, leafMat: THREE.MeshStandardMaterial | null = null;
/** Vỏ cây: ảnh nứt dọc, gồ ghề theo chính ảnh đó. Tên có "bark": vết đạn trên thân là lỗ gỗ (surfaceGrid.ts). */
export function barkMaterial() { return barkMat ??= Object.assign(new THREE.MeshStandardMaterial({ map: barkTexture(), bumpMap: barkTexture(), bumpScale: 1.1, vertexColors: true, roughness: 0.95 }), { name: 'tree-bark' }); }
/** Lá: ăn nắng và bóng đổ như nhà cửa, thêm chút nắng xuyên qua phiến lá, đung đưa nhẹ. Tên có "leaf": đạn, dao không để vết. */
export function leafMaterial() {
  if (leafMat) return leafMat;
  const map = leafSheet(TREE_SHEET), m = leafMat = Object.assign(new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, vertexColors: true, roughness: 0.82, emissive: 0xc8d890, emissiveMap: map, emissiveIntensity: 0.13 }), { name: 'tree-leaf' });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLeafTime = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uLeafTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { float q = uLeafTime * 1.15 + position.x * 0.55 + position.z * 0.45; transformed += vec3(sin(q), 0.35 * sin(q * 1.7 + position.y), cos(q * 0.83 + 1.3)) * aSway; }`);
    // Nhìn xa ảnh lá thu nhỏ bị nhạt viền: nới ngưỡng để tán không thủng lỗ chỗ
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', 'if (diffuseColor.a < mix(0.42, 0.2, smoothstep(12.0, 70.0, length(vViewPosition)))) discard;\n  diffuseColor.a = 1.0;');
  };
  return m;
}
