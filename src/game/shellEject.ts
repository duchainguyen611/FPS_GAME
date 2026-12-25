import * as THREE from 'three';
import type { WeaponDef } from './weapons';

/** Số vỏ đạn tối đa cùng lúc trên tay súng (mỗi loại vỏ). Vượt thì dùng lại vỏ cũ nhất. */
export const SHELL_MAX = 24;
/** Thời gian sống của một vỏ đạn (giây) — co nhỏ dần trong 30% cuối rồi biến mất. */
export const SHELL_LIFE = 0.8;
/** Trọng lực kéo vỏ đạn xuống (m/s², trong không gian camera tay súng). */
export const SHELL_GRAVITY = 6;
/** Tốc độ văng sang phải / lên trên / ra sau (m/s), mỗi phát cộng thêm ±20% ngẫu nhiên. */
export const SHELL_SPEED = { right: 0.45, up: 0.35, back: 0.1 };
/** Tốc độ xoay của vỏ đạn (rad/s). */
export const SHELL_SPIN = 22;
/** Khoảng lùi từ đầu nòng về cửa nhả vỏ theo trục nòng (m), theo loại súng. */
export const SHELL_PORT_BACK: Partial<Record<WeaponDef['kind'], number>> = {
  pistol: 0.13, smg: 0.24, rifle: 0.36, sniper: 0.46, shotgun: 0.34,
};
/** Vỏ đạn bắn tỉa/súng trường dài hơn, súng lục ngắn hơn (nhân chiều dài). */
const LEN_SCALE: Partial<Record<WeaponDef['kind'], number>> = { pistol: 0.7, smg: 0.75, rifle: 1, sniper: 1.3 };

interface Shell { t: number; p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: number }

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

