import * as THREE from 'three';

/**
 * Nặn bụng người (múi cơ hoặc bụng phệ, rốn, đường giữa) thành một mảnh da ôm sát bụng cũ, làm sau khi lưới đã bo mịn.
 * Chỉ thêm mặt, không sửa hình cũ, và tự nép dưới dây đeo, vết nung.
 */
export interface Bung {
  /** Màu da bụng: màu đầu là màu mảnh da mới, còn lại là các khối da nằm dưới nó. */ da: number[]; /** Đáy, đỉnh, nửa bề ngang (m) và cao độ rốn. */ y0: number; y1: number; x: number; ron: number;
  /** `co`: sáu múi; `beo`: bụng phệ có ngấn. */ kieu: 'co' | 'beo'; /** Độ sâu của nét nặn (m). */ sau?: number;
}

const sat = (x: number) => Math.min(1, Math.max(0, x)), em = (x: number, a: number, b: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const chuong = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

interface Luoi { P: ArrayLike<number>; N: ArrayLike<number>; C: ArrayLike<number>; S: ArrayLike<number>; W: ArrayLike<number>; T: ArrayLike<number> }
const doc = (g: THREE.BufferGeometry): Luoi => ({ P: g.attributes.position.array, N: g.attributes.normal.array, C: g.attributes.color.array, S: g.attributes.skinIndex.array, W: g.attributes.skinWeight.array, T: g.index!.array });

/** Màu của đỉnh có cùng tông với một trong các màu da (bỏ qua sáng tối). */
export function cungMau(C: ArrayLike<number>, da: number[]) {
  const M = da.map((h) => { const c = new THREE.Color(h), l = Math.max(c.r, c.g, c.b); return [c.r / l, c.g / l, c.b / l, l]; });
  return (v: number) => { if (C[v * 4 + 3] > 0.5) return false; const r = C[v * 4], g = C[v * 4 + 1], b = C[v * 4 + 2], l = Math.max(r, g, b) || 1; return M.some((m) => Math.abs(r / l - m[0]) + Math.abs(g / l - m[1]) + Math.abs(b / l - m[2]) < 0.09 && l > m[3] * 0.4 && l < m[3] * 1.5); };
}
/** Nối thêm đỉnh và mặt vào một lưới có xương. */
function noiThem(g: THREE.BufferGeometry, p: number[], nn: number[], c: number[], s: number[], w: number[], t: number[]): THREE.BufferGeometry {
  if (!t.length) return g; const o = new THREE.BufferGeometry(), D = g.attributes.position.count, noi = (k: string, them: number[], size: number, M: Float32ArrayConstructor | Uint16ArrayConstructor) => { const cu = g.attributes[k].array, a = new M(cu.length + them.length); a.set(cu as ArrayLike<number>); a.set(them, cu.length); o.setAttribute(k, new THREE.BufferAttribute(a, size)); };
  noi('position', p, 3, Float32Array); noi('normal', nn, 3, Float32Array); noi('color', c, 4, Float32Array); noi('skinIndex', s, 4, Uint16Array); noi('skinWeight', w, 4, Float32Array);
  const cu = g.index!.array, ix = new Uint32Array(cu.length + t.length); ix.set(cu as ArrayLike<number>); for (let i = 0; i < t.length; i++) ix[cu.length + i] = t[i] + D; o.setIndex(new THREE.BufferAttribute(ix, 1)); o.userData = g.userData; o.computeBoundingSphere(); g.dispose(); return o;
}

/** Độ cao của nét nặn tại x, y (m): 0 là da cũ, dương là múi nổi, âm là rãnh. */
function dang(o: Bung, x: number, y: number): number {
  const a = Math.abs(x) / o.x, v = (y - o.y0) / (o.y1 - o.y0), r = Math.hypot(x, (y - o.ron) * 1.15) / o.x;
  if (o.kieu === 'co') {
    // Sáu múi: hai cột, ba hàng, rãnh ngang hơi vồng lên ở giữa; ngoài cột là cơ sườn chéo, dưới là chữ V
    const cot = em(a, 0.02, 0.13) * (1 - em(a, 0.42, 0.54)), y2 = v + a * 0.07, ron = (o.ron - o.y0) / (o.y1 - o.y0), hang = [ron + 0.02, ron + (1 - ron) * 0.38, ron + (1 - ron) * 0.73].reduce((m, c) => m * (1 - 0.95 * chuong(y2, c, 0.035)), 1);
    const suon = em(a, 0.56, 0.66) * (1 - em(a, 0.82, 1)) * (0.32 + 0.3 * Math.sin((v * 5.2 - a * 1.7) * Math.PI * 2)) * em(v, 0.3, 0.5), v2 = em(a, 0.4, 0.62) * (1 - em(v, 0.1, 0.34)) * 0.45;
    return Math.max(cot * hang * (v < ron ? 0.62 : 1), suon, v2) - 0.35 * chuong(a, 0.5, 0.06) * em(v, 0.1, 0.4) - 0.5 * chuong(a, 0, 0.035) - 1.5 * chuong(r, 0, 0.085) + 0.3 * chuong(r, 0.15, 0.05);
  }
  // Bụng phệ: đường giữa mờ, rốn sâu có vành, hai ngấn mỡ cong trên và dưới, hông chảy
  const nep = (c: number, k: number, w: number) => { const d = v - c - k * a * a; return (d > 0 ? 0.55 * Math.exp(-((d / (w * 3)) ** 2)) : 0) - 1.1 * chuong(d, 0, w); };
  return 0.12 + 0.2 * (1 - a * a) + nep(0.78, 0.16, 0.022) * em(a, 0.08, 0.3) + 0.8 * nep(0.2, 0.2, 0.02) - 0.22 * chuong(a, 0, 0.05) - 2.6 * chuong(r, 0, 0.075) + 0.55 * chuong(r, 0.15, 0.055) - 0.25 * chuong(v - 0.55 - 0.1 * a, 0, 0.018) * em(a, 0.5, 0.75);
}
/** Mảnh da bụng ôm theo da cũ, nhìn từ −Z; mép lặn vào trong da nên không thấy đường ghép. */
export function nanBung(g: THREE.BufferGeometry, sang: THREE.BufferGeometry, o: Bung): THREE.BufferGeometry {
  const L = doc(g), hop = cungMau(L.C, o.da), nx = 44, ny = Math.round((nx * (o.y1 - o.y0)) / (2 * o.x)), n = (nx + 1) * (ny + 1), z = new Float32Array(n).fill(1e9), xa = new Float32Array(n).fill(1e9), ai = new Int32Array(n).fill(-1), sau = o.sau ?? 0.016;
  const do_ = (M: Luoi, la: (t: number) => boolean) => { for (let t = 0; t < M.T.length; t += 3) { const [a, b, c] = [M.T[t] * 3, M.T[t + 1] * 3, M.T[t + 2] * 3], P = M.P, d = (P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[b + 1] - P[a + 1]) * (P[c] - P[a]); if (Math.abs(d) < 1e-10) continue; const X = (x: number) => ((x + o.x) / (2 * o.x)) * nx, Y = (y: number) => ((y - o.y0) / (o.y1 - o.y0)) * ny, i0 = Math.max(0, Math.ceil(X(Math.min(P[a], P[b], P[c])))), i1 = Math.min(nx, Math.floor(X(Math.max(P[a], P[b], P[c])))), j0 = Math.max(0, Math.ceil(Y(Math.min(P[a + 1], P[b + 1], P[c + 1])))), j1 = Math.min(ny, Math.floor(Y(Math.max(P[a + 1], P[b + 1], P[c + 1])))); if (i0 > i1 || j0 > j1) continue; const da = la(t);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = -o.x + (2 * o.x * i) / nx, y = o.y0 + ((o.y1 - o.y0) * j) / ny, u = ((x - P[a]) * (P[c + 1] - P[a + 1]) - (y - P[a + 1]) * (P[c] - P[a])) / d, w = ((P[b] - P[a]) * (y - P[a + 1]) - (P[b + 1] - P[a + 1]) * (x - P[a])) / d; if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue; const q = P[a + 2] + u * (P[b + 2] - P[a + 2]) + w * (P[c + 2] - P[a + 2]), k = j * (nx + 1) + i; if (da) { if (q < z[k]) { z[k] = q; ai[k] = u > w ? (u > 1 - u - w ? M.T[t + 1] : M.T[t]) : w > 1 - u - w ? M.T[t + 2] : M.T[t]; } } else if (q < xa[k]) xa[k] = q; } } };
  do_(L, (t) => hop(L.T[t]) && hop(L.T[t + 1]) && hop(L.T[t + 2])); if (sang.index) do_(doc(sang), () => false);
  for (let luot = 0; luot < 14; luot++) { const cu = z.slice(); for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const k = j * (nx + 1) + i; if (ai[k] < 0) continue; let t = 0, m = 0; for (const q of [k - 1, k + 1, k - nx - 1, k + nx + 1]) if (ai[q] >= 0 && Math.abs(cu[q] - cu[k]) < 0.08) { t += cu[q]; m++; } if (m === 4) z[k] = Math.min(cu[k], t / 4); } }
  const p: number[] = [], nn: number[] = [], c: number[] = [], s: number[] = [], w: number[] = [], T: number[] = [], H = new Float32Array(n), so = new Int32Array(n).fill(-1), goc = new THREE.Color(o.da[0]);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i, x = -o.x + (2 * o.x * i) / nx, y = o.y0 + ((o.y1 - o.y0) * j) / ny, ria = Math.min(em(1 - Math.abs(x) / o.x, 0, 0.16), em(y, o.y0, o.y0 + 0.12 * (o.y1 - o.y0)), 1 - em(y, o.y1 - 0.12 * (o.y1 - o.y0), o.y1)); let h = dang(o, x, y) * sau * ria; const tran = z[k] - xa[k] - 0.006; if (tran > -0.05 && h > tran) h = tran; H[k] = h - 0.006 * (1 - ria) ; }
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const k = j * (nx + 1) + i; if (ai[k] < 0) continue; so[k] = p.length / 3; const v = ai[k], x = -o.x + (2 * o.x * i) / nx, y = o.y0 + ((o.y1 - o.y0) * j) / ny; p.push(x, y, z[k] - H[k] - 0.005);
    const e = (a: number, b: number) => (ai[a] >= 0 && ai[b] >= 0 ? z[a] - H[a] - (z[b] - H[b]) : 0), i0 = Math.max(0, i - 1), i1 = Math.min(nx, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(ny, j + 1), gx = e(j * (nx + 1) + i1, j * (nx + 1) + i0) / (((i1 - i0) * 2 * o.x) / nx), gy = e(j1 * (nx + 1) + i, j0 * (nx + 1) + i) / (((j1 - j0) * (o.y1 - o.y0)) / ny), l = Math.hypot(gx, gy, 1); nn.push(gx / l, gy / l, -1 / l);
    const t = 1.04 + Math.max(-0.52, Math.min(0.1, (H[k] / sau - 0.35) * 0.42)); c.push(goc.r * t, goc.g * t * (t < 0.9 ? 0.94 : 1), goc.b * t * (t < 0.9 ? 0.92 : 1), 0); for (let q = 0; q < 4; q++) { s.push(L.S[v * 4 + q]); w.push(L.W[v * 4 + q]); }
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = so[j * (nx + 1) + i], b = so[j * (nx + 1) + i + 1], d = so[(j + 1) * (nx + 1) + i], e = so[(j + 1) * (nx + 1) + i + 1]; if (a < 0 || b < 0 || d < 0 || e < 0) continue; const q = [j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1].map((k) => z[k]); if (Math.max(...q) - Math.min(...q) > 0.09) continue; T.push(a, d, b, b, d, e); }
  return noiThem(g, p, nn, c, s, w, T);
}
