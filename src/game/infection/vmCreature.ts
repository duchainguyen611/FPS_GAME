import * as THREE from 'three';
import type { Character } from '../character';
import { beat, BEAT, BIND_INVERSE, BONES, creatureGeometry, creatureMaterial, creatureTick, cutArm, dashArm, dualBody, dualStroke, isHeroForm, rakeArm, rakeBody, rakeOf, strikeForce, swordBody, swordKind, swordPose, throwBeat, type Bone, type FormId, type SwingPose } from './creature';
import { BOMB_IN_HAND, handBomb, updateHandBomb } from './handBomb';
import type { CreatureLook } from './mode';
import { clawLonger, ZOMBIES, type HeroId, type ZombieId } from './config';
import { BLADE, CUT_POWER, DUAL_SHOULDER, gripSword, handMatrix, isDual, POWER, SHOULDER, type DualCut, type DualId, type SwordKind } from './grip';
import { CLAW_TIP, RAKE_POWER, RAKE_WIDTH, rakeFly, RAKES } from './rake';
import { bladeArms, drawRibbon, FP_FADE, rakeGeometry, ribbonGeometry, slashMesh } from './slashFx';

type P3 = [number, number, number];
/** Góc xoay (rad) của bắp tay, cẳng tay, bàn tay. */
interface Arm { u: P3; l: P3; h: P3 }
/**
 * Thế tay góc nhìn thứ nhất của một dạng; quái xoay lòng bàn tay vào trong (h[1] âm ở tay phải) để vuốt cong về giữa màn hình. Ghi theo tay phải (z âm = dang ra ngoài), tay trái lấy đối xứng trừ khi có `L`.
 * `at`: chỗ vai so với mắt (m, hệ mô hình: x sang bên, y lên, z ra trước). `idle`: nhịp thở (rad/s), độ thở, độ giật ngón.
 */
