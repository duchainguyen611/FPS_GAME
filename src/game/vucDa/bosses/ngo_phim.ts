import * as THREE from 'three';
import { clamp, mix, span } from '../films/film';
import { Rock } from '../films/rock';
import { ROCKS } from '../films/rockData';
import { HOOF } from './ngo_hinh';

/**
 * Đường phi của Ngọ trong phim ra mắt và vòng phi lúc nói (sân 10: rộng 64, sâu 48, chỗ đứng cuối x 32, sâu 40). Thân (ngo.ts), phim (films/ngo.ts) và bài kiểm đọc chung.
 * Mọi thứ tính một lần lúc nạp: bảng vị trí theo giờ, rồi từng dấu móng. Móng đã chạm đất thì đứng yên trong thế giới, rời đất thì đi cung tới dấu kế, nên không trượt và không phụ thuộc số hình mỗi giây.
 * Hệ "chỗ đứng": gốc là chỗ đứng cuối, −z là phía đội, x ngược chiều x của sân; quay thêm `b.yaw` là ra thế giới.
 */
/** Giờ phim: `crest` nhô lên đỉnh đồi, `leap` rời vách, `land` chạm đường đua, `jump` bật qua vòng lửa treo, `touch` chạm đất, `stop` hết trượt, `calm` đứng yên. */
export const T = { crest: -2.9, leap: -0.35, land: 0.35, jump: 2.95, touch: 3.5, stop: 4.25, calm: 4.95 } as const;
/** Phần của cảnh nói: dựng vó, nện, bật đi, hai vó trước nện về chỗ cũ. */
export const S = { rear: 0.015, high: 0.135, drop: 0.185, smash: 0.225, go: 0.262, back: 0.805, rest: 0.86 } as const;
/** Cảnh nói dài mấy giây; vòng phi quanh chỗ đứng rộng mấy mét. */
export const TALK = 3.57, RING = 4.7;
/** Vòng lửa trên đường: chỗ trong sân, hướng ngựa chui qua (1: dọc x, 0: dọc chiều sâu), tâm cao, giờ ngựa tới. */
export const HOOPS = [{ x: 41, y: 8.9, along: 1, h: 2.7 }, { x: 25, y: 8.9, along: 1, h: 2.7 }, { x: 13.4, y: 24, along: 0, h: 2.7 }, { x: 21.4, y: 39.8, along: 1, h: 5.2 }] as const;
export const HOOP_R = 3.5;

