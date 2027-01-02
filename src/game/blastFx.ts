import * as THREE from 'three';
import type { GasFx } from './gasFx';

/**
 * Hình vụ nổ của lựu nổ, lựu chớp, bom xăng bén lửa, lựu mồi và quả bom / lõi (2026-12-31). Chỉ là hình: sát thương, tiếng, rung màn
 * hình ở game.ts. Mỗi vụ nổ là vài nhóm mảnh khai bằng số trong {@link BLASTS}; đường bay tính thẳng theo giờ (không tích luỹ) nên máy
 * nhanh chậm nhìn như nhau. Lựu nổ tan hết trong ~1,7 giây và khói mỏng, để không che tầm nhìn trong giao tranh.
 */
type Range = readonly [number, number];
export type BlastKind = 'he' | 'bomb' | 'flash' | 'ignite' | 'fizzle' | 'decoy';
/** Cụm khói / cầu lửa. */
interface PuffGroup {
  n: number;
  /** Hướng văng: ball = mọi phía (nửa trên), ring = lan sát mặt đất, up = cột dựng lên. */ dir: 'ball' | 'ring' | 'up';
  /** Tốc độ đầu (m/s), cản gió (1/s), trôi lên (m/s). */ v: Range; drag: number; rise?: number;
  /** Bán kính đầu → cuối (m); trải chỗ xuất phát quanh tâm (m); độ cao xuất phát. */ r: Range; spread?: number; y?: number;
  life: Range; delay?: Range; hex: number; alpha: number;
  /** Nhiệt lúc đầu và số giây nguội hẳn. */ heat?: Range;
  /** Bào mòn đầu → cuối (nhỏ: đặc). */ erode?: Range;
}
/** Tia lửa / tàn lửa. */
interface SparkGroup { n: number; v: Range; up: number; drag: number; g: number; w: number; life: Range; hex: number; k: number; delay?: Range; spread?: number }
interface Blast {
  /** Quầng chớp: bán kính, độ sáng, giây, màu. */ glow: readonly (readonly [number, number, number, number])[];
  puffs: readonly PuffGroup[]; sparks: readonly SparkGroup[];
  /** Vệt cháy xém: bán kính (m), giây còn thấy. */ scorch?: Range;
  /** Ánh sáng hắt lên cảnh: cường độ, tầm (m), giây. */ light?: readonly [number, number, number];
  /** Mảnh văng kéo theo vệt khói. */ trails?: { n: number; v: Range; up: number; puffs: number; /** Giây giữa hai cụm khói (đủ dày để vệt liền). */ gap: number; r: Range; life: number };
}

