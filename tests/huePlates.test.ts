import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HUE_PLATES, fixHuePlates } from '../src/world/hue/plates';

/** Tấm biển tên đường 1,1 × 0,28 m quay ra +z, UV nằm trong dải biển tên đường của ảnh biển hiệu. */
function plate(x: number, y: number, z: number) {
  const geo = new THREE.PlaneGeometry(1.1, 0.28);
  const uv = geo.getAttribute('uv');
  const v = 1 - (HUE_PLATES.bandY0 + HUE_PLATES.bandY1) / 2 / HUE_PLATES.atlas;
  for (let i = 0; i < uv.count; i++) uv.setY(i, v);
  const mat = new THREE.MeshLambertMaterial(); mat.name = 'hue-shop';
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const mat = new THREE.MeshLambertMaterial(); mat.name = 'wall';
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
const minX = (m: THREE.Mesh) => { m.updateMatrixWorld(true); return new THREE.Box3().setFromObject(m).min.x; };

describe('fixHuePlates', () => {
  it('slides a street plate out from behind a wall column so the whole plate shows', () => {
    // Arrange: tường mặt trước z = 0, biển cách tường 2 cm, cột vữa nổi 0,1 m che nửa trái tấm biển
    const root = new THREE.Group();
    const sign = plate(0, 3.7, 0.02);
    root.add(box(10, 8, 0.4, 0, 4, -0.2), box(0.44, 8, 0.3, -0.5, 4, -0.05), sign);
    // Act
    const res = fixHuePlates(root);
    // Assert: dời một tấm, mép trái ra khỏi cột (cột tới x = −0,28)
    expect(res).toEqual({ moved: 1, stuck: 0 });
    expect(minX(sign)).toBeGreaterThan(-0.3);
  });

  it('leaves a plate on a flat wall where it is', () => {
    const root = new THREE.Group();
    const sign = plate(0, 3.7, 0.02);
    root.add(box(10, 8, 0.4, 0, 4, -0.2), sign);
    const res = fixHuePlates(root);
    expect(res).toEqual({ moved: 0, stuck: 0 });
    expect(minX(sign)).toBeCloseTo(-0.55, 5);
  });

  it('does not slide a plate past the end of its wall', () => {
    // Tường chỉ dài tới x = 0,9; cột che nửa trái → trượt phải sẽ ra khỏi tường, nên phải trượt trái qua cột
    const root = new THREE.Group();
    const sign = plate(0, 3.7, 0.02);
    root.add(box(6, 8, 0.4, -2.1, 4, -0.2), box(0.44, 8, 0.3, -0.3, 4, -0.05), sign);
    const res = fixHuePlates(root);
    expect(res.moved).toBe(1);
    const b = new THREE.Box3().setFromObject(sign);
    expect(b.max.x).toBeLessThan(-0.45);   // nằm bên trái cột (cột từ −0,52, chừa mép dò 2 cm)
  });
});
