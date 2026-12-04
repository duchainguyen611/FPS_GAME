import * as THREE from 'three';
import { lerp } from '../core/math';
import type { Character, Team } from './character';
import { STAND_H } from './character';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bombParts, merged, weaponParts, type Part } from './meshes';
import type { WeaponId } from './weapons';

/** Màu theo đội: áo chính, quần, đồ trang bị, màu nhận diện (băng tay, sọc mũ). */
const LOOK: Record<Team, { shirt: number; pants: number; gear: number; accent: number }> = {
  blue: { shirt: 0x2b4a7c, pants: 0x434b58, gear: 0x232a33, accent: 0x2f7bff },
  orange: { shirt: 0x8c6c42, pants: 0x6b604d, gear: 0x463f33, accent: 0xff7414 },
};
const SKINS = [0xc99a74, 0xb5835c, 0xd8ab84, 0x9c6e4c];
const BLACK = 0x18191b, BOOT = 0x2a2520, SOLE = 0x121212;

/** Vật liệu nhân vật: PBR nhám như vải, màu theo đỉnh → mỗi phần cơ thể 1 lệnh vẽ. */
export const CHAR_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const rbCache = new Map<string, THREE.BufferGeometry>();

/** Gom các khối bo cạnh (có thể xoay) thành 1 mesh màu theo đỉnh. */
class Body {
  private geos: THREE.BufferGeometry[] = [];
  private col = new THREE.Color();
  box(color: number, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    _m.compose(_a.set(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz)), _b.set(1, 1, 1));
    return this.add(color, w, h, d, _m);
  }
  /** Khối nối 2 điểm (cánh tay, cẳng tay): trục dài theo đoạn a→b. */
  limb(color: number, a: [number, number, number], b: [number, number, number], w: number, h: number, extra = 0.02) {
    _a.set(...a); _b.set(...b);
    const len = _a.distanceTo(_b) + extra;
    const dir = _b.clone().sub(_a).normalize();
    _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    // Giữ mặt trên của khối hướng lên trên (không xoắn)
    const mid = _a.clone().add(_b).multiplyScalar(0.5);
    _m.compose(mid, _q, new THREE.Vector3(1, 1, 1));
    return this.add(color, w, h, len, _m);
  }
  private add(color: number, w: number, h: number, d: number, m: THREE.Matrix4) {
    const key = `${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)}`;
    let base = rbCache.get(key);
    if (!base) {
      // Chỉ bo cạnh các khối lớn (đầu, thân, tay chân); chi tiết nhỏ dùng hộp thường cho nhẹ
      base = Math.min(w, h, d) >= 0.08 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.3) : new THREE.BoxGeometry(w, h, d).toNonIndexed();
      base.deleteAttribute('uv');
      rbCache.set(key, base);
    }
    const g = base.clone().applyMatrix4(m);
    this.col.set(color);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = this.col.r; arr[i * 3 + 1] = this.col.g; arr[i * 3 + 2] = this.col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.geos.push(g);
    return this;
  }
  mesh() {
    const m = new THREE.Mesh(mergeGeometries(this.geos)!, CHAR_MAT);
    m.castShadow = true;
    return m;
  }
}

/** Nhân vật tỉ lệ người: đội Xanh mũ lưỡi trai + tai nghe, đội Cam mũ cối + khăn che mặt. */
export class CharacterModel {
  root = new THREE.Group();
  private body = new THREE.Group();
  private upper = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private vest: THREE.Mesh;
  private gun: THREE.Group;
  private guns = new Map<WeaponId, THREE.Mesh>();
  private shownGun: WeaponId | null = null;
  private backpack: THREE.Mesh;
  muzzle = new THREE.Object3D();
  private phase = 0;
  private deathT = 0;
  private deathSide = 1;

