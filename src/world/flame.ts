import * as THREE from 'three';

/**
 * Lửa cháy động dùng chung cho các bản đồ (lò sưởi, chậu lửa, nến): ngọn lửa, củi than hồng, tàn lửa, khói, quầng sáng
 * gộp vào MỘT lưới, một vật liệu, một lệnh vẽ; mọi chuyển động do card đồ họa tính theo giờ (`onBeforeRender` như nước hồ)
 * nên không tạo gì mỗi khung và khi tạm dừng cảnh vẫn vẽ được. Không dùng đèn điểm thật: ánh lửa hắt lên tường, sàn do
 * {@link fireLit} cộng vào chính vật liệu của bề mặt.
 */
export const FLAME = {
  /** Tốc độ ngọn lửa cuộn lên (1 = như thật với lửa cao ~0,8 m). */
  speed: 1,
  /** Độ sáng ngọn lửa, than hồng (tuyến tính, > 1 thì có quầng bloom). */
  bright: 1.15, coal: 3.2,
  /** Màu lửa: một sắc cam rất đậm; chỗ dày sáng quá ngưỡng thì phim tự ngả vàng rồi trắng. */
  hue: [1, 0.33, 0.055] as [number, number, number],
  /** Ánh hắt lên bề mặt quanh lò: màu, độ mạnh, tầm (m). */
  light: { hex: 0xff8a3a, k: 1, range: 8 },
};

export type FireKind = 'hearth' | 'bowl' | 'candle';
/** Một ngọn lửa. `yaw`: hướng mặt lửa quay ra (0 = +Z); `w`, `h`, `d`: rộng, cao, sâu của cả đám lửa (m). */
export interface Fire { kind: FireKind; x: number; y: number; z: number; w: number; h: number; d?: number; yaw?: number; seed?: number; k?: number }
/** Cột khói bay nhẹ (ống khói, chậu lửa). `size`: bề rộng lúc tan, `rise`: độ cao tan hết (m). */
export interface Plume { x: number; y: number; z: number; size: number; rise: number; n?: number; hex?: number; alpha?: number; wind?: [number, number] }
/** Quầng sáng tròn quanh đèn, nến (luôn quay mặt về người nhìn). `flick`: 0 đứng yên … 1 bập bùng như lửa. */
export interface Halo { x: number; y: number; z: number; r: number; hex: number; k: number; flick?: number }
/** Mặt than / củi cháy dở: lưới tam giác riêng (toạ độ thế giới), `heat` 0..1 theo từng đỉnh. */
export interface Coals { p: number[]; n: number[]; uv: number[]; heat: number[]; seed: number }