type P3 = readonly [number, number, number];
/** Một lần móng chạm đất: từ giờ nào tới giờ nào, ở đâu (khớp cổ chân, hệ chỗ đứng); `slide`: trượt theo thân từ chỗ này tới chỗ kia (hệ thân). */
interface Print { a: number; b: number; p: THREE.Vector3; slide?: readonly [P3, P3] }
/** Móng lúc rời đất: các mốc giờ và chỗ trong hệ thân. */
interface Swing { t: number[]; p: THREE.Vector3[] }
interface Plan {
  t0: number; t1: number; pos(t: number, o: THREE.Vector3): void; /** Độ cao đá thật dưới móng ở giờ `t`; null: đất phẳng ngang thân. */ ground?(t: number, x: number, z: number): number | null;
  /** Hướng thân theo giờ từ hướng chạy `run` (rad, dương: quay trái). */ turn?(t: number, run: number): number; /** Độ ngẩng thân khi đang bay, null: theo dốc. */ tilt?(t: number): number | null;
  /** Nhịp phi: [giờ, số nhịp]; một nhịp là một sải, đủ bốn móng. */ beat: readonly (readonly [number, number])[]; /** Các lần chạm đất đặt tay cho từng móng, chen vào giữa các sải. */ own: readonly (readonly Print[])[];
  /** Nhịp nào được đặt móng. */ from: number; to: number; /** Mốc giữa chừng cho các cú bay dài: móng, sau giờ nào, rồi [giờ, x, y, z]. */ air?: readonly { f: number; after: number; keys: readonly (readonly [number, number, number, number])[] }[];
}
const HZ = 240, HOME: readonly (readonly [number, number])[] = [[-0.78, -1.2], [0.78, -1.2], [-0.82, 1.62], [0.82, 1.62]];
/** Lúc phi: móng nào chạm đất ở phần nào của sải (sau trái, sau phải, trước trái, trước phải rồi co bốn chân bay), dấu móng lệch ngang bao nhiêu. */
const PHASE = [0.43, 0.55, 0.07, 0.17] as const, DUTY = 0.21, TRACK = [-0.5, 0.5, -0.56, 0.56] as const, UNDER = [-1.45, -1.45, 1.05, 1.05] as const;
/** Đường gấp khúc trong lúc co chân: phần của cú bước, z và cao thêm so với đất. */
const FORE: readonly P3[] = [[0.3, -0.45, 1.05], [0.66, -2.45, 1.0]], HIND: readonly P3[] = [[0.28, 2.75, 0.75], [0.66, 0.75, 0.62]];
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class Ride {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; lean = 0; speed = 0; /** Đang ở phần nào của sải, 0…1. */ beat = 0;
  readonly prints: Print[][]; private readonly swings: Swing[][];
  private readonly c: Record<'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'lean' | 'speed', Float64Array>; private readonly n: number;
  constructor(private readonly plan: Plan) {
    const { t0, t1 } = plan, n = this.n = Math.ceil((t1 - t0) * HZ) + 1, row = () => new Float64Array(n), c = this.c = { x: row(), y: row(), z: row(), yaw: row(), pitch: row(), lean: row(), speed: row() }, W = 12;
    for (let i = 0; i < n; i++) { plan.pos(t0 + i / HZ, _a); c.x[i] = _a.x; c.y[i] = _a.y; c.z[i] = _a.z; }
    const soft = (v: Float64Array, w: number) => { const o = v.slice(); for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = -w; j <= w; j++) { const e = 1 - Math.abs(j) / (w + 1); s += o[Math.min(n - 1, Math.max(0, i + j))] * e; k += e; } v[i] = s / k; } };
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - W), b = Math.min(n - 1, i + W), dx = c.x[b] - c.x[a], dz = c.z[b] - c.z[a], d = Math.hypot(dx, dz), t = t0 + i / HZ; c.speed[i] = (d * HZ) / (b - a);
      let y = d > 0.02 ? Math.atan2(-dx, -dz) : i ? c.yaw[i - 1] : 0; if (i) y += Math.round((c.yaw[i - 1] - y) / (2 * Math.PI)) * 2 * Math.PI; c.yaw[i] = y;
      c.pitch[i] = plan.tilt?.(t) ?? Math.atan2(c.y[b] - c.y[a], Math.max(d, 0.6));
    }
    soft(c.yaw, 14); for (let i = 0; i < n; i++) c.yaw[i] = plan.turn?.(t0 + i / HZ, c.yaw[i]) ?? c.yaw[i]; soft(c.yaw, 8); soft(c.pitch, 14);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - W), b = Math.min(n - 1, i + W); c.lean[i] = clamp(Math.atan((((c.yaw[b] - c.yaw[a]) * HZ) / (b - a) * c.speed[i]) / 62), -0.52, 0.52); } soft(c.lean, 26);
    // Dấu móng của các sải phi, chen giữa các lần chạm đất đặt tay
    this.prints = [0, 1, 2, 3].map((f) => {
      const list: Print[] = [...plan.own[f]];
      for (let k = Math.floor(plan.from) - 1; k <= plan.to; k++) {
        const u = k + PHASE[f]; if (u - DUTY / 2 < plan.from - 1e-6 || u + DUTY / 2 > plan.to + 1e-6) continue;
        const t = this.when(u); this.at(t); const half = Math.min(1, (1.2 * 2) / Math.max(1, this.speed) / (this.when(u + DUTY / 2) - this.when(u - DUTY / 2))) * DUTY / 2;
        _q.setFromEuler(_e.set(this.pitch, this.yaw, 0)); const p = new THREE.Vector3(TRACK[f] - 0.5 * this.lean, 0, UNDER[f]).applyQuaternion(_q); p.x += this.x; p.z += this.z; p.y = (plan.ground?.(t, p.x, p.z) ?? p.y + this.y) + HOOF; list.push({ a: this.when(u - half), b: this.when(u + half), p });
      }
      return list.sort((a, b) => a.a - b.a);
    });
    this.swings = this.prints.map((list, f) => list.slice(1).map((q, i) => {
      const from = list[i], A = this.held(from, from.b, new THREE.Vector3()), B = this.held(q, q.a, new THREE.Vector3()), s: Swing = { t: [from.b], p: [A] }, own = plan.air?.find((o) => o.f === f && o.after >= from.b - 1e-6 && o.after <= q.a);
      if (own) for (const [t, x, y, z] of own.keys) { s.t.push(t); s.p.push(new THREE.Vector3(x, y + HOOF, z)); }
      else if (q.a - from.b > 0.02) { const far = clamp(Math.hypot(q.p.x - from.p.x, q.p.z - from.p.z) / 9); for (const [u, z, h] of f < 2 ? FORE : HIND) { s.t.push(mix(from.b, q.a, u)); s.p.push(new THREE.Vector3(mix(mix(A.x, B.x, u), HOME[f][0] * 0.72, 0.5), mix(A.y, B.y, u) + h * mix(0.3, 1, far), mix(mix(A.z, B.z, u), z, far))); } }
      s.t.push(q.a); s.p.push(B); return s;
    }));
  }
  /** Giờ mà nhịp phi tới `u`. */
  private when(u: number) { const b = this.plan.beat; let i = 1; while (i < b.length - 1 && b[i][1] < u) i++; const [t, v] = b[i - 1], [e, w] = b[i]; return t + ((u - v) / (w - v)) * (e - t); }
  /** Đặt các số đo thân ở giờ `t`. */
  at(t: number): this {
    const i = clamp((t - this.plan.t0) * HZ, 0, this.n - 1.001), j = Math.floor(i), k = i - j, c = this.c, g = (v: Float64Array) => v[j] + (v[j + 1] - v[j]) * k;
    this.x = g(c.x); this.y = g(c.y); this.z = g(c.z); this.yaw = g(c.yaw); this.pitch = g(c.pitch); this.lean = g(c.lean); this.speed = g(c.speed);
    const b = this.plan.beat; let m = 1; while (m < b.length - 1 && b[m][0] < t) m++; const u = mix(b[m - 1][1], b[m][1], clamp((t - b[m - 1][0]) / (b[m][0] - b[m - 1][0]))); this.beat = u - Math.floor(u); return this;
  }
  /** Chỗ của một dấu móng trong hệ thân ở giờ `t`. */
  private held(q: Print, t: number, o: THREE.Vector3) {
    this.at(t); if (q.slide) {   // trượt theo thân, nhưng thân nghiêng, chúi thế nào thì móng vẫn nằm đúng mặt đường
      const k = span(t, q.a, q.b), [a, b] = q.slide; _q.setFromEuler(_e.set(this.pitch, 0, this.lean)); o.set(mix(a[0], b[0], k), 0, mix(a[2], b[2], k)); const low = _a.copy(o).applyQuaternion(_q).y, rise = _a.set(0, 1, 0).applyQuaternion(_q).y; o.y = (mix(a[1], b[1], k) + HOOF - this.y - low) / rise; return o;
    }
    return o.set(q.p.x - this.x, q.p.y - this.y, q.p.z - this.z).applyQuaternion(_q.setFromEuler(_e.set(this.pitch, this.yaw, this.lean)).invert());
  }
  /** Cổ chân `f` (0 trước trái, 1 trước phải, 2 sau trái, 3 sau phải) ở giờ `t`, hệ thân. Trả về đã đi mấy phần cú bước, −1 khi móng đang chạm đất. */
  foot(f: number, t: number, o: THREE.Vector3): number {
    const list = this.prints[f]; let i = 0; while (i < list.length - 1 && list[i + 1].a <= t) i++;
    const q = list[i]; if (t <= q.b || i === list.length - 1) { this.held(q, t, o); return -1; }
    const s = this.swings[f][i]; let m = 1; while (m < s.t.length - 1 && s.t[m] < t) m++;
    // Đường cong trơn đi qua mọi mốc
    const d = s.t[m] - s.t[m - 1], k = clamp((t - s.t[m - 1]) / d), k2 = k * k, k3 = k2 * k, tan = (j: number, v: THREE.Vector3) => { const a = Math.max(0, j - 1), b = Math.min(s.t.length - 1, j + 1); return v.copy(s.p[b]).sub(s.p[a]).multiplyScalar(d / (s.t[b] - s.t[a])); };
    tan(m - 1, _a); tan(m, _b); o.set(0, 0, 0).addScaledVector(s.p[m - 1], 2 * k3 - 3 * k2 + 1).addScaledVector(_a, k3 - 2 * k2 + k).addScaledVector(s.p[m], 3 * k2 - 2 * k3).addScaledVector(_b, k3 - k2);
    return clamp((t - q.b) / (list[i + 1].a - q.b));
  }
  /** Mọi lần móng chạm đất sau một cú bước: [giờ, móng]. */
  get falls(): [number, number][] { return this.prints.flatMap((l, f) => l.slice(1).map((p): [number, number] => [p.a, f])).sort((a, b) => a[0] - b[0]); }
}

