import * as THREE from 'three';
import { flameNoise, noiseField, type Plume } from '../flame';
import { ATLASF, foliageMap } from './foliage';
import { hash, noise, type V3 } from './kit';
import { SP } from './layout';
import { Mold } from './mold';

/**
 * Cảnh ngoài vùng chơi (sau tường bao cao 3,2 m, không ai tới được): ruộng bậc thang mùa đông ôm thung lũng, nhà sàn bốc
 * khói, rừng sa mộc đọng tuyết, ba lớp núi mờ dần, sương trôi trong thung. Ba lưới, ba lệnh vẽ, không đổ bóng; ánh sáng và
 * khí trời tính trong shader riêng nên màu không phụ thuộc đèn của game.
 */
export const SCENERY = {
  layers: 14, seg: 150,
  /** Mép bậc đầu tiên cách tường bao (m), bề rộng và độ cao mỗi bậc. */
  start: 5, width: 5.2, rise: 1.55,
  /** Cây gần (trên bậc ruộng), cây trên sườn đồi, nhà sàn. */
  trees: 330, forest: 1400, houses: 13,
  /** Dãy núi: chân, đỉnh (bán kính, m), thấp / cao nhất, số múi, phần rừng phủ. */
  ridges: [{ r0: 0, r1: 128, h: [24, 46], f: 5, wood: 1 }, { r0: 134, r1: 186, h: [44, 84], f: 6, wood: 0.55 }, { r0: 192, r1: 246, h: [74, 128], f: 5, wood: 0.12 }],
  /** Khí trời: màu (tuyến tính), quãng bắt đầu mờ và độ dài mờ (m); sương thung lũng: độ cao đáy, độ dày. */
  haze: { color: [0.52, 0.6, 0.7] as V3, from: 46, len: 250 }, mist: { base: 15, thick: 13, k: 0.8 },
  sun: { dir: [-0.6, 0.62, 0.42] as V3, color: [1.02, 0.86, 0.68] as V3, sky: [0.3, 0.37, 0.47] as V3, bounce: [0.16, 0.16, 0.17] as V3 },
};
/** Loại bề mặt trong shader cảnh xa. */
const K = { bank: 0, field: 1, water: 2, hill: 3, plain: 4, lit: 5 };

const X = SP.halfX + SP.rim.t, Z = SP.halfZ + SP.rim.t;
/** Bán kính của hình chữ nhật bo góc quanh vùng chơi, nới thêm d mét. */
function rimR(a: number, d: number) {
  const p = 5, c = Math.abs(Math.cos(a)) / ((X + d) * 1.1), s = Math.abs(Math.sin(a)) / ((Z + d) * 1.1);
  return (c ** p + s ** p) ** (-1 / p);
}
const wob = (a: number, i: number) => (noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9, i % 4) - 0.5) * 7 * Math.min(1, i / 3) + (noise(Math.cos(a) * 9 + 20, Math.sin(a) * 9 + 20, 2) - 0.5) * 3 * Math.min(1, i / 2);
const edge = (a: number, i: number) => rimR(a, SCENERY.start + i * SCENERY.width) + wob(a, i);
/** Sườn thoải / dốc khác nhau theo hướng. */
const levelY = (i: number) => i * SCENERY.rise + Math.max(0, i - 7) * 0.5;
const P = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];

const f = (v: number) => v.toFixed(4), v3 = (a: number[]) => `vec3(${a.map(f).join(', ')})`;
/** Khí trời dùng chung cho núi và cây xa: mờ theo khoảng cách, sương đọng đáy thung. */
const AIR = /* glsl */ `
vec3 airOver(vec3 c, vec3 p, float n) {
  float d = length(p.xz), t = 1.0 - exp(-max(0.0, d - ${f(SCENERY.haze.from)}) / ${f(SCENERY.haze.len)});
  float m = exp(-max(0.0, p.y - ${f(SCENERY.mist.base)} - (n - 0.5) * 16.0) / ${f(SCENERY.mist.thick)}) * smoothstep(74.0, 150.0, d) * ${f(SCENERY.mist.k)};
  return mix(c, ${v3(SCENERY.haze.color)}, 1.0 - (1.0 - t) * (1.0 - m));
}`;

