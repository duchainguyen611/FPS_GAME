import * as THREE from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { HeroId, ZombieId } from './config';
import { BLADE, COMBO, CUT_POWER, CUTS, DASH_POSE, DUAL_SHOULDER, gripOne, gripSword, handMatrix, isDual, mapSword, POWER, SHOULDER, SWORD, type ArmPose, type DualCut, type DualId, type DualStroke, type SwordKind, type SwordPose } from './grip';
import { clawLonger, HERO_LOOK, SKILL, ZOMBIES } from './config';
import { BEAST_SKIN } from './skinFx';
import { smoothCreature } from './smooth';
import { CLAW_TIP, RAKE_KICK, RAKE_POWER, RAKE_WEIGHT, RAKES, rakeStroke, type RakePose, type RakeStroke } from './rake';

/**
 * Hình 8 chủng zombie và 3 Hero của Đại Dịch: mỗi dạng một mô hình đa giác riêng dựng bằng `tools/creature-gen`, cùng cách làm
 * với hai boss Khe Vọng (vucDa/models.ts): mảng giáp cạnh vát, màu nằm thẳng trên đỉnh nên nhìn gần không nhòe, viền sáng
 * quanh dáng tính trong shader. Gắn vào bộ xương nhân vật có sẵn nên giữ mọi hoạt ảnh chân của game, mỗi con một lệnh vẽ.
 * Quái: GLB có ba lưới `tp` (cả người), `far` (bản nhẹ khi đứng xa), `fp` (hai tay góc nhìn thứ nhất). Chiến Giáp: `tp`, `fp`
 * kèm ảnh màu, pháp tuyến, nhám / kim loại / tự sáng vì giáp nhiều hoa văn. Không có máu me.
 *
 * Trục mô hình lúc nghỉ: mặt về +Z, trái là +X, mọi xương song song trục thế giới; tay chân duỗi theo −Y.
 */
export type FormId = ZombieId | HeroId;
export const FORMS: FormId[] = ['boss', 'mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy', 'guardian', 'blade', 'thunder'];
export const isHeroForm = (f: FormId): f is HeroId => f === 'guardian' || f === 'blade' || f === 'thunder';

/** Xương dùng tới, thứ tự = chỉ số trong skinIndex (cùng thứ tự với tools/creature-gen/sdf.py). */
export const BONES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'UpperArm_L', 'LowerArm_L', 'Hand_L', 'UpperArm_R', 'LowerArm_R', 'Hand_R', 'UpperLeg_L', 'LowerLeg_L', 'Foot_L', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R'] as const;
export type Bone = (typeof BONES)[number];
type P3 = [number, number, number];
type Side = 'L' | 'R';

// ───────────── Tư thế lúc tạc ─────────────

const DEG = Math.PI / 180;
/** Khớp so với xương cha (m) và góc dang lúc tạc (tay 40°, chân 6°): đúng `BIND` trong tools/creature-gen/sdf.py. */
const REST: Record<string, { parent?: string; at: P3; roll?: number }> = {
  Hips: { at: [0, 0.98, 0] }, Spine: { parent: 'Hips', at: [0, 0.1, 0] }, Chest: { parent: 'Spine', at: [0, 0.2, 0] }, Neck: { parent: 'Chest', at: [0, 0.24, 0] }, Head: { parent: 'Neck', at: [0, 0.08, 0] },
  UpperArm: { parent: 'Chest', at: [0.19, 0.2, 0], roll: 40 }, LowerArm: { parent: 'UpperArm', at: [0, -0.3, 0] }, Hand: { parent: 'LowerArm', at: [0, -0.27, 0] },
  UpperLeg: { parent: 'Hips', at: [0.1, -0.04, 0], roll: 6 }, LowerLeg: { parent: 'UpperLeg', at: [0, -0.44, 0] }, Foot: { parent: 'LowerLeg', at: [0, -0.43, 0], roll: -6 },
};
/** Ma trận nghịch của từng xương ở tư thế tạc (thứ tự BONES). */
export const BIND_INVERSE: THREE.Matrix4[] = (() => {
  const world = new Map<string, THREE.Matrix4>();
  const of = (b: string): THREE.Matrix4 => {
    const known = world.get(b);
    if (known) return known;
    const m = /^(.*)_([LR])$/.exec(b), base = m ? m[1] : b, x = m?.[2] === 'R' ? -1 : 1, r = REST[base];
    const local = new THREE.Matrix4().makeRotationZ((r.roll ?? 0) * DEG * x).setPosition(r.at[0] * x, r.at[1], r.at[2]);
    const parent = r.parent && (r.parent === 'UpperArm' || r.parent === 'LowerArm' || r.parent === 'UpperLeg' || r.parent === 'LowerLeg' ? `${r.parent}_${m![2]}` : r.parent);
    const w = parent ? of(parent).clone().multiply(local) : local;
    world.set(b, w);
    return w;
  };
  return BONES.map((b) => of(b).clone().invert());
})();

// ───────────── Tải mô hình ─────────────

