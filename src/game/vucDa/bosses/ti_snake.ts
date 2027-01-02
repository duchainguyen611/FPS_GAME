import * as THREE from 'three';
import { singing, type Voice } from '../mouth';
import { XaFx } from './ti_snake_fx';
import { Duong, quang, VUON } from './ti_snake_duong';
import { BO, Vet } from './ti_snake_than';
import { craft, type BossPose, type BossView } from '../zodiac';
import { clamp, Hinh, mix, nhip, quay, SIDES, So, span, wrap, type Khung } from './ty_rat_khung';
import { day, DOT, KHUC, LINH, LK, SN, SUON, TREO, TRON as KHO, xaHinh } from './ti_snake_hinh';

const TAU = Math.PI * 2, HA = 25, V = () => new THREE.Vector3(), _n = V(), _a = V(), _b = V(), _c = V(), _x = V(), _y = V(), _z = V(), _w = { x: 0, z: 0 }, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), TRUC = new THREE.Vector3(0, 0, 1), NGANG = new THREE.Vector3(1, 0, 0);
/** Giờ phim nó há miệng vồ về phía máy quay lúc rẽ nước tới sát. */
const ngoam = (i: number) => span(i, 3.28, 3.46) * (1 - span(i, 3.53, 3.68));
/** Độ cao giáp ngực và đỉnh đầu theo pha, khớp hộp trong ti_snake.body.ts (yếu: pha 1 y 1,8–2,9; pha 2, 3 y 2,6–4,1; z −1,9…−1,5). */
/** Đốt thân nằm theo mặt sàn: bậc cao hoặc thấp hơn chỗ đứng tới chừng này mét (cao hơn thì BossRoom đã đẩy cả thân ra), dốc lên mỗi mét thân, và khoảng thân nằm ngang trước mép bậc. */
const BAC = 0.7, DOC = 1.1, HIEN = 0.35;
/** Giáp ngực và khúc cổ gục phủ lên các điểm này: nằm trên chỗ cao nhất. */
const NAM = [[0.45, -1.84], [0.45, -1.2], [0.45, -2.5], [1, -1.84], [-0.1, -1.84]] as const;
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
  duoi: 0, ta: 0, tc: 0, tp: 0, tq: 0, vat: 0, // đuôi nhấc lên quật: phần rời đất, lệch hướng, cong, nâng gốc, nâng mỗi đốt; quằn quại
  mat: 1.4, ngoc: 1, sL: 0, sR: 0, sy: 0, sw: 1, sj: 0.83, // mắt, ngọc; hai xác lột vươn tới, cao thêm, rộng; vương miện rơi
};

/** Cuộn siết: miệng vòng cách tâm bao xa; góc đã quấn sau `u` mét kể từ gốc cổ và bán kính ở góc ấy (trong nhỏ gác trên, ngoài lớn nằm đất). */
const VONG = 2.9, TRON = TAU * 0.92, DAI = TRON * 1.75, vongXa = (f: number) => mix(1.2, 2.3, clamp(f / TRON)), vongGoc = (u: number) => (u > DAI ? TRON + (u - DAI) / 2.3 : (TRON / 1.1) * (Math.sqrt(1.44 + (2.2 * u) / TRON) - 1.2));

class XaView extends Hinh implements BossView {
  readonly k: Khung = xaHinh();
  private readonly fx = new XaFx(this.k);
  readonly e = new So({ ...REST });
  private readonly c = new Cong(); private readonly sc = [new Cong(), new Cong()];
  private readonly pos = Array.from({ length: DOT }, V); private readonly ups = Array.from({ length: DOT }, V); private readonly sp = Array.from({ length: LINH }, V);
  /** Bên phải của mang: thường là +x của thân, trong phim thì theo hướng đang bò. */ private readonly phai = new THREE.Vector3(1, 0, 0);
  /** Các điểm trên trục cổ mà xương mang bám vào. */ private readonly moc = Array.from({ length: SUON + 1 }, V);
  /** Mặt sàn dưới từng đốt so với chỗ đứng, và phần của đốt đi theo nó (cổ dựng cao: 0, thân cuộn: 1). */ private readonly san = new Float32Array(DOT); private readonly theo = new Float32Array(DOT);
  /** Đường thân cho lụa né theo. */ private readonly than = { p: this.pos, r: Float32Array.from({ length: DOT }, (_, i) => day(i * KHUC)) };
  /** Vệt thân sau nằm theo, và cỡ cổ đã làm mượt để thân không giật theo từng cái gật đầu. */ private readonly vet = new Vet(day); private cl = 0;
  /** 0: thân nằm theo vệt bò; 1: cả thân đã lùa vào vòng cuộn siết (chỉ chiêu B). Chiều cuộn. */ private thu = 0; private ben = 1; private mieng = 0; /** Đuôi đang nhấc, hạ xuống từ từ. */ private duoi = 0;
  private readonly raw = Array.from({ length: DOT }, V);
  private on = false; private who = 1; 
  constructor() { super(); this.root = this.k.root; this.reset(); }
  reset() { super.reset(); this.on = false; this.thu = this.cl = this.duoi = 0; this.cao.fill(0); this.vet.reset(); }
  /** Miệng đang phun: chiêu ba đầu thì là đầu tới lượt. */
  mouth(out: THREE.Vector3) { return this.k.bone[this.who === 0 ? 'lH' : this.who === 2 ? 'rH' : 'head'].localToWorld(out.set(0, -0.2, -1.45)); }

