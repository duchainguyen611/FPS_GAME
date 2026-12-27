import * as THREE from 'three';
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
  readonly e = new So({ bon: 0, xoay: 0, lun: 0, bia: 0, len: 0, van: 0, vh: 1.2, vk: 0, rang: 1.1, chu: 0.35, tai: 0, mat: 1.7 });
  constructor() { super(); this.root = this.k.root; this.reset(); }
  reset() { super.reset(); this.m.snap(); }
  update(b: BossPose, t: number, dt: number) {
    dt = clamp(dt, 0, 0.1); const ph = this.begin(b, t, dt), { m, e, k, d } = this, g = m.goal, x = e.goal, B = k.bone, el = t - b.at, st = b.state, a = b.action, { up, hit } = nhip(b, t);
    const act = st === 'warn' || st === 'active' || st === 'recover'; let rate = 7, shake = 0, fly = -1, tr = 6;
    e.home(); x.bon = act && (a === 'A' || a === 'D') ? 1 : 0; x.bia = this.m2; if (ph === 2) x.chu = 0.9;
    const stand = this.m2 * (1 - clamp(e.q.bon)), two = stand > 0.5;
    m.put(QUAD); if (stand > 0) for (const n of NAMES) g[n] = mix(g[n], UP2[n]!, stand);
    g.jaw = 0.08; g.hy = g.hr = g.nyw = g.twi = g.crl = g.rol = g.yaw = g.x = g.lfy = g.rfy = g.lfp = g.rfp = g.lu = g.ru = 0; g.lb = g.rb = g.lc = g.rc = 0;
    // Đuôi: pha 1, 2 kéo lê; pha 3 cuộn lên bên phải, treo lư hương ngang vai.
    if (ph < 2) d.put({ p: -0.35, c1: 0.05, c2: 0.09, y: 0, s1: 0.03, s2: -0.03, w: 0.11 }); else d.put({ p: mix(-0.3, 0.3, this.m3), c1: 0.17 * this.m3, c2: -0.1 * this.m3, y: 0.35 * this.m3, s1: 0.18 * this.m3, s2: 0.26 * this.m3, w: 0.05 });
    const see = m.aim(b, b.yaw + e.q.xoay, 1);
    if (st !== 'dead' && st !== 'exposed' && st !== 'intro') { g.nyw = see * 0.4; g.hy = see * 0.5; if (two) g.twi = see * 0.15; }
    const sniff = Math.sin(t * 11) * Math.max(0, Math.sin(t * 0.9)); if (st === 'ready' || st === 'track') { g.hp += 0.03 * sniff; g.jaw += 0.03 * Math.max(0, sniff); }

    if (st === 'intro') {
      // Hai vuốt và răng trồi khỏi đất, rũ mình, đánh hơi hai phía, rít, thu mình.
      const i = b.introT, rise = span(i, 0.5, 2.3), rear = span(i, 0.3, 1) - span(i, 2.2, 2.75), look = span(i, 3, 3.4) - span(i, 4.6, 5), roar = span(i, 5, 5.3) - span(i, 6.3, 6.9), bow = span(i, 4.6, 4.95) - span(i, 5, 5.25); rate = 13;
      x.lun = 4.3 * (1 - rise); g.pit += 0.5 * rear + 0.22 * roar - 0.08 * bow; g.ben += 0.2 * rear; g.nec += 0.3 * rear + 0.3 * roar - 0.2 * bow; g.hp += -0.35 * rear + 0.35 * roar - 0.2 * bow; g.jaw = 0.1 + 0.55 * roar + 0.35 * rear; g.y += 0.1 * roar - 0.25 * bow;
      if (rear > 0.15) { g.lg = g.rg = 1 - rear; const s = Math.sin(i * 11) * 0.4; g.lx = g.rx = 1.3; g.ly = 0.35 + s; g.ry = 0.35 - s; g.lz = g.rz = 1.7; }
      g.hy = Math.sin((i - 3) * 3.9) * 0.7 * look; g.nyw = Math.sin((i - 3) * 3.9) * 0.3 * look; g.hp += 0.06 * Math.sin(i * 14) * look; x.tai = roar; shake = roar * 0.6 + rear * 0.5 * (1 - rise); x.rang = 1.1 + 1.4 * rear + roar; x.chu = 0.35 + 1.3 * roar; x.bia = 0.45 * roar; e.q.lun = Math.min(e.q.lun, x.lun + 0.4); if (i < 0.2) e.q.lun = 4.3;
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
      d.put({ p: -0.55, c1: 0.02, c2: 0, y: 0.5, s1: 0.16, s2: 0.12, w: 0.03 * (1 - lie) }); x.bia = 1 - 0.7 * lie; x.mat = 2.4 * (1 - span(el, 1.2, 2.6)); x.rang = 1.5 * (1 - span(el, 1.4, 2.6)); x.chu = 1.5 * (1 - span(el, 1.5, 3.4)); x.tai = -0.8 * lie; tr = 4; x.vh = 1.2;
    }
    if (this.first) { Object.assign(m.q, g); e.snap(); d.e.snap(); this.first = false; } else { m.blend(rate, dt); e.blend(st === 'active' ? 11 : 6.5, dt); d.e.blend(tr, dt); }
    const q = e.q, yaw = b.yaw + q.xoay, sink = q.lun;
    this.root.position.set(b.x, b.y - sink, b.z); this.root.rotation.y = yaw; m.steps(b.x, b.z, yaw, dt, 1 - stand); m.sway(t, 1 - stand, st === 'dead' ? 1 - span(el, 1, 2) : 1); if (shake) { m.dr += Math.sin(t * 47) * 0.012 * shake; m.dy += Math.sin(t * 61) * 0.02 * shake; }
    m.solve();

    // Tai, mũ, tà giáp, bia lớn.
    for (const s of SIDES) {
      const n = s < 0 ? 'L' : 'R', tick = Math.max(0, Math.sin(t * 1.7 + s) - 0.86) * 3; k.nudge('tai' + n, 0, 0, 0, -0.55 * q.tai, s * (0.25 * tick - 0.3 * Math.max(0, q.tai)), -s * 0.5 * Math.max(0, -q.tai));
      k.nudge('ta' + n, 0, 0, 0, -(m.q.pit + this.m.dp) * 0.9, 0, s * 0.08 + Math.sin(t * 1.8) * 0.03);
      const W = B['bia' + n], lie = 1 - clamp(q.bia); k.nudge('bia' + n, s * 0.25 * q.len, 0.95 * q.len + 0.1 * lie, 0.15 * lie, 1.32 * lie - (m.q.pit + m.q.ben) * 0.55 * (1 - lie), 0, -s * 0.12 * q.len); W.scale.setScalar(mix(0.86, 1, clamp(q.bia)));
      if (fly >= 0) { const f = Math.min(1, fly / 0.42), again = span(fly, 1.1, 1.7); if (again <= 0) { W.position.x += s * 1.6 * f; W.position.z -= 5 * f; W.position.y += 2.4 * f - (W.position.y + 1.7) * f * f; W.quaternion.multiply(quay(_q, -f * 2.1, 0, 0)); W.scale.setScalar(fly > 0.42 ? 0.01 : 1 + f * 0.5); } else W.scale.setScalar(again); }
      vai(k, 'va' + n, 'va' + n + '1', -0.12 * stand - 0.12 * m.move, t + (s > 0 ? 1.4 : 0));
    }
    k.nudge('taF', 0, 0, 0, -(m.q.pit + m.q.ben * 0.5) * 0.9, 0, 0); for (const n of ['taF', 'taL', 'taR', 'mu']) B[n].scale.setScalar(Math.max(0.01, span(this.m2, n === 'mu' ? 0.5 : 0.25, 1)));
    quay(B.den2.quaternion, Math.sin(t * 2.1) * 0.09, 0, Math.sin(t * 1.6) * 0.1 + m.dr * 2);

    // Đuôi, lư hương, hồn.
    d.update(0, t, sink * 0.2, m.spin); this.censer(t, ph, st === 'dead' ? el : -1);
    // Nắp chốt hàm, nắp túi sau tai, nắp ổ trục.
    const o = this.open, o1 = ph === 0 ? o : 0, o2 = ph === 1 ? o : 0, o3 = ph === 2 ? o : 0;
    k.nudge('chot', 0.55 * o1, -0.4 * o1, 0.12 * o1, 0.5 * o1, 0, -1.3 * o1); for (const s of SIDES) k.nudge(s < 0 ? 'tuiL' : 'tuiR', s * 0.72 * o2, -0.42 * o2, 0.45 * o2, 0.5 * o2, 0, -s * 1.7 * o2);
    if (o2 > 0) { k.nudge('tui', 0, 0.14 * o2, 0.05 * o2); B.tui.scale.setScalar(1 + 0.32 * o2); k.nudge('mu', 0, -0.12 * o2, -0.62 * o2, -0.75 * o2, 0, 0.1 * o2); }
    if (o3 > 0.001) { const T = B.t2; k.nudge('napT', 0, 0, 0, 0, 0, 0); B.napT.position.lerp(T.position, o3); _q.copy(T.quaternion); B.napT.quaternion.slerp(_q, o3); }
    if (st === 'dead') { const f = Math.max(0, el - 1.25); if (f > 0) { const N = B.nanh; N.position.y = Math.max(0.22, N.position.y + 0.8 * f - 6 * f * f); N.position.z -= 1.1 * Math.min(f, 0.55); N.quaternion.multiply(quay(_q, Math.min(f, 0.55) * 2.6, 0, Math.min(f, 0.55) * 1.2)); } }
    for (const [i, n] of ['k1', 'k2'].entries()) {
      const T = B['t' + (i ? 7 : 3)], K = B[n], br = ph === 2 ? this.lock(n, b, t, dt) : -1; _d.set(0, 0, 0.3).applyQuaternion(T.quaternion); K.position.copy(T.position).add(_d); K.quaternion.copy(T.quaternion).multiply(quay(_q, 0, 0, Math.PI * span(1.5 - T.position.y, 0, 0.6)));
      K.scale.setScalar(Math.max(0.01, 1.25 * span(this.m3, 0.2, 0.8))); if (br >= 0) { if (br > 1.2) K.scale.setScalar(0.01); else { K.position.y = Math.max(0.3, K.position.y + 3.4 * br - 7 * br * br); K.position.z -= 2.4 * Math.min(br, 0.8); K.quaternion.multiply(quay(_q, -6 * Math.min(br, 0.8), 0, 4 * Math.min(br, 0.8))); } }
      k.light(n, br >= 0 ? 0 : 0.1 + (this.lit[n] ?? 0) * (1.25 + 0.4 * Math.sin(t * 10 + i)));
    }

    k.show('p2', this.m2 > 0.2); k.show('p3', ph === 2); const dim = st === 'dead' ? 1 - span(el, 1, 3.4) : 1; k.metal.color.setScalar(st === 'dead' ? mix(1, 0.62, span(el, 1.6, 3.8)) : 1);
    k.light('mat', q.mat); k.light('rang', q.rang + 0.12 * Math.sin(t * 6)); k.light('chu', q.chu + 0.08 * Math.sin(t * 3)); k.light('den', (1 + 0.25 * Math.sin(t * 7) * Math.sin(t * 3.1)) * dim); k.light('lua', (1.3 + 0.35 * Math.sin(t * 8) + (a === 'F' ? 1 : 0)) * dim); k.light('hon', 1.15);
    k.light('yeu1', ph === 0 ? this.beat(t) : 0); k.light('yeu2', ph === 1 ? this.beat(t) : 0); k.light('yeu3', ph === 2 ? this.beat(t) : 0);
  }
  /** Lư treo ở chót đuôi (văng theo hướng đuôi khi quật, chạm đất thì nằm yên) và năm linh hồn. */
  private censer(t: number, ph: number, dead: number) {
    if (ph < 2) return; const { k, e: { q }, d } = this, B = k.bone, L = B.lu, D = B.day, grow = span(this.m3, 0.3, 1), len = 1.05 * grow + 0.05;
    _d.copy(DOWN); _d.x += Math.sin(t * 1.7) * 0.12; _d.z += Math.sin(t * 1.3) * 0.1; _d.lerp(d.dir, clamp(q.van)).normalize(); _w.copy(d.tip).addScaledVector(_d, len);
    const lie = span(1.36 * grow - _w.y, 0, 0.3); _w.y = Math.max(_w.y, 1.33 * grow); L.position.copy(_w); L.quaternion.setFromUnitVectors(DOWN, _d); _q.identity(); L.quaternion.slerp(_q, lie); L.scale.setScalar(Math.max(0.01, grow));
    if (dead > 1.5) { const f = span(dead, 1.5, 2.2); quay(_q, 0, 0.6, 1.35); L.quaternion.slerp(_q, f); L.position.y = mix(L.position.y, 0.95, f); }
    _d.subVectors(L.position, d.tip); const l = _d.length(); D.position.copy(d.tip); D.quaternion.setFromUnitVectors(DOWN, l > 0.01 ? _d.divideScalar(l) : DOWN); D.scale.set(1, Math.max(0.05, l), 1);
    _c.set(L.position.x, L.position.y - 0.6, L.position.z); _w.set(0, 1.5, 0.3); _c.lerp(_w, clamp(q.vk));
    for (let i = 0; i < 5; i++) {
      const h = B['hon' + i], f = t * (1.5 - 0.5 * clamp(q.vk)) + (i / 5) * Math.PI * 2, r = q.vh * (1 + 0.12 * Math.sin(t * 2 + i * 2)), up = dead > 1.6 ? Math.pow(dead - 1.6, 2) * 1.6 + (dead - 1.6) * i * 0.35 : 0, big = (0.75 + 0.75 * clamp(q.vk)) * grow * (dead > 0 ? 1 - span(dead, 2.8, 3.9) : 1);
      h.position.set(_c.x + Math.cos(f) * r, _c.y + Math.sin(t * 2.3 + i * 1.7) * 0.35 + up, _c.z + Math.sin(f) * r); quay(h.quaternion, up > 0 ? 0.9 : 0.12 * Math.sin(t * 2 + i), Math.PI - f, 0); h.scale.setScalar(Math.max(0.01, big));
    }
  }
  /** Chồm tới đập hai bàn tay xuống đất. */
  private slam() { const g = this.m.goal; g.pit = 0.3; g.ben = 0.06; g.y -= 0.45; g.z += 0.2; g.nec = -0.1; g.hp = -0.25; g.jaw = 0.5; g.lg = g.rg = 1; g.lgx = g.rgx = 1.35; g.lgz = g.rgz = 2.55; g.lf = g.rf = 0; g.lfz = 0; g.rfz = -0.9; }
}
export const view = (): BossView => new TyView();
