import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SunShadows } from '../src/game/graphics';
import { addFlagWaveToOverride, buildMeshFlags, setFlagWaveTime } from '../src/world/meshFlags';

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

  it('keeps cloth, shadow and AO shaders in phase across graphics quality changes', () => {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
    const sun = new THREE.DirectionalLight();
    const flag = buildMeshFlags([{ top: [0, 3, 0], axis: [0, -1, 0], fly: [1, 0, 0], h: 1, w: 1.5 }]);
    scene.add(sun, flag);
    const cloth = flag.material as THREE.Material;
    const depth = flag.customDepthMaterial!;
    const normal = new THREE.MeshNormalMaterial();
    addFlagWaveToOverride(normal);
    const shadows = new SunShadows(scene, camera, sun);
    const compile = (material: THREE.Material) => {
      const shader = {
        uniforms: {},
        vertexShader: '#include <beginnormal_vertex>\n#include <begin_vertex>',
        fragmentShader: '#include <map_fragment>\n#include <emissivemap_fragment>',
      } as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      expect(shader.vertexShader).toContain('transformed += fN');
      return shader.uniforms.uFlagTime;
    };
    const ultra = { cascades: 4, size: 2048, maxFar: 150 };
    const high = { cascades: 3, size: 2048, maxFar: 110 };
    const sequence = [ultra, high, null, ultra, null];
    sequence.forEach((quality, frame) => {
      shadows.configure(quality);
      setFlagWaveTime(frame + 1);
      const phase = compile(cloth);
      expect(phase.value).toBe(frame + 1);
      expect(compile(depth)).toBe(phase);
      expect(compile(normal)).toBe(phase);
    });
  });
});
