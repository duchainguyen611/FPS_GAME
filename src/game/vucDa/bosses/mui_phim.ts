import * as THREE from 'three';
import { Rock } from '../films/rock';
import { Way } from '../films/way';
import type { BossPose } from '../zodiac';
import { clamp, mix, span, wrap } from './ngo_khung';

/**
 * Thân Mùi trong phim ra mắt: bóng sừng trên đỉnh vách trái nhìn xuống, nhảy từng gờ băng như dê núi, rồi một cú nhảy vượt cả sân, chúi sừng cắm xuống như thiên thạch; rút sừng, xoay về phía đội, rũ tuyết.
 * Lúc nói "No one leaves my mountain alive!": đập tay trái, tay phải cho gai băng chạy chặn hai bên, đứng thẳng dậy làm núi, rồi bổ cả hai tay và sừng xuống khoá sân. Mọi mốc ở đây, phim, hiệu ứng và phép thử đọc chung.
 */
/** Giờ phim: `walk` đi ra mép, `lip` tới mép, `look` cúi nhìn, `go` rời đỉnh, `l1` `k1` đáp và đạp khỏi gờ 1…, `land` sừng chạm đất, `down` thân sau sập xuống, `tug` giật thử, `free` rút được sừng, `turn` `face` xoay về phía đội, `shake` rũ tuyết, `still` thôi rũ. */
export const M = { walk: -2.54, lip: -1.4, look: -1.12, coil: -0.74, go: -0.55, l1: -0.05, k1: 0.27, l2: 0.68, k2: 1, l3: 1.42, k3: 2.08, land: 3.08, down: 3.3, tug: 3.46, free: 3.66, turn: 3.74, face: 4.36, shake: 4.3, still: 4.74, stood: 4.95, hush: 5.85 } as const;
/** Phần của câu nói: giơ rồi đập tay trái, tay phải, đứng thẳng hết cỡ, lấy đà, bổ xuống, ngẩng lên gườm. */
export const C = { liftL: 0.05, hitL: 0.152, liftR: 0.225, hitR: 0.337, rise: 0.4, tall: 0.48, wind: 0.7, crash: 0.806, glare: 0.9 } as const;
/** Ba gờ băng nó đạp: chỗ chân theo toạ độ sân, lúc đáp, lúc đạp vỡ. */
export const LEDGES = [{ x: -3.1, y: 17.6, h: 14.4, on: M.l1, off: M.k1 }, { x: -2.3, y: 24.5, h: 10.5, on: M.l2, off: M.k2 }, { x: -0.8, y: 32.6, h: 7.6, on: M.l3, off: M.k3 }] as const;
const [A1, A2, A3] = LEDGES;
/** Mặt đá thật của đỉnh vách trái, đo từng nửa mét, cùng kiểu với rockData.ts. */
const TOP = { x: -19, y: 11, s: 0.5, rows: ['8i8g8d8c8a88878787878885827z7w7v84838281817z7w7s7p7j7a', '8l8i8g8e8d8b8b8c8c8c8c898683817y8685848382817z7x7t7n7d', '8n8l8j8h8f8g8g8g8g8g8h8e8b888582878685848382817z7x7q7g', '8p8o8l8k8k8k8k8l8l8l8l8i8f8d8a878988878685838281807u7k', '8q8p8o8o8p8p8p8p8p8q8q8n8k8h8e8b8b8a898886858483827v7m', '8q8p8p8p8p8p8q8q8q8q8q8o8l8i8f8c8d8c8b8988878685847w7p', '8q8q8p8p8q8q8q8q8r8r8r8o8l8i8f8d8f8e8d8b8a898887857x7q', '8r8q8q8q8q8r8r8r8r8r8s8p8m8j8g8e8g8f8e8c8b898887857y7q', '8r8r8q8r8r8r8r8s8s8s8s8p8m8k8h8g8h8g8f8d8c8a8887857y7r', '8s8r8r8r8r8s8s8s8s8t8t8q8n8k8h8h8i8h8g8e8d8b8987857y7r', '8s8s8r8s8s8s8s8t8t8t8t8r8o8l8h8h8i8h8g8e8c8b8987837w7p', '8t8s8s8s8s8t8t8t8u8u8u8r8o8l8i8g8h8g8f8d8b898785817u7o', '8t8t8s8t8t8t8u8u8u8u8v8s8o8l8i8f8h8f8d8c8a8885837z7t7m', '8r8q8q8q8r8r8r8r8s8s8s8q8n8k8h8d8g8e8c8b888683817y7r7l'] };
export const WAY = new Way([
  // Từ sau đỉnh vách đi lên: lúc đầu chỉ thấy cặp sừng nhô khỏi mép đá
  { t: -3, x: -19.7, y: 15.5, h: 22.6 }, { t: -2.46, x: -17.2, y: 15.2, h: 22.5 }, { t: M.lip, x: -10.5, y: 14.5, h: 21.1 }, { t: M.go, x: -10.5, y: 14.5, h: 21.1, by: 'stay' },
  { t: M.l1, x: A1.x, y: A1.y, h: A1.h, by: 'leap', up: 2.2 }, { t: M.k1, x: A1.x, y: A1.y, h: A1.h, by: 'stay' },
  { t: M.l2, x: A2.x, y: A2.y, h: A2.h, by: 'leap', up: 1.25 }, { t: M.k2, x: A2.x, y: A2.y, h: A2.h, by: 'stay' },
  { t: M.l3, x: A3.x, y: A3.y, h: A3.h, by: 'leap', up: 1.05 }, { t: M.k3, x: A3.x, y: A3.y, h: A3.h, by: 'stay' },
  { t: M.land, x: 26, y: 40, h: 0, by: 'leap', up: 5 },
], new Rock([TOP]));
export type Key = readonly [number, number];
export const keys = (i: number, l: readonly Key[]) => { if (i <= l[0][0]) return l[0][1]; for (let n = 1; n < l.length; n++) if (i < l[n][0]) return mix(l[n - 1][1], l[n][1], span(i, l[n - 1][0], l[n][0])); return l[l.length - 1][1]; };
const arc = (v: number, a: number, b: number, c: number, d: number) => span(v, a, b) * (1 - span(v, c, d));
/** Hướng thân so với lúc đứng cuối (rad): nhìn ra sân, dọc theo vách, quay ra sân ngay trên không, rồi xoay nốt về phía đội. */
const YAW: readonly Key[] = [[M.walk, -4.55], [M.go, -4.5], [M.l1 - 0.04, -3.5], [M.k1, -3.5], [M.l2 - 0.04, -3.3], [M.k2, -3.3], [M.l3 - 0.04, -4.42], [M.turn, -4.42], [M.face, -Math.PI * 2]];
/** Cả thân chúi (âm) hay ngóc quanh bụng: ngóc lên lúc đạp, nằm ngang giữa cú bay, chúi xuống đón đất. */
const TIP: readonly Key[] = [[M.lip - 0.3, 0], [M.look, -0.12], [M.coil, -0.12], [M.go - 0.06, 0.03], [M.go + 0.08, 0.1], [-0.3, -0.24], [M.l1 - 0.04, -0.42], [M.l1 + 0.08, -0.04], [M.l1 + 0.16, 0], [M.k1 - 0.08, 0.05], [M.k1 + 0.07, 0.26], [0.47, 0], [M.l2 - 0.04, -0.34], [M.l2 + 0.08, -0.04], [M.l2 + 0.16, 0], [M.k2 - 0.08, 0.05], [M.k2 + 0.07, 0.24], [1.2, 0], [M.l3 - 0.04, -0.32], [M.l3 + 0.08, -0.04], [M.l3 + 0.16, 0], [M.k3 - 0.1, 0.05], [M.k3 + 0.1, 0.3], [2.34, -0.06], [2.62, -0.36], [2.86, -0.84], [M.land - 0.03, -1.08], [M.land + 0.04, -1.1], [M.land + 0.13, -0.72], [M.down, 0]];
/** Hạ thân chừng này khi chống bốn chân, cho bàn tay áp hẳn xuống đất chứ không với hụt. */ const SIT = 0.15;
const DROP: readonly Key[] = [[M.walk, -0.1], [M.lip, -0.42], [M.coil, -0.46], [M.go - 0.06, -0.55], [M.go, -0.2], [M.l1 - 0.02, 0], [M.l1 + 0.07, -0.72], [M.k1, -0.3], [M.k1 + 0.1, 0], [M.l2 - 0.02, 0], [M.l2 + 0.07, -0.58], [M.k2, -0.3], [M.k2 + 0.1, 0], [M.l3 - 0.02, 0], [M.l3 + 0.08, -0.8], [M.k3 - 0.12, -0.92], [M.k3, -0.1], [M.land - 0.02, 0], [M.land + 0.06, -0.55], [M.down, -0.62], [M.down + 0.06, -0.8], [M.tug, -0.62], [M.tug + 0.06, -0.74], [M.free, 0.05], [M.free + 0.12, -0.16], [M.face, -0.08], [M.still, -0.05], [M.still + 0.14, -0.1], [M.stood, -SIT]];
const PITCH: readonly Key[] = [[M.walk, -0.24], [M.lip, -0.16], [M.look, -0.2], [M.go, -0.1], [M.l3 + 0.1, -0.04], [M.k3 - 0.1, -0.14], [M.k3 + 0.1, 0.08], [M.land, -0.1], [M.down, -0.24], [M.tug, -0.16], [M.tug + 0.06, -0.24], [M.free, 0.16], [M.free + 0.16, 0.02], [M.still, 0], [M.still + 0.14, 0.02], [M.stood, 0]];
const NECK: readonly Key[] = [[M.walk, 0.24], [M.lip, 0.32], [M.look, 0.14], [M.coil, 0.08], [M.go, 0.2], [M.l1, 0.3], [M.l1 + 0.08, -0.06], [M.k1, 0.12], [M.l2, 0.3], [M.l2 + 0.08, -0.06], [M.k2, 0.12], [M.l3, 0.26], [M.l3 + 0.1, -0.16], [M.k3 - 0.1, -0.2], [M.k3 + 0.1, 0.1], [2.44, 0.05], [2.74, -0.34], [M.land, -0.5], [M.tug, -0.5], [M.tug + 0.05, -0.34], [M.tug + 0.1, -0.5], [M.free, 0.62], [M.free + 0.16, 0.1], [M.face, 0.02], [M.still, 0], [M.still + 0.14, 0.2], [M.stood, 0]];
const HEAD: readonly Key[] = [[M.walk, 0], [M.lip, 0.1], [M.look, -0.42], [M.coil, -0.42], [M.go, 0.05], [M.l1, 0.2], [M.k1, 0.05], [M.l2, 0.2], [M.k2, 0.05], [M.l3, 0.16], [M.l3 + 0.1, 0.12], [M.k3 - 0.08, 0.1], [M.k3 + 0.1, 0], [2.44, -0.08], [2.74, -0.5], [M.land, -0.62], [M.tug, -0.62], [M.tug + 0.05, -0.5], [M.tug + 0.1, -0.62], [M.free, 0.5], [M.free + 0.18, 0.02], [M.still, -0.1], [M.still + 0.14, 0.2], [M.stood, 0]];
const JAW: readonly Key[] = [[M.look, 0.1], [M.look + 0.2, 0.3], [M.go, 0.1], [M.k3 - 0.1, 0.1], [M.k3 + 0.06, 0.5], [2.5, 0.2], [M.land, 0.05], [M.free - 0.06, 0.1], [M.free, 0.6], [M.free + 0.2, 0.25]];

