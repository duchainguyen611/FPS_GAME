import * as THREE from 'three';
import { fbm, hash, landMaterial, noise, Palms, rimDist, sceneryMesh, smooth, Solids, spread, Trees, waterMaterial, waterMesh, waterSheet, Web, type Haze, type Rim } from './common';
import { cellUv, leafSheet } from './leaves';

/**
 * Thành Phố: miệt sông nước miền Nam. Phố nằm trên cù lao, quanh là sông rộng nước phù sa có lục bình trôi; hàng dầu cổ thụ và
 * dừa cao vượt mái nhà nên đứng dưới đường cũng thấy; dừa nước, đước viền các cồn; bờ xa là dải rừng xanh thấp tới chân trời.
 */
export const DELTA = {
  rim: [-84, -84, 84, 84] as Rim, water: -0.75,
  haze: { from: 130, len: 1250, tint: [0.80, 0.90, 0.96] } as Haze,
  /** Dải đất quanh phố (m), sông vòng quanh rộng tới đâu thì cồn bắt đầu mọc. */
  bank: 9, river: [150, 330] as const,
  /** Số cây dầu cao và số cây dừa khối ven bờ. */
  tall: 34, palms: 112,
};
const SURFACE = /* glsl */ `
void surface(inout vec3 c, inout vec3 n, inout float shade, inout float raw, float far) {
  vec4 A = texture2D(uT, vP.xz / 47.0), B = texture2D(uT, vP.xz / 7.7), S = texture2D(uT, vP.xz / 1.7);
  vec3 grass = mix(vec3(0.060, 0.095, 0.025), vec3(0.185, 0.215, 0.060), clamp(S.b * 0.6 + B.b * 0.5 - 0.1, 0.0, 1.0)) * (0.7 + 0.45 * A.b), mud = mix(vec3(0.085, 0.066, 0.042), vec3(0.235, 0.185, 0.120), S.b * 0.6 + B.b * 0.4);
  float m = smoothstep(-0.45, 0.02, vP.y + (B.b - 0.5) * 0.5); c = mix(mud, grass, m); if (vK > 2.5) c = vC * (0.72 + 0.4 * S.b) * (0.78 + 0.3 * smoothstep(-0.2, 0.6, sin(vP.y * 27.0))); n = bump(n, B.rg, 0.5); n = bump(n, S.rg, 0.45);
}`;

/** Độ cao đất: quanh phố là bờ cỏ, rồi lòng sông, rồi cồn và rạch xen nhau. */
function height(x: number, z: number, d: number) {
  if (d <= 1) return -0.14;
  const bank = DELTA.bank + (fbm(x / 26, z / 26, 3, 3) - 0.5) * 9, rim = d - bank; if (rim < 0) return -0.14 - 0.12 * smooth(1, 5, d) - 0.5 * smooth(-2.4, 0, rim);
  const far = smooth(DELTA.river[0], DELTA.river[1], d + (fbm(x / 150, z / 150, 8, 2) - 0.5) * 330), v = fbm((x + z * 0.35) / 330, (z - x * 0.35) / 190, 15, 4), islet = fbm(x / 88, z / 52, 27, 3) * smooth(60, 100, d), isle = Math.max(smooth(0.47, 0.53, v) * far, smooth(0.66, 0.70, islet));
  return Math.max(-0.76 - 0.5 * smooth(0, 9, rim) - 1.4 * smooth(4, 20, rim), -2.6 + 3.3 * isle * (0.86 + 0.28 * noise(x / 21, z / 21, 4)));
}

