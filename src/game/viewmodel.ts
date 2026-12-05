import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp } from '../core/math';
import { muzzleFlashTexture } from './graphics';
import type { Character } from './character';
import { GRENADE_COLOR, GUN_LOOK, lookParts } from './meshes';
import { WEAPONS, type WeaponId } from './weapons';

/** Khối bo cạnh (cạnh vát bắt sáng, trông bớt "hộp giấy"); cache theo kích thước. */
const geos = new Map<string, THREE.BufferGeometry>();
function roundedBox(sx: number, sy: number, sz: number) {
  const k = `${sx.toFixed(3)},${sy.toFixed(3)},${sz.toFixed(3)}`;
  let g = geos.get(k);
  if (!g) { g = new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(sx, sy, sz) * 0.22); geos.set(k, g); }
  return g;
}

/** Vật liệu PBR theo màu: da và vải nhám, kim loại tối có phản chiếu, gỗ bán bóng. */
const mats = new Map<number, THREE.MeshStandardMaterial>();
const mat = (color: number) => {
  let m = mats.get(color);
  if (!m) {
    const c = new THREE.Color(color), hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    const cloth = color === GLOVE || color === GLOVE_PAD || color === CUFF;
    const metal = !cloth && hsl.s < 0.15 && hsl.l < 0.45; // xám / đen → thép
    const skin = color === SKIN;
    m = new THREE.MeshStandardMaterial({
      color,
      metalness: metal ? 0.75 : 0.0,
      roughness: metal ? 0.38 : skin ? 0.62 : color === WOOD ? 0.5 : cloth ? 0.88 : 0.8,
      envMapIntensity: metal ? 1.0 : 0.55,
    });
    mats.set(color, m);
  }
  return m;
};

function box(color: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, parent: THREE.Object3D) {
  const m = new THREE.Mesh(roundedBox(sx, sy, sz), mat(color));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

const SKIN = 0xc99a74, GLOVE = 0x26282b, GLOVE_PAD = 0x3a3d40, CUFF = 0x1d2a3f, METAL = 0x2a2c30, DARK = 0x17181b, WOOD = 0x6b4426, OLIVE = 0x4f5a34;

/** Bom trên tay: các phần động cho hoạt ảnh đặt bom (tay phải gõ phím, đèn mã sáng dần). */
interface BombRig { finger: THREE.Object3D; leds: THREE.Mesh[]; screen: THREE.Mesh; rest: THREE.Vector3 }
/** Lựu đạn trên tay: quả lựu (ẩn khi rời tay), khoen chốt và tay trái giật chốt. */
interface GrenadeRig { nade: THREE.Group; ring: THREE.Object3D; ringRest: THREE.Vector3; hand: THREE.Group; handRest: THREE.Vector3 }
interface VmGun { g: THREE.Group; muzzle: THREE.Vector3; kick: number; bomb?: BombRig; nade?: GrenadeRig }

/** Thời gian rút chốt lựu (giây): phải rút xong mới ném được. */
export const PIN_TIME = 0.28;
const GRENADE_THROW_TIME = 0.32;
const ease = (t: number) => t * t * (3 - 2 * t);
/** Tư thế cầm dao: mũi chếch lên và vào giữa màn hình, nghiêng mặt lưỡi về phía mắt. */
const KNIFE_REST = new THREE.Euler(0.06, 0, -0.06);
const KNIFE_POS = new THREE.Vector3(0.17, -0.18, -0.45);
export const KNIFE_LIGHT_TIME = 0.38;
export const KNIFE_HEAVY_TIME = 0.75;

const LED_OFF = new THREE.MeshBasicMaterial({ color: 0x2a0d0d });
const LED_ON = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3020).multiplyScalar(3) });
const SCREEN_IDLE = new THREE.MeshBasicMaterial({ color: 0x0e2a12 });
const SCREEN_ON = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x40ff70).multiplyScalar(1.6) });
/** Số chữ số mã khi đặt bom (mỗi chữ số một tiếng bíp). */
export const PLANT_DIGITS = 7;

