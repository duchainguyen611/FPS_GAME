import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp } from '../core/math';
import { applySwatArms, fpModel, showSuppressor, swatArmsFor, weaponFile, outfitOf, type Outfit } from './assets';
import { muzzleFlashTexture } from './graphics';
import { buildFlameProngs, flameTexture } from './effects';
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
/**
 * Tay + vũ khí .glb (fp/<police|thief>/<vũ khí>.glb): hoạt ảnh đứng / đi / chạy chạy nền, rút súng / bắn /
 * nạp đạn / xem súng / chém / rút chốt / ném chạy một lần đè lên. Hoạt ảnh làm khớp sẵn cho từng khẩu
 * (tay trái tới đúng ốp tay, băng đạn theo tay khi nạp) nên chỉ việc chọn và trộn.
 */
interface GlbRig {
  mixer: THREE.AnimationMixer;
  kind: 'gun' | 'knife' | 'grenade';
  clips: Map<string, THREE.AnimationClip>;
  idle: THREE.AnimationAction | null; walk: THREE.AnimationAction | null; run: THREE.AnimationAction | null;
  one: THREE.AnimationAction | null; oneName: string | null; oneW: number;
  /** Động tác vừa bị thay (đang mờ dần) để chuyển động tác này sang động tác kia không bị giật. */
  prev: THREE.AnimationAction | null; prevW: number;
  /** Trọng số đi / chạy đã làm mượt (tốc độ đổi theo bước vật lý, đổi đột ngột khi bấm Shift). */
  wWalk: number; wRun: number;
  firePending: boolean;
  /** Súng chính / khẩu tay trái (súng đôi) và đầu nòng; leftShot: phát vừa bắn là của tay trái. */
  gun: THREE.Object3D; gunL: THREE.Object3D | null; leftShot: boolean;
  muzzle: THREE.Object3D; sight: THREE.Object3D | null;
  /** Súng săn nạp từng viên: mở (ReloadStart) → nhét từng viên (ReloadShell lặp) → đóng (ReloadEnd). */
  shell: 'none' | 'start' | 'loop' | 'end';
  /** Dao: lần chém nhẹ sau dùng động tác Slash2 (xen kẽ hai đường chém). */
  slashAlt: boolean;
  extras: Record<string, unknown>;
}
/** Gỡ bom: bảng dây của bom (3 dây, mỗi dây 2 nửa để tách ra khi cắt), tay phải cầm kìm hoặc bộ gỡ bom. */
interface DefuseRig {
  g: THREE.Group;
  wires: { a: THREE.Object3D; b: THREE.Object3D }[];
  pliers: THREE.Group; jawL: THREE.Object3D; jawR: THREE.Object3D;
  kit: THREE.Group; kitLeds: THREE.Mesh[]; kitScreen: THREE.Mesh;
  left: THREE.Group;
}
interface VmGun { g: THREE.Group; muzzle: THREE.Vector3; kick: number; bomb?: BombRig; nade?: GrenadeRig; glb?: GlbRig }
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _fwd = new THREE.Vector3();
const _zUnit = new THREE.Vector3(0, 0, 1);
/** Động tác một lần chạy cho hết (không bị cắt khi không còn lý do giữ). */
const FINISH = new Set(['Fire', 'FireLeft', 'ReloadEnd', 'Slash', 'Slash2', 'Stab', 'Throw', 'Lob']);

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
  private prongs: THREE.Group;
  /** Hiệu ứng chiến đấu kiểu mới (mức Cao / Cực cao). */
  fancy = false;
  /** Ánh lửa đầu nòng hắt lên tay và thân súng (luôn có trong cảnh, cường độ 0 khi tắt — không phải dịch lại shader). */
  private flashLight = new THREE.PointLight(0xffa040, 0, 0.9, 2);
  /** Hướng nòng (toạ độ của root) để đẩy chớp lửa ra phía trước đầu nòng. */
  private barrelDir = new THREE.Vector3(0, 0, -1);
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
  /** Đội của tay .glb đang dựng (đổi đội → dựng lại tay đúng màu áo). */
  /** Phe của tay .glb đang dựng (cảnh sát / khủng bố; đổi phe → dựng lại tay đúng trang phục). */
  private outfit: Outfit = 'thief';
  /** Tay FP của bộ đồ đặc nhiệm (rằn ri + găng đen) hay tay phe thường. */
  private swatArms = false;
  static readonly BOMB_THROW_TIME = 0.28;
  private defuse: DefuseRig | null = null;

  constructor(private camera: THREE.Camera, private sleeve: number) {
    camera.add(this.root);
    this.root.add(this.flashLight);
    const flashMat = new THREE.MeshBasicMaterial({ map: muzzleFlashTexture(), color: new THREE.Color(1, 0.9, 0.75).multiplyScalar(4), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), flashMat);
    this.flash.visible = false;
    this.root.add(this.flash);
    // Bước 4 (Cao / Cực cao): ngọn lửa phụt dọc nòng
    const prongMat = new THREE.MeshBasicMaterial({ map: flameTexture(), color: new THREE.Color(1, 0.85, 0.6).multiplyScalar(3.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.prongs = buildFlameProngs(prongMat);
    this.prongs.visible = false;
    this.root.add(this.prongs);
  }

  setSleeve(color: number) {
    if (color === this.sleeve) return;
    this.sleeve = color;
    for (const v of this.guns.values()) this.root.remove(v.g);
    this.guns.clear();
    this.shown = null;
    if (this.defuse) { this.root.remove(this.defuse.g); this.defuse = null; }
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

  /** Tay + vũ khí từ mô hình .glb của phe đang chơi (mọi vũ khí trừ bom; khi đã tải được). */
  private buildGlb(id: WeaponId): VmGun | null {
    const def = WEAPONS[id];
    if (def.slot === 'bomb') return null;
    const a = fpModel(this.outfit, id);
    if (!a || !a.animations.some((c) => c.name === 'Idle')) return null;
    if (this.swatArms) applySwatArms(a.scene);
    const g = new THREE.Group();
    g.add(a.scene);
    const mixer = new THREE.AnimationMixer(a.scene);
    const clips = new Map(a.animations.map((c) => [c.name, c]));
    const loop = (n: string) => {
      const c = clips.get(n);
      if (!c) return null;
      const act = mixer.clipAction(c);
      act.play();
      act.setEffectiveWeight(n === 'Idle' ? 1 : 0);
      return act;
    };
    const file = weaponFile(id);
    const gun = a.scene.getObjectByName('Weapon_' + file) ?? a.scene;
    this.root.add(g);
    const kick = def.slot === 'knife' || def.slot === 'grenade' ? 0 : ({ shotgun: 1.6, sniper: 1.8, smg: 0.6, pistol: 1.0 }[def.kind as string] ?? 0.8);
    return {
      g, muzzle: new THREE.Vector3(), kick,
      glb: {
        mixer, kind: def.slot === 'knife' ? 'knife' : def.slot === 'grenade' ? 'grenade' : 'gun',
        clips, idle: loop('Idle'), walk: loop('Walk'), run: loop('Run'),
        one: null, oneName: null, oneW: 0, prev: null, prevW: 0, wWalk: 0, wRun: 0, firePending: false,
        gun, gunL: a.scene.getObjectByName('Weapon_' + file + '_L') ?? null, leftShot: false,
        muzzle: gun.getObjectByName('Muzzle') ?? gun.getObjectByName('Tip') ?? gun, sight: gun.getObjectByName('Sight') ?? null,
        shell: 'none', slashAlt: false, extras: a.extras,
      },
    };
  }

  /** Thời điểm (giây trong clip) ghi trong extras, ví dụ release_time.Throw. */
  private static mark(r: GlbRig, key: string, clip?: string): number | null {
    const v = r.extras[key];
    if (typeof v === 'number') return v;
    if (clip && v && typeof v === 'object' && typeof (v as Record<string, unknown>)[clip] === 'number') return (v as Record<string, number>)[clip];
    return null;
  }

  /** Chọn và trộn hoạt ảnh tay .glb theo trạng thái nhân vật. */
  private animateGlb(r: GlbRig, c: Character, def: (typeof WEAPONS)[WeaponId], dt: number, time: number, throwing: boolean) {
    // Dao: tiến độ nhát chém / đâm
    const ka = this.knifeAnim;
    if (ka) {
      ka.t = Math.min(1, ka.t + dt / (ka.heavy ? KNIFE_HEAVY_TIME : KNIFE_LIGHT_TIME));
      if (ka.t >= 1) this.knifeAnim = null;
    }
    const swing = this.knifeNew;
    this.knifeNew = false;
    const shot = r.firePending || swing;
    r.firePending = false;
    const busy = (n: string) => r.oneName === n && !!r.one && !r.one.paused;
    // Hoạt ảnh một lần đang cần: tên, thời lượng mong muốn (co giãn clip cho khớp), điểm bắt đầu, lặp
    let want: string | null = null, dur = 0, from = -1, repeat = false;
    if (r.kind === 'grenade') {
      if (throwing) { want = this.nadeLob ? 'Lob' : 'Throw'; }
      else if (time < c.drawEnd) { want = 'Draw'; dur = def.drawTime; from = time - (c.drawEnd - def.drawTime); }
      else if (c.pinPulled) {
        // Rút chốt: co giãn để khoen rời đúng lúc game cho ném (PIN_TIME), rồi giữ dáng sẵn sàng
        want = 'PullPin';
        const clip = r.clips.get('PullPin');
        const pin = ViewModel.mark(r, 'pin_pull_time');
        if (clip) dur = PIN_TIME * clip.duration / (pin ?? clip.duration);
      }
    } else if (time < c.drawEnd) { want = 'Draw'; dur = def.drawTime; from = time - (c.drawEnd - def.drawTime); }
    else if (r.kind === 'knife') {
      if (swing && ka) {
        if (!ka.heavy) r.slashAlt = !r.slashAlt;
        want = ka.heavy ? 'Stab' : r.slashAlt && r.clips.has('Slash2') ? 'Slash2' : 'Slash';
        dur = ka.heavy ? KNIFE_HEAVY_TIME : KNIFE_LIGHT_TIME;
      } else if (this.inspectT >= 0) { want = 'Inspect'; dur = ViewModel.INSPECT_TIME; }
    } else if (shot) {
      r.shell = 'none';
      want = r.clips.has('FireLeft') && (r.leftShot = !r.leftShot) ? 'FireLeft' : 'Fire';
    } else if (c.isReloading(time) && def.shellReload && r.clips.has('ReloadShell')) {
      // Súng săn: mở nạp (phần 0,3 s thêm vào lần nạp đầu) → nhét từng viên
      if (r.shell === 'none' || r.shell === 'end') r.shell = 'start';
      if (r.shell === 'start' && !busy('ReloadStart') && r.oneName === 'ReloadStart') r.shell = 'loop';
      if (r.shell === 'start') { want = 'ReloadStart'; dur = 0.3; }
      else { want = 'ReloadShell'; dur = def.reloadTime; repeat = true; }
    } else if (c.isReloading(time)) { want = 'Reload'; dur = def.reloadTime; from = time - (c.reloadEnd - def.reloadTime); }
    else if (r.shell === 'start' || r.shell === 'loop') { r.shell = 'end'; want = 'ReloadEnd'; }
    else if (this.inspectT >= 0) { want = 'Inspect'; dur = ViewModel.INSPECT_TIME; }
    // Động tác bắn / chém / đóng nạp / ném đang dở: cho chạy hết
    if (!want && r.oneName && FINISH.has(r.oneName) && busy(r.oneName)) want = r.oneName;
    if (r.shell === 'end' && want !== 'ReloadEnd') r.shell = 'none';
    if (want && !r.clips.has(want)) want = null;
    const restart = want !== r.oneName || ((want === 'Fire' || want === 'FireLeft') && shot) || ((want === 'Slash' || want === 'Slash2' || want === 'Stab') && swing);
    if (want && restart) {
      const clip = r.clips.get(want)!;
      const act = r.mixer.clipAction(clip);
      if (r.one && r.one !== act) {
        // Động tác cũ mờ dần thay vì tắt phụt (tắt ngay thì tay nhảy sang dáng mới trong 1 khung)
        r.prev?.stop();
        r.prev = r.one;
        r.prevW = r.oneW;
        r.oneW = 0;
      }
      act.reset();
      act.setLoop(repeat ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      act.clampWhenFinished = !repeat;
      act.timeScale = dur > 0 ? clip.duration / dur : 1;
      if (from >= 0) act.time = clamp(from * act.timeScale, 0, clip.duration);
      if (want === 'Throw' || want === 'Lob') {
        // Lựu đã rời tay trong game: vào động tác ngay trước lúc buông (quả lựu tự ẩn đúng lúc buông)
        const rel = ViewModel.mark(r, 'release_time', want) ?? clip.duration * 0.4;
        act.time = Math.max(0, rel - 0.08);
      }
      act.play();
      r.one = act;
      // Rút súng / ném: vào thẳng động tác (súng và tay cùng từ dưới lên, không lơ lửng ở dáng cầm)
      if (want === 'Draw' || want === 'Throw' || want === 'Lob') { r.oneW = 1; r.prev?.stop(); r.prev = null; r.prevW = 0; }
    }
    // Rút vũ khí / đổi lựu: bám theo đồng hồ game (drawEnd) thay vì chạy tự do, để tay lên đúng lúc được bắn/ném
    else if (want === 'Draw' && r.one && from >= 0) r.one.time = clamp(from * r.one.timeScale, 0, r.one.getClip().duration);
    r.oneName = want;
    // Mọi chuyển đổi đều trộn mượt trong ~0,1 s
    r.oneW = want ? Math.min(1, r.oneW + dt * 12) : Math.max(0, r.oneW - dt * 8);
    if (!want && r.one && r.oneW <= 0) { r.one.stop(); r.one = null; }
    if (r.prev) {
      r.prevW = Math.max(0, Math.min(r.prevW - dt * 12, 1 - r.oneW));
      if (r.prevW <= 0) { r.prev.stop(); r.prev = null; }
    }
    const sp = c.onGround ? c.hSpeed() : 0;
    const k = Math.min(1, dt * 8);
    r.wRun += (clamp((sp - 3.2) / 1.6, 0, 1) - r.wRun) * k;
    r.wWalk += (clamp(sp / 1.2, 0, 1) * (1 - r.wRun) - r.wWalk) * k;
    const base = Math.max(0, 1 - r.oneW - r.prevW);
    r.idle?.setEffectiveWeight(Math.max(0, 1 - r.wRun - r.wWalk) * base);
    r.walk?.setEffectiveWeight(r.wWalk * base);
    r.run?.setEffectiveWeight(r.wRun * base);
    if (r.walk) r.walk.timeScale = Math.max(0.5, sp / 2.6);
    r.prev?.setEffectiveWeight(r.prevW);
    r.one?.setEffectiveWeight(r.oneW);
    r.mixer.update(dt);
  }

  /** Đầu nòng (toạ độ thế giới) của phát vừa bắn: súng đôi lấy khẩu tay trái khi bắn tay trái. */
  private static muzzleOf(r: GlbRig, out: THREE.Vector3) {
    r.muzzle.getWorldPosition(out);
    if (r.leftShot && r.gunL) {
      r.gun.worldToLocal(out);
      r.gunL.localToWorld(out);
    }
    return out;
  }

  private build(id: WeaponId): VmGun {
    const glb = this.buildGlb(id);
    if (glb) return glb;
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
      case 'ak47':
        box(METAL, 0.06, 0.09, 0.55, 0, 0, -0.1, g);
        box(METAL, 0.028, 0.028, 0.3, 0, 0.02, -0.5, g);
        box(WOOD, 0.065, 0.07, 0.22, 0, -0.005, -0.3, g);
        box(METAL, 0.05, 0.16, 0.07, 0, -0.11, -0.15, g).rotation.x = 0.25;
        box(WOOD, 0.055, 0.1, 0.2, 0, -0.02, 0.24, g);
        box(METAL, 0.02, 0.04, 0.03, 0, 0.065, -0.58, g);
        this.longArms(g, -0.32);
        g.position.set(0.2, -0.2, -0.56);
        break;
      case 'm4a4':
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
      case 'mp7':
        box(DARK, 0.055, 0.085, 0.34, 0, 0, -0.06, g);
        box(METAL, 0.026, 0.026, 0.12, 0, 0.015, -0.28, g);
        box(DARK, 0.04, 0.2, 0.05, 0, -0.13, -0.07, g);
        box(DARK, 0.03, 0.05, 0.16, 0, -0.01, 0.17, g);
        this.longArms(g, -0.2);
        g.position.set(0.19, -0.19, -0.5);
        muzzle = new THREE.Vector3(0, 0.015, -0.36);
        kick = 1.8;
        break;
      case 'nova':
        box(METAL, 0.06, 0.08, 0.5, 0, 0, -0.14, g);
        box(METAL, 0.035, 0.035, 0.36, 0, -0.045, -0.4, g);
        box(WOOD, 0.07, 0.07, 0.18, 0, -0.04, -0.3, g);
        box(WOOD, 0.055, 0.11, 0.24, 0, -0.03, 0.24, g);
        this.longArms(g, -0.3);
        g.position.set(0.2, -0.2, -0.56);
        muzzle = new THREE.Vector3(0, 0.0, -0.62);
        kick = 5;
        break;
      case 'awp':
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
      case 'deagle':
        box(0x9a9ea4, 0.055, 0.085, 0.24, 0, 0, -0.09, g);
        box(DARK, 0.045, 0.11, 0.06, 0, -0.08, -0.01, g).rotation.x = 0.2;
        this.pistolArm(g);
        g.position.set(0.16, -0.17, -0.5);
        muzzle = new THREE.Vector3(0, 0.01, -0.23);
        kick = 5;
        break;
      case 'glock18':
      case 'usp_s':
        box(id === 'usp_s' ? 0x829ab5 : METAL, 0.045, 0.07, 0.2, 0, 0, -0.08, g);
        box(id === 'usp_s' ? 0x29374b : METAL, 0.04, 0.1, 0.05, 0, -0.07, -0.01, g).rotation.x = 0.2;
        if (id === 'usp_s') box(0x829ab5, 0.036, 0.036, 0.14, 0, 0.012, -0.25, g);
        this.pistolArm(g);
        g.position.set(0.16, -0.17, -0.5);
        muzzle = new THREE.Vector3(0, 0.01, id === 'usp_s' ? -0.33 : -0.2);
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

  private buildDefuse(): DefuseRig {
    const g = new THREE.Group();
    // Bảng dây lật ra từ thân bom: đế tối, 3 dây đỏ / xanh / vàng chạy dọc, hai cọc nối mỗi đầu
    box(DARK, 0.2, 0.014, 0.15, 0, 0, 0, g);
    box(0x5a4a2a, 0.21, 0.02, 0.02, 0, 0.004, -0.07, g);
    box(0x5a4a2a, 0.21, 0.02, 0.02, 0, 0.004, 0.07, g);
    const wires: DefuseRig['wires'] = [];
    for (const [i, col] of [0xc23b2e, 0x2a6fd0, 0xd8b020].entries()) {
      const x = -0.055 + i * 0.055;
      const half = (z: number) => {
        const h = new THREE.Group();
        h.position.set(x, 0.016, z);
        box(col, 0.012, 0.012, 0.062, 0, 0, z > 0 ? -0.031 : 0.031, h);
        g.add(h);
        return h;
      };
      wires.push({ a: half(-0.065), b: half(0.065) });
    }
    // Tay trái giữ mép bảng dây
    const left = new THREE.Group();
    box(GLOVE, 0.085, 0.06, 0.1, 0, 0, 0, left);
    box(GLOVE_PAD, 0.06, 0.015, 0.06, 0, 0.03, -0.01, left);
    box(CUFF, 0.11, 0.11, 0.05, -0.02, -0.01, 0.07, left);
    box(this.sleeve, 0.1, 0.1, 0.34, -0.05, -0.03, 0.25, left);
    left.position.set(-0.15, 0.01, 0.02);
    g.add(left);
    // Tay phải cầm kìm cắt (không có bộ gỡ bom)
    const pliers = new THREE.Group();
    const jawL = new THREE.Group(), jawR = new THREE.Group();
    box(METAL, 0.01, 0.01, 0.05, 0, 0, -0.025, jawL);
    box(METAL, 0.01, 0.01, 0.05, 0, 0, -0.025, jawR);
    jawL.position.set(-0.006, 0, -0.02); jawR.position.set(0.006, 0, -0.02);
    pliers.add(jawL, jawR);
    box(0xb03030, 0.014, 0.014, 0.08, -0.01, -0.004, 0.03, pliers);
    box(0xb03030, 0.014, 0.014, 0.08, 0.01, -0.004, 0.03, pliers);
    box(GLOVE, 0.08, 0.07, 0.09, 0.0, -0.01, 0.05, pliers);
    box(CUFF, 0.11, 0.11, 0.05, 0.02, -0.02, 0.11, pliers);
    box(this.sleeve, 0.1, 0.1, 0.34, 0.05, -0.04, 0.29, pliers);
    g.add(pliers);
    // Bộ gỡ bom: hộp vàng có màn hình và dãy đèn tiến độ, kẹp vào bảng dây
    const kit = new THREE.Group();
    box(0xd8a520, 0.08, 0.035, 0.11, 0, 0, 0, kit);
    const kitScreen: THREE.Mesh = box(0x0e2a12, 0.055, 0.004, 0.035, 0, 0.019, -0.02, kit);
    kitScreen.material = SCREEN_IDLE;
    const kitLeds: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const l: THREE.Mesh = box(0x2a0d0d, 0.008, 0.004, 0.008, -0.024 + i * 0.012, 0.019, 0.02, kit);
      l.material = LED_OFF;
      kitLeds.push(l);
    }
    box(0x222222, 0.006, 0.006, 0.06, -0.02, -0.01, -0.08, kit).rotation.x = 0.5;
    box(0x222222, 0.006, 0.006, 0.06, 0.02, -0.01, -0.08, kit).rotation.x = 0.5;
    box(GLOVE, 0.085, 0.06, 0.09, 0.01, -0.03, 0.06, kit);
    box(CUFF, 0.11, 0.11, 0.05, 0.03, -0.04, 0.12, kit);
    box(this.sleeve, 0.1, 0.1, 0.34, 0.06, -0.06, 0.3, kit);
    g.add(kit);
    this.root.add(g);
    return { g, wires, pliers, jawL, jawR, kit, kitLeds, kitScreen, left };
  }

  /**
   * Gỡ bom (p: tiến độ 0..1). Không có bộ gỡ: kìm lần lượt cắt 3 dây. Có bộ gỡ: kẹp hộp vào bảng dây,
   * đèn sáng dần, cuối cùng cắt cả 3 dây và màn hình bật xanh.
   */
  private animateDefuse(kit: boolean, p: number, time: number) {
    if (!this.defuse) this.defuse = this.buildDefuse();
    const r = this.defuse;
    r.g.visible = true;
    const inP = clamp(p / 0.08, 0, 1), e = inP * inP * (3 - 2 * inP);
    // Bảng dây đưa lên từ dưới màn hình, nghiêng mặt về phía mắt
    r.g.position.set(0.02, -0.42 + 0.17 * e + Math.sin(time * 1.7) * 0.003, -0.42);
    r.g.rotation.set(0.75, 0, 0);
    r.left.position.y = 0.01 + Math.sin(time * 2.3) * 0.002;
    r.pliers.visible = !kit;
    r.kit.visible = kit;
    let cut = 0;
    if (!kit) {
      // Mỗi dây 1/3 thời gian: đưa kìm tới, mở hàm, cắt
      const seg = Math.min(2, Math.floor(p * 3));
      const local = p * 3 - seg;
      cut = Math.min(3, Math.floor(p * 3 + 0.04));
      const x = -0.055 + seg * 0.055;
      const reach = clamp(local / 0.35, 0, 1);
      r.pliers.position.set(0.16 + (x + 0.012 - 0.16) * reach, 0.07 - 0.04 * reach, 0.06 - 0.06 * reach);
      r.pliers.rotation.set(-0.2, 0.25 * (1 - reach), 0);
      // Lách hàm kìm vài lần (dò dây) rồi bóp mạnh cuối đoạn
      const open = local > 0.85 ? 0 : local > 0.35 ? 0.3 + 0.15 * Math.sin(local * 40) : 0.35;
      r.jawL.rotation.y = open; r.jawR.rotation.y = -open;
    } else {
      cut = p >= 0.96 ? 3 : 0;
      r.kit.position.set(0.04, 0.035 + Math.sin(time * 9) * 0.0015, 0.02);
      r.kit.rotation.set(-0.1, -0.15, 0);
      const lit = Math.min(5, Math.floor(p * 5 + 1e-6));
      r.kitLeds.forEach((l, i) => { l.material = i < lit ? LED_ON : LED_OFF; });
      r.kitScreen.material = p >= 0.96 ? SCREEN_ON : SCREEN_IDLE;
    }
    // Dây đã cắt: hai nửa bật cong lên, tách xa nhau
    r.wires.forEach((w, i) => {
      const done = i < cut;
      w.a.rotation.x = done ? 0.45 : 0;
      w.b.rotation.x = done ? -0.45 : 0;
    });
  }

  /** Dao: chuột trái = chém ngang, chuột phải = kéo về rồi đâm mạnh. */
  knifeSwing(heavy: boolean) { this.knifeAnim = { heavy, t: 0 }; this.knifeNew = true; }
  /** Vừa có nhát chém / đâm mới (tay .glb chạy lại động tác từ đầu). */
  private knifeNew = false;

  /** Lựu vừa rời tay: chạy động tác vung tay với quả lựu đó (dù ô lựu đã đổi). */
  throwGrenade(id: WeaponId, lob: boolean) {
    this.nadeLob = lob;
    this.nadeThrow = 0;
    this.nadeThrowId = id;
    this.pinAnim = -1;
    // Tay .glb: giữ quả lựu này tới hết động tác ném (từ ngay trước lúc buông tới cuối clip)
    const r = this.guns.get(id)?.glb;
    const clip = r?.clips.get(this.nadeLob ? 'Lob' : 'Throw');
    this.nadeThrowDur = GRENADE_THROW_TIME;
    if (r && clip) {
      const rel = ViewModel.mark(r, 'release_time', clip.name) ?? clip.duration * 0.4;
      this.nadeThrowDur = Math.max(0.2, clip.duration - Math.max(0, rel - 0.08));
    }
  }
  /** Thời lượng hiển thị động tác ném hiện tại; ném thấp tay (chuột phải) dùng động tác Lob. */
  private nadeThrowDur = GRENADE_THROW_TIME;
  private nadeLob = false;

  /** Bắt đầu động tác ném bom: vung ra sau rồi quăng tới trước. */
  throwBomb() { this.bombThrow = 0; }

  /** Phím F: xoay súng ngắm nghía (huỷ khi bắn, nạp đạn, đổi súng, ngắm ống). */
  inspect() { if (this.inspectT < 0) this.inspectT = 0; }

  onShot() {
    this.inspectT = -1;
    const v = this.shown ? this.guns.get(this.shown) : null;
    if (v?.glb) v.glb.firePending = true;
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
    // Gỡ bom: cất súng, hiện hai tay thao tác trên bảng dây của bom
    const defusing = c.action?.kind === 'defuse';
    if (defusing) {
      const a = c.action!;
      if (this.shown) this.guns.get(this.shown)!.g.visible = false;
      this.flash.visible = false;
      this.prongs.visible = false;
      this.flashLight.intensity = 0;
      this.root.position.copy(this.offset);
      this.root.rotation.set(0, 0, 0);
      this.animateDefuse(c.kit, clamp((time - a.start) / (a.end - a.start), 0, 1), time);
      this.barrelDir.set(0, 0, -1);
      return;
    }
    if (this.defuse?.g.visible) {
      this.defuse.g.visible = false;
      if (this.shown) this.guns.get(this.shown)!.g.visible = true;
    }
    if (this.nadeThrow >= 0) {
      this.nadeThrow += dt / this.nadeThrowDur;
      if (this.nadeThrow >= 1) { this.nadeThrow = -1; this.nadeThrowId = null; }
    }
    const throwing = this.nadeThrow >= 0 && !!this.nadeThrowId;
    // Tay .glb theo trang phục phe của người đang xem (cảnh sát / khủng bố): đổi phe thì dựng lại
    const outfit = outfitOf(c.side);
    const swatArms = swatArmsFor(outfit);
    if (outfit !== this.outfit || swatArms !== this.swatArms) {
      this.outfit = outfit;
      this.swatArms = swatArms;
      for (const [id, g] of this.guns) if (id !== 'bom') { this.root.remove(g.g); this.guns.delete(id); if (this.shown === id) this.shown = null; }
    }
    const def = throwing ? WEAPONS[this.nadeThrowId!] : c.weapon.def;
    if (this.shown !== def.id) {
      this.inspectT = -1;
      if (this.shown) this.guns.get(this.shown)!.g.visible = false;
      let v = this.guns.get(def.id);
      if (!v) { v = this.build(def.id); this.guns.set(def.id, v); }
      v.g.visible = true;
      this.shown = def.id;
      // Cầm lại vũ khí: xoá động tác dở của lần cầm trước (đổi súng nhanh 2 ↔ 3 khi đang rút dở thì clip "Draw"
      // cũ vẫn mang tên Draw nên không được chạy lại từ đầu) → lần nào cũng chạy động tác rút lên
      const r = v.glb;
      if (r) {
        r.one?.stop(); r.prev?.stop();
        r.one = r.prev = null;
        r.oneName = null;
        r.oneW = r.prevW = 0;
        r.shell = 'none';
        r.firePending = false;
      }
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
    // Tay .glb đã có hoạt ảnh đi / chạy: chỉ giữ chút lắc theo cài đặt
    const bobAmt = clamp(sp / 5.5, 0, 1) * this.bobScale * (v.glb ? 0.25 : 1);
    // Lắc theo chuột
    this.swayX += (clamp(-mouseDX * 0.0006, -0.04, 0.04) - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (clamp(mouseDY * 0.0006, -0.04, 0.04) - this.swayY) * Math.min(1, dt * 10);

    // Rút súng / nạp đạn / đặt bom: hạ súng xuống
    let lower = 0;
    if (time < c.drawEnd && !throwing && !v.glb) lower = clamp((c.drawEnd - time) / def.drawTime, 0, 1);
    if (c.isReloading(time) && !v.glb) {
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
        if (v.glb) { if (this.inspectT >= 1) this.inspectT = -1; }   // tay .glb: dùng hoạt ảnh Inspect
        else {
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
    if (kind === 'knife') { if (!v.glb) this.animateKnife(v.g, dt); }
    else this.knifeAnim = null;
    // Lửa đầu nòng
    this.flashTime -= dt;
    const gun = def.slot === 'primary' || def.slot === 'secondary';
    if (v.glb) showSuppressor(v.glb.gun, def.id, c.weapon.suppressorOff);
    this.flash.visible = this.flashTime > 0 && gun && (def.sound !== 'silenced' || !!c.weapon.suppressorOff);
    if (v.glb) {
      this.animateGlb(v.glb, c, def, dt, time, throwing);
      // Ngắm thước (súng máy): dời tay để điểm ngắm Sight của súng nằm đúng giữa màn hình
      if (this.ads > 0.001 && v.glb.sight) {
        this.root.updateMatrixWorld(true);
        const s = this.root.worldToLocal(v.glb.sight.getWorldPosition(_v));
        const k = this.ads;
        this.root.position.x += (-s.x - this.root.position.x) * k;
        this.root.position.y += (-s.y - this.root.position.y) * k;
      }
      this.root.updateMatrixWorld(true);
      v.muzzle.copy(this.root.worldToLocal(ViewModel.muzzleOf(v.glb, _v)));
      // Hướng nòng: trục +Z của súng (nòng hướng ra trước) đổi sang toạ độ của root
      const gun = v.glb.leftShot && v.glb.gunL ? v.glb.gunL : v.glb.gun;
      gun.getWorldQuaternion(_q);
      _fwd.set(0, 0, 1).applyQuaternion(_q);
      this.root.getWorldQuaternion(_q).invert();
      this.barrelDir.copy(_fwd.applyQuaternion(_q)).normalize();
    } else this.barrelDir.set(0, 0, -1);
    // Chớp lửa phụt ra TRƯỚC đầu nòng (tâm chớp cách đầu nòng một đoạn theo hướng nòng), không đè lên thân nòng
    const big = def.kind === 'shotgun' || def.kind === 'sniper' || (def.kind === 'rifle' && def.sound === 'heavy');
    const reach = (big ? 0.085 : 0.06) * (0.9 + Math.random() * 0.2);
    this.flash.position.copy(v.muzzle).addScaledVector(this.barrelDir, reach);
    this.flash.scale.setScalar((big ? 1.25 : def.kind === 'pistol' || def.kind === 'smg' ? 0.85 : 1) * (this.fancy ? 0.8 : 1));
    this.prongs.visible = this.fancy && this.flash.visible;
    if (this.prongs.visible) {
      this.prongs.position.copy(v.muzzle).addScaledVector(this.barrelDir, 0.01);
      this.prongs.quaternion.setFromUnitVectors(_zUnit, this.barrelDir);
      this.prongs.rotateZ(this.flash.rotation.z);
      const len = (big ? 0.3 : def.kind === 'pistol' ? 0.16 : 0.22) * (0.85 + Math.random() * 0.3);
      this.prongs.scale.set(len * 0.45, len * 0.45, len);
    }
    // Ánh nóng: sáng nhất ngay lúc bắn rồi tắt nhanh, đặt sát đầu nòng để hắt lên nòng, ốp tay và găng tay trái
    const lit = this.flash.visible ? Math.max(0, this.flashTime / 0.05) : 0;
    this.flashLight.position.copy(v.muzzle).addScaledVector(this.barrelDir, 0.02);
    this.flashLight.intensity = lit * (big ? 2.2 : 1.6);
  }

  /**
   * Vị trí đầu nòng trên màn hình (toạ độ NDC −1..1) theo camera vẽ tay súng — để vệt đạn của mình xuất phát
   * đúng chỗ đầu nòng đang hiện trên màn hình (tay súng vẽ bằng camera riêng, góc nhìn khác camera cảnh).
   */
  muzzleNdc(out: THREE.Vector3): THREE.Vector3 | null {
    const v = this.shown ? this.guns.get(this.shown) : null;
    if (!v || !this.root.visible) return null;
    this.root.updateMatrixWorld(true);
    const p = this.root.localToWorld(out.copy(v.muzzle));
    // out.x, out.y: vị trí trên màn hình; out.z: khoảng cách từ mắt tới đầu nòng (m) — camera tay súng nằm ở gốc toạ độ
    const dist = p.length();
    p.project(this.camera as THREE.PerspectiveCamera);
    out.z = dist;
    return out;
  }
}