let rockTex: THREE.DataTexture | null = null;
/** Nhiễu địa hình lặp mép: R G = độ nghiêng của gờ đá, B = độ cao gờ đá, A = hạt mịn. */
function terrainNoise() {
  if (rockTex) return rockTex;
  const n = 256, a = noiseField(n, 4, 4, 61, 6), b = noiseField(n, 7, 7, 67, 5), c = noiseField(n, 22, 22, 71, 3), h = new Float32Array(n * n), o = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) h[i] = (1 - Math.abs(a[i] * 2 - 1)) * 0.65 + (1 - Math.abs(b[i] * 2 - 1)) * 0.35;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x], q = (v: number) => Math.max(0, Math.min(255, 127.5 + v * 700)); o[i * 4] = q(dx); o[i * 4 + 1] = q(dy); o[i * 4 + 2] = h[i] * 255; o[i * 4 + 3] = c[i] * 255; }
  rockTex = new THREE.DataTexture(o, n, n, THREE.RGBAFormat); rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping; rockTex.generateMipmaps = true; rockTex.minFilter = THREE.LinearMipmapLinearFilter; rockTex.magFilter = THREE.LinearFilter; rockTex.anisotropy = 4; rockTex.needsUpdate = true;
  return rockTex;
}

function landMaterial() {
  const S = SCENERY.sun, m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: terrainNoise() } }, vertexColors: true,
    vertexShader: /* glsl */ `varying vec3 vP, vN, vC; varying vec2 vK; void main() { vP = position; vN = normal; vC = color; vK = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
uniform sampler2D uT; varying vec3 vP, vN, vC; varying vec2 vK;
${AIR}
void main() {
  float kind = vK.y; vec3 n = normalize(vN), c = vC, S = normalize(${v3(S.dir)});
  vec2 h = vP.xz + vec2(vP.y, -vP.y) * 0.7; vec4 a = texture2D(uT, vP.xz / 41.0), b = texture2D(uT, h / 9.7), g = texture2D(uT, h / 3.1);
  float air = a.b, snow = vK.x, gloss = 0.0;
  if (kind < 2.5) {
    // Bờ ruộng, ruộng rạ, ruộng nước: rơm rạ theo hàng, đất ướt, tuyết đọng từng vạt
    float far = smoothstep(120.0, 50.0, length(vP - cameraPosition));
    c *= 0.55 + 0.5 * b.b + 0.35 * g.a;
    if (kind > 0.5 && kind < 1.5) { float r = length(vP.xz); c *= mix(1.0, 0.72 + 0.5 * smoothstep(-0.3, 0.7, sin(r * 9.0 + a.a * 5.0)), far); }
    if (kind > 1.5) { vec3 V = normalize(cameraPosition - vP); float fr = pow(1.0 - max(V.y, 0.0), 3.0); c = mix(vec3(0.10, 0.12, 0.13) + 0.05 * a.a, vec3(0.50, 0.60, 0.72), 0.25 + 0.6 * fr); gloss = 1.0; n = vec3(0.0, 1.0, 0.0); }
    n = normalize(n + vec3(b.r - 0.5, 0.0, b.g - 0.5) * (kind > 1.5 ? 0.0 : 0.9));
    float s = smoothstep(0.40, 0.62, snow * 0.75 + (a.b - 0.5) * 0.75 + (b.b - 0.5) * 0.45 + (g.a - 0.5) * 0.25);
    c = mix(c, vec3(0.80, 0.85, 0.93), s * (kind > 1.5 ? 0.75 : 0.95)); gloss *= 1.0 - s;
  } else if (kind < 3.5) {
    // Núi: gờ đá, rừng ở thấp, tuyết đọng nơi thoải và trên cao
    // Toạ độ quấn quanh vòng núi (dọc sườn × theo dốc): vân không bị kéo sọc; bỏ bước nhảy của góc ở chỗ khép vòng
    vec2 q = vec2(atan(vP.z, vP.x) / 6.2831853, (length(vP.xz) * 0.8 + vP.y * 1.1) / 900.0), gx = dFdx(q), gy = dFdy(q); gx.x -= floor(gx.x + 0.5); gy.x -= floor(gy.x + 0.5);
    vec4 r = textureGrad(uT, q * 15.0, gx * 15.0, gy * 15.0), t = textureGrad(uT, q * 47.0 + 0.3, gx * 47.0, gy * 47.0), u = textureGrad(uT, q * 151.0, gx * 151.0, gy * 151.0);
    vec2 d = (r.rg - 0.5) * 1.9 + (t.rg - 0.5) * 1.0 + (u.rg - 0.5) * 0.45;
    vec2 tg = normalize(vec2(-vP.z, vP.x)); n = normalize(n + vec3(tg.x * d.x - tg.y * d.y, 0.05, tg.y * d.x + tg.x * d.y));
    float wood = vC.r, high = vC.g;
    vec3 rock = mix(vec3(0.135, 0.13, 0.13), vec3(0.24, 0.225, 0.21), t.b) * (0.6 + 0.7 * u.b), tree = mix(vec3(0.028, 0.048, 0.034), vec3(0.075, 0.095, 0.06), u.a) * (0.5 + 0.9 * t.b);
    float w = smoothstep(0.35, 0.6, wood * (1.25 - high) + (t.b - 0.5) * 0.7 + (r.b - 0.5) * 0.4); c = mix(rock, tree, w);
    float s = smoothstep(0.40, 0.58, snow * 0.8 + high * 0.36 + (n.y - 0.60) * 0.85 + (r.b - 0.5) * 0.45 + (t.b - 0.5) * 0.35 + (u.a - 0.5) * 0.3);
    c = mix(c, vec3(0.80, 0.85, 0.94), s * mix(0.96, 0.5, w)); air = r.b;
  } else if (kind < 4.5) c *= 0.8 + 0.35 * g.b;
  float dif = max(dot(n, S), 0.0), wrap = 0.5 + 0.5 * n.y;
  vec3 L = ${v3(S.color)} * dif + ${v3(S.sky)} * wrap + ${v3(S.bounce)};
  if (kind < 4.5) c *= mix(L, vec3(1.0), gloss); 
  gl_FragColor = vec4(airOver(c, vP, air), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  m.name = 'sapa-far';
  return m;
}
function treeMaterial() {
  const S = SCENERY.sun, m = new THREE.ShaderMaterial({
    uniforms: { map: { value: foliageMap() } }, vertexColors: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `varying vec3 vP, vC; varying vec2 vT; varying float vD; void main() { vP = position; vC = color; vT = uv; vec4 q = modelViewMatrix * vec4(position, 1.0); vD = -q.z; gl_Position = projectionMatrix * q; }`,
    fragmentShader: /* glsl */ `
