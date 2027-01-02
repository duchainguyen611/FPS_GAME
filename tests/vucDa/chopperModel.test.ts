import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CHOPPER, ChopperModel } from '../../src/game/vucDa/chopperModel';

const DROP = 9.6, base = { t: 0, dt: 0.016, drop: DROP, crew: false, calm: false };
/** Hai đầu của khúc thang thứ `i` trong thế giới. */
const ends = (c: ChopperModel, i: number) => {
  c.root.updateMatrixWorld(true); const m = new THREE.Matrix4(); c.ladder.getMatrixAt(i, m); m.premultiply(c.ladder.matrixWorld);
  return { top: new THREE.Vector3(0, 0, 0).applyMatrix4(m), low: new THREE.Vector3(0, -0.36, 0).applyMatrix4(m) };
};

describe('Trực thăng cứu hộ · mô hình', () => {
  it('thả hết thì đầu dưới thang ở đúng chiều dài đã xin, chỉ đung đưa trong 15 cm', () => {
    const c = new ChopperModel();
    for (let t = 0; t < 20; t += 0.37) {
      c.update({ ...base, t, ladder: 1, crew: true }); const e = ends(c, c.ladder.count - 1).low;
      expect(e.y).toBeCloseTo(-DROP, 3); expect(Math.hypot(e.x - 1.5, e.z - CHOPPER.door.z)).toBeLessThan(0.15);
    }
    expect(c.ladder.visible && c.crew.visible).toBe(true);
  });
  it('chưa thả thì không thấy thang; đang thả thì các khúc nối liền, không khúc nào quá chỗ đang rơi', () => {
    const c = new ChopperModel(); c.update({ ...base, ladder: 0 }); expect(c.ladder.visible).toBe(false); expect(c.crew.visible).toBe(false);
    for (const k of [0.05, 0.3, 0.62, 0.97]) {
      c.update({ ...base, t: 1.7, ladder: k }); expect(c.ladder.visible).toBe(true); let prev = ends(c, 0).low; expect(ends(c, 0).top.y).toBeCloseTo(0, 5);
      for (let i = 1; i < c.ladder.count; i++) { const e = ends(c, i); expect(e.top.distanceTo(prev)).toBeLessThan(1e-4); expect(e.low.y).toBeGreaterThan(-DROP * k - 1.1); prev = e.low; }
    }
  });
  it('đổi bên thì thang sang cửa bên kia, không lật hình', () => {
    const c = new ChopperModel(); c.update({ ...base, ladder: 1 }); expect(ends(c, 0).top.x).toBeCloseTo(1.5, 5);
    c.setSide(-1); const e = ends(c, 0).top; expect(e.x).toBeCloseTo(-1.5, 5); expect(e.z).toBeCloseTo(CHOPPER.door.z, 5); expect(c.ladder.matrixWorld.determinant()).toBeGreaterThan(0);
    c.setSide(1); expect(ends(c, 0).top.x).toBeCloseTo(1.5, 5);
  });
  it('đủ nhẹ, đúng cỡ đã khai và không để lại vết đạn', () => {
    const c = new ChopperModel(); let tris = 0, calls = 0;
    c.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; calls++; expect(m.userData.noBulletHoles).toBe(true); if (m !== c.ladder) tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; });
    expect(tris).toBeLessThan(5500); expect(calls).toBeLessThanOrEqual(8); expect(c.root.userData.shared).toBe(true);
    c.crew.removeFromParent(); c.ladder.removeFromParent(); c.root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(c.root, true);
    expect(b.min.z).toBeGreaterThan(-CHOPPER.rotor - 0.1); expect(b.max.z).toBeLessThan(CHOPPER.tail + 0.1); expect(b.min.y).toBeCloseTo(-CHOPPER.skid, 1); expect(b.max.x).toBeLessThan(CHOPPER.rotor + 0.1);
  });
});
