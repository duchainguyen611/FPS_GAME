import * as THREE from 'three';
import { Way } from '../films/way';
import type { BossPose } from '../zodiac';
import { clamp, mix, span, wrap, type The, type Thu } from './ty_rat_khung';

/**
 * Thân Mão trong phim ra mắt: bóng mèo đen đi trên mép vách ngay trước vầng trăng, uốn lưng, phóng chậm qua mặt trăng lên xà cổng nguyệt, nhìn xuống đội rồi nghiêng mình rơi, lật người giữa không,
 * đáp bốn chân và bắt chéo chân đi tới. Lúc nói là một điệu múa kiếm: vươn vuốt giữ trăng, giật về ngực, xoay một vòng, hai đuôi quất qua vai rạch đất. Mọi thứ tính thẳng từ giờ phim và phần của câu nói.
 */
/** Giờ phim các mốc. */
export const M = { walk: -2.9, still: -1.42, look: -1.05, creep: -0.74, coil: -0.4, jump: 0.08, perch: 1.2, pad: 1.44, pads: 1.94, tip: 2.34, off: 2.9, go: 3.74, pace: 3.98, stop: 4.78, stood: 4.92, hush: 5.8 };
/** Phần của câu nói: nhổm dậy, vuốt giữ trăng, khép vuốt, kéo về tới ngực; hai đuôi quét trọn vòng; xoay người; thu đuôi; đổ người; hai nhát đuôi. */
export const C = { rise: 0.08, up: 0.235, grab: 0.318, held: 0.385, ring: 0.332, rung: 0.44, spin: 0.462, spun: 0.625, aim: 0.7, fall: 0.75, cut: [0.812, 0.858] as const };
/** Cảnh nói dài chừng này giây thật. */ export const TALK = 3.74;
/** Mặt xà cổng nguyệt và mép xà phía đội (toạ độ sân 9). */
const BEAM = { y: 45.6, h: 13, edge: 45.02 }, TOUCH = 30.9, SEAT = 28.9, FALL = 38.9;
export const way = new Way([
  // Từ sau mép vách đi lên: lúc đầu khuất hẳn sau đá, chót đuôi và tai ló ra trước
  { t: -3.05, x: 60.6, y: 57.2, h: 13.7 }, { t: -2.48, x: 57.6, y: 53.8, h: 14.7 }, { t: -1.96, x: 54.4, y: 52.1, h: 14.8 }, { t: M.still, x: 51.6, y: 51.7, h: 14.7 }, { t: M.creep, x: 51.6, y: 51.7, h: 14.7, by: 'stay' }, { t: M.coil, x: 49.4, y: 52, h: 14.2 }, { t: M.jump, x: 49.4, y: 52, h: 14.2, by: 'stay' },
  { t: M.perch, x: TOUCH, y: BEAM.y, h: BEAM.h, by: 'leap', up: 3.1 }, { t: M.pad, x: 30.3, y: BEAM.y, h: BEAM.h }, { t: M.pads, x: SEAT, y: BEAM.y, h: BEAM.h }, { t: M.tip, x: SEAT, y: BEAM.y, h: BEAM.h, by: 'stay' },
  { t: M.go, x: 28, y: FALL, h: 0, by: 'stay' }, { t: M.pace, x: 28, y: FALL - 0.25, h: 0 }, { t: M.stop, x: 28, y: 36, h: 0 },
]);
type Key = readonly [number, number];
const keys = (i: number, l: readonly Key[]) => { if (i <= l[0][0]) return l[0][1]; for (let n = 1; n < l.length; n++) if (i < l[n][0]) return mix(l[n - 1][1], l[n][1], span(i, l[n - 1][0], l[n][0])); return l[l.length - 1][1]; };
/** Mặt đá trên vách dọc đường nó đi: x của sân, độ cao thật. Bàn chân đặt theo đây, không theo gốc thân. */
const ROCK: readonly Key[] = [[46.4, 13.3], [47.2, 13.65], [48, 14], [49, 14.1], [50, 14.4], [51, 14.8], [52, 14.66], [56, 14.8]];
const HALF = Math.PI / 2;
/** Hướng mặt so với hướng đứng cuối: −π/2 là nhìn sang trái sân. */
const TURN: readonly Key[] = [[-2.5, 0.72 - HALF], [-1.7, -HALF], [M.creep, -HALF], [M.coil, -1.3], [M.perch - 0.3, -1.3], [M.perch, -HALF], [3.08, -HALF], [M.go - 0.08, 0]];
/** Chúi, ngẩng cả thân. */
const TILT: readonly Key[] = [[M.jump - 0.04, 0], [0.2, 0.34], [0.62, 0.04], [1.06, -0.3], [M.perch + 0.06, 0], [M.off, 0], [3.3, -0.42], [M.go - 0.06, -0.24], [M.go + 0.14, 0]];
const PIVOT = new THREE.Vector3(0, 2.6, 0.4), LEAN = 0.9, _v = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const up = (v: number, a: number, b: number, c: number, d: number) => span(v, a, b) * (1 - span(v, c, d));
const curve = (u: number, a: number, b: number, va: number, vb: number) => { const q = u * u, c = q * u; return (2 * c - 3 * q + 1) * a + (c - 2 * q + u) * va + (3 * q - 2 * c) * b + (c - q) * vb; };

