import * as THREE from 'three';
import { fbm, hash, landMaterial, noise, ridged, rimDist, sceneryMesh, smooth, Solids, spread, Trees, Web, type Haze, type Rim } from './common';
import { cellUv, leafSheet } from './leaves';

/**
 * Ngõ Nhỏ: đồng bằng miền Bắc bao quanh phố. Sát mép là luỹ tre, cau, chuối và đầm sen; vòng đê cỏ có đường đất trên mặt;
 * ngoài đê là ruộng lúa chia ô trải tới chân trời, làng xóm chỉ là những lùm cây xanh, dãy núi mờ rất xa.
 */
export const PADDY = {
  rim: [-64, -64, 64, 64] as Rim,
  haze: { from: 130, len: 1500, tint: [0.78, 0.88, 0.97] } as Haze,
  /** Mặt ruộng thấp hơn phố (m); đê: cách mép phố, cao, nửa bề rộng mặt đê, chân thoải. */
  field: -0.7, dyke: { at: 52, wave: 26, h: 3.1, top: 2.1, slope: 7.5 },
};
const SURFACE = /* glsl */ `
void surface(inout vec3 c, inout vec3 n, inout float shade, inout float raw, float far) {
  vec4 A = texture2D(uT, vP.xz / 83.0), B = texture2D(uT, vP.xz / 11.0), S = texture2D(uT, vP.xz / 1.9);
  float field = vC.r, path = vC.g, pond = vC.b;
  vec3 V = normalize(cameraPosition - vP);
  if (vK > 0.5) {
    // Dãy núi xa: rừng xanh thẫm, gân núi sáng tối
    vec4 I = texture2D(uT, (vP.xz + vP.yy) / 700.0), J = texture2D(uT, (vP.xz - vP.yy) / 170.0); n = bump(bump(n, I.rg, 1.0), J.rg, 0.7);
    c = mix(vec3(0.045, 0.070, 0.040), vec3(0.125, 0.140, 0.070), J.b); return;
  }
  vec3 grass = mix(vec3(0.080, 0.120, 0.030), vec3(0.215, 0.225, 0.070), clamp(S.b * 0.7 + B.b * 0.45 - 0.1, 0.0, 1.0)) * (0.72 + 0.4 * A.b);
  vec3 soil = mix(vec3(0.20, 0.145, 0.090), vec3(0.42, 0.33, 0.22), S.b * 0.6 + B.b * 0.4);
  // Ô ruộng: hàng gạch so le, xoay chéo theo hướng, bờ cong nhẹ
  vec2 p = mat2(0.921, 0.390, -0.390, 0.921) * vP.xz + (A.rg - 0.5) * 9.0, z = vec2(38.0, 19.0), q = p / z; q.x += h2(vec2(floor(q.y), 3.0)) ; vec2 id = floor(q), f = (q - id) * z;
  vec2 e2 = min(f, z - f); float e = min(e2.x, e2.y), aa = 0.25 + far * 0.0022, kind = h2(id + 7.0), tone = h2(id + 31.0), bank = 1.0 - smoothstep(0.55 - aa * 0.3, 0.75 + aa, e);
  bank *= smoothstep(1500.0, 300.0, far) * 0.9 + 0.1;
  float rows = mix(0.5, 0.5 + 0.5 * sin(f.y * 20.94), smoothstep(70.0, 22.0, far)), wind = texture2D(uT, vP.xz / 29.0).b;
  vec3 rice, water = skyAt(reflect(-V, normalize(vec3((B.r - 0.5) * 0.10, 1.0, (B.g - 0.5) * 0.10)))); float wet = 0.0, fr = 0.03 + 0.97 * pow(1.0 - max(V.y, 0.0), 5.0);
  if (kind < 0.46) rice = mix(vec3(0.095, 0.180, 0.028), vec3(0.200, 0.290, 0.050), tone);          // lúa con gái
  else if (kind < 0.74) rice = mix(vec3(0.300, 0.255, 0.055), vec3(0.470, 0.350, 0.085), tone);     // lúa chín
  else if (kind < 0.90) { rice = mix(vec3(0.120, 0.215, 0.040), vec3(0.165, 0.250, 0.055), tone); wet = 0.80 - 0.35 * rows * smoothstep(0.35, 0.6, S.a); }   // mạ mới cấy, nước loáng
  else rice = mix(vec3(0.300, 0.230, 0.130), vec3(0.380, 0.300, 0.170), tone) * (0.8 + 0.3 * S.b);   // rạ
  rice *= (0.66 + 0.42 * rows) * (0.72 + 0.34 * S.b + 0.28 * wind); n = mix(n, bump(n, S.rg, 0.7), field * (1.0 - wet));
  vec3 mud = vec3(0.085, 0.080, 0.050); float w = wet * (1.0 - bank);
  c = mix(rice, grass * 1.05, bank); c = mix(c, mix(mud, water, clamp(fr + 0.16, 0.0, 0.9)), w * field); raw = w * field;
  c = mix(grass, c, field); n = mix(bump(n, S.rg, 0.6), n, field);
  c = mix(c, soil * (0.8 + 0.3 * wind), path * (1.0 - raw)); raw *= 1.0 - path;
  // Đầm sen quanh phố
  float m = smoothstep(0.42, 0.58, pond + (B.b - 0.5) * 0.18); vec3 pw = mix(vec3(0.045, 0.065, 0.035), water * 0.92, clamp(fr + 0.1, 0.0, 0.85)); c = mix(c, pw, m); raw = max(raw, m);
}`;