interface Stance { at: P3; R: Arm; L?: Arm; atL?: P3; idle: P3 }
export const FP: Record<FormId, Stance> = {
  // Quái Trùm: hai vuốt giơ rộng hai bên, chụm vào giữa như sắp vồ
  boss: { at: [0.47, -0.12, 0.05], R: { u: [-0.72, 0, -0.22], l: [-1.26, 0, 0.26], h: [-0.5, -0.8, -0.1] }, idle: [1.5, 0.03, 0.05] },
  // Đột Biến: tay phải khổng lồ chắn thấp trước ngực, tay trái nhỏ co cao
  mutant: { at: [0.46, -0.15, 0.06], R: { u: [-0.66, 0, -0.12], l: [-1.42, 0, 0.16], h: [-0.1, -0.7, 0] }, atL: [0.35, -0.12, 0.06], L: { u: [-0.7, 0, 0.06], l: [-1.3, 0, -0.2], h: [-0.5, 0.7, 0] }, idle: [1.9, 0.025, 0.12] },
  // Thiết Giáp: thủ quyền, cẳng tay khiên dựng đứng
  armored: { at: [0.34, -0.13, 0.12], R: { u: [-0.62, 0, -0.04], l: [-1.45, 0, 0.16], h: [-0.1, -0.75, 0] }, idle: [1.1, 0.014, 0.01] },
  // Ẩn Ảnh: hai tay mảnh đưa dài ra trước, lòng tay úp vào nhau, vuốt chĩa thẳng
  shade: { at: [0.38, -0.11, 0.1], R: { u: [-0.8, 0, -0.12], l: [-1.14, 0, 0.2], h: [-0.5, -1, -0.12] }, idle: [1.3, 0.035, 0.16] },
  // Dược Thi: hai tay nặng nhớt, cổ tay buông thõng
  healer: { at: [0.34, -0.04, 0.06], R: { u: [-0.8, 0, -0.08], l: [-1.2, 0, 0.14], h: [0.2, -0.6, -0.08] }, idle: [1.2, 0.04, 0.05] },
  // Hắc Vụ: bàn tay xương dựng lên, ngón xòe như đang gọi khói
  mist: { at: [0.37, -0.16, 0.12], R: { u: [-0.72, 0, -0.14], l: [-1.3, 0, 0.16], h: [-0.7, -0.6, -0.1] }, idle: [0.9, 0.05, 0.14] },
  // Vượn Dịch: hai nắm tay thấp và rộng, sẵn sàng chống đất
  ape: { at: [0.44, -0.13, 0.05], R: { u: [-0.7, 0, -0.16], l: [-1.36, 0, 0.26], h: [0.05, -0.55, 0] }, idle: [2.1, 0.03, 0.03] },
  // Cuồng Thi: một tay cao một tay thấp, run giật liên tục
  frenzy: { at: [0.4, -0.11, 0.06], R: { u: [-0.82, 0, -0.12], l: [-1.2, 0, 0.22], h: [-0.45, -0.85, 0] }, atL: [0.37, -0.14, 0.06], L: { u: [-0.7, 0, 0.12], l: [-1.2, 0, -0.26], h: [-0.3, 0.7, 0] }, idle: [3.4, 0.03, 0.28] },
  // Chiến Giáp cầm dọc: cạnh lưỡi quay về phía địch, thân lưỡi dựng lên hơi ngả tới, sẵn sàng bổ
  guardian: { at: [0.25, -0.16, 0.08], R: { u: [-0.52, 0.12, 0], l: [-1.02, 0, 0.08], h: [0.42, 0, 0] }, L: { u: [-0.4, 0, 0], l: [-0.7, 0, 0], h: [0, 0, 0] }, idle: [1.4, 0.012, 0] },
  blade: { at: [0.27, -0.12, 0.1], R: { u: [-0.68, 0.14, 0], l: [-1.0, 0, 0.1], h: [0.62, 0, 0] }, idle: [1.8, 0.014, 0] },
  thunder: { at: [0.32, -0.12, 0.1], R: { u: [-0.68, 0.1, -0.06], l: [-1.04, 0, 0.12], h: [0.4, 0, 0] }, idle: [1.5, 0.014, 0] },
};
/** Tay phải khi cầm bom kỹ năng: lòng bàn tay ngửa đỡ quả bom → ngắm: đưa lên cạnh đầu → ném: vươn thẳng tới trước. */
export const BOMB_ARM: Record<'hold' | 'aim' | 'toss' | 'lowAim' | 'lowToss', Arm> = {
  hold: { u: [-0.8, 0, -0.06], l: [-1.2, 0, 0.16], h: [0.22, -2.3, 0] },
  aim: { u: [-1.0, 0, -0.2], l: [-1.42, 0, 0.1], h: [0.3, -1.9, 0] },
  toss: { u: [-1.15, 0.15, 0.05], l: [-0.55, 0, 0.1], h: [0.35, -0.4, 0] },
  // Ném gần: hạ tay xuống góc dưới rồi hất lên
  lowAim: { u: [-0.5, 0, -0.04], l: [-0.95, 0, 0.12], h: [0.2, -2.4, 0] },
  lowToss: { u: [-1.2, 0.1, 0.05], l: [-0.6, 0, 0.1], h: [-0.1, -2.5, 0] },
};
/** Tay quái nhỏ lại và đưa ra xa mắt hơn (m) cho đỡ lấn màn hình. */
const BEAST_ARM = { scale: 0.82, ahead: 0.12 };
/** Vệt vuốt nằm sau đầu vuốt một chút (phần khoảng cách tới mắt) để không cắt qua ngón. */
const RAKE_BACK = 1.05;
/** Tay không cào rút về bao xa: [ra ngoài, lên, tới trước] (m). */
const ASIDE = [0.2, -0.46, -0.28] as const;
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const set3 = (a: P3, b: P3) => { a[0] = b[0]; a[1] = b[1]; a[2] = b[2]; };

