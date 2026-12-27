import * as THREE from 'three';
import { PLANT_BOMB_FORWARD, cutPose, plantPose } from './fpBombHands';
import { BOMB_BOTTOM, BOMB_CENTER_Z } from './bombModel';
const _bw = new THREE.Vector3(), _bd = new THREE.Vector3(), _bu = new THREE.Vector3(), _bl = new THREE.Vector3(), _br = new THREE.Vector3(), _bk = new THREE.Vector3();
import { characterFileOf, characterModel, disposeSkeletons, isSwatFile, outfitOf, showSuppressor, weaponInfo, weaponModel, type Outfit } from './assets';

/** Vật liệu mảnh mỏng không dựng vỏ viền đỏ (xem dress()). */
const OUTLINE_SKIP = new Set(['decal', 'sleeve_badge', 'glass']);

/**
 * Tỉ lệ đầu của 10 mẫu cũ so với gốc: giữ gần bề ngang, hạ chiều cao để đầu thấp và bè như cảnh sát đặc nhiệm
 * (thử và duyệt qua ảnh production/qa/evidence/lineup15/thu1/so_sanh_can.png).
 */
export const OLD_HEAD_SCALE = { width: 0.95, height: 0.82 };
import type { Character } from './character';
import { BOMB_IN_HAND, handBomb, updateHandBomb } from './infection/handBomb';
import { BONES, creatureGeometry, creatureMaterial, creatureMesh, creaturePose, creatureTick, LEG_SPREAD, stretchLegs, type Bone } from './infection/creature';
import type { CreatureLook } from './infection/mode';
import { TpHands, tpHandsOn } from './tpHands';
import { WEAPONS, type WeaponId } from './weapons';

/** Xương thân trên (tay, súng, đầu); còn lại (gốc, hông, chân) là thân dưới. */
const UPPER = new Set(['Spine', 'Chest', 'Neck', 'Head', 'UpperArm_L', 'UpperArm_R', 'LowerArm_L', 'LowerArm_R', 'Hand_L', 'Hand_R', 'WeaponSocket', 'WeaponSocket_L']);

/** Tách clip thành 2 nửa (thân trên / thân dưới) để chạy chồng: chân chạy trong khi tay bắn hoặc nạp đạn. */
const splitCache = new Map<THREE.AnimationClip[], Map<string, { up: THREE.AnimationClip; low: THREE.AnimationClip; full: THREE.AnimationClip }>>();
function clipsOf(anims: THREE.AnimationClip[]) {
  let m = splitCache.get(anims);
  if (!m) {
    m = new Map();
    for (const c of anims) {
      const isUp = (t: THREE.KeyframeTrack) => UPPER.has(t.name.split('.')[0]);
      m.set(c.name, {
        full: c,
        up: new THREE.AnimationClip(c.name + '_up', c.duration, c.tracks.filter(isUp)),
        low: new THREE.AnimationClip(c.name + '_low', c.duration, c.tracks.filter((t) => !isUp(t))),
      });
    }
    uprightThrows(m);
    deathClips(m);
    splitCache.set(anims, m);
  }
  return m;
}

/** Xương thân giữ thẳng khi ném lựu: chỉ tay vung, người không vặn / cúi. */
const TORSO = ['Spine', 'Chest', 'Neck', 'Head'];
const THROWS = ['Throw_Grenade', 'Lob_Grenade'];

/**
 * Động tác ném lựu: thay rãnh xoay thân (cột sống, ngực, cổ, đầu) bằng dáng đứng yên cầm lựu,
 * giữ nguyên rãnh của tay → người đứng thẳng, chỉ cánh tay vung ném.
 */
function uprightThrows(m: Map<string, { up: THREE.AnimationClip; low: THREE.AnimationClip; full: THREE.AnimationClip }>) {
  const idle = m.get('Idle_Grenade')?.full;
  if (!idle) return;
  for (const name of THROWS) {
    const e = m.get(name);
    if (!e) continue;
    const dur = e.full.duration;
    const fix = (clip: THREE.AnimationClip) => {
      clip.tracks = clip.tracks.map((t) => {
        const bone = t.name.split('.')[0];
        if (!TORSO.includes(bone)) return t;
        const src = idle.tracks.find((x) => x.name === t.name);
        if (!src) return t;
        const n = src.getValueSize();
        const v = Array.from(src.values.slice(0, n));
        const Track = src.constructor as new (name: string, times: number[], values: number[]) => THREE.KeyframeTrack;
        return new Track(t.name, [0, dur], [...v, ...v]);
      });
    };
    fix(e.full);
    fix(e.up);
  }
}

/**
 * Hoạt ảnh ngã xuống dựng bằng code (thay clip Death gốc: đổ cứng như tấm ván, tay dang chữ T, chân co chổng lên trời).
 * Hai pha: khuỵu gối, thân gập (0–0,35 s) → đổ xuống đất, đầu giật theo, tay buông (0,35–0,8 s) → nằm duỗi, nảy nhẹ.
 * Bốn kiểu: ngửa ra sau / úp về trước, mỗi kiểu vặn người sang trái hoặc phải.
 * Trục mô hình: mặt hướng +Z; xoay X âm ở đùi = đá chân ra trước, ở hông = ngả ra sau; xoay X dương ở cẳng chân = gập gối.
 */
