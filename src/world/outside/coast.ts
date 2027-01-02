import * as THREE from 'three';
import { moodOf } from '../../game/graphics';
import { BEACH_PALMS } from '../fiction/palmSpots';
import { buildBeachProps } from '../daNangScenery';
import { fbm, hash, landMaterial, noise, Palms, rimDist, rimPoint, sceneryMesh, smooth, Solids, Trees, waterMaterial, waterMesh, waterSheet, Web, type Haze, type Rim } from './common';
import { cellUv, leafSheet } from './leaves';

/**
 * Phố Biển: phố nằm trên mũi đất, bốn bề là biển tới chân trời. Phía nam và trước đầu phố bắc là bãi cát dừa, dù, ghế nằm; chỗ khác kè đá tự nhiên;
 * ngoài khơi vài đảo đá xanh rất xa và thuyền câu neo đậu.
 */
export const COAST = {
  /** Mặt phố y 4, mặt biển y 3; vùng chơi. */
  street: 4, sea: 3, rim: [-80, -68, 80, 76] as Rim,
  haze: { from: 160, len: 3000, tint: [0.80, 0.90, 1.0] } as Haze,
  /** Bề rộng bãi cát phía nam và dải đất kè đá ba phía kia (m, chưa kể lồi lõm). */
  beach: 33, shore: 15,
};
const K = { ground: 0, rock: 1, trunk: 2, isle: 3 };
const SURFACE = /* glsl */ `
void surface(inout vec3 c, inout vec3 n, inout float shade, inout float raw, float far) {
  vec4 A = texture2D(uT, vP.xz / 37.0), B = texture2D(uT, (vP.xz + vP.y) / 5.3), S = texture2D(uT, (vP.xz + vP.yy * 0.7) / 1.3);
  float k = vK;
  if (k < 0.5) {
    // Cát: gợn gió, ướt sẫm sát mép nước; cỏ rau muống biển phía trong
    float grass = vC.r, in0 = vC.g; vec3 sand = mix(vec3(0.46, 0.36, 0.23), vec3(0.64, 0.53, 0.37), A.b * 0.6 + S.b * 0.4);
    float wet = smoothstep(3.62, 3.06, vP.y + (A.b - 0.5) * 0.35); sand = mix(sand, vec3(0.30, 0.235, 0.155), wet * 0.85);
    vec3 g = mix(vec3(0.075, 0.115, 0.035), vec3(0.20, 0.23, 0.075), S.b) * (0.7 + 0.5 * B.b);
    float m = smoothstep(0.42, 0.62, grass + (A.b - 0.5) * 0.7 + (B.b - 0.5) * 0.5); c = mix(sand, g, m);
    n = bump(n, B.rg, 0.35 + 0.4 * m); n = bump(n, S.rg, 0.3); c *= mix(0.72, 1.0, in0);
  } else if (k < 1.5) {
    c = mix(vec3(0.115, 0.105, 0.095), vec3(0.40, 0.37, 0.33), clamp(B.b * 0.7 + S.b * 0.5 - 0.1, 0.0, 1.0)) * vC.r; n = bump(n, B.rg, 0.9); n = bump(n, S.rg, 0.6);
    c = mix(c, vec3(0.045, 0.055, 0.035), smoothstep(3.75, 3.2, vP.y + (B.b - 0.5) * 0.5) * 0.8);   // rêu ướt chân đá
  } else if (k < 2.5) c *= (0.72 + 0.4 * S.b) * (0.78 + 0.3 * smoothstep(-0.2, 0.6, sin(vP.y * 27.0)));
  else {
    // Đảo xa: vách đá xám và rừng xanh phủ chỗ thoải
    vec4 I = texture2D(uT, (vP.xz + vP.yy) / 90.0), J = texture2D(uT, (vP.zx + vP.yy * 1.3) / 29.0);
    n = bump(bump(n, I.rg, 1.1), J.rg, 0.8); float w = smoothstep(0.30, 0.56, n.y + (I.b - 0.5) * 0.6);
    c = mix(mix(vec3(0.22, 0.20, 0.175), vec3(0.44, 0.41, 0.36), J.b), mix(vec3(0.030, 0.055, 0.022), vec3(0.095, 0.13, 0.045), J.b), w);
    c = mix(c, vec3(0.42, 0.38, 0.32), smoothstep(13.0, 6.0, vP.y + J.b * 6.0) * 0.8);
  }
}`;