/** Một nhóm vỏ cùng hình dạng: InstancedMesh cố định, không tạo geometry/vật liệu khi bắn. */
class ShellPool {
  readonly mesh: THREE.InstancedMesh;
  private shells: Shell[] = [];
  private next = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(geo, mat, SHELL_MAX);
    this.mesh.frustumCulled = false;
    // Luôn vẽ đủ SHELL_MAX bản (bản chưa dùng co về 0) để shader biên dịch ngay lần vẽ tay súng đầu tiên, không khựng lúc bắn
    for (let i = 0; i < SHELL_MAX; i++) {
      this.mesh.setMatrixAt(i, _zero);
      this.shells.push({ t: SHELL_LIFE, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1 });
    }
  }
  spawn(pos: THREE.Vector3, vel: THREE.Vector3, len: number) {
    const s = this.shells[this.next];
    this.next = (this.next + 1) % SHELL_MAX;
    s.t = 0; s.p.copy(pos); s.v.copy(vel); s.s = len;
    s.r.set(0, 0, Math.PI / 2 + (Math.random() - 0.5) * 0.4);   // nằm ngang, dọc theo trục phải
    s.w.set((Math.random() - 0.5) * SHELL_SPIN, (Math.random() - 0.5) * SHELL_SPIN * 0.5, SHELL_SPIN * (0.7 + Math.random() * 0.6));
  }
  clear() {
    for (let i = 0; i < SHELL_MAX; i++) { this.shells[i].t = SHELL_LIFE; this.mesh.setMatrixAt(i, _zero); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  update(dt: number) {
    for (let i = 0; i < SHELL_MAX; i++) {
      const s = this.shells[i];
      if (s.t >= SHELL_LIFE) { this.mesh.setMatrixAt(i, _zero); continue; }
      s.t += dt;
      s.v.y -= SHELL_GRAVITY * dt;
      s.p.addScaledVector(s.v, dt);
      s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; s.r.z += s.w.z * dt;
      const fade = Math.min(1, (SHELL_LIFE - s.t) / (SHELL_LIFE * 0.3));
      const k = Math.max(0, fade);
      _m.compose(s.p, _q.setFromEuler(s.r), _s.set(k, k * s.s, k));
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/**
 * Vỏ đạn văng ra khi bắn ở góc nhìn thứ nhất (kiểu CS:GO): vỏ đồng cho súng thường, vỏ đỏ to hơn cho shotgun.
 * Gắn vào camera tay súng; vị trí cửa nhả vỏ ước lượng = đầu nòng lùi theo trục nòng một đoạn theo loại súng.
 */
export class ShellEjector {
  readonly group = new THREE.Group();
  private brass: ShellPool;
  private red: ShellPool;
  constructor() {
    this.group.name = 'ShellEject';
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc8962e, metalness: 0.85, roughness: 0.3 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xa3161a, metalness: 0.1, roughness: 0.55 });
    this.brass = new ShellPool(new THREE.CylinderGeometry(0.0045, 0.0045, 0.03, 8), brassMat);
    this.red = new ShellPool(new THREE.CylinderGeometry(0.008, 0.008, 0.045, 8), redMat);
    this.group.add(this.brass.mesh, this.red.mesh);
  }

  /** Có văng vỏ cho loại vũ khí này không (dao, lựu, bom thì không). */
  static ejects(def: WeaponDef): boolean { return SHELL_PORT_BACK[def.kind] !== undefined; }

  /**
   * Văng một vỏ. `muzzle`, `barrelDir`: đầu nòng và hướng nòng trong toạ độ của `group.parent`.
   */
  eject(def: WeaponDef, muzzle: THREE.Vector3, barrelDir: THREE.Vector3) {
    const back = SHELL_PORT_BACK[def.kind];
    if (back === undefined) return;
    const pos = muzzle.clone().addScaledVector(barrelDir, -back);
    pos.x += 0.012; pos.y += 0.018;
    const j = () => 0.8 + Math.random() * 0.4;
    const vel = new THREE.Vector3(SHELL_SPEED.right * j(), SHELL_SPEED.up * j(), SHELL_SPEED.back * j());
    if (def.kind === 'shotgun') this.red.spawn(pos, vel, 1);
    else this.brass.spawn(pos, vel, LEN_SCALE[def.kind] ?? 1);
  }

  /** Văng một vỏ tại `pos` (toạ độ của `group.parent`) — cửa nhả vỏ thật trên thân súng (xem ejectPort). */
  ejectAt(def: WeaponDef, pos: THREE.Vector3) {
    if (SHELL_PORT_BACK[def.kind] === undefined) return;
    const j = () => 0.8 + Math.random() * 0.4;
    const vel = new THREE.Vector3(SHELL_SPEED.right * j(), SHELL_SPEED.up * j(), SHELL_SPEED.back * j());
    if (def.kind === 'shotgun') this.red.spawn(pos, vel, 1);
    else this.brass.spawn(pos, vel, LEN_SCALE[def.kind] ?? 1);
  }

  update(dt: number) { this.brass.update(dt); this.red.update(dt); }
  /** Bỏ mọi vỏ đang bay ngay (tay súng vừa cất: chết, hoá quái vật, đổi người xem). */
  clear() { this.brass.clear(); this.red.clear(); }
}

/** Cửa nhả vỏ nằm cách đầu trước của thân súng (theo chiều dài cả khẩu) bao nhiêu phần, theo loại súng. */
export const SHELL_PORT_FRAC: Partial<Record<WeaponDef['kind'], number>> = { pistol: 0.4, smg: 0.5, rifle: 0.55, sniper: 0.55, shotgun: 0.5 };
/** Cửa nhả vỏ cao hơn trục nòng (m). */
export const SHELL_PORT_UP = 0.012;
const _portCache = new WeakMap<THREE.Object3D, THREE.Vector3>();
/**
 * Cửa nhả vỏ trong hệ súng (+Z nòng, +X trái, +Y lên): ở mặt PHẢI, ngay dưới nóc thân súng tại chỗ SHELL_PORT_FRAC. Dò nóc
 * thân bằng tia chiếu từ trên xuống (một lần mỗi khẩu, lưu lại). Cửa nhả vỏ nằm trên thân súng chứ không lơ lửng.
 */
export function ejectPort(gun: THREE.Object3D, def: WeaponDef): THREE.Vector3 {
  const hit = _portCache.get(gun);
  if (hit) return hit;
  gun.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(gun.matrixWorld).invert();
  const box = new THREE.Box3();
  const meshes: THREE.Mesh[] = [];
  gun.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !m.name.startsWith('fp_arms')) meshes.push(m); });
  for (const m of meshes) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))); }
  const z = box.max.z - (box.max.z - box.min.z) * (SHELL_PORT_FRAC[def.kind] ?? 0.5);
  // Độ cao trục nòng (node Muzzle) — không dò nóc từ trên xuống vì sẽ trúng ống ngắm; cửa nhả vỏ ngay trên trục nòng
  const mz = gun.getObjectByName('Muzzle') ?? gun.getObjectByName('Tip');
  const boreY = mz ? mz.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).y : (box.min.y + box.max.y) / 2;
  const y = boreY + SHELL_PORT_UP;
  // Mặt phải thân súng ở độ cao đó: chiếu tia từ bên phải (−X) vào
  const rc = new THREE.Raycaster();
  rc.set(new THREE.Vector3(box.min.x - 0.1, y, z).applyMatrix4(gun.matrixWorld), new THREE.Vector3(1, 0, 0).transformDirection(gun.matrixWorld));
  const h = rc.intersectObjects(meshes, false)[0];
  const x = h ? h.point.applyMatrix4(inv).x : Math.max(box.min.x, -0.012);
  const p = new THREE.Vector3(x - 0.004, y, z);
  _portCache.set(gun, p);
  return p;
}
