/**
 * Khiên bao quanh người của Hộ Vệ khi bật Q (người dùng 2026-12-28): vòm năng lượng ô lục giác, mặt trời trống đồng ở trước và sau.
 * Một vòm trong cảnh dùng cho cả hai góc nhìn: từ ngoài thấy vỏ khiên, từ trong thì giữa màn hình để trống, ô lục giác sáng dần ra rìa.
 * Bị đánh thì loé và gợn sóng từ phía bị đánh. Khiên sét của Quái Trùm (E) dùng chung vòm này, đổi trống đồng thành tia sét chạy quanh (người dùng 2026-12-29).
 * Chỉ là hình, luật giảm sát thương nằm ở HEROES.guardian.q và SKILL.
 */
import * as THREE from 'three';
import type { Character } from '../character';
import { HEROES, HERO_LOOK, ZOMBIES } from './config';
import type { InfectionMode } from './mode';
import { rnd } from './morph';

/** Mọc lên và tan đi (giây); trước khi hết bấy nhiêu giây thì chập chờn báo; gợn sóng lúc bị đánh (giây). */
export const SHIELD = { open: 0.28, close: 0.35, warn: 0.8, ripple: 0.45, /** Bán trục ngang, dọc và tâm vòm so với bàn chân (m). */ wide: 1.06, tall: 1.3, mid: 1.04, pool: 4 } as const;

/** Mặt cầu đơn vị chia ô lục giác: mỗi đỉnh của khối 20 mặt chia nhỏ là tâm một ô, `bary` cho biết điểm đang ở ô nào và cách mép bao xa. */
function dome() {
  const base = new THREE.IcosahedronGeometry(1, 4), at = base.getAttribute('position'), pos: number[] = [], bary: number[] = [], cell: number[] = [], N = 3, v = new THREE.Vector3();
  const id = (i: number) => rnd(Math.round(at.getX(i) * 500) + Math.round(at.getY(i) * 500) * 7, Math.round(at.getZ(i) * 500));
  for (let i = 0; i < at.count; i += 3) {
    const ids = [id(i), id(i + 1), id(i + 2)], P = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(at, i + j));
    const put = (a: number, b: number) => { const w = [1 - (a + b) / N, a / N, b / N]; v.set(0, 0, 0); P.forEach((p, j) => v.addScaledVector(p, w[j])); v.normalize(); pos.push(v.x, v.y, v.z); bary.push(...w); cell.push(...ids); };
    for (let a = 0; a < N; a++) for (let b = 0; b < N - a; b++) { put(a, b); put(a + 1, b); put(a, b + 1); if (a + b < N - 1) { put(a + 1, b); put(a + 1, b + 1); put(a, b + 1); } }
  }
  base.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('bary', new THREE.Float32BufferAttribute(bary, 3)); g.setAttribute('cell', new THREE.Float32BufferAttribute(cell, 3));
  return g;
}

