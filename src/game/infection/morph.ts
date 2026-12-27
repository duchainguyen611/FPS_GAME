/**
 * Hiệu ứng biến hình của Đại Dịch (người dùng 2026-12-25; nâng hình theo bộ zip 2026-12-26): người → quái vật, quái vật → chủng khác, người → Hero.
 * Chung một ngôn ngữ hình: đĩa sáng nhiều vòng dưới chân, ba dải ruy băng xoắn quanh thân, mảnh pha lê hình thoi, chớp sáng ở {@link FLASH}.
 * Quái vật: khói đen trùm kín thân, ruy băng xoáy xuống, tới chớp thì pha lê bung ra. Chủng khác: gọn hơn, khói mỏng.
 * Hero: không khói, pha lê bay vào ráp quanh người, ruy băng xoáy lên, tới chớp thì vòng sáng toả ra.
 * Chỉ là hình, không đổi luật. Người đang nhìn bằng chính mắt mình thì dùng lớp phủ màn hình ở infectionHud.ts.
 */
import * as THREE from 'three';
import type { Character } from '../character';
import { MORPH } from './config';

export type MorphKind = 'infect' | 'form' | 'hero';

/** Lúc chớp sáng nhất (phần của cả hiệu ứng) và độ gắt của chớp. */
const FLASH = 0.47, SHARP = 150;
const TAU = Math.PI * 2;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _w = new THREE.Color(1, 1, 1);
export const glowMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
/** Khói: mép từng cụm mờ dần theo góc nhìn nên nhìn ra làn khói, không ra quả bóng. */
export function smokeMat() {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFace;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFace = abs(dot(normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * position), normalize(mvPosition.xyz)));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFace;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a *= smoothstep(0.12, 0.95, vFace);\n#include <opaque_fragment>');
  };
  return m;
}
/** Số lẻ cố định 0..1 theo thứ tự, để mỗi mảnh một hướng mà không cần nhớ. */
export const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** Gom tam giác có độ sáng từng đỉnh thành một hình. */
export class Strip {
  v: number[] = [];
  c: number[] = [];
  quad(a: number[], b: number[], d: number[], e: number[], ka: number, kb: number, kd: number, ke: number) { for (const [x, k] of [[a, ka], [b, kb], [d, kd], [a, ka], [d, kd], [e, ke]] as [number[], number][]) { this.v.push(...x); this.c.push(k, k, k); } }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.v, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
/** Vành phẳng trên đất từ góc a0 tới a1, mép trong / ngoài sáng khác nhau. */
export function band(s: Strip, r0: number, r1: number, k0: number, k1: number, a0 = 0, a1 = TAU, n = 72) {
  const at = (r: number, j: number) => { const a = a0 + ((a1 - a0) * j) / n; return [Math.sin(a) * r, 0, Math.cos(a) * r]; };
  for (let i = 0; i < n; i++) s.quad(at(r0, i), at(r0, i + 1), at(r1, i + 1), at(r1, i), k0, k0, k1, k1);
}
/** Đĩa sáng dưới chân: vành dày viền sáng, vành trong, hai vành mảnh đứt quãng và vạch chia ở ngoài. Bán kính vành dày = 1. */
export function disc() {
  const s = new Strip();
  band(s, 0.93, 0.985, 0.55, 1); band(s, 0.985, 1, 1.5, 1.5);
  band(s, 0.8, 0.835, 0.75, 0.75); band(s, 0.45, 0.8, 0, 0.16);
  for (let i = 0; i < 3; i++) band(s, 1.12, 1.13, 0.6, 0.6, (i / 3) * TAU, (i / 3) * TAU + 1.55, 28);
  for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU, long = i % 3 === 0; band(s, 1.045, long ? 1.095 : 1.07, long ? 0.9 : 0.5, long ? 0.9 : 0.5, a, a + (long ? 0.03 : 0.018), 1); }
  return s.build();
}
/** Vành mảnh để toả rộng ra lúc chớp. */
export function shock() { const s = new Strip(); band(s, 0.72, 0.965, 0, 0.35); band(s, 0.965, 1, 1, 1); return s.build(); }
/** Ba dải ruy băng quanh thân, nhọn hai đầu; giữa dải sáng, hai mép tối dần cho thấy rõ nét dải. */
export function ribbons() {
  const s = new Strip(), n = 56, turn = TAU * 0.72, half = 0.05;
  for (let b = 0; b < 3; b++) for (let i = 0; i < n; i++) {
    const at = (j: number, up: number) => { const k = j / n, a = (b * TAU) / 3 + k * turn, r = 0.8 + 0.06 * Math.sin(k * 9 + b); return [Math.sin(a) * r, k * 1.75 + up * half * Math.sin(k * Math.PI) ** 0.7, Math.cos(a) * r]; };
    const e0 = Math.min(1, Math.sin((i / n) * Math.PI) * 2.2), e1 = Math.min(1, Math.sin(((i + 1) / n) * Math.PI) * 2.2);
    s.quad(at(i, -1), at(i + 1, -1), at(i + 1, 0.55), at(i, 0.55), e0 * 0.42, e1 * 0.42, e1 * 0.62, e0 * 0.62);
    s.quad(at(i, 0.55), at(i + 1, 0.55), at(i + 1, 1), at(i, 1), e0 * 1.25, e1 * 1.25, e1 * 1.25, e0 * 1.25);   // gờ sáng một mép
  }
  return s.build();
}
/** Quầng sáng đứng sau lưng, sáng giữa tắt dần ra mép; quay quanh trục đứng theo máy ảnh. */
export function flare() {
  const s = new Strip(), nx = 12, ny = 14, w = 1.15, h = 3;
  const at = (i: number, j: number) => [(i / nx - 0.5) * 2 * w, (j / ny) * h, 0], k = (i: number, j: number) => { const x = (i / nx - 0.5) * 2, y = (j / ny - 0.36) / 0.62; return Math.max(0, 1 - Math.hypot(x, y)) ** 2; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) s.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), k(i, j), k(i + 1, j), k(i + 1, j + 1), k(i, j + 1));
  return s.build();
}

