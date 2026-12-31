import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BodyShade, posesBegin, posesEnd, shareSkeletons, StillShade } from '../../../src/game/shadeMerge';

const box = (x: number, z: number, look: THREE.MeshStandardMaterialParameters = {}) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial(look));
  m.position.set(x, 0, z); m.castShadow = true; return m;
};
/** Mọi tam giác còn diện tích trong các lưới gộp của bản đồ, theo toạ độ thế giới. */
function triangles(s: StillShade): THREE.Triangle[] {
  const out: THREE.Triangle[] = [];
  s.group.updateMatrixWorld(true);
  for (const o of s.group.children) {
    const m = o as THREE.Mesh, ix = m.geometry.index!, p = m.geometry.attributes.position;
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) continue;
    for (let i = 0; i < ix.count; i += 3) {
      const t = new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, ix.getX(i + k)).applyMatrix4(m.matrixWorld)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]);
      if (t.getArea() > 1e-9) out.push(t);
    }
  }
  return out;
}
const near = (l: THREE.Triangle[], x: number) => l.filter((t) => Math.abs(t.getMidpoint(new THREE.Vector3()).x - x) < 0.8);
/** Tam giác hướng ra ngoài khối đặt tại `x`. */
const outward = (t: THREE.Triangle, x: number) => t.getNormal(new THREE.Vector3()).dot(t.getMidpoint(new THREE.Vector3()).sub(new THREE.Vector3(x, 0, 0))) > 0;

