import * as THREE from 'three';
import { Rock } from '../films/rock';
import { ROCKS } from '../films/rockData';
import { Way } from '../films/way';
import type { BossPose } from '../zodiac';
import { clamp, mix, span, type Duoi, type The, type Thu } from './ty_rat_khung';

/**
 * Thân Dần trong phim ra mắt: nấp trên nóc vách sau sân, lướt dọc mép vách, phóng xuống nóc cổng, bật sang vách phải, rồi vồ dài xuống sân và trượt ngang tới chỗ đứng.
 * Lúc nói: rảo ngang trước mặt đội, cào đất, ép mình như lò xo, chồm lên xé ba nhát. Mọi thứ tính thẳng từ giờ phim và phần của câu nói.
 */
/** Giờ phim các mốc. */
export const M = { glide: -1.85, burst: -0.5, jump: 0.35, roof: 0.86, off: 1.14, rock: 1.96, dive: 2.76, land: 3.6, stop: 4.3, stood: 5, hush: 5.87 };
/** Phần của câu nói: chạm vuốt cào đất, ép mình, bật lên, ba nhát xé (phải, trái, hai tay bắt chéo nện xuống). */
export const C = { /* kéo vuốt 0,37 giây, trước là 0,24 (người dùng 2027-01-02: "chậm hơn 1 tí thôi vì nó cào hơi nhanh quá") */ rake: 0.388, raked: 0.482, now: 0.655, spring: 0.768, cut: [0.8, 0.86, 0.925] as const };
/** Cảnh nói dài chừng này giây thật. */ const TALK = 3.94;
/** Nóc cổng (sống mái hẹp 2 m) và mỏm đá phải, đo thật từng nửa mét, cùng kiểu với rockData.ts. */
const PERCHES = [
  { x: 21, y: 50.5, s: 0.5, rows: ['424242424242424242424242424242424242424242000000', '474747474747474747474747474747474746474747000000', '4c4c4c4c4c4c4c4c4c4c4d4c4c4c4c4c4c4c4c4c4c4g0000', '4h4h4t4s4h4h4h4h4h4h4i4h4h4h4h4h4h4s4t4h4h4h4c4g', '4e4d4c4c4c4c4c4c4c4c4d4c4c4c4c4c4c4c4c4d4c4j473z', '4g4c47474747474746474747474747474747474c4g4f4d4b', '4f4b42424242414242424242424242424242424a4g4i4g4f'] },
  { x: 55, y: 36.5, s: 0.5, rows: ['5s606d6g6k6j6j6j6i6h6h6g6f6d6c6a67676666', '5t606d6h6k6j6k6l6k6j6h6h6g6e6c6b67676767', '5t606d6h5t6l6l6m6l6k6j6i6g6f6d6b68686867', '5t606d6g6j6l6m6n6m6l6k6j6h6g6e6d69696968', '5t606d6f6i6k6l6m6m6m6l6j6i6h6g6e6a6a6969', '5l606c6e6h6j6k6m6m6l6l6k6j6i6h6f6b6b6a6a', '5j606c6e6g6h6j6l6l6l6l6k6k6i6h6g6c6b6b6b', '5j606c6e6f6g6i6k6l6m6l6l6k6j6i6h6c6c6c6b', '5j606b6e6f6g6h6j6k6l6m6m6l6k6i6h6d6d6c6c', '5j606b6d6f6g6h6i6j6k6l6m6l6k6j6i6e6d6d6d', '5t5l606b6d6f6g6h6h6i6j6k6l6l6k6i6h6d6c6c', '584r535m666c6f6g6h6h6h6i6j6k6k6j6i6h6g6b', '4a4h4l4s555n6a6d6h6h6h6g6h6h6i6j6j6i6h6g', '3x48494f4k4r575p6c6f6h6g6g6f6g6g6h6i6h6h', '4a4c4d4e4k4p4v5b5m636a6d6g6g6f6f6h6h6i6l'] },
];
/** Cả đường đi theo mặt đá, mặt mái đo thật; dưới sân thì cao 0. */
export const way = new Way([
  { t: -2.9, x: -3.6, y: 55.3 }, { t: M.glide, x: -3.6, y: 55.3, by: 'stay' },
  { t: -1.15, x: -0.4, y: 57.1 }, { t: M.burst, x: 3, y: 57.3 }, { t: -0.08, x: 7.4, y: 57.3 }, { t: 0.14, x: 10.6, y: 57.3 }, { t: M.jump, x: 13.8, y: 57.1 },
  { t: M.roof, x: 26.4, y: 52, h: 6.75, by: 'leap', up: 1.5 }, { t: M.off, x: 28.6, y: 52, h: 6.75 },
  { t: M.rock, x: 59.6, y: 40.2, h: 14.55, by: 'leap', up: 2.6 }, { t: M.dive, x: 59.6, y: 40.2, h: 14.55, by: 'stay' },
  { t: M.land, x: 32.6, y: 45.7, h: 0, by: 'leap', up: 2.6 }, { t: 3.9, x: 28.5, y: 44.7, h: 0 }, { t: M.stop, x: 26, y: 44, h: 0 },
], new Rock([...PERCHES, ...ROCKS.dan]));
type Key = readonly [number, number];
const keys = (i: number, l: readonly Key[]) => { if (i <= l[0][0]) return l[0][1]; for (let n = 1; n < l.length; n++) if (i < l[n][0]) return mix(l[n - 1][1], l[n][1], span(i, l[n - 1][0], l[n][0])); return l[l.length - 1][1]; };
/** Hướng mặt so với hướng đứng cuối: π/2 là nhìn sang phải sân. Đáp mỏm phải bằng ngang thân rồi bước xoay lại trên đá; xoay ngang lúc trượt dưới sân. */
const FACE = { on: 0.2, out: -1.74 };
const TURN: readonly Key[] = [[M.glide - 0.1, 0.72], [-1.3, 1.5], [M.jump, 1.52], [M.roof, 1.52], [M.off, 1.4], [1.36, 1.2], [M.rock - 0.06, FACE.on], [2.06, FACE.on], [2.42, FACE.out], [M.land, -1.77], [M.stop - 0.04, 0]];
/** Bốn lần nhấc chân lúc xoay trên mỏm đá: [nhấc, đặt, hướng đặt tới] của từng chân (trước trái, trước phải, sau trái, sau phải). */
const STEPS: readonly (readonly (readonly [number, number, number])[])[] = [[[2.04, 2.14, -0.7], [2.24, 2.34, FACE.out]], [[2.1, 2.2, -0.95], [2.3, 2.4, FACE.out]], [[2.08, 2.18, -0.8], [2.27, 2.37, FACE.out]], [[2.14, 2.24, -1], [2.33, 2.43, FACE.out]]];
/** Chỗ bốn chân quanh thân lúc đứng trên mỏm đá. */ const STANCE = [[-1.2, -1.75], [1.2, -1.75], [-1.15, 1], [1.15, 1]] as const;
/** Chúi, ngẩng cả thân theo đường bay. */
const TILT: readonly Key[] = [[0.22, 0], [0.38, 0.16], [0.6, -0.1], [M.roof - 0.02, -0.34], [0.98, -0.06], [M.off - 0.02, 0.2], [1.28, 0.42], [1.6, 0.06], [M.rock - 0.03, -0.2], [M.rock + 0.07, 0.04], [2.3, 0], [M.dive - 0.06, 0], [2.84, -0.1], [3, -0.5], [3.4, -0.56], [M.land, -0.3], [3.78, 0]];
const PIVOT = new THREE.Vector3(0, 2.4, 0.4), _v = new THREE.Vector3(), _h = new THREE.Vector3(), _n = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _i = new THREE.Quaternion(), _q = new THREE.Quaternion(), _s = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const up = (v: number, a: number, b: number, c: number, d: number) => span(v, a, b) * (1 - span(v, c, d));