type Glow = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
interface Fx {
  root: THREE.Group; disc: Glow; shock: Glow; hoop: Glow; ribbons: Glow; flare: Glow;
  smoke: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  shards: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  c: Character | null; kind: MorphKind; hex: THREE.Color; at: number;
}

/** Kho hiệu ứng dùng lại: hết chỗ thì lấy cái cũ nhất. */
export class Morphs {
  private list: Fx[] = [];

  constructor(private parent: THREE.Object3D) {
    const ground = disc(), wave = shock(), rib = ribbons(), back = flare(), puff = new THREE.IcosahedronGeometry(0.34, 2), gem = new THREE.OctahedronGeometry(1).scale(0.034, 0.1, 0.034);
    for (let i = 0; i < MORPH.pool; i++) {
      const root = new THREE.Group(), glow = (g: THREE.BufferGeometry): Glow => new THREE.Mesh(g, glowMat()), fx: Fx = {
        root, disc: glow(ground), shock: glow(wave), hoop: glow(wave), ribbons: glow(rib), flare: glow(back),
        smoke: new THREE.InstancedMesh(puff, smokeMat(), MORPH.puffs),
        shards: new THREE.InstancedMesh(gem, new THREE.MeshBasicMaterial({ fog: false }), MORPH.shards),
        c: null, kind: 'infect', hex: new THREE.Color(), at: -9,
      };
      // Quầng sáng đứng luôn quay mặt về máy ảnh, chỉ quanh trục đứng
      fx.flare.onBeforeRender = (_r, _sc, cam) => { const e = cam.matrixWorld.elements, m = fx.flare.matrixWorld, o = m.elements, a = Math.atan2(e[12] - o[12], e[14] - o[14]); m.makeRotationY(a).scale(fx.flare.scale).setPosition(root.position); };
      for (const o of [fx.smoke, fx.shards, fx.disc, fx.shock, fx.hoop, fx.ribbons, fx.flare]) { o.frustumCulled = false; o.userData.noBulletHoles = true; root.add(o); }
      fx.flare.renderOrder = 3; fx.smoke.renderOrder = 4; fx.disc.renderOrder = fx.shock.renderOrder = fx.hoop.renderOrder = fx.ribbons.renderOrder = 5;
      fx.shock.position.y = 0.015;
      for (let j = 0; j < MORPH.shards; j++) fx.shards.setColorAt(j, _w);   // có màu từng mảnh ngay từ đầu để shader được biên dịch sẵn lúc vào trận
      root.visible = false;
      this.list.push(fx);
      parent.add(root);
    }
  }

  /** Bật hiệu ứng quanh `c`; đang có của chính người đó thì chạy lại từ đầu. */
  play(c: Character, kind: MorphKind, hex: number, time: number) {
    const f = this.list.find((x) => x.c === c) ?? this.list.reduce((a, b) => (a.at < b.at ? a : b));
    f.c = c; f.kind = kind; f.at = time;
    f.hex.setHex(hex);
    for (let i = 0; i < MORPH.shards; i++) f.shards.setColorAt(i, _c.copy(f.hex).lerp(_w, i % 4 ? 0.06 : 0.75).multiplyScalar(kind === 'hero' ? 1.7 : 1.35));   // cứ bốn mảnh một mảnh gần trắng
    f.shards.instanceColor!.needsUpdate = true;
  }
  /** Vòng mới: bỏ hết. */
  clear() { for (const f of this.list) { f.c = null; f.at = -9; f.root.visible = false; } }

