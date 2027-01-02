import * as THREE from 'three';
import { Way } from '../films/way';
import type { BossPose } from '../zodiac';
import { clamp, mix, span, wrap, type Duoi, type The, type Thu } from './ty_rat_khung';

/**
 * Thân Tý trong phim ra mắt: nằm trong lòng vách đá bên phải sân, thò hai vuốt xé vách chui ra, bò chúc đầu xuống mặt vách dựng đứng, đạp vách phóng xuống sân, chạy chữ chi rồi chồm tới, trượt xoay mình về chỗ đứng.
 * Lúc nói: dựng hai chân chỉ mặt từng người, rạp xuống gạch bốn đường vuốt như gạch tên trong sổ, rồi giáng cả bàn tay lên như đóng dấu. Mọi thứ tính thẳng từ giờ phim và phần của câu nói.
 */
/** Giờ phim các mốc. */
export const M = { paw: -1.95, paw2: -1.5, burst: -0.95, cling: -0.5, go: -0.22, halt: 0.14, dash: 0.3, kick: 0.86, land: 1.22, cut1: 1.97, cut2: 2.43, jump: 3, fall: 3.62, stop: 4.27, stood: 4.95, hush: 5.8 };
/** Phần của câu nói: ba cú chỉ vuốt, bốn nhát gạch (trái, phải, trái, phải), cú giáng. */
export const C = { rear: 0.1, jab: [0.208, 0.288, 0.366] as const, mark: [0.465, 0.532, 0.6, 0.672] as const, seal: 0.853 };
/** Cảnh nói dài chừng này giây thật. */ const TALK = 3.26;

