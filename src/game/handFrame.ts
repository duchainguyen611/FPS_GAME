import * as THREE from 'three';

type V3 = readonly [number, number, number];
const v = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);

/** Khung cổ tay trái (hệ súng / hệ vật): `at` = chỗ điểm `local` của bàn tay chạm vào, `f` hướng ngón, `n` hướng lòng bàn tay. */
export function handFrame(at: V3, f: V3, n: V3, local: V3): THREE.Matrix4 {
  const F = v(f).normalize(), N = v(n);
  N.addScaledVector(F, -N.dot(F)).normalize();
  const Y = F.clone().negate(), Z = N.negate(), X = new THREE.Vector3().crossVectors(Y, Z);
  const M = new THREE.Matrix4().makeBasis(X, Y, Z);
  return M.setPosition(v(at).sub(v(local).applyMatrix4(M)));
}
