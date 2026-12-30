import * as THREE from 'three';
import { singing, type Voice } from '../mouth';
import type { BossPose, BossView } from '../zodiac';
import { clamp, Duoi, Hinh, hon, mix, nhip, quay, SIDES, So, span, thong, Thu, vai, type Khung, type The } from './ty_rat_khung';
import { MaoFx } from './mao_fx';
import { FOOT, HAND, maoBong, maoHinh, TAIL } from './mao_hinh';

/** Tư thế chuẩn: mèo rình bốn chân (pha 1, 2), đứng thẳng mặc giáp váy (pha 3). */
const QUAD: Partial<The> = { y: 2.6, z: 2.25, pit: 0.02, ben: 0, nec: 0.02, hp: -0.21, lg: 1, rg: 1, la: 0, ra: 0, lgx: 1.12, rgx: 1.12, lgz: 1.2, rgz: 1.2, lfx: 1.02, rfx: 1.02, lfz: -1.8, rfz: -1.8, lo: 0.3, ro: 0.3, lf: 0, rf: 0, lx: 1.3, rx: 1.3, ly: -1.3, ry: -1.3, lz: 1.2, rz: 1.2 };
const UP3: Partial<The> = { y: 2.53, z: 0.66, pit: 1.0, ben: 0.34, nec: -0.34, hp: -1.29, lg: 0, rg: 0, la: -1.11, ra: -0.97, lf: -0.15, rf: -0.08, lx: 2.61, ly: -0.4, lz: 0.69, rx: 1.83, ry: -0.87, rz: 2.16, lo: 1.1, ro: 1.0, lfx: 1.15, rfx: 1.2, lfz: 0.4, rfz: -0.5 };
const NAMES = Object.keys(UP3) as (keyof The)[];
const _w = new THREE.Vector3();
type Bai = { p: number; c1: number; c2: number; y: number; s1: number; s2: number; w: number };

/** Bản sao trăng: từ trên cao rơi xuống vòng của nó, chỉ bản thật có bóng đen dưới đất. */
class Bong {
  readonly k: Khung; readonly m: Thu; readonly d: Duoi; on = false;
  constructor(mat: THREE.Material) { this.k = maoBong().twin({ layers: ['than'], mat }); this.m = new Thu(this.k, HAND, FOOT, QUAD); this.d = new Duoi(this.k, 'a', TAIL, 'hips', () => 0.35, { p: 0.7, c1: 0.2, c2: 0.1, w: 0.1 }); this.hide(); }
  /** `fall` 0 còn trên trời … 1 đã đáp. */
  update(root: THREE.Object3D, g: { x: number; z: number; yaw: number }, y: number, fall: number, t: number, dt: number) {
    if (!this.on) { this.m.snap(); this.on = true; } const { m, k } = this, dx = g.x - root.position.x, dz = g.z - root.position.z, c = Math.cos(root.rotation.y), s = Math.sin(root.rotation.y), up = 1 - fall, q = m.goal;
    k.show('than', true); k.root.position.set(dx * c - dz * s, y - root.position.y, dx * s + dz * c); k.root.rotation.y = g.yaw - root.rotation.y;
    q.y = up > 0.02 ? 2.6 : 2.15; q.pit = up > 0.02 ? -0.35 : -0.05; q.hp = 0.15; q.jaw = 0.35; q.lg = q.rg = up > 0.02 ? 0 : 1; q.lx = q.rx = 0.9; q.ly = q.ry = -0.9; q.lz = q.rz = 2.0; m.blend(16, dt); m.steps(g.x, g.z, g.yaw, dt, 1); m.sway(t, 1); m.solve(up * 6.5); this.d.update(0, t, up * 5);
  }
  hide() { this.on = false; this.k.show('than', false); }
}