/** 0…1: thuộc bãi cát phía nam, hoặc bãi cát trước đầu phố bắc (nhìn ra từ lan can chỗ xuất phát phe Thủ). */
const southBeach = (x: number, z: number) => smooth(40, 92, z) * smooth(150, 92, Math.abs(x));
const northBeach = (x: number, z: number) => smooth(-46, -70, z) * smooth(74, 48, Math.abs(x));
/** Mét tới mép nước (dương = trên bờ). */
export function shoreAt(x: number, z: number): number {
  const d = rimDist(COAST.rim, x, z), s = Math.max(southBeach(x, z), northBeach(x, z)), w = COAST.shore + (COAST.beach - COAST.shore) * s;
  return w - d + (fbm(x / 34, z / 34, 5, 3) - 0.5) * (18 - 9 * s);
}
/** Độ cao đất tại (x, z). */
function height(x: number, z: number, d: number) {
  const e = shoreAt(x, z), s = Math.max(smooth(40, 92, z), northBeach(x, z)), Y = COAST.street - 0.04;
  if (d <= 0.5) return Y;
  if (e < 0) return COAST.sea + Math.max(-7, e * (0.10 + 0.22 * (1 - s)));
  const up = s * smooth(0, 11, e) + (1 - s) * smooth(-0.5, 3.4, e);
  return COAST.sea + (Y - COAST.sea) * up + (noise(x / 3, z / 3, 2) - 0.5) * 0.14 * smooth(1, 4, d) * smooth(0, 5, e);
}

export function buildCoast(): THREE.Object3D[] {
  const C = COAST, N = 288, k = new Solids(), t = new Trees(), palms = new Palms(), uv = (id: Parameters<typeof cellUv<'da_nang'>>[1]) => cellUv('da_nang', id);
  const web = new Web(N, [-3, 0.4, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 46, 52, 62], C.rim, height);
  for (let i = 0; i < web.kind.length; i++) {
    const x = web.p[i * 3], z = web.p[i * 3 + 2], e = shoreAt(x, z), s = Math.max(smooth(54, 72, z), northBeach(x, z));
    web.col[i * 3] = smooth(2, 9, e) * 0.82 * (1 - s) - 0.6 * s + (1 - smooth(0, 5, rimDist(C.rim, x, z))) * 0.1 * (1 - s); web.col[i * 3 + 1] = 1;
  }
  web.into(k);
  // Kè đá: tảng to nhỏ chen nhau dọc mép nước ba phía, thưa dần khi sang bãi cát
  for (let i = 0, n = 0; i < 9000 && n < 760; i++) {
    const s = hash(i, 11) * N, d = 5 + hash(i, 12) * 24, q = web.at(s, web.ringOf(d)), e = shoreAt(q[0], q[2]), sand = Math.max(smooth(62, 84, q[2]) * smooth(118, 96, Math.abs(q[0])), smooth(0.3, 0.75, northBeach(q[0], q[2])));
    if (Math.abs(e - 0.4) > 2.5 || hash(i, 13) < sand * 1.02) continue;
    const r = 0.55 + hash(i, 14) ** 2.2 * 1.7, g = 0.72 + hash(i, 15) * 0.55; n++;
    k.rock(q[0], q[1] + r * 0.12, q[2], r * (0.9 + hash(i, 16) * 0.5), r * (0.62 + hash(i, 17) * 0.4), r * (0.8 + hash(i, 18) * 0.4), i, K.rock, [g, g, g]);
  }
  // Mỏm đá lớn ở hai đầu bãi cát và mũi bắc
  for (const [x, z, n, R] of [[104, 92, 13, 3.4], [-105, 94, 12, 3.2], [-70, -92, 9, 3], [88, -88, 10, 3.2]] as const) for (let i = 0; i < n; i++) { const a = hash(i, x) * 6.283, q = hash(i, z) * 9, r = R * (0.45 + hash(i, x, 2) * 0.7); k.rock(x + Math.cos(a) * q, C.sea + r * 0.05, z + Math.sin(a) * q * 0.7, r * 1.2, r * 0.8, r, i + 500, K.rock, [0.9, 0.9, 0.9], 2); }
  // Đảo đá ngoài khơi, xa tít
  for (const [a, R, w, h, n] of [[1.12, 1500, 190, 88, 4], [2.02, 2300, 300, 120, 5], [0.1, 1900, 240, 104, 4], [-1.15, 1350, 170, 82, 4], [-2.25, 2100, 280, 126, 5], [3.02, 2600, 320, 110, 4]] as const)
    for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * w * 0.62, c = Math.cos(a), s = Math.sin(a), y = 1 - Math.abs(i - (n - 1) / 2) / n * (0.6 + hash(i, a) * 0.7); k.rock(c * R - s * u, C.sea - h * 0.12, s * R + c * u, w * (0.4 + hash(i, a, 1) * 0.24), h * Math.max(0.28, y), w * 0.46, i + Math.round(a * 60) + 200, K.isle, [1, 1, 1], 3); }
  // Hai bãi cát: dừa dựng khối, người chơi đứng sát lan can nhìn ra (bảng ở fiction/palmSpots.ts, dùng chung với hộp chắn đạn)
  const stems = new Solids(); for (const [i, x, y, z, h, lean, dir] of BEACH_PALMS) palms.add(stems, x, y, z, h, lean, dir, i, uv('frond'), K.trunk, [0.30, 0.235, 0.165]);
  // Ba phía kia: dừa, phi lao, bụi dứa dại trên dải đất sau kè
  const tall = [uv('coco0'), uv('coco1'), uv('coco2')];
  for (let i = 0; i < 300; i++) {
    const s = hash(Math.floor(i / 3), 31) * N + (hash(i, 32) - 0.5) * 5, q = web.at(s, web.ringOf(2 + hash(i, 33) * 13)), e = shoreAt(q[0], q[2]); if (q[2] > 72 || e < 3 || northBeach(q[0], q[2]) > 0.12) continue;
    const c = hash(i, 34); if (c < 0.62) { const h = 10 + hash(i, 35) * 6; t.add(q[0], q[1] - 0.2, q[2], h * 0.5, h, tall[i % 3], 0.92 + hash(i, 36) * 0.25, 0.1); } else { const h = 11 + hash(i, 35) * 5; t.add(q[0], q[1] - 0.2, q[2], h * 0.5, h, uv('pine'), 0.9 + hash(i, 36) * 0.25, 0.1, 0.6); }
  }
  for (let i = 0; i < 520; i++) { const q = web.at(hash(i, 41) * N, web.ringOf(1.5 + hash(i, 42) * 28)), e = shoreAt(q[0], q[2]), south = (q[2] > 74 && Math.abs(q[0]) < 96) || northBeach(q[0], q[2]) > 0.3; if (e < 3 || (south && (hash(i, 43) < 0.6 || hash(i, 42) > 0.1))) continue;   // bãi cát: chỉ vài bụi thấp sát mép phố
    const h = 0.5 + hash(i, 44) * (south ? 0.5 : 1.3); t.add(q[0], q[1] - 0.06, q[2], h * 3.6, h, uv('bush'), 0.95 + hash(i, 45) * 0.3, 0.15); }
  // Thuyền câu
  for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283 + hash(i, 51) * 0.4, r = 210 + hash(i, 52) * 420, w = 9 + hash(i, 53) * 4; t.add(Math.cos(a) * r, C.sea - 0.5, Math.sin(a) * r, w, w, uv(i % 2 ? 'boat0' : 'boat1'), 1.25, 0, 0.25); }
  const sea = waterSheet(C.rim, C.sea, [2, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 47, 54, 64, 80, 104, 140, 200, 300, 460, 720, 1200, 2200, 4500, 9000], 200, (x, z) => -shoreAt(x, z));
  const land = landMaterial('da_nang', C.haze, SURFACE), stem = sceneryMesh(stems.geometry(), land, 'ngoai-dua-than'); stem.userData.noBulletHoles = false;   // bắn trúng thân dừa thì có vết như dừa trong phố
  return [
    sceneryMesh(k.geometry(), land, 'ngoai-bai'), stem,
    waterMesh(sea, waterMaterial('da_nang', C.haze, { deep: [0.012, 0.115, 0.175], shallow: [0.10, 0.42, 0.40], calm: 0.1, foam: true, bank: null }), 'ngoai-bien'),
    palms.mesh('da_nang', C.haze, leafSheet('da_nang'), 'ngoai-dua'), t.mesh('da_nang', C.haze, leafSheet('da_nang'), 'ngoai-cay'), buildBeachProps(),
  ];
}