const DUST = 0x9a8a72, SOOT = 0x4b443d, GREY = 0x8f887d;
export const BLASTS: Record<BlastKind, Blast> = {
  // Lựu nổ thật: chớp rất ngắn, cầu lửa nhỏ hoá khói xám nâu, bụi đất bật sát nền, mảnh thép nóng văng xa
  he: {
    glow: [[3.4, 7, 0.07, 0xfff0d0], [5.5, 0.9, 0.2, 0xff9a40]],
    puffs: [
      { n: 11, dir: 'ball', v: [3, 8.5], drag: 7, r: [0.32, 1.25], spread: 0.15, y: 0.25, life: [0.45, 0.8], hex: SOOT, alpha: 0.95, heat: [2.1, 0.32], erode: [0.1, 1.3] },
      { n: 12, dir: 'ball', v: [3.5, 8], drag: 4.2, rise: 0.5, r: [0.45, 1.75], spread: 0.3, y: 0.3, life: [1, 1.65], delay: [0.02, 0.07], hex: GREY, alpha: 0.66, heat: [0.7, 0.16], erode: [0.15, 1.35] },
      { n: 18, dir: 'ring', v: [7, 14], drag: 4.6, rise: 0.12, r: [0.22, 1.0], y: 0.16, life: [0.7, 1.35], hex: DUST, alpha: 0.5, erode: [0.35, 1.5] },
      { n: 7, dir: 'up', v: [5, 9.5], drag: 4, r: [0.2, 0.85], spread: 0.2, y: 0.1, life: [0.7, 1.2], hex: 0x7a6a55, alpha: 0.6, erode: [0.35, 1.5] },
    ],
    sparks: [{ n: 46, v: [12, 34], up: 0.55, drag: 2.6, g: 9, w: 0.011, life: [0.18, 0.6], hex: 0xffa850, k: 7 }],
    scorch: [1.25, 14], light: [130, 16, 0.22],
  },
  // Bom / lõi: chớp trắng cả phố, cầu lửa lớn cuộn lên thành cột khói đen, vòng bụi quét mặt đất, mảnh cháy kéo vệt khói, tàn lửa rơi
  bomb: {
    glow: [[20, 9, 0.12, 0xfff4e0], [26, 1.5, 0.7, 0xff8a34], [9, 2.2, 0.5, 0xffc070]],
    puffs: [
      { n: 34, dir: 'ball', v: [7, 25], drag: 3.1, rise: 1.6, r: [1.2, 3.9], spread: 0.8, y: 0.9, life: [1.5, 2.9], hex: 0x2f2a26, alpha: 0.97, heat: [1.75, 1.3], erode: [0.05, 1.25] },
      { n: 24, dir: 'up', v: [6, 22], drag: 1.7, rise: 0.75, r: [1.4, 4.4], spread: 1.4, y: 0.8, life: [5, 8.5], delay: [0, 0.75], hex: 0x423b35, alpha: 0.92, heat: [1.65, 1.05], erode: [0.05, 1.25] },
      { n: 40, dir: 'ring', v: [20, 44], drag: 2.7, rise: 0.25, r: [0.8, 3.3], y: 0.5, life: [1.8, 3.6], delay: [0.03, 0.14], hex: DUST, alpha: 0.55, heat: [1.15, 0.45], erode: [0.3, 1.4] },
      { n: 14, dir: 'ball', v: [2.5, 9], drag: 1.6, rise: 0.4, r: [2.2, 6], spread: 2, y: 1, life: [4.5, 7.5], delay: [0.45, 1.1], hex: 0x6b6055, alpha: 0.42, erode: [0.45, 1.45] },
    ],
    sparks: [
      { n: 120, v: [16, 58], up: 0.75, drag: 1.5, g: 9.8, w: 0.028, life: [0.5, 1.7], hex: 0xffa040, k: 8 },
      { n: 60, v: [2, 9], up: 1.4, drag: 0.7, g: 1.3, w: 0.013, life: [2, 5], hex: 0xff7a26, k: 4, delay: [0.3, 1.2], spread: 4 },
    ],
    trails: { n: 9, v: [13, 25], up: 0.95, puffs: 20, gap: 0.045, r: [0.75, 1.25], life: 0.95 },
    scorch: [5.2, 25], light: [1500, 60, 1.1],
  },
  flash: {
    glow: [[4.6, 11, 0.09, 0xffffff], [7, 1.6, 0.22, 0xdfe9ff]],
    puffs: [{ n: 9, dir: 'ball', v: [1.5, 5], drag: 6, rise: 0.4, r: [0.16, 0.8], life: [0.6, 1.1], hex: 0xc9ccd0, alpha: 0.5, erode: [0.3, 1.5] }],
    sparks: [{ n: 30, v: [6, 20], up: 0.3, drag: 3.4, g: 8, w: 0.009, life: [0.15, 0.5], hex: 0xfff0d8, k: 8 }],
    light: [170, 20, 0.16],
  },
  ignite: {
    glow: [[3.2, 1.6, 0.22, 0xff9a3c]],
    puffs: [
      { n: 12, dir: 'ring', v: [4, 10], drag: 4.4, rise: 1.4, r: [0.35, 1.1], spread: 0.2, y: 0.35, life: [0.4, 0.75], hex: SOOT, alpha: 0.9, heat: [1.9, 0.5], erode: [0.2, 1.4] },
      { n: 6, dir: 'up', v: [2, 5], drag: 2.4, rise: 1.2, r: [0.4, 1.3], spread: 0.4, y: 0.5, life: [0.7, 1.3], hex: SOOT, alpha: 0.7, heat: [1.7, 0.45], erode: [0.25, 1.4] },
    ],
    sparks: [{ n: 22, v: [3, 11], up: 0.7, drag: 2, g: 9, w: 0.008, life: [0.25, 0.8], hex: 0xffa040, k: 5 }],
    light: [40, 11, 0.35],
  },
  fizzle: {
    glow: [[1.4, 0.9, 0.14, 0xff9a3c]],
    puffs: [{ n: 6, dir: 'ball', v: [1, 3], drag: 4, rise: 0.8, r: [0.15, 0.55], life: [0.4, 0.9], hex: SOOT, alpha: 0.65, heat: [1.3, 0.25], erode: [0.3, 1.5] }],
    sparks: [{ n: 10, v: [2, 7], up: 0.4, drag: 2.5, g: 9, w: 0.007, life: [0.2, 0.5], hex: 0xffa040, k: 4 }],
  },
  decoy: {
    glow: [[1.1, 2.4, 0.06, 0xffd8a0]],
    puffs: [{ n: 5, dir: 'ball', v: [0.8, 2.6], drag: 5, rise: 0.4, r: [0.1, 0.5], y: 0.05, life: [0.5, 0.9], hex: GREY, alpha: 0.5, erode: [0.35, 1.5] }],
    sparks: [{ n: 12, v: [3, 10], up: 0.5, drag: 3, g: 9, w: 0.007, life: [0.12, 0.35], hex: 0xffc070, k: 5 }],
    light: [14, 6, 0.08],
  },
};