// ───────────────────────── Đường vào sân ─────────────────────────

/** Đường trơn qua các mốc của sân [x, sâu, cao]. */
const line = (pts: readonly P3[]) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y, h]) => new THREE.Vector3(32 - x, h, y - 40)), false, 'centripetal'); c.arcLengthDivisions = 600; return { L: c.getLength(), at: (d: number, o: THREE.Vector3) => c.getPointAt(clamp(d / c.getLength()), o) }; };
/** Từ bên kia đỉnh đồi xuống tới mép vách, bám mặt đá đo thật. */ const SLOPE = new Rock(ROCKS.ngo), soil = (x: number, z: number) => SLOPE.at(32 - x, 40 + z), ride = (o: THREE.Vector3) => { o.y = SLOPE.ride(32 - o.x, 40 + o.z, 1.6); return o; };
const HILL = line(([[128, 64], [121, 60.5], [114, 58], [108, 57], [104, 56], [99, 54.5], [94, 53], [89, 51], [84.5, 48.5], [80.5, 45.5], [77, 42], [74.3, 38], [72.8, 33.5], [72.2, 29], [71.8, 25], [71, 21], [69.6, 18.2], [68.1, 16.3]] as const).map(([x, y]): P3 => [x, y, SLOPE.ride(x, y, 1.6)]));
const TRACK_LINE = line([[50, 9.3, 0], [45, 8.9, 0], [40, 8.9, 0], [33, 8.9, 0], [26, 8.8, 0], [21.5, 8.9, 0], [17, 10, 0], [13.9, 13.2, 0], [13, 18, 0], [13.1, 24, 0], [12.8, 29, 0], [12.6, 32.6, 0], [13.1, 35.8, 0], [14.4, 38.2, 0], [16.7, 39.5, 0]]);
/** Quãng đường theo thời gian với vận tốc đầu, cuối cho trước. */
const run = (L: number, T0: number, v0: number, v1: number, t: number) => { const k = clamp(t / T0), a = k * k, b = a * k; return (b - 2 * a + k) * T0 * v0 + (3 * a - 2 * b) * L + (b - a) * T0 * v1; };
const P1 = ride(HILL.at(HILL.L, new THREE.Vector3())), P2 = TRACK_LINE.at(0, new THREE.Vector3()), P3 = TRACK_LINE.at(TRACK_LINE.L, new THREE.Vector3()), P4 = new THREE.Vector3(32 - 26.3, 0, 0);
const V1 = Math.hypot(P2.x - P1.x, P2.z - P1.z) / (T.land - T.leap), V2 = Math.hypot(P4.x - P3.x, P4.z - P3.z) / (T.touch - T.jump);
/** Bay từ `a` tới `b`, vồng thêm `up`. */
const fly = (a: THREE.Vector3, b: THREE.Vector3, u: number, up: number, o: THREE.Vector3) => { o.lerpVectors(a, b, u); o.y += 4 * up * u * (1 - u); };
const at0 = (x: number, z: number): P3 => [x, 0, z];
const slide = (f: number, a: number, b: number, z: number, x: number): Print => ({ a, b, p: new THREE.Vector3(), slide: [at0((f % 2 ? 1 : -1) * x, z), at0(...HOME[f])] });

