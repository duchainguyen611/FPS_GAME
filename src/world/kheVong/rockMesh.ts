import * as THREE from 'three';
import { drain, type Work } from './slice';
import { castAt, CONTOUR, mix, n1, n2, n3, rnd, sm } from './terrain';

/** Chất của một mặt: đá thường, vỉa than, hoặc đất đá vụn. */
export const TONE = { rock: 0, coal: 1, dirt: 2 } as const;
/** Hình đã xuất: đá, lưới thô, mặt hắt sáng của từng nhóm. */
export interface Rocks { rock: (THREE.BufferGeometry | null)[]; coarse: (THREE.BufferGeometry | null)[]; glow: (THREE.BufferGeometry | null)[] }
/** Ánh sáng hắt lên một dải tam giác (đèn mỏ, than hồng): trả về màu cộng thêm tại điểm và pháp tuyến. */
type Light = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => readonly [number, number, number];

const lin = (hex: number) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b] as const; };
const MUD = lin(0x86888b), SILT = lin(0xabaeb0), SAND = lin(0xcbc5b6), RUSTY = lin(0xc08a58), EARTH = lin(0x9c7c58), GRASS = lin(0x7f8f4c), DRY = lin(0xa79a62), MOSS = lin(0x72824a), DUST = lin(0xbdb4a2), DIRT = lin(0x7a6a57);
const ICO: number[] = []; const ICO_F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
{ const t = 1.618, k = 1 / Math.hypot(1, t); for (const [x, y, z] of [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]) ICO.push(x * k, y * k, z * k); }

/**
 * Lưới đá dùng chung đỉnh: các mảnh nối nhau bằng chỉ số nên không thể hở. Lúc xuất mới tách đỉnh: pháp tuyến mượt ở chỗ
 * đá tròn và gãy ở cạnh đá, màu theo tầng đá / hướng mặt / chỗ lõm, UV theo mét trên mặt chiếu hợp hướng (không kéo sọc).
 */
