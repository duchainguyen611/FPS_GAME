import * as THREE from 'three';
import { LIGHTING, moodOf } from '../../game/graphics';
import { noiseField } from '../flame';
import type { MapId } from '../mapData';
import { hash, noise, type V3 } from '../saPa/kit';

/**
 * Đồ nghề chung cho cảnh thiên nhiên bao quanh 4 map đặt bom (biển, núi, đồng lúa, sông nước). Mọi thứ ở đây chỉ để nhìn:
 * không va chạm, không đổ bóng, ánh sáng và khí trời tính trong shader riêng. Chân trời lấy đúng màu bầu trời của map
 * ({@link moodOf}) nên đất, nước tan vào trời, không có vạch.
 */
export const OUTSIDE_LIGHT = {
  /** Nắng, trời, ánh hắt (tuyến tính): khớp nắng chiều của game, chỗ khuất sáng hơn trong phố một chút vì trống trải. */
  sun: [1.16, 1.03, 0.82] as V3, sky: [0.27, 0.33, 0.41] as V3, bounce: [0.1, 0.1, 0.085] as V3,
  /**
   * Từ quãng này (m) độ sâu được chia lại cho cảnh xa (xem {@link PUT}). Phải xa hơn mọi chỗ của phố nhìn từ trong
   * map (xa nhất: góc chéo Thành Phố ~212 m), vì phố vẫn ghi độ sâu thường.
   */
  deep: 230,
  /** Xa nhất còn chia nấc (m, bằng tầm xa của máy quay CAMERA_VIEW.far), và quãng đầu (theo log khoảng cách) chuyển dần từ cách chia thường sang chia đều. */
  end: 2600, ease: 0.25,
};
/** Khí trời của một cảnh: bắt đầu mờ, độ dài mờ (m), sắc xanh của quãng giữa; `mist`: sương đọng dưới thung từ quãng `from`, tan ở độ cao `y` + `thick`. */
export interface Haze { from: number; len: number; tint: V3; mist?: { y: number; thick: number; k: number; from: number } }

const f = (v: number) => v.toFixed(5);
export const v3 = (a: readonly number[]) => `vec3(${a.map(f).join(', ')})`;
const lin = (hex: number) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const unit = (v: readonly number[]) => { const l = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / l); };
/** Hướng tới mặt trời. */
export const SUN_DIR = unit(LIGHTING.sunPosition) as V3;

/** Bề rộng quãng xa theo log, và phần nấc chia đều: độ dốc đầu quãng bằng cách chia thường (không gãy khúc), tổng đúng bằng số nấc còn lại. */
const SPAN = Math.log(OUTSIDE_LIGHT.end / OUTSIDE_LIGHT.deep), EASED = OUTSIDE_LIGHT.ease * (1 - Math.exp(-SPAN / OUTSIDE_LIGHT.ease)), EVEN = (1 - EASED) / (SPAN - EASED);

/**
 * GLSL đặt đỉnh: xa hơn {@link OUTSIDE_LIGHT.deep} thì chia lại độ sâu, vẫn đúng thứ tự trước sau và không bị mặt cắt xa xén.
 * Bộ nhớ độ sâu 24 bit chỉ còn vài nghìn nấc cho mọi thứ ở xa; chia theo 1/khoảng cách như thường thì ở 500 m mỗi nấc dày hơn 1 m, chân
 * rừng và sườn núi tranh nhau từng điểm ảnh nên nhấp nháy (người dùng 2027-01-02). Ở đây các nấc rải theo log khoảng cách: nấc ở 500 m
 * mỏng đi hơn 3 lần, ở 1 km hơn 6 lần. Tam giác ở xa nhỏ so với khoảng cách nên nội suy thẳng giữa các đỉnh vẫn đúng.
 */
export const PUT = /* glsl */ `
vec4 put(vec3 p) {
  vec4 v = viewMatrix * vec4(p, 1.0), q = projectionMatrix * v; float d = -v.z;
  if (d > ${f(OUTSIDE_LIGHT.deep)}) {
    if (projectionMatrix[0][2] != 0.0 || projectionMatrix[1][2] != 0.0) q.z = min(q.z, q.w * 0.99999);   // máy quay phản chiếu của mặt hồ
    else {
      float zI = 0.999999, zD = -projectionMatrix[2][2] + projectionMatrix[3][2] / ${f(OUTSIDE_LIGHT.deep)}, x = min(log(d / ${f(OUTSIDE_LIGHT.deep)}), ${f(SPAN)});
      q.z = (zD + (zI - zD) * (${f(EVEN)} * x + ${f((1 - EVEN) * OUTSIDE_LIGHT.ease)} * (1.0 - exp(-x / ${f(OUTSIDE_LIGHT.ease)})))) * q.w;
    }
  }
  return q;
}`;

