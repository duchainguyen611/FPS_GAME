import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SurfaceGrid } from '../src/game/surfaceGrid';

describe('vết chém trên hình bản đồ', () => {
  it('cắt vết chém theo mép mặt gỗ nghiêng', () => {
    const wood = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.3));
    wood.rotation.set(0.1, 0.4, 0.2);
    wood.position.set(2, 1.5, 0);
    const grid = new SurfaceGrid(new THREE.Group().add(wood));
    grid.build();
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(wood.quaternion);
    const decal = grid.slashDecal(wood.position, normal, wood.rotation, new THREE.Vector3(0.42, 0.1, 0.09));
    expect(decal).not.toBeNull();
    const positions = decal!.getAttribute('position');
    expect(positions.count).toBeGreaterThan(0);
    for (let i = 0; i < positions.count; i++) {
      const local = wood.worldToLocal(new THREE.Vector3().fromBufferAttribute(positions, i));
      expect(Math.abs(local.z)).toBeLessThan(0.00001);
      expect(Math.abs(local.x)).toBeLessThanOrEqual(0.06001);
    }
  });

  it('không tạo điểm chạm hay vết chém trong khoảng trống giữa hai tán cây', () => {
    const root = new THREE.Group();
    for (const y of [1, 2]) {
      const leaves = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5));
      leaves.position.y = y;
      root.add(leaves);
    }
    const grid = new SurfaceGrid(root);
    grid.build();
    const normal = new THREE.Vector3();
    const direction = new THREE.Vector3(0, 0, -1);
    expect(grid.along(new THREE.Vector3(0, 1.5, 1), direction, 1.2, normal)).toBeNull();
    expect(grid.along(new THREE.Vector3(0, 2, 1), direction, 1.2, normal)).toBeCloseTo(0.75);
    expect(grid.slashDecal(new THREE.Vector3(0, 1.5, 0.25), normal, new THREE.Euler(), new THREE.Vector3(0.42, 0.1, 0.09))).toBeNull();
  });
});
