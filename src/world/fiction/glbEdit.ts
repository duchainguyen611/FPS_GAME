import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HOUSE_ROWS, rowZone } from '../maps/houseRows';
import { tuckFate, type HouseTuck } from '../maps/houseTuck';
import { movePoint, type MapMove } from '../maps/mapMoves';

/** Khung hộp thế giới [minX, minY, minZ, maxX, maxY, maxZ]. */
export type Zone = readonly [number, number, number, number, number, number];
/** Bỏ mọi tam giác nằm trọn trong khung. `mats`: chỉ các vật liệu này. */
export interface Drop { zone: Zone; mats?: RegExp }

type Point = Record<string, number[]>;
/** Chỗ đặt bản chép: `mirror` quay 180° quanh trục đứng, (x, y, z) → (−x, y, mirror − z), cắt gọn trong khoảng x0…x1; `dz` dời thẳng theo z. */
export type Copy = { from: Zone; mat: RegExp; /** Bỏ tam giác thấp hơn mức này (vỉa hè). */ above?: number } & ({ mirror: number; x0: number; x1: number } | { dz: number; /** Dời thêm theo x. */ dx?: number });
/** Chép phần hình .glb nằm trọn trong khung `from` (vật liệu `mat`) sang chỗ khác. Trả về các lưới mới dùng chung vật liệu; hình gốc giữ nguyên. */
export function copyGlb(glb: THREE.Object3D, o: Copy): THREE.Mesh[] {
  const turn = 'mirror' in o, s = turn ? -1 : 1, at = turn ? o.mirror : o.dz, ax = turn ? 0 : o.dx ?? 0, out: THREE.Mesh[] = [], z = o.from, v = new THREE.Vector3(), nm = new THREE.Matrix3();
  glb.updateMatrixWorld(true);
  glb.traverse((obj) => {
    const m = obj as THREE.Mesh, mat = m.material as THREE.Material;
    if (!m.isMesh || Array.isArray(m.material) || m.name.startsWith('col_') || !o.mat.test(mat.name)) return;
    const geo = m.geometry, names = Object.keys(geo.attributes), idx = geo.index, n = idx ? idx.count : geo.getAttribute('position').count, data: Record<string, number[]> = Object.fromEntries(names.map((k) => [k, []]));
    nm.getNormalMatrix(m.matrixWorld);
    const read = (i: number): Point => Object.fromEntries(names.map((k) => {
      const a = geo.getAttribute(k), q = Array.from({ length: a.itemSize }, (_, c) => a.getComponent(i, c));
      if (k === 'position') { v.fromArray(q).applyMatrix4(m.matrixWorld); return [k, [ax + s * v.x, v.y, at + s * v.z]]; }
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
      if (o.above !== undefined && at3.every((i) => v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).y < o.above!)) continue;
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

/** Các dãy nhà kéo vào sân (maps/houseRows.ts): chép hình từng dãy rồi gộp theo khu và vật liệu để ít lệnh vẽ. Mỗi `yield` một phần việc. */
export function* houseRowSteps(glb: THREE.Object3D, mapId: string): Generator<void, THREE.Mesh[], void> {
  const groups = new Map<string, THREE.Mesh[]>();
  for (const r of HOUSE_ROWS[mapId] ?? []) {
    yield;
    for (const m of copyGlb(glb, { from: rowZone(r), mat: /./, dx: r.dx, dz: r.dz, above: r.noPave ? 0.15 : undefined })) {
      const key = [r.site, (m.material as THREE.Material).uuid, m.castShadow, m.receiveShadow, ...Object.keys(m.geometry.attributes).sort()].join();
      groups.set(key, [...groups.get(key) ?? [], m]);
    }
  }
  return [...groups.values()].map((list) => {
    const m = list[0];
    if (list.length > 1) { const one = mergeGeometries(list.map((q) => q.geometry))!; for (const q of list) q.geometry.dispose(); m.geometry = one; }
    m.name = 'nha_keo_' + m.name;
    return m;
  });
}

/** Dời tại chỗ phần hình .glb nằm trọn trong khung `from` của từng vật, duyệt hình một lượt (không thêm lệnh vẽ). Trả về số tam giác đã dời. */
export function moveGlb(glb: THREE.Object3D, moves: readonly MapMove[]): number {
  if (!moves.length) return 0;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), back = new THREE.Matrix4(), nback = new THREE.Matrix3();
  let moved = 0;
  glb.updateMatrixWorld(true);
  glb.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || m.name.startsWith('col_')) return;
    const geo = m.geometry, pos = geo.getAttribute('position'), nor = geo.getAttribute('normal'), idx = geo.index, n = idx ? idx.count : pos.count, hit = new Map<number, MapMove>();
    const inside = (i: number, { from: z }: MapMove) => { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); return v.x >= z[0] && v.y >= z[1] && v.z >= z[2] && v.x <= z[3] && v.y <= z[4] && v.z <= z[5]; };
    for (let t = 0; t < n; t += 3) {
      const tri = [0, 1, 2].map((k) => (idx ? idx.getX(t + k) : t + k));
      const o = moves.find((q) => tri.every((i) => inside(i, q)));
      if (o) { moved++; for (const i of tri) hit.set(i, o); }
    }
    if (!hit.size) return;
    nm.getNormalMatrix(m.matrixWorld); back.copy(m.matrixWorld).invert(); nback.copy(nm).invert();
    // Toạ độ trong file là số nguyên (đã lượng tử): làm tròn, không thì mảng số nguyên cắt cụt phần lẻ
    const whole = !pos.normalized && !(pos.array instanceof Float32Array), fit = (q: number) => (whole ? Math.round(q) : q);
    for (const [i, o] of hit) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      const [x, zz] = movePoint(o, v.x, v.z);
      v.set(x, v.y, zz).applyMatrix4(back);
      pos.setXYZ(i, fit(v.x), fit(v.y), fit(v.z));
      if (!nor || !o.turn) continue;
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      v.set(v.z, v.y, -v.x).applyMatrix3(nback).normalize();
      nor.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    if (nor) nor.needsUpdate = true;
    geo.computeBoundingBox(); geo.computeBoundingSphere();
  });
  return moved;
}