/** Cú rơi: tâm thân theo toạ độ sân và độ nghiêng quanh trục dọc (2π: lật trọn vòng). Nghiêng quanh mép xà, rồi rơi theo đà. */
const _d = { x: 0, y: 0, h: 0, roll: 0 };
export function drop(i: number) {
  const k = clamp((i - M.tip) / (M.off - M.tip)), f = LEAN * k * k, T = M.go - M.off, u = clamp((i - M.off) / T), side = BEAM.y - BEAM.edge, tall = PIVOT.y, w = (2 * LEAN) / (M.off - M.tip), s = Math.sin(f), c = Math.cos(f);
  _d.y = BEAM.edge + side * c - tall * s; _d.h = BEAM.h + tall * c + side * s; _d.roll = f; _d.x = mix(SEAT + PIVOT.z, 28, span(i, M.tip, M.go));
  if (u > 0) { const vy = -(side * s + tall * c) * w * T, vh = (side * c - tall * s) * w * T; _d.y = curve(u, _d.y, FALL + PIVOT.z, vy, -1.6); _d.h += vh * u + (tall - _d.h - vh) * u * u; _d.roll = curve(clamp(u / 0.84), LEAN, Math.PI * 2, w * T * 0.84, 0.5); }
  return _d;
}
/** Gốc thân ở giờ phim `i` lúc chưa nghiêng (toạ độ thế giới) và hướng mặt. */
export function where(b: { x: number; y: number; z: number; yaw: number }, i: number) { const p = way.at(b, i); return { x: p.x, y: p.y, z: p.z, yaw: b.yaw + keys(i, TURN), air: p.air, speed: p.speed }; }

/** Góc đặt một đuôi: nâng ở gốc, nâng thêm mỗi đốt (nửa đầu, nửa sau), hướng ngang (âm: sang trái), bẻ ngang mỗi đốt, lượn. */
export interface Tail { p: number; c1: number; c2: number; y: number; s1: number; s2: number; w: number }
const tail = (): Tail => ({ p: 0, c1: 0, c2: 0, y: 0, s1: 0, s2: 0, w: 0 });
const lay = (o: Tail, p: number, c1: number, c2: number, y: number, s1: number, s2: number, w: number, k = 1) => { o.p = mix(o.p, p, k); o.c1 = mix(o.c1, c1, k); o.c2 = mix(o.c2, c2, k); o.y = mix(o.y, y, k); o.s1 = mix(o.s1, s1, k); o.s2 = mix(o.s2, s2, k); o.w = mix(o.w, w, k); };

