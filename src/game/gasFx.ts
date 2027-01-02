import * as THREE from 'three';
import { FLAME_SHEET, flameNoise, PREMULTIPLIED } from '../world/flame';

/**
 * Bộ vẽ khói, lửa, bụi, cầu lửa, tia lửa của lựu đạn và bom (2026-12-31, thay khói bằng quả cầu, lửa bằng hình nón, nổ bằng hạt vuông).
 * Mọi thứ nằm trong MỘT lưới nhân bản, một vật liệu, một lệnh vẽ, luôn có sẵn trong cảnh nên shader được biên dịch từ lúc vào trận.
 * Mỗi khung: `begin` → các hệ ghi mảnh hình (puff, flame, glow, streak, ground, veil) → `flush` xếp từ xa tới gần rồi gửi lên card.
 * Cụm khói / cầu lửa là tấm luôn quay về người nhìn, nhiễu bào mép và tạo khối; nắng, trời lấy từ đèn của bản đồ ({@link GasFx.setLight}).
 */
export const GAS = {
  /** Số mảnh tối đa một khung (thừa thì bỏ mảnh ghi sau). */
  cap: 1100,
  /** Lửa: màu gốc (đậm; chỗ nóng quá ngưỡng thì phim tự ngả vàng, trắng) và độ sáng tấm lửa. */
  hue: [1, 0.3, 0.045] as const, flame: 0.85,
  /** Làm mờ vân khói (bậc ảnh thu nhỏ): lớn thì khói trơn, mềm. */
  blur: 2.2,
  /** Ánh trời trong khói: nhân (khói tán xạ nhiều lần nên chỗ râm không tối bằng tường) và phần khử màu xanh. */
  sky: 1.55, grey: 0.65,
  /** Đứng trong khói: hai lớp mờ cách mắt chừng này (m), độ đục mỗi mét đường nhìn. */
  veil: [0.75, 1.9] as const, veilK: 1.25,
};

/** Loại mảnh: khói / cầu lửa, tấm lửa, quầng sáng, tia lửa kéo dài, vệt trên mặt đất, lớp mờ khi đứng trong khói. */
const PUFF = 0, FLAME = 1, GLOW = 2, STREAK = 3, GROUND = 4, VEIL = 5;

