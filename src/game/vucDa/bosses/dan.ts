import * as THREE from 'three';
import { singing, type Voice } from '../mouth';
import { leapSecs } from '../moves';
import type { BossPose, BossView } from '../zodiac';
import { clamp, Duoi, Hinh, hon, mix, nhip, quay, SIDES, So, span, Thu, vai, type Khung, type The } from './ty_rat_khung';
import { DanFx } from './dan_fx';
import { danBong, danHinh, FOOT, HAND, TAIL } from './dan_hinh';

/** Tư thế chuẩn: rình thấp bốn chân (pha 1), đứng hai chân bốn tay (pha 2, 3). */
const QUAD: Partial<The> = { y: 2.42, z: 1.9, pit: -0.02, ben: 0, nec: -0.08, hp: 0.06, lg: 1, rg: 1, la: 0, ra: 0, lgx: 1.42, rgx: 1.42, lgz: 1.75, rgz: 1.75, lfx: 1.22, rfx: 1.22, lfz: -1.45, rfz: -1.45, lo: 0.35, ro: 0.35, lf: 0, rf: 0, lx: 1.5, rx: 1.5, ly: -1.3, ry: -1.3, lz: 1.2, rz: 1.2 };
const UP2: Partial<The> = { y: 2.5, z: 0.8, pit: 0.95, ben: 0.32, nec: -0.36, hp: -0.88, lg: 0, rg: 0, la: -0.45, ra: -0.45, lf: -0.35, rf: -0.35, lx: 1.75, ly: -1.45, lz: 1.15, rx: 1.85, ry: -1.2, rz: 1.0, lo: 1.1, ro: 1.1, lfx: 1.35, rfx: 1.4, lfz: 0.4, rfz: -0.5 };
const NAMES = Object.keys(UP2) as (keyof The)[];
const _w = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _qy = new THREE.Quaternion();

/** Bóng hổ lửa chạy riêng trên sân: tự bước chân theo chỗ của nó. */
class Bong {
  readonly k: Khung; readonly m: Thu; readonly d: Duoi; on = false;
  constructor(mat: THREE.Material) { this.k = danBong().twin({ layers: ['than'], mat }); this.m = new Thu(this.k, HAND, FOOT, QUAD); this.d = new Duoi(this.k, 't', TAIL, 'hips', () => 0.24, { p: 0.1, c1: 0.1, c2: 0.05 }); this.k.show('than', false); }
  /** Gốc bóng nằm trong gốc con thật nên phải đổi từ toạ độ thế giới về. */
  update(root: THREE.Object3D, g: { x: number; z: number; yaw: number }, y: number, t: number, dt: number) {
    if (!this.on) { this.m.snap(); this.on = true; } const { m, k } = this, dx = g.x - root.position.x, dz = g.z - root.position.z, c = Math.cos(root.rotation.y), s = Math.sin(root.rotation.y), go = m.run;
    k.show('than', true); k.root.position.set(dx * c - dz * s, y - root.position.y, dx * s + dz * c); k.root.rotation.y = g.yaw - root.rotation.y;
    const q = m.goal; q.y = 2.0 + 0.3 * go; q.pit = -0.1 * (1 - go); q.nec = -0.15; q.hp = 0.25; q.jaw = 0.25 + 0.3 * go; m.blend(8, dt); m.steps(g.x, g.z, g.yaw, dt, 1); m.sway(t, 1); m.solve(); this.d.update(0, t);
  }
  hide() { this.on = false; this.k.show('than', false); }
}

