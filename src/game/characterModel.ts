import * as THREE from 'three';
import { lerp } from '../core/math';
import type { Character, Team } from './character';
import { STAND_H } from './character';
import { bombParts, merged, weaponParts, type Part } from './meshes';
import type { WeaponId } from './weapons';

const TEAM_COLOR: Record<Team, number> = { blue: 0x2f7bff, orange: 0xff7414 };
const TEAM_DARK: Record<Team, number> = { blue: 0x16357a, orange: 0x8a3708 };

/** Nhân vật low-poly: đội Xanh đội mũ lưỡi trai, đội Cam đội mũ bảo hiểm. */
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
    const col = TEAM_COLOR[team], dark = TEAM_DARK[team];
    const skin = 0xd9a77a, pants = 0x3a3d42, boots = 0x222222;

    this.legL.position.set(-0.11, 0.82, 0);
    this.legR.position.set(0.11, 0.82, 0);
    const leg: Part[] = [[pants, 0.17, 0.72, 0.2, 0, -0.38, 0], [boots, 0.19, 0.12, 0.28, 0, -0.76, -0.03]];
    this.legL.add(merged(leg));
    this.legR.add(merged(leg));

    this.upper.position.set(0, 0.84, 0);
    // Đội Xanh: mũ lưỡi trai; đội Cam: mũ bảo hiểm
    const headgear: Part[] = team === 'blue'
      ? [[col, 0.27, 0.09, 0.27, 0, 0.96, 0], [col, 0.25, 0.025, 0.14, 0, 0.92, -0.18]]
      : [[col, 0.31, 0.15, 0.31, 0, 0.97, 0], [dark, 0.32, 0.04, 0.32, 0, 0.9, 0]];
    this.upper.add(merged([
      [col, 0.46, 0.66, 0.27, 0, 0.33, 0],          // áo
      [skin, 0.24, 0.26, 0.24, 0, 0.8, 0],          // đầu
      [0x1b1b1b, 0.18, 0.04, 0.02, 0, 0.82, -0.125], // mắt
      [col, 0.11, 0.11, 0.42, -0.2, 0.5, -0.16],    // tay chĩa súng về trước (-Z)
      [col, 0.11, 0.11, 0.42, 0.2, 0.5, -0.16],
      [skin, 0.1, 0.1, 0.1, 0.08, 0.48, -0.42],
      ...headgear,
    ]));
    this.vest = merged([[dark, 0.5, 0.42, 0.31, 0, 0.4, 0]]);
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
