import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SurfaceGrid } from '../../../src/game/surfaceGrid';

/** Hình thử: sàn lớn hai tam giác, cầu thang, mặt nghiêng, vách đứng và nhiều mảnh nhỏ chồng nhau, vắt qua nhiều ô 2 m (cả toạ độ âm). */
function town(): THREE.Group {
  const root = new THREE.Group(), add = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); root.add(m); };
  add(new THREE.PlaneGeometry(14, 14), 0, 0, 0, 0, -Math.PI / 2);
  for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(2, 0.18, 0.3), -1, 0.09 + i * 0.18, i * 0.3 - 1);
  add(new THREE.PlaneGeometry(3, 3), 2.3, 0.7, 1.4, 0.4, -1.1);
  add(new THREE.PlaneGeometry(4, 3), -3, 1, 0);
  for (let i = 0; i < 60; i++) add(new THREE.IcosahedronGeometry(0.1 + (i % 5) * 0.07), Math.sin(i * 2.4) * 3.5, 0.1 + (i % 7) * 0.33, Math.cos(i * 1.7) * 3.5, i);
  return root;
}

describe('dò mặt đất thẳng xuống (SurfaceGrid.under)', () => {
  it('ra đúng độ cao như dò tia thường ở mọi điểm, kể cả đúng mép ô và toạ độ âm', () => {
    const g = new SurfaceGrid(town()); while (!g.build()) { /* dựng hết */ }
    const o = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), a = new THREE.Vector3(), b = new THREE.Vector3();
    let hit = 0, none = 0;
    for (let x = -4.5; x <= 4.5; x += 0.125) for (let z = -4.5; z <= 4.5; z += 0.171) for (const [y, max] of [[0.12, 0.42], [1.7, 0.6], [2.6, 3]] as const) {
      const t = g.along(o.set(x, y, z), down, max, a), u = g.under(o, max, b);
      if (t === null) { expect(u, `${x} ${y} ${z}`).toBeNull(); none++; continue; }
      expect(u, `${x} ${y} ${z}`).toBeCloseTo(t, 9); hit++;
      expect(b.y).toBeGreaterThanOrEqual(0);
    }
    expect(hit).toBeGreaterThan(1000); expect(none).toBeGreaterThan(1000);
  });

  it('đi qua nhiều vùng hơn số ô được nhớ rồi quay lại vẫn đúng', () => {
    const root = new THREE.Group(), floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60, 30, 30), new THREE.MeshBasicMaterial()); floor.rotation.x = -Math.PI / 2; root.add(floor);
    const g = new SurfaceGrid(root); while (!g.build()) { /* dựng hết */ }
    const o = new THREE.Vector3(), n = new THREE.Vector3();
    for (let r = 0; r < 2; r++) for (let x = -29; x < 30; x += 2) for (let z = -29; z < 30; z += 2) expect(g.under(o.set(x, 0.3, z), 0.6, n)).toBeCloseTo(0.3, 6);
  });
});
