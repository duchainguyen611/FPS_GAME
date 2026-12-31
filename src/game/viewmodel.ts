import * as THREE from 'three';
import { applyDraw, drawStyleFor } from './fpDraw';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp } from '../core/math';
import { applySwatArms, applyThiefArms, armSkinOf, fpModel, looseSuppressor, showSuppressor, swatArmsFor, weaponFile, outfitOf, type Outfit } from './assets';
import { muzzleFlashTexture } from './graphics';
import { buildFlameProngs, flameTexture } from './effects';
import type { Character } from './character';
import { FpPin } from './fpPin';
import { turnBarrels } from './gunBarrels';
import { GRENADE_COLOR, GUN_LOOK, lookParts } from './meshes';
import { WEAPONS, type WeaponId } from './weapons';
import { FpHands } from './fpHandRig';
import { reloadStyleOf } from './fpReloadApi';
import { ShellEjector, ejectPort } from './shellEject';
import { defuseLid, buildBombBody, BOMB_BOTTOM, BOMB_CENTER_Z, BOMB_LED_OFF, BOMB_LED_ON, BOMB_SCREEN_IDLE, BOMB_SCREEN_ON } from './bombModel';
import { WorkBreak } from './kneel';
import { BombArms, BombHands, DefuseHands, plantPose, plantSpot, cutPose, kitPose } from './fpBombHands';
import { BandageClock, BandageRig } from './fpBandage';
import type { FpBolt } from './fpBolt';
import { lightUp, type LightKind } from './vucDa/lightGuns';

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
/**
 * Bom trên tay: thân bom (nhóm riêng, nghiêng khi đặt xuống đất) và hai tay (không nghiêng theo thân, ống tay luôn chạy
 * về phía camera nên thấy rõ). Tay phải có ngón trỏ duỗi để gõ mã, tay trái giữ mép trái thân bom.
 */
interface BombRig {
  body: THREE.Group; leds: THREE.Mesh[]; screen: THREE.Mesh;
  /** Nhóm mang thân bom (hạ thấp, đưa xa khi đặt). Khi có tay .glb, nhóm này nằm trong nhóm chứa cùng cảnh tay. */
  holder: THREE.Group;
  /** Tay 5 ngón .glb (fpBombHands.ts). Không có thì dùng tay khối cũ (finger, hand). */
  hands?: BombHands; finger?: THREE.Group; hand?: THREE.Group;
}
/** Toạ độ (trong thân bom) của phím thứ k trên bàn phím 3×3, của chỗ hai tay giữ hai mép, của đầu ngón trỏ (trong nhóm tay phải). */
const bombKey = (k: number, out: THREE.Vector3) => out.set(-0.06 + (k % 3) * 0.035, 0.072, -0.03 - Math.floor(k / 3) * 0.03);
const BOMB_HOLD_L = new THREE.Vector3(-0.155, 0.0, -0.065), BOMB_HOLD_R = new THREE.Vector3(0.155, 0.0, -0.065);
const FINGER_TIP = new THREE.Vector3(-0.068, -0.05, -0.02);
const _t = new THREE.Vector3();
const _e = new THREE.Euler();
const _m4 = new THREE.Matrix4(), _m5 = new THREE.Matrix4();
const _qBase = new THREE.Quaternion(), _qT = new THREE.Quaternion(), _qTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.1);
const _baseInv = new THREE.Matrix4(), _t2 = new THREE.Vector3();
const _gp = new THREE.Vector3(), _gs = new THREE.Vector3(), _gq = new THREE.Quaternion(), _one3 = new THREE.Vector3(1, 1, 1), _yAxis = new THREE.Vector3(0, 1, 0);
/** Lựu đạn trên tay: quả lựu (ẩn khi rời tay), khoen chốt và tay trái giật chốt. */
interface GrenadeRig { nade: THREE.Group; ring: THREE.Object3D; ringRest: THREE.Vector3; hand: THREE.Group; handRest: THREE.Vector3 }
/**
 * Tay + vũ khí .glb (fp/<police|thief>/<vũ khí>.glb): hoạt ảnh đứng / đi / chạy chạy nền, rút súng / bắn /
 * nạp đạn / xem súng / chém / rút chốt / ném chạy một lần đè lên. Hoạt ảnh làm khớp sẵn cho từng khẩu
 * (tay trái tới đúng ốp tay, băng đạn theo tay khi nạp) nên chỉ việc chọn và trộn.
 */
const _d = new THREE.Vector3();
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
  /** Giữ súng trong khung lúc nạp theo clip gốc (reloadSteady): xương WeaponSocket, tư thế nghỉ (hệ g), mức khử đã lọc. */
  steady?: { g: THREE.Object3D; sock: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3; k: number };
  muzzle: THREE.Object3D; sight: THREE.Object3D | null;
  /** Súng săn nạp từng viên: mở (ReloadStart) → nhét từng viên (ReloadShell lặp) → đóng (ReloadEnd). */
  shell: 'none' | 'start' | 'loop' | 'end';
  /** Tay khoá dựng bằng code (fpBolt.ts), null nếu súng không có. */
  bolt: FpBolt | null;
  /** Dao: lần chém nhẹ sau dùng động tác Slash2 (xen kẽ hai đường chém). */
  slashAlt: boolean;
  extras: Record<string, unknown>;
  /** Bàn tay 5 ngón (khẩu có chỗ cầm trong fpGrips.ts): IK cổ tay + tư thế ngón; trigT: còn bao lâu ngón trỏ giữ bóp cò. */
  hands: FpHands | null;
  trigT: number;
  /** Lựu: tay trái kẹp khoen và giật chốt (fpPin.ts). */
  pin?: FpPin | null;
}
/** Súng lò rèn của Vượt ải không văng vỏ, không chớp lửa thuốc súng: nỏ, súng phun lửa, súng tia sáng. */
const NO_SHELL: ReadonlySet<string> = new Set(['forge_crossbow', 'forge_flame', 'forge_ray']);
/** Gỡ bom: bảng dây của bom (3 dây, mỗi dây 2 nửa để tách ra khi cắt), tay phải cầm kìm hoặc bộ gỡ bom. */
interface DefuseRig {
  /** g: nhóm chứa (bật / tắt hiện); base: nhóm mang thân bom và dụng cụ (dịch theo nhịp thở, lúc đưa tay vào). */
  g: THREE.Group; base: THREE.Group;
  /** Tay 5 ngón .glb và phe đã dựng tay (đổi phe thì dựng lại). */
  hands: DefuseHands | null; outfit: Outfit; swat: boolean;
  /** Thân bom nằm dưới đất (nghiêng mặt trên về phía mắt), nắp bàn phím lật lên để lộ bảng dây. */
  body: THREE.Group; lid: THREE.Group; armed: THREE.Mesh;
  wires: { a: THREE.Object3D; b: THREE.Object3D }[];
  pliers: THREE.Group; jawL: THREE.Object3D; jawR: THREE.Object3D;
  kit: THREE.Group; kitLeds: THREE.Mesh[]; kitScreen: THREE.Mesh; kitBtn: THREE.Mesh;
  left: THREE.Group;
}
/** Gỡ bom (toạ độ trong thân bom): x của 3 dây, độ cao mặt dây, z chỗ cắt; mép trái tay trái giữ; chỗ kẹp bộ gỡ. */
const WIRE_X = [-0.055, 0, 0.055], WIRE_Y = 0.064, WIRE_CUT_Z = -0.065;
const DEFUSE_HOLD_L = new THREE.Vector3(-0.155, 0.0, -0.065);
const KIT_AT = new THREE.Vector3(0.1, 0.095, -0.03);   // đáy hộp nằm trên gờ bảng dây (kể cả lúc ấn, lúc vặn)
/** Nút bấm của bộ gỡ (hệ hộp): mặt trên, góc xa bên phải, ngay dưới đầu ngón cái. */
const KIT_BTN = new THREE.Vector3(0.031, 0.022, -0.045);
/** Đầu hàm kìm trong nhóm kìm. */
const JAW_TIP = new THREE.Vector3(0, 0, -0.07);
/** Dụng cụ gỡ đi từ trên xuống: điểm chờ cao hơn chỗ làm TOOL_ABOVE m theo pháp tuyến mặt trên bom; tới đó ở TOOL_DESCEND_AT
 *  phần đường đi rồi hạ thẳng xuống. TOOL_HOP: nhấc kìm khi sang dây kế. */
const TOOL_ABOVE = 0.12, TOOL_DESCEND_AT = 0.6, TOOL_HOP = 0.05;
/** Pháp tuyến mặt trên thân bom gỡ (thân nghiêng 1,1 rad về phía mắt) trong hệ base. */
const _up = new THREE.Vector3(0, Math.cos(1.1), Math.sin(1.1));
const _above = new THREE.Vector3(), _rise = new THREE.Vector3(), _t3 = new THREE.Vector3();
/** Đường dụng cụ: rest → phía trên `at` → hạ xuống `at` theo k 0..1 (ghi vào out). */
function toolPath(rest: THREE.Vector3, at: THREE.Vector3, k: number, out: THREE.Vector3) {
  _above.copy(at).addScaledVector(_up, TOOL_ABOVE);
  if (k >= TOOL_DESCEND_AT) return out.lerpVectors(_above, at, ease((k - TOOL_DESCEND_AT) / (1 - TOOL_DESCEND_AT)));
  // Chỗ nghỉ ở dưới mép phải: nhấc lên tới độ cao điểm chờ trước (nửa đầu), rồi mới đưa ngang tới trên bom (nửa sau)
  _rise.copy(rest).addScaledVector(_up, _t3.subVectors(_above, rest).dot(_up));
  const h = k / TOOL_DESCEND_AT;
  return h < 0.5 ? out.lerpVectors(rest, _rise, ease(h / 0.5)) : out.lerpVectors(_rise, _above, ease((h - 0.5) / 0.5));
}
/** Dây đứt bật ra: nảy tắt dần (t giây sau khi cắt). */
const PLIER_STEEL = 0xa8adb4;
const springOut = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-t * 7) * Math.cos(t * 22));
interface VmGun { g: THREE.Group; muzzle: THREE.Vector3; kick: number; bomb?: BombRig; nade?: GrenadeRig; glb?: GlbRig }
const _v = new THREE.Vector3(), _kv = new THREE.Vector3();
/**
 * Mọi khẩu dựng sẵn (prebuild) đều là con của root; root.updateMatrixWorld(true) (3 lần / khung) và lượt vẽ đi qua CẢ cây
 * xương / khối của ~40 khẩu đang ẩn (tay 5 ngón: hàng trăm node mỗi khẩu) — phần lớn thời gian khung khi cầm súng.
 * Khẩu ẩn bỏ qua cập nhật ma trận; hiện lại thì lần cập nhật kế tiếp (force) tính lại đủ. Không đổi hình: khẩu ẩn không vẽ.
 */