// ── Mặt vách: phẳng, hơi ngả ra sau (đo ở sân 6, y 27…32, cao 5…13). Hệ trục phim: gốc ở chỗ đứng cuối, x sang phải, y lên, −z vào sâu, lúc đứng cuối quay mặt π. ──
const SPOT = { x: 26, y: 36 }, FOOTX = 53.5, FOOTH = 6.25, LEAN = 0.304, L = Math.hypot(1, LEAN);
/** Dọc mặt vách xuống, và pháp tuyến hướng ra sân. */ const DOWN = new THREE.Vector3(-LEAN / L, -1 / L, 0), OUT = new THREE.Vector3(-1 / L, LEAN / L, 0), DEEP = new THREE.Vector3(0, 0, -1);
/** Hướng của thân lúc bò chúc đầu xuống vách: bụng áp vách, lưng quay ra sân. */
export const WALL = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(DEEP, OUT, DOWN.clone().negate()));
/** Điểm trên mặt vách theo toạ độ sân (sâu `y`, cao `h`), nhô ra `off` mét. */
export const face = (y: number, h: number, off = 0): [number, number, number] => [FOOTX + LEAN * (h - FOOTH) + OUT.x * off, y, h + OUT.y * off];
/** Lỗ nó chui ra. */ export const HOLE = { y: 31.5, h: 10.8, r: 1.95 };
/** Bò trên vách: chạy, khựng lại ngó, rồi lao. Mốc cuối không bao giờ tới, chỉ để giữ đà lúc đạp vách. */
export const crawl = new Way([
  { t: M.go, x: 0, y: 31.4, h: 10.9 }, { t: M.halt, x: 0, y: 30.9, h: 9.4 }, { t: M.dash, x: 0, y: 30.9, h: 9.4, by: 'stay' },
  { t: 0.58, x: 0, y: 29.9, h: 7.95 }, { t: M.kick, x: 0, y: 28.8, h: 6.3 }, { t: 1.1, x: 0, y: 28, h: 4.9 },
]);
/** Dưới sân: lách giữa hai ngôi mộ, cắt chữ chi, chồm, trượt. */
export const way = new Way([
  { t: M.land, x: 46.2, y: 27, h: 0 }, { t: 1.5, x: 42.1, y: 26, h: 0 }, { t: M.cut1, x: 37.6, y: 20.4, h: 0 }, { t: M.cut2, x: 33.1, y: 25.2, h: 0 }, { t: 2.82, x: 29.4, y: 21.1, h: 0 }, { t: M.jump, x: 28.7, y: 22.9, h: 0 },
  { t: M.fall, x: 27.3, y: 31.4, h: 0, by: 'leap', up: 1.75 }, { t: 3.8, x: 26.8, y: 33.7, h: 0 }, { t: M.stop, x: SPOT.x, y: SPOT.y, h: 0 },
]);
/** Cái đuôi dài kéo lê nên thân quay quanh giữa bụng. */ const PIVOT = new THREE.Vector3(0, 2.2, 0.4), HOME = { x: 0, y: 0, z: 0, yaw: Math.PI };
type Key = readonly [number, number];
const keys = (i: number, l: readonly Key[]) => { if (i <= l[0][0]) return l[0][1]; for (let n = 1; n < l.length; n++) if (i < l[n][0]) return mix(l[n - 1][1], l[n][1], span(i, l[n - 1][0], l[n][0])); return l[l.length - 1][1]; };
const up = (v: number, a: number, b: number, c: number, d: number) => span(v, a, b) * (1 - span(v, c, d));
/** Chếch về phía trước sân lúc bò trên vách. */ const TURN: readonly Key[] = [[M.cling, 0], [-0.1, 0.34], [M.halt, 0.2], [M.dash, 0.2], [0.44, 0.68], [0.66, 0.5], [M.kick, 0.36]];
/** Chúi, ngẩng thân dưới sân. */ const TILT: readonly Key[] = [[M.land, -0.24], [M.land + 0.14, 0.02], [1.5, 0], [M.jump - 0.12, 0], [M.jump, 0.1], [3.14, 0.2], [3.4, -0.02], [M.fall - 0.04, -0.3], [M.fall + 0.12, 0]];
/** Hướng thân dưới sân: theo đường chạy, mũi quay sớm hơn chân; trượt thì xoay gần nửa vòng qua bên trái nó. */
const course = (i: number) => { let x = 0, z = 0; for (const d of [-0.05, 0.01, 0.07, 0.12]) { const a = way.spot(clamp(i + d, M.land, M.fall) - 0.01), b = way.spot(clamp(i + d, M.land, M.fall) + 0.01); x += b.x - a.x; z += b.y - a.y; } return Math.atan2(-x, z); };
const END = course(M.fall);
const heading = (i: number) => (i < M.fall ? course(Math.max(i, M.land)) : mix(END, Math.PI, span(i, M.fall - 0.02, M.stop - 0.06)));

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), Y = new THREE.Vector3(0, 1, 0);
/** Gốc thân ở hệ trục phim khi bò trên vách. */
const onWall = (i: number, p: THREE.Vector3, q: THREE.Quaternion) => { const s = crawl.spot(Math.max(i, M.go)), f = face(s.y, s.h); p.set(f[0] - SPOT.x, f[2], SPOT.y - f[1]); q.copy(WALL).multiply(_q1.setFromAxisAngle(Y, keys(i, TURN))); };
/** Gốc thân ở hệ trục phim khi ở dưới sân. `roll`: nghiêng vào khúc cua. */
const onYard = (i: number, p: THREE.Vector3, q: THREE.Quaternion) => {
  const w = way.at(HOME, i), yaw = heading(i), lean = i < M.fall ? clamp(wrap(heading(i + 0.05) - heading(i - 0.05)) * 0.4, -0.24, 0.24) * span(i, M.land, M.land + 0.15) * (1 - span(i, M.jump - 0.1, M.jump)) : 0.2 * up(i, M.fall + 0.06, M.fall + 0.2, M.stop - 0.25, M.stop);
  q.setFromEuler(_e.set(keys(i, TILT), yaw, lean)); _w.copy(PIVOT).applyAxisAngle(Y, yaw); p.set(w.x, w.y, w.z).add(_w).sub(_w.copy(PIVOT).applyQuaternion(q));
};
/** Cú đạp vách: giữa thân bay theo đường cong liền vận tốc ở hai đầu. */
const A0 = new THREE.Vector3(), A1 = new THREE.Vector3(), V0 = new THREE.Vector3(), V1 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion();
const mid = (f: typeof onWall, i: number, o: THREE.Vector3, q: THREE.Quaternion) => { f(i, o, q); return o.add(_v.copy(PIVOT).applyQuaternion(q)); };
mid(onWall, M.kick, A0, Q0); mid(onWall, M.kick - 0.02, _a, _q); V0.subVectors(A0, _a).divideScalar(0.02).multiplyScalar(0.55).addScaledVector(OUT, 8);
mid(onYard, M.land, A1, Q1); mid(onYard, M.land + 0.02, _b, _q); V1.subVectors(_b, A1).divideScalar(0.02); V1.y = -5;
/** Nằm áp bụng vào mặt trong của vách, đầu ngửa lên: hai tay vươn ra là xuyên qua vách. */ const HID = new THREE.Vector3(), QH = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(DEEP, OUT.clone().negate(), DOWN));
/** Trong lòng đá lúc sắp vọt ra, và lúc đã bám vách. */ const IN = new THREE.Vector3(), ON = new THREE.Vector3(), QI = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 2), QW = new THREE.Quaternion();
mid(onWall, M.cling, ON, QW); { const f = face(HOLE.y, HOLE.h); IN.set(f[0] + 4.5 - SPOT.x, f[2] - 0.1, SPOT.y - f[1]); const h = face(HOLE.y, 8.85, 0.85); HID.set(h[0] - SPOT.x, h[2], SPOT.y - h[1]).add(_v.copy(PIVOT).applyQuaternion(QH)); }