/**
 * Lùi mặt tiền các căn nhà góc (maps/houseTuck.ts): dời và bỏ tam giác ngay trong lưới cũ, rồi thêm hai mảng mới là tường hồi nhà bên
 * cạnh (kéo dài mảng tường đang lộ phía trên mái) và mặt đường. Trả về số tam giác đã dời.
 */
export function tuckGlb(glb: THREE.Object3D, tucks: readonly HouseTuck[]): number {
  let moved = 0;
  for (const t of tucks) {
    const dz = t.to - t.from, q = [0, 1, 2].map(() => new THREE.Vector3()), lo = new THREE.Vector3(), hi = new THREE.Vector3(), back = new THREE.Matrix4(), extra: THREE.Mesh[] = [];
    glb.updateMatrixWorld(true);
    glb.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material) || m.name.startsWith('col_')) return;
      const mat = m.material.name, geo = m.geometry, pos = geo.getAttribute('position'), idx = geo.index, n = idx ? idx.count : pos.count, go = new Set<number>(), fill: number[][] = [];
      let hit = false;
      for (let k = 0; k < n; k += 3) {
        const tri = [0, 1, 2].map((c) => (idx ? idx.getX(k + c) : k + c));
        // Đa số tam giác ở xa: một đỉnh đủ loại
        q[0].fromBufferAttribute(pos, tri[0]).applyMatrix4(m.matrixWorld);
        if (q[0].x < t.x0 - 4 || q[0].x > t.x1 + 4 || q[0].z < t.to - 4 || q[0].z > t.from + 4) continue;
        for (const c of [1, 2]) q[c].fromBufferAttribute(pos, tri[c]).applyMatrix4(m.matrixWorld);
        lo.copy(q[0]).min(q[1]).min(q[2]); hi.copy(q[0]).max(q[1]).max(q[2]);
        const side = mat === t.wall && lo.x > t.x1 - 0.01 && hi.x < t.x1 + 0.01 && lo.z > t.to - 0.01 && hi.z < t.from + 0.01 && Math.abs(lo.y - t.roof) < 0.01 && hi.y > t.roof + 0.1;
        if (side || (mat === t.pave && lo.x > t.x0 - 0.01 && hi.x < t.x1 + 0.01 && lo.z > t.from - 0.01 && hi.z < t.from - dz + 0.01 && hi.y < t.floor + 0.1)) fill.push(tri);
        const fate = tuckFate(t, lo.toArray(), hi.toArray(), mat);
        if (!fate) continue;
        hit = true;
        if (fate === 'move') { moved++; for (const i of tri) go.add(i); } else if (idx) { idx.setX(k + 1, tri[0]); idx.setX(k + 2, tri[0]); } else for (const c of [1, 2]) pos.setXYZ(tri[c], pos.getX(tri[0]), pos.getY(tri[0]), pos.getZ(tri[0]));
      }
      if (fill.length) extra.push(stretch(m, fill, (p) => { if (mat === t.pave) p.z += dz; else p.y = p.y < t.roof + 0.01 ? t.floor : t.roof; }));
      if (!hit) return;
      back.copy(m.matrixWorld).invert();
      const whole = !pos.normalized && !(pos.array instanceof Float32Array), fit = (v: number) => (whole ? Math.round(v) : v);
      for (const i of go) { const v = q[0].fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); v.z += dz; v.applyMatrix4(back); pos.setXYZ(i, fit(v.x), fit(v.y), fit(v.z)); }
      if (idx) idx.needsUpdate = true;
      pos.needsUpdate = true;
      geo.computeBoundingBox(); geo.computeBoundingSphere();
    });
    for (const m of extra) glb.add(m);
  }
  return moved;
}