/** Đê uốn quanh phố: mét tới tim đê (âm = phía trong). */
const dykeAt = (x: number, z: number, d: number) => d - PADDY.dyke.at - (fbm(x / 95, z / 95, 9, 3) - 0.5) * PADDY.dyke.wave * 2;
/** Mức nước đầm sen 0…1 tại (x, z), giữa phố và đê. */
const pondAt = (x: number, z: number, d: number) => smooth(9, 14, d) * smooth(0.50, 0.60, fbm(x / 44, z / 44, 21, 2)) * smooth(-13, -18, dykeAt(x, z, d));

function height(x: number, z: number, d: number) {
  if (d <= 1) return -0.14;
  const D = PADDY.dyke, k = Math.abs(dykeAt(x, z, d)), up = 1 - smooth(D.top, D.top + D.slope, k), land = -0.14 + (PADDY.field + 0.14) * smooth(2, 9, d) + up * D.h;
  return land - 0.35 * pondAt(x, z, d) + (d > 1500 ? smooth(1500, 2500, d) * (40 + 420 * ridged(x / 900, z / 900, 12, 5) ** 1.2) : 0);
}

export function buildPaddies(): THREE.Mesh[] {
  const N = 300, rings = [-3, 1, ...Array.from({ length: 34 }, (_, i) => 3 + i * 2.6), ...spread(92, 3900, 34, 5)], web = new Web(N, rings, PADDY.rim, height), k = new Solids(), t = new Trees();
  const uv = (id: Parameters<typeof cellUv<'ha_noi'>>[1]) => cellUv('ha_noi', id);
  for (let i = 0; i < web.kind.length; i++) {
    const x = web.p[i * 3], z = web.p[i * 3 + 2], d = rimDist(PADDY.rim, x, z), y = Math.abs(dykeAt(x, z, d));
    web.col[i * 3] = d < 300 ? smooth(PADDY.dyke.slope + 2, PADDY.dyke.slope + 4, dykeAt(x, z, d)) : 1; web.col[i * 3 + 1] = d < 200 ? 1 - smooth(1.1, 1.9, y) : 0; web.col[i * 3 + 2] = d < 60 ? pondAt(x, z, d) : 0; web.kind[i] = d > 1650 ? 1 : 0;
  }
  web.into(k);
  const at = (s: number, d: number) => web.at(s, web.ringOf(d)), B = [uv('bamboo0'), uv('bamboo1')], clump = (i: number, q: number[], h: number) => t.add(q[0], q[1] - 0.25, q[2], h * 0.78, h, B[i % 2], 0.7 + hash(i, 62) * 0.26, hash(i, 63) * 0.2, 1.3);
  // Luỹ tre sát phố, cao quá mái nhà; cau, chuối, cây vườn chen giữa
  for (let i = 0; i < 210; i++) {
    const s = (hash(Math.floor(i / 4), 11) + (hash(i, 12) - 0.5) * 0.03) * N, d = 3.2 + hash(i, 13) * 8, q = at(s, d), c = hash(i, 14);
    if (c < 0.62) clump(i, q, 15.5 + hash(i, 15) * 6);
    else if (c < 0.78) { const h = 10 + hash(i, 15) * 4; t.add(q[0], q[1] - 0.2, q[2], h * 0.5, h, uv('areca'), 0.95 + hash(i, 16) * 0.2, 0.1); }
    else if (c < 0.9) { const h = 4 + hash(i, 15) * 1.8; t.add(q[0], q[1] - 0.2, q[2], h, h, uv('banana'), 0.95 + hash(i, 16) * 0.25, 0.1); }
    else { const h = 8 + hash(i, 15) * 4; t.add(q[0], q[1] - 0.3, q[2], h, h, uv('tree'), 0.9 + hash(i, 16) * 0.25); }
  }
  // Sen trong đầm, lau cỏ quanh bờ và chân đê
  for (let i = 0; i < 1500; i++) {
    const q = at(hash(i, 21) * N, 8 + hash(i, 22) * 44), d = rimDist(PADDY.rim, q[0], q[2]), w = pondAt(q[0], q[2], d);
    if (w > 0.75 && hash(i, 23) < 0.75) t.add(q[0], q[1] + 0.12, q[2], 5.2, 1.25, uv('lotus'), 1.02 + hash(i, 24) * 0.2, 0, 0.4);
    else if (w < 0.3 && hash(i, 25) < 0.42) { const h = 0.8 + hash(i, 24) * 1.2; t.add(q[0], q[1] - 0.08, q[2], h * 3.8, h, uv('reed'), 0.95 + hash(i, 26) * 0.25, 0.2); }
  }
  // Tre rải rác dọc bờ ruộng
  for (let i = 0; i < 640; i++) { const r = Math.floor(i / 9), d0 = 78 + hash(r, 31) ** 1.7 * 620, s = (hash(r, 32) + (hash(i, 33) - 0.5) * 3.6 / (d0 + 80)) * N, q = at(s, d0 + (hash(i, 34) - 0.5) * 5); if (q[1] > 0.5) continue; clump(i + 900, q, 9 + hash(i, 35) * 6); }
  // Làng xa: mỗi làng một lùm cây dài
  for (let v = 0; v < 74; v++) {
    const d0 = 170 + hash(v, 41) ** 1.5 * 1250, s0 = hash(v, 42) * N, c = at(s0, d0), n = 7 + Math.floor(hash(v, 43) * 10), dir = hash(v, 44) * 6.283, L = 26 + hash(v, 45) * 60;
    for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * 2, x = c[0] + Math.cos(dir) * u * L + (hash(v, i, 46) - 0.5) * 16, z = c[2] + Math.sin(dir) * u * L + (hash(v, i, 47) - 0.5) * 16, w = 22 + hash(v, i, 48) * 16; t.add(x, PADDY.field - 0.6, z, w, w * 0.42, uv(hash(v, i, 49) < 0.5 ? 'hedge' : 'grove'), 0.82 + hash(v, i, 50) * 0.3, hash(v, 51) * 0.3, 0); }
  }
  // Hàng cây chân trời nối các làng, che chân núi
  for (let i = 0; i < 230; i++) { const a = (i / 230) * 6.283 + (hash(i, 55) - 0.5) * 0.02, r = 1500 + noise(i * 0.2, 3, 5) * 260, w = 66 + hash(i, 56) * 40; if (hash(Math.floor(i / 5), 57) < 0.28) continue; t.add(Math.cos(a) * r, -1.5, Math.sin(a) * r, w, w * 0.24, uv(i % 2 ? 'hedge' : 'grove'), 0.8 + hash(i, 58) * 0.2, 0.1, 0); }
  return [sceneryMesh(k.geometry(), landMaterial('ha_noi', PADDY.haze, SURFACE), 'ngoai-dong'), t.mesh('ha_noi', PADDY.haze, leafSheet('ha_noi'), 'ngoai-tre')];
}
