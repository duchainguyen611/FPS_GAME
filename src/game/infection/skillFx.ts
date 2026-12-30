/**
 * Chớp lúc quái vật bật kỹ năng và vòng sáng dưới chân suốt lúc kỹ năng còn tác dụng (người dùng 2026-12-27). Hình riêng của từng kỹ năng nằm ở beastFx.ts và heroShield.ts.
 * Siêu nhảy: vòng vàng ở chân, mỗi cú bật toả một vòng. Phun khói: luồng khói phụt từ miệng, chính mình cũng thấy. Ẩn thân: một đụm khói tím ở chỗ vừa biến mất, không đi theo để khỏi lộ chỗ.
 * Dùng lại vật liệu của morph.ts nên không phải biên dịch shader mới giữa trận. Chỉ là hình, không đổi luật.
 */
import * as THREE from 'three';
import type { Character } from '../character';
import { ZOMBIES, type SkillKind } from './config';
import type { InfectionMode } from './mode';
import { band, disc, flare, glowMat, ribbons, rnd, shock, smokeMat, Strip } from './morph';

const POOL = 10, PUFFS = 14, TRAIL = 12, TRAILS = 6, TAU = Math.PI * 2;
/** Chớp lúc bật và lúc tắt dần (giây). */
const BURST = 0.55, FADE = 0.25;
/** Kỹ năng có hình bám theo người suốt lúc còn tác dụng. */
const HOLDS: SkillKind[] = ['shield', 'dash', 'rush', 'jump'];
const _c = new THREE.Color(), _w = new THREE.Color(1, 1, 1), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

/** Vòng ở chân của Siêu nhảy: hai vành và các gai chỉ lên. */
function spring() {
  const s = new Strip();
  band(s, 0.5, 0.54, 1.1, 1.1); band(s, 0.54, 0.75, 0.3, 0);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, x = Math.sin(a) * 0.52, z = Math.cos(a) * 0.52, h = i % 2 ? 0.3 : 0.55, tx = Math.cos(a) * 0.03, tz = -Math.sin(a) * 0.03; s.quad([x - tx, 0, z - tz], [x + tx, 0, z + tz], [x * 1.1, h, z * 1.1], [x * 1.1, h, z * 1.1], 0.9, 0.9, 0, 0); }
  return s.build();
}

type Glow = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
interface Fx {
  root: THREE.Group; disc: Glow; wave: Glow; flare: Glow; ribbons: Glow; spring: Glow;
  smoke: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  c: Character | null; kind: SkillKind; hex: THREE.Color; at: number; /** Lúc kỹ năng hết tác dụng (0 = còn). */ off: number; jumps: number; hop: number;
}

export class SkillFx {
  private list: Fx[] = [];
  /** Đuôi sáng sau quả bom đang bay. */
  private trails: { mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; id: number; at: number; pts: number[][] }[] = [];

  constructor(private parent: THREE.Object3D) {
    const ground = disc(), ring = shock(), back = flare(), rib = ribbons(), puff = new THREE.IcosahedronGeometry(0.34, 2), dot = new THREE.OctahedronGeometry(0.07);
    const coil = spring();
    for (let i = 0; i < POOL; i++) {
      const root = new THREE.Group(), glow = (g: THREE.BufferGeometry): Glow => new THREE.Mesh(g, glowMat());
      const f: Fx = { root, disc: glow(ground), wave: glow(ring), flare: glow(back), ribbons: glow(rib), spring: glow(coil),
        smoke: new THREE.InstancedMesh(puff, smokeMat(), PUFFS), c: null, kind: 'shield', hex: new THREE.Color(), at: -9, off: 0, jumps: 0, hop: -9 };
      f.flare.onBeforeRender = (_r, _sc, cam) => { const e = cam.matrixWorld.elements, m = f.flare.matrixWorld, o = m.elements, a = Math.atan2(e[12] - o[12], e[14] - o[14]); m.makeRotationY(a).scale(f.flare.scale).setPosition(root.position); };
      for (const o of [f.smoke, f.disc, f.wave, f.flare, f.ribbons, f.spring]) { o.frustumCulled = false; o.userData.noBulletHoles = true; o.renderOrder = 5; root.add(o); }
      f.wave.position.y = 0.02;
      root.visible = false;
      this.list.push(f);
      parent.add(root);
    }
    for (let i = 0; i < TRAILS; i++) {
      const mesh = new THREE.InstancedMesh(dot, new THREE.MeshBasicMaterial({ fog: false }), TRAIL);
      for (let j = 0; j < TRAIL; j++) mesh.setColorAt(j, _w);
      mesh.frustumCulled = false; mesh.visible = false; mesh.userData.noBulletHoles = true;
      this.trails.push({ mesh, id: 0, at: -9, pts: [] });
      parent.add(mesh);
    }
  }