export const DEATH_CLIPS = ['DeathBack_L', 'DeathBack_R', 'DeathFwd_L', 'DeathFwd_R'];
function deathClips(m: Map<string, { up: THREE.AnimationClip; low: THREE.AnimationClip; full: THREE.AnimationClip }>) {
  const T = [0, 0.18, 0.36, 0.56, 0.72, 0.84, 1.05];
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  const rot = (bone: string, xs: number[], ys: number[] = [], zs: number[] = []) => {
    const v: number[] = [];
    for (let i = 0; i < T.length; i++) { q.setFromEuler(e.set(xs[i] ?? 0, ys[i] ?? 0, zs[i] ?? 0, 'XYZ')); v.push(q.x, q.y, q.z, q.w); }
    return new THREE.QuaternionKeyframeTrack(bone + '.quaternion', T, v);
  };
  const pos = (bone: string, ys: number[], zs: number[]) => new THREE.VectorKeyframeTrack(bone + '.position', T, T.flatMap((_, i) => [0, ys[i], zs[i]]));
  const k = (n: number) => T.map(() => n);
  for (const fwd of [false, true]) for (const side of [-1, 1]) {
    const s = fwd ? 1 : -1;            // hướng ngã: +1 úp về trước, −1 ngửa ra sau
    const tw = side;                   // vặn người sang trái / phải
    const tracks: THREE.KeyframeTrack[] = [
      rot('Root', k(0)),
      // Hông: tụt xuống khi khuỵu, rồi đổ; nảy nhẹ khi chạm đất
      pos('Hips', [0.98, 0.84, 0.62, 0.3, 0.2, 0.16, 0.15], [0, s * 0.02, s * 0.12, s * 0.38, s * 0.5, s * 0.53, s * 0.53]),
      rot('Hips', [0, s * 0.1, s * 0.42, s * 1.15, s * 1.5, s * 1.45, s * 1.5], [0, tw * 0.1, tw * 0.22, tw * 0.3, tw * 0.32, tw * 0.32, tw * 0.32], [0, 0, tw * 0.06, tw * 0.12, tw * 0.15, tw * 0.15, tw * 0.15]),
      // Thân gập về trước khi khuỵu, rồi duỗi ra nằm phẳng
      rot('Spine', [0, 0.18, 0.22, s * 0.05, -0.05, 0.02, 0]),
      rot('Chest', [0, 0.22, 0.2, s * 0.08, -0.06, 0.03, 0], [0, -tw * 0.08, -tw * 0.15, -tw * 0.2, -tw * 0.22, -tw * 0.22, -tw * 0.22]),
      // Đầu trễ nhịp: gục theo rồi giật khi chạm đất, cuối cùng nghiêng sang một bên
      rot('Neck', [0, 0.2, 0.28, fwd ? -0.35 : 0.1, fwd ? -0.45 : -0.25, fwd ? -0.4 : -0.15, fwd ? -0.42 : -0.18]),
      rot('Head', [0, 0.1, 0.15, 0, fwd ? -0.1 : -0.15, -0.05, fwd ? -0.1 : -0.08], [0, 0, tw * 0.2, tw * 0.5, tw * 0.75, tw * 0.8, tw * 0.8]),
      // Chân: khuỵu gối → đổ → duỗi gần thẳng nằm sát đất
      rot('UpperLeg_L', [0, -0.42, -0.62, fwd ? -0.35 : -0.5, fwd ? 0.02 : -0.12, -0.04, fwd ? 0.04 : -0.06], [], [0, 0.04, 0.08, 0.12, 0.14, 0.14, 0.14]),
      rot('UpperLeg_R', [0, -0.3, -0.5, fwd ? -0.3 : -0.42, fwd ? 0.04 : -0.08, -0.02, fwd ? 0.06 : -0.03], [], [0, -0.04, -0.07, -0.1, -0.12, -0.12, -0.12]),
      rot('LowerLeg_L', [0, 0.85, 1.15, fwd ? 0.8 : 0.7, fwd ? 0.25 : 0.22, fwd ? 0.14 : 0.28, fwd ? 0.08 : 0.15]),
      rot('LowerLeg_R', [0, 0.7, 1.0, fwd ? 0.65 : 0.6, fwd ? 0.2 : 0.15, fwd ? 0.1 : 0.2, fwd ? 0.05 : 0.1]),
      rot('Foot_L', [0, 0.1, 0.15, 0.1, fwd ? 0.5 : -0.2, fwd ? 0.5 : -0.25, fwd ? 0.55 : -0.3]),
      rot('Foot_R', [0, 0.1, 0.12, 0.1, fwd ? 0.45 : -0.15, fwd ? 0.45 : -0.2, fwd ? 0.5 : -0.25]),
      // Tay: buông súng, vung theo quán tính rồi rơi xuống cạnh người
      rot('UpperArm_L', [0, -0.35, -0.6, fwd ? -1.0 : -0.75, fwd ? -0.5 : -0.25, -0.2, fwd ? -0.3 : -0.12], [], [0, 0.15, 0.3, 0.45, 0.38, 0.32, 0.34]),
      rot('UpperArm_R', [0, -0.3, -0.5, fwd ? -0.9 : -0.6, fwd ? -0.4 : -0.2, -0.15, fwd ? -0.25 : -0.1], [], [0, -0.12, -0.25, -0.4, -0.32, -0.28, -0.3]),
      rot('LowerArm_L', [0, -0.35, -0.55, -0.6, -0.4, -0.35, -0.38]),
      rot('LowerArm_R', [0, -0.3, -0.5, -0.55, -0.35, -0.3, -0.32]),
      rot('Hand_L', k(0), [], [0, 0, 0.2, 0.3, 0.3, 0.3, 0.3]),
      rot('Hand_R', k(0), [], [0, 0, -0.2, -0.3, -0.3, -0.3, -0.3]),
    ];
    const name = `Death${fwd ? 'Fwd' : 'Back'}_${side < 0 ? 'L' : 'R'}`;
    const full = new THREE.AnimationClip(name, T[T.length - 1], tracks);
    m.set(name, { full, up: full, low: full });
  }
}

/** Kiểu cầm (tên hậu tố hoạt ảnh) của vũ khí: đọc extras.tp_hold, thiếu thì suy theo loại súng. */
const HOLDS = new Set(['Pistol', 'Dual', 'SMG', 'Rifle', 'Sniper', 'Shotgun', 'MG', 'Knife', 'Grenade']);
const holdCache = new Map<WeaponId, string>();
function holdOf(id: WeaponId): string {
  let h = holdCache.get(id);
  if (!h) {
    const t = weaponInfo(id).tp_hold;
    const d = WEAPONS[id];
    h = t && HOLDS.has(t) ? t
      : ({ pistol: 'Pistol', smg: 'SMG', shotgun: 'Shotgun', sniper: 'Sniper', knife: 'Knife', grenade: 'Grenade', bomb: 'Grenade' } as Record<string, string>)[d.kind] ?? 'Rifle';
    holdCache.set(id, h);
  }
  return h;
}

