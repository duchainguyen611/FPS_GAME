import * as THREE from 'three';
import { photo, type Photo } from './skins';
import { mix, rnd, sm } from './terrain';

/**
 * Vật liệu vách đá: mỗi sân một loại đá chụp thật (`da1`…`da13`, skins.ts); mặt đồi và than cháy dưới khe tính bằng nhiễu, lặp liền mép.
 */
/** Số mét một ảnh mặt đồi phủ. */
export const ROCK_TILE = { ground: 5.5 } as const;

/** Cộng một tầng nhiễu lặp liền mép (cx × cy ô) vào `out`. */
function addNoise(out: Float32Array, n: number, cx: number, cy: number, seed: number, amp: number) {
  const g = new Float32Array(cx * cy); for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) g[j * cx + i] = rnd(i, j, seed) * 2 - 1;
  const I0 = new Uint16Array(n), I1 = new Uint16Array(n), F = new Float32Array(n);
  for (let x = 0; x < n; x++) { const p = (x / n) * cx, i = Math.floor(p), f = p - i; I0[x] = i; I1[x] = (i + 1) % cx; F[x] = f * f * (3 - 2 * f); }
  for (let y = 0; y < n; y++) {
    const p = (y / n) * cy, j = Math.floor(p), f = p - j, v = f * f * (3 - 2 * f), r0 = j * cx, r1 = ((j + 1) % cy) * cx, o = y * n;
    for (let x = 0; x < n; x++) { const a = I0[x], b = I1[x], u = F[x], q = g[r0 + a] * (1 - u) + g[r0 + b] * u, w = g[r1 + a] * (1 - u) + g[r1 + b] * u; out[o + x] += (q + (w - q) * v) * amp; }
  }
}
const fbm = (n: number, seed: number, list: [number, number, number][]) => { const a = new Float32Array(n * n); list.forEach(([cx, cy, amp], i) => addNoise(a, n, cx, cy, seed + i * 7, amp)); return a; };

function texture(data: Uint8Array, n: number, tile: number, color: boolean) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
/** Mảnh đá sứt: chia ô lệch, mỗi ô là một mặt nghiêng riêng, mặt nào nhô nhất thì hiện nên các mảnh gặp nhau ở khe chữ V liền nhau; ghi độ cao, độ gần khe và sắc riêng của mảnh. `wx`, `wy`: độ xô lệch, tính ở nửa độ phân giải. */
function chips(n: number, cx: number, cy: number, seed: number, wx: Float32Array, wy: Float32Array, tilt: number, h: Float32Array, edge: Float32Array, tone: Float32Array) {
  const half = n >> 1, M = cx * cy, X = new Float32Array(M), Y = new Float32Array(M), A = new Float32Array(M), B = new Float32Array(M), H = new Float32Array(M), kx = cx / n, ky = cy / n;
  for (let i = 0; i < M; i++) { X[i] = 0.12 + rnd(i, seed, 1) * 0.76; Y[i] = 0.12 + rnd(i, seed, 2) * 0.76; A[i] = (rnd(i, seed, 3) - 0.5) * 2 * tilt; B[i] = (rnd(i, seed, 4) - 0.6) * 2 * tilt; H[i] = rnd(i, seed, 5) * 0.55; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = y * n + x, w = (y >> 1) * half + (x >> 1), px = (x + wx[w]) * kx + cx, py = (y + wy[w]) * ky + cy, i = Math.floor(px), j = Math.floor(py), i0 = px - i < 0.5 ? i - 1 : i, j0 = py - j < 0.5 ? j - 1 : j;
    let a = -9, b = -9, who = 0;
    for (let q = j0; q <= j0 + 1; q++) for (let p = i0; p <= i0 + 1; p++) { const c = (q % cy) * cx + (p % cx), dx = px - p - X[c], dy = py - q - Y[c], v = H[c] + dx * A[c] + dy * B[c] - (dx * dx + dy * dy) * 1.5; if (v > a) { b = a; a = v; who = c; } else if (v > b) b = v; }
    h[o] = a; edge[o] = a - b; tone[o] = H[who] * 1.82;
  }
}
/** Mặt núi: đất phủ, cỏ lưa thưa, đá vụn lộ ra (màu cỏ / đất do màu đỉnh quyết định). */
function ground() {
  const N = 512, a = fbm(N, 500, [[5, 5, 0.4], [13, 13, 0.3], [37, 37, 0.25], [90, 90, 0.2]]), b = fbm(N, 600, [[60, 26, 0.6], [140, 60, 0.4]]), s = fbm(N, 700, [[21, 21, 0.7], [44, 44, 0.3]]), c = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { const stone = sm(0.34, 0.44, s[i]), k = mix(0.72 + a[i] * 0.42 + b[i] * 0.3, 0.98 + a[i] * 0.3, stone), o = i * 4; c[o] = Math.min(255, 224 * k); c[o + 1] = Math.min(255, mix(228, 222, stone) * k); c[o + 2] = Math.min(255, mix(196, 218, stone) * k); c[o + 3] = 255; }
  return texture(c, N, ROCK_TILE.ground, true);
}
/** Than cháy âm ỉ dưới đáy khe: vỏ than nguội đen, nứt nẻ, lửa đỏ ánh lên từ các khe. UV theo mét. */
function ember() {
  const N = 256, L = N * N, F = () => new Float32Array(L), w = fbm(N / 2, 800, [[5, 5, 9], [17, 17, 5]]), v = fbm(N / 2, 850, [[6, 6, 9], [19, 19, 5]]), heat = fbm(N, 900, [[3, 3, 0.65], [9, 9, 0.35]]), h = F(), e = F(), t = F(), c = new Uint8Array(L * 4); chips(N, 8, 8, 31, w, v, 0.5, h, e, t);
  for (let i = 0; i < L; i++) { const a = sm(-0.4, 0.4, heat[i]), q = Math.max(0, 1 - e[i] / (0.05 + 0.16 * a)), hot = q * q * (0.25 + 0.95 * a) + sm(0.35, 0.6, heat[i]) * 0.18, k = 16 + t[i] * 14, o = i * 4; c[o] = Math.min(255, k + 250 * Math.min(1, hot * 1.4)); c[o + 1] = Math.min(255, k * 0.85 + 165 * hot * hot); c[o + 2] = Math.min(255, k * 0.8 + 60 * hot ** 4); c[o + 3] = 255; }
  return texture(c, N, 7, true);
}