/** Chỗ gốc thân và hướng ở giờ phim `i`, hệ trục phim. */
export function stand(i: number, p: THREE.Vector3, q: THREE.Quaternion) {
  if (i < M.cling) {
    if (i < M.burst) { const k = span(i, M.burst - 0.27, M.burst - 0.02); q.slerpQuaternions(QH, QI, k); p.lerpVectors(HID, IN, k).addScaledVector(OUT, -3.2 * Math.sin(Math.PI * k)).sub(_v.copy(PIVOT).applyQuaternion(q)); return; }   // rút tay vào, quay mũi ra cửa
    // Vọt thẳng ra khỏi lỗ nửa thân, rồi gập mình chúc đầu xuống, bụng ập vào vách
    const j = i - M.burst, out = span(j, -0.03, 0.2), fold = span(j, 0.08, 0.38), set = span(j, 0.12, 0.42); q.slerpQuaternions(QI, QW, fold);
    _a.copy(IN); _a.x -= 6.5 * out; _a.lerp(ON, set); _a.x -= 0.9 * up(j, 0.05, 0.2, 0.24, 0.42); p.copy(_a).sub(_v.copy(PIVOT).applyQuaternion(q)); return;
  }
  if (i < M.kick) return onWall(i, p, q);
  if (i < M.land) { const T = M.land - M.kick, u = (i - M.kick) / T, u2 = u * u, u3 = u2 * u; q.slerpQuaternions(Q0, Q1, span(u, -0.05, 1)); p.set(0, 0, 0).addScaledVector(A0, 2 * u3 - 3 * u2 + 1).addScaledVector(V0, (u3 - 2 * u2 + u) * T).addScaledVector(A1, 3 * u2 - 2 * u3).addScaledVector(V1, (u3 - u2) * T).sub(_v.copy(PIVOT).applyQuaternion(q)); return; }
  onYard(i, p, q);
}

/** Lúc nói: tiến về phía đội mấy mét (rạp người tới, rồi lùi dần sau mỗi nhát gạch). */
export const lunge = (s: number) => keys(s, [[0.38, 0], [0.445, 1.9], [0.48, 1.9], [0.52, 1.28], [0.545, 1.28], [0.588, 0.66], [0.612, 0.66], [0.662, 0.04], [0.69, 0.04], [0.8, 0.7], [C.seal, 1.35]]);
/** Nhát gạch thứ `n` so với gốc thân: từ đâu tới đâu (x sang phải của nó, z âm là phía trước). */
const A = { x: 0.35, z: -3.35 }, B = { x: 2.75, z: -2.95 };
/** Vết gạch `n` theo toạ độ trước mặt boss (Reel.near): hai đầu vết. */
export const mark = (n: number) => { const s = n % 2 ? 1 : -1, d = lunge(C.mark[n]); return { x0: s * A.x, y0: d - A.z + 0.35, x1: -s * B.x, y1: d - B.z + 0.35 }; };
/** Chỗ bàn tay giáng xuống. */ export const seal = { x: -0.3, y: lunge(C.seal) + 3.15 };

export class TyPhim {
  rate = 9; shake = 0; /** Đang bay. */ air = 0; /** Mặt đất ở đâu so với gốc thân, để đuôi không nằm lên không khí. */ floor = 0; /** Đang bám vách. */ wall = false; quad = 1; /** Bước nhanh gấp mấy. */ quick = 1;
  readonly p = new THREE.Vector3(); readonly q = new THREE.Quaternion();
  private readonly to = [0, 1, 2, 3].map(() => new THREE.Vector3()); private readonly k = [0, 0, 0, 0]; private was = false; private yaw = 0; private ground = 0; /** Đã rời vách, chân tính theo mặt sân. */ private soil = false;