export class DanView extends Hinh implements BossView {
  readonly k: Khung = danHinh();
  private readonly fx = new DanFx(this.k);
  readonly m = new Thu(this.k, HAND, FOOT, QUAD);
  readonly d = new Duoi(this.k, 't', TAIL, 'hips', () => 0.24);
  /** bon: bốn chân; tay sau: chỗ bàn tay so với ngực (ngang, cao, trước), kd: lưỡi nghiêng vào trong, kf: lưỡi ngả trước, la, lf: cổ tay, ngón (pha 3); soc: vằn lưng cháy; lua, vo: vòng lửa sáng / cỡ; ho: hai hồn hổ. */
  readonly e = new So({ bon: 0, kx: 0.91, ky: -0.61, kz: 1.84, kd: 0.87, kf: 0.03, as: 0, la: -0.3, lf: -0.4, soc: 0.02, lua: 1.05, vo: 1, ho: 1, mat: 1.5, tai: 0, xoay: 0 });
  private readonly bong: Bong[]; private seen = false;
  /** Giây bay của cú vồ đang diễn: vồ xa thì bay lâu và vượt cao hơn (khớp chỗ đứng do beast.ts dời). */
  private fly = 0.45;
  constructor() { super(); this.root = this.k.root; const mat = hon(0xff4a0c, 0.6); this.bong = [0, 1, 2].map(() => new Bong(mat)); for (const g of this.bong) this.root.add(g.k.root); this.reset(); }
  reset() { super.reset(); this.fx.embers.visible = false; this.m.fresh(); this.seen = false; this.fly = 0.45; for (const g of this.bong) { g.hide(); g.m.fresh(); } }
  update(b: BossPose, t: number, dt: number, _floorAt?: unknown, voice?: Voice | null) {
    dt = clamp(dt, 0, 0.1); const ph = this.begin(b, t, dt), { m, e, k, d } = this, g = m.goal, x = e.goal, B = k.bone, el = t - b.at, st = b.state, a = b.action, { up, hit } = nhip(b, t);
    const act = st === 'warn' || st === 'active' || st === 'recover', three = ph === 2; let rate = 7, shake = 0, air = 0, back = 0, er = 7;
    e.home(); x.bon = act && (a === 'A' || a === 'D' || a === 'C') ? 1 : 0; if (three) { x.kx = 2.28; x.ky = 2.15; x.kz = .45; x.la = -.04; x.lf = -.21; }
    const stand = this.m2 * (1 - clamp(this.first ? x.bon : e.q.bon)), two = stand > 0.5;
    m.put(QUAD); if (stand > 0) for (const n of NAMES) g[n] = mix(g[n], UP2[n]!, stand); if (three) { g.lx = g.rx = mix(g.lx, 2.29, stand); g.ly = mix(g.ly, -1.07, stand); g.ry = mix(g.ry, -1.02, stand); g.lz = mix(g.lz, 1.55, stand); g.rz = mix(g.rz, 1.5, stand); g.la = g.ra = mix(0, 0.25, stand); }
    g.jaw = .36 + .09 * Math.sin(2.1 * t) + .12 * stand; g.hp -= .14 * stand; g.hy = g.hr = g.nyw = g.twi = g.crl = g.rol = g.yaw = g.x = g.lfy = g.rfy = g.lfp = g.rfp = g.lu = g.ru = 0; g.lb = g.rb = g.lc = g.rc = 0;
    d.put({ p: 0.15, c1: 0.12, c2: 0.2, y: 0.35 * Math.sin(t * 0.8), s1: 0.02, s2: 0.1 * Math.sin(t * 1.1), w: 0.12 });
    const see = m.aim(b, b.yaw + e.q.xoay, 0.95); if (st !== 'dead' && st !== 'exposed' && st !== 'intro') { g.nyw = see * 0.4; g.hy = see * 0.45; if (two) g.twi = see * 0.15; }
    if (x.bon) { x.kx = 1.5; x.ky = 1.35; x.kz = -0.9; x.kd = -0.35; x.kf = -0.9; }

    if (st === 'intro') {
      // Phóng từ sau tới, đáp bằng hai vuốt trước, cào ba vệt cháy, đảo mắt, gầm, ép thấp.
      const i = b.introT, j = clamp((i - .76) / 1.11), land = span(i, 1.78, 1.9) - span(i, 2.1, 2.7), look = span(i, 3, 3.4) - span(i, 4.6, 5), roar = span(i, 5, 5.3) - span(i, 6.3, 6.9), bow = span(i, 4.6, 4.95) - span(i, 5, 5.25), fly = j > 0 && j < 1 ? 1 : 0; rate = 14;
      // Cổng cách chỗ đáp 6 m. Chừa khoảng cho chân sau duỗi ra khi bật nhảy.
      back = 3.04 * (1 - span(j, 0, 1)); air = 4 * 3.91 * j * (1 - j);
      const crouch = 1 - span(i, .63, .86);
      g.y -= .46 * crouch;
      g.nec += .105 * crouch;
      g.hp -= .24 * fly;
      if (fly) { g.lg = g.rg = 0; g.lx = g.rx = 1.1; g.ly = g.ry = -.16 - .9 * j; g.la = g.ra = -.92; g.lz = g.rz = 2.3; g.pit = 0.35 - 0.55 * j; g.lfz = g.rfz = -2.1; }
      g.y += -0.55 * land - 0.3 * bow + 0.08 * roar; g.pit += -0.12 * land + 0.2 * roar - 0.08 * bow; g.nec += -0.15 * land + 0.35 * roar - 0.2 * bow; g.hp += 0.2 * land + 0.026 * roar; g.jaw = .32 + .578 * roar + .287 * fly; const c = span(i, 2.25, 2.5) - span(i, 2.7, 3); if (c > 0) { g.rg = 1 - c; g.rx = mix(1.8, 0.2, span(i, 2.45, 2.7)); g.ry = mix(.12, -1.85, span(i, 2.45, 2.69)); g.ra = -.81; g.rz = 2.1; }
      g.hy = mix(.39, -.18, span(i, 3.87, 4.21)) * look + .18 * span(i, 6.35, 6.85); g.nyw = .32 * g.hy; x.tai = roar; shake = 0.7 * roar + 0.5 * land; x.soc = 0.02 + 1.6 * roar + 1.2 * c; x.mat = 1.5 + 1.4 * roar;
    } else if (st === 'warn' || st === 'track' || st === 'select') {
      const w = st === 'warn' ? up : 0.15 * span(el, 0, 0.5); x.mat = 1.5 + 1.3 * w;
      if (a === 'A') {
        // Ép vai thấp, lắc hông; cuối nhịp báo bay tới tâm vòng.
        const far = b.look ? leapSecs(Math.hypot(b.x - b.look.x, b.z - b.look.z)) : 0.45; if (st !== 'warn' || hit <= -Math.max(far, this.fly)) this.fly = far;
        const j = clamp(1 + hit / this.fly), wag = Math.sin(t * 12) * w * (j > 0 ? 0 : 1); g.y -= 0.75 * w; g.pit = -0.2 * w; g.z += 0.35 * w; g.nec = 0.1 * w; g.hp = 0.22 * w; g.rol = 0.05 * wag; g.x = 0.12 * wag; x.tai = w; rate = 9; if (j > 0) { rate = 18; air = 4 * (1.9 + 2.6 * (this.fly - 0.45)) * j * (1 - j); g.y = 2.45; g.pit = 0.3 - 0.5 * j; g.lg = g.rg = 0; g.lx = g.rx = 1.15; g.ly = g.ry = 0.45 - j; g.lz = g.rz = 2.3; g.lf = g.rf = 0.2; g.jaw = 0.6; g.lfz = g.rfz = -2; }
      } else if (a === 'D') { g.y -= 0.7 * w; g.pit = -0.14 * w; g.z += 0.2 * w; g.nec = 0.02; g.hp = 0.18 * w; g.x = 0.45 * Math.sin(el * 3.2) * w; g.rol = -0.08 * Math.sin(el * 3.2) * w; g.lu = 0.3 * Math.max(0, Math.sin(el * 6.4)) * w; g.ru = 0.3 * Math.max(0, -Math.sin(el * 6.4)) * w; x.tai = w; }
      else if (a === 'B') { x.soc = 0.02 + 2.4 * w; g.pit = mix(g.pit, 1.15, w); g.ben = mix(g.ben, 0.42, w); g.jaw = 0.22 + 0.4 * w; x.kx = mix(x.kx, 2.0, w); x.ky = mix(x.ky, 1.55, w); x.kz = mix(x.kz, -0.1, w); x.kd = mix(x.kd, -0.35, w); x.kf = mix(x.kf, -0.65, w); g.lx = g.rx = 2.2; g.ly = g.ry = -0.8; g.lz = g.rz = 0.2; g.y -= 0.1 * w; }
      else if (a === 'E') { g.pit = mix(g.pit, 0.72, w); g.y -= 0.25 * w; g.jaw = 0.22 + 0.3 * w; x.kx = mix(x.kx, 2.75, w); x.ky = mix(x.ky, 0.35, w); x.kz = mix(x.kz, 0.3, w); x.kd = mix(x.kd, -1.35, w); x.kf = mix(x.kf, 0.4, w); g.lx = g.rx = 2.5; g.ly = g.ry = -0.9; g.lz = g.rz = 0.3; g.lf = g.rf = 0.15; x.la = 0.1; }
      else if (a === 'C') { g.y -= 0.6 * w; g.pit = -0.16 * w; g.z += 0.3 * w; g.nec = 0.05; g.hp = 0.25 * w; g.jaw = 0.3 + 0.3 * w; x.soc = 0.02 + 1.8 * w; x.lua = 1.1 + 1.2 * w; x.ho = 1 - w; }
      else if (a === 'F') { const n = b.beat % 2; x.lua = 1.1 + 1.6 * w; x.vo = 1 + 0.18 * w; g.jaw = 0.25 + 0.45 * w; if (!n) { g.pit = mix(g.pit, 1.12, w); g.ben = mix(g.ben, 0.42, w); x.kx = 1.6; x.ky = 1.5 + 0.6 * w; x.kz = -0.1; g.lx = g.rx = 2.35; g.ly = g.ry = -0.5 + 0.8 * w; g.lz = g.rz = 0.4; g.la = g.ra = -0.2; } else { g.pit = mix(g.pit, 1.2, w); g.ben = mix(g.ben, 0.45, w); g.y += 0.12 * w; x.kx = 0.55; x.ky = 2.1; x.kz = 0.3; g.lx = g.rx = 0.7; g.ly = g.ry = 1.35 * w - 0.4; g.lz = g.rz = 0.9; } }
      else if (a === 'X') { if (!two) { g.rg = 1 - w; g.rx = 2.3; g.ry = 0.4 * w; g.rz = 0.6; g.pit = 0.15 * w; g.twi = -0.25 * w; } else { g.twi = -0.5 * w; g.rx = 2.4; g.ry = 0.5 * w; g.rz = -0.1; } g.rf = 0.1; g.jaw = 0.4 * w; }
      else if (a === 'Y') { if (!two) { g.lg = 1 - w; g.lx = 1.9; g.ly = -0.9; g.lz = 0.2; g.hp -= 0.2 * w; } else { g.lx = 1.7; g.ly = 1.4 * w - 0.5; g.lz = -0.3; g.twi = 0.45 * w; } }
    } else if (st === 'active') {
      rate = 20; er = 16; x.mat = 3; const s = span(hit, 0, 0.14);
      if (a === 'A') { g.y -= 0.7; g.pit = -0.2; g.z += 0.3; g.nec = -0.05; g.hp = 0.2; g.jaw = 0.5; g.lgz = g.rgz = 2.05; shake = 0.9 * (1 - span(hit, 0, 0.4)); rate = 26; }
      else if (a === 'D' || a === 'C') { g.y -= 0.2; g.nec = -0.1; g.hp = 0.18; g.jaw = 0.6; x.soc = 1.6; x.ho = 0; x.lua = 2; }
      else if (a === 'B') { x.soc = 2.4; g.pit = 0.6; g.ben = 0.12; g.y -= 0.4; g.jaw = 0.6; g.hp += 0.2; g.nec += 0.1; x.kx = -0.35; x.ky = -1.05; x.kz = 2.1; x.kd = 0.75; x.kf = 1.95; x.la = -0.7; g.lx = g.rx = 2.3; g.ly = g.ry = -1; g.lz = g.rz = -0.2; shake = 0.4 * (1 - s); er = 22; }
      else if (a === 'E') { g.pit = 0.62; g.y -= 0.35; g.jaw = 0.6; g.hp += 0.2; x.kx = mix(2.2, 0.35, s); x.ky = -0.5; x.kz = 2.2; x.kd = mix(-0.6, 0.6, s); x.kf = 1.35; x.la = -0.4; g.lx = g.rx = 0.45; g.ly = g.ry = -1.1; g.lz = g.rz = 2.3; g.lf = g.rf = -0.5; er = 18; }
      else if (a === 'F') { if (b.beat % 2 === 0) { g.pit = 0.62; g.ben = 0.12; g.y -= 0.4; g.lx = g.rx = -0.2; g.ly = g.ry = -1.1; g.lz = g.rz = 2.1; x.kx = -0.3; x.ky = -0.3; x.kz = 2.2; } else { g.pit = 0.32; g.ben = 0.05; g.y -= 0.5; g.z += 0.2; g.lg = g.rg = 1; g.lgx = g.rgx = 0.8; g.lgz = g.rgz = 2.7; g.lf = g.rf = 0; x.kx = 1.4; x.ky = -1.4; x.kz = 2.1; } g.jaw = 0.65; g.hp += 0.25; x.lua = 3; x.vo = 1.25; shake = 0.7 * (1 - span(hit, 0, 0.4)); er = 22; }
      else if (a === 'X') { if (!two) { g.rg = 0; g.rx = -0.5 + 1.6 * (1 - s); g.ry = -1.2; g.rz = 2.5; g.twi = 0.3 * s; } else { g.twi = 0.6; g.rx = -0.4; g.ry = -0.9; g.rz = 2.3; } g.jaw = 0.6; }
      else if (a === 'Y') { if (!two) { g.lg = 0; g.lx = 1.1; g.ly = -0.3; g.lz = 2.5; g.jaw = 0.5; } else { g.lx = 0.8; g.ly = -0.2; g.lz = 2.7; g.twi = -0.4; g.lf = 0.1; } }
      else if (a) g.jaw = 0.5;
    } else if (st === 'recover') rate = 6;
    else if (st === 'solve') {
      const j = Math.sin(t * 9) * (0.5 + 0.5 * Math.sin(t * 1.3)); rate = 9; x.mat = 1.1;
      if (ph === 0) { g.y -= 0.65; g.pit = -0.2; g.z += 0.2 + 0.08 * j; g.nec = -0.05; g.hp = 0.15; g.jaw = 0.5; g.hr = 0.12 * j; g.nyw = 0; g.hy = 0.12 * j; g.rol = 0.04 * j; g.lgz = g.rgz = 2.1; g.lgx = g.rgx = 1.6; }
      else if (ph === 1) { g.pit = 0.62; g.ben = 0.15; g.y -= 0.5; g.nec = -0.35; g.hp = -0.4; g.hr = 0.1 * j; g.hy = 0.1 * j; g.jaw = 0.45; x.kx = -0.1; x.ky = -0.9 + 0.08 * j; x.kz = 1.9; x.kd = 0.7; x.kf = 2.3; }
      // Pha 3: quay cổ cắn đèn ray, phơi khoá cổ dưới họng.
      else { g.pit = 0.85; g.ben = 0.25; g.y -= 0.3; g.nec = -0.12; g.nyw = -0.25; g.hy = -0.75 + 0.06 * j; g.hp = -0.55; g.hr = -0.2; g.jaw = 0.4 + 0.15 * j; x.kx = 2.3; x.ky = 0.6 + 0.1 * j; x.kz = 0.6; g.lx = 2.1; g.rx = 2.0; g.ry = 0.1; g.rz = 0.9; }
    } else if (st === 'exposed') {
      rate = 9; x.mat = 0.7; const p = Math.sin(t * 2.4); x.lua = 0.5; x.ho = 0.6;
      if (ph === 0) { g.y = 1.72; g.z = 1.35; g.pit = 0.42; g.ben = 0.05; g.nec = -0.25; g.hp = -0.2 + 0.03 * p; g.hr = 0.16; g.hy = 0.18; g.jaw = 0.4 + 0.08 * p; g.lgz = 1.45; g.lgx = 1.5; g.rg = 0; g.rx = 0.95; g.ry = -0.55 + 0.05 * p; g.rz = 2.35; g.ra = 0.35; g.rf = 0.25; g.ro = 0.9; g.lfz = 0.15; g.rfz = -0.2; g.lfx = g.rfx = 1.55; }
      else if (ph === 1) { g.y = 1.72; g.z = 1.05; g.pit = 0.42; g.ben = 0.1; g.twi = -0.7; g.nec = -0.4; g.hp = -0.35 + 0.04 * p; g.hy = -0.35; g.hr = 0.15; g.jaw = 0.4 + 0.08 * p; g.lx = 1.7; g.ly = -1.5; g.lz = -0.7; g.rg = 1; g.rgx = 1.1; g.rgz = 1.9; g.lfz = 0.5; g.rfz = -1.7; x.kx = 1.9; x.ky = -0.1; x.kz = 0.6; x.kd = Math.PI + .83; x.kf = .15; }
      else { x.bon = 1; g.y = 2.0; g.z = 1.75; g.pit = -0.05; g.ben = 0; g.nec = -0.92; g.hp = -0.42 + 0.04 * p; g.jaw = 0.25; g.lgz = 1.95; g.rgz = 1.5; g.lgx = g.rgx = 1.75; g.lfx = g.rfx = 1.5; x.kx = 2.6; x.ky = -0.35; x.kz = 0.1; x.la = -0.7; }
    } else if (st === 'shift') {
      const roar = span(el, 0.1, 0.5) - span(el, 1.5, 2); rate = 9; g.jaw = 0.22 + 0.55 * roar; g.nec += 0.2 * roar; g.hp += 0.35 * roar; shake = 0.7 * roar; x.mat = 3; x.soc = 0.02 + 2 * roar; x.lua = 1.1 + 2 * roar;
      if (ph === 1) { const tear = span(el, 0.5, 0.8) - span(el, 1.1, 1.6); x.kx = 0.62 + 1.7 * tear; x.ky = -0.35 + 1.6 * tear; x.kd = 0.72 - 1.2 * tear; g.lx = g.rx = 2.2; g.ly = g.ry = -0.6; } else { const shut = span(el, 0.05, 0.3) - span(el, 0.6, 0.85); x.kx = mix(2.5, 0.3, shut); x.ky = mix(1.7, 0.3, shut); x.kz = mix(0.2, 1.8, shut); g.lx = g.rx = mix(2.5, 0.4, shut); g.ly = g.ry = -0.5; g.lz = g.rz = 1.6; }
    } else if (st === 'dead') {
      // Bốn vuốt cắm xuống đất, thân sụp dần; vòng lửa tắt, hai hồn hổ bay lên tan ra.
      const plant = span(el, 0.35, 0.8), lie = span(el, 1.7, 2.9); rate = 9; er = 9; g.nyw = 0; g.lg = g.rg = plant; g.lgx = 1.25; g.rgx = 1.3; g.lgz = mix(2.5, 2.35, lie); g.rgz = mix(2.4, 2.1, lie); g.y = mix(2.5-.4*plant, 1.25, lie); g.z = mix(1.0, 1.5, lie); g.pit = mix(.95-.53*plant, .02, lie); g.ben = mix(.32-.22*plant, -.03, lie); g.nec = mix(-.36+.56*plant, -.2, span(el, 1.1, 2.2)); g.hp = mix(-.72+.62*plant, .02, lie); g.hr = 0.22 * lie; g.hy = -0.2 * lie; g.jaw = .82 - .671 * lie; g.lfz = -1.1; g.rfz = -1.9; g.lfx = g.rfx = 1.5;
      x.kx = mix(2.28-.78*plant, 2.1, lie); x.ky = 2.15-3.05*plant; x.kz = .45+1.25*plant; x.la = -0.9; x.lf = -0.3; shake = 0.8 * (1 - span(el, 0.4, 1)) + 0.4 * (span(el, 2.6, 2.75) - span(el, 2.8, 3.2)); x.lua = 2 * (1 - span(el, 1, 2.6)); x.vo = 1 - 0.99 * span(el, 1.4, 2.9); x.ho = 1; x.mat = 2 * (1 - span(el, 1.2, 2.4)); d.put({ p: -0.4, c1: 0.02, c2: 0, y: 0.4, s1: 0.1, s2: 0.12, w: 0.03 * (1 - lie) });
    }
    if (this.first) { Object.assign(m.q, g); e.snap(); d.e.snap(); this.first = false; } else { m.blend(rate, dt); e.blend(er, dt); d.e.blend(5, dt); }
    const q = e.q, yaw = b.yaw + q.xoay, wx = b.x + Math.sin(b.yaw) * back, wz = b.z + Math.cos(b.yaw) * back;
    this.root.position.set(wx, b.y, wz); this.root.rotation.y = yaw; m.steps(wx, wz, yaw, dt, 1 - stand); m.sway(t, 1 - stand, st === 'dead' ? 1 - span(el, 1, 2) : 1); if (shake) { m.dr += Math.sin(t * 47) * 0.012 * shake; m.dy += Math.sin(t * 61) * 0.02 * shake; }
    m.q.jaw = singing(b.kind, m.q.jaw, voice); m.solve(air); this.arms(t, ph, st === 'shift' ? el : 9); d.update(0, t, 0, m.spin);

    // Giáp rủ thẳng theo trọng lực khi đứng, chuỗi hạt trượt xuống khỏi hàm.
    k.nudge('hat', 0, 0, stand * 1.17);
    k.nudge('uc', 0, 0, 0, -stand * (m.q.pit + m.q.ben));
    k.tow('uc');
    B.uc.scale.setScalar(Math.max(.01, stand));
    // Tai, váy giáp, giáp vai, vải.
    for (const s of SIDES) {
      const n = s < 0 ? 'L' : 'R', off = three ? this.m3 : 0; k.nudge('tai' + n, 0, 0, 0, 0.75 * q.tai, s * -0.2 * q.tai, -s * 0.4 * q.tai); k.nudge('ta' + n, 0, 0, 0, -(m.q.pit + m.dp) * 0.92, 0, s * 0.12 + Math.sin(t * 1.8) * 0.03); B['ta' + n].scale.setScalar(Math.max(0.01, span(this.m2, 0.25, 1)));
      const G = B['gi' + n]; G.scale.setScalar(Math.max(.01, span(stand, .28, .85))); if (off > 0) { G.position.x += s * 3.2 * off; G.position.y = Math.max(0.3, G.position.y + 2.2 * off - 7 * off * off); G.quaternion.multiply(quay(_q, -2 * off, 0, -s * 3 * off)); if (off > 0.97) G.scale.setScalar(0.01); }
      vai(k, 'va' + n, 'va' + n + '1', 0.1 - 0.6 * clamp(m.q.pit) - 0.1 * m.move, t + (s > 0 ? 1.3 : 0));
    }
    k.nudge('taF', 0, 0, 0, -(m.q.pit + m.q.ben * 0.5) * 0.9, 0, 0); B.taF.scale.setScalar(Math.max(0.01, span(this.m2, 0.25, 1)));
    // Nắp đệm chân, nắp bả vai, bờm gáy, khoá cổ.
    const o = this.open, o1 = ph === 0 ? o : 0, o2 = ph === 1 ? o : 0, o3 = three ? o : 0;
    k.nudge('nap1', 0.75 * o1, 0.3 * o1, 0.95 * o1, 0, 0, -1.5 * o1); if (ph > 0) B.nap1.scale.setScalar(0.01); B.gay.scale.setScalar(Math.max(0.01, o3)); k.nudge('napB', -0.5 * o2, 0.85 * o2, 1.25 * o2, 1.5 * o2, 0, 0.6 * o2); if (o2) { k.nudge('giL', -.48 * o2, .63 * o2, .4 * o2, .31 * o2, 0, .28 * o2); }
    for (const s of SIDES) k.nudge(s < 0 ? 'gayL' : 'gayR', s * 0.5 * o3, -0.16 * o3, 0, 0, 0, -s * 1.25 * o3);
    k.show('khoaCo', three && (b.locks.k1 === 'lit' || b.locks.k1 === 'broken'));
    if (three) {
      const br = this.lock('k1', b, t, dt), K = B.k1; k.nudge('k1', 0, 0, 0, clamp(-(m.q.pit + m.q.ben + m.q.nec) * 0.55, -1, 0.3), 0, Math.sin(t * 2.2) * 0.06); K.scale.setScalar(Math.max(0.01, 1.15 * span(this.m3, 0.3, 0.9)));
      if (br >= 0) { if (br > 1.2) K.scale.setScalar(0.01); else { K.position.y = Math.max(0.25, K.position.y + 1.2 * br - 6 * br * br); K.position.z -= 2.2 * Math.min(br, 0.9); K.quaternion.multiply(quay(_q, -6 * Math.min(br, 0.9), 0, 3 * Math.min(br, 0.9))); } }
      k.light('k1', br >= 0 ? 0 : 0.08 + (this.lit.k1 ?? 0) * (1.7 + 0.5 * Math.sin(t * 10)));
      // Vòng lửa đứng sau lưng, hai hồn hổ hai bên.
      const grow = span(this.m3, 0.25, 1), W = B.luan, up3 = st === 'dead' ? Math.max(0, el - 0.8) : 0; quay(_qy, 0, m.q.yaw + m.q.twi * 0.4); W.position.set(0, 2.37, 1.69).applyQuaternion(_qy).add(B.chest.position); quay(W.quaternion, 0.1, m.q.yaw, t * .21); W.scale.setScalar(Math.max(0.01, grow * q.vo * 1.41));
      for (const s of SIDES) { const h = B[s < 0 ? 'hoL' : 'hoR'], near = st === 'dead' ? 1 - span(el, 1.8, 3.4) : 1; h.position.set(s * (3.69 + 0.19 * Math.sin(t * 1.3 + s)), 3.58 + 0.22 * Math.sin(t * 1.9 + s) + up3 * 2.71, 1.18).applyQuaternion(_qy).add(B.chest.position); quay(h.quaternion, 0.19 + 0.12 * Math.sin(t * 1.6 + s * 2), s * .535 + see * .26, 0); h.scale.setScalar(Math.max(0.01, 1.55 * grow * clamp(q.ho) * near)); }
    }

    k.show('p2', this.m2 > 0.2); k.show('tay', this.m2 > 0.1); k.show('g2', ph === 1 ? this.m2 > 0.25 : three && this.m3 < 0.98); k.show('p3', three && this.m3 > 0.1); const dim = st === 'dead' ? 1 - span(el, 1, 3.2) : 1; k.metal.color.setScalar(st === 'dead' ? mix(1, 0.6, span(el, 1.6, 3.8)) : 1);
    k.light('mat', q.mat); k.light('soc', q.soc * dim); k.light('lua', (q.lua + 0.12 * Math.sin(t * 9)) * Math.max(0.05, dim)); k.light('hon', 1.05 * Math.max(0.1, dim) + 0.1 * Math.sin(t * 7));
    k.light('yeu1', 0.09 + (ph === 0 ? this.beat(t) : 0)); k.light('yeu2', ph === 1 ? this.beat(t) : 0); k.light('yeu3', three ? this.beat(t) : 0);
    this.shades(b, t, dt, m.speed);
    this.fx.update(t, st === 'intro' ? b.introT : -1, st === 'dead' ? el : -1,
      three ? this.m3 * dim : 0, q.mat, !b.ghosts.length || this.seen || st === 'dead');
  }
  /** Cặp tay sau: pha 2 nắm đôi nanh cong, pha 3 giương vuốt. */
  private arms(t: number, ph: number, el: number) {
    if (ph < 1) return; const { k, m, e: { q } } = this, B = k.bone, born = ph === 1 && el < 3 ? span(this.m2, 0.2, 0.6) : 1, sword = ph === 1 ? span(this.m2, 0.45, 0.95) : 1 - span(this.m3, 0.05, 0.35); quay(_qy, 0, m.q.yaw + m.q.twi * 0.8);
    for (const i of [0, 1] as const) {
      const s = i ? 1 : -1, n = i ? 'R' : 'L', K = B['kiem' + n], sway = 0.05 * Math.sin(t * 1.6 + i);
      if (ph === 1 || sword > 0.01) {
        K.position.set(s * q.kx, q.ky + sway, -q.kz - (i ? 0.16 : 0)).applyQuaternion(_qy).add(B.chest.position); quay(K.quaternion, -q.kf, 0, s * q.kd).premultiply(_qy); K.scale.setScalar(Math.max(0.01, 1.2 * sword)); _u.set(0, 1, 0).applyQuaternion(K.quaternion); _w.copy(_u).multiplyScalar(-0.12).add(K.position); m.grip(i, _w, _u, 1, '2'); B['fi'+n+'2'].quaternion.multiply(quay(_q, -.87));
      } else { K.scale.setScalar(0.01); m.reach2(i, q.kx, q.ky + sway * 2, q.kz, q.la, 0, q.lf); }
      if (born < 1) for (const p of ['sh', 'el', 'ha', 'fi']) B[p + n + '2'].scale.setScalar(Math.max(0.01, born));
    }
  }
  /** Quãng (m) từng bóng đã lao ở khung này; VucDaVisuals tính từ vùng đánh, luật không đổi. */ private runs: number[] = [];
  mouth?: BossView['mouth'];
  setRuns(runs: number[]) { this.runs = runs; }
  /** Ba bóng hổ lửa của chiêu Hổ ảnh: trước khi bản thật lao thì thân thật cũng ẩn, chỉ bản thật có sỏi văng dưới chân. */
  private shades(b: BossPose, t: number, dt: number, speed: number) {
    const k = this.k, run = b.ghosts.length > 0 && b.state !== 'dead', list = b.ghosts.map((g, i) => { const d = this.runs[i] ?? 0; return d ? { ...g, x: g.x - Math.sin(g.yaw) * d, z: g.z - Math.cos(g.yaw) * d } : g; }); if (!run) this.seen = false; else if (speed > 3) this.seen = true;
    const solid = !run || this.seen; k.metal.visible = solid; for (const n in k.lights) k.lights[n].visible = solid; let bx = 0, bz = 0, kick = 0;
    for (let i = 0; i < 3; i++) {
      const g = run ? list[i] : undefined; if (!g || (g.real && this.seen)) this.bong[i].hide(); else this.bong[i].update(this.root, g, b.y, t, dt);
      if (g?.real) { const dx = g.x - this.root.position.x, dz = g.z - this.root.position.z, c = Math.cos(this.root.rotation.y), s = Math.sin(this.root.rotation.y); bx = dx * c - dz * s; bz = dx * s + dz * c; kick = 1; }
    }
    k.show('bui', kick > 0); if (kick) { k.metal.visible = true; for (const l of ['than', 'p2', 'tay', 'g2', 'p3', 'khoaCo']) if (!solid) k.show(l, false); else if (l === 'than') k.show(l, true); for (let i = 0; i < 3; i++) { const u = (t * 2.2 + i / 3) % 1, B = k.bone['bui' + i]; B.position.set(bx + Math.sin(i * 2.4) * 1.3, 1.5 * u - 1.6 * u * u, bz + Math.cos(i * 2.4) * 1.5 + 0.8 * u); quay(B.quaternion, u * 3, i, u * 2); B.scale.setScalar(0.5 + u); } } else k.show('than', true);
  }
}
export const view = (): BossView => new DanView();
