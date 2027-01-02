import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CAMERA_VIEW, fitView, nearFor } from '../src/game/cameraView';
import { OUTSIDE_LIGHT } from '../src/world/outside/common';

describe('tầm máy quay chính', () => {
  it('mặt cắt gần không thò ra khỏi quả cầu quanh mắt ở mọi góc nhìn và màn hình thường gặp: áp sát tường, trần không nhìn xuyên', () => {
    for (const fov of [15, 40, 65, 75, 100]) for (const aspect of [4 / 3, 16 / 9, 21 / 9]) {
      // Arrange, Act
      const near = nearFor(fov, aspect), t = Math.tan((fov * Math.PI) / 360), corner = near * Math.hypot(1, t, t * aspect);
      // Assert: màn hình siêu rộng ở góc nhìn lớn nhất thì giữ đúng 5 cm như trước nay, không nhỏ hơn
      if (near > CAMERA_VIEW.minNear) expect(corner, `fov ${fov}, khung ${aspect.toFixed(2)}`).toBeLessThanOrEqual(CAMERA_VIEW.clear + 1e-9);
      else expect(fov * aspect).toBeGreaterThan(75 * (16 / 9) * 1.3);
    }
  });

  it('fitView đặt tầm gần xa hơn mức cũ 5 cm ở góc nhìn mặc định và tầm xa phủ hết cảnh ngoài map', () => {
    const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.05, 400);
    fitView(camera);
    expect(camera.near).toBeGreaterThan(0.08);
    expect(camera.far).toBe(OUTSIDE_LIGHT.end);
  });
});
