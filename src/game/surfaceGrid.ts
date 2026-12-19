import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';

/**
 * Lưới tra tam giác của hình bản đồ (toạ độ thế giới) để đặt lỗ đạn đúng lên MẶT HIỆN RA của tường.
 *
 * Vì sao cần: ở bản đồ dựng từ file .glb (Sài Gòn, Hà Nội), hộp va chạm thường nằm lùi sau mặt tường nhìn thấy
 * 4–17 cm (gờ, ốp, ống, biển). Lỗ đạn đặt trên mặt hộp va chạm bị chính bức tường che mất. Dò tia trên cả bản đồ
 * bằng Raycaster tốn 13–19 ms mỗi viên; lưới ô 2 m chỉ thử vài chục tam giác quanh chỗ trúng.
 *
 * Dựng dần theo từng phần mỗi khung (build trả về true khi xong) để không khựng hình lúc vào trận.
 */
export class SurfaceGrid {
  private readonly cell = 2;
  /** Đỉnh tam giác (9 số mỗi tam giác), toạ độ thế giới. */
  private tri: Float32Array = new Float32Array(0);
  private triCount = 0;
  private cells = new Map<number, number[]>();
  private pending: { mesh: THREE.Mesh; next: number }[] = [];
  private _a = new THREE.Vector3(); private _b = new THREE.Vector3(); private _c = new THREE.Vector3();
  private _e1 = new THREE.Vector3(); private _e2 = new THREE.Vector3(); private _p = new THREE.Vector3(); private _q = new THREE.Vector3(); private _s = new THREE.Vector3();
  ready = false;