/** GLSL dùng chung ở bước tô: trời theo hướng, khí trời, ánh sáng. */
export function skyGlsl(map: MapId, haze: Haze) {
  const m = moodOf(map), L = OUTSIDE_LIGHT;
  return /* glsl */ `
const vec3 SUN = ${v3(SUN_DIR)}, GLOW = ${v3(unit([-190, 150, 133]))};
vec3 skyAt(vec3 d) {
  float h = d.y, s = max(dot(d, GLOW), 0.0);
  vec3 c = h > 0.12 ? mix(${v3(lin(m.mid))}, ${v3(lin(m.top))}, clamp((h - 0.12) / 0.6, 0.0, 1.0)) : mix(${v3(lin(m.low))}, ${v3(lin(m.mid))}, clamp((h + 0.1) / 0.22, 0.0, 1.0));
  return c + ${v3(lin(m.glow))} * (pow(s, 60.0) * 0.22 + pow(s, 6.0) * 0.1);
}
vec3 air(vec3 c, vec3 p) {
  vec3 r = p - cameraPosition; float d = length(r), t = 1.0 - exp(-max(0.0, d - ${f(haze.from)}) / ${f(haze.len)});
  vec3 far = skyAt(normalize(vec3(r.x, max(r.y, 0.0), r.z)));
  c = mix(c, mix(far * ${v3(haze.tint)}, far, t * t * t * t), t);${haze.mist ? `
  float m = exp(-max(0.0, p.y - ${f(haze.mist.y)}) / ${f(haze.mist.thick)}) * smoothstep(${f(haze.mist.from)}, ${f(haze.mist.from * 2.4)}, d) * ${f(haze.mist.k)};
  c = mix(c, far * 0.94, m);` : ''}
  return c;
}
vec3 lit(vec3 c, vec3 n, float shade) { return c * (${v3(L.sun)} * max(dot(n, SUN), 0.0) * shade + ${v3(L.sky)} * (0.5 + 0.5 * n.y) + ${v3(L.bounce)}); }`;
}
const END = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

let relief: THREE.DataTexture | null = null;
/** Ảnh nhiễu lặp mép dùng chung: R G = độ nghiêng, B = độ cao nhấp nhô, A = hạt mịn. */
export function reliefMap(): THREE.DataTexture {
  if (relief) return relief;
  const n = 256, a = noiseField(n, 4, 4, 83, 6), b = noiseField(n, 9, 9, 89, 5), c = noiseField(n, 26, 26, 97, 3), h = new Float32Array(n * n), o = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) h[i] = a[i] * 0.62 + (1 - Math.abs(b[i] * 2 - 1)) * 0.38;
  const q = (v: number) => Math.max(0, Math.min(255, v)), at = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    o[i] = q(127.5 + (at(x + 1, y) - at(x - 1, y)) * 900); o[i + 1] = q(127.5 + (at(x, y + 1) - at(x, y - 1)) * 900);
    o[i + 2] = q((0.5 + (h[y * n + x] - 0.5) * 1.6) * 255); o[i + 3] = q((0.5 + (c[y * n + x] - 0.5) * 1.8) * 255);
  }
  relief = new THREE.DataTexture(o, n, n, THREE.RGBAFormat);
  relief.wrapS = relief.wrapT = THREE.RepeatWrapping; relief.generateMipmaps = true; relief.minFilter = THREE.LinearMipmapLinearFilter; relief.magFilter = THREE.LinearFilter; relief.anisotropy = 4; relief.needsUpdate = true;
  return relief;
}

/** Lưới cảnh ngoài: luôn vẽ, không bóng, không dính vết đạn, giữ vật liệu riêng. Vẽ sau phố (`order` 1) nên phần bị nhà che gần như không tốn gì. */
export function sceneryMesh(g: THREE.BufferGeometry, m: THREE.Material, name: string, order = 1): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.name = m.name = name; o.frustumCulled = false; o.renderOrder = order;
  o.castShadow = o.receiveShadow = false;
  o.userData.noBulletHoles = o.userData.keepMaterial = true;
  // Treo ảnh ngay trên vật liệu để bước đưa ảnh lên card dưới màn hình chờ (game.ts) thấy được, không đợi khung đầu tiên
  for (const [k, u] of Object.entries((m as THREE.ShaderMaterial).uniforms ?? {})) if ((u.value as THREE.Texture | null)?.isTexture) Object.assign(m, { [`tex_${k}`]: u.value });
  return o;
}

/**
 * Vật liệu mặt đất. `surface`: GLSL của riêng cảnh, sửa `c` (màu), `n` (pháp tuyến), `shade` (phần nắng), `raw` (1 = giữ màu, không
 * tính nắng: mặt nước ruộng); đọc được `vP` (chỗ), `vC` (3 số liệu / màu theo đỉnh), `vK` (loại bề mặt), `far` (khoảng cách).
 */