const VS = /* glsl */ `
attribute vec4 aP, aS, aC, aF;   // aP: chỗ, hạt giống · aS: rộng, cao, loại, độ cao mặt đất · aC: màu, độ đậm · aF: riêng từng loại
varying vec2 vUv; varying vec4 vC, vF; varying vec4 vK; varying vec3 vW;
#include <fog_pars_vertex>
void main() {
  float kind = aS.z; vec2 q = position.xy; vec3 p = aP.xyz;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vUv = q; vC = aC; vF = aF; vK = vec4(kind, aP.w, aS.w, aS.x / max(aS.y, 1e-3));
  if (kind < 0.5) {
    float d = length(cameraPosition - p);
    p += right * q.x * aS.x + up * q.y * aS.y;
    vC.a *= smoothstep(0.25, 0.85, d / aS.x);   // mắt nằm trong cụm khói: cụm đó tan, không thành tấm phẳng trước mặt
    vF.w = aF.w;
  } else if (kind < 1.5) {
    // Tấm lửa đứng, quay về người nhìn quanh trục đứng
    vec2 c = cameraPosition.xz - p.xz; c /= max(length(c), 1e-3);
    vUv.y = q.y * 0.5 + 0.5;
    p += vec3(c.y, 0.0, -c.x) * q.x * aS.x * 0.5 + vec3(aF.y, 1.0, aF.z) * vUv.y * aS.y;
    vC.a *= smoothstep(0.3, 1.1, length(cameraPosition.xz - aP.xz));
  } else if (kind < 2.5) {
    p += (right * q.x + up * q.y) * aS.x + normalize(cameraPosition - p) * aS.y;
  } else if (kind < 3.5) {
    vec3 ax = normalize(aF.xyz), sd = cross(ax, cameraPosition - p); sd /= max(length(sd), 1e-4);
    float w = aS.x + 0.0009 * length(cameraPosition - p);   // xa vẫn còn thấy, không răng cưa
    p += sd * q.x * w + ax * q.y * aS.y;
  } else if (kind < 4.5) {
    float c = cos(aF.w), s = sin(aF.w);
    p += vec3(q.x * c - q.y * s, 0.0, q.x * s + q.y * c) * aS.x;
  } else {
    vec3 fw = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    p = cameraPosition + (fw + (right * q.x + up * q.y) * 2.4) * aF.x;
    vC = aC; vF = vec4(aP.xyz, aS.x); vK.w = aF.y;
  }
  vW = p;
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FS = /* glsl */ `
uniform sampler2D uNoise; uniform float uTime, uLite, uFlame; uniform vec3 uSun, uSunDir, uSky, uGround, uHue;
varying vec2 vUv; varying vec4 vC, vF; varying vec4 vK; varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
${FLAME_SHEET}
/** Màu nóng sáng theo nhiệt: đỏ sẫm → cam → vàng → trắng. */
vec3 hotCol(float T) { float h = max(T - 0.5, 0.0); return uHue * (T * T * 1.9) + vec3(1.0, 0.52, 0.16) * h * h * 7.0; }
void main() {
  float kind = vK.x, s = vK.y, t = uTime, a = 0.0; vec3 col = vec3(0.0);
  bool lit = true;
  if (kind < 0.5) {
    // ── Cụm khói / cầu lửa. vF: nhiệt, độ bào mòn, phần nắng chiếu tới, góc xoay
    float r2 = dot(vUv, vUv); if (r2 >= 1.0) discard;
    float c = cos(vF.w), sn = sin(vF.w); mat2 R = mat2(c, sn, -sn, c);
    vec2 q = R * vUv, o = vec2(s * 0.731, s * 0.417);
    // Nét của game: khói đọc bản ảnh nhiễu đã làm mờ → cụm tròn mềm, ít vân; cầu lửa giữ nhiều vân hơn cho lưỡi lửa rõ
    float bl = vF.x > 0.02 ? 0.9 : uBlur;
    vec4 n1 = texture2D(uNoise, q * 0.115 + o + vec2(t * 0.004, -t * 0.007), bl);
    vec2 q2 = q * 0.24 + o * 1.7 + (n1.rg - 0.5) * 0.10 - vec2(0.0, t * 0.011);
    vec4 n2 = texture2D(uNoise, q2, bl);
    float n = n1.r * 0.56 + n2.g * 0.32 + n2.b * 0.12, z = sqrt(1.0 - r2);
    float d = z * 1.1 + (n - 0.5) * 1.7 - vF.y;
    a = smoothstep(0.0, vF.x > 0.02 ? 0.7 : 0.95, d) * smoothstep(1.0, 0.72, r2) * vC.a * smoothstep(0.0, 0.26, vW.y - vK.z);
    if (a < 0.004) discard;
    // Khối: pháp tuyến hình cầu lồi lõm theo nhiễu; thêm một lần đọc nhiễu lệch về phía nắng cho gờ sáng, khe tối
    vec3 sv = (viewMatrix * vec4(uSunDir, 0.0)).xyz, N = normalize(vec3(vUv + (n2.rb - 0.5) * 0.4, z * 0.8 + 0.3));
    float rel = uLite > 0.5 ? (n - 0.5) * 0.4 : (n2.g - texture2D(uNoise, q2 + R * sv.xy * 0.035, bl).g) * 0.7 + (n - 0.5) * 0.3;
    float sun = clamp(dot(N, sv) * 0.3 + 0.6 + rel, 0.0, 1.35) * vF.z;
    float ny = dot(N, vec3(viewMatrix[1][0], viewMatrix[1][1], viewMatrix[1][2]));
    vec3 amb = mix(uGround, uSky, ny * 0.35 + 0.6) * (0.78 + 0.34 * n + rel * 0.3);
    float T = vF.x * clamp(0.18 + z * 0.62 + (n - 0.5) * 2.1, 0.0, 1.5);
    col = vC.rgb * (uSun * sun + amb) * (1.0 - 0.85 * min(T, 1.0)) + hotCol(T);
  } else if (kind < 1.5) {
    // ── Tấm lửa. vF.x: độ mạnh
    vec4 f = flSheet(vUv, vK.w, s, t, uHue, uFlame);
    col = f.rgb * vF.x * vC.a; a = f.a * 0.42 * vC.a; lit = false;
  } else if (kind < 2.5) {
    float r = 1.0 - length(vUv); if (r <= 0.0) discard;
    col = vC.rgb * (r * r * r * 0.8 + r * r * 0.12) * vC.a; lit = false;
  } else if (kind < 3.5) {
    float w = 1.0 - abs(vUv.x), l = vUv.y * 0.5 + 0.5;
    col = vC.rgb * vC.a * w * smoothstep(0.0, 0.75, l) * smoothstep(1.0, 0.9, l); lit = false;
  } else if (kind < 4.5) {
    // ── Mặt đất cháy xém; vF.x > 0: còn vệt lửa bò trên nền. vF.y: độ lan 0..1
    float r = length(vUv); if (r >= 1.0) discard;
    vec4 n1 = texture2D(uNoise, vUv * 0.21 + s), n2 = texture2D(uNoise, vUv * 0.52 - s + vec2(0.0, 0.0));
    float edge = r * 1.3 / max(vF.y, 0.02) + (n1.r - 0.5) * 0.75 + (n2.g - 0.5) * 0.4, body = smoothstep(1.05, 0.3, edge);
    body *= smoothstep(1.0, 0.5, r); a = body * vC.a * (0.72 + 0.4 * n2.b);
    col = vC.rgb * (uSun * 0.4 * vF.z + uSky);
    if (vF.x > 0.0) {
      vec4 m = texture2D(uNoise, vUv * 0.44 + vec2(t * 0.05, -t * 0.037) + s), k = texture2D(uNoise, vUv * 0.9 - vec2(t * 0.09, t * 0.06));
      float T = vF.x * body * clamp(0.35 + (m.r - 0.5) * 2.2 + (k.g - 0.5) * 1.1, 0.0, 1.2);
      col = col * (1.0 - min(T, 1.0)) + hotCol(T) * 0.9; a = max(a, min(1.0, T * 1.3) * vC.a);
    }
    if (a < 0.004) discard;
  } else {
    // ── Đứng trong khói: độ mờ = quãng đường nhìn còn nằm trong khối khói (hình cầu dẹt như luật che tầm nhìn)
    vec3 rd = normalize(vW - cameraPosition), sc = vec3(1.0, 1.3, 1.0), O = (cameraPosition - vF.xyz) * sc, D = rd * sc;
    float A = dot(D, D), B = dot(O, D), C = dot(O, O) - vF.w * vF.w, h = B * B - A * C; if (h <= 0.0) discard;
    float len = max((-B + sqrt(h)) / A, 0.0); len = vK.w < 0.5 ? min(len, ${(1.15).toFixed(2)}) : max(len - ${(1.15).toFixed(2)}, 0.0);
    vec2 g = vec2(atan(rd.x, rd.z) * 0.6366, rd.y * 0.9);
    vec4 n1 = texture2D(uNoise, g * 0.25 + vec2(t * 0.006 + vK.w * 0.37, -t * 0.009), uBlur), n2 = texture2D(uNoise, g * 0.75 - vec2(t * 0.012, 0.3), uBlur);
    float n = n1.r * 0.65 + n2.g * 0.35;
    a = (1.0 - exp(-len * uVeil * (0.7 + 0.7 * n))) * vC.a;
    col = vC.rgb * (uSun * (0.38 + 0.25 * max(dot(rd, uSunDir), 0.0)) * (0.75 + 0.5 * n) * vK.z + mix(uGround, uSky, rd.y * 0.35 + 0.65) * (0.8 + 0.4 * n));
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if (lit) {
    #include <fog_fragment>
    gl_FragColor.rgb *= a;
  }
  gl_FragColor.a = a;
}`.replace('uniform sampler2D uNoise;', 'uniform sampler2D uNoise; uniform float uVeil, uBlur;');

const _c = new THREE.Color(), _g = new THREE.Color();
/** Ánh sáng quanh vụ nổ: chỗ này có nắng chiếu tới không (0..1). */
export type SunProbe = (x: number, y: number, z: number) => number;

/** Lưới nhân bản chứa mọi mảnh khói, lửa đang hiện. */
export class GasFx {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  /** Máy yếu / mức Thấp: ít mảnh hơn, shader bớt một lần đọc ảnh. */
  lite = false;
  /** Người chơi chọn giảm hiệu ứng: chớp sáng dịu đi. */
  calm = false;
  /** Chỗ (x, y, z) có nắng chiếu tới không; game gắn theo bản đồ. Bỏ trống: luôn có nắng. */
  sunAt: SunProbe = () => 1;
  /** Đám lửa gần mắt nhất trong khung (k = 0: không có), để đèn chung hắt ánh lửa lên cảnh. */
  readonly fire = { x: 0, y: 0, z: 0, k: 0, d2: Infinity };
  readonly eye = new THREE.Vector3();
  time = 0;
  private n = 0;
  private raw = Array.from({ length: 4 }, () => new Float32Array(GAS.cap * 4));
  private attrs: THREE.InstancedBufferAttribute[];
  private key = new Float32Array(GAS.cap);
  private order = new Uint16Array(GAS.cap);

  constructor(scene: THREE.Scene) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.attrs = ['aP', 'aS', 'aC', 'aF'].map((name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(GAS.cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    });
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, fog: true, ...PREMULTIPLIED,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNoise: { value: flameNoise() }, uTime: { value: 0 }, uLite: { value: 0 }, uFlame: { value: GAS.flame }, uVeil: { value: GAS.veilK }, uBlur: { value: GAS.blur },
        uSun: { value: new THREE.Color(0.9, 0.85, 0.75) }, uSunDir: { value: new THREE.Vector3(-0.54, 0.76, 0.38).normalize() }, uSky: { value: new THREE.Color(0.3, 0.33, 0.38) }, uGround: { value: new THREE.Color(0.14, 0.13, 0.11) },
        uHue: { value: new THREE.Vector3(...GAS.hue) },
      },
    });
    m.name = 'gas';
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.name = 'gas';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.mesh.userData.noBulletHoles = true;
    scene.add(this.mesh);
  }

  /** Nắng, trời, mặt đất của bản đồ (số của đèn đang có trong cảnh) để khói sáng tối cùng tông với tường, sàn. */
  setLight(sun: THREE.Color, sunK: number, dir: THREE.Vector3, sky: THREE.Color, ground: THREE.Color, skyK: number, env: number, horizon: THREE.Color) {
    const u = this.mesh.material.uniforms;
    (u.uSun.value as THREE.Color).copy(sun).multiplyScalar(sunK / Math.PI);
    (u.uSunDir.value as THREE.Vector3).copy(dir).normalize();
    const soft = (o: THREE.Color, k: number) => { const l = 0.3 * o.r + 0.59 * o.g + 0.11 * o.b; return o.lerp(_g.setRGB(l, l, l), GAS.grey).multiplyScalar(k); };
    soft((u.uSky.value as THREE.Color).copy(sky).multiplyScalar(skyK / Math.PI).add(_c.copy(horizon).multiplyScalar(env * 0.75)), GAS.sky);
    soft((u.uGround.value as THREE.Color).copy(ground).multiplyScalar(skyK / Math.PI).add(_c.copy(horizon).multiplyScalar(env * 0.4)), GAS.sky);
  }
  get sunDir() { return this.mesh.material.uniforms.uSunDir.value as THREE.Vector3; }

  /** Mức có GTAO: trừ kênh trong suốt của ảnh cảnh theo độ che của khói (graphics.ts makeGtao); mức khác giữ nguyên kênh đó. */
  set aoMask(on: boolean) { this.mesh.material.blendDstAlpha = on ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor; }

  /** Đầu khung: xoá danh sách mảnh, lấy chỗ mắt và giờ của game. */
  begin(eye: THREE.Vector3, time: number) { this.n = 0; this.eye.copy(eye); this.time = time; this.fire.k = 0; this.fire.d2 = Infinity; }
  /** Một đám lửa đang cháy ở (x, y, z), độ mạnh `k`. */
  warmth(x: number, y: number, z: number, k: number) { const d2 = this.far(x, y, z); if (d2 < this.fire.d2) Object.assign(this.fire, { x, y, z, k, d2 }); }

  private put(kind: number, x: number, y: number, z: number, seed: number, w: number, h: number, ground: number, r: number, g: number, b: number, a: number, f0: number, f1: number, f2: number, f3: number, key: number) {
    if (this.n >= GAS.cap || a <= 0.002) return;
    const i = this.n++, j = i * 4, [P, S, C, F] = this.raw;
    P[j] = x; P[j + 1] = y; P[j + 2] = z; P[j + 3] = seed;
    S[j] = w; S[j + 1] = h; S[j + 2] = kind; S[j + 3] = ground;
    C[j] = r; C[j + 1] = g; C[j + 2] = b; C[j + 3] = a;
    F[j] = f0; F[j + 1] = f1; F[j + 2] = f2; F[j + 3] = f3;
    this.key[i] = key;
  }
  private far(x: number, y: number, z: number) { const e = this.eye; return (x - e.x) ** 2 + (y - e.y) ** 2 + (z - e.z) ** 2; }

  /** Cụm khói / bụi / cầu lửa bán kính `r`. `heat` > 0: đang cháy sáng; `erode`: bị bào mòn (0,2 đặc … 1,6 tan hết); `lit`: phần nắng chiếu tới; `ground`: khói mờ dần khi sát mặt đất này. */
  puff(x: number, y: number, z: number, r: number, c: THREE.Color, a: number, heat: number, erode: number, lit: number, rot: number, seed: number, ground = -1e4) {
    this.put(PUFF, x, y, z, seed, r, r, ground, c.r, c.g, c.b, a, heat, erode, lit, rot, this.far(x, y, z));
  }
  /** Tấm lửa đứng, chân ở (x, y, z); `k`: độ sáng; `lx`, `lz`: ngả theo gió (m trên mỗi m cao). */
  flame(x: number, y: number, z: number, w: number, h: number, k: number, a: number, seed: number, lx = 0, lz = 0) {
    this.put(FLAME, x, y, z, seed, w, h, 0, 1, 1, 1, a, k, lx, lz, 0, this.far(x, y + h * 0.4, z));
  }
  /** Quầng sáng tròn; `pull`: kéo về phía mắt (m) để không bị tường ngay sau cắt ngang. */
  glow(x: number, y: number, z: number, r: number, c: THREE.Color, k: number, pull = 0.3) {
    this.put(GLOW, x, y, z, 0, r, pull, 0, c.r, c.g, c.b, k, 0, 0, 0, 0, this.far(x, y, z) * 0.8);
  }
  /** Tia lửa kéo dài theo hướng (ax, ay, az). */
  streak(x: number, y: number, z: number, ax: number, ay: number, az: number, w: number, len: number, c: THREE.Color, k: number) {
    this.put(STREAK, x, y, z, 0, w, len, 0, c.r, c.g, c.b, k, ax, ay, az, 0, this.far(x, y, z));
  }
  /** Vệt cháy trên mặt đất; `spread` 0..1: lan tới đâu; `heat`: còn lửa bò trên nền. */
  ground(x: number, y: number, z: number, r: number, c: THREE.Color, a: number, spread: number, heat: number, lit: number, seed: number) {
    this.put(GROUND, x, y + 0.02, z, seed, r, r, y, c.r, c.g, c.b, a, heat, spread, lit, seed * 6.1, 1e9);
  }
  /** Đứng trong khối khói tâm (x, y, z) bán kính `r`: hai lớp mờ trước mắt; `lit`: phần nắng chiếu tới. */
  veil(x: number, y: number, z: number, r: number, c: THREE.Color, a: number, lit: number) {
    GAS.veil.forEach((d, i) => this.put(VEIL, x, y, z, 0, r, r, lit, c.r, c.g, c.b, a, d, i, 0, 0, d * d));
  }

  /** Cuối khung: xếp xa → gần rồi gửi phần đang dùng lên card đồ họa. */
  flush() {
    const g = this.mesh.geometry, n = this.n;
    if (!n && !g.instanceCount) return;
    g.instanceCount = n;
    const u = this.mesh.material.uniforms;
    u.uTime.value = this.time % 3600; u.uLite.value = this.lite ? 1 : 0;
    if (!n) return;
    const o = this.order.subarray(0, n), key = this.key;
    for (let i = 0; i < n; i++) o[i] = i;
    o.sort((a, b) => key[b] - key[a]);
    this.attrs.forEach((at, k) => {
      const src = this.raw[k], dst = at.array as Float32Array;
      for (let i = 0, d = 0; i < n; i++) { const j = o[i] * 4; dst[d++] = src[j]; dst[d++] = src[j + 1]; dst[d++] = src[j + 2]; dst[d++] = src[j + 3]; }
      at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true;
    });
  }
  clear() { this.n = 0; this.mesh.geometry.instanceCount = 0; }
  /** Số mảnh của khung vừa vẽ (để đo). */
  get count() { return this.mesh.geometry.instanceCount; }
}
