import * as THREE from 'three';
import type { Character } from '../character';
import { beat, BEAT, BIND_INVERSE, BONES, clawTravel, creatureGeometry, creatureMaterial, creatureTick, isHeroForm, strikeForce, sweepAt, swordPose, throwBeat, type Bone, type FormId, type SwingPose } from './creature';
import { BOMB_IN_HAND, handBomb, updateHandBomb } from './handBomb';
import type { CreatureLook } from './mode';
import type { HeroId } from './config';
import { BLADE, gripSword, handMatrix, SHOULDER } from './grip';
import { bladeArms, drawRibbon, drawSlash, ribbonGeometry, slashMesh, strokesOf } from './slashFx';

type P3 = [number, number, number];
/** Góc xoay (rad) của bắp tay, cẳng tay, bàn tay. */
interface Arm { u: P3; l: P3; h: P3 }
/**
 * Thế tay góc nhìn thứ nhất của một dạng; quái xoay lòng bàn tay vào trong (h[1] âm ở tay phải) để vuốt cong về giữa màn hình. Ghi theo tay phải (z âm = dang ra ngoài), tay trái lấy đối xứng trừ khi có `L`.
 * `at`: chỗ vai so với mắt (m, hệ mô hình: x sang bên, y lên, z ra trước). `idle`: nhịp thở (rad/s), độ thở, độ giật ngón.
 * `up` / `down`: lúc giơ và lúc bổ của đòn.
 */
