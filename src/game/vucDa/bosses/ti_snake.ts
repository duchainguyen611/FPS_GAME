import * as THREE from 'three';
import { XaFx } from './ti_snake_fx';
import type { BossPose, BossView } from '../zodiac';
import { clamp, damp, Hinh, mix, nhip, quay, SIDES, So, span, wrap, type Khung } from './ty_rat_khung';
import { day, DOT, KHUC, LINH, LK, xaHinh } from './ti_snake_hinh';

const TAU = Math.PI * 2, HA = 25, V = () => new THREE.Vector3(), _a = V(), _b = V(), _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4();
/** Độ cao giáp ngực và đỉnh đầu theo pha, khớp hộp trong ti_snake.body.ts (yếu: pha 1 y 1,8–2,9; pha 2, 3 y 2,6–4,1; z −1,9…−1,5). */
const NGUC = [2.36, 3.32, 3.35], DAU = [3.79, 5.39, 5.62];

/** Đường cong hai đoạn đi từ đầu qua giữa cổ xuống gốc, tra theo độ dài. */
class Cong {
  readonly p = Array.from({ length: 33 }, V); readonly l = new Float32Array(33); len = 0;
  readonly h = V(); readonly th = V(); readonly m = V(); readonly tm = V(); readonly b = V(); readonly tb = V();
  bake() {
    for (let i = 0; i <= 32; i++) {
      const top = i < 16, u = (top ? i : i - 16) / 16, a = top ? this.h : this.m, ta = top ? this.th : this.tm, b = top ? this.m : this.b, tb = top ? this.tm : this.tb, q = u * u, c = q * u;
      this.p[i].set(0, 0, 0).addScaledVector(a, 2 * c - 3 * q + 1).addScaledVector(ta, c - 2 * q + u).addScaledVector(b, 3 * q - 2 * c).addScaledVector(tb, c - q); this.l[i] = i ? this.l[i - 1] + this.p[i].distanceTo(this.p[i - 1]) : 0;
    }
    this.len = this.l[32];
  }
  at(s: number, out: THREE.Vector3) { let i = 1; while (i < 32 && this.l[i] < s) i++; const k = (s - this.l[i - 1]) / Math.max(1e-4, this.l[i] - this.l[i - 1]); return out.lerpVectors(this.p[i - 1], this.p[i], k); }
}
const REST = {
  hx: 0, hy: 4, hz: -1.55, mx: 0, my: 2.4, mz: -1, lean: 0.25, // đầu, ngực, ngực ngả ra trước
  hp: 0, yaw: 0, rol: 0, jaw: 0.68, tong: 0, bow: 1, // góc đầu, lưỡi, độ cong gáy
  gap: 0.9, flap: 0, // mang gập lại, rung mang
  cr: 1, cy: 1, spin: 0, // cỡ vòng cuộn, độ cao vòng trên, xoay cuộn
  ta: 0, tc: 0.26, tp: 0.05, tq: 0.07, // đuôi: lệch hướng, cuộn, nâng gốc, nâng mỗi đốt
  mat: 1.4, ngoc: 1, sL: 0, sR: 0, sy: 0, sw: 1, sj: 0.83, low: 0, // mắt, ngọc; hai xác lột vươn tới, cao thêm, rộng; vương miện rơi; thân lún
};

class XaView extends Hinh implements BossView {
  readonly k: Khung = xaHinh();
  private readonly fx = new XaFx(this.k);
  readonly e = new So({ ...REST });
  private readonly c = new Cong(); private readonly sc = [new Cong(), new Cong()];
  private readonly pos = Array.from({ length: DOT }, V); private readonly ups = Array.from({ length: DOT }, V); private readonly sp = Array.from({ length: LINH }, V);
  private dist = 0; private go = 0; private px = 0; private pz = 0; private pyaw = 0; private turn = 0; private on = false; private who = 1;
  constructor() { super(); this.root = this.k.root; this.reset(); }
  reset() { super.reset(); this.on = false; this.dist = 0; this.go = this.turn = 0; }
  /** Miệng đang phun: chiêu ba đầu thì là đầu tới lượt. */
  mouth(out: THREE.Vector3) { return this.k.bone[this.who === 0 ? 'lH' : this.who === 2 ? 'rH' : 'head'].localToWorld(out.set(0, -0.2, -1.45)); }