/** Tay + súng góc nhìn thứ nhất ở góc dưới phải. */
export class ViewModel {
  root = new THREE.Group();
  private guns = new Map<WeaponId, VmGun>();
  private shown: WeaponId | null = null;
  private flash: THREE.Mesh;
  private flashTime = 0;
  /** Mức đưa súng lên ngắm thước (0..1). */
  private ads = 0;
  private kick = 0;
  private kickVel = 0;
  private bob = 0;
  private swayX = 0;
  private swayY = 0;
  private swing = 0;
  /** Tiến độ động tác ném bom (0..1), -1 khi không ném. */
  private bombThrow = -1;
  /** Lựu đạn: tiến độ rút chốt, lấy đà, vung tay ném (giữ hình quả vừa ném tới hết động tác). */
  private pinAnim = -1;
  private lastPin = false;
  private cock = 0;
  private cockStr = 1;
  private nadeThrow = -1;
  private nadeThrowId: WeaponId | null = null;
  /** Dao: động tác đang chạy (chém nhẹ / đâm mạnh) và tiến độ 0..1. */
  private knifeAnim: { heavy: boolean; t: number } | null = null;
  /** Cài đặt người chơi: lệch vị trí tay súng (x ngang, y dọc, z xa/gần) và độ lắc khi chạy. */
  offset = new THREE.Vector3();
  bobScale = 1;
  /** Xem súng (phím F): tiến độ 0..1, -1 = không xem. */
  private inspectT = -1;
  static readonly INSPECT_TIME = 2.6;
  static readonly BOMB_THROW_TIME = 0.28;