/** `tp`: cả người; `far`: bản nhẹ khi đứng xa; `fp`: hai tay góc nhìn thứ nhất. */
export type Part = 'tp' | 'far' | 'fp';
const models = new Map<FormId, Record<Part, THREE.BufferGeometry>>();
/** Chưa tải (trang thử, bài test): hình rỗng, đủ thuộc tính để vẽ không lỗi. */
const EMPTY = new THREE.BufferGeometry();
for (const [n, k] of [['position', 3], ['normal', 3], ['skinWeight', 4], ['_tint', 4], ['_surf', 4]] as const) EMPTY.setAttribute(n, new THREE.Float32BufferAttribute(new Array(3 * k).fill(0), k));
EMPTY.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Array(12).fill(0), 4));
EMPTY.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.5);

/** Tải một dạng: khối đa giác, màu và chất liệu nằm trên đỉnh (`_TINT`, `_SURF`), không có ảnh bề mặt nên nhìn gần không nhòe. */
export async function loadCreature(form: FormId, base: string, loader: GLTFLoader, rest: () => Promise<void> = async () => {}) {
  const g = await loader.loadAsync(`${base}creatures/${form}.glb`);
  const geo = (n: Part) => { const m = (g.scene.getObjectByName(n) ?? g.scene.getObjectByName('tp')) as THREE.Mesh, o = smoothCreature(form, n, m.geometry); o.computeBoundingSphere(); o.name = `creature:${form}:${n}`; return o; };
  // Làm mịn mỗi phần 0,1–0,4 giây: nghỉ một nhịp giữa các phần cho sảnh, màn hình tải không đứng
  await rest(); const tp = geo('tp');
  await rest(); const far = geo('far');
  await rest(); const fp = geo('fp');
  models.set(form, { tp, far, fp });
}

/** Hình khối của một dạng ở tư thế tạc (gắn với BIND_INVERSE). */
export const creatureGeometry = (id: FormId, part: Part = 'tp'): THREE.BufferGeometry => models.get(id)?.[part] ?? EMPTY;

// ───────────── Vật liệu ─────────────

