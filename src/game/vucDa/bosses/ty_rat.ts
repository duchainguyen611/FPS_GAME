import * as THREE from 'three';
import { singing, type Voice } from '../mouth';
import { TyFx } from './ty_rat_fx';
import type { BossPose, BossView } from '../zodiac';
import { clamp, damp, Duoi, Hinh, mix, nhip, quay, SIDES, So, span, Thu, vai, type Khung, type The } from './ty_rat_khung';
import { FOOT, HAND, TAIL, tyHinh } from './ty_rat_hinh';

/** Tư thế chuẩn: bò bốn chân (pha 1), đứng gù hai chân (pha 2, 3). */
const QUAD: Partial<The> = { y: 2.35, z: 1.7, pit: 0, ben: 0, nec: 0.04, hp: 0, lg: 1, rg: 1, la: 0, ra: 0, lgx: 1.32, rgx: 1.32, lgz: 1.6, rgz: 1.6, lfx: 1.25, rfx: 1.25, lfz: -1.25, rfz: -1.25, lo: 0.35, ro: 0.35, lf: 0, rf: 0, lx: 1.5, rx: 1.5, ly: -1.3, ry: -1.3, lz: 1.2, rz: 1.2 };
const UP2: Partial<The> = { y: 2.38, z: 0.75, pit: 0.82, ben: 0.3, nec: -0.34, hp: -0.76, lg: 0, rg: 0, la: -0.5, ra: -0.5, lf: -0.35, rf: -0.35, lx: 1.45, ly: -1.05, lz: 1.45, rx: 1.55, ry: -0.7, rz: 1.35, lo: 1, ro: 1, lfx: 1.25, rfx: 1.3, lfz: 0.4, rfz: -0.45 };
const NAMES = Object.keys(UP2) as (keyof The)[];
const _d = new THREE.Vector3(), _w = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);