  constructor(camera: THREE.Camera, private sleeve: number) {
    camera.add(this.root);
    const flashMat = new THREE.MeshBasicMaterial({ map: muzzleFlashTexture(), color: new THREE.Color(1, 0.9, 0.75).multiplyScalar(4), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), flashMat);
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

  /** Hai tay cầm súng dài (tay trái đỡ ốp, tay phải ở cò): găng tay chiến thuật, cổ tay áo, ống tay. */
  private longArms(g: THREE.Group, frontZ: number) {
    // Tay trái đỡ ốp
    box(GLOVE, 0.085, 0.08, 0.13, -0.02, -0.06, frontZ, g);
    box(GLOVE_PAD, 0.06, 0.02, 0.07, -0.02, -0.02, frontZ - 0.01, g);
    box(SKIN, 0.075, 0.075, 0.04, -0.045, -0.075, frontZ + 0.08, g).rotation.y = 0.5;
    box(this.sleeve, 0.11, 0.11, 0.42, -0.12, -0.11, frontZ + 0.29, g).rotation.y = 0.5;
    box(CUFF, 0.115, 0.115, 0.05, -0.065, -0.09, frontZ + 0.115, g).rotation.y = 0.5;
    // Tay phải ở cò
    box(GLOVE, 0.085, 0.095, 0.1, 0.02, -0.07, 0.02, g);
    box(GLOVE_PAD, 0.06, 0.02, 0.06, 0.03, -0.025, 0.02, g);
    box(SKIN, 0.075, 0.08, 0.04, 0.04, -0.09, 0.085, g);
    box(this.sleeve, 0.11, 0.11, 0.36, 0.08, -0.12, 0.25, g);
    box(CUFF, 0.115, 0.115, 0.05, 0.06, -0.105, 0.105, g);
  }
  private pistolArm(g: THREE.Group) {
    box(GLOVE, 0.085, 0.095, 0.1, 0, -0.08, 0.02, g);
    box(GLOVE_PAD, 0.06, 0.02, 0.06, 0.005, -0.035, 0.02, g);
    box(SKIN, 0.075, 0.08, 0.04, 0.01, -0.1, 0.085, g);
    box(this.sleeve, 0.11, 0.11, 0.36, 0.03, -0.12, 0.25, g);
    box(CUFF, 0.115, 0.115, 0.05, 0.02, -0.11, 0.105, g);
  }

  private build(id: WeaponId): VmGun {
    const g = new THREE.Group();
    let muzzle = new THREE.Vector3(0, 0.02, -0.66), kick = 2.6;
    const look = GUN_LOOK[id];
    if (look) {
      // Súng dựng tự động từ GunLook (thu nhỏ 0,9 cho góc nhìn thứ nhất)
      const S = 0.9, def = WEAPONS[id];
      const { parts, muzzleZ } = lookParts(look);
      for (const [c, sx, sy, sz, x, y, z] of parts) box(c, sx * S, sy * S, sz * S, x * S, y * S, z * S, g);
      if (def.slot === 'secondary') {
        this.pistolArm(g);
        g.position.set(0.16, -0.17, -0.5);
        kick = def.damage > 45 ? 5 : 2.6;
      } else {
        this.longArms(g, Math.max(-0.34, (0.15 - look.len * 0.75) * S));
        g.position.set(0.2, look.scope ? -0.21 : -0.2, -0.56);
        kick = { shotgun: 5, sniper: 5.5, smg: 1.8 }[def.kind as string] ?? (def.sound === 'heavy' ? 2.8 : 2.3);
      }
      muzzle = new THREE.Vector3(0, 0.02 * S, muzzleZ * S);
      this.root.add(g);
      return { g, muzzle: muzzle.add(g.position), kick };
    }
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
      case 'dao': {
        // Lưỡi dao: hình vát mũi nhọn (lưỡi sắc phía dưới, sống dao phía trên), dày 5 mm
        const kn = new THREE.Group();
        const sh = new THREE.Shape();
        sh.moveTo(0, -0.012);
        sh.lineTo(0.15, -0.016);
        sh.quadraticCurveTo(0.2, -0.012, 0.215, 0.008);   // mũi cong lên
        sh.lineTo(0.17, 0.012);                            // vát sống dao
        sh.lineTo(0, 0.014);
        sh.closePath();
        const bladeGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1 });
        bladeGeo.translate(0, 0, -0.0025);
        const blade = new THREE.Mesh(bladeGeo, new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.95, roughness: 0.18, envMapIntensity: 1.3 }));
        blade.rotation.y = Math.PI / 2;  // trục dài của lưỡi hướng về -z
        blade.position.set(0, 0.004, -0.045);
        kn.add(blade);
        box(0x9aa0a6, 0.008, 0.004, 0.15, 0, 0.0, -0.11, kn);                // rãnh máu
        box(METAL, 0.016, 0.05, 0.012, 0, 0.004, -0.042, kn);                // chắn tay
        box(0x1b1c1e, 0.024, 0.034, 0.11, 0, -0.002, 0.018, kn);             // chuôi
        box(METAL, 0.026, 0.03, 0.014, 0, -0.002, 0.078, kn);                // đốc chuôi
        // Bàn tay nắm chuôi: nắm đấm, đốt ngón, ngón cái ép trên sống chuôi
        box(GLOVE, 0.07, 0.072, 0.085, 0.004, -0.012, 0.018, kn);
        box(GLOVE_PAD, 0.012, 0.06, 0.075, -0.03, -0.014, 0.016, kn);
        box(GLOVE, 0.02, 0.02, 0.05, -0.014, 0.026, -0.006, kn);
        // Xoay ngang: mũi dao chĩa sang trái, hơi chếch lên; lưỡi nằm bẹp (mặt phẳng hướng lên)
        kn.rotation.set(Math.PI / 2, Math.PI / 2, -0.1, 'ZXY'); // lật quanh sống dao: lưỡi nằm bẹp, cạnh sắc hướng về trước
        kn.position.set(-0.02, 0, -0.015);
        g.add(kn);
        // Cổ tay + ống tay áo: từ nắm tay đưa ra sau, xuống góc phải
        // (nối liền ngay sau nắm tay, không hở cổ tay)
        box(SKIN, 0.065, 0.065, 0.055, 0.004, -0.008, 0.012, g);
        box(CUFF, 0.1, 0.1, 0.05, 0.014, -0.016, 0.045, g);
        box(this.sleeve, 0.1, 0.1, 0.34, 0.042, -0.035, 0.21, g).rotation.y = 0.18;
        g.position.set(0.19, -0.19, -0.44);
        g.rotation.set(KNIFE_REST.x, KNIFE_REST.y, KNIFE_REST.z);
        break;
      }
      case 'bom': {
        // Khối thuốc nổ 4 thỏi quấn băng keo, bàn phím, màn hình mã, dãy đèn, dây điện
        for (let i = 0; i < 4; i++) box(i % 2 ? 0xa88450 : 0xb8925a, 0.06, 0.08, 0.17, -0.09 + i * 0.06, 0, -0.06, g);
        box(0x2b2b2b, 0.25, 0.085, 0.03, 0, 0, -0.02, g);
        box(0x2b2b2b, 0.25, 0.085, 0.03, 0, 0, -0.11, g);
        box(0x1f1f22, 0.15, 0.025, 0.12, -0.02, 0.05, -0.065, g);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) box(0x5a5d62, 0.025, 0.01, 0.022, -0.06 + k * 0.035, 0.066, -0.03 - r * 0.03, g);
        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.006, 0.03), SCREEN_IDLE);
        screen.position.set(0.04, 0.066, -0.035);
        g.add(screen);
        const leds: THREE.Mesh[] = [];
        for (let i = 0; i < PLANT_DIGITS; i++) {
          const led = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.008), LED_OFF);
          led.position.set(0.012 + i * 0.009, 0.066, -0.075);
          g.add(led);
          leds.push(led);
        }
        box(0xc23b2e, 0.012, 0.012, 0.16, 0.1, 0.045, -0.06, g).rotation.z = 0.4;
        box(0x2a6fd0, 0.012, 0.012, 0.16, 0.112, 0.035, -0.06, g).rotation.z = 0.4;
        // Tay trái đỡ đáy bom, tay phải có ngón trỏ để gõ phím
        box(GLOVE, 0.085, 0.085, 0.1, -0.16, -0.03, -0.04, g);
        box(this.sleeve, 0.11, 0.11, 0.35, -0.2, -0.08, 0.15, g);
        const finger = new THREE.Group();
        box(GLOVE, 0.08, 0.07, 0.09, 0, 0, 0, finger);
        box(GLOVE, 0.022, 0.022, 0.06, -0.02, -0.01, -0.06, finger);
        box(this.sleeve, 0.11, 0.11, 0.35, 0.03, -0.03, 0.2, finger);
        finger.position.set(0.15, -0.03, -0.04);
        g.add(finger);
        g.position.set(0.06, -0.24, -0.46);
        this.root.add(g);
        return { g, muzzle: muzzle.add(g.position), kick, bomb: { finger, leds, screen, rest: finger.position.clone() } };
      }
      default: {
        // Lựu đạn
        const c = GRENADE_COLOR[id] ?? OLIVE;
        const nade = new THREE.Group();
        // Quả lựu nằm gọn trong lòng bàn tay (các ngón ôm phía trước, ngón cái bên trái)
        box(c, 0.07, 0.1, 0.07, 0, 0.005, -0.02, nade);
        box(0x999999, 0.04, 0.03, 0.04, 0, 0.07, -0.02, nade);
        box(0x8a8a8a, 0.012, 0.075, 0.02, 0.038, 0.035, -0.02, nade); // cần bẩy
        const ring = new THREE.Group();
        const torus = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 14), mat(0xc8c8c8));
        torus.rotation.y = Math.PI / 2;
        ring.add(torus);
        box(0xc8c8c8, 0.004, 0.004, 0.03, 0, -0.016, 0.012, ring); // chốt cắm vào nắp
        ring.position.set(-0.03, 0.075, -0.02);
        nade.add(ring);
        g.add(nade);
        box(GLOVE, 0.085, 0.06, 0.09, 0.005, -0.06, 0.0, g);        // lòng bàn tay đỡ đáy
        box(GLOVE, 0.08, 0.04, 0.026, 0.0, -0.015, -0.058, g);      // 4 ngón ôm mặt trước
        box(GLOVE_PAD, 0.07, 0.012, 0.02, 0.0, 0.007, -0.062, g);   // đốt ngón
        box(GLOVE, 0.024, 0.05, 0.034, -0.043, -0.005, -0.012, g);  // ngón cái bên hông
        box(GLOVE, 0.016, 0.05, 0.024, 0.041, 0.0, -0.002, g);      // ngón ép cần bẩy
        box(SKIN, 0.075, 0.07, 0.04, 0.01, -0.08, 0.06, g);
        box(CUFF, 0.115, 0.115, 0.05, 0.02, -0.095, 0.085, g);
        box(this.sleeve, 0.11, 0.11, 0.36, 0.03, -0.11, 0.23, g);
        // Tay trái giật chốt (bình thường nằm ngoài màn hình)
        const hand = new THREE.Group();
        box(GLOVE, 0.075, 0.07, 0.085, 0, 0, 0, hand);
        box(GLOVE, 0.02, 0.02, 0.05, 0.02, 0.01, -0.05, hand);
        box(this.sleeve, 0.1, 0.1, 0.34, -0.03, -0.04, 0.19, hand);
        hand.position.set(-0.3, -0.25, 0.1);
        g.add(hand);
        g.position.set(0.17, -0.16, -0.48);
        this.root.add(g);
        return { g, muzzle: muzzle.add(g.position), kick, nade: { nade, ring, ringRest: ring.position.clone(), hand, handRest: hand.position.clone() } };
      }
    }
    this.root.add(g);
    return { g, muzzle: muzzle.add(g.position), kick };
  }

  /**
   * Hoạt ảnh đặt bom (p: 0..1 tiến độ, -1: đang cầm bình thường):
   * 0–0,2 hạ bom xuống đất trước mặt, 0,2–0,95 tay phải gõ mã (đèn sáng dần), cuối cùng màn hình bật xanh.
   */
  private animateBomb(v: VmGun, rig: BombRig, p: number, time: number) {
    const g = v.g;
    if (p < 0) {
      g.position.set(0.06, -0.24, -0.46);
      g.rotation.set(0, 0, 0);
      rig.finger.position.copy(rig.rest);
      rig.finger.rotation.set(0, 0, 0);
      for (const l of rig.leds) l.material = LED_OFF;
      rig.screen.material = SCREEN_IDLE;
      return;
    }
    const down = clamp(p / 0.2, 0, 1);
    const e = down * down * (3 - 2 * down);
    // Bom xuống thấp, ra giữa, nghiêng mặt bàn phím về phía mắt
    g.position.set(0.06 - 0.07 * e, -0.25 - 0.04 * e, -0.46 - 0.02 * e);
    g.rotation.set(0.85 * e, 0, 0);
    const typing = clamp((p - 0.2) / 0.75, 0, 1);
    const digits = Math.min(PLANT_DIGITS, Math.floor(typing * PLANT_DIGITS + 1e-6));
    rig.leds.forEach((l, i) => { l.material = i < digits ? LED_ON : LED_OFF; });
    rig.screen.material = p >= 0.95 ? SCREEN_ON : SCREEN_IDLE;
    if (p > 0.2 && p < 0.97) {
      // Ngón tay đưa tới phím ứng với chữ số hiện tại rồi nhấn xuống
      const k = digits % 9;
      const tx = -0.06 + (k % 3) * 0.035, tz = -0.03 - Math.floor(k / 3) * 0.03;
      const press = Math.abs(Math.sin((typing * PLANT_DIGITS) * Math.PI));
      rig.finger.position.set(tx + 0.02, 0.1 - press * 0.03, tz + 0.06);
      rig.finger.rotation.set(-0.5, 0, 0);
    } else {
      rig.finger.position.lerp(rig.rest, 0.3);
      rig.finger.rotation.set(0, 0, 0);
    }
    void time;
  }

  /** Dao: chuột trái = chém ngang, chuột phải = kéo về rồi đâm mạnh. */
  knifeSwing(heavy: boolean) { this.knifeAnim = { heavy, t: 0 }; }

  /** Lựu vừa rời tay: chạy động tác vung tay với quả lựu đó (dù ô lựu đã đổi). */
  throwGrenade(id: WeaponId) {
    this.nadeThrow = 0;
    this.nadeThrowId = id;
    this.pinAnim = -1;
  }

  /** Bắt đầu động tác ném bom: vung ra sau rồi quăng tới trước. */
  throwBomb() { this.bombThrow = 0; }

  /** Phím F: xoay súng ngắm nghía (huỷ khi bắn, nạp đạn, đổi súng, ngắm ống). */
  inspect() { if (this.inspectT < 0) this.inspectT = 0; }

  onShot() {
    this.inspectT = -1;
    const v = this.shown ? this.guns.get(this.shown) : null;
    this.kickVel += v?.kick ?? 2.6;
    this.flashTime = 0.05;
    this.flash.rotation.z = Math.random() * Math.PI;
    this.swing = 1;
  }

  private animateKnife(g: THREE.Group, dt: number) {
    let px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0;
    const a = this.knifeAnim;
    if (a) {
      a.t = Math.min(1, a.t + dt / (a.heavy ? KNIFE_HEAVY_TIME : KNIFE_LIGHT_TIME));
      const p = a.t;
      if (!a.heavy) {
        // Chém ngang: nhấc sang phải lấy đà → quét mạnh sang trái, chéo xuống → về chỗ cũ
        const k = p < 0.15 ? -ease(p / 0.15) : p < 0.5 ? -1 + 2 * ease((p - 0.15) / 0.35) : 1 - ease((p - 0.5) / 0.5);
        px = -0.12 * k; py = 0.03 * Math.abs(k) - 0.04 * Math.max(0, k); pz = -0.06 * Math.max(0, k);
        ry = 0.75 * k; rx = -0.25 * k; rz = -0.35 * k;
      } else {
        // Đâm: thu dao sang phải, hạ thấp (không kéo về phía camera để tay không bị cắt mất)
        // → lao chéo vào giữa màn hình, mũi dao hướng tới tâm ngắm → rút về
        const back = p < 0.35 ? ease(p / 0.35) : p < 0.47 ? 1 - ease((p - 0.35) / 0.12) : 0;
        const fwd = p < 0.35 ? 0 : p < 0.47 ? ease((p - 0.35) / 0.12) : 1 - ease((p - 0.47) / 0.53);
        px = 0.05 * back - 0.1 * fwd; py = -0.03 * back + 0.04 * fwd; pz = -0.15 * fwd;
        rx = 0.1 * back - 0.05 * fwd; ry = 0.15 * back - 0.4 * fwd; rz = 0.15 * back - 0.1 * fwd;
      }
      if (a.t >= 1) this.knifeAnim = null;
    }
    g.position.set(KNIFE_POS.x + px, KNIFE_POS.y + py, KNIFE_POS.z + pz);
    g.rotation.set(KNIFE_REST.x + rx, KNIFE_REST.y + ry, KNIFE_REST.z + rz);
  }

  /**
   * Lựu đạn kiểu CS:GO: bấm chuột → tay trái giật khoen chốt; giữ → ngả tay lấy đà
   * (chuột trái: cao tay, chuột phải: thấp tay); thả → vung tay tới trước, lựu rời tay.
   */
  private animateGrenade(r: GrenadeRig, c: Character, dt: number, throwing: boolean) {
    const pinned = !throwing && c.pinPulled;
    if (pinned && !this.lastPin) this.pinAnim = 0;
    this.lastPin = pinned;
    if (!pinned && !throwing) this.pinAnim = -1;
    if (this.pinAnim >= 0) this.pinAnim = Math.min(1, this.pinAnim + dt / PIN_TIME);

    // Tay trái + khoen chốt
    r.nade.visible = !throwing || this.nadeThrow < 0.28;
    const pin = throwing ? 1 : this.pinAnim;
    if (pin < 0) {
      r.hand.position.lerp(r.handRest, Math.min(1, dt * 12));
      r.ring.position.copy(r.ringRest);
      r.ring.rotation.set(0, 0, 0);
      r.ring.visible = true;
    } else {
      // 0–0,4: tay đưa tới khoen · 0,4–0,7: giật mạnh sang trái · sau đó giữ khoen bên trái
      const grab = new THREE.Vector3(-0.055, 0.075, -0.01);
      const out = new THREE.Vector3(-0.2, 0.06, -0.02);
      if (pin < 0.4) {
        r.hand.position.lerpVectors(r.handRest, grab, ease(pin / 0.4));
        r.ring.position.copy(r.ringRest);
      } else {
        const k = ease(clamp((pin - 0.4) / 0.3, 0, 1));
        r.hand.position.lerpVectors(grab, out, k);
        r.ring.position.set(r.hand.position.x + 0.03, r.hand.position.y, r.hand.position.z - 0.01);
        r.ring.rotation.z = k * 1.2;
      }
      r.ring.visible = true;
      if (throwing) r.hand.position.lerp(r.handRest, Math.min(1, dt * 6));
    }

    // Lấy đà: ngả ra sau khi đã rút chốt
    if (pinned) this.cockStr += (c.throwStrength - this.cockStr) * Math.min(1, dt * 10);
    const target = pinned && this.pinAnim >= 1 ? 1 : 0;
    this.cock += (target - this.cock) * Math.min(1, dt * (target ? 9 : 20));
    const hi = clamp((this.cockStr - 0.35) / 0.65, 0, 1); // 1 = cao tay, 0 = thấp tay
    let px = 0.03 * this.cock, py = (0.09 * hi - 0.08 * (1 - hi)) * this.cock, pz = 0.1 * this.cock;
    let rx = (0.6 * hi - 0.35 * (1 - hi)) * this.cock, rz = -0.15 * this.cock;

    // Vung tay ném
    if (throwing) {
      const p = this.nadeThrow;
      const f = 1 - Math.pow(1 - clamp(p / 0.55, 0, 1), 3);
      const back = 1 - f;
      px = 0.03 * back - 0.04 * f;
      py = (0.09 * hi - 0.08 * (1 - hi)) * back - (0.3 * hi + 0.05) * f;
      pz = 0.1 * back - 0.45 * f;
      rx = (0.6 * hi - 0.35 * (1 - hi)) * back - (1.4 * hi + 0.3) * f;
      rz = -0.15 * back;
      if (p > 0.6) { const d = (p - 0.6) / 0.4; py -= 0.2 * d; }
    }
    this.root.position.x += px;
    this.root.position.y += py;
    this.root.position.z += pz;
    this.root.rotation.x += rx;
    this.root.rotation.z += rz;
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
    if (this.nadeThrow >= 0) {
      this.nadeThrow += dt / GRENADE_THROW_TIME;
      if (this.nadeThrow >= 1) { this.nadeThrow = -1; this.nadeThrowId = null; }
    }
    const throwing = this.nadeThrow >= 0 && !!this.nadeThrowId;
    const def = throwing ? WEAPONS[this.nadeThrowId!] : c.weapon.def;
    if (this.shown !== def.id) {
      this.inspectT = -1;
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
    const bobAmt = clamp(sp / 5.5, 0, 1) * this.bobScale;
    // Lắc theo chuột
    this.swayX += (clamp(-mouseDX * 0.0006, -0.04, 0.04) - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (clamp(mouseDY * 0.0006, -0.04, 0.04) - this.swayY) * Math.min(1, dt * 10);

    // Rút súng / nạp đạn / đặt bom: hạ súng xuống
    let lower = 0;
    if (time < c.drawEnd && !throwing) lower = clamp((c.drawEnd - time) / def.drawTime, 0, 1);
    if (c.isReloading(time)) {
      const t = def.shellReload ? 0.5 : 1 - (c.reloadEnd - time) / def.reloadTime;
      lower = Math.sin(clamp(t, 0, 1) * Math.PI) * 0.7;
    }
    const planting = kind === 'bomb' && c.action?.kind === 'plant' && v.bomb;
    if (c.action && !planting) lower = 0.5;
    if (v.bomb) this.animateBomb(v, v.bomb, planting ? clamp((time - c.action!.start) / (c.action!.end - c.action!.start), 0, 1) : -1, time);
    // Ngắm qua thước ngắm (súng máy): đưa súng vào giữa, nâng lên ngang mắt, bớt lắc
    const iron = c.scope > 0 && def.scope?.sight === 'iron' && !throwing;
    this.ads += ((iron ? 1 : 0) - this.ads) * Math.min(1, dt * 12);
    const keepX = 1 - this.ads, sway = 1 - this.ads * 0.6;
    this.root.position.set(
      this.offset.x * keepX - 0.2 * this.ads + (this.swayX + Math.sin(this.bob) * 0.012 * bobAmt) * sway,
      this.offset.y + this.ads * 0.065 + (this.swayY - Math.abs(Math.cos(this.bob)) * 0.01 * bobAmt) * sway - lower * 0.25,
      this.offset.z + this.ads * 0.1 + this.kick * 0.06 * (1 - this.ads * 0.4),
    );
    this.root.rotation.set(this.kick * 0.12 - lower * 0.6, 0, -lower * 0.4);
    // Xem súng: nâng lên, xoay nghiêng khoe thân súng, xoay chậm rồi hạ về
    if (this.inspectT >= 0) {
      const canInspect = (kind === 'rifle' || kind === 'smg' || kind === 'shotgun' || kind === 'sniper' || kind === 'pistol' || kind === 'knife')
        && !c.isReloading(time) && c.scope === 0 && time >= c.drawEnd;
      if (!canInspect) this.inspectT = -1;
      else {
        this.inspectT = Math.min(1, this.inspectT + dt / ViewModel.INSPECT_TIME);
        const p = this.inspectT;
        const env = Math.min(ease(clamp(p / 0.16, 0, 1)), 1 - ease(clamp((p - 0.82) / 0.18, 0, 1)));
        const mid = clamp((p - 0.16) / 0.66, 0, 1);
        const sw = Math.sin(mid * Math.PI);
        this.root.position.x += env * -0.1;
        this.root.position.y += env * (0.05 + 0.01 * sw);
        this.root.position.z += env * 0.05;
        this.root.rotation.y += env * (0.85 + 0.35 * sw);
        this.root.rotation.z += env * (0.5 - 0.2 * sw);
        this.root.rotation.x += env * (0.12 - 0.18 * sw);
        if (kind === 'knife') this.root.rotation.x += env * Math.sin(mid * Math.PI * 2) * 0.7;
        if (this.inspectT >= 1) this.inspectT = -1;
      }
    }
    if (this.bombThrow >= 0) {
      if (kind !== 'bomb') this.bombThrow = -1;
      else {
        this.bombThrow = Math.min(1, this.bombThrow + dt / ViewModel.BOMB_THROW_TIME);
        const p = this.bombThrow;
        // 0–0,45: kéo bom ra sau, lên cao · 0,45–1: quăng tới trước, xuống, khuất khỏi màn hình
        const back = p < 0.45 ? Math.sin((p / 0.45) * Math.PI / 2) : 1 - (p - 0.45) / 0.55;
        const fwd = p < 0.45 ? 0 : (p - 0.45) / 0.55;
        const f = fwd * fwd;
        this.root.position.x += 0.04 * back - 0.03 * f;
        this.root.position.y += 0.07 * back - 0.25 * f;
        this.root.position.z += 0.12 * back - 0.45 * f;
        this.root.rotation.x += 0.55 * back - 1.3 * f;
        this.root.rotation.z += -0.25 * back;
      }
    }
    if (v.nade) this.animateGrenade(v.nade, c, dt, throwing);
    this.swing = Math.max(0, this.swing - dt * 5);
    if (kind === 'knife') this.animateKnife(v.g, dt);
    else this.knifeAnim = null;
    // Lửa đầu nòng
    this.flashTime -= dt;
    const gun = def.slot === 'primary' || def.slot === 'secondary';
    this.flash.visible = this.flashTime > 0 && gun && def.sound !== 'silenced';
    this.flash.position.copy(v.muzzle);
  }
}