export interface CliffMaterials { ground: THREE.MeshBasicMaterial; leaf: THREE.MeshBasicMaterial; glow: THREE.MeshBasicMaterial; ember: THREE.MeshBasicMaterial; far: THREE.MeshBasicMaterial; shade: THREE.MeshBasicMaterial }
let cached: CliffMaterials | null = null;
/** Vật liệu của núi, cây bụi, quầng sáng hắt lên đá và than cháy; ảnh chỉ tính một lần. */
export function cliffMaterials(): CliffMaterials {
  if (cached) return cached;
  const g = ground(), stone = photo('da4').map;
  const leaf = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); leaf.name = 'khevong-cay';
  // Quầng sáng: vẽ chồng (cộng) lên đúng mặt đá, màu đỉnh là ánh sáng nhận được, ảnh đá làm phản xạ
  const glow = new THREE.MeshBasicMaterial({ map: stone, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); glow.name = 'khevong-light';
  const hot = new THREE.MeshBasicMaterial({ map: ember(), vertexColors: true }); hot.name = 'khevong-ember';
  // Núi đá vôi xa: ánh sáng và sương xa đã tính sẵn trong màu đỉnh
  const far = new THREE.MeshBasicMaterial({ map: stone, vertexColors: true }); far.name = 'khevong-xa';
  const shade = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); shade.name = 'khevong-bong';
  // Đồi: nắng đã tính sẵn vào màu đỉnh. Nhìn ngược lên sống đồi, pháp tuyến mượt ngửa ra sau nên vật liệu có ánh sáng bị lớp che bóng môi trường bôi đen
  const hill = new THREE.MeshBasicMaterial({ map: g, vertexColors: true }); hill.name = 'khevong-nui';
  // Đá và đồi vẽ cả hai mặt: chỗ nếp gấp nhỏ nhìn chéo vẫn ra đá, không bao giờ thủng ra trời
  far.side = hill.side = THREE.DoubleSide;
  return cached = { ground: hill, leaf, glow, ember: hot, far, shade };
}
/** Độ nhám và độ sâu vân của đá từng sân: đá ướt, băng thì bóng. */
const ROUGH: Record<number, [number, number]> = { 2: [0.8, 1.3], 3: [0.62, 1.2], 5: [0.8, 1.1], 9: [0.7, 1.2], 10: [0.86, 1.3], 11: [0.5, 1.1], 12: [0.58, 1.2] };
const rocks = new Map<number, THREE.MeshLambertMaterial>();
/** Đá vách và mỏm đá của sân `yard`. */
export function rockMaterial(yard: number): THREE.MeshLambertMaterial {
  let m = rocks.get(yard); if (m) return m;
  const s = photo(`da${yard}` as Photo), [rough, k] = ROUGH[yard] ?? [0.94, 1.15];
  m = new THREE.MeshLambertMaterial({ map: s.map, vertexColors: true, emissive: 0xffffff, emissiveMap: s.map, emissiveIntensity: 0.012, side: THREE.DoubleSide });
  m.name = `khevong-da-${yard}`; Object.assign(m.userData, { roughness: rough, normalMap: s.normalMap, normalScale: k, untile: 2 }); rocks.set(yard, m); return m;
}