/** Chỗ gốc thân và hướng mặt ở giờ phim `i` (thế giới), chưa kể đoạn đi lại lúc nói. */
export function where(b: { x: number; y: number; z: number; yaw: number }, i: number) { const p = way.at(b, i); return { x: p.x, y: p.y, z: p.z, yaw: b.yaw + keys(i, TURN), air: p.air, leg: p.leg, u: p.u }; }
/** Lúc nói đi ngang sang trái rồi về: lệch ngang (m), và tiến về phía đội. */
export const pace = (s: number) => { const k = span(s, 0.08, 0.31) * (1 - span(s, 0.475, 0.67)); return { x: -2.8 * k, y: -0.9 * k }; };

/** Độ cao đá dưới một bàn chân to: khe nứt, mép vực hẹp hơn bàn chân thì chân gác lên bờ chứ không thụt xuống. */
function tread(b: BossPose, x: number, z: number) { const c = way.under(b, x, z); let top = c, low = c; for (let n = 0; n < 8; n++) { const h = way.under(b, x + 0.45 * Math.cos((n * Math.PI) / 4), z + 0.45 * Math.sin((n * Math.PI) / 4)); top = Math.max(top, h); low = Math.min(low, h); } return c + Math.max(0, top - c - 0.35) - 0.4 * Math.min(0.5, c - low) * (1 - clamp((top - c - 0.45) / 0.4)); }

