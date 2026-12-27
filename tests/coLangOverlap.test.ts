import { expect, it } from 'vitest';
import * as THREE from 'three';
import { buildCoLangMeshes } from '../src/world/coLang/build';

/** Hai mặt gần hơn chừng này (m) thì card đồ họa vẽ lẫn nhau, hình nháy khi di chuyển. */
const GAP = 0.002;
interface Tri { v: THREE.Vector3[]; n: THREE.Vector3; d: number; area: number; mesh: string; offset: number; uv: number[][]; col: number[][] }

/** Canvas giả: chỉ cần hình khối, không cần ảnh. */
function fakeDocument() {
  const ctx: any = new Proxy({}, {
    get: (t: any, k) => k in t ? t[k] : (...a: any[]) => k === 'getImageData' || k === 'createImageData' ? { data: new Uint8ClampedArray(4 * (a[2] ?? a[0]) * (a[3] ?? a[1])), width: a[2] ?? a[0], height: a[3] ?? a[1] } : k === 'measureText' ? { width: 10 } : ctx,
    set: (t: any, k, v) => { t[k] = v; return true; },
  });
  (globalThis as any).document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }) };
}

function triangles(root: THREE.Object3D): Tri[] {
  const out: Tri[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const q = o as THREE.Mesh, mat = q.material as THREE.Material;
    if (!q.isMesh || (q as THREE.InstancedMesh).isInstancedMesh || /nui|far/.test(q.name) || (mat.transparent && !/water/.test(q.name)) || (mat as THREE.MeshBasicMaterial).alphaTest) return;
    const g = q.geometry, p = g.getAttribute('position'), u = g.getAttribute('uv'), c = g.getAttribute('color'), ix = g.index, len = ix ? ix.count : p.count;
    for (let i = 0; i < len; i += 3) {
      const id = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)), v = id.map((k) => new THREE.Vector3().fromBufferAttribute(p, k).applyMatrix4(q.matrixWorld));
      const n = new THREE.Vector3().subVectors(v[1], v[0]).cross(new THREE.Vector3().subVectors(v[2], v[0])), area = n.length() / 2;
      if (!(area > 1e-5) || v.some((w) => Math.abs(w.x) > 60 || Math.abs(w.z) > 60 || Math.abs(w.y) > 20)) continue;
      n.normalize();
      out.push({ v, n, d: n.dot(v[0]), area, mesh: q.name, offset: mat.polygonOffset ? mat.polygonOffsetUnits : 0, uv: u ? id.map((k) => [u.getX(k), u.getY(k)]) : [], col: c ? id.map((k) => [c.getX(k), c.getY(k), c.getZ(k)]) : [] });
    }
  });
  return out;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), CELL = 0.5;
/** Toạ độ trọng tâm của `p` trong tam giác, null nếu ở ngoài. */
function bary(t: Tri, p: THREE.Vector3): number[] | null {
  _a.subVectors(t.v[1], t.v[0]); _b.subVectors(t.v[2], t.v[0]); _c.subVectors(p, t.v[0]);
  const a = _a.dot(_a), b = _a.dot(_b), c = _b.dot(_b), d = _c.dot(_a), e = _c.dot(_b), k = a * c - b * b, y = (c * d - b * e) / k, z = (a * e - b * d) / k;
  return y > 1e-3 && z > 1e-3 && y + z < 0.999 ? [1 - y - z, y, z] : null;
}
const mixed = (w: number[], l: number[][]) => l.length ? l[0].map((_, i) => w[0] * l[0][i] + w[1] * l[1][i] + w[2] * l[2][i]) : [];