const _eu = new THREE.Euler(), _q = new THREE.Quaternion(), _x = new THREE.Vector3(1, 0, 0), _zAxis = new THREE.Vector3(0, 0, 1);
const FADE = 0.15;
const _z = new THREE.Vector3(0, 0, 1);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Đặt / gỡ bom người thứ ba: cúi ngực, hạ cánh tay (radian, xoay thêm quanh trục ngang của xương), nhịp gõ của cẳng tay phải. */
const TP_BEND = -0.45, TP_ARM_DOWN = -0.6, TP_TAP = 0.35;
/** Quả bom dưới đất khi đặt: cách người bao xa về phía trước (toạ độ của root). */
const TP_PLANT_BOMB_Z = -PLANT_BOMB_FORWARD;   // cùng chỗ bom thật (fpBombHands.plantSpot)
/**
 * Rút vũ khí ở góc nhìn người thứ ba (tp_animations không có clip Draw): trong phần đầu của def.drawTime
 * vật cầm tay chưa hiện (đang lấy ra), sau đó mới hiện trên tay — đổi từng quả lựu cũng thấy quả mới xuất hiện.
 * TP_DRAW_HIDE: tỉ lệ thời gian rút mà vật cầm còn ẩn.
 */
const TP_DRAW_HIDE = 0.4;

/** Vật liệu kìm/hộp gỡ bom dùng chung giữa các nhân vật (tạo một lần, không tạo lại khi bot hồi sinh). */
const TOOL_MATS = new Map<number, THREE.MeshStandardMaterial>();

/** Kìm cắt dây và hộp gỡ bom (dựng bằng khối, đơn vị mét) gắn vào tay phải. */
function buildTool(socket: THREE.Object3D) {
  const m = (color: number, metal = false) => {
    const k = color * 2 + (metal ? 1 : 0);
    let mt = TOOL_MATS.get(k);
    if (!mt) { mt = new THREE.MeshStandardMaterial({ color, metalness: metal ? 0.7 : 0, roughness: metal ? 0.4 : 0.75 }); TOOL_MATS.set(k, mt); }
    return mt;
  };
  const add = (g: THREE.Group, mt: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mt);
    b.position.set(x, y, z);
    b.castShadow = true;
    g.add(b);
  };
  const pliers = new THREE.Group();
  const red = m(0xb03030), steel = m(0x8a8d92, true);
  add(pliers, red, 0.014, 0.014, 0.09, -0.008, 0, 0);
  add(pliers, red, 0.014, 0.014, 0.09, 0.008, 0, 0);
  add(pliers, steel, 0.02, 0.012, 0.06, 0, 0, 0.07);
  const kit = new THREE.Group();
  add(kit, m(0xd8a520), 0.08, 0.04, 0.11, 0, 0, 0.03);
  add(kit, new THREE.MeshBasicMaterial({ color: 0x40ff70 }), 0.05, 0.004, 0.03, 0, 0.022, 0.02);
  add(kit, m(0x222222), 0.006, 0.006, 0.07, -0.02, 0, 0.11);
  add(kit, m(0x222222), 0.006, 0.006, 0.07, 0.02, 0, 0.11);
  pliers.visible = kit.visible = false;
  socket.add(pliers, kit);
  return { pliers, kit };
}

/**
 * Viền đỏ mảnh quanh địch đang nằm dưới tâm ngắm (kiểu Valorant): vỏ ngoài (mặt sau) phồng ra theo pháp tuyến
 * làm mượt, dày khoảng OUTLINE_PX điểm ảnh ở mọi khoảng cách. Vẽ có kiểm tra độ sâu như vật thường nên bị tường che
 * (không nhìn xuyên tường).
 */
