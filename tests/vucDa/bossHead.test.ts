import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { BossPose } from '../../src/game/vucDa/zodiac';

/** Người dùng 2027-01-01: "trong trận con chuột nó hay bị nghiêng đầu quá". Lỗi ở khung xương chung nên soát cả bốn con dùng nó. */
const blank: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'data' ? new Uint8ClampedArray(1 << 20) : k === 'width' || k === 'height' ? 256 : blank), set: () => true, apply: () => blank });
/** Đầu được đổ sang bên nhiều nhất chừng này độ khi nhìn theo người. */
const MOST = 8;

describe('Đầu boss trong trận', () => {
  beforeAll(() => { vi.stubGlobal('document', { createElement: () => blank, createElementNS: () => blank }); });
  it.each(['ty_rat', 'suu', 'dan', 'mao'])('%s: nhìn theo người ở hai bên mà đầu không nghiêng', async (kind) => {
    const { view } = await import(`../../src/game/vucDa/bosses/${kind}.ts`), v = view(), root = v.root as THREE.Object3D, head = root.getObjectByName('head')!, q = new THREE.Quaternion(), side = new THREE.Vector3(), face = new THREE.Vector3();
    let t = 0;
    for (const phase of [0, 1, 2]) for (const x of [-9, 9]) {
      const b = { kind, x: 0, y: 0, z: 0, yaw: 0, phase, state: 'ready', at: t, until: t + 99, action: '', beat: 0, beatAt: t, beatFire: t, beatEnd: t + 1, look: { x, z: -7 }, locks: {}, weak: null, ghosts: [], introT: 99, frac: 1 } as unknown as BossPose;
      for (let n = 0; n < 150; n++) { t += 1 / 30; v.update(b, t, 1 / 30, () => 0); }
      root.updateMatrixWorld(true); head.getWorldQuaternion(q); side.set(1, 0, 0).applyQuaternion(q); face.set(0, 0, -1).applyQuaternion(q);
      const roll = Math.abs(Math.asin(THREE.MathUtils.clamp(side.y / Math.hypot(face.x, face.z), -1, 1))) * 57.3;
      expect(roll, `pha ${phase + 1}, người ở ${x < 0 ? 'trái' : 'phải'}`).toBeLessThan(MOST); expect(Math.sign(-face.x), 'vẫn quay mặt về phía người').toBe(Math.sign(-x));
    }
  });
});
