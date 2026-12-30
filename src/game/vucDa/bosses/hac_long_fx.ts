import * as THREE from 'three';
import type { DragonModel } from '../models';
import type { BossPose } from '../zodiac';
import { LONG_CUE as cue } from './hac_long_phim';

const { sin, cos, PI, max, min } = Math;
const seed = (n: number) => { const v = sin(n * 91.718 + 3.41) * 4382.73; return v - Math.floor(v); };
const spark = 0xff882d, sun = 0xffc35c;

/** Dải gấm dưới đai và vai, cùng một lưới. Đường viền và chỗ rách theo đúng nếp vải. */
function silk() {
  const P: number[] = [], C: number[] = [], I: number[] = [], c = new THREE.Color();
  const columns = [-1, -0.91, -0.81, -0.73, -0.63, 0, 0.63, 0.73, 0.81, 0.91, 1], n = columns.length;
  for (const s of [-1, 1]) for (let j = 0; j < 4; j++) {
    const shoulder = j < 2, narrow = j % 2, x = shoulder ? 3.47 : 2.31;
    for (let i = 0; i <= 36; i++) for (const [k, v] of columns.entries()) {
      const t = i / 36, u = t - t ** 8 * (0.06 + 0.14 * seed(k + j) + 0.13 * (1 - Math.abs(v)));
      const width = (shoulder ? 0.36 : 0.49) * (narrow ? 0.45 : 1) * (1 - 0.48 * u);
      const w = u * 8 + j * 2.8 + s;
      const h = shoulder ? 9.3 - 4.3 * u + 0.71 * u * narrow : 2.78 + (narrow ? 0.9 : -0.9) * u;
      const a = P.length / 3;
      P.push(s * (x + u * (shoulder ? 4.45 : 6.65) + 0.24 * sin(w) * u),
        h + v * width + u * sin(w) * 0.64, (shoulder ? -1.16 - 1.8 * u : -1.53 - 2.75 * u) + sin(w * 1.36) * 0.6 * u + v * 0.24 * sin(w) + v * v * 0.135);
      const trim = Math.abs(v) === 0.81 || (k === 5 && i % 6 === 2);
      c.setHex(trim ? 0xe09d43 : narrow ? 0x721421 : 0xaf1821).multiplyScalar((0.82 + 0.27 * cos(w)) * (0.45 + 0.7 * min(t * 4, 1)));
      C.push(c.r, c.g, c.b);
      if (i && k) I.push(a - n - 1, a - 1, a, a - n - 1, a, a - n);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setIndex(I); geo.computeVertexNormals();
  const wind = new THREE.Vector2();
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.69 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWind = { value: wind };
    sh.vertexShader = 'uniform vec2 uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float freeEnd = smoothstep(3., 8., abs(position.x));
      float a = uWind.x * 3.8 - abs(position.x) * 1.53 + position.z * .34 + sign(position.x);
      transformed.y += freeEnd * (.52 * sin(a) + .16 * sin(2.4 * a) + .92 * uWind.y);
      transformed.z += freeEnd * .47 * cos(a);
    `);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.noBulletHoles = true;
  return { mesh, wind };
}

/** Một lượt vẽ cho quầng sáng, tia lửa và dung nham bắn. Mọi hạt theo giây phim, không tích phân theo FPS. */
export class DragonFx {
  reduced = false;
  readonly cloth = silk();
  readonly lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vPt;
      varying vec3 vTint;
      void main() {
        vPt = position.xy;
        vec4 center = modelViewMatrix * instanceMatrix[3];
        vTint = instanceColor * smoothstep(1.75, 6., -center.z);
        center.xy += mat2(instanceMatrix) * vPt;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying vec2 vPt;
      varying vec3 vTint;
      void main() {
        float a = max(0., 1. - length(vPt));
        gl_FragColor = vec4(vTint, a * a * a);
        #include <colorspace_fragment>
      }`,
  }), 300);
  private readonly p = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  constructor(private m: DragonModel) {
    m.body.add(this.cloth.mesh);
    this.lights.userData.noBulletHoles = true;
    this.lights.frustumCulled = false;
    this.lights.setColorAt(0, this.color);
    this.lights.count = 0;
  }
  private flare(x: number, y: number, z: number, w: number, h: number, tint: number, energy: number, angle = 0) {
    if (energy <= 0.004 || this.lights.count >= this.lights.instanceMatrix.count) return;
    const c = cos(angle), s = sin(angle), i = this.lights.count++;
    this.matrix.set(w*c, -h*s, 0, x, w*s, h*c, 0, y, 0, 0, 1, z, 0, 0, 0, 1);
    this.lights.setMatrixAt(i, this.matrix);
    this.lights.setColorAt(i, this.color.setHex(tint).multiplyScalar(energy * (this.reduced ? 0.44 : 1)));
  }
  private burst(age: number, x: number, y: number, z: number, well: boolean) {
    if (this.reduced || age < 0 || age > 1.62) return;
    const count = well ? 96 : 52;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, d = seed(i * 2), f = seed(i + 100);
      const t = age - 0.23 * seed(i + 57), life = 0.42 + f * (well ? 0.95 : 0.52);
      if (t <= 0 || t >= life) continue;
      const r = (well ? 4.6 : 0.4) + t * (2 + 5 * d), vy = (well ? 7 : 3.8) + f * 7;
      const size = 0.058 + d * 0.093;
      this.flare(x + r * cos(a), y + t * (vy - 10 * t), z + r * sin(a), size, size * (1 + Math.abs(vy - 20*t) * 0.31),
        i % 2 ? spark : sun, 3.4 * (1 - t / life), -Math.atan2(cos(a) * (2 + 5*d), vy - 20*t));
    }
  }
  /** Lửa lõi trắng loe ra thành hai dải xoắn màu hổ phách. Tắt ngay khi làn hết gây sát thương. */
  breath(from: THREE.Vector3, x: number, z: number, t: number, charge: number, active: boolean) {
    this.flare(from.x, from.y, from.z, 2.3, 2.3, spark, charge * 1.9);
    if (!active) return;
    const n = this.reduced ? 36 : 64;
    for (let i = 0; i < n; i++) {
      const f = (i + (t * 57) % 1) / n, r = 0.19 + 0.91 * f, a = f * 22 - t * 17;
      const px = from.x + (x - from.x) * f, py = from.y * (1 - f) + 0.28 * f, pz = from.z + (z - from.z) * f;
      const size = (0.81 + 1.18 * r) * (1 + 0.16 * sin(a * 2.5));
      this.flare(px, py, pz, size, size, 0xff751a, 1.05);
      if (this.reduced) continue;
      for (const s of [-1, 1]) {
        const width = 0.37 + 0.52 * seed(i);
        this.flare(px + s * r * cos(a), py + s * r * sin(a), pz, width, width, s > 0 ? 0xffdb83 : 0xff500e, 1.65);
      }
    }
    this.flare(x, 0.4, z, 2.7, 1.9, spark, 1.42);
  }
  update(b: BossPose, t: number, ring: THREE.Group, eye: number, open: number, heat: number, mane: number, look: { dish: number; orbit: number; heat: number }) {
    const m = this.m, p = this.p, dead = b.state === 'dead', intro = b.state === 'intro', el = t - b.at;
    this.lights.count = 0;
    this.cloth.wind.set(t, mane);
    if (intro) {
      this.burst(b.introT - cue.rise, 0, 0, -1.6, true);
      for (const [i, h] of m.hands.entries()) this.burst(b.introT - (i ? cue.right : cue.left), h.position.x, 0.46, h.position.z - 1.2, false);
    } else if (dead) {
      this.burst(el - 0.07, 0, 7, -4.5, false);
      this.burst(el - 2.89, 0, 0.3, -1.5, true);
    } else if (b.state === 'shift') { this.burst(el - 0.28, 0, 9, -4.5, false); this.burst(el - 0.34, 0, 6, -2.5, true); }
    if (m.root.visible) {
      for (const s of [-1, 1]) {
        p.set(s * 0.97, 0.7, -2.45).applyMatrix4(m.head.matrix).applyMatrix4(m.body.matrix).applyMatrix4(m.root.matrix);
        this.flare(p.x, p.y, p.z, 0.97, 0.64, 0xff5c09, eye * 0.79, -s * 0.35);
        this.flare(p.x, p.y, p.z, 1.32, 0.066, sun, eye * 0.58);
      }
      p.set(0, 7, -4.19).applyMatrix4(m.body.matrix).applyMatrix4(m.root.matrix);
      this.flare(p.x, p.y, p.z, 4.45, 4.45, spark, open * 0.6);
      this.flare(p.x, p.y, p.z, 4.85, 0.24, sun, open * 0.64);
      if (intro && mane > 0 && b.introT > 5) {
        p.set(0, -1, -3.12).applyMatrix4(m.head.matrix).applyMatrix4(m.body.matrix).applyMatrix4(m.root.matrix);
        this.flare(p.x, p.y, p.z, 1.47, 1.37, spark, 1.27 * mane);
        this.burst(b.introT - cue.roar, p.x, p.y, p.z, false);
      }
    }
    // Pha 2: quầng nóng quanh mắt rồng sau gáy. Pha 3: tia sáng bắn qua kẽ ngực và vệt lửa nối tâm vành ra các lưỡi bay.
    if (look.dish > 0.02) this.flare(ring.position.x, ring.position.y, ring.position.z, 11.5, 11.5, 0xff7a1c, 0.34 * look.dish);
    if (look.heat > 0.02 && !intro && m.root.visible) {
      p.set(0, 7, -4.3).applyMatrix4(m.body.matrix).applyMatrix4(m.root.matrix);
      for (let i = 0; i < 9; i++) this.flare(p.x, p.y, p.z, 0.1 + 0.09 * seed(i + 5), 3.1 + 3.4 * seed(i + 31) + 0.7 * sin(t * 3 + i * 2.2), i % 3 ? sun : 0xfff0c8, 0.62 * look.heat * (0.7 + 0.3 * sin(t * 4.1 + i * 1.7)), i * 0.349 + t * 0.09);
      this.flare(p.x, p.y, p.z, 3.4, 3.4, sun, 0.62 * look.heat);
    }
    if (look.orbit > 0.02) for (let i = 0; i < 12; i++) {
      const a = t * 0.1 + i * 0.5236 + 0.26, r = 8.6 + 1.6 * sin(t * 0.8 + i * 2.6);
      p.set(cos(a) * r, sin(a) * r * (sin(a) < 0 ? 0.62 : 1), 0.6).applyQuaternion(ring.quaternion).add(ring.position);
      this.flare(p.x, p.y, p.z, 0.075, 2.3, i % 2 ? sun : spark, 1.1 * look.orbit * max(0, sin(t * 1.9 + i * 2.3)), PI / 2 - a);
    }
    // Đốm sáng men theo vành, lụi dần sau khi rơi xuống giếng.
    const power = this.reduced ? 0 : dead ? max(0, 1 - el / 5) : heat;
    for (let i = 0; i < 64 && power > 0; i++) {
      const k = (seed(i) + t * (0.22 + seed(i + 71) * 0.12)) % 1, a = i * 2.4 + 0.44 * k;
      const r = 5.9 + 4 * seed(i + 145), w = 0.036 + 0.093 * seed(i + 39);
      p.set(r * cos(a), r * sin(a) + 2 * k, -0.4 - k * 4).applyQuaternion(ring.quaternion).add(ring.position);
      this.flare(p.x, p.y, p.z, w, w * 2.47, i % 2 ? sun : spark, 4 * power * sin(k * PI), a);
    }
    this.lights.instanceMatrix.needsUpdate = this.lights.instanceColor!.needsUpdate = true;
  }
}