/** Lấy đà từ bên kia đỉnh đồi, lúc còn giấu thân. */
const DAWN = T.crest - 0.5;
export const FILM = new Ride({
  t0: DAWN, t1: 7.6,
  pos(t, o) {
    if (t <= T.leap) ride(HILL.at(HILL.L - run(HILL.L, T.leap - DAWN, V1, 29, T.leap - t), o));
    else if (t < T.land) fly(P1, P2, (t - T.leap) / (T.land - T.leap), 3.4, o);
    else if (t <= T.jump) TRACK_LINE.at(run(TRACK_LINE.L, T.jump - T.land, V1, V2, t - T.land), o);
    else if (t < T.touch) fly(P3, P4, (t - T.jump) / (T.touch - T.jump), 2, o);
    else o.set(P4.x * (1 - clamp((t - T.touch) / (T.stop - T.touch))) ** ((V2 * (T.stop - T.touch)) / P4.x), 0, 0);
  },
  ground: (t, x, z) => (t <= T.leap ? soil(x, z) : null),
  tilt: (t) => (t > T.leap && t < T.land ? mix(0.3, -0.42, span(t, T.leap, T.land)) : t > T.jump && t < T.touch ? mix(0.34, -0.3, span(t, T.jump, T.touch)) : null),
  // Chạm đất xong thì hãm: hông văng ngang cho tới khi mặt hướng về đội
  turn: (t, y) => (t < T.touch ? y : mix(-1.5 * Math.PI, -2 * Math.PI, span(t, T.touch, T.stop)) - 0.16 * (span(t, T.touch + 0.3, T.stop) - span(t, T.stop, T.stop + 0.35))),
  beat: [[DAWN, -1.725], [T.leap, 4.275], [T.land, 4.325], [T.jump, 9.275], [T.touch, 9.325], [7.6, 9.33]], from: -1.7, to: 9.276,
  own: [[slide(0, T.touch, T.stop + 0.2, -1.95, 0.86)], [slide(1, T.touch + 0.035, T.stop + 0.2, -2.05, 0.86)], [slide(2, T.touch + 0.13, T.stop + 0.2, 0.95, 1.02)], [slide(3, T.touch + 0.17, T.stop + 0.2, 1.1, 1.02)]],
  air: [T.leap, T.jump].flatMap((t, i) => { const d = i ? T.touch - T.jump : T.land - T.leap; return [0, 1, 2, 3].map((f) => { const k = f % 2 ? 1 : -1; return { f, after: t, keys: f < 2 ? [[t - 0.12 - 0.02 * f, k * 0.6, 0.95, -0.9], [t + 0.1 * d, k * 0.55, 1.5, -1.75], [t + 0.45 * d, k * 0.5, 1.5, -2.15], [t + 0.8 * d, k * 0.5, i ? 0.85 : 1.35, -2.75]] as const : [[t + 0.16 * d, k * 0.6, 0.95, 3.1], [t + 0.5 * d, k * 0.62, 1.05, 2.75], [t + 0.9 * d, k * 0.62, 1.0, 1.75]] as const }; }); }),
});

