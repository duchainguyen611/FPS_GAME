import * as THREE from 'three';

/**
 * Chỗ đặt súng dài trên người nhân vật góc nhìn thứ ba (người dùng 2026-12-29: "phần sau súng kẹp ở thân với tay phải,
 * không xuyên qua người"). Clip gốc đặt súng giữa ngực nên báng đâm xuyên thân, lòi ra sau lưng.
 *
 * - Súng có báng dài: dời ngang sang phải cho báng lướt sát sườn, hạ xuống dưới nách; tay phải vòng ra ngoài kẹp lại.
 * - Súng đuôi ngắn (MP5, MP7, P90…): đẩy ra trước vừa đủ cho đuôi súng tì mặt trước ngực.
 * Hệ xương Chest: +Z trước mặt, bên phải người là −X. Hệ súng: nòng +Z, lên +Y.
 */
export const TP_SEAT = {
  /**
   * Nửa bề ngang, nửa bề dày thân quanh xương Chest, độ bo góc, và mặt trước ngực cho súng đuôi ngắn (m): đặc nhiệm tính cả áo giáp,
   * khủng bố chỉ có áo (FIT.chest trong bodyTouchup.ts).
   */
  torso: {
    police: { x: 0.185, z: 0.108, round: 0.035, front: 0.118 },
    thief: { x: 0.169, z: 0.098, round: 0.035, front: 0.1 },
  },
  /** Báng ép vào sườn bao nhiêu (m) cho ra dáng kẹp. */
  press: 0.004,
  /** Phần sau tay cầm ngắn hơn mức này (m): tì ngực thay vì kẹp nách. */
  shortRear: 0.25,
  /** Mặt trên của báng không cao hơn mức này (m, trục Y xương Chest) để lọt dưới nách. */
  armpit: 0.075,
  maxSide: 0.26, maxDrop: 0.12, maxPush: 0.25,
  /** Khuỷu tay phải khi kẹp súng: hướng ra ngoài, hơi xuống, hơi ra trước (hệ xương Chest) — vòng ngoài thân súng. */
  elbow: [-1, -0.35, 0.2] as const,
  /** Tay trái được lùi trên ốp bao nhiêu phần trước khi kéo cả khẩu về phía người. */
  slideFirst: 0.8,
} as const;

/** Cỡ thân của một phe. */
export type Torso = Record<'x' | 'z' | 'round' | 'front', number>;

/** Phần súng nằm sau tay cầm (hệ gốc súng, m): đuôi ở `z`, nửa bề ngang, mặt trên. */
export interface GunRear { z: number; halfW: number; top: number }

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _v = new THREE.Vector3();
/** Đo phần sau của khẩu súng từ hình khối. */
export function measureRear(gun: THREE.Object3D): GunRear {
  gun.updateWorldMatrix(true, true);
  _inv.copy(gun.matrixWorld).invert();
  const r: GunRear = { z: 0, halfW: 0, top: 0 };
  gun.traverse((o) => {
    const p = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).geometry.getAttribute('position') : null;
    if (!p) return;
    _m.multiplyMatrices(_inv, o.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(_m);
      r.z = Math.min(r.z, _v.z);
      if (_v.z > -0.1) continue;
      r.halfW = Math.max(r.halfW, Math.abs(_v.x));
      r.top = Math.max(r.top, _v.y);
    }
  });
  return r;
}

const _p = new THREE.Vector3(), _ax = new THREE.Vector3(), _side = new THREE.Vector3(), _up = new THREE.Vector3(), _butt = new THREE.Vector3();
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/**
 * Độ dời của súng (hệ gốc súng, m) để không xuyên người. `inChest`: ma trận súng trong hệ xương Chest ở chỗ gắn của clip.
 */
export function seatOffset(inChest: THREE.Matrix4, rear: GunRear, out: THREE.Vector3, T: Torso = TP_SEAT.torso.police): THREE.Vector3 {
  const S = TP_SEAT;
  _p.setFromMatrixPosition(inChest);
  _ax.set(0, 0, 1).transformDirection(inChest);
  _butt.copy(_p).addScaledVector(_ax, rear.z);
  out.set(0, 0, 0);
  if (-rear.z <= S.shortRear) {
    // Đuôi súng có bề dày: súng chếch thì góc của nó lùi sâu hơn trục (ngồi thì ngực chúi, nòng chếch lên so với ngực)
    const corner = Math.max(0, _ax.y) * rear.top + Math.abs(_ax.x) * rear.halfW;
    out.z = clamp((T.front + corner - _butt.z) / Math.max(0.5, _ax.z), 0, S.maxPush);
    return out;
  }
  // Pháp tuyến ngang của trục súng, hướng ra bên phải người
  const h = Math.hypot(_ax.x, _ax.z) || 1, nx = -_ax.z / h, nz = _ax.x / h;
  const edge = (T.x - T.round) * Math.abs(nx) + (T.z - T.round) * Math.abs(nz) + T.round;
  _side.set(-1, 0, 0).transformDirection(inChest);
  const along = Math.max(0.5, _side.x * nx + _side.z * nz);
  // Súng nghiêng vào người (nạp đạn): nóc súng gần thân hơn trục
  _up.set(0, 1, 0).transformDirection(inChest);
  const tip = Math.max(0, -(_up.x * nx + _up.z * nz)) * rear.top;
  out.x = -clamp((edge + rear.halfW + tip - S.press - (_p.x * nx + _p.z * nz)) / along, 0, S.maxSide);
  // Độ cao mặt trên của báng ở ngang vai (z = 0 của xương Chest)
  const at = _p.y - _ax.y * (_p.z / Math.max(0.5, _ax.z)) + rear.top;
  out.y = -clamp(at - S.armpit, 0, S.maxDrop);
  return out;
}