function skipHiddenMatrices<T extends { g: THREE.Object3D }>(v: T): T {
  const g = v.g, base = THREE.Object3D.prototype.updateMatrixWorld;
  g.updateMatrixWorld = function (force?: boolean) { if (this.visible) base.call(this, force); };
  return v;
}
/** Huỷ đặt bom giữa chừng: thời gian tay và bom về tư thế cầm (giây, theo quy ước blend 0,15–0,25 s). */
const PLANT_CANCEL = 0.2;
/** Quỳ đặt / gỡ bom: thời gian hạ / đứng (giây) và độ cao mắt khi quỳ (m). */
const KNEEL_TIME = 0.35, KNEEL_EYE = 0.85;
/** Đặt xong / huỷ: camera ngẩng từ chỗ nhìn bom về góc nhìn của người chơi trong ngần này giây (thấy bom nằm lại). */
const PLANT_LOOK_BACK = 0.6;
/** Bỏ dở giữa chừng (có địch): ngẩng lên nhanh hơn. Đã bắn thì ngẩng, đứng thẳng gần như tức thì để thấy đúng chỗ đạn đang tới. */
const STOP_LOOK_BACK = 0.3, ACT_LOOK_BACK = 0.08;
/** Gỡ bom: đặt bom của tay đúng chỗ quả bom thật (true) hay giữ hoạt ảnh gỡ cũ theo camera (false, người dùng chọn). */
const DEFUSE_ON_WORLD_BOMB = false;
/** Gỡ bom: thời gian (giây) hai tay đưa từ dưới khung hình lên tới bom, camera cúi nhìn xuống (cùng lúc quỳ). */
const DEFUSE_INTRO = 0.55;
/** Gỡ bom: thời gian (giây) cất súng (hạ xuống khỏi khung hình) trước khi hai tay đưa tới bom. */
const DEFUSE_HOLSTER = 0.2;
/** Góc mở nắp bom của tay gỡ (rad): quá 90° để nắp nằm ngả ra sau, không vướng kìm. */
const DEFUSE_LID_OPEN = 2.95;
const _q = new THREE.Quaternion();
const _fwd = new THREE.Vector3();
/** Khẩu to / bullpup sát camera (P90, AUG, FAMAS): đẩy súng ra xa thêm (m) để nhìn như các khẩu khác. */
export const VM_PUSH: Record<string, number> = { p90: 0.15, aug: 0.06, famas: 0.06 };
/**
 * Khoe súng (F): clip gốc khoe mặt phải rồi mới tới mặt trái. Súng báng thẳng không có cán thì tay phải nắm ngay mặt phải cổ báng, nửa đầu clip
 * che hơn 40% súng (người dùng 2026-12-29: Kar98k "sửa cầm sao cho ít hiện tay phải nhất"; đo bằng scripts/gun-inspect-cover.mjs)
 * → vào clip từ mốc này (phần của clip), khoe luôn mặt trái.
 */
const INSPECT_FROM: Partial<Record<string, number>> = { kar98k: 0.55, nova: 0.55 };
/** Tốc độ trộn (1/s) từ dáng cầm sang dáng khoe của các khẩu trên: chậm hơn 12/s mặc định vì dáng khoe lệch xa dáng cầm. */
const INSPECT_FROM_BLEND = 3.2;
const _zUnit = new THREE.Vector3(0, 0, 1);
/**
 * Nạp đạn theo clip .glb gốc (2026-12-24): clip Reload xoay / hạ xương WeaponSocket tới ~30° (AK: thân súng, tay cầm
 * và băng rơi xuống dưới mép màn hình, người chơi chỉ thấy nòng — "nạp đạn bị mất tay"). Khử phần lệch đó bằng cách
 * xoay / dời CẢ cụm tay + súng (nhóm g, cứng) quanh ổ súng: tay vẫn bám súng đúng như clip, chỉ cả cụm ở lại trong khung.
 * RELOAD_STEADY = phần lệch được khử (0 = clip gốc, 1 = súng đứng yên như lúc nghỉ); RELOAD_STEADY_TAU = lọc vào / ra (s).
 */
const RELOAD_STEADY = 0.75, RELOAD_STEADY_TAU = 0.08;
const _sq = new THREE.Quaternion(), _sq2 = new THREE.Quaternion(), _sp = new THREE.Vector3(), _sp2 = new THREE.Vector3();
function steadyOf(scene: THREE.Object3D, g: THREE.Group): GlbRig['steady'] {
  const sock = scene.getObjectByName('WeaponSocket');
  if (!sock) return undefined;
  // Gọi sau mixer.update(0) với Idle trọng số 1 (buildGlb): tư thế nghỉ của ổ súng trong hệ g
  g.updateMatrixWorld(true);
  const q = sock.getWorldQuaternion(new THREE.Quaternion()).premultiply(g.getWorldQuaternion(_sq).invert());
  const p = g.worldToLocal(sock.getWorldPosition(new THREE.Vector3()));
  return { g, sock, q, p, k: 0 };
}
function reloadSteady(st: NonNullable<GlbRig['steady']>, on: boolean, dt: number) {
  const g = st.g;
  const keep = (globalThis as { __vmReloadSteady?: number }).__vmReloadSteady ?? RELOAD_STEADY;   // đo trước/sau: 0 = clip gốc
  st.k += ((on ? keep : 0) - st.k) * (dt > 0.1 ? 1 : 1 - Math.exp(-dt / RELOAD_STEADY_TAU));
  if (st.k < 1e-4) { if (g.position.lengthSq() || g.quaternion.w !== 1) { g.position.set(0, 0, 0); g.quaternion.identity(); } st.k = 0; return; }
  // Ổ súng theo clip, trong hệ g chưa xoay (bỏ xoay / dời khử của khung trước)
  g.position.set(0, 0, 0); g.quaternion.identity();
  g.updateMatrixWorld(true);
  const q = st.sock.getWorldQuaternion(_sq).premultiply(g.getWorldQuaternion(_sq2).invert());
  const p = g.worldToLocal(st.sock.getWorldPosition(_sp));
  // C = lệch (nghỉ ← clip) theo mức k; xoay quanh ổ súng rồi dời ổ súng về phía chỗ nghỉ
  // (slerp từ đơn vị: không dùng slerpQuaternions(a, this) — hàm chép a đè lên chính đích)
  const c = _sq2.copy(st.q).multiply(q.invert());
  _sq.copy(c); c.identity().slerp(_sq, st.k);
  g.quaternion.copy(c);
  g.position.copy(p).sub(_sp2.copy(p).applyQuaternion(c)).add(_sp2.copy(st.p).sub(p).multiplyScalar(st.k));
  g.updateMatrixWorld(true);
}
/**
 * 2026-12-24 người dùng: rút súng và nạp đạn về y như bản cũ (80c4bbe, clip .glb gốc), giữ cách cầm 5 ngón.
 * Tắt lớp rút fpDraw, style nạp fpReload*, lớp rút lựu; để code tại chỗ (đặt false để bật lại).
 */
const oldDR = () => !(globalThis as { __vmNewDR?: boolean }).__vmNewDR;   // __vmNewDR: bật lại cách mới để đo so sánh (fp-clip-check NEWDR=1)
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

const LED_OFF = BOMB_LED_OFF, LED_ON = BOMB_LED_ON, SCREEN_IDLE = BOMB_SCREEN_IDLE, SCREEN_ON = BOMB_SCREEN_ON;
/** Số chữ số mã khi đặt bom (mỗi chữ số một tiếng bíp). */
export const PLANT_DIGITS = 7;

/** Tay + súng góc nhìn thứ nhất ở góc dưới phải. */
export class ViewModel {
  root = new THREE.Group();
  private guns = new Map<WeaponId, VmGun>();
  private shown: WeaponId | null = null;
  /** Vũ khí đang hiện trên tay (null = không có). */
  get shownWeapon(): WeaponId | null { return this.shown; }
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
  /** Tư thế đặt bom khung trước (để huỷ giữa chừng thì tay về mềm) và lúc bắt đầu huỷ (−1: không huỷ). */
  private plantLast: { down: number; reach: number; key: THREE.Vector3 } | null = null;
  private plantCancelAt = -1;
  /** Lúc thôi gỡ bom (−1: đang gỡ hoặc đã rút tay xong). */
  private defuseEnd = -1;
  private kneelT = 0;
  private brk = new WorkBreak();
  /** Độ hạ mắt (m) khi quỳ đặt / gỡ bom; camera góc nhìn thứ nhất trừ đi (game.ts). Không ảnh hưởng va chạm, hitbox. */
  kneelDrop = 0;
  /** 0..1: đặt bom, camera cúi nhìn bom trên đất (game.ts trộn pitch camera về PLANT_LOOK_PITCH theo số này). */
  plantLook = 0;
  /** 0..1: bom đã xuống tới đất (giữ 1 cả lúc buông). game.ts trộn FOV tay súng về FOV camera chính theo số này để bom
   * dưới đất của tay khớp đúng chỗ trên màn hình với bom thật hiện ra lúc đặt xong. */
  plantGround = 0;
  /** Điểm (thế giới) camera quay nhìn vào khi quỳ đặt / gỡ bom, trọng số plantLook. */
  lookAt = new THREE.Vector3();
  /** Bom đã đặt (thế giới, game.ts gán): gỡ bom thì tay làm việc đúng chỗ, đúng hướng quả bom này. */
  bombWorld: THREE.Object3D | null = null;
  /** Khung gỡ bom hiện tại đặt bom của tay theo bom thật (true) hay theo hệ camera như cũ (không có bom thật). */
  private defuseWorld = false;
  /** Hướng nhìn (yaw) của người đang xem, cập nhật mỗi khung. */
  private viewYaw = 0;
  /** Camera chính (thế giới). Tay súng nằm ở cảnh riêng, camera riêng tại gốc → hệ tay súng = hệ camera chính. */
  worldCamera: THREE.Camera | null = null;
  /** Chỗ bom nằm dưới đất (thế giới) và hướng người đặt, cập nhật mỗi khung khi cầm bom. */
  private plantAt = new THREE.Vector3();
  private plantYaw = 0;
  /** Tư thế tay bom của khung hình (animateBomb tính, placeBomb đặt sau khi root đã xong khung hình). */
  private bombPend = { down: 0, reach: 0, key: new THREE.Vector3(), press: 0, lift: 0 };
  /** Hết động tác rút theo hình (≥ c.drawEnd): rút trong lúc tay gỡ bom đang rút xuống thì chạy lại từ đầu khi tay rút xong. */
  private lateDrawEnd = -1;
  /** Đang tháo / lắp ống giảm thanh cũng khoá bắn bằng drawEnd, nhưng súng vẫn trên tay: không phải đang rút. */
  private drawEndOf(c: Character) { return c.muffle ? -1 : Math.max(c.drawEnd, this.lateDrawEnd); }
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
  /** Bộ tay khủng bố của người đang xem (armSkinOf): tay áo, da / găng khớp nhân vật người thứ ba. */
  private armSkin = '';
  /** Bộ tay mỗi vũ khí đang mặc; khác armSkin thì thay đồ lúc cầm lên. */
  private readonly gunSkin = new WeakMap<VmGun, string>();
  static readonly BOMB_THROW_TIME = 0.28;
  private defuse: DefuseRig | null = null;