const VERT = `attribute vec3 bary, cell; uniform vec3 size; varying vec3 vBary, vCell, vDir, vN, vV; varying float vH;
void main() { vBary = bary; vCell = cell; vDir = position; vN = normalMatrix * position; vH = position.y * size.y + size.z; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = p.xyz; gl_Position = projectionMatrix * p; }`;
const FRAG = `uniform float time, grow, fade, inside, gain, storm; uniform vec3 hex, core; uniform vec4 hit; varying vec3 vBary, vCell, vDir, vN, vV; varying float vH;
float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float zig(float x, float s) { return mix(rnd(vec2(floor(x), s)), rnd(vec2(floor(x) + 1.0, s)), fract(x)); }
void main() {
  vec3 dir = normalize(vDir), see = normalize(vV);
  float hi = max(vBary.x, max(vBary.y, vBary.z)), lo = min(vBary.x, min(vBary.y, vBary.z)), e = 2.0 * hi + lo - 1.0;   // 0 ngay mép ô
  float id = hi == vBary.x ? vCell.x : hi == vBary.y ? vCell.y : vCell.z, up = dir.y * 0.5 + 0.5;
  float born = grow * 1.25 - up - 0.14 * id;   // mọc từ chân lên đầu, từng ô một
  if (born < 0.0 || id < fade * 1.05 - 0.05) discard;
  float lead = (1.0 - smoothstep(0.0, 0.14, born)) * step(grow, 0.999);
  float px = fwidth(e), line = 1.0 - smoothstep(0.03, 0.03 + px * 1.6 + 0.025, e), halo = 1.0 - smoothstep(0.0, 0.32, e);
  float beat = 0.5 + 0.5 * sin(time * 2.1 + id * 41.0), rise = up - fract(time * 0.42) * 1.5 + 0.25, scan = exp(-rise * rise * 90.0);
  float rim = pow(1.0 - min(1.0, abs(dot(normalize(vN), see))), 2.2);
  // Mặt trời trống đồng trước ngực và sau lưng (chỉ nhìn từ ngoài)
  float r = acos(min(1.0, abs(dir.z))), ray = abs(fract(atan(dir.y, dir.x) * 14.0 / 6.2832) - 0.5) * 2.0, w = fwidth(r) * 1.2 + 0.004;
  float sun = 1.0 - smoothstep(0.0, w, r - 0.07 - 0.11 * ray), ring = 0.0;
  for (int i = 0; i < 3; i++) ring += 1.0 - smoothstep(0.006, 0.006 + w, abs(r - 0.21 - 0.045 * float(i)));
  float drum = (sun + 0.75 * ring) * (1.0 - inside) * (1.0 - storm), arc = 0.0;
  // Khiên sét: tia điện gãy khúc nhảy quanh vòm, đổi chỗ liên tục
  if (storm > 0.5) {
    float tick = floor(time * 15.0), turn = atan(dir.x, dir.z) / 6.2832 + 0.5;
    for (int i = 0; i < 7; i++) { float f = float(i), at = (f + 0.7 * rnd(vec2(f, tick))) / 7.0 + 0.11 * (zig(dir.y * 6.0, tick + f * 5.0) - 0.5), k = abs(fract(turn - at + 0.5) - 0.5) * 6.2832 * max(0.12, length(dir.xz)); arc += pow(0.011 / (k + 0.011), 1.3) * step(0.32, rnd(vec2(f + 3.0, tick))); }
    arc = min(1.4, arc);
  }
  // Gợn sóng từ chỗ bị đánh
  float ang = acos(clamp(dot(dir, hit.xyz), -1.0, 1.0)), live = 1.0 - hit.w, front = ang - hit.w * 2.6, wave = live * live * (exp(-front * front * 26.0) * (0.35 + line) + 0.8 * (1.0 - smoothstep(0.0, 0.75, ang)));
  float ground = 1.0 - smoothstep(0.0, 0.13, abs(vH - 0.03));
  float outer = 0.02 + 0.5 * rim + line * (0.2 + 0.55 * rim) + halo * 0.05 + 0.07 * beat * beat * (1.0 - halo) + 0.42 * drum + 0.8 * arc;
  outer *= gl_FrontFacing ? 1.0 : 0.38;
  // Từ trong ra: rìa màn hình sáng, giữa để trống cho dễ ngắm
  float side = smoothstep(0.93, 0.56, -see.z), inner = side * mix(line * 0.5 + halo * 0.1 + 0.1 * side + 0.08 * beat, line * 0.34 + 0.03 * side + 0.03 * beat + 0.5 * arc, storm) + 0.035 * line * (1.0 - storm);
  float a = mix(outer, inner, inside) + scan * (0.1 + 0.4 * line) * mix(1.0, side, inside) + wave * mix(0.8, 0.35 + 0.65 * side, inside) + lead * mix(0.9, 0.25 + 0.5 * side, inside) + ground * mix(0.55, 0.3, inside);
  a = min(a, 1.3) * gain;
  vec3 c = mix(hex, core, clamp(line * 0.35 + wave * 0.7 + lead * 0.6 + rim * 0.25 * (1.0 - inside) + 0.7 * arc, 0.0, 1.0));
  gl_FragColor = vec4(c * a, a * 0.42);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface Dome { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; c: Character | null; at: number; /** Lúc khiên tắt (0 = còn). */ off: number; hitAt: number }
const _v = new THREE.Vector3(), white = new THREE.Color(1, 1, 1);

export class HeroShields {
  private list: Dome[] = [];

  constructor(parent: THREE.Object3D) {
    const g = dome();
    for (let i = 0; i < SHIELD.pool; i++) {
      const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, forceSinglePass: true,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,   // cộng sáng nhưng vẫn giữ màu trên nền trời
        uniforms: { time: { value: 0 }, grow: { value: 0 }, fade: { value: 0 }, inside: { value: 0 }, gain: { value: 1 }, storm: { value: 0 }, hex: { value: new THREE.Color() }, core: { value: new THREE.Color() }, hit: { value: new THREE.Vector4(0, 0, 1, 1) }, size: { value: new THREE.Vector3(SHIELD.wide, SHIELD.tall, SHIELD.mid) } },
      }));
      mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.noBulletHoles = true;
      this.list.push({ mesh, c: null, at: -9, off: 0, hitAt: -9 });
      parent.add(mesh);
    }
  }

  /** Đang bật khiên nào: khiên Hộ Vệ, khiên sét của Quái Trùm, hay không có. */
  private up(m: InfectionMode, c: Character): 'guard' | 'storm' | null {
    const s = m.slot(c);
    if (!c.alive) return null;
    if (s.role === 'hero') return HEROES[s.hero!].q.kind === 'guard' && m.rules.skillActive(c.id, 'Q') ? 'guard' : null;
    return m.isZombie(c) && ZOMBIES[s.cls].kind === 'shield' && m.rules.skillActive(c.id) ? 'storm' : null;
  }

  /** Người đang bật khiên bị đánh từ `from`: loé và gợn sóng từ phía đó. */
  hit(c: Character, from: { x: number; z: number }, time: number) {
    const f = this.list.find((x) => x.c === c && !x.off);
    if (!f) return;
    f.hitAt = time;
    _v.set(from.x - c.pos.x, 0, from.z - c.pos.z).normalize().multiplyScalar(0.95).setY(0.3).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -f.mesh.rotation.y).normalize();
    (f.mesh.material.uniforms.hit.value as THREE.Vector4).set(_v.x, _v.y, _v.z, 0);
  }

  /** `eye`: người đang nhìn bằng mắt họ, thấy khiên từ bên trong. `calm`: bật Giảm hiệu ứng (đứng yên, mờ hơn). */
  update(m: InfectionMode, time: number, eye: Character | null, calm: boolean, alpha = 1) {
    for (const c of m.g.chars) if (this.up(m, c) && !this.list.some((x) => x.c === c && !x.off)) {
      const f = this.list.find((x) => x.c === c) ?? this.list.find((x) => !x.c);
      if (f) Object.assign(f, { c, at: time, off: 0, hitAt: -9 });
    }
    for (const f of this.list) {
      const c = f.c;
      if (!c) { f.mesh.visible = false; continue; }
      if (!f.off && !this.up(m, c)) f.off = time;
      if (time < f.at || (f.off && time - f.off > SHIELD.close) || !c.alive) { f.c = null; f.mesh.visible = false; continue; }
      const s = m.slot(c), storm = s.role !== 'hero', u = f.mesh.material.uniforms, inside = c === eye, left = (storm ? s.activeE : s.activeQ) - m.rules.time, S = storm ? ZOMBIES.boss.look.scale : HERO_LOOK.guardian.scale, tall = storm ? S[1] : 1, low = 1 - 0.28 * c.crouchAmt;
      u.storm.value = storm ? 1 : 0; (u.hex.value as THREE.Color).setHex(storm ? ZOMBIES.boss.look.glow : HERO_LOOK.guardian.glow); (u.core.value as THREE.Color).copy(u.hex.value as THREE.Color).lerp(white, 0.65);
      (u.size.value as THREE.Vector3).set(SHIELD.wide * S[0], SHIELD.tall * tall, SHIELD.mid * tall);
      f.mesh.visible = true;
      f.mesh.position.copy(c.prevPos).lerp(c.pos, alpha);
      f.mesh.position.y += SHIELD.mid * tall * low;
      f.mesh.scale.set(SHIELD.wide * S[0], SHIELD.tall * tall * low, SHIELD.wide * S[2]);
      f.mesh.rotation.y = inside ? 0 : c.yaw;   // nhìn từ trong: vòm đứng yên khi quay đầu, cho thấy đang ở trong khiên
      u.time.value = calm ? 0 : time;
      u.grow.value = Math.min(1, (time - f.at) / SHIELD.open);
      u.fade.value = f.off ? (time - f.off) / SHIELD.close : 0;
      u.inside.value = inside ? 1 : 0;
      (u.hit.value as THREE.Vector4).w = Math.min(1, (time - f.hitAt) / SHIELD.ripple);
      u.gain.value = (calm ? 0.55 : 1) * (!f.off && !calm && left < SHIELD.warn ? 0.7 + 0.3 * Math.cos(time * 26) : 1);
    }
  }
  clear() { for (const f of this.list) { f.c = null; f.mesh.visible = false; } }
  get active() { return this.list.filter((f) => f.c).length; }
}