export class RockMesh {
  private p: number[] = []; private a: number[] = []; private t: number[] = []; private f: number[] = [];
  private lights: { from: number; to: number; light: Light }[] = [];
  private s: number[] = [];
  /** `glowOf`: nhóm lưới sáng của từng nhóm đá. */
  constructor(readonly names: string[], private glowOf: number[]) {}
  get count() { return this.t.length / 3; }
  /** Thêm đỉnh. `soil`: 0 đá trơ … 1 cỏ phủ; `wet`: ướt; `dark`: hệ số tối (lòng hang). */
  vert(x: number, y: number, z: number, soil = 0, wet = 0, dark = 1) { this.p.push(x, y, z); this.a.push(soil, wet, dark); return this.p.length / 3 - 1; }
  at(i: number) { return [this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]] as const; }
  /** `frame`: số thứ tự đoạn viền làm trục ngang của ảnh đá, −1: tự chiếu theo hướng mặt. */
  tri(a: number, b: number, c: number, bucket: number, tone = 0, frame = -1) { if (a === b || b === c || a === c) return; this.t.push(a, b, c); this.f.push(bucket, tone, frame); }
  /** Bốn góc ngược chiều kim đồng hồ nhìn từ phía trước; gập theo đường chéo ngắn hơn. */
  quad(a: number, b: number, c: number, d: number, bucket: number, tone = 0, frame = -1) {
    const p = this.p, L = (i: number, j: number) => { const x = p[i * 3] - p[j * 3], y = p[i * 3 + 1] - p[j * 3 + 1], z = p[i * 3 + 2] - p[j * 3 + 2]; return x * x + y * y + z * z; };
    if (L(a, c) <= L(b, d)) { this.tri(a, b, c, bucket, tone, frame); this.tri(a, c, d, bucket, tone, frame); } else { this.tri(a, b, d, bucket, tone, frame); this.tri(b, c, d, bucket, tone, frame); }
  }
  /** Một mảnh của lưới thô (đổ bóng, nhìn từ xa), dựng trên các đỉnh đã có. */
  sheet(a: number, b: number, c: number, d: number, bucket: number, frame = -1) { if (a !== b && b !== c && a !== c) this.s.push(a, b, c, bucket, frame); if (a !== c && c !== d && a !== d) this.s.push(a, c, d, bucket, frame); }
  /** Đá tảng góc cạnh. */
  boulder(x: number, y: number, z: number, r: number, seed: number, bucket: number, o: { soil?: number; dark?: number; tone?: number; flat?: number } = {}) {
    const base = this.p.length / 3, q = rnd(seed, 1) * 6.3, c = Math.cos(q), s = Math.sin(q), sx = 0.8 + rnd(seed, 2) * 0.6, sy = (0.55 + rnd(seed, 3) * 0.4) * (o.flat ?? 1);
    for (let i = 0; i < 12; i++) { const k = r * (0.72 + rnd(seed, i, 4) * 0.5), px = ICO[i * 3] * k * sx, py = ICO[i * 3 + 1] * k * sy, pz = ICO[i * 3 + 2] * k; this.vert(x + px * c - pz * s, y + py, z + px * s + pz * c, o.soil ?? 0.1, 0, o.dark ?? 1); }
    for (let i = 0; i < 60; i += 3) this.tri(base + ICO_F[i], base + ICO_F[i + 1], base + ICO_F[i + 2], bucket, o.tone ?? 0);
  }
  /** Mọi tam giác thêm trong `build` được hắt sáng bởi `light`. */
  lit(light: Light, build: () => void) { const from = this.count; build(); if (this.count > from) this.lights.push({ from, to: this.count, light }); }

  /** Xuất mỗi nhóm một hình; `coarse` là lưới thô của nhóm; `glow` là các mặt được hắt sáng (vẽ cộng chồng lên). */
  finish(crease = 0.8): Rocks { return drain(this.finishing(crease)); }
  /** Như {@link finish} nhưng chia lát. */
  *finishing(crease = 0.8): Work<Rocks> {
    const p = Float32Array.from(this.p), a = this.a, t = Uint32Array.from(this.t), f = this.f, V = p.length / 3, T = t.length / 3;
    const fn = new Float32Array(T * 3), vn = new Float32Array(V * 3), first = new Uint32Array(V + 1), mid = new Float32Array(V * 3), deg = new Float32Array(V);
    yield 'đá: mở';
    for (let i = 0; i < T; i++) {
      if (i % 20000 === 19999) yield 'đá: pháp tuyến';
      const A = t[i * 3] * 3, B = t[i * 3 + 1] * 3, C = t[i * 3 + 2] * 3, ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; fn[i * 3] = nx; fn[i * 3 + 1] = ny; fn[i * 3 + 2] = nz;
      const mx = (p[A] + p[B] + p[C]) / 3, my = (p[A + 1] + p[B + 1] + p[C + 1]) / 3, mz = (p[A + 2] + p[B + 2] + p[C + 2]) / 3;
      for (const q of [A, B, C]) { vn[q] += nx; vn[q + 1] += ny; vn[q + 2] += nz; mid[q] += mx; mid[q + 1] += my; mid[q + 2] += mz; deg[q / 3]++; first[q / 3 + 1]++; }
    }
    yield 'đá: pháp tuyến'; for (let i = 0; i < V; i++) first[i + 1] += first[i];
    const adj = new Uint32Array(T * 3), fill = first.slice(); for (let i = 0; i < T * 3; i++) adj[fill[t[i]]++] = (i / 3) | 0;
    for (let i = 0; i < T; i++) { const l = Math.hypot(fn[i * 3], fn[i * 3 + 1], fn[i * 3 + 2]) || 1; fn[i * 3] /= l; fn[i * 3 + 1] /= l; fn[i * 3 + 2] /= l; }
    yield 'đá: kề'; // Màu từng đỉnh
    const col = new Float32Array(V * 3), out: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < V; i++) {
      if (i % 2000 === 1999) yield 'đá: màu';
      const q = i * 3, l = Math.hypot(vn[q], vn[q + 1], vn[q + 2]) || 1, nx = vn[q] / l, ny = vn[q + 1] / l, nz = vn[q + 2] / l, d = deg[i] || 1;
      const cav = (mid[q] / d - p[q]) * nx + (mid[q + 1] / d - p[q + 1]) * ny + (mid[q + 2] / d - p[q + 2]) * nz;
      shade(p[q], p[q + 1], p[q + 2], ny, cav, a[q], a[q + 1], a[q + 2], out); col[q] = out[0]; col[q + 1] = out[1]; col[q + 2] = out[2];
    }
    // Tách đỉnh theo nhóm
    const n = this.names.length, size = new Uint32Array(n); for (let i = 0; i < T; i++) size[f[i * 3]]++;
    const P = Array.from(size, (s) => new Float32Array(s * 9)), N = Array.from(size, (s) => new Float32Array(s * 9)), U = Array.from(size, (s) => new Float32Array(s * 6)), C = Array.from(size, (s) => new Float32Array(s * 9)), pos = new Uint32Array(n), where = new Uint32Array(T); yield 'đá: nhóm';
    for (let i = 0; i < T; i++) {
      if (i % 4000 === 3999) yield 'đá: tách đỉnh';
      const b = f[i * 3], tone = f[i * 3 + 1], frame = f[i * 3 + 2], o = pos[b]++, nx = fn[i * 3], ny = fn[i * 3 + 1], nz = fn[i * 3 + 2]; where[i] = o;
      const g = frame >= 0 ? CONTOUR[frame] : null, flat = Math.abs(ny) > 0.72, xz = Math.abs(nx) > Math.abs(nz), shift = b * 2.37, edge = g ? Math.abs(nx * g.dx + nz * g.dz) > Math.abs(nx * g.nx + nz * g.nz) * 1.1 : false;
      for (let c = 0; c < 3; c++) {
        const v = t[i * 3 + c], q = v * 3, w = o * 9 + c * 3, x = p[q], y = p[q + 1], z = p[q + 2];
        P[b][w] = x; P[b][w + 1] = y; P[b][w + 2] = z;
        let sx = 0, sy = 0, sz = 0;
        for (let k = first[v]; k < first[v + 1]; k++) { const m = adj[k] * 3, d = fn[m] * nx + fn[m + 1] * ny + fn[m + 2] * nz; if (d > crease) { sx += fn[m]; sy += fn[m + 1]; sz += fn[m + 2]; } }
        const l = Math.hypot(sx, sy, sz) || 1; N[b][w] = sx / l; N[b][w + 1] = sy / l; N[b][w + 2] = sz / l;
        const u = o * 6 + c * 2; U[b][u] = (flat ? x : g ? (edge ? x * g.nx + z * g.nz : x * g.dx + z * g.dz) : xz ? z : x) + shift; U[b][u + 1] = flat ? z : y;
        if (tone) { const k = (0.75 + rnd(v, 3) * 0.5) * a[q + 2], m = tone === TONE.coal ? castAt(z).seam : DIRT; C[b][w] = m[0] * k; C[b][w + 1] = m[1] * k; C[b][w + 2] = m[2] * k; } else { C[b][w] = col[q]; C[b][w + 1] = col[q + 1]; C[b][w + 2] = col[q + 2]; }
      }
    }
    const geo = (P: Float32Array, N: Float32Array, U: Float32Array, C: Float32Array) => {
      if (!P.length) return null; const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
    };
    yield 'đá: tách đỉnh'; const coarse = yield* this.sheets(p, vn, col), L = Array.from({ length: Math.max(...this.glowOf) + 1 }, () => ({ p: [] as number[], n: [] as number[], u: [] as number[], c: [] as number[] }));
    yield 'đá: lưới thô';
    for (const { from, to, light } of this.lights) for (let i = from; i < to; i++) {
      if (i % 1500 === 1499) yield 'đá: hắt sáng';
      const b = f[i * 3], w = where[i] * 9, u = where[i] * 6, q = L[this.glowOf[b]], cs: number[] = []; let top = 0;
      for (let c = 0; c < 9; c += 3) { const e = light(P[b][w + c], P[b][w + c + 1], P[b][w + c + 2], N[b][w + c], N[b][w + c + 1], N[b][w + c + 2]); cs.push(...e); top = Math.max(top, e[0], e[1], e[2]); }
      if (top < 0.014) continue;
      for (let c = 0; c < 9; c++) { q.p.push(P[b][w + c]); q.n.push(N[b][w + c]); } for (let c = 0; c < 6; c++) q.u.push(U[b][u + c]); q.c.push(...cs);
    }
    return { rock: this.names.map((_, b) => geo(P[b], N[b], U[b], C[b])), coarse, glow: L.map((q) => geo(new Float32Array(q.p), new Float32Array(q.n), new Float32Array(q.u), new Float32Array(q.c))) };
  }
  /** Lưới thô: pháp tuyến pha giữa mặt phẳng lớn và mặt đá mịn nên nhìn xa vẫn ra đá gồ ghề. */
  private *sheets(p: Float32Array, vn: Float32Array, col: Float32Array): Work<(THREE.BufferGeometry | null)[]> {
    const T = this.s.length / 5, size = this.names.map(() => 0); for (let i = 0; i < T; i++) size[this.s[i * 5 + 3]]++;
    const buf = size.map((n) => ({ p: new Float32Array(n * 9), n: new Float32Array(n * 9), u: new Float32Array(n * 6), c: new Float32Array(n * 9), at: 0 }));
    for (let i = 0; i < T; i++) {
      if (i % 5000 === 4999) yield 'đá: lưới thô';
      const o = i * 5, v = [this.s[o], this.s[o + 1], this.s[o + 2]], g = this.s[o + 4] >= 0 ? CONTOUR[this.s[o + 4]] : null, q = buf[this.s[o + 3]], [A, B, C] = v.map((k) => k * 3);
      const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const flat = Math.abs(ny) > 0.72, xz = Math.abs(nx) > Math.abs(nz);
      for (const w of [A, B, C]) {
        const e = q.at * 3, h = Math.hypot(vn[w], vn[w + 1], vn[w + 2]) || 1, a = nx + (0.8 * vn[w]) / h, b = ny + (0.8 * vn[w + 1]) / h, c = nz + (0.8 * vn[w + 2]) / h, r = Math.hypot(a, b, c) || 1;
        q.p[e] = p[w]; q.p[e + 1] = p[w + 1]; q.p[e + 2] = p[w + 2]; q.n[e] = a / r; q.n[e + 1] = b / r; q.n[e + 2] = c / r; q.c[e] = col[w]; q.c[e + 1] = col[w + 1]; q.c[e + 2] = col[w + 2];
        q.u[q.at * 2] = flat ? p[w] : g ? p[w] * g.dx + p[w + 2] * g.dz : xz ? p[w + 2] : p[w]; q.u[q.at * 2 + 1] = flat ? p[w + 2] : p[w + 1]; q.at++;
      }
    }
    return buf.map((q) => { if (!q.at) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(q.u, 2)); g.setAttribute('color', new THREE.BufferAttribute(q.c, 3)); return g; });
  }
}