export class MaoPhim {
  x = 0; y = 0; z = 0; yaw = 0; rate = 9; shake = 0; /** 1: đang bay, thân không nhún theo bước. */ air = 0; /** Nhịp bước nhanh hơn bao nhiêu lần. */ quick = 1;
  /** Độ gắt của đuôi, đuôi trễ theo cú xoay. */ whip = 7; lag = 0; /** Mí mắt 0…1, tia loé ở mắt, ánh ở vuốt trái. */ eyes = 1; flare = 0; claw = 0;
  readonly rot = _e.clone(); readonly pos = new THREE.Vector3(); readonly tails = [tail(), tail()];
  /** Chỗ bốn bàn chân ép theo thân (trước trái, trước phải, sau trái, sau phải) và ép mấy phần. */
  private readonly to = [0, 1, 2, 3].map(() => new THREE.Vector3()); private readonly k = [0, 0, 0, 0]; private cross = 0;

  /** Đang đứng trên vách mấy phần, và để đổi chỗ bàn chân ra toạ độ sân. */ private high = 0; private from = 0; private root = 0;

  private front(k: number, x: number, y: number, z: number) { this.to[0].set(-x, y, z); this.to[1].set(x, y, z); this.k[0] = this.k[1] = k; }
  private hind(k: number, x: number, y: number, z: number, lag = 0) { this.to[2].set(-x, y, z); this.to[3].set(x, y - lag * 0.25, z - lag * 0.45); this.k[2] = this.k[3] = k; }
  /** Hai đuôi đối xứng. */
  private both(p: number, c1: number, c2: number, y: number, s1: number, s2: number, w: number, k = 1) { lay(this.tails[0], p, c1, c2, y, s1, s2, w, k); lay(this.tails[1], p, c1, c2, -y, -s1, -s2, w, k); }
  private narrow(g: The, x: number) { g.lgx = g.rgx = g.lfx = g.rfx = x; }