type Spot = { x: number; y: number; z: number; yaw: number };
export class DanPhim {
  x = 0; y = 0; z = 0; yaw = 0; rate = 9; shake = 0; /** 1: đang bay, thân không nhún theo bước. */ air = 0; /** Đầu và lưng giữ yên lúc rình. */ steady = 0; /** Tàn lửa quanh thân. */ glow = 0;
  /** Còn đi trên nóc vách. */ private rocky: BossPose | null = null;
  readonly rot = _e.clone(); readonly pos = new THREE.Vector3();
  /** Chỗ bốn bàn chân ép theo thân (trước trái, trước phải, sau trái, sau phải) và ép mấy phần. */
  private readonly to = [0, 1, 2, 3].map(() => new THREE.Vector3()); private readonly k = [0, 0, 0, 0];
  /** Chân đang bay theo thân mấy phần; 0: bám chỗ thật trên đá nên không chúi, nghiêng theo thân. */ private readonly loose = [0, 0, 0, 0]; /** Bàn chân ngả theo mặt đá. */ private readonly lean = [0, 1, 2, 3].map(() => new THREE.Quaternion());

  private front(k: number, x: number, y: number, z: number) { this.to[0].set(-x, y, z); this.to[1].set(x, y, z); this.k[0] = this.k[1] = k; }
  private hind(k: number, x: number, y: number, z: number) { this.to[2].set(-x, y, z); this.to[3].set(x, y, z); this.k[2] = this.k[3] = k; }
  /** Ghim chân `n` vào một điểm thế giới, nhấc cao `lift`; đứng yên trên đá dù thân đang đi hay xoay. */
  private plant(n: number, k: number, wx: number, wz: number, lift: number, x: number, z: number, yaw: number) { const s = Math.sin(yaw), c = Math.cos(yaw), dx = wx - x, dz = wz - z; this.to[n].set(dx * c - dz * s, lift, dx * s + dz * c); this.k[n] = k; }
  /** Một cú bay, `u` 0…1: hai chân sau đạp đúng chỗ bật (`off`, thân đã rời đi `gone` m) tới khi duỗi hết, rồi thu về và vươn vuốt trước xuống đón đất. `wide`: dang hai vuốt. */
  private fly(g: The, u: number, wide: number, lift: number, off: Spot, now: Spot, sx: number, sz: number) {
    const gone = Math.hypot(now.x - off.x, now.z - off.z), out = span(u, 0, 0.17) * (1 - span(u, 0.62, 0.97)), down = span(u, 0.66, 0.97), free = span(gone, 1.4, 4.2); this.air = 1;
    g.lg = g.rg = 0; g.lx = mix(0.95 + wide, 1.2, down); g.rx = g.lx + 0.06; g.ly = mix(-0.7 + (0.1 + lift) * out, -1.5, down); g.ry = g.ly + 0.2 * out; g.lz = mix(1.9 + 1.05 * out, 2.1, down); g.rz = g.lz + 0.14 * out;
    g.la = g.ra = mix(-1.1 + 0.5 * wide, -0.5, down); g.lf = g.rf = 0.14; g.lo = g.ro = 0.7; g.y = 2.5; g.z = 1.9; g.pit = 0.04 * out; g.ben = 0.2 * out - 0.2 * down; g.nec = -0.05 - 0.05 * out; g.hp = 0.16 + 0.12 * down; g.lfp = g.rfp = -1.5 * out * free;
    this.loose[2] = this.loose[3] = free; const s = Math.sin(off.yaw), c = Math.cos(off.yaw);
    for (const e of [-1, 1]) { const n = e < 0 ? 2 : 3; this.plant(n, 1, off.x + e * sx * c + sz * s, off.z - e * sx * s + sz * c, off.y - now.y, now.x, now.z, now.yaw); _h.set(e * (0.95 - 0.2 * out), 2.3 * out + 0.35 * down - (e < 0 ? 0.2 * out : 0), mix(1.45, 5, out) - 0.75 * down - (e < 0 ? 0.5 * out : 0)); this.to[n].lerp(_h, free); }
  }
  /** Đặt mọi thứ cho khung này. */
  pose(b: BossPose, t: number, m: Thu, x: { mat: number; tai: number; soc: number }, d: Duoi) {
    const i = b.introT, g = m.goal, w = where(b, i), a = m.phase * Math.PI * 2; this.k.fill(0); this.loose.fill(0); this.rocky = b.boast === undefined && (i < M.jump || (i >= M.roof - 0.03 && i < M.off) || (i >= M.rock - 0.03 && i < M.dive)) ? b : null; this.air = this.shake = this.steady = 0; this.rate = 9; this.glow = 0.66 * span(i, M.land, M.stood); g.jaw = 0.3; g.nyw = g.hy = 0; g.hp = 0.06;
    let px = w.x, pz = w.z, yaw = w.yaw, hop = 0, roll = 0, lash = 0.35, speed = 0.9;
    if (i < M.glide) {
      // Nằm ép trên nóc vách: nhô đầu, mắt loé, rồi thụp xuống
      const peek = up(i, -2.74, -2.48, -2.08, -1.9); g.y = 1.12 + 0.56 * peek; g.pit = -0.1 * (1 - peek); g.nec = -0.5 + 0.6 * peek; g.hp = 0.3 - 0.36 * peek; g.jaw = 0.12; g.hy = 0.1 * Math.sin(i * 2); x.mat = 0.05 + 4.6 * up(i, -2.58, -2.5, -2.14, -2.06); this.steady = 1; lash = 0.1;
    } else if (i < M.jump) {
      // Lướt thấp, đầu giữ yên một tầm, hai vai nhấp nhô; rồi bung sức chạy nước rút, lưng co duỗi theo bước
      const low = 1 - span(i, M.burst - 0.1, M.burst + 0.3), run = m.run, coil = span(i, M.jump - 0.13, M.jump - 0.03); this.steady = low; this.rate = 13; g.y = mix(2.34, 1.98, low) - 0.45 * coil; g.pit = 0.05 * low * Math.sin(a * 2) - 0.1 * coil; g.nec = -0.1 - 0.16 * low; g.hp = 0.14 + 0.14 * low - 0.06 * coil;
      g.crl = 0.13 * Math.sin(a) * low; g.hr = -g.crl * 0.9; g.twi = 0.1 * Math.cos(a) * low; g.hy = -g.twi; g.ben = -0.24 * Math.cos(a - 2.6) * run; g.jaw = 0.1 + 0.32 * (1 - low); x.tai = 0.7 * (1 - low); x.mat = 2.2; lash = mix(0.15, 0.3, low); speed = 1.3; g.lgx = g.rgx = 0.8; g.lfx = g.rfx = 0.65;   // sống đá hẹp: bốn chân đặt gần thẳng hàng
      // Bước cuối: hai chân sau chụm lên trước thân, đặt xuống mép đá, rồi cả thân phóng qua đầu chúng
      const set = span(i, M.jump - 0.27, M.jump - 0.08); if (set > 0) { const o = where(b, M.jump), sn = Math.sin(o.yaw), cs = Math.cos(o.yaw); for (const e of [-1, 1]) this.plant(e < 0 ? 2 : 3, set, o.x + e * 0.75 * cs + 0.7 * sn, o.z - e * 0.75 * sn + 0.7 * cs, 0.5 * Math.sin(Math.PI * set), px, pz, yaw); }
    } else if (i < M.roof) this.fly(g, (i - M.jump) / (M.roof - M.jump), 0.05, 0.1, where(b, M.jump), w, 0.75, 0.7);
    else if (i < M.off) {
      // Hai chân trước đáp sống mái, thân lướt qua, hai chân sau đạp đúng chỗ đó rồi bật đi
      const on = where(b, M.roof), go = where(b, M.off), push = span(i, M.off - 0.09, M.off), come = span(i, M.roof, M.roof + 0.11); g.y = mix(1.9, 1.5, span(i, M.roof, M.roof + 0.1)) + 0.5 * push; g.pit = -0.1 + 0.2 * push; g.nec = -0.06; g.hp = 0.12; g.jaw = 0.4; g.lg = g.rg = 1 - push; g.ben = 0.3 * up(i, M.roof + 0.04, M.roof + 0.14, M.off - 0.1, M.off);
      for (const e of [-1, 1]) { const f = on, s1 = Math.sin(f.yaw), c1 = Math.cos(f.yaw), s2 = Math.sin(go.yaw), c2 = Math.cos(go.yaw); this.plant(e < 0 ? 0 : 1, 1 - push, f.x + e * 0.5 * c1 - 1.95 * s1, f.z - e * 0.5 * s1 - 1.95 * c1, 0.5 * push, px, pz, yaw); this.plant(e < 0 ? 2 : 3, 1, go.x + e * 0.5 * c2 + mix(2.9, 0.95, come) * s2, go.z - e * 0.5 * s2 + mix(2.9, 0.95, come) * c2, 0.35 * (1 - come) + 0.5 * Math.sin(Math.PI * come), px, pz, yaw); }
      this.loose[2] = this.loose[3] = 1 - come; this.air = 0.3; this.shake = 0.5; this.rate = 24;
    }
    else if (i < M.rock) { const u = (i - M.off) / (M.rock - M.off); this.fly(g, u, 0.1, 0.15, where(b, M.off), w, 0.5, 0.95); roll = -0.34 * up(u, 0.16, 0.42, 0.6, 0.9); g.hy = -0.3 * up(u, 0.2, 0.45, 0.6, 0.9); }
    else if (i < M.dive) {
      // Bốn chân cắm xuống mỏm đá, trĩu người, bước xoay về phía sân, rồi ép mình lấy thế; mắt khoá xuống sân, mông lắc
      const hit = span(i, M.rock - 0.02, M.rock + 0.05), dip = hit * (1 - span(i, M.rock + 0.06, M.rock + 0.24)), sunk = span(i, 2.4, M.dive - 0.1), wag = Math.sin((i - M.rock) * 34) * sunk; g.y = 2.2 - 0.34 * dip - 0.72 * sunk; g.z = 1.9 + 0.22 * sunk; g.pit = -0.06 * dip - 0.1 * sunk; g.nec = -0.02 - 0.06 * sunk + 0.34 * hit * (1 - span(i, 2.14, 2.36)); g.hp = 0.06; g.x = 0.1 * wag; g.rol = 0.04 * wag; g.jaw = 0.22; g.lg = g.rg = 1; g.hy = 0.45 * up(i, 2, 2.1, 2.24, 2.4); this.rate = i < M.rock + 0.1 ? 26 : 15; x.mat = 1.5 + 2.6 * sunk; x.tai = sunk; lash = 0.7; speed = 2;
      this.loose[2] = this.loose[3] = 1 - hit;
      for (const [n, [ax, az]] of STANCE.entries()) {
        let a0 = b.yaw + FACE.on, a1 = a0, q = 1, lift = 0; for (const [s0, s1, to] of STEPS[n]) { if (i < s0) break; a0 = a1; a1 = b.yaw + to; q = span(i, s0, s1); lift = 0.42 * Math.sin(Math.PI * clamp((i - s0) / (s1 - s0))); }
        const a = mix(a0, a1, q); this.plant(n, 1, px + ax * Math.cos(a) + az * Math.sin(a), pz - ax * Math.sin(a) + az * Math.cos(a), lift + (n > 1 ? 0.35 * (1 - hit) : 0), px, pz, yaw);
      }
    } else if (i < M.land) {
      // Cú vồ: duỗi hết cỡ về phía máy, hai vuốt xoè ngang mặt, móng chĩa ra
      const u = (i - M.dive) / (M.land - M.dive), bare = up(u, 0.14, 0.34, 0.72, 0.92); this.fly(g, u, 0.3 * up(u, 0.1, 0.32, 0.66, 0.9), 0.1, where(b, M.dive), w, 1.15, 1); g.lx += 0.2 * bare; g.rx += 0.3 * bare; g.ry += 0.18 * bare; g.lz += 0.25 * bare; g.la = g.ra = -0.62; g.lf = g.rf = 0.3 * bare; g.jaw = 0.25 + 0.62 * bare; g.nec = 0.08 * bare; g.hp = 0.2 + 0.12 * bare; g.twi = 0.1 * Math.sin(u * 5); x.mat = 2 + 2 * bare; x.tai = bare; x.soc = 0.02 + 1.3 * bare; roll = 0.12 * Math.sin(u * 4.4); this.rate = 15; lash = 0.12;
    } else if (b.boast === undefined && i < M.stood) {
      // Chạm êm, sụp thấp, xoay ngang trượt đi, bốn vuốt ghì đất; dừng rồi mới ngẩng đầu từ từ
      const j = i - M.land, grip = 1 - span(i, M.stop - 0.05, M.stop + 0.24), deep = span(j, 0, 0.13) * (1 - span(i, M.stop + 0.06, M.stood - 0.04)), head = span(i, M.stop + 0.1, M.stood - 0.04); g.lg = g.rg = span(j, -0.02, 0.06); this.air = 1 - span(j, 0, 0.08);
      g.y = 2.42 - 0.55 * deep; g.z = 1.9 + 0.2 * deep; g.pit = -0.06 * deep; g.nec = mix(-0.14, -0.08, head) + 0.14 * deep; g.hp = mix(0, 0.06, head); g.jaw = mix(0.16, 0.34, head); this.front(grip, 1.85, 0, -2.05); this.hind(grip, 1.7, 0, mix(0.9, 1.75, span(j, 0, 0.16))); roll = 0.13 * up(j, 0.05, 0.2, 0.36, 0.6); this.rate = j < 0.3 ? 22 : 11; this.shake = 0.5 * up(j, 0, 0.02, 0.1, 0.3);
      x.mat = mix(1, 3.2, up(i, M.stop + 0.3, M.stop + 0.48, M.stood, M.stood + 0.4)); lash = 0.5; speed = 1.6;
    }
    // ── Nói: "You walked into my forest. Now bleed!" ──
    const s = b.boast ?? 0, on = b.boast !== undefined;
    /** Còn khom mình sau cú xé cuối, đứng dậy dần trong cảnh hiện tên. */ const after = on ? span(s, C.cut[2], C.cut[2] + 0.03) : i >= M.hush - 0.02 ? 1 - span(i, M.hush + 0.3, 6.75) : 0;
    if (on) {
      const p = pace(s), sn = Math.sin(b.yaw), cs = Math.cos(b.yaw), X = p.x, Y = p.y; px += sn * Y - cs * X; pz += cs * Y + sn * X;
      const side = -0.95 * up(s, 0.06, 0.16, 0.25, 0.36) + 0.85 * up(s, 0.46, 0.53, 0.59, 0.685), prowl = up(s, 0.03, 0.12, 0.6, 0.68); yaw = b.yaw + side; this.steady = prowl; this.rate = 12;
      g.y -= 0.42 * prowl; g.nec -= 0.15 * prowl; g.hp += 0.14 * prowl; g.crl = 0.11 * Math.sin(a) * prowl * m.move; g.twi = 0.06 * Math.cos(a) * m.move * prowl; g.nyw = -0.5 * side; g.hy = -0.46 * side; g.hr = -g.crl + 0.16 * up(s, 0.28, 0.34, 0.43, 0.51); x.mat = 2.4; x.soc = 0.02 + 0.7 * prowl; lash = 0.85 * prowl + 0.2; speed = 2.6;
      // Cào đất: vươn vuốt phải ra, cắm xuống, kéo giật về sát ngực
      const reach = up(s, C.rake - 0.07, C.rake - 0.02, C.raked + 0.03, C.raked + 0.1); if (reach > 0) { const hit = span(s, C.rake - 0.018, C.rake), pull = span(s, C.rake, C.raked); this.to[1].set(mix(1.95, 0.75, pull), 1.15 * (1 - hit) * span(s, C.rake - 0.07, C.rake - 0.03) + 0.5 * span(s, C.raked, C.raked + 0.04), mix(-2.95, -1.25, pull)); this.k[1] = reach; g.y -= 0.16 * hit * reach; g.ru = 0.5 * (1 - hit) * reach; g.z -= 0.22 * (1 - pull) * reach; g.twi += 0.16 * (pull - 0.5) * reach; g.hp -= 0.1 * reach; this.rate = 17; this.steady *= 1 - reach; x.soc += 1.1 * hit * reach; }
      // Ép mình như lò xo, mông rung
      const coil = span(s, C.now - 0.03, C.now + 0.055) * (1 - span(s, C.spring, C.spring + 0.015)), wag = Math.sin(s * TALK * 27) * coil * span(s, 0.69, 0.72); g.y -= 0.8 * coil; g.z += 0.3 * coil; g.pit -= 0.14 * coil; g.nec += 0.12 * coil; g.x = 0.13 * wag; g.rol = 0.05 * wag; x.tai = coil; if (coil > 0) { g.lfz = g.rfz = -1.2; x.mat = 2.4 + 2 * coil; x.soc = 0.02 + 1.6 * coil; }
      // Chồm lên bằng hai chân sau: phải, trái, rồi cả hai bắt chéo nện xuống
      const rear = span(s, C.spring, C.spring + 0.028) * (1 - span(s, C.cut[2] - 0.022, C.cut[2] + 0.004));
      if (rear > 0) {
        this.rate = 27; const late = (c: number) => (s - c) * TALK, blow = (c: number) => span(late(c), -0.055, 0.045), back = (c: number) => span(late(c), 0.06, 0.17), R = blow(C.cut[0]) - back(C.cut[0]), L = blow(C.cut[1]) - back(C.cut[1]), X2 = span(late(C.cut[2]), -0.075, 0.015), r = Math.max(R, X2), l = Math.max(L, X2);
        g.y = mix(g.y, 2.62, rear); g.z = mix(g.z, 1.05, rear); g.pit = mix(g.pit, 1.0 - 0.14 * (R + L) * 0.5, rear); g.ben = 0.3 * rear; g.nec = mix(g.nec, -0.42, rear); g.hp = mix(g.hp, -0.98, rear); g.lg = g.rg = 1 - rear; g.twi = rear * (0.55 * (R - L) * (1 - X2) - 0.2); g.jaw = 0.75; g.lfx = g.rfx = 1.5; g.lfz = 0.25; g.rfz = -0.75;
        g.rx = mix(2.35, -0.55, r); g.ry = mix(1.7, -1.25, r); g.rz = mix(0.25, 2.3, r) + 0.9 * Math.sin(Math.PI * r); g.lx = mix(2.35, -0.45, l); g.ly = mix(1.7, -1.05, l); g.lz = mix(0.25, 2.5, l) + 0.9 * Math.sin(Math.PI * l); g.ra = mix(0.2, -0.75, r); g.la = mix(0.2, -0.75, l); g.lf = g.rf = -0.15; g.lo = g.ro = 1.3;
        hop = 0.35 * up(s, 0.872, 0.898, 0.9, C.cut[2] + 0.004); x.mat = 4; x.soc = 2; x.tai = 1;
      }
    }
    if (after > 0) { g.y -= 0.72 * after; g.z += 0.18 * after; g.pit -= 0.1 * after; g.nec += 0.1 * after; g.hp -= 0.02 * after; g.jaw = mix(g.jaw, 0.5, after); g.lgx = g.rgx = 1.42 + 0.4 * after; g.lgz = g.rgz = 1.75 + 0.3 * after; g.lfx = g.rfx = 1.22 + 0.35 * after; x.mat = mix(x.mat, 3.4, after); x.soc = mix(x.soc, 0.9, after); x.tai = after; lash = Math.max(lash, 0.55 * after); speed = 2; if (on) { this.rate = 24; this.shake = 1.1 * up(s, C.cut[2], C.cut[2] + 0.005, C.cut[2] + 0.02, C.cut[2] + 0.07); } else this.rate = 6; }
    d.put({ p: this.air ? 0.02 : 0.1 + 0.25 * after, c1: 0.06, c2: this.air ? 0.02 : 0.16, y: lash * Math.sin(t * speed * 2.1), s1: 0.1 * lash * Math.sin(t * speed * 2.1 - 0.9), s2: 0.22 * lash * Math.sin(t * speed * 2.1 - 1.8), w: 0.1 });
    this.x = px; this.y = w.y + hop; this.z = pz; this.yaw = yaw; this.rot.set(on ? 0 : keys(i, TILT), yaw, roll);
    // Chúi quanh giữa thân chứ không quanh gót
    this.pos.set(px, this.y, pz).add(_v.copy(PIVOT).applyEuler(_e.set(0, yaw, 0))).sub(_v.copy(PIVOT).applyEuler(this.rot));
  }
  /** Gọi sau khi tính bước chân: chân nào đang ghim thì về đúng chỗ đó trên mặt đá, bàn chân ngả theo đá, không chúi nghiêng theo thân. */
  pin(m: Thu) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), on = this.rocky, far = (x: number, z: number): [number, number] => [this.x + x * c + z * s, this.z - x * s + z * c];
    _i.setFromEuler(this.rot).invert();
    for (let n = 0; n < 4; n++) {
      const k = clamp(this.k[n]), f = m.feet[n], p = this.to[n]; f.p.lerp(p, k); f.up *= 1 - k; f.turn *= 1 - k; const [wx, wz] = far(f.p.x, f.p.z), high = on ? clamp(tread(on, wx, wz) - this.y, -1.3, 1.3) : 0;
      if (k > 0.5) { f.x = wx; f.z = wz; f.yaw = this.yaw; }   // thả ra thì bước tiếp từ đúng chỗ đang đặt, không kéo lê về chỗ cũ
      // Mặt đá nghiêng dưới bàn chân, theo hướng mặt
      const at = (x: number, z: number) => { const [ax, az] = far(f.p.x + x, f.p.z + z); return way.under(on!, ax, az); }, flat = 1 - Math.min(1, f.p.y * 2), dip = 0.55;
      _s.identity(); if (on) { _n.set(at(-dip, 0) - at(dip, 0), 2 * dip, at(0, -dip) - at(0, dip)).normalize(); const a = Math.acos(clamp(_n.y)); _s.setFromUnitVectors(_up, _n); if (a > 0.4) _s.slerp(_q.identity(), 1 - 0.4 / a); _s.slerp(_q.identity(), 1 - Math.max(0, flat)); }
      const q = this.lean[n].copy(_i).multiply(_q.setFromAxisAngle(_up, this.yaw)).multiply(_s), heel = m['heel'][n]; _v.set(wx, this.y + high + f.p.y, wz).sub(this.pos).applyQuaternion(_i).add(_h.copy(heel).applyQuaternion(q)).sub(heel);
      f.p.y += high; f.p.lerp(_v, 1 - this.loose[n]); q.slerp(_q.identity(), this.loose[n]);
    }
    const k = (1 - this.air) * (1 - 0.85 * this.steady); m.dy *= k; m.dp *= k; m.dr *= k;
  }
  /** Gọi sau khi đặt xương: ngả từng bàn chân theo mặt đá dưới nó. */
  lay(m: Thu) {
    const k = m.k, B = k.bone; for (const [n, e] of ['haL', 'haR', 'foL', 'foR'].entries()) {
      const g = n === 0 ? m.q.lg : n === 1 ? m.q.rg : 1, q = _q.identity().slerp(this.lean[n], clamp(g)); if (Math.abs(q.w) > 0.99995) continue; B[e].quaternion.premultiply(q);
      const fi = n ? 'fiR' : 'fiL'; if (n < 2 && B[fi]) { B[fi].position.sub(B[e].position).applyQuaternion(q).add(B[e].position); B[fi].quaternion.premultiply(q); k.tow(fi); } k.tow(e);
    }
  }
}