  /** `eye`: người đang được nhìn bằng mắt họ, không vẽ hiệu ứng trùm lên ống kính. */
  update(time: number, eye: Character | null) {
    for (const f of this.list) {
      const c = f.c, k = (time - f.at) / MORPH.seconds[f.kind], on = !!c && k >= 0 && k < 1;
      if (!on) f.c = null;
      f.root.visible = on && c !== eye;
      if (!f.root.visible) continue;
      const hero = f.kind === 'hero', big = f.kind === 'form' ? 0.82 : 1, dir = hero ? 1 : -1;
      /** Đậm dần rồi tan; chớp nhọn ở FLASH; phần sau chớp chạy 0 → 1. */
      const power = Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 0.68, flash = Math.exp(-((k - FLASH) ** 2) * SHARP), after = Math.max(0, (k - FLASH) / (1 - FLASH)), burst = 1 - (1 - after) ** 3;
      f.root.position.set(c!.pos.x, c!.pos.y + 0.025, c!.pos.z);
      f.disc.scale.setScalar(big * (0.55 + 0.45 * Math.min(1, k * 5) + 0.06 * flash));
      f.disc.rotation.y = dir * time * 1.4;
      f.disc.material.color.copy(f.hex).lerp(_w, 0.12 + 0.3 * flash).multiplyScalar(power * 0.95 + flash * 0.7);
      f.shock.visible = after > 0;
      f.shock.scale.setScalar(big * (0.7 + 1.5 * burst));
      f.shock.material.color.copy(f.hex).lerp(_w, 0.25).multiplyScalar(1.5 * (1 - after) ** 2);
      // Vòng mảnh quét dọc thân: Hero từ chân lên, quái vật từ đầu xuống
      const lift = hero ? k : 1 - k;
      f.hoop.position.y = 0.1 + 1.9 * lift;
      f.hoop.scale.setScalar(big * (0.62 + 0.12 * flash));
      f.hoop.material.color.copy(f.hex).lerp(_w, 0.2).multiplyScalar(0.7 * power);
      f.ribbons.rotation.y = dir * k * 7;
      f.ribbons.position.y = 0.12 + 0.3 * lift;
      f.ribbons.scale.set(big * (1.08 - 0.22 * k + 0.2 * flash), 1, big * (1.08 - 0.22 * k + 0.2 * flash));
      f.ribbons.material.color.copy(f.hex).lerp(_w, 0.06 + 0.25 * flash).multiplyScalar(1.15 * power + 0.6 * flash);
      f.flare.scale.set(big * (0.75 + 0.3 * flash), big * (0.85 + 0.15 * flash), 1);
      f.flare.material.color.copy(f.hex).lerp(_w, 0.15).multiplyScalar((hero ? 0.3 : 0.1) * power + (hero ? 1.05 : 0.6) * flash);
      // Khói: trùm kín thân lúc giữa chừng rồi tan (Hero chỉ có ánh sáng)
      f.smoke.visible = !hero;
      if (!hero) {
        f.smoke.material.color.setRGB(0.012, 0.012, 0.016).lerp(_c.copy(f.hex).multiplyScalar(0.05), 0.16);
        f.smoke.material.opacity = (f.kind === 'form' ? 0.55 : 0.85) * Math.min(1, k * 6) * Math.min(1, (1 - k) * 2);
        for (let i = 0; i < MORPH.puffs; i++) {
          const a = rnd(i, 1) * TAU + k * (4 + 3 * rnd(i, 2)), r = big * (0.12 + 0.3 * rnd(i, 3) + 0.45 * burst), s = big * (0.9 + 0.7 * rnd(i, 4)) * (0.5 + 0.7 * Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5));
          f.smoke.setMatrixAt(i, _m.compose(_p.set(Math.sin(a) * r, 0.12 + (i / MORPH.puffs) * 1.72 + 0.35 * k, Math.cos(a) * r), _q.setFromEuler(_e.set(a, a * 1.7, 0)), _s.setScalar(s)));
        }
        f.smoke.instanceMatrix.needsUpdate = true;
      }
      // Pha lê: Hero thì từ xa bay vào ráp quanh người rồi loé tan; quái vật thì lượn sát thân rồi bung ra lúc chớp
      for (let i = 0; i < MORPH.shards; i++) {
        const y0 = 0.15 + rnd(i, 6) * 1.9, late = rnd(i, 7), a = i * 2.39996 + dir * k * (2.2 + 1.6 * late);
        const come = Math.min(1, k / (FLASH * (0.7 + 0.3 * late))), r = hero ? 0.34 + 1.75 * (1 - come) ** 2 + 0.5 * burst : 0.42 + 0.14 * late + burst * (0.75 + 1.1 * rnd(i, 8));
        const y = hero ? y0 + 0.25 * (1 - come) + 0.35 * burst : y0 + burst * (0.5 * late - 0.9 * after * after);
        const s = (0.55 + 1.15 * rnd(i, 9) ** 2) * Math.min(1, k * 7) * Math.min(1, (1 - k) * 2.6);
        f.shards.setMatrixAt(i, _m.compose(_p.set(Math.sin(a) * r, Math.max(0.04, y), Math.cos(a) * r), _q.setFromEuler(_e.set(hero ? 0.25 : 0.5 + burst * 3 * late, a, dir * (0.3 + burst * 2.4 * late), 'YXZ')), _s.set(s, s * (hero ? 1.5 : 1.1), s)));
      }
      f.shards.instanceMatrix.needsUpdate = true;
    }
  }
  /** Đang có hiệu ứng nào chạy (cho kiểm thử). */
  get active() { return this.list.filter((f) => f.c).length; }
  dispose() { for (const f of this.list) { f.smoke.dispose(); f.shards.dispose(); this.parent.remove(f.root); } }
}
