import * as THREE from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { HeroId, ZombieId } from './config';
import { BLADE, gripSword, handMatrix, mapSword, SHOULDER, SWORD, type SwordPose } from './grip';
import { HERO_LOOK, SKILL } from './config';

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
export async function loadCreature(form: FormId, base: string, loader: GLTFLoader) {
  const g = await loader.loadAsync(`${base}creatures/${form}.glb`);
  const geo = (n: Part) => { const m = (g.scene.getObjectByName(n) ?? g.scene.getObjectByName('tp')) as THREE.Mesh; m.geometry.computeBoundingSphere(); m.geometry.name = `creature:${form}:${n}`; return m.geometry; };
  models.set(form, { tp: geo('tp'), far: geo('far'), fp: geo('fp') });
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
  /** Vân mịn rất nhẹ cho mảng phẳng đỡ trống. */
  grain: 0.07,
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
varying vec4 vTint; varying vec4 vSurf;
varying vec3 vRest;
uniform float beastTime;`)
        // Vải, cánh, đuôi: đu đưa nhẹ, càng xa gốc càng nhiều
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = position;
vTint = _tint; vSurf = _surf;
float fx = _surf.w * _surf.w;
transformed += fx * vec3(0.03 * sin(beastTime * 2.3 + position.y * 5.0), 0.012 * sin(beastTime * 3.1 + position.x * 7.0), 0.055 * sin(beastTime * 1.7 + position.y * 3.0));`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vTint; varying vec4 vSurf;
varying vec3 vRest;
uniform float glowK; uniform float beastTime;
float beastGrain(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float beastPulse = glowK * (0.86 + 0.14 * sin(beastTime * 2.6));
totalEmissiveRadiance += beastTint * vTint.a * beastPulse;
float beastOpen = vSurf.z;`)
        .replace('#include <opaque_fragment>', `
{ vec3 toEye = normalize(vViewPosition);
  float graze = 1.0 - abs(dot(normal, toEye)), up = smoothstep(-0.55, 0.86, normal.y);
  float shine = pow(max(dot(normalize(toEye + vec3(-0.5, 0.8, 0.25)), normal), 0.0), 32.0);
  outgoingLight += diffuseColor.rgb * (${L.lift.toFixed(3)} + up * ${L.sky.toFixed(3)});
  outgoingLight += mix(${vec(L.warm)}, ${vec(L.cool)}, up) * (${L.rim.toFixed(3)} * graze * graze * graze + ${L.shine.toFixed(3)} * shine) * beastOpen;
  outgoingLight *= 1.0 + (beastGrain(floor(vRest * 210.0)) - 0.5) * ${(L.grain * 2).toFixed(3)}; }
#include <opaque_fragment>`)
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 beastTint = pow(vTint.rgb, vec3(2.2));\ndiffuseColor.rgb *= beastTint * (0.3 + 0.7 * vSurf.z);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vSurf.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vSurf.y;');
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
export interface SwingPose { k: number; hit: number; heavy: boolean; arm: Side; /** Nhát của kỹ năng E (Chiến Giáp). */ skill?: boolean }
export interface PoseIn { form: FormId; time: number; /** Pha bước chân (rad), độ chạy 0–1. */ step: number; run: number; air: boolean; pitch: number; swing: SwingPose | null; /** Kỹ năng vừa bật: 1 → 0. */ cast: number; guard: boolean; seed: number; /** Đang cầm bom kỹ năng (Dược Thi, Cuồng Thi). */ bomb?: { aim: boolean; draw: number; thrown: number; low?: boolean } | null }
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
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const out3 = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
/** Trúng khi lưỡi / vuốt còn đang lao xuống. Hết đà mới ghìm và thu tay. */
export const BEAT = { from: 0.52, to: 1.22, over: 0.05 } as const;
export const sweepAt = (sw: SwingPose) => (sw.k / sw.hit - BEAT.from) / (BEAT.to - BEAT.from);
/** Vuốt ngắn hơn lưỡi kiếm, giữ cao thêm một nhịp để móng qua tâm lúc trúng. */
export const clawTravel = (t: number) => smooth(Math.max(0, t) ** 1.7);
export function beat(sw: SwingPose, base: number, up: number, down: number, claw = false) {
  const { k, hit } = sw, a = hit * BEAT.from, z = hit * BEAT.to;
  if (k < a) return base + (up - base) * out3(k / a);
  // Chia phần thời gian còn lại theo từng nhát, kể cả liên hoàn nhanh và đòn kép của Trùm.
  const rest = (k - z) / (1 - z);
  const travel = k < z ? (claw ? clawTravel : smooth)(sweepAt(sw)) * (1 + BEAT.over) : 1 + BEAT.over * (1 - smooth(rest / 0.2));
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
export const strikeForce = (sw: SwingPose, claw = false) => beat(sw, 0, 0, 1, claw);
/** Độ dang mỗi chân thêm vào hoạt ảnh (rad): quái và Chiến Giáp đứng choãi, không chụm chân như người cầm súng. */
export const LEG_SPREAD: Record<FormId, number> = { boss: 0.17, mutant: 0.13, armored: 0.12, shade: 0.06, healer: 0.12, mist: 0.04, ape: 0.17, frenzy: 0.13, guardian: 0.09, blade: 0.07, thunder: 0.13 };
/** Thế đại kiếm lúc này: nền (thủ thế / vừa biến hình thì giơ cao) → vung lên → bổ xuống. */
export function swordPose(view: 'tp' | 'fp', sw: SwingPose | null, guard: boolean, lift: number, bob = 0): SwordPose {
  const S = SWORD[view], from = guard ? S.guard : S.base, base = mapSword(from, (v, get) => v + (get(S.cast) - v) * lift);
  base.at[1] += bob;
  if (!sw) return base;
  const m = S.moves[sw.skill ? 'e' : sw.heavy ? 'heavy' : 'light'];
  return mapSword(base, (v, get) => beat(sw, v, get(m.up), get(m.down)));
}
/** Hai đầu đoạn lưỡi ở một thời điểm của nhát chém, nhìn từ ngoài: hệ ngực Chiến Giáp (z+ phía trước), chưa tính ngẩng cúi. */
export function bladeAt(form: HeroId, sw: SwingPose, arm: Side): [THREE.Vector3, THREE.Vector3] {
  const p = creaturePose({ form, time: 0, step: 0, run: 0, air: false, pitch: 0, swing: sw, cast: 0, guard: false, seed: 0 }), [x, y, z] = SHOULDER.tp, rot = (r: P3) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r));
  const M = new THREE.Matrix4().makeTranslation(0, -0.2, 0).multiply(rot(p.Spine!)).multiply(new THREE.Matrix4().makeTranslation(0, 0.2, 0)).multiply(rot(p.Chest!))
    .multiply(handMatrix({ u: p[`UpperArm_${arm}`]!, l: p[`LowerArm_${arm}`]!, h: p[`Hand_${arm}`]! }, [arm === 'L' ? x : -x, y, z])), B = BLADE[form];
  return [new THREE.Vector3(...B.root).applyMatrix4(M), new THREE.Vector3(...B.tip).applyMatrix4(M)];
}
/** Góc xoay (rad) các xương thân trên. θx âm = đưa tay ra trước; tay trái dạng ra là +z, tay phải −z. */
export function creaturePose(p: PoseIn): Pose {
  const o: Pose = {}, w = Math.sin(p.step), br = Math.sin(p.time * 1.9 + p.seed * 1.7), sw = p.swing;
  if (isHeroForm(p.form)) {
    const G = p.form === 'guardian', T = p.form === 'thunder', lean = (T ? 0.2 : 0.06) + p.run * 0.16;
    let twist = w * 0.07 * p.run, cx = lean + br * 0.012;
    let R: { u: P3; l: P3; h: P3 }, L: { u: P3; l: P3; h: P3 };
    if (G) { R = L = { u: [0, 0, 0], l: [0, 0, 0], h: [0, 0, 0] }; }   // hai tay ôm đại kiếm, tính ở dưới
    // Lôi Kích: người chúi thấp, vai mở, rìu thủ hai bên
    else if (T) { R = { u: [-0.1 + w * 0.32 * p.run, 0, -0.62], l: [-1.3 + br * 0.03, 0, 0], h: [0.1, 0, 0.1] }; L = { u: [-0.1 - w * 0.32 * p.run, 0, 0.62], l: [-1.3 + br * 0.03, 0, 0], h: [0.1, 0, -0.1] }; if (p.air) { R.u[2] -= 0.35; L.u[2] += 0.35; } }
    else { R = { u: [0.15 + w * 0.35 * p.run, 0, -0.32], l: [-1.05, 0, 0], h: [0.35, 0, 0] }; L = { u: [0.15 - w * 0.35 * p.run, 0, 0.32], l: [-1.05, 0, 0], h: [0.35, 0, 0] }; }
    if (p.guard && T) { R = { u: [-1.25, 0.75, -0.05], l: [-1.15, 0, 0], h: [0.1, 0, 0.5] }; L = { u: [-1.35, -0.75, 0.05], l: [-1.15, 0, 0], h: [0.1, 0, -0.5] }; }
    // Vừa biến hình: vươn hai tay đưa vũ khí lên cao rồi hạ về thế thủ
    const lift = p.cast > 0 ? Math.sin(Math.min(1, p.cast * 1.15) * Math.PI) : 0;
    if (lift && G) cx -= 0.22 * lift;
    else if (lift) { const q = lift; for (const [A, m] of [[R, -1], [L, 1]] as const) { A.u[0] -= 2 * q; A.u[2] += m * 0.4 * q; A.l[0] += 0.55 * q; } cx -= 0.22 * q; }
    if (sw) {
      const b = (a: number, u: number, d: number) => beat(sw, a, u, d);
      const arm = (A: typeof R, s: number) => {
        // Song rìu bổ hai bên thân. Nhát đơn kéo chéo qua người theo vai.
        A.u = [b(A.u[0], sw.heavy ? -2.72 : -2.32, -0.46), b(A.u[1], -s * 0.15, s * (sw.heavy ? 0.06 : 0.38)), b(A.u[2], -s * 0.52, s * (sw.heavy ? -0.16 : 0.42))];
        A.l = [b(A.l[0], -1.03, -0.22), 0, 0];
        A.h = [b(A.h[0], -0.34, 0.96), 0, b(A.h[2], 0, 0)];
      };
      if (G) twist += b(0, sw.heavy ? -0.25 : -0.5, sw.heavy ? 0.2 : 0.5);
      else if (sw.heavy) { arm(R, 1); arm(L, -1); }
      else if (sw.arm === 'R') { arm(R, 1); twist += b(0, -0.45, 0.5); } else { arm(L, -1); twist += b(0, 0.45, -0.5); }
      cx += b(0, -0.22, sw.heavy ? 0.52 : 0.43);
    }
    if (G) ({ R, L } = gripSword(swordPose('tp', sw, p.guard, lift, w * 0.025 * p.run + br * 0.006), 'tp'));
    o.Spine = [cx * 0.5, twist * 0.5, 0]; o.Chest = [cx * 0.5 - p.pitch * 0.5, twist * 0.6, 0]; o.Neck = [0, 0, 0]; o.Head = [-cx * 0.7 - p.pitch * 0.35, -twist * 0.8, 0];
    o.UpperArm_R = R.u; o.LowerArm_R = R.l; o.Hand_R = R.h; o.UpperArm_L = L.u; o.LowerArm_L = L.l; o.Hand_L = L.h;
    return o;
  }
  const S = STANCE[p.form], hunch = S.hunch * (0.75 + 0.4 * p.run) - p.cast * 0.5, tic = Math.sin(p.time * 7.3 + p.seed) * Math.sin(p.time * 1.13 + p.seed * 3) ** 8;
  let cx = hunch + br * 0.03, twist = w * 0.14 * p.run;
  const arm = (s: number): { u: P3; l: P3; h: P3 } => ({ u: [S.reach * (0.6 + 0.4 * p.run) + s * w * S.sway * p.run + br * 0.05 - (p.air ? 0.9 : 0) - p.cast * 0.5 - hunch * 0.5 - s * S.skew * 0.6, 0, s * (S.wide + p.cast * 0.9 + (p.air ? 0.35 : 0) + br * 0.03)], l: [S.elbow - s * S.skew - Math.max(0, -s * w) * 0.35 * p.run, 0, 0], h: [S.wrist + br * 0.08, s * 0.45, 0] });   // lòng bàn tay xoay vào trong
  const L = arm(1), R = arm(-1);
  if (p.bomb) {
    // Cầm bom: lòng bàn tay phải ngửa đỡ quả bom trước ngực, ngắm thì đưa lên cao ra sau, vừa ném thì tay vươn tới trước rồi thu về
    const go = p.bomb.thrown > 0, q = smooth(go ? p.bomb.thrown : p.bomb.draw), to = TOSS[go ? (p.bomb.low ? 'lowToss' : 'toss') : p.bomb.aim ? (p.bomb.low ? 'lowAim' : 'aim') : 'hold'], m = (a: P3, b: P3): P3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
    R.u = m(R.u, to.u); R.l = m(R.l, to.l); R.h = m(R.h, to.h);
    twist += q * to.twist;
  }
  if (sw) {
    const b = (a: number, u: number, d: number) => p.bomb ? throwBeat(sw, a, u, d) : beat(sw, a, u, d, true);
    const slash = (A: typeof R, s: number) => {
      A.u = [b(A.u[0], sw.heavy ? -2.74 : -2.35, -0.54), b(0, s * 0.14, -s * (sw.heavy ? 0.08 : 0.53)), b(A.u[2], s * 0.74, s * (sw.heavy ? 0.15 : -0.43))];
      A.l = [b(A.l[0], -1.1, -0.2), 0, 0];
      A.h = [b(A.h[0], -0.62, 0.48), s * 0.45, 0];
    };
    if (p.bomb) {   // ném bom: vung từ trên cao ra trước; ném gần thì hất từ dưới lên
      const U = TOSS[p.bomb.low ? 'lowAim' : 'aim'], D = TOSS[p.bomb.low ? 'lowToss' : 'toss'], v = (a: P3, u: P3, d: P3): P3 => [b(a[0], u[0], d[0]), b(a[1], u[1], d[1]), b(a[2], u[2], d[2])];
      R.u = v(R.u, U.u, D.u); R.l = v(R.l, U.l, D.l); R.h = v(R.h, U.h, D.h); twist += b(0, U.twist, D.twist);
    } else if (sw.heavy) { slash(R, -1); slash(L, 1); cx += b(0, -0.4, 0.42); } else if (sw.arm === 'R') { slash(R, -1); twist += b(0, -0.6, 0.62); cx += b(0, -0.1, 0.2); } else { slash(L, 1); twist += b(0, 0.6, -0.62); cx += b(0, -0.1, 0.2); }
  }
  o.Spine = [cx * 0.45, twist * 0.4, 0]; o.Chest = [cx * 0.55 - p.pitch * 0.4, twist * 0.6, w * 0.05 * p.run + S.roll]; o.Neck = [cx * -0.25, 0, 0]; o.Head = [-cx * 0.6 - p.pitch * 0.4 - p.cast * 0.4, -twist * 0.7 + tic * 0.35, tic * 0.3 + br * 0.04 - S.roll * 0.6];
  o.UpperArm_L = L.u; o.LowerArm_L = L.l; o.Hand_L = L.h; o.UpperArm_R = R.u; o.LowerArm_R = R.l; o.Hand_R = R.h;
  return o;
}
