import * as THREE from 'three';

/** Khung hộp thế giới [minX, minY, minZ, maxX, maxY, maxZ]. */
export type Zone = readonly [number, number, number, number, number, number];
/** Bỏ mọi tam giác nằm trọn trong khung. `mats`: chỉ các vật liệu này. */
export interface Drop { zone: Zone; mats?: RegExp }

type Point = Record<string, number[]>;
/** Chỗ đặt bản chép: `mirror` quay 180° quanh trục đứng, (x, y, z) → (−x, y, mirror − z), cắt gọn trong khoảng x0…x1; `dz` dời thẳng theo z. */
export type Copy = { from: Zone; mat: RegExp } & ({ mirror: number; x0: number; x1: number } | { dz: number });
/** Chép phần hình .glb nằm trọn trong khung `from` (vật liệu `mat`) sang chỗ khác. Trả về các lưới mới dùng chung vật liệu; hình gốc giữ nguyên. */
export function copyGlb(glb: THREE.Object3D, o: Copy): THREE.Mesh[] {
  const turn = 'mirror' in o, s = turn ? -1 : 1, at = turn ? o.mirror : o.dz, out: THREE.Mesh[] = [], z = o.from, v = new THREE.Vector3(), nm = new THREE.Matrix3();
  glb.updateMatrixWorld(true);
  glb.traverse((obj) => {
    const m = obj as THREE.Mesh, mat = m.material as THREE.Material;
    if (!m.isMesh || Array.isArray(m.material) || m.name.startsWith('col_') || !o.mat.test(mat.name)) return;
    const geo = m.geometry, names = Object.keys(geo.attributes), idx = geo.index, n = idx ? idx.count : geo.getAttribute('position').count, data: Record<string, number[]> = Object.fromEntries(names.map((k) => [k, []]));
    nm.getNormalMatrix(m.matrixWorld);
    const read = (i: number): Point => Object.fromEntries(names.map((k) => {
      const a = geo.getAttribute(k), q = Array.from({ length: a.itemSize }, (_, c) => a.getComponent(i, c));
      if (k === 'position') { v.fromArray(q).applyMatrix4(m.matrixWorld); return [k, [s * v.x, v.y, at + s * v.z]]; }
      if (k === 'normal') { v.fromArray(q).applyMatrix3(nm).normalize(); return [k, [s * v.x, v.y, s * v.z]]; }
      return [k, q];
    }));
    // Đa số tam giác nằm ngoài khung: xét ba góc trước, nằm trọn trong khung mới đọc đủ các cột (nhanh hơn ~20 lần)
    const pos = geo.getAttribute('position');
    const hit = (i: number) => { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); return !(v.x < z[0] || v.y < z[1] || v.z < z[2] || v.x > z[3] || v.y > z[4] || v.z > z[5]); };
    /** Cắt đa giác, giữ phía `side · (x − edge) ≥ 0`. */
    const clip = (poly: Point[], edge: number, side: number) => poly.flatMap((a, i) => {
      const b = poly[(i + 1) % poly.length], da = side * (a.position[0] - edge), db = side * (b.position[0] - edge), keep = da >= 0 ? [a] : [];
      if (da * db < 0) { const t = da / (da - db); keep.push(Object.fromEntries(names.map((k) => [k, a[k].map((q, c) => q + (b[k][c] - q) * t)]))); }
      return keep;
    });
    for (let t = 0; t < n; t += 3) {
      const at3 = [0, 1, 2].map((k) => (idx ? idx.getX(t + k) : t + k));
      if (!at3.every(hit)) continue;
      const tri = at3.map(read);
      const poly = turn ? clip(clip(tri, o.x0, 1), o.x1, -1) : tri;
      for (let k = 2; k < poly.length; k++) for (const p of [poly[0], poly[k - 1], poly[k]]) for (const name of names) data[name].push(...p[name]);
    }
    if (!data.position.length) return;
    const g = new THREE.BufferGeometry();
    for (const name of names) g.setAttribute(name, new THREE.Float32BufferAttribute(data[name], geo.getAttribute(name).itemSize));
    const mesh = new THREE.Mesh(g, m.material);
    mesh.name = 'chep_' + m.name; mesh.castShadow = m.castShadow; mesh.receiveShadow = m.receiveShadow;
    out.push(mesh);
  });
  return out;
}