uniform sampler2D map; varying vec3 vP, vC; varying vec2 vT; varying float vD;
${AIR}
void main() {
  vec4 t = texture2D(map, vT); if (t.a < mix(0.42, 0.2, smoothstep(30.0, 140.0, vD))) discard;
  vec3 c = t.rgb * vC * (${v3(S.sky)} * 1.25 + ${v3(S.bounce)} + ${v3(S.color)} * 0.62);
  gl_FragColor = vec4(airOver(c, vP, 0.5), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  m.name = 'sapa-cay-xa';
  return m;
}

const RICE = [0x8c7a50, 0x9a8658, 0x7c6e4a, 0xa49062, 0x74664a], SOIL = [0x5c4a36, 0x6a5540, 0x54503a];
const O4 = (s: number, t: number) => [[s, t], [s, t], [s, t], [s, t]];

function terraces(k: Mold) {
  const N = SCENERY.seg;
  // b đứng trước a theo góc để mọi mặt quay lên trời / vào làng
  for (let s = 0; s < N; s++) {
    const b = (s / N) * Math.PI * 2, a = ((s + 1) / N) * Math.PI * 2;
    k.quad('far', P(a, edge(a, 0) + 0.5, -0.06), P(b, edge(b, 0) + 0.5, -0.06), P(b, 24, -0.06), P(a, 24, -0.06), O4(0.8, K.bank), 0x74664a);
  }
  for (let i = 0; i < SCENERY.layers; i++) {
    const y = levelY(i + 1), y0 = levelY(i);
    for (let s = 0; s < N; s++) {
      const b = (s / N) * Math.PI * 2, a = ((s + 1) / N) * Math.PI * 2, r0a = edge(a, i), r0b = edge(b, i), r1a = Math.max(r0a + 0.6, edge(a, i + 1)), r1b = Math.max(r0b + 0.6, edge(b, i + 1));
      const plot = Math.floor(s / (5 + Math.floor(hash(i, 3) * 8))), t = hash(plot, i, 7), kind = t < 0.2 ? K.water : K.field, sn = 0.3 + hash(plot, i, 8) * 0.55, w = 0.94 + hash(s, i) * 0.1, bank = SOIL[Math.floor(hash(plot, i, 9) * 3)], e = 0.55, h = 0.16;
      // Bờ ruộng đắp đất, mép trên cong; bờ cao hơn mặt ruộng một gang
      k.quad('far', P(b, r0b - 0.25, y0 - 0.1), P(a, r0a - 0.25, y0 - 0.1), P(a, r0a + 0.12, y0 + (y - y0) * 0.72), P(b, r0b + 0.12, y0 + (y - y0) * 0.72), O4(0.05, K.bank), bank, [0.7, 0.7, 1, 1]);
      k.quad('far', P(b, r0b + 0.12, y0 + (y - y0) * 0.72), P(a, r0a + 0.12, y0 + (y - y0) * 0.72), P(a, r0a + e, y + h), P(b, r0b + e, y + h), O4(sn + 0.42, K.bank), bank, [0.95, 0.95, 1.1, 1.1]);
      k.quad('far', P(b, r0b + e, y + h), P(a, r0a + e, y + h), P(a, r1a, y), P(b, r1b, y), O4(kind === K.water ? sn * 0.35 : sn, kind), RICE[Math.floor(hash(plot, i, 6) * RICE.length)], [w, w, w, w], [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]);
    }
  }
}

/** Dãy núi: đường đỉnh gồ ghề, sống phụ chạy dọc sườn. Trả về lưới điểm để trồng rừng. */
function mountains(k: Mold): V3[][][] {
  const top = levelY(SCENERY.layers), last = (a: number) => edge(a, SCENERY.layers) - 1.5, M = 180, J = 11;
  const ridged = (x: number, z: number, s: number) => { let v = 0, a = 0.56, F = 1; for (let o = 0; o < 4; o++) { v += a * (1 - Math.abs(noise(x * F, z * F, s + o) * 2 - 1)); a *= 0.5; F *= 2.05; } return v; };
  return SCENERY.ridges.map((R, ri) => {
    const V: V3[][] = [];
    for (let s = 0; s <= M; s++) {
      const a = ((s % M) / M) * Math.PI * 2, x = Math.cos(a) * R.f + 40 + ri * 17, z = Math.sin(a) * R.f + 40, h = R.h[0] + (R.h[1] - R.h[0]) * Math.min(1, ridged(x, z, 3 + ri) ** 1.5 * (0.5 + 0.8 * noise(x * 0.4, z * 0.4, 6))), r0 = ri ? R.r0 : last(a), y0 = ri ? 4 : top - 1.5;
      V.push(Array.from({ length: J }, (_, j) => {
        const t = j / (J - 1), m = Math.sin(t * Math.PI) ** 0.8, spur = (ridged(x * 2.6 + t * 0.7, z * 2.6 - t * 0.5, 20 + ri) - 0.5) * (h - y0) * 0.42 * m, n = (noise((s % M) * 0.7 + 100, j * 0.8 + ri * 30, 5) - 0.5) * 5 * m;
        return P(a, r0 + (R.r1 - r0) * (t + (ridged(x * 1.7, z * 1.7 + t, 31) - 0.5) * 0.16 * m), y0 + (h - y0) * t ** 1.35 + spur + n);
      }));
    }
    for (let j = 0; j < J; j++) V[M][j] = V[0][j];
    const N = V.map((_, s) => V[s].map((_, j): V3 => { const a = V[(s + 1) % M][j], b = V[(s + M - 1) % M][j], c = V[s][Math.min(J - 1, j + 1)], d = V[s][Math.max(0, j - 1)], u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], w = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, o = n[1] < 0 ? -1 : 1; return [n[0] * o / l, n[1] * o / l, n[2] * o / l]; }));
    // Màu đỉnh mang số liệu: đỏ = phần rừng, lục = độ cao 0…1
    const col = new THREE.Color(), hexOf = (y: number) => { col.setRGB(R.wood, Math.min(1, Math.max(0, (y - 14) / 105)), 0, THREE.LinearSRGBColorSpace); return col.getHex(); };
    for (let s = 0; s < M; s++) for (let j = 0; j + 1 < J; j++) { const u = [0.1 + ri * 0.12, K.hill]; k.quad('far', V[s][j], V[s + 1][j], V[s + 1][j + 1], V[s][j + 1], [u, u, u, u], hexOf((V[s][j][1] + V[s + 1][j + 1][1]) / 2), [1, 1, 1, 1], [N[s][j], N[s + 1][j], N[s + 1][j + 1], N[s][j + 1]]); }
    return V;
  });
}

