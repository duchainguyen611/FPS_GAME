import * as THREE from 'three';
import { bump, clamp, rnd, span, TAU, type Rig } from './ngo_khung';
import { HEADS } from './tuat_hinh';

const heads = ['M', 'L', 'R'] as const;

/** Hồ quang riêng của Lôi Khuyển. Các đoạn sét, quầng mắt và tia lửa dùng chung một lệnh vẽ. */
export class TuatFx {
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  // Mỗi vòng có 80 đoạn và 10 nhánh. Phần còn lại dành cho miệng, chớp và tia lửa.
  readonly bolts = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `
      varying vec2 uvArc;
      varying float power;
      varying float spot;
      void main() {
        // Hai cột đầu chứa điểm đầu, điểm cuối, bề rộng và cường độ.
        vec4 a = modelViewMatrix * vec4(instanceMatrix[0].xyz, 1.);
        vec4 b = modelViewMatrix * vec4(instanceMatrix[1].xyz, 1.);
        float w = instanceMatrix[0].w;
        power = instanceMatrix[1].w;
        spot = instanceMatrix[2].x;
        vec2 dir = normalize(b.xy - a.xy + vec2(.00001,0.));
        vec4 p = mix(a, b, .5 + position.x * .5);
        p.xy += w * (vec2(-dir.y,dir.x) * position.y + dir * position.x * mix(.13,1.,spot));
        uvArc = position.xy;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 uvArc;
      varying float power;
      varying float spot;
      void main() {
        float d = mix(abs(uvArc.y), length(uvArc), spot);
        float v = max(0., 1. - d);
        float core = pow(v, 13.);
        vec3 light = mix(vec3(.025,.129,1.), vec3(.68,.96,1.), core);
        gl_FragColor = vec4(light, power * (.62 * v*v*v + core));
        #include <colorspace_fragment>
      }`,
  }), 512);

  constructor(private readonly rig: Rig) {
    const m = this.bolts;
    m.name = 'loiKhuyen'; m.frustumCulled = false; m.visible = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.userData.noBulletHoles = true;
    rig.root.add(m);
  }

  private draw(a: THREE.Vector3, b: THREE.Vector3, w: number, power: number) {
    if (power <= 0.005) return;
    this.matrix.set(a.x, b.x, a === b ? 1 : 0, 0, a.y, b.y, 0, 0, a.z, b.z, 1, 0, w, power, 0, 1);
    this.bolts.setMatrixAt(this.bolts.count++, this.matrix);
  }

  private ring(time: number, y: number, r: number, power: number, seed: number) {
    const { a, b, c } = this, frame = Math.floor(time * 14) + seed;
    for (let i = 0; i <= 80; i++) {
      const t = time * 0.31 + TAU * i / 80, x = Math.cos(t), z = Math.sin(t);
      const d = r + (rnd(frame, i % 80) - 0.5) * 0.125;
      b.set(x * d, y + 0.17 * x - 0.31 * z + 0.105 * rnd(frame, i % 80, 1), -1.57 + z * d);
      if (i) this.draw(a, b, 0.126, power);
      if (i % 8 === 4) {
        this.draw(b, b, 0.538, power * 0.58);
        c.copy(b);
        for (let j = 0; j < 4; j++) {
          a.set(c.x + (rnd(frame, i, j) - 0.5) * 0.4, c.y - 0.126, c.z + z * 0.147);
          this.draw(c, a, 0.056 - j * 0.01, power * (1 - j * 0.21));
          c.copy(a);
        }
      }
      a.copy(b);
    }
  }

  update(t: number, p2: number, p3: number, live: number, open: number, rage: number, intro: number, dead: number) {
    const { a, b, c, bolts, rig } = this, frame = Math.floor(t * 17);
    bolts.count = 0;
    for (const name of heads) {
      const [x, y, z] = HEADS[name], bone = 'head' + name, mid = name === 'M', s = mid ? 1.14 : 0.931;
      const k = live * (mid ? 1 : span(p2, 0.36, 0.88)) * (1 - open * 0.91);
      if (k < 0.01) continue;
      for (const side of [-1, 1]) {
        rig.carry(bone, a.set(x + side * s * 0.425, y + 0.133 * s, z - 0.812 * s), a);
        this.draw(a, a, 0.341 * s, k * 0.84);
      }
      const jaw = clamp(-rig.b['jaw' + name].rotation.x * 1.72);
      rig.carry('jaw' + name, a.set(x, y - 0.24 * s, z - 0.72 * s), a);
      rig.carry(bone, b.set(x, y - 0.24 * s, z - 0.92 * s), b);
      c.lerpVectors(a, b, 0.49);
      this.draw(c, c, (0.64 + rage * 0.24) * s, k * jaw * 1.57);
      for (let i = 1; i <= 7; i++) {
        c.lerpVectors(a, b, i / 7); c.x += (rnd(frame, i) - 0.5) * 0.26;
        c.z += (rnd(frame, i, 2) - 0.5) * 0.16;
        this.draw(a, c, 0.063, jaw * k); a.copy(c);
      }
      if (!mid && p3 < 1) {
        rig.carry(bone, a.set(x, y, z), a);
        this.draw(a, a, 1.91, 0.74 * k * (1 - p3));
      }
    }
    const breakUp = dead < 0 ? 0 : span(dead, 0.23, 1.34);
    const charge = span(p3, 0.12, 1) * (1 - open) * (1 - breakUp);
    if (charge > 0.01) {
      const h = 5.59 + 0.086 * Math.sin(t * 2.8) + 0.71 * rage + 0.64 * breakUp;
      this.ring(t, h, 2.56 * charge, charge, 21);
      this.ring(-t, h + 0.637, 3.46 * charge, 0.91 * charge, 73);
    }
    // Tia lửa lóe dưới bàn chân khi tiếp đất và lúc gục xuống.
    const age = intro >= 0 ? intro - 2.117 : dead - 1.885;
    if (age >= 0 && age < 1.1) {
      for (let i = 0; i < 64; i++) {
        const v = rnd(i, 19) * 4.2 + 1.9, d = age * (rnd(i, 5) * 5 + 1.3), ang = i * 2.4;
        const y = age * (v - 7.7 * age);
        if (y < 0) continue;
        a.set((i % 2 ? 1.21 : -1.21) + Math.cos(ang) * d, y, -1.91 + Math.sin(ang) * d);
        b.copy(a); b.x -= Math.cos(ang) * 0.129; b.y -= (v - 15.4 * age) * 0.052;
        this.draw(a, b, 0.044, 1 - age);
      }
    }
    const flash = intro >= 0 ? bump(intro, 4.79, 5.01, 5.29, 5.81) : 0;
    if (flash > 0) {
      for (const k of [-1, 1]) {
        a.set(k * 1.83, 0.03, -1.1);
        for (let j = 1; j <= 21; j++) {
          b.set(k * (1.72 + j * 0.166 + rnd(frame, j, k) * 0.72), j * 0.49, -0.61 + rnd(frame, j, 4));
          this.draw(a, b, 0.193, flash); a.copy(b);
        }
      }
    }
    bolts.visible = bolts.count > 0;
    if (bolts.visible) bolts.instanceMatrix.needsUpdate = true;
  }
}