  update(b: BossPose, t: number, dt: number, floorAt?: (x: number, z: number) => number, voice?: Voice | null) {
    dt = clamp(dt, 0, 0.1); const ph = this.begin(b, t, dt), { e, k } = this, g = e.goal, B = k.bone, el = t - b.at, st = b.state, a = b.action, { up, hit } = nhip(b, t), sw = Math.sin(t * 1.15), br = Math.sin(t * 1.9); let rate = 7, shake = 0, thu = 0;
    const lv = this.m2 + this.m3, H = lv < 1 ? mix(DAU[0], DAU[1], lv) : mix(DAU[1], DAU[2], lv - 1), M = lv < 1 ? mix(NGUC[0], NGUC[1], lv) : mix(NGUC[1], NGUC[2], lv - 1);
    e.home();
    g.hx = 0.18 * sw - 0.24 * this.m2;
    g.hy = H + 0.072 * br; g.my = M; g.mx = 0.32 * this.m2 + 0.065 * Math.sin(t * 1.15 - 0.8);
    g.hz = -1.76 + 0.44 * this.m2; g.mz = -0.98;
    g.gap = mix(0.79, 0.15, this.m2) - 0.09 * this.m3;
    g.hp = mix(-0.31, -0.225, this.m2) + 0.041 * sw;
    g.jaw = 0.72 + 0.104 * br; g.tong = 0.79 + Math.sin(t * 3.1) * 0.16;
    this.who = 1;
    const see = b.look ? clamp(wrap(Math.atan2(b.x - b.look.x, b.z - b.look.z) - b.yaw), -1, 1) : 0; if (st !== 'dead' && st !== 'exposed' && st !== 'intro') g.yaw = see * 0.71 + 0.11 * sw;

    const i = st === 'intro' ? b.introT : 9, bay = i < VUON;
    if (st === 'intro') {
      if (bay) {
        // Trườn tới: mang cụp, miệng ngậm, lưỡi thò ra thụt vào; trồi khỏi nước vươn hết cỡ thì mang bung, miệng há.
        const len = span(i, 3.7, VUON), bung = span(i, 3.98, 4.28), le = Math.max(0, Math.sin(i * 5.2)) ** 3;
        g.hx = 0; g.hy = H + 1.75; g.my = M + 0.55; g.hz = -1.95; g.mz = -1.05; g.mx = 0; g.hp = mix(0.1, 0.3, len); g.gap = mix(1.35, -0.08, bung); g.flap = bung; g.jaw = 0.06 + 0.98 * bung + 0.9 * ngoam(i); g.tong = Math.max(le, bung); g.mat = 1.6 + 1.4 * bung;
      } else {
        // Vươn hết cỡ rồi hạ dần về thế đứng, mang vẫn bành.
        const ha = span(i, VUON, 4.9), s = b.boast ?? 0, k = b.boast === undefined ? 0 : span(s, 0.02, 0.12) * (1 - span(s, 0.93, 1)); rate = 11;
        g.hy += 1.75 * (1 - ha); g.my += 0.55 * (1 - ha); g.hz -= 0.19 * (1 - ha); g.hp = mix(0.3, g.hp, ha); g.gap = mix(-0.08, 0.4, ha); g.flap = 1 - ha; g.jaw = mix(1.04, 0.3, ha); g.mat = 2.4;
        if (k) this.noi(s, k, t, H, M); if (k) { rate = s > 0.76 && s < 0.86 ? 30 : 13; shake = span(s, 0.45, 0.5) * (1 - span(s, 0.62, 0.7)); }
      }
    } else if (st === 'warn' || st === 'track' || st === 'select') {
      const w = st === 'warn' ? up : 0.15 * span(el, 0, 0.5); g.mat = 1.4 + 1.6 * w; rate = 9;
      if (a === 'A') { g.hz = mix(-1.55, -0.35, w); g.hy = H + 0.15 * w; g.mz = -1 - 0.15 * w; g.hp = 0.42 * w; g.jaw = 0.1 + 0.35 * w; g.gap *= 1 - 0.9 * w; g.bow = 1.25; g.hx = 0; }
      else if (a === 'D') { g.hy = H + 0.55 * w; g.hz = -1.3 - 0.5 * w; g.hp = 0.75 * w; g.jaw = 0.1 + 0.85 * w; g.tong = 0; g.gap *= 1 + 0.35 * w; }
      else if (a === 'B') { thu = st === 'warn' ? 1 : 0; g.hy = H - 0.75 * w; g.my = M - 0.1 * w; g.hz = -1.35; g.hp = -0.12 * w; g.gap = 1.35; }
      else if (a === 'E') { g.duoi = w; g.hx = -0.95 * w; g.hy = H - 0.5 * w; g.hz = -1.3; g.rol = 0.28 * w; g.yaw = see * 0.6 - 0.35 * w; g.ta = 0.5 * w; g.tc = 0.05; g.tp = 1.15 * w; g.tq = 0.03; g.jaw = 0.25 * w; }
      else if (a === 'C') { g.hy = H - 1.1 * w; g.my = M - 0.35 * w; g.hz = -1.7; g.hp = -0.5 * w; g.gap = mix(g.gap, 1.2, w); g.sL = g.sR = -0.5 * w; g.sy = 0.5 * w; g.sw = 1 + 0.35 * w; shake = 0.5 * w; g.ngoc = 1 + 2 * w; }
      else if (a === 'F') { const i = clamp(b.beat, 0, 2); this.who = i; g.gap = 0; g.jaw = 0.25; g.hy = H + 0.2; if (i === 0) { g.sL = -w; g.sj = 0.5; g.hx = 0.3; } else if (i === 1) { g.hz = mix(-1.55, -0.4, w); g.hp = 0.35 * w; g.jaw = 0.2 + 0.35 * w; } else { g.sR = -w; g.sj = 0.5; g.hx = -0.3; } }
      else if (a === 'X') { g.hz = mix(-1.55, -0.2, w); g.hy = H - 0.2 * w; g.jaw = 0.1 + 0.5 * w; g.hp = 0.15 * w; g.bow = 1.5; g.hx = 0.35 * w; g.rol = -0.15 * w; }
      else if (a === 'Y') { g.duoi = w; g.tp = 1.2 * w; g.tc = 0.05; g.tq = 0.05; g.ta = -0.3; g.hy = H - 0.35 * w; g.jaw = 0.2; }
    } else if (st === 'active') {
      const s = span(hit, 0, 0.16); rate = 20; g.mat = 3;
      if (a === 'A') { const q = clamp(hit / 2.6); g.hy = H - 0.75; g.hz = -2.75; g.my = M; g.mz = -1.1; g.jaw = 1.05; g.hp = -0.02 + 0.03 * Math.sin(t * 21); g.yaw = mix(0.55, -0.55, q) + see * 0.3; g.hx = mix(-0.4, 0.4, q); g.gap *= 0.1; g.bow = 0.7; g.flap = 0.5; rate = 13; shake = 0.25; }
      else if (a === 'D') { const n = Math.max(0, Math.sin(clamp(hit / 1.2) * TAU)); g.hy = H + 0.2 - 0.35 * n; g.hz = -2.25; g.hp = -0.85; g.jaw = 1.05; g.hx = 0.55 * Math.sin(hit * 2.6); g.tong = 0; rate = 10; }
      else if (a === 'B') { g.hy = H + 0.35; g.my = M; g.hz = -1.25; g.gap = 0; g.jaw = 0.8; g.hp = 0.15; rate = 8; shake = 0.4; }
      else if (a === 'E') { const q = span(hit, 0, 0.42); g.duoi = 1 - span(hit, 0.9, 1.9); g.hx = mix(-0.95, 0.75, q); g.hy = H - 0.7; g.rol = mix(0.28, -0.25, q); g.jaw = 0.75; g.ta = mix(0.5, -0.95, q); g.tc = mix(0.05, -0.09, q); g.tp = mix(1.15, 0.16, q); g.yaw = mix(-0.35, 0.35, q); rate = 16; shake = 0.3; }
      else if (a === 'C') { const q = 1 - span(hit, 0.15, 0.6); g.hy = H + 0.45; g.hz = -1.4; g.hp = 0.4; g.jaw = 0.95; g.gap = -0.12; g.sL = g.sR = 0.7 * q; g.sy = 0.4; g.sw = 1.45; g.sj = 0.9; g.ngoc = 3.5; shake = 0.7 * q; g.flap = 1; }
      else if (a === 'F') { const i = clamp(b.beat, 0, 2), q = 1 - 0.6 * span(hit, 0.3, 0.8); this.who = i; g.gap = 0; g.jaw = 0.3; if (i === 0) { g.sL = 1.35 * q; g.sj = 1; } else if (i === 1) { g.hz = -1.55 - 1.4 * q; g.hy = H - 0.75 * q; g.jaw = 1.05; } else { g.sR = 1.35 * q; g.sj = 1; } }
      else if (a === 'X') { const q = s * (1 - 0.5 * span(hit, 0.25, 0.6)); g.hz = -1.55 - 2.0 * q; g.hy = mix(H, 2.1, q); g.mz = -1 - 0.25 * q; g.hp = -0.25; g.jaw = hit < 0.12 ? 1.1 : 0.25; g.bow = 0.5; rate = 26; }
      else if (a === 'Y') { g.duoi = 1 - span(hit, 0.7, 1.6); g.tp = 0.05; g.tc = 0.02; g.ta = 0.35; g.jaw = 0.5; }
      else if (a) g.jaw = 0.5;
    } else if (st === 'recover') rate = 5;
    else if (st === 'solve') {
      const j = Math.sin(t * 8) * (0.5 + 0.5 * Math.sin(t * 1.4)); rate = 8; g.vat = 0.6 + 0.4 * Math.sin(t * 1.1); g.mat = 0.9; g.hp = -0.25; g.jaw = 0.35; g.tong = 0.8;
      if (ph === 0) { g.hy = H - 0.65; g.hx = 0.6 * Math.sin(t * 1.6); g.rol = 0.3 * Math.sin(t * 1.6 + 0.6); g.gap = 1.2; }
      else if (ph === 1) { g.hx = 0.35 * j; g.hy = H - 0.35; g.hp = 0.35; g.jaw = 0.6; g.gap = 1.1; }
      else { g.hy = H - 0.8; g.hx = 0.3 * j; g.sy = -1.0; g.sw = 1.25; g.sL = 0.4; g.sR = 0.4; g.gap = 0.75; }
    } else if (st === 'exposed') {
      const p = Math.sin(t * 2.4); rate = 8; g.mat = 0.6; g.yaw = 0; g.gap = ph === 2 ? 0.25 : ph === 1 ? 0.75 : 1.15; g.my = M; g.mx = 0; g.mz = -1.02; g.lean = 0; g.jaw = 0.42 + 0.07 * p; g.tong = 1; g.bow = 0.6;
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
      g.vat = 0.8 * coil;
      g.flap = flare; shake = 0.49 * flare; g.sj = 0.84 + 0.29 * flare;
    } else if (st === 'dead') {
      const recoil = span(el, 0, 0.44) - span(el, 0.55, 1.33);
      const buckle = span(el, 0.76, 1.94), drop = span(el, 1.16, 2.19);
      const bounce = span(el, 2.2, 2.34) - span(el, 2.34, 2.6);
      const still = span(el, 2.24, 3.51);
      rate = 18; g.my = mix(M, 0.64 + Math.max(...NAM.map(([x, z]) => this.ground(b, floorAt, x, z))), buckle); g.mz = mix(-0.98, -1.84, buckle);
      g.mx = 0.33 + 0.12 * buckle; g.lean = mix(0.25, 1.45, buckle);
      g.hx = mix(-0.28 - 0.42 * recoil, 1.48, drop);
      g.hy = mix(H + 0.48 * recoil, 0.715 + this.ground(b, floorAt, 1.78, -3.95), drop) + 0.16 * bounce;
      g.hz = mix(-1.32 + 0.64 * recoil, -3.39, drop);
      g.hp = mix(0.1 + 0.51 * recoil, -0.09, drop);
      g.rol = -0.25 * recoil - 0.83 * drop - 0.31 * still;
      g.yaw = -0.48 * drop; g.jaw = mix(0.8 + 0.23 * recoil, 0.18, drop);
      g.tong = 0.68 - 0.35 * drop; g.gap = 0.04 + 0.87 * buckle;
      g.mat = 1.8 * (1 - span(el, 1.56, 2.64));
      g.bow = mix(1, 0.18, drop); 
      g.sj = 1; g.sL = g.sR = -0.51 * recoil; shake = 0.52 * recoil;
    }
    // Khi đã nằm im, dừng cả nhịp thở, lưỡi, đuôi và lụa.
    if (st === 'dead') t = Math.min(t, b.at + 3.52);
    const mk = craft(b);
    if (mk) {   // Hất vỏ lột ra ngoài: rụt đầu lấy đà rồi văng mạnh về trước
      const u = mk.t, k = span(u, -0.45, -0.05) * (1 - span(u, 0, 0.1)), hit = span(u, 0, 0.1) * (1 - span(u, 0.35, 0.8)); rate = u > 0 && u < 0.3 ? 26 : 10; g.hz += 1.1 * k - 1.1 * hit; g.hy += 0.35 * k - 0.5 * hit; g.hp += 0.4 * k - 0.15 * hit; g.jaw = 0.25 + 0.8 * hit; g.hx += 0.9 * k - 1.1 * hit; g.gap *= 1 - 0.8 * Math.max(k, hit); g.mat = 1.4 + 1.4 * k; shake = 0.35 * hit;
    }
    if (this.first || bay) { e.snap(); this.first = false; } else e.blend(rate, dt);
    const q = e.q;

    // Trườn: thân sau nằm đúng trên vệt gốc cổ đã bò qua; ngực và cổ dựng thì vẫn theo boss.
    const { c, pos, ups, vet, raw } = this;
    this.phai.set(1, 0, 0); if (bay) this.boi(i, b); else {
    if (st === 'intro' && !this.on) this.nam(b);
    const moi = vet.step(b.x, b.z, b.yaw, dt) || !this.on; this.on = true;
    const J0 = vet.raVong(b.x, b.z, VONG); if (!this.thu) { this.ben = vet.chieu(b.x, b.z, J0); this.mieng = J0; } const J = this.mieng += clamp(J0 - this.mieng, -6 * dt, 6 * dt); this.thu = clamp(this.thu + (thu ? dt / 1.9 : -dt / 2)); this.duoi = q.duoi = Math.max(q.duoi, this.duoi - 1.7 * dt); const go = st === 'dead' ? 0 : vet.di, tr = shake ? Math.sin(t * 47) * 0.02 * shake : 0; this.root.position.set(b.x, b.y, b.z); this.root.rotation.y = b.yaw;

    // Cổ: từ gốc nằm sát đất phía sau vươn lên qua giáp ngực tới đầu. Lúc cuộn siết thì gốc cổ gác lên vòng trên cùng và quay theo cuộn.
    const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw), gx = cy * (vet.px - b.x) - sy * (vet.pz - b.z), gz = sy * (vet.px - b.x) + cy * (vet.pz - b.z), hg = vet.huong - b.yaw, wag = Math.sin(vet.dai * 0.95) * 0.3 * go;
    c.h.set(q.hx + tr + wag * 0.6, q.hy + this.m3 * 0.02, q.hz - 0.25 * go); c.m.set(q.mx + tr * 0.5 + wag * 0.3, q.my, q.mz); c.b.set(gx, 0.62, gz); c.tb.set(Math.sin(hg) * 2.7, -0.35, Math.cos(hg) * 2.7);
    const K = span(this.thu, 0, 0.5), dai = (DOT - 1) * KHUC - (this.cl || 5), S = mix(J, dai, span(this.thu, 0.05, 1)); let w0 = 0;
    if (K) { vet.dau(); vet.tai(J, _w); const x = _w.x - b.x, z = _w.z - b.z; w0 = Math.atan2(sy * x + cy * z, cy * x - sy * z) - this.ben * vongGoc(S); _a.set(Math.cos(w0) * 1.2, 1.42, Math.sin(w0) * 1.2); _b.set(-Math.sin(w0), 0, Math.cos(w0)).multiplyScalar(2.4 * this.ben).setY(-0.45); c.b.lerp(_a, K); c.tb.lerp(_b, K); }
    c.th.set(-q.hx * 0.33, -0.78 * q.bow - 0.25, 1.68 * q.bow); c.tm.set(-0.46 + 1.77 * this.m2, -Math.max(0.6, q.my - 0.6) * 1.15, (0.1 + q.lean * 1.4) * clamp((c.b.z - q.mz) / 2, -0.3, 1)); c.bake();
    this.cl = moi || !this.cl ? c.len : clamp(mix(c.len, this.cl, Math.exp(-2.5 * dt)), c.len * 0.9, c.len * 1.1);
    // Các đốt: phần cổ lấy trên đường cong, phần sau nằm trên vệt.
    const co = this.cl, song = 1 - span(this.dead, 0.3, 1.9), nhich = 0.17 * Math.sin(t * 0.55) * (1 - go) * (1 - K) * song; let i0 = 0; vet.dau();
    for (let i = 0; i < DOT; i++) {
      const s = i * KHUC, p = pos[i], R = day(s), u = s - co; this.theo[i] = span(u, 0, 1.4); if (u <= 0) { c.at(s * (c.len / co), p); i0 = i + 1; continue; }
      // Lùa vào cuộn: khúc sau vẫn bò trên vệt cũ tới miệng vòng rồi quấn lên. Nằm nghỉ thì cả thân nhích tới nhích lui dọc theo vệt, như đang thở.
      vet.tai((K ? Math.max(mix(u, J, K), J + u - S) : u) + nhich * span(u, 0.8, 4.2), _w); const x = _w.x - b.x, z = _w.z - b.z; p.set(cy * x - sy * z, mix(0.62, R, span(u, 0, 1.2)), sy * x + cy * z);
      if (K && u < S) { const f = vongGoc(u), r = vongXa(f), a = w0 + this.ben * f; p.lerp(_a.set(Math.cos(a) * r, Math.max(R, mix(1.42, R, clamp(f / TRON))), Math.sin(a) * r), K); }
    }
    if (K) this.tron(i0, Math.round((co + S) / KHUC), K);
    // Đứng yên thì chỉ chót đuôi ngoe nguẩy; trúng bẫy thì cả thân quằn.
    for (let i = DOT - 1; i >= i0; i--) {
      const u = i * KHUC - co, j = Math.max(0, i - 28) / 7, la = 0.26 * j * j * Math.sin(t * 1.3 - j * 3.2) * song * (1 - 0.7 * go) + q.vat * 0.3 * span(u, 0.6, 4) * Math.sin(t * 6.5 - i * 0.85); raw[i].copy(pos[i]);
      if (la) { _b.subVectors(pos[Math.min(DOT - 1, i + 1)], pos[i - 1]).setY(0).normalize(); raw[i].x += _b.z * la; raw[i].z -= _b.x * la; } raw[i].y += 0.1 * j * (0.5 + 0.5 * Math.sin(t * 0.9)) * song;
    }
    for (let i = i0; i < DOT; i++) pos[i].copy(raw[i]);
    this.drape(b, floorAt, K, i0, moi ? Infinity : (3.5 + 2.2 * vet.toc + 16 * K) * dt);
    if (q.duoi > 0.004) this.quat(t);
    // Chót đuôi rung khi lấy đà.
    if (st === 'warn' || st === 'shift') pos[DOT - 1].y += 0.05 * Math.sin(t * 50);
    // Hướng lưng truyền dần từ giữa cuộn lên đầu và ra đuôi.
    ups[16].set(0, 1, 0); for (let i = 16; i >= 0; i--) this.frame(i, ups[Math.min(16, i + 1)], true); for (let i = 17; i < DOT; i++) this.frame(i, ups[i - 1], false);
    }

