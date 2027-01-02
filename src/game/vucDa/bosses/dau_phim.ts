import * as THREE from 'three';
import { Way } from '../films/way';
import type { BossPose } from '../zodiac';
import { clamp, mix, span, wrap } from './ngo_khung';

/**
 * Thân Dậu trong phim ra mắt: từ giữa mặt trời bổ xuống, lướt sát sân, vút qua vách sau, lộn vòng trên đỉnh rồi cụp cánh xoáy thẳng xuống máy; dang cánh hãm sát đất, cắm cựa trượt tới chỗ đứng, đập cánh, giật đầu lên.
 * Lúc nói: vươn cánh chói nắng, nhảy đá cựa trái rồi phải, khép chéo hai cánh như máy chém. Mọi thứ tính thẳng từ giờ phim và phần của câu nói; phim, hiệu ứng và phép thử đọc chung các mốc ở đây.
 */
/** Giờ phim: `stick` lông cắm đất, `show` chấm đen hiện trong mặt trời, `pull` xoè cánh ngóc lên, `low` sát đất nhất, `beat` ba nhịp quạt, `fold` cụp cánh lao xuống, `brake` dang cánh hãm, `land` cựa chạm đất, `stop` hết trượt, `snap` đập cánh, `jerk` giật đầu lên. */
export const M = { stick: -2.66, show: -2.4, pull: -1.46, low: -1.08, beat: [-1.12, -0.62, -0.16] as const, fold: 0.6, brake: 1.4, land: 2.05, stop: 2.72, snap: 3.14, jerk: 3.62, stood: 4.6, hush: 5.98 };
/** Phần của câu nói: cánh vươn hết cỡ, rời đất, cựa trái, cựa phải, chạm đất, hai cánh khép chéo, về thế thủ. */
export const C = { rise: 0.23, jump: 0.4, kick: [0.452, 0.53] as const, down: 0.605, cut: 0.782, guard: 0.93 };
/** Hướng tới mặt trời theo trục sân (x, sâu, cao). */ export const SUN = [-0.538, -0.377, 0.753] as const;
/** Chỗ máy ngước nhìn mặt trời. */ export const EYE = [14, 14, 1.1] as const;
/** Giữa thân nằm đúng trên tia nắng tới máy, lại gần mới nhấc lên để vượt qua đầu máy. */
const ray = (t: number, d: number, up = 0) => ({ t, x: EYE[0] + SUN[0] * d, y: EYE[1] + SUN[1] * d, h: EYE[2] - 2.6 + up + SUN[2] * d });
export const WAY = new Way([
  ray(M.show, 215), ray(-2.02, 128), ray(-1.72, 64), ray(-1.49, 25, 1.6), { t: -1.31, x: 10.6, y: 11.8, h: 9.2 }, { t: M.low, x: 19, y: 19.5, h: 3.9 }, { t: -0.86, x: 26, y: 28, h: 6 }, { t: -0.6, x: 30, y: 36, h: 12.6 }, { t: -0.3, x: 31, y: 44.5, h: 21.5 },
  { t: 0, x: 28, y: 52.5, h: 28.4 }, { t: 0.3, x: 23.2, y: 55.6, h: 31 }, { t: 0.56, x: 20.5, y: 53.6, h: 31 }, { t: 0.86, x: 20, y: 48.4, h: 27 }, { t: 1.14, x: 20, y: 40.8, h: 19 }, { t: M.brake, x: 20, y: 35.6, h: 7.4 }, { t: 1.58, x: 20, y: 34.5, h: 3.2 }, { t: 1.82, x: 20, y: 34, h: 1.3 },
  { t: M.land, x: 20, y: 33.4, h: 0 }, { t: 2.34, x: 20, y: 31.2, h: 0 }, { t: M.stop, x: 20, y: 30, h: 0 },
]);
export type Key = readonly [number, number];
export const keys = (i: number, l: readonly Key[]) => { if (i <= l[0][0]) return l[0][1]; for (let n = 1; n < l.length; n++) if (i < l[n][0]) return mix(l[n - 1][1], l[n][1], span(i, l[n - 1][0], l[n][0])); return l[l.length - 1][1]; };
const arc = (v: number, a: number, b: number, c: number, d: number) => span(v, a, b) * (1 - span(v, c, d));
/** Nghiêng cả thân quanh trục bay (rad, dương: nghiêng trái): đổ vào vòng lượn, rồi lăn tiếp trọn vòng lúc xoáy xuống. */
const BANK: readonly Key[] = [[-1.3, 0], [-0.95, 0.3], [-0.45, 0.72], [0.05, 1.2], [0.42, 1.25], [1.24, Math.PI * 2]];
/** Cánh mở (0 cụp, 1 mở), góc nâng đầu cánh, đưa ra trước (+) hay ra sau (−), mặt cánh: 0 nằm ngang để lượn, −1,3 dựng đứng chắn gió. */
const OPEN: readonly Key[] = [[M.pull - 0.03, 0], [M.pull + 0.09, 1], [0.5, 1], [0.72, 0], [M.brake - 0.02, 0], [M.brake + 0.13, 1], [3.36, 1], [3.64, 0]];
const LIFT: readonly Key[] = [[M.pull, 0.2], [-1.24, 0.72], [-1, -0.62], [-0.76, 0.8], [-0.5, -0.66], [-0.28, 0.82], [-0.02, -0.5], [0.2, 0.3], [0.5, 0.42], [M.brake, 0.1], [M.brake + 0.16, 0.12], [1.8, 0.3], [1.98, 0.05], [M.land, 0.1], [2.24, 0.62], [M.stop, 0.5], [2.98, 1.05], [3.08, 1.1], [3.22, -0.72], [3.4, -0.85]];
const FORE: readonly Key[] = [[M.pull, -0.5], [-1.3, 0.05], [0.42, 0.1], [0.56, -0.5], [M.brake, -0.3], [M.brake + 0.16, 0.34], [1.84, 0.1], [2, 0.5], [2.2, -0.5], [M.stop, -0.35], [3.06, -0.25], [3.22, 0.35], [3.5, 0]];
const FACE: readonly Key[] = [[M.pull, 0.1], [-1.2, 0.18], [-1.1, -0.3], [-1, 0], [-0.76, 0.2], [-0.62, -0.36], [-0.5, 0], [-0.28, 0.2], [-0.15, -0.34], [0, 0], [0.5, 0.05], [M.brake, -0.5], [M.brake + 0.14, -1.28], [1.9, -1.15], [2.2, -0.85], [3, -1], [3.12, -0.45], [3.3, -0.9]];
const PITCH: readonly Key[] = [[M.pull, -1.52], [-1.2, -1.3], [0.5, -1.38], [0.72, -1.55], [M.brake - 0.03, -1.5], [M.brake + 0.16, -0.22], [1.7, 0.2], [M.land, 0.1], [2.2, -0.3], [2.5, -0.16], [M.stop + 0.06, -0.98], [3.02, -0.62], [3.1, -0.58], [3.24, -1.06], [3.5, -1], [M.jerk, -0.98], [M.jerk + 0.1, -0.6], [4.02, -0.78]];
const NECK: readonly Key[] = [[M.pull, 0.3], [-1.2, 0.62], [0.5, 0.66], [0.72, 0.3], [M.brake, 0.34], [M.brake + 0.2, 0.05], [M.land, 0.1], [M.stop, 0.2], [M.stop + 0.14, -0.1], [3.1, 0.1], [3.26, -0.2], [M.jerk, -0.24], [M.jerk + 0.09, 0.62], [4.1, 0.36]];
const HEAD: readonly Key[] = [[M.pull, 0.5], [-1.2, 0.6], [0.5, 0.62], [0.72, 0.5], [M.brake, 0.5], [M.brake + 0.2, -0.05], [M.land, -0.1], [M.stop, 0], [M.stop + 0.14, -0.2], [3.26, -0.3], [M.jerk, -0.34], [M.jerk + 0.09, 0.28], [4.1, 0.23]];
const DROP: readonly Key[] = [[M.pull, 0], [M.brake, 0], [M.land - 0.02, 0.05], [M.land + 0.1, -0.86], [2.44, -0.5], [M.stop + 0.06, -0.72], [3.06, -0.05], [3.2, -0.5], [M.jerk, -0.48], [M.jerk + 0.1, 0.04], [4, -0.2]];
/** Gà thật quay đầu từng nhát, giữ yên giữa hai nhát: lúc nào, tới góc nào, nghiêng đầu bao nhiêu. */
const LOOK: readonly (readonly [number, number, number])[] = [[3.62, 0, 0], [3.84, 0.62, 0.16], [4.06, -0.5, -0.2], [4.24, -0.34, 0.06], [4.42, 0, 0]];
interface Foot { k: number; readonly p: THREE.Vector3; toe: number; tuck: number }
type Body = { pitch: number; roll: number; yaw: number; dy: number; dz: number; neck: number; head: number; look: number; jaw: number; comb: number; rage: number; splay: number; tail: number; spread: number; stomp: number };