export function landMaterial(map: MapId, haze: Haze, surface: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: reliefMap() } }, vertexColors: true,
    vertexShader: /* glsl */ `attribute float aKind; varying vec3 vP, vN, vC; varying float vK; ${PUT}
void main() { vP = position; vN = normal; vC = color; vK = aKind; gl_Position = put(position); }`,
    fragmentShader: /* glsl */ `uniform sampler2D uT; varying vec3 vP, vN, vC; varying float vK;
${skyGlsl(map, haze)}
float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
vec3 bump(vec3 n, vec2 d, float k) { return normalize(n + vec3((d.x - 0.5) * k, 0.0, (d.y - 0.5) * k)); }
${surface}
void main() {
  vec3 n = normalize(vN), c = vC; float shade = 1.0, raw = 0.0, far = length(vP - cameraPosition);
  surface(c, n, shade, raw, far);
  gl_FragColor = vec4(air(mix(lit(c, n, shade), c, raw), vP), 1.0);${END}
}` });
}

/** Mặt nước rộng (biển, sông): `calm` 0…1 nước lặng; `foam`: có sóng vỗ bờ theo `aShore` (m cách mép nước). */
export interface WaterLook { deep: V3; shallow: V3; calm: number; foam: boolean; /** Bóng cây ven bờ hắt xuống nước khi nhìn xiên (null = biển thoáng). */ bank: V3 | null; /** Bèo lục bình trôi từng đám (0 = không). */ weed?: number }
export function waterMaterial(map: MapId, haze: Haze, W: WaterLook): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: reliefMap() }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `attribute float aShore; varying vec3 vP; varying float vS; ${PUT}
void main() { vP = position; vS = aShore; gl_Position = put(position); }`,
    fragmentShader: /* glsl */ `uniform sampler2D uT; uniform float uTime; varying vec3 vP; varying float vS;
${skyGlsl(map, haze)}
void main() {
  vec3 V = cameraPosition - vP; float d = length(V), t = uTime; V /= d;
  vec2 p = vP.xz, s = (texture2D(uT, p / 7.0 + vec2(t * 0.021, t * 0.013)).rg - 0.5) * smoothstep(90.0, 8.0, d) * 0.55
    + (texture2D(uT, p.yx / 23.0 + vec2(-t * 0.012, t * 0.009)).rg - 0.5) * smoothstep(320.0, 30.0, d) * 0.8
    + (texture2D(uT, p / 87.0 + vec2(t * 0.0042, -t * 0.0031)).rg - 0.5) * 0.9;
  vec3 n = normalize(vec3(s.x * ${f(1 - W.calm)}, 1.0, s.y * ${f(1 - W.calm)}));
  float fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 R = reflect(-V, n); R.y = abs(R.y);
  vec3 sky = skyAt(R);${W.bank ? `
  sky = mix(${v3(W.bank)}, sky, smoothstep(-0.02, 0.2, R.y + (s.x + s.y) * 0.05 + 0.1 * smoothstep(60.0, 400.0, d)));` : ''}
  float broad = texture2D(uT, p / 260.0 + t * 0.0006).b;
  vec3 deep = mix(${v3(W.shallow)}, ${v3(W.deep)}, 1.0 - exp(-max(vS, 0.0) / ${W.foam ? '26.0' : '9.0'})) * (0.78 + 0.44 * broad);
  vec3 c = mix(deep, sky, min(fr, ${f(W.foam ? 0.62 : 0.56)}));
  // Vệt nắng lấp lánh: hạt sáng nhỏ dần theo khoảng cách
  float g = pow(max(dot(R, SUN), 0.0), 90.0), k = texture2D(uT, p / 3.1 + t * 0.05).a * texture2D(uT, p.yx / 5.3 - t * 0.043).a;
  c += vec3(1.0, 0.9, 0.7) * g * smoothstep(0.24, 0.5, k) * ${f(1.5 * (1 - W.calm * 0.7))};${W.foam ? `
  // Sóng vỗ bờ: từng lớp bọt chạy vào rồi tan, ngoài khơi lác đác sóng bạc đầu
  float w = texture2D(uT, p / 31.0).b, m = texture2D(uT, p / 4.3 + vec2(0.0, t * 0.02)).b * 0.6 + texture2D(uT, p / 1.7 - t * 0.015).a * 0.5;
  float ph = vS / 7.5 + t * 0.11 + w * 1.5, q = fract(ph), front = smoothstep(0.0, 0.05, q) * smoothstep(0.42, 0.06, q);
  float shoreK = smoothstep(26.0, 2.0, vS) * step(-1.0, vS), lace = smoothstep(0.34, 0.62, m + front * 0.5 - 0.16);
  float foam = front * lace * shoreK + smoothstep(1.9, 0.0, vS + (m - 0.5) * 2.0 + sin(t * 0.7 + w * 9.0) * 0.5) * 0.9;
  foam += smoothstep(0.80, 0.94, texture2D(uT, p / vec2(38.0, 13.0) + vec2(t * 0.011, t * 0.02)).b) * smoothstep(0.52, 0.75, texture2D(uT, p / 9.0 + t * 0.01).a) * smoothstep(420.0, 60.0, d) * smoothstep(20.0, 60.0, vS) * 0.55;
  c = mix(c, vec3(0.86, 0.90, 0.90), clamp(foam, 0.0, 0.92));` : ''}
${W.weed ? `
  float wd = texture2D(uT, p / vec2(61.0, 83.0) + t * 0.0004).b * 0.7 + texture2D(uT, p / 9.0 + t * 0.0004).b * 0.3, e = texture2D(uT, p / 1.9 + t * 0.002).a;
  c = mix(c, mix(vec3(0.05, 0.09, 0.03), vec3(0.17, 0.24, 0.07), e) * (0.75 + 0.5 * max(n.x + 0.5, 0.0)), smoothstep(${f(1 - W.weed)}, ${f(1.05 - W.weed)}, wd + (e - 0.5) * 0.12) * smoothstep(500.0, 160.0, d));` : ''}
  gl_FragColor = vec4(air(c, vP), 1.0);${END}
}` });
}
/** Mặt nước chạy theo giờ. */
export function waterMesh(g: THREE.BufferGeometry, m: THREE.ShaderMaterial, name: string): THREE.Mesh {
  const o = sceneryMesh(g, m, name);
  o.onBeforeRender = () => { m.uniforms.uTime.value = (performance.now() / 1000) % 7200; };
  return o;
}

