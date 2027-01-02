import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ---------- Người giả: đúng khớp của mô hình .glb, áo rằn ri + mũ + hai khối tay ----------
const RIG: [name: string, parent: string | null, at: [number, number, number]][] = [
  ['Hips', null, [0, 0.98, 0]], ['Spine', 'Hips', [0, 0.1, 0]], ['Chest', 'Spine', [0, 0.2, 0]], ['Neck', 'Chest', [0, 0.24, 0]], ['Head', 'Neck', [0, 0.08, 0]],
  ...([['L', 1], ['R', -1]] as const).flatMap(([s, k]) => [[`UpperArm_${s}`, 'Chest', [0.19 * k, 0.2, 0]], [`LowerArm_${s}`, `UpperArm_${s}`, [0, -0.3, 0]], [`Hand_${s}`, `LowerArm_${s}`, [0, -0.27, 0]],
    [`UpperLeg_${s}`, 'Hips', [0.1 * k, -0.04, 0]], [`LowerLeg_${s}`, `UpperLeg_${s}`, [0, -0.44, 0]], [`Foot_${s}`, `LowerLeg_${s}`, [0, -0.43, 0]]] as [string, string, [number, number, number]][]),
];
let last: { scene: THREE.Object3D; camo: THREE.MeshStandardMaterial; helmet: THREE.SkinnedMesh; shell: THREE.BufferGeometry } | null = null, asked: unknown[] = [], ready = true;
function dummy() {
  const scene = new THREE.Object3D(), bones: THREE.Bone[] = [], by = new Map<string, THREE.Bone>();
  for (const [name, parent, at] of RIG) { const b = new THREE.Bone(); b.name = name; b.position.set(...at); (parent ? by.get(parent)! : scene).add(b); by.set(name, b); bones.push(b); }
  scene.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones);
  const part = (mat: THREE.MeshStandardMaterial, on: string[]) => {
    const P: number[] = [], N: number[] = [], C: number[] = [], J: number[] = [], W: number[] = [];
    for (const n of on) { const g = new THREE.BoxGeometry(0.08, 0.12, 0.08).toNonIndexed(), p = g.attributes.position, o = by.get(n)!.getWorldPosition(new THREE.Vector3()); for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + o.x, p.getY(i) + o.y - 0.06, p.getZ(i) + o.z); N.push(0, 1, 0); C.push(0.1, 0.1, 0.1); J.push(bones.indexOf(by.get(n)!), 0, 0, 0); W.push(1, 0, 0, 0); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
    const m = new THREE.SkinnedMesh(g, mat); m.bind(skeleton); scene.add(m); return m;
  };
  const named = (name: string) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true }); m.name = name; return m; };
  const camo = named('camo'); part(camo, ['Chest', 'Spine']); part(named('gear'), ['Hand_L', 'Hand_R', 'Foot_L', 'Foot_R']); const helmet = part(named('helmet'), ['Head']);
  return { scene, camo, helmet, shell: helmet.geometry };
}
vi.mock('../../src/game/assets', () => ({ characterModel: (...a: unknown[]) => { asked.push(a); if (!ready) return null; last = dummy(); return { scene: last.scene, animations: [], file: 'x' }; } }));
const { ChopperModel } = await import('../../src/game/vucDa/chopperModel'), { orangeCloth, SLING } = await import('../../src/game/vucDa/winchman');

const run = (c: InstanceType<typeof ChopperModel>, t0: number, secs: number, ladder: (t: number) => number, each?: (t: number) => void) => { for (let t = t0; t < t0 + secs; t += 1 / 30) { c.update({ t, dt: 1 / 30, ladder: ladder(t), drop: 9.6, crew: true, calm: false }); c.root.updateMatrixWorld(true); each?.(t); } };
const at = (n: string) => last!.scene.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
/** Dây treo bên gần người kéo tời, trong hệ của cả nhóm người. */
const strand = (c: InstanceType<typeof ChopperModel>) => new THREE.Line3(new THREE.Vector3(SLING.foot[0], SLING.foot[1], -SLING.half), new THREE.Vector3(...SLING.top)).applyMatrix4(c.crew.matrixWorld);
const gap = (l: THREE.Line3, p: THREE.Vector3) => l.closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p);
beforeEach(() => { last = null; asked = []; ready = true; });