function card(k: Mold, x: number, y: number, z: number, w: number, h: number, yaw: number, t: number[], v: number, lean = 0) {
  const c = Math.cos(yaw) * w / 2, s = Math.sin(yaw) * w / 2, lx = -Math.sin(yaw) * lean, lz = Math.cos(yaw) * lean, K4 = [v * 0.72, v * 0.72, v * 1.1, v * 1.1];
  k.quad('grass', [x - c, y, z - s], [x + c, y, z + s], [x + c + lx, y + h, z + s + lz], [x - c + lx, y + h, z - s + lz], [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]], 0xffffff, K4);
}

function trees(k: Mold, hill: V3[][]) {
  // Cây trên bậc ruộng, mọc thành cụm; ba tấm bắt chéo nên đi vòng quanh vẫn tròn tán
  for (let i = 0; i < SCENERY.trees; i++) {
    const grove = Math.floor(i / 7), a = hash(grove, 11) * Math.PI * 2 + (hash(i, 12) - 0.5) * 0.24, l = Math.min(SCENERY.layers - 1, Math.floor(1 + hash(grove, 13) ** 1.2 * (SCENERY.layers - 2) + hash(i, 14) * 2)), r = edge(a, l) + 0.7 + hash(i, 15) * 3.6, x = Math.cos(a) * r, z = Math.sin(a) * r, y = levelY(l + 1) - 0.15;
    const old = hash(i, 16) < 0.13, h = old ? 5 + hash(i, 17) * 3 : 6.5 + hash(i, 17) ** 1.4 * 8, w = h * (old ? 0.62 : 0.46), t = old ? ATLASF.bare : ATLASF.pine[Math.floor(hash(i, 18) * 3)], v = 0.82 + hash(i, 19) * 0.36, q = hash(i, 20) * 3;
    for (let m = 0; m < 3; m++) card(k, x, y, z, w, h, q + m * 1.047, t, v * (1 - m * 0.06), (hash(i, m) - 0.5) * h * 0.03);
  }
  // Bụi rậm đọng tuyết trên bờ
  for (let i = 0; i < 260; i++) { const a = hash(i, 31) * Math.PI * 2, l = 1 + Math.floor(hash(i, 32) * (SCENERY.layers - 1)), r = edge(a, l) + 0.5, h = 0.8 + hash(i, 33) * 1, q = -a + Math.PI / 2; card(k, Math.cos(a) * r, levelY(l + 1), Math.sin(a) * r, h * 2.4, h, -q, ATLASF.bush, 0.75 + hash(i, 34) * 0.35); }
  // Rừng trên sườn đồi gần
  const M = hill.length - 1, J = hill[0].length;
  for (let i = 0; i < SCENERY.forest; i++) {
    const s = hash(i, 41) * M, j = hash(i, 42) * (J - 1.2), s0 = Math.floor(s), j0 = Math.floor(j), u = s - s0, v = j - j0;
    if (noise(s0 * 0.12, j * 0.35, 44) < 0.36) continue;
    const at = (c: number) => (hill[s0][j0][c] * (1 - u) + hill[(s0 + 1) % M][j0][c] * u) * (1 - v) + (hill[s0][j0 + 1][c] * (1 - u) + hill[(s0 + 1) % M][j0 + 1][c] * u) * v, h = 5.5 + hash(i, 43) * 6, x = at(0), z = at(2), q = hash(i, 45) * 3, w = 0.6 + hash(i, 46) * 0.4, t = ATLASF.pine[i % 3];
    card(k, x, at(1) - 0.9, z, h * 0.48, h, q, t, w); card(k, x, at(1) - 0.9, z, h * 0.48, h, q + 1.57, t, w * 0.94);
  }
}