/** Đại kiếm chồm tới bao xa khi hết đà (m), theo đòn. */
const LUNGE: Record<SwordKind, number> = { light: 0.07, lightL: 0.07, heavy: 0.14, e: 0.1 };
/** Bề dày vệt kiếm trên màn hình (m, thêm vào phần lưỡi quét) và phần nối dài mũi vệt: chuột phải và E dày; nối vừa đủ tới tầm trúng, không kéo ra xa lưỡi. */
const WAVE: Record<SwordKind, { flare: number; reach: number }> = { light: { flare: 0.1, reach: 0.1 }, lightL: { flare: 0.1, reach: 0.1 }, heavy: { flare: 0.5, reach: 0.1 }, e: { flare: 0.3, reach: 0.14 } };
const _own = new THREE.Matrix4(), _at = new THREE.Vector3(), _flip = new THREE.Matrix4().makeRotationY(Math.PI);
/** Lúc lướt, hai kiếm trước mắt chỉ dang chừng này phần để vẫn thấy lưỡi ở hai mép màn hình. */
const DASH_FP = 0.52;
const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
/** Như trên cho từng nhát của Lưỡi Kiếm và Lôi Kích. */
const CUT_LUNGE: Record<DualCut, number> = { slash: 0.07, wide: 0.06, rise: 0.05, scissor: 0.1, cross: 0.13, chop: 0.14 };
const CUT_WAVE: Record<DualId, Partial<Record<DualCut, { flare: number; reach: number }>>> = {
  blade: { slash: { flare: 0.13, reach: 0.1 }, wide: { flare: 0.15, reach: 0.1 }, rise: { flare: 0.16, reach: 0.1 }, scissor: { flare: 0.2, reach: 0.14 }, cross: { flare: 0.24, reach: 0.16 } },
  thunder: { slash: { flare: 0.18, reach: 0.12 }, chop: { flare: 0.34, reach: 0.14 }, scissor: { flare: 0.28, reach: 0.18 } },
};
/** Khối tay và vũ khí của Chiến Giáp trước mắt (hệ máy ảnh): cả thân vặn theo cú chém nên lưỡi quét được hết màn hình. */
export function heroRoot(form: HeroId, sw: SwingPose | null, out = new THREE.Matrix4()): THREE.Matrix4 {
  const q = FLIP.clone(), at = new THREE.Vector3();
  if (sw) {
    const cut = isDual(form) ? dualStroke(form, sw).cut : null, kind = swordKind(sw), [x, y, z] = isDual(form) ? dualBody(form, 'fp', sw) : swordBody('fp', sw), f = strikeForce(sw, isDual(form) ? CUT_POWER[form][cut!] : POWER[kind]);
    q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')));
    at.set(0, -0.12 * Math.sin(y) ** 2, -f * (cut ? CUT_LUNGE[cut] : LUNGE[kind]));   // vặn nhiều thì hạ vai xuống cho giáp vai khỏi thò vào màn hình
  }
  return out.compose(at, q, new THREE.Vector3(1, 1, 1));
}
/** Hai đầu lưỡi của tay `arm` trong hệ máy ảnh (x phải, y lên, −z trước mặt), tính trong lúc lưỡi đang quét. */
export function heroBlade(form: HeroId, sw: SwingPose, arm: 'L' | 'R' = 'R'): [THREE.Vector3, THREE.Vector3] {
  const [x, y, z] = isDual(form) ? DUAL_SHOULDER[form].fp : SHOULDER.fp, pose = isDual(form) ? cutArm(form, 'fp', sw, arm) : gripSword(swordPose('fp', sw, 0), 'fp').R;
  const M = heroRoot(form, sw).multiply(handMatrix(pose, [isDual(form) && arm === 'L' ? x : -x, y, z]));
  return [new THREE.Vector3(...BLADE[form].root).applyMatrix4(M), new THREE.Vector3(...BLADE[form].tip).applyMatrix4(M)];
}
export const guardianBlade = (sw: SwingPose) => heroBlade('guardian', sw);
/** Vệt lưỡi: mép sáng đúng đường mũi lưỡi, mép trong loe ra ở giữa cú chém để vệt có bề dày dù mặt chém đi thẳng qua mắt. */
export function heroWave(form: HeroId, sw: SwingPose, arm: 'L' | 'R'): (t: number) => [THREE.Vector3, THREE.Vector3] {
  const a = sw.hit * BEAT.from, z = sw.hit * BEAT.to, W = isDual(form) ? CUT_WAVE[form][dualStroke(form, sw).cut]! : WAVE[swordKind(sw)], up = isDual(form) && dualStroke(form, sw).cut === 'rise', side = (isDual(form) ? (arm === 'L') !== up : swordKind(sw) === 'lightL') ? -1 : 1;
  const at = (t: number) => { const [root, tip] = heroBlade(form, { ...sw, k: a + (z - a) * t }, arm), d = tip.clone().sub(root).normalize(); return { root, tip: tip.addScaledVector(d, W.reach) }; };
  return (t) => {
    const { root, tip } = at(t), v = at(Math.min(1, t + 0.02)).tip.sub(at(Math.max(0, t - 0.02)).tip), across = v.cross(tip.clone().normalize()).normalize();
    return [root.addScaledVector(across, side * W.flare * Math.sin(Math.PI * t)), tip];
  };
}