  constructor(private camera: THREE.Camera, private sleeve: number) {
    camera.add(this.root);
    camera.add(this.shells.group);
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
    else applyThiefArms(a.scene, this.armSkin);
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
    const idle = loop('Idle'), walk = loop('Walk'), run = loop('Run');
    // Bàn tay 5 ngón: đo vị trí cổ tay lúc đứng yên (khung đầu Idle) làm mốc cho IK
    let hands: FpHands | null = null;
    if (a.scene.getObjectByName('FingerHand_R')) { mixer.update(0); hands = new FpHands(a.scene, file); }
    // Dao: bản cũ không có tay trái trong khung (GLB dao chỉ có tay găng phải) → ẩn bàn tay 5 ngón trái, khỏi hiện ở mép trái khi chém
    // (Người dùng 2026-12-24 muốn thấy tay trái khi cầm dao: không ẩn FingerHand_L nữa — trước đây ẩn làm lộ cẳng tay cụt.)
    return {
      g, muzzle: new THREE.Vector3(), kick,
      glb: {
        mixer, kind: def.slot === 'knife' ? 'knife' : def.slot === 'grenade' ? 'grenade' : 'gun',
        clips, idle, walk, run, hands, trigT: 0,
        one: null, oneName: null, oneW: 0, prev: null, prevW: 0, wWalk: 0, wRun: 0, firePending: false,
        pin: def.slot === 'grenade' ? FpPin.of(a.scene) : null,
        gun, gunL: a.scene.getObjectByName('Weapon_' + file + '_L') ?? null, leftShot: false,
        muzzle: gun.getObjectByName('Muzzle') ?? gun.getObjectByName('Tip') ?? gun, sight: gun.getObjectByName('Sight') ?? null,
        shell: 'none', slashAlt: false, extras: a.extras,
        bolt: null, // tay khoá dựng bằng code đã tắt: người dùng thấy xấu hơn không có
        steady: steadyOf(a.scene, g),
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
      else if (time < this.drawEndOf(c)) { want = 'Draw'; dur = def.drawTime; from = time - (this.drawEndOf(c) - def.drawTime); }
      else if (c.pinPulled) {
        // Rút chốt: co giãn để khoen rời đúng lúc game cho ném (PIN_TIME), rồi giữ dáng sẵn sàng
        want = 'PullPin';
        const clip = r.clips.get('PullPin');
        const pin = ViewModel.mark(r, 'pin_pull_time');
        if (clip) dur = PIN_TIME * clip.duration / (pin ?? clip.duration);
      }
    } else if (time < this.drawEndOf(c)) { want = 'Draw'; dur = def.drawTime; from = time - (this.drawEndOf(c) - def.drawTime); }
    else if (r.kind === 'knife') {
      if (swing && ka) {
        if (!ka.heavy) r.slashAlt = !r.slashAlt;
        want = ka.heavy ? 'Stab' : r.slashAlt && r.clips.has('Slash2') ? 'Slash2' : 'Slash';
        dur = ka.heavy ? KNIFE_HEAVY_TIME : KNIFE_LIGHT_TIME;
      }
      // Khoe dao: không dùng clip Inspect (clip đưa tay rời cán, ngón lộn xộn) — FpHands xoay dao quanh chỗ nắm
    } else if (shot) {
      r.shell = 'none';
      want = r.clips.has('FireLeft') && (r.leftShot = !r.leftShot) ? 'FireLeft' : 'Fire';
    } else if (c.isReloading(time) && (oldDR() ? reloadStyleOf(weaponFile(def.id))?.held : reloadStyleOf(weaponFile(def.id)))) {
      // Có style nạp đạn thủ tục (fpReloadApi): bỏ clip Reload gốc (clip làm súng chĩa dựng lên) — súng giữ dáng Idle,
      // chỉ đi theo gunOffset / gunRot và mục tiêu tay của style (FpHands.applyStyle)
    } else if ((c.isReloading(time) || (c.reloadEnd > 0 && (r.shell === 'start' || r.shell === 'loop'))) && def.shellReload && r.clips.has('ReloadShell')) {
      // (reloadEnd > 0 mà đã quá giờ: viên vừa nhét chưa được tickWeapon cộng — vẫn đang nạp, không chạy đóng nạp rồi mở lại
      //  trong 1 khung giữa hai viên: tay súng giật 24–37° mỗi viên)
      // Súng săn: mở nạp (phần 0,3 s thêm vào lần nạp đầu) → nhét từng viên
      if (r.shell === 'none' || r.shell === 'end') r.shell = 'start';
      if (r.shell === 'start' && !busy('ReloadStart') && r.oneName === 'ReloadStart') r.shell = 'loop';
      if (r.shell === 'start') { want = 'ReloadStart'; dur = 0.3; }
      else { want = 'ReloadShell'; dur = c.loadTime(def); }
    } else if (c.isReloading(time)) { want = 'Reload'; dur = c.loadTime(def); from = time - (c.reloadEnd - c.loadTime(def)); }
    else if (r.shell === 'start' || r.shell === 'loop') { r.shell = 'end'; want = 'ReloadEnd'; }
    else if (this.inspectT >= 0) { want = 'Inspect'; dur = ViewModel.INSPECT_TIME; }
    // Động tác bắn / chém / đóng nạp / ném đang dở: cho chạy hết
    if (!want && r.oneName && FINISH.has(r.oneName) && busy(r.oneName)) want = r.oneName;
    if (r.shell === 'end' && want !== 'ReloadEnd') r.shell = 'none';
    if (want && !r.clips.has(want)) want = null;
    // Nhét viên: clip ReloadShell chạy một lượt rồi mở lượt mới, trộn mờ giữa hai lượt (bản sao clip, hai action riêng) —
    // LoopRepeat nhảy từ khung cuối về khung đầu trong 1 khung (tay trái Nova / XM1014 giật 4–12 cm mỗi viên)
    const shellWrap = want === 'ReloadShell' && r.oneName === 'ReloadShell' && !!r.one && r.one.time >= r.one.getClip().duration - 1e-4;
    const restart = shellWrap || want !== r.oneName || ((want === 'Fire' || want === 'FireLeft') && shot) || ((want === 'Slash' || want === 'Slash2' || want === 'Stab') && swing);
    if (want && restart) {
      let clip = r.clips.get(want)!;
      if (shellWrap && r.one!.getClip() === clip) {
        if (!r.clips.has('ReloadShell#2')) r.clips.set('ReloadShell#2', clip.clone());
        clip = r.clips.get('ReloadShell#2')!;
      }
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
      const skip = want === 'Inspect' ? INSPECT_FROM[def.id] ?? 0 : 0;
      if (skip) { act.time = skip * clip.duration; act.timeScale *= 1 - skip; }
      act.play();
      r.one = act;
      // Rút súng / ném: vào thẳng động tác (súng và tay cùng từ dưới lên, không lơ lửng ở dáng cầm)
      if (want === 'Draw' || want === 'Throw' || want === 'Lob') { r.oneW = 1; r.prev?.stop(); r.prev = null; r.prevW = 0; }
    }
    // Rút vũ khí / đổi lựu: bám theo đồng hồ game (drawEnd) thay vì chạy tự do, để tay lên đúng lúc được bắn/ném
    else if (want === 'Draw' && r.one && from >= 0) r.one.time = clamp(from * r.one.timeScale, 0, r.one.getClip().duration);
    r.oneName = want;
    // Mọi chuyển đổi đều trộn mượt trong ~0,1 s
    r.oneW = want ? Math.min(1, r.oneW + dt * (want === 'Inspect' && INSPECT_FROM[def.id] ? INSPECT_FROM_BLEND : 12)) : Math.max(0, r.oneW - dt * 8);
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
    // Súng lục: clip nghiêng súng để lộ ổ băng mà tay phải vẫn trong khung → giữ clip gốc (khử thì tay cầm rơi khỏi mép dưới)
    if (r.steady) reloadSteady(r.steady, r.kind === 'gun' && def.kind !== 'pistol' && (c.isReloading(time) || (!!def.shellReload && r.shell === 'end' && r.oneName === 'ReloadEnd')), dt);
    r.bolt?.update(dt);
    if (r.hands) {
      // Ngón trỏ giữ bóp cò trong lúc còn bắn (bắn liên thanh: giữ suốt loạt), nhả ra khi thôi bắn
      if (shot && r.kind === 'gun') r.trigT = Math.max(0.09, (60 / def.rpm) * 1.3);
      r.trigT = Math.max(0, r.trigT - dt);
      // Súng đôi: ngón trỏ của tay vừa bắn bóp cò (hai khẩu bắn luân phiên)
      const left = r.leftShot && !!r.gunL;
      // Rút / nạp: cánh tay theo clip .glb gốc (bản cũ 80c4bbe), không style nạp / lên đạn thủ tục; ngón vẫn 5 ngón
      const drawing = !throwing && time < this.drawEndOf(c);
      // Dao: luôn tay 5 ngón mới (người dùng: giữ dáng rút dao mới, không đổi tay cũ → mới), không theo clip
      // Súng săn: đoạn đóng nạp (ReloadEnd, sau khi hết isReloading) vẫn tính là clip nạp để tay về chỗ cầm dần; khung hình giữa
      // hai viên (hết giờ viên cũ, viên mới chưa tính) cũng vậy, không thì tay trái giật về ốp rồi quay lại
      const shellEnd = r.kind === 'gun' && !!def.shellReload && ((r.shell === 'end' && r.oneName === 'ReloadEnd') || (c.reloadEnd > 0 && (r.shell === 'start' || r.shell === 'loop')));
      const clip = drawing && r.kind !== 'knife' ? 'draw' as const : r.kind === 'gun' && (c.isReloading(time) || shellEnd) ? 'reload' as const : undefined;
      const inspect = this.inspectT >= 0 ? this.inspectT : undefined, muffle = throwing ? undefined : c.muffleU(time);
      if (!oldDR()) {
        const reload = r.kind === 'gun' && c.isReloading(time) ? { t: time - (c.reloadEnd - c.loadTime(def)), dur: c.loadTime(def) } : undefined;
        const ds = r.kind === 'gun' && time < this.drawEndOf(c) && def.drawTime > 0 ? drawStyleFor(def.id, def.kind) : null;
        const draw = ds ? { p: Math.max(0, 1 - (this.drawEndOf(c) - time) / def.drawTime), tiltFrom: ds.tiltFrom, rackAt: ds.rackAt, rackBack: ds.rackBack } : undefined;
        r.hands.update({ fire: r.trigT > 0 && !left ? 1 : 0, fireL: r.trigT > 0 && left ? 1 : 0, dt, reload, draw, inspect, muffle });
      } else {
        // Súng săn nạp từng viên: tiến độ không theo từng viên (không về chỗ cầm giữa các viên) — mở nạp 0→0,1,
        // nhét đạn 0,5, đóng nạp 0,5→1 (cửa sổ về chỗ cầm nằm trong đoạn đóng nạp)
        const prog = r.one ? clamp(r.one.time / Math.max(1e-3, r.one.getClip().duration), 0, 1) : 1;
        // P90, R8: động tác nạp dựng riêng (fpReloadHeld.ts), không theo clip
        const held = clip === 'reload' && !!reloadStyleOf(weaponFile(def.id))?.held;
        const reload = held ? { t: time - (c.reloadEnd - c.loadTime(def)), dur: c.loadTime(def) } : undefined;
        const clipP = clip === 'reload' && def.shellReload ? (r.shell === 'start' ? 0.1 * prog : r.shell === 'end' ? 0.5 + 0.5 * prog : 0.5)
          : clip === 'reload' ? clamp(1 - (c.reloadEnd - time) / c.loadTime(def), 0, 1)
          : clip === 'draw' && def.drawTime > 0 ? clamp(1 - (this.drawEndOf(c) - time) / def.drawTime, 0, 1) : undefined;
        const feed = clip === 'reload' && def.shellReload && r.shell !== 'none' ? { phase: r.shell, q: prog, last: c.weapon.mag + 1 >= def.mag || c.weapon.reserve <= 1 } : undefined;
        r.hands.update({ fire: r.trigT > 0 && !left ? 1 : 0, fireL: r.trigT > 0 && left ? 1 : 0, dt, reload, muffle, feed, clip: held ? undefined : clip, clipP: held ? undefined : clipP, shotT: r.oneName === 'Fire' && r.one ? r.one.time : undefined, inspect, knife: r.kind === 'knife' && ka ? ka : undefined,
          knifeDraw: r.kind === 'knife' && drawing && def.drawTime > 0 ? clamp(1 - (this.drawEndOf(c) - time) / def.drawTime, 0, 1) : undefined });
      }
    }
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
        // Thân bom: 4 thỏi thuốc nổ quấn băng keo, bàn phím, màn hình mã, dãy đèn, dây điện
        // Cùng một hình với bom thế giới / người thứ ba (bombModel.ts)
        const { body, leds, screen } = buildBombBody(box);
        g.add(body);
        // Tay 5 ngón .glb đúng phe: hai tay thẳng đỡ dưới hai đầu khối bom (bom nặng). Cảnh tay nằm ở nhóm chứa
        // (vai cố định theo camera), thân bom ở nhóm g (hạ xuống, đưa xa khi đặt).
        const arms = this.glbArms();
        if (arms) {
          const outer = new THREE.Group();
          g.position.set(0.06, -0.21, -0.46);
          outer.add(g, arms.scene);
          this.root.add(outer);
          const rig: BombRig = { body, holder: g, leds, screen, hands: new BombHands(arms) };
          this.poseBombHands(rig, 0, bombKey(0, _kv), 0, 0);
          return { g: outer, muzzle: muzzle.add(g.position), kick, bomb: rig };
        }
        // Tay trái: bàn tay ôm mép trái (ngón cái trên, 4 ngón dưới), cổ tay + ống tay chạy về góc dưới trái
        const hand = new THREE.Group();
        box(GLOVE, 0.05, 0.085, 0.1, 0, 0, 0, hand);
        box(GLOVE_PAD, 0.045, 0.02, 0.07, 0.02, 0.045, 0, hand);
        box(GLOVE, 0.06, 0.02, 0.09, 0.025, -0.045, 0, hand);
        // Cẳng tay đưa vào từ bên trái (không chắn giữa mắt và bàn phím)
        box(CUFF, 0.1, 0.1, 0.05, -0.05, -0.02, 0.03, hand).rotation.y = -1.1;
        box(this.sleeve, 0.1, 0.1, 0.36, -0.2, -0.04, 0.1, hand).rotation.y = -1.1;
        g.add(hand);
        // Tay phải: nắm tay, ngón trỏ duỗi ra trước để gõ phím, ống tay về góc dưới phải
        const finger = new THREE.Group();
        box(GLOVE, 0.075, 0.065, 0.08, 0, 0, 0, finger);
        box(GLOVE_PAD, 0.06, 0.015, 0.05, 0, 0.033, 0, finger);
        // Ngón trỏ chĩa sang trái, chúi xuống phím (đầu ngón ở FINGER_TIP); ngón cái gập phía trước
        box(GLOVE, 0.065, 0.022, 0.022, -0.04, -0.025, -0.02, finger).rotation.z = 0.7;
        box(GLOVE, 0.035, 0.024, 0.024, -0.02, -0.01, -0.045, finger);
        // Cẳng tay đưa vào từ bên phải (không chắn giữa mắt và bàn phím)
        box(CUFF, 0.1, 0.1, 0.05, 0.05, -0.01, 0.03, finger).rotation.y = 1.1;
        box(this.sleeve, 0.1, 0.1, 0.36, 0.2, -0.03, 0.1, finger).rotation.y = 1.1;
        g.add(finger);
        g.position.set(0.06, -0.21, -0.46);
        this.root.add(g);
        const rig: BombRig = { body, holder: g, finger, hand, leds, screen };
        this.poseBombHands(rig, 0, bombKey(0, _kv), 0, 0);
        return { g, muzzle: muzzle.add(g.position), kick, bomb: rig };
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
   * 0–0,22 hai tay ôm bom cúi xuống đặt lên đất trước mặt (thân bom nghiêng mặt phím về phía mắt);
   * 0,24–0,9 tay phải gõ 7 chữ số (mỗi số một phím, đèn sáng dần), tay trái giữ mép bom;
   * 0,9–1 màn hình bật xanh, hai tay buông ra và đưa lên (người đứng dậy), bom nằm lại.
   */
  private animateBomb(v: VmGun, rig: BombRig, p: number, time: number) {
    const g = rig.holder;
    void v;
    if (p < 0) {
      // Huỷ giữa chừng: tay và bom về tư thế cầm trong PLANT_CANCEL giây (ease), không bật về tức thì
      if (this.plantLast && this.plantCancelAt < 0) this.plantCancelAt = time;
      const k = this.plantLast && this.plantCancelAt >= 0 ? 1 - ease(clamp((time - this.plantCancelAt) / PLANT_CANCEL, 0, 1)) : 0;
      if (k <= 0) { this.plantLast = null; this.plantCancelAt = -1; }
      const last = this.plantLast;
      const down = last ? last.down * k : 0, reach = last ? last.reach * k : 0;
      g.position.set(0.06, -0.21, -0.46);
      // Khoe bom (F): nâng nhẹ, ngửa mặt phím về phía mắt và xoay ~25° quanh trục dọc rồi về. Xoay nhóm chứa thân bom
      // (tay 5 ngón bám theo thân), không xoay root: vai cố định theo camera nên bom và hai tay luôn trong khung.
      const ip = this.inspectT >= 0 && !last ? this.inspectT : -1;
      if (ip >= 0) {
        const env = Math.min(ease(clamp(ip / 0.18, 0, 1)), 1 - ease(clamp((ip - 0.8) / 0.2, 0, 1)));
        const yaw = Math.sin(clamp((ip - 0.12) / 0.76, 0, 1) * Math.PI * 2) * 0.44;   // ±25°: trái rồi phải
        g.position.y += 0.03 * env; g.position.z += 0.02 * env;
        g.rotation.set(0.3 * env, yaw * env, -0.05 * yaw * env);
      } else g.rotation.set(0, 0, 0);
      rig.body.position.set(0, 0, 0);
      rig.body.rotation.set(0, 0, 0);
      this.setBombPend(down, reach, last ? last.key : bombKey(0, _kv), 0, 0);
      this.plantLook = Math.max(this.plantLook, down);
      for (const l of rig.leds) l.material = LED_OFF;
      rig.screen.material = SCREEN_IDLE;
      return;
    }
    this.plantCancelAt = -1;
    const plant = plantPose(p, _kv);
    const { down, reach, press, lift, settle, digits } = plant;
    // Tư thế cầm (hệ camera); placeBomb trộn về chỗ nằm trên đất (hệ thế giới) theo down. Chạm đất lún nhẹ (settle),
    // mỗi lần nhấn phím bom nhún rất nhẹ. Lúc buông (lift) bom nằm yên dưới đất, chỉ hai tay rút lên.
    g.position.set(0.06, -0.21, -0.46);
    g.rotation.set(0, 0, 0);
    rig.body.rotation.set(0, 0, 0);
    rig.body.position.set(0, -0.004 * settle - 0.0015 * press * (1 - lift), 0);
    this.plantLook = Math.max(this.plantLook, down);   // vẫn cúi nhìn lúc buông: thấy hai tay rời ra, bom nằm lại (ngẩng lên dần sau khi đặt xong)
    rig.leds.forEach((l, i) => { l.material = i < digits ? LED_ON : LED_OFF; });
    rig.screen.material = p >= 0.9 ? SCREEN_ON : SCREEN_IDLE;
    this.setBombPend(down, reach, _kv, press, lift);
    this.plantLast = { down, reach, key: (this.plantLast?.key ?? new THREE.Vector3()).copy(_kv) };
    void time;
  }

  private setBombPend(down: number, reach: number, key: THREE.Vector3, press: number, lift: number) {
    const b = this.bombPend;
    b.down = down; b.reach = reach; b.key.copy(key); b.press = press; b.lift = lift;
  }

  /**
   * Gọi sau khi root đã xong khung hình: trộn nhóm mang bom từ tư thế cầm (hệ camera) về chỗ nằm trên đất trước mũi chân
   * (plantSpot, hệ thế giới, nằm phẳng theo hướng người đặt) theo `down`, rồi đặt hai tay theo thân bom. Khi down = 1 bom
   * đứng yên trong thế giới dù camera cúi / đứng dậy / lắc, và trùng chỗ mô hình bom thật hiện ra lúc đặt xong.
   */
  private placeBomb(rig: BombRig) {
    const b = this.bombPend, g = rig.holder;
    this.plantGround = b.down;
    if (b.down > 0) this.lookAt.copy(this.plantAt).y += BOMB_BOTTOM;
    if (b.down > 0.0005 && g.parent && this.worldCamera) {
      g.parent.updateWorldMatrix(true, false);
      this.worldCamera.updateMatrixWorld();
      // Thân bom: đáy ở y −0,0425, tâm ở z −0,065 (hệ thân) → gốc thân cao 0,043 m, lùi 0,065 m để tâm bom ở đúng chỗ đặt
      _gq.setFromAxisAngle(_yAxis, this.plantYaw);
      _gp.set(0, BOMB_BOTTOM, BOMB_CENTER_Z).applyQuaternion(_gq).add(this.plantAt);
      _m5.compose(_gp, _gq, _one3);
      // Thế giới → hệ camera chính (= hệ camera tay súng) → hệ cha của nhóm mang bom
      _m5.premultiply(this.worldCamera.matrixWorldInverse);
      _m4.copy(g.parent.matrixWorld).invert().multiply(_m5).decompose(_gp, _gq, _gs);
      // Nhấc nhẹ lên giữa đường hạ (bom nặng), rồi đặt xuống
      const e = b.down;
      g.position.lerp(_gp, e);
      g.position.y += 0.03 * Math.sin(Math.PI * e) * (1 - e);
      g.quaternion.slerp(_gq, e);
    }
    this.poseBombHands(rig, b.reach, b.key, b.press, b.lift, b.down);
  }

  /**
   * Đặt hai tay theo thân bom: reach 0 = tay phải giữ mép phải, 1 = ngón trỏ trên phím `key` (hệ thân bom); press 0..1 = nhấn xuống;
   * lift 0..1 = buông bom, hai tay đưa lên khỏi màn hình. Tay không nghiêng theo thân bom (ống tay luôn về phía camera).
   */
  private poseBombHands(rig: BombRig, reach: number, key: THREE.Vector3, press: number, lift: number, down = 0) {
    rig.body.updateMatrix();
    const m = rig.body.matrix;
    if (rig.hands) {
      // Tay 5 ngón: thân bom trong hệ nhóm chứa = nhóm g × thân; độ nghiêng thân cho biết đã đặt xuống tới đâu
      rig.holder.updateMatrix();
      const body = _m4.multiplyMatrices(rig.holder.matrix, m);
      // Buông bom: hai tay rút xuống, về phía người (ra khỏi khung hình) trước khi bom thật thay chỗ — bom vẫn nằm yên
      if (lift > 0) { const e = body.elements; e[13] -= 0.32 * lift; e[14] += 0.22 * lift; }
      rig.hands.pose(body, clamp(down, 0, 1), reach, key, press, lift);
      return;
    }
    if (!rig.hand || !rig.finger) return;
    // Tay trái ôm mép trái
    rig.hand.position.copy(BOMB_HOLD_L).applyMatrix4(m);
    rig.hand.position.add(_t.set(-0.06 * lift, 0.12 * lift, 0.12 * lift));
    rig.hand.rotation.set(-0.15 + 0.4 * lift, 0, 0.15);
    // Tay phải: giữ mép phải → ngón trỏ chạm phím (đầu ngón cách mặt phím 1,5 cm, nhấn thì chạm)
    const hold = _v.copy(BOMB_HOLD_R).applyMatrix4(m);
    const keyPos = key.clone().applyMatrix4(m);
    _e.set(0, 0.15 * reach, 0);   // chỉ xoay nhẹ quanh trục đứng: ống tay luôn chạy về góc dưới phải
    const tip = _t.copy(FINGER_TIP).applyEuler(_e);
    keyPos.y += 0.022 * (1 - press) + 0.004;
    keyPos.sub(tip);
    rig.finger.position.lerpVectors(hold.add(_t.set(0.05, 0.01, 0)), keyPos, reach);
    rig.finger.position.add(_t.set(0.06 * lift, 0.13 * lift, 0.12 * lift));
    rig.finger.rotation.copy(_e);
  }

  private buildDefuse(outfit: Outfit, swat: boolean): DefuseRig {
    // Tay 5 ngón .glb đúng phe (không có thì dựng tay khối cũ). Cảnh tay nằm ở nhóm chứa g (vai cố định theo camera),
    // thân bom và dụng cụ ở nhóm base (dịch theo nhịp thở, lúc đưa vào).
    const arms = this.glbArms(outfit, swat);
    const g = new THREE.Group(), base = new THREE.Group();
    g.add(base);
    if (arms) g.add(arms.scene);
    // Thân bom như lúc vừa đặt (4 thỏi, hai tấm kẹp), bảng dây ở mặt trên, nắp bàn phím bản lề phía xa
    const body = new THREE.Group();
    for (let i = 0; i < 4; i++) box(i % 2 ? 0xa88450 : 0xb8925a, 0.06, 0.08, 0.17, -0.09 + i * 0.06, 0, -0.06, body);
    box(0x2b2b2b, 0.25, 0.085, 0.03, 0, 0, -0.02, body);
    box(0x2b2b2b, 0.25, 0.085, 0.03, 0, 0, -0.11, body);
    box(DARK, 0.2, 0.014, 0.13, 0, 0.05, -0.065, body);
    box(0x5a4a2a, 0.21, 0.02, 0.02, 0, 0.056, -0.125, body);
    box(0x5a4a2a, 0.21, 0.02, 0.02, 0, 0.056, -0.005, body);
    const wires: DefuseRig['wires'] = [];
    for (const [i, col] of [0xc23b2e, 0x2a6fd0, 0xd8b020].entries()) {
      // Mỗi dây 2 nửa xoay quanh cọc nối ở hai đầu: cắt thì hai nửa bật cong lên
      const half = (z: number, dir: number) => {
        const h = new THREE.Group();
        h.position.set(WIRE_X[i], WIRE_Y, z);
        box(col, 0.013, 0.013, 0.058, 0, 0, dir * 0.029, h);
        body.add(h);
        return h;
      };
      wires.push({ a: half(-0.122, 1), b: half(-0.008, -1) });
    }
    // Đèn "đang hẹn giờ" đỏ nháy ở mép gần, tắt khi gỡ xong
    const armed = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.008, 0.014), LED_ON);
    armed.position.set(0.1, 0.06, -0.005);
    body.add(armed);
    // Nắp bàn phím: bản lề ở mép xa, lật lên khi bắt đầu gỡ
    const lid = new THREE.Group();
    lid.position.set(-0.02, 0.066, -0.13);
    const plate = new THREE.Group();
    box(0x3a3c40, 0.15, 0.012, 0.12, 0, 0, 0.065, plate);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) box(0x5a5d62, 0.025, 0.01, 0.022, -0.04 + k * 0.035, 0.008, 0.1 - r * 0.03, plate);
    lid.add(plate);
    body.add(lid);
    base.add(body);
    // Tay trái giữ mép trái thân bom, cẳng tay vào từ bên trái (tay khối cũ, khi không có tay .glb)
    const left = new THREE.Group();
    if (!arms) {
      box(GLOVE, 0.05, 0.085, 0.1, 0, 0, 0, left);
      box(GLOVE_PAD, 0.045, 0.02, 0.07, 0.02, 0.045, 0, left);
      box(GLOVE, 0.06, 0.02, 0.09, 0.025, -0.045, 0, left);
      box(CUFF, 0.1, 0.1, 0.05, -0.05, -0.02, 0.03, left).rotation.y = -1.1;
      box(this.sleeve, 0.1, 0.1, 0.36, -0.2, -0.04, 0.1, left).rotation.y = -1.1;
    }
    base.add(left);
    // Tay phải cầm kìm cắt (không có bộ gỡ): hàm chĩa ra trước, cẳng tay vào từ bên phải
    const pliers = new THREE.Group();
    const jawL = new THREE.Group(), jawR = new THREE.Group();
    // Hàm thép sáng (dễ thấy trên nền bảng dây tối), cán đỏ dài, găng nắm cuối cán (không che hàm)
    box(PLIER_STEEL, 0.011, 0.013, 0.06, 0, 0, -0.03, jawL);
    box(PLIER_STEEL, 0.011, 0.013, 0.06, 0, 0, -0.03, jawR);
    jawL.position.set(-0.006, 0, -0.02); jawR.position.set(0.006, 0, -0.02);
    pliers.add(jawL, jawR);
    box(PLIER_STEEL, 0.02, 0.016, 0.02, 0, 0, -0.018, pliers);   // khớp xoay
    box(0xb03030, 0.014, 0.014, 0.1, -0.013, -0.004, 0.04, pliers).rotation.y = 0.12;
    box(0xb03030, 0.014, 0.014, 0.1, 0.013, -0.004, 0.04, pliers).rotation.y = -0.12;
    if (!arms) {
      box(GLOVE, 0.065, 0.055, 0.07, 0.0, -0.01, 0.085, pliers);
      box(GLOVE_PAD, 0.05, 0.013, 0.05, 0.0, 0.019, 0.085, pliers);
      box(CUFF, 0.09, 0.09, 0.045, 0.06, -0.02, 0.115, pliers).rotation.y = 1.1;
      box(this.sleeve, 0.095, 0.095, 0.36, 0.21, -0.04, 0.19, pliers).rotation.y = 1.1;
    }
    base.add(pliers);
    // Bộ gỡ bom: hộp vàng có màn hình, dãy đèn tiến độ, 2 kẹp cắm vào bảng dây; tay phải giữ hộp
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
    // Nút bấm đỏ to dưới ngón cái (lún xuống khi ấn, để mắt thấy rõ nhịp bấm)
    const kitBtn: THREE.Mesh = box(0xc0302a, 0.016, 0.008, 0.02, KIT_BTN.x, KIT_BTN.y, KIT_BTN.z, kit);
    box(0x222222, 0.006, 0.006, 0.06, -0.02, 0.004, -0.08, kit).rotation.x = 0.35;   // kẹp chạm mặt bảng dây, không cắm xuyên
    box(0x222222, 0.006, 0.006, 0.06, 0.02, 0.004, -0.08, kit).rotation.x = 0.35;   // kẹp chạm mặt bảng dây, không cắm xuyên
    if (!arms) {
      box(GLOVE, 0.085, 0.06, 0.09, 0.045, -0.02, 0.04, kit);
      box(CUFF, 0.1, 0.1, 0.05, 0.1, -0.03, 0.07, kit).rotation.y = 1.1;
      box(this.sleeve, 0.1, 0.1, 0.36, 0.25, -0.05, 0.14, kit).rotation.y = 1.1;
    }
    base.add(kit);
    this.root.add(g);
    return { g, base, hands: arms ? new DefuseHands(arms) : null, outfit, swat, body, lid, armed, wires, pliers, jawL, jawR, kit, kitLeds, kitScreen, kitBtn, left };
  }

  /**
   * Gỡ bom (p: tiến độ 0..1, dur: tổng thời gian gỡ, giây). Bom nằm dưới đất trước mặt; 0–0,1 hai tay đưa vào, tay trái giữ mép,
   * nắp bàn phím lật lên lộ 3 dây. Không có bộ gỡ: kìm lần lượt cắt từng dây (mỗi dây 1/3 thời gian còn lại), dây đứt bật nảy ra.
   * Có bộ gỡ: kẹp hộp vào bảng dây, đèn sáng dần, cuối cùng cả 3 dây bật ra, màn hình bật xanh. Gỡ xong đèn đỏ tắt.
   */
  private animateDefuse(kit: boolean, p: number, time: number, dur = 10, who: Outfit = this.outfit) {
    // Tay theo phe người đang gỡ (đổi phe / bật tắt đồ đặc nhiệm thì dựng lại)
    const swat = swatArmsFor(who);
    if (this.defuse && (this.defuse.outfit !== who || this.defuse.swat !== swat)) { this.root.remove(this.defuse.g); this.defuse = null; }
    if (!this.defuse) this.defuse = this.buildDefuse(who, swat);
    const r = this.defuse;
    r.g.visible = true;
    const inP = ease(clamp(p / 0.1, 0, 1));
    // Bom dưới đất: thấp, xa, mặt trên ngửa về phía mắt; nhích nhẹ theo nhịp thở
    // Xa camera hơn (0,64 m) để tay phải + kìm gọn trong khung, không chiếm nửa phải màn hình
    r.base.position.set(0, -0.29 - 0.08 * (1 - inP) + Math.sin(time * 1.7) * 0.002, -0.64);
    r.base.rotation.set(0, 0, 0);
    r.body.rotation.set(1.1, 0, 0);
    // Quỳ gỡ: bom của tay nằm đúng chỗ, đúng hướng quả bom thật dưới đất (camera cúi nhìn vào nó, FOV tay = FOV camera).
    // Dụng cụ / tay vẫn tính theo hệ camera cũ (TOOL_CAM) rồi đổi sang hệ bom.
    const bw = this.bombWorld, cam = this.worldCamera;
    // Người dùng 2026-12-24: "giống hệt gỡ bom cũ nhưng quỳ xuống làm ở dưới đất" — giữ nguyên hoạt ảnh gỡ cũ (hệ camera,
    // FOV tay súng); chỉ thêm quỳ (kneelDrop) và cúi nhìn xuống quả bom thật (plantLook). game.ts ẩn bom thật lúc mình
    // đang gỡ để không thấy hai quả. Nhánh đặt theo bom thật dưới đây để tắt (DEFUSE_ON_WORLD_BOMB).
    if (bw) {
      this.lookAt.setFromMatrixPosition(bw.matrixWorld).y += BOMB_BOTTOM;
    }
    this.defuseWorld = DEFUSE_ON_WORLD_BOMB && !!(bw && cam && bw.visible);
    _qBase.identity();
    if (this.defuseWorld) {
      r.body.rotation.set(0, 0, 0);
      r.g.updateWorldMatrix(true, false);
      cam!.updateMatrixWorld();
      bw!.updateMatrixWorld();
      // Người gỡ thường đứng đối diện người đặt: quay bom của tay nửa vòng nếu cần để mép trái bom ở bên trái người gỡ,
      // nắp bản lề ở mép xa (mở ra phía sau bom) — không thì hai tay bắt chéo, nắp lật lên trước mặt
      let yaw = bw!.rotation.y;
      if (Math.cos(yaw - this.viewYaw) < 0) yaw += Math.PI;
      _gq.setFromAxisAngle(_yAxis, yaw);
      _m5.compose(bw!.position, _gq, _one3).multiply(_m4.makeTranslation(0, BOMB_BOTTOM, BOMB_CENTER_Z)).premultiply(cam!.matrixWorldInverse);
      _m4.copy(r.g.matrixWorld).invert().multiply(_m5).decompose(r.base.position, r.base.quaternion, _gs);
      _qBase.copy(r.base.quaternion).invert();
      this.lookAt.setFromMatrixPosition(bw!.matrixWorld).y += BOMB_BOTTOM;
      this.plantLook = Math.max(this.plantLook, ease(clamp(p / 0.08, 0, 1)));
      this.plantGround = 1;
    }
    r.base.updateMatrix();
    _baseInv.copy(r.base.matrix).invert();
    /** Điểm ở hệ camera cũ (base cũ ở (0, −0,29, −0,64), không xoay) → hệ base hiện tại. */
    const toBase = (v: THREE.Vector3) => this.defuseWorld ? v.add(_t2.set(0, -0.29, -0.64)).applyMatrix4(_baseInv) : v;
    r.body.updateMatrix();
    const m = r.body.matrix;
    // Nắp lật lên (bản lề mép xa) sau khi tay trái giữ chắc
    // Bản lề mép xa: lật quá thẳng đứng (DEFUSE_LID_OPEN > 90°), nắp ngả hẳn ra sau bom → kìm / bộ gỡ đi tới dây
    // không chạm nắp (người dùng 2026-12-24: kìm chạm nắp). Kiểm bằng OBB trong plant-defuse-v5-video.mjs.
    r.lid.rotation.x = -DEFUSE_LID_OPEN * defuseLid(p);
    // Tay trái: từ ngoài mép trái màn hình đưa vào giữ mép bom
    r.left.position.copy(DEFUSE_HOLD_L).applyMatrix4(m).add(_t.set(-0.15 * (1 - inP), -0.05 * (1 - inP), 0.05 * (1 - inP)));
    r.left.position.y += Math.sin(time * 2.3) * 0.002;
    r.left.rotation.set(-0.15, 0, 0.15);
    r.pliers.visible = !kit;
    r.kit.visible = kit;
    const done = p >= 0.995;
    r.armed.visible = !done && Math.sin(time * 12) > -0.2;
    const work = clamp((p - 0.12) / 0.86, 0, 1);   // phần thời gian thao tác với dây
    const cutAt: number[] = [];
    let squeeze = 0, thumb = 0;
    if (!kit) {
      // Mỗi dây 1/3: đưa kìm tới (35%), dò (lách hàm), bóp mạnh ở 85%
      for (let i = 0; i < 3; i++) cutAt.push(0.12 + 0.86 * (i + 0.85) / 3);
      const seg = Math.min(2, Math.floor(work * 3));
      const local = work * 3 - seg;
      const from = seg === 0 ? 0 : 1;
      const reach = p < 0.12 ? 0 : seg === 0 ? ease(clamp(local / 0.35, 0, 1)) : 1;
      const target = _v.set(WIRE_X[seg] + 0.004, WIRE_Y + 0.012, WIRE_CUT_Z).applyMatrix4(m);
      // Từ dây trước sang dây sau: trượt ngang trong 25% đầu đoạn
      if (from && local < 0.25) {
        const prev = new THREE.Vector3(WIRE_X[seg - 1] + 0.004, WIRE_Y + 0.012, WIRE_CUT_Z).applyMatrix4(m);
        // Sang dây kế: nhấc kìm lên theo pháp tuyến mặt trên của bom rồi hạ xuống (không lướt sát bảng dây)
        target.lerpVectors(prev, target, ease(local / 0.25)).addScaledVector(_up, Math.sin((local / 0.25) * Math.PI) * TOOL_HOP);
      }
      // Nhịp cắt (fpBombHands.cutPose): dò dây lắc cổ tay, bóp thì vặn cổ tay, cắt xong giật kìm ra
      const cut = p < 0.12 ? cutPose(0) : cutPose(local);
      squeeze = cut.squeeze;
      _e.set(-0.7, 0.35, cut.roll);
      // Hướng kìm giữ như cũ so với thân bom: cũ thân nghiêng 1,1 rad về phía mắt, giờ thân phẳng (hệ bom) → xoay thêm −1,1
      _qT.setFromEuler(_e);
      if (this.defuseWorld) _qT.premultiply(_qTilt);
      const tip = _t.copy(JAW_TIP).applyQuaternion(_qT);
      const atWire = target.sub(tip);
      const rest = toBase(new THREE.Vector3(0.26, -0.12, -0.36));   // ngoài mép phải dưới màn hình
      // Từ trên xuống: ngoài màn hình → điểm trên dây TOOL_ABOVE m (theo pháp tuyến mặt trên bom) → hạ thẳng xuống dây
      toolPath(rest, atWire, reach, r.pliers.position);
      // Giật kìm: lên và về phía người (hệ camera)
      r.pliers.position.add(_t2.set(0, cut.tug, cut.tug * 0.6).applyQuaternion(_qBase));
      if (p >= 0.995) r.pliers.position.lerp(rest, 0.5);
      r.pliers.quaternion.copy(_qT);
      // Hàm kìm: mở khi đưa tới, lách nhẹ khi dò, bóp mạnh lúc cắt rồi mở ra
      r.jawL.rotation.y = cut.open; r.jawR.rotation.y = -cut.open;
    } else {
      for (let i = 0; i < 3; i++) cutAt.push(0.97);
      const clip = ease(clamp((p - 0.1) / 0.1, 0, 1));
      const at = _v.copy(KIT_AT).applyMatrix4(m);
      const rest = toBase(new THREE.Vector3(0.28, -0.14, -0.36));
      // Từ trên xuống: đưa hộp tới trên mặt bom rồi hạ thẳng xuống, đặt lên mặt trên
      toolPath(rest, at, clip, r.kit.position);
      // Nhịp bộ gỡ (fpBombHands.kitPose): ngón cái ấn nút, hộp đè xuống theo, cổ tay vặn qua lại
      const kp = kitPose(work);
      thumb = kp.thumb * clip;
      squeeze = kp.push * clip;
      r.kit.position.y -= 0.006 * kp.push * clip;
      r.kitBtn.position.y = KIT_BTN.y - 0.005 * thumb;
      // Hộp nằm song song mặt bom ngay từ lúc tới điểm phía trên (trước khi hạ xuống)
      const lay = clamp(clip / TOOL_DESCEND_AT, 0, 1);
      r.kit.rotation.set(1.1 * lay, -0.2, kp.roll * clip);
      // Hệ bom: cũ thân nghiêng 1,1 → nghiêng của hộp so với thân là (1,1·clip − 1,1); lúc chưa kẹp giữ hướng hệ camera
      if (this.defuseWorld) { _qT.setFromEuler(_e.set(1.1 * clip - 1.1, -0.2, kp.roll * clip)); r.kit.quaternion.copy(_qT); }
      const lit = Math.min(5, Math.floor(work * 5 + 1e-6));
      r.kitLeds.forEach((l, i) => { l.material = i < lit ? LED_ON : LED_OFF; });
      r.kitScreen.material = p >= 0.97 ? SCREEN_ON : SCREEN_IDLE;
    }
    // Dây đã cắt: hai nửa bật cong lên, nảy rồi nằm yên
    r.wires.forEach((w, i) => {
      const k = springOut((p - cutAt[i]) * dur);
      w.a.rotation.x = -0.6 * k;
      w.b.rotation.x = 0.6 * k;
    });
    if (r.hands) {
      // Tay 5 ngón: trái giữ mép trái thân bom (đưa vào từ ngoài mép trái), phải cầm kìm / bộ gỡ theo dụng cụ
      r.base.updateMatrix();
      const tool = kit ? r.kit : r.pliers;
      tool.updateMatrix();
      // Tay trái đè bom xuống theo lực bóp kìm (giữ chặt khi cắt)
      const inL = _t.set(-0.15 * (1 - inP), -0.05 * (1 - inP) + Math.sin(time * 2.3) * 0.002 - 0.003 * squeeze, 0.05 * (1 - inP));
      this.root.updateMatrix();
      r.hands.pose(_m4.multiplyMatrices(r.base.matrix, m), inL, _m5.multiplyMatrices(r.base.matrix, tool.matrix), kit, this.root.matrix, thumb);
    }
  }

  /** Tự băng bó (fpBandage.ts): giây trận băng xong, −1 khi không băng. Game gán mỗi khung hình. */
  bandageEnd = -1;
  private bandage: { rig: BandageRig; outfit: Outfit; swat: boolean; skin: string } | null = null;
  private bandageClock = new BandageClock();
  private bandageOf = -1;
  private stowed = false;
  /** Dựng sẵn tay và cuộn băng theo trang phục của `c` (gọi lúc vào trận Vượt ải, để lần băng đầu không dựng giữa trận). */
  prepareBandage(c: Character) {
    const outfit = outfitOf(c.side), swat = swatArmsFor(outfit), skin = armSkinOf(outfit, c.id);
    let b = this.bandage;
    if (b && (b.outfit !== outfit || b.swat !== swat)) { b.rig.g.removeFromParent(); b = this.bandage = null; }
    if (!b) {
      const arms = this.glbArms(outfit, swat);
      if (!arms) return;
      b = this.bandage = { rig: new BandageRig(arms), outfit, swat, skin: this.armSkin };
      b.rig.g.visible = false; b.rig.g.matrixAutoUpdate = false;
      skipHiddenMatrices({ g: b.rig.g });
      this.root.add(b.rig.g);
    }
    if (b.skin !== skin) { b.skin = skin; if (!swat) applyThiefArms(b.rig.g, skin); }
  }
  /** Một khung hình băng bó. Trả về mức cất súng 0..1 (0 = súng ở chỗ thường). */
  private stepBandage(c: Character, time: number, dt: number): number {
    const k = this.bandageClock;
    if (this.bandageOf !== c.id) { this.bandageOf = c.id; k.reset(); }
    const on = k.step(this.bandageEnd, time, dt);
    if (on && k.sink < 1) this.prepareBandage(c);
    const rig = this.bandage?.rig;
    if (!rig) return on ? k.stow : 0;
    rig.g.visible = on && k.sink < 1;
    if (rig.g.visible) rig.pose(k.f, k.sink);
    return on ? k.stow : 0;
  }
  /** Tay băng bó đứng yên theo camera, không theo đà hạ súng của root. */
  private placeBandage() {
    const g = this.bandage?.rig.g;
    if (!g?.visible) return;
    this.root.updateMatrix();
    g.matrix.copy(this.root.matrix).invert();
    g.matrixWorldNeedsUpdate = true;
  }

  /** Cánh tay .glb (tay lựu nổ đúng phe, bàn tay 5 ngón) cho bom và gỡ bom; null khi chưa tải hoặc tắt tay 5 ngón. */
  private glbArms(outfit: Outfit = this.outfit, swat = this.swatArms): BombArms | null {
    const a = fpModel(outfit, 'luuNo');
    if (!a) return null;
    if (swat) applySwatArms(a.scene);
    else applyThiefArms(a.scene, this.armSkin);
    return BombArms.from(a.scene);
  }

  /** Dao: chuột trái = chém ngang, chuột phải = kéo về rồi đâm mạnh. */
  knifeSwing(heavy: boolean) { this.knifeAnim = { heavy, t: 0 }; this.knifeNew = true; this.inspectT = -1; }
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
  /** Trọng số dời tay trái lựu: pha rút chốt (0..1), trộn mượt. */
  private nadePinW = 0;
  /**
   * Tay trái lựu (sau khi mixer đã chạy): lúc nghỉ / rút / ném hạ hẳn khỏi khung như CS2; lúc rút chốt
   * đẩy xa camera và hạ thấp để không che nửa màn hình.
   */
  private grenadeBones(g: THREE.Object3D, c: Character, throwing: boolean, dt: number, time = 0) {
    const pinning = !throwing && c.pinPulled;
    this.nadePinW += ((pinning ? 1 : 0) - this.nadePinW) * Math.min(1, dt * 14);
    const arm = g.getObjectByName('UpperArm_L');
    if (!arm?.parent) return;
    // Clip không có rãnh vị trí cho vai thì mixer không ghi đè: trả về vị trí gốc trước khi dời (khỏi cộng dồn)
    const ud = arm.userData as { nadeBase?: THREE.Vector3; nadeSet?: THREE.Vector3 };
    if (ud.nadeSet && ud.nadeBase && arm.position.equals(ud.nadeSet)) arm.position.copy(ud.nadeBase);
    ud.nadeBase = (ud.nadeBase ?? new THREE.Vector3()).copy(arm.position);
    arm.updateMatrixWorld(true);
    const w = this.nadePinW;
    // 2026-12-24 người dùng: lựu cháy rút như lựu thường, không châm bật lửa (tay trái hạ khỏi khung, ẩn bật lửa).
    const fire = false;
    const restY = fire && !throwing ? 0.02 : -0.3;
    // Lệch trong toạ độ root (−z là phía trước camera): nghỉ = xuống hẳn; rút chốt = xa hẳn ra, thấp, sang trái
    // (tay trái chỉ vào gọn, nhỏ trong khung kéo khoen rồi ra)
    _d.set(-0.04 * (1 - w) - 0.07 * w, restY * (1 - w) - 0.1 * w, -0.24 * w);
    this.root.updateMatrixWorld(true);
    arm.getWorldPosition(_v);
    this.root.worldToLocal(_v).add(_d);
    this.root.localToWorld(_v);
    arm.parent.worldToLocal(_v);
    arm.position.copy(_v);
    ud.nadeSet = (ud.nadeSet ?? new THREE.Vector3()).copy(_v);
    arm.updateMatrixWorld(true);
    this.nadeLighter(g, fire, time);
  }
  /** Bật lửa dựng bằng code (thân + nắp + ngọn lửa phát sáng) gắn vào Hand_L, chỉ hiện khi cầm lựu cháy. */
  private nadeLighter(g: THREE.Object3D, on: boolean, time: number) {
    const hand = g.getObjectByName('Hand_L');
    if (!hand) return;
    let L = hand.getObjectByName('__lighter');
    if (!L && !on) return;
    if (!L) {
      L = new THREE.Group(); L.name = '__lighter';
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.05, 0.012), new THREE.MeshStandardMaterial({ color: 0x8a1c1c, roughness: 0.45, metalness: 0.2 }));
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.012), new THREE.MeshStandardMaterial({ color: 0xb8b8b8, roughness: 0.3, metalness: 0.9 }));
      cap.position.y = 0.031;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.024, 8), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.9, depthWrite: false }));
      flame.name = '__flame'; flame.position.y = 0.05;
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.003, 0.012, 6), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }));
      core.position.y = -0.004; flame.add(core);
      L.add(body, cap, flame);
      L.traverse((o) => { o.frustumCulled = false; (o as THREE.Mesh).renderOrder = 10; });
      hand.add(L);
    }
    L.visible = on;
    if (!on) return;
    // Giữ kích thước thật (bù tỉ lệ xương), dựng đứng theo trục y camera, nằm trong lòng bàn tay
    hand.updateMatrixWorld(true);
    hand.getWorldScale(_t);
    L.scale.setScalar(1.5 / Math.max(1e-4, _t.x));
    hand.getWorldQuaternion(_q).invert();
    this.root.getWorldQuaternion(L.quaternion);
    // Lệch lên theo camera (m thật) rồi đổi sang hệ bàn tay: thân bật lửa nhô khỏi nắm tay
    L.position.set(0.01, 0.05, -0.01).applyQuaternion(L.quaternion).applyQuaternion(_q).divideScalar(Math.max(1e-4, _t.x));
    L.quaternion.premultiply(_q);
    const f = L.getObjectByName('__flame');
    if (f) { const k = 1 + 0.15 * Math.sin(time * 31) + 0.08 * Math.sin(time * 17); f.scale.set(1, k, 1); }
  }
  /** Mức lấy đà khi đã rút chốt (0..1), trộn mượt. */
  private nadeCock = 0;
  private nadePinT = 0;
  /**
   * Lớp động tác lựu theo video CS2, cộng vào root sau clip .glb (không đổi tư thế nghỉ):
   * rút: vung từ dưới-trái, lật cổ tay ~90° rồi nảy nhẹ về chỗ cầm · giữ chốt: ngả tay ra sau lấy đà ·
   * ném: duỗi ra trước-lên rồi tay rơi khỏi khung.
   */
  private grenadeLayer(c: Character, time: number, throwing: boolean, drawTime: number, dt: number) {
    const R = this.root;
    const sm = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    if (!oldDR() && !throwing && time < this.drawEndOf(c) && drawTime > 0) {
      const p = clamp(1 - (this.drawEndOf(c) - time) / drawTime, 0, 1);
      const sweep = 1 - sm(p / 0.3);           // 0–0,15 s: vào từ dưới-trái
      const flip = 1 - sm((p - 0.15) / 0.55);  // 0,08–0,35 s: lật cổ tay ngửa → dựng
      const bounce = Math.sin(Math.PI * clamp((p - 0.4) / 0.5, 0, 1));
      R.position.x += -0.13 * sweep;
      R.position.y += -0.12 * sweep + 0.012 * bounce;
      R.position.z += 0.02 * sweep;
      R.rotation.z += 1.35 * flip;
      R.rotation.y += -0.25 * sweep;
      R.rotation.x += -0.05 * bounce;
    }
    this.nadePinT = !throwing && c.pinPulled ? this.nadePinT + dt : 0;
    const cocked = this.nadePinT >= PIN_TIME;
    this.nadeCock += ((cocked ? 1 : 0) - this.nadeCock) * Math.min(1, dt * 9);
    R.position.y += 0.018 * this.nadeCock;
    R.position.z += 0.05 * this.nadeCock;
    R.position.x += 0.015 * this.nadeCock;
    R.rotation.x += 0.16 * this.nadeCock;
    if (throwing) {
      const p = this.nadeThrow;
      // Duỗi ra trước-lên giữ trong khung tới ~65%, rồi mới rơi khỏi khung (bù đà clip kéo tay xuống)
      const ext = Math.sin(Math.PI * 0.5 * clamp(p / 0.35, 0, 1)) * (1 - sm((p - 0.62) / 0.3));
      const fall = sm((p - 0.68) / 0.32);
      R.position.z += -0.1 * ext;
      R.position.y += 0.11 * ext - 0.16 * fall;
      R.rotation.x += 0.18 * ext - 0.35 * fall;
    }
  }
  /** Thời lượng hiển thị động tác ném hiện tại; ném thấp tay (chuột phải) dùng động tác Lob. */
  private nadeThrowDur = GRENADE_THROW_TIME;
  private nadeLob = false;

  /** Bắt đầu động tác ném bom: vung ra sau rồi quăng tới trước. */
  throwBomb() { this.bombThrow = 0; }

  /** Phím F: xoay súng ngắm nghía (huỷ khi bắn, nạp đạn, đổi súng, ngắm ống). */
  inspect() { if (this.inspectT < 0) this.inspectT = 0; }

  /** Vỏ đạn văng ra khi bắn (xem shellEject.ts). */
  private shells = new ShellEjector();
  /** Ấn ánh sáng của Vượt ải đang chạy trên súng chính (lightGuns.ts); null: súng thường. */
  light: LightKind | null = null;
  /** Tay súng vừa cất đi: vỏ đạn gắn vào camera, không dọn thì đứng yên giữa màn hình. */
  clearShells() { this.shells.clear(); }
  onShot() {
    this.inspectT = -1;
    const v = this.shown ? this.guns.get(this.shown) : null;
    if (v && this.shown && !NO_SHELL.has(this.shown)) {
      const def = WEAPONS[this.shown as WeaponId];
      if (v.glb?.gun && v.glb.kind === 'gun') {
        // Cửa nhả vỏ trên thân súng (mặt phải, dưới nóc hộp khoá nòng) → toạ độ camera
        v.glb.gun.updateWorldMatrix(true, false);
        _v.copy(ejectPort(v.glb.gun, def)).applyMatrix4(v.glb.gun.matrixWorld);
        this.shells.ejectAt(def, this.shells.group.parent ? this.shells.group.parent.worldToLocal(_v) : _v);
      } else {
        _v.copy(v.muzzle).applyQuaternion(this.root.quaternion).add(this.root.position);
        _fwd.copy(this.barrelDir).applyQuaternion(this.root.quaternion);
        this.shells.eject(def, _v, _fwd);
      }
    }
    if (v?.glb) { v.glb.firePending = true; v.glb.bolt?.fire(); }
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
  /** Dựng trước một khẩu lúc còn ở sảnh (prepareAhead.ts); lượt prebuild sau đó bỏ qua khẩu đã có. */
  prebuildOne(id: WeaponId) {
    if (this.guns.has(id)) return;
    const v = skipHiddenMatrices(this.build(id));
    v.g.visible = false;
    this.guns.set(id, v);
  }
  prebuild(ids: WeaponId[]) {
    for (const id of ids) if (!this.guns.has(id)) this.guns.set(id, skipHiddenMatrices(this.build(id)));
    for (const v of this.guns.values()) v.g.visible = true;
    // Vật liệu tạo lúc chơi (bật lửa lựu cháy: Standard không map + Basic trong suốt / đặc; viên đạn shotgun trong tay:
    // Standard không map) — chương trình shader theo tham số vật liệu, dựng bản tương đương để lượt biên dịch sẵn bắt luôn
    const box = new THREE.BoxGeometry(0.01, 0.01, 0.01);
    this.warm = new THREE.Group();
    for (const m of [new THREE.MeshStandardMaterial({ color: 0x8a1c1c }), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }), new THREE.MeshBasicMaterial()]) {
      const me = new THREE.Mesh(box, m); me.frustumCulled = false; me.position.set(0, 0, -0.3); this.warm.add(me);
    }
    this.root.add(this.warm);
  }
  private warm: THREE.Group | null = null;
  /**
   * Đầu trận: dựng mọi vũ khí theo trang phục phe của `c` (đổi phe thì bỏ bộ cũ như update) và hiện hết để lượt vẽ
   * thật kế tiếp (Game.prewarmMatch) vẽ từng khẩu một lần. renderer.compile chỉ link chương trình; ANGLE/D3D11 còn
   * dịch shader theo bố cục đỉnh ở lần VẼ đầu tiên (đo 2026-12-24: 150–280 ms lần rút đầu, không có chương trình mới).
   * Gọi hideAll() sau khi vẽ. Ví dụ: `vm.showAllFor(player); postfx.render(true, 0); vm.hideAll();`
   */
  showAllFor(c: Character) {
    this.prepareFor(c);
    for (const v of this.guns.values()) v.g.visible = true;
  }
  /**
   * Dựng sẵn (ẩn) mọi vũ khí theo trang phục phe của `c`, không vẽ. Trả về các ảnh của chúng để Game đưa lên card
   * (renderer.initTexture) — lần rút đầu giữa trận khỏi dựng mô hình + tải ảnh. Đổi phe thì bỏ bộ cũ như update.
   * `skip`: khẩu trận này không thể có (Đặt bom không có súng giải trí) thì không dựng; lỡ cầm tới vẫn dựng như thường.
   */
  prepareFor(c: Character, skip?: (id: WeaponId) => boolean): Set<THREE.Texture> {
    this.wear(c);
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      if (skip?.(id)) continue;
      const had = this.guns.get(id);
      if (had) { this.dressGun(had); continue; }
      const v = this.addGun(id);
      v.g.visible = false;
    }
    const tex = new Set<THREE.Texture>();
    for (const v of this.guns.values()) v.g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const mt of Array.isArray(m.material) ? m.material : [m.material]) for (const x of Object.values(mt)) if ((x as THREE.Texture)?.isTexture) tex.add(x as THREE.Texture);
      // Tay / súng có xương: Three tạo ảnh xương (DataTexture) ở lần vẽ đầu — tạo sẵn ở đây (đo: +3–5 ảnh mỗi khẩu là ảnh xương)
      const sk = (o as THREE.SkinnedMesh).isSkinnedMesh ? (o as THREE.SkinnedMesh).skeleton : null;
      if (sk) { if (!sk.boneTexture) sk.computeBoneTexture(); if (sk.boneTexture) tex.add(sk.boneTexture); }
    });
    return tex;
  }
  /**
   * Tay của người đang xem: đổi phe thì dựng lại vũ khí (cả bom: tay cầm bom là tay .glb của phe); cùng phe khủng bố khác
   * nhân vật thì chỉ ghi bộ tay mới, từng khẩu thay đồ khi cầm lên (dressGun).
   */
  private wear(c: Character) {
    const outfit = outfitOf(c.side), swatArms = swatArmsFor(outfit);
    this.armSkin = armSkinOf(outfit, c.id);
    if (outfit === this.outfit && swatArms === this.swatArms) return;
    this.outfit = outfit;
    this.swatArms = swatArms;
    for (const [id, g] of this.guns) { this.root.remove(g.g); this.guns.delete(id); if (this.shown === id) this.shown = null; }
  }
  private addGun(id: WeaponId): VmGun {
    const v = skipHiddenMatrices(this.build(id));
    this.guns.set(id, v);
    this.gunSkin.set(v, this.armSkin);
    return v;
  }
  /** Khẩu `v` mặc đúng bộ tay của người đang xem (chỉ đổi màu / vật liệu, có cache). */
  private dressGun(v: VmGun) {
    if (this.gunSkin.get(v) === this.armSkin) return;
    this.gunSkin.set(v, this.armSkin);
    applyThiefArms(v.g, this.armSkin);
  }
  hideAll() {
    // Không dispose vật liệu: dispose nhả chương trình shader vừa biên dịch (không còn vật liệu nào dùng)
    if (this.warm) { this.root.remove(this.warm); this.warm = null; }
    for (const [id, v] of this.guns) v.g.visible = id === this.shown;
  }

  /** Đồng hồ hình (giây): chạy theo dt khung vẽ, kéo êm về đồng hồ game (tick 60 Hz). */
  private vt = -1;
  /**
   * Đồng hồ game chỉ nhảy theo tick 1/60 s: màn 120/144/240 Hz thấy rút / nạp đứng hình vài khung rồi nhảy (giật).
   * Mọi tiến độ hoạt ảnh trong update dùng đồng hồ hình này: tăng đều theo dt, sửa lệch êm, lệch > 0,1 s thì bắt kịp ngay.
   */
  private visualTime(time: number, dt: number) {
    if ((globalThis as { __vmRawTime?: boolean }).__vmRawTime) return time;   // đo so sánh (fp-jerk.mjs RAW=1)
    if (this.vt < 0 || Math.abs(time - this.vt) > 0.1) this.vt = time;
    else this.vt += dt + (time - this.vt) * Math.min(1, dt * 6);
    return this.vt;
  }

  update(c: Character, dt: number, gameTime: number, mouseDX: number, mouseDY: number) {
    const time = this.visualTime(gameTime, dt);
    this.shells.update(dt);
    // Nhìn bom: animateBomb / gỡ bom đặt lại khi đang quỳ; thôi quỳ thì ngẩng dần về góc nhìn người chơi (PLANT_LOOK_BACK)
    const acted = this.brk.step(c, gameTime);
    this.plantLook = Math.max(0, this.plantLook - dt / (acted ? ACT_LOOK_BACK : this.brk.stopped ? STOP_LOOK_BACK : PLANT_LOOK_BACK));
    this.plantGround = 0;   // animateBomb đặt lại khi đang cầm bom
    // Quỳ khi đặt / gỡ bom: hạ mắt xuống (ease), đứng lên khi xong hoặc huỷ. Chỉ là hiệu ứng nhìn (game.ts đọc kneelDrop).
    const pa = c.action;
    const pp = pa ? (time - pa.start) / Math.max(1e-6, pa.end - pa.start) : 1;
    const kneelOn = !!pa && ((pa.kind === 'plant' && pp < 0.9) || pa.kind === 'defuse');
    this.kneelT = clamp(this.kneelT + (kneelOn ? 1 : -1) * dt / (acted ? ACT_LOOK_BACK : KNEEL_TIME), 0, 1);
    this.kneelDrop = Math.max(0, c.eyeHeight() - KNEEL_EYE) * ease(this.kneelT);
    // Gỡ bom: cất súng, hiện hai tay thao tác trên bảng dây của bom
    const defusing = c.action?.kind === 'defuse';
    this.viewYaw = c.yaw;
    if (defusing) {
      const a = c.action!;
      // Ấn E: cất súng trước (hạ nhanh xuống khỏi khung hình trong DEFUSE_HOLSTER giây), tay không rồi mới đưa xuống bom
      const hs = (time - a.start) / DEFUSE_HOLSTER;
      const gun = this.shown ? this.guns.get(this.shown)! : null;
      if (gun) gun.g.visible = hs < 1;
      this.flash.visible = false;
      this.prongs.visible = false;
      this.flashLight.intensity = 0;
      this.root.position.copy(this.offset);
      this.root.rotation.set(0, 0, 0);
      if (hs < 1) { const e = ease(clamp(hs, 0, 1)); this.root.position.y -= 0.4 * e; this.root.rotation.x = -0.6 * e; }
      this.defuseEnd = -1;
      this.animateDefuse(c.kit, clamp((time - a.start) / (a.end - a.start), 0, 1), time, a.end - a.start, outfitOf(c.side));
      // Mở đầu như đặt bom: vừa quỳ / cúi nhìn xuống, hai tay (cùng bom, dụng cụ) đưa từ dưới khung hình lên tới bom
      // trong DEFUSE_INTRO giây — ngược với lúc thôi gỡ (rút xuống). Sau đó hoạt ảnh gỡ cũ chạy nguyên.
      const ie = ease(clamp((time - a.start - DEFUSE_HOLSTER) / DEFUSE_INTRO, 0, 1));
      this.defuse!.g.visible = time - a.start >= DEFUSE_HOLSTER;
      this.defuse!.g.position.set(0, -0.22 * (1 - ie), 0.08 * (1 - ie));
      this.plantLook = Math.max(this.plantLook, ie);
      this.barrelDir.set(0, 0, -1);
      return;
    }
    if (this.defuse?.g.visible) {
      // Thôi gỡ (huỷ hoặc xong): hai tay và dụng cụ rút xuống khỏi màn hình trong PLANT_CANCEL giây rồi mới hiện súng
      if (this.defuseEnd < 0) this.defuseEnd = time;
      const k = acted ? 1 : ease(clamp((time - this.defuseEnd) / PLANT_CANCEL, 0, 1));
      // Bom nằm lại dưới đất (bom thật ở đúng chỗ đó): chỉ hai tay và dụng cụ rút đi
      if (this.defuseWorld) this.defuse.body.visible = false;
      this.defuse.g.position.set(0, -0.22 * k, 0.08 * k);
      if (k < 1) { this.root.position.copy(this.offset); this.root.rotation.set(0, 0, 0); return; }
      {
        this.defuse.g.visible = false;
        this.defuse.body.visible = true;
        this.defuse.g.position.set(0, 0, 0);
        this.defuseEnd = -1;
        // Vũ khí đã đổi trong lúc rút tay: động tác rút chạy lại từ đầu (chỉ phần hình, luật bắn vẫn theo c.drawEnd)
        // Thôi gỡ: rút súng lại như bình thường (súng đã cất lúc ấn E)
        this.lateDrawEnd = time + c.weapon.def.drawTime;
        if (this.shown) this.guns.get(this.shown)!.g.visible = true;
      }
    }
    if (acted) this.lateDrawEnd = -1;   // bắn ngay sau khi thôi gỡ: súng đã ở thế bắn, bỏ phần rút còn lại
    // Tự băng bó (Vượt ải): súng cất hẳn thì chỉ còn hai tay và cuộn băng; đang cất / đang rút lại thì súng vẫn chạy bên dưới
    const stow = this.stepBandage(c, time, dt);
    if (stow < 1 && this.stowed && this.shown) this.guns.get(this.shown)!.g.visible = true;
    this.stowed = stow >= 1;
    if (this.stowed) {
      if (this.shown) this.guns.get(this.shown)!.g.visible = false;
      this.flash.visible = this.prongs.visible = false;
      this.flashLight.intensity = 0;
      this.root.position.copy(this.offset);
      this.root.rotation.set(0, 0, 0);
      this.placeBandage();
      this.barrelDir.set(0, 0, -1);
      return;
    }
    if (this.nadeThrow >= 0) {
      this.nadeThrow += dt / this.nadeThrowDur;
      if (this.nadeThrow >= 1) { this.nadeThrow = -1; this.nadeThrowId = null; }
    }
    const throwing = this.nadeThrow >= 0 && !!this.nadeThrowId;
    // Tay .glb theo trang phục phe của người đang xem (cảnh sát / khủng bố): đổi phe thì dựng lại
    this.wear(c);
    const def = throwing ? WEAPONS[this.nadeThrowId!] : c.weapon.def;
    if (this.shown !== def.id) {
      this.inspectT = -1;
      if (this.shown) this.guns.get(this.shown)!.g.visible = false;
      let v = this.guns.get(def.id);
      if (!v) v = this.addGun(def.id);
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
        r.hands?.reset();
        r.pin?.reset();
      }
    }
    const v = this.guns.get(def.id)!;
    this.dressGun(v);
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
    if (time < this.drawEndOf(c) && !throwing && !v.glb) lower = clamp((this.drawEndOf(c) - time) / def.drawTime, 0, 1);
    if (c.isReloading(time) && !v.glb) {
      const t = def.shellReload ? 0.5 : 1 - (c.reloadEnd - time) / c.loadTime(def);
      lower = Math.sin(clamp(t, 0, 1) * Math.PI) * 0.7;
    }
    const planting = kind === 'bomb' && c.action?.kind === 'plant' && v.bomb;
    if (c.action && !planting) lower = 0.5;
    if (v.bomb) { plantSpot(c.pos, c.yaw, this.plantAt); this.plantYaw = c.yaw; }
    if (v.bomb) this.animateBomb(v, v.bomb, planting ? clamp((time - c.action!.start) / (c.action!.end - c.action!.start), 0, 1) : -1, time);
    // Ngắm qua thước ngắm (súng máy): đưa súng vào giữa, nâng lên ngang mắt, bớt lắc
    const iron = c.scope > 0 && def.scope?.sight === 'iron' && !throwing;
    this.ads += ((iron ? 1 : 0) - this.ads) * Math.min(1, dt * 12);
    const keepX = 1 - this.ads, sway = 1 - this.ads * 0.6;
    this.root.position.set(
      this.offset.x * keepX - 0.2 * this.ads + (this.swayX + Math.sin(this.bob) * 0.012 * bobAmt) * sway,
      this.offset.y + this.ads * 0.065 + (this.swayY - Math.abs(Math.cos(this.bob)) * 0.01 * bobAmt) * sway - lower * 0.25,
      this.offset.z + this.ads * 0.1 + this.kick * 0.06 * (1 - this.ads * 0.4) - (VM_PUSH[this.shown ?? ''] ?? 0) * (1 - this.ads),
    );
    this.root.rotation.set(this.kick * 0.12 - lower * 0.6, 0, -lower * 0.4);
    // Xem súng: nâng lên, xoay nghiêng khoe thân súng, xoay chậm rồi hạ về
    if (this.inspectT >= 0) {
      const canInspect = (kind === 'rifle' || kind === 'smg' || kind === 'shotgun' || kind === 'sniper' || kind === 'pistol' || kind === 'knife' || kind === 'grenade' || (kind === 'bomb' && !!v.bomb?.hands && !c.action))
        && !c.isReloading(time) && !c.pinPulled && !throwing && this.bombThrow < 0 && c.scope === 0 && !c.muffle && time >= this.drawEndOf(c);
      if (!canInspect) this.inspectT = -1;
      else {
        this.inspectT = Math.min(1, this.inspectT + dt / ViewModel.INSPECT_TIME);
        const p = this.inspectT;
        const env = Math.min(ease(clamp(p / 0.16, 0, 1)), 1 - ease(clamp((p - 0.82) / 0.18, 0, 1)));
        const mid = clamp((p - 0.16) / 0.66, 0, 1);
        const sw = Math.sin(mid * Math.PI);
        if (v.glb && kind === 'grenade') {
          // Lựu: GLB không có clip Inspect → xoay vật trong tay: nâng lên, lật nghiêng khoe mặt bên rồi xoay về
          this.root.position.y += env * 0.015;
          this.root.rotation.y += env * 0.22 * Math.sin(mid * Math.PI * 2);
          this.root.rotation.z += env * (0.12 + 0.1 * sw);
          this.root.rotation.x += env * 0.06 * sw;
          if (this.inspectT >= 1) this.inspectT = -1;
        } else if (kind === 'bomb') { if (this.inspectT >= 1) this.inspectT = -1; }   // bom: xoay ở animateBomb
        else if (v.glb) { if (this.inspectT >= 1) this.inspectT = -1; }   // tay .glb: dùng hoạt ảnh Inspect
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
    // Rút súng theo nhóm (fpDraw.ts): lớp đè quán tính/nghiêng/lên đạn, thời gian vẫn theo this.drawEndOf(c)
    // Dao giữ dáng rút mới (fpDraw knife, người dùng duyệt); súng về clip gốc
    if ((!oldDR() || kind === 'knife') && v.glb && !throwing && time < this.drawEndOf(c) && def.drawTime > 0) {
      const ds = drawStyleFor(def.id, kind);
      if (ds) applyDraw(this.root, ds, Math.max(0, 1 - (this.drawEndOf(c) - time) / def.drawTime));   // đồng hồ hình có thể trễ hơn lúc bắt đầu rút vài ms
    }
    // Lựu (tay .glb): lớp rút / lấy đà / vung kiểu CS2 đè lên clip, vị trí nghỉ giữ nguyên
    if (v.glb && kind === 'grenade') this.grenadeLayer(c, time, throwing, def.drawTime, dt);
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
    if (stow > 0) { this.root.position.y -= 0.4 * stow; this.root.rotation.x -= 0.6 * stow; this.placeBandage(); }
    // Tay 5 ngón cầm bom: đặt xương sau khi root đã xong khung hình; lúc ném, vai kéo về vai thật (khuỷu gập theo đà)
    if (v.bomb) this.placeBomb(v.bomb);
    if (v.bomb?.hands) {
      this.root.updateMatrix();
      v.bomb.hands.apply(this.root.matrix, this.bombThrow >= 0 ? Math.sin(Math.PI * this.bombThrow) : 0);
    }
    if (v.nade) this.animateGrenade(v.nade, c, dt, throwing);
    this.swing = Math.max(0, this.swing - dt * 5);
    if (kind === 'knife') { if (!v.glb) this.animateKnife(v.g, dt); }
    else this.knifeAnim = null;
    // Lửa đầu nòng
    this.flashTime -= dt;
    const gun = def.slot === 'primary' || def.slot === 'secondary';
    if (v.glb) { if (c.muffle) looseSuppressor(v.glb.gun, def.id); showSuppressor(v.glb.gun, def.id, c.weapon.suppressorOff || !!c.muffle); }
    if (v.glb && gun) { lightUp(v.glb.gun, this.light, gameTime); if (v.glb.gunL) lightUp(v.glb.gunL, this.light, gameTime); }
    this.flash.visible = this.flashTime > 0 && gun && !NO_SHELL.has(def.id) && (def.sound !== 'silenced' || !!c.weapon.suppressorOff);
    if (v.glb) {
      v.glb.pin?.begin();
      this.animateGlb(v.glb, c, def, dt, time, throwing);
      if (def.spinUp?.hold) turnBarrels(v.glb.gun, c.spin, dt);
      if (kind === 'grenade') this.grenadeBones(v.g, c, throwing, dt, time);
      v.glb.pin?.update(this.root, !throwing && c.pinPulled, throwing, dt);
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
    // Tay gỡ bom đang rút xuống: chưa hiện dao/súng (hiện khi tay đã rút xong)
    if (this.defuse?.g.visible) v.g.visible = false;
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
