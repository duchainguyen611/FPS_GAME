import * as THREE from 'three';
import { moveCharacter, type AABB } from '../world/collision';
import type { WeaponState } from './character';
import { weaponObject } from './meshes';

export interface GroundItem {
  id: number;
  w: WeaponState;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  grounded: boolean;
  mesh: THREE.Object3D;
  /** Ai vừa vứt (không tự nhặt lại ngay). */
  droppedBy: number;
  droppedAt: number;
  /** Tốc độ lộn vòng khi đang bay (rad/s). */
  spin: number;
}

let nextId = 1;

/** Súng nằm dưới đất: rơi có trọng lực, ai cũng nhặt được. */
export class GroundItems {
  list: GroundItem[] = [];
  /** Gọi khi một món rơi chạm đất (speed: tốc độ rơi lúc chạm). */
  onLand: (it: GroundItem, speed: number) => void = () => {};

  constructor(private scene: THREE.Scene) {}

  drop(w: WeaponState, from: THREE.Vector3, vel: THREE.Vector3, byId: number, time: number): GroundItem {
    const mesh = weaponObject(w.def.id);
    mesh.rotation.set(0, Math.random() * Math.PI * 2, Math.PI / 2 * (w.def.kind === 'bomb' ? 0 : 1));
    this.scene.add(mesh);
    const it: GroundItem = { id: nextId++, w, pos: from.clone(), vel: vel.clone(), grounded: false, mesh, droppedBy: byId, droppedAt: time, spin: Math.min(14, vel.length() * 1.6) * (Math.random() < 0.5 ? -1 : 1) };
    mesh.position.copy(it.pos);
    this.list.push(it);
    return it;
  }

  remove(it: GroundItem) {
    const i = this.list.indexOf(it);
    if (i >= 0) this.list.splice(i, 1);
    this.scene.remove(it.mesh);
    // Mô hình .glb dùng chung hình khối giữa các bản sao: chỉ giải phóng khối tự dựng riêng
    if ((it.mesh as THREE.Mesh).isMesh) (it.mesh as THREE.Mesh).geometry.dispose();
  }

  clear() { for (const it of [...this.list]) this.remove(it); }

  update(dt: number, boxes: AABB[]) {
    for (const it of this.list) {
      if (it.grounded && it.vel.lengthSq() < 1e-4) continue;
      it.vel.y -= 20 * dt;
      if (it.grounded) { it.vel.x *= Math.max(0, 1 - dt * 6); it.vel.z *= Math.max(0, 1 - dt * 6); }
      const was = it.grounded, fall = -it.vel.y;
      it.grounded = moveCharacter(boxes, it.pos, it.vel, dt, 0.15, 0.12, false);
      if (it.grounded && !was) this.onLand(it, fall);
      // Lộn vòng khi bay, chạm đất thì nằm phẳng lại
      if (!it.grounded) it.mesh.rotation.x += it.spin * dt;
      else it.mesh.rotation.x *= Math.max(0, 1 - dt * 14);
      if (it.grounded && Math.hypot(it.vel.x, it.vel.z) < 0.05) it.vel.set(0, 0, 0);
      it.mesh.position.set(it.pos.x, it.pos.y + 0.06, it.pos.z);
    }
  }

  /** Món gần nhất trong bán kính r (theo mặt phẳng ngang). */
  nearest(x: number, y: number, z: number, r: number, filter: (it: GroundItem) => boolean = () => true): GroundItem | null {
    let best: GroundItem | null = null, bestD = r;
    for (const it of this.list) {
      if (Math.abs(it.pos.y - y) > 1.6 || !filter(it)) continue;
      const d = Math.hypot(it.pos.x - x, it.pos.z - z);
      if (d < bestD) { bestD = d; best = it; }
    }
    return best;
  }
}