/** Khối hai tay quái trước mắt (hệ máy ảnh): cả thân vặn và chồm theo nhát cào nên vuốt quét được từ mép này sang mép kia màn hình. */
export function beastRoot(form: ZombieId, sw: SwingPose | null, out = new THREE.Matrix4()): THREE.Matrix4 {
  const q = FLIP.clone(), at = new THREE.Vector3();
  if (sw) {
    const [x, y, z] = rakeBody(form, 'fp', sw), { cut, arms } = rakeOf(form, sw), { up, down } = RAKES.fp[cut].shift!, m = arms[0] === 'L' ? -1 : 1, go = (i: number) => beat(sw, 0, up[i], down[i], RAKE_POWER[form][sw.heavy ? 1 : 0]);
    q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')));
    at.set(m * go(0), go(1), go(2)).applyQuaternion(FLIP);
  }
  return out.compose(at, q, new THREE.Vector3(1, 1, 1));
}
const beastSize = (wide: number) => BEAST_ARM.scale * (0.92 + 0.08 * wide);
/** Giữa hàng đầu vuốt của tay `arm` trong hệ máy ảnh lúc đang cào. */
export function beastClaw(form: ZombieId, sw: SwingPose, arm: 'L' | 'R'): THREE.Vector3 {
  const P = FP[form], [x, y, z] = (arm === 'L' && P.atL) || P.at, s = beastSize(ZOMBIES[form].look.scale[0]);
  const M = beastRoot(form, sw).multiply(new THREE.Matrix4().makeTranslation(arm === 'L' ? x : -x, y, z + BEAST_ARM.ahead)).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(handMatrix(rakeArm(form, 'fp', sw, arm), [0, 0, 0]));
  return new THREE.Vector3(...CLAW_TIP[form][arm]).applyMatrix4(M);
}
/** Chùm vệt vuốt trước mắt: đi đúng đường đầu vuốt, xa mắt thêm `clawLonger` mét theo tia nhìn (vẫn quét hết màn hình, vết trên tường không lệch), các nét dàn ngang theo tầm nhìn nên nhìn thẳng luôn thấy đủ bốn nét. */
export function beastWave(form: ZombieId, sw: SwingPose, arm: 'L' | 'R'): (t: number) => { c: THREE.Vector3; across: THREE.Vector3 } {
  const a = sw.hit * BEAT.from, z = sw.hit * BEAT.to, { cut } = rakeOf(form, sw), at = (t: number) => { const c = beastClaw(form, { ...sw, k: a + (z - a) * t }, arm); c.x += (arm === 'R' ? -1 : 1) * rakeFly(cut, 'fp', t); return c; };
  return (t) => { const c = at(t), v = at(Math.min(1, t + 0.03)).sub(at(Math.max(0, t - 0.03))); return { c: c.clone().setLength(c.length() * RAKE_BACK + clawLonger(form)), across: v.cross(c).normalize() }; };
}

