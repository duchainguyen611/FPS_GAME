import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FIT, roundEdges, tuckWaist } from '../../../src/game/bodyTouchup';

const BONES = ['Hips', 'Spine', 'Chest', 'Head', 'Hand_R', 'UpperArm_L'];
/** Người ghép từ hộp: mỗi hộp gắn cứng một xương. */
function person(boxes: { bone: string; lo: number[]; hi: number[] }[], mat = 'cloth') {
  const geos = boxes.map(({ bone, lo, hi }) => {
    const g = new THREE.BoxGeometry(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]).translate((hi[0] + lo[0]) / 2, (hi[1] + lo[1]) / 2, (hi[2] + lo[2]) / 2), n = 24;
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : BONES.indexOf(bone))), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.4), 3));
    return g;
  });
  const m = new THREE.MeshStandardMaterial(); m.name = mat;
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geos)!, m), root = new THREE.Group(), bones = BONES.map((name) => { const b = new THREE.Bone(); b.name = name; return b; });
  root.add(mesh, ...bones);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  return { root, mesh };
}
const HEAD = { bone: 'Head', lo: [-0.095, 1.6, -0.105], hi: [0.095, 1.82, 0.105] };
const BELLY = { bone: 'Spine', lo: [-0.15, 1.045, -0.095], hi: [0.15, 1.3, 0.095] };

