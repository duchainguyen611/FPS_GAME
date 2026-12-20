import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { surfaceLayerOf } from '../src/game/graphics';

const std = (name: string, opts: THREE.MeshStandardMaterialParameters = {}) => Object.assign(new THREE.MeshStandardMaterial(opts), { name });

describe('lớp chi tiết bề mặt theo vật liệu', () => {
  it('vật liệu có ảnh riêng (Đà Nẵng, atlas) vẫn nhận vết bẩn / vệt nước, không nhận ảnh bề mặt', () => {
    expect(surfaceLayerOf(std('plaster_yellow', { map: new THREE.Texture() }))).toBe(-3);
    expect(surfaceLayerOf(std('concrete_wall', { map: new THREE.Texture() }))).toBe(-3);
  });

  it('kính, đèn, vải, biển hiệu, decal, nước, trong suốt không nhận gì', () => {
    for (const n of ['glass', 'glass_case', 'shop_light', 'lantern_red', 'canopy_red', 'signs', 'decals', 'water', 'cloth'])
      expect(surfaceLayerOf(std(n, { map: new THREE.Texture() })), n).toBe(-1);
    expect(surfaceLayerOf(std('poly', { transparent: true }))).toBe(-1);
  });

  it('khối màu theo đỉnh của map tự chọn lớp, kim loại dùng lớp kim loại', () => {
    expect(surfaceLayerOf(std('poly'))).toBe(-2);
    expect(surfaceLayerOf(std('metal'))).toBe(5);
  });
});