    // Đầu nhìn thẳng tới mục tiêu, không phụ thuộc cổ cong thế nào.
    B.head.position.copy(pos[0]); quay(B.head.quaternion, q.hp + 0.02 * Math.sin(t * 1.9), q.yaw, q.rol); if (bay) B.head.quaternion.slerp(this.dauQ, 1 - this.dung); _a.set(0, 0.05, -0.1).applyQuaternion(B.head.quaternion); B.head.position.add(_a); k.holdAll();
    q.jaw = singing(b.kind, q.jaw, voice); const angle = q.jaw * 0.97;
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
      if (bay) { y.position.copy(this.nguc); y.quaternion.copy(this.ngucQ); } else { y.position.copy(c.m); quay(y.quaternion, Math.atan2(_a.z, _a.y), 0, -Math.asin(clamp(_a.x, -1, 1)) * 0.8); }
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
    this.fx.update(t, this.m2, this.m3, this.open, st === 'intro' ? i : -1, this.dead, q.ngoc, this.than, this.ngucQ, st === 'intro' ? 1 - span(i, VUON - 0.5, VUON + 0.5) : 0, this.k.root.position.y - b.y);
  }

  /**
   * Mang mọc từ cổ: từng khúc xương nằm đúng trên trục cổ, hướng theo dây cung giữa hai điểm cổ liền nhau, nên cổ uốn thế nào gốc mang cũng chìm trong thân.
   * `gap` 0: xòe hết; lớn dần: xương sườn cụp lại, mang hẹp đi và ngả ra sau. Khuyên ngọc rủ thẳng từ viền.
   */
  private hood(t: number, br: number) {
    const q = this.e.q, B = this.k.bone, p = this.moc, len = clamp(this.c.l[16] * 1.06, 1.7, 3.3), top = 0.2, step = len / SUON;
    const cup = clamp(q.gap / 1.35, -0.1, 1), rongRa = (0.84 + 0.24 * this.m2 + 0.05 * this.m3) * mix(1, 0.4, Math.max(0, cup) ** 1.6) * (1 + 0.012 * br);
    for (let i = 0; i <= SUON; i++) { const s = (top + i * step) / KHUC, j = Math.floor(s); p[i].lerpVectors(this.pos[j], this.pos[j + 1], s - j); }
    // Cổ bè ngang theo mang cho liền khối.
    for (let i = 1; i <= 5; i++) B['c' + i].scale.x = 1 + 0.2 * (1 - cup) * Math.sin((Math.PI * i) / 6);
    for (let i = 0; i < SUON; i++) {
      const j = Math.round((top + (i + 0.5) * step) / KHUC); _z.subVectors(p[i + 1], p[i]); const dai = _z.length(); _z.divideScalar(dai);
      // Cổ cong gắt thì viền mang chỉ cong bớt cho tròn, khỏi gãy góc; tâm khúc vẫn nằm đúng giữa cổ.
      _z.lerp(_a.subVectors(p[SUON], p[0]).normalize(), 0.45).normalize(); _c.addVectors(p[i], p[i + 1]).multiplyScalar(0.5).addScaledVector(_z, -dai / 2);
      // Cổ vặn thì mang chỉ vặn theo một nửa: gốc nằm trên trục nên xoay quanh trục không làm hở, hai bên vẫn cân.
      _x.crossVectors(this.ups[j], _z).normalize(); _a.copy(this.phai).addScaledVector(_z, -_z.dot(this.phai)); if (_a.lengthSq() > 0.05) _x.lerp(_a.normalize(), 0.5).normalize(); _y.crossVectors(_z, _x); _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
      for (const d of SIDES) {
        const o = B[(d < 0 ? 'bL' : 'bR') + i], rung = 0.02 * br + 0.05 * Math.sin(t * 30 - i * 0.9) * q.flap;
        o.position.copy(_c); o.quaternion.copy(_q).multiply(_r.setFromAxisAngle(TRUC, d * (0.5 * Math.max(0, cup) + rung))); o.scale.set(rongRa, 1, dai / SN);
      }
    }
    for (const d of SIDES) TREO.forEach(({ khuc, at }, i) => {
      // Đúng điểm trên viền như da mang: trộn khúc xương giữ chỗ treo với hai khúc kề.
      const o = B[(d < 0 ? 'kL' : 'kR') + i]; o.position.set(0, 0, 0);
      for (const [j, w] of KHO) { const g = B[(d < 0 ? 'bL' : 'bR') + (khuc + j)]; o.position.addScaledVector(_a.set(at.x * d, at.y, at.z - j * SN).multiply(g.scale).applyQuaternion(g.quaternion).add(g.position), w); }
      quay(o.quaternion, 0.07 * Math.sin(t * 2.3 + i * 1.7), this.e.q.yaw * 0.3 - d * 0.25, d * (0.05 + 0.07 * Math.sin(t * 1.9 + i)));
    });
  }

  /** Chỗ thân từ vệt bẻ vào vòng cuộn (đốt thứ `n`): bo tròn, rồi giãn lại cho các đốt cách đều. */
  private tron(i0: number, n: number, k: number) {
    const { pos } = this, a = Math.max(i0 + 1, n - 5), e = Math.min(DOT - 2, n + 5);
    for (let r = 0; r < 8; r++) for (let i = a; i <= e; i++) { const p = pos[i]; _a.addVectors(pos[i - 1], pos[i + 1]).multiplyScalar(0.5); p.lerp(_a, 0.5 * k * (1 - Math.abs(i - n) / 6)); }
    for (let i = i0; i < DOT; i++) { _b.subVectors(pos[i], pos[i - 1]).setLength(KHUC).add(pos[i - 1]); pos[i].lerp(_b, Math.min(1, k * 3)); }
  }
  /** Đuôi nhấc khỏi đất: đi tiếp từ đốt {@link HA} theo hướng thân rồi bẻ dần; `duoi` là phần rời khỏi chỗ nằm. */
  private quat(t: number) {
    const { pos } = this, q = this.e.q; _b.subVectors(pos[HA], pos[HA - 2]); const huong = Math.atan2(_b.x, _b.z), goc = pos[HA].y - day(HA * KHUC); _c.copy(pos[HA]);
    for (let i = HA + 1; i < DOT; i++) {
      const j = i - HA, yaw = huong + q.ta * Math.min(1, j / 3) + q.tc * j + 0.05 * Math.sin(t * 1.6 - j * 0.6), pit = q.tp * span(j, 0, 3.5) + q.tq * j, cp = Math.cos(pit);
      _c.x += Math.sin(yaw) * cp * KHUC; _c.y = Math.max(goc + day(i * KHUC), _c.y + Math.sin(pit) * KHUC); _c.z += Math.cos(yaw) * cp * KHUC; const o = pos[i - 1]; _a.copy(pos[i]).lerp(_c, q.duoi).sub(o).setLength(KHUC).add(o); pos[i].copy(_a);
    }
  }

  /** Đường vào sân trong phim; hướng đầu, giáp ngực lúc còn bò; 0 … 1: đầu đã ngẩng về thế đứng. */
  private readonly duong = new Duong(); private readonly dauQ = new THREE.Quaternion(); private readonly nguc = V(); private readonly ngucQ = new THREE.Quaternion(); private dung = 0; private readonly tam = V();
  /** Phim, trước lúc đứng dậy: cả thân nằm trên đường đầu đã đi qua, chỉ tuỳ giờ phim. */
  private boi(i: number, b: BossPose) {
    const { c, pos, ups, duong: D, e: { q }, tam } = this;
    c.b.set(0, 0.62, 1); c.tb.set(0, -0.35, 2.7); c.h.set(q.hx, q.hy, q.hz); c.m.set(q.mx, q.my, q.mz); c.th.set(0, -0.78 * q.bow - 0.25, 1.68 * q.bow); c.tm.set(-0.46, -Math.max(0.6, q.my - 0.6) * 1.15, 0.1 + q.lean * 1.4); c.bake();
    const S = quang(D, i, c.len), noi = span(i, 3.6, 4.25), song = D.chang.song; this.on = false; this.thu = 0; this.dung = span(S - D.dai, c.len * 0.5, c.len);
    D.tai(S - 5, tam).multiplyScalar(1 - span(i, 3.3, 3.9));
    for (let n = DOT - 1; n >= 0; n--) {
      const s = S - n * KHUC, p = pos[n], R = day(n * KHUC); if (s > D.dai) { c.at(c.len - (s - D.dai), p); p.sub(tam); continue; }
      D.tai(s, p, _n); if (s > song) p.y = mix(p.y, 0, noi * span(s, song, song + 4)); p.addScaledVector(_n, mix(R, 0.62, span(s, D.dai - 1.2, D.dai))).sub(tam); ups[n].copy(_n);
    }
    for (let n = DOT - 1; n >= 0; n--) { const len = S - n * KHUC > D.dai; this.frame(n, len ? ups[Math.min(DOT - 1, n + 1)] : ups[n], len); }
    // Đầu hướng theo đường đi, mũi là −z; giáp ngực ốp mặt bụng
    const at = c.l[16] / KHUC, j = Math.floor(at), f = at - j; _z.subVectors(pos[1], pos[0]).normalize(); _y.copy(ups[0]).addScaledVector(_z, -ups[0].dot(_z)).normalize(); _x.crossVectors(_y, _z); this.dauQ.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)).multiply(_r.setFromAxisAngle(NGANG, 0.34 * ngoam(i)));
    this.nguc.lerpVectors(pos[j], pos[j + 1], f); _y.subVectors(pos[j], pos[j + 1]).normalize(); _z.copy(ups[j]).addScaledVector(_y, -ups[j].dot(_y)).normalize(); _x.crossVectors(_y, _z); this.ngucQ.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); this.phai.copy(_x);
    const s = Math.sin(b.yaw), k = Math.cos(b.yaw); this.root.position.set(b.x + k * tam.x + s * tam.z, b.y + tam.y, b.z + k * tam.z - s * tam.x); this.root.rotation.y = b.yaw;
  }
  /** Hết đoạn bò trong phim: thân nằm lại đúng đường vừa đi. */
  private nam(b: BossPose) {
    const D = this.duong, s = Math.sin(b.yaw), k = Math.cos(b.yaw), ra = (m: number, o: { x: number; z: number }) => { D.tai(m, _a); o.x = b.x + k * _a.x + s * _a.z; o.z = b.z + k * _a.z - s * _a.x; }; ra(D.dai, _w); const x = _w.x, z = _w.z; ra(D.dai - 0.3, _w);
    this.vet.dat(b.x, b.z, x, z, Math.atan2(_w.x - x, _w.z - z), (n, o) => ra(D.dai - (n + 1) * BO.buoc, o)); this.on = true; this.cl = 0;
  }
  /** Vừa nói vừa diễn. `s`: đã nói mấy phần câu; `k`: độ nhập vai. */
  private noi(s: number, k: number, t: number, H: number, M: number) {
    const g = this.e.goal, den = span(s, 0.04, 0.16) * (1 - span(s, 0.4, 0.47)), lui = span(s, 0.23, 0.3) - span(s, 0.33, 0.39), doc = span(s, 0.43, 0.5) * (1 - span(s, 0.67, 0.74)), da = span(s, 0.68, 0.755) * (1 - span(s, 0.775, 0.795)), mo = span(s, 0.775, 0.797) * (1 - span(s, 0.865, 0.94)), cao = span(s, 0.87, 0.95), lac = Math.sin((s - 0.04) * 2 * Math.PI * 5.2), quet = span(s, 0.79, 0.865), go = (n: 'hy' | 'hz' | 'hx' | 'my' | 'mz' | 'mx' | 'hp' | 'yaw' | 'rol' | 'jaw' | 'gap' | 'tong' | 'flap' | 'bow' | 'mat', v: number) => { g[n] = mix(g[n], v, k); };
    // "Come closer": hạ mình, lắc lư như thôi miên, đầu trườn tới gần rồi ngoắc về; mắt không rời đội.
    go('hx', 0.95 * lac * den + mix(-1.1, 1.1, quet) * mo); go('mx', 0.4 * Math.sin((s - 0.075) * 2 * Math.PI * 5.2) * den);
    go('hy', H - 1.05 * den + 0.35 * lui + 1.45 * doc + 0.95 * da - 2.05 * mo + 0.7 * cao); go('my', M - 0.4 * den + 0.5 * doc + 0.35 * da - 0.25 * mo + 0.2 * cao);
    go('hz', -1.76 - 1.25 * den + 1.15 * lui + 0.1 * doc + 1.3 * da - 2.6 * mo + 0.1 * cao); go('mz', -0.98 - 0.35 * den + 0.2 * lui + 0.1 * da - 0.5 * mo);
    go('hp', -0.28 + 0.12 * den + 0.5 * lui + 0.16 * doc + 0.35 * da - 0.3 * mo - 0.02 * cao); go('yaw', -0.2 * lac * den + mix(0.5, -0.5, quet) * mo); go('rol', -0.2 * lac * den);
    go('gap', mix(mix(0.95, -0.1, span(s, 0.445, 0.475)), 0, cao) + 0.35 * da); go('jaw', 0.12 + 0.95 * doc + 0.98 * mo + 0.12 * cao); go('tong', den * (0.35 + 0.65 * Math.max(0, Math.sin(t * 9))) * (1 - lui * 0.3) + 0.5 * cao); go('flap', span(s, 0.445, 0.47) * (1 - span(s, 0.56, 0.66)) + 0.7 * mo); go('bow', 1 + 0.25 * da - 0.4 * mo); go('mat', 2 + 1.2 * doc + 1.6 * mo);
  }

  /**
   * Thân dài hơn chỗ nó đứng: đốt nào gác qua mép thềm thì nằm trên thềm, các đốt kề dốc dần lên nên không khúc nào chìm vào đá.
   * Hai khúc nằm vắt qua nhau thì khúc gần cổ gác lên khúc gần đuôi.
   */
  private drape(b: BossPose, floorAt: Parameters<BossView['update']>[3], cuon: number, i0: number, nhanh: number) {
    const { pos, san, theo, nen, cao } = this; let flat = true;
    for (let i = DOT - 1; i >= 0; i--) {
      const g = floorAt ? this.ground(b, floorAt, pos[i].x, pos[i].z) : 0; let up = 0;
      if (i >= i0 && cuon < 1) for (let j = i + 3, R = day(i * KHUC); j < DOT; j++) { const r = day(j * KHUC), D = R + r, d = ((pos[i].x - pos[j].x) ** 2 + (pos[i].z - pos[j].z) ** 2) / (D * D); if (d < 1) up = Math.max(up, (san[j] - (this.nen[j] ?? 0) + 2 * r) * (1 - d)); }
      this.nen[i] = Math.abs(g) > BAC ? 0 : g; san[i] = this.nen[i] + up * (1 - cuon) * span(i - i0, -1, 2); if (Math.abs(san[i]) + Math.abs(cao[i]) > 0.01) flat = false;
    }
    if (flat) return;
    // Mép thềm cắt giữa hai đốt: dò đúng chỗ cắt, để thân trườn qua mép thì nâng lên hạ xuống liền mạch chứ không nảy từng đốt
    let mep = 0; if (floorAt) for (let i = 1; i < DOT && mep < 8; i++) if (Math.abs(nen[i] - nen[i - 1]) > 0.05) {
      let on = nen[i] > nen[i - 1] ? i : i - 1, off = 2 * i - 1 - on; const h = nen[on], a = pos[i - 1], q = pos[i]; for (let n = 0; n < 4; n++) { const m = (on + off) / 2, k = m - i + 1, g = this.ground(b, floorAt, mix(a.x, q.x, k), mix(a.z, q.z, k)); if (Math.abs(g - h) < 0.05) on = m; else off = m; }
      this.mepO[mep] = on; this.mepH[mep++] = h;
    }
    for (let i = 0; i < DOT; i++) {
      let up = san[i]; for (let j = Math.max(0, i - 3); j <= Math.min(DOT - 1, i + 3); j++) up = Math.max(up, san[j] - DOC * Math.max(0, Math.abs(i - j) * KHUC - HIEN));
      for (let m = 0; m < mep; m++) up = Math.max(up, this.mepH[m] - DOC * Math.max(0, Math.abs(i - this.mepO[m]) * KHUC - HIEN)); up = cao[i] += clamp(up - cao[i], -nhanh, nhanh);
      const p = pos[i]; p.y = Math.max(day(i * KHUC) + up, p.y + up * theo[i]);
    }
  }
  /** Mặt sàn dưới từng đốt; phần nâng của khung trước; các mép thềm cắt ngang thân: ở đốt thứ mấy, cao bao nhiêu. */ private readonly nen = new Float32Array(DOT); private readonly cao = new Float32Array(DOT); private readonly mepO = new Float32Array(8); private readonly mepH = new Float32Array(8);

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
