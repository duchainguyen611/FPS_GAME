import * as THREE from 'three';
import type { MapId } from '../mapData';
import { fbm, hash, landMaterial, noise, ridged, rimDist, sceneryMesh, smooth, Solids, spread, Trees, Web, type Haze, type Rim } from './common';
import { cellUv, leafSheet } from './leaves';

/**
 * Núi rừng bao quanh một vùng chơi: chân núi rừng thông sát mép, ba lớp núi cao dần và nhạt dần, sương đọng thung lũng.
 * Dùng cho Cung Đình; bản đồ khác gọi lại {@link buildMountains} với số riêng (hai lưới, hai lệnh vẽ).
 */
export interface MountainLook {
  map: MapId; rim: Rim;
  /** Độ cao mặt đất sát mép, tính theo toạ độ thế giới. */
  y?: number;
  /** Phần đất trống (cỏ) quanh mép trước khi dốc lên (m) và độ cao núi (1 = như Cung Đình). */
  meadow?: number; tall?: number;
  /** Số cây: hàng thông sát mép, rừng trên sườn, mảng tán xa. */
  trees?: { belt: number; slope: number; far: number };
  haze?: Haze; seed?: number;
}
const HAZE: Haze = { from: 70, len: 980, tint: [0.74, 0.86, 0.98], mist: { y: 6, thick: 17, k: 0.62, from: 130 } };

const FOREST = /* glsl */ `
// Tán rừng: mỗi ô một ngọn cây tròn → pháp tuyến phồng, khe giữa các ngọn tối
vec4 crowns(vec2 p) {
  vec2 i = floor(p), f = p - i, best = vec2(0.0); float d0 = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), k = i + g; float a = h2(k), b = h2(k + 19.7); vec2 q = g + vec2(a, b) * 0.8 + 0.1 - f; float d = dot(q, q) * (0.75 + 0.6 * b); if (d < d0) { d0 = d; best = q; id = a; } }
  return vec4(-best, d0, id);
}
void surface(inout vec3 c, inout vec3 n, inout float shade, inout float raw, float far) {
  float wood = vC.r, ridge = vC.g; vec2 q = vP.xz * (1.0 + 0.95 * vP.y / length(vP.xz));   // trải vân theo dốc (núi luôn dốc ra ngoài): không bị kéo sọc
  vec4 A = texture2D(uT, q / 330.0), B = texture2D(uT, q / 61.0), E = texture2D(uT, q / 17.0), S = texture2D(uT, q / 3.3);
  float flank = n.y; n = bump(bump(n, A.rg, 0.8 * wood), B.rg, 0.95 * wood);
  vec3 grass = mix(vec3(0.105, 0.135, 0.040), vec3(0.235, 0.225, 0.080), clamp(E.b * 0.8 + S.a * 0.5 - 0.2, 0.0, 1.0)) * (0.62 + 0.62 * S.b);
  vec3 rock = mix(vec3(0.12, 0.115, 0.10), vec3(0.32, 0.30, 0.26), E.b) * (0.55 + 0.7 * S.b);
  vec4 K = crowns(q / 6.6); float near = smoothstep(620.0, 170.0, far), dome = smoothstep(0.75, 0.02, K.z);
  vec3 tree = mix(vec3(0.022, 0.042, 0.018), vec3(0.085, 0.125, 0.036), clamp(K.w * 0.65 + B.b * 0.55 - 0.12, 0.0, 1.0)); tree = mix(tree, vec3(0.135, 0.140, 0.045), smoothstep(0.80, 0.97, K.w) * 0.7 * near);
  tree *= mix(1.0, 0.42 + 0.78 * dome, near) * (0.74 + 0.42 * E.b);
  n = bump(n, S.rg, 0.5); float w = smoothstep(0.36, 0.60, wood + (B.b - 0.5) * 0.55 + (E.b - 0.5) * 0.25), cliff = smoothstep(0.62, 0.50, flank + (B.b - 0.5) * 0.24) * smoothstep(0.50, 0.66, A.b + (E.b - 0.5) * 0.4);
  n = normalize(n + vec3(K.x, 0.35, K.y) * 1.05 * near * w * (1.0 - cliff));
  c = mix(mix(grass, tree, w), rock, cliff);
  shade = 0.55 + 0.45 * smoothstep(0.12, 0.5, ridge); c *= 0.62 + 0.5 * smoothstep(0.05, 0.55, ridge);   // khe núi khuất
}`;