// ───────────────────────── Vòng phi lúc nói ─────────────────────────

const GO = S.go * TALK, BACK = S.back * TALK, END = S.rest * TALK, A0 = 0.8, A1 = 3 * Math.PI + 0.35;
/** Xoáy ra từ chỗ đứng, chạy vòng, rồi xoáy vào từ sau lưng chỗ đứng. */
const coil = (a: number, o: THREE.Vector3) => { const r = RING * (1 - (1 - clamp((a - A0) / 1.7)) ** 2.2) * (1 - (1 - clamp((A1 - a) / 2)) ** 3); return o.set(-Math.sin(a) * r, 0, -Math.cos(a) * r); };
const COIL = (() => { const N = 900, d = new Float64Array(N + 1), p = new THREE.Vector3(), q = new THREE.Vector3(); coil(A0, q); for (let i = 1; i <= N; i++) { coil(mix(A0, A1, i / N), p); d[i] = d[i - 1] + p.distanceTo(q); q.copy(p); } return { L: d[N], at(s: number, o: THREE.Vector3) { let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (d[m] <= s) a = m; else b = m; } coil(mix(A0, A1, (a + clamp((s - d[a]) / (d[b] - d[a] || 1))) / N), o); } }; })();
/** Lấy đà rồi hãm: quãng đường theo phần thời gian. */
const PACE = (() => { const N = 400, d = new Float64Array(N + 1); for (let i = 1; i <= N; i++) { const u = (i - 0.5) / N; d[i] = d[i - 1] + span(u, 0, 0.2) * (1 - span(u, 0.7, 1)) + 0.0001; } return (u: number) => { const i = clamp(u) * N, j = Math.min(N - 1, Math.floor(i)); return mix(d[j], d[j + 1], i - j) / d[N]; }; })();
const HOP = BACK - 0.27;
const stand = (f: number, a: number, b: number): Print => ({ a, b, p: new THREE.Vector3(HOME[f][0], HOOF, HOME[f][1]) });
export const LOOP = new Ride({
  t0: 0, t1: TALK,
  pos(t, o) { COIL.at(COIL.L * PACE((t - GO) / (END - GO)), o); const u = clamp((t - HOP) / (BACK - HOP)); o.y = 4 * 0.75 * u * (1 - u); },
  turn: (t, y) => mix(mix(0, y, span(t, GO - 0.05, GO + 0.2)), 4 * Math.PI, span(t, HOP, END)),
  tilt: (t) => (t > HOP && t < BACK ? mix(0.24, -0.12, span(t, HOP, BACK)) : null),
  beat: [[0, -0.9], [GO, -0.1], [GO + 0.16, 0.275], [HOP, 4.275], [BACK, 4.325], [TALK, 4.33]], from: 0.3, to: 4.276,
  own: [0, 1, 2, 3].map((f) => [stand(f, 0, f < 2 ? GO + 0.01 + 0.03 * f : GO + 0.1 + 0.04 * (f - 2)), stand(f, f < 2 ? BACK + 0.012 * f : BACK + 0.14 + 0.05 * (f - 2), 99)]),
  air: [0, 1].map((f) => { const k = f ? 1 : -1; return { f, after: HOP, keys: [[HOP - 0.1, k * 0.6, 0.8, -0.9], [mix(HOP, BACK, 0.35), k * 0.6, 1.5, -1.9], [mix(HOP, BACK, 0.72), k * 0.66, 1.3, -2.2]] as const }; }),
});