  /** Gom các mặt đặc của hình bản đồ (bỏ bầu trời, vật trong suốt, mesh nhân bản). */
  constructor(root: THREE.Object3D) {
    let total = 0;
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || o.name === 'sky') return;
      // Mesh ẩn (hình va chạm trong file .glb, vật đã gỡ): không phải mặt nhìn thấy
      // Vật đạn bay xuyên không để lại vết (lá cờ, cột cờ cắm tường: userData.noBulletHoles ở chính nó hoặc nhóm cha)
      for (let p: THREE.Object3D | null = o; p && p !== root.parent; p = p.parent) if (!p.visible || p.userData.noBulletHoles) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      if (mats.every((mt) => mt.transparent && mt.opacity < 0.95)) return;
      const g = m.geometry;
      const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
      if (!n) return;
      total += n;
      this.pending.push({ mesh: m, next: 0 });
    });
    this.tri = new Float32Array(total * 9);
  }

  private key(i: number, j: number, k: number) { return ((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512); }

  /** Thêm tối đa `budget` tam giác. Trả về true khi đã dựng xong. */
  build(budget = 25000): boolean {
    const { cell } = this;
    while (budget > 0 && this.pending.length) {
      const job = this.pending[0];
      const g = job.mesh.geometry, pos = g.attributes.position, idx = g.index, mw = job.mesh.matrixWorld;
      const n = (idx ? idx.count : pos.count) / 3;
      const end = Math.min(n, job.next + budget);
      for (let t = job.next; t < end; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        this._a.fromBufferAttribute(pos, i0).applyMatrix4(mw);
        this._b.fromBufferAttribute(pos, i1).applyMatrix4(mw);
        this._c.fromBufferAttribute(pos, i2).applyMatrix4(mw);
        const id = this.triCount++, o = id * 9;
        this.tri[o] = this._a.x; this.tri[o + 1] = this._a.y; this.tri[o + 2] = this._a.z;
        this.tri[o + 3] = this._b.x; this.tri[o + 4] = this._b.y; this.tri[o + 5] = this._b.z;
        this.tri[o + 6] = this._c.x; this.tri[o + 7] = this._c.y; this.tri[o + 8] = this._c.z;
        // Ô theo hộp bao của tam giác (tam giác rất to — mặt đất — vẫn vào đủ ô nó phủ)
        const x0 = Math.floor(Math.min(this._a.x, this._b.x, this._c.x) / cell), x1 = Math.floor(Math.max(this._a.x, this._b.x, this._c.x) / cell);
        const y0 = Math.floor(Math.min(this._a.y, this._b.y, this._c.y) / cell), y1 = Math.floor(Math.max(this._a.y, this._b.y, this._c.y) / cell);
        const z0 = Math.floor(Math.min(this._a.z, this._b.z, this._c.z) / cell), z1 = Math.floor(Math.max(this._a.z, this._b.z, this._c.z) / cell);
        if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 4000) continue;   // tam giác khổng lồ (nền trời / đất xa): bỏ
        for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) for (let k = z0; k <= z1; k++) {
          const key = this.key(i, j, k);
          let a = this.cells.get(key);
          if (!a) this.cells.set(key, (a = []));
          a.push(id);
        }
      }
      budget -= end - job.next;
      job.next = end;
      if (end >= n) this.pending.shift();
    }
    this.ready = this.pending.length === 0;
    return this.ready;
  }

  /**
   * Mặt hiện ra gần nhất quanh chỗ đạn trúng hộp va chạm: dò từ p + n·front ngược về p − n·back.
   * Trả về khoảng dời dọc pháp tuyến (dương = mặt hiện ra nằm trước mặt hộp) và pháp tuyến tam giác, hoặc null.
   */
  probe(p: THREE.Vector3, n: THREE.Vector3, outN: THREE.Vector3, front = 0.3, back = 0.06): number | null {
    if (!this.ready) return null;
    const { cell } = this;
    const o = this._p.copy(p).addScaledVector(n, front);
    const len = front + back;
    // Các ô dọc đoạn dò (đoạn ngắn: tối đa vài ô)
    const seen = new Set<number>();
    let best = Infinity;
    for (let s = 0; s <= 3; s++) {
      const q = this._q.copy(o).addScaledVector(n, -len * (s / 3));
      const key = this.key(Math.floor(q.x / cell), Math.floor(q.y / cell), Math.floor(q.z / cell));
      if (seen.has(key)) continue;
      seen.add(key);
      const list = this.cells.get(key);
      if (!list) continue;
      for (const id of list) {
        const t = this.rayTri(o, n, id, len);
        if (t !== null && t < best) {
          // Mặt phải quay ra cùng phía với pháp tuyến va chạm (không dán lên mặt sau)
          const k = id * 9, tr = this.tri;
          this._e1.set(tr[k + 3] - tr[k], tr[k + 4] - tr[k + 1], tr[k + 5] - tr[k + 2]);
          this._e2.set(tr[k + 6] - tr[k], tr[k + 7] - tr[k + 1], tr[k + 8] - tr[k + 2]);
          this._s.crossVectors(this._e1, this._e2).normalize();
          if (this._s.dot(n) < 0) this._s.negate();
          if (this._s.dot(n) < 0.5) continue;
          best = t;
          outN.copy(this._s);
        }
      }
    }
    return best === Infinity ? null : front - best;
  }

  /**
   * Mặt hiện ra đầu tiên dọc tia o + d·t, t ∈ [0, max] (d đơn vị): dùng cho lỗ đạn xuyên vật — hộp va chạm của vật
   * (tán cây, sạp…) thường to hơn hình, nên tìm chỗ đạn chạm hình thật trong đoạn đạn đi qua hộp.
   * Trả về t và pháp tuyến tam giác (quay về phía tia tới), hoặc null nếu đoạn đó chỉ xuyên qua khoảng trống.
   */
  along(o: THREE.Vector3, d: THREE.Vector3, max: number, outN: THREE.Vector3): number | null {
    if (!this.ready) return null;
    const { cell } = this;
    const steps = Math.max(1, Math.ceil(max / (cell * 0.5)));
    const seen = new Set<number>();
    const back = this._q.copy(d).negate();
    let best = Infinity;
    for (let s = 0; s <= steps; s++) {
      const q = this._p.copy(o).addScaledVector(d, (max * s) / steps);
      const key = this.key(Math.floor(q.x / cell), Math.floor(q.y / cell), Math.floor(q.z / cell));
      if (seen.has(key)) continue;
      seen.add(key);
      for (const id of this.cells.get(key) ?? []) {
        const t = this.rayTri(o, back, id, max);
        if (t === null || t >= best) continue;
        best = t;
        const k = id * 9, tr = this.tri;
        this._e1.set(tr[k + 3] - tr[k], tr[k + 4] - tr[k + 1], tr[k + 5] - tr[k + 2]);
        this._e2.set(tr[k + 6] - tr[k], tr[k + 7] - tr[k + 1], tr[k + 8] - tr[k + 2]);
        outN.crossVectors(this._e1, this._e2).normalize();
        if (outN.dot(d) > 0) outN.negate();
      }
    }
    return best === Infinity ? null : best;
  }

  /** Cắt hình vết chém theo các tam giác mặt thật gần điểm chạm. */
  slashDecal(p: THREE.Vector3, n: THREE.Vector3, rotation: THREE.Euler, size: THREE.Vector3): THREE.BufferGeometry | null {
    if (!this.ready) return null;
    const { cell, tri } = this;
    const r = size.length() * 0.5;
    const seen = new Set<number>();
    const vertices: number[] = [];
    for (let x = Math.floor((p.x - r) / cell); x <= Math.floor((p.x + r) / cell); x++)
      for (let y = Math.floor((p.y - r) / cell); y <= Math.floor((p.y + r) / cell); y++)
        for (let z = Math.floor((p.z - r) / cell); z <= Math.floor((p.z + r) / cell); z++)
          for (const id of this.cells.get(this.key(x, y, z)) ?? []) {
            if (seen.has(id)) continue;
            seen.add(id);
            const i = id * 9;
            this._a.fromArray(tri, i);
            this._b.fromArray(tri, i + 3);
            this._c.fromArray(tri, i + 6);
            this._e1.subVectors(this._b, this._a);
            this._e2.subVectors(this._c, this._a);
            if (this._s.crossVectors(this._e1, this._e2).normalize().dot(n) < 0.2) continue;
            for (const v of [this._a, this._b, this._c]) vertices.push(v.x, v.y, v.z);
          }
    if (!vertices.length) return null;
    const surface = new THREE.BufferGeometry();
    surface.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    const decal = new DecalGeometry(new THREE.Mesh(surface, []), p, rotation, size);
    if (decal.getAttribute('position').count) return decal;
    decal.dispose();
    return null;
  }

  /**
   * Hộp có chứa hình nào không (tam giác có hộp bao lấn vào trong hộp, đã thu vào 5 cm để bỏ tường / đất kề bên).
   * false = vùng này không có hình trong lưới (vật dựng nhân bản, chưa gom): không đối chiếu được.
   */
  hasShapeIn(b: { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number }): boolean {
    if (!this.ready) return false;
    const c = this.boxHas.get(b);
    if (c !== undefined) return c;
    const e = 0.05, { cell, tri } = this;
    const x0 = b.minX + e, y0 = b.minY + e, z0 = b.minZ + e, x1 = b.maxX - e, y1 = b.maxY - e, z1 = b.maxZ - e;
    let found = false;
    outer: for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++)
      for (let j = Math.floor(y0 / cell); j <= Math.floor(y1 / cell); j++)
        for (let k = Math.floor(z0 / cell); k <= Math.floor(z1 / cell); k++) {
          for (const id of this.cells.get(this.key(i, j, k)) ?? []) {
            const o = id * 9;
            if (Math.max(tri[o], tri[o + 3], tri[o + 6]) < x0 || Math.min(tri[o], tri[o + 3], tri[o + 6]) > x1) continue;
            if (Math.max(tri[o + 1], tri[o + 4], tri[o + 7]) < y0 || Math.min(tri[o + 1], tri[o + 4], tri[o + 7]) > y1) continue;
            if (Math.max(tri[o + 2], tri[o + 5], tri[o + 8]) < z0 || Math.min(tri[o + 2], tri[o + 5], tri[o + 8]) > z1) continue;
            found = true;
            break outer;
          }
        }
    this.boxHas.set(b, found);
    return found;
  }
  private boxHas = new WeakMap<object, boolean>();
  private _so = new THREE.Vector3(); private _sd = new THREE.Vector3(); private _sn = new THREE.Vector3();

  /**
   * Đối chiếu đoạn đạn đi trong hộp va chạm [tIn, tOut] (lề 12 cm hai đầu: mặt hình nằm đúng trên mặt hộp) với hình
   * thật (dùng cho traceBullet): t chỗ chạm mặt hình, null nếu đoạn đó chỉ qua khoảng trống (phần “ảo” của hộp, hộp
   * vô hình), undefined khi lưới chưa dựng xong (giữ hộp như cũ).
   */
  shapeHit(_b: { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number }, o: { x: number; y: number; z: number },
    d: { x: number; y: number; z: number }, tIn: number, tOut: number, outN: { x: number; y: number; z: number }): number | null | undefined {
    if (!this.ready) return undefined;
    const m = 0.12, start = Math.max(0, tIn - m);
    this._so.set(o.x + d.x * start, o.y + d.y * start, o.z + d.z * start);
    this._sd.set(d.x, d.y, d.z);
    const t = this.along(this._so, this._sd, tOut + m - start, this._sn);
    if (t === null) return null;
    outN.x = this._sn.x; outN.y = this._sn.y; outN.z = this._sn.z;
    return start + t;
  }

  /** Tia o + d·t (d = −n) cắt tam giác id trong [0, max] (Möller–Trumbore, hai mặt). */
  private rayTri(o: THREE.Vector3, n: THREE.Vector3, id: number, max: number): number | null {
    const k = id * 9, tr = this.tri;
    const ax = tr[k], ay = tr[k + 1], az = tr[k + 2];
    const e1x = tr[k + 3] - ax, e1y = tr[k + 4] - ay, e1z = tr[k + 5] - az;
    const e2x = tr[k + 6] - ax, e2y = tr[k + 7] - ay, e2z = tr[k + 8] - az;
    const dx = -n.x, dy = -n.y, dz = -n.z;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-9) return null;
    const inv = 1 / det;
    const sx = o.x - ax, sy = o.y - ay, sz = o.z - az;
    const u = (sx * px + sy * py + sz * pz) * inv;
    if (u < 0 || u > 1) return null;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < 0 || u + v > 1) return null;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
    return t >= 0 && t <= max ? t : null;
  }
}