  constructor(team: Team) {
    const L = LOOK[team];
    const skin = SKINS[Math.floor(Math.random() * SKINS.length)];

    // Chân: đùi, gối bảo hộ, ống quyển, giày (gốc ở hông)
    const leg = (holster: boolean) => {
      const b = new Body()
        .box(L.pants, 0.17, 0.42, 0.19, 0, -0.2, 0)
        .box(L.pants, 0.15, 0.36, 0.17, 0, -0.6, 0.005)
        .box(L.gear, 0.135, 0.12, 0.05, 0, -0.43, -0.095)
        .box(BOOT, 0.16, 0.13, 0.27, 0, -0.75, -0.04)
        .box(SOLE, 0.165, 0.035, 0.28, 0, -0.81, -0.04)
        .box(L.pants, 0.18, 0.07, 0.2, 0, -0.005, 0);
      if (holster) b.box(L.gear, 0.06, 0.2, 0.13, 0.11, -0.2, 0.01).box(BLACK, 0.04, 0.08, 0.06, 0.12, -0.08, 0.02);
      return b.mesh();
    };
    this.legL.position.set(-0.1, 0.82, 0);
    this.legR.position.set(0.1, 0.82, 0);
    this.legL.add(leg(false));
    this.legR.add(leg(true));

    this.upper.position.set(0, 0.84, 0);
    const up = new Body()
      // Thân: bụng, ngực, thắt lưng, cổ áo
      .box(L.shirt, 0.36, 0.26, 0.21, 0, 0.19, 0)
      .box(L.shirt, 0.43, 0.3, 0.24, 0, 0.44, 0)
      .box(BLACK, 0.38, 0.06, 0.23, 0, 0.05, 0)
      .box(0x8a7a5a, 0.05, 0.045, 0.02, 0, 0.05, -0.118)
      .box(L.shirt, 0.17, 0.05, 0.17, 0, 0.6, 0)
      // Cổ + đầu (mặt, mũi, tai, mắt)
      .box(skin, 0.1, 0.09, 0.1, 0, 0.65, 0)
      .box(skin, 0.2, 0.24, 0.22, 0, 0.79, 0)
      .box(skin, 0.16, 0.06, 0.18, 0, 0.68, -0.015)
      .box(skin, 0.035, 0.05, 0.035, 0, 0.785, -0.118)
      .box(skin, 0.03, 0.06, 0.05, -0.105, 0.79, 0.01)
      .box(skin, 0.03, 0.06, 0.05, 0.105, 0.79, 0.01)
      .box(0x2a2018, 0.17, 0.02, 0.012, 0, 0.84, -0.112);
    // Tay: vai → khuỷu → bàn tay trên súng (tay phải ở cò, tay trái đỡ ốp)
    const shR: [number, number, number] = [0.23, 0.56, -0.01], elR: [number, number, number] = [0.25, 0.38, -0.2], haR: [number, number, number] = [0.07, 0.45, -0.32];
    const shL: [number, number, number] = [-0.23, 0.56, -0.01], elL: [number, number, number] = [-0.17, 0.4, -0.36], haL: [number, number, number] = [0.02, 0.49, -0.58];
    up.limb(L.shirt, shR, elR, 0.11, 0.11).limb(L.shirt, elR, haR, 0.095, 0.095, -0.05)
      .limb(L.shirt, shL, elL, 0.11, 0.11).limb(L.shirt, elL, haL, 0.095, 0.095, -0.05)
      // Băng tay màu đội (nhận diện từ xa)
      .limb(L.accent, [shR[0], shR[1] - 0.06, shR[2] - 0.03], [shR[0] + 0.005, shR[1] - 0.1, shR[2] - 0.07], 0.12, 0.12)
      .limb(L.accent, [shL[0], shL[1] - 0.06, shL[2] - 0.05], [shL[0] + 0.01, shL[1] - 0.1, shL[2] - 0.1], 0.12, 0.12)
      // Găng tay
      .box(BLACK, 0.08, 0.09, 0.1, haR[0], haR[1], haR[2])
      .box(BLACK, 0.08, 0.08, 0.1, haL[0], haL[1], haL[2]);
    if (team === 'blue') {
      // Mũ lưỡi trai + tai nghe liên lạc + kính râm
      up.box(L.gear, 0.22, 0.08, 0.235, 0, 0.92, 0.005)
        .box(L.gear, 0.19, 0.018, 0.11, 0, 0.885, -0.16, -0.12)
        .box(L.accent, 0.225, 0.02, 0.24, 0, 0.885, 0.005)
        .box(BLACK, 0.035, 0.08, 0.08, -0.115, 0.8, 0.01)
        .box(BLACK, 0.035, 0.08, 0.08, 0.115, 0.8, 0.01)
        .box(BLACK, 0.24, 0.025, 0.04, 0, 0.885, 0.01)
        .box(0x0e0e10, 0.18, 0.035, 0.015, 0, 0.82, -0.116);
    } else {
      // Mũ cối + sọc màu đội + kính bảo hộ + khăn che nửa mặt
      up.box(L.gear, 0.27, 0.13, 0.28, 0, 0.95, 0.005)
        .box(L.gear, 0.29, 0.035, 0.3, 0, 0.895, 0.005)
        .box(L.accent, 0.04, 0.135, 0.285, 0, 0.955, 0.005)
        .box(0x6a7a7f, 0.17, 0.045, 0.02, 0, 0.91, -0.14)
        .box(BLACK, 0.205, 0.1, 0.225, 0, 0.725, -0.002)
        .box(BLACK, 0.11, 0.06, 0.11, 0, 0.66, 0);
    }
    this.upper.add(up.mesh());
    // Áo giáp chịu lực (chỉ hiện khi có giáp): tấm trước/sau, đai hông, túi băng đạn, dây vai, bộ đàm
    const vest = new Body()
      .box(L.gear, 0.4, 0.32, 0.06, 0, 0.42, -0.135)
      .box(L.gear, 0.4, 0.34, 0.06, 0, 0.42, 0.135)
      .box(L.gear, 0.44, 0.13, 0.29, 0, 0.27, 0)
      .box(L.gear, 0.07, 0.04, 0.29, -0.14, 0.6, 0)
      .box(L.gear, 0.07, 0.04, 0.29, 0.14, 0.6, 0);
    for (const x of [-0.12, 0, 0.12]) vest.box(L.gear, 0.1, 0.12, 0.06, x, 0.33, -0.185).box(BLACK, 0.06, 0.03, 0.05, x, 0.4, -0.185);
    vest.box(BLACK, 0.06, 0.13, 0.05, 0.16, 0.5, -0.17).box(BLACK, 0.01, 0.1, 0.01, 0.17, 0.62, -0.17);
    this.vest = vest.mesh();
    this.upper.add(this.vest);
    this.gun = new THREE.Group();
    this.gun.position.set(0.06, 0.52, -0.4);
    this.muzzle.position.set(0, 0.02, -0.55);
    this.gun.add(this.muzzle);
    this.upper.add(this.gun);
    // Bom đeo sau lưng người mang
    this.backpack = merged(bombParts());
    this.backpack.position.set(0, 0.42, 0.2);
    this.backpack.rotation.x = Math.PI / 2;
    this.upper.add(this.backpack);

    this.body.add(this.legL, this.legR, this.upper);
    this.root.add(this.body);
  }

