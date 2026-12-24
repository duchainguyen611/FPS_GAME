import { hash, Kit, noise, type V3 } from './kit';
import { SP } from './layout';

/**
 * Cảnh ngoài vùng chơi (sau tường bao cao 3,2 m, không ai tới được): ruộng bậc thang ôm quanh thung lũng, nhà sàn xa,
 * rừng sa mộc, dãy núi phủ tuyết. Tất cả nằm trong lớp 'far' (không đổ bóng) để chỉ thêm một lệnh vẽ.
 */
export const SCENERY = {
  layers: 15, seg: 150,
  /** Mép bậc đầu tiên cách tường bao (m), bề rộng và độ cao mỗi bậc. */
  start: 5, width: 5.2, rise: 1.55,
  trees: 150, houses: 11,
  ridges: [{ r: 135, w: 45, h: [26, 52], hex: 0x6f8478 }, { r: 200, w: 60, h: [52, 98], hex: 0x7f93a4 }],
};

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

const PADDY = [0xb9a857, 0x8f9c4a, 0xc7b46a, 0x7d8f4a, 0xa89a5a, 0xdfe6ea, 0x9fb6bd];

/** Màu khí trời và quãng mờ (m): càng xa càng ngả về màu này. */
const HAZE = { r: 0.6, g: 0.62, b: 0.64, from: 45, len: 165 };
/** Nắng nướng sẵn vào màu đỉnh (hướng mặt trời của game): cảnh xa không cần đèn, không bị đen mặt khuất. */
const SUN = [-0.687, 0.543, 0.481], AMBIENT = 0.5, DIRECT = 0.55;

export function buildSaPaScenery(k: Kit) {
  build(k);
  k.tint('far', (x, z, c0, n) => {
    const l = AMBIENT + DIRECT * Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]) + 0.08 * n[1], c = c0.map((v) => v * l);
    const t = 1 - Math.exp(-Math.max(0, Math.hypot(x, z) - HAZE.from) / HAZE.len);
    return [c[0] + (HAZE.r - c[0]) * t, c[1] + (HAZE.g - c[1]) * t, c[2] + (HAZE.b - c[2]) * t];
  });
}