/** Vùng chơi hình chữ nhật [minX, minZ, maxX, maxZ]. */
export type Rim = readonly [number, number, number, number];
/** Khoảng cách từ (x, z) tới mép vùng chơi (m); âm = ở trong. */
export function rimDist(R: Rim, x: number, z: number) {
  const dx = Math.max(R[0] - x, x - R[2]), dz = Math.max(R[1] - z, z - R[3]);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
}
/** Điểm cách mép vùng chơi `d` mét theo tia góc `a` từ tâm. */
export function rimPoint(R: Rim, a: number, d: number): [number, number] {
  const cx = (R[0] + R[2]) / 2, cz = (R[1] + R[3]) / 2, c = Math.cos(a), s = Math.sin(a);
  let lo = 0, hi = Math.hypot(R[2] - R[0], R[3] - R[1]) + Math.max(0, d) * 1.5;
  for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (rimDist(R, cx + c * m, cz + s * m) < d) lo = m; else hi = m; }
  return [cx + c * hi, cz + s * hi];
}

/** Mặt đất dạng mạng nhện quanh vùng chơi: `rings` = khoảng cách từng vòng tới mép; đọc lại độ cao bằng {@link Web.at}. */
export class Web {
  readonly p: Float32Array; readonly nrm: Float32Array; readonly col: Float32Array; readonly kind: Float32Array;
  readonly M: number;
  constructor(readonly N: number, readonly rings: number[], rim: Rim, height: (x: number, z: number, d: number, a: number) => number) {
    const M = this.M = rings.length, cx = (rim[0] + rim[2]) / 2, cz = (rim[1] + rim[3]) / 2;
    this.p = new Float32Array(N * M * 3); this.nrm = new Float32Array(N * M * 3); this.col = new Float32Array(N * M * 3).fill(1); this.kind = new Float32Array(N * M);
    // Vòng gần theo đúng chữ nhật, vòng xa dần thành tròn
    for (let s = 0; s < N; s++) {
      const a = (s / N) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      let r0 = 0;
      for (let j = 0; j < M; j++) {
        const d = rings[j], [bx, bz] = rimPoint(rim, a, d), rr = Math.hypot(bx - cx, bz - cz);
        const round = Math.min(1, Math.max(0, (d - 40) / 160)), flat = ((rim[2] - rim[0] + rim[3] - rim[1]) / 4) * 1.2 + d, r = Math.max(r0 + 0.05, rr + (flat - rr) * round); r0 = r;
        const x = cx + c * r, z = cz + sn * r, i = (s * M + j) * 3;
        this.p[i] = x; this.p[i + 1] = height(x, z, rimDist(rim, x, z), a); this.p[i + 2] = z;
      }
    }
    this.relight();
  }
  /** Tính lại pháp tuyến. */
  relight() {
    const { N, M, p, nrm } = this;
    for (let s = 0; s < N; s++) for (let j = 0; j < M; j++) {
      const A = (((s + 1) % N) * M + j) * 3, B = (((s + N - 1) % N) * M + j) * 3, C = (s * M + Math.min(M - 1, j + 1)) * 3, D = (s * M + Math.max(0, j - 1)) * 3;
      const ux = p[A] - p[B], uy = p[A + 1] - p[B + 1], uz = p[A + 2] - p[B + 2], wx = p[C] - p[D], wy = p[C + 1] - p[D + 1], wz = p[C + 2] - p[D + 2];
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = (Math.hypot(x, y, z) || 1) * (y < 0 ? -1 : 1), i = (s * M + j) * 3;
      nrm[i] = x / l; nrm[i + 1] = y / l; nrm[i + 2] = z / l;
    }
  }
  /** Điểm trên mặt đất ở góc `s` (0…N) và vòng `j` (0…M−1, có thể lẻ). */
  at(s: number, j: number): V3 {
    const { N, M, p } = this, s0 = ((Math.floor(s) % N) + N) % N, j0 = Math.min(M - 2, Math.max(0, Math.floor(j))), u = s - Math.floor(s), v = Math.min(1, Math.max(0, j - j0)), o: V3 = [0, 0, 0];
    for (let c = 0; c < 3; c++) o[c] = (p[(s0 * M + j0) * 3 + c] * (1 - u) + p[(((s0 + 1) % N) * M + j0) * 3 + c] * u) * (1 - v) + (p[(s0 * M + j0 + 1) * 3 + c] * (1 - u) + p[(((s0 + 1) % N) * M + j0 + 1) * 3 + c] * u) * v;
    return o;
  }
  /** Vòng (có thể lẻ) ứng với khoảng cách `d` tới mép vùng chơi. */
  ringOf(d: number) { const r = this.rings; let j = 0; while (j < r.length - 2 && r[j + 1] < d) j++; return j + Math.min(1, Math.max(0, (d - r[j]) / (r[j + 1] - r[j]))); }
  /** Đổ vào bộ gom; mặt trên quay lên trời. */
  into(o: Solids) {
    const b = o.p.length / 3, { N, M } = this, push = (to: number[], from: Float32Array) => { for (let i = 0; i < from.length; i++) to.push(from[i]); };
    push(o.p, this.p); push(o.n, this.nrm); push(o.c, this.col); push(o.k, this.kind);
    for (let s = 0; s < N; s++) for (let j = 0; j + 1 < M; j++) { const A = b + s * M + j, B = b + ((s + 1) % N) * M + j; o.i.push(A, B, B + 1, A, B + 1, A + 1); }
  }
}

