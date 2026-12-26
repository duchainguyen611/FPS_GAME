import * as THREE from 'three';
import { mix, rnd, sm } from './terrain';

/**
 * Ảnh bề mặt đá mỏ của Khe Vọng, tính bằng nhiễu lúc dựng bản đồ (không dùng ảnh ngoài), lặp liền mép:
 * vỉa đá so le, khe nứt, mặt sứt, vệt nước rỉ; ảnh pháp tuyến và độ nhám lấy từ cùng một độ cao nên khớp nhau.
 */
/** Số mét một ảnh phủ. */
export const ROCK_TILE = { rock: 7, ground: 5.5 } as const;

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
/** Ảnh pháp tuyến từ độ cao `h` (điểm ảnh), lặp liền mép. */
function normals(h: Float32Array, n: number, k: number) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    const up = ((y + 1) % n) * n, dn = ((y + n - 1) % n) * n, o = y * n;
    for (let x = 0; x < n; x++) { const nx = (h[o + ((x + n - 1) % n)] - h[o + ((x + 1) % n)]) * k, ny = (h[dn + x] - h[up + x]) * k, l = 127 / Math.sqrt(nx * nx + ny * ny + 1), i = (o + x) * 4; d[i] = 128 + nx * l; d[i + 1] = 128 + ny * l; d[i + 2] = 128 + l; d[i + 3] = 255; }
  }
  return d;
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
/** Đá trầm tích mỏ than: thớ lớp mảnh, mặt sứt thành mảnh góc cạnh, khe nứt đứt đoạn, vệt nước rỉ. */
function rock() {
  const N = 1024, L = N * N, F = () => new Float32Array(L), warp = fbm(N / 2, 100, [[3, 3, 22], [8, 7, 13], [29, 23, 6]]), side = fbm(N / 2, 150, [[5, 6, 30], [19, 23, 9]]);
  const rough = fbm(N, 200, [[14, 22, 0.42], [47, 70, 0.34], [170, 210, 0.24]]), flake = fbm(N, 250, [[7, 70, 0.55], [16, 150, 0.45]]), drip = fbm(N / 2, 300, [[52, 3, 1]]), stain = fbm(N / 2, 400, [[4, 4, 0.65], [11, 9, 0.35]]);
  const h1 = F(), e1 = F(), t1 = F(), h2 = F(), e2 = F(), t2 = F(); chips(N, 6, 13, 21, side, warp, 0.7, h1, e1, t1); chips(N, 17, 33, 22, warp, side, 0.6, h2, e2, t2);
  // Thớ lớp theo hàng: dày mỏng xen nhau, lớp mềm lõm vào
  const LAYERS = 17, cuts = [0]; for (let i = 0; i < LAYERS; i++) cuts.push(cuts[i] + 0.3 + rnd(i, 5) * rnd(i, 6) * 2.4);
  const tone = new Float32Array(N), bed = new Float32Array(N); for (let y = 0, l = 0; y < N; y++) { const q = (y / N) * cuts[LAYERS]; while (cuts[l + 1] <= q) l++; const f = (q - cuts[l]) / (cuts[l + 1] - cuts[l]); tone[y] = mix(rnd(l, 12), rnd((l + 1) % LAYERS, 12), sm(0.8, 1, f)); bed[y] = Math.min(1, Math.min(q - cuts[l], cuts[l + 1] - q) * N / cuts[LAYERS] / 7); }
  const h = F(), c = new Uint8Array(L * 4), g = new Uint8Array(L * 4);
  for (let i = 0; i < L; i++) {
    const y = i >> 10, lo = ((y >> 1) << 9) + ((i & 1023) >> 1), st = stain[lo], yy = (y + Math.round(warp[lo]) + 2 * N) & (N - 1), T = tone[yy], r = rough[i], mask = sm(0.12, 0.5, st * 0.8 + r * 0.5 + 0.1), gap = 1 - (1 - Math.min(1, e1[i] / 0.07)) * mask * 0.8, thin = 1 - (1 - Math.min(1, e2[i] / 0.16)) * 0.12, line = 1 - (1 - bed[yy]) * 0.6 * sm(-0.1, 0.4, flake[i] + side[lo] * 0.012), cut = gap * thin * line;
    h[i] = T * 7 + h1[i] * 26 + h2[i] * 11 + r * 8 + flake[i] * 3.5 - (1 - cut) * 5;
    const wet = sm(0.25, 0.8, drip[lo] * 0.7 + st * 0.4 + r * 0.25), rust = sm(0.1, 0.55, st + r * 0.35), o = i * 4;
    const k = (0.76 + T * 0.12 + (t1[i] - 0.5) * 0.13 + (t2[i] - 0.5) * 0.1 + r * 0.26 + flake[i] * 0.12) * (0.55 + 0.45 * cut) * (1 - wet * 0.2);
    c[o] = Math.min(255, 236 * k * (1 + rust * 0.02)); c[o + 1] = Math.min(255, 233 * k * (1 - rust * 0.015)); c[o + 2] = Math.min(255, 228 * k * (1 - rust * 0.06)); c[o + 3] = 255;
    g[o + 1] = 255 * Math.min(1, Math.max(0.45, 0.95 - wet * 0.34 + r * 0.1)); g[o + 3] = 255;
  }
  return { map: texture(c, N, ROCK_TILE.rock, true), normalMap: texture(normals(h, N, 0.3), N, ROCK_TILE.rock, false), roughnessMap: texture(g, N, ROCK_TILE.rock, false) };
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

export interface CliffMaterials { rock: THREE.MeshLambertMaterial; ground: THREE.MeshBasicMaterial; leaf: THREE.MeshBasicMaterial; glow: THREE.MeshBasicMaterial; ember: THREE.MeshBasicMaterial; far: THREE.MeshBasicMaterial; shade: THREE.MeshBasicMaterial }
let cached: CliffMaterials | null = null;
/** Vật liệu của vách, núi, cây bụi, quầng sáng hắt lên đá và than cháy; ảnh chỉ tính một lần. */
export function cliffMaterials(): CliffMaterials {
  if (cached) return cached;
  const r = rock(), g = ground();
  const lit = (name: string, t: Partial<ReturnType<typeof rock>>, normalScale: number) => {
    const m = new THREE.MeshLambertMaterial({ map: t.map, vertexColors: true, emissive: 0xffffff, emissiveMap: t.map, emissiveIntensity: 0.012 });
    m.name = name; Object.assign(m.userData, { roughness: 1, normalMap: t.normalMap, normalScale }); if (t.roughnessMap) m.userData.roughnessMap = t.roughnessMap; else m.userData.roughness = 0.95;
    return m;
  };
  const leaf = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); leaf.name = 'khevong-cay';
  // Quầng sáng: vẽ chồng (cộng) lên đúng mặt đá, màu đỉnh là ánh sáng nhận được, ảnh đá làm phản xạ
  const glow = new THREE.MeshBasicMaterial({ map: r.map, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); glow.name = 'khevong-light';
  const hot = new THREE.MeshBasicMaterial({ map: ember(), vertexColors: true }); hot.name = 'khevong-ember';
  // Núi đá vôi xa: ánh sáng và sương xa đã tính sẵn trong màu đỉnh
  const far = new THREE.MeshBasicMaterial({ map: r.map, vertexColors: true }); far.name = 'khevong-xa';
  const shade = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); shade.name = 'khevong-bong';
  // Đồi: nắng đã tính sẵn vào màu đỉnh. Nhìn ngược lên sống đồi, pháp tuyến mượt ngửa ra sau nên vật liệu có ánh sáng bị lớp che bóng môi trường bôi đen
  const hill = new THREE.MeshBasicMaterial({ map: g, vertexColors: true }); hill.name = 'khevong-nui';
  // Đá và đồi vẽ cả hai mặt: chỗ nếp gấp nhỏ nhìn chéo vẫn ra đá, không bao giờ thủng ra trời
  const da = lit('khevong-da', r, 1.1); da.side = far.side = hill.side = THREE.DoubleSide;
  return cached = { rock: da, ground: hill, leaf, glow, ember: hot, far, shade };
}
