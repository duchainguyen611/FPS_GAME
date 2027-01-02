import * as THREE from 'three';
import { characterFileOf, characterModel, disposeSkeletons, isSwatFile, outfitOf, showSuppressor, weaponInfo, weaponModel, type Outfit } from './assets';

/** Vật liệu mảnh mỏng không dựng vỏ viền đỏ (xem dress()). */
const OUTLINE_SKIP = new Set(['decal', 'sleeve_badge', 'glass']);

/**
 * Tỉ lệ đầu của 10 mẫu cũ so với gốc: giữ gần bề ngang, hạ chiều cao để đầu thấp và bè như cảnh sát đặc nhiệm
 * (thử và duyệt qua ảnh production/qa/evidence/lineup15/thu1/so_sanh_can.png).
 */
export const OLD_HEAD_SCALE = { width: 0.95, height: 0.82 };
import type { Character } from './character';
import { bodyWorld } from './bodyGround';
import { FIT } from './bodyTouchup';
import { bodyParts } from './bodyShape';
import { CORPSE, CorpseSolver, curlOf, endOf, seeded, type EndPose, type Rest, type Slab } from './corpsePose';
import { turnBarrels } from './gunBarrels';
import { restWhile } from './shadeMerge';
import { TP_FIT } from './gunRigs';
import { BOMB_IN_HAND, handBomb, updateHandBomb } from './infection/handBomb';
import { BandageClock } from './fpBandage';
import { TpBandage } from './tpBandage';
import { BONES, clawPush, creatureGeometry, creatureMaterial, creatureMesh, creaturePose, creatureTick, isHeroForm, LEG_SPREAD, stretchLegs, type Bone } from './infection/creature';
import type { CreatureLook } from './infection/mode';
import { TpBomb } from './tpBomb';
import { TpHands, tpHandsOn } from './tpHands';
import { TpMuffle } from './tpMuffle';
import { TP_SEAT } from './tpSeat';
import { lightUp, type LightKind } from './vucDa/lightGuns';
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
const _see = new THREE.Matrix4();
const FADE = 0.15;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/**
 * Rút vũ khí ở góc nhìn người thứ ba (tp_animations không có clip Draw): trong phần đầu của def.drawTime
 * vật cầm tay chưa hiện (đang lấy ra), sau đó mới hiện trên tay — đổi từng quả lựu cũng thấy quả mới xuất hiện.
 * TP_DRAW_HIDE: tỉ lệ thời gian rút mà vật cầm còn ẩn.
 */
