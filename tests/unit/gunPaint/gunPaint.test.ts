import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GUN_GLOW, GUN_PAINT, GUN_PATTERN, paintGun, paintRole, patternGun } from '../../../src/game/gunPaint';
import { isGun, WEAPONS } from '../../../src/game/weapons';

/** Mọi khẩu súng lấy được trong cửa hàng của các chế độ. */
const SHOP_GUNS = Object.values(WEAPONS).filter(isGun).map((d) => d.id);

/** Mesh 3 đỉnh với màu đỉnh cho sẵn (sRGB hex) và vật liệu tên `mat`. */
function mesh(name: string, mat: string, hexes: string[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(hexes.length * 3).fill(0), 3));
  const c = new THREE.Color();
  g.setAttribute('color', new THREE.Float32BufferAttribute(hexes.flatMap((h) => c.set(h).toArray()), 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: mat }));
  m.name = name;
  return m;
}
const hexAt = (m: THREE.Mesh, i: number) => {
  const a = m.geometry.getAttribute('color');
  return new THREE.Color(a.getX(i), a.getY(i), a.getZ(i)).getHexString();
};
const hsl = (m: THREE.Mesh, i: number) => {
  const a = m.geometry.getAttribute('color'), o = { h: 0, s: 0, l: 0 };
  new THREE.Color(a.getX(i), a.getY(i), a.getZ(i)).getHSL(o, THREE.SRGBColorSpace);
  return o;
};

describe('paintRole', () => {
  it('nhận băng đạn theo tên mesh hoặc node cha, còn lại theo vật liệu', () => {
    const g = new THREE.Group(); g.name = 'Magazine';
    const inner = mesh('x', 'metal', ['#808080']); g.add(inner);
    expect(paintRole(inner, 'metal')).toBe('mag');
    expect(paintRole(mesh('ump45_mag_1', 'poly', ['#808080']), 'poly')).toBe('mag');
    expect(paintRole(mesh('ak47_body_1', 'wood', ['#808080']), 'wood')).toBe('wood');
    expect(paintRole(mesh('Bolt', 'metal', ['#808080']), 'metal')).toBeNull();
    expect(paintRole(mesh('PinRing', 'metal', ['#808080']), 'metal')).toBeNull();
    expect(paintRole(mesh('decoy_detail', 'metal', ['#808080']), 'metal')).toBeNull();
    expect(paintRole(mesh('Pump', 'poly', ['#808080']), 'poly')).toBe('pump');
    expect(paintRole(mesh('fp', 'skin', ['#808080']), 'skin')).toBeNull();
  });
});

describe('súng lò rèn: thếp vàng và phần sáng', () => {
  it('giữ màu riêng dù nằm trong băng đạn; mỗi khẩu đủ hai màu này và tự phát sáng', () => {
    const g = new THREE.Group(); g.name = 'Magazine';
    const band = mesh('x', 'gold', ['#808080']), core = mesh('y', 'gem', ['#808080']); g.add(band, core);
    expect(paintRole(band, 'gold')).toBe('gold');
    expect(paintRole(core, 'gem')).toBe('gem');
    const forge = Object.values(WEAPONS).filter((d) => d.forge).map((d) => d.id);
    expect(forge).toHaveLength(5);
    for (const id of forge) { expect(GUN_PAINT[id], id).toMatchObject({ gold: expect.any(String), gem: expect.any(String) }); expect(GUN_GLOW[id]?.on, id).toBe('gem'); }
  });
});

