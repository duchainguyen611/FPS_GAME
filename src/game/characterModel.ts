import * as THREE from 'three';
import { lerp } from '../core/math';
import type { Character, Team } from './character';
import { STAND_H } from './character';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bombParts, merged, weaponParts, type Part } from './meshes';
import type { WeaponId } from './weapons';

import { TEAM_LOOK as LOOK, type Appearance } from './appearance';
const BLACK = 0x18191b, BOOT = 0x2a2520, SOLE = 0x121212, KNEE = 0x6f747b;
const MASK = 0x1c1d20, LENS = 0x7d93a0, SHEMAGH = 0x8d8a68, SHEMAGH_D = 0x5e5c45;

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

  constructor(team: Team, look: Appearance) {
    const L = LOOK[team];
    const skin = look.skin;

    // Chân: đùi, gối bảo hộ, ống quyển, giày (gốc ở hông)
    const operator = team === 'blue';
    const leg = (holster: boolean, side: number) => {
      const b = new Body()
        .box(L.pants, 0.17, 0.42, 0.19, 0, -0.2, 0)
        .box(L.pants, 0.15, 0.36, 0.17, 0, -0.6, 0.005)
        // Đệm gối: vỏ cứng xám + đai
        .box(KNEE, 0.14, 0.13, 0.06, 0, -0.43, -0.098)
        .box(BLACK, 0.16, 0.03, 0.18, 0, -0.43, 0.005)
        .box(BOOT, 0.16, 0.13, 0.27, 0, -0.75, -0.04)
        .box(SOLE, 0.165, 0.035, 0.28, 0, -0.81, -0.04)
        .box(L.pants, 0.18, 0.07, 0.2, 0, -0.005, 0);
      if (operator) {
        // Dây đai đùi (đai treo) ô liu
        b.box(L.gear, 0.182, 0.035, 0.2, 0, -0.08, 0).box(L.gear, 0.182, 0.035, 0.2, 0, -0.28, 0)
          .box(L.gear, 0.035, 0.24, 0.02, side * 0.05, -0.17, -0.1);
        if (holster) b.box(L.gear, 0.07, 0.17, 0.12, 0.12, -0.2, 0.0).box(L.gear, 0.05, 0.07, 0.06, 0.13, -0.08, 0.02);
      } else if (holster) {
        // Bao súng đùi treo thấp + 2 dây quấn đùi
        b.box(L.gear, 0.07, 0.22, 0.13, 0.115, -0.22, 0.01).box(BLACK, 0.045, 0.08, 0.06, 0.125, -0.08, 0.02)
          .box(L.gear, 0.182, 0.03, 0.2, 0, -0.17, 0).box(L.gear, 0.182, 0.03, 0.2, 0, -0.3, 0);
      }
      return b.mesh();
    };
    this.legL.position.set(-0.1, 0.82, 0);
    this.legR.position.set(0.1, 0.82, 0);
    this.legL.add(leg(false, -1));
    this.legR.add(leg(true, 1));

    this.upper.position.set(0, 0.84, 0);
    const up = new Body()
      // Thân: bụng, ngực, thắt lưng, cổ áo
      .box(L.shirt, 0.36, 0.26, 0.21, 0, 0.19, 0)
      .box(L.shirt, 0.43, 0.3, 0.24, 0, 0.44, 0)
      .box(team === 'orange' ? L.gear : BLACK, 0.38, 0.06, 0.23, 0, 0.05, 0)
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
    const fore = team === 'orange' ? skin : L.shirt;
    up.limb(L.shirt, shR, elR, 0.11, 0.11).limb(fore, elR, haR, 0.085, 0.085, -0.05)
      .limb(L.shirt, shL, elL, 0.11, 0.11).limb(fore, elL, haL, 0.085, 0.085, -0.05);
    if (team === 'orange') {
      // Vòng tay áo xắn lên ở khuỷu
      up.box(L.shirt, 0.125, 0.125, 0.07, elR[0], elR[1], elR[2]).box(L.shirt, 0.125, 0.125, 0.07, elL[0], elL[1], elL[2]);
    } else {
      // Túi nhỏ trên bắp tay
      up.box(L.gear, 0.03, 0.07, 0.07, shR[0] + 0.07, shR[1] - 0.1, shR[2] - 0.06).box(L.gear, 0.03, 0.07, 0.07, shL[0] - 0.07, shL[1] - 0.1, shL[2] - 0.06);
    }
    up
      // Băng tay màu đội (nhận diện từ xa)
      .limb(L.accent, [shR[0], shR[1] - 0.06, shR[2] - 0.03], [shR[0] + 0.005, shR[1] - 0.1, shR[2] - 0.07], 0.12, 0.12)
      .limb(L.accent, [shL[0], shL[1] - 0.06, shL[2] - 0.05], [shL[0] + 0.01, shL[1] - 0.1, shL[2] - 0.1], 0.12, 0.12)
      // Găng tay
      .box(BLACK, 0.08, 0.09, 0.1, haR[0], haR[1], haR[2])
      .box(BLACK, 0.08, 0.08, 0.1, haL[0], haL[1], haL[2]);
    CharacterModel.dressHead(up, look, L);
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
    // Túi phụ hai bên sườn + túi phẳng phía trên ngực + nắp túi đạn sẫm
    vest.box(L.gear, 0.06, 0.14, 0.12, -0.235, 0.36, -0.02).box(L.gear, 0.06, 0.14, 0.12, 0.235, 0.36, -0.02)
      .box(L.gear, 0.26, 0.08, 0.04, 0, 0.52, -0.175);
    for (const x of [-0.12, 0, 0.12]) vest.box(0x3c4229, 0.1, 0.025, 0.065, x, 0.39, -0.186);
    this.vest = vest.mesh();
    this.upper.add(this.vest);
    this.gun = new THREE.Group();
    this.gun.position.set(0.06, 0.52, -0.4);
    this.muzzle.position.set(0, 0.02, -0.55);
    this.gun.add(this.muzzle);
    this.upper.add(this.gun);
    // Bom đeo sau lưng người mang
    this.backpack = merged(bombParts());
    this.backpack.position.y = 0.42;
    this.backpack.rotation.x = Math.PI / 2;
    this.upper.add(this.backpack);

    this.body.add(this.legL, this.legR, this.upper);
    this.root.add(this.body);
  }

  /** Tóc, mũ, phụ kiện mặt theo ngoại hình riêng (đầu: tâm y 0,79, đỉnh 0,91, mặt hướng -z). */
  private static dressHead(up: Body, a: Appearance, L: { gear: number; accent: number }) {
    const h = a.hair;
    const covered = a.head === 'helmet' || a.head === 'beanie' || a.head === 'hood' || a.face === 'shemagh';
    // Tóc
    if (!covered) {
      if (a.hairStyle === 'short' || a.hairStyle === 'long' || a.hairStyle === 'bun') {
        up.box(h, 0.21, 0.05, 0.23, 0, 0.925, 0.005).box(h, 0.21, 0.12, 0.035, 0, 0.86, 0.11);
      }
      if (a.hairStyle === 'buzz') up.box(h, 0.205, 0.022, 0.225, 0, 0.918, 0.002);
      if (a.hairStyle === 'mohawk') up.box(h, 0.05, 0.08, 0.22, 0, 0.95, 0.01);
      if (a.hairStyle === 'bun') up.box(h, 0.08, 0.075, 0.08, 0, 0.955, 0.1);
    }
    if (a.hairStyle === 'long') up.box(h, 0.21, 0.24, 0.05, 0, 0.79, 0.105).box(h, 0.025, 0.16, 0.12, -0.105, 0.82, 0.045).box(h, 0.025, 0.16, 0.12, 0.105, 0.82, 0.045);
    // Mũ trùm kín đầu (balaclava)
    if (a.head === 'hood') up.box(MASK, 0.214, 0.25, 0.236, 0, 0.795, 0.004).box(MASK, 0.12, 0.08, 0.12, 0, 0.66, 0);
    // Mặt nạ phòng độc: ốp cao su che mặt, 2 mắt kính tròn, hộp lọc phía trước, đai sau đầu
    if (a.face === 'gasmask') {
      up.box(MASK, 0.2, 0.2, 0.07, 0, 0.775, -0.095)
        .box(MASK, 0.215, 0.035, 0.235, 0, 0.84, 0.004).box(MASK, 0.215, 0.03, 0.235, 0, 0.74, 0.004)
        .box(LENS, 0.065, 0.065, 0.02, -0.048, 0.825, -0.135).box(LENS, 0.065, 0.065, 0.02, 0.048, 0.825, -0.135)
        .box(0x0c0d0f, 0.075, 0.075, 0.012, -0.048, 0.825, -0.128).box(0x0c0d0f, 0.075, 0.075, 0.012, 0.048, 0.825, -0.128)
        .box(0x2c2d31, 0.08, 0.08, 0.07, 0, 0.72, -0.15)
        .box(0x3c3e44, 0.065, 0.02, 0.065, 0, 0.72, -0.19)
        .box(0x2c2d31, 0.05, 0.05, 0.06, -0.08, 0.72, -0.11, 0, 0.6, 0);
    }
    // Khăn quấn kiểu sa mạc: quấn đầu + che từ mũi xuống cổ, kèm kính râm
    if (a.face === 'shemagh') {
      up.box(SHEMAGH, 0.218, 0.075, 0.238, 0, 0.9, 0.004)
        .box(SHEMAGH_D, 0.22, 0.012, 0.24, 0, 0.885, 0.004)
        .box(SHEMAGH, 0.216, 0.13, 0.236, 0, 0.715, -0.002)
        .box(SHEMAGH_D, 0.218, 0.012, 0.238, 0, 0.74, -0.002).box(SHEMAGH_D, 0.218, 0.012, 0.238, 0, 0.7, -0.002)
        .box(SHEMAGH, 0.17, 0.08, 0.17, 0, 0.64, 0)
        .box(SHEMAGH, 0.06, 0.12, 0.04, 0.03, 0.85, 0.13, 0.2, 0, 0.3)
        .box(0x0e0e10, 0.18, 0.035, 0.015, 0, 0.83, -0.116);
    }
    // Phụ kiện mặt
    if (a.face === 'shades') up.box(0x0e0e10, 0.18, 0.035, 0.015, 0, 0.835, -0.116);
    if (a.face === 'goggles') up.box(0x6a7a7f, 0.17, 0.05, 0.025, 0, 0.84, -0.12).box(L.gear, 0.215, 0.02, 0.23, 0, 0.84, 0.005);
    if (a.face === 'mask') up.box(BLACK, 0.205, 0.1, 0.225, 0, 0.725, -0.002).box(BLACK, 0.11, 0.06, 0.11, 0, 0.66, 0);
    if (a.face === 'beard') up.box(h, 0.19, 0.08, 0.06, 0, 0.705, -0.09).box(h, 0.1, 0.016, 0.012, 0, 0.75, -0.118);
    // Mũ
    if (a.head === 'cap') {
      up.box(L.gear, 0.22, 0.08, 0.235, 0, 0.92, 0.005)
        .box(L.gear, 0.19, 0.018, 0.11, 0, 0.885, -0.16, -0.12)
        .box(L.accent, 0.225, 0.02, 0.24, 0, 0.885, 0.005);
    }
    if (a.head === 'helmet') {
      up.box(L.gear, 0.27, 0.13, 0.28, 0, 0.95, 0.005)
        .box(L.gear, 0.29, 0.035, 0.3, 0, 0.895, 0.005)
        .box(L.accent, 0.04, 0.135, 0.285, 0, 0.955, 0.005);
    }
    if (a.head === 'beanie') up.box(L.gear, 0.22, 0.1, 0.235, 0, 0.93, 0.005).box(L.accent, 0.226, 0.035, 0.241, 0, 0.89, 0.005);
    if (a.head === 'bandana') up.box(L.accent, 0.215, 0.04, 0.235, 0, 0.895, 0.005).box(L.accent, 0.05, 0.09, 0.02, 0.03, 0.85, 0.125, 0, 0, 0.3);
    if (a.head === 'headset') {
      up.box(BLACK, 0.035, 0.08, 0.08, -0.115, 0.8, 0.01)
        .box(BLACK, 0.035, 0.08, 0.08, 0.115, 0.8, 0.01)
        .box(BLACK, 0.24, 0.02, 0.04, 0, 0.935, 0.01)
        .box(BLACK, 0.012, 0.012, 0.1, -0.1, 0.75, -0.07, 0, -0.5, 0);
    }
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
    // Mẫu dự phòng quay lưng về +Z. Mặt áo ở 0,12 m, có giáp thì dày thêm 0,045 m.
    if (this.backpack.visible) this.backpack.position.z = (this.vest.visible ? 0.165 : 0.12) - 0.002;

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
    // (cầm lựu: thân thẳng, chỉ tay / lựu theo góc ném)
    const nade = c.weapon.def.kind === 'grenade';
    this.upper.rotation.set(nade ? 0 : c.pitch * 0.6, 0, 0);
    this.gun.rotation.set(c.pitch * 0.4, 0, 0);
    this.gun.position.set(0.06, 0.52, -0.4);
    const since = time - c.lastShotTime;
    if (c.action) {
      // Đặt / gỡ bom: cúi người, súng hạ xuống
      this.upper.rotation.x = -0.55;
      this.gun.rotation.x = 0.9;
      // Gỡ bom: tay lần dò, cắt dây (khác động tác gõ mã khi đặt)
      if (c.action.kind === 'defuse') {
        this.gun.rotation.z = Math.sin(time * 6) * 0.35;
        this.gun.position.y = 0.45 + Math.max(0, Math.sin(time * 11)) * 0.04;
      }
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
