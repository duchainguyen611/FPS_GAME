import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { lookGroups, lookMaterial, lookShape } from '../../../src/game/lookMerge';
import { BodyShade, restWhile, SHADE_LAYER, sweep } from '../../../src/game/shadeMerge';

const SEEN = 1, HIDDEN = 1 << SHADE_LAYER, BOTH = { shade: true, look: true };
const box = (x: number, look: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial(look)); m.position.x = x; m.castShadow = true; return m; };
/** Người cầm súng hai mảnh trơn và một mảnh trong suốt (phù hiệu). */
function person() {
  const root = new THREE.Group(), gun = new THREE.Group(), steel = box(1, { color: 0xff0000, roughness: 0.4, metalness: 0.7 }), grip = box(2, { color: 0x00ff00, roughness: 0.7 }), badge = box(3, { transparent: true });
  gun.add(steel, grip, badge); root.add(gun); root.updateMatrixWorld(true);
  return { root, gun, steel, grip, badge, merged: () => root.children.filter((o) => o.name === 'hinh-gop') as THREE.SkinnedMesh[] };
}

describe('hình gộp của nhân vật', () => {
  it('mỗi đỉnh giữ đúng màu, độ nhám, độ kim loại và xương của mảnh gốc', () => {
    const p = person(), [g] = lookGroups([p.steel, p.grip, p.badge]);
    expect(g).toEqual([p.steel, p.grip]);   // mảnh trong suốt để nguyên
    const a = lookShape(g, (m) => g.indexOf(m)).attributes, n = p.steel.geometry.attributes.position.count;
    const at = (i: number) => [a.color.getX(i), a.color.getY(i), a.aLook.getX(i), a.aLook.getY(i), a.skinIndex.getX(i)].map((v) => +v.toFixed(3));
    expect(at(0)).toEqual([1, 0, 0.4, 0.7, 0]); expect(at(n)).toEqual([0, 1, 0.7, 0, 1]);
  });

  it('mảnh hai mặt có thêm bản quay vào trong; mảnh shader riêng không gộp', () => {
    const both = box(0, { side: THREE.DoubleSide }), one = box(1), own = box(2);
    (own.material as THREE.Material).onBeforeCompile = (sh) => { sh.vertexShader += ' '; };
    const [g] = lookGroups([both, one, own]); expect(g).toEqual([both, one]);
    expect(lookShape(g, (m) => g.indexOf(m)).index!.count).toBe(36 * 3);
  });

  it('hai ảnh khác nhau thì hai nhóm, mảnh trơn đi cùng nhóm ảnh lớn', () => {
    const a = new THREE.Texture(), b = new THREE.Texture(), l = [box(0, { map: a }), box(1, { map: a }), box(2, { map: b }), box(3, { map: b }), box(4)];
    const sets = lookGroups(l); expect(sets.map((s) => s.length).sort()).toEqual([2, 3]);
    expect(sets.map((s) => lookMaterial(s).map)).toEqual([a, b]);
  });
});

describe('thay mảnh gốc bằng hình gộp', () => {
  it('mảnh gốc thôi được camera thấy; trả về thì như cũ', () => {
    const p = person(), s = new BodyShade(p.root); s.sync({ left: 9 }, BOTH);
    expect(p.merged()).toHaveLength(1); expect(p.merged()[0].visible).toBe(true);
    expect([p.steel, p.grip, p.badge].map((m) => m.layers.mask)).toEqual([HIDDEN, HIDDEN, SEEN]);
    s.release(); expect(p.merged()).toHaveLength(0);
    expect([p.steel, p.grip].map((m) => [m.layers.mask, m.castShadow])).toEqual([[SEEN, true], [SEEN, true]]);
  });

  it('mô hình của chính mình (chỉ camera bóng thấy) thì hình gộp ẩn, đổi lại thì hiện', () => {
    const p = person(), s = new BodyShade(p.root), layer = (n: number) => p.root.traverse((o) => { if (!o.userData.shadeProxy) o.layers.set(n); });
    s.sync({ left: 9 }, BOTH); layer(SHADE_LAYER); s.sync({ left: 9 }, BOTH); expect(p.merged()[0].visible).toBe(false);
    layer(0); s.sync({ left: 9 }, BOTH); expect(p.merged()[0].visible).toBe(true); expect(p.steel.layers.mask).toBe(HIDDEN);
  });

  it('danh sách vẽ gọn đủ vật cần vẽ, vẽ xong cây trở lại nguyên vẹn', () => {
    const p = person(), glow = new THREE.Mesh(p.steel.geometry, new THREE.MeshBasicMaterial()); p.steel.add(glow);   // lớp sáng bám trên mảnh đã gộp
    const s = new BodyShade(p.root); s.sync({ left: 9 }, BOTH); const tree = p.root.children;
    s.flatten(); const drawn = [...p.root.children];
    expect(drawn).toContain(glow); expect(drawn).toContain(p.badge); expect(drawn).toContain(p.merged()[0]); expect(drawn).not.toContain(p.steel);
    s.unflatten(); expect(p.root.children).toBe(tree);
  });
});

it('vật đang cất không tính vị trí trong lượt chung, hiện ra là đúng chỗ ngay', () => {
  const scene = new THREE.Group(), hand = new THREE.Group(), gun = new THREE.Group(); scene.add(hand); hand.add(gun); gun.visible = false;
  restWhile(gun, () => !gun.visible); hand.position.x = 5; sweep(scene); expect(gun.matrixWorld.elements[12]).toBe(0);
  scene.updateMatrixWorld(); expect(gun.matrixWorld.elements[12]).toBe(5);   // lượt thường vẫn tính đủ
  hand.position.x = 7; gun.visible = true; sweep(scene); expect(gun.matrixWorld.elements[12]).toBe(7);
});