  /** `c` vừa dùng kỹ năng `kind`. */
  play(c: Character, kind: SkillKind, hex: number, time: number) {
    const f = this.list.find((x) => x.c === c) ?? this.list.reduce((a, b) => (a.at < b.at ? a : b));
    Object.assign(f, { c, kind, at: time, off: 0, jumps: c.jumpCount, hop: -9 });
    f.hex.setHex(hex);
    f.root.position.set(c.pos.x, c.pos.y, c.pos.z);
    f.root.rotation.y = c.yaw;
  }
  clear() { for (const f of this.list) { f.c = null; f.root.visible = false; } for (const t of this.trails) { t.id = 0; t.mesh.visible = false; } }
  get active() { return this.list.filter((f) => f.c).length; }

  /** `eye`: người đang nhìn bằng mắt họ: chỉ thấy hình dưới chân và luồng khói của mình, phần còn lại là lớp phủ màn hình ở infectionHud.ts. `calm`: bật Giảm hiệu ứng. */
  update(m: InfectionMode, time: number, eye: Character | null, calm: boolean, alpha = 1) {
    for (const f of this.list) {
      const c = f.c;
      if (!c) { f.root.visible = false; continue; }
      const el = time - f.at, holds = HOLDS.includes(f.kind);
      if (holds && !f.off && el > 0.05 && !(c.alive && m.isZombie(c) && ZOMBIES[m.slot(c).cls].kind === f.kind && m.rules.skillActive(c.id))) f.off = time;
      const life = f.kind === 'veil' ? 0.8 : BURST;
      if (el < 0 || (holds ? f.off > 0 && time - f.off > FADE : el > life) || (!c.alive && f.kind !== 'veil')) { f.c = null; f.root.visible = false; continue; }
      const mine = c === eye;
      f.root.visible = true;
      const on = holds ? Math.min(1, el / 0.12) * (f.off ? 1 - (time - f.off) / FADE : 1) : 0, k = Math.min(1, el / life), pop = Math.max(0, 1 - el / BURST), veil = f.kind === 'veil', big = ZOMBIES[m.slot(c).cls].look.scale;
      if (!veil) {   // khói Ẩn thân ở lại chỗ cũ
        f.root.position.copy(c.prevPos).lerp(c.pos, alpha);
        const run = c.hSpeed() > 1.5;
        f.root.rotation.y = f.kind === 'dash' && run ? Math.atan2(-c.vel.x, -c.vel.z) : c.yaw;
      }
      const tint = (o: Glow, white: number, power: number) => { o.visible = power > 0.01; o.material.color.copy(f.hex).lerp(_w, white).multiplyScalar(power); };
      tint(f.wave, 0.3, veil || calm ? 0 : 1.7 * pop ** 1.5);
      f.wave.scale.setScalar(0.5 + 1.9 * (1 - pop ** 2));
      tint(f.flare, 0.2, veil || calm || mine ? 0 : 0.75 * pop ** 2);
      f.flare.scale.set(0.9, 0.85 * big[1], 1);
      tint(f.disc, 0.15, veil ? 0 : f.kind === 'jump' ? 0 : 0.55 * on + 0.5 * pop);
      f.disc.scale.setScalar(0.72 * big[0]); f.disc.position.y = 0.025; f.disc.rotation.y = time * 2.2;
      const pulse = 0.82 + 0.18 * Math.sin(time * 19) * Math.sin(time * 7.3);
      tint(f.spring, 0.12 + 0.35 * pop, f.kind === 'jump' ? on * (0.6 + 0.8 * pop) * pulse * (calm ? 0.4 : 1) : 0);
      // Siêu nhảy: mỗi cú bật toả thêm một vòng ở chỗ vừa rời đất
      if (f.kind === 'jump' && c.jumpCount > f.jumps) { f.jumps = c.jumpCount; f.hop = time; }
      const hop = Math.max(0, 1 - (time - f.hop) / 0.45);
      f.spring.position.y = 0.03; f.spring.rotation.y = time * 3; f.spring.scale.set(1 + 0.5 * hop, 1 + 1.6 * hop, 1 + 0.5 * hop);
      if (hop > 0 && !calm) { tint(f.wave, 0.3, 1.6 * hop); f.wave.scale.setScalar(0.5 + 1.6 * (1 - hop)); }
      const wrap = f.kind === 'jump' ? 0.8 * on : f.kind === 'shield' ? 0.6 * on : f.kind === 'smoke' ? 0.8 * pop : 0;
      tint(f.ribbons, 0.15, calm || mine ? 0 : wrap * pulse);
      f.ribbons.scale.set(0.85 * big[0], f.kind === 'jump' ? 0.42 : big[1], 0.85 * big[2]); f.ribbons.rotation.y = time * (f.kind === 'shield' ? 9 : -6); f.ribbons.position.y = 0.05;
      f.smoke.visible = !calm && (veil || f.kind === 'smoke');
      if (f.smoke.visible) {
        f.smoke.material.color.copy(f.hex).multiplyScalar(veil ? 0.16 : mine ? 0.42 : 0.3);
        f.smoke.material.opacity = (mine && !veil ? 0.34 : 0.6) * Math.min(1, el * 14) * (1 - k);
        for (let i = 0; i < PUFFS; i++) {
          // Ẩn thân: khói bung tại chỗ. Phun khói: luồng phụt từ miệng ra trước
          const a = rnd(i, 1) * TAU, out = 1 - (1 - k) ** 2, r = veil ? (0.15 + 0.75 * rnd(i, 3)) * out : mine ? 0.15 + (0.35 + 1.25 * rnd(i, 3)) * out : 0.1 + 0.5 * out * rnd(i, 3);
          if (veil) _p.set(Math.sin(a) * r, 0.2 + (i / PUFFS) * 1.6 + 0.3 * k, Math.cos(a) * r); else _p.set(Math.sin(a) * r, (mine ? 1.15 : 1.45) + Math.cos(a) * r * 0.7 - 0.4 * out, (mine ? -1.1 : -0.4) - 3 * out * (0.3 + 0.7 * rnd(i, 5)));
          f.smoke.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e.set(a, a * 1.7, 0)), _s.setScalar((0.5 + 0.9 * out) * (0.7 + 0.6 * rnd(i, 4)))));
        }
        f.smoke.instanceMatrix.needsUpdate = true;
      }
    }
    this.updateTrails(m, time, calm);
  }

  private updateTrails(m: InfectionMode, time: number, calm: boolean) {
    this.trails.forEach((t, i) => {
      const o = calm ? undefined : m.orbs[i];
      if (!o || (o.boom && time - t.at > 0.25)) { t.mesh.visible = false; if (!o) { t.id = 0; t.pts = []; } return; }
      if (t.id !== o.id) { t.id = o.id; t.pts = []; t.at = -9; }
      if (!o.boom && time - t.at > 0.022) { t.at = time; t.pts.unshift([o.x, o.y, o.z]); t.pts.length = Math.min(t.pts.length, TRAIL); }
      _c.setHex(o.kind === 'impulse' ? ZOMBIES.frenzy.look.glow : ZOMBIES.healer.look.glow);
      t.mesh.visible = t.pts.length > 0; t.mesh.count = t.pts.length;
      t.pts.forEach((p, j) => { const f = 1 - j / TRAIL; t.mesh.setMatrixAt(j, _m.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(time * 5 + j, j, 0)), _s.setScalar(f))); t.mesh.setColorAt(j, _w.copy(_c).multiplyScalar(0.3 + 1.2 * f)); });
      _w.setRGB(1, 1, 1);
      t.mesh.instanceMatrix.needsUpdate = true; t.mesh.instanceColor!.needsUpdate = true;
    });
  }
  dispose() { for (const f of this.list) { f.smoke.dispose(); this.parent.remove(f.root); } for (const t of this.trails) { t.mesh.dispose(); this.parent.remove(t.mesh); } }
}