/** Từ (x, y, z) theo hướng (dx, dy, dz) đi được bao xa trước khi đụng vật cản (tối đa `max` m). */
export type Reach = (x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number) => number;

interface Puff { t0: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; drag: number; rise: number; r0: number; r1: number; c: THREE.Color; a: number; heat: number; cool: number; e0: number; e1: number; rot: number; spin: number; seed: number; ground: number; lit: number }
interface Spark { t0: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; drag: number; g: number; w: number; c: THREE.Color; k: number; ground: number; stop: number }
interface Glow { t0: number; life: number; x: number; y: number; z: number; r: number; k: number; c: THREE.Color }
interface Scorch { t0: number; life: number; x: number; y: number; z: number; r: number; seed: number; lit: number; hot: number }

const COLORS = new Map<number, THREE.Color>();
const color = (hex: number) => { let c = COLORS.get(hex); if (!c) COLORS.set(hex, c = new THREE.Color(hex)); return c; };
const rnd = (r: Range) => r[0] + Math.random() * (r[1] - r[0]);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SCORCH = color(0x0d0b0a);

export class Blasts {
  private puffs: Puff[] = [];
  private sparks: Spark[] = [];
  private glows: Glow[] = [];
  private scorches: Scorch[] = [];
  private t = 0;
  private lamp = { x: 0, y: 0, z: 0, k: 0, range: 8, life: 0, t0: 0 };
  /** Đo chỗ trống quanh vụ nổ để khói, tia lửa không chui qua tường; game gắn theo bản đồ. */
  reach: Reach = (_x, _y, _z, _a, _b, _c, max) => max;

  constructor(private gas: GasFx) {}