/** Độ cao núi tại (x, z) cách mép `d` mét, và mức nhô của sống núi 0…1. */
function relief(x: number, z: number, d: number, L: Required<Pick<MountainLook, 'y' | 'meadow' | 'tall' | 'seed'>>): [number, number] {
  const m = L.meadow, s = L.seed, T = L.tall;
  if (d <= 0) return [L.y - 0.14, 1];
  const wx = x + (fbm(x / 90, z / 90, s + 40, 3) - 0.5) * 60, wz = z + (fbm(x / 90 + 9, z / 90 + 5, s + 44, 3) - 0.5) * 60;
  const a = ridged(wx / 210, wz / 210, s + 3, 5), b = ridged(wx / 400 + 3, wz / 400 + 7, s + 11, 5), e = ridged(wx / 760 + 5, wz / 760 + 2, s + 23, 5);
  const foot = smooth(m, m + 46, d) * (5 + 20 * fbm(x / 52, z / 52, s + 7, 3)), one = smooth(m + 6, m + 128, d) * T * (14 + 128 * a ** 1.25), two = smooth(m + 170, m + 430, d) * T * (24 + 250 * b ** 1.2), three = smooth(560, 1300, d) * T * (60 + 420 * e ** 1.15);
  return [L.y - 0.14 + (noise(x / 7, z / 7, 3) - 0.5) * 0.9 * smooth(3, 14, d) + foot + one + two + three, d < m + 30 ? 1 : d < 330 ? a * 1.5 : d < 900 ? b * 1.5 : e * 1.5];
}

/** Dựng núi rừng quanh `rim`: [mặt đất, cây]. */
export function buildMountains(o: MountainLook): THREE.Mesh[] {
  const L = { y: 0, meadow: 9, tall: 1, seed: 0, ...o }, H = o.haze ?? HAZE, T = o.trees ?? { belt: 330, slope: 4200, far: 2600 }, rings = [-8, -2, ...spread(1, 1900, 62, 2.2)], N = 340;
  const web = new Web(N, rings, o.rim, (x, z, d) => relief(x, z, d, L)[0]), k = new Solids(), t = new Trees();
  for (let i = 0; i < web.kind.length; i++) {
    const x = web.p[i * 3], z = web.p[i * 3 + 2], d = rimDist(o.rim, x, z), r = relief(x, z, d, L)[1];
    web.col[i * 3] = smooth(L.meadow - 2, L.meadow + 26, d) * (0.62 + 0.75 * fbm(x / 120, z / 120, 61, 2)); web.col[i * 3 + 1] = r;
  }
  web.into(k);
  const uv = (id: 'pine0' | 'pine1' | 'pine2' | 'tree0' | 'tree1' | 'wood0' | 'wood1' | 'pines' | 'grass') => cellUv('hue', id), P = [uv('pine0'), uv('pine1'), uv('pine2')], B = [uv('tree0'), uv('tree1')], W = [uv('wood0'), uv('wood1'), uv('pines')], G = uv('grass');
  const put = (i: number, s: number, d: number, big: number) => {
    const q = web.at(s, web.ringOf(d)), v = 0.78 + hash(i, 63) * 0.4, warm = hash(i, 64) ** 3 * 0.8, kin = noise(q[0] / 60 + 40, q[2] / 60 + 40, 8);
    if (kin + hash(i, 65) * 0.5 < 0.86) { const h = (12 + hash(i, 66) * 7) * big; t.add(q[0], q[1] - 0.4, q[2], h * 0.5, h, P[i % 3], v, warm); }
    else { const h = (8 + hash(i, 66) * 5) * big; t.add(q[0], q[1] - 0.5, q[2], h * (0.86 + hash(i, 67) * 0.2), h, B[i % 2], v * 0.96, warm); }
  };
  // Thông sát mép: cao quá mái nhà nên đứng trong phố vẫn thấy ngọn
  for (let i = 0; i < T.belt; i++) { const grove = Math.floor(i / 5); put(i, (hash(grove, 71) + (hash(i, 72) - 0.5) * 0.018) * N, Math.max(2.5, L.meadow * 0.55) + hash(i, 73) * 13, 1.12); }
  for (let i = 0; i < T.belt * 0.6; i++) { const q = web.at(hash(i, 74) * N, web.ringOf(2.5 + hash(i, 75) * 14)), h = 0.9 + hash(i, 76) * 0.9; t.add(q[0], q[1] - 0.1, q[2], h * 3.4, h, G, 0.9 + hash(i, 77) * 0.3, 0.2); }
  for (let i = 0; i < T.slope; i++) { const d = L.meadow + 6 + hash(i, 81) ** 1.35 * 175, s = hash(i, 82) * N; if (noise(s * 0.16, d * 0.05, 44) < 0.27) continue; put(i + 5000, s, d, 0.95); }
  // Mảng tán trên sườn xa và dọc sống núi: phá đường viền thẳng của lưới
  for (let i = 0, n = 0; i < T.far * 6 && n < T.far; i++) {
    const d = 120 + hash(i, 91) ** 1.5 * 760, s = hash(i, 92) * N, q = web.at(s, web.ringOf(d)), r = relief(q[0], q[2], d, L)[1]; if (r < 0.62 + hash(i, 93) * 0.35) continue;
    const w = 15 + d * 0.034 + hash(i, 94) * 8; n++; t.add(q[0], q[1] - w * 0.16, q[2], w, w * 0.5, W[i % 3], 0.72 + hash(i, 95) * 0.4, hash(i, 96) ** 3 * 0.6, -1);
  }
  return [sceneryMesh(k.geometry(), landMaterial(o.map, H, FOREST), 'ngoai-nui'), t.mesh(o.map, H, leafSheet('hue'), 'ngoai-rung')];
}
