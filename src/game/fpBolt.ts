import * as THREE from 'three';
import type { WeaponDef } from './weapons';
import { ejectPort } from './shellEject';

/**
 * Tay khoá (cần lên đạn) dựng bằng code cho viewmodel, vì GLB súng không có node bolt.
 * Gắn vào node súng ở mặt phải (−X), ngay trước khe nhả vỏ; khi bắn giật lùi rồi bật về.
 * Mọi kích thước tính theo tỉ lệ chiều dài súng thật (m) rồi quy đổi sang đơn vị node súng.
 */
export interface BoltSpec {
  /** Chiều dài súng thật (m) — để quy đổi tỉ lệ. */
  realLen: number;
  /** Tay khoá nằm trước khe nhả vỏ bao nhiêu (m, thật). */
  ahead: number;
  /** Chĩa ngang ra phải bao nhiêu (m, thật). */
  stick: number;
  /** Quãng lùi khi bắn (m, thật). */
  travel: number;
  /** Cao hơn tâm khe nhả vỏ (m, thật). */
  up: number;
}

/** Súng có tay khoá bên phải chuyển động theo khoá nòng (AK-47, Galil ACE; SG 553 bỏ vì bị ống ngắm che, không thấy). */
export const BOLT_SPECS: Partial<Record<string, BoltSpec>> = {
  ak47: { realLen: 0.88, ahead: 0.045, stick: 0.055, travel: 0.055, up: -0.008 },
  galil: { realLen: 0.98, ahead: 0.045, stick: 0.05, travel: 0.05, up: -0.006 },
};

/** Thời gian chu trình giật (s): lùi rồi bật về. */
export const BOLT_CYCLE = 0.07;
/** Tỉ lệ thời gian dành cho pha lùi trong chu trình. */
export const BOLT_BACK_FRAC = 0.35;

/**
 * Độ lùi chuẩn hoá (0..1) của tay khoá theo thời gian kể từ phát bắn.
 * Hàm thuần — dùng cho test. t < 0 hoặc t ≥ BOLT_CYCLE → 0.
 */
export function boltRecoil(t: number, cycle = BOLT_CYCLE): number {
  if (!(t >= 0) || t >= cycle) return 0;
  const b = cycle * BOLT_BACK_FRAC;
  if (t < b) return Math.sin((t / b) * Math.PI / 2);
  const u = (t - b) / (cycle - b);
  return 1 - u * u * (3 - 2 * u);
}

/** Một tay khoá gắn trên một node súng. */
export class FpBolt {
  /** Nhóm gắn vào node súng (gốc ở vị trí nghỉ). */
  readonly group = new THREE.Group();
  private t = Infinity;
  private rack = 0;
  private travel: number;
  private back: number;
  private rest = new THREE.Vector3();

  /** Dựng tay khoá cho `gun` theo `spec`. Tự gắn vào gun. */
  constructor(gun: THREE.Object3D, def: WeaponDef, spec: BoltSpec) {
    gun.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(gun.matrixWorld).invert();
    const box = new THREE.Box3();
    gun.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !m.name.startsWith('fp_arms')) {
        m.geometry.computeBoundingBox();
        box.union(m.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)));
      }
    });
    const len = Math.max(1e-6, box.max.z - box.min.z);
    const k = len / spec.realLen;
    const port = ejectPort(gun, def);
    const mz = gun.getObjectByName('Muzzle') ?? gun.getObjectByName('Tip');
    const mzZ = mz ? mz.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).z : box.max.z;
    const fwd = mzZ >= port.z ? 1 : -1;
    this.back = -fwd;
    this.travel = spec.travel * k;
    this.rest.set(port.x, port.y + spec.up * k, port.z + fwd * spec.ahead * k);
    this.group.position.copy(this.rest);
    this.group.name = 'FpBolt';

    // Vật liệu: lấy màu kim loại tối giống thân (lấy từ mesh đầu tiên), mặc định thép đen
    let col = new THREE.Color(0x1c1c1e);
    gun.traverse((o) => {
      const m = o as THREE.Mesh;
      const mat = m.isMesh ? (m.material as THREE.MeshStandardMaterial) : null;
      if (mat && mat.color && o.name.toLowerCase().includes('body')) { const c = mat.color.clone(); if (c.getHSL({ h: 0, s: 0, l: 0 }).l < 0.25) col = c; }
    });
    const mat = new THREE.MeshStandardMaterial({ color: col, metalness: 0.85, roughness: 0.4 });
    // Thân cần (thanh dẹt chạy dọc) + núm chĩa ra phải
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.004 * k, 0.008 * k, 0.03 * k), mat);
    rail.position.set(-0.002 * k, 0, 0);
    // Cần chĩa xiên ra phải và lên ~35° để lộ khỏi thân từ góc camera
    const ang = 0.6, L = spec.stick * k, dx = -Math.cos(ang), dy = Math.sin(ang);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0055 * k, 0.0065 * k, L, 12), mat);
    stem.rotation.z = Math.PI / 2 - ang;
    stem.position.set(dx * L / 2, dy * L / 2, fwd * 0.008 * k);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.0095 * k, 14, 10), mat);
    knob.scale.set(1, 1, 1.4);
    knob.position.set(dx * L, dy * L, fwd * 0.008 * k);
    for (const m of [rail, stem, knob]) { m.layers.mask = gun.layers.mask; m.renderOrder = (gun as THREE.Mesh).renderOrder ?? 0; this.group.add(m); }
    gun.add(this.group);
  }

  /** Bắt đầu chu trình giật (gọi mỗi phát bắn; phát mới khởi động lại, không cộng dồn). */
  fire() { this.t = 0; }

  /** Kéo tay khoá bằng tay khi rút/nạp: 0 = nghỉ, 1 = kéo hết về sau. Ghi đè lên giật nếu lớn hơn. */
  setRack(offset: number) { this.rack = Math.min(1, Math.max(0, offset)); }

  /** Độ lùi hiện tại (0..1) — để test/debug. */
  get offset(): number { return Math.max(boltRecoil(this.t), this.rack); }

  /** Cập nhật mỗi khung (không cấp phát). */
  update(dt: number) {
    if (this.t !== Infinity) { this.t += dt; if (this.t >= BOLT_CYCLE) this.t = Infinity; }
    this.group.position.z = this.rest.z + this.back * this.travel * this.offset;
  }

  /** Gỡ khỏi súng và giải phóng geometry/material. */
  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  }
}

/** Tạo tay khoá nếu súng `file` có trong BOLT_SPECS, ngược lại null. */
export function createFpBolt(gun: THREE.Object3D, def: WeaponDef, file: string): FpBolt | null {
  const s = BOLT_SPECS[file];
  return s ? new FpBolt(gun, def, s) : null;
}