  update(b: BossPose, t: number, dt: number, floorAt?: (x: number, z: number) => number) {
    dt = clamp(dt, 0, 0.1); const ph = this.begin(b, t, dt), { e, k } = this, g = e.goal, B = k.bone, el = t - b.at, st = b.state, a = b.action, { up, hit } = nhip(b, t), sw = Math.sin(t * 1.15), br = Math.sin(t * 1.9); let rate = 7, shake = 0;
    const lv = this.m2 + this.m3, H = lv < 1 ? mix(DAU[0], DAU[1], lv) : mix(DAU[1], DAU[2], lv - 1), M = lv < 1 ? mix(NGUC[0], NGUC[1], lv) : mix(NGUC[1], NGUC[2], lv - 1);
    e.home();
    g.hx = 0.18 * sw - 0.24 * this.m2;
    g.hy = H + 0.072 * br; g.my = M; g.mx = 0.32 * this.m2 + 0.065 * Math.sin(t * 1.15 - 0.8);
    g.hz = -1.76 + 0.44 * this.m2; g.mz = -0.98;
    g.gap = mix(0.79, 0.15, this.m2) - 0.09 * this.m3;
    g.hp = mix(-0.31, -0.225, this.m2) + 0.041 * sw;
    g.jaw = 0.72 + 0.104 * br; g.tong = 0.79 + Math.sin(t * 3.1) * 0.16;
    g.cr = 1.06 + 0.06 * this.m2; g.cy = 1.28 - 0.22 * this.m2;
    g.tq = 0.036; g.tp = 0.026; this.who = 1;
    const see = b.look ? clamp(wrap(Math.atan2(b.x - b.look.x, b.z - b.look.z) - b.yaw), -1, 1) : 0; if (st !== 'dead' && st !== 'exposed' && st !== 'intro') g.yaw = see * 0.71 + 0.11 * sw;

    if (st === 'intro') {
      const i = b.introT, stir = span(i, 0, 0.6), rise = span(i, 1.31, 2.89);
      const turn = span(i, 2.6, 3.7) - span(i, 3.76, 4.82);
      const wind = span(i, 4.1, 4.94) - span(i, 4.94, 5.27);
      const roar = span(i, 4.96, 5.29) - span(i, 6.02, 7.34);
      rate = 15;
      g.low = 1.47 * (1 - stir) + 0.92 * (1 - rise);   // nổi vừa đủ cho mắt nhô khỏi mặt nước rồi mới dựng cổ
      g.hy = mix(1.67, H, rise) + 0.35 * roar + 0.42 * wind;
      g.my = mix(1.11, M, rise); g.cy = mix(0.67, 1.28, rise);
      g.hz = mix(-2.04, -1.76, rise) - 0.52 * roar + 0.78 * wind; g.mz = mix(-1.44, -0.98, rise);
      g.hx = 0.46 * (1 - rise) - 0.18 * turn + 0.16 * sw * span(i, 6, 7.5);
      g.yaw = 0.3 * (1 - rise) - 0.4 * turn; g.rol = -0.13 * turn;
      g.gap = 1.32 - 0.53 * rise - 0.26 * roar;
      g.jaw = 0.09 + 0.23 * rise + 0.84 * roar + 0.44 * span(i, 6.02, 7.34);
      g.hp = -0.265 + 0.36 * wind + 0.15 * roar;
      g.mat = (1.5 + 1.1 * roar) * span(i, 0.05, 0.35);
      g.tong = 0.87 * turn + 0.91 * roar + 0.75 * span(i, 6.02, 7.34);
      g.spin = -0.52 * (1 - rise); shake = roar; g.flap = roar;
    } else if (st === 'warn' || st === 'track' || st === 'select') {
      const w = st === 'warn' ? up : 0.15 * span(el, 0, 0.5); g.mat = 1.4 + 1.6 * w; rate = 9;
      if (a === 'A') { g.hz = mix(-1.55, -0.35, w); g.hy = H + 0.15 * w; g.mz = -1 - 0.15 * w; g.hp = 0.42 * w; g.jaw = 0.1 + 0.35 * w; g.gap *= 1 - 0.9 * w; g.bow = 1.25; g.hx = 0; }
      else if (a === 'D') { g.hy = H + 0.55 * w; g.hz = -1.3 - 0.5 * w; g.hp = 0.75 * w; g.jaw = 0.1 + 0.85 * w; g.tong = 0; g.gap *= 1 + 0.35 * w; }
      else if (a === 'B') { g.hy = mix(H, 3.1, w); g.my = mix(M, 2.0, w); g.hz = -1.35; g.hp = -0.12 * w; g.cr = 0.8; g.cy = 1 + 0.25 * w; g.spin = 1.5 * w; g.gap = 1.35; g.tp = 0.6 * w; g.tq = 0.17; g.ta = -0.5 * w; }
      else if (a === 'E') { g.hx = -0.95 * w; g.hy = H - 0.5 * w; g.hz = -1.3; g.rol = 0.28 * w; g.yaw = see * 0.6 - 0.35 * w; g.ta = 1.35 * w; g.tc = mix(0.26, 0.04, w); g.tp = 0.6 * w; g.tq = 0.1; g.jaw = 0.25 * w; }
      else if (a === 'C') { g.hy = H - 1.1 * w; g.my = M - 0.35 * w; g.hz = -1.7; g.hp = -0.5 * w; g.gap = mix(g.gap, 1.2, w); g.sL = g.sR = -0.5 * w; g.sy = 0.5 * w; g.sw = 1 + 0.35 * w; shake = 0.5 * w; g.ngoc = 1 + 2 * w; }
      else if (a === 'F') { const i = clamp(b.beat, 0, 2); this.who = i; g.gap = 0; g.jaw = 0.25; g.hy = H + 0.2; if (i === 0) { g.sL = -w; g.sj = 0.5; g.hx = 0.3; } else if (i === 1) { g.hz = mix(-1.55, -0.4, w); g.hp = 0.35 * w; g.jaw = 0.2 + 0.35 * w; } else { g.sR = -w; g.sj = 0.5; g.hx = -0.3; } }
      else if (a === 'X') { g.hz = mix(-1.55, -0.2, w); g.hy = H - 0.2 * w; g.jaw = 0.1 + 0.5 * w; g.hp = 0.15 * w; g.bow = 1.5; g.hx = 0.35 * w; g.rol = -0.15 * w; }
      else if (a === 'Y') { g.tp = 1.2 * w; g.tc = 0.05; g.tq = 0.16; g.ta = -0.3; g.hy = H - 0.35 * w; g.jaw = 0.2; }
    } else if (st === 'active') {
      const s = span(hit, 0, 0.16); rate = 20; g.mat = 3;
      if (a === 'A') { const q = clamp(hit / 2.6); g.hy = H - 0.75; g.hz = -2.75; g.my = M; g.mz = -1.1; g.jaw = 1.05; g.hp = -0.02 + 0.03 * Math.sin(t * 21); g.yaw = mix(0.55, -0.55, q) + see * 0.3; g.hx = mix(-0.4, 0.4, q); g.gap *= 0.1; g.bow = 0.7; g.flap = 0.5; rate = 13; shake = 0.25; }
      else if (a === 'D') { const n = Math.max(0, Math.sin(clamp(hit / 1.2) * TAU)); g.hy = H + 0.2 - 0.35 * n; g.hz = -2.25; g.hp = -0.85; g.jaw = 1.05; g.hx = 0.55 * Math.sin(hit * 2.6); g.tong = 0; rate = 10; }
      else if (a === 'B') { g.hy = H + 0.35; g.my = M; g.hz = -1.25; g.cr = 1.42; g.cy = 0.85; g.spin = 1.5 - 4.6 * clamp(hit / 1.4); g.gap = 0; g.jaw = 0.8; g.hp = 0.15; g.tp = 0.1; g.tq = 0.05; g.tc = 0.2; rate = 8; shake = 0.4; }
      else if (a === 'E') { const q = span(hit, 0, 0.55); g.hx = mix(-0.95, 0.75, q); g.hy = H - 0.7; g.rol = mix(0.28, -0.25, q); g.jaw = 0.75; g.ta = mix(1.35, -1.75, q); g.tc = mix(0.04, -0.1, q); g.tp = 0.04; g.tq = 0; g.yaw = mix(-0.35, 0.35, q); rate = 16; shake = 0.3; }
      else if (a === 'C') { const q = 1 - span(hit, 0.15, 0.6); g.hy = H + 0.45; g.hz = -1.4; g.hp = 0.4; g.jaw = 0.95; g.gap = -0.12; g.sL = g.sR = 0.7 * q; g.sy = 0.4; g.sw = 1.45; g.sj = 0.9; g.ngoc = 3.5; shake = 0.7 * q; g.flap = 1; }
      else if (a === 'F') { const i = clamp(b.beat, 0, 2), q = 1 - 0.6 * span(hit, 0.3, 0.8); this.who = i; g.gap = 0; g.jaw = 0.3; if (i === 0) { g.sL = 1.35 * q; g.sj = 1; } else if (i === 1) { g.hz = -1.55 - 1.4 * q; g.hy = H - 0.75 * q; g.jaw = 1.05; } else { g.sR = 1.35 * q; g.sj = 1; } }
      else if (a === 'X') { const q = s * (1 - 0.5 * span(hit, 0.25, 0.6)); g.hz = -1.55 - 2.0 * q; g.hy = mix(H, 2.1, q); g.mz = -1 - 0.25 * q; g.hp = -0.25; g.jaw = hit < 0.12 ? 1.1 : 0.25; g.bow = 0.5; rate = 26; }
      else if (a === 'Y') { g.tp = 0.3; g.tc = 0.02; g.tq = -0.02; g.ta = -1.7; g.jaw = 0.5; }
      else if (a) g.jaw = 0.5;
    } else if (st === 'recover') rate = 5;
    else if (st === 'solve') {
      const j = Math.sin(t * 8) * (0.5 + 0.5 * Math.sin(t * 1.4)); rate = 8; g.mat = 0.9; g.hp = -0.25; g.jaw = 0.35; g.tong = 0.8;
      if (ph === 0) { g.hy = H - 0.65; g.hx = 0.6 * Math.sin(t * 1.6); g.rol = 0.3 * Math.sin(t * 1.6 + 0.6); g.gap = 1.2; }
      else if (ph === 1) { g.cr = 0.82; g.cy = 1.1; g.hx = 0.35 * j; g.hy = H - 0.35; g.hp = 0.35; g.jaw = 0.6; g.gap = 1.1; g.spin = 0.1 * j; }
      else { g.hy = H - 0.8; g.hx = 0.3 * j; g.sy = -1.0; g.sw = 1.25; g.sL = 0.4; g.sR = 0.4; g.gap = 0.75; }
    } else if (st === 'exposed') {
      const p = Math.sin(t * 2.4); rate = 8; g.mat = 0.6; g.yaw = 0; g.gap = ph === 2 ? 0.25 : ph === 1 ? 0.75 : 1.15; g.my = M; g.mx = 0; g.mz = -1.02; g.lean = 0; g.jaw = 0.42 + 0.07 * p; g.tong = 1; g.bow = 0.6; g.tp = 0; g.tq = 0; g.tc = 0.16;
      // Gục đầu lệch sang một bên, chừa giáp ngực lộ thẳng ra trước.
      g.hx = ph === 1 ? -1.15 : 1.15; g.hy = M + (ph ? 1.75 : 1.5) + 0.05 * p; g.hz = -1.1; g.rol = ph === 1 ? 0.45 : -0.45; g.yaw = ph === 1 ? 0.35 : -0.35; g.hp = -0.35; g.sy = -1.6; g.sw = 1.15; g.sj = 0.6;
    } else if (st === 'shift') {
      // Pha 2 ép mang sát sườn rồi lật lớp da ra. Pha 3 dựng hai xác lột cùng đầu chính.
      const coil = span(el, 0, 0.38) - span(el, 0.4, 1.12);
      const flare = span(el, 0.38, 0.94) - span(el, 1.23, 2);
      const shed = ph === 1;
      rate = 14;
      g.hx += (shed ? 0.65 : -0.36) * coil; g.rol = (shed ? -0.33 : 0.26) * coil;
      g.my -= 0.55 * coil; g.hy += 0.41 * flare - (shed ? 0.79 : 1.37) * coil;
      g.hz += 0.59 * coil - 0.27 * flare; g.hp += 0.18 * flare - 0.26 * coil;
      g.jaw += 0.39 * flare - 0.51 * coil; g.tong *= 1 - coil;
      g.gap = mix(g.gap, 1.28, coil) - 0.24 * flare; g.mat += 1.7 * flare;
      g.cr += (shed ? 0.29 : 0.13) * flare; g.spin = (shed ? 0.91 : -0.48) * flare;
      g.flap = flare; shake = 0.49 * flare; g.sj = 0.84 + 0.29 * flare;
    } else if (st === 'dead') {
      const recoil = span(el, 0, 0.44) - span(el, 0.55, 1.33);
      const buckle = span(el, 0.76, 1.94), drop = span(el, 1.16, 2.19);
      const bounce = span(el, 2.2, 2.34) - span(el, 2.34, 2.6);
      const still = span(el, 2.24, 3.51);
      rate = 18; g.my = mix(M, 0.64, buckle); g.mz = mix(-0.98, -1.84, buckle);
      g.mx = 0.33 + 0.12 * buckle; g.lean = mix(0.25, 1.45, buckle);
      g.hx = mix(-0.28 - 0.42 * recoil, 1.48, drop);
      g.hy = mix(H + 0.48 * recoil, 0.715 + this.ground(b, floorAt, 1.78, -3.95), drop) + 0.16 * bounce;
      g.hz = mix(-1.32 + 0.64 * recoil, -3.39, drop);
      g.hp = mix(0.1 + 0.51 * recoil, -0.09, drop);
      g.rol = -0.25 * recoil - 0.83 * drop - 0.31 * still;
      g.yaw = -0.48 * drop; g.jaw = mix(0.8 + 0.23 * recoil, 0.18, drop);
      g.tong = 0.68 - 0.35 * drop; g.gap = 0.04 + 0.87 * buckle;
      g.mat = 1.8 * (1 - span(el, 1.56, 2.64));
      g.bow = mix(1, 0.18, drop); g.cy = 1 - 0.51 * buckle; g.tp = 0; g.tq = 0; g.tc = 0.15;
      g.sj = 1; g.sL = g.sR = -0.51 * recoil; shake = 0.52 * recoil;
    }
    // Khi đã nằm im, dừng cả nhịp thở, lưỡi, đuôi và lụa.
    if (st === 'dead') t = Math.min(t, b.at + 3.52);
    if (this.first) { e.snap(); this.first = false; } else e.blend(rate, dt);
    const q = e.q;

    // Trườn: khi gốc thân đi thì thân dưới duỗi ra sau thành sóng đứng yên trên đất, dừng lại thì cuộn về.
    const h = Math.max(dt, 1e-3), far = Math.hypot(b.x - this.px, b.z - this.pz), jump = !this.on || far > 5; const sp = jump ? 0 : far / h; this.turn = jump ? 0 : damp(this.turn, wrap(b.yaw - this.pyaw) / h, 8, dt); this.dist += jump ? 0 : far; this.px = b.x; this.pz = b.z; this.pyaw = b.yaw; this.on = true; this.go = jump ? 0 : damp(this.go, span(sp, 0.4, 2), sp > 0.4 ? 5 : 3, dt); if (this.go < 0.003) this.go = 0;
    const go = st === 'dead' ? 0 : this.go, tr = shake ? Math.sin(t * 47) * 0.02 * shake : 0; this.root.position.set(b.x, b.y - q.low, b.z); this.root.rotation.y = b.yaw;

    // Cổ: gốc nằm bên trái vòng cuộn trên cùng, chạy ra trước rồi vươn lên qua giáp ngực tới đầu.
    const { c, pos, ups } = this, r0 = 1.19 * mix(1, q.cr, 0.6), y0 = 1.42 * q.cy, zc = 0.42, wag = Math.sin(this.dist * 1.5) * 0.35 * go;
    c.h.set(q.hx + tr + wag * 0.6, q.hy + this.m3 * 0.02, q.hz - 0.25 * go); c.m.set(q.mx + tr * 0.5 + wag * 0.3, q.my, q.mz); c.b.set(mix(-r0, 0, go), mix(y0, 0.62, go), mix(zc, 1.0, go));
    c.th.set(-q.hx * 0.33, -0.78 * q.bow - 0.25, 1.68 * q.bow); c.tm.set(mix(-0.46 + 1.77 * this.m2, 0, go), -Math.max(0.6, q.my - 0.6) * 1.15, 0.1 + q.lean * 1.4); c.tb.set(0, -0.35, 2.7); c.bake();
    // Các đốt: phần cổ lấy trên đường cong, phần sau quấn vòng; đốt cuối là đuôi tự do.
    let phi = 0, was = 0; const spin = q.spin;
    const arch = (1 - this.m2) * (1 - span(this.dead, 0.72, 1.87)) * (1 - span(q.low, 0, 0.53));
    for (let i = 0; i < DOT; i++) {
      const s = i * KHUC, p = pos[i], R = day(s);
      if (s <= c.len) { c.at(s, p); continue; }
      const u = s - c.len, n = clamp(phi / TAU), rr = mix(r0, 1.97 * q.cr, clamp(n * 1.15)), step = was ? KHUC : u; phi += step / rr; was = 1;
      // Xoay cuộn: vòng dưới quay nhiều, chỗ nối cổ đứng yên.
      const f = phi + spin * span(phi, 0, 8), y = mix(y0, R, clamp(phi / (TAU * 0.92))) + 0.03 * Math.sin(t * 1.9 - i * 0.5) * (1 - clamp(n));
      // Pha đầu, khúc sau nhô cao phía sau gáy, vòng trước ngập một phần trong nước.
      const lift = arch * 1.21 * (span(phi, 0, 1.42) - span(phi, 1.42, 3.77));
      p.set(-rr * Math.cos(f), Math.max(R, y) + lift - 0.17 * span(phi, 2.6, 4.48), zc + rr * Math.sin(f));
      if (go) { const z = 1.0 + u * 0.6, w = span(u, 0, 2.4); _a.set(Math.sin((z + this.dist) * 2.0) * 0.95 * w, R, z); p.lerp(_a, go); }
      if (i > HA) {
        // Đuôi tự do: đi tiếp từ đốt trước theo hướng tiếp tuyến rồi bẻ dần.
        const j = i - HA, o = pos[i - 1]; if (j === 1) { _b.subVectors(o, pos[i - 2]); this.tailYaw = Math.atan2(_b.x, _b.z); } const yaw = this.tailYaw + q.ta * Math.min(1, j / 2.5) + q.tc * j + 0.07 * Math.sin(t * 1.6 - j * 0.6), pit = q.tp * Math.min(1, j / 3) + q.tq * j + 0.03 * Math.sin(t * 2.1 - j * 0.5), cp = Math.cos(pit); _a.set(o.x + Math.sin(yaw) * cp * KHUC, Math.max(R, o.y + Math.sin(pit) * KHUC), o.z + Math.cos(yaw) * cp * KHUC); p.lerp(_a, 1 - go);
      }
    }
    // Chót đuôi rung khi lấy đà.
    if (st === 'warn' || st === 'shift') pos[DOT - 1].y += 0.05 * Math.sin(t * 50);
    // Hướng lưng truyền dần từ giữa cuộn lên đầu và ra đuôi.
    ups[16].set(0, 1, 0); for (let i = 16; i >= 0; i--) this.frame(i, ups[Math.min(16, i + 1)], true); for (let i = 17; i < DOT; i++) this.frame(i, ups[i - 1], false);

    // Đầu nhìn thẳng tới mục tiêu, không phụ thuộc cổ cong thế nào.
    B.head.position.copy(pos[0]); quay(B.head.quaternion, q.hp + 0.02 * Math.sin(t * 1.9), q.yaw, q.rol); _a.set(0, 0.05, -0.1).applyQuaternion(B.head.quaternion); B.head.position.add(_a); k.holdAll();
    const angle = q.jaw * 0.97;
    k.nudge('jaw', 0, 0, 0, -angle); k.tow('jaw');
    k.nudge('hong', 0, 0, 0, -angle * 0.5).scale.set(1, 0.26 + Math.sin(angle * 0.5) * 1.51, Math.cos(angle * 0.5));
    k.nudge('luoi', 0, 0, 0.42 * (1 - q.tong), angle * 0.68 + 0.09 * Math.sin(t * 13) * q.tong, 0.15 * Math.sin(t * 7) * q.tong);
    B.luoi.scale.set(1, 1, 0.28 + 0.81 * q.tong);
    this.hood(t, Math.sin(t * 1.9));
    this.crown(st === 'dead' ? el : 0, st === 'dead' ? this.ground(b, floorAt, -2.05, -4.17) : 0);
    // Giáp ngực đi theo cổ ngay cả khi đầu nghiêng để lộ điểm yếu.
    _a.subVectors(c.p[14], c.p[18]).normalize();
    for (let i = 0; i < 3; i++) {
      const id = 'y' + (i + 1), y = B[id], open = ph === i ? this.open : 0;
      y.position.copy(c.m);
      quay(y.quaternion, Math.atan2(_a.z, _a.y), 0, -Math.asin(clamp(_a.x, -1, 1)) * 0.8);
      const size = i === 0 ? 1 - span(this.m2, 0.05, 0.53) : i === 1 ? span(this.m2, 0.37, 1) * (1 - span(this.m3, 0.04, 0.56)) : span(this.m3, 0.36, 1);
      y.scale.setScalar(Math.max(0.01, size));
      k.show(id, size > 0.02); k.show(id + 'gem', size > 0.02 && open < 0.3); k.show(id + 'hot', size > 0.02 && open >= 0.3);
      k.light('yeu' + (i + 1), ph === i ? this.beat(t) : 0);
    }
    const live = st === 'dead' ? 1 - span(el, 0.52, 2.28) : 1 - 0.84 * this.open;
    if (this.m3 > 0.035 && live > 0.015) this.spirits(t, live);
    k.show('g3', this.m3 > 0.02);
    k.show('linh', this.m3 > 0.035 && live > 0.015);
    (k.meshes.linh[0].material as THREE.Material).opacity = span(this.m3, 0.03, 0.42) * live;
    k.metal.color.setScalar(st === 'dead' ? mix(1, 0.64, span(el, 1.69, 3.68)) : 1);
    k.light('mat', q.mat);
    this.fx.update(t, this.m2, this.m3, this.open, st === 'intro' ? b.introT : -1, this.dead, q.low, q.ngoc);
  }

