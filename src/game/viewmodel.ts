import * as THREE from 'three';
import { clamp } from '../core/math';
import type { Character } from './character';
import { GRENADE_COLOR } from './meshes';
import type { WeaponId } from './weapons';

const geo = new THREE.BoxGeometry(1, 1, 1);
const mats = new Map<number, THREE.MeshLambertMaterial>();
const mat = (color: number) => {
  let m = mats.get(color);
  if (!m) { m = new THREE.MeshLambertMaterial({ color }); mats.set(color, m); }
  return m;
};

function box(color: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, parent: THREE.Object3D) {
  const m = new THREE.Mesh(geo, mat(color));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

const SKIN = 0xd9a77a, METAL = 0x2a2c30, DARK = 0x17181b, WOOD = 0x6b4426, OLIVE = 0x4f5a34;

interface VmGun { g: THREE.Group; muzzle: THREE.Vector3; kick: number }

/** Tay + súng góc nhìn thứ nhất ở góc dưới phải. */
export class ViewModel {
  root = new THREE.Group();
  private guns = new Map<WeaponId, VmGun>();
  private shown: WeaponId | null = null;
  private flash: THREE.Mesh;
  private flashTime = 0;
  private kick = 0;
  private kickVel = 0;
  private bob = 0;
  private swayX = 0;
  private swayY = 0;
  private swing = 0;

  constructor(camera: THREE.Camera, private sleeve: number) {
    camera.add(this.root);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), flashMat);
    this.flash.visible = false;
    this.root.add(this.flash);
  }

  setSleeve(color: number) {
    if (color === this.sleeve) return;
    this.sleeve = color;
    for (const v of this.guns.values()) this.root.remove(v.g);
    this.guns.clear();
    this.shown = null;
  }

  /** Hai tay cầm súng dài (tay trái đỡ ốp, tay phải ở cò). */
  private longArms(g: THREE.Group, frontZ: number) {
    box(SKIN, 0.08, 0.08, 0.14, -0.02, -0.06, frontZ, g);
    box(this.sleeve, 0.1, 0.1, 0.4, -0.1, -0.1, frontZ + 0.27, g).rotation.y = 0.5;
    box(SKIN, 0.08, 0.09, 0.1, 0.02, -0.07, 0.02, g);
    box(this.sleeve, 0.1, 0.1, 0.35, 0.08, -0.12, 0.22, g);
  }
  private pistolArm(g: THREE.Group) {
    box(SKIN, 0.08, 0.09, 0.1, 0, -0.08, 0.02, g);
    box(this.sleeve, 0.1, 0.1, 0.35, 0.03, -0.12, 0.2, g);
  }

  private build(id: WeaponId): VmGun {
    const g = new THREE.Group();
    let muzzle = new THREE.Vector3(0, 0.02, -0.66), kick = 2.6;
    switch (id) {
      case 'daiBang':
        box(METAL, 0.06, 0.09, 0.55, 0, 0, -0.1, g);
        box(METAL, 0.028, 0.028, 0.3, 0, 0.02, -0.5, g);
        box(WOOD, 0.065, 0.07, 0.22, 0, -0.005, -0.3, g);
        box(METAL, 0.05, 0.16, 0.07, 0, -0.11, -0.15, g).rotation.x = 0.25;
        box(WOOD, 0.055, 0.1, 0.2, 0, -0.02, 0.24, g);
        box(METAL, 0.02, 0.04, 0.03, 0, 0.065, -0.58, g);
        this.longArms(g, -0.32);
        g.position.set(0.2, -0.2, -0.56);
        break;
      case 'kimUng':
        box(DARK, 0.06, 0.09, 0.55, 0, 0, -0.1, g);
        box(METAL, 0.026, 0.026, 0.34, 0, 0.02, -0.52, g);
        box(DARK, 0.066, 0.075, 0.24, 0, -0.005, -0.3, g);
        box(DARK, 0.045, 0.15, 0.06, 0, -0.11, -0.13, g).rotation.x = 0.15;
        box(DARK, 0.05, 0.09, 0.2, 0, -0.02, 0.24, g);
        box(DARK, 0.03, 0.05, 0.16, 0, 0.075, -0.06, g);
        this.longArms(g, -0.32);
        g.position.set(0.2, -0.2, -0.56);
        muzzle = new THREE.Vector3(0, 0.02, -0.7);
        kick = 2.2;
        break;
      case 'chimSe':
        box(DARK, 0.055, 0.085, 0.34, 0, 0, -0.06, g);
        box(METAL, 0.026, 0.026, 0.12, 0, 0.015, -0.28, g);
        box(DARK, 0.04, 0.2, 0.05, 0, -0.13, -0.07, g);
        box(DARK, 0.03, 0.05, 0.16, 0, -0.01, 0.17, g);
        this.longArms(g, -0.2);
        g.position.set(0.19, -0.19, -0.5);
        muzzle = new THREE.Vector3(0, 0.015, -0.36);
        kick = 1.8;
        break;
      case 'buaTa':
        box(METAL, 0.06, 0.08, 0.5, 0, 0, -0.14, g);
        box(METAL, 0.035, 0.035, 0.36, 0, -0.045, -0.4, g);
        box(WOOD, 0.07, 0.07, 0.18, 0, -0.04, -0.3, g);
        box(WOOD, 0.055, 0.11, 0.24, 0, -0.03, 0.24, g);
        this.longArms(g, -0.3);
        g.position.set(0.2, -0.2, -0.56);
        muzzle = new THREE.Vector3(0, 0.0, -0.62);
        kick = 5;
        break;
      case 'dieuHau':
        box(OLIVE, 0.07, 0.1, 0.6, 0, 0, -0.08, g);
        box(METAL, 0.03, 0.03, 0.44, 0, 0.015, -0.6, g);
        box(DARK, 0.055, 0.055, 0.3, 0, 0.09, -0.08, g);
        box(DARK, 0.07, 0.07, 0.04, 0, 0.09, -0.24, g);
        box(OLIVE, 0.06, 0.13, 0.24, 0, -0.03, 0.3, g);
        box(DARK, 0.04, 0.12, 0.06, 0, -0.1, -0.05, g);
        this.longArms(g, -0.3);
        g.position.set(0.2, -0.21, -0.56);
        muzzle = new THREE.Vector3(0, 0.015, -0.84);
        kick = 5.5;
        break;
      case 'hoMang':
        box(0x9a9ea4, 0.055, 0.085, 0.24, 0, 0, -0.09, g);
        box(DARK, 0.045, 0.11, 0.06, 0, -0.08, -0.01, g).rotation.x = 0.2;
        this.pistolArm(g);
        g.position.set(0.16, -0.17, -0.5);
        muzzle = new THREE.Vector3(0, 0.01, -0.23);
        kick = 5;
        break;
      case 'ongVoVe':
      case 'sonCa':
        box(METAL, 0.045, 0.07, 0.2, 0, 0, -0.08, g);
        box(METAL, 0.04, 0.1, 0.05, 0, -0.07, -0.01, g).rotation.x = 0.2;
        if (id === 'sonCa') box(DARK, 0.036, 0.036, 0.14, 0, 0.012, -0.25, g);
        this.pistolArm(g);
        g.position.set(0.16, -0.17, -0.5);
        muzzle = new THREE.Vector3(0, 0.01, id === 'sonCa' ? -0.33 : -0.2);
        kick = 2.6;
        break;
      case 'dao':
        box(0xc4c8cc, 0.012, 0.05, 0.22, 0, 0.02, -0.14, g);
        box(0x1e1e1e, 0.03, 0.04, 0.11, 0, 0, 0.02, g);
        box(SKIN, 0.08, 0.09, 0.1, 0, -0.03, 0.04, g);
        box(this.sleeve, 0.1, 0.1, 0.35, 0.03, -0.08, 0.22, g);
        g.position.set(0.2, -0.18, -0.48);
        g.rotation.set(0.3, 0.2, -0.3);
        break;
      case 'bom':
        box(0xb08a52, 0.26, 0.1, 0.17, 0, 0, -0.06, g);
        box(0x3a3a3a, 0.13, 0.03, 0.1, -0.03, 0.06, -0.06, g);
        box(0x1a1a1a, 0.06, 0.02, 0.04, 0.08, 0.06, -0.1, g);
        box(0xc23b2e, 0.27, 0.015, 0.02, 0, 0.03, 0.0, g);
        box(SKIN, 0.08, 0.08, 0.1, -0.16, -0.03, -0.04, g);
        box(SKIN, 0.08, 0.08, 0.1, 0.15, -0.03, -0.04, g);
        box(this.sleeve, 0.1, 0.1, 0.35, 0.2, -0.08, 0.15, g);
        box(this.sleeve, 0.1, 0.1, 0.35, -0.2, -0.08, 0.15, g);
        g.position.set(0.06, -0.24, -0.46);
        break;
      default: {
        // Lựu đạn
        const c = GRENADE_COLOR[id] ?? OLIVE;
        box(c, 0.07, 0.1, 0.07, 0, 0.03, -0.06, g);
        box(0x999999, 0.04, 0.03, 0.04, 0, 0.095, -0.06, g);
        box(0xbbbbbb, 0.01, 0.06, 0.03, 0.035, 0.07, -0.04, g);
        this.pistolArm(g);
        g.position.set(0.17, -0.18, -0.46);
      }
    }
    this.root.add(g);
    return { g, muzzle: muzzle.add(g.position), kick };
  }

  onShot() {
    const v = this.shown ? this.guns.get(this.shown) : null;
    this.kickVel += v?.kick ?? 2.6;
    this.flashTime = 0.05;
    this.flash.rotation.z = Math.random() * Math.PI;
    this.swing = 1;
  }

  /** Dựng sẵn mọi súng (hiện tạm) để biên dịch shader trước khi vào trận. */
  prebuild(ids: WeaponId[]) {
    for (const id of ids) if (!this.guns.has(id)) this.guns.set(id, this.build(id));
    for (const v of this.guns.values()) v.g.visible = true;
  }
  hideAll() {
    for (const [id, v] of this.guns) v.g.visible = id === this.shown;
  }

  update(c: Character, dt: number, time: number, mouseDX: number, mouseDY: number) {
    const def = c.weapon.def;
    if (this.shown !== def.id) {
      if (this.shown) this.guns.get(this.shown)!.g.visible = false;
      let v = this.guns.get(def.id);
      if (!v) { v = this.build(def.id); this.guns.set(def.id, v); }
      v.g.visible = true;
      this.shown = def.id;
    }
    const v = this.guns.get(def.id)!;
    const kind = def.kind;

    // Lò xo giật lùi (chia bước nhỏ để lò xo ổn định khi khung hình chậm)
    for (let left = dt; left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      this.kickVel += (-this.kick * 180 - this.kickVel * 22) * h;
      this.kick += this.kickVel * h;
    }
    // Lắc khi chạy
    const sp = c.onGround ? c.hSpeed() : 0;
    this.bob += dt * sp * 1.7;
    const bobAmt = clamp(sp / 5.5, 0, 1);
    // Lắc theo chuột
    this.swayX += (clamp(-mouseDX * 0.0006, -0.04, 0.04) - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (clamp(mouseDY * 0.0006, -0.04, 0.04) - this.swayY) * Math.min(1, dt * 10);

    // Rút súng / nạp đạn / đặt bom: hạ súng xuống
    let lower = 0;
    if (time < c.drawEnd) lower = clamp((c.drawEnd - time) / def.drawTime, 0, 1);
    if (c.isReloading(time)) {
      const t = def.shellReload ? 0.5 : 1 - (c.reloadEnd - time) / def.reloadTime;
      lower = Math.sin(clamp(t, 0, 1) * Math.PI) * 0.7;
    }
    if (c.action) lower = 0.5;
    if (c.pinPulled) lower = -0.15;
    this.root.position.set(
      this.swayX + Math.sin(this.bob) * 0.012 * bobAmt,
      this.swayY - Math.abs(Math.cos(this.bob)) * 0.01 * bobAmt - lower * 0.25,
      this.kick * 0.06,
    );
    this.root.rotation.set(this.kick * 0.12 - lower * 0.6, 0, -lower * 0.4);
    this.swing = Math.max(0, this.swing - dt * 5);
    if (kind === 'knife') v.g.rotation.set(0.3 - this.swing * 0.9, 0.2 + this.swing * 0.8, -0.3);
    if (kind === 'grenade') v.g.rotation.set(-this.swing * 1.4, 0, 0);
    // Lửa đầu nòng
    this.flashTime -= dt;
    const gun = def.slot === 'primary' || def.slot === 'secondary';
    this.flash.visible = this.flashTime > 0 && gun && def.id !== 'sonCa';
    this.flash.position.copy(v.muzzle);
  }
}