  update(c: Character, alpha: number, dt: number, time = 0) {
    this.root.visible = true;
    this.root.position.lerpVectors(c.prevPos, c.pos, alpha);
    this.root.rotation.y = c.yaw;
    const def = c.weapon.def;
    this.showGun(def.id);
    const long = def.kind === 'rifle' || def.kind === 'sniper' || def.kind === 'shotgun';
    this.muzzle.position.z = def.kind === 'sniper' ? -0.8 : long ? -0.6 : def.kind === 'smg' ? -0.36 : -0.22;
    this.vest.visible = c.armor > 0;
    this.backpack.visible = c.hasBomb && def.kind !== 'bomb';

    if (!c.alive) {
      this.deathT = Math.min(1, this.deathT + dt * 3);
      const t = this.deathT;
      this.body.rotation.set(-Math.PI / 2 * t * 0.98, 0, 0.3 * this.deathSide * t);
      this.body.position.y = 0.15 * t;
      this.legL.rotation.x = this.legR.rotation.x = 0;
      return;
    }
    this.deathT = 0;
    this.body.rotation.set(0, 0, 0);
    this.body.position.y = 0;
    this.deathSide = Math.random() < 0.5 ? -1 : 1;

    // Ngồi: hạ thân, gập chân
    const crouch = c.crouchAmt;
    const s = lerp(1, (c.height()) / STAND_H, 1);
    this.upper.position.y = 0.84 * s - crouch * 0.05;
    this.legL.position.y = this.legR.position.y = 0.82 * s;
    this.legL.scale.y = this.legR.scale.y = s;
    // Bước chân
    const sp = c.hSpeed();
    this.phase += dt * sp * 2.2;
    const swing = Math.min(1, sp / 4) * 0.6 * Math.sin(this.phase);
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    // Nhảy: co chân
    if (!c.onGround) { this.legL.rotation.x = 0.7; this.legR.rotation.x = -0.25; }
    // Nghiêng thân theo góc ngắm
    this.upper.rotation.set(c.pitch * 0.6, 0, 0);
    this.gun.rotation.set(c.pitch * 0.4, 0, 0);
    this.gun.position.set(0.06, 0.52, -0.4);
    const since = time - c.lastShotTime;
    if (c.action) {
      // Đặt / gỡ bom: cúi người, súng hạ xuống
      this.upper.rotation.x = -0.55;
      this.gun.rotation.x = 0.9;
    } else if (c.isReloading(time)) {
      // Nạp đạn: hạ súng, nghiêng băng đạn ra
      const k = Math.sin(Math.min(1, (time % 1.2) / 1.2) * Math.PI);
      this.gun.rotation.x = 0.35 + 0.25 * k;
      this.gun.rotation.z = 0.5 * k;
    } else if (c.weapon.def.kind === 'grenade' && since < 0.45) {
      // Vung tay ném lựu
      const k = since / 0.45;
      this.gun.position.y = 0.52 + 0.35 * Math.sin(k * Math.PI);
      this.gun.rotation.x = -1.6 * (1 - k);
    } else if (since < 0.09 && c.weapon.def.kind !== 'knife') {
      // Giật súng khi bắn
      const k = 1 - since / 0.09;
      this.gun.position.z = -0.4 + 0.05 * k;
      this.gun.rotation.x += 0.08 * k;
      this.upper.rotation.x += 0.03 * k;
    } else if (c.weapon.def.kind === 'knife' && since < 0.3) {
      this.gun.rotation.y = -1.2 * Math.sin((since / 0.3) * Math.PI);
    }
  }

  private showGun(id: WeaponId) {
    if (this.shownGun === id) return;
    if (this.shownGun) this.guns.get(this.shownGun)!.visible = false;
    let m = this.guns.get(id);
    if (!m) {
      m = merged(weaponParts(id) as Part[]);
      if (id === 'bom') m.position.set(0, -0.1, 0.05);
      this.guns.set(id, m);
      this.gun.add(m);
    }
    m.visible = true;
    this.shownGun = id;
  }

  muzzleWorld(out: THREE.Vector3) {
    this.root.updateMatrixWorld(true);
    return this.muzzle.getWorldPosition(out);
  }
}