class TyView extends Hinh implements BossView {
  readonly k: Khung = tyHinh();
  readonly m = new Thu(this.k, HAND, FOOT, QUAD);
  readonly d = new Duoi(this.k, 't', TAIL, 'truc', (i) => 0.3 - i * 0.018);
  /** bon: đang bò bốn chân; xoay: quay lưng; lun: chìm dưới đất; bia: hai bia lớn dựng (0 rạp, 1 đứng); van: lư văng theo hướng đuôi; vh: bán kính vành hồn, vk: tâm vành hồn (0 quanh lư, 1 quanh thân); rang, chu: độ sáng. */
  readonly e = new So({ phep: 1, bon: 0, xoay: 0, lun: 0, bia: 0, len: 0, van: 0, vh: 1.2, vk: 0, rang: 1.1, chu: 0.35, tai: 0, mat: 1.7 });
  private readonly fx = new TyFx(this.k);
  private readonly fang = new THREE.Vector3();
  private readonly fangQ = new THREE.Quaternion();
  private broken = false;
  private entering = false;
  constructor() { super(); this.root = this.k.root; this.reset(); }
  reset() { super.reset(); this.m.fresh(); this.entering = this.broken = false; }
  update(b: BossPose, t: number, dt: number, _floorAt?: unknown, voice?: Voice | null) {
    dt = clamp(dt, 0, 0.1); const ph = this.begin(b, t, dt), { m, e, k, d } = this, g = m.goal, x = e.goal, B = k.bone, el = t - b.at, st = b.state, a = b.action, { up, hit } = nhip(b, t);
    const act = st === 'warn' || st === 'active' || st === 'recover'; let rate = 7, shake = 0, fly = -1, tr = 6;
    e.home();
    // Thu áo và hồn khi cần ngắm khóa. Chuyển dần để tránh mất hình đột ngột.
    x.phep = st === 'solve' || st === 'exposed' ? 0 : 1;
    x.bon = act && (a === 'A' || a === 'D') ? 1 : 0; x.bia = this.m2; if (ph === 2) x.chu = 0.9;
    const stand = this.m2 * (1 - clamp(e.q.bon)), two = stand > 0.5;
    m.put(QUAD); if (stand > 0) for (const n of NAMES) g[n] = mix(g[n], UP2[n]!, stand);
    g.jaw = 0.32 + 0.054 * Math.sin(t * 3.3); g.hy = g.hr = g.nyw = g.twi = g.crl = g.rol = g.yaw = g.x = g.lfy = g.rfy = g.lfp = g.rfp = g.lu = g.ru = 0; g.lb = g.rb = g.lc = g.rc = 0;
    // Đuôi: pha 1, 2 kéo lê; pha 3 cuộn lên bên phải, treo lư hương ngang vai.
    if (ph < 2) d.put({ p: -0.35, c1: 0.05, c2: 0.09, y: 0, s1: 0.03, s2: -0.03, w: 0.11 }); else d.put({ p: mix(-0.3, 0.3, this.m3), c1: 0.17 * this.m3, c2: -0.1 * this.m3, y: 0.35 * this.m3, s1: 0.18 * this.m3, s2: 0.26 * this.m3, w: 0.05 });
    if (ph < 2 && (st === 'ready' || st === 'track' || st === 'intro')) {
      // Vòng đuôi vắt trên lưng giống dáng rình mồi, hạ xuống khi bắt đầu báo đòn.
      d.put({ p: 0.31, c1: 0.183, c2: -0.21, y: 0.05, s1: 0.26, s2: 0.414, w: 0.067 });
    }
    if (two && (st === 'ready' || st === 'track' || st === 'select')) {
      if (ph === 1) {
        // Tư thế thủ, ghì xích bên hông, một vuốt chực vồ.
        g.rx = 2.15; g.ry = -0.85; g.rz = 1.38; g.ro = 0.16; g.ra = 0.49; g.rf = 1.18;
        g.lx = 1.8; g.ly = -0.67 + 0.11 * Math.sin(t * 1.71); g.lz = 2.07; g.la = 0.24;
        g.hp -= 0.086; g.twi = -0.134;
      } else {
        // Khi gọi hồn, cả hai tay rời xích, ngửa mặt và mở hai lòng bàn tay.
        g.lx = 2.49; g.ly = 1.36 + 0.15 * Math.sin(t * 1.71); g.lz = 0.77;
        g.rx = 2.86; g.ry = 0.54; g.rz = 0.81; g.la = -0.12; g.ra = -0.69;
        g.hp += 0.197; g.jaw += 0.212;
        d.put({ p: 0.5, c1: 0.117, c2: -0.247, y: 0.689, s1: 0.18, s2: 0.27, w: 0.036 });
      }
    }
    const see = m.aim(b, b.yaw + e.q.xoay, 1);
    if (st !== 'dead' && st !== 'exposed' && st !== 'intro') { g.nyw = see * 0.4; g.hy = see * 0.5; if (two) g.twi += see * 0.15; }
    const sniff = Math.sin(t * 11) * Math.max(0, Math.sin(t * 0.9)); if (st === 'ready' || st === 'track') { g.hp += 0.03 * sniff; g.jaw += 0.03 * Math.max(0, sniff); }

    if (st === 'intro') {
      // Lộ mắt trên mặt đất, cào khỏi hố, nện hai tay rồi rít thẳng vào máy.
      const i = b.introT, rise = span(i, 0.1, 1.58), rear = span(i, 0.53, 1.48) - span(i, 1.61, 2.08);
      const slam = span(i, 1.73, 2.11) - span(i, 2.19, 2.94), watch = span(i, 2.55, 3.48) - span(i, 3.6, 4.32);
      const bow = span(i, 4, 4.61) - span(i, 4.72, 5.13), roar = span(i, 4.75, 5.12) - span(i, 5.78, 6.68);
      rate = 15;
      e.q.lun = x.lun = 2.65 * (1 - rise);
      g.pit += 0.33 * rear + 0.146 * roar - 0.085 * slam;
      g.ben += 0.12 * rear; g.nec += 0.105 * roar - 0.17 * bow;
      g.hp += -0.315 * rear + 0.048 * roar - 0.19 * bow + 0.039 * Math.sin(i * 17) * watch;
      g.jaw = 0.19 + 0.5 * roar + 0.26 * rear + 0.116 * rise - 0.2 * bow;
      g.y += 0.29 * roar - 0.29 * bow - 0.32 * slam;
      g.lg = g.rg = 1 - rear; g.lx = g.rx = 1.67;
      g.ly = 0.3 + 0.42 * Math.sin(i * 6); g.ry = 0.54 - 0.39 * Math.sin(i * 6);
      g.lz = g.rz = 1.89; g.lgz += 0.58 * slam; g.rgz += 0.38 * slam;
      g.hy = 0.37 * watch; g.nyw = 0.16 * watch; g.hr = 0.113 * watch;
      x.mat = 1.7 + 2.6 * bow; x.tai = roar; shake = roar * 0.47 + slam + 0.26 * (1 - rise);
      x.rang = 1.1 + 1.4 * rear + roar; x.chu = 0.35 + 1.3 * roar; x.bia = 0.45 * roar;
    } else if (st === 'warn' || st === 'track' || st === 'select') {
      const w = st === 'warn' ? up : 0.15 * span(el, 0, 0.5); x.mat = 1.7 + 1.6 * w;
      if (a === 'A') { const c = Math.sin(t * 17) * w; g.pit = -0.16 * w; g.y -= 0.25 * w; g.z += 0.3 * w; g.nec = -0.3 * w; g.hp = -0.12 * w; g.lgz += 0.5 + 0.35 * c; g.rgz += 0.5 - 0.35 * c; g.lu = Math.max(0, 0.4 * c); g.ru = Math.max(0, -0.4 * c); x.rang = 1.1 + 1.6 * w; x.lun = 0.7 * w * w; x.bia = 0.25 + 0.5 * w; shake = 0.4 * w; }
      else if (a === 'D') { g.pit = 0.24 * w; g.y += 0.15 * w; g.nec = 0.42 * w; g.hp = 0.1 * w; g.jaw = 0.5 * w; g.hr = 0.05 * Math.sin(t * 40) * w; x.rang = 1.1 + 2.2 * w; shake = 0.35 * w; if (up > 0.5) { g.lg = 1 - w; g.ly = -0.2; g.lz = 1.8; } }
      else if (a === 'B') { g.pit = mix(g.pit, 1.12, w); g.ben = mix(g.ben, 0.42, w); g.hp += 0.05; g.lx = 1.1; g.rx = 1.1; g.ly = g.ry = 1.25 * w - 0.4; g.lz = g.rz = 1.0; g.lf = g.rf = -0.1; g.jaw = 0.35 * w; g.y += 0.12 * w; }
      else if (a === 'E') { x.bia = 1; x.len = w; x.chu = 0.6 + 2.4 * w; g.pit = mix(g.pit, 0.62, w); g.ben = mix(g.ben, 0.15, w); g.y -= 0.35 * w; g.lx = g.rx = 2.3; g.ly = g.ry = 0.3 * w - 0.6; g.lz = g.rz = 0.5; g.la = g.ra = 0.2; g.jaw = 0.25 * w; shake = 0.3 * w; }
      else if (a === 'C') { const s = b.beat % 2 ? -1 : 1; x.xoay = 2.6 * span(w, 0.05, 0.6); g.hy = 0.9 * s; g.nyw = 0.45 * s; g.pit = mix(g.pit, 0.45, w); g.y -= 0.3 * w; d.put({ p: 0.25, c1: 0.08, c2: 0, y: s * 1.35 * w, s1: s * 0.05, s2: s * 0.16, w: 0.02 }); x.van = 0.6 * w; tr = 8; }
      else if (a === 'F') { const s = Math.sin(up * Math.PI * 6); d.put({ p: 1.2, c1: 0.19, c2: 0.13 + 0.03 * s, y: 0.05 * s, s1: 0.05 * s, s2: 0.09 * s, w: 0 }); g.pit = mix(g.pit, 0.6, w); g.y -= 0.4 * w; g.hp += 0.3 * w; g.lx = g.rx = 2.2; g.ly = g.ry = -0.3 + 0.7 * w; g.lz = g.rz = 0.7; x.chu = 0.9 + 1.5 * w; x.vk = w; x.vh = mix(1.2, 5, w); shake = 0.2 * w; tr = 9; }
      else if (a === 'X') { if (!two) { g.rg = 1 - w; g.rx = 2.2; g.ry = 0.2 * w; g.rz = 0.5; g.pit = 0.12 * w; g.twi = -0.25 * w; } else { g.twi = -0.55 * w; g.rx = 2.3; g.ry = 0.5 * w; g.rz = -0.1; } g.rf = 0; g.jaw = 0.25 * w; }
      else if (a === 'Y') { if (!two) { g.nec -= 0.2 * w; g.hp -= 0.4 * w; g.jaw = 0.3 * w; } else { g.lx = 1.7; g.ly = 1.4 * w - 0.5; g.lz = -0.3; g.twi = 0.45 * w; } }
    } else if (st === 'active') {
      rate = 20; x.mat = 3.6; const s = span(hit, 0, 0.15);
      if (a === 'A') { const dig = m.speed > 3 || hit < 0.15 ? 1 : 0; x.lun = 1.55 * dig; x.bia = 0.9; x.rang = 2.6; g.pit = -0.06; g.nec = 0.12; g.hp = 0.1; g.jaw = 0.4; shake = 0.7; }
      else if (a === 'D') { g.pit = -0.3 * s; g.y -= 0.35 * s; g.z += 0.35 * s; g.nec = -0.42 * s; g.hp = 0.22 * s; g.jaw = 0.5; g.hr = 0.09 * Math.sin(t * 50); x.rang = 3; shake = 1; rate = 26; }
      else if (a === 'B') { this.slam(); shake = 0.7 * (1 - span(hit, 0, 0.35)); }
      else if (a === 'E') { fly = hit; g.pit = 0.42; g.ben = 0.1; g.y -= 0.3; g.lx = g.rx = 1.5; g.ly = g.ry = -0.9; g.lz = g.rz = 2.3; g.la = g.ra = 0.3; g.jaw = 0.5; x.bia = 1; x.len = 1; x.chu = 3; }
      else if (a === 'C') { const v = b.beat % 2 ? -1 : 1, f = span(hit, 0, 0.34); x.xoay = 2.6; e.q.xoay = damp(e.q.xoay, 2.6, 18, dt); g.hy = -0.9 * v; g.pit = 0.38; g.y -= 0.45; g.twi = -0.3 * v * f; d.put({ p: 0.0, c1: -0.04, c2: 0.02, y: v * mix(1.35, -1.25, f), s1: v * mix(0.1, -0.02, f), s2: v * mix(0.12, -0.05, f), w: 0 }); x.van = 1; tr = 26; }
      else if (a === 'F') { const f = clamp(hit / 4); d.put({ p: 1.0, c1: 0.29, c2: 0.33, y: 0, s1: 0, s2: 0, w: 0 }); tr = hit < 0.4 ? 24 : 6; g.pit = 0.45; g.y -= 0.5; g.jaw = 0.55; g.lx = g.rx = 2.4; g.ly = g.ry = 0.2; g.lz = g.rz = 0.6; x.chu = 2.6; x.vk = 1; x.vh = mix(9.5, 2.8, f); e.q.vh = Math.max(e.q.vh, x.vh - 0.8); shake = 0.5 * (1 - span(hit, 0, 0.4)) + 0.12; }
      else if (a === 'X') { if (!two) { g.rg = 0; g.rx = -0.5 + 1.6 * (1 - s); g.ry = -1.2; g.rz = 2.5; g.twi = 0.3 * s; } else { g.twi = 0.6; g.rx = -0.4; g.ry = -0.9; g.rz = 2.3; } g.jaw = 0.4; }
      else if (a === 'Y') { if (!two) { g.nec += 0.35 * s; g.hp += 0.4 * s; } else { g.lx = 0.8; g.ly = -0.2; g.lz = 2.7; g.twi = -0.4; g.lf = 0.1; } }
      else if (a) g.jaw = 0.4;
    } else if (st === 'recover') {
      rate = 6; if (a === 'E') { fly = hit; x.len = 1 - span(hit, 1.6, 2.2); }
      if (a === 'D') { const ket = 1 - span(el, 1.1, 1.5), j = Math.sin(t * 13) * ket; g.pit = -0.3 * ket; g.y -= 0.35 * ket; g.z += 0.35 * ket - 0.12 * j * ket; g.nec -= 0.42 * ket; g.hp += 0.22 * ket; g.hr = 0.12 * j; x.rang = 2; rate = 12; }
    } else if (st === 'solve') {
      const j = Math.sin(t * 9) * (0.5 + 0.5 * Math.sin(t * 1.3)); rate = 9; x.mat = 1.2;
      if (ph === 0) { g.pit = -0.26; g.y -= 0.32; g.z += 0.3 + 0.08 * j; g.nec = -0.4; g.hp = 0.3; g.jaw = 0.5; g.hr = 0.12 * j; g.nyw = g.hy = 0; g.rol = 0.03 * j; }
      else if (ph === 1) { g.pit = 0.5; g.ben = 0.12; g.y -= 0.5; g.nec = -0.4; g.hp = -0.45; g.hr = 0.08 * j; g.hy = 0.08 * j; g.rg = 1; g.rgx = 1.3; g.rgz = 2.3; g.lx = 1; g.ly = 0.1; g.lz = 0.9; g.twi = 0; }
      // Pha 3: lư nằm ghì dưới đất trước mặt, đuôi căng vòng ra trước phơi hai khoá.
      else { x.xoay = 1.9; g.pit = 0.58; g.ben = 0.1; g.y -= 0.45 - 0.05 * j; g.hy = 0.85; g.nyw = 0.45; g.hp = -0.5; g.lx = 1.8; g.ly = -0.9; g.lz = 1.3 + 0.1 * j; g.rx = 1.9; g.ry = -0.6; g.jaw = 0.35; g.lfz = 0.8; g.rfz = -0.9; d.put({ p: -0.16 + 0.05 * j, c1: 0.02, c2: -0.02, y: 0.85, s1: 0.26, s2: 0.25, w: 0 }); }
    } else if (st === 'exposed') {
      rate = 9; x.mat = 0.8; const p = Math.sin(t * 2.4); x.rang = 0.7;
      if (ph === 0) { g.y -= 0.5; g.pit = 0.12; g.z -= 0.1; g.nec = 0.5; g.hp = 0.34 + 0.03 * p; g.jaw = 0.3 + 0.05 * p; g.hr = 0.12; g.lgz = 1.95; g.rgz = 1.2; g.lgx = 1.6; x.tai = -0.6; }
      else if (ph === 1) { g.y = 1.75; g.z = 1.0; g.pit = 0.4; g.ben = 0.16; g.nec = -0.55; g.hp = -0.85 + 0.03 * p; g.hr = 0.06; g.jaw = 0.25; g.lg = g.rg = 1; g.lgx = 1.75; g.rgx = 1.6; g.lgz = 1.9; g.rgz = 2.4; g.lfz = 0.1; g.rfz = -1.7; x.tai = 2.1; }
      else { x.bon = 1; x.xoay = 2.62; g.y = 2.5; g.z = 1.4; g.pit = -0.3; g.ben = -0.1; g.nec = 0.1; g.hp = -0.05; g.hy = 0.8; g.nyw = 0.4; g.hr = 0.25; g.jaw = 0.35 + 0.05 * p; g.lgz = 1.9; g.rgz = 1.4; g.lgx = g.rgx = 1.6; d.put({ p: -0.5, c1: 0.02, c2: 0.03, y: -0.95, s1: -0.2, s2: -0.1, w: 0.02 }); }
    } else if (st === 'shift') {
      const roar = span(el, 0.1, 0.5) - span(el, 1.5, 2); rate = 9; g.jaw = 0.6 * roar; g.nec += 0.25 * roar; g.hp += 0.4 * roar; shake = 0.6 * roar; x.mat = 3.6; x.chu = 0.5 + 2.6 * roar; x.rang = 1.1 + 1.5 * roar; x.tai = roar;
      if (ph === 1) { g.lx = g.rx = 2.1; g.ly = g.ry = -0.2; g.lf = g.rf = 0; } else if (ph === 2) { g.lx = g.rx = 2.3; g.ly = g.ry = 0.4 * roar - 0.6; x.vh = 1.2 + 3.4 * roar; }
    } else if (st === 'dead') {
      // Rướn lên rít, hai răng gãy rơi, đổ sấp; hồn thoát khỏi lư bay lên.
      const fall = span(el, 0.9, 1.8), lie = span(el, 1.7, 2.6); rate = el < 0.8 ? 10 : 8; x.xoay = 0; g.nyw = 0; g.y = mix(2.45, mix(1.7, 1.22, lie), fall); g.z = mix(0.75, 1.5, fall); g.pit = mix(1.1, mix(0.5, 0.0, lie), fall); g.ben = mix(0.4, -0.03, fall); g.nec = mix(-0.05, -0.12, fall); g.hp = mix(-0.1, mix(-0.5, 0.08, lie), fall); g.hr = 0.22 * lie; g.hy = 0.25 * lie; g.jaw = 0.65 - 0.4 * lie;
      g.lg = g.rg = lie; g.lgx = g.rgx = 1.95; g.lgz = 2.3; g.rgz = 1.7; g.lx = g.rx = 1.9; g.ly = g.ry = mix(0.4, -0.8, fall); g.lz = g.rz = 1; g.lfz = g.rfz = -1.5; g.lfx = g.rfx = 1.6; shake = 0.8 * (1 - span(el, 0.5, 1)) + 0.4 * (span(el, 2.3, 2.45) - span(el, 2.5, 2.9));
      d.put({ p: -0.55, c1: 0.02, c2: 0, y: 1.19, s1: 0.15, s2: 0.12, w: 0.03 * (1 - lie) }); x.bia = 1 - 0.7 * lie; x.mat = 2.4 * (1 - span(el, 1.2, 2.6)); x.rang = 1.5 * (1 - span(el, 1.4, 2.6)); x.chu = 1.5 * (1 - span(el, 1.5, 3.4)); x.tai = -0.8 * lie; tr = 4; x.vh = 1.2;
    }
    // Bỏ qua phim ngay khi đang đào đất phải trả cả thân về tư thế chiến đấu.
    if (this.entering && st !== 'intro') this.first = true;
    this.entering = st === 'intro';
    if (this.first) { Object.assign(m.q, g); e.snap(); d.e.snap(); this.first = false; } else { m.blend(rate, dt); e.blend(st === 'active' ? 11 : 6.5, dt); d.e.blend(tr, dt); }
    const q = e.q, yaw = b.yaw + q.xoay, sink = q.lun;
    this.root.position.set(b.x, b.y - sink, b.z); this.root.rotation.y = yaw; m.steps(b.x, b.z, yaw, dt, 1 - stand); m.sway(t, 1 - stand, st === 'dead' ? 1 - span(el, 1, 2) : 1); if (shake) { m.dr += Math.sin(t * 47) * 0.012 * shake; m.dy += Math.sin(t * 61) * 0.02 * shake; }
    m.q.jaw = singing(b.kind, m.q.jaw, voice); m.solve();

    // Giáp ngực và đai bám theo thân, tà áo rủ theo trọng lực.
    const upright = stand * (st === 'dead' ? 1 - span(el, 1, 2.13) : 1);
    // Thu vòng ấn khi gục hoặc lộ khóa, tránh che mục tiêu ngắm.
    const seal = this.m3 * upright * q.phep;
    B.anTy.position.copy(B.chest.position); B.anTy.position.z += 2.05; B.anTy.position.y += 0.73;
    quay(B.anTy.quaternion, -0.08, 0, t * 0.17);
    B.anTy.scale.setScalar(Math.max(0.001, seal));
    k.light('anTy', seal * (1.2 + 0.21 * Math.sin(t * 3.3)));
    for (const [name, from, h, z] of [['giapTy', 'chest', 0.348, -1.367], ['daiTy', 'spine', -0.48, -1.28]] as const) {
      const plate = B[name];
      plate.position.copy(B[from].position); plate.position.y += h; plate.position.z += z * upright;
      quay(plate.quaternion, 0.109, m.q.twi * 0.6); plate.scale.setScalar(Math.max(0.001, upright));
    }
    // Tai, mũ, tà giáp, bia lớn.
    for (const s of SIDES) {
      const n = s < 0 ? 'L' : 'R', tick = Math.max(0, Math.sin(t * 1.7 + s) - 0.86) * 3; k.nudge('tai' + n, 0, 0, 0, -0.55 * q.tai, s * (0.25 * tick - 0.3 * Math.max(0, q.tai)), -s * 0.5 * Math.max(0, -q.tai));
      k.nudge('ta' + n, 0, 0, 0, -(m.q.pit + this.m.dp) * 0.9, 0, s * 0.08 + Math.sin(t * 1.8) * 0.03);
      const cloth = B['ao' + n];
      cloth.position.copy(B.hips.position); cloth.position.x += s * 0.913; cloth.position.y += 0.35;
      quay(cloth.quaternion, -0.089 + 0.129 * Math.sin(t * 2.3 + s), s * 0.142, s * (0.23 + 0.08 * Math.sin(t * 3.26)));
      cloth.scale.setScalar(Math.max(0.001, seal));
      const W = B['bia' + n], lie = 1 - clamp(q.bia); k.nudge('bia' + n, s * 0.25 * q.len, 0.95 * q.len + 0.1 * lie, 0.15 * lie, 1.32 * lie - (m.q.pit + m.q.ben) * 0.55 * (1 - lie), 0, -s * 0.12 * q.len); W.scale.setScalar(mix(0.86, 1, clamp(q.bia)));
      const raised = upright * clamp(q.bia) * (0.59 + 0.41 * q.phep);
      W.position.y += 1.395 * raised; W.position.x += s * 0.463 * raised;
      W.quaternion.multiply(quay(_q, -0.497 * raised, 0, -s * 0.129 * raised));
      if (fly >= 0) { const f = Math.min(1, fly / 0.42), again = span(fly, 1.1, 1.7); if (again <= 0) { W.position.x += s * 1.6 * f; W.position.z -= 5 * f; W.position.y += 2.4 * f - (W.position.y + 1.7) * f * f; W.quaternion.multiply(quay(_q, -f * 2.1, 0, 0)); W.scale.setScalar(fly > 0.42 ? 0.01 : 1 + f * 0.5); } else W.scale.setScalar(again); }
      vai(k, 'va' + n, 'va' + n + '1', -0.12 * stand - 0.12 * m.move, t + (s > 0 ? 1.4 : 0));
    }
    k.nudge('taF', 0, 0, 0, -(m.q.pit + m.q.ben * 0.5) * 0.9, 0, 0); for (const n of ['taF', 'taL', 'taR', 'mu']) B[n].scale.setScalar(Math.max(0.01, span(this.m2, n === 'mu' ? 0.5 : 0.25, 1)));
    if (ph > 0) { const len = 1 - (ph === 1 ? this.open : 0); B.mu.position.y += 0.16 * this.m2 * len; B.mu.scale.y *= 1 + 0.51 * len; }
    quay(B.den2.quaternion, Math.sin(t * 2.1) * 0.09, 0, Math.sin(t * 1.6) * 0.1 + m.dr * 2);

    // Đuôi, lư hương, hồn.
    d.update(0, t, sink * 0.2, m.spin); this.censer(t, ph, st === 'dead' ? el : -1);
    // Nắp chốt hàm, nắp túi sau tai, nắp ổ trục.
    const o = this.open, o1 = ph === 0 ? o : 0, o2 = ph === 1 ? o : 0, o3 = ph === 2 ? o : 0;
    k.nudge('chot', 0.55 * o1, -0.4 * o1, 0.12 * o1, 0.5 * o1, 0, -1.3 * o1); for (const s of SIDES) k.nudge(s < 0 ? 'tuiL' : 'tuiR', s * 0.72 * o2, -0.42 * o2, 0.45 * o2, 0.5 * o2, 0, -s * 1.7 * o2);
    B.chot.scale.setScalar(0.41 + 0.59 * o1); B.khoaHam.scale.copy(B.chot.scale);
    B.tui.scale.setScalar(1);
    if (o2 > 0) { k.nudge('tui', 0, 0.14 * o2, 0.05 * o2); B.tui.scale.setScalar(1 + 0.32 * o2); k.nudge('mu', 0, -0.62 * o2, -0.86 * o2, -0.95 * o2, 0, 0.1 * o2); }
    k.nudge('napT', 0, 0, 0);
    if (o3 > 0.001) { const T = B.t2; B.napT.position.lerp(T.position, o3); _q.copy(T.quaternion); B.napT.quaternion.slerp(_q, o3); }
    // Chốt điểm rời hàm để răng rơi độc lập với đầu, không trượt theo mõm.
    if (st === 'dead' && el >= 1.25) {
      const n = B.nanh, f = el - 1.25;
      if (!this.broken) {
        this.broken = true;
        this.fang.copy(n.position);
        this.fangQ.copy(n.quaternion);
      }
      const stop = (0.84 + Math.sqrt(0.84 ** 2 + 40 * Math.max(0, this.fang.y - 0.19))) / 20;
      const time = Math.min(f, stop);
      n.position.copy(this.fang);
      n.position.y = Math.max(0.19, this.fang.y + 0.84 * time - 10 * time * time);
      n.position.z -= 3.36 * time; n.position.x -= 1.21 * time;
      n.quaternion.copy(this.fangQ).multiply(quay(_q, time * 3.66, 0, time * 1.73));
    } else this.broken = false;
    for (const [i, n] of ['k1', 'k2'].entries()) {
      const T = B['t' + (i ? 7 : 3)], K = B[n], br = ph === 2 ? this.lock(n, b, t, dt) : -1; _d.set(0, 0, 0.3).applyQuaternion(T.quaternion); K.position.copy(T.position).add(_d); K.quaternion.copy(T.quaternion).multiply(quay(_q, 0, 0, Math.PI * span(1.5 - T.position.y, 0, 0.6)));
      K.scale.setScalar(Math.max(0.01, 1.25 * span(this.m3, 0.2, 0.8))); if (br >= 0) { if (br > 1.2) K.scale.setScalar(0.01); else { K.position.y = Math.max(0.3, K.position.y + 3.4 * br - 7 * br * br); K.position.z -= 2.4 * Math.min(br, 0.8); K.quaternion.multiply(quay(_q, -6 * Math.min(br, 0.8), 0, 4 * Math.min(br, 0.8))); } }
      k.light(n, br >= 0 ? 0 : 0.1 + (this.lit[n] ?? 0) * (1.25 + 0.4 * Math.sin(t * 10 + i)));
    }

    k.show('p2', this.m2 > 0.2); k.show('p3', ph === 2); const dim = st === 'dead' ? 1 - span(el, 1, 3.4) : 1; k.metal.color.setScalar(st === 'dead' ? mix(1, 0.62, span(el, 1.6, 3.8)) : 1);
    k.light('mat', q.mat); k.light('rang', q.rang + 0.12 * Math.sin(t * 6)); k.light('chu', q.chu + 0.08 * Math.sin(t * 3)); k.light('den', (1 + 0.25 * Math.sin(t * 7) * Math.sin(t * 3.1)) * dim); k.light('lua', (1.3 + 0.35 * Math.sin(t * 8) + (a === 'F' ? 1 : 0)) * dim); k.light('hon', 1.15 * q.phep);
    this.fx.update(t, st === 'intro' ? b.introT : -1, st === 'dead' ? el : -1,
      ph === 0 ? 0 : B.lu.scale.x * q.phep, this.m3 * q.phep, q.mat * dim);
    k.light('yeu1', ph === 0 ? this.beat(t) : 0); k.light('yeu2', ph === 1 ? this.beat(t) : 0); k.light('yeu3', ph === 2 ? this.beat(t) : 0);
  }
  /** Lư treo ở chót đuôi (văng theo hướng đuôi khi quật, chạm đất thì nằm yên) và năm linh hồn. */
  private censer(t: number, ph: number, dead: number) {
    if (ph === 0) return;
    const { k, e: { q }, d } = this, B = k.bone, L = B.lu, D = B.day;
    // Khi chống tay, thu cả lư và xích trước khi cổ tay chạm nền.
    const grip = (1 - clamp(q.bon)) * span(B.haR.position.y, 0.93, 2.83);
    const grow = span(this.m2, 0.32, 1) * (ph === 1 ? 0.89 * grip : 1);
    // Pha hai tay nắm xích, khi biến hình đuôi cuốn xích đưa lư lên cao.
    const hold = span(this.m3, 0.03, 0.81);
    D.position.copy(B.haR.position).lerp(d.tip, hold);
    const len = (0.91 + 0.14 * hold) * grow + 0.05;
    _d.copy(DOWN); _d.x += Math.sin(t * 1.7) * 0.12; _d.z += Math.sin(t * 1.3) * 0.1; _d.lerp(d.dir, clamp(q.van)).normalize(); _w.copy(D.position).addScaledVector(_d, len);
    const lie = span(1.36 * grow - _w.y, 0, 0.3); _w.y = Math.max(_w.y, 1.33 * grow); L.position.copy(_w); L.quaternion.setFromUnitVectors(DOWN, _d); _q.identity(); L.quaternion.slerp(_q, lie); L.scale.setScalar(Math.max(0.01, grow));
    if (dead > 1.5) { const f = span(dead, 1.5, 2.2); quay(_q, 0, 0.6, 1.35); L.quaternion.slerp(_q, f); _w.set(5.53, 0.95, 0.43); L.position.lerp(_w, f); }
    _d.subVectors(L.position, D.position); const l = _d.length(); D.quaternion.setFromUnitVectors(DOWN, l > 0.01 ? _d.divideScalar(l) : DOWN); D.scale.set(grow, Math.max(0.005, l), grow);
    if (ph === 1) return;
    _c.set(0, -0.96, 0).applyQuaternion(L.quaternion).add(L.position); _w.set(0, 1.5, 0.3); _c.lerp(_w, clamp(q.vk));
    for (let i = 0; i < 5; i++) {
      const h = B['hon' + i], f = t * (1.5 - 0.5 * clamp(q.vk)) + (i / 5) * Math.PI * 2, r = q.vh * (1 + 0.16 * Math.sin(t * 2 + i * 2)) + 0.54 * (1 - clamp(q.vk)), up = dead > 1.6 ? Math.pow(dead - 1.6, 2) * 1.6 + (dead - 1.6) * i * 0.35 : 0, big = (1.14 + 0.27 * Math.sin(i * 27)) * grow * this.m3 * (dead > 0 ? 1 - span(dead, 2.8, 3.9) : 1);
      h.position.set(_c.x + Math.cos(f) * r, _c.y + Math.sin(t * 1.7 + i * 1.7) * 0.86 + up, _c.z + Math.sin(f) * r); quay(h.quaternion, up > 0 ? 0.88 : 0.26 * Math.cos(t * 1.7 + i * 1.7), Math.PI - f, 0.18 * Math.sin(f)); h.scale.setScalar(Math.max(0.001, big * q.phep));
    }
  }
  /** Chồm tới đập hai bàn tay xuống đất. */
  private slam() { const g = this.m.goal; g.pit = 0.3; g.ben = 0.06; g.y -= 0.45; g.z += 0.2; g.nec = -0.1; g.hp = -0.25; g.jaw = 0.5; g.lg = g.rg = 1; g.lgx = g.rgx = 1.35; g.lgz = g.rgz = 2.55; g.lf = g.rf = 0; g.lfz = 0; g.rfz = -0.9; }
}
export const view = (): BossView => new TyView();
