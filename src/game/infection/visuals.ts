import * as THREE from 'three';
import type { Character } from '../character';
import type { AABB } from '../../world/collision';
import { HERO_LOOK, HEROES, IMPULSE, MORPH, PARASITE, SUPPLY, ZOMBIES, type HeroId, type ZombieId } from './config';
import type { InfectionMode } from './mode';
import { Morphs, type MorphKind } from './morph';
import { stepOrb, type Orb } from './orbs';

/** Vệt chém của Hero: cung sáng nằm ngang trước mặt, tắt dần (đọc được tầm đòn, mục 12). */
interface Arc { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; at: number; life: number; hex: THREE.Color }

/** Một quả bom trên màn hình: quả, vòng cảnh báo đúng bán kính nổ, vỏ bọng báo sắp nổ. */
interface OrbView { root: THREE.Group; ball: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; shell: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; id: number }
const additive = (hex: number, opacity: number) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
/** Số chấm của đường ngắm ném. */
const AIM_DOTS = 40;

/** Hình thêm trong cảnh của Đại Dịch: hộp đạn, vệt chém, bom, dấu ký sinh, tia điện, đường ngắm ném. Chỉ đọc trạng thái, không đổi luật. */
export class InfectionVisuals {
  private group = new THREE.Group();
  private crates: THREE.Group[] = [];
  private arcs: Arc[] = [];
  private orbs: OrbView[] = [];
  /** Lớp ký sinh bám trên người bị đánh dấu (chỗ phải bắn để cứu). */
  private marks: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private sparks: { line: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>; at: number }[] = [];
  private aim = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, fog: false }), AIM_DOTS);
  private aimRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48).rotateX(-Math.PI / 2), additive(0xffffff, 0.8));
  private crateProto = crate();
  private morphs = new Morphs(this.group);

  constructor(scene: THREE.Scene, private boxes: AABB[]) {
    this.group.name = 'infection_fx';
    this.crateFor(SUPPLY.perWave - 1);
    this.aim.frustumCulled = false; this.aim.visible = this.aimRing.visible = false; this.aim.userData.noBulletHoles = this.aimRing.userData.noBulletHoles = true;
    this.group.add(this.aim, this.aimRing);
    for (let i = 0; i < 4; i++) {
      const line = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 2 * 18), 3));
      line.visible = false; line.frustumCulled = false; line.userData.noBulletHoles = true;
      this.sparks.push({ line, at: -9 }); this.group.add(line);
    }
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      mesh.visible = false; mesh.renderOrder = 5; mesh.userData.noBulletHoles = true;
      this.arcs.push({ mesh, at: -9, life: 0.2, hex: new THREE.Color() });
      this.group.add(mesh);
    }
    scene.add(this.group);
  }

  dispose() { this.morphs.dispose(); this.group.removeFromParent(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); }

  /** Hộp thứ i trong kho dùng lại; thiếu thì thêm. */
  private crateFor(i: number) {
    while (this.crates.length <= i) { const o = this.crates.length ? this.crateProto.clone() : this.crateProto; o.visible = false; this.crates.push(o); this.group.add(o); }
    return this.crates[i];
  }

  /** Biến hình quanh `c`: màu theo hình mới. */
  morph(c: Character, kind: MorphKind, form: ZombieId | HeroId, time: number) { this.morphs.play(c, kind, kind === 'infect' ? MORPH.infect : form in HERO_LOOK ? HERO_LOOK[form as HeroId].glow : ZOMBIES[form as ZombieId].look.glow, time); }
  /** Vòng mới: bỏ hiệu ứng đang chạy. */
  clearMorphs() { this.morphs.clear(); }
  get morphing() { return this.morphs.active; }

  /** Quái Trùm cào: tia điện ngắn theo tay vung, cùng tầm với cú cào. Chỉ là hình. */
  shock(c: Character, time: number, heavy: boolean, left: boolean) {
    const s = this.sparks.reduce((x, y) => (x.at < y.at ? x : y)), p = s.line.geometry.getAttribute('position') as THREE.BufferAttribute, reach = heavy ? 1.7 : 1.3;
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

  slash(c: Character, hero: HeroId, kind: 'light' | 'heavy' | 'e', time: number, flip: boolean) {
    const a = this.arcs.reduce((x, y) => (x.at < y.at ? x : y)), d = HEROES[hero][kind];
    a.mesh.geometry = arcGeometry(d.range, d.arc);
    a.mesh.position.set(c.pos.x, c.pos.y + 1.15, c.pos.z);
    a.mesh.rotation.set(0, c.yaw, 0);
    a.mesh.rotateZ((kind === 'e' ? 0 : flip ? -0.4 : 0.4));
    a.hex.setHex(HERO_LOOK[hero].glow);
    a.at = time + Math.max(0, d.hits[0] - 0.06);
    a.life = kind === 'e' ? 0.3 : 0.2;
  }

  /** `me`: đang nhìn bằng mắt người chơi trên máy này (vẽ đường ngắm ném). */
  update(m: InfectionMode, time: number, view: Character, me: boolean) {
    const list = m.rules.supplies;
    if (list.length) this.crateFor(list.length - 1);
    this.updateOrbs(m, time);
    this.updateMarks(m, time, view);
    this.updateAim(m, view, me);
    this.morphs.update(time, me ? view : null);
    for (const s of this.sparks) { const k = (time - s.at) / 0.14; s.line.visible = k >= 0 && k < 1; if (s.line.visible) s.line.material.color.setRGB(2.2 * (1 - k), 1.5 * (1 - k), 2.6 * (1 - k)); }
    this.crates.forEach((o, i) => {
      const b = list[i];
      o.visible = !!b;
      if (b) { o.position.set(b.x, b.y, b.z); o.rotation.y = b.id * 1.3; o.children[1].position.y = 0.72 + Math.sin(time * 2.4 + i) * 0.05; o.children[1].rotation.y = time * 1.6; }
    });
    for (const a of this.arcs) {
      const k = (time - a.at) / a.life;
      a.mesh.visible = k >= 0 && k < 1;
      if (a.mesh.visible) a.mesh.material.color.copy(a.hex).multiplyScalar((1 - k) ** 2 * 1.3);
    }
  }

  private updateOrbs(m: InfectionMode, time: number) {
    while (this.orbs.length < m.orbs.length) {
      const root = new THREE.Group(), ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), new THREE.MeshBasicMaterial({ fog: false }));
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 56).rotateX(-Math.PI / 2), additive(0xffffff, 0.9)), shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), additive(0xffffff, 0.12));
      ring.renderOrder = shell.renderOrder = 5;
      for (const o of [ball, ring, shell]) o.userData.noBulletHoles = true;
      root.add(ball, ring, shell);
      this.orbs.push({ root, ball, ring, shell, id: 0 });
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
      v.ball.material.color.setHex(hex).multiplyScalar(0.9 + beat * 1.4);
      v.ball.scale.setScalar((impulse ? 1.15 : 1) * (1 + beat * 0.15));
      v.ball.rotation.set(time * 7, time * 5, 0);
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
      if (i % 3 === 2 && n < AIM_DOTS) this.aim.setMatrixAt(n++, _m.makeTranslation(o.x, o.y, o.z));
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