export function buildDelta(): THREE.Mesh[] {
  const C = DELTA, N = 320, rings = [-3, 1, ...Array.from({ length: 14 }, (_, i) => 3 + i * 1.8), ...spread(30, 3000, 52, 4.5)], web = new Web(N, rings, C.rim, height), k = new Solids(), t = new Trees(), palms = new Palms();
  const uv = (id: Parameters<typeof cellUv<'sai_gon'>>[1]) => cellUv('sai_gon', id), at = (s: number, d: number) => web.at(s, web.ringOf(d));
  web.into(k);
  const coco = uv('coco0'), nipa = uv('nipa0');
  // Bờ quanh phố: dừa dựng khối và dầu cổ thụ cao quá mái, bần, chuối, lau; dừa nước mọc chen dưới mép sông
  const clear: number[][] = [], room = (q: readonly number[], r: number) => clear.every((c) => Math.hypot(c[0] - q[0], c[1] - q[2]) > r) && clear.push([q[0], q[2]]);
  for (let i = 0; i < 900 && clear.length < C.tall; i++) { const q = at((Math.floor(hash(i, 1) * 11) / 11 + (hash(i, 2) - 0.5) * 0.045) * N, 3 + hash(i, 3) * 4.6); if (q[1] < -0.45 || !room(q, 5.5)) continue; const h = 30 + hash(i, 4) * 10; t.add(q[0], q[1] - 0.3, q[2], h * 0.52, h, uv('tall'), 0.92 + hash(i, 5) * 0.22, hash(i, 6) * 0.12, 0.3); }
  for (let i = 0; i < 2000 && clear.length < C.tall + C.palms; i++) { const q = at((Math.floor(hash(i, 11) * 38) / 38 + (hash(i, 12) - 0.5) * 0.022) * N, 2.4 + hash(i, 13) * 6.4); if (q[1] < -0.5 || !room(q, 2.6)) continue; palms.add(k, q[0], q[1], q[2], 15 + hash(i, 15) * 9, 1 + hash(i, 14) * 3.4, hash(i, 16) * 6.283, i, uv('frond'), 3, [0.29, 0.25, 0.19]); }
  for (let i = 0; i < 420; i++) {
    const c = hash(i, 17), q = at(hash(i, 18) * N, (c < 0.7 ? 1.6 : 4) + hash(i, 19) * 6); if (q[1] < -0.62) continue; const v = 0.9 + hash(i, 10) * 0.25;
    if (c < 0.36) { const h = 4 + hash(i, 9) * 2; t.add(q[0], q[1] - 0.2, q[2], h, h, uv('banana'), v, 0.1); } else if (c < 0.7) { const h = 1.6 + hash(i, 9) * 1.2; t.add(q[0], q[1] - 0.15, q[2], h * 3.6, h, uv('reed'), v, 0.15); } else { const h = 9 + hash(i, 9) * 5; t.add(q[0], q[1] - 0.3, q[2], h, h, uv('tree'), v); }
  }
  for (let i = 0; i < 900; i++) { const q = at(hash(i, 21) * N, 6 + hash(i, 22) * 12); if (q[1] > -0.4 || q[1] < -1.25) continue; const h = 4.6 + hash(i, 23) * 2.6; t.add(q[0], q[1] - 0.1, q[2], h * 1.75, h, nipa, 0.88 + hash(i, 24) * 0.3, hash(i, 25) * 0.25, 0.8); }
  // Cồn gần: dừa nước và đước viền mép, dừa và cây vườn phía trong
  for (let i = 0, n = 0; i < 26000 && n < 3300; i++) {
    const d = 60 + hash(i, 31) ** 1.35 * 720, q = at(hash(i, 32) * N, d), y = q[1]; if (y < -1.05) continue;
    const c = hash(i, 33), v = 0.84 + hash(i, 34) * 0.32, w = hash(i, 35) * 0.25; n++;
    if (y < -0.1) { if (c < 0.62) { const h = 5 + hash(i, 36) * 3; t.add(q[0], y - 0.15, q[2], h * 1.8, h, nipa, v, w, 0.7); } else { const h = 7 + hash(i, 36) * 4; t.add(q[0], y - 0.2, q[2], h * 1.9, h, uv('mangrove'), v, 0, 0.3); } }
    else if (c < 0.36) { const h = 12 + hash(i, 36) * 7; t.add(q[0], y - 0.2, q[2], h * 0.5, h, coco, v, w); }
    else if (c < 0.62) { const h = 9 + hash(i, 36) * 5; t.add(q[0], y - 0.3, q[2], h, h, uv('tree'), v, w * 0.5, 0.4); }
    else { const h = 8 + hash(i, 36) * 4; t.add(q[0], y - 0.4, q[2], h * 2.1, h, uv(c < 0.8 ? 'grove' : 'bank'), v * 0.94, w * 0.5, 0.2); }
  }
  // Bờ xa: dải rừng thấp chen nhau
  for (let i = 0, n = 0; i < 9000 && n < 900; i++) { const d = 620 + hash(i, 41) ** 1.3 * 1560, q = at(hash(i, 42) * N, d); if (q[1] < -0.9) continue; const w = 40 + d * 0.026 + hash(i, 43) * 22; n++; t.add(q[0], q[1] - 0.6, q[2], w, w * 0.32, uv(hash(i, 44) < 0.45 ? 'grove' : 'bank'), 0.8 + hash(i, 45) * 0.25, 0.1, 0); }
  // Hàng cây khép chân trời
  for (let i = 0; i < 210; i++) { const a = (i / 210) * 6.283, r = 2350 + noise(i * 0.3, 7, 5) * 300, w = 110 + hash(i, 51) * 50; t.add(Math.cos(a) * r, -1.4, Math.sin(a) * r, w, w * 0.17, uv(i % 3 ? 'bank' : 'grove'), 0.8, 0.1, 0); }
  const river = waterSheet(C.rim, C.water, [1.5, 5, 8, 11, 14, 18, 23, 30, 40, 54, 74, 104, 150, 220, 330, 500, 800, 1400, 2600, 5200], 240, (x, z) => { const d = rimDist(C.rim, x, z), y = height(x, z, d); return Math.max(0, C.water - y) * 7; });
  return [
    sceneryMesh(k.geometry(), landMaterial('sai_gon', C.haze, SURFACE), 'ngoai-con'),
    waterMesh(river, waterMaterial('sai_gon', C.haze, { deep: [0.135, 0.118, 0.068], shallow: [0.225, 0.180, 0.105], calm: 0.72, foam: false, bank: [0.050, 0.070, 0.030], weed: 0.31 }), 'ngoai-song'),
    palms.mesh('sai_gon', C.haze, leafSheet('sai_gon'), 'ngoai-dua'), t.mesh('sai_gon', C.haze, leafSheet('sai_gon'), 'ngoai-dua-nuoc'),
  ];
}