export const OUTLINE = { color: 0xff2020, px: 1.6 };
const outlineK = { value: 0.002 };
/** Gọi mỗi khung hình: độ dày (m) trên mỗi mét khoảng cách để viền giữ đúng số điểm ảnh. */
export function setOutlineScale(fovDeg: number, viewportHeightPx: number) {
  outlineK.value = (2 * Math.tan((fovDeg * Math.PI) / 360) / Math.max(1, viewportHeightPx)) * OUTLINE.px;
}
let outlineMat: THREE.MeshBasicMaterial | null = null;
function outlineMaterial() {
  if (outlineMat) return outlineMat;
  const m = new THREE.MeshBasicMaterial({ color: OUTLINE.color, side: THREE.BackSide, fog: false, toneMapped: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.outlineK = outlineK;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 outlineNormal;\nuniform float outlineK;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 olMv = modelViewMatrix * vec4(position, 1.0);
        transformed += normalize(outlineNormal) * max(0.008, -olMv.z * outlineK);`);
  };
  m.customProgramCacheKey = () => 'enemyOutline';
  return (outlineMat = m);
}
/** Pháp tuyến làm mượt theo vị trí đỉnh (các mặt hộp chung góc → vỏ phồng ra liền, không nứt ở cạnh). */
const smoothDone = new WeakSet<THREE.BufferGeometry>();
function addOutlineNormals(g: THREE.BufferGeometry) {
  if (smoothDone.has(g)) return;
  smoothDone.add(g);
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
  if (!pos || !nor) return;
  const key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const sum = new Map<string, THREE.Vector3>();
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    let v = sum.get(k);
    if (!v) sum.set(k, (v = new THREE.Vector3()));
    v.x += nor.getX(i); v.y += nor.getY(i); v.z += nor.getZ(i);
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = sum.get(key(i))!;
    if (v.lengthSq() < 1e-8) v.set(nor.getX(i), nor.getY(i), nor.getZ(i));
    v.normalize();
    out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
  }
  g.setAttribute('outlineNormal', new THREE.BufferAttribute(out, 3));
}

/**
 * Nhân vật .glb: cảnh sát (Phòng thủ) hoặc khủng bố (Tấn công), mỗi người một trong 5 bộ đồ của phe.
 * Hoạt ảnh lấy từ tp_animations.glb theo kiểu cầm của vũ khí (đứng / đi / chạy / ngồi / nhảy / bắn /
 * nạp đạn / chém / ném / chết / đặt bom). Súng gắn vào xương WeaponSocket (súng đôi: thêm WeaponSocket_L).
 * Đổi phe giữa trận → tự đổi sang bộ đồ của phe mới.
 * Cùng giao diện với CharacterModel (root, update, muzzleWorld).
 */
export class GlbCharacterModel {
  root = new THREE.Group();
  private outfit: Outfit | null = null;
  private body: THREE.Object3D | null = null;
  private mixer!: THREE.AnimationMixer;
  private clips!: ReturnType<typeof clipsOf>;
  private actions = new Map<string, THREE.AnimationAction>();
  private low: THREE.AnimationAction | null = null;
  private up: THREE.AnimationAction | null = null;
  private socket!: THREE.Object3D;
  private socketL: THREE.Object3D | null = null;
  private chest: THREE.Object3D | null = null;
  private armR: THREE.Object3D | null = null;
  private handR: THREE.Object3D | null = null;
  private upperArmR: THREE.Object3D | null = null;
  private upperArmL: THREE.Object3D | null = null;
  /** Đặt bom: quả bom nằm dưới đất trước mặt trong lúc gõ mã (bom trên tay ẩn đi). */
  private groundBomb: THREE.Object3D | null = null;
  /** Dụng cụ gỡ bom trên tay phải: kìm (không có bộ gỡ) / hộp gỡ bom. */
  private tool: { pliers: THREE.Group; kit: THREE.Group } | null = null;
  private guns = new Map<WeaponId, { g: THREE.Object3D; left: THREE.Object3D | null }>();
  private shownGun: WeaponId | null = null;
  private backpack: THREE.Object3D | null = null;
  private fallback = new THREE.Object3D();
  /** Bàn tay 5 ngón (tpHands.ts); null = giữ khối tay cũ. */
  private tpHands: TpHands | null = null;
  private dead = false;
  private leftShot = false;
  private lastShot = -10;
  /** Dáng di chuyển đang chạy (có trễ để không đổi qua lại Đi / Chạy mỗi khi tốc độ dao động quanh ngưỡng). */
  private gait: 'Idle' | 'Walk' | 'Run' = 'Idle';
  /**
   * Xương bị chỉnh thêm sau hoạt ảnh (ngực ngẩng / cúi theo góc nhìn, tay khi gỡ bom) cùng tư thế gốc của hoạt ảnh.
   * AnimationMixer chỉ ghi lại xương khi giá trị hoạt ảnh đổi: với rãnh đứng yên (thân trên khi đứng / đi / nạp đạn)
   * nó không ghi đè nữa, nên nếu không trả xương về tư thế gốc trước mỗi khung, phần chỉnh thêm cộng dồn
   * → thân trên (và đầu) cúi gập / ngửa dần ra sau.
   */
  private tweaked = new Map<THREE.Object3D, THREE.Quaternion>();

  /** Xoay thêm một xương (sau hoạt ảnh), ghi nhớ tư thế gốc để khung sau trả lại. */
  private tweak(bone: THREE.Object3D | null, q: THREE.Quaternion) {
    if (!bone) return;
    if (!this.tweaked.has(bone)) this.tweaked.set(bone, bone.quaternion.clone());
    bone.quaternion.multiply(q);
  }

  /** Trả các xương đã chỉnh về tư thế hoạt ảnh (gọi ngay trước mixer.update). */
  private untweak() {
    this.tpHands?.restore();
    for (const [bone, base] of this.tweaked) bone.quaternion.copy(base);
    this.tweaked.clear();
  }

  /** Như tweak nhưng xoay theo trục của xương cha. */
  private tweakFirst(bone: THREE.Object3D, q: THREE.Quaternion) {
    if (!this.tweaked.has(bone)) this.tweaked.set(bone, bone.quaternion.clone());
    bone.quaternion.premultiply(q);
  }

  private outlines: THREE.SkinnedMesh[] = [];
  private outlined = false;

  /** Bật / tắt viền đỏ quanh nhân vật (địch đang dưới tâm ngắm). */
  setOutline(on: boolean) {
    if (on === this.outlined) return;
    this.outlined = on;
    for (const h of this.outlines) h.visible = on;
    this.tpHands?.setOutline(on);
  }

  /** Đại Dịch: đang là zombie / Hero (game gán trước mỗi lần update); null = người thường. */
  creature: CreatureLook | null = null;
  /** Đang đứng xa mắt nhìn: thân zombie / Hero dùng bản nhẹ (game gán, xem CREATURE_FAR). */
  creatureFar = false;
  private skin: { mesh: THREE.SkinnedMesh; hull: THREE.SkinnedMesh; hidden: THREE.Object3D[]; form: string } | null = null;

  /** Đổi thân người ↔ thân zombie / Hero: ẩn lưới gốc, gắn lưới mới vào cùng bộ xương (hoạt ảnh giữ nguyên). */
  private wearCreature() {
    const k = this.creature, body = this.body!;
    if (!k) {
      if (!this.skin) return;
      for (const o of [this.skin.mesh, this.skin.hull]) o.removeFromParent();
      this.skin.mesh.skeleton.dispose();
      this.holdBomb(null, 0);
      for (const o of this.skin.hidden) o.visible = true;
      this.tpHands?.setVisible(true);
      for (const h of this.outlines) h.visible = this.outlined;
      this.skin = null;
      body.scale.set(1, 1, 1);
      stretchLegs(null, (b) => body.getObjectByName(b));
      body.position.y = 0;
      this.upperArmL?.scale.set(1, 1, 1); this.upperArmR?.scale.set(1, 1, 1);
      return;
    }
    if (!this.skin) {
      const hidden: THREE.Object3D[] = [];
      body.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) hidden.push(o); });
      const mesh = creatureMesh(k.form, (b) => body.getObjectByName(b)!), hull = new THREE.SkinnedMesh(mesh.geometry, outlineMaterial());
      hull.bind(mesh.skeleton, mesh.bindMatrix);
      hull.frustumCulled = false;
      body.add(mesh, hull);
      this.skin = { mesh, hull, hidden, form: '' };
    }
    const s = this.skin;
    const shape = `${k.form}:${this.creatureFar ? 'far' : 'tp'}`;
    if (s.form !== shape) {
      s.form = shape;
      s.mesh.geometry = s.hull.geometry = creatureGeometry(k.form, this.creatureFar ? 'far' : 'tp');
      addOutlineNormals(s.mesh.geometry);
      body.scale.set(...k.scale);
      this.upperArmL?.scale.setScalar(k.arm); this.upperArmR?.scale.setScalar(k.arm);
    }
    for (const o of s.hidden) o.visible = false;
    this.tpHands?.setVisible(false);
    for (const h of this.outlines) h.visible = false;
    s.mesh.material = creatureMaterial(k.finish);
    s.mesh.castShadow = k.finish !== 'veil';
    s.hull.visible = this.outlined && k.finish !== 'veil';
  }

  /** Quả bom kỹ năng trong lòng bàn tay phải (Dược Thi, Cuồng Thi đang cầm bom). */
  private bomb: { kind: string; o: THREE.Object3D } | null = null;
  private holdBomb(k: CreatureLook | null, time: number) {
    const b = k?.bomb && k.bomb.thrown <= 0 ? k.bomb : null;
    if (this.bomb && this.bomb.kind !== b?.kind) { this.bomb.o.removeFromParent(); this.bomb = null; }
    if (!b) return;
    if (!this.bomb) {
      const hand = this.body!.getObjectByName('Hand_R');
      if (!hand) return;
      const o = handBomb(b.kind);
      o.position.set(...BOMB_IN_HAND.tp.at); o.scale.setScalar(BOMB_IN_HAND.tp.scale);
      hand.add(o);
      this.bomb = { kind: b.kind, o };
    }
    updateHandBomb(this.bomb.o, time, b.aim);
  }

  /** Dáng thân trên của zombie / Hero, ghi đè xương sau hoạt ảnh (chân vẫn theo clip). */
  private poseCreature(c: Character, k: CreatureLook, time: number) {
    creatureTick(time);
    const a = this.low, step = a ? (a.time / Math.max(0.01, a.getClip().duration)) * Math.PI * 2 : 0;
    const pose = creaturePose({ form: k.form, time, step, run: clamp(c.hSpeed() / 6, 0, 1), air: !c.onGround, pitch: c.pitch, swing: k.swing, cast: k.cast, guard: k.guard, seed: c.id, bomb: k.bomb });
    this.holdBomb(k, time);
    for (const b of BONES) {
      const r = pose[b as Bone], o = r && this.body!.getObjectByName(b);
      if (!r || !o) continue;
      if (!this.tweaked.has(o)) this.tweaked.set(o, o.quaternion.clone());
      o.quaternion.setFromEuler(_eu.set(r[0], r[1], r[2]));
    }
    for (const [s, side] of [['L', 1], ['R', -1]] as const) {   // choãi chân, bàn chân vẫn đặt phẳng
      const leg = this.body!.getObjectByName(`UpperLeg_${s}`), foot = this.body!.getObjectByName(`Foot_${s}`);
      if (leg) this.tweakFirst(leg, _q.setFromAxisAngle(_zAxis, side * LEG_SPREAD[k.form]));
      if (foot) this.tweakFirst(foot, _q.setFromAxisAngle(_zAxis, -side * LEG_SPREAD[k.form]));
    }
    this.body!.position.y = stretchLegs(k.form, (b) => this.body!.getObjectByName(b)) * k.scale[1];
  }

  /** `variant`: chọn bộ đồ (thường là id nhân vật, để mỗi người một kiểu và giữ nguyên cả trận). */
  constructor(private variant: number) {}

  /** Dựng (lại) thân nhân vật theo trang phục của phe. */
  dispose() {
    if (!this.body) return;
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.body);
    disposeSkeletons(this.body);
    this.body.removeFromParent();
    this.body = null;
    this.skin = null;
    this.bomb = null;
  }

  private dress(outfit: Outfit) {
    const m = characterModel(outfit, this.variant);
    if (!m) return;
    this.dispose();
    this.outfit = outfit;
    // Mô hình quay mặt về +Z, nhân vật trong game nhìn về −Z khi yaw = 0 → xoay nửa vòng
    m.scene.rotation.y = Math.PI;
    this.body = m.scene;
    this.outlines = [];
    // Bàn tay 5 ngón: dồn khối tay cũ trước khi dựng vỏ viền (vỏ dùng chung hình khối)
    this.tpHands = tpHandsOn() ? new TpHands(m.scene, (g) => {
      addOutlineNormals(g);
      const o = new THREE.Mesh(g, outlineMaterial());
      o.castShadow = o.receiveShadow = false;
      return o;
    }) : null;
    const skinned: THREE.SkinnedMesh[] = [];
    m.scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(o as THREE.SkinnedMesh); });
    for (const sm of skinned) {
      // Mảnh mỏng dán sát mặt (logo ngực, khiên vai, cấp hiệu, kính): vỏ viền phồng ra sẽ tô đỏ che kín
      // khi bị ngắm → bỏ qua; viền quanh thân vẫn còn nhờ vỏ của áo, giáp, mũ.
      if ((Array.isArray(sm.material) ? sm.material : [sm.material]).some((mt) => OUTLINE_SKIP.has(mt.name))) continue;
      addOutlineNormals(sm.geometry);
      const hull = new THREE.SkinnedMesh(sm.geometry, outlineMaterial());
      hull.bind(sm.skeleton, sm.bindMatrix);
      hull.castShadow = hull.receiveShadow = false;
      hull.frustumCulled = false;
      hull.visible = this.outlined;
      sm.parent?.add(hull);
      this.outlines.push(hull);
    }
    this.root.add(m.scene);
    this.mixer = new THREE.AnimationMixer(m.scene);
    this.clips = clipsOf(m.animations);
    this.actions.clear();
    this.tweaked.clear();
    this.low = this.up = null;
    this.dead = false;
    this.socket = m.scene.getObjectByName('WeaponSocket') ?? m.scene;
    this.socketL = m.scene.getObjectByName('WeaponSocket_L') ?? null;
    this.chest = m.scene.getObjectByName('Chest') ?? null;
    this.armR = m.scene.getObjectByName('LowerArm_R') ?? null;
    this.handR = m.scene.getObjectByName('Hand_R') ?? null;
    this.upperArmR = m.scene.getObjectByName('UpperArm_R') ?? null;
    this.upperArmL = m.scene.getObjectByName('UpperArm_L') ?? null;
    // Mẫu cũ (5 cảnh sát cũ + 5 khủng bố) đầu to hơn cảnh sát đặc nhiệm → thu nhỏ xương Head cho đồng bộ.
    // Clip trong tp_animations không có kênh scale nên tỉ lệ này giữ nguyên khi chạy hoạt ảnh.
    if (!isSwatFile(characterFileOf(outfit, this.variant))) m.scene.getObjectByName('Head')?.scale.set(OLD_HEAD_SCALE.width, OLD_HEAD_SCALE.height, OLD_HEAD_SCALE.width);
    this.tool = null;
    this.guns.clear();
    this.shownGun = null;
    // Bom đeo sau lưng người mang (mặt sau ngực là −Z của mô hình)
    this.backpack = weaponModel('bom');
    if (this.backpack && this.chest) {
      this.backpack.position.set(0, 0.06, -0.19);
      this.backpack.rotation.set(-Math.PI / 2, 0, 0);
      this.chest.add(this.backpack);
    }
    this.fallback.position.set(0, 1.4, 0.6);
    m.scene.add(this.fallback);
  }

  private action(name: string, part: 'up' | 'low' | 'full'): THREE.AnimationAction | null {
    const key = name + ':' + part;
    let a = this.actions.get(key);
    if (!a) {
      const c = this.clips.get(name);
      if (!c) return null;
      a = this.mixer.clipAction(c[part]);
      this.actions.set(key, a);
    }
    return a;
  }

  /** Chuyển hoạt ảnh một lớp (thân trên hoặc thân dưới) có chuyển tiếp mượt. */
  private play(layer: 'up' | 'low', name: string, part: 'up' | 'low' | 'full', once = false, timeScale = 1) {
    const a = this.action(name, part);
    const cur = layer === 'up' ? this.up : this.low;
    if (!a) return;
    a.timeScale = timeScale;
    if (a === cur) return;
    a.reset();
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    a.fadeIn(FADE).play();
    cur?.fadeOut(FADE);
    if (layer === 'up') this.up = a; else this.low = a;
  }

  update(c: Character, alpha: number, dt: number, time = 0) {
    const outfit = outfitOf(c.side);
    if (outfit !== this.outfit) this.dress(outfit);
    if (!this.body) { this.root.visible = false; return; }
    this.root.visible = true;
    this.wearCreature();
    this.root.position.lerpVectors(c.prevPos, c.pos, alpha);
    this.root.rotation.y = c.yaw;
    const def = c.weapon.def;
    this.showGun(def.id);
    const weaponModelInHand = this.guns.get(def.id);
    if (weaponModelInHand) showSuppressor(weaponModelInHand.g, def.id, c.weapon.suppressorOff);
    if (this.backpack) this.backpack.visible = c.hasBomb && def.kind !== 'bomb';
    // Gỡ bom: cất súng, tay phải cầm kìm hoặc bộ gỡ bom
    const defusing = c.alive && c.action?.kind === 'defuse';
    const shown = this.shownGun ? this.guns.get(this.shownGun) : null;
    const drawing = !c.action && def.drawTime > 0 && time < c.drawEnd && (c.drawEnd - time) / def.drawTime > 1 - TP_DRAW_HIDE;
    // Đặt bom: sau khi cúi xuống (22% đầu) bom rời tay, nằm dưới đất trước mặt tới khi đặt xong
    const plantP = c.alive && c.action?.kind === 'plant' ? clamp((time - c.action.start) / Math.max(1e-3, c.action.end - c.action.start), 0, 1) : -1;
    const onGround = plantP >= 0.22;
    if (onGround && !this.groundBomb) {
      this.groundBomb = weaponModel('bom');
      if (this.groundBomb) this.root.add(this.groundBomb);
    }
    if (this.groundBomb) {
      this.groundBomb.visible = onGround;
      // Trước mặt (−Z của root theo hướng nhìn), nằm phẳng, mặt phím quay về người đặt
      // Cùng chỗ, cùng hướng quả bom thật (plantSpot, rotation.y = yaw người đặt): gốc bom ở giữa đáy, nằm trên đất
      this.groundBomb.position.set(0, 0, TP_PLANT_BOMB_Z);
      this.groundBomb.rotation.set(0, 0, 0);
    }
    if (shown) { shown.g.visible = !defusing && !drawing && !onGround; if (shown.left) shown.left.visible = !defusing && !drawing; }
    if (this.skin && shown) { shown.g.visible = false; if (shown.left) shown.left.visible = false; if (this.backpack) this.backpack.visible = false; }
    if (defusing && !this.tool) this.tool = buildTool(this.socket);
    if (this.tool) { this.tool.pliers.visible = defusing && !c.kit; this.tool.kit.visible = defusing && c.kit; }
    const hold = holdOf(def.id);
    if (!this.skin) this.tpHands?.setHold(hold, c.alive);

    if (!c.alive) {
      // Chết: cả người ngã (hoạt ảnh chạy một lần rồi nằm yên)
      if (!this.dead) {
        this.dead = true;
        // Kiểu ngã ngẫu nhiên (ngửa / úp, vặn trái / phải); thiếu thì dùng clip gốc
        const name = DEATH_CLIPS[Math.floor(Math.random() * DEATH_CLIPS.length)];
        this.play('low', this.clips.has(name) ? name : 'Death', 'full', true);
        this.up?.fadeOut(FADE);
        this.up = null;
      }
      // Súng đã rơi xuống đất (vật phẩm riêng): không để súng dính trên tay xác
      if (shown) { shown.g.visible = false; if (shown.left) shown.left.visible = false; }
      if (this.backpack) this.backpack.visible = false;
      this.untweak();
      this.mixer.update(dt);
      return;
    }
    if (this.dead) {
      this.dead = false;
      this.low?.stop(); this.low = null;
    }

    if (c.action) {
      // Đặt / gỡ bom: quỳ xuống (cả người)
      this.play('low', 'Plant', 'full', true);
      this.up?.fadeOut(FADE);
      this.up = null;
    } else {
      const sp = c.hSpeed();
      const crouch = c.crouchAmt > 0.5;
      let loco: string;
      let rate = 1;
      if (!c.onGround) loco = 'Jump';
      else if (crouch) { loco = sp > 0.3 ? 'CrouchWalk' : 'CrouchIdle'; rate = sp > 0.3 ? Math.max(0.6, sp / 2) : 1; }
      else {
        // Ngưỡng có trễ: Chạy (người hơi đổ tới, hông thấp) ↔ Đi (thẳng lưng) chỉ đổi khi tốc độ đổi rõ,
        // tránh thân trên chúi lên chúi xuống liên tục khi tăng / giảm tốc, ôm cua, đi rồi dừng.
        const g = this.gait;
        if (c.walking && sp > 0.3) this.gait = 'Walk';
        else if (sp > (g === 'Run' ? 2.4 : 4.2)) this.gait = 'Run';
        else if (sp > (g === 'Idle' ? 0.5 : 0.15)) this.gait = g === 'Run' ? 'Run' : 'Walk';
        else this.gait = 'Idle';
        loco = this.gait;
        if (loco === 'Run') rate = Math.max(0.6, sp / 5.2);
        else if (loco === 'Walk') rate = Math.max(0.6, sp / 2.6);
      }
      this.play('low', `${loco}_${hold}`, 'low', loco === 'Jump', rate);
      // Thân trên: nạp đạn / bắn / chém / ném chồng lên dáng di chuyển
      const since = time - c.lastShotTime;
      const newShot = c.lastShotTime !== this.lastShot;
      this.lastShot = c.lastShotTime;
      // Động tác "bắn" của từng kiểu cầm
      let fire: string | null = null, fireDur = 0;
      if (hold === 'Knife') { fire = c.nextFire - c.lastShotTime > 0.8 ? 'Stab_Knife' : 'Slash_Knife'; fireDur = 0.5; }
      else if (hold === 'Grenade') { fire = c.throwStrength < 0.6 ? 'Lob_Grenade' : 'Throw_Grenade'; fireDur = 0.6; }
      else if (def.kind !== 'bomb') {
        if (newShot && hold === 'Dual') this.leftShot = !this.leftShot;
        fire = hold === 'Dual' && this.leftShot ? 'FireL_Dual' : `Fire_${hold}`;
        fireDur = 0.15;
      }
      if (c.isReloading(time)) {
        const name = `Reload_${hold}`;
        // Súng săn nạp từng viên: lặp động tác nhét đạn; còn lại co giãn cho khớp thời gian nạp
        const dur = this.clips.get(name)?.full.duration ?? 1;
        if (def.shellReload) this.play('up', name, 'up', false, dur / def.reloadTime);
        else this.play('up', name, 'up', true, dur / def.reloadTime);
      } else if (fire && since < fireDur) {
        const a = this.action(fire, 'up');
        if (a && a === this.up && newShot) a.reset();   // bắn liên tục: chạy lại động tác giật
        this.play('up', fire, 'up', true);
      } else {
        this.play('up', `${loco === 'Jump' ? 'Idle' : loco}_${hold}`, 'up', false, rate);
      }
    }
    this.untweak();
    this.mixer.update(dt);
    if (this.creature) { this.poseCreature(c, this.creature, time); return; }
    // Ngẩng / cúi thân trên theo góc nhìn (xoay ngực quanh trục ngang, sau hoạt ảnh)
    // Cầm / ném lựu: người đứng thẳng, không ngửa ra sau khi ném xa hay cúi khi ném xuống thấp
    if (!c.action && hold !== 'Grenade') this.tweak(this.chest, _q.setFromAxisAngle(_x, -c.pitch * 0.7));
    // Đặt bom (trên nền clip Plant quỳ): cúi người, hai tay đưa bom xuống đất; tay phải gõ 7 nhịp khớp 7 chữ số; cuối thẳng lưng
    if (plantP >= 0) {
      const down = smooth(clamp(plantP / 0.22, 0, 1)), up = smooth(clamp((plantP - 0.9) / 0.1, 0, 1));
      const bend = down * (1 - up);
      this.tweak(this.chest, _q.setFromAxisAngle(_x, TP_BEND * bend));
      this.tweak(this.upperArmR, _q.setFromAxisAngle(_x, TP_ARM_DOWN * bend));
      this.tweak(this.upperArmL, _q.setFromAxisAngle(_x, TP_ARM_DOWN * bend));
      if (plantP > 0.24 && plantP < 0.9) {
        const beat = (plantP - 0.24) / 0.66 * 7;
        const tap = Math.pow(Math.abs(Math.sin(beat * Math.PI)), 0.6);
        this.tweak(this.armR, _q.setFromAxisAngle(_x, TP_TAP * (1 - tap)));
        this.tweak(this.handR, _q.setFromAxisAngle(_x, TP_TAP * 0.6 * (1 - tap)));
      }
    }
    // Gỡ bom: cúi sâu hơn đặt bom; tay trái giữ bom, tay phải cầm kìm cắt 3 lần (mỗi dây 1/3 thời gian) hoặc giữ hộp gỡ rung nhẹ
    if (defusing) {
      const a = c.action!;
      const p = clamp((time - a.start) / Math.max(1e-3, a.end - a.start), 0, 1);
      const inP = smooth(clamp(p / 0.1, 0, 1));
      this.tweak(this.chest, _q.setFromAxisAngle(_x, TP_BEND * 1.25 * inP));
      this.tweak(this.upperArmL, _q.setFromAxisAngle(_x, TP_ARM_DOWN * 1.1 * inP));
      this.tweak(this.upperArmR, _q.setFromAxisAngle(_x, TP_ARM_DOWN * 1.1 * inP));
      if (c.kit) {
        this.tweak(this.handR, _q.setFromAxisAngle(_z, Math.sin(time * 9) * 0.05));
      } else {
        // Mỗi dây: đưa tay tới (lắc dò), bóp kìm mạnh ở 85% đoạn
        const local = (clamp((p - 0.12) / 0.86, 0, 0.999) * 3) % 1;
        const snip = local > 0.8 && local < 0.92 ? Math.sin((local - 0.8) / 0.12 * Math.PI) : 0;
        this.tweak(this.armR, _q.setFromAxisAngle(_x, Math.sin(time * 5) * 0.08 + TP_TAP * 0.8 * snip));
        this.tweak(this.handR, _q.setFromAxisAngle(_z, snip * 0.5));
      }
    }
    // Bàn tay 5 ngón bám súng như góc nhìn thứ nhất (IK sau hoạt ảnh); nạp đạn: tay trái theo clip
    if (this.tpHands) {
      const gunHold = hold !== 'Knife' && hold !== 'Grenade' && def.kind !== 'bomb';
      const wantR = gunHold && !c.action && !drawing && !!shown?.g.visible;
      this.tpHands.solve(this.root, shown?.g ?? null, shown?.left ?? null, def.id, hold, wantR, wantR && !c.isReloading(time), dt);
      // Đặt / gỡ bom: hai tay đặt lên quả bom dưới đất như góc nhìn thứ nhất (cùng nhịp tiến độ)
      if (plantP >= 0 && this.groundBomb?.visible) this.bombHandsTP(this.groundBomb, 'plant', plantP, false);
      else if (defusing && GlbCharacterModel.bombWorld?.visible) {
        const a = c.action!;
        this.bombHandsTP(GlbCharacterModel.bombWorld, 'defuse', clamp((time - a.start) / Math.max(1e-3, a.end - a.start), 0, 1), c.kit);
      }
    }
  }

  /** Quả bom đã đặt (thế giới, game.ts gán): người thứ ba gỡ bom đặt tay lên đúng quả này. */
  static bombWorld: THREE.Object3D | null = null;

  /**
   * Tay người thứ ba trên quả bom (hệ bombObject: gốc giữa đáy, −z phía xa), khớp nhịp tay góc nhìn thứ nhất:
   * - đặt: tay trái giữ mép trái; tay phải ngón trỏ gõ phím theo plantPose (cùng phím, cùng nhịp ấn); buông ở 90–100%;
   * - gỡ: tay trái giữ mép trái; tay phải (kìm) lần lượt tới 3 dây ở bên phải bảng dây / hoặc đặt bộ gỡ bên phải.
   * Cổ tay đặt lùi về phía người 8 cm và cao hơn điểm chạm 5 cm (bàn tay dài ~ 8–9 cm) → không bắt chéo, không xuyên bom.
   */
  private bombHandsTP(bomb: THREE.Object3D, kind: 'plant' | 'defuse', p: number, kit: boolean) {
    const h = this.tpHands!;
    bomb.updateWorldMatrix(true, false);
    this.root.getWorldPosition(_bw);
    const at = (x: number, y: number, z: number, out: THREE.Vector3) => {
      out.set(x, y, z).applyMatrix4(bomb.matrixWorld);
      _bd.set(_bw.x - out.x, 0, _bw.z - out.z).normalize();
      return out.addScaledVector(_bd, 0.08).add(_bu.set(0, 0.05, 0));
    };
    if (kind === 'plant') {
      const lift = smooth(clamp((p - 0.9) / 0.1, 0, 1));
      const w = smooth(clamp((p - 0.2) / 0.06, 0, 1)) * (1 - lift);
      h.reachWorld('L', at(-0.12, 0.06, 0, _bl), w);
      const f = plantPose(p, _bk);
      // keyPos là hệ thân bom → hệ bombObject: + (0, BOMB_BOTTOM, BOMB_CENTER_Z); ấn thì hạ 1,2 cm
      at(_bk.x, _bk.y + BOMB_BOTTOM + 0.012 * (1 - f.press), _bk.z + BOMB_CENTER_Z, _br);
      h.reachWorld('R', _br, w * Math.max(f.reach, 0.6));
      return;
    }
    const inP = smooth(clamp(p / 0.1, 0, 1)), out = smooth(clamp((p - 0.97) / 0.03, 0, 1));
    const w = inP * (1 - out);
    h.reachWorld('L', at(-0.12, 0.06, 0, _bl), w);
    if (kit) at(0.07, 0.1, 0.02, _br);
    else {
      const work = clamp((p - 0.12) / 0.86, 0, 0.999), seg = Math.floor(work * 3);
      const cut = cutPose(work * 3 - seg);
      at(-0.06 + seg * 0.04 + 0.03, 0.1 + 0.02 * cut.squeeze, 0, _br);
    }
    // Kìm / bộ gỡ đi từ trên xuống (như góc nhìn thứ nhất): lúc đưa vào tay phải ở cao hơn chỗ làm 15 cm rồi hạ xuống
    _br.y += 0.15 * (1 - smooth(clamp((p - 0.06) / 0.08, 0, 1)));
    h.reachWorld('R', _br, w);
  }

  private showGun(id: WeaponId) {
    if (this.shownGun === id) return;
    if (this.shownGun) {
      const o = this.guns.get(this.shownGun)!;
      o.g.visible = false;
      if (o.left) o.left.visible = false;
    }
    let o = this.guns.get(id);
    if (!o) {
      const g = weaponModel(id) ?? new THREE.Object3D();
      // Súng đôi: khẩu bên trái (node LeftGun) chuyển sang tay trái
      let left = g.getObjectByName('LeftGun') ?? null;
      if (left && this.socketL) {
        left.removeFromParent();
        left.position.set(0, 0, 0);
        this.socketL.add(left);
      } else left = null;
      o = { g, left };
      this.guns.set(id, o);
      this.socket.add(g);
    }
    o.g.visible = true;
    if (o.left) o.left.visible = true;
    this.shownGun = id;
  }

  muzzleWorld(out: THREE.Vector3) {
    this.root.updateMatrixWorld(true);
    const o = this.shownGun ? this.guns.get(this.shownGun) : null;
    const g = o && this.leftShot && o.left ? o.left : o?.g;
    const m = g?.getObjectByName('Muzzle') ?? g ?? this.fallback;
    return m.getWorldPosition(out);
  }
}