export class DauPhim {
  x = 0; y = 0; z = 0; yaw = 0; /** Chúi và lăn cả thân theo đường bay, quanh khớp thân. */ tip = 0; bank = 0; /** 1: chân rời đất, co dưới bụng. */ air = 0; /** Hai chân ghì theo thân, không bước. */ held = false; rate = 24; /** Nghiêng đầu sang bên. */ cock = 0;
  /** Cánh tự điều khiển mấy phần (0: theo `spread` như lúc đánh), góc nâng, đưa ra trước, mặt cánh, lệch trái phải lúc hai cánh bắt chéo. */ wing = 0; lift = 0; fore = 0; face = 0; cross = 0;
  readonly feet: Foot[] = [0, 1].map(() => ({ k: 0, p: new THREE.Vector3(), toe: 0, tuck: 0 }));
  private foot(n: 0 | 1, k: number, x: number, y: number, z: number, toe: number, tuck = 0) { const f = this.feet[n]; f.k = k; f.p.set((n ? 1 : -1) * x, y, z); f.toe = toe; f.tuck = tuck; }
  /** Đặt mọi thứ cho khung này; `to` đang giữ thế nghỉ của pha 1. */
  pose(b: BossPose, to: Body) {
    const i = b.introT, on = b.boast !== undefined, w = WAY.at(b, i), g = to; this.feet[0].k = this.feet[1].k = 0; this.cock = 0; this.cross = 0; this.rate = 26; this.held = false;
    this.x = w.x; this.y = Math.max(w.y, b.y); this.z = w.z; this.yaw = b.yaw + wrap(w.yaw - b.yaw); this.air = 1 - span(i, 1.9, M.land); this.tip = 0; this.bank = 0; this.wing = 0;
    const rest = { pitch: g.pitch, neck: g.neck, head: g.head, dy: g.dy, dz: g.dz, tail: g.tail }, calm = span(i, 4, M.stood - 0.1);
    if (!on && i < M.stood) {
      const fly = i < M.brake + 0.2; this.wing = keys(i, OPEN); this.lift = keys(i, LIFT); this.fore = keys(i, FORE); this.face = keys(i, FACE);
      if (i < 1.25) this.bank = keys(i, BANK); this.tip = clamp(w.pitch, -1.2, 1) * (1 - span(i, M.brake - 0.02, M.brake + 0.18));
      g.pitch = mix(keys(i, PITCH), rest.pitch, calm); g.neck = mix(keys(i, NECK), rest.neck, calm); g.head = mix(keys(i, HEAD), rest.head, calm); g.dy = mix(keys(i, DROP), rest.dy, calm); g.dz = mix(0.6 * span(i, 1.9, 2.3), rest.dz, calm);
      g.tail = keys(i, [[M.brake, -2], [M.brake + 0.2, -0.7], [M.land, -0.5], [2.3, 0.5], [3.1, 0.7], [3.24, -0.3], [3.8, rest.tail]]); g.spread = fly ? 0 : 0.22; g.splay = mix(0.1, 0.52, span(i, 1.7, M.land)); g.jaw = 0.06 + 0.6 * arc(i, M.brake, M.brake + 0.14, 1.95, 2.2) + 0.4 * arc(i, 3.08, 3.14, 3.24, 3.4); g.comb = arc(i, M.land, M.land + 0.04, 2.6, 3) + arc(i, M.jerk, M.jerk + 0.05, 3.9, 4.2); g.rage = 0.5 + 0.5 * arc(i, M.brake, M.brake + 0.1, 2.3, 2.8) + 0.8 * arc(i, M.jerk, M.jerk + 0.1, 4.1, 4.6);
      // Hãm: hai cẳng chân vung ra trước, cựa chĩa xuống; chạm đất bằng cựa rồi mới hạ bàn
      const out = span(i, M.brake + 0.06, M.brake + 0.3), slide = span(i, M.land + 0.16, M.stop);
      if (out > 0 && i < M.stop + 0.3) { const k = out * (1 - span(i, M.stop, M.stop + 0.16)); for (const n of [0, 1] as const) this.foot(n, k, mix(0.72, 1.2, span(i, 1.8, M.land)), 0.3 + 0.5 * (1 - span(i, 1.75, M.land)), mix(-1.55, -0.35, slide) + (n ? 0.5 : -0.1) * span(i, M.land - 0.1, M.land + 0.1), 0.85 * (1 - span(i, M.land - 0.01, M.land + 0.09)), 0.1); }
      this.held = i < M.stop + 0.02;
      // Đầu quay từng nhát
      if (i > M.jerk) for (let n = 1; n < LOOK.length; n++) { const [at, yaw, tilt] = LOOK[n], k = span(i, at, at + 0.05); g.look = mix(n === 1 ? 0 : g.look, yaw, k); this.cock = mix(this.cock, tilt, k); }
    }
    // ── "Dawn will never come again!" ──
    const s = b.boast ?? 0, after = on ? span(s, 0.85, C.guard) : i >= M.hush - 0.03 ? 1 - span(i, 6.7, 7.3) : 0;
    if (on) {
      this.rate = 28; const low = arc(s, 0.06, 0.15, 0.17, 0.2), rise = arc(s, 0.17, C.rise, 0.335, 0.375), crouch = arc(s, 0.345, 0.385, 0.395, 0.412), hop = Math.max(0, 4 * ((s - C.jump) / (C.down - C.jump)) * (1 - (s - C.jump) / (C.down - C.jump))) ** 0.8, up = span(s, C.jump, C.jump + 0.02) * (1 - span(s, C.down - 0.02, C.down + 0.005));
      const sink = arc(s, C.down - 0.005, C.down + 0.02, 0.655, 0.72), cock = arc(s, 0.635, 0.72, 0.745, C.cut), cut = arc(s, 0.748, C.cut, 0.85, C.guard);
      this.wing = span(s, 0.14, 0.18); const L = keys(s, [[0.14, -0.9], [0.18, -0.6], [C.rise, 0.3], [0.33, 0.4], [0.385, 1.12], [C.jump + 0.005, 1.1], [0.442, -0.5], [0.487, 0.95], [C.kick[1], -0.35], [0.575, 0.55], [C.down, 0.1], [0.655, -0.2], [0.72, 0.62], [0.75, 0.66], [C.cut, -0.72], [0.845, -0.78], [C.guard, -0.5]]);
      this.lift = L + 0.035 * Math.sin(s * 150) * rise; this.fore = keys(s, [[0.14, -0.4], [C.rise, 0.14], [0.34, 0.06], [0.39, -0.35], [0.44, 0.5], [0.487, -0.2], [C.kick[1], 0.4], [C.down, 0], [0.72, -0.72], [0.75, -0.78], [C.cut, 2.3], [0.845, 2.38], [C.guard, 0.3]]);
      this.face = keys(s, [[0.14, -0.9], [C.rise, -1.34], [0.34, -1.3], [0.39, -0.9], [0.415, -0.2], [0.445, -0.9], [0.487, -0.4], [C.kick[1], -1.1], [C.down, -0.8], [0.72, -0.8], [C.cut, -0.45], [0.845, -0.5], [C.guard, -1]]); this.cross = 0.17 * cut;
      g.pitch = keys(s, [[0.05, rest.pitch], [0.15, -1.02], [0.175, -1.04], [C.rise, -0.12], [0.33, -0.06], [0.385, -0.95], [C.jump, -0.9], [0.44, -0.1], [C.kick[1] + 0.02, 0.06], [C.down, -0.5], [0.655, -0.95], [0.735, -0.42], [0.75, -0.4], [C.cut, -1.2], [0.85, -1.16], [C.guard, -0.98]]);
      g.neck = keys(s, [[0.05, rest.neck], [0.15, 0.2], [C.rise, 0.3], [0.33, 0.34], [0.385, 0.5], [0.46, 0.12], [C.down, 0.2], [0.735, 0.34], [C.cut, 0.74], [0.85, 0.76], [C.guard, 0.52]]); g.head = keys(s, [[0.05, rest.head], [0.15, 0.3], [C.rise, 0.2], [0.33, 0.24], [0.385, 0.3], [0.46, -0.06], [C.down, 0.2], [0.735, 0.2], [C.cut, 0.5], [0.85, 0.44], [C.guard, 0.32]]);
      g.dy = mix(rest.dy, 0, rise) - 0.55 * low + 0.2 * rise - 0.95 * crouch - 0.85 * sink + 0.1 * cock - 0.5 * cut - 0.5 * after; g.dz = mix(rest.dz, 0.2, Math.max(rise, up)) + 0.35 * cock - 0.75 * cut; g.tail = mix(rest.tail, 0.9, rise) + 0.5 * cock - 0.5 * up; g.comb = Math.max(rise, cut); g.rage = 0.5 + 0.5 * Math.max(rise, up) + 1.6 * arc(s, C.cut - 0.01, C.cut + 0.02, 0.9, 1); g.jaw = 0.1 + 0.3 * rise + 0.25 * cut;
      g.look = -0.3 * arc(s, 0.05, 0.07, 0.11, 0.125) * (1 - rise); this.cock = 0.2 * arc(s, 0.05, 0.07, 0.11, 0.125); g.splay = 0.52 + 0.3 * Math.max(sink, cut, after);
      this.y += 1.65 * hop * (s > C.jump && s < C.down ? 1 : 0); this.air = up; this.held = s > C.jump - 0.01 && s < C.down + 0.01;
      // Đá cựa: chân đá duỗi thẳng ra trước, chân kia co sát bụng
      if (up > 0) for (const n of [0, 1] as const) { const c = C.kick[n], hit = arc(s, c - 0.034, c - 0.004, c + 0.018, c + 0.05), pull = arc(s, c - 0.07, c - 0.036, c - 0.03, c - 0.008); this.foot(n, up, mix(0.62, 0.3, hit), mix(1.15, 2.5, hit) + 0.35 * pull - 0.85 * span(s, 0.565, C.down), mix(-0.35, -2.25, hit) + 0.5 * pull - 0.4 * span(s, 0.565, C.down), mix(-0.5, 0.75, hit), 0.5 * (1 - hit)); }
      // Chém: bước chân phải đạp lên trước
      if (cut > 0) { const k = span(s, 0.75, C.cut) * (1 - span(s, 0.87, C.guard)); this.foot(1, k, 1.1, 0.3 + 0.5 * Math.sin(Math.PI * clamp((s - 0.75) / (C.cut - 0.75))), -1.25, 0); this.foot(0, k, 1.05, 0.3, 0.75, 0); }
    } else if (after > 0) {   // còn giữ thế thủ trong cảnh hiện tên, rồi mới khép cánh
      this.wing = after; this.lift = -0.5 + 0.03 * Math.sin(i * 2.4); this.fore = 0.3; this.face = -1; g.pitch = mix(rest.pitch, -0.98, after); g.neck = mix(rest.neck, 0.52, after); g.head = mix(rest.head, 0.32, after); g.dy -= 0.5 * after; g.splay = 0.52 + 0.3 * after; g.rage = 0.5 + 0.5 * after; this.rate = 16;
      const tick = i > 6.3 ? span(i, 6.42, 6.47) * (1 - span(i, 6.85, 6.9)) : 0; g.look = 0.3 * tick; this.cock = 0.14 * tick;
    }
  }
}
/** Điểm trên mép trước của cánh, tính từ khớp vai `ir0`: `u` 0…1 từ vai ra đầu cánh; `back`: lùi về mép sau. */
export const edge = (side: number, u: number, back = 0): [number, number, number] => [side * (0.1 + 0.42 * u), 0.15 - 3.35 * u, -0.85 + 0.45 * u + back];