/** Mảng phẳng mới từ các tam giác có sẵn: `place` đặt lại từng đỉnh trong cùng mặt phẳng, hoa văn nối tiếp mảng cũ. */
function stretch(m: THREE.Mesh, tris: number[][], place: (p: THREE.Vector3) => void): THREE.Mesh {
  const geo = m.geometry, names = Object.keys(geo.attributes), data: Record<string, number[]> = Object.fromEntries(names.map((k) => [k, []]));
  const nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), pos = geo.getAttribute('position'), w = new THREE.Vector3(), v = new THREE.Vector3();
  for (const tri of tris) {
    const [a, b, c] = tri.map((i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
    for (const [k, i] of tri.entries()) {
      const p = [a, b, c][k].clone(); place(p);
      if (!THREE.Triangle.getBarycoord(p, a, b, c, w)) continue;
      for (const name of names) {
        const at = geo.getAttribute(name);
        if (name === 'position') data[name].push(p.x, p.y, p.z);
        else if (name === 'normal') { v.fromBufferAttribute(at, i).applyMatrix3(nm).normalize(); data[name].push(v.x, v.y, v.z); }
        else for (let d = 0; d < at.itemSize; d++) data[name].push(name.startsWith('uv') ? tri.reduce((s, j, e) => s + at.getComponent(j, d) * w.getComponent(e), 0) : at.getComponent(i, d));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const name of names) g.setAttribute(name, new THREE.Float32BufferAttribute(data[name], geo.getAttribute(name).itemSize));
  const mesh = new THREE.Mesh(g, m.material);
  mesh.name = 'lui_' + m.name; mesh.castShadow = m.castShadow; mesh.receiveShadow = m.receiveShadow;
  return mesh;
}