  private hood(t: number, br: number) {
    const q = this.e.q, B = this.k.bone, fold = span(this.dead, 1.15, 2.25);
    const spread = 0.69 + 0.37 * this.m2 + 0.08 * this.m3;
    for (const s of SIDES) {
      const hood = B[s < 0 ? 'bL' : 'bR'];
      hood.position.lerpVectors(this.c.h, this.c.m, 0.43);
      hood.position.z += 0.47; hood.position.y += 0.28 * (1 - fold);
      const flex = 0.03 * br + 0.047 * Math.sin(t * 30) * q.flap;
      quay(hood.quaternion, mix(0.05, -1.38, fold), -s * (q.gap * 0.76 + flex) * (1 - fold), -s * 0.11 * q.gap);
      hood.scale.set(spread, 0.78 + 0.27 * this.m2, 1);
    }
  }

  private ground(b: BossPose, floorAt: Parameters<BossView['update']>[3], x: number, z: number) {
    if (!floorAt) return 0;
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
    return floorAt(b.x + c * x + s * z, b.z + c * z - s * x) - b.y;
  }

  private readonly fallQ = new THREE.Quaternion();
  private crown(el: number, floor: number) {
    const m = this.k.bone.mu;
    m.scale.setScalar(Math.max(0.01, span(this.m3, 0.01, 0.86)));
    if (el < 0.44) return;
    const f = clamp((el - 0.44) / 1.14), bounce = clamp((el - 1.58) / 0.44);
    _a.set(-0.73 - 1.04 * f - 0.28 * bounce, 6.6 + 1.35 * f - (7.34 - floor) * f * f + 1.06 * bounce * (1 - bounce), -1.09 - 2.51 * f - 0.57 * bounce);
    m.position.lerp(_a, span(f, 0, 0.22));
    m.quaternion.slerp(quay(this.fallQ, 0.59 + 2.18 * f + 0.15 * bounce, 1.58 * f, -0.25 - 1.78 * f + 0.38 * bounce), span(f, 0, 0.22));
  }
  private tailYaw = 0;
  /** Hướng một đốt: trục +Z chỉ về đuôi, lưng giữ liền mạch với đốt kề. */
  private frame(i: number, from: THREE.Vector3, neck: boolean) {
    const p = this.pos, b = this.k.bone['c' + i], u = this.ups[i]; _z.subVectors(p[Math.min(DOT - 1, i + 1)], p[Math.max(0, i - 1)]).normalize(); const rise = clamp(-_z.y);
    _y.copy(from); if (neck) _y.z += 0.9 * rise * rise; else _y.y += 0.25; _y.addScaledVector(_z, -_y.dot(_z)).normalize(); u.copy(_y); _x.crossVectors(_y, _z); b.position.copy(p[i]); b.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); b.scale.set(1, 1, 1);
  }
  /** Hai xác lột thành hai đầu rắn trong suốt vươn hai bên. */
  private spirits(t: number, live: number) {
    const q = this.e.q, B = this.k.bone;
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, c = this.sc[n], out = n ? q.sR : q.sL, w = Math.sin(t * 1.4 + n * 2);
      const pre = n ? 'r' : 'l', H = B[pre + 'H'], J = B[pre + 'J'];
      const rise = span(this.m3, 0.02 + n * 0.08, 0.93) * live;
      const size = Math.max(0.01, Math.sqrt(rise));
      c.b.set(s * 1.25, 0.28, 0.89); c.tb.set(-s * 2.51, -2.25, 0.42);
      c.m.set(s * (2.85 * q.sw + 0.09 * w), 3.31 + q.sy * 0.5, 0.88 - out * 0.4); c.tm.set(s * 1.45, -3.5, 0.25);
      c.h.set(s * (2.96 * q.sw - 0.25 * out) + 0.12 * w, 6.59 + q.sy + 0.13 * w - Math.max(0, out) * 0.94, -0.18 - 1.61 * out);
      c.th.set(s * 2.22, -0.29, 1.73); c.bake();
      const f = c.len / ((LINH - 1) * LK);
      for (let i = 0; i < LINH; i++) c.at(i * LK * f, this.sp[i]);
      for (let i = 0; i < LINH; i++) {
        const b = B[pre + i];
        _z.subVectors(this.sp[Math.min(LINH - 1, i + 1)], this.sp[Math.max(0, i - 1)]).normalize();
        _y.set(0, 0.35, 1).addScaledVector(_z, -0.35 * _z.y - _z.z).normalize(); _x.crossVectors(_y, _z);
        b.position.copy(this.sp[i]); b.position.y *= rise;
        b.position.x += s * (1 - rise) * (0.73 + Math.sin(i * 0.52 + t * 4) * 0.38);
        b.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); b.scale.set(size, size, f * size);
      }
      H.position.copy(B[pre + '0'].position);
      quay(H.quaternion, -0.14 + 0.3 * Math.max(0, -out) + 0.06 * w, q.yaw * 0.42 + s * (0.98 - 0.49 * out), s * 0.08 * w);
      H.scale.setScalar(size * 0.8);
      this.k.tow(pre + 'H'); this.k.nudge(pre + 'J', 0, 0, 0, -q.sj);
      J.position.lerp(H.position, 1 - H.scale.x); J.scale.copy(H.scale);
    }
  }
}
export const view = (): BossView => new XaView();