/** Tay zombie / Hero ở góc nhìn thứ nhất (thay tay súng): lưới dày riêng, cùng bản tạc với người thứ ba nên vuốt, giáp, kiếm giống hệt. */
export class VmCreature {
  readonly root = new THREE.Group();
  private bones = {} as Record<Bone, THREE.Object3D>;
  private mesh: THREE.SkinnedMesh;
  private form: FormId | null = null;
  private bob = 0;
  private sway = [0, 0];
  private bomb: { kind: string; o: THREE.Object3D } | null = null;
  /** Vệt cào / chém trước mắt (hệ máy ảnh). */
  private slashes = [slashMesh(), slashMesh(), slashMesh(), slashMesh()];
  /** Vệt lưỡi, vệt vuốt trên từng lưới ở `slashes`; nhát sau đã vung thì vệt nhát trước vẫn tan hết mới tắt. */
  private trails = this.slashes.map(() => ({ key: '', form: 'guardian' as FormId, geo: null as THREE.BufferGeometry | null, sweep: 0, fade: 1, live: false }));
  /** Người chơi chọn giảm hiệu ứng: không vẽ vệt. */
  calm = false;

  constructor(parent: THREE.Object3D) {
    for (const b of BONES) this.bones[b] = new THREE.Object3D();
    for (const s of ['L', 'R'] as const) {
      const U = this.bones[`UpperArm_${s}`], L = this.bones[`LowerArm_${s}`], H = this.bones[`Hand_${s}`];
      L.position.y = -0.3; H.position.y = -0.27; U.add(L); L.add(H); this.root.add(U);
      for (const o of [U, L, H]) o.rotation.order = 'XYZ';
    }
    this.mesh = new THREE.SkinnedMesh(creatureGeometry('mutant', 'fp'), creatureMaterial('fp'));
    this.mesh.bind(new THREE.Skeleton(BONES.map((b) => this.bones[b]) as unknown as THREE.Bone[], BIND_INVERSE), new THREE.Matrix4());
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    this.root.rotation.y = Math.PI;   // mô hình nhìn về +Z, camera nhìn về −Z
    this.root.visible = false;
    const fx = new THREE.Group();
    fx.rotation.y = Math.PI;
    fx.add(...this.slashes);
    this.root.add(fx);
    parent.add(this.root);
  }

  /** Quả bom đang cầm: gắn vào lòng bàn tay phải. */
  private holdBomb(k: CreatureLook, time: number) {
    const b = k.bomb && k.bomb.thrown <= 0 ? k.bomb : null;
    if (this.bomb && this.bomb.kind !== b?.kind) { this.bomb.o.removeFromParent(); this.bomb = null; }
    if (!b) return;
    if (!this.bomb) { const o = handBomb(b.kind); o.position.set(...BOMB_IN_HAND.fp.at); o.scale.setScalar(BOMB_IN_HAND.fp.scale); this.bones.Hand_R.add(o); this.bomb = { kind: b.kind, o }; }
    updateHandBomb(this.bomb.o, time, b.aim, 0.45);
  }

  /** Vệt đi đúng đường lưỡi / đầu vuốt, đứng yên trước mắt chứ không quay theo thân đang vặn. */
  private drawTrails(form: FormId, sw: SwingPose | null, dt: number) {
    for (const t of this.trails) t.live = false;
    if (sw && !this.calm) {
      const a = sw.hit * BEAT.from, z = sw.hit * BEAT.to, sweep = (sw.k - a) / (z - a), kind = sw.skill ? 'e' : sw.heavy ? 'heavy' : 'light', step = sw.step ?? (sw.arm === 'L' ? 1 : 0), hero = isHeroForm(form);
      if (sweep > 0) for (const arm of hero ? bladeArms(form, kind, step) : rakeOf(form, sw).arms) {
        const key = `fp:${form}:${kind}:${step}:${arm}:${hero ? 0 : clawLonger(form as ZombieId)}`, t = this.trails.find((x) => x.key === key) ?? this.trails.reduce((x, y) => (x.live ? y : y.live || x.fade >= y.fade ? x : y));
        Object.assign(t, { key, form, geo: hero ? ribbonGeometry(key, heroWave(form, sw, arm)) : rakeGeometry(key, 'fp', RAKE_WIDTH[form][sw.heavy ? 1 : 0], beastWave(form, sw, arm)), sweep: Math.min(1, sweep), fade: Math.max(0, (sw.k - z) / FP_FADE), live: true });
      }
    }
    this.root.updateMatrix();
    this.slashes.forEach((o, i) => {
      const t = this.trails[i];
      if (!t.live) { t.sweep = 1; t.fade = Math.min(1, t.fade + dt / 0.13); }
      if (!t.geo || t.fade >= 1 || this.calm) { o.visible = false; if (!t.live) t.key = ''; return; }
      drawRibbon(o, t.geo, t.form, 'fp', t.sweep, t.fade, i * 3.1);
      o.parent!.updateMatrix();
      new THREE.Matrix4().multiplyMatrices(this.root.matrix, o.parent!.matrix).invert().decompose(o.position, o.quaternion, o.scale);
    });
  }