/** Các chỗ hai mặt cùng hướng trùng nhau mà nhìn khác nhau, từ ngoài thấy được: tên lưới → diện tích (m²). */
function overlaps(list: Tri[]) {
  const cells = new Map<string, Tri[]>(), key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  for (const t of list) {
    const b = new THREE.Box3().setFromPoints(t.v);
    for (let x = Math.floor((b.min.x - GAP) / CELL); x <= Math.floor((b.max.x + GAP) / CELL); x++) for (let y = Math.floor((b.min.y - GAP) / CELL); y <= Math.floor((b.max.y + GAP) / CELL); y++) for (let z = Math.floor((b.min.z - GAP) / CELL); z <= Math.floor((b.max.z + GAP) / CELL); z++) {
      const k = key(x, y, z), l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]);
    }
  }
  /** Nằm trong lòng khối khác: đi ra theo pháp tuyến mà chạm mặt sau trước. */
  const buried = (p: THREE.Vector3, n: THREE.Vector3) => {
    const seen = new Set<Tri>(), q = new THREE.Vector3(); let best = 4, back = false;
    for (let s = 0; s <= 4; s += 0.2) { q.copy(p).addScaledVector(n, s); for (const t of cells.get(key(Math.floor(q.x / CELL), Math.floor(q.y / CELL), Math.floor(q.z / CELL))) ?? []) { if (seen.has(t)) continue; seen.add(t); const f = t.n.dot(n); if (Math.abs(f) < 1e-3) continue; const h = (t.d - t.n.dot(p)) / f; if (h > 0.004 && h < best && bary(t, new THREE.Vector3().copy(p).addScaledVector(n, h))) { best = h; back = f > 0; } } }
    return back;
  };
  const found = new Map<string, number>(), p = new THREE.Vector3(), pr = new THREE.Vector3();
  for (const t of list) {
    const N = Math.min(12, Math.max(2, Math.ceil(Math.sqrt(t.area) / 0.12))), dA = t.area / (N * (N + 1) / 2);
    for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) {
      const w = [(i + 1 / 3) / N, (j + 1 / 3) / N, 0]; w[2] = 1 - w[0] - w[1];
      p.set(0, 0, 0); t.v.forEach((v, k) => p.addScaledVector(v, w[k]));
      for (const o of cells.get(key(Math.floor(p.x / CELL), Math.floor(p.y / CELL), Math.floor(p.z / CELL))) ?? []) {
        if (o === t || o.offset !== t.offset || o.n.dot(t.n) < 0.9995) continue;
        const h = o.n.dot(p) - o.d;
        if (Math.abs(h) > GAP) continue;
        const e = bary(o, pr.copy(p).addScaledVector(o.n, -h));
        if (!e) continue;
        const c1 = mixed(w, t.col), c2 = mixed(e, o.col), u1 = mixed(w, t.uv), u2 = mixed(e, o.uv);
        // Cùng lưới, cùng màu, cùng vân thì có vẽ lẫn cũng không thấy
        const same = o.mesh === t.mesh && c1.every((x, k) => Math.abs(x - c2[k]) < 0.03) && u1.every((x, k) => { const d = Math.abs(x - u2[k]); return Math.abs(d - Math.round(d)) < 0.01; });
        if (same || buried(p, t.n)) continue;
        const id = `${[t.mesh, o.mesh].sort().join(' x ')} hướng ${t.n.toArray().map((x) => Math.round(x * 10) / 10).join(',')} quanh ${[p.x, p.y, p.z].map((x) => Math.round(x)).join(',')}`;
        found.set(id, (found.get(id) ?? 0) + dA / 2);
        break;
      }
    }
  }
  return [...found].sort((a, b) => b[1] - a[1]);
}

it('không có hai mặt trùng nhau nhìn thấy được ở Di Tích Cổ (hình nháy)', async () => {
  fakeDocument();
  // Dưới 1 dm² là mối nối cành cây, đứng sát cũng không nhận ra
  const bad = overlaps(triangles(buildCoLangMeshes())).filter(([, a]) => a > 0.01);
  expect(bad.map(([k, a]) => `${a.toFixed(3)} m² ${k}`).join('\n')).toBe('');
}, 60000);
