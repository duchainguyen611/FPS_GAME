import * as THREE from 'three';
import { moveCharacter, type AABB } from '../world/collision';
import type { WeaponState } from './character';
import { weaponObject } from './meshes';

/**
 * Tự nhặt đồ khi đi qua (mét / giây). Bom: phe Tấn công đi gần là nhặt, không cần bấm E (bấm E nhặt được tới 2 m).
 * Súng: chỉ khi ô đó trống, bán kính hẹp để không vô tình nhặt. regrabDelay: đồ mình vừa vứt chưa tự nhặt lại ngay.
 */
export const AUTO_PICKUP = { bombRadius: 1.6, gunRadius: 0.9, regrabDelay: 1.5 };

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
  /** Máy chủ phòng: báo cho máy khách khi có món rơi xuống / bị nhặt. */
  onDrop: ((it: GroundItem, rotY: number) => void) | null = null;
  onRemove: ((it: GroundItem) => void) | null = null;

  constructor(private scene: THREE.Scene) {}

  /** id / rotY / spin: máy khách dựng lại đúng món máy chủ phòng vừa thả. */
  drop(w: WeaponState, from: THREE.Vector3, vel: THREE.Vector3, byId: number, time: number, id?: number, rotY?: number, spin?: number): GroundItem {
    const mesh = weaponObject(w.def.id);
    const ry = rotY ?? Math.round(Math.random() * 628) / 100;
    mesh.rotation.set(0, ry, Math.PI / 2 * (w.def.kind === 'bomb' ? 0 : 1));
    this.scene.add(mesh);
    const sp = spin ?? Math.round(Math.min(14, vel.length() * 1.6) * (Math.random() < 0.5 ? -1 : 1) * 100) / 100;
    const it: GroundItem = { id: id ?? nextId++, w, pos: from.clone(), vel: vel.clone(), grounded: false, mesh, droppedBy: byId, droppedAt: time, spin: sp };
    if (id !== undefined && id >= nextId) nextId = id + 1;
    mesh.position.copy(it.pos);
    this.list.push(it);
    this.onDrop?.(it, ry);
    return it;
  }

  remove(it: GroundItem) {
    const i = this.list.indexOf(it);
    if (i >= 0) { this.list.splice(i, 1); this.onRemove?.(it); }
    this.scene.remove(it.mesh);
    // Mô hình .glb dùng chung hình khối giữa các bản sao: chỉ giải phóng khối tự dựng riêng
    if ((it.mesh as THREE.Mesh).isMesh) (it.mesh as THREE.Mesh).geometry.dispose();
  }

  /** Dọn hết (đầu vòng: máy khách cũng tự dọn, không cần báo từng món). */
  clear() {
    const hooks = this.onRemove;
    this.onRemove = null;
    for (const it of [...this.list]) this.remove(it);
    this.onRemove = hooks;
  }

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