class MaoView extends Hinh implements BossView {
  readonly k: Khung = maoHinh();
  private readonly fx = new MaoFx(this.k);
  readonly m = new Thu(this.k, HAND, FOOT, QUAD, { lift: 0.55, side: 1 });
  readonly d = [new Duoi(this.k, 'a', TAIL, 'hips', () => 0.36), new Duoi(this.k, 'b', TAIL, 'hips', () => 0.36)];
  /** bon: hạ xuống bốn chân (pha 3); tai: tai cụp; ch: chuông lắc; go: gương cỡ, gn: hai gương lớn dồn ra trước; tr: đĩa trăng cao thêm, tc: cỡ đĩa; nut: nút thắt nâng lên vai; den: thân chìm trong bóng tối. */
  readonly e = new So({ bon: 0, tai: 0, ch: 0.12, go: 0, gn: 0, tr: 0, tc: 1, nut: 0, mat: 1.4, kinh: 1, th: 1.1, den: 1 });
  private readonly bong: Bong[]; private readonly lui = { x: 0, z: 0, px: 0, pz: 0, k: 0, on: false };
  constructor() { super(); this.root = this.k.root; const mat = hon(0x7a3cf0, 0.3); this.bong = [0, 1, 2].map(() => new Bong(mat)); for (const g of this.bong) this.root.add(g.k.root); this.reset(); }
  reset() { super.reset(); this.m.snap(); this.e.home(); this.e.snap(); this.m.move = this.m.run = this.m.phase = 0; this.lui.on = false; this.lui.k = 0; for (const g of this.bong) g.hide(); }
  /** Đặt hai đuôi đối xứng: `o` tính cho đuôi trái, đuôi phải lật hướng ngang. */
  private tails(o: Partial<Bai>, r: Partial<Bai> = o) { this.d[0].put(o); const q = this.d[1]; q.put(r); q.e.goal.y = -(r.y ?? 0); q.e.goal.s1 = -(r.s1 ?? 0); q.e.goal.s2 = -(r.s2 ?? 0); }
  update(b: BossPose, t: number, dt: number, _floorAt?: unknown, voice?: Voice | null) {
    dt = clamp(dt, 0, 0.1); const ph = this.begin(b, t, dt), { m, e, k } = this, g = m.goal, x = e.goal, B = k.bone, el = t - b.at, st = b.state, a = b.action, { up, hit } = nhip(b, t);
    const act = st === 'warn' || st === 'active' || st === 'recover', three = ph === 2; let rate = 8, shake = 0, air = 0, back = 0, tr = 5, eyes = 1;
    e.home(); x.bon = act && (a === 'A' || a === 'B') ? 1 : 0; x.go = ph === 1 ? this.m2 : 0;
    const stand = this.m3 * (1 - clamp(e.q.bon)), two = stand > 0.5;
    m.put(QUAD); if (stand > 0) for (const n of NAMES) g[n] = mix(g[n], UP3[n]!, stand);
    // Pha 2 vươn ngực, ngẩng cao hẳn so với pha 1 (vừa hộp đầu của pha).
    const tall = this.m2 * (1 - this.m3); if (tall > 0) { g.pit += 0.172 * tall; g.ben += 0.06 * tall; g.nec += 0.665 * tall; g.hp -= 0.92 * tall; g.y -= 0.18 * tall; g.lgz = g.rgz = mix(g.lgz, 0.8, tall); }
    g.jaw = 0.012 + 0.24 * stand; g.hy = g.hr = g.nyw = g.twi = g.crl = g.rol = g.yaw = g.x = g.lfy = g.rfy = g.lfp = g.rfp = g.lu = g.ru = 0; g.lb = g.rb = g.lc = g.rc = 0;
    // Pha 1: đuôi trái vung như kiếm, đuôi phải cuộn kín sát hông. Pha 2: tách đôi. Pha 3: hai lưỡi trăng vòng trên đầu.
    const sw = Math.sin(t * 1.1);
    if (ph === 0) this.tails(
      { p: 0.017, c1: 0.24, c2: 0.394 + 0.046 * sw, y: -1.45 + 0.22 * sw, s1: 0.04, s2: 0.04 * sw, w: 0.109 },
      { p: 0.12, c1: 0.48, c2: 0.67, y: -0.48, s1: 0.033, s2: 0.065, w: 0.035 });
    else if (ph === 1) {
      const u = this.m2;
      this.tails({ p: 0.19, c1: 0.218, c2: 0.427, y: -1.22, s1: 0.055, s2: 0.047 * sw, w: 0.093 },
        { p: 0.1, c1: mix(0.48, 0.22, u), c2: mix(0.67, 0.44, u), y: mix(-0.48, -1.2, u), s1: 0.04, s2: -0.045 * sw, w: 0.12 });
    } else this.arch();
    const see = m.aim(b, b.yaw, 1.05); if (st !== 'dead' && st !== 'exposed' && st !== 'intro') { g.nyw = see * 0.42; g.hy = see * 0.5; if (two) g.twi = see * 0.15; }
    if (st === 'ready' || st === 'track') { const tilt = Math.max(0, Math.sin(t * 0.7) - 0.6) * 0.5; g.hr = tilt * 0.54; g.twi += 0.17 * stand; g.hy -= 0.17 * stand; }

    if (st === 'intro') {
      // Mở mắt, nhún lấy đà, phóng từ cổng xuống sân. Vung chân trước đúng nhịp cắt cảnh.
      const i = b.introT, coil = span(i, 1.18, 1.68), leap = span(i, 1.68, 2.61);
      const land = span(i, 2.37, 2.66) - span(i, 2.73, 3.43);
      const stalk = 1 - span(i, 1.76, 2.08), watch = span(i, 3.08, 3.8) - span(i, 4.17, 4.74);
      const lift = span(i, 4.35, 4.95), strike = span(i, 4.96, 5.33);
      const paw = lift - span(i, 5.36, 5.8), roar = span(i, 4.68, 5.06) - span(i, 5.5, 6.1);
      const settle = span(i, 5.38, 5.79) - span(i, 5.91, 6.97);
      rate = 17; back = 4.6 * (1 - leap);
      air = Math.sin(Math.PI * leap) * 1.26;
      eyes = span(i, 0.16, 0.55);
      x.den = 0.046 + 0.954 * span(i, 0.51, 2.51);
      x.mat = 1.12 + 0.72 * (1 - span(i, 0.98, 1.72)) + 0.76 * roar;
      g.y -= (0.19 + 0.4 * coil) * stalk + 0.46 * land + 0.28 * settle;
      g.pit += -0.067 * stalk - 0.07 * land + 0.143 * roar - 0.047 * settle;
      g.hp += 0.113 * stalk + 0.16 * land + 0.086 * roar + 0.08 * settle;
      g.nec += 0.084 * watch - 0.09 * settle; g.hy = 0.38 * watch - 0.13 * paw;
      g.hr = 0.106 * watch - 0.09 * paw; g.twi = (-0.28 + strike * 0.56) * paw;
      g.rg = 1 - paw; g.rx = 2.53 - 3.66 * strike; g.ry = 0.51 - 1.89 * strike; g.rz = 1.44 + 1.21 * strike;
      g.ra = -1.33 * paw; g.rf = 0.12 * paw; g.jaw += 0.77 * roar; x.tai = 0.76 * roar + land * 0.48;
      x.ch = 0.1 + 0.74 * land + 0.28 * watch + 0.64 * roar;
      shake = 0.32 * roar;
    } else if (st === 'warn' || st === 'track' || st === 'select') {
      const w = st === 'warn' ? up : 0.15 * span(el, 0, 0.5); x.mat = 1.4 + 1.2 * w;
      if (a === 'A') { x.tai = w; g.y -= 0.35 * w; g.z += 0.35 * w; g.pit = 0.12 * w; g.rg = 1 - w; g.rx = 2.1; g.ry = 0.55 * w; g.rz = 0.7; g.twi = -0.3 * w; g.rf = 0.15; g.jaw = 0.35 * w; g.hp += 0.05 * w; g.rol = 0.06 * w; }
      else if (a === 'D') { x.ch = 0.15 + 1.05 * w; g.pit += (two ? 0.05 : 0.26) * w; g.y -= (two ? 0.05 : 0.4) * w; g.nec += 0.2 * w; g.hp += (two ? 0.1 : -0.1) * w; g.lfz = two ? g.lfz : mix(-1.8, -1, w); g.rfz = two ? g.rfz : mix(-1.8, -1, w); g.jaw = 0.12; }
      else if (a === 'B') { g.y -= 0.75 * w; g.pit = -0.12 * w; g.nec = -0.1; g.hp = 0.12; x.tai = w; x.kinh = 1 + 1.4 * w; x.mat = 1.4 + 2 * w; }
      else if (a === 'E') { x.go = Math.max(x.go, w); x.gn = w; x.kinh = 1 + 1.6 * w; g.jaw = 0.25 * w; if (!two) { g.pit = 0.1 * w; g.nec += 0.2 * w; } else { g.lx = g.rx = 2.3; g.ly = g.ry = 0.4 * w - 0.6; g.lz = g.rz = 0.7; } }
      else if (a === 'C') { g.pit = mix(g.pit, 1.12, w); g.ben = mix(g.ben, 0.42, w); g.jaw = 0.4 * w; g.lx = g.rx = 2.2; g.ly = g.ry = -0.4; g.lz = g.rz = 0.5; const q = { p: mix(0.7, 0.95, w), c1: 0.12, c2: 0.02, y: mix(-1.2, -1.35, w), s1: 0, s2: 0.1 * w, w: 0.02 }; this.tails(q); x.th = 1.1 + 1.4 * w; tr = 7; }
      else if (a === 'F') { x.tr = 0.9 * w; x.tc = 1 + 0.75 * w; x.th = 1.1 + 1.6 * w; g.pit = mix(g.pit, 1.15, w); g.ben = mix(g.ben, 0.42, w); g.nec += 0.12 * w; g.hp += 0.2 * w; g.lx = g.rx = 1.5; g.ly = g.ry = 1.5 * w - 0.7; g.lz = g.rz = 0.6; g.la = g.ra = 0.2; g.jaw = 0.3 * w; }
      else if (a === 'X') { if (!two) { g.lg = 1 - w; g.lx = 2.0; g.ly = 0.4 * w; g.lz = 0.7; g.pit = 0.12 * w; g.twi = 0.25 * w; g.lf = 0.1; } else { g.twi = -0.5 * w; g.rx = 2.3; g.ry = 0.5 * w; g.rz = -0.1; g.rf = 0.1; } x.tai = 0.6 * w; g.jaw = 0.3 * w; }
      else if (a === 'Y') { if (!two) { g.rg = 1 - w; g.rx = 1.7; g.ry = -0.9; g.rz = 0.2; } else { g.lx = 1.7; g.ly = 1.4 * w - 0.5; g.lz = -0.3; g.twi = 0.45 * w; } }
    } else if (st === 'active') {
      rate = 22; x.mat = 2.8; const s = span(hit, 0, 0.13);
      if (a === 'A') { x.tai = 1; g.y -= 0.1; g.pit = 0.02; g.rg = 0; g.rx = 1.5 - 2.1 * s; g.ry = -0.2 - 0.9 * s; g.rz = 2.5; g.twi = 0.4 * s; g.jaw = 0.6; rate = 28; }
      else if (a === 'D') { x.ch = 1.7; g.pit += two ? 0 : 0.12; g.nec += 0.3; g.hp += 0.2; g.jaw = 0.7; shake = 0.5; }
      else if (a === 'B') { g.y -= 0.6; g.jaw = 0.5; x.kinh = 3; }
      else if (a === 'E') { x.go = Math.max(x.go, 1); x.gn = 1; x.kinh = 3.4; g.jaw = 0.6; if (two) { g.lx = g.rx = 0.9; g.ly = g.ry = -0.4; g.lz = g.rz = 2.3; } else g.nec += 0.15; }
      else if (a === 'C') { const f = span(hit, 0, 0.22), r = span(hit, 0.28, 0.6); g.pit = 0.62; g.ben = 0.15; g.y -= 0.35; g.jaw = 0.65; g.lx = g.rx = 2.3; g.ly = g.ry = -0.9; g.lz = g.rz = -0.1; this.tails({ p: mix(1.3, 1.75, f), c1: 0.16 * f, c2: mix(0.1, 0.16, f) - 0.1 * r, y: mix(-0.9, -0.42, f), s1: 0, s2: mix(0.05, 0, f), w: 0 }); x.th = 2.8; tr = 24; shake = 0.6 * (1 - span(hit, 0.2, 0.5)); }
      else if (a === 'F') { x.tr = -0.3; x.tc = 1.9; x.th = 3.2; g.pit = 0.6; g.y -= 0.45; g.jaw = 0.7; g.hp += 0.25; g.lx = g.rx = 1.9; g.ly = g.ry = -1.2; g.lz = g.rz = 1.4; shake = 0.7 * (1 - span(hit, 0, 0.5)); }
      else if (a === 'X') { if (!two) { g.lg = 0; g.lx = 1.4 - 1.9 * s; g.ly = -0.9; g.lz = 2.5; g.twi = -0.35 * s; } else { g.twi = 0.6; g.rx = -0.4; g.ry = -0.9; g.rz = 2.3; } g.jaw = 0.5; x.tai = 1; }
      else if (a === 'Y') { if (!two) { g.rg = 0; g.rx = 0.9; g.ry = -0.3; g.rz = 2.5; } else { g.lx = 0.8; g.ly = -0.2; g.lz = 2.7; g.twi = -0.4; g.lf = 0.1; } g.jaw = 0.4; }
      else if (a) g.jaw = 0.4;
    } else if (st === 'recover') rate = 6;
    else if (st === 'solve') {
      const j = Math.sin(t * 9) * (0.5 + 0.5 * Math.sin(t * 1.3)); rate = 9; x.mat = 1; x.tai = 1; x.ch = 0.4;
      // Pha 1: loá đèn kho, quay mặt, giơ chân che mắt. Pha 2: loạng choạng giữa gương. Pha 3: hai đuôi căng ngang mắc vào cột.
      if (ph === 0) { g.pit = 0.18; g.y -= 0.3; g.hy = 0.55; g.nyw = 0.2; g.hp = -0.2; g.hr = -0.2; g.rg = 0; g.rx = 0.7; g.ry = 0.75 + 0.05 * j; g.rz = 2.0; g.jaw = 0.25; g.lfz = g.rfz = -0.8; }
      else if (ph === 1) { g.y -= 0.65; g.pit = -0.12; g.nec = -0.15; g.hp = -0.05; g.hy = 0.25 * j; g.hr = 0.2 * j; g.nyw = 0; g.rol = 0.06 * j; g.jaw = 0.3; g.lgz = 1.9; g.lgx = 1.4; x.kinh = 0.5; }
      else { g.pit = 0.72; g.ben = 0.2; g.y -= 0.35; g.z -= 0.25 - 0.08 * j; g.nec = -0.2; g.hp = -0.5; g.hr = 0.08 * j; g.jaw = 0.5; g.lx = g.rx = 1.7; g.ly = g.ry = -0.6; g.lz = g.rz = 1.8; this.tails({ p: 0.32 + 0.03 * j, c1: 0, c2: 0.01, y: -1.5, s1: 0, s2: 0, w: 0 }); x.th = 1.8; }
    } else if (st === 'exposed') {
      rate = 9; x.mat = 0.7; const p = Math.sin(t * 2.4); x.tai = 0.8; x.ch = 0.1;
      // Chỗ lộ phải nằm đúng hộp yếu: pha 1 (y 1,8–2,9), pha 2 và 3 (y 2,6–4), mặt trước thân z −1,9…−1,5.
      if (ph === 0) { g.y = 1.62; g.z = 2.5; g.pit = 0.42; g.ben = 0.05; g.nec = 0.12; g.hp = -0.3 + 0.03 * p; g.hr = 0.2; g.jaw = 0.25 + 0.06 * p; g.lgx = g.rgx = 1.45; g.lgz = 0.9; g.rgz = 0.6; g.lfz = g.rfz = -1.1; g.lfx = g.rfx = 1.35; }
      else if (ph === 1) { g.y = 1.35; g.pit = 0.32; g.z = 3.0; g.ben = 0; g.nec = -0.04; g.hp = -0.68 + 0.03 * p; g.hr = 0.08; g.jaw = 0.25 + 0.06 * p; g.lgx = g.rgx = 1.5; g.lgz = 0.6; g.rgz = 0.25; g.lfz = g.rfz = -2.0; g.lfx = g.rfx = 1.35; x.kinh = 0.4; x.go = 0.85; }
      else { g.y = 1.9; g.z = 1.35; g.pit = 0.98; g.ben = 0.28; g.nec = -0.25; g.hp = -0.95 + 0.03 * p; g.hr = 0.18; g.jaw = 0.3 + 0.06 * p; g.lx = g.rx = 2.3; g.ly = g.ry = -1.5; g.lz = g.rz = 0.2; g.lfx = g.rfx = 1.35; g.lfz = -0.3; g.rfz = -1.3; x.nut = 1; x.tc = 0.9; x.tr = 0.2; this.tails({ p: 0.3, c1: 0.02, c2: 0.0, y: -1.15, s1: -0.3, s2: -0.33, w: 0.02 }); }
    } else if (st === 'shift') {
      const roar = span(el, 0.1, 0.5) - span(el, 1.5, 2); rate = 9; g.jaw = 0.06 + 0.7 * roar; g.nec += 0.2 * roar; g.hp += 0.25 * roar; shake = 0.6 * roar; x.mat = 1.4 + 1.8 * roar; x.tai = roar; x.kinh = 1 + 2 * roar; x.th = 1.1 + 2 * roar; x.ch = 0.6 * roar; if (ph === 1) { g.pit += 0.15 * roar; g.ben -= 0.32 * roar; } else { g.lx = g.rx = 2.2; g.ly = g.ry = -0.3; }
    } else if (st === 'dead') {
      // Nhật thực lui, trăng tròn hiện lại rồi thu vào chuông; mèo khuỵu, cuộn mình nằm.
      const fall = span(el, 0.8, 1.7), lie = span(el, 1.6, 2.8); rate = el < 0.7 ? 10 : 7; eyes = 1 - span(el, 1.12, 2.04); g.nyw = 0.25 * lie; g.y = mix(2.3, 1.15, mix(fall * 0.45, 1, lie)); g.z = mix(0.8, 1.7, fall); g.pit = mix(1.05, mix(0.45, 0.0, lie), fall); g.ben = mix(0.35, -0.04, fall); g.nec = mix(0.05, -0.32, fall); g.hp = mix(-1.14, mix(-0.4, 0.12, lie), fall); g.hr = 0.3 * lie; g.hy = 0.35 * lie; g.jaw = 0.5 - 0.49 * lie; g.crl = 0.05 * lie;
      g.lg = g.rg = fall; g.lgx = 1.35; g.rgx = 1.3; g.lgz = mix(2.0, 2.3, lie); g.rgz = mix(1.8, 1.9, lie); g.lx = g.rx = 1.7; g.ly = g.ry = -0.6; g.lfz = g.rfz = -1.2; g.lfx = g.rfx = 1.4; x.tai = 0.9; x.mat = 1.8 * (1 - span(el, 1.2, 2.3)); shake = 0.6 * (1 - span(el, 0.4, 0.9)); x.nut = 0; x.tr = 0; x.tc = 1; x.ch = 0.5 * (1 - lie); tr = el < 0.8 ? 1.2 : 4;
      this.tails({ p: -0.7, c1: 0.03, c2: 0, y: -0.25, s1: -0.22, s2: -0.24, w: 0.02 }, { p: -0.7, c1: 0.03, c2: 0, y: -0.35, s1: -0.16, s2: -0.2, w: 0.02 });
    }
    if (this.first) { Object.assign(m.q, g); e.snap(); for (const d of this.d) d.e.snap(); this.first = false; } else { m.blend(rate, dt); e.blend(st === 'active' ? 12 : 6, dt); for (const d of this.d) d.e.blend(tr, dt); }
    // Cú nhảy lùi: bộ luật dời gốc ngay một nhịp, hình trượt theo cung trong 0,42 giây.
    const L = this.lui; if (L.on && st !== 'intro') { const dx = b.x - L.px, dz = b.z - L.pz, n = Math.hypot(dx, dz); if (n > 1.4 && n < 9) { L.x = -dx + L.x * L.k; L.z = -dz + L.z * L.k; L.k = 1; } } L.px = b.x; L.pz = b.z; L.on = true; L.k = Math.max(0, L.k - dt / 0.42); const lk = L.k * L.k * (3 - 2 * L.k); if (L.k > 0) air = 5.2 * L.k * (1 - L.k);
    const wx = b.x + L.x * lk + Math.sin(b.yaw) * back, wz = b.z + L.z * lk + Math.cos(b.yaw) * back, q = e.q;
    this.root.position.set(wx, b.y, wz); this.root.rotation.y = b.yaw; m.steps(wx, wz, b.yaw, dt, 1 - stand); m.sway(t, 1 - stand, st === 'dead' ? 1 - span(el, 1.4, 2.4) : 1); if (shake) { m.dr += Math.sin(t * 47) * 0.012 * shake; m.dy += Math.sin(t * 61) * 0.02 * shake; }
    m.q.jaw = singing(b.kind, m.q.jaw, voice); m.solve(air); for (const d of this.d) d.update(0, t, 0, m.spin * 0.6);

    // Đóng mắt tới một đường mảnh lúc mở màn và khi gục.
    B.matL.scale.y = B.matR.scale.y = 0.015 + 0.985 * eyes;
    // Tai, vải, váy.
    for (const s of SIDES) {
      const n = s < 0 ? 'L' : 'R', tick = Math.max(0, Math.sin(t * 1.9 + s * 1.3) - 0.88) * 4; k.nudge('tai' + n, 0, -0.06 * q.tai, 0.04 * q.tai, 0.85 * q.tai, s * (0.35 * tick), -s * 0.75 * q.tai); vai(k, 'va' + n, 'va' + n + '1', 0.08 - 0.5 * clamp(m.q.pit) - 0.1 * m.move, t + (s > 0 ? 1.3 : 0));
      k.nudge('ta' + n, 0, 0, 0, -(m.q.pit + m.dp) * 0.92, 0, s * 0.14 + Math.sin(t * 1.8) * 0.03);
    }
    k.nudge('taF', 0, 0, 0, -(m.q.pit + m.q.ben * 0.5) * 0.9, 0, 0); k.nudge('taB', 0, 0, 0, -m.q.pit * 0.85, 0, 0); const wear = Math.max(0.01, span(this.m3, 0.25, 0.9)); for (const n of ['taL', 'taR', 'taF', 'taB', 'gi2']) B[n].scale.setScalar(wear); B.mien.scale.setScalar(Math.max(0.01, ph > 0 ? span(this.m2, 0.3, 1) : 0));
    // Chuông treo theo trọng lực, vỏ tách đôi khi lộ lõi; nắp đá trán lật lên.
    const o = this.open, o1 = ph === 0 ? o : 0, o2 = ph === 1 ? o : 0, ring = q.ch * Math.sin(t * (st === 'active' && a === 'D' ? 16 : 5.4)) * 0.55;
    if (st === 'dead') {
      const rest = span(el, 1.41, 2.64);
      B.chuong.position.x += rest * 0.85;
      B.chuong.position.z -= rest * 0.92;
      B.chuong.position.y = Math.max(B.chuong.position.y, 1.148);
    }
    thong(B.chuong, m.q.nyw * 0.5, 0.12 * Math.sin(t * 2.1) * q.ch - 0.1 * m.move, ring); if (o1) { B.chuong.position.y += 0.12 * o1; B.chuong.position.z -= 0.35 * o1; } k.tow('chuong'); for (const s of SIDES) k.nudge(s < 0 ? 'chL' : 'chR', s * 0.42 * o1, 0.12 * o1, 0.12 * o1, 0, -s * 0.5 * o1, s * 0.7 * o1);
    k.nudge('napG', 0, 0.72 * o2, 0.5 * o2, 1.25 * o2, 0, 0);
    // Gương: hai cái lớn hai bên (dồn ra trước lúc phản tia), bốn cái nhỏ trôi quanh.
    const main = Math.max(0.01, q.go); for (let i = 0; i < 6; i++) {
      const G = B['g' + i], s = i % 2 ? 1 : -1, f = i < 2; if (f) { G.position.set(s * mix(3.91, 3.7, q.gn), mix(2.7, 2.3, q.gn) + 0.14 * Math.sin(t * 1.3 + i) - 3.5 * (1 - main), mix(0.2, -1.7, q.gn)); quay(G.quaternion, mix(0.08, -0.14, q.gn), s * mix(0.35, 0.62, q.gn) , 0.05 * Math.sin(t * 0.9 + i)); }
      else {
        const high = i < 4, phase = t * 0.86 + i;
        G.position.set(s * ((high ? 2.5 : 3.72) + 0.35 * Math.cos(phase)),
          (high ? 7.17 : 5.87) + 0.38 * Math.sin(phase) - 4 * (1 - main), 1.45 + 0.53 * Math.sin(phase));
        quay(G.quaternion, 0.16, s * 0.32, s * (0.33 + 0.12 * Math.cos(phase)));
      }
      G.scale.setScalar(main);
    }
    // Trăng tròn (pha 2, lúc chết), nhật thực (pha 3), nút thắt, lưỡi trăng.
    this.fx.update(b, t, this.m2, this.m3, eyes, q);
    const N = B.nut, hi = clamp(q.nut); _w.copy(B.a1.position).add(B.b1.position).multiplyScalar(0.5); N.position.copy(_w); _w.set(0, 3.35, -1.62); N.position.lerp(_w, hi); N.position.x += 2.2 * Math.sin(Math.PI * hi); quay(N.quaternion, 0.1 * Math.sin(t * 2) * hi, 0, 0.06 * Math.sin(t * 1.7)); N.scale.setScalar(Math.max(0.01, mix(0.55, 1.12, hi) * span(this.m3, 0.4, 1)));
    for (const i of [0, 1]) { const W = B[i ? 'luoiB' : 'luoiA'], T = B[(i ? 'b' : 'a') + (TAIL - 1)]; _w.set(0, 0, 0.34).applyQuaternion(T.quaternion); W.position.copy(T.position).add(_w); W.quaternion.copy(T.quaternion); W.scale.setScalar(Math.max(0.01, 1.38 * span(this.m3, 0.3, 1))); }
    this.copies(b, t, dt);

    k.show('g2', ph > 0); k.show('guong', q.go > 0.03); k.show('g3', three && this.m3 > 0.05); const dim = st === 'dead' ? 1 - span(el, 1.2, 3.4) : 1, gray = (st === 'dead' ? mix(1, 0.66, span(el, 1.6, 3.8)) : 1) * mix(0.02, 1, clamp(q.den)); k.metal.color.setScalar(gray);
    k.light('mat', q.mat * eyes * 0.86); k.light('kinh', q.kinh + 0.15 * Math.sin(t * 3)); k.light('thuc', (q.th + 0.2 * Math.sin(t * 6)) * Math.max(0.15, dim)); k.light('toi', 1);
    k.light('yeu1', ph === 0 ? this.beat(t) : st === 'dead' ? 1.6 * (span(el, 3.2, 3.6) - span(el, 3.8, 4.4)) : 0); k.light('yeu2', ph === 1 ? this.beat(t) : 0); k.light('yeu3', three ? 0.06 + this.beat(t) : 0);
  }
  /** Hai đuôi vòng cao hai bên rồi giao lưỡi trăng trên đầu. */
  private arch() { this.tails({ p: 0.45, c1: 0.16, c2: 0.152, y: -1.51, s1: 0.012, s2: 0, w: 0.028 }); }
  /** Ba bản sao của chiêu Miêu ảnh rơi lần lượt theo nhịp; bản thật có bóng đen dưới đất. */
  private copies(b: BossPose, t: number, dt: number) {
    const list = b.ghosts, run = list.length > 0 && b.state !== 'dead'; let dark = false;
    for (let i = 0; i < 3; i++) {
      const g = run ? list[i] : undefined; if (!g) { this.bong[i].hide(); continue; }
      const fall = i < b.beat ? 1 : i > b.beat ? 0 : span(t, b.beatFire - 0.4, b.beatFire); this.bong[i].update(this.root, g, b.y, fall, t, dt);
      if (g.real) { const dx = g.x - this.root.position.x, dz = g.z - this.root.position.z, c = Math.cos(this.root.rotation.y), s = Math.sin(this.root.rotation.y); this.k.bone.bong.position.set(dx * c - dz * s, 0, dx * s + dz * c); this.k.bone.bong.scale.setScalar(0.6 + 0.4 * fall); dark = true; }
    }
    this.k.show('bong', dark);
  }
}
export const view = (): BossView => new MaoView();
