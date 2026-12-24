import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { LAKE, WaterReflection, reflFade } from '../src/world/lakeWater';

describe('phản chiếu mặt nước', () => {
  it('fades real reflection in over LAKE.reflect.fade metres instead of switching it on at maxDist', () => {
    // Người dùng báo nhìn xa nước xanh, lại gần đổi màu (2026-12-13): phản chiếu thật bật / tắt đột ngột ở maxDist
    const { maxDist, fade } = LAKE.reflect;
    expect(reflFade(0)).toBe(1);
    expect(reflFade(maxDist - fade)).toBe(1);
    expect(reflFade(maxDist - fade / 2)).toBeCloseTo(0.5);
    expect(reflFade(maxDist)).toBe(0);
    expect(reflFade(maxDist + 10)).toBe(0);
  });

  it('caps the reflection brightness near the fake-sky level so the water does not wash out up close', () => {
    expect(LAKE.reflect.cap).toBeGreaterThan(0.5);
    expect(LAKE.reflect.cap).toBeLessThanOrEqual(1);
  });

  it('mirrors at the largest water level when one mesh holds two heights (Da Nang canal + courtyard basin)', () => {
    const quad = (w: number, y: number, x: number) => [[-w, -w], [w, -w], [w, w], [-w, -w], [w, w], [-w, w]].flatMap(([a, b]) => [x + a, y, b]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...quad(20, 1.8, 0), ...quad(2, 4.8, 40)], 3));
    const material = new THREE.ShaderMaterial({ name: 'lake_water', uniforms: { uReflOn: { value: 0 }, uPlane: { value: 0 } } });
    const reflection = new WaterReflection();
    reflection.attach(new THREE.Scene().add(new THREE.Mesh(geo, material)));
    expect(material.uniforms.uPlane.value).toBeCloseTo(1.8);
  });

  it('reuses fast frames but redraws immediately after resizing or attaching a map', () => {
    const material = new THREE.ShaderMaterial({
      name: 'lake_water',
      uniforms: { uReflOn: { value: 0 }, uTexMat: { value: new THREE.Matrix4() }, uRefl: { value: null } },
    });
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), material);
    lake.rotation.x = -Math.PI / 2;
    const scene = new THREE.Scene();
    scene.add(lake);
    const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 100);
    camera.position.set(0, 2, 4);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    let width = 640;
    const draw = vi.fn();
    const renderer = {
      getDrawingBufferSize: (out: THREE.Vector2) => out.set(width, 360),
      getRenderTarget: () => null, setRenderTarget: vi.fn(), clear: vi.fn(), render: draw,
      shadowMap: { autoUpdate: false, needsUpdate: false },
    } as unknown as THREE.WebGLRenderer;
    const reflection = new WaterReflection();
    reflection.enabled = true;
    reflection.attach(scene);
    const clock = vi.spyOn(performance, 'now');
    try {
      for (const now of [0, 4, 8, 12, 16, 20, 24, 28, 32]) {
        clock.mockReturnValue(now);
        expect(reflection.render(renderer, scene, camera)).toBe(true);
      }
      expect(draw).toHaveBeenCalledTimes(1);
      clock.mockReturnValue(36);
      reflection.render(renderer, scene, camera);
      expect(draw).toHaveBeenCalledTimes(2);

      width = 800;
      clock.mockReturnValue(40);
      reflection.render(renderer, scene, camera);
      expect(draw).toHaveBeenCalledTimes(3);
      reflection.attach(scene);
      clock.mockReturnValue(44);
      reflection.render(renderer, scene, camera);
      expect(draw).toHaveBeenCalledTimes(4);
    } finally {
      clock.mockRestore();
    }
  });
});