/** Một chi đặt riêng: `k` mấy phần, `p` chỗ chạm đất theo chân boss, `rel` 1: đi theo thân đang chúi, `flat` 1: bàn tay áp đất, `toe` gập cổ chân. */
export interface Limb { k: number; readonly p: THREE.Vector3; rel: number; flat: number; toe: number }
type Body = { dy: number; dz: number; pitch: number; roll: number; yaw: number; look: number; up: number; neck: number; head: number; jaw: number; ear: number; beard: number; rage: number; splay: number; lx: number; ly: number; lz: number; rx: number; ry: number; rz: number; dL: number; dR: number; fist: number };
/** Chỗ bốn móng quanh thân: [tay ngang, tay dọc, chân ngang, chân dọc]. Gờ hẹp thì chụm sát nhau như dê núi. */ const WIDE = [1.5, -2.1, 0.85, 1.18] as const, TIGHT = [1.15, -1.72, 0.72, 0.86] as const;
/** Các cú nhảy: lúc rời, lúc chạm, thế đứng lúc rời, độ cao chỗ rời và chỗ chạm (bỏ trống: mặt đá thật). */ const HOPS = [{ a: M.go, c: M.l1, s: WIDE, h: undefined, H: A1.h }, { a: M.k1, c: M.l2, s: TIGHT, h: A1.h, H: A2.h }, { a: M.k2, c: M.l3, s: TIGHT, h: A2.h, H: A3.h }] as const;
type Spot = { x: number; y: number; z: number; yaw: number }; const _t = new THREE.Vector3(), _o = new THREE.Vector3();