/**
 * Mặt biển phẳng của mức đồ họa Thấp: màu hai đầu (gần bờ, ngoài khơi) và các vòng cách mép phố (m); vòng cuối tan vào chân trời.
 * Hai vòng trong cùng nằm ngay dưới mặt nước kênh (`canal`, kênh cao 1,8 m) để cuối kênh phía nam không hở một vệt trắng.
 */
export const FLAT_SEA = { near: 0x5d9a9f, deep: 0x4d84a3, canal: 1.7, rings: [-10, -0.5, 2, 12, 40, 110, 240, 300], sides: 48 };
/**
 * Mức Thấp không vẽ cảnh ngoài ({@link buildCoast}), nhưng hai đầu phố có lan can nhìn thẳng ra biển, bỏ trống thì thấy một mảng xám.
 * Một tấm phẳng màu đỉnh, một lệnh vẽ, không ảnh, không sóng. `userData.bare`: game chỉ hiện ở mức Thấp.
 */
export function flatSea(): THREE.Mesh {
  const F = FLAT_SEA, m = moodOf('da_nang'), sky = new THREE.Color(m.low).lerp(new THREE.Color(m.mid), 0.1 / 0.22), near = new THREE.Color(F.near), deep = new THREE.Color(F.deep), c = new THREE.Color();
  const p: number[] = [], col: number[] = [], idx: number[] = [], last = F.rings.length - 1;
  F.rings.forEach((d, j) => {
    c.copy(near).lerp(deep, Math.min(1, Math.max(0, (j - 2) / (last - 4)))).lerp(sky, j === last ? 1 : j === last - 1 ? 0.35 : 0);
    for (let i = 0; i <= F.sides; i++) { const [x, z] = rimPoint(COAST.rim, (i / F.sides) * Math.PI * 2, d); p.push(x, d < 0 ? F.canal : COAST.sea - 0.05, z); col.push(c.r, c.g, c.b); }
  });
  for (let j = 0; j < last; j++) for (let i = 0; i < F.sides; i++) { const a = j * (F.sides + 1) + i, b = a + F.sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  o.name = 'bien-phang'; o.visible = false; o.frustumCulled = false; o.userData.bare = o.userData.noBulletHoles = o.userData.keepMaterial = true;
  return o;
}
