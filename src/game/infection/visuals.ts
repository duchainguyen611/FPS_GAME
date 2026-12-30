import * as THREE from 'three';
import type { Character } from '../character';
import type { AABB } from '../../world/collision';
import { CLAW, clawRange, HERO_LOOK, HEROES, IMPULSE, MORPH, PARASITE, SUPPLY, THROW, ZOMBIES, type HeroId, type ZombieId } from './config';
import { HAND_BOMB_RADIUS, handBomb, pulseBomb } from './handBomb';
import { swingStart, type InfectionMode } from './mode';
import { Morphs, type MorphKind } from './morph';
import type { FormId } from './creature';
import { BEAT, bladeAt, clawAt } from './creature';
import { rakeFly, RAKE_WIDTH, rakeStroke } from './rake';
import { bladeArms, drawRibbon, rakeGeometry, reachOut, ribbonGeometry, impactMesh, paintImpact, SLASH, slashMesh, type SlashMesh, type Trail } from './slashFx';
import { BeastFx } from './beastFx';
import { HeroFx, type HeroMove, type SkinOf } from './heroFx';
import { HeroShields } from './heroShield';
import { SkillFx } from './skillFx';
import { stepOrb, type Orb, type OrbKind } from './orbs';
import { supplyCrate } from './supplyCrate';

/** Một vệt cào / chém đang chạy, bám theo người vung. */
interface Cut { /** Khung đứng tại vai, quay theo người. */ pivot: THREE.Group; mesh: SlashMesh; at: number; who: Character | null; form: FormId; /** Thời gian quét (giây). */ dur: number; /** Dải vệt đi đúng đường lưỡi / đầu vuốt, trong hệ ngực. */ ribbon: THREE.BufferGeometry | null }

/** Một quả bom trên màn hình: quả, vòng cảnh báo đúng bán kính nổ, vỏ bọng báo sắp nổ. */
interface OrbView { root: THREE.Group; /** Quả theo loại, đúng hình quả vừa cầm trên tay. */ balls: Record<OrbKind, THREE.Object3D>; ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; shell: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; id: number }
const additive = (hex: number, opacity: number) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
/** Số vệt cào / chém dùng lại (nhát bốn vệt của Liên trảm × vài người cùng vung). */
const CUT_POOL = 20;
/** Chớp trúng đòn kéo dài (giây). */
const HIT_LIFE = 0.2;
/** Số chấm của đường ngắm ném. */
const AIM_DOTS = 40;