  /** Nổ tại (x, y, z); `floor`: mặt đất ngay dưới (−∞ nếu không có). Giữa không trung thì không có bụi đất và vệt cháy. */
  spawn(kind: BlastKind, x: number, y: number, z: number, floor: number) {
    const B = BLASTS[kind], T = this.t, few = this.gas.lite ? 0.6 : 1, air = !(y - floor < 1.2), gy = Number.isFinite(floor) ? floor : -1e4, y0 = air ? y : Math.max(y, floor + 0.12);
    const lit = (this.gas.sunAt(x, y0 + 1, z) + this.gas.sunAt(x, y0 + 3, z)) / 2, dim = this.gas.calm ? 0.35 : 1;
    for (const [r, k, life, hex] of B.glow) this.glows.push({ t0: T, life, x, y: y0 + r * 0.06, z, r, k: k * dim, c: color(hex) });
    // Khoảng trống ngang quanh tâm nổ (12 hướng): cụm khói xuất phát lệch tâm cũng không nằm sau tường
    const wide = Math.max(0, ...B.puffs.map((G) => G.spread ?? 0), ...B.sparks.map((G) => (G.spread ?? 0) / 2)), hall = Array.from({ length: 12 }, (_, q) => (wide ? Math.max(0, this.reach(x, y0 + 0.25, z, Math.cos(q * 0.5236), 0, Math.sin(q * 0.5236), wide + 0.1) - 0.1) : 0));
    for (const G of B.puffs) {
      if (air && G.dir === 'ring' && kind !== 'ignite') continue;
      const n = Math.ceil(G.n * few), a0 = Math.random() * 6.28;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * 6.283 + (Math.random() - 0.5) * (5 / n), s = G.spread ?? 0;
        const el = G.dir === 'ring' ? 0.03 + Math.random() * 0.12 : G.dir === 'up' ? 1.15 + Math.random() * 0.42 : (air ? -1.2 : 0.05) + Math.random() * 1.4;
        const v = rnd(G.v), r1 = G.r[1] * (0.72 + Math.random() * 0.5), dx = Math.cos(a) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(a) * Math.cos(el);
        const q = Math.floor(Math.random() * 12), off = Math.min(s * Math.sqrt(Math.random()), hall[q]), px = x + Math.cos(q * 0.5236) * off, pz = z + Math.sin(q * 0.5236) * off;
        const run = v / G.drag, free = Math.max(0.05, this.reach(px, y0 + 0.25, pz, dx, dy, dz, run + r1) - r1 * 0.7), k = Math.min(1, free / run);
        this.puffs.push({
          t0: T + (G.delay ? rnd(G.delay) : 0), life: rnd(G.life), x: px, y: y0 + (G.y ?? 0) * (0.4 + Math.random() * 1.2), z: pz,
          vx: dx * v * k, vy: dy * v * k, vz: dz * v * k, drag: G.drag, rise: G.rise ?? 0, r0: G.r[0] * (0.7 + Math.random() * 0.6), r1, c: color(G.hex), a: G.alpha,
          heat: G.heat ? G.heat[0] * (0.75 + Math.random() * 0.4) : 0, cool: G.heat ? G.heat[1] * (0.7 + Math.random() * 0.6) : 1, e0: G.erode?.[0] ?? 0.3, e1: G.erode?.[1] ?? 1.4,
          rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 1.6 / Math.sqrt(r1), seed: Math.random() * 9, ground: gy, lit,
        });
      }
    }
    for (const G of B.sparks) for (let i = 0, n = Math.ceil(G.n * few); i < n; i++) {
      const a = Math.random() * 6.283, el = Math.random() * 1.2 * G.up + (air ? -0.5 : 0.04), v = rnd(G.v), s = G.spread ?? 0, dx = Math.cos(a) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(a) * Math.cos(el);
      const q = Math.floor(Math.random() * 12), off = Math.min((s / 2) * Math.sqrt(Math.random()), hall[q]), px = x + Math.cos(q * 0.5236) * off, pz = z + Math.sin(q * 0.5236) * off;
      this.sparks.push({
        t0: T + (G.delay ? rnd(G.delay) : 0), life: rnd(G.life), x: px, y: y0 + 0.1 + Math.random() * s, z: pz, vx: dx * v, vy: dy * v, vz: dz * v,
        drag: G.drag, g: G.g, w: G.w, c: color(G.hex), k: G.k * (0.5 + Math.random() * 0.8), ground: gy, stop: this.reach(px, y0 + 0.2, pz, dx, dy, dz, v / G.drag),
      });
    }
    if (B.trails) for (let i = 0, n = Math.ceil(B.trails.n * few); i < n; i++) {
      const R = B.trails, a = (i / n) * 6.283 + Math.random() * 0.5, el = 0.45 + Math.random() * 0.75 * R.up, v = rnd(R.v), dx = Math.cos(a) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(a) * Math.cos(el), stop = this.reach(x, y0 + 0.5, z, dx, dy, dz, 40);
      this.sparks.push({ t0: T, life: 1.6, x, y: y0 + 0.4, z, vx: dx * v, vy: dy * v, vz: dz * v, drag: 0.25, g: 9.8, w: 0.07, c: color(0xffa040), k: 6, ground: gy, stop });
      for (let j = 1; j <= R.puffs; j++) {
        const t = j * R.gap, py = y0 + 0.4 + dy * v * t - 4.9 * t * t;
        if (py < gy || v * t > stop - 0.8) break;   // cụm khói còn trôi thêm 0,75 m
        this.puffs.push({ t0: T + t, life: R.life * (0.7 + Math.random() * 0.6), x: x + dx * v * t, y: py, z: z + dz * v * t, vx: dx * 1.5, vy: 0.4, vz: dz * 1.5, drag: 2, rise: 0.25, r0: R.r[0], r1: R.r[1] * (0.7 + Math.random() * 0.6), c: color(0x4a423c), a: 0.62 * (1 - j / (R.puffs + 6)), heat: 1.5 * (1 - j / R.puffs), cool: 0.22, e0: 0.25, e1: 1.4, rot: Math.random() * 6, spin: 0.5, seed: Math.random() * 9, ground: gy, lit });
      }
    }
    if (B.scorch && !air) {
      this.scorches.push({ t0: T, life: B.scorch[1], x, y: floor, z, r: B.scorch[0], seed: Math.random() * 9, lit, hot: kind === 'bomb' ? 1.4 : 0 });
      if (this.scorches.length > 10) this.scorches.shift();
    }
    if (B.light) this.lamp = { x, y: y0 + 0.8, z, k: B.light[0] * dim, range: B.light[1], life: B.light[2], t0: T };
  }

  /** Vệt cháy xém để lại sau khi bom xăng tắt. */
  scorch(x: number, y: number, z: number, r: number, life: number) {
    this.scorches.push({ t0: this.t, life, x, y, z, r, seed: Math.random() * 9, lit: this.gas.sunAt(x, y + 0.5, z), hot: 0 });
    if (this.scorches.length > 10) this.scorches.shift();
  }

  /** Tiến giờ và ghi mọi mảnh đang sống vào khung vẽ. */
  update(dt: number) {
    const T = this.t += dt, gas = this.gas;
    if (!this.busy) return;
    this.puffs = this.puffs.filter((p) => T - p.t0 < p.life);
    this.sparks = this.sparks.filter((p) => T - p.t0 < p.life);
    this.glows = this.glows.filter((p) => T - p.t0 < p.life);
    this.scorches = this.scorches.filter((p) => T - p.t0 < p.life);
    for (const s of this.scorches) {
      const t = T - s.t0;
      gas.ground(s.x, s.y, s.z, s.r, SCORCH, 0.66 * Math.min(1, t * 2.5) * (1 - smooth(s.life * 0.6, s.life, t)), Math.min(1, 0.4 + t * 5), s.hot * Math.max(0, 1 - t / 3.5), s.lit, s.seed);
    }
    for (const p of this.puffs) {
      const t = T - p.t0;
      if (t < 0) continue;
      const k = t / p.life, s = (1 - Math.exp(-p.drag * t)) / p.drag, r = p.r0 + (p.r1 - p.r0) * (1 - Math.exp(-4.5 * k)) * 1.011;
      let y = p.y + p.vy * s + p.rise * t;
      if (y < p.ground + r * 0.35) y = p.ground + r * 0.35;
      gas.puff(p.x + p.vx * s, y, p.z + p.vz * s, r, p.c, p.a * Math.min(1, t / 0.025 + 0.35) * (1 - smooth(0.45, 1, k)), p.heat * Math.max(0, 1 - t / p.cool) ** 1.25, p.e0 + (p.e1 - p.e0) * k ** 1.4, p.lit, p.rot + p.spin * t, p.seed, p.ground);
    }
    for (const p of this.sparks) {
      const t = T - p.t0;
      if (t < 0) continue;
      const e = Math.exp(-p.drag * t), s = (1 - e) / p.drag, k = t / p.life, vx = p.vx * e, vy = p.vy * e - p.g * t, vz = p.vz * e, sp = Math.hypot(vx, vy, vz), y = p.y + p.vy * s - 0.5 * p.g * t * t;
      if (y < p.ground || Math.hypot(p.vx, p.vy, p.vz) * s > p.stop) { p.life = 0; continue; }
      gas.streak(p.x + p.vx * s, y, p.z + p.vz * s, vx, vy, vz, p.w * (1 - 0.6 * k), Math.max(p.w * 1.5, Math.min(1.1, sp * 0.014)), p.c, p.k * (1 - k) ** 1.6);
    }
    for (const g of this.glows) { const k = (T - g.t0) / g.life; gas.glow(g.x, g.y, g.z, g.r * (0.75 + 0.35 * k), g.c, g.k * (1 - k) ** 2, Math.min(0.6, g.r * 0.12)); }
  }
  get busy() { return this.puffs.length + this.sparks.length + this.glows.length + this.scorches.length > 0; }
  /** Ánh sáng của vụ nổ mới nhất đang hắt lên cảnh (null = đã tắt). */
  get light() { const l = this.lamp, k = (this.t - l.t0) / (l.life || 1); return l.life && k < 1 ? { x: l.x, y: l.y, z: l.z, range: l.range, k: l.k * (1 - k) ** 2 } : null; }
  clear() { this.puffs = []; this.sparks = []; this.glows = []; this.scorches = []; this.lamp.life = 0; }
}
