import * as THREE from 'three';
import type { BossKind } from './zodiac';

/** Chất của luồng phun và khói theo boss: lõi, thân, rìa; `solid` 0 = chỉ sáng (lửa, điện), 1 = che nền (bụi, khói); `rise`: trọng lực (âm: bay lên). */
interface Look { core: number; body: number; edge: number; solid: number; rise: number; grain: number }
const LOOK: Partial<Record<BossKind, Look>> = {
  ngo: { core: 0xffe2a0, body: 0xff6a14, edge: 0x6a1604, solid: 0.12, rise: -1.6, grain: 1 },
  hac_long_dia_tam: { core: 0xffdc90, body: 0xff7420, edge: 0x5a1406, solid: 0.15, rise: -1.4, grain: 1 },
  dau: { core: 0xfff4cc, body: 0xffb428, edge: 0xa84a08, solid: 0.1, rise: -1.2, grain: 0.9 },
  ti_snake: { core: 0xd2f47a, body: 0x5aa824, edge: 0x173f16, solid: 0.72, rise: 0.8, grain: 0.8 },
  mui: { core: 0xdaf2ff, body: 0x86c4e8, edge: 0x3f7396, solid: 0.72, rise: 0.6, grain: 0.7 },
  than: { core: 0xffe29a, body: 0xc88a28, edge: 0x5a3e1c, solid: 0.62, rise: 0.4, grain: 1 },
  tuat: { core: 0xe8fbff, body: 0x4a90ff, edge: 0x14246a, solid: 0.1, rise: -0.4, grain: 1.1 },
  mao: { core: 0xf4ecff, body: 0xa07cff, edge: 0x3c2470, solid: 0.2, rise: -0.4, grain: 0.8 },
  ty_rat: { core: 0xd8ffe8, body: 0x48d098, edge: 0x1c4a3a, solid: 0.3, rise: -0.5, grain: 0.9 },
};
/** Bụi đất cho boss nặng (trâu, hổ, lợn) và cho mọi cú dậm; hơi nước cho van xả và cú trồi khỏi nước. */
const STEAM: Look = { core: 0xb9c6ca, body: 0x93a3a8, edge: 0x5f7077, solid: 0.8, rise: -0.5, grain: 0.6 };
const DUST: Look = { core: 0xcabba0, body: 0x8f8270, edge: 0x4a4238, solid: 0.85, rise: 0.5, grain: 1 };
/** Chất dùng cho hiệu ứng chiêu, không gắn với boss nào. */
const EXTRA = {
  dust: DUST, steam: STEAM,
  fire: { core: 0xffdc90, body: 0xff6a14, edge: 0x5a1406, solid: 0.12, rise: -2.2, grain: 1 },
  smoke: { core: 0x5a5048, body: 0x342e2b, edge: 0x171514, solid: 0.8, rise: -0.9, grain: 1 },
  snow: { core: 0xffffff, body: 0xc8e6f8, edge: 0x7fb2d6, solid: 0.6, rise: 0.8, grain: 0.7 },
  soul: { core: 0xe0fff0, body: 0x3fd89a, edge: 0x0c3a30, solid: 0.16, rise: -1.5, grain: 1 },
  pollen: { core: 0xff9a90, body: 0xc23a40, edge: 0x4a1014, solid: 0.45, rise: -0.15, grain: 0.7 },
  coal: { core: 0xffa850, body: 0x6b3a1c, edge: 0x1c1613, solid: 0.7, rise: -0.6, grain: 1 },
} satisfies Record<string, Look>;
const MAX = 720, WIDE = 12;
export type Puff = BossKind | keyof typeof EXTRA;
const lookOf = (k: Puff): Look => (EXTRA as Record<string, Look>)[k] ?? LOOK[k as BossKind] ?? DUST;