describe('paintGun', () => {
  it('đổi sắc theo màu đích, giữ chênh lệch sáng tối của chi tiết', () => {
    const wood = mesh('ak47_body_1', 'wood', ['#c29166', '#ab7d57']);
    const root = new THREE.Group(); root.add(wood);
    paintGun(root, { wood: '#e8892c' });
    const a = hsl(wood, 0), b = hsl(wood, 1), target = { h: 0, s: 0, l: 0 };
    new THREE.Color('#e8892c').getHSL(target, THREE.SRGBColorSpace);
    expect(a.h).toBeCloseTo(target.h, 2);
    expect(b.h).toBeCloseTo(target.h, 2);
    expect(a.l).toBeGreaterThan(b.l);                 // đỉnh gốc sáng hơn vẫn sáng hơn
    expect((a.l + b.l) / 2).toBeCloseTo(target.l, 2); // trung bình về đúng độ sáng màu đích
  });

  it('giữ đỉnh có màu sẵn (chấm vàng trên thân kim loại), bỏ qua phần không có trong bảng và tay', () => {
    const body = mesh('glock18_body', 'metal', ['#5c5d62', '#e5cf6d']);
    const grip = mesh('glock18_body_1', 'poly', ['#606265']);
    const arms = mesh('fp_arms_thief', 'poly', ['#828488']);
    const root = new THREE.Group(); root.add(body, grip, arms);
    paintGun(root, { metal: '#f2c94c' });
    expect(hexAt(body, 1)).toBe(new THREE.Color('#e5cf6d').getHexString());
    expect(hexAt(grip, 0)).toBe(new THREE.Color('#606265').getHexString());
    expect(hexAt(arms, 0)).toBe(new THREE.Color('#828488').getHexString());
    expect(hexAt(body, 0)).not.toBe(new THREE.Color('#5c5d62').getHexString());
  });

  it('hình khối dùng chung chỉ sơn một lần (không sơn chồng khi hai bản sao cùng hình)', () => {
    const a = mesh('p250_body', 'metal', ['#5c5d62', '#929599']);
    const b = new THREE.Mesh(a.geometry, a.material); b.name = 'p250_body';
    const root = new THREE.Group(); root.add(a, b);
    const once = new THREE.Group(); const c = mesh('p250_body', 'metal', ['#5c5d62', '#929599']); once.add(c);
    paintGun(root, { metal: '#f2c94c' });
    paintGun(once, { metal: '#f2c94c' });
    expect(hexAt(a, 0)).toBe(hexAt(c, 0));
  });
});

describe('paintGun — phần nhựa có màu sẵn', () => {
  it('sơn lại cả đai lựu màu xanh (nhựa) theo màu đích', () => {
    const band = mesh('luu_chop_body_1', 'poly', ['#70afee']);
    const root = new THREE.Group(); root.add(band);
    paintGun(root, { poly: '#ffd23f' });
    expect(hexAt(band, 0)).toBe(new THREE.Color('#ffd23f').getHexString());
  });
});

describe('bảng màu', () => {
  it('mọi súng trong cửa hàng và năm loại lựu đều có màu sơn', () => {
    const nades = ['luu_no', 'luu_khoi', 'luu_chop', 'luu_chay', 'luu_moi'];
    expect(Object.keys(GUN_PAINT)).toEqual(expect.arrayContaining([...SHOP_GUNS, ...nades]));
  });
});

describe('patternGun', () => {
  it('gắn vật liệu có hoa văn cho phần có luật, dùng chung một bản sao, không đụng phần khác và tay', () => {
    const wood = new THREE.MeshStandardMaterial({ name: 'wood' });
    const metal = new THREE.MeshStandardMaterial({ name: 'metal' });
    const a = new THREE.Mesh(new THREE.BufferGeometry(), wood); a.name = 'ak47_body_1';
    const b = new THREE.Mesh(new THREE.BufferGeometry(), wood); b.name = 'ak47_body_1b';
    const c = new THREE.Mesh(new THREE.BufferGeometry(), metal); c.name = 'ak47_body';
    const arms = new THREE.Mesh(new THREE.BufferGeometry(), wood); arms.name = 'fp_arms_thief';
    const root = new THREE.Group(); root.add(a, b, c, arms);
    patternGun(root, 'ak47', [{ on: 'wood', color: '#1e1e1e', mask: '1.0' }]);
    expect(a.material).not.toBe(wood);
    expect(b.material).toBe(a.material);
    expect(c.material).toBe(metal);
    expect(arms.material).toBe(wood);
    expect((a.material as THREE.Material).customProgramCacheKey()).toBe('gunPattern:ak47_wood');
  });

  it('chèn hoa văn vào shader sau bước tô màu đỉnh', () => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ name: 'wood' }));
    const root = new THREE.Group(); root.add(m);
    patternGun(root, 'ak47', [{ on: 'wood', color: '#ffffff', mask: 'step(0.0, p.z)' }]);
    const sh = { vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>', uniforms: {} };
    (m.material as THREE.Material).onBeforeCompile(sh as never, null as never);
    expect(sh.vertexShader).toContain('vGunP = position;');
    expect(sh.fragmentShader).toMatch(/#include <color_fragment>\n\{ vec3 p = vGunP;[\s\S]*step\(0\.0, p\.z\)/);
  });

  it('mọi khẩu có hoa văn đều có trong bảng màu sơn', () => {
    for (const id of Object.keys(GUN_PATTERN)) expect(GUN_PAINT[id]).toBeDefined();
  });
});
