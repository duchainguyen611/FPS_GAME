import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SunShadows } from '../src/game/graphics';

/**
 * Đổi mức đồ họa Cực cao → Cao → Cực cao: bóng nhiều tầng 4 → 3 → 4 tầng. Khoá chương trình shader của vật liệu
 * phải khác lần trước (three dùng lại chương trình cùng khoá mà không chạy onBeforeCompile → bóng mới không nhận được
 * tham số của vật liệu, ánh sáng cả cảnh hỏng).
 */
describe('đổi mức đồ họa: bóng nhiều tầng', () => {
  it('forces lit materials to rebuild their shaders every time the cascaded shadows are rebuilt', () => {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 500);
    const sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.position.set(50, 80, 30);
    const mat = new THREE.MeshStandardMaterial({ color: 0x888888 });
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), mat), sun);
    const sh = new SunShadows(scene, camera, sun);
    const key = () => `${JSON.stringify(mat.defines ?? {})}|${mat.customProgramCacheKey()}`;

    sh.configure({ cascades: 4, size: 2048, maxFar: 150 });
    // ảnh bề mặt (applySurfaceTextures) chạy sau và ghi đè khoá riêng của vật liệu
    mat.customProgramCacheKey = () => 'surfaceDetails';
    const ultra1 = key();
    sh.configure({ cascades: 3, size: 2048, maxFar: 110 });
    mat.customProgramCacheKey = () => 'surfaceDetails';
    const high = key();
    sh.configure({ cascades: 4, size: 2048, maxFar: 150 });
    mat.customProgramCacheKey = () => 'surfaceDetails';
    const ultra2 = key();

    expect(high).not.toBe(ultra1);
    expect(ultra2).not.toBe(ultra1);
    sh.configure(null);
    expect(mat.defines?.USE_CSM).toBeUndefined();
  });
});