describe('Trực thăng cứu hộ · người kéo tời', () => {
  it('nhuộm áo cam không lây sang đồng đội mặc cùng mẫu áo', () => {
    const px = { data: new Uint8ClampedArray([40, 70, 130, 255]) }, cv = { width: 0, height: 0, getContext: () => ({ drawImage() {}, getImageData: () => px, putImageData() {} }) };
    vi.stubGlobal('document', { createElement: () => cv });
    try {
      const blue = { width: 1, height: 1 }, camo = new THREE.MeshStandardMaterial({ map: new THREE.Texture(blue as never) }), mate = camo.map!.clone(), dyed = orangeCloth(camo);
      expect(dyed.map!.image).toBe(cv); expect(px.data[0]).toBeGreaterThan(px.data[2]); expect(camo.map!.image).toBe(blue); expect(mate.image).toBe(blue); expect(dyed.map!.source).not.toBe(camo.map!.source);
    } finally { vi.unstubAllGlobals(); }
  });
  it('là nhân vật đặc nhiệm của game; đổi màu trên bản sao, không đụng áo và mũ gốc', () => {
    const c = new ChopperModel(); expect(asked).toHaveLength(1); expect((asked[0] as unknown[])[0]).toBe('police'); expect(last!.scene.parent).not.toBeNull();
    const worn = new Set<THREE.Material>(); last!.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) worn.add(m.material as THREE.Material); });
    expect(worn.has(last!.camo)).toBe(false); expect(last!.camo.color.getHex()).toBe(0xffffff); expect(last!.helmet.geometry).not.toBe(last!.shell); expect(last!.shell.attributes.color.getX(0)).toBeCloseTo(0.1, 5);
    c.crew.traverse((o) => expect(o.userData.noBulletHoles).toBe(true));
  });
  it('mô hình chưa tải xong thì bay không người, tải xong thì có người ngay lần hiện sau, chỉ dựng một lần', () => {
    ready = false; const c = new ChopperModel(); run(c, 0, 0.1, () => 0); expect(c.crew.children).toHaveLength(0);
    ready = true; run(c, 1, 0.2, () => 0); expect(c.crew.children).toHaveLength(1); const n = asked.length; run(c, 2, 0.5, () => 1); expect(asked).toHaveLength(n);
  });
  it.each([1, -1] as const)('cửa bên %i: thả thang thì tay phải nắm dây treo, tay trái giữ tay nắm cửa, dù máy bay đang nghiêng', (side) => {
    const c = new ChopperModel(); c.setSide(side); c.root.position.set(120, 11, -40); c.root.rotation.set(0.2, 1.9, -0.25, 'YXZ'); run(c, 0, 1.2, () => 0.3);
    const left = c.crew.worldToLocal(at('Hand_L')); let worst = 0, high = -9, low = 9;
    run(c, 1.2, 6, (t) => Math.min(1, 0.3 + (t - 1.2) / 3), () => { const h = at('Hand_R'), g = gap(strand(c), h); worst = Math.max(worst, g); expect(g).toBeGreaterThan(0.04); const y = c.crew.worldToLocal(h.clone()).y; high = Math.max(high, y); low = Math.min(low, y); expect(c.crew.worldToLocal(at('Hand_L')).distanceTo(left)).toBeLessThan(0.005); });
    expect(worst).toBeLessThan(0.085);   // cổ tay cách dây đúng một lòng bàn tay
    expect(high - low).toBeGreaterThan(0.1); expect(high - low).toBeLessThan(0.2);   // vuốt dây lúc đang thả
  });
  it('ngồi mép cửa: hông trong khoang, cổ chân buông ngoài và thấp hơn sàn; không có thang thì tay phải để trên đùi', () => {
    const c = new ChopperModel(); run(c, 0, 1, () => 0); const L = (n: string) => c.crew.worldToLocal(at(n));
    expect(L('Hips').x).toBeLessThan(1.1); expect(L('Hips').y).toBeGreaterThan(0.08); for (const s of ['L', 'R']) { expect(L(`Foot_${s}`).x).toBeGreaterThan(1.25); expect(L(`Foot_${s}`).y).toBeLessThan(-0.2); }
    const thigh = new THREE.Line3(L('UpperLeg_R'), L('LowerLeg_R')); expect(gap(thigh, L('Hand_R'))).toBeLessThan(0.17); expect(L('Hand_R').y).toBeGreaterThan(thigh.closestPointToPoint(L('Hand_R'), true, new THREE.Vector3()).y);
  });
});
