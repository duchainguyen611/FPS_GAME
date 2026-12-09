import * as THREE from 'three';

/**
 * Biển tên đường Huế (tấm xanh dán tường, vật liệu `hue-shop` của map_hue.glb) nằm ở mặt tiền nhà cũ; vỏ nhà mới
 * có cột vữa nổi ở góc / giữa gian nên có tấm bị cột che mất đầu chữ ("ƯỜNG LÊ LỢI", "ĐƯỜNG TRẦN HƯNG ĐẠ").
 * Dò bằng tia từ trước mặt biển vào tường: có vật nằm trước mặt biển thì trượt tấm biển dọc tường tới chỗ gần nhất
 * mà cả mặt biển thấy được và sau lưng vẫn là tường. Người dùng 2026-12-09.
 */
export const HUE_PLATES = {
  /** Vùng ảnh biển tên đường trên ảnh biển hiệu 2048 px (theo y, ảnh chưa lật: v = 1 − y / 2048). */
  bandY0: 1664, bandY1: 1728, atlas: 2048,
  /** Tia bắt đầu cách mặt biển (m); vật cách mặt biển hơn `eps` về phía trước coi là che. */
  probe: 0.6, eps: 0.004,
  /** Sau lưng biển phải có tường trong khoảng này (m), không thì tấm biển treo lơ lửng. */
  back: 0.15,
  /** Điểm dò: số cột theo bề ngang, các mức cao (tỉ lệ từ đáy lên), chừa mép (m). */
  cols: 9, rows: [0.15, 0.5, 0.85], inset: 0.02,
  /** Trượt thử từng bước (m) tới tối đa (m) mỗi phía. */
  step: 0.05, maxShift: 2,
};

interface Plate { mesh: THREE.Mesh; verts: number[]; c: THREE.Vector3; n: THREE.Vector3; t: THREE.Vector3; w: number; h: number }

/** Tam giác (toạ độ thế giới) của các mesh nhìn thấy, trừ biển hiệu `hue-shop` (biển tự nó không che chính nó). */
function occluderTris(root: THREE.Object3D, near: THREE.Box3[]): THREE.Triangle[][] {
  const out: THREE.Triangle[][] = near.map(() => []);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), box = new THREE.Box3();
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || o.name.startsWith('col_')) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const geo = m.geometry, pos = geo.getAttribute('position'), idx = geo.index;
    if (!pos) return;
    const groups = geo.groups.length ? geo.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
    for (const g of groups) {
      const mt = mats[g.materialIndex ?? 0] ?? mats[0];
      if (!mt || mt.name === 'hue-shop' || !mt.visible || mt.transparent) continue;
      const end = Math.min(g.start + g.count, idx ? idx.count : pos.count);
      for (let k = g.start; k + 2 < end; k += 3) {
        const i0 = idx ? idx.getX(k) : k, i1 = idx ? idx.getX(k + 1) : k + 1, i2 = idx ? idx.getX(k + 2) : k + 2;
        a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld);
        b.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld);
        c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
        box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
        near.forEach((nb, i) => { if (nb.intersectsBox(box)) out[i].push(new THREE.Triangle(a.clone(), b.clone(), c.clone())); });
      }
    }
  });
  return out;
}

