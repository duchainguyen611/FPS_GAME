import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { measureGrip, TP_IK, TpHands } from '../../../src/game/tpHands';

/** Nửa thân trên tối giản cầm súng trường: đúng tên và thứ bậc xương của mô hình .glb. */
function holder() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.rotation.y = Math.PI;
  const bone = (name: string, parent: THREE.Object3D, x: number, y: number, z: number) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); return b; };
  const hips = bone('Hips', body, 0, 0.98, 0), spine = bone('Spine', hips, 0, 0.1, 0), chest = bone('Chest', spine, 0, 0.2, 0);
  const [L, R] = ([['L', 1], ['R', -1]] as const).map(([s, k]) => { const u = bone(`UpperArm_${s}`, chest, 0.19 * k, 0.2, 0), l = bone(`LowerArm_${s}`, u, 0, -0.3, 0); u.rotation.x = -0.7; l.rotation.x = -1; return { u, l, h: bone(`Hand_${s}`, l, 0, -0.27, 0) }; });
  const skin = new THREE.SkinnedMesh(new THREE.BufferGeometry()); skin.geometry.userData.tpHandInfo = { color: new THREE.Color(0.5, 0.5, 0.5), pad: null };
  skin.bind(new THREE.Skeleton([L.h, R.h])); body.add(skin);
  const socket = bone('WeaponSocket', chest, -0.1, 0, 0.25), gun = new THREE.Group(); socket.add(gun);
  const box = (w: number, h: number, l: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l)); m.position.set(0, y, z); gun.add(m); };
  box(0.05, 0.06, 0.8, 0.04, 0.3); box(0.04, 0.1, 0.04, -0.05, -0.03);
  const grip = new THREE.Object3D(); grip.name = 'LeftHandGrip'; grip.position.set(0, 0.03, 0.2); gun.add(grip);
  const hands = new TpHands(body), eye = new THREE.PerspectiveCamera(70); eye.position.set(0, 1.5, -3); eye.updateMatrixWorld();
  const mesh = body.getObjectByName('tp_hand_R') as THREE.Mesh, see = () => (mesh.onBeforeRender as unknown as (...a: unknown[]) => void)(null, null, eye);
  return { root, gun, hands, see, bones: [L.u, L.l, L.h, R.u, R.l, R.h] };
}
type Holder = ReturnType<typeof holder>;
/** Một khung hình: người đi và quay, tay trả về clip rồi giải lại. `first`: tính sẵn mọi ma trận trước khi giải. */
function frame(p: Holder, k: number, first = false) {
  p.root.position.set(k * 0.02, 0, Math.sin(k * 0.1)); p.root.rotation.y = k * 0.05;
  p.hands.restore(); p.see(); if (first) p.root.updateMatrixWorld(true);
  p.hands.solve(p.gun, null, 'thu', 'Rifle', true, true, 1 / 60);
}

describe('TpHands.solve', () => {
  it('người đang đi, ma trận chưa tính lại: tay vẫn ra đúng tư thế như khi đã tính đủ', () => {
    const a = holder(), b = holder();
    for (let k = 0; k < 90; k++) { frame(a, k); frame(b, k, true); }
    a.bones.forEach((o, i) => o.quaternion.toArray().forEach((v, n) => expect(v).toBeCloseTo(b.bones[i].quaternion.toArray()[n], 9)));
  });

  it('tay phải nằm đúng báng súng, và ma trận tay đã là của khung này', () => {
    const p = holder(); for (let k = 0; k < 200; k++) frame(p, k);
    const got = p.hands.handWorld('R', new THREE.Matrix4())!; p.root.updateMatrixWorld(true);
    const now = p.hands.handWorld('R', new THREE.Matrix4())!, want = new THREE.Matrix4().multiplyMatrices(p.gun.matrixWorld, measureGrip(p.gun, 'Rifle')!.right);
    got.elements.forEach((v, i) => expect(v).toBeCloseTo(now.elements[i], 9));
    expect(new THREE.Vector3().setFromMatrixPosition(got).distanceTo(new THREE.Vector3().setFromMatrixPosition(want))).toBeLessThan(0.002);
  });

  it('với tay tới một chỗ (đặt bom) khi người vừa quay mà ma trận còn cũ', () => {
    const p = holder(); p.root.updateMatrixWorld(true); p.root.rotation.y = 1.2; p.root.position.x = 4;
    const at = new THREE.Vector3(-0.1, 1.2, -0.3).applyMatrix4(new THREE.Matrix4().compose(p.root.position, p.root.quaternion, p.root.scale));
    p.hands.reachWorld('L', at, 1);
    expect(new THREE.Vector3().setFromMatrixPosition(p.hands.handWorld('L', new THREE.Matrix4())!).distanceTo(at)).toBeLessThan(0.002);
  });

  it('không ai nhìn thì không kéo tay vào súng', () => {
    const p = holder(), before = p.bones.map((o) => o.quaternion.toArray());
    for (let k = 0; k < 10; k++) { p.hands.restore(); p.hands.solve(p.gun, null, 'thu', 'Rifle', true, true, TP_IK.hold); }
    expect(p.bones.map((o) => o.quaternion.toArray())).toEqual(before);
  });
});
