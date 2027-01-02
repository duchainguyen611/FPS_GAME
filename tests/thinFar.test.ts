import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THIN_FAR, installThinFar, markThin, thinOffsets } from '../src/world/thinFar';

const box = (x: number, y: number, z: number, at: [number, number, number] = [0, 0, 0], turn = 0) => new THREE.BoxGeometry(x, y, z).rotateZ(turn).translate(...at);
const read = (g: THREE.BufferGeometry) => thinOffsets(g.attributes.position.array, g.index!.array);
/** Đỉnh `i` nới đủ `grow` mét mỗi bên thì tới đâu (như shader). */
const moved = (g: THREE.BufferGeometry, data: Int8Array, i: number, grow: number) => {
  const k = Math.SQRT2 * grow / 127, p = g.attributes.position;
  return new THREE.Vector3(p.getX(i) + data[i * 4] * k, p.getY(i) + data[i * 4 + 1] * k, p.getZ(i) + data[i * 4 + 2] * k);
};

describe('thanh mảnh ở xa được nới', () => {
  it('thanh vuông nới đều hai bề, giữ nguyên bề dài', () => {
    const g = box(0.02, 1, 0.02, [3, 1, -2]), r = read(g)!;
    expect(r.bars).toBe(1);
    const b = new THREE.Box3(); for (let i = 0; i < 24; i++) b.expandByPoint(moved(g, r.data, i, 0.02));
    const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    expect(s.y).toBeCloseTo(1, 3);
    expect(Math.max(s.x, s.z)).toBeLessThan(0.08); expect(Math.min(s.x, s.z)).toBeGreaterThan(0.05);
    expect(c.x).toBeCloseTo(3, 3); expect(c.z).toBeCloseTo(-2, 3);
    expect(r.data[3] / 127 * THIN_FAR.half).toBeGreaterThan(0.009);
  });
  it('nan dẹt: nới chủ yếu theo bề mỏng', () => {
    const g = box(0.06, 0.01, 1.2), r = read(g)!, v = moved(g, r.data, 0, 0.02);
    expect(Math.abs(v.y) - 0.005).toBeCloseTo(0.02, 2);
    expect(Math.abs(v.x) - 0.03).toBeLessThan(0.005);
  });
  it('thanh nằm xiên vẫn nhận ra, nới vuông góc với thân', () => {
    const g = box(0.02, 2, 0.02, [0, 0, 0], 0.7), r = read(g)!, axis = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.7);
    expect(r.bars).toBe(1);
    for (let i = 0; i < 24; i++) expect(Math.abs(new THREE.Vector3(r.data[i * 4], r.data[i * 4 + 1], r.data[i * 4 + 2]).dot(axis))).toBeLessThan(3);
  });
  it('tường, tấm phẳng, cục vuông, gân nằm sát mặt thì thôi', () => {
    for (const g of [box(4, 3, 0.2), box(1, 0.6, 0.01), box(0.05, 0.05, 0.05), box(0.3, 3, 0.3), box(0.03, 0.006, 1.3)]) expect(read(g)).toBeNull();
  });
  it('lưới gộp: chỉ thanh được đánh dấu, phần còn lại đứng yên', () => {
    const g = mergeGeometries([box(4, 3, 0.2, [0, 1.5, 0]), box(0.02, 1, 0.02, [0, 1, 1]), box(0.02, 1, 0.02, [0.1, 1, 1])])!, r = read(g)!;
    expect(r.bars).toBe(2);
    for (let i = 0; i < 24; i++) expect([...r.data.slice(i * 4, i * 4 + 4)]).toEqual([0, 0, 0, 127]);
    expect(Math.abs(r.data[24 * 4]) + Math.abs(r.data[24 * 4 + 2])).toBeGreaterThan(60);
  });
  it('đánh dấu một lần, bỏ qua mặt trong suốt; hình phóng 64 lần vẫn nhận đúng bề dày', () => {
    const root = new THREE.Group(), m = new THREE.MeshStandardMaterial(), a = new THREE.Mesh(box(0.02, 1, 0.02), m), glass = new THREE.Mesh(box(0.02, 1, 0.02), new THREE.MeshStandardMaterial({ transparent: true }));
    const big = new THREE.Mesh(box(0.02 / 64, 1 / 64, 0.02 / 64), m); big.scale.setScalar(64); root.add(a, glass, big);
    expect(markThin(root)).toBe(2); expect(markThin(root)).toBe(0);
    expect(glass.geometry.attributes.dnThin).toBeUndefined();
    expect(big.geometry.attributes.dnThin.array[3]).toBe(a.geometry.attributes.dnThin.array[3]);
  });
  it('shader của three còn chỗ gắn, và vẫn giữ dòng begin_vertex cho các hiệu ứng khác móc vào', () => {
    installThinFar(); installThinFar();
    const s = THREE.ShaderLib.standard.vertexShader;
    expect(s.split('attribute vec4 dnThin').length).toBe(2); expect(s).toContain('#include <begin_vertex>');
  });
});