/** Độ sáng nền (tuyến tính) khi không có tầng đá: màu thật nằm ở ảnh đá của sân. */
const PLAIN = 0.46;
/** Màu đá tại một điểm: tầng đá uốn lượn, vết ố rỉ, rêu trên mặt ngửa, tối ở chỗ lõm và mặt úp. */
function shade(x: number, y: number, z: number, ny: number, cav: number, soil: number, wet: number, dark: number, out: [number, number, number]) {
  const t = castAt(z);
  const bend = (n2(x / 19, z / 19, 21) - 0.5) * 4.4, l = n1((y + bend) / 1.35, 22), big = n3(x / 6.5, y / 5, z / 6.5, 23), rust = sm(0.58, 0.82, n3(x / 3.6, y / 6.5, z / 3.6, 24)) * 0.6 * t.rust;
  const a = sm(0.18, 0.42, l), b = sm(0.52, 0.74, l), grass = sm(0.5, 0.95, soil + (n2(x / 2.3, z / 2.3, 25) - 0.5) * 0.7), earth = sm(0.05, 0.6, soil) * 0.75;
  const up = sm(0.45, 0.85, ny), moss = up * sm(0.42, 0.7, n2(x / 3.3, z / 3.3 + y * 0.3, 26)) * sm(1.2, 3.5, y) * Math.min(1, 0.8 * t.moss), dust = up * 0.45;
  const dry = n2(x / 7, z / 7, 27), k = (0.92 + big * 0.42) * (1 - Math.min(0.5, Math.max(-0.2, cav * 1.25))) * (1 - 0.3 * sm(0.1, 0.7, -ny)) * (0.8 + 0.2 * sm(-0.2, 1.6, y)) * (1 - wet * 0.42) * dark;
  for (let i = 0; i < 3; i++) {
    let c = mix(PLAIN, mix(mix(MUD[i], SILT[i], a), SAND[i], b), t.band); c = mix(c, RUSTY[i], rust); c = mix(c, EARTH[i], earth); c = mix(c, DUST[i], dust * (1 - grass)); c = mix(c, MOSS[i], moss * (1 - grass)); c = mix(c, mix(GRASS[i], DRY[i], dry), grass * (0.55 + 0.45 * up));
    out[i] = c * k * (1 + wet * (i - 1) * 0.05);
  }
  const lay = t.k * sm(0.25, 0.75, ny + (n2(x / 1.7, z / 1.7, 28) - 0.5) * 0.5) * sm(0.4, 1.6, y), lum = 0.62 + big * 0.5;
  for (let i = 0; i < 3; i++) out[i] = mix(out[i] * t.rock[i], t.top[i] * lum * dark, lay);
}
