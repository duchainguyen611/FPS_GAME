import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SunShadows } from '../src/game/graphics';
import { addFlagWaveToOverride, buildMeshFlags, setFlagWaveTime } from '../src/world/meshFlags';

/**
 * Đổi mức đồ họa Cực cao → Cao → Cực cao: bóng nhiều tầng 4 → 3 → 4 tầng. Khoá shader phải trở về như cũ để dùng lại shader
 * đã biên dịch (đổi khoá là đứng hình 4–7 giây). three khi đó không chạy onBeforeCompile, nên tham số bóng phải là một bộ dùng
 * chung, có mặt ở mọi bản, và luôn mang số của bộ bóng đang chạy (thiếu là ánh sáng cả cảnh hỏng).
 */
describe('đổi mức đồ họa: bóng nhiều tầng', () => {
  it('dùng lại shader cũ khi quay về mức cũ, tham số bóng luôn là của bộ đang chạy', () => {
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
    const build = () => { const s = { uniforms: {} as Record<string, { value: any }>, vertexShader: '', fragmentShader: '' }; mat.onBeforeCompile(s as any, {} as any); return s.uniforms; };
    const u = build();
    expect(u.CSM_cascades.value).toHaveLength(4);
    sh.configure({ cascades: 3, size: 2048, maxFar: 110 });
    mat.customProgramCacheKey = () => 'surfaceDetails';
    const high = key();
    expect(u.CSM_cascades.value).toHaveLength(3);
    expect(u.shadowFar.value).toBe(110);
    sh.configure({ cascades: 4, size: 2048, maxFar: 150 });
    mat.customProgramCacheKey = () => 'surfaceDetails';
    const ultra2 = key();

    expect(high).not.toBe(ultra1);
    expect(ultra2).toBe(ultra1);
    expect(u.shadowFar.value).toBe(150);
    sh.configure(null);
    expect(mat.defines?.USE_CSM).toBeUndefined();
    expect(build().CSM_cascades).toBe(u.CSM_cascades);   // bản không bóng cũng mang đủ tham số
  });

  it('biên dịch thử mức khác rồi trả lại đúng bộ bóng đang dùng', () => {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 500), sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.position.set(50, 80, 30);
    const mat = new THREE.MeshStandardMaterial(), high = { cascades: 3, size: 2048, maxFar: 110 };
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), mat), sun);
    const sh = new SunShadows(scene, camera, sun), lights = () => scene.children.filter((o) => (o as THREE.Light).isLight);
    sh.configure(high);
    const before = lights();
    let during = 0;
    sh.trial({ cascades: 4, size: 2048, maxFar: 150 }, () => { during = mat.defines!.CSM_CASCADES as number; expect(lights()).toHaveLength(5); });
    expect(during).toBe(4);
    expect(mat.defines!.CSM_CASCADES).toBe(3);
    expect(lights()).toEqual(before);
    sh.trial(null, () => { expect(mat.defines!.USE_CSM).toBeUndefined(); expect(sun.visible).toBe(true); });
    expect(sun.visible).toBe(false);
    expect(sh.is(high)).toBe(true);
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