interface Stance { at: P3; R: Arm; L?: Arm; atL?: P3; idle: P3; up: Arm; down: Arm }
const claw = (up: P3, down: P3): { up: Arm; down: Arm } => ({ up: { u: up, l: [-1.45, 0, 0], h: [-0.65, -0.6, 0] }, down: { u: down, l: [-0.52, 0, 0], h: [0.4, -1, 0] } });
export const FP: Record<FormId, Stance> = {
  // Quái Trùm: hai vuốt giơ rộng hai bên, chụm vào giữa như sắp vồ
  boss: { at: [0.47, -0.12, 0.05], R: { u: [-0.72, 0, -0.22], l: [-1.26, 0, 0.26], h: [-0.5, -0.8, -0.1] }, idle: [1.5, 0.03, 0.05], ...claw([-1.3, 0.2, -0.4], [-0.52, 0.67, 0.42]) },
  // Đột Biến: tay phải khổng lồ chắn thấp trước ngực, tay trái nhỏ co cao
  mutant: { at: [0.46, -0.15, 0.06], R: { u: [-0.66, 0, -0.12], l: [-1.42, 0, 0.16], h: [-0.1, -0.7, 0] }, atL: [0.35, -0.12, 0.06], L: { u: [-0.7, 0, 0.06], l: [-1.3, 0, -0.2], h: [-0.5, 0.7, 0] }, idle: [1.9, 0.025, 0.12], ...claw([-1.2, 0.15, -0.3], [-0.54, 0.62, 0.37]) },
  // Thiết Giáp: thủ quyền, cẳng tay khiên dựng đứng
  armored: { at: [0.34, -0.13, 0.12], R: { u: [-0.62, 0, -0.04], l: [-1.45, 0, 0.16], h: [-0.1, -0.75, 0] }, idle: [1.1, 0.014, 0.01], up: { u: [-0.9, 0.1, -0.2], l: [-1.9, 0, 0], h: [0.1, -0.6, 0] }, down: { u: [-0.56, 0.5, 0.27], l: [-0.52, 0, 0], h: [0.4, -0.8, 0] } },
  // Ẩn Ảnh: hai tay mảnh đưa dài ra trước, lòng tay úp vào nhau, vuốt chĩa thẳng
  shade: { at: [0.38, -0.11, 0.1], R: { u: [-0.8, 0, -0.12], l: [-1.14, 0, 0.2], h: [-0.5, -1, -0.12] }, idle: [1.3, 0.035, 0.16], up: { u: [-1.05, 0.5, -0.55], l: [-1.45, 0, 0], h: [0, -0.7, 0] }, down: { u: [-0.56, 0.73, 0.47], l: [-0.52, 0, 0], h: [0.4, -1, 0] } },
  // Dược Thi: hai tay nặng nhớt, cổ tay buông thõng
  healer: { at: [0.34, -0.04, 0.06], R: { u: [-0.8, 0, -0.08], l: [-1.2, 0, 0.14], h: [0.2, -0.6, -0.08] }, idle: [1.2, 0.04, 0.05], ...claw([-1.25, 0.1, -0.2], [-0.49, 0.56, 0.37]) },
  // Hắc Vụ: bàn tay xương dựng lên, ngón xòe như đang gọi khói
  mist: { at: [0.37, -0.16, 0.12], R: { u: [-0.72, 0, -0.14], l: [-1.3, 0, 0.16], h: [-0.7, -0.6, -0.1] }, idle: [0.9, 0.05, 0.14], ...claw([-1.15, 0.2, -0.3], [-0.46, 0.67, 0.37]) },
  // Vượn Dịch: hai nắm tay thấp và rộng, sẵn sàng chống đất
  ape: { at: [0.44, -0.13, 0.05], R: { u: [-0.7, 0, -0.16], l: [-1.36, 0, 0.26], h: [0.05, -0.55, 0] }, idle: [2.1, 0.03, 0.03], up: { u: [-1.45, 0.1, -0.3], l: [-1.2, 0, 0], h: [0.1, -0.5, 0] }, down: { u: [-0.52, 0.39, 0.22], l: [-0.52, 0, 0], h: [0.4, -0.7, 0] } },
  // Cuồng Thi: một tay cao một tay thấp, run giật liên tục
  frenzy: { at: [0.4, -0.11, 0.06], R: { u: [-0.82, 0, -0.12], l: [-1.2, 0, 0.22], h: [-0.45, -0.85, 0] }, atL: [0.37, -0.14, 0.06], L: { u: [-0.7, 0, 0.12], l: [-1.2, 0, -0.26], h: [-0.3, 0.7, 0] }, idle: [3.4, 0.03, 0.28], ...claw([-1.35, 0.25, -0.45], [-0.52, 0.73, 0.42]) },
  // Chiến Giáp cầm dọc: cạnh lưỡi quay về phía địch, thân lưỡi dựng lên hơi ngả tới, sẵn sàng bổ
  guardian: { at: [0.25, -0.16, 0.08], R: { u: [-0.52, 0.12, 0], l: [-1.02, 0, 0.08], h: [0.42, 0, 0] }, L: { u: [-0.4, 0, 0], l: [-0.7, 0, 0], h: [0, 0, 0] }, idle: [1.4, 0.012, 0], up: { u: [-1.15, -0.1, -0.12], l: [-1.35, 0, 0], h: [-0.1, 0, 0] }, down: { u: [-0.78, 0.35, 0.12], l: [-0.6, 0, 0], h: [1.05, 0, 0] } },
  blade: { at: [0.27, -0.12, 0.1], R: { u: [-0.68, 0.14, 0], l: [-1.0, 0, 0.1], h: [0.62, 0, 0] }, idle: [1.8, 0.014, 0], up: { u: [-1.2, -0.05, -0.2], l: [-1.3, 0, 0], h: [0.05, 0, 0] }, down: { u: [-0.54, 0.54, 0.32], l: [-0.32, 0, 0], h: [0.96, 0, 0] } },
  thunder: { at: [0.32, -0.12, 0.1], R: { u: [-0.68, 0.1, -0.06], l: [-1.04, 0, 0.12], h: [0.4, 0, 0] }, idle: [1.5, 0.014, 0], up: { u: [-1.25, -0.1, -0.25], l: [-1.35, 0, 0], h: [-0.05, 0, 0] }, down: { u: [-0.54, 0.54, 0.32], l: [-0.32, 0, 0], h: [0.96, 0, 0] } },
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
/** Tâm cung vệt so với mắt (m). */
const SLASH_EYE = { y: -0.06, z: 0.02 };
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Hạ cả hai vai cùng chuôi khi bổ hết đà. Trục nối hai vai song song X nên hai bàn tay vẫn ôm chuôi. */
function guardianArms(sw: SwingPose | null, guard = false, lift = 0, bob = 0) {
  const q = gripSword(swordPose('fp', sw, guard, lift, bob), 'fp');
  if (sw && !sw.skill) {
    const drop = strikeForce(sw) * (sw.heavy ? 0.58 : 0.48);
    q.R.u[0] += drop;
    q.L.u[0] += drop;
  }
  return q;
}

/** Khuỷu duỗi theo cú bổ, cổ tay quặp ở cuối. Đòn kép khép vừa đủ để hai tay không xuyên nhau. */
function lowArm(form: FormId, heavy: boolean): Arm {
  const down = FP[form].down;
  if (!heavy) return down;
  const u: P3 = isHeroForm(form) ? [-0.52, 0.13, 0.05] : [down.u[0], down.u[1] * 0.28, 0.08];
  return { ...down, u };
}

/** Hai đầu đoạn lưỡi trước mắt ở một thời điểm của cú giáng (cùng công thức với hai tay trong `update`). */
function fpBlade(form: HeroId, sw: SwingPose, arm: 'L' | 'R'): [THREE.Vector3, THREE.Vector3] {
  const B = BLADE[form], P = FP[form], g = arm === 'L' ? -1 : 1, v = (up: P3, down: P3): P3 => [beat(sw, 0, up[0], down[0]), beat(sw, 0, up[1], down[1]) * g, beat(sw, 0, up[2], down[2]) * g];
  const down = lowArm(form, sw.heavy);
  const pose = form === 'guardian' ? guardianArms(sw)[arm] : { u: v(P.up.u, down.u), l: v(P.up.l, down.l), h: v(P.up.h, down.h) }, at = form === 'guardian' ? SHOULDER.fp : P.at;
  const M = handMatrix(pose, [arm === 'L' ? at[0] : -at[0], at[1], at[2]]);
  return [new THREE.Vector3(...B.root).applyMatrix4(M), new THREE.Vector3(...B.tip).applyMatrix4(M)];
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
  /** Hai vệt cào / chém trước mắt (hệ máy ảnh). */
  private slashes = [slashMesh(), slashMesh()];
  private slashSeed = 0;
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

  /** Vệt sáng quét theo đúng nhịp giáng của tay. */
  private drawSlashes(k: CreatureLook, sw: CreatureLook['swing']) {
    if (sw && !this.calm && isHeroForm(k.form)) {   // Chiến Giáp: dải vệt theo đúng đường lưỡi
      const form = k.form, kind = sw.skill ? 'e' : sw.heavy ? 'heavy' : 'light', a = sw.hit * BEAT.from, z = sw.hit * BEAT.to, arms = bladeArms(form, kind, sw.arm === 'L');
      this.slashes.forEach((o, i) => {
        const arm = arms[i];
        if (!arm) { o.visible = false; return; }
        const g = ribbonGeometry(`fp:${form}:${kind}:${arm}`, (t) => fpBlade(form, { ...sw, k: a + (z - a) * t }, arm));
        drawRibbon(o, g, form, 'fp', Math.min(1, Math.max(0, (sw.k - a) / (z - a))), Math.max(0, (sw.k - z) / 0.36), i * 3.1);
        o.rotation.y = Math.PI;   // nhóm vệt xoay về phía máy ảnh, dải lưỡi thì ghi theo hệ mô hình như hai tay
      });
      return;
    }
    const list = sw && !this.calm ? strokesOf(k.form, sw.skill ? 'e' : sw.heavy ? 'heavy' : 'light', sw.arm === 'L') : [];
    this.slashes.forEach((o, i) => {
      const st = list[i];
      if (!st || !sw) { o.visible = false; return; }
      const z = sw.hit * BEAT.to, sweep = sweepAt(sw);
      if (sweep <= 0) this.slashSeed = (this.slashSeed + 0.37) % 20;
      drawSlash(o, st, k.form, 'fp', clawTravel(sweep), Math.max(0, (sw.k - z) / 0.36), this.slashSeed + i * 3);
      o.position.y += SLASH_EYE.y; o.position.z += SLASH_EYE.z;
    });
  }

  update(k: CreatureLook | null, c: Character, dt: number, time: number, mdx: number, mdy: number) {
    this.root.visible = !!k;
    if (!k) return;
    creatureTick(time);
    if (k.form !== this.form) { this.form = k.form; this.mesh.geometry = creatureGeometry(k.form, 'fp'); }
    this.mesh.material = creatureMaterial(k.finish === 'veil' ? 'fpVeil' : k.finish === 'active' ? 'fpActive' : 'fp');
    this.holdBomb(k, time);
    const hero = isHeroForm(k.form), P = FP[k.form], sp = c.onGround ? c.hSpeed() : 0, run = Math.min(1, sp / 6);
    this.bob += dt * (4 + sp * 1.35);
    for (const [i, v] of [mdx, mdy].entries()) this.sway[i] += (Math.max(-0.05, Math.min(0.05, v * 0.0007)) - this.sway[i]) * Math.min(1, dt * 10);
    const [hz, amp, twitch] = P.idle, br = Math.sin(time * hz), w = Math.sin(this.bob), sw = k.swing, big = hero ? 1 : BEAST_ARM.scale * (0.92 + 0.08 * k.scale[0]), ahead = hero ? 0 : BEAST_ARM.ahead;
    this.root.position.set(-this.sway[0] + w * 0.008 * run, -0.012 * Math.abs(Math.cos(this.bob)) * run + br * 0.003 + this.sway[1], 0);
    // Chồm tới và nghiêng theo cú giáng (chỉ tay, không động tới hướng ngắm)
    const hit = sw && !k.bomb ? strikeForce(sw, !hero) : 0, lean = !sw || sw.heavy ? 0 : sw.arm === 'L' ? -1 : 1;
    this.root.position.z -= hit * (sw?.heavy ? 0.11 : 0.075);
    this.root.position.y -= hit * (sw?.heavy ? 0.085 : 0.052);
    this.root.rotation.y = Math.PI + (k.form === 'guardian' && !sw?.skill ? hit * (sw?.heavy ? 0.18 : 0.28) : 0);
    this.root.rotation.z = -lean * hit * 0.1;
    this.drawSlashes(k, sw && !k.bomb ? sw : null);
    if (k.form === 'guardian') {   // hai tay ôm đại kiếm
      const q = guardianArms(sw, k.guard, k.cast > 0 ? Math.sin(k.cast * Math.PI) : 0, br * 0.004 + w * 0.012 * run), at = SHOULDER.fp;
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
        if (k.guard && k.form === 'thunder') { u[0] -= 0.3; u[1] += m * -0.42; h[2] += m * -0.65; } else if (k.guard && s === 'R') { u[0] -= 0.35; h[2] += 0.9; h[1] += 0.3; }
        if (k.cast > 0) { const q = Math.sin(k.cast * Math.PI); u[0] -= 0.4 * q; u[2] += m * -0.25 * q; }
      }
      const b = s === 'R' ? k.bomb : null;
      if (b) {
        // `thrown` 1 → 0: quả vừa rời tay, tay thu dần về thế thường
        const q = smooth(b.thrown > 0 ? b.thrown : b.draw), to = BOMB_ARM[b.thrown > 0 ? (b.low ? 'lowToss' : 'toss') : b.aim ? (b.low ? 'lowAim' : 'aim') : 'hold'];
        for (const i of [0, 1, 2]) { u[i] = mix(u[i], to.u[i], q); l[i] = mix(l[i], to.l[i], q); h[i] = mix(h[i], to.h[i], q); }
      }
      const mine = sw && (sw.heavy || sw.arm === s);
      if (sw && mine) {
        // Giơ lên, bổ chéo qua giữa màn hình, trở về
        const move = (v: number, up: number, down: number) => b ? throwBeat(sw, v, up, down) : beat(sw, v, up, down, !hero);
        const set = (a: P3, up: P3, down: P3) => { a[0] = move(a[0], up[0], down[0]); a[1] = move(a[1], -m * up[1], -m * down[1]); a[2] = move(a[2], -m * up[2], -m * down[2]); };
        const from = b ? BOMB_ARM[b.low ? 'lowAim' : 'aim'] : P.up, to = b ? BOMB_ARM[b.low ? 'lowToss' : 'toss'] : lowArm(k.form, sw.heavy);
        set(u, from.u, to.u); set(l, from.l, to.l); set(h, from.h, to.h);
      } else if (hero && sw) {
        // Ép vũ khí còn lại sang bên cho tay đang chém đi qua.
        u[2] += m * hit * 0.38;
        l[0] += hit * 0.22;
      }
      const U = this.bones[`UpperArm_${s}`];
      U.position.set(m * at[0], at[1], at[2] + ahead);
      U.scale.setScalar(big);
      U.rotation.set(...u); this.bones[`LowerArm_${s}`].rotation.set(...l); this.bones[`Hand_${s}`].rotation.set(...h);
    }
  }
}
