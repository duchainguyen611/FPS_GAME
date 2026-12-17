import * as THREE from 'three';
import { moveCharacter, type AABB } from '../world/collision';
import type { WeaponState } from './character';
import { weaponObject } from './meshes';
import { showSuppressor } from './assets';

/**
 * Tự nhặt đồ khi đi qua (mét / giây). Bom: phe Tấn công đi gần là nhặt, không cần bấm E (bấm E nhặt được tới 2 m).
 * Súng: chỉ khi ô đó trống, bán kính hẹp để không vô tình nhặt. regrabDelay: đồ mình vừa vứt chưa tự nhặt lại ngay.
 */
export const AUTO_PICKUP = { bombRadius: 1.6, gunRadius: 0.9, regrabDelay: 1.5 };
/**
 * Người cầm bom chết: bom văng sang ngang cạnh xác (xác ngã ngửa / úp theo trục trước–sau, bom rơi trước mặt thì bị
 * xác đè lên — người dùng 2026-12-13). `side`: cách thân (m) lúc thả, `speed`: vận tốc văng ngang (m/s), `up`: hất lên.
 */
export const DEATH_BOMB_DROP = { side: 0.8, speed: 1.2, up: 1.0 };

/**
 * Chỗ đặt bom đầu vòng: trước mặt cả đội Tấn công — cách hàng người đứng đầu tiên `ahead` mét theo hướng cả đội nhìn,
 * ngang giữa đội (4 m: nhìn thẳng là thấy, gần hơn thì bom nằm dưới mép khung nhìn). Chỗ đó vướng vật thì lùi dần từng `step` mét (tệ nhất là giữa đội như cũ).
 */
export const BOMB_SPAWN = { ahead: 4, step: 0.5 };

/**
 * Điểm đặt bom đầu vòng (BOMB_SPAWN). spawns: chỗ xuất phát phe Công; yaw: hướng cả đội nhìn lúc đầu vòng
 * (phía trước = (−sin yaw, −cos yaw)); free(x, z, y): đứng được ở đó không.
 */
export function bombSpawnPoint(spawns: { x: number; z: number; y?: number }[], yaw: number, free: (x: number, z: number, y: number) => boolean, cfg = BOMB_SPAWN) {
  const n = spawns.length;
  const cx = spawns.reduce((s, q) => s + q.x, 0) / n, cz = spawns.reduce((s, q) => s + q.z, 0) / n;
  const y = spawns.reduce((s, q) => s + (q.y ?? 0), 0) / n;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  // Người đứng trên cùng theo hướng nhìn: bom phải nằm trước cả người này
  const front = Math.max(...spawns.map((q) => (q.x - cx) * fx + (q.z - cz) * fz));
  for (let d = front + cfg.ahead; d > 0; d -= cfg.step) {
    const x = cx + fx * d, z = cz + fz * d;
    if (free(x, z, y)) return { x, y, z };
  }
  return { x: cx, y, z: cz };
}

/**
 * Hướng cả đội nhìn lúc đầu vòng: từ giữa chỗ xuất phát của mình về phía chỗ xuất phát đội kia,
 * làm tròn về 1 trong 4 hướng chính (Bắc/Nam/Đông/Tây) cho thẳng phố. Cùng quy ước yaw với bombSpawnPoint.
 */
export function spawnYaw(own: { x: number; z: number }[], foe: { x: number; z: number }[]) {
  const mid = (s: { x: number; z: number }[]) => ({
    x: s.reduce((a, q) => a + q.x, 0) / s.length, z: s.reduce((a, q) => a + q.z, 0) / s.length,
  });
  const a = mid(own), b = mid(foe);
  const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
  const q = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2);
  return Math.abs(q) < 1e-9 ? 0 : q;
}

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
    showSuppressor(mesh, w.def.id, w.suppressorOff);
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
