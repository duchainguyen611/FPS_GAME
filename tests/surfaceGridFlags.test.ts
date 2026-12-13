import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SurfaceGrid } from '../src/game/surfaceGrid';
import { buildMeshFlags } from '../src/world/meshFlags';
import { buildWallFlags } from '../src/world/wallFlags';

describe('lỗ đạn không dính lên cờ', () => {
  it('leaves the flag cloth and wall flag poles out of the bullet-hole surfaces', () => {
    // một lá cờ cột đứng ở gốc, bay theo +x (mặt cờ vuông góc z), và một cờ cắm tường
    const root = new THREE.Group();
    root.add(buildMeshFlags([{ top: [0, 3, 0], axis: [0, -1, 0], fly: [1, 0, 0], h: 1, w: 1.5, pole: 3 }]));
    root.add(buildWallFlags([{ x: 10, y: 4, z: 0, yaw: 90 }]));
    const grid = new SurfaceGrid(root);
    while (!grid.build()) { /* dựng hết */ }
    grid.ready = true;
    const n = new THREE.Vector3();
    // dò quanh giữa lá cờ (theo cả hai phía mặt cờ): không có mặt nào để dán lỗ đạn
    for (const dir of [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0)]) {
      expect(grid.along(new THREE.Vector3(0.5, 2.6, 0).addScaledVector(dir, -2), dir, 4, n)).toBeNull();
      expect(grid.along(new THREE.Vector3(10.6, 4.8, 0).addScaledVector(dir, -2), dir, 4, n)).toBeNull();
    }
  });
});
