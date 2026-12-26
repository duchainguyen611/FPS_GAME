import * as THREE from 'three';
import { hash, noise } from './kit';
import { HALLS, HOUSES, PROPS, SP, STELE, TERRACE } from './layout';
import { coverMap, skin, SKIN_TILE } from './skins';

/**
 * Mặt đất vùng chơi: một lưới, một vật liệu, trộn đá phiến lát với đất bùn đóng băng rồi phủ tuyết ngay trong shader. Tuyết
 * lấp mạch đá và chỗ trũng trước, tan ở lối đi, dày ở chân tường; vết chân, vệt bánh xe lõm xuống lộ đất; chỗ trũng đọng
 * nước đóng băng bóng nhẹ.
 */
export const GROUND = {
  /** Tuyết thêm ở chân tường (tan dần theo mét), bớt ở lối đi nhiều người. */
  wall: 0.85, reach: 1.15, lane: 0.12,
  /** Màu tuyết (tuyến tính) và độ nhám của tuyết, đất, đá ướt, băng. */
  snow: [0.68, 0.725, 0.8] as [number, number, number], rough: { snow: 0.78, dirt: 0.9, stone: 0.62, wet: 0.34, ice: 0.14 },
};

/** Chỗ lát đá phiến (còn lại là đường đất). */
const paved = (x: number, z: number) => Math.abs(x) < 7 || (Math.abs(z) > 18 && Math.abs(z) < 22) || (x < 18 && x > 12 && Math.abs(z) < 10) || (Math.abs(z) > 4 && Math.abs(z) < 10 && Math.abs(x) < 12);
const WALLS = [...HOUSES, HALLS.A, HALLS.B, STELE, TERRACE];
const dist = (r: { x0: number; z0: number; x1: number; z1: number }, x: number, z: number) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
/** Lượng tuyết thêm (−…+) tại một điểm trên mặt đất. */
export function snowBias(x: number, z: number) {
  let d = Math.min(SP.halfX - Math.abs(x), SP.halfZ - Math.abs(z));
  for (const w of WALLS) d = Math.min(d, dist(w, x, z));
  let p = 9; for (const o of PROPS) p = Math.min(p, dist(o, x, z));
  const lane = Math.exp(-((Math.min(Math.abs(Math.abs(x) - 14.6), Math.abs(Math.abs(x) - 22.5), Math.abs(x)) / 1.7) ** 2)) * (Math.abs(z) < 27 ? 1 : 0);
  const cross = Math.exp(-((Math.min(Math.abs(Math.abs(z) - 20), Math.abs(Math.abs(z) - 8.4)) / 1.3) ** 2));
  return GROUND.wall * Math.exp(-Math.max(0, d) / GROUND.reach) + 0.35 * Math.exp(-p / 0.5) - GROUND.lane * Math.max(lane, cross) + (Math.abs(z) > 28 ? 0.1 : 0) + (noise(x * 0.16 + 9, z * 0.16 + 9, 4) - 0.5) * 0.5;
}