/** Nhiễu nhiều tầng 0..1 cho cả ảnh n × n một lượt, lặp liền mép; `fx`, `fy`: số ô ở tầng đầu. */
export function noiseField(n: number, fx: number, fy: number, seed: number, oct: number): Float32Array {
  const out = new Float32Array(n * n), I = new Int32Array(n), K = new Int32Array(n), U = new Float32Array(n);
  let amp = 0.5, sum = 0, a = (seed * 2654435761) >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let o = 0; o < oct; o++, amp *= 0.5) {
    const nx = Math.min(n, fx << o), ny = Math.min(n, fy << o), L = new Float32Array(nx * ny), row = new Float32Array(nx);
    sum += amp;
    for (let i = 0; i < L.length; i++) L[i] = rnd();
    for (let x = 0; x < n; x++) { const p = (x * nx) / n, i = Math.floor(p), u = p - i; I[x] = i % nx; K[x] = (i + 1) % nx; U[x] = u * u * (3 - 2 * u); }
    for (let y = 0, q = 0; y < n; y++) {
      const p = (y * ny) / n, j = Math.floor(p), w = p - j, t = w * w * (3 - 2 * w), r0 = (j % ny) * nx, r1 = ((j + 1) % ny) * nx;
      for (let i = 0; i < nx; i++) row[i] = (L[r0 + i] + (L[r1 + i] - L[r0 + i]) * t) * amp;
      for (let x = 0; x < n; x++) { const v = row[I[x]]; out[q++] += v + (row[K[x]] - v) * U[x]; }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

let noiseTex: THREE.DataTexture | null = null;
/** Ảnh nhiễu 4 kênh lặp liền mép (to → nhỏ) cho lửa, khói, sương: đọc ảnh rẻ hơn tính nhiễu trong shader. */
export function flameNoise(): THREE.DataTexture {
  if (noiseTex) return noiseTex;
  const n = 256, f = [noiseField(n, 5, 5, 3, 4), noiseField(n, 9, 9, 17, 4), noiseField(n, 14, 14, 29, 3), noiseField(n, 30, 30, 41, 3)], d = new Uint8Array(n * n * 4);
  // Kéo giãn độ tương phản: nhiễu cộng nhiều tầng dồn quanh 0,5
  for (let c = 0; c < 4; c++) for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.max(0, Math.min(255, (0.5 + (f[c][i] - 0.5) * 1.75) * 255));
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return noiseTex = t;
}

/** Trộn màu đã nhân sẵn độ đậm: khói che nền, lửa cộng sáng trong cùng một lệnh vẽ; giữ nguyên kênh trong suốt của ảnh cảnh. */
export const PREMULTIPLIED = {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
} as const;

/** Nhịp bập bùng của một ngọn lửa theo giờ và hạt giống (~0,7…1,25), dùng chung cho quầng sáng và ánh hắt. */
const FLICKER = /* glsl */ `
float flFlick(float t, float s) {
  return 1.0 + 0.11 * sin(t * 7.3 + s * 11.0) + 0.08 * sin(t * 12.7 + s * 5.0 + 1.3 * sin(t * 2.1)) + 0.05 * sin(t * 23.0 + s * 3.0) + 0.09 * sin(t * 1.9 + s * 17.0);
}`;

/** Một tấm lửa đứng (uv.x −1…1, uv.y 0…1; `asp` rộng / cao; `s` hạt giống): màu cộng sáng và độ đặc 0..1. Cần `uNoise` = {@link flameNoise}. */
export const FLAME_SHEET = /* glsl */ `
vec4 flSheet(vec2 uv, float asp, float s, float t, vec3 hue, float bright) {
  // ── Tấm lửa: nhiễu cuộn lên bẻ cong trục lửa, chiều cao mỗi cột đổi liên tục thành nhiều lưỡi, ngọn rách thành sợi
  float y = uv.y;
  vec2 u = vec2(uv.x * asp, y);
  float sway = texture2D(uNoise, vec2(u.x * 0.10 + s * 0.731, y * 0.14 - t * 0.20)).r - 0.5;
  vec4 b = texture2D(uNoise, vec2(u.x * 0.19 + s * 1.371 + sway * 0.05, y * 0.17 - t * 0.37));
  float lick = b.r - 0.5, x = uv.x + (sway * 1.15 + lick * 0.95) * y;
  float col1 = texture2D(uNoise, vec2(x * asp * 0.17 + s * 0.37, t * 0.10 + s * 0.61)).g;
  float hill = 1.0 - x * x, top = mix(0.30, 1.12, smoothstep(0.22, 0.80, col1)) * (0.18 + 0.82 * max(hill, 0.0));
  vec4 c = texture2D(uNoise, vec2(x * asp * 0.42 + s * 2.1, y * 0.24 - t * 0.62 + lick * 0.06));
  vec4 f = texture2D(uNoise, vec2(x * asp * 0.75 - s * 1.7, y * 0.36 - t * 1.02));
  float rise = 1.0 - y / max(top, 0.06);
  float d = rise * 1.25 + (c.g - 0.5) * (0.55 + 1.5 * y) + (f.b - 0.5) * (0.25 + 0.75 * y);
  // Mép tấm rách theo nhiễu, chân lửa vòng lên hai đầu: không lộ cạnh thẳng của tấm
  float rag = (b.g - 0.5) * 0.5 + (c.b - 0.5) * 0.35, side = abs(uv.x);
  d *= smoothstep(1.0, 0.55, abs(x) + rag * 0.4) * smoothstep(1.0, 0.8, y);
  d -= smoothstep(0.62, 1.0, side + rag * 0.35) * 1.3;
  float body = smoothstep(0.06, 0.62, d), edge = smoothstep(0.02, 0.24, d) * (1.0 - body);
  // Gốc lửa sát củi gần như trong suốt, lõi giữa đặc nhất
  float foot = smoothstep(0.0, 0.2, y - 0.16 * side * side + (c.r - 0.5) * 0.16), hot = body * (0.35 + 0.95 * smoothstep(0.25, 1.05, d)) * mix(1.0, 0.55, y);
  vec3 col = hue * (hot * hot * 1.9 + hot * 0.75 + edge * 0.30) * foot * bright;
  col += vec3(0.02, 0.05, 0.16) * smoothstep(0.14, 0.0, y) * smoothstep(0.75, 0.1, abs(x)) * smoothstep(0.0, 0.05, y);   // ánh xanh ở chân lửa
  return vec4(col, body * foot);
}`;

// Loại mảnh hình (aInfo.x): 0 tấm lửa, 1 quầng sáng, 2 tàn lửa, 3 khói, 4 than / củi cháy dở, 5 ngọn nến
const VS = /* glsl */ `
attribute vec2 aUv; attribute vec4 aSize, aInfo; attribute vec3 aTint;
uniform float uTime;
varying vec2 vUv; varying vec4 vInfo; varying vec3 vTint; varying vec4 vMix;
${FLICKER}
float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float kind = aInfo.x, s = aInfo.y, t = uTime;
  vec3 p = position, right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vUv = aUv; vInfo = aInfo; vTint = aTint; vMix = vec4(1.0, 0.0, 0.0, 0.0);
  if (kind < 0.5 || kind > 4.5) {
    // Tấm đứng, xoay một phần theo người nhìn: nhìn nghiêng vẫn có khối mà không quay lật như bảng
    vec3 c = cameraPosition - position;
    float d = atan(c.x, c.z) - aSize.z; d = atan(sin(d), cos(d));
    float a = aSize.z + clamp(d, -1.25, 1.25) * aSize.w;
    p += vec3(cos(a), 0.0, -sin(a)) * aUv.x * aSize.x * 0.5 + vec3(0.0, aUv.y * aSize.y, 0.0);
    vMix.y = aSize.x / aSize.y;
  } else if (kind < 1.5) {
    p += (right * aUv.x + up * aUv.y) * aSize.x + normalize(cameraPosition - position) * aSize.y;
    vMix.x = mix(1.0, flFlick(t, s), aInfo.w);
  } else if (kind < 2.5) {
    // Tàn lửa: mỗi vòng đời một đường bay khác nhau, xoáy nhẹ rồi tắt
    float age = t * aSize.w + s * 7.0, k = fract(age), id = floor(age) + s * 91.0, w = aInfo.w;
    vec3 v = vec3(h1(id) - 0.5, 0.0, h1(id + 3.1) - 0.5);
    p += v * vec3(aSize.x, 0.0, aSize.x * 0.5) + vec3(0.0, aSize.y * (0.15 + 0.85 * h1(id + 7.7)) * (1.0 - (1.0 - k) * (1.0 - k)), 0.0);
    p += vec3(sin(t * 3.1 + id * 5.0), 0.0, cos(t * 2.6 + id * 3.0)) * 0.05 * k * (1.0 + aSize.y) + vec3(sin(aSize.z), 0.0, cos(aSize.z)) * k * k * w * (0.2 + h1(id + 1.7));
    float r = (0.0032 + 0.0042 * h1(id + 9.0)) * (1.0 - 0.5 * k) + 0.0004 * length(cameraPosition - p);
    p += right * aUv.x * r + up * aUv.y * r * (1.7 - k);
    vMix.x = step(h1(id + 5.0), aInfo.z) * smoothstep(0.0, 0.05, k) * (1.0 - k) * (0.6 + 0.4 * sin(t * 31.0 + id * 9.0)); vMix.y = k;
  } else if (kind < 3.5) {
    float k = fract(t * aSize.w + s), id = s * 57.0;
    p += vec3(aTint.x * 0.0, aSize.y * k, 0.0) + vec3(sin(t * 0.33 + id) + 1.2 * sin(id * 2.0), 0.0, cos(t * 0.27 + id * 1.3)) * aSize.x * 0.22 * k;
    p.x += aInfo.w * k * k * aSize.y; p.z += aSize.z * k * k * aSize.y;
    float r = aSize.x * (0.16 + 0.84 * k), a = id + t * 0.12 * (h1(id) - 0.5);
    p += right * (aUv.x * cos(a) - aUv.y * sin(a)) * r + up * (aUv.x * sin(a) + aUv.y * cos(a)) * r;
    vMix.x = aInfo.z * smoothstep(0.0, 0.12, k) * (1.0 - k) * (1.0 - 0.45 * k); vMix.y = k; vMix.z = smoothstep(0.6, 2.5, length(cameraPosition - p));
  } else { vMix.yzw = aSize.xyz; }
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FS = /* glsl */ `
uniform float uTime, uBright, uCoal; uniform vec3 uHue; uniform sampler2D uNoise;
varying vec2 vUv; varying vec4 vInfo; varying vec3 vTint; varying vec4 vMix;
${FLICKER}
${FLAME_SHEET}
void main() {
  float kind = vInfo.x, s = vInfo.y, t = uTime, a = 0.0; vec3 col = vec3(0.0);
  if (kind < 0.5) {
    vec4 f = flSheet(vUv, vMix.y, s, t, uHue, uBright); col = f.rgb * vInfo.z; a = 0.10 * f.a;
  } else if (kind < 1.5) {
    float r = length(vUv); if (r >= 1.0) discard;
    float q = 1.0 - r; col = vTint * (q * q * q * 0.75 + q * 0.06) * vMix.x * vInfo.z;
  } else if (kind < 2.5) {
    float r = 1.0 - length(vUv); if (r <= 0.0 || vMix.x <= 0.0) discard;
    col = mix(vec3(5.0, 2.3, 0.6), vec3(2.6, 0.5, 0.06), vMix.y) * vMix.x * smoothstep(0.0, 0.7, r);
  } else if (kind < 3.5) {
    float r = 1.0 - length(vUv); if (r <= 0.0) discard;
    vec2 q = vUv * 0.13 + vec2(s * 3.7, s * 5.3 - t * 0.015);
    float n = texture2D(uNoise, q).r * 0.65 + texture2D(uNoise, q * 2.3 + 0.3).g * 0.5;
    a = vMix.x * vMix.z * smoothstep(0.0, 0.8, r) * smoothstep(0.25, 0.85, n + r * 0.25);
    col = vTint * (0.86 + 0.3 * vUv.y * 0.5 + (n - 0.5) * 0.25);
  } else if (kind < 4.5) {
    // ── Than, củi cháy dở: vỏ đen phủ tro, khe nứt đỏ rực, mảng than hồng nhấp nháy chậm
    vec2 q = vUv; float heat = vInfo.z; vec3 N = normalize(vMix.yzw);
    vec4 n = texture2D(uNoise, q * 0.9 + s), m = texture2D(uNoise, q * 2.6 - s * 0.7);
    float vein = 1.0 - abs(n.b * 2.0 - 1.0), crack = smoothstep(0.72, 0.98, vein) * smoothstep(0.2, 0.55, heat);
    float breathe = 0.55 + 0.9 * texture2D(uNoise, q * 0.35 + vec2(t * 0.021 + s, -t * 0.034)).g * (0.85 + 0.15 * flFlick(t, s));
    float hot = clamp(heat * 1.7 - 0.55 + (n.r - 0.5) * 1.5 + (m.g - 0.5) * 0.5, 0.0, 1.0);
    vec3 crust = mix(vec3(0.010, 0.008, 0.008), vec3(0.20, 0.185, 0.17), smoothstep(0.5, 0.8, m.r) * (0.25 + 0.75 * smoothstep(0.35, 0.75, heat)) * (0.4 + 0.6 * max(N.y, 0.0)));
    crust *= 0.6 + 0.9 * m.a;
    col = crust * (0.5 + vec3(2.4, 1.0, 0.35) * flFlick(t, s) * (0.5 + 0.5 * N.y));
    col += vec3(1.0, 0.17, 0.018) * uCoal * breathe * (hot * hot * 0.95 + crack * (0.35 + hot) * 0.9);
    col += vec3(1.0, 0.42, 0.08) * uCoal * breathe * pow(hot, 5.0) * 0.55;
    a = 1.0;
  } else {
    // ── Ngọn nến: giọt lửa thon, lõi vàng, chân xanh, đầu lay nhẹ
    float y = vUv.y, w = (texture2D(uNoise, vec2(s, t * 0.16)).r - 0.5) * 0.9 + 0.06 * sin(t * 11.0 + s * 9.0), x = vUv.x + w * y * y;
    float g = sqrt(clamp(y * 1.6, 0.0, 1.0)) * pow(max(1.0 - y, 0.0), 0.72) * 0.86, d = 1.0 - abs(x) / max(g, 0.01);
    float f = smoothstep(0.0, 0.55, d) * smoothstep(0.0, 0.1, y);
    col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.72, 0.34), smoothstep(0.2, 0.9, d)) * f * mix(0.35, 1.6, smoothstep(0.05, 0.4, y)) * uBright * vInfo.z + vec3(0.03, 0.08, 0.3) * smoothstep(0.22, 0.02, y) * f;
    a = 0.2 * f;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(kind > 2.5 && kind < 3.5 ? gl_FragColor.rgb * a : gl_FragColor.rgb, a);
}`;

/** Giờ chạy của lửa (giây). */
const clock = { value: 0 };
let mat: THREE.ShaderMaterial | null = null;
/** Vật liệu lửa dùng chung (một chương trình shader cho mọi bản đồ). */
export function flameMaterial(): THREE.ShaderMaterial {
  if (mat) return mat;
  mat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, ...PREMULTIPLIED,
    uniforms: { uTime: clock, uNoise: { value: flameNoise() }, uBright: { value: FLAME.bright }, uCoal: { value: FLAME.coal }, uHue: { value: new THREE.Vector3(...FLAME.hue) } },
  });
  mat.name = 'flame';
  return mat;
}
/** Đặt giờ của lửa theo đồng hồ chung; gọi trong `onBeforeRender`. */
export function tickFlames() { clock.value = ((performance.now() / 1000) * FLAME.speed) % 3600; }

const h = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/**
 * Dựng mọi ngọn lửa, khói, quầng sáng của một bản đồ thành một lưới (một lệnh vẽ, không để lại vết đạn). Đặt vào cảnh ngay
 * lúc dựng map để shader được biên dịch sẵn.
 */
export function buildFlames(o: { fires?: Fire[]; plumes?: Plume[]; halos?: Halo[]; coals?: Coals[] }): THREE.Mesh {
  const P: number[] = [], U: number[] = [], S: number[] = [], I: number[] = [], C: number[] = [], c = new THREE.Color();
  const quad = (x: number, y: number, z: number, size: number[], info: number[], tint: number[], y0 = -1) => {
    for (const [u, v] of [[-1, y0], [1, y0], [1, 1], [-1, y0], [1, 1], [-1, 1]]) { P.push(x, y, z); U.push(u, v); S.push(...size); I.push(...info); C.push(...tint); }
  };
  for (const q of o.coals ?? []) for (let i = 0; i < q.heat.length; i++) {
    P.push(q.p[i * 3], q.p[i * 3 + 1], q.p[i * 3 + 2]); U.push(q.uv[i * 2], q.uv[i * 2 + 1]); S.push(q.n[i * 3], q.n[i * 3 + 1], q.n[i * 3 + 2], 0); I.push(4, q.seed, q.heat[i], 0); C.push(1, 1, 1);
  }
  for (const [j, q] of (o.plumes ?? []).entries()) {
    const n = q.n ?? 9; c.set(q.hex ?? 0xc6ccd4);
    for (let i = 0; i < n; i++) quad(q.x, q.y, q.z, [q.size, q.rise, q.wind?.[1] ?? 0.12, 1.15 / (q.rise + 2)], [3, i / n + j * 0.137, q.alpha ?? 0.3, q.wind?.[0] ?? 0.3], [c.r, c.g, c.b]);
  }
  for (const [j, q] of (o.fires ?? []).entries()) {
    const yaw = q.yaw ?? 0, d = q.d ?? q.w * 0.5, s0 = q.seed ?? j * 1.713 + 0.31, k = q.k ?? 1, rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (q.kind === 'candle') { quad(q.x, q.y, q.z, [q.w, q.h, yaw, 1], [5, s0, k, 0], [1, 1, 1], 0); continue; }
    // Tấm sau to và cao, tấm trước hẹp và thấp: nhìn nghiêng các lớp trượt lên nhau thành khối
    const L = q.kind === 'hearth'
      ? [[-0.04, -0.34, 1.0, 0.92], [-0.24, -0.16, 0.62, 0.86], [0.23, -0.12, 0.6, 1.0], [0.02, 0.04, 0.72, 0.9], [-0.33, 0.14, 0.42, 0.56], [0.33, 0.16, 0.44, 0.62], [0.05, 0.28, 0.5, 0.5]]
      : [[0, -0.22, 0.95, 0.9], [-0.18, 0, 0.66, 1], [0.2, 0.05, 0.62, 0.86], [0, 0.2, 0.7, 0.66]];
    L.forEach(([ax, az, w, hh], i) => quad(q.x + rx * ax * q.w + fx * az * d, q.y - 0.015 * i, q.z + rz * ax * q.w + fz * az * d, [w * q.w, hh * q.h, yaw, q.kind === 'hearth' ? 0.55 : 1], [0, s0 + i * 0.377, k * (i ? 0.8 : 0.9), 0], [1, 1, 1], 0));
    const n = q.kind === 'hearth' ? 30 : 10;
    for (let i = 0; i < n; i++) quad(q.x + rx * (h(i, s0) - 0.5) * q.w * 0.6, q.y + 0.05, q.z + rz * (h(i, s0) - 0.5) * q.w * 0.6, [q.w * 0.35, q.h * (q.kind === 'hearth' ? 1.15 : 2.6), yaw, 0.45 + h(i, s0 + 2) * 0.5], [2, h(i, s0 + 4), 0.75, q.kind === 'hearth' ? 0.3 : 0], [1, 1, 1]);
    c.set(FLAME.light.hex);
    quad(q.x, q.y + q.h * 0.42, q.z, [Math.max(q.w, q.h) * 1.05, Math.min(0.25, d * 0.4), 0, 0], [1, s0, 0.32 * k, 1], [c.r, c.g, c.b]);
  }
  for (const [j, q] of (o.halos ?? []).entries()) { c.set(q.hex); quad(q.x, q.y, q.z, [q.r, Math.min(0.3, q.r * 0.4), 0, 0], [1, j * 0.77 + 0.2, q.k, q.flick ?? 0], [c.r, c.g, c.b]); }
  const g = new THREE.BufferGeometry(), A = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  A('position', P, 3); A('aUv', U, 2); A('aSize', S, 4); A('aInfo', I, 4); A('aTint', C, 3);
  const m = new THREE.Mesh(g, flameMaterial());
  m.name = 'flames'; m.frustumCulled = false; m.renderOrder = 3; m.castShadow = m.receiveShadow = false;
  m.userData.noBulletHoles = true; m.userData.keepMaterial = true;
  m.onBeforeRender = tickFlames;
  return m;
}

/** Một miệng lò hắt sáng: tâm lửa, hướng miệng lò quay ra, độ mạnh. */
export interface Glowing { x: number; y: number; z: number; yaw: number; k?: number; seed?: number }
/**
 * Gắn ánh lửa bập bùng vào một vật liệu PBR (tường, sàn, trần quanh lò): cộng ánh sáng theo khoảng cách và hướng mặt ngay
 * trong shader của vật liệu đó, không thêm đèn nên không phải biên dịch lại cả cảnh. Lưới dùng vật liệu này phải đặt
 * `userData.keepMaterial` để game không thay vật liệu.
 */
export function fireLit(m: THREE.MeshStandardMaterial, fires: Glowing[]) {
  const n = fires.length, pos = fires.map((f) => new THREE.Vector4(f.x, f.y, f.z, f.seed ?? 0)), dir = fires.map((f) => new THREE.Vector3(Math.sin(f.yaw), Math.cos(f.yaw), f.k ?? 1));
  const col = new THREE.Color(FLAME.light.hex).multiplyScalar(FLAME.light.k), prev = m.onBeforeCompile;
  m.onBeforeCompile = function (sh, r) {
    prev.call(this, sh, r);
    Object.assign(sh.uniforms, { uFireT: clock, uFireP: { value: pos }, uFireD: { value: dir }, uFireC: { value: col } });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uFireT; uniform vec4 uFireP[${n}]; uniform vec3 uFireD[${n}], uFireC;
${FLICKER}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  {
    vec3 fW = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz, fN = (vec4(normal, 0.0) * viewMatrix).xyz, fE = vec3(0.0);
    for (int i = 0; i < ${n}; i++) {
      vec3 v = uFireP[i].xyz - fW; float d2 = dot(v, v);
      if (d2 > ${(FLAME.light.range ** 2).toFixed(1)}) continue;
      float d = sqrt(d2), out0 = -(v.x * uFireD[i].x + v.z * uFireD[i].y) / max(d, 1e-3);   // cos góc so với hướng miệng lò
      float open = max(smoothstep(0.02, 0.6, out0), 1.0 - smoothstep(0.55, 0.85, d));
      float s = uFireP[i].w, fl = max(0.4, 1.0 + (flFlick(uFireT, s) - 1.0) * 1.7);
      // Tâm sáng lay theo ngọn lửa: bóng trên tường, sàn đung đưa nhẹ
      v += vec3(sin(uFireT * 5.1 + s) * 0.13, sin(uFireT * 6.7 + s * 2.0) * 0.10, 0.0);
      float nl = max(0.0, dot(fN, v / max(d, 1e-3)) * 0.8 + 0.2);
      fE += uFireD[i].z * fl * open * (nl * 1.5 / (d2 + 0.32) + 0.028) * (1.0 - smoothstep(${(FLAME.light.range * 0.6).toFixed(1)}, ${FLAME.light.range.toFixed(1)}, d));
    }
    reflectedLight.indirectDiffuse += fE * uFireC * diffuseColor.rgb;
  }`);
  };
  const key = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => `${key()}|fire${n}`;
}
