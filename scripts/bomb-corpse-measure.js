// Đo xác trong trận thật: đỉnh lưới đã theo xương so với mặt hình thật của map (tia thẳng đứng), không dùng số của bộ giải.
import * as THREE from 'three';
import { groundY } from '/src/game/bodyGround.ts';
import { blockedAt, lineOfSight } from '/src/world/collision.ts';
const _v = new THREE.Vector3();
export function measure(g, c) {
  const root = g.models.get(c.id).root, w = { boxes: g.boxes, surfaces: g.effects.surfaces };
  let deep = 0, at = '', wall = 0, near = Infinity, where = null, side = 0; root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.visible || o.material?.side === THREE.BackSide || (o.parent?.isLOD && o !== o.parent.levels[0].object)) return;
    for (let p = o; p && p !== root.parent; p = p.parent) if (!p.visible) return;
    if (o.isSkinnedMesh) o.skeleton.update();
    const P = o.geometry.getAttribute('position'), J = o.geometry.getAttribute('skinIndex'), W = o.geometry.getAttribute('skinWeight');
    for (let k = 0; k < P.count; k += 2) {
      let name = o.name;
      if (J) { let bw = -1, bj = 0; for (let q = 0; q < 4; q++) if (W.getComponent(k, q) > bw) { bw = W.getComponent(k, q); bj = J.getComponent(k, q); } name = o.skeleton.bones[bj].name; if (/^Hand_/.test(name) && o !== g.models.get(c.id).creatureSkin) continue; }
      o.getVertexPosition(k, _v).applyMatrix4(o.matrixWorld);
      const y = groundY(w, _v.x, _v.y, _v.z, 0.3, 0.6); if (y === null) continue;
      // Mặt trên cao hơn chỗ đứng quá một bậc với: đó là thành bệ, thùng ở cạnh. Đo độ thò ngang chứ không đo tới mặt trên
      const by = groundY(w, _v.x, _v.y - 0.3, _v.z, 0.3, 0.6);
      if (y - _v.y > 0.02 && (by === null || y - by > 0.3 || blockedAt(g.boxes, _v.x, _v.y - 0.02, _v.z, 0, 0.04))) {
        let s = 0; for (; s < 0.4; s += 0.01) if (Array.from({ length: 12 }, (_, a) => a * Math.PI / 6).some((a) => !blockedAt(g.boxes, _v.x + Math.cos(a) * s, _v.y - 0.02, _v.z + Math.sin(a) * s, 0, 0.04))) break;
        if (s < y - _v.y) { side = Math.max(side, s); continue; }
      }
      near = Math.min(near, _v.y - y);
      if (y - _v.y > deep) { deep = y - _v.y; at = name; where = [_v.x, _v.y, _v.z, y].map((v) => +v.toFixed(2)); }
      if (blockedAt(g.boxes, _v.x, y + 0.5, _v.z, 0, 0.3)) wall++;
    }
  });
  return { lun: +(deep * 100).toFixed(1), o: at, trongTuong: wall, thoThanhBe: +(side * 100).toFixed(1), sat: +(near * 100).toFixed(1), diem: deep > 0.02 ? where : undefined };
}