/** Nhà sàn trên sườn: sàn cao, vách gỗ, mái dày phủ tuyết, vài ô cửa sáng đèn, khói bếp. */
function cabins(k: Mold, plumes: Plume[]) {
  for (let i = 0; i < SCENERY.houses; i++) {
    const a = (i / SCENERY.houses) * Math.PI * 2 + hash(i, 21) * 0.3, l = 3 + Math.floor(hash(i, 22) * 6), r = edge(a, l) + 3, y = levelY(l + 1), w = 3.2 + hash(i, 23) * 1.6, d = 2.2, h = 2.5, wall = [0x6e5138, 0x8a7250, 0x5c4634][i % 3];
    const c = Math.cos(a), s = Math.sin(a), Q = (u: number, v: number, t: number): V3 => [c * (r + t) + s * u, y + v, s * (r + t) - c * u];   // u dọc nhà, t: xa tâm
    const face = (p: V3[], hex: number, kind = K.plain, v = 1) => { k.quad('far', p[0], p[1], p[2], p[3], O4(0, kind), hex, [v * 0.8, v * 0.8, v, v]); };
    const box = (u0: number, u1: number, v0: number, v1: number, t0: number, t1: number, hex: number) => { face([Q(u1, v0, t0), Q(u0, v0, t0), Q(u0, v1, t0), Q(u1, v1, t0)], hex); face([Q(u0, v0, t1), Q(u1, v0, t1), Q(u1, v1, t1), Q(u0, v1, t1)], hex); face([Q(u0, v0, t0), Q(u0, v0, t1), Q(u0, v1, t1), Q(u0, v1, t0)], hex); face([Q(u1, v0, t1), Q(u1, v0, t0), Q(u1, v1, t0), Q(u1, v1, t1)], hex); };
    for (const u of [-w + 0.2, 0, w - 0.2]) for (const t of [-d + 0.2, d - 0.2]) box(u - 0.11, u + 0.11, -0.4, 1.1, t - 0.11, t + 0.11, 0x3c2e26);
    box(-w - 0.15, w + 0.15, 1.05, 1.22, -d - 0.6, d, 0x54402f); box(-w, w, 1.22, 1.2 + h, -d, d, wall);
    for (const u of [-0.62, 0, 0.62]) { const lit = hash(i, u + 3) < 0.55, q = u * w; face([Q(q + 0.45, 1.9, -d - 0.03), Q(q - 0.45, 1.9, -d - 0.03), Q(q - 0.45, 2.9, -d - 0.03), Q(q + 0.45, 2.9, -d - 0.03)], lit ? 0xffb45c : 0x1c1a1a, lit ? K.lit : K.plain); face([Q(q + 0.55, 2.9, -d - 0.05), Q(q - 0.55, 2.9, -d - 0.05), Q(q - 0.55, 3, -d - 0.05), Q(q + 0.55, 3, -d - 0.05)], 0x3a2c22); }
    const e = 0.9, y1 = 1.05 + h, ry = y1 + 2.3;
    for (const g of [-1, 1]) { const O = [Q(w + e, y1, g * (d + e)), Q(-w - e, y1, g * (d + e)), Q(-w - e * 0.7, ry, 0), Q(w + e * 0.7, ry, 0)], up = (p: V3, m: number): V3 => [p[0], p[1] + m, p[2]]; const A = g < 0 ? O : [O[1], O[0], O[3], O[2]]; face(A.map((p) => up(p, 0.32)), 0xdde6f0, K.plain, 1.05); face([A[0], A[1], up(A[1], 0.32), up(A[0], 0.32)], 0x6a5a44); }
    for (const g of [-1, 1]) { const A = Q(g * (w + e * 0.5), y1, -d - 0.5), B = Q(g * (w + e * 0.5), y1, d + 0.5), C = Q(g * (w + e * 0.5), ry, 0), t = [0, K.plain]; if (g > 0) k.tri('far', B, A, C, t, t, t, wall); else k.tri('far', A, B, C, t, t, t, wall); }
    if (i % 2 === 0) { const p = Q(w * 0.4, ry + 0.2, 0); plumes.push({ x: p[0], y: p[1], z: p[2], size: 2.4, rise: 11, n: 8, hex: 0xc8d2de, alpha: 0.4, wind: [0.45, 0.1] }); }
  }
}