/** Hình thêm trong cảnh của Đại Dịch: hộp đạn, vệt chém, bom, dấu ký sinh, tia điện, đường ngắm ném. Chỉ đọc trạng thái, không đổi luật. */
export class InfectionVisuals {
  private group = new THREE.Group();
  private crates: THREE.Group[] = [];
  private cuts: Cut[] = [];
  /** Chớp trúng đòn. */
  private hits = Array.from({ length: 8 }, () => ({ mesh: impactMesh(), at: -9 }));
  private orbs: OrbView[] = [];
  /** Lớp ký sinh bám trên người bị đánh dấu (chỗ phải bắn để cứu). */
  private marks: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private sparks: { line: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>; at: number }[] = [];
  private aim = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, fog: false }), AIM_DOTS);
  private aimRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48).rotateX(-Math.PI / 2), additive(0xffffff, 0.8));
  private crateProto = supplyCrate();
  private morphs = new Morphs(this.group);
  private skills = new SkillFx(this.group);
  /** Khiên Q của Hộ Vệ và khiên sét của Quái Trùm. */
  readonly shields = new HeroShields(this.group);
  /** Hiệu ứng chiêu của Lưỡi Kiếm và Lôi Kích. */
  readonly heroes: HeroFx;
  /** Hiệu ứng đòn mạnh và kỹ năng của quái vật. */
  readonly beasts: BeastFx;

  constructor(scene: THREE.Scene, private boxes: AABB[]) {
    this.group.name = 'infection_fx';
    this.heroes = new HeroFx(this.group, boxes); this.beasts = new BeastFx(this.group, boxes);
    this.crateFor(SUPPLY.perWave - 1);
    this.aim.frustumCulled = false; this.aim.visible = this.aimRing.visible = false; this.aim.userData.noBulletHoles = this.aimRing.userData.noBulletHoles = true;
    this.group.add(this.aim, this.aimRing);
    for (let i = 0; i < 4; i++) {
      const line = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 2 * 18), 3));
      line.visible = false; line.frustumCulled = false; line.userData.noBulletHoles = true;
      this.sparks.push({ line, at: -9 }); this.group.add(line);
    }
    for (let i = 0; i < CUT_POOL; i++) { const mesh = slashMesh(), pivot = new THREE.Group(); pivot.add(mesh); this.group.add(pivot); this.cuts.push({ pivot, mesh, at: -9, who: null, form: 'blade', dur: 0, ribbon: null }); }
    this.group.add(...this.hits.map((h) => h.mesh));
    scene.add(this.group);
  }

  dispose() { this.morphs.dispose(); this.skills.dispose(); this.heroes.dispose(); this.beasts.dispose(); this.group.removeFromParent(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); }

  /** Hộp thứ i trong kho dùng lại; thiếu thì thêm. */
  private crateFor(i: number) {
    while (this.crates.length <= i) { const o = this.crates.length ? this.crateProto.clone() : this.crateProto; o.visible = false; this.crates.push(o); this.group.add(o); }
    return this.crates[i];
  }

  /** Biến hình quanh `c`: màu theo hình mới. */
  morph(c: Character, kind: MorphKind, form: ZombieId | HeroId, time: number) { this.morphs.play(c, kind, kind === 'infect' ? MORPH.infect : form in HERO_LOOK ? HERO_LOOK[form as HeroId].glow : ZOMBIES[form as ZombieId].look.glow, time); }
  /** Vòng mới: bỏ hiệu ứng đang chạy. */
  clearMorphs() { this.morphs.clear(); this.skills.clear(); this.shields.clear(); this.heroes.clear(); this.beasts.clear(); }
  /** Hero `c` vừa ra đòn nặng hoặc dùng chiêu: hiệu ứng riêng của đòn đó. */
  heroSkill(c: Character, hero: HeroId, move: HeroMove, time: number) { this.heroes.play(c, hero, move, time); }
  /** Cách lấy lưới thân đang vẽ của một người (game gán). */
  set skinOf(f: SkinOf) { this.heroes.skinOf = this.beasts.skinOf = f; }
  /** Quái vật `c` vừa dùng kỹ năng. */
  cast(c: Character, cls: ZombieId, time: number) { this.skills.play(c, ZOMBIES[cls].kind, ZOMBIES[cls].look.glow, time); this.beasts.cast(c, cls, time); }
  /** Quái vật `c` vừa vung đòn mạnh. */
  beastSwing(c: Character, cls: ZombieId, heavy: boolean, time: number) { if (heavy) this.beasts.swing(c, cls, time); }
  get morphing() { return this.morphs.active; }

  /** Quái Trùm cào: tia điện ngắn theo tay vung, cùng tầm với cú cào. Chỉ là hình. */
  shock(c: Character, time: number, heavy: boolean, left: boolean) {
    const s = this.sparks.reduce((x, y) => (x.at < y.at ? x : y)), p = s.line.geometry.getAttribute('position') as THREE.BufferAttribute, reach = clawRange('boss', heavy) - 0.35;
    let k = 0;
    for (let arc = 0; arc < 3; arc++) {
      const side = (heavy ? (arc % 2 ? 1 : -1) : left ? -1 : 1) * (0.42 + arc * 0.09);
      let q = [side, 0, -0.35];
      for (let i = 0; i < 6; i++) {
        const f = (i + 1) / 6, n = [side * (1 - f * 1.15) + (Math.random() - 0.5) * 0.24, 0.35 * Math.sin(f * 3.1) - f * 0.35 + (Math.random() - 0.5) * 0.24, -0.35 - reach * f];
        p.setXYZ(k++, q[0], q[1], q[2]); p.setXYZ(k++, n[0], n[1], n[2]);
        q = n;
      }
    }
    p.needsUpdate = true;
    s.line.position.set(c.pos.x, c.pos.y + 1.3, c.pos.z);
    s.line.rotation.y = c.yaw;
    s.at = time + 0.1;
  }

  /** Vệt cào / chém nhìn từ ngoài: mỗi nhát của đòn một vệt (`hits`: giây từ lúc vung tới lúc trúng), nhát sau đổi tay. */
  slash(c: Character, form: FormId, kind: 'light' | 'heavy' | 'e', hits: readonly number[], time: number, left: boolean) {
    hits.forEach((h, i) => {
      const from = swingStart(hits, i);
      const next = () => {
        const a = this.cuts.reduce((x, y) => (x.at < y.at ? x : y));
        a.who = c; a.form = form;
        return a;
      };
      const draw = (g: THREE.BufferGeometry) => {
        const a = next(), dur = (h - from) * (BEAT.to - BEAT.from), [x, y] = (g.userData.part as [number, number] | undefined) ?? [0, 1];
        a.ribbon = g; a.at = time + from + (h - from) * BEAT.from + x * dur; a.dur = Math.max(0.03, (y - x) * dur);
      };
      const useLeft = left !== (i % 2 === 1);
      if (form in HERO_LOOK) {
        const heavy = kind === 'heavy', step = hits.length > 1 ? i : useLeft ? 1 : 0;
        for (const arm of bladeArms(form as HeroId, kind, step)) {
          const { range, arc } = HEROES[form as HeroId][kind], side = form === 'guardian' && kind === 'light' && useLeft ? 'L' : arm;   // Hộ Vệ: kiếm trong hai tay, chỉ đổi bên chém
          draw(ribbonGeometry(`tp:${form}:${kind}:${arm}:${side}:${step}:${range}:${arc}`, reachOut((t) => bladeAt(form as HeroId, { k: 0.5 * (BEAT.from + (BEAT.to - BEAT.from) * t), hit: 0.5, heavy, arm: side, skill: kind === 'e', step }, arm), range / HERO_LOOK[form as HeroId].scale[2], arc)));
        }
      } else {
        const id = form as ZombieId, heavy = kind === 'heavy', range = clawRange(id, heavy), { arms } = rakeStroke(id, heavy, useLeft, i);
        for (const arm of arms) draw(rakeGeometry(`tp:${id}:${kind}:${arm}:${i}:${useLeft}:${range}`, 'tp', RAKE_WIDTH[id][heavy ? 1 : 0], rakeTrail(id, heavy, useLeft, i, arm, range / ZOMBIES[id].look.scale[2])));
      }
    });
  }

  /** Vuốt / lưỡi vừa trúng: ngôi sao loé tại `at`, màu của bên đánh. `mine`: chính mình đánh, chớp nhỏ lại cho khỏi che đối thủ. */
  impact(at: THREE.Vector3, form: FormId, heavy: boolean, time: number, mine = false) {
    const h = this.hits.reduce((x, y) => (x.at < y.at ? x : y));
    h.at = time; h.mesh.position.copy(at);
    paintImpact(h.mesh, form, (heavy ? 0.85 : 0.6) * (mine ? 0.55 : 1), (time * 7.3) % 1.57);
  }

  /** `me`: đang nhìn bằng mắt người chơi trên máy này (vẽ đường ngắm ném). */
  update(m: InfectionMode, time: number, view: Character, me: boolean, calm = false, alpha = 1) {
    const list = m.rules.supplies;
    if (list.length) this.crateFor(list.length - 1);
    this.updateOrbs(m, time);
    this.updateMarks(m, time, view);
    this.updateAim(m, view, me);
    this.morphs.update(time, view.alive ? view : null);
    this.skills.update(m, time, view.alive ? view : null, calm, alpha);
    this.shields.update(m, time, view.alive ? view : null, calm, alpha);
    this.heroes.update(m, time, view.alive ? view : null, calm, alpha);
    this.beasts.update(m, time, view.alive ? view : null, calm, alpha);
    for (const s of this.sparks) { const k = (time - s.at) / 0.14; s.line.visible = k >= 0 && k < 1; if (s.line.visible) s.line.material.color.setRGB(2.2 * (1 - k), 1.5 * (1 - k), 2.6 * (1 - k)); }
    this.crates.forEach((o, i) => {
      const b = list[i];
      o.visible = !!b;
      if (b) { o.position.set(b.x, b.y, b.z); o.rotation.y = b.id * 1.3; o.children[1].position.y = 0.72 + Math.sin(time * 2.4 + i) * 0.05; o.children[1].rotation.y = time * 1.6; }
    });
    for (const h of this.hits) { const k = (time - h.at) / HIT_LIFE; h.mesh.visible = k >= 0 && k < 1; if (h.mesh.visible) h.mesh.material.uniforms.k.value = k; }
    this.cuts.forEach((a, i) => {
      const el = time - a.at, c = a.who;
      if (!c || el < 0 || el > a.dur + SLASH.fade || !c.alive) { a.mesh.visible = false; if (c && (!c.alive || el > 1)) a.who = null; return; }
      const hero = a.form in HERO_LOOK, legs = hero ? HERO_LOOK[a.form as HeroId].legs : 1, big = hero ? HERO_LOOK[a.form as HeroId].scale : ZOMBIES[a.form as ZombieId].look.scale;
      if (a.ribbon) drawRibbon(a.mesh, a.ribbon, a.form, 'tp', Math.min(1, el / a.dur), Math.max(0, (el - a.dur) / SLASH.fade), i * 1.7);
      a.pivot.position.set(c.pos.x, c.pos.y + (1.28 + (legs - 1) * 0.87 - 0.5 * c.crouchAmt) * big[1], c.pos.z); a.pivot.rotation.set(-c.pitch * 0.5, c.yaw + Math.PI, 0, 'YXZ'); a.pivot.scale.set(...big);
    });
  }

  private updateOrbs(m: InfectionMode, time: number) {
    while (this.orbs.length < m.orbs.length) {
      const root = new THREE.Group(), balls = { parasite: handBomb('parasite'), impulse: handBomb('impulse') };
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 56).rotateX(-Math.PI / 2), additive(0xffffff, 0.9)), shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), additive(0xffffff, 0.12));
      ring.renderOrder = shell.renderOrder = 5;
      for (const o of [ring, shell]) o.userData.noBulletHoles = true;
      root.add(balls.parasite, balls.impulse, ring, shell);
      this.orbs.push({ root, balls, ring, shell, id: 0 });
      this.group.add(root);
    }
    this.orbs.forEach((v, i) => {
      const o = m.orbs[i];
      v.root.visible = !!o;
      if (!o) { v.id = 0; return; }
      const impulse = o.kind === 'impulse', hex = impulse ? ZOMBIES.frenzy.look.glow : ZOMBIES.healer.look.glow, def = impulse ? IMPULSE : PARASITE;
      // Máy khách nhận 30 lần/giây: bám mượt theo vị trí mới
      if (v.id !== o.id) { v.id = o.id; v.root.position.set(o.x, o.y, o.z); } else v.root.position.lerp(_o.set(o.x, o.y, o.z), 0.6);
      const beat = 0.5 + 0.5 * Math.sin(time * (o.boom ? 34 : 14)), left = o.boom ? Math.max(0, o.boom - time) / def.fuse : 1;
      const ball = v.balls[o.kind];
      v.balls.parasite.visible = !impulse; v.balls.impulse.visible = impulse;
      pulseBomb(ball, beat);
      ball.scale.setScalar((THROW.radius / HAND_BOMB_RADIUS) * (1 + (o.boom ? beat * 0.12 : 0)));
      if (!o.boom) ball.rotation.set(time * 7, time * 5, 0);   // dính rồi thì thôi xoay
      // Vòng trên mặt đất đúng bán kính nổ, khép dần vào tâm; bọng mờ cho thấy cả chiều cao
      v.ring.visible = v.shell.visible = !!o.boom;
      v.ring.scale.setScalar(def.radius * (0.35 + 0.65 * left)); v.shell.scale.setScalar(def.radius);
      v.ring.position.y = -0.08;
      v.ring.material.color.setHex(hex).multiplyScalar(1.4); v.shell.material.color.setHex(hex); v.shell.material.opacity = 0.05 + 0.07 * beat;
    });
  }

  /** Bọng ký sinh đập trên lưng, ngực người bị đánh dấu; càng gần hết giờ càng dồn. Không vẽ trên chính người đang nhìn. */
  private updateMarks(m: InfectionMode, time: number, view: Character) {
    const list = m.g.chars.filter((c) => c.alive && c !== view && m.marked(c));
    while (this.marks.length < list.length) { const o = new THREE.Mesh(parasiteGeometry(), new THREE.MeshBasicMaterial({ fog: false, transparent: true })); o.userData.noBulletHoles = true; this.marks.push(o); this.group.add(o); }
    this.marks.forEach((o, i) => {
      const c = list[i];
      o.visible = !!c;
      if (!c) return;
      const left = Math.max(0, m.slot(c).markUntil - m.rules.time) / PARASITE.seconds, beat = 0.5 + 0.5 * Math.sin(time * (8 + 22 * (1 - left)));
      o.position.set(c.pos.x, c.pos.y + c.height() * 0.68, c.pos.z);
      o.rotation.y = c.yaw;
      o.scale.setScalar(1 + beat * 0.14);
      o.material.color.setHex(ZOMBIES.healer.look.glow).multiplyScalar(0.7 + beat * 1.1);
    });
  }

  private updateAim(m: InfectionMode, view: Character, me: boolean) {
    const on = me && view.alive && m.aiming(view);
    this.aim.visible = this.aimRing.visible = on;
    if (!on) return;
    const o: Orb = m.aimOrb(view), hex = o.kind === 'impulse' ? ZOMBIES.frenzy.look.glow : ZOMBIES.healer.look.glow, foes = m.g.chars.filter((c) => c.alive && c.team === 'blue');
    let n = 0, end: string = 'fly';
    for (let i = 0; i < 400 && end === 'fly'; i++) {
      end = stepOrb(o, 1 / 60, this.boxes, foes);
      if (i % 5 === 4 && n < AIM_DOTS) this.aim.setMatrixAt(n++, _m.makeTranslation(o.x, o.y, o.z));
    }
    this.aim.count = n;
    this.aim.instanceMatrix.needsUpdate = true;
    this.aim.material.color.setHex(hex);
    this.aimRing.visible = end === 'hit';
    this.aimRing.position.set(o.x, o.y - 0.08, o.z);
    this.aimRing.scale.setScalar((o.kind === 'impulse' ? IMPULSE : PARASITE).radius);
    this.aimRing.material.color.setHex(hex);
  }
}