  /** Đặt mọi thứ cho khung này; `rest`: hai đuôi lúc đứng thường. */
  pose(b: BossPose, t: number, m: Thu, x: { mat: number; tai: number; ch: number; den: number }, rest: readonly Tail[]) {
    const i = b.introT, g = m.goal, w = where(b, i), a = m.phase * Math.PI * 2; this.k.fill(0); this.air = this.shake = this.flare = this.claw = this.lag = this.cross = 0; this.rate = 10; this.quick = 1; this.whip = 7; this.eyes = 1;
    for (const n of [0, 1]) Object.assign(this.tails[n], rest[n]);
    this.high = i < M.jump ? 1 - span(i, M.jump - 0.06, M.jump) : 0; this.from = b.x; this.root = w.y - b.y;
    const s = b.boast ?? 0, on = b.boast !== undefined, cy = Math.cos(b.yaw), sy = Math.sin(b.yaw); let roll = 0, yaw = w.yaw, free = false, px = w.x, pz = w.z;
    if (i < M.perch) { x.den = i < M.creep ? 0.03 : mix(0.16, 0.03, span(i, -0.1, 0.06)); this.eyes = span(i, M.look, M.look + 0.14); x.mat = 2.6; }
    if (i < M.still) {
      // Bóng mảnh đi trên mép vách: chân đặt thẳng hàng, đầu giữ yên một tầm, đuôi dựng
      this.narrow(g, 0.34); g.y = 2.5; g.nec = 0.1; g.hp = -0.26; g.crl = 0.08 * Math.sin(a); g.hr = -g.crl; g.twi = 0.06 * Math.cos(a); this.cross = 0.2; x.ch = 0.3; this.quick = 1.25; this.both(1.02, 0.06, -0.12 + 0.03 * Math.sin(t * 2), -0.5, 0.01, 0.05 * Math.sin(t * 1.7), 0.06);
    } else if (i < M.creep) {
      // Dừng giữa vầng trăng: uốn cong lưng, đuôi dựng đứng, quay mặt về phía đội, mắt mở
      const arch = span(i, M.still + 0.04, M.still + 0.34) * (1 - span(i, M.creep - 0.14, M.creep)), head = span(i, M.look - 0.16, M.look + 0.06) * (1 - span(i, M.creep - 0.12, M.creep)); this.narrow(g, 0.4); g.lgz = g.rgz = mix(1.2, 0.35, arch); g.lfz = g.rfz = mix(-1.8, -1.15, arch);
      g.y = mix(2.5, 2.1, arch); g.z = mix(2.25, 1.9, arch); g.pit = 0.72 * arch; g.ben = -1.55 * arch; g.nec = mix(0.1, 0.5, arch); g.hp = -0.26 - 0.06 * arch; g.nyw = 0.55 * head; g.hy = 0.7 * head; g.hr = 0.16 * head; this.both(1.25, 0.05, 0.02, -0.42, 0, 0.05 * Math.sin(t * 2.2), 0.05, 1); x.ch = 0.2; this.flare = up(i, M.look + 0.04, M.look + 0.12, M.look + 0.2, M.look + 0.36);
    } else if (i < M.jump) {
      // Lướt tới mép, hạ mình, mông lắc lấy thế
      const sink = span(i, M.creep, M.coil), wag = Math.sin((i - M.coil) * 36) * up(i, M.coil - 0.04, M.coil + 0.06, M.jump - 0.13, M.jump - 0.06), load = span(i, M.jump - 0.13, M.jump - 0.03); this.narrow(g, 0.62); g.lgz = g.rgz = 1.5; g.lfz = g.rfz = -1.3; g.y = mix(2.4, 1.72, sink) - 0.25 * load; g.z = 2.1 + 0.3 * load; g.pit = -0.26 * sink + 0.2 * load; g.nec = 0.02; g.hp = -0.1 - 0.1 * sink; g.x = 0.14 * wag; g.rol = 0.05 * wag; this.rate = 15; x.tai = 0.5 * sink;
      this.both(0.24, 0.1, 0.12, -0.35, 0.01, 0.06 * Math.sin(t * 5), 0.07);
    } else if (i < M.perch) {
      // Cú nhảy không trọng lượng: duỗi hết thân ngang mặt trăng, đuôi xoè hai dải phía sau, rồi vươn chân trước tìm mặt xà
      const u = (i - M.jump) / (M.perch - M.jump), out = span(u, 0.02, 0.2) * (1 - span(u, 0.66, 0.95)), down = span(u, 0.68, 0.96); this.air = 1; this.rate = 13; g.lg = g.rg = 0; g.lx = mix(0.72, 0.5, down); g.rx = mix(0.95, 0.5, down); g.ly = mix(-0.5 + 0.55 * out, -1.5, down); g.ry = mix(-0.8 + 0.35 * out, -1.5, down); g.lz = mix(1.9 + 0.9 * out, 1.9, down); g.rz = mix(1.6 + 0.85 * out, 1.9, down);
      g.la = g.ra = mix(-1.25, -0.5, down); g.lf = g.rf = -0.06; g.y = 2.55; g.z = 2.1; g.pit = 0; g.ben = 0.22 * out - 0.24 * down; g.nec = -0.06; g.hp = -0.06 + 0.12 * down; g.lfp = g.rfp = -1.35 * out; this.hind(span(u, 0, 0.1), mix(0.62, 0.3, down), mix(0.4, 1.95, out) * (1 - 0.8 * down) + 0.1, mix(1.5, 4.5, out) - 0.3 * down, out);
      this.both(0.2 + 0.1 * Math.sin(u * 5), 0.02, mix(0.07, 0.16, down), -0.3, 0, 0.02 * Math.sin(u * 7), 0.06); this.whip = 5; x.tai = 0.25; x.ch = 0.5;
    } else if (i < M.tip) {
      // Đậu trên xà không một tiếng, nhẹ nhàng đặt từng chân, đuôi cuộn cao, quay đầu nghiêng nghiêng nhìn xuống
      const sit = 1 - span(i, M.perch + 0.06, M.perch + 0.34), gaze = span(i, M.pads - 0.22, M.pads + 0.1), hold = 1 - span(i, M.pad - 0.04, M.pad + 0.06), on2 = span(i, M.perch - 0.01, M.perch + 0.05); this.narrow(g, 0.27); this.cross = 0.16; g.lg = g.rg = on2; const gone = TOUCH - way.spot(i).x; this.front(hold, 0.27, 0, -1.55 + gone); this.hind(hold, 0.27, 0, 1.2 + gone); this.air = 1 - on2; this.rate = sit > 0.5 ? 20 : 8; this.quick = 1.35;
      g.y = mix(2.46, 1.95, sit); g.z = 2.1; g.pit = -0.05 * sit; g.nec = 0.08; g.hp = mix(-0.2, -0.38, gaze); g.nyw = 0.62 * gaze; g.hy = 0.78 * gaze; g.hr = 0.34 * gaze; g.crl = 0.05 * Math.sin(a) * (1 - gaze); x.den = mix(0.03, 1, span(i, M.perch + 0.1, M.pads)); x.mat = 2 + 1.4 * gaze; x.ch = 0.25; this.flare = 0.7 * up(i, M.pads + 0.08, M.pads + 0.16, M.pads + 0.22, M.pads + 0.38);
      this.both(0.62, 0.12, 0.3 + 0.04 * Math.sin(t * 1.9), -0.62, 0.02, 0.05, 0.05); this.whip = 4;
    } else if (i < M.go) {
      // Nghiêng mình thả rơi khỏi xà; lật: đầu ngực quay trước, mông theo sau; duỗi bốn chân đón đất
      const u = clamp((i - M.off) / (M.go - M.off)), loose = span(i, M.tip + 0.16, M.off), curl = loose * (1 - span(u, 0.5, 0.8)), reach = span(u, 0.62, 0.95), d = drop(i), e = way.marks[way.marks.length - 1], X = d.x - e.x, Y = d.y - e.y; roll = d.roll; free = true; this.air = loose; this.rate = 14; this.whip = 9;
      g.lg = g.rg = 1 - loose; this.narrow(g, 0.27); g.lx = g.rx = mix(0.72, 1.2, reach); g.ly = g.ry = mix(-0.95, -1.5, reach); g.lz = mix(1.05, 1.9, reach); g.rz = mix(1.35, 1.9, reach); g.la = g.ra = mix(-1.2, -0.4, reach); g.y = 2.5; g.z = 2.05; g.ben = -0.3 * curl; g.crl = 0.62 * up(u, 0.02, 0.24, 0.46, 0.84); g.twi = 0.12 * curl; g.nec = 0.04; g.hp = mix(-0.3, -0.1, loose); g.nyw = 0.62 * (1 - loose); g.hy = mix(0.78, 0.25, loose) * (1 - reach); g.hr = mix(0.34, 0.5, loose) * (1 - reach);
      this.hind(loose, mix(0.62, 1.05, reach), mix(0.85, 0, reach), mix(1.35, 1.75, reach), 0.5 * curl); this.both(mix(0.5, 0.42, loose), mix(0.12, 0.02, loose), mix(0.3, 0.03 + 0.3 * span(u, 0.22, 0.42), loose), mix(-0.62, -0.72, loose), 0.01, 0.02, 0.03); this.both(1.4, 0.02, 0, -0.9, 0, 0, 0.03, span(u, 0.44, 0.7)); x.mat = 2.4; x.tai = 0.5 * loose; x.ch = 0.8;
      px = b.x + sy * Y - cy * X; pz = b.z + cy * Y + sy * X; this.y = b.y + d.h; this.x = px; this.z = pz;
    } else if (i < M.stood) {
      // Chạm đất bốn chân, lún sâu rồi vươn lên; bắt chéo chân đi tới như trên dây, đầu ngẩng, hông lắc
      const j = i - M.go, deep = span(j, -0.02, 0.07) * (1 - span(j, 0.12, 0.36)), strut = up(i, M.pace - 0.06, M.pace + 0.1, M.stop - 0.2, M.stop - 0.02), hold = 1 - span(j, 0.1, 0.24); this.front(hold, 1.25, 0, -1.55); this.hind(hold, 1.1, 0, 1.65); this.air = 1 - span(j, 0, 0.05); this.rate = j < 0.2 ? 24 : 11; this.quick = 1.45; this.cross = 0.34 * strut;
      if (strut > 0.3 && i < M.stop - 0.12) this.narrow(g, 0.06); g.y = mix(mix(2.6, 2.5, strut), 1.55, deep); g.z = 2.25 + 0.1 * deep; g.pit = 0.02 + 0.05 * strut - 0.05 * deep; g.nec = 0.02 + 0.16 * strut + 0.18 * deep; g.hp = mix(-0.21, -0.3, strut) + 0.1 * deep; g.x = 0.1 * Math.sin(a) * strut; g.crl = -0.11 * Math.sin(a) * strut; g.hr = 0.09 * Math.sin(a) * strut; g.twi = 0.11 * Math.cos(a) * strut; g.hy = -g.twi * 0.9; x.ch = 0.3 + 0.9 * up(j, 0, 0.05, 0.4, 0.9); x.mat = 2; x.tai = deep * 0.6; this.shake = 0.35 * up(j, 0, 0.02, 0.08, 0.25);
      const tall = 1 - span(i, M.stop - 0.1, M.stood); this.both(mix(1.42, 1.12, span(i, M.pace, M.pace + 0.4)), 0.03, -0.16 + 0.05 * Math.sin(t * 2.3), -0.55, 0.01, 0.08 * Math.sin(t * 2.3), 0.05, tall);
    }
    // ── Nói: "The moon is mine, and so are you!" ──
    /** Còn nép thấp, vuốt phải giơ sau cú rạch; đứng dậy dần trong cảnh hiện tên. */ const after = on ? span(s, C.cut[1], C.cut[1] + 0.05) : i >= M.hush - 0.02 ? 1 - span(i, M.hush + 0.55, 7.1) : 0;
    if (on) {
      const stand = span(s, C.rise, 0.205) * (1 - span(s, C.fall, C.cut[0])), high = span(s, 0.13, C.up) * (1 - span(s, C.grab + 0.02, C.held)), fist = up(s, C.grab - 0.008, C.grab + 0.02, C.spun, C.aim), pull = span(s, C.grab + 0.02, C.held), turn = span(s, C.spin, C.spun), pir = up(s, C.spin - 0.03, C.spin + 0.012, C.spun - 0.02, C.spun + 0.02), coil = span(s, C.spun + 0.02, C.aim + 0.02) * (1 - span(s, C.fall, C.cut[0] - 0.01)), dip = up(s, 0.02, 0.075, 0.09, 0.15), wind = up(s, C.spin - 0.05, C.spin - 0.012, C.spin, C.spin + 0.03);
      this.rate = 13; x.mat = 2.2 + 1.2 * high + 1.6 * coil; x.ch = 0.35 + 0.5 * pir; x.tai = 0.7 * coil; g.y -= 0.35 * dip; g.pit -= 0.06 * dip;
      if (stand > 0) {
        g.lg = g.rg = 1 - stand; g.y = mix(g.y, 2.56 + 0.16 * high - 0.35 * coil, stand); g.z = mix(g.z, 2.2, stand); g.pit = mix(g.pit, 1.02 + 0.2 * high + 0.14 * pir - 0.12 * coil, stand); g.rol = -0.16 * high; g.ben = (0.34 + 0.12 * high) * stand; g.nec = mix(g.nec, -0.3 + 0.1 * high, stand); g.hp = mix(g.hp, -1.26 + 0.28 * high + 0.1 * pull * (1 - turn), stand); g.hy = 0.02 * high * stand; g.nyw = 0.04 * high; g.hr = 0.14 * high - 0.12 * pull * (1 - turn);
        // Vuốt trái: vươn lên giữ vầng trăng, khép lại, kéo về ngực, giữ đó suốt vòng xoay
        g.twi = 0.42 * high - 0.3 * pull * (1 - span(s, C.spin, C.spin + 0.03)) - 0.35 * wind; g.lx = mix(1.35, 2.35, high); g.ly = mix(-0.7, 2.45, high); g.lz = mix(1.35, 0.1, high); g.la = mix(-1.1, -0.85, high); g.lf = mix(-0.12, 0.14, high); g.lo = 1; const hug = pull * (1 - span(s, C.spun, C.aim)); g.lx = mix(g.lx, 0.24, hug) + 0.9 * Math.sin(Math.PI * pull) * (1 - turn); g.ly = mix(g.ly, -0.5, hug); g.lz = mix(g.lz, 1.5, hug); g.la = mix(g.la, -1.35, hug); g.lf -= 1.15 * fist;
        // Vuốt phải: dang ra sau giữ thăng bằng; xoay thì vươn cao
        g.rx = mix(1.45, 2.1, high); g.ry = mix(-0.8, -0.5, high); g.rz = mix(1.2, -0.25, high); g.ra = -1.15; g.ro = 1; g.rx = mix(g.rx, 2.2, pir); g.ry = mix(g.ry, 1.5, pir); g.rz = mix(g.rz, 0.1, pir); g.ra = mix(g.ra, -1.35, pir);
        // "các ngươi cũng vậy": vuốt phải chỉ thẳng vào đội, vuốt trái giơ cao phía sau sắp bổ xuống
        g.lx = mix(g.lx, 1.7, coil); g.ly = mix(g.ly, 1.75, coil); g.lz = mix(g.lz, 0.1, coil); g.la = mix(g.la, -0.8, coil); g.rx = mix(g.rx, 0.45, coil); g.ry = mix(g.ry, 0.1, coil); g.rz = mix(g.rz, 2.9, coil); g.ra = mix(g.ra, -1.3, coil); g.rf = -0.15 * coil; g.twi += 0.45 * coil; g.hy -= 0.32 * coil;
        g.lfz = -1.4; g.rfz = -1.95; g.lfx = g.rfx = 1.0; this.claw = high;
      }
      // Hai đuôi: xoã sau lưng, quét vòng từ sau ra trước khép thành một vòng tròn, dang ngang lúc xoay, dựng qua vai như đuôi bọ cạp rồi quất xuống
      const open = span(s, 0.12, 0.3), ring = span(s, C.ring, C.rung), part = span(s, C.rung + 0.005, C.spin + 0.03); this.both(0.3, 0.05, 0.1, -0.25, 0, 0.03 * Math.sin(t * 2.4), 0.05, open); this.both(0.1, 0.005, 0, mix(-0.25, -2.0, ring), -0.25 * ring, -0.26 * ring, 0.01, ring > 0 ? 1 : 0); this.both(0.14, 0.01, 0.01, -1.15, 0, 0.02, 0.01, part); if (ring > 0) this.whip = 26; this.lag = 1.5 * pir;
      this.both(0.5, 0.16, 0.15, -1.45, 0.012, 0.03 * Math.sin(t * 9) * coil, 0.02, span(s, C.spun - 0.01, C.aim));
      for (const n of [0, 1]) { const c = C.cut[n], q = span(s, c - 0.038, c - 0.004), cross = span(s, c - 0.004, c + 0.042), back = span(s, c + 0.05, c + 0.13), e = n ? -1 : 1; lay(this.tails[n], 2.56, 0.1, 0.24, e * mix(0.75, -0.3, cross), 0, 0, 0, q * (1 - back)); if (q > 0) { this.whip = back > 0 ? 10 : 34; lay(this.tails[n], 0.5, 0.14, 0.22, -0.85 * e, 0.02 * e, 0.03 * e, 0.04, back); } }
      // Đổ người: ngực ép sát đất, mông chổng cao, hai đuôi vươn qua đầu như đuôi bọ cạp
      const fall = up(s, C.fall, C.cut[0], C.cut[1] + 0.05, C.cut[1] + 0.12); g.y = mix(g.y, 2.72, fall); g.z = mix(g.z, 1.35, fall); g.pit = mix(g.pit, -0.3, fall); g.ben -= 0.12 * fall; g.nec += 0.42 * fall; g.hp += 0.12 * fall; if (fall > 0) { const down = span(s, C.cut[0] - 0.012, C.cut[0]); g.lg = Math.max(g.lg, down); g.rg = Math.max(g.rg, down); this.front(fall * down, 1.4, 0, -2.15); this.hind(fall, 1.2, 0, 1.0); } if (s > C.fall) { this.rate = 24; g.jaw = 0.5; } this.shake = 0.9 * (up(s, C.cut[0], C.cut[0] + 0.004, C.cut[0] + 0.01, C.cut[0] + 0.03) + up(s, C.cut[1], C.cut[1] + 0.004, C.cut[1] + 0.01, C.cut[1] + 0.05));
      // Xoay trên một chân sau: chân phải làm trụ, chân trái co lên
      if (pir > 0) { this.to[3].set(0.12, 1.4 * pir * (1 - pir), 1.72); this.to[2].set(-0.5, 1.25, 1.15); this.k[2] = this.k[3] = pir; g.lfp = -0.5 * pir; }
      const spin = Math.PI * 2 * turn - 0.3 * wind; yaw = b.yaw + (turn >= 1 ? 0 : spin); _v.set(0.12, 0, 1.72).applyEuler(_e.set(0, b.yaw, 0)); _w.set(0.12, 0, 1.72).applyEuler(_e.set(0, yaw, 0)); px += _v.x - _w.x; pz += _v.z - _w.z;
    }
    if (after > 0) {
      g.y -= 0.72 * after; g.z += 0.05 * after; g.pit -= 0.02 * after; g.nec += 0.1 * after; g.hp += 0.02 * after; g.hr = 0.14 * after; g.lgx = mix(g.lgx, 1.3, after); g.lgz = mix(g.lgz, 1.5, after); g.rg = 1 - after; g.rx = 1.05; g.ry = mix(-1.3, -0.12, after); g.rz = mix(1.2, 1.75, after); g.ra = -1.25 * after; g.rf = -0.25 * after; g.lfx = g.rfx = mix(1.02, 1.35, after); g.twi = 0.12 * after; x.mat = mix(x.mat, 3.6, after); x.tai = 0.5 * after; x.ch = 0.35 + 1.1 * (on ? 1 : after); this.both(0.72, 0.11, 0.24 + 0.03 * Math.sin(t * 2), -0.85, 0.02, 0.03 * Math.sin(t * 1.6), 0.04, on ? 0 : after); if (!on) { this.rate = 6; this.whip = 6; }
    }
    this.yaw = yaw; this.rot.set(on ? 0 : keys(i, TILT), yaw, roll);
    if (free) { this.pos.set(px, this.y, pz).sub(_v.copy(PIVOT).applyEuler(this.rot)); _w.copy(PIVOT).applyEuler(_e.set(0, yaw, 0)); this.x = px - _w.x; this.y -= PIVOT.y; this.z = pz - _w.z; return; }
    // Chúi quanh giữa thân chứ không quanh gót
    this.x = px; this.y = w.y; this.z = pz; this.pos.set(px, w.y, pz).add(_v.copy(PIVOT).applyEuler(_e.set(0, yaw, 0))).sub(_v.copy(PIVOT).applyEuler(this.rot));
  }
  /** Gọi sau khi tính bước chân: chân nào đang ép theo thân thì về đúng chỗ đó; chân đang bước vòng ra ngoài để bắt chéo mà không quệt chân kia. */
  pin(m: Thu) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    for (let n = 0; n < 4; n++) {
      const k = clamp(this.k[n]), f = m.feet[n], p = this.to[n]; if (this.cross > 0) f.p.x += (n % 2 ? 1 : -1) * this.cross * clamp(f.up * 2.6); if (k <= 0) continue; f.p.lerp(p, k); f.up *= 1 - k; f.turn *= 1 - k;
      if (k > 0.96) { f.x = this.x + p.x * c + p.z * s; f.z = this.z - p.x * s + p.z * c; f.yaw = wrap(this.yaw); }   // thả ra thì bước tiếp từ đúng chỗ đang đặt, không kéo lê về chỗ cũ
    }
    if (this.high > 0) for (const f of m.feet) f.p.y += (this.high * (keys(f.x - this.from + 28, ROCK) - this.root)) / m.size;
    const k = 1 - this.air; m.dy *= k; m.dp *= k; m.dr *= k;
  }
}
