/** Cụm 6 nòng của Thần Công (node `Barrels`) quay theo đà `spin` (0..1), dùng chung cho góc nhìn thứ nhất và thứ ba. */
import type { Object3D } from 'three';

/** Tốc độ quay lúc đủ đà (rad/giây): 6 nòng, 1200 viên/phút là 3,3 vòng/giây. */
export const BARREL_SPEED = (1200 / 60 / 6) * Math.PI * 2;

export function turnBarrels(gun: Object3D | undefined, spin: number, dt: number) {
  const b = spin > 0 ? gun?.getObjectByName('Barrels') : null;
  if (b) b.rotation.z = (b.rotation.z - spin * BARREL_SPEED * dt) % (Math.PI * 2);
}
