import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { measureGrip, seenDistance, TP_IK } from '../../../src/game/tpHands';

/** Súng trường tối giản: thân, báng, điểm đỡ tay trái; gắn vào "tay" của nhân vật. */
function rifleInHand() {
  const hand = new THREE.Group(), gun = new THREE.Group();
  const box = (w: number, h: number, l: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l)); m.position.set(0, y, z); gun.add(m); };
  box(0.05, 0.06, 0.8, 0.04, 0.3);
  box(0.04, 0.1, 0.04, -0.05, -0.03);
  const grip = new THREE.Object3D(); grip.name = 'LeftHandGrip'; grip.position.set(0, 0.03, 0.32); gun.add(grip);
  hand.add(gun);
  hand.updateMatrixWorld(true);
  return { hand, gun };
}

describe('measureGrip', () => {
  it('nhân vật vừa di chuyển / xoay mà ma trận chưa cập nhật: chỗ cầm vẫn đúng như lúc đứng yên', () => {
    const still = measureGrip(rifleInHand().gun, 'Rifle')!;
    const { hand, gun } = rifleInHand();
    hand.position.set(0.3, 0.1, -0.2);
    hand.rotation.y = 0.5;   // chưa gọi updateMatrixWorld: đúng tình huống trong solve()
    const moved = measureGrip(gun, 'Rifle')!;
    still.left!.elements.forEach((v, i) => expect(moved.left!.elements[i]).toBeCloseTo(v, 4));
    still.right.elements.forEach((v, i) => expect(moved.right.elements[i]).toBeCloseTo(v, 4));
    expect(moved.minZ).toBeCloseTo(still.minZ, 4);
  });
});

describe('seenDistance', () => {
  it('góc nhìn thường giữ nguyên khoảng cách, ngắm ống nhòm thì người ở xa tính như đứng gần nên tay vẫn bám súng', () => {
    expect(seenDistance(50, 74)).toBe(50);
    expect(seenDistance(50, 60)).toBe(50);
    expect(seenDistance(100, 15)).toBeLessThan(TP_IK.far - TP_IK.fade);
    expect(seenDistance(100, 40)).toBeGreaterThan(TP_IK.far);
  });
});