/** Bộ gom khối đặc của cảnh ngoài (đất, đá, đồ vật) thành một lưới. */
export class Solids {
  p: number[] = []; n: number[] = []; c: number[] = []; k: number[] = []; i: number[] = [];
  geometry() {
    const g = new THREE.BufferGeometry(), A = (a: number[], s: number) => new THREE.Float32BufferAttribute(a, s);
    g.setAttribute('position', A(this.p, 3)); g.setAttribute('normal', A(this.n, 3)); g.setAttribute('color', A(this.c, 3)); g.setAttribute('aKind', A(this.k, 1));
    g.setIndex(this.i); return g;
  }
  /** Tảng đá: khối tròn méo theo nhiễu. `col`: ba số đưa vào shader của cảnh. */
  rock(x: number, y: number, z: number, rx: number, ry: number, rz: number, seed: number, kind: number, col: V3, detail = 1) {
    const g = ROCK[detail] ??= weld(new THREE.IcosahedronGeometry(1, detail)), P = g.p, b = this.p.length / 3, q = hash(seed, 3) * 6.283, cs = Math.cos(q), sn = Math.sin(q), V: number[] = [], N = new Float32Array(P.length);
    for (let i = 0; i < P.length; i += 3) {
      const k = 0.72 + 0.56 * noise(P[i] * 1.7 + seed * 7.1 + 50, P[i + 2] * 1.7 + P[i + 1] * 1.3 + 50, seed % 97), X = P[i] * rx * k, Z = P[i + 2] * rz * k;
      V.push(x + X * cs - Z * sn, y + P[i + 1] * ry * k, z + X * sn + Z * cs);
    }
    for (let t = 0; t < g.i.length; t += 3) {
      const a = g.i[t] * 3, d = g.i[t + 1] * 3, e = g.i[t + 2] * 3, ux = V[d] - V[a], uy = V[d + 1] - V[a + 1], uz = V[d + 2] - V[a + 2], wx = V[e] - V[a], wy = V[e + 1] - V[a + 1], wz = V[e + 2] - V[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      for (const o of [a, d, e]) { N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; }
      this.i.push(b + g.i[t], b + g.i[t + 1], b + g.i[t + 2]);
    }
    for (let i = 0; i < V.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; this.p.push(V[i], V[i + 1], V[i + 2]); this.n.push(N[i] / l, N[i + 1] / l, N[i + 2] / l); this.c.push(...col); this.k.push(kind); }
  }
}
const ROCK: { p: number[]; i: number[] }[] = [];
/** Gộp đỉnh trùng của khối 20 mặt để đá tròn liền, không gãy cạnh. */
function weld(g: THREE.BufferGeometry) {
  const a = g.getAttribute('position'), key = new Map<string, number>(), p: number[] = [], i: number[] = [];
  for (let v = 0; v < a.count; v++) { const k = [a.getX(v), a.getY(v), a.getZ(v)], s = k.map((q) => q.toFixed(3)).join(); let n = key.get(s); if (n === undefined) { key.set(s, n = p.length / 3); p.push(...k); } i.push(n); }
  return { p, i };
}

/** Tấm mặt nước hình mạng nhện quanh vùng chơi theo các vòng `rings`; `shore(x, z)`: mét cách mép nước. */
export function waterSheet(rim: Rim, y: number, rings: number[], N: number, shore: (x: number, z: number, d: number, a: number) => number): THREE.BufferGeometry {
  const w = new Web(N, rings, rim, () => y), M = rings.length, s = new Float32Array(N * M), idx: number[] = [];
  for (let i = 0; i < s.length; i++) { const x = w.p[i * 3], z = w.p[i * 3 + 2]; s[i] = shore(x, z, rimDist(rim, x, z), (Math.floor(i / M) / N) * Math.PI * 2); }
  for (let a = 0; a < N; a++) for (let j = 0; j + 1 < M; j++) { const A = a * M + j, B = ((a + 1) % N) * M + j; idx.push(A, B, B + 1, A, B + 1, A + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(w.p, 3)); g.setAttribute('aShore', new THREE.BufferAttribute(s, 1)); g.setIndex(idx);
  return g;
}

/**
 * GLSL viền lá: bộ đệm khử răng cưa nhiều mẫu thì viền phủ một phần số mẫu (alphaToCoverage), không thì cắt cứng như thường. Cắt cứng ở rừng xa là
 * cả điểm ảnh đổi từ lá sang núi khi nhích chuột, cả sườn núi lấp lánh (người dùng 2027-01-02).
 */
const SOFT = /* glsl */ `uniform float uMany;
float soft(float a, float cut) { float e = uMany > 0.5 ? clamp((a - cut) / max(fwidth(a), 1e-3) + 0.5, 0.0, 1.0) : step(cut, a); if (e < 0.02) discard; return e; }`;
/** Cây của cảnh ngoài: mỗi cây một tấm ảnh luôn quay mặt về người nhìn, tất cả một lệnh vẽ. */
export class Trees {
  private a: number[] = []; private b: number[] = []; private c: number[] = [];
  get count() { return this.a.length / 4; }
  /** Chân từng cây [x, y, z, rộng] nối nhau (cho test). */
  get feet(): readonly number[] { return this.a; }
  /** Chân cây (x, y, z), rộng `w`, cao `h`; `uv` ô ảnh; `v` độ sáng, `warm` ngả vàng (−1…1); `sway` mức đung đưa; −1: mảng tán bám sườn núi, chân tan dần vào đất. */
  add(x: number, y: number, z: number, w: number, h: number, uv: readonly number[], v = 1, warm = 0, sway = 1) {
    const flip = hash(x, z, 5) < 0.5;
    this.a.push(x, y, z, w); this.b.push(h, v, warm, sway); this.c.push(flip ? uv[2] : uv[0], uv[1], flip ? uv[0] : uv[2], uv[3]);
  }
  mesh(map: MapId, haze: Haze, tex: THREE.Texture, name: string): THREE.Mesh {
    const g = new THREE.InstancedBufferGeometry(), A = (n: string, d: number[]) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(d), 4));
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    A('aAt', this.a); A('aLook', this.b); A('aUv', this.c); g.instanceCount = this.count;
    const time = { value: 0 }, L = OUTSIDE_LIGHT;
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { map: { value: tex }, uTime: time, uMany: { value: 0 } },
      vertexShader: /* glsl */ `attribute vec4 aAt, aLook, aUv; uniform float uTime; varying vec3 vP, vN; varying vec2 vT; varying vec4 vL; varying float vFoot; ${PUT}
void main() {
  vec3 to = cameraPosition - aAt.xyz; float d = length(to); to = normalize(vec3(to.x, 0.0, to.z) + vec3(1e-4, 0.0, 0.0));
  vec3 right = vec3(to.z, 0.0, -to.x), p = aAt.xyz + right * position.x * aAt.w + vec3(0.0, position.y * aLook.x, 0.0);
  p += right * sin(uTime * 0.9 + aAt.x * 0.23 + aAt.z * 0.31) * position.y * position.y * aLook.x * 0.012 * max(aLook.w, 0.0);
  vP = p; vN = to * 0.75 + right * position.x * 1.5 + vec3(0.0, position.y * 0.9 - 0.05, 0.0); vT = mix(aUv.xy, aUv.zw, vec2(position.x + 0.5, position.y)); vL = vec4(aLook.y, aLook.z, position.y, d);
  // Mọi điểm của tấm cây lấy độ sâu bằng khoảng cách tới gốc (kéo dọc tia nhìn nên hình không đổi): cây gần nằm trọn trước cây xa. Hai tấm phẳng
  // đứng sát nhau thì cắt xuyên nhau, dải giao nhau nhấp nháy theo mỗi lần nhích chuột.
  // Mảng tán bám sườn còn nhích lại gần để không cắt vào sườn: ở 300–900 m đường cắt ấy lấp lánh, chân mảng tan dần thay cho nó.
  float away = length(aAt.xz - cameraPosition.xz); vFoot = aLook.w < 0.0 ? position.y : 1.0;
  gl_Position = put(cameraPosition + (p - cameraPosition) * (away - (aLook.w < 0.0 ? 0.15 * aAt.w : 0.0)) / max(length(p.xz - cameraPosition.xz), 1e-3));
}`,
      fragmentShader: /* glsl */ `uniform sampler2D map; varying vec3 vP, vN; varying vec2 vT; varying vec4 vL; varying float vFoot; ${SOFT}
${skyGlsl(map, haze)}
void main() {
  vec4 t = texture2D(map, vT); float cut = mix(0.45, 0.2, smoothstep(40.0, 260.0, vL.w)) + 0.1 * smoothstep(300.0, 700.0, vL.w), edge = soft(t.a * smoothstep(0.18, 0.42, vFoot), cut);
  vec3 c = t.rgb * vL.x * mix(vec3(1.0), vec3(1.22, 1.06, 0.7), vL.y), n = normalize(vN);
  float dif = max(dot(n, SUN), 0.0) * 0.8 + 0.12;
  c *= ${v3(L.sun)} * dif + ${v3(L.sky)} * (0.72 + 0.4 * vL.z) + ${v3(L.bounce)};
  gl_FragColor = vec4(air(c * mix(0.62, 1.0, smoothstep(0.0, 0.3, vL.z)), vP), edge);${END}
}` });
    const o = sceneryMesh(g, m, name);
    o.onBeforeRender = (r) => { time.value = (performance.now() / 1000) % 7200; m.uniforms.uMany.value = (r.getRenderTarget()?.samples ?? 0) > 0 ? 1 : 0; };
    return o;
  }
}
/** Dừa dựng khối cho chỗ người chơi đứng gần: thân vào `Solids`, tàu lá là các dải gập chữ V dán ảnh lá, chung một lưới. */
export class Palms {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c: number[] = []; private i: number[] = [];
  /** Gốc (x, y, z), cao `h`, ngọn lệch `lean` mét về hướng `dir`; `kind`: loại bề mặt của thân. */
  add(solid: Solids, x: number, y: number, z: number, h: number, lean: number, dir: number, seed: number, uv: readonly number[], kind: number, bark: V3) {
    const S = 7, K = 10, dx = Math.sin(dir), dz = Math.cos(dir), at = (t: number): V3 => [x + dx * lean * t ** 1.9, y + h * t, z + dz * lean * t ** 1.9], b0 = solid.p.length / 3;
    for (let k = 0; k <= K; k++) { const t = k / K, q = at(t), r = 0.2 - 0.09 * t + 0.16 * Math.max(0, 1 - t * 9); for (let s = 0; s < S; s++) { const a = (s / S) * 6.2832; solid.p.push(q[0] + Math.cos(a) * r, q[1] - (k ? 0 : 0.4), q[2] + Math.sin(a) * r); solid.n.push(Math.cos(a), 0.05, Math.sin(a)); solid.c.push(...bark); solid.k.push(kind); } }
    for (let k = 0; k < K; k++) for (let s = 0; s < S; s++) { const A = b0 + k * S + s, B = b0 + k * S + ((s + 1) % S); solid.i.push(A, A + S, B, B, A + S, B + S); }
    this.crown(at(1), seed, uv);
  }
  /** Tán lá ở ngọn `top`; `size`: cỡ tán (cây trong phố đứng chỗ chật thì nhỏ hơn 1). */
  crown(top: V3, seed: number, uv: readonly number[], size = 1) {
    const F = 21, seg = 7;
    for (let f = 0; f < F; f++) {
      const yaw = f * 2.39996 + hash(seed, f) * 0.4, e0 = 1.25 - (f / F) * 1.65 + (hash(seed, f, 2) - 0.5) * 0.2, L = (3.7 + hash(seed, f, 3) * 1.1) * size, W2 = 0.62 * size, cx = Math.cos(yaw), cz = Math.sin(yaw), shade = 0.78 + 0.36 * (1 - f / F) + (hash(seed, f, 4) - 0.5) * 0.14;
      let px = top[0], py = top[1] + 0.1, pz = top[2], e = e0; const b = this.p.length / 3;
      for (let k = 0; k <= seg; k++) {
        const ce = Math.cos(e), se = Math.sin(e), drop = 0.42 + 0.3 * (k / seg), t = k / seg, U = uv[0] + (uv[2] - uv[0]) * t;
        for (const s of [-1, 0, 1]) { this.p.push(px - cz * W2 * s, py - Math.abs(s) * W2 * drop, pz + cx * W2 * s); this.n.push(-se * cx - cz * s * 0.45, ce, -se * cz + cx * s * 0.45); this.u.push(U, uv[1] + (uv[3] - uv[1]) * (0.5 + s * 0.5)); this.c.push(shade * (0.8 + 0.3 * t), 0, 0); }
        const d = L / seg; px += cx * ce * d; pz += cz * ce * d; py += se * d; e -= (0.2 + 0.1 * t) * (0.75 + 0.5 * Math.max(0, Math.cos(e)));
      }
      for (let k = 0; k < seg; k++) for (const s of [0, 1]) { const A = b + k * 3 + s; this.i.push(A, A + 3, A + 1, A + 1, A + 3, A + 4); }
    }
  }
  mesh(map: MapId, haze: Haze, tex: THREE.Texture, name: string): THREE.Mesh {
    const g = new THREE.BufferGeometry(), A = (a: number[], s: number) => new THREE.Float32BufferAttribute(a, s), time = { value: 0 }, L = OUTSIDE_LIGHT;
    g.setAttribute('position', A(this.p, 3)); g.setAttribute('normal', A(this.n, 3)); g.setAttribute('uv', A(this.u, 2)); g.setAttribute('color', A(this.c, 3)); g.setIndex(this.i);
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, vertexColors: true, alphaToCoverage: true, uniforms: { map: { value: tex }, uTime: time, uMany: { value: 0 } },
      vertexShader: /* glsl */ `uniform float uTime; varying vec3 vP, vN; varying vec2 vT; varying float vL, vD; ${PUT}
void main() { vec3 p = position; float w = sin(uTime * 1.1 + p.x * 0.6 + p.z * 0.4); p += vec3(w * 0.05, w * 0.07, 0.0) * smoothstep(0.0, 1.0, uv.x * 2.0); vP = p; vN = normal; vT = uv; vL = color.r; vD = length(p - cameraPosition); gl_Position = put(p); }`,
      fragmentShader: /* glsl */ `uniform sampler2D map; varying vec3 vP, vN; varying vec2 vT; varying float vL, vD; ${SOFT}
${skyGlsl(map, haze)}
void main() {
  vec4 t = texture2D(map, vT); float edge = soft(t.a, mix(0.42, 0.2, smoothstep(10.0, 90.0, vD)));
  vec3 n = normalize(vN), V = normalize(cameraPosition - vP), c = t.rgb * vL;
  float d = dot(n, SUN), back = max(-d * sign(dot(n, V)), 0.0);
  c = c * (${v3(L.sun)} * (max(abs(d) * step(0.0, d * dot(n, V)), 0.0) * 0.9 + 0.1) + ${v3(L.sky)} * (0.65 + 0.35 * abs(n.y)) + ${v3(L.bounce)}) + c * vec3(0.9, 1.0, 0.3) * back * 0.55;   // nắng xuyên qua lá
  gl_FragColor = vec4(air(c, vP), edge);${END}
}` });
    const o = sceneryMesh(g, m, name);
    o.onBeforeRender = (r) => { time.value = (performance.now() / 1000) % 7200; m.uniforms.uMany.value = (r.getRenderTarget()?.samples ?? 0) > 0 ? 1 : 0; };
    return o;
  }
}
export { hash, noise };
export type { V3 };
/** Nhiễu có sống nhọn 0…1 nhiều tầng: hình núi. */
export function ridged(x: number, z: number, s: number, oct = 4) {
  let v = 0, a = 0.54, F = 1, w = 1;
  for (let o = 0; o < oct; o++) { const r = 1 - Math.abs(noise(x * F + 31, z * F + 47, s + o) * 2 - 1); v += a * r * r * w; w = Math.min(1, r * 1.4); a *= 0.5; F *= 2.07; }
  return v;
}
/** Nhiễu mượt nhiều tầng 0…1. */
export function fbm(x: number, z: number, s: number, oct = 4) {
  let v = 0, a = 0.5, F = 1, sum = 0;
  for (let o = 0; o < oct; o++) { v += a * noise(x * F + 31, z * F + 47, s + o); sum += a; a *= 0.5; F *= 2.03; }
  return v / sum;
}
export const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** `n` khoảng cách tăng dần từ `d0` tới `d1`, bước đầu dài `first` mét, càng xa càng thưa. */
export function spread(d0: number, d1: number, n: number, first: number): number[] {
  const at = (k: number, i: number) => d0 + first * ((k ** i - 1) / (k - 1));
  let lo = 1.0001, hi = 3;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (at(m, n - 1) < d1) lo = m; else hi = m; }
  return Array.from({ length: n }, (_, i) => at(lo, i));
}