/** Chỗ máy quay cách `d` m, cao `up` m nhìn rõ điểm (x, y, z) nhất. */
export function see(g, x, y, z, d, up) {
  let best = null;
  for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, c = { x: x + Math.sin(a) * d, y: y + up, z: z + Math.cos(a) * d }; if (blockedAt(g.boxes, c.x, c.y - 0.2, c.z, 0.2, 0.4)) continue;
    const open = [[0, 0.3, 0], [0.8, 0.3, 0], [-0.8, 0.3, 0], [0, 0.3, 0.8], [0, 0.3, -0.8]].filter(([i, j, l]) => lineOfSight(g.boxes, c, { x: x + i, y: y + j, z: z + l })).length;
    if (!best || open > best.open) best = { ...c, open }; if (open === 5) break;
  }
  return best;
}
/** Chỗ dốc / cầu thang (`slope`) hoặc phẳng, trống quanh mỗi phía chừng 1 m, gần (cx, cz) nhất. */
export function spot(g, cx, cz, slope) {
  const w = { boxes: g.boxes, surfaces: g.effects.surfaces }, at = (x, y, z, u = 0.35) => groundY(w, x, y, z, u, u); let best = null;
  for (let x = cx - 45; x < cx + 45; x += 0.6) for (let z = cz - 45; z < cz + 45; z += 0.6) for (const y of [0, 1.2, 2.4, 3.6, 4.8, 6]) {
    const far = Math.hypot(x - cx, z - cz); if (best && far >= best.far) continue;
    const c = groundY(w, x, y, z, 0.6, 0.6); if (c === null || Math.abs(c - g.player.pos.y) > 3) continue;   // không lấy mái nhà
    const ok = [[1, 0], [0, 1]].some(([dx, dz]) => {
      const h = [-0.9, -0.45, 0.45, 0.9].map((s) => at(x + dx * s, c + (slope ? 0.4 * s : 0), z + dz * s) ?? at(x + dx * s, c - (slope ? 0.4 * s : 0), z + dz * s)); if (h.some((v) => v === null)) return false;
      const up = h[3] - h[0]; if (slope ? Math.abs(up) < 0.6 || Math.abs(up) > 1.5 || (h[1] - h[0]) * up < 0 || (h[3] - h[2]) * up < 0 : h.some((v) => Math.abs(v - c) > 0.03)) return false;
      return !(slope ? [-0.5, 0, 0.5] : [-1, -0.5, 0, 0.5, 1]).some((s) => blockedAt(g.boxes, x + dz * s, c + 0.7, z + dx * s, 0.25, 1.1) || blockedAt(g.boxes, x + dx * s, c + 0.9, z + dz * s, 0.25, 1));
    });
    // Cả ô quanh đó phải trống (không ống khói, lan can, thùng): phẳng 2,4 × 2,4 m, thang 1,4 × 1,4 m
    const R = slope ? [-0.5, 0, 0.5] : [-1.2, -0.6, 0, 0.6, 1.2];
    if (!ok || R.some((i) => R.some((j) => { const h = at(x + i, c, z + j, 1.1); return h === null || Math.abs(h - c) > (slope ? 1.1 : 0.05) || blockedAt(g.boxes, x + i, h + 0.45, z + j, 0.15, 1); }))) continue; const cam = see(g, x, c, z, 3.6, 2.6); if (!cam || cam.open < (slope ? 4 : 5)) continue;
    best = { x, y: c, z, far, cam };
  }
  return best;
}
/** Xác `a` cắm vào xác `b` sâu nhất bao nhiêu cm (đỉnh thật của a so với hộp theo xương của b: mức trên, vì hộp rộng hơn thân). */
export function overlap(g, a, b) {
  const slabs = g.models.get(b.id).place.slabs, root = g.models.get(a.id).root; let deep = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.visible || o.material?.side === THREE.BackSide) return; o.skeleton.update();
    const P = o.geometry.getAttribute('position');
    for (let k = 0; k < P.count; k += 3) { const v = o.getVertexPosition(k, _v).applyMatrix4(o.matrixWorld).clone(); for (const s of slabs) { _v.copy(v).applyMatrix4(s.inv); if (s.box.containsPoint(_v)) deep = Math.max(deep, Math.min(_v.x - s.box.min.x, s.box.max.x - _v.x, _v.y - s.box.min.y, s.box.max.y - _v.y, _v.z - s.box.min.z, s.box.max.z - _v.z)); } }
  });
  return +(deep * 100).toFixed(1);
}
/** Độ cao mặt đất ở (x, z) quanh mức y. */
export const ground = (g, x, y, z) => groundY({ boxes: g.boxes, surfaces: g.effects.surfaces }, x, y, z, 0.9, 1.2) ?? y;
/** Thân (hông, ngực) cao hơn mặt đất bao nhiêu cm: người nằm thường 12–25; cao hẳn là đang gác lên ai hoặc bị kê lơ lửng. */
export const height = (g, c) => { const r = g.models.get(c.id).root; r.updateMatrixWorld(true); return Math.max(...['Hips', 'Chest'].map((n) => { const p = _v.setFromMatrixPosition(r.getObjectByName(n).matrixWorld); return Math.round((p.y - ground(g, p.x, p.y, p.z)) * 100); })); };