export class MuiPhim {
  x = 0; y = 0; z = 0; yaw = 0; tip = 0; /** Bốn chân ghì theo thân, không bước. */ held = false; rate = 24; /** Cú dội xuống đất, 0…1. */ blow = 0;
  /** Tay trái, tay phải, chân trái, chân phải. */
  readonly feet: Limb[] = [0, 1, 2, 3].map(() => ({ k: 0, p: new THREE.Vector3(), rel: 0, flat: 1, toe: 0 }));
  private high = 0; private b: Spot = { x: 0, y: 0, z: 0, yaw: 0 };
  /** Mặt đá dưới bàn chân ở một điểm thế giới cao hơn gốc thân bao nhiêu: chỉ khi còn đứng trên vách. */
  footing(x: number, z: number) { return this.high > 0 ? this.high * (WAY.under(this.b, x, z) - this.y) : 0; }
  /** Thân ở giờ phim `i`. */
  private where(i: number): Spot { const w = WAY.at(this.b, i); return { x: w.x, y: w.y, z: w.z, yaw: this.b.yaw + wrap(keys(i, YAW)) }; }
  /** Điểm (ngang, dọc) quanh chỗ thân `s`, đổi về trục thân lúc này: móng đặt ở đó thì đứng yên dù thân đang lao đi. */
  private spot(out: THREE.Vector3, s: Spot, x: number, z: number, h?: number) {
    const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), wx = s.x + x * cs + z * sn, wz = s.z - x * sn + z * cs, S = Math.sin(this.yaw), K = Math.cos(this.yaw), dx = wx - this.x, dz = wz - this.z;
    return out.set(dx * K - dz * S, (h === undefined ? WAY.under(this.b, wx, wz) : this.b.y + h) - this.y, dx * S + dz * K);
  }
  /** Hai chân sau bám chỗ đạp tới khi duỗi hết rồi mới rời, kéo thẳng ra sau thân. Trả về đã rời mấy phần. */
  private kick(a: number, s: readonly [number, number, number, number], h?: number) {
    const A = this.where(a), free = span(Math.hypot(this.x - A.x, this.y - A.y, this.z - A.z), 1.3, 3.6); for (const n of [2, 3]) { const e = n === 2 ? -1 : 1, f = this.feet[n]; this.spot(f.p, A, e * s[2], s[3], h); f.p.lerp(_o.set(e * 0.58, 1.5 - (e < 0 ? 0.2 : 0), 3.3 - (e < 0 ? 0.4 : 0)), free); f.k = 1; f.rel = free; f.flat = 1; f.toe = -0.95 * free; } return free;
  }
  private put(n: number, k: number, x: number, y: number, z: number, rel = 0, flat = 1, toe = 0) { const f = this.feet[n]; f.k = k; f.p.set((n % 2 ? 1 : -1) * x, y, z); f.rel = rel; f.flat = flat; f.toe = toe; }
  private pair(n: 0 | 2, k: number, x: number, y: number, z: number, rel = 0, flat = 1, toe = 0) { this.put(n, k, x, y, z, rel, flat, toe); this.put(n + 1, k, x, y, z, rel, flat, toe); }
  /** Đặt mọi thứ cho khung này; `g` đang giữ thế nghỉ của pha 1. */
  pose(b: BossPose, g: Body) {
    const i = b.introT, on = b.boast !== undefined, w = WAY.at(b, i); this.b = b; for (const f of this.feet) f.k = 0;
    this.x = w.x; this.y = Math.max(w.y, b.y); this.z = w.z; this.yaw = b.yaw; this.tip = 0; this.held = false; this.rate = 26; this.blow = 0;
    this.high = on || i >= M.go ? 0 : 1 - span(i, M.go - 0.08, M.go);
    if (on) this.talk(b.boast!, g); else if (i < M.stood) this.enter(i, b.yaw, g); else if (i < M.hush - 0.02) g.dy -= SIT; else this.lean(1 - span(i, 6.5, 7.2), g);
  }
  private enter(i: number, yaw: number, g: Body) {
    const calm = span(i, M.still + 0.02, M.stood - 0.03); this.yaw = yaw + wrap(keys(i, YAW)); this.tip = keys(i, TIP); this.held = i > M.go - 0.3 && i < M.turn; this.blow = arc(i, M.land - 0.01, M.land + 0.06, M.land + 0.3, M.land + 0.9);
    g.dy = keys(i, DROP); g.pitch = keys(i, PITCH); g.neck = keys(i, NECK); g.head = keys(i, HEAD); g.jaw = mix(keys(i, JAW), g.jaw, calm); g.look *= calm; g.rage = arc(i, M.look, M.look + 0.2, M.go, M.l1) + arc(i, M.l3, M.k3, M.land + 0.4, M.free) + 0.9 * arc(i, M.free - 0.03, M.free + 0.04, M.face, M.stood); g.ear = -0.7 * arc(i, M.go, M.l1, M.free, M.turn);
    const perch = arc(i, M.l1 - 0.02, M.l1 + 0.01, M.k3 - 0.02, M.k3 + 0.02); g.splay = -0.5 * perch + 0.7 * arc(i, M.land - 0.1, M.land, M.free, M.turn + 0.1);
    for (const o of HOPS) {
      const next = o.c === M.l1 ? M.k1 : o.c === M.l2 ? M.k2 : M.k3;
      if (i >= o.a && i < o.c) {
        // Chân sau đạp, tay co lên ngực; giữa cú bay duỗi ngang cả thân; rồi tay vươn đón đúng chỗ sẽ đặt, chân sau thu về dưới bụng
        const u = (i - o.a) / (o.c - o.a), near = span(u, 0.8, 1), draw = span(u, 0.58, 0.95), C = this.where(o.c); this.kick(o.a, o.s, o.h);
        for (const n of [0, 1]) { const e = n ? 1 : -1, f = this.feet[n]; f.p.set(e * mix(o.s[0], 1, span(u, 0, 0.3)), mix(mix(0.5, 1.35, span(u, 0, 0.28)), 0.75, span(u, 0.4, 0.8)), mix(mix(o.s[1] + 0.2, -1.75, span(u, 0, 0.28)), -2.9, span(u, 0.34, 0.74))).lerp(this.spot(_t, C, e * TIGHT[0], TIGHT[1], o.H), near); f.k = 1; f.rel = 1 - near; f.flat = mix(0.2, 1, near); f.toe = 0; }
        for (const n of [2, 3]) { const f = this.feet[n]; f.p.lerp(_o.set((n === 2 ? -1 : 1) * TIGHT[2], 0.4, TIGHT[3] - 0.1), draw); f.toe *= 1 - draw; f.rel *= 1 - 0.9 * draw; }
      } else if (i >= o.c && i < next) {
        // Trên gờ: hai tay chạm trước, hai chân sau đặt xuống sau một nhịp, cả bốn đứng yên; tay nhấc trước khi đạp
        const step = span(i, o.c, o.c + 0.08), lift = span(i, next - 0.09, next); this.pair(0, 1, TIGHT[0], 0.5 * lift, TIGHT[1] + 0.2 * lift, 0, 1 - 0.8 * lift * lift); this.pair(2, 1, TIGHT[2], 0.4 * (1 - step), mix(TIGHT[3] - 0.1, TIGHT[3], step));
      }
    }
    if (i < M.go && i > M.go - 0.09) { const lift = span(i, M.go - 0.09, M.go); this.pair(0, lift, WIDE[0], 0.5 * lift, WIDE[1] + 0.2 * lift, 0, 1 - 0.8 * lift * lift); }
    // Cú nhảy lớn: chân sau đạp duỗi hết cỡ, thân nằm ngang lao đi, rồi chúi sừng, tay vươn đón đất, chân sau hất lên
    if (i >= M.k3 && i < M.turn) {
      const u = clamp((i - M.k3) / (M.land - M.k3)), dive = span(u, 0.52, 0.84), hit = span(i, M.land - 0.11, M.land + 0.01), fall = clamp((i - M.land - 0.03) / (M.down - M.land - 0.03)) ** 2, back = span(i, M.free, M.turn), tuck = span(u, 0, 0.14), reach = span(u, 0.2, 0.44);
      this.pair(0, 1 - back, mix(mix(mix(TIGHT[0], 1, tuck), 1.25, reach), 1.95, dive), mix(mix(mix(mix(0.5, 1.35, tuck), 2.05, reach), 1.25, dive), 0, hit), mix(mix(mix(mix(TIGHT[1] + 0.2, -1.75, tuck), -4.1, reach), -2.6, dive), -2.35, hit), 1 - hit, mix(0.2 + 0.25 * dive, 1, hit));
      if (i < M.land) this.kick(M.k3, TIGHT, A3.h); else this.pair(2, 1 - back, 0.62, 0.95, 2.75, 1 - fall, 1, -0.95 * (1 - fall));
      for (const n of [2, 3]) { const f = this.feet[n]; f.k = 1 - back; f.p.lerp(_o.set((n === 2 ? -1 : 1) * mix(0.72, 1.1, hit), 0.75 * (1 - fall), 1.95 - 0.55 * fall), dive); f.toe = mix(f.toe, -1.1 * (1 - fall), dive); } g.fist = 0.1;
    }
    // Cắm sừng vào băng rồi giật ra
    const stuck = arc(i, M.land, M.down, M.free - 0.05, M.free); g.dz = -0.34 * stuck; g.roll = 0.05 * Math.sin(i * 46) * arc(i, M.tug, M.tug + 0.03, M.free - 0.02, M.free + 0.06);
    // Rũ tuyết từ đầu xuống thân
    const wag = arc(i, M.shake, M.shake + 0.08, M.still - 0.14, M.still); g.look += 0.52 * wag * Math.sin(i * 34); g.roll += 0.13 * wag * Math.sin(i * 34 - 0.9); g.beard = 0.8 * wag; g.ear += wag * Math.sin(i * 34 - 0.4);
  }
  /** Khom người gườm về phía đội, hai tay cắm trên băng. */
  private lean(k: number, g: Body) { if (k <= 0) return; g.dy -= 0.42 * k; g.pitch -= 0.13 * k; g.dz -= 0.22 * k; g.neck = mix(g.neck, 0.02, k); g.head = mix(g.head, 0.06, k); g.rage = k; g.splay = 0.7 * k; g.fist = mix(g.fist, 0.1, k); this.pair(0, k, 1.95, 0, -2.5); this.rate = mix(8, 26, k); }
  private talk(s: number, g: Body) {
    const rest = { neck: g.neck, head: g.head }, L = arc(s, C.liftL, C.hitL - 0.04, C.hitL - 0.026, C.hitL), R = arc(s, C.liftR, C.hitR - 0.045, C.hitR - 0.028, C.hitR), jolt = arc(s, C.hitL - 0.006, C.hitL + 0.008, C.hitL + 0.03, C.hitL + 0.075) + arc(s, C.hitR - 0.006, C.hitR + 0.008, C.hitR + 0.02, C.hitR + 0.06);
    const tall = arc(s, C.rise, C.tall, C.crash - 0.042, C.crash - 0.002), wind = arc(s, C.wind, C.wind + 0.06, C.crash - 0.036, C.crash), slam = arc(s, C.crash - 0.012, C.crash + 0.004, C.crash + 0.045, C.glare), low = span(s, C.crash - 0.01, C.glare), wide = tall * (1 - wind);
    const outL = span(s, C.hitL - 0.03, C.hitL) * (1 - span(s, C.rise - 0.005, C.rise + 0.03)), outR = span(s, C.hitR - 0.03, C.hitR) * (1 - span(s, C.rise - 0.005, C.rise + 0.03)), down = span(s, C.crash - 0.034, C.crash - 0.002);
    this.blow = 0.5 * jolt + arc(s, C.crash - 0.006, C.crash + 0.01, C.crash + 0.05, C.crash + 0.14);
    g.up = Math.max(0.26 * L + 0.26 * R, tall); g.dL = g.dR = Math.max(1 - span(s, C.rise, C.rise + 0.03), down);
    g.roll = -0.17 * L + 0.17 * R + 0.1 * arc(s, C.hitL - 0.02, C.hitL, C.hitL + 0.02, C.liftR) - 0.1 * arc(s, C.hitR - 0.02, C.hitR, C.hitR + 0.02, C.rise); g.look = g.look * (1 - span(s, 0.02, 0.06)) - 0.34 * arc(s, C.hitL - 0.05, C.hitL, C.hitL + 0.03, C.liftR) + 0.34 * arc(s, C.hitR - 0.05, C.hitR, C.hitR + 0.02, C.rise);
    g.dy = -SIT * (1 - tall) * (1 - low) + 0.12 * (L + R) - 0.5 * jolt - 0.55 * arc(s, C.rise - 0.03, C.rise, C.rise + 0.015, C.rise + 0.05) + 0.1 * wide + 0.16 * wind - 0.72 * slam - 0.42 * low * (1 - slam); g.pitch = 0.05 * (L + R) - 0.12 * jolt + 0.13 * wide + 0.24 * wind - 0.3 * slam - 0.13 * low * (1 - slam); g.dz = -0.34 * slam - 0.22 * low * (1 - slam);
    g.neck = rest.neck + 0.16 * (L + R) - 0.22 * jolt + 0.3 * wide + 0.34 * wind - 0.52 * slam + 0.02 * low; g.head = rest.head + 0.1 * (L + R) - 0.2 * jolt + 0.42 * wide + 0.3 * wind - 0.62 * slam + 0.06 * low;
    g.splay = 0.35 * span(s, 0.05, 0.15) + 0.35 * span(s, C.rise, C.tall); g.rage = 0.5 * (L + R) + jolt + 1.2 * tall + 1.4 * slam + low; g.ear = -0.4 * (L + R) - 0.7 * slam; g.fist = mix(0.25, 0.02, Math.max(L, R, tall, slam, low));
    // Đứng thẳng: hai tay mở rộng như hai sườn núi, rồi giơ cao quá sừng lấy đà
    g.lx = -1.25 * wide - 0.5 * wind; g.rx = 1.25 * wide + 0.5 * wind; g.ly = g.ry = 1.15 * wide + 3.1 * wind; g.lz = g.rz = -0.75 * wide - 0.1 * wind;
    if (down > 0) this.pair(0, down, 1.95, 1.6 * (1 - down), -2.5);
    else {
      if (L > 0 || outL > 0) this.put(0, Math.max(L, outL), mix(2.5, 2.75, outL), 3.5 * L, mix(-2.1, -2.75, Math.max(L, outL)), 0, 1 - 0.9 * L);
      if (R > 0 || outR > 0) this.put(1, Math.max(R, outR), mix(2.5, 2.75, outR), 3.5 * R, mix(-2.1, -2.75, Math.max(R, outR)), 0, 1 - 0.9 * R);
    }
  }
}