const TP_DRAW_HIDE = 0.4;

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
  private upperArmR: THREE.Object3D | null = null;
  private upperArmL: THREE.Object3D | null = null;
  /** Quỳ đặt / gỡ bom: dáng người, quả bom đang đặt, dụng cụ gỡ (tpBomb.ts). */
  private work: TpBomb | null = null;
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
  private spare: THREE.Quaternion[] = [];
  /** Nhớ tư thế gốc của một xương trước khi chỉnh (một lần mỗi khung). */
  private hold(bone: THREE.Object3D) { if (!this.tweaked.has(bone)) this.tweaked.set(bone, (this.spare.pop() ?? new THREE.Quaternion()).copy(bone.quaternion)); }

  /** Xoay thêm một xương (sau hoạt ảnh), ghi nhớ tư thế gốc để khung sau trả lại. */
  private tweak(bone: THREE.Object3D | null, q: THREE.Quaternion) {
    if (!bone) return;
    this.hold(bone);
    bone.quaternion.multiply(q);
  }

  /** Trả các xương đã chỉnh về tư thế hoạt ảnh (gọi ngay trước mixer.update). */
  private untweak() {
    this.tpHands?.restore();
    this.work?.restore();
    if (this.hipsBase) { this.hipsBone?.position.copy(this.hipsBase); this.hipsBase = null; }
    for (const [bone, base] of this.tweaked) { bone.quaternion.copy(base); this.spare.push(base); }
    for (const a of [this.upperArmL, this.upperArmR]) if (a) a.position.z = a.userData.restZ;
    this.tweaked.clear();
  }

  /** Như tweak nhưng xoay theo trục của xương cha. */
  private tweakFirst(bone: THREE.Object3D, q: THREE.Quaternion) {
    this.hold(bone);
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

  /** Lưới thân zombie / Hero đang vẽ (bóng mờ của Lưỡi Kiếm chép dáng từ đây); null khi là người thường. */
  get creatureSkin(): THREE.SkinnedMesh | null { return this.skin?.mesh ?? null; }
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
    const pose = creaturePose({ form: k.form, time, step, run: clamp(c.hSpeed() / 6, 0, 1), air: !c.onGround, pitch: c.pitch, swing: k.swing, cast: k.cast, guard: k.guard, dash: k.dash, seed: c.id, bomb: k.bomb });
    this.holdBomb(k, time);
    for (const b of BONES) {
      const r = pose[b as Bone], o = r && this.body!.getObjectByName(b);
      if (!r || !o) continue;
      this.hold(o);
      o.quaternion.setFromEuler(_eu.set(r[0], r[1], r[2]));
    }
    if (k.swing && !k.bomb && !isHeroForm(k.form)) for (const [s, arm] of [['L', this.upperArmL], ['R', this.upperArmR]] as const) if (arm) arm.position.z = arm.userData.restZ + clawPush(k.form, k.swing, s);   // vai rướn theo nhát cào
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
    GlbCharacterModel.crowd.delete(this.place);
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
    }, TP_SEAT.torso[outfit]) : null;
    const skinned: THREE.SkinnedMesh[] = [];
    m.scene.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(o as THREE.SkinnedMesh);
      // Xương chỉ xoay bằng quaternion (hoạt ảnh, IK, xác). Mỗi lần ghi three còn đổi sang góc Euler (bone.rotation) mà không ai đọc,
      // ~50 lần mỗi người mỗi khung: bỏ. Vì vậy đừng đọc hay ghi bone.rotation của nhân vật.
      if ((o as THREE.Bone).isBone) o.quaternion._onChange(() => { /* không đổi sang Euler */ });
    });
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
      restWhile(hull, () => !hull.visible);
      this.outlines.push(hull);
    }
    this.root.add(m.scene);
    // Xác đã nằm yên: vị trí các khúc không đổi nữa, lượt tính vị trí chung mỗi khung khỏi đi qua ~110 nút của nó
    restWhile(m.scene, () => this.lying && !this.outlined && this.calm++ > 2);
    this.culled = skinned.filter((o) => o.frustumCulled);
    this.hipsBone = m.scene.getObjectByName('Hips') ?? null; this.hipsBase = null;
    this.standUp();
    GlbCharacterModel.crowd.add(this.place);
    this.mixer = new THREE.AnimationMixer(m.scene);
    this.clips = clipsOf(m.animations);
    this.actions.clear();
    this.tweaked.clear();
    this.low = this.up = null;
    this.dead = false;
    this.socket = m.scene.getObjectByName('WeaponSocket') ?? m.scene;
    this.socketL = m.scene.getObjectByName('WeaponSocket_L') ?? null;
    this.chest = m.scene.getObjectByName('Chest') ?? null;
    this.upperArmR = m.scene.getObjectByName('UpperArm_R') ?? null;
    this.upperArmL = m.scene.getObjectByName('UpperArm_L') ?? null;
    for (const a of [this.upperArmL, this.upperArmR]) if (a) a.userData.restZ = a.position.z;
    // Mẫu cũ (5 cảnh sát cũ + 5 khủng bố) đầu to hơn cảnh sát đặc nhiệm → thu nhỏ xương Head cho đồng bộ.
    // Clip trong tp_animations không có kênh scale nên tỉ lệ này giữ nguyên khi chạy hoạt ảnh.
    if (!isSwatFile(characterFileOf(outfit, this.variant))) m.scene.getObjectByName('Head')?.scale.set(OLD_HEAD_SCALE.width, OLD_HEAD_SCALE.height, OLD_HEAD_SCALE.width);
    this.work?.dispose();
    this.work = this.tpHands && TpBomb.from(this.root, m.scene);
    this.guns.clear();
    this.shownGun = null;
    this.bandage?.dispose();
    this.bandage = null;
    // Bom đeo sau lưng người mang (mặt sau ngực là −Z của mô hình)
    this.backpack = weaponModel('bom');
    if (this.backpack && this.chest) {
      // Gốc bom ở mặt đáy. Ép hai đai vào áo 4 mm để cả thân bom tựa lên lưng.
      this.backpack.position.set(0, 0.09, -FIT.chest.to.z + 0.004);
      this.backpack.rotation.set(-Math.PI / 2, 0, 0);
      this.chest.add(this.backpack);
      const pack = this.backpack; restWhile(pack, () => !pack.visible);
    }
    this.fallback.position.set(0, 1.4, 0.6);
    m.scene.add(this.fallback);
    this.shape();   // đo hình khối của mẫu này ngay lúc dựng (nhớ theo lưới), để lần ngã đầu không phải đo giữa trận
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
    if (def.spinUp?.hold) turnBarrels(this.guns.get(def.id)?.g, c.spin, dt);
    const weaponModelInHand = this.guns.get(def.id);
    const muffleU = c.alive && !c.action ? c.muffleU(time) : undefined;
    this.muffle.release(this.tpHands);
    if (weaponModelInHand) showSuppressor(weaponModelInHand.g, def.id, c.weapon.suppressorOff || (muffleU !== undefined && !!this.tpHands));
    if (weaponModelInHand) { lightUp(weaponModelInHand.g, this.light, time); if (weaponModelInHand.left) lightUp(weaponModelInHand.left, this.light, time); }
    if (this.backpack) this.backpack.visible = c.hasBomb && def.kind !== 'bomb';
    // Đặt / gỡ bom: quỳ xuống, cất súng, hai tay làm việc trên quả bom (đứng dậy dần khi xong)
    this.work?.step(c, GlbCharacterModel.bombWorld, time, dt);
    const working = c.alive && !!this.work && (!!c.action || this.work.hides(def.kind === 'bomb'));
    const shown = this.shownGun ? this.guns.get(this.shownGun) : null;
    const drawing = !c.action && !c.muffle && def.drawTime > 0 && time < c.drawEnd && (c.drawEnd - time) / def.drawTime > 1 - TP_DRAW_HIDE;
    // Tự băng bó (Vượt ải): cất súng, hai tay quấn băng (tpBandage.ts)
    const wrapping = this.bandageClock.step(this.bandageEnd, time, dt) && c.alive && !c.action && !this.skin, wrapW = wrapping ? 1 - this.bandageClock.sink : 0;
    if (shown) { shown.g.visible = !working && !drawing && wrapW <= 0; if (shown.left) shown.left.visible = !working && !drawing && wrapW <= 0; }
    if (this.skin && shown) { shown.g.visible = false; if (shown.left) shown.left.visible = false; if (this.backpack) this.backpack.visible = false; }
    const hold = holdOf(def.id);
    if (!this.skin && !(working && c.action)) this.tpHands?.setHold(wrapW > 0 ? 'Bandage' : TpMuffle.gripping(muffleU) ? 'Muffle' : hold, c.alive);
    if (wrapW <= 0) this.bandage?.hide();

    if (!c.alive) {
      // Chết: cả người ngã (hoạt ảnh chạy một lần rồi nằm yên)
      if (!this.dead) { this.dead = true; this.standUp(); this.tpHands?.unseat(); }
      // Súng đã rơi xuống đất (vật phẩm riêng): không để súng dính trên tay xác
      if (shown) { shown.g.visible = false; if (shown.left) shown.left.visible = false; }
      if (this.backpack) this.backpack.visible = false;
      this.fall(c, dt, time);
      return;
    }
    this.place.x = c.pos.x; this.place.y = c.pos.y; this.place.z = c.pos.z; this.place.alive = true; this.place.seen = time;
    if (this.dead) {
      this.dead = false;
      this.standUp();
      this.low?.stop(); this.low = null;
    }

    if (c.action && !this.work) {
      // Tắt bàn tay 5 ngón (tuỳ chọn để so sánh): chỉ có clip quỳ gốc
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
        if (def.shellReload) this.play('up', name, 'up', false, dur / c.loadTime(def));
        else this.play('up', name, 'up', true, dur / c.loadTime(def));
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
    if (!c.action && hold !== 'Grenade') this.tweak(this.chest, _q.setFromAxisAngle(_x, -c.pitch * 0.7 * (1 - wrapW) * TpMuffle.lean(this.tpHands ? muffleU : undefined) + 0.16 * wrapW));
    this.work?.poseBody(time);
    // Bàn tay 5 ngón bám súng như góc nhìn thứ nhất (IK sau hoạt ảnh); nạp đạn: tay trái theo clip
    if (this.tpHands) {
      const gunHold = hold !== 'Knife' && hold !== 'Grenade' && def.kind !== 'bomb';
      const wantR = gunHold && !c.action && !drawing && !!shown?.g.visible;
      const tubeGun = shown?.g.visible ? shown.g : null;
      if (tubeGun) this.muffle.tilt(this.root, tubeGun, this.tpHands, def.id, muffleU);
      this.tpHands.solve(shown?.g ?? null, shown?.left ?? null, def.id, hold, wantR, wantR && !c.isReloading(time), dt);
      if (tubeGun) this.muffle.pose(this.root, tubeGun, this.tpHands);
      this.work?.poseHands(c, this.tpHands, GlbCharacterModel.bombWorld?.visible ? GlbCharacterModel.bombWorld : null, def.kind === 'bomb' ? shown?.g ?? null : null, time);
      if (wrapW > 0) { this.prepareBandage(); this.bandage?.pose(this.tpHands, this.bandageClock.f, wrapW); }
    }
  }

  // ---------- Ngã xuống và nằm (corpsePose.ts) ----------
  /** Mọi nhân vật đang được vẽ: chỗ người sống đứng và chỗ xác nằm, để người ngã sau tránh ra hoặc gác lên. */
  private static crowd = new Set<{ x: number; y: number; z: number; alive: boolean; seen: number; slabs: Slab[] }>();
  /** Thời gian giải chỗ nằm đã dùng trong khung hình này (mọi xác chung một mức, CORPSE.budget): nhiều người chết cùng lúc thì chia ra. */
  private static used = { at: -1, ms: 0 };
  /** Mỗi lúc chỉ một người được giải, để người sau thấy chỗ người trước đã nằm. */
  private static turn: GlbCharacterModel | null = null;
  /** Để đo: tổng mili giây giải của người vừa ngã, bước lâu nhất, và phần giữ khỏi lún mỗi khung hình lúc đang ngã. */
  static fallCost = { total: 0, step: 0, guard: 0 };
  private place = { x: 0, y: 0, z: 0, alive: false, seen: -1, slabs: [] as Slab[] };
  /** Đang giải (chưa xong) và đã chọn được kiểu ngã chưa. */
  private job: Generator<string, Rest | null> | null = null;
  private solver: CorpseSolver | null = null;
  private fallen = false; private lying = false;
  /** Số lượt tính vị trí đã qua từ lúc nằm yên. */
  private calm = 0;
  private rest: Rest | null = null; private restW = 0;
  private hipsBone: THREE.Object3D | null = null; private hipsBase: THREE.Vector3 | null = null;
  private diedAt = new THREE.Vector3();

  /**
   * Khối bao để máy quay biết có cần vẽ không (hệ gốc nhân vật): cả người ở mọi dáng đứng, ngồi, quỳ; và cả người lúc ngã, nằm. three.js chỉ
   * tính khối bao của lưới có xương một lần theo dáng đầu tiên, nên nhìn gần xác nằm hay người quỳ thì đầu, mũ, có khi cả người biến mất.
   */
  static readonly SEEN = { up: new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35), down: new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 2.2) } as const;
  private culled: THREE.SkinnedMesh[] = [];
  private seeAll(as: 'up' | 'down') {
    this.root.updateWorldMatrix(true, true);
    for (const o of this.culled) (o.boundingSphere ??= new THREE.Sphere()).copy(GlbCharacterModel.SEEN[as]).applyMatrix4(_see.copy(o.matrixWorld).invert().multiply(this.root.matrixWorld));
  }

  private standUp() { this.seeAll('up'); if (GlbCharacterModel.turn === this) GlbCharacterModel.turn = null; this.fallen = this.lying = false; this.calm = 0; this.rest = this.job = this.solver = null; this.place.slabs = []; }

  /** Chọn chỗ nằm (một lần), rồi ngã dần vào đó; nằm yên rồi thì không tính gì nữa. */
  private fall(c: Character, dt: number, time: number) {
    this.place.alive = false; this.place.seen = time;
    if (this.fallen && this.diedAt.distanceToSquared(c.pos) > 0.25) this.standUp();   // bị dời đi chỗ khác khi đã chết: nằm lại từ đầu
    const since = time - c.deathTime;
    if (!this.fallen) {
      this.untweak(); this.seeAll('down');
      this.fallen = true; this.restW = 0; this.diedAt.copy(c.pos);
      this.low?.fadeOut(FADE); this.up?.fadeOut(FADE); this.low = this.up = null;
      this.job = this.planRest(c);
    }
    if (this.job) this.think(time, since > CORPSE.late ? CORPSE.rush : CORPSE.budget);
    if (!this.low && since > CORPSE.wait) this.topple(DEATH_CLIPS[c.id % DEATH_CLIPS.length]);   // còn chờ tới lượt giải (nhiều người chết một lúc): khuỵu xuống trước
    const r = this.rest;
    if (r) {
      // Giải xong muộn vài khung hình thì vẫn vào chỗ nằm êm, không nhảy
      const w = clamp((since - CORPSE.from) / (CORPSE.to - CORPSE.from), 0, 1);
      this.restW = Math.min(w, this.restW + dt * 3);
    }
    const e = this.restW * this.restW * (3 - 2 * this.restW);
    if (r) { this.root.position.lerp(r.at, e); this.root.rotation.y = c.yaw + Math.atan2(Math.sin(r.yaw - c.yaw), Math.cos(r.yaw - c.yaw)) * e; }
    if (this.lying || !this.low) return;   // đã nằm yên, hoặc chưa chọn xong kiểu ngã
    this.untweak();
    this.mixer.update(dt);
    if (!r) return;
    for (const [n, q] of r.q) { const b = this.solver!.bone(n); this.hold(b); b.quaternion.slerp(q, e); }
    this.hipsBase = this.hipsBone!.position.clone();
    this.hipsBone!.position.lerp(r.hips, e);
    if (this.restW >= 1 && since > CORPSE.still) { this.lying = true; this.solver = null; return; }
    if (this.restW < 1) { const t0 = performance.now(); this.solver!.guard(this.root); GlbCharacterModel.fallCost.guard = performance.now() - t0; }
  }

  /** Chạy hoạt ảnh ngã; đổi kiểu ngã giữa chừng thì nối tiếp đúng mốc thời gian. */
  private topple(name: string) {
    const was = this.low, t = was?.time ?? 0;
    this.play('low', this.clips.has(name) ? name : 'Death', 'full', true);
    if (this.low && this.low !== was) this.low.time = t;
  }

  /** Giải tiếp phần còn dở, tối đa `budget` mili giây trong khung hình này (tính chung mọi xác). */
  private think(time: number, budget: number) {
    const G = GlbCharacterModel, B = G.used;
    if (B.at !== time) { B.at = time; B.ms = 0; }
    if (G.turn && G.turn !== this && time - G.turn.place.seen < 0.2 && G.turn.job) return;
    if (G.turn !== this) { G.turn = this; G.fallCost = { total: 0, step: 0, guard: 0 }; }
    while (this.job && B.ms < budget) {
      const t0 = performance.now(), n = this.job.next(), ms = performance.now() - t0;
      B.ms += ms; G.fallCost.total += ms; G.fallCost.step = Math.max(G.fallCost.step, ms);
      if (n.done) {
        this.job = null; G.turn = null; this.rest = n.value; this.place.slabs = n.value?.slabs ?? [];
        if (!n.value) this.solver = null;
        this.topple(n.value?.clip ?? 'Death');
      } else if (n.value) this.topple(n.value);
    }
  }

  private *planRest(c: Character): Generator<string, Rest | null> {
    const poses: EndPose[] = DEATH_CLIPS.flatMap((n) => { const k = this.clips.get(n); return k ? [endOf(k.full)] : []; });
    if (!poses.length || !this.body) return null;
    poses.push(curlOf(poses[0], -1), curlOf(poses[1], 1));
    const parts = this.shape(); yield '';
    this.solver = new CorpseSolver(this.root, this.body, parts); yield '';
    const slabs: Slab[] = [], people = [], now = this.place.seen;
    for (const p of GlbCharacterModel.crowd) { if (p === this.place || now - p.seen > 0.5) continue; if (p.alive) people.push(p); else slabs.push(...p.slabs); }
    return yield* this.solver.plan(bodyWorld, c.pos.x, c.pos.y, c.pos.z, c.yaw, poses, slabs, people, seeded(c.id * 7919 + Math.round(c.deathTime * 1000)));
  }

  /** Hình khối từng khúc thân. Khối tay cũ đã dồn về một điểm khi có bàn tay 5 ngón: không tính. */
  private shape() { return bodyParts(this.body!, (n) => !!this.tpHands && !this.skin && /^Hand_/.test(n)); }

  /** Giây trận băng bó xong, −1 khi không băng (Game gán mỗi khung hình, chỉ Vượt ải). */
  bandageEnd = -1;
  private muffle = new TpMuffle();
  private bandageClock = new BandageClock();
  private bandage: TpBandage | null = null;
  /** Dựng sẵn cuộn băng và dáng ngón tay (gọi lúc vào trận Vượt ải để lần băng đầu không dựng giữa trận). */
  prepareBandage() {
    if (this.bandage || !this.body || !this.tpHands) return;
    this.bandage = TpBandage.from(this.root, this.body);
    this.tpHands.setHold('Bandage', true);
  }

  /** Quả bom đã đặt (thế giới, game.ts gán): người thứ ba gỡ bom đặt tay lên đúng quả này. */
  static bombWorld: THREE.Object3D | null = null;

  /** Ấn ánh sáng của Vượt ải đang chạy trên súng chính (lightGuns.ts); null: súng thường. */
  light: LightKind | null = null;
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
      const fit = TP_FIT[id], hold = g.getObjectByName('LeftHandGrip');
      if (fit) { g.position.z += fit.fwd ?? 0; if (hold) hold.position.z += fit.left ?? 0; }
      o = { g, left };
      this.guns.set(id, o);
      this.socket.add(g);
      for (const x of left ? [g, left] : [g]) restWhile(x, () => this.shownGun !== id);
    } else for (const x of [o.g, o.left]) x?.updateWorldMatrix(true, true);   // lúc cất không được tính vị trí
    o.g.visible = true;
    if (o.left) o.left.visible = true;
    this.shownGun = id;
  }

  /** Đầu nòng khẩu đang cầm (thế giới). getWorldPosition tự tính lại mọi nút cha. */
  muzzleWorld(out: THREE.Vector3) {
    const o = this.shownGun ? this.guns.get(this.shownGun) : null;
    const g = o && this.leftShot && o.left ? o.left : o?.g;
    const m = g?.getObjectByName('Muzzle') ?? g ?? this.fallback;
    return m.getWorldPosition(out);
  }
}