  update(k: CreatureLook | null, c: Character, dt: number, time: number, mdx: number, mdy: number) {
    this.root.visible = !!k;
    if (!k) return;
    creatureTick(time);
    if (k.form !== this.form) { this.form = k.form; for (const t of this.trails) t.fade = 1; this.mesh.geometry = creatureGeometry(k.form, 'fp'); }
    this.mesh.material = creatureMaterial(k.finish === 'veil' ? 'fpVeil' : k.finish === 'active' ? 'fpActive' : 'fp');
    this.holdBomb(k, time);
    const hero = isHeroForm(k.form), P = FP[k.form], sp = c.onGround ? c.hSpeed() : 0, run = Math.min(1, sp / 6);
    this.bob += dt * (4 + sp * 1.35);
    for (const [i, v] of [mdx, mdy].entries()) this.sway[i] += (Math.max(-0.05, Math.min(0.05, v * 0.0007)) - this.sway[i]) * Math.min(1, dt * 10);
    const [hz, amp, twitch] = P.idle, br = Math.sin(time * hz), w = Math.sin(this.bob), sw = k.swing, big = hero ? 1 : beastSize(k.scale[0]), ahead = hero ? 0 : BEAST_ARM.ahead;
    this.root.position.set(-this.sway[0] + w * 0.008 * run, -0.012 * Math.abs(Math.cos(this.bob)) * run + br * 0.003 + this.sway[1], 0);
    // Thân vặn và chồm tới theo cú giáng (chỉ tay, không động tới hướng ngắm); ném bom thì không
    const blow = k.bomb ? null : sw, hit = blow ? strikeForce(blow, isHeroForm(k.form) ? 1 : RAKE_POWER[k.form][blow.heavy ? 1 : 0]) : 0, rootAt = this.root.position, { x, y, z } = rootAt;
    (isHeroForm(k.form) ? heroRoot(k.form, blow) : beastRoot(k.form, blow)).decompose(rootAt, this.root.quaternion, this.root.scale);
    rootAt.x += x; rootAt.y += y; rootAt.z += z;
    this.drawTrails(k.form, blow, dt);
    if (k.form === 'guardian') {   // hai tay ôm đại kiếm
      const q = gripSword(swordPose('fp', sw, k.cast > 0 ? Math.sin(k.cast * Math.PI) : 0, br * 0.004 + w * 0.012 * run), 'fp'), at = SHOULDER.fp;
      for (const s of ['L', 'R'] as const) {
        const U = this.bones[`UpperArm_${s}`];
        U.position.set(s === 'L' ? at[0] : -at[0], at[1], at[2]); U.scale.setScalar(1);
        U.rotation.set(...q[s].u); this.bones[`LowerArm_${s}`].rotation.set(...q[s].l); this.bones[`Hand_${s}`].rotation.set(...q[s].h);
      }
      return;
    }
    for (const s of ['L', 'R'] as const) {
      // m: dấu đối xứng so với tay phải (P.L đã ghi theo tay trái)
      const m = s === 'L' ? 1 : -1, own = s === 'L' && P.L, f = s === 'R' || own ? 1 : -1, A = own ? P.L! : P.R, at = (own && P.atL) || P.at;
      const u: P3 = [A.u[0], A.u[1] * f, A.u[2] * f], l: P3 = [A.l[0], A.l[1] * f, A.l[2] * f], h: P3 = [A.h[0], A.h[1] * f, A.h[2] * f];
      u[0] += m * w * (hero ? 0.05 : 0.16) * run + br * amp; l[0] += Math.sin(time * hz * 0.7 + m) * amp * 0.6;
      h[0] += Math.sin(time * 2.7 + m) * 0.05 + twitch * Math.sin(time * 9.1 + m * 2) * Math.max(0, Math.sin(time * 1.37 + m)) ** 6;
      if (!hero) { u[0] -= k.cast * 0.5; u[2] += m * k.cast * 0.35; h[0] -= k.cast * 0.4; }
      else {
        if (k.guard && k.form === 'thunder') { u[0] -= 0.3; u[1] += m * -0.42; h[2] += m * -0.65; } else if (k.dash && k.form === 'blade') { const q = dashArm('fp', s, k.dash * DASH_FP, { u: [...u], l: [...l], h: [...h] }); set3(u, q.u); set3(l, q.l); set3(h, q.h); }
        if (k.cast > 0) { const q = Math.sin(k.cast * Math.PI); u[0] -= 0.4 * q; u[2] += m * -0.25 * q; }
      }
      const b = s === 'R' ? k.bomb : null;
      if (b) {
        // `thrown` 1 → 0: quả vừa rời tay, tay thu dần về thế thường
        const q = smooth(b.thrown > 0 ? b.thrown : b.draw), to = BOMB_ARM[b.thrown > 0 ? (b.low ? 'lowToss' : 'toss') : b.aim ? (b.low ? 'lowAim' : 'aim') : 'hold'];
        for (const i of [0, 1, 2]) { u[i] = mix(u[i], to.u[i], q); l[i] = mix(l[i], to.l[i], q); h[i] = mix(h[i], to.h[i], q); }
      }
      const cut = blow && isDual(k.form) ? dualStroke(k.form, blow) : null, rake = blow && !isHeroForm(k.form) ? rakeOf(k.form, blow) : null;
      if (sw && cut?.arms.includes(s)) { const q = cutArm(k.form as DualId, 'fp', sw, s, { u: [...u], l: [...l], h: [...h] }); set3(u, q.u); set3(l, q.l); set3(h, q.h); }
      else if (sw && b) {
        // Ném bom: vung tay phải qua giữa màn hình rồi trở về
        const set = (a: P3, up: P3, down: P3) => { for (const i of [0, 1, 2]) a[i] = throwBeat(sw, a[i], up[i], down[i]); }, from = BOMB_ARM[b.low ? 'lowAim' : 'aim'], to = BOMB_ARM[b.low ? 'lowToss' : 'toss'];
        set(u, from.u, to.u); set(l, from.l, to.l); set(h, from.h, to.h);
      } else if (rake?.arms.includes(s)) { const q = rakeArm(k.form as ZombieId, 'fp', blow!, s, { u: [...u], l: [...l], h: [...h] }); set3(u, q.u); set3(l, q.l); set3(h, q.h); }
      else if (hero && sw) {
        // Ép vũ khí còn lại sang bên cho tay đang chém đi qua.
        u[2] += m * hit * 0.38;
        l[0] += hit * 0.22;
      }
      const U = this.bones[`UpperArm_${s}`];
      U.position.set(m * at[0], at[1], at[2] + ahead);
      U.scale.setScalar(big);
      U.rotation.set(...u); this.bones[`LowerArm_${s}`].rotation.set(...l); this.bones[`Hand_${s}`].rotation.set(...h);
      if (rake && !rake.arms.includes(s)) {
        // Tay kia không quay theo thân: rút về sát hông bên mình, nhường chỗ nên vuốt quét qua không chạm vào nó
        const back = (blow!.k - blow!.hit * BEAT.to) / (1 - blow!.hit * BEAT.to), hold = Math.min(1, blow!.k / (blow!.hit * BEAT.from * 0.8)) * (1 - smooth((back - 0.4) / 0.6));   // tay cào rút xong mới trở lại
        U.position.x += m * ASIDE[0] * smooth(hold); U.position.y += ASIDE[1] * smooth(hold); U.position.z += ASIDE[2] * smooth(hold); U.updateMatrix();
        _own.compose(_at.set(this.root.position.x - x, this.root.position.y - y, this.root.position.z - z), this.root.quaternion, this.root.scale).invert().multiply(_flip).multiply(U.matrix).decompose(U.position, U.quaternion, U.scale);
      }
    }
  }
}