export type Finish = 'base' | 'active' | 'veil' | 'weak' | 'fp' | 'fpActive' | 'fpVeil';
/** Độ mạnh phần tự sáng (mắt, lõi, khe sáng) theo trạng thái. */
const GLOW: Record<Finish, number> = { base: 1.5, active: 3, weak: 3.4, veil: 0.6, fp: 0.9, fpActive: 1.8, fpVeil: 0.25 };
/** Ẩn Ảnh tự nhìn tay mình lúc ẩn: chỉ còn bóng mờ, đủ biết tay đang ở đâu (người dùng 2026-12-27). */
const FP_VEIL = 0.16;
/** Ánh lên của da giáp, học theo hai boss Khe Vọng: phần tối vẫn rõ khối, mép nghiêng bắt sáng lạnh từ trên, ấm từ dưới. */
export const CREATURE_LIGHT = {
  /** Nâng sáng theo màu mảng: mặt úp xuống, thêm cho mặt ngửa lên. */
  lift: 0.1, sky: 0.2,
  /** Viền sáng quanh dáng và vệt bóng trên cạnh. */
  rim: 0.5, shine: 0.16, warm: [0.56, 0.2, 0.08], cool: [0.5, 0.68, 0.95],
  /** Màu tay góc nhìn thứ nhất: cảnh tay sáng hơn cảnh chính nên hạ xuống cho mảng màu không cháy. */
  fpTint: 0.6,
} as const;
const vec = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(3)).join(', ')})`;
const mats = new Map<Finish, THREE.MeshStandardMaterial>();
const clock = { value: 0 };
/** Nhịp thở của phần tự sáng và vải, cánh, đuôi đu đưa (gọi mỗi khung). */
export const creatureTick = (time: number) => { clock.value = time % 1000; };
/** Vật liệu theo trạng thái, mọi dạng dùng chung; `active`: kỹ năng đang bật (khe sáng rực hơn); `veil`: Ẩn Ảnh đang ẩn; `fp…`: cảnh tay góc nhìn thứ nhất (không gắn bóng nhiều tầng). */
export function creatureMaterial(f: Finish): THREE.MeshStandardMaterial {
  let m = mats.get(f);
  if (m && f === 'veil') m.opacity = SKILL.shadeOpacity;   // độ mờ theo bản luật của trận
  if (!m) {
    m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
    m.name = 'creature'; m.userData.surface = -1;
    if (f.startsWith('fp')) m.color.setScalar(CREATURE_LIGHT.fpTint);
    if (f === 'weak') { m.emissive.setHex(0xff3418); m.emissiveIntensity = 0.55; }   // yếu tới mức dao kết liễu được: cả người loé đỏ
    if (f === 'veil') { m.transparent = true; m.opacity = SKILL.shadeOpacity; m.depthWrite = false; }
    if (f === 'fpVeil') { m.transparent = true; m.opacity = FP_VEIL; }   // vẫn ghi độ sâu: các mảng tay không chồng lên nhau thành đậm
    const k = { value: GLOW[f] }, L = CREATURE_LIGHT;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.glowK = k; sh.uniforms.beastTime = clock;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 _tint;   // màu (sRGB), tự sáng
attribute vec4 _surf;   // nhám, kim loại, phần không bị che, độ mềm
attribute vec3 _seal;   // huy hiệu: x, y trong đĩa, loại (0: dạng không có)
varying vec3 vSeal;
varying vec4 vTint; varying vec4 vSurf;
varying vec3 vRest;
uniform float beastTime;`)
        // Vải, cánh, đuôi: đu đưa nhẹ, càng xa gốc càng nhiều
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = position;
vTint = _tint; vSurf = _surf; vSeal = _seal;
float fx = _surf.w * _surf.w;
transformed += fx * vec3(0.03 * sin(beastTime * 2.3 + position.y * 5.0), 0.012 * sin(beastTime * 3.1 + position.x * 7.0), 0.055 * sin(beastTime * 1.7 + position.y * 3.0));`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vTint; varying vec4 vSurf;
varying vec3 vRest; varying vec3 vSeal;
uniform float glowK; uniform float beastTime;
${BEAST_SKIN.head}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float beastPulse = glowK * (0.86 + 0.14 * sin(beastTime * 2.6));
totalEmissiveRadiance += beastTint * beastGlow * beastPulse;
float beastOpen = vSurf.z;`)
        .replace('#include <opaque_fragment>', `
{ vec3 toEye = normalize(vViewPosition);
  float graze = 1.0 - abs(dot(normal, toEye)), up = smoothstep(-0.55, 0.86, normal.y);
  float shine = pow(max(dot(normalize(toEye + vec3(-0.5, 0.8, 0.25)), normal), 0.0), 32.0);
  outgoingLight += diffuseColor.rgb * (${L.lift.toFixed(3)} + up * ${L.sky.toFixed(3)});
  outgoingLight += mix(${vec(L.warm)}, ${vec(L.cool)}, up) * (${L.rim.toFixed(3)} * graze * graze * graze + ${L.shine.toFixed(3)} * shine) * beastOpen;
  ${BEAST_SKIN.light} }
#include <opaque_fragment>`)
        .replace('#include <color_fragment>', `#include <color_fragment>
// Ở mép tam giác giá trị nội suy có khi âm một chút: pow của số âm ra điểm đen
vec3 beastTint = pow(max(vTint.rgb, 0.0), vec3(2.2)); float beastGlow = max(vTint.a, 0.0);
${BEAST_SKIN.color}
diffuseColor.rgb *= beastTint * (0.3 + 0.7 * vSurf.z);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${BEAST_SKIN.relief}`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness * vSurf.x;
${BEAST_SKIN.rough}`)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * clamp(vSurf.y, 0.0, 1.0) * (1.0 - sealInk);');
    };
    m.customProgramCacheKey = () => 'creature';
    mats.set(f, m);
  }
  return m;
}

/** Lưới da của một dạng gắn vào xương cho sẵn. */
export function creatureMesh(id: FormId, bone: (b: Bone) => THREE.Object3D): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(creatureGeometry(id), creatureMaterial('base'));
  mesh.name = 'creature';
  mesh.bind(new THREE.Skeleton(BONES.map(bone) as unknown as THREE.Bone[], BIND_INVERSE), new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Khớp hông cao hơn mặt đất bao nhiêu thì phần chân dài thêm đẩy người lên bấy nhiêu lần `legs − 1` (m, trừ bàn chân). */
const HIP_DROP = 0.04, SOLE = 0.07;
/**
 * Chân Chiến Giáp dài thêm theo HERO_LOOK.legs, bàn chân giữ cỡ; quái giữ chân thường. Trả độ cao cần nâng cả thân để bàn chân
 * vẫn chạm đất (theo độ cao hông hiện tại nên đứng, ngồi, nhảy đều khớp).
 */
export function stretchLegs(form: FormId | null, bone: (b: Bone) => THREE.Object3D | null | undefined): number {
  const k = form && isHeroForm(form) ? HERO_LOOK[form].legs : 1;
  for (const s of ['L', 'R'] as const) { const u = bone(`UpperLeg_${s}`), f = bone(`Foot_${s}`); if (u) u.scale.y = k; if (f) f.scale.y = 1 / k; }
  return (k - 1) * Math.max(0, (bone('Hips')?.position.y ?? 0) - HIP_DROP - SOLE);
}

// ───────────── Dáng thân trên ─────────────

/** Đòn đang vung: k 0→1 trong cả động tác, hit = lúc trúng (phần của k); arm: tay vung (đòn nhẹ đổi bên). */
export interface SwingPose { k: number; hit: number; heavy: boolean; arm: Side; /** Nhát của kỹ năng E (Chiến Giáp). */ skill?: boolean; /** Nhát thứ mấy của đòn nhiều nhát (từ 0); bỏ trống thì theo `arm`. */ step?: number }
export interface PoseIn { form: FormId; time: number; /** Pha bước chân (rad), độ chạy 0–1. */ step: number; run: number; air: boolean; pitch: number; swing: SwingPose | null; /** Kỹ năng vừa bật: 1 → 0. */ cast: number; guard: boolean; /** Lưỡi Kiếm đang lướt: 0 → 1 → 0. */ dash?: number; seed: number; /** Đang cầm bom kỹ năng (Dược Thi, Cuồng Thi). */ bomb?: { aim: boolean; draw: number; thrown: number; low?: boolean } | null }
export type Pose = Partial<Record<Bone, P3>>;

/** Tay phải của người cầm bom kỹ năng, nhìn từ ngoài: đỡ bom trước ngực → ngắm: giơ cao ra sau → ném: vươn tới trước. */
const TOSS: Record<'hold' | 'aim' | 'toss' | 'lowAim' | 'lowToss', { u: P3; l: P3; h: P3; twist: number }> = {
  hold: { u: [-0.7, 0, -0.3], l: [-1.2, 0, 0], h: [0.25, -2.5, 0], twist: 0.12 },
  aim: { u: [-2.05, 0, -0.5], l: [-1.2, 0, 0], h: [0.35, -0.4, 0], twist: -0.24 },
  toss: { u: [-1.35, 0, -0.1], l: [-0.35, 0, 0], h: [0.45, 0, 0], twist: 0.35 },
  // Ném gần: tay thả ra sau hông rồi hất từ dưới lên
  lowAim: { u: [0.6, 0, -0.3], l: [-0.35, 0, 0], h: [0.3, -2.2, 0], twist: -0.18 },
  lowToss: { u: [-1.25, 0, -0.08], l: [-0.2, 0, 0], h: [-0.2, -2.6, 0], twist: 0.22 },
};
/**
 * Dáng riêng từng chủng: gù lưng, tay đưa ra trước, gập khuỷu, dang vai, biên độ vung khi chạy, gập cổ tay (dương = buông),
 * `skew`: tay phải thấp và duỗi hơn, tay trái cao hơn (âm thì ngược lại), `roll`: nghiêng người.
 */
const STANCE: Record<ZombieId, { hunch: number; reach: number; elbow: number; wide: number; sway: number; wrist: number; skew: number; roll: number }> = {
  boss: { hunch: 0.08, reach: -0.3, elbow: -0.85, wide: 0.62, sway: 0.3, wrist: -0.3, skew: 0, roll: 0 },
  mutant: { hunch: 0.36, reach: -0.6, elbow: -0.85, wide: 0.34, sway: 0.4, wrist: -0.2, skew: 0.42, roll: -0.1 },
  armored: { hunch: 0.16, reach: -0.38, elbow: -1.4, wide: 0.36, sway: 0.2, wrist: 0.1, skew: 0, roll: 0 },
  shade: { hunch: 0.5, reach: -0.45, elbow: -1.2, wide: 0.3, sway: 0.6, wrist: -0.35, skew: -0.12, roll: 0 },
  healer: { hunch: 0.14, reach: -0.95, elbow: -0.35, wide: 0.3, sway: 0.22, wrist: 0.45, skew: 0.12, roll: 0.05 },
  mist: { hunch: 0.04, reach: -0.5, elbow: -1.05, wide: 0.5, sway: 0.12, wrist: -0.55, skew: 0, roll: 0 },
  ape: { hunch: 0.62, reach: -0.6, elbow: -0.3, wide: 0.34, sway: 0.75, wrist: 0.15, skew: 0, roll: 0 },
  frenzy: { hunch: 0.4, reach: -0.95, elbow: -0.85, wide: 0.38, sway: 0.7, wrist: -0.35, skew: -0.3, roll: 0.06 },
};
/** Lúc cào, lưng ngả về mức này (rad) để đường vuốt khớp tầm đánh dù chủng đó đứng gù hay thẳng. */
const RAKE_HUNCH = 0.22;
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const out3 = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
/** Trúng khi lưỡi / vuốt còn đang lao xuống. Hết đà mới ghìm và thu tay. */
export const BEAT = { from: 0.52, to: 1.22, over: 0.05 } as const;
export const sweepAt = (sw: SwingPose) => (sw.k / sw.hit - BEAT.from) / (BEAT.to - BEAT.from);
/** `power`: độ dồn lực (`POWER`, `CUT_POWER`, `RAKE_POWER`), càng lớn thì ghìm lâu ở đỉnh rồi lao càng gắt. */
export function beat(sw: SwingPose, base: number, up: number, down: number, power = 1) {
  const { k, hit } = sw, a = hit * BEAT.from, z = hit * BEAT.to;
  if (k < a) return base + (up - base) * out3(k / a);
  // Chia phần thời gian còn lại theo từng nhát, kể cả liên hoàn nhanh và đòn kép của Trùm.
  const rest = (k - z) / (1 - z);
  const travel = k < z ? smooth(Math.max(0, sweepAt(sw)) ** power) * (1 + BEAT.over) : 1 + BEAT.over * (1 - smooth(rest / 0.2));
  const low = up + (down - up) * travel;
  return low + (base - low) * smooth((rest - 0.24) / 0.72);
}
/** Ném bom vẫn duỗi tay ngay khi bom rời tay, không bổ xuống như đòn cào. */
export function throwBeat(sw: SwingPose, base: number, up: number, down: number) {
  const { k, hit } = sw, a = hit * 0.58, z = hit * 1.05;
  if (k < a) return base + (up - base) * out3(k / a);
  const x = k < z ? ((k - a) / (z - a)) ** 1.8 * 1.12 : 1 + 0.12 * (1 - smooth((k - z) / 0.09)), d = up + (down - up) * x;
  return d + (base - d) * smooth((k - hit - 0.2) / Math.max(0.08, 0.7 - hit));
}
/** Chồm theo cú giáng rồi trở về, không làm lệch hướng ngắm. */
export const strikeForce = (sw: SwingPose, power = 1) => beat(sw, 0, 0, 1, power);
/** Phần đã vung (0 → 1, quá đà một chút rồi ghìm lại) và phần tay còn thuộc về cú vung (0 = thế đang đứng). */
function travel(sw: SwingPose, power: number) {
  const a = sw.hit * BEAT.from, z = sw.hit * BEAT.to, back = (sw.k - z) / (1 - z), go = smooth(Math.min(1, Math.max(0, sweepAt(sw))) ** power);
  return { go, t: sw.k < z ? go * (1 + BEAT.over) : 1 + BEAT.over * (1 - smooth(back / 0.2)), hold: sw.k < a ? out3(sw.k / a) : 1 - smooth((back - 0.24) / 0.72) };
}
/** Đòn nào của Hộ Vệ: chém thường đổi bên theo `arm`, dù kiếm luôn nằm trong hai tay. */
export const swordKind = (sw: SwingPose): SwordKind => (sw.skill ? 'e' : sw.heavy ? 'heavy' : sw.arm === 'L' ? 'lightL' : 'light');
/** Thân Hộ Vệ vặn theo cú chém: [chúi, xoay, nghiêng] (rad). */
export function swordBody(view: 'tp' | 'fp', sw: SwingPose): P3 {
  const kind = swordKind(sw), { up, down } = SWORD[view].moves[kind].body;
  return [0, 1, 2].map((i) => beat(sw, 0, up[i], down[i], POWER[kind])) as P3;
}
/** Độ dang mỗi chân thêm vào hoạt ảnh (rad): quái và Chiến Giáp đứng choãi, không chụm chân như người cầm súng. */
export const LEG_SPREAD: Record<FormId, number> = { boss: 0.17, mutant: 0.13, armored: 0.12, shade: 0.06, healer: 0.12, mist: 0.04, ape: 0.17, frenzy: 0.13, guardian: 0.09, blade: 0.07, thunder: 0.13 };
/** Nhát đang vung của Lưỡi Kiếm / Lôi Kích. */
export function dualStroke(form: DualId, sw: SwingPose): DualStroke { const list = COMBO[form][sw.skill ? 'e' : sw.heavy ? 'heavy' : 'light']; return list[(sw.step ?? (sw.arm === 'L' ? 1 : 0)) % list.length]; }
/** Thân vặn theo nhát chém của Lưỡi Kiếm / Lôi Kích: [chúi, xoay, nghiêng] (rad); nhát tay trái thì ngược chiều. */
export function dualBody(form: DualId, view: 'tp' | 'fp', sw: SwingPose): P3 {
  const st = dualStroke(form, sw), { up, down } = CUTS[form][view][st.cut]!.body, m = st.arms[0] === 'L' ? -1 : 1, f = (i: number) => beat(sw, 0, up[i], down[i], CUT_POWER[form][st.cut]);
  return [f(0), m * f(1), m * f(2)];
}
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _ea = new THREE.Euler();
const turn = (a: P3, b: P3, w: number): P3 => { _ea.setFromQuaternion(_qa.setFromEuler(_ea.set(...a, 'XYZ')).slerp(_qb.setFromEuler(_ea.set(...b, 'XYZ')), w), 'XYZ'); return [_ea.x, _ea.y, _ea.z]; };
/** Tay `side` trong nhát đang vung: từ thế đang cầm `rest` giơ lên, lưỡi quét theo `CUTS`, rồi về `rest`. */
export function cutArm(form: DualId, view: 'tp' | 'fp', sw: SwingPose, side: Side, rest?: ArmPose): ArmPose {
  const { cut } = dualStroke(form, sw), mv = CUTS[form][view][cut]!, { go, t, hold: w } = travel(sw, CUT_POWER[form][cut]), p = mapSword(mv.up, (v, get) => v + (get(mv.down) - v) * t);
  p.at[2] += mv.reach * Math.sin(Math.PI * go);
  const g = gripOne(p, view, DUAL_SHOULDER[form][view]), f = side === 'L' ? -1 : 1, flip = (r: P3): P3 => [r[0], r[1] * f, r[2] * f], arm: ArmPose = { u: flip(g.u), l: flip(g.l), h: flip(g.h) };
  return rest ? { u: turn(rest.u, arm.u, w), l: turn(rest.l, arm.l, w), h: turn(rest.h, arm.h, w) } : arm;
}
/** Nhát cào đang vung của một con quái. */
export const rakeOf = (form: ZombieId, sw: SwingPose): RakeStroke => rakeStroke(form, sw.heavy, sw.arm === 'L', sw.step);
const rakePower = (form: ZombieId, sw: SwingPose) => RAKE_POWER[form][sw.heavy ? 1 : 0];
/** Thân quái vặn theo nhát cào: [chúi, xoay, nghiêng] (rad); nhát tay trái thì ngược chiều. */
export function rakeBody(form: ZombieId, view: 'tp' | 'fp', sw: SwingPose): P3 {
  const { cut, arms } = rakeOf(form, sw), { up, down } = RAKES[view][cut].body, m = arms[0] === 'L' ? -1 : 1, f = (i: number) => beat(sw, 0, up[i], down[i], rakePower(form, sw));
  return [f(0), m * f(1), m * f(2)];
}
/** Tay `side` trong nhát cào đang vung: từ thế đang đứng `rest` giơ lên, vuốt quét theo `RAKES`, rồi về `rest`. */
export function rakeArm(form: ZombieId, view: 'tp' | 'fp', sw: SwingPose, side: Side, rest?: RakePose): RakePose {
  const { cut } = rakeOf(form, sw), mv = RAKES[view][cut], { go, t, hold: w } = travel(sw, rakePower(form, sw)), f = side === 'L' ? -1 : 1, mid = (a: P3, b: P3): P3 => [a[0] + (b[0] - a[0]) * t, f * (a[1] + (b[1] - a[1]) * t), f * (a[2] + (b[2] - a[2]) * t)];
  const arm: RakePose = { u: mid(mv.up.u, mv.down.u), l: mid(mv.up.l, mv.down.l), h: mid(mv.up.h, mv.down.h) };
  arm.l[0] = Math.min(-0.06, arm.l[0] + mv.reach * Math.sin(Math.PI * go));
  return rest ? { u: turn(rest.u, arm.u, w), l: turn(rest.l, arm.l, w), h: turn(rest.h, arm.h, w) } : arm;
}
/** Nhìn từ ngoài: vai tay đang cào rướn tới bao xa (m, hệ mô hình), để vuốt vươn thêm đúng phần tầm được nới (`clawLonger`) và vệt không rời khỏi tay. Thế nghỉ: 0. */
export const clawPush = (form: ZombieId, sw: SwingPose, side: Side): number => (rakeOf(form, sw).arms.includes(side) ? (clawLonger(form) / ZOMBIES[form].look.scale[2]) * travel(sw, 1).hold : 0);
/** Máy quay nảy theo nhát cào: [chúi, xoay, nghiêng] (rad). */
export function beastKick(form: ZombieId, sw: SwingPose): P3 {
  const { cut, arms } = rakeOf(form, sw), m = arms[0] === 'L' ? -1 : 1, f = beat(sw, 0, -0.35, 1, rakePower(form, sw)) * RAKE_WEIGHT[form][sw.heavy ? 1 : 0], [x, y, z] = RAKE_KICK[cut];
  return [x * f, y * f * m, z * f * m];
}
/** Tay Lưỡi Kiếm lúc lướt: từ thế đang cầm `rest` dang ra sau như cánh theo phần `w`. */
export function dashArm(view: 'tp' | 'fp', side: Side, w: number, rest: ArmPose): ArmPose {
  const g = gripOne(DASH_POSE[view], view, DUAL_SHOULDER.blade[view]), f = side === 'L' ? -1 : 1, flip = (r: P3): P3 => [r[0], r[1] * f, r[2] * f];
  return { u: turn(rest.u, flip(g.u), w), l: turn(rest.l, flip(g.l), w), h: turn(rest.h, flip(g.h), w) };
}
/** Máy quay nảy theo nhát của Lưỡi Kiếm / Lôi Kích, ghi theo tay phải. */
const CUT_KICK: Record<DualId, Partial<Record<DualCut, P3>>> = {
  blade: { slash: [-0.008, 0.012, 0.022], wide: [-0.003, 0.024, 0.018], rise: [0.016, -0.012, -0.022], scissor: [-0.02, 0, 0], cross: [-0.036, 0, 0] },
  thunder: { slash: [-0.02, 0.016, 0.034], chop: [-0.07, 0, 0], scissor: [-0.045, 0, 0] },
};
/** Máy quay nảy theo cú chém của một Chiến Giáp: [chúi, xoay, nghiêng] (rad). */
export function heroKick(form: HeroId, sw: SwingPose): P3 {
  if (!isDual(form)) return swordKick(sw);
  const { cut, arms } = dualStroke(form, sw), m = arms[0] === 'L' ? -1 : 1, f = beat(sw, 0, -0.35, 1, CUT_POWER[form][cut]), [x, y, z] = CUT_KICK[form][cut]!;
  return [x * f, y * f * m, z * f * m];
}
/** Máy quay nảy theo cú chém của Hộ Vệ: [chúi, xoay, nghiêng] (rad) lúc hết đà; lấy đà thì ngả ngược lại. Chỉ là hình, không đổi hướng ngắm. */
const KICK: Record<SwordKind, P3> = { light: [-0.012, 0.02, 0.035], lightL: [-0.012, -0.02, -0.035], heavy: [-0.06, 0, 0], e: [-0.008, 0.05, 0.05] };
export function swordKick(sw: SwingPose): P3 {
  const kind = swordKind(sw), f = beat(sw, 0, -0.35, 1, POWER[kind]);
  return KICK[kind].map((v) => v * f) as P3;
}
/** Thế đại kiếm lúc này: nền (vừa biến hình thì giơ cao) → vung lên → chém xuống. Bật khiên Q vẫn cầm kiếm như thường, khiên vẽ ở heroShield.ts. */
export function swordPose(view: 'tp' | 'fp', sw: SwingPose | null, lift: number, bob = 0): SwordPose {
  const S = SWORD[view], base = mapSword(S.base, (v, get) => v + (get(S.cast) - v) * lift);
  base.at[1] += bob;
  if (!sw) return base;
  const kind = swordKind(sw), m = S.moves[kind], t = sweepAt(sw), p = mapSword(base, (v, get) => beat(sw, v, get(m.up), get(m.down), POWER[kind]));
  if (t > 0 && t < 1) p.at[2] += m.reach * Math.sin(Math.PI * smooth(t ** POWER[kind]));
  return p;
}
/** Bàn tay ở một thời điểm của cú vung, nhìn từ ngoài: hệ ngực (z+ phía trước), chưa tính ngẩng cúi. */
function handAt(form: FormId, sw: SwingPose, arm: Side): THREE.Matrix4 {
  const p = creaturePose({ form, time: 0, step: 0, run: 0, air: false, pitch: 0, swing: sw, cast: 0, guard: false, seed: 0 }), [x, y, z] = SHOULDER.tp, rot = (r: P3) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r));
  return new THREE.Matrix4().makeTranslation(0, -0.2, 0).multiply(rot(p.Spine!)).multiply(new THREE.Matrix4().makeTranslation(0, 0.2, 0)).multiply(rot(p.Chest!))
    .multiply(handMatrix({ u: p[`UpperArm_${arm}`]!, l: p[`LowerArm_${arm}`]!, h: p[`Hand_${arm}`]! }, [arm === 'L' ? x : -x, y, z + (isHeroForm(form) ? 0 : clawPush(form, sw, arm))]));
}
/** Hai đầu đoạn lưỡi của Chiến Giáp trong hệ ngực. */
export function bladeAt(form: HeroId, sw: SwingPose, arm: Side): [THREE.Vector3, THREE.Vector3] {
  const M = handAt(form, sw, arm), B = BLADE[form];
  return [new THREE.Vector3(...B.root).applyMatrix4(M), new THREE.Vector3(...B.tip).applyMatrix4(M)];
}
/** Cổ tay và giữa hàng đầu vuốt của quái trong hệ ngực. */
export function clawAt(form: ZombieId, sw: SwingPose, arm: Side): [THREE.Vector3, THREE.Vector3] {
  const M = handAt(form, sw, arm);
  return [new THREE.Vector3().setFromMatrixPosition(M), new THREE.Vector3(...CLAW_TIP[form][arm]).applyMatrix4(M)];
}
/** Góc xoay (rad) các xương thân trên. θx âm = đưa tay ra trước; tay trái dạng ra là +z, tay phải −z. */
export function creaturePose(p: PoseIn): Pose {
  const o: Pose = {}, w = Math.sin(p.step), br = Math.sin(p.time * 1.9 + p.seed * 1.7), sw = p.swing;
  if (isHeroForm(p.form)) {
    const G = p.form === 'guardian', T = p.form === 'thunder', lean = (T ? 0.2 : 0.06) + p.run * 0.16;
    let twist = w * 0.07 * p.run, cx = lean + br * 0.012, roll = 0;
    let R: { u: P3; l: P3; h: P3 }, L: { u: P3; l: P3; h: P3 };
    if (G) { R = L = { u: [0, 0, 0], l: [0, 0, 0], h: [0, 0, 0] }; }   // hai tay ôm đại kiếm, tính ở dưới
    // Lôi Kích: người chúi thấp, vai mở, rìu thủ hai bên
    else if (T) { R = { u: [-0.1 + w * 0.32 * p.run, 0, -0.62], l: [-1.3 + br * 0.03, 0, 0], h: [0.1, 0, 0.1] }; L = { u: [-0.1 - w * 0.32 * p.run, 0, 0.62], l: [-1.3 + br * 0.03, 0, 0], h: [0.1, 0, -0.1] }; if (p.air) { R.u[2] -= 0.35; L.u[2] += 0.35; } }
    else { R = { u: [0.15 + w * 0.35 * p.run, 0, -0.32], l: [-1.05, 0, 0], h: [0.35, 0, 0] }; L = { u: [0.15 - w * 0.35 * p.run, 0, 0.32], l: [-1.05, 0, 0], h: [0.35, 0, 0] }; }
    if (p.dash && p.form === 'blade') { R = dashArm('tp', 'R', p.dash, R); L = dashArm('tp', 'L', p.dash, L); cx += 0.42 * p.dash; }
    if (p.guard && T) { R = { u: [-1.25, 0.75, -0.05], l: [-1.15, 0, 0], h: [0.1, 0, 0.5] }; L = { u: [-1.35, -0.75, 0.05], l: [-1.15, 0, 0], h: [0.1, 0, -0.5] }; }
    // Vừa biến hình: vươn hai tay đưa vũ khí lên cao rồi hạ về thế thủ
    const lift = p.cast > 0 ? Math.sin(Math.min(1, p.cast * 1.15) * Math.PI) : 0;
    if (lift && G) cx -= 0.22 * lift;
    else if (lift) { const q = lift; for (const [A, m] of [[R, -1], [L, 1]] as const) { A.u[0] -= 2 * q; A.u[2] += m * 0.4 * q; A.l[0] += 0.55 * q; } cx -= 0.22 * q; }
    if (sw) {
      const [x, y, z] = isDual(p.form) ? dualBody(p.form, 'tp', sw) : swordBody('tp', sw);
      cx += x; twist += y; roll = z;
      if (isDual(p.form)) for (const s of dualStroke(p.form, sw).arms) { const a = cutArm(p.form, 'tp', sw, s, s === 'R' ? R : L); if (s === 'R') R = a; else L = a; }
    }
    if (G) ({ R, L } = gripSword(swordPose('tp', sw, lift, w * 0.025 * p.run + br * 0.006), 'tp'));
    o.Spine = [cx * 0.5, twist * 0.5, 0]; o.Chest = [cx * 0.5 - p.pitch * 0.5, twist * 0.6, roll]; o.Neck = [0, 0, 0]; o.Head = [-cx * 0.7 - p.pitch * 0.35, -twist * 0.8, 0];
    o.UpperArm_R = R.u; o.LowerArm_R = R.l; o.Hand_R = R.h; o.UpperArm_L = L.u; o.LowerArm_L = L.l; o.Hand_L = L.h;
    return o;
  }
  const S = STANCE[p.form], hunch = S.hunch * (0.75 + 0.4 * p.run) - p.cast * 0.5, tic = Math.sin(p.time * 7.3 + p.seed) * Math.sin(p.time * 1.13 + p.seed * 3) ** 8;
  let cx = hunch + br * 0.03, twist = w * 0.14 * p.run, roll = 0;
  const arm = (s: number): { u: P3; l: P3; h: P3 } => ({ u: [S.reach * (0.6 + 0.4 * p.run) + s * w * S.sway * p.run + br * 0.05 - (p.air ? 0.9 : 0) - p.cast * 0.5 - hunch * 0.5 - s * S.skew * 0.6, 0, s * (S.wide + p.cast * 0.9 + (p.air ? 0.35 : 0) + br * 0.03)], l: [S.elbow - s * S.skew - Math.max(0, -s * w) * 0.35 * p.run, 0, 0], h: [S.wrist + br * 0.08, s * 0.45, 0] });   // lòng bàn tay xoay vào trong
  const L = arm(1), R = arm(-1);
  if (p.bomb) {
    // Cầm bom: lòng bàn tay phải ngửa đỡ quả bom trước ngực, ngắm thì đưa lên cao ra sau, vừa ném thì tay vươn tới trước rồi thu về
    const go = p.bomb.thrown > 0, q = smooth(go ? p.bomb.thrown : p.bomb.draw), to = TOSS[go ? (p.bomb.low ? 'lowToss' : 'toss') : p.bomb.aim ? (p.bomb.low ? 'lowAim' : 'aim') : 'hold'], m = (a: P3, b: P3): P3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
    R.u = m(R.u, to.u); R.l = m(R.l, to.l); R.h = m(R.h, to.h);
    twist += q * to.twist;
  }
  if (sw) {
    if (p.bomb) {   // ném bom: vung từ trên cao ra trước; ném gần thì hất từ dưới lên
      const U = TOSS[p.bomb.low ? 'lowAim' : 'aim'], D = TOSS[p.bomb.low ? 'lowToss' : 'toss'], b = (a: number, up: number, down: number) => throwBeat(sw, a, up, down), v = (a: P3, u: P3, d: P3): P3 => [b(a[0], u[0], d[0]), b(a[1], u[1], d[1]), b(a[2], u[2], d[2])];
      R.u = v(R.u, U.u, D.u); R.l = v(R.l, U.l, D.l); R.h = v(R.h, U.h, D.h); twist += b(0, U.twist, D.twist);
    } else {
      const { arms } = rakeOf(p.form, sw), [x, y, z] = rakeBody(p.form, 'tp', sw), { hold } = travel(sw, 1), pull = strikeForce(sw, rakePower(p.form, sw));
      cx += (RAKE_HUNCH - cx) * 0.7 * hold + x; twist += y; roll = z;
      for (const [A, s, m] of [[R, 'R', -1], [L, 'L', 1]] as const) {
        if (arms.includes(s)) Object.assign(A, rakeArm(p.form, 'tp', sw, s, A));
        else { A.u[0] += 0.8 * pull; A.u[2] += m * 0.36 * pull; A.l[0] -= 0.3 * pull; }   // tay kia giật ra sau lấy lực
      }
    }
  }
  o.Spine = [cx * 0.45, twist * 0.4, 0]; o.Chest = [cx * 0.55 - p.pitch * 0.4, twist * 0.6, w * 0.05 * p.run + S.roll + roll]; o.Neck = [cx * -0.25, 0, 0]; o.Head = [-cx * 0.6 - p.pitch * 0.4 - p.cast * 0.4, -twist * 0.7 + tic * 0.35, tic * 0.3 + br * 0.04 - S.roll * 0.6];
  o.UpperArm_L = L.u; o.LowerArm_L = L.l; o.Hand_L = L.h; o.UpperArm_R = R.u; o.LowerArm_R = R.l; o.Hand_R = R.h;
  return o;
}