function build(k: Kit) {
  const N = SCENERY.seg, o4 = [[0, 0], [0, 0], [0, 0], [0, 0]];
  const P = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
  // Đất phẳng ngay ngoài tường
  for (let s = 0; s < N; s++) {
    const a = (s / N) * Math.PI * 2, b = ((s + 1) / N) * Math.PI * 2;
    k.quad('far', P(a, 24, -0.06), P(b, 24, -0.06), P(b, edge(b, 0) + 0.5, -0.06), P(a, edge(a, 0) + 0.5, -0.06), o4, 0x8f8a68);
  }
  for (let i = 0; i < SCENERY.layers; i++) {
    const y = levelY(i + 1), y0 = levelY(i);
    for (let s = 0; s < N; s++) {
      const a = (s / N) * Math.PI * 2, b = ((s + 1) / N) * Math.PI * 2, r0a = edge(a, i), r0b = edge(b, i), r1a = Math.max(r0a + 0.6, edge(a, i + 1)), r1b = Math.max(r0b + 0.6, edge(b, i + 1));
      // Thửa ruộng: màu đổi theo đoạn, vài thửa ngập nước, thửa phủ tuyết
      const plot = Math.floor(s / (4 + Math.floor(hash(i, 3) * 6))), hex = PADDY[Math.floor(hash(plot, i, 7) * PADDY.length)], v = 0.9 + hash(s, i) * 0.12;
      k.quad('far', P(a, r0a, y0 - 0.1), P(b, r0b, y0 - 0.1), P(b, r0b + 0.25, y), P(a, r0a + 0.25, y), o4, [0x8a8a52, 0x7c8248, 0x98905c, 0x6f7c48][Math.floor(hash(plot, i, 9) * 4)], [0.78, 0.78, 1, 1]);
      k.quad('far', P(a, r0a + 0.25, y), P(b, r0b + 0.25, y), P(b, r0b + 0.75, y + 0.12), P(a, r0a + 0.75, y + 0.12), o4, hash(plot, i, 8) < 0.55 ? 0xe6ecf0 : 0x86924e);
      k.quad('far', P(a, r0a + 0.75, y), P(b, r0b + 0.75, y), P(b, r1b, y), P(a, r1a, y), o4, hex, [v, v, v, v]);
    }
  }
  // Núi: hai lớp sống núi, đỉnh phủ tuyết
  const top = levelY(SCENERY.layers), last = (a: number) => edge(a, SCENERY.layers);
  SCENERY.ridges.forEach((R, ri) => {
    const M = 360, J = 14, V: V3[][] = [];
    for (let s = 0; s <= M; s++) {
      const a = ((s % M) / M) * Math.PI * 2, ca = Math.cos(a) * 5 + 40 + ri * 17, sa = Math.sin(a) * 5 + 40;
      const ridge = 1 - Math.abs(noise(ca, sa, 3 + ri) * 2 - 1), h = R.h[0] + (R.h[1] - R.h[0]) * (0.25 + 0.75 * ridge) * (0.55 + 0.45 * noise(ca * 0.45, sa * 0.45, 6));
      const r0 = ri ? R.r - R.w : last(a) - 1, y0 = ri ? 10 : top - 2;
      V.push(Array.from({ length: J }, (_, j) => {
        const t = j / (J - 1), n = (noise((s % M) * 0.3 + 100, j * 0.6 + ri * 30, 5) - 0.5) * 12 * Math.sin(t * Math.PI);
        return P(a, r0 + (R.r - r0) * t + n * 0.6, y0 + (h - y0) * (t ** 1.25) + n);
      }));
    }
    for (let j = 0; j < J; j++) V[M][j] = V[0][j];
    // Pháp tuyến trung bình quanh từng đỉnh: sườn núi chuyển sáng mềm
    const norm = (s: number, j: number): V3 => {
      const a = V[(s + 1) % M][j], b = V[(s + M - 1) % M][j], c = V[s % M][Math.min(J - 1, j + 1)], d = V[s % M][Math.max(0, j - 1)];
      const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], w = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
      return [n[0] / l, n[1] / l, n[2] / l];
    };
    for (let s = 0; s < M; s++) for (let j = 0; j + 1 < J; j++) {
      const y = (V[s][j][1] + V[s + 1][j + 1][1]) / 2, snow = y > R.h[0] * 0.95 + noise(s * 0.3, j, 8) * 16;
      const hex = snow ? 0xe9eff5 : ri === 0 ? (hash(s, j) < 0.4 ? 0x5d7050 : R.hex) : R.hex, v = 0.9 + hash(s, j, 2) * 0.14;
      k.quad('far', V[s][j], V[s + 1][j], V[s + 1][j + 1], V[s][j + 1], o4, hex, [v, v, v, v], [norm(s, j), norm(s + 1, j), norm(s + 1, j + 1), norm(s, j + 1)]);
    }
  });
  // Chỗ đứng trên bậc ruộng
  const spot = (i: number, seed: number): [number, number, number] => {
    const a = hash(i, seed) * Math.PI * 2, l = Math.floor(hash(i, seed, 2) ** 1.3 * (SCENERY.layers - 2)), r = edge(a, l) + 2 + hash(i, seed, 3) * 1.6;
    return [Math.cos(a) * r, levelY(l + 1), Math.sin(a) * r];
  };
  // Rừng sa mộc: thân thẳng, tán nhiều tầng nón đọng tuyết
  for (let i = 0; i < SCENERY.trees; i++) {
    const [x, y, z] = spot(i, 11), h = 5 + hash(i, 12) * 5, w = h * 0.2, g = [0x2f5138, 0x3a5f3e, 0x46694a][i % 3];
    k.lathe('far', x, y - 0.3, z, [[0.16, 0], [0.12, h * 0.3]], 5, 0x5a4230);
    for (let t = 0; t < 4; t++) {
      const b = h * (0.16 + t * 0.2), r = w * (1 - t * 0.2);
      k.lathe('far', x, y + b, z, [[r, 0], [r * 0.42, h * 0.17]], 8, g);
      k.lathe('far', x, y + b, z, [[r * 0.44, h * 0.165], [0.02, h * 0.3]], 8, hash(i, t) < 0.6 ? 0xe4ebf0 : g);
    }
  }
  // Nhà sàn xa trên sườn
  for (let i = 0; i < SCENERY.houses; i++) {
    const a = (i / SCENERY.houses) * Math.PI * 2 + hash(i, 21) * 0.4, l = 3 + Math.floor(hash(i, 22) * 5), r = edge(a, l) + 2.7, x = Math.cos(a) * r, z = Math.sin(a) * r, y = levelY(l + 1);
    const w = 3 + hash(i, 23) * 1.4, d = 2, h = 2.4, wall = [0xa87c50, 0xd8bc88, 0x94683f][i % 3];
    k.box('far', x - w, y - 1, z - d, x + w, y + h, z + d, wall, { skip: 'tb' });
    for (const s of [-1, 0, 1]) k.box('far', x + s * w * 0.6 - 0.4, y + 0.9, z - d - 0.04, x + s * w * 0.6 + 0.4, y + 1.7, z + d + 0.04, 0x3a2c22);
    const e = 0.7, ry = y + h + d * 0.9, A: V3 = [x - w - e, y + h - 0.2, z + d + e], B: V3 = [x + w + e, y + h - 0.2, z + d + e], C: V3 = [x + w + e, ry, z], D: V3 = [x - w - e, ry, z], E: V3 = [x + w + e, y + h - 0.2, z - d - e], F: V3 = [x - w - e, y + h - 0.2, z - d - e];
    k.quad('far', A, B, C, D, o4, 0xdfe6ec); k.quad('far', E, F, D, C, o4, 0xe6ecf1);
    k.tri('far', B, E, C, [0, 0], [0, 0], [0, 0], wall); k.tri('far', F, A, D, [0, 0], [0, 0], [0, 0], wall);
  }
}