/** Dựng cảnh xa; nhà bốc khói thêm vào `plumes` (vẽ chung một lưới với lửa). */
export function buildSaPaScenery(plumes: Plume[]): THREE.Mesh[] {
  const k = new Mold(), t = new Mold(), out: THREE.Mesh[] = [];
  terraces(k); const hills = mountains(k); cabins(k, plumes); trees(t, hills[0]);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => { const o = new THREE.Mesh(g, m); o.name = name; o.frustumCulled = false; o.userData.noBulletHoles = true; o.userData.keepMaterial = true; out.push(o); return o; };
  add(k.geometry('far')!, landMaterial(), 'sapa-far'); add(t.geometry('grass')!, treeMaterial(), 'sapa-cay-xa');
  out.push(mistMesh());
  return out;
}

/** Sương trôi ngang giữa các lớp núi: tấm ảnh nhiễu rộng, mép tan, trôi rất chậm. */
function mistMesh() {
  const p: number[] = [], u: number[] = [], q: number[] = [], nn: number[] = [], idx: number[] = [], RING = [[112, 11, 66, 15, 13], [160, 17, 98, 22, 12], [214, 27, 140, 32, 11]];
  RING.forEach(([r, y, w, h, n], ri) => { for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash(i, ri, 51) * 0.45, R = r + (hash(i, ri, 52) - 0.5) * 10, x = Math.cos(a) * R, z = Math.sin(a) * R, W = w * (0.7 + hash(i, ri, 53) * 0.6) / 2, H = h * (0.7 + hash(i, ri, 54) * 0.6) / 2, Y = y + hash(i, ri, 55) * h * 0.5, b = p.length / 3;
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x - Math.sin(a) * W * s, Y + H * t, z + Math.cos(a) * W * s); u.push(s, t); nn.push(-Math.cos(a), 0, -Math.sin(a)); q.push(hash(i, ri, 56), 0.5 + hash(i, ri, 57) * 0.4); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(idx);
  const time = { value: 0 }, H = SCENERY.haze.color, m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: time, uNoise: { value: flameNoise() } },
    vertexShader: 'attribute vec2 aSeed; varying vec2 vU, vS; void main() { vU = uv; vS = aSeed; vec2 v = normalize(cameraPosition.xz - position.xz); vS.y *= smoothstep(0.06, 0.4, abs(dot(v, normalize(normal.xz)))); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `uniform sampler2D uNoise; uniform float uTime; varying vec2 vU, vS;
void main() {
  vec2 q = vec2(vU.x * 0.32 + vS.x * 7.0 - uTime * 0.0021, vU.y * 0.13 + vS.x * 3.0); float n = texture2D(uNoise, q).r * 0.62 + texture2D(uNoise, q * 2.7 + 0.37 + uTime * 0.0013).g * 0.42;
  float e = smoothstep(1.0, 0.35, abs(vU.x)) * smoothstep(-1.0, -0.35, vU.y) * smoothstep(1.0, 0.0, vU.y + (n - 0.5) * 0.8);
  gl_FragColor = vec4(${v3(H.map((v) => v * 1.16))} * (0.94 + 0.16 * n), e * smoothstep(0.34, 0.74, n) * vS.y);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  m.name = 'sapa-suong';
  const o = new THREE.Mesh(g, m); o.name = 'sapa-suong'; o.frustumCulled = false; o.renderOrder = 1; o.userData.noBulletHoles = true; o.userData.keepMaterial = true;
  o.onBeforeRender = () => { time.value = (performance.now() / 1000) % 36000; };
  return o;
}