const _o = new THREE.Vector3(), _m = new THREE.Matrix4();
/** Đường các đầu vuốt trong hệ ngực, nối dài ra trước cho vừa tới `reach` mét: vệt tới đâu là trúng tới đó. */
function rakeTrail(form: ZombieId, heavy: boolean, left: boolean, step: number, arm: 'L' | 'R', reach: number): Trail<{ c: THREE.Vector3; across: THREE.Vector3 }> {
  const { cut } = rakeStroke(form, heavy, left, step), at = reachOut((t) => { const c = clawAt(form, { k: 0.5 * (BEAT.from + (BEAT.to - BEAT.from) * t), hit: 0.5, heavy, arm: left ? 'L' : 'R', step }, arm)[1]; c.x += (arm === 'R' ? 1 : -1) * rakeFly(cut, 'tp', t); return [new THREE.Vector3(0, 0.05, 0), c]; }, reach, CLAW.arc);
  const f: Trail<{ c: THREE.Vector3; across: THREE.Vector3 }> = (t) => { const [root, c] = at(t), v = at(Math.min(1, t + 0.02))[1].sub(at(Math.max(0, t - 0.02))[1]); return { c, across: v.cross(c.clone().sub(root)).normalize() }; };
  f.part = at.part;
  return f;
}
let parasite: THREE.BufferGeometry | null = null;
/** Chùm bọng bám quanh ngực và lưng: hình dạng riêng, không chỉ khác màu. */
function parasiteGeometry() {
  if (parasite) return parasite;
  const v: number[] = [], add = (x: number, y: number, z: number, r: number) => { const g = new THREE.IcosahedronGeometry(r, 1); g.translate(x, y, z); v.push(...(g.getAttribute('position').array as Float32Array)); g.dispose(); };
  for (const [x, y, z, r] of [[0, 0, 0.2, 0.09], [0.12, 0.07, 0.17, 0.055], [-0.1, -0.08, 0.18, 0.06], [0, 0.03, -0.2, 0.1], [0.12, -0.06, -0.17, 0.06], [-0.12, 0.1, -0.16, 0.055], [0.23, 0.08, 0, 0.05], [-0.23, 0, 0, 0.055]]) add(x, y, z, r);
  parasite = new THREE.BufferGeometry();
  parasite.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return parasite;
}