/** Hạt mềm của boss: luồng phun, bụi dậm, khói đổi pha và gục. Một lệnh vẽ; quỹ đạo tính trên card đồ họa, chỉ ghi bộ nhớ lúc sinh hạt. */
export class Breath {
  private readonly data = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * WIDE), WIDE);
  private readonly tint = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * WIDE), WIDE);
  private readonly mat: THREE.ShaderMaterial;
  readonly mesh: THREE.Mesh;
  private next = 0; private until = -1; private owed = 0; private readonly c = new THREE.Color();

  constructor() {
    const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 2); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.instanceCount = MAX;
    const at = (n: string, b: THREE.InstancedInterleavedBuffer, i: number) => { b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4)); };
    // aPos: gốc + lúc sinh; aVel: vận tốc + tuổi thọ; aSize: cỡ đầu, cỡ cuối, trọng lực, hạt giống
    at('aPos', this.data, 0); at('aVel', this.data, 1); at('aSize', this.data, 2); at('aCore', this.tint, 0); at('aBody', this.tint, 1); at('aEdge', this.tint, 2);
    for (let i = 0; i < MAX; i++) this.data.array[i * WIDE + 3] = -99;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uTime: { value: 0 }, uFloor: { value: 0 } },
      vertexShader: `
        attribute vec4 aPos, aVel, aSize, aCore, aBody, aEdge;
        uniform float uTime, uFloor;
        varying vec2 vUv; varying vec4 vCore; varying vec4 vBody; varying vec3 vEdge; varying float vAge, vSeed, vFade;
        void main() {
          float age = (uTime - aPos.w) / aVel.w;
          vUv = position.xy; vAge = age; vSeed = aSize.w; vCore = aCore; vBody = aBody; vEdge = aEdge.rgb;
          if (age <= 0. || age >= 1.) { gl_Position = vec4(2., 2., 2., 1.); vFade = 0.; return; }
          float t = age * aVel.w, k = 2.4, s = mix(aSize.x, aSize.y, 1. - pow(1. - age, 2.2)), a = aSize.w * 6.28 + (aSize.w - .5) * 2.6 * t;
          vec3 p = aPos.xyz + aVel.xyz * (1. - exp(-k * t)) / k; p.y -= .5 * aSize.z * t * t;
          p.y = max(p.y, uFloor + s * .34);
          vec4 v = viewMatrix * vec4(p, 1.);
          vec2 d = (viewMatrix * vec4(aVel.xyz, 0.)).xy; float m = length(d), e = 1. + min(1.1, m * .05) * (1. - age); d = m > .01 ? d / m : vec2(1., 0.);
          vec2 o = mat2(cos(a), -sin(a), sin(a), cos(a)) * position.xy * s; v.xy += o + d * dot(o, d) * (e - 1.);
          // Sát mặt người chơi thì tan, không trùm kín màn hình
          vFade = smoothstep(.9, 3.4, -v.z);
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `
        varying vec2 vUv; varying vec4 vCore; varying vec4 vBody; varying vec3 vEdge; varying float vAge, vSeed, vFade;
        float h(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        void main() {
          float r = length(vUv); if (r > 1.) discard;
          vec2 q = vUv * 2.1 + vSeed * 37.;
          float w = n(q + vAge * 1.3) * .62 + n(q * 2.3 - vAge * 2.1) * .38;
          // Ăn mòn dần từ rìa vào: tan thành sợi chứ không mờ đều
          float body = smoothstep(vAge * .8 + r * .72 - .12, vAge * .8 + r * .72 + .34, w * vCore.a + (1. - vCore.a) * .5 + .18);
          float a = body * (1. - r * r) * smoothstep(0., .1, vAge) * (1. - smoothstep(.62, 1., vAge)) * vFade;
          float hot = clamp((1. - vAge * 1.25) * (1.05 - r) * (.25 + w * 1.15), 0., 1.);
          vec3 c = mix(vEdge, vBody.rgb, smoothstep(.02, .42, hot)); c = mix(c, vCore.rgb, smoothstep(.48, .9, hot));
          float glow = 1. - vBody.a;
          gl_FragColor = vec4(c * a * (.72 + glow * .75 * hot), a * vBody.a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'hoiBoss'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.userData.noBulletHoles = true;
  }

  private put(t: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, k: Look) {
    const i = this.next, o = i * WIDE, d = this.data.array, q = this.tint.array; this.next = (i + 1) % MAX; this.until = Math.max(this.until, t + life);
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = t; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = k.rise; d[o + 11] = Math.random();
    for (const [j, hex, w] of [[0, k.core, k.grain], [4, k.body, k.solid], [8, k.edge, 0]] as const) { this.c.setHex(hex); q[o + j] = this.c.r; q[o + j + 1] = this.c.g; q[o + j + 2] = this.c.b; q[o + j + 3] = w; }
    for (const b of [this.data, this.tint]) { b.addUpdateRange(o, WIDE); b.needsUpdate = true; }
  }

  /** Luồng phun từ miệng `from` tới `to`, gọi mỗi khung lúc chiêu đang nổ; số hạt theo thời gian nên máy nhanh hay chậm đều dày như nhau. */
  jet(boss: BossKind, from: THREE.Vector3, to: { x: number; y: number; z: number }, t: number, dt: number, thin: boolean) {
    const k = lookOf(boss), dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz) || 1; this.owed = Math.min(34, this.owed + dt * (thin ? 130 : 330));
    for (; this.owed >= 1; this.owed--) {
      const f = Math.random() ** 0.8 * 0.92, w = 0.1 + f * len * 0.055, v = (9 + 6 * Math.random()) / len, r = () => (Math.random() - 0.5) * 2;
      this.put(t, from.x + dx * f + r() * w, from.y + dy * f + r() * w * 0.7, from.z + dz * f + r() * w, dx * v + r(), dy * v + r(), dz * v + r(), 0.32 + Math.random() * 0.34, 0.2 + 0.3 * f, 0.5 + 1.15 * f + 0.4 * Math.random(), k);
    }
  }
  /** Cụm khói bung quanh một điểm; `dir`: vận tốc chung của cả cụm. */
  puff(what: Puff, x: number, y: number, z: number, t: number, n: number, speed: number, size: number, life: number, dir?: { x: number; y: number; z: number }) {
    const k = lookOf(what);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (0.35 + 0.65 * Math.random()); this.put(t, x + Math.cos(a) * size * 0.4, y + (Math.random() - 0.3) * size * 0.5, z + Math.sin(a) * size * 0.4, Math.cos(a) * v + (dir?.x ?? 0), v * (0.15 + 0.5 * Math.random()) + (dir?.y ?? 0), Math.sin(a) * v + (dir?.z ?? 0), life * (0.7 + 0.6 * Math.random()), size * 0.35, size * (0.8 + 0.5 * Math.random()), k); }
  }
  /** `warm`: đang nạp hình lúc màn chờ còn che, vẽ ép để card dịch sẵn shader. */
  update(t: number, floor: number, warm: boolean) { this.mat.uniforms.uTime.value = t; this.mat.uniforms.uFloor.value = floor; this.mesh.visible = warm || t < this.until; }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
