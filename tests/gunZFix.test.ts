import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GUN_Z_FIX, gunZFix, zFixPoint, type ZNudge } from '../src/game/gunZFix';
import { suppressorOf, WEAPONS, type WeaponId } from '../src/game/weapons';
// @ts-expect-error — script Node không có khai báo kiểu
import * as flicker from '../scripts/gun-flicker.mjs';

interface Tri { v: number[][]; mat: string; part: string }
interface Spot { key: string; area: number; seen: number }
const { scan, gunFiles, readTris } = flicker as { scan: (f: string, fixed?: boolean) => Spot[]; gunFiles: () => string[]; readTris: (f: string, fixed?: boolean) => Tri[] };

const idOf = (f: string) => f.slice(f.lastIndexOf('/') + 1).replace(/(_v\d)?\.glb$/, '');
const filesOf = (id: string) => gunFiles().filter((f) => idOf(f) === id);
const isFp = (f: string) => f.includes('/fp/');
/** Diện tích chồng còn được phép (mm²): mảnh hơn một điểm ảnh ở khoảng cách mà nó bắt đầu nhấp nháy. */
const MAX_FP = 10, MAX_TP = 50;
/** mp7: đáy răng ray trùng đáy đế kính, quay xuống mặt ray và cùng màu, nhìn không ra; dời răng thì lại lòi mép (đã chụp so 2026-12-31). */
const HARMLESS: Record<string, number> = { mp7: 230 };

describe('súng không nhiễu sọc (hai mặt trùng nhau)', () => {
  it.each([...new Set(gunFiles().map(idOf))])('%s: hết chỗ chồng nhìn thấy được', (id) => {
    for (const f of filesOf(id)) for (const s of scan(f)) if (s.seen > 0) expect(s.area, `${f} ${s.key}`).toBeLessThan(HARMLESS[id] ?? (isFp(f) ? MAX_FP : MAX_TP));
  }, 60_000);

  it('Than Hồng trước khi sửa có chỗ chồng ở khe sáng, sau khi sửa thì hết', () => {
    for (const f of filesOf('kriss_mk5')) {
      const glow = (fixed: boolean) => scan(f, fixed).filter((s) => s.key.startsWith('glass / metal') && s.seen > 0);
      expect(glow(false).length).toBeGreaterThan(0);
      expect(glow(true)).toEqual([]);
    }
  });

  it('phép sửa nào cũng còn khớp với hình (không có luật chết)', () => {
    for (const [id, rules] of Object.entries(GUN_Z_FIX)) {
      const pts = filesOf(id).flatMap((f) => readTris(f, false));
      rules.forEach((r, i) => expect(pts.some((t) => t.v.some((p) => zFixPoint([r], t.mat, t.part, [...p]))), `${id} luật ${i}`).toBe(true));
    }
  });

  it('không dời đỉnh qua ranh giới cắt ống giảm thanh', () => {
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      const spec = suppressorOf(id), rules = GUN_Z_FIX[id];
      if (!spec || !rules) continue;
      const cut = spec.bareMuzzle + 0.003;
      for (const f of filesOf(id)) for (const t of readTris(f, false)) for (const p of t.v) {
        const q = [...p];
        if (zFixPoint(rules, t.mat, t.part, q)) expect(q[2] <= cut).toBe(p[2] <= cut);
      }
    }
  });
});

describe('gunZFix trên mô hình đã tải', () => {
  /** Súng giả: node súng → Body (có dời chỗ và phóng) → lưới lưu số nguyên 16 bit như file nén. */
  function fakeGun(name: string) {
    const at = [[-21.8, 74, 57], [21.8, 74, 57], [-21.8, 74, -57]], scale = 0.1, shift = 0.01;
    const raw = new Int16Array(at.flatMap((p) => p.map((v, i) => Math.round(((v / 1e3 - (i === 2 ? shift : 0)) / scale) * 32767))));
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(raw, 3, true));
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'glass' })), body = new THREE.Group(), gun = new THREE.Group(), root = new THREE.Group();
    body.name = 'Body'; body.scale.setScalar(scale); body.position.z = shift; gun.name = name; gun.position.set(3, 2, 1);
    root.add(gun.add(body.add(mesh)));
    const mm = () => { root.updateMatrixWorld(true); const p = mesh.geometry.getAttribute('position'); return at.map((_, i) => gun.worldToLocal(mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(p, i))).multiplyScalar(1e3)); };
    return { root, mm, raw };
  }
  const rule = GUN_Z_FIX.kriss_mk5[0] as ZNudge;

  it('dời đúng đỉnh, đúng khoảng, gọi lại không dời thêm, không sửa mảng gốc', () => {
    const { root, mm, raw } = fakeGun('Weapon_kriss_mk5'), was = mm(), bytes = [...raw];
    gunZFix(root, 'kriss_mk5'); gunZFix(root, 'kriss_mk5');
    const now = mm();
    expect(now[0].z).toBeCloseTo(was[0].z + rule.by[2], 2);   // đầu khe bên phải lùi lại
    expect(now[0].x).toBeCloseTo(was[0].x, 2);
    for (const i of [1, 2]) expect(now[i].distanceTo(was[i])).toBeLessThan(0.01);   // bên trái và đầu sau giữ nguyên
    expect([...raw]).toEqual(bytes);
  });

  it('khẩu không có trong bảng thì giữ nguyên lưới', () => {
    const { root, mm } = fakeGun('Weapon_ak47'), was = mm();
    gunZFix(root, 'ak47');
    mm().forEach((p, i) => expect(p.distanceTo(was[i])).toBe(0));
  });
});