const arcs = new Map<string, THREE.BufferGeometry>();
/** Hình quạt mỏng trước mặt (−Z), mép ngoài sáng, đuôi mờ. */
function arcGeometry(range: number, half: number) {
  const key = `${range}:${half}`;
  let g = arcs.get(key);
  if (!g) {
    const v: number[] = [], c: number[] = [], n = 28, h = (half * Math.PI) / 180, r0 = range * 0.62;
    for (let i = 0; i < n; i++) {
      const p = (j: number, r: number) => { const a = -h + (2 * h * j) / n; return [Math.sin(a) * r, 0, -Math.cos(a) * r]; }, k0 = (i / n) ** 1.6, k1 = ((i + 1) / n) ** 1.6, q = [[p(i, r0), 0], [p(i, range), k0], [p(i + 1, range), k1], [p(i, r0), 0], [p(i + 1, range), k1], [p(i + 1, r0), 0]] as [number[], number][];
      for (const [x, k] of q) { v.push(...x); c.push(k, k, k); }
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    arcs.set(key, g);
  }
  return g;
}

/** Hộp đạn gỗ sơn xanh lính, dấu ngôi sao trống đồng và mũi tên sáng xoay phía trên. */
function crate(): THREE.Group {
  const g = new THREE.Group(), body = new THREE.Group(), cv = document.createElement('canvas');
  cv.width = 256; cv.height = 160;
  const x = cv.getContext('2d')!;
  x.fillStyle = '#5a6a3c'; x.fillRect(0, 0, 256, 160);
  for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#536338' : '#617242'; x.fillRect(0, i * 40, 256, 38); }
  x.strokeStyle = '#2e381e'; x.lineWidth = 12; x.strokeRect(6, 6, 244, 148);
  x.fillStyle = '#f0d27a'; x.font = '700 64px "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ĐẠN', 128, 84);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.18 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a3f42, roughness: 0.5, metalness: 0.5 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.4), mat); b.position.y = 0.18;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.44), steel); lid.position.y = 0.375;
  body.add(b, lid);
  for (const s of [-0.2, 0.2]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.37, 0.42), steel); k.position.set(s * 1.35, 0.185, 0); body.add(k); }
  body.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  const mark = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.3, 0.35) }));
  mark.rotation.x = Math.PI;
  const spin = new THREE.Group(); spin.add(mark);
  g.add(body, spin);
  return g;
}