describe('bóng gộp của bản đồ', () => {
  it('gộp vật đứng yên, vật gốc thôi tự đổ bóng, hình khối đúng chỗ', () => {
    const root = new THREE.Group(), a = box(0, 0), b = box(5, 0); root.add(a, b);
    const s = StillShade.of(root)!, t = triangles(s);
    expect([a.castShadow, b.castShadow]).toEqual([false, false]);
    expect(near(t, 0)).toHaveLength(12); expect(near(t, 5)).toHaveLength(12);
    expect(near(t, 5).every((x) => outward(x, 5))).toBe(true);
  });

  it('vật bị lật gương vẫn có mặt quay ra ngoài, vật hai mặt có đủ hai chiều', () => {
    const root = new THREE.Group(), flipped = box(0, 0), both = box(5, 0, { side: THREE.DoubleSide }), plain = box(10, 0), plain2 = box(14, 0);
    flipped.scale.x = -1; root.add(plain, plain2, flipped, both);
    const t = triangles(StillShade.of(root)!);
    // Lật gương: three đổi mặt trước theo ma trận, nên sau khi gộp mặt ngoài phải là mặt trước
    expect(near(t, 0).every((x) => outward(x, 0))).toBe(true);
    expect(near(t, 5).filter((x) => outward(x, 5))).toHaveLength(12); expect(near(t, 5).filter((x) => !outward(x, 5))).toHaveLength(12);
  });

  it('vật động thì rời lưới gộp và bóng đi theo; vật ẩn thì hết bóng', () => {
    const root = new THREE.Group(), fish = box(0, 0), wall = box(5, 0), sign = box(10, 0); root.add(fish, wall, sign);
    const s = StillShade.of(root)!;
    s.sync(); expect(s.stats.loose).toBe(0);
    fish.position.x = 2; sign.visible = false; root.updateMatrixWorld(true); s.sync();
    const t = triangles(s);
    expect(s.stats.loose).toBe(2); expect(near(t, 0)).toHaveLength(0); expect(near(t, 10)).toHaveLength(0); expect(near(t, 5)).toHaveLength(12);
    const moving = s.group.children.find((o) => (o as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh, bones = moving.skeleton.bones as unknown[];
    s.sync(); expect(bones[0]).toBe(fish); expect(bones[1]).not.toBe(sign);   // biển đang ẩn: xương rỗng
    sign.visible = true; s.sync(); expect(bones[1]).toBe(sign);
  });

  it('lá cần ảnh đục lỗ, vật đổi theo mức đồ họa: để nguyên', () => {
    const root = new THREE.Group(), leaf = box(0, 0, { alphaTest: 0.5 }), hq = box(3, 0); hq.userData.hq = true; root.add(leaf, hq, box(6, 0), box(9, 0));
    expect(StillShade.of(root)!.stats.stills).toBe(2);
    expect([leaf.castShadow, hq.castShadow]).toEqual([true, true]);
  });

  it('chỉ vật đục dùng đúng ma trận chung của bản đồ mới vẽ trước độ sâu', () => {
    const root = new THREE.Group(); for (let i = 0; i < 4; i++) { const m = box(0, 0); m.position.set(0, 0, 0); root.add(m); }
    root.add(box(3, 0), box(0, 0, { transparent: true }));
    const cells = StillShade.of(root)!.group.children as THREE.Mesh[], first = cells.filter((c) => c.renderOrder < 0);
    expect(first.reduce((n, c) => n + c.geometry.index!.count, 0)).toBe(4 * 36);
  });
});

/** Người hai mảnh áo chung bộ xương, súng hai mảnh. */
function person() {
  const root = new THREE.Group(), bone = new THREE.Bone(), tip = new THREE.Bone(); bone.add(tip); root.add(bone);
  const cloth = () => {
    const g = new THREE.BoxGeometry(1, 1, 1), n = g.attributes.position.count;
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial()); m.castShadow = true; m.bind(new THREE.Skeleton([bone, tip], [new THREE.Matrix4(), new THREE.Matrix4()]), new THREE.Matrix4()); root.add(m); return m;
  };
  const shirt = cloth(), vest = cloth(), gun = box(1, 0), mag = box(2, 0); root.add(gun, mag); root.updateMatrixWorld(true);
  return { root, shirt, vest, gun, mag };
}
const proxies = (root: THREE.Object3D) => { const l: THREE.SkinnedMesh[] = []; root.traverse((o) => { if (o.userData.shadeProxy) l.push(o as THREE.SkinnedMesh); }); return l; };

describe('bóng gộp của nhân vật', () => {
  it('áo cùng xương còn một khung xương; cả người còn hai lưới bóng', () => {
    const p = person(); expect(p.shirt.skeleton).not.toBe(p.vest.skeleton);
    shareSkeletons(p.root); expect(p.shirt.skeleton).toBe(p.vest.skeleton);
    const s = new BodyShade(p.root); s.sync({ left: 2 });
    expect(proxies(p.root)).toHaveLength(2);
    expect([p.shirt, p.vest, p.gun, p.mag].map((m) => m.castShadow)).toEqual([false, false, false, false]);
  });

  it('ẩn băng đạn thì dựng lại không có nó; trả về được như cũ', () => {
    const p = person(); shareSkeletons(p.root); const s = new BodyShade(p.root); s.sync({ left: 2 });
    p.mag.visible = false; s.sync({ left: 2 });
    expect(p.gun.castShadow).toBe(true);   // còn một mảnh thì tự đổ bóng
    expect(proxies(p.root)).toHaveLength(1);
    s.release(); expect(proxies(p.root)).toHaveLength(0); expect([p.shirt.castShadow, p.vest.castShadow, p.mag.castShadow]).toEqual([true, true, true]);
  });

  it('hết lượt gộp trong khung này thì vẫn đổ bóng từng mảnh, khung sau gộp tiếp', () => {
    const p = person(); shareSkeletons(p.root); const s = new BodyShade(p.root);
    s.sync({ left: 0 }); expect(p.shirt.castShadow).toBe(true); expect(proxies(p.root)).toHaveLength(0);
    s.sync({ left: 2 }); expect(proxies(p.root)).toHaveLength(2);
  });
});

it('trong một khung hình, khung xương chỉ tính một lần; ngoài trận thì lượt nào cũng tính', () => {
  const p = person(), k = p.shirt.skeleton; k.computeBoneTexture(); const count = () => (k.boneTexture as THREE.Texture).version;
  posesBegin(); k.update(); const once = count(); k.update(); expect(count()).toBe(once); posesEnd();
  posesBegin(); k.update(); expect(count()).toBe(once + 1); posesEnd();
  k.update(); k.update(); expect(count()).toBe(once + 3);
});