  private front(k: number, x: number, y: number, z: number) { this.to[0].set(-x, y, z); this.to[1].set(x, y, z); this.k[0] = this.k[1] = k; }
  private hind(k: number, x: number, y: number, z: number, lag = 0) { this.to[2].set(-x, y - lag * 0.15, z - lag * 0.4); this.to[3].set(x, y, z); this.k[2] = this.k[3] = k; }
  /** Một cú bay, `u` 0…1: duỗi hết thân, rồi thu chân sau và vươn vuốt trước đón đất. */
  private fly(g: The, u: number, wide: number, lift: number) {
    const out = span(u, 0, 0.2) * (1 - span(u, 0.62, 0.97)), down = span(u, 0.66, 0.98); this.air = 1;
    g.lg = g.rg = 0; g.lx = mix(1.15 + wide, 1.4, down); g.rx = g.lx + 0.1; g.ly = mix(-0.7 + (0.5 + lift) * out, -1.75, down); g.ry = g.ly + 0.25 * out; g.lz = mix(1.5 + 0.8 * out, 1.7, down); g.rz = g.lz + 0.2 * out;
    g.la = g.ra = mix(-0.5 + 0.3 * wide, -0.5, down); g.lf = g.rf = 0.2; g.lo = g.ro = 0.8; g.y = 2.3; g.z = 1.7; g.ben = 0.14 * out - 0.22 * down; g.nec = 0.1 * out; g.hp = 0.06 + 0.14 * down; g.lfp = g.rfp = -1.3 * out;
    this.hind(span(u, 0, 0.1), 1.1, 1.5 * out + 0.3 * down, mix(1.3, 4, out) - 0.7 * down, out);
  }
  /** Đặt mọi thứ cho khung này. */
  pose(b: BossPose, t: number, m: Thu, x: { mat: number; tai: number; rang: number }, d: Duoi) {
    const i = b.introT, g = m.goal, a = m.phase * Math.PI * 2; this.k.fill(0); this.air = this.shake = 0; this.rate = 10; this.quad = 1; this.quick = 1; this.wall = i >= M.cling && i < M.kick; stand(i, this.p, this.q);
    g.nyw = g.hy = g.hr = 0; g.hp = 0; g.jaw = 0.2; x.rang = 1.2; x.mat = 2.4; let lash = 0.25, speed = 2.2, lift = 0;
    if (i < M.burst) {
      // Trong lòng đá: hai tay đâm xuyên vách, cào xuống bấu mép lỗ rồi giật
      const R = span(i, M.paw - 0.05, M.paw + 0.04), E = span(i, M.paw2 - 0.05, M.paw2 + 0.04), dig = Math.max(0, Math.sin((i - M.paw) * 15)), dig2 = Math.max(0, Math.sin((i - M.paw2) * 17)), rip = span(i, M.burst - 0.4, M.burst - 0.25); this.air = 1; this.rate = 26;
      g.y = 2.35; g.lg = g.rg = 0; g.la = g.ra = -0.5; g.lf = g.rf = -0.2; g.lo = g.ro = 0.7; g.jaw = 0.1;
      g.rx = mix(0.95, 1.5, rip); g.ry = mix(-0.5, -2.35, R); g.rz = mix(0.8, 0.15 - 0.6 * dig, R); g.lx = mix(0.95, 1.5, rip); g.ly = mix(-0.5, -2.35, E); g.lz = mix(0.9, 0.3 - 0.6 * dig2, E);
      this.hind(1, 1.1, 2, 1.3); x.mat = 3.5;
    } else if (i < M.cling) {
      const j = i - M.burst, grab = span(j, 0.16, 0.36), bare = 1 - span(j, 0.26, 0.45); this.air = 1 - grab; this.rate = 24; g.lg = g.rg = grab; g.lx = g.rx = 1.9; g.ly = g.ry = 0.5 * bare; g.lz = g.rz = 2; g.la = g.ra = -0.5; g.lf = g.rf = 0.2; g.jaw = 0.3 + 0.6 * bare; g.nec = 0.2; g.hp = 0.15; g.y = mix(2.3, 1.75, grab);
      this.front(grab, 1.7, 0, -2.1); this.hind(1, 1.35, 1.2 * (1 - span(j, 0.2, 0.4)), mix(3.2, 1.3, span(j, 0.1, 0.4)), 1 - grab); x.rang = 3; x.mat = 4; this.shake = 0.8 * bare; lash = 0.8;
    } else if (i < M.kick) {
      // Bò vách: thân ép sát, lưng uốn theo bước; lúc khựng lại thì ngóc đầu ngó xuống sân
      const look = up(i, M.cling - 0.04, M.cling + 0.1, M.go - 0.06, M.go + 0.04) + up(i, M.halt - 0.02, M.halt + 0.06, M.dash - 0.05, M.dash + 0.03), coil = span(i, M.kick - 0.1, M.kick - 0.02), go = m.move; this.rate = 18; this.quick = 3; g.y = 1.72 - 0.4 * coil; g.lo = g.ro = 1.5; g.lgz = g.rgz = 1.85; g.lfx = g.rfx = 1.5; g.lgx = g.rgx = 1.6; g.lfz = g.rfz = -1.2;
      g.crl = 0.17 * Math.sin(a) * go; g.yaw = -0.1 * Math.sin(a) * go; g.ben = -0.06; g.nec = 0.12 + 0.34 * look - 0.1 * go; g.hp = 0.05 + 0.36 * look; g.hy = 0.5 * look * Math.sin(i * 5); g.hr = -g.crl + 0.3 * look * (i > 0 ? 1 : -1); g.jaw = 0.25 + 0.3 * look; x.tai = 0.7 * look; x.rang = 1.6; x.mat = 3 + 1.5 * look; lash = 0.5; speed = 5;
    } else if (i < M.land) { const u = (i - M.kick) / (M.land - M.kick); this.fly(g, u, 0.4, 0.1); g.jaw = 0.5; this.rate = 20; x.rang = 2; lash = 0.1; }
    else if (i < M.jump) {
      // Chạy rạp sát đất, cổ vươn thẳng, lưng co duỗi; sắp chồm thì thu mình
      const hit = up(i, M.land - 0.04, M.land + 0.03, M.land + 0.05, M.land + 0.2), coil = span(i, M.jump - 0.13, M.jump - 0.03), run = m.run; this.air = 1 - span(i, M.land, M.land + 0.06); this.rate = 17; this.quick = 1.9; g.y = 1.9 - 0.35 * hit - 0.4 * coil; g.pit = -0.02; g.nec = 0.04 + 0.06 * coil + 0.2 * hit; g.hp = 0.12 + 0.16 * hit; g.lo = g.ro = 1.3; g.lgz = g.rgz = 1.75; g.lfx = g.rfx = 1.35;
      g.ben = -0.16 * Math.cos(a - 2.6) * run; g.crl = 0.1 * Math.sin(a) + 0.12 * wrap(heading(i + 0.06) - heading(i - 0.06)); g.hr = -0.6 * g.crl; g.jaw = 0.35 + 0.12 * Math.sin(a * 2); x.tai = 0.7; x.rang = 2; x.mat = 3.4; lash = 0.6; speed = 6;
      if (hit > 0) { this.k[2] = this.k[3] = 1 - span(i, M.land, M.land + 0.07); this.hind(this.k[2], 1.3, 0.1, 0.9); }
    } else if (i < M.fall) {
      // Cú chồm: dang hai vuốt, há hết hàm, răng loá
      const u = (i - M.jump) / (M.fall - M.jump), bare = up(u, 0.08, 0.3, 0.7, 0.94); this.fly(g, u, 0.75 * up(u, 0.06, 0.3, 0.64, 0.92), 0.25); this.rate = 16; g.lx += 0.15 * bare; g.rx += 0.3 * bare; g.ry += 0.45 * bare; g.rz -= 0.2 * bare; g.la = g.ra = -0.25; g.lf = g.rf = 0.05 - 0.3 * bare; g.jaw = 0.3 + 0.66 * bare; g.nec = -0.14 * bare; g.hp = 0.1 - 0.3 * bare; g.hr = 0.12 * Math.sin(u * 5); g.twi = 0.14 * Math.sin(u * 4); x.tai = bare; x.rang = 1.6 + 2.2 * bare; x.mat = 3 + 1.6 * bare; lash = 0.15;
    } else if (b.boast === undefined && i < M.stood) {
      // Sụp thấp, bốn vuốt ghì đất, xoay mình trượt; dừng, im một nhịp, lưng gù dựng lên trước, cái đầu ngóc lên sau cùng
      const j = i - M.fall, grip = 1 - span(i, M.stop - 0.04, M.stop + 0.2), deep = span(j, 0, 0.12) * (1 - span(i, M.stop + 0.08, M.stood - 0.1)), hump = up(i, M.stop + 0.02, M.stop + 0.28, M.stood - 0.24, M.stood), head = span(i, M.stop + 0.3, M.stood - 0.08); this.air = 1 - span(j, 0, 0.07); g.lg = g.rg = span(j, -0.02, 0.06); g.lo = g.ro = mix(1, 0.35, span(i, M.stop, M.stood));
      g.y = 2.35 - 0.75 * deep + 0.16 * hump; g.ben = -0.12 * deep - 0.3 * hump; g.pit = 0.1 * hump; g.nec = 0.04 + 0.1 * deep - 0.09 * hump; g.hp = 0.2 * deep - 0.07 * hump * (1 - head) + 0.2 * up(i, M.stood - 0.3, M.stood - 0.18, M.stood - 0.1, M.stood + 0.1); g.crl = -0.16 * up(j, 0.02, 0.16, 0.4, 0.62); g.nyw = 0.3 * up(j, 0.05, 0.2, 0.42, 0.7);
      this.front(grip, 1.85, 0, -2.1); this.hind(grip, 1.65, 0, mix(0.7, 1.55, span(j, 0, 0.16))); this.rate = j < 0.3 ? 22 : 10; this.shake = 0.5 * up(j, 0, 0.02, 0.1, 0.3); g.jaw = mix(0.4, 0.2, span(j, 0, 0.4)) + 0.05 * Math.sin(i * 40) * head * hump; g.hr = 0.22 * hump * (1 - head); x.tai = 0.5 * deep; x.mat = 2.4 + 2 * head; x.rang = 1.8; lash = 0.7;
    }
    // ── Nói: "Your names are in my book of the dead!" ──
    const s = b.boast ?? 0, on = b.boast !== undefined, done = on ? span(s, C.seal, C.seal + 0.02) : i >= M.hush - 0.02 ? 1 - span(i, 6.35, 7.2) : 0;
    if (on) {
      this.rate = 13; x.mat = 2.6; const sniff = up(s, 0, 0.02, 0.05, 0.085); g.nec -= 0.16 * sniff; g.hp += 0.1 * Math.sin(s * TALK * 42) * sniff + 0.14 * sniff; lash = 0.9; speed = 2.6; lift = lunge(s); for (const c of C.jab) lift += 0.45 * up((s - c) * TALK, -0.1, 0, 0.05, 0.16);
      const crouch = up(s, 0.045, 0.09, 0.1, 0.13); g.y -= 0.4 * crouch; g.z += 0.15 * crouch;
      const rear = up(s, C.rear, 0.17, 0.392, 0.438);
      if (rear > 0) {
        // Dựng đứng trên hai chân sau, tay trái co trước ngực, vuốt phải đâm vào mặt từng người: trái, giữa, phải
        this.rate = mix(20, 36, span(s, 0.15, 0.18)); const jab = (n: number) => { const c = (s - C.jab[n]) * TALK; return span(c, -0.085, -0.015) * (1 - span(c, 0.06, 0.135)); }, J = jab(0) + jab(1) + jab(2), side = keys(s, [[0.18, 0.62], [0.228, 0.62], [0.265, -0.02], [0.308, -0.02], [0.343, -0.62]]);
        g.y = mix(g.y, 2.5, rear); g.z = mix(g.z, 0.8, rear); g.pit = mix(g.pit, 0.92 - 0.14 * J, rear); g.ben = (0.36 - 0.1 * J) * rear; g.nec = mix(g.nec, -0.06, rear); g.hp = mix(g.hp, -1.12 + 0.14 * J, rear); g.lg = g.rg = 1 - rear; g.lfx = g.rfx = 1.45; g.lfz = mix(-1.25, 0.3, rear); g.rfz = mix(-1.25, -0.6, rear); g.jaw = 0.3 + 0.4 * J;
        g.twi = rear * (0.45 * side + 0.3 * J); g.nyw = 0.25 * side * rear; g.hy = 0.42 * side * rear; g.hr = -0.14 * side * rear;
        g.rx = mix(2, 0.75 - 0.8 * side, J); g.ry = mix(0.35, -0.62, J); g.rz = mix(-0.1, 2.9, J); g.ra = mix(0.5, -0.1, J); g.rf = mix(0.5, -0.15, J); g.ro = mix(1.6, 1, J); g.lx = 1.75; g.ly = -1.35; g.lz = 0.95; g.la = 0.25; g.lf = 0.4; g.lo = 1.4; x.tai = 0.6 * rear; x.mat = 3.4; x.rang = 1.6 + J;
      }
      // Rạp xuống, tay này chống thì tay kia quét ngang một đường
      const write = up(s, 0.405, 0.446, 0.7, 0.76);
      if (write > 0) {
        this.rate = mix(this.rate, 20, write); g.lo = g.ro = mix(g.lo, 2.6, write); g.y -= 0.58 * write; g.z -= 0.35 * write; g.pit -= 0.1 * write; g.nec = mix(g.nec, 0.1, write); g.hp = mix(g.hp, 0.02, write);
        for (let n = 0; n < 2; n++) this.hand(n as 0 | 1, s, write);
        for (let n = 0; n < 4; n++) { const e = n % 2 ? 1 : -1, w = (s - C.mark[n]) * TALK, pull = span(w, -0.02, 0.14) * (1 - span(w, 0.16, 0.3)), load = up(w, -0.17, -0.07, -0.03, 0.05); g.twi += write * e * (0.22 * load - 0.3 * pull); g.x += write * e * (0.3 * pull - 0.12 * load); g.rol -= write * e * 0.07 * pull; g.hy += write * e * (0.2 * load - 0.4 * pull); g.hr += write * e * 0.16 * pull; g.hp -= 0.12 * pull * write; g.jaw = Math.max(g.jaw, 0.2 + 0.35 * pull); }
        x.mat = 3.6; x.rang = 1.8; lash = 1.3; speed = 3.4;
      }
      // Giơ bàn tay lên tới đỉnh, giữ một nhịp, giáng xuống
      const raise = span(s, 0.695, 0.78) * (1 - span(s, C.seal - 0.034, C.seal - 0.004)), press = span(s, 0.695, 0.77);
      if (press > 0) {
        const fall = span(s, C.seal - 0.042, C.seal - 0.006); this.rate = mix(24, 36, fall); g.y = mix(g.y, mix(2.5, 1.62, fall), press); g.z = mix(g.z, mix(0.85, 1.25, fall), press); g.pit = mix(g.pit, mix(0.82, -0.14, fall), press); g.ben = mix(0.34, -0.04, fall) * press; g.nec = mix(g.nec, mix(-0.1, 0.14, fall), press); g.hp = mix(g.hp, mix(-1.05, 0.02, fall), press); g.twi = press * mix(-0.34, 0.24, fall); g.lfx = g.rfx = 1.45; g.lfz = mix(-1.25, 0.3, raise); g.rfz = mix(-1.25, -0.6, raise); g.hr = 0.2 * raise; g.jaw = 0.35 + 0.4 * raise;
        this.to[0].set(-1.75, 0, -2.75); this.k[0] = span(s, C.seal - 0.03, C.seal); g.lg = g.rg = 1 - raise; g.lx = 2.3; g.ly = mix(-0.45, -1, fall); g.lz = 1.3; g.la = -0.3; g.lf = -0.25; g.lo = 1.4; g.rx = mix(2.75, 1.3, fall); g.ry = mix(2, -0.6, fall); g.rz = mix(0.3, 2.4, fall) + 0.5 * Math.sin(Math.PI * fall); g.ra = mix(0.3, -0.3, fall); g.rf = mix(-0.35, -0.1, fall); g.ro = 1.5; this.to[1].set(0.3, 0, -3.1); this.k[1] = span(s, C.seal - 0.03, C.seal); x.tai = 0.8; x.mat = 4.2; x.rang = 2.6;
      }
    }
    if (done > 0) {
      // Đè tay lên dấu, nghiêng đầu nhe răng nhìn cả đội; hết cảnh hiện tên thì lùi về thế thủ
      lift = on ? lift : lunge(1) * (1 - span(i, 6.3, 7.1)); g.y = mix(g.y, 1.66, done); g.z = mix(g.z, 1.25, done); g.pit = mix(g.pit, -0.12, done); g.nec = mix(g.nec, 0.2, done); g.hp = mix(g.hp, 0.06, done); g.hr = mix(g.hr, 0.34, done); g.hy = mix(g.hy, 0.08, done); g.twi = mix(g.twi, 0.14, done); g.jaw = mix(g.jaw, 0.42, done); g.lg = g.rg = 1;
      const hold = on ? 1 : 1 - span(i, 6.25, 6.45); this.to[0].set(-1.75, 0, -2.75); this.to[1].set(0.3, 0, -3.1); this.k[0] = Math.max(this.k[0], hold); this.k[1] = Math.max(this.k[1], hold); x.tai = mix(x.tai, -0.25, done); x.mat = mix(x.mat, 4, done); x.rang = mix(1.2, 2.6, done); lash = mix(lash, 1.4, done); speed = 2.8; this.rate = on ? 24 : 6; if (on) this.shake = 1.1 * up(s, C.seal, C.seal + 0.004, C.seal + 0.02, C.seal + 0.07);
    }
    // Đuôi: bay và chạy thì kéo thẳng sau mông, đứng thì vắt trên lưng, quất theo nhịp
    const fast = i < M.fall ? 1 : 1 - span(i, M.stop - 0.1, M.stood - 0.1), w1 = lash * Math.sin(t * speed * 2), w2 = lash * Math.sin(t * speed * 2 - 1.1), w3 = lash * Math.sin(t * speed * 2 - 2.1), drift = up(i, M.fall, M.fall + 0.15, M.stop - 0.15, M.stop + 0.1);
    d.put({ p: mix(0.31, 0.2, fast), c1: mix(0.183, 0.035, fast), c2: mix(-0.21, -0.02, fast), y: 0.05 * (1 - fast) + 0.35 * w1 - 0.5 * drift, s1: mix(0.26, 0, fast) + 0.07 * w2 - 0.06 * drift, s2: mix(0.414, 0, fast) + 0.12 * w3, w: 0.07 });
    if (i < M.burst - 0.1) d.put({ p: 2.2, c1: 0.02, c2: 0.02, y: 0, s1: 0, s2: 0, w: 0.03 });   // đuôi cuộn vào lòng đá, không thò xuống miệng hang
    if (lift) { const f = heading(9); this.p.x -= Math.sin(f) * lift; this.p.z -= Math.cos(f) * lift; }
    // Sang hệ trục trận: xoay cả phim theo hướng đứng cuối của boss
    this.floor = this.wall ? 0 : i < M.cling ? -4 : Math.min(0, -this.p.y);
    const turn = b.yaw - Math.PI; this.p.applyAxisAngle(Y, turn); this.p.x += b.x; this.p.y += b.y; this.p.z += b.z; this.ground = b.y; this.q.premultiply(_q.setFromAxisAngle(Y, turn)); this.yaw = i < M.kick ? b.yaw - Math.PI / 2 : turn + heading(i); this.soil = i >= M.kick;
  }
  /** Bàn tay `n` (0 trái, 1 phải) lúc gạch tên: nhấc, vòng vào giữa, cắm xuống, quét ra ngoài, chống đất chờ tay kia. */
  private hand(n: 0 | 1, s: number, write: number) {
    const e = n ? 1 : -1, c0 = C.mark[n], c1 = C.mark[n + 2], c = s < (c0 + c1) / 2 - 0.03 ? c0 : c1, w = (s - c) * TALK, air = span(w, -0.2, -0.1), cut = span(w, -0.005, 0.13), rest = { x: n && c === c0 ? 1.7 : B.x, z: n && c === c0 ? -2.5 : B.z }, v = this.to[n];
    if (w < 0) { const k = span(w, -0.2, -0.05); v.set(e * mix(rest.x, -A.x, k), 1.5 * air * (1 - span(w, -0.06, 0)), mix(rest.z, A.z, k) + 0.5 * air * (1 - span(w, -0.06, 0))); } else v.set(e * mix(-A.x, B.x, cut), 0, mix(A.z, B.z, cut) - 0.45 * Math.sin(Math.PI * cut));
    this.k[n] = write;
  }
  /** Cho chân bước theo thân: trên vách thì bước trên mặt vách, dưới sân thì bước trên sân. */
  walk(m: Thu, i: number, dt: number) {
    if (this.wall !== this.was) m.snap(); this.was = this.wall;
    if (this.wall) { const s = crawl.spot(Math.max(i, M.go)); m.steps(s.y - 30, ((s.h - 10) * L), keys(i, TURN), dt * this.quick, 1); } else m.steps(this.p.x, this.p.z, this.yaw, dt * this.quick, this.quad);
  }
  /** Gọi sau khi tính bước chân: chân nào đang ép theo thân thì về đúng chỗ đó. */
  pin(m: Thu) {
    const wall = this.wall, c = Math.cos(this.yaw), s = Math.sin(this.yaw), flat = this.soil ? 1 - this.air : 0, rise = _w.set(0, 1, 0).applyQuaternion(this.q).y;
    for (let n = 0; n < 4; n++) {
      const k = clamp(this.k[n]), f = m.feet[n], p = this.to[n]; if (k <= 0) continue;
      // Thân nghiêng thì bàn chân vẫn sát đất
      if (flat > 0) p.y += (flat * (this.ground - this.p.y - _v.set(p.x, 0, p.z).applyQuaternion(this.q).y)) / rise;
      f.p.lerp(p, k); f.up *= 1 - k; f.turn *= 1 - k;
      if (k > 0.5 && !wall) { f.x = this.p.x + p.x * c + p.z * s; f.z = this.p.z - p.x * s + p.z * c; f.yaw = this.yaw; }   // thả ra thì bước tiếp từ đúng chỗ đang đặt
    }
    const k = 1 - this.air; m.dy *= k; m.dp *= k; m.dr *= k;
  }
}