describe('roundEdges', () => {
  it('chỉ gọt góc: cỡ khối giữ nguyên, góc nhọn không còn, pháp tuyến dài 1 và hướng ra ngoài', () => {
    const { root, mesh } = person([HEAD], 'skin');
    expect(roundEdges(root)).toBe(1);
    const g = mesh.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal');
    g.computeBoundingBox();
    g.boundingBox!.min.toArray().forEach((v, i) => expect(v).toBeCloseTo(HEAD.lo[i], 5));
    g.boundingBox!.max.toArray().forEach((v, i) => expect(v).toBeCloseTo(HEAD.hi[i], 5));
    const corner = new THREE.Vector3(...(HEAD.hi as [number, number, number])), centre = g.boundingBox!.getCenter(new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(n, i);
      expect(a.distanceTo(corner)).toBeGreaterThan(0.005);
      expect(b.length()).toBeCloseTo(1, 4);
      expect(b.dot(a.sub(centre))).toBeGreaterThan(0);
    }
  });
  it('mặt tam giác quay ra ngoài (không bị lộn mặt)', () => {
    const { root, mesh } = person([HEAD], 'skin');
    roundEdges(root);
    const g = mesh.geometry, p = g.getAttribute('position'), ix = g.index!, c = new THREE.Vector3(0, 1.71, 0), t = new THREE.Triangle(), n = new THREE.Vector3(), m = new THREE.Vector3();
    for (let i = 0; i < ix.count; i += 3) {
      t.setFromAttributeAndIndices(p, ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
      if (t.getArea() > 1e-9) expect(t.getNormal(n).dot(t.getMidpoint(m).sub(c))).toBeGreaterThan(0);
    }
  });
  it('cánh tay dài bằng đặc nhiệm; cạp áo riêng bị bỏ, thắt lưng nâng ngang đặc nhiệm', () => {
    const arm = person([{ bone: 'UpperArm_L', lo: [0.138, 1.18, -0.052], hi: [0.243, 1.48, 0.052] }]);
    roundEdges(arm.root);
    arm.mesh.geometry.computeBoundingBox();
    expect(arm.mesh.geometry.boundingBox!.min.y).toBeCloseTo(FIT.tall.UpperArm[0], 5);
    expect(arm.mesh.geometry.boundingBox!.max.y).toBeCloseTo(FIT.tall.UpperArm[1], 5);
    const waist = person([{ bone: 'Hips', lo: [-0.145, 1.015, -0.09], hi: [0.145, 1.145, 0.09] }, { bone: 'Hips', lo: [-0.165, 1.008, -0.105], hi: [0.165, 1.053, 0.105] }]);
    expect(roundEdges(waist.root)).toBe(1);
    waist.mesh.geometry.computeBoundingBox();
    expect(waist.mesh.geometry.boundingBox!.max.y).toBeCloseTo(1.053 + FIT.belt, 5);
  });
  it('ngực thu về cỡ người không giáp, túi áo lùi theo mặt áo, vai giữ nguyên; lưới gốc không bị sửa', () => {
    const { root, mesh } = person([{ bone: 'Chest', lo: [-0.185, 1.25, -0.105], hi: [0.185, 1.51, 0.105] }, { bone: 'Chest', lo: [0.055, 1.4, 0.104], hi: [0.125, 1.46, 0.108] }, { bone: 'Chest', lo: [0.13, 1.41, -0.07], hi: [0.25, 1.51, 0.07] }]);
    const src = mesh.geometry, before = Array.from(src.getAttribute('position').array);
    roundEdges(root);
    expect(Array.from(src.getAttribute('position').array)).toEqual(before);
    const p = mesh.geometry.getAttribute('position'), xs: number[] = [], zs: number[] = [];
    for (let i = 0; i < p.count; i++) { xs.push(p.getX(i)); zs.push(p.getZ(i)); }
    expect(Math.min(...xs)).toBeCloseTo(-FIT.chest.to.x, 5);
    expect(Math.max(...xs)).toBeCloseTo(0.25, 5);
    expect(Math.max(...zs)).toBeCloseTo(FIT.chest.to.z + 0.003, 5);
    expect(Math.min(...zs)).toBeCloseTo(-FIT.chest.to.z, 5);
  });
  it('màu và xương gắn giữ nguyên; bàn tay và mắt không bị đụng tới', () => {
    const { root, mesh } = person([HEAD, { bone: 'Hand_R', lo: [0, 0.8, 0], hi: [0.08, 0.9, 0.08] }, { bone: 'Head', lo: [0.03, 1.727, 0.103], hi: [0.06, 1.743, 0.109] }]);
    expect(roundEdges(root)).toBe(1);
    const J = mesh.geometry.getAttribute('skinIndex'), C = mesh.geometry.getAttribute('color'), used = new Set<number>();
    for (let i = 0; i < J.count; i++) { used.add(J.getX(i)); expect(C.getX(i)).toBeCloseTo(0.4, 5); }
    expect([...used].sort()).toEqual([BONES.indexOf('Head'), BONES.indexOf('Hand_R')].sort());
  });
});

describe('tuckWaist', () => {
  it('sọc dài trước áo tách ở đáy thân áo: nửa trên theo ngực, nửa dưới bám bụng', () => {
    const { root, mesh } = person([BELLY, { bone: 'Chest', lo: [-0.007, 1.06, 0.1], hi: [0.007, 1.52, 0.109] }]);
    roundEdges(root);
    tuckWaist(root, FIT.seam + 1e-4);
    const p = mesh.geometry.getAttribute('position'), J = mesh.geometry.getAttribute('skinIndex'), W = mesh.geometry.getAttribute('skinWeight');
    const onHips = (i: number) => (J.getX(i) === BONES.indexOf('Hips') ? W.getX(i) : 0), stripe = [...Array(p.count).keys()].filter((i) => Math.abs(p.getX(i)) < 0.01);
    expect(stripe).toHaveLength(48);
    for (const i of stripe) {
      if (p.getY(i) > 1.4) expect(onHips(i)).toBe(0);
      if (p.getY(i) < 1.1) expect(onHips(i)).toBeGreaterThan(0.9);
    }
  });
  it('đáy bụng theo thắt lưng, đỉnh bụng theo ngực; gọi hai lần không đổi thêm', () => {
    const { root, mesh } = person([BELLY]);
    tuckWaist(root);
    const read = () => { const g = mesh.geometry; return ['position', 'skinIndex', 'skinWeight'].map((k) => Array.from(g.getAttribute(k).array)); };
    const once = read();
    tuckWaist(root);
    expect(read()).toEqual(once);
    const p = mesh.geometry.getAttribute('position'), W = mesh.geometry.getAttribute('skinWeight'), J = mesh.geometry.getAttribute('skinIndex');
    for (let i = 0; i < p.count; i++) {
      expect([J.getX(i), J.getY(i)]).toEqual([BONES.indexOf('Hips'), BONES.indexOf('Chest')]);
      expect(W.getY(i)).toBeCloseTo(p.getY(i) > 1.2 ? 1 : 0, 5);
      expect(W.getX(i) + W.getY(i)).toBeCloseTo(1, 5);
    }
  });
});