/** Tìm các tấm biển tên đường: đỉnh có UV trong dải biển tên đường, gộp theo tam giác gần nhau cùng hướng. */
function findPlates(root: THREE.Object3D): Plate[] {
  const P = HUE_PLATES, plates: Plate[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (!mats.some((mt) => mt.name === 'hue-shop')) return;
    const geo = m.geometry, pos = geo.getAttribute('position'), uv = geo.getAttribute('uv'), idx = geo.index;
    if (!pos || !uv) return;
    m.updateWorldMatrix(true, false);
    const tri = idx ? idx.count : pos.count, mine: Plate[] = [];
    for (let k = 0; k + 2 < tri; k += 3) {
      const ids = [0, 1, 2].map((j) => (idx ? idx.getX(k + j) : k + j));
      const inBand = ids.every((i) => { const y = (1 - uv.getY(i)) * P.atlas; return y > P.bandY0 && y < P.bandY1; });
      if (!inBand) continue;
      a.fromBufferAttribute(pos, ids[0]).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, ids[1]).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, ids[2]).applyMatrix4(m.matrixWorld);
      const n = new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3());
      const ctr = a.clone().add(b).add(c).divideScalar(3);
      let p = mine.find((q) => q.n.dot(n) > 0.9 && q.c.distanceTo(ctr) < 1);
      if (!p) { p = { mesh: m, verts: [], c: ctr, n, t: new THREE.Vector3(), w: 0, h: 0 }; mine.push(p); }
      for (const i of ids) if (!p.verts.includes(i)) p.verts.push(i);
    }
    for (const p of mine) {
      const pts = p.verts.map((i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
      p.c = pts.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(pts.length);
      p.t = new THREE.Vector3(0, 1, 0).cross(p.n).normalize();
      p.w = Math.max(...pts.map((q) => q.clone().sub(p.c).dot(p.t))) * 2;
      p.h = (Math.max(...pts.map((q) => q.y)) - Math.min(...pts.map((q) => q.y)));
      plates.push(p);
    }
  });
  return plates;
}

/** Cả mặt biển (dời `dx` dọc tường) thấy được từ phía trước và có tường phía sau? */
function clearAt(p: Plate, dx: number, tris: THREE.Triangle[]): boolean {
  const P = HUE_PLATES, ray = new THREE.Ray(), hit = new THREE.Vector3(), dir = p.n.clone().negate();
  for (let i = 0; i < P.cols; i++) {
    const s = -p.w / 2 + P.inset + (p.w - 2 * P.inset) * (i / (P.cols - 1)) + dx;
    for (const r of P.rows) {
      const y = p.c.y - p.h / 2 + p.h * r;
      ray.origin.copy(p.c).addScaledVector(p.t, s).addScaledVector(p.n, P.probe).setY(y);
      ray.direction.copy(dir);
      let nearest = Infinity;
      for (const t of tris) {
        if (ray.intersectTriangle(t.a, t.b, t.c, false, hit)) nearest = Math.min(nearest, hit.distanceTo(ray.origin));
      }
      if (nearest < P.probe - P.eps) return false;            // có vật che trước mặt biển
      if (nearest > P.probe + P.back) return false;           // sau lưng không có tường
    }
  }
  return true;
}

/**
 * Trượt các biển tên đường bị che dọc theo tường tới chỗ thấy hết. Trả về số tấm đã dời / số tấm đành để nguyên
 * (không chỗ nào thoáng trong `maxShift`).
 */
export function fixHuePlates(root: THREE.Object3D): { moved: number; stuck: number } {
  root.updateMatrixWorld(true);
  const P = HUE_PLATES, plates = findPlates(root);
  if (!plates.length) return { moved: 0, stuck: 0 };
  const pad = P.maxShift + 1;
  const near = plates.map((p) => new THREE.Box3().setFromCenterAndSize(p.c, new THREE.Vector3(pad * 2, p.h + 1, pad * 2)));
  const tris = occluderTris(root, near);
  let moved = 0, stuck = 0;
  const v = new THREE.Vector3();
  plates.forEach((p, i) => {
    if (clearAt(p, 0, tris[i])) return;
    let best: number | null = null;
    for (let d = P.step; d <= P.maxShift + 1e-6 && best === null; d += P.step) {
      for (const dx of [d, -d]) if (best === null && clearAt(p, dx, tris[i])) best = dx;
    }
    if (best === null) { stuck++; return; }
    const pos = p.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const inv = new THREE.Matrix4().copy(p.mesh.matrixWorld).invert();
    for (const k of p.verts) {
      v.fromBufferAttribute(pos, k).applyMatrix4(p.mesh.matrixWorld).addScaledVector(p.t, best).applyMatrix4(inv);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    p.mesh.geometry.computeBoundingSphere();
    moved++;
  });
  return { moved, stuck };
}
