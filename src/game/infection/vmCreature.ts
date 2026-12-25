import * as THREE from 'three';
import type { Character } from '../character';
import { BONES, creatureGeometry, creatureMaterial, isHeroForm, type Bone, type FormId } from './creature';
import type { HeroId } from './config';
import type { CreatureLook } from './mode';

type P3 = [number, number, number];
type Arm = { u: P3; l: P3; h: P3 };
const ORDER = 'XYZ' as const;
/** Thế tay góc nhìn thứ nhất (rad) và chỗ vai so với mắt (m, hệ mô hình: z ra trước, x sang trái). */
const FP: Record<'zombie' | HeroId, { at: P3; R: Arm; L: Arm }> = {
  zombie: { at: [0.25, 0.0, 0.08], R: { u: [-0.66, 0, 0.04], l: [-1.2, 0, 0.12], h: [-0.12, 0.5, 0] }, L: { u: [-0.66, 0, -0.04], l: [-1.2, 0, -0.12], h: [-0.12, -0.5, 0] } },
  guardian: { at: [0.24, -0.1, 0.06], R: { u: [-0.5, 0, 0], l: [-1.0, 0, 0.1], h: [0.55, 0, 0.5] }, L: { u: [-0.4, 0, 0], l: [-0.7, 0, 0], h: [0, 0, 0] } },
  blade: { at: [0.27, -0.08, 0.1], R: { u: [-0.45, 0, 0], l: [-1.0, 0, 0.12], h: [0.75, 0, 0.35] }, L: { u: [-0.45, 0, 0], l: [-1.0, 0, -0.12], h: [0.75, 0, -0.35] } },
  // Hai rìu giữ ở hai mép dưới, lưỡi quay ra ngoài, giữa màn hình trống
  thunder: { at: [0.33, -0.1, 0.1], R: { u: [-0.45, 0, -0.1], l: [-1.0, 0, 0.05], h: [0.62, 0.15, 0.1] }, L: { u: [-0.45, 0, 0.1], l: [-1.0, 0, -0.05], h: [0.62, -0.15, -0.1] } },
};
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const out3 = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

/** Tay zombie / Hero ở góc nhìn thứ nhất (thay tay súng): cùng khối với người thứ ba nên vuốt, giáp, kiếm giống hệt. */
export class VmCreature {
  readonly root = new THREE.Group();
  private bones = {} as Record<Bone, THREE.Object3D>;
  private mesh: THREE.SkinnedMesh;
  private form: FormId | null = null;
  private bob = 0;
  private sway = [0, 0];

  constructor(parent: THREE.Object3D) {
    for (const b of BONES) this.bones[b] = new THREE.Object3D();
    for (const s of ['L', 'R'] as const) {
      const U = this.bones[`UpperArm_${s}`], L = this.bones[`LowerArm_${s}`], H = this.bones[`Hand_${s}`];
      L.position.y = -0.3; H.position.y = -0.27; U.add(L); L.add(H); this.root.add(U);
      for (const o of [U, L, H]) o.rotation.order = ORDER;
    }
    this.mesh = new THREE.SkinnedMesh(creatureGeometry('mutant', true), creatureMaterial('fp'));
    this.mesh.bind(new THREE.Skeleton(BONES.map((b) => this.bones[b]) as unknown as THREE.Bone[], BONES.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    this.root.rotation.y = Math.PI;   // mô hình nhìn về +Z, camera nhìn về −Z
    this.root.visible = false;
    parent.add(this.root);
  }

  update(k: CreatureLook | null, c: Character, dt: number, time: number, mdx: number, mdy: number) {
    this.root.visible = !!k;
    if (!k) return;
    if (k.form !== this.form) { this.form = k.form; this.mesh.geometry = creatureGeometry(k.form, true); }
    this.mesh.material = creatureMaterial(k.finish === 'active' ? 'fpActive' : 'fp');
    const hero = isHeroForm(k.form), P = FP[hero ? (k.form as HeroId) : 'zombie'], sp = c.onGround ? c.hSpeed() : 0, run = Math.min(1, sp / 6);
    this.bob += dt * (4 + sp * 1.35);
    for (const [i, v] of [mdx, mdy].entries()) this.sway[i] += (Math.max(-0.05, Math.min(0.05, v * 0.0007)) - this.sway[i]) * Math.min(1, dt * 10);
    const br = Math.sin(time * 1.8), w = Math.sin(this.bob), sw = k.swing, big = hero ? 1 : 0.92 + 0.08 * k.scale[0];
    this.root.position.set(-this.sway[0] + w * 0.008 * run, -0.012 * Math.abs(Math.cos(this.bob)) * run + br * 0.003 + this.sway[1], 0);
    for (const s of ['L', 'R'] as const) {
      const m = s === 'L' ? 1 : -1, A = P[s], u = [...A.u] as P3, l = [...A.l] as P3, h = [...A.h] as P3;
      if (!hero) { u[0] += m * w * 0.16 * run + br * 0.02 - k.cast * 0.5; u[2] += m * k.cast * 0.35; h[0] += br * 0.06 + 0.12 * Math.sin(time * 2.7 + m); }
      else { u[0] += m * w * 0.05 * run + br * 0.012; if (k.guard && k.form === 'thunder') { u[0] -= 0.3; u[1] += m * -0.42; h[2] += m * -0.65; } else if (k.guard && s === 'R') { u[0] -= 0.35; h[2] += 0.9; h[1] += 0.3; }
        if (k.cast > 0) { const q = Math.sin(k.cast * Math.PI); u[0] -= 0.4 * q; u[2] += m * -0.25 * q; } }
      const mine = sw && (sw.heavy ? k.form !== 'guardian' || s === 'R' : k.form === 'guardian' ? s === 'R' : sw.arm === s);
      if (sw && mine) {
        // Giơ lên, bổ chéo qua giữa màn hình, trở về
        const beat = (a: number, up: number, down: number) => { const { k: t, hit } = sw; if (t < hit) return a + (up - a) * smooth(t / (hit * 0.72)); const d = up + (down - up) * out3((t - hit * 0.86) / 0.2); return d + (a - d) * smooth((t - hit - 0.25) / (0.75 - hit)); };
        u[0] = beat(u[0], hero ? -1.15 : -1.2, hero ? -0.72 : -0.8); u[1] = beat(u[1], m * -0.15, m * -0.55); u[2] = beat(u[2], m * 0.3, m * -0.2);
        l[0] = beat(l[0], hero ? -1.2 : -1.25, hero ? -0.7 : -1.0); h[0] = beat(h[0], hero ? 0.1 : 0.35, hero ? 1.0 : -0.5); h[2] = beat(h[2], m * 0.2, m * (hero ? -0.5 : -0.2));
      }
      const U = this.bones[`UpperArm_${s}`];
      U.position.set(m * P.at[0], P.at[1], P.at[2]);
      U.scale.setScalar(big);
      U.rotation.set(...u); this.bones[`LowerArm_${s}`].rotation.set(...l); this.bones[`Hand_${s}`].rotation.set(...h);
    }
  }
}