let mat: THREE.MeshStandardMaterial | null = null;
function material() {
  if (mat) return mat;
  const P = skin('paving'), D = skin('dirt'), S = skin('snow'), R = GROUND.rough, f = (v: number) => v.toFixed(3);
  mat = new THREE.MeshStandardMaterial({ map: P.map, normalMap: P.normalMap, roughness: 1, metalness: 0 });
  mat.name = 'sapa-ground';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { gDirt: { value: D.map }, gDirtN: { value: D.normalMap }, gSnowN: { value: S.normalMap }, gCover: { value: coverMap() }, gMask: { value: maskMap() } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGuv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGuv = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vGuv; uniform sampler2D gDirt, gDirtN, gSnowN, gCover, gMask;
float gRough; vec3 gN;`).replace('#include <map_fragment>', `
  vec3 vGround = texture2D(gMask, vec2(vGuv.x / ${f(SP.halfX * 2)} + 0.5, vGuv.y / ${f(SP.halfZ * 2)} + 0.5)).rgb * vec3(1.0, 2.0, 1.25) - vec3(0.0, 0.5, 0.0);
  vec2 w = vGuv, wv = vec2(w.x, -w.y), w2 = mat2(0.809, 0.588, -0.588, 0.809) * w;
  vec4 cv = texture2D(gCover, w / 19.0), tr = texture2D(gCover, w2 / 7.3), fi = texture2D(gCover, w / 3.1);
  vec2 pu = wv / ${f(SKIN_TILE.paving)}, du = wv / ${f(SKIN_TILE.dirt)};
  vec4 pv = texture2D(map, pu), dt = texture2D(gDirt, du);
  float big = texture2D(gDirt, w2 / 13.0).a;
  dt.rgb = mix(vec3(dot(dt.rgb, vec3(0.34, 0.4, 0.26))), dt.rgb, 0.62) * (0.62 + big * 0.7); pv.rgb *= 0.80 + cv.r * 0.34;
  float pk = smoothstep(-0.10, 0.10, (vGround.x - 0.5) * 1.1 + (pv.a - dt.a) * 0.45 + (fi.r - 0.5) * 0.35);
  float hgt = mix(dt.a * 0.8, pv.a, pk), dent = tr.g * mix(1.0, 0.35, pk);
  // Tuyết lấp chỗ thấp trước; lối đi, vết chân thì trơ đất
  float amt = vGround.y + (cv.r - 0.5) * 1.35 + (fi.r - 0.5) * 0.55 + mix(0.16, -0.12, pk) - dent * mix(0.34, 0.16, smoothstep(0.35, 0.8, vGround.y + cv.r * 0.8));
  // Mép tan dần: tuyết mỏng lấm tấm trên đất trước rồi mới liền mảng
  float sn = smoothstep(-0.12, 0.42, amt + (0.5 - hgt) * 0.8 + (fi.a - 0.5) * 0.22), thick = smoothstep(0.10, 0.75, amt);
  // Chỗ trũng: đất, đá ướt; giữa vũng là lớp băng mỏng
  float wet = smoothstep(0.52, 0.72, cv.b + (0.45 - hgt) * 0.35) * (1.0 - sn), ice = smoothstep(0.70, 0.84, cv.b + (0.4 - hgt) * 0.25) * (1.0 - sn) * (1.0 - pk * 0.6), melt = smoothstep(-0.32, 0.05, amt) * (1.0 - sn);
  vec3 c = mix(dt.rgb, pv.rgb, pk);
  c *= mix(1.0, mix(0.58, 0.72, pk), max(wet, melt * 0.5));
  c = mix(c, c * 0.55 + vec3(0.075, 0.09, 0.105), ice * 0.8);
  float grit = smoothstep(0.55, 0.8, fi.a) * (1.0 - thick);
  vec3 snowC = vec3(${GROUND.snow.map(f).join(', ')}) * (0.90 + 0.16 * fi.a) * mix(0.82, 1.0, thick);
  snowC = mix(snowC, dt.rgb * 1.5, grit * 0.3);
  snowC *= 1.0 - dent * 0.30;   // lòng vết chân bị nén, sẫm và lạnh hơn
  c = mix(c, snowC, sn);
  diffuseColor.rgb *= c * vGround.z;
  vec3 n0 = mix(texture2D(gDirtN, du).xyz, texture2D(normalMap, pu).xyz, pk) * 2.0 - 1.0, n1 = texture2D(gSnowN, wv / ${f(SKIN_TILE.snow)}).xyz * 2.0 - 1.0;
  // Mép mảng tuyết và vết chân: độ dốc lấy từ ảnh phủ (chỉ ở gần)
  vec3 slope = vec3(0.0); float dz = length(vViewPosition);
  if (dz < 16.0) { const vec2 E = vec2(0.03, 0.0); mat2 R2 = mat2(0.809, 0.588, -0.588, 0.809); float q0 = tr.g, m0 = fi.r;
    vec2 gd = vec2(textureLod(gCover, (R2 * (w + E.xy)) / 7.3, 0.0).g, textureLod(gCover, (R2 * (w + E.yx)) / 7.3, 0.0).g) - q0, gm = vec2(textureLod(gCover, (w + E.xy) / 3.1, 0.0).r, textureLod(gCover, (w + E.yx) / 3.1, 0.0).r) - m0;
    float ed = sn * (1.0 - sn) * 4.0; vec2 s2 = (-gd * 0.55 * smoothstep(0.2, 0.7, sn) + gm * 2.2 * ed) * smoothstep(16.0, 6.0, dz); slope = vec3(s2.x, 0.0, s2.y); }
  gN = normalize(mix(n0 * vec3(1.0, 1.0, 1.0), n1 * vec3(0.9, 0.9, 1.0), sn));
  gN = normalize(mix(gN, vec3(gN.xy * 0.12, 1.0), ice));
  gRough = mix(mix(${f(R.dirt)}, ${f(R.stone)}, pk), ${f(R.wet)}, max(wet, melt * 0.35));
  gRough = mix(mix(gRough, ${f(R.ice)}, ice), ${f(R.snow)}, sn);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', `
  gN.xy *= normalScale; normal = normalize(tbn * gN);
  // Gờ nổi ở mép tuyết và vết chân: nghiêng pháp tuyến theo độ dốc của lớp phủ (hệ thế giới → camera)
  normal = normalize(normal - (viewMatrix * vec4(slope, 0.0)).xyz);`);
  };
  mat.customProgramCacheKey = () => 'sapa-ground';
  return mat;
}

/** Mặt nạ mặt đất, 2 điểm một mét: R tỉ lệ đá lát, G lượng tuyết thêm (−0,5 … 1,5), B độ sáng (tối ở chân tường). */
function maskMap() {
  const X = SP.halfX, Z = SP.halfZ, W = X * 4, H = Z * 4, d = new Uint8Array(W * H * 4), c = (v: number) => Math.max(0, Math.min(255, v * 255));
  for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q += 4) {
    const x = (i + 0.5) / 2 - X, z = (j + 0.5) / 2 - Z; let a = 0; for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) a += paved(x + u, z + v) ? 0.25 : 0;
    let near = 9; for (const w of WALLS) near = Math.min(near, dist(w, x, z));
    d[q] = c(a + (hash(x, z, 5) - 0.5) * 0.2); d[q + 1] = c((snowBias(x, z) + 0.5) / 2); d[q + 2] = c((0.86 + 0.18 * noise(x * 0.23, z * 0.23, 9)) * (0.82 + 0.18 * Math.min(1, near / 1.2)) * 0.8); d[q + 3] = 255;
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/** Lưới mặt đất vùng chơi, ô ~8 m (chi tiết nằm trong shader). */
export function buildGround(): THREE.Mesh {
  const X = SP.halfX, Z = SP.halfZ, geo = new THREE.PlaneGeometry(X * 2, Z * 2, 8, 10).rotateX(-Math.PI / 2), p = geo.attributes.position, u = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), -p.getZ(i));
  const m = new THREE.Mesh(geo, material());
  m.name = 'sapa-ground'; m.receiveShadow = true; m.userData.keepMaterial = true;
  return m;
}