// ───────────────────────── Dáng thân ─────────────────────────

/** Các số dáng của thân mà phim đụng tới (nghĩa ghi ở REST trong ngo.ts). */
export type Pose = Record<'dy' | 'dz' | 'pitch' | 'roll' | 'bend' | 'neck' | 'head' | 'look' | 'jaw' | 'fore' | 'reach' | 'paw' | 'ear' | 'tail' | 'rage', number>;
const up = (v: number, a: number, b: number, c: number, d: number) => span(v, a, b) - span(v, c, d);
/** Khung đang diễn: đường nào, giờ nào trên đường đó, mức phi 0…1, góc của sải, bờm cháy to cỡ nào, hai vó trước đập gió (rad). */
export const now = { ride: FILM, t: 0, run: 0, ph: 0, fire: 0, flail: 0, flap: 0 };
/** Lưng nhún, cổ vươn theo sải: cao nhất lúc co cả bốn chân, mũi ngẩng khi chân sau chạm, chúc khi dồn lên chân trước. */
function gallop(to: Pose, beat: number, w: number) {
  const c = (x: number) => Math.cos((beat - x) * 2 * Math.PI) * w;
  to.dy += -0.4 * w + 0.17 * c(0.82); to.pitch += 0.02 * w + 0.085 * c(0.12); to.bend += 0.1 * c(0.32); to.neck += -0.36 * w - 0.13 * c(0.5); to.head += 0.22 * w + 0.1 * c(0.55); to.ear -= 0.5 * w; to.jaw += 0.14 * w + 0.08 * c(0.5); to.rage += w;
}
/** Dáng của Ngọ ở giờ phim `i`; `s`: đã nói mấy phần câu. Chỉ phụ thuộc hai số đó. */
export function perform(to: Pose, i: number, s?: number) {
  const o = now; o.flail = o.flap = 0;
  if (s === undefined) {
    const u1 = clamp((i - T.leap) / (T.land - T.leap)), u2 = clamp((i - T.jump) / (T.touch - T.jump)), air = up(u1, 0, 0.18, 0.84, 1) + up(u2, 0, 0.18, 0.84, 1), w = (1 - span(i, T.touch - 0.05, T.touch + 0.1)) * (1 - air); o.ride = FILM; o.t = i;
    const R = FILM.at(i); gallop(to, R.beat, w); o.run = Math.max(w, air, 0.5 * (1 - span(i, T.touch, T.stop))) * (1 - span(i, T.touch, T.stop)); o.ph = (R.beat - 0.2) * 2 * Math.PI;
    // Bay: vươn cổ, há miệng; chạm đất thì nhún
    to.neck += air * mix(0.12, -0.34, Math.max(u1 % 1, u2 % 1)); to.head += 0.16 * air; to.jaw += 0.38 * air; to.ear -= 0.5 * air; to.rage += air; to.dy -= 0.34 * up(i, T.land - 0.02, T.land + 0.05, T.land + 0.08, T.land + 0.3);
    const load = up(i, T.jump - 0.2, T.jump - 0.06, T.jump - 0.02, T.jump + 0.08) + 0.7 * up(i, T.leap - 0.18, T.leap - 0.05, T.leap - 0.01, T.leap + 0.1); to.dy -= 0.2 * load; to.neck += 0.3 * load; to.pitch += 0.07 * load;
    // Khoá hai chân trước, ngồi xuống hông mà trượt, rồi hất đầu
    const brake = up(i, T.touch, T.touch + 0.14, T.stop - 0.22, T.stop + 0.22); to.dy -= 0.62 * brake; to.dz += 0.42 * brake; to.pitch += 0.13 * brake; to.neck += 0.42 * brake; to.head -= 0.18 * brake; to.jaw += 0.42 * brake; to.ear -= 0.6 * brake; to.rage += brake;
    const a = up(i, 4.2, 4.4, 4.46, 4.64), b = up(i, 4.5, 4.66, 4.7, 4.92); to.neck += 0.5 * a - 0.22 * b; to.head += 0.36 * a - 0.26 * b; to.jaw += 0.34 * a; to.look += 0.5 * (up(i, 4.3, 4.42, 4.46, 4.6) - up(i, 4.48, 4.62, 4.66, 4.88)); to.rage += 0.8 * a;
    // Hiện tên: ngẩng cao, cào móng đòi chạy tiếp
    const e = up(i, 5.95, 6.25, 6.85, 7.35); to.neck += 0.2 * e; to.head += 0.03 * e; to.jaw += 0.22 * up(i, 6.05, 6.2, 6.4, 6.7); to.paw = up(i, 6.3, 6.42, 6.48, 6.58) + up(i, 6.6, 6.72, 6.78, 6.88); to.rage += 0.7 * e;
    o.fire = (0.86 + 0.34 * o.run) * (1 - span(i, 6.75, 7.35));
    return o;
  }
  const t = s * TALK, L = LOOP.at(t), w = span(s, S.go - 0.01, S.go + 0.05) * (1 - span(t, HOP, HOP + 0.08)), hop = up(t, HOP, HOP + 0.07, BACK - 0.05, BACK + 0.02); o.ride = LOOP; o.t = t; o.run = Math.max(w, hop); o.ph = (L.beat - 0.2) * 2 * Math.PI;
  const dip = up(s, -0.01, 0.012, 0.02, 0.06), rise = span(s, S.rear, S.high) - span(s, S.drop, S.smash), hit = up(s, S.drop + 0.01, S.smash, S.smash + 0.015, S.go + 0.03), slam = up(s, S.back - 0.012, S.back + 0.012, S.back + 0.03, S.back + 0.085), proud = up(s, S.back + 0.05, S.back + 0.09, 0.93, 0.985);
  gallop(to, L.beat, w);
  // "Run!": ngồi lấy đà, dựng đứng, hai vó đập gió rồi nện
  to.dy += -0.3 * dip + 0.1 * rise - 0.46 * hit - 0.5 * slam; to.dz += 0.2 * dip - 0.34 * rise - 0.22 * hit - 0.16 * slam; to.pitch += 1.06 * rise - 0.13 * hit - 0.1 * slam + 0.06 * hop; to.neck += -0.3 * dip - 0.1 * rise - 0.42 * hit - 0.36 * slam + 0.34 * proud; to.head += -0.06 * rise - 0.08 * hit + 0.14 * slam + 0.06 * proud;
  to.fore = span(s, S.rear + 0.012, S.rear + 0.05) * (1 - span(s, S.drop + 0.006, S.smash)); to.reach = 0.55 + 0.35 * span(s, S.high, S.drop); o.flap = rise; o.flail = (s - S.rear) * TALK * 15;
  to.jaw += 0.3 * rise + 0.3 * hit + 0.3 * hop + 0.25 * proud; to.ear -= 0.5 * (rise + hit + hop + slam); to.rage += rise + hit + hop + slam + 1.2 * proud; to.tail += 0.5 * rise;
  o.fire = 0.9 + 0.3 * o.run + 0.34 * proud + 0.2 * rise;
  return o;
}
