import * as THREE from 'three';
import { paint } from '../hue/prims';

/** Bộ nặn tượng khối ít mặt, tô màu theo đỉnh (không uv), dùng cho tượng hư cấu ở Phố Biển. */
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Khối tròn dẹt tâm (x, y, z), bán kính theo ba trục. */
export function ell(x: number, y: number, z: number, rx: number, ry: number, rz: number, col: number, n = 10): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, n, Math.max(4, Math.round(n * 0.7)));
  g.scale(rx, ry, rz); g.translate(x, y, z);
  return paint(g, col);
}

/** Khối trụ (côn) từ a tới b, bán kính ra ở a và rb ở b. */
export function limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, col: number, n = 8): THREE.BufferGeometry {
  const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(rb, ra, d.length(), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paint(g, col);
}

export interface TubeOptions {
  /** Hướng hông của ống (gần vuông góc với đường đi); lưng là `đường × hông`. */
  side: THREE.Vector3;
  /** Bán kính ngang hông và bán kính lưng – bụng tại t (0…1 dọc đường). */
  radius: (t: number) => readonly [number, number];
  /** Màu một mặt: t dọc đường, a góc quanh thân (π/2 là lưng), i khúc, k múi. */
  color: (t: number, a: number, i: number, k: number) => number;
  /** Số khúc dọc và số múi quanh thân. */
  seg: number; n: number;
}
/** Ống uốn theo đường cong đi qua `pts`, bịt hai đầu, mỗi mặt một màu (vảy, đốm, bụng sáng). */
export function tube(pts: THREE.Vector3[], o: TubeOptions): THREE.BufferGeometry {
  const path = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), rings: THREE.Vector3[][] = [], pos: number[] = [], col: number[] = [], c = new THREE.Color();
  const mid: THREE.Vector3[] = [];
  for (let i = 0; i <= o.seg; i++) {
    const t = i / o.seg, p = path.getPoint(t), T = path.getTangent(t), S = o.side.clone().addScaledVector(T, -o.side.dot(T)).normalize(), U = new THREE.Vector3().crossVectors(T, S), [rs, ru] = o.radius(t);
    mid.push(p);
    rings.push(Array.from({ length: o.n }, (_, k) => { const a = (k / o.n) * Math.PI * 2; return p.clone().addScaledVector(S, Math.cos(a) * rs).addScaledVector(U, Math.sin(a) * ru); }));
  }
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, hex: number) => { c.set(hex); for (const v of [a, b, d]) { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } };
  for (let i = 0; i < o.seg; i++) for (let k = 0; k < o.n; k++) {
    const q = (k + 1) % o.n, hex = o.color((i + 0.5) / o.seg, ((k + 0.5) / o.n) * Math.PI * 2, i, k), [A, B, D, E] = [rings[i][k], rings[i][q], rings[i + 1][q], rings[i + 1][k]];
    tri(A, B, D, hex); tri(A, D, E, hex);
  }
  for (let k = 0; k < o.n; k++) {
    const q = (k + 1) % o.n, a = ((k + 0.5) / o.n) * Math.PI * 2;
    tri(mid[0], rings[0][q], rings[0][k], o.color(0, a, 0, k)); tri(mid[o.seg], rings[o.seg][k], rings[o.seg][q], o.color(1, a, o.seg - 1, k));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Ngọn lửa (bờm, lông đuôi): từ gốc qua `via` tới ngọn, dẹt theo `side`, gốc rộng 2·w, màu chuyển từ gốc ra ngọn. */
export function flame(base: THREE.Vector3, via: THREE.Vector3, tip: THREE.Vector3, side: THREE.Vector3, w: number, thick: number, cols: readonly [number, number, number]): THREE.BufferGeometry {
  return tube([base, via, tip], { side, seg: 5, n: 4, radius: (t) => { const f = t < 0.3 ? 0.72 + t * 0.93 : ((1 - t) / 0.7) ** 0.8; return [Math.max(0.004, thick * f), Math.max(0.006, w * f)]; }, color: (t) => cols[t < 0.3 ? 0 : t < 0.68 ? 1 : 2] });
}

export type P = readonly [number, number];
/** Tấm phẳng dày 2·half theo hình `pts` trong mặt phẳng xy, giữa bề dày ở z. */
export function slab(pts: readonly P[], z: number, half: number, col: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: half * 2, bevelEnabled: false });
  g.translate(0, 0, z - half);
  return paint(g, col);
}
