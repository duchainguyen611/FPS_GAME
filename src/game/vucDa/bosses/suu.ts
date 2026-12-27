import * as THREE from 'three';
import type { BossPose, BossView } from '../zodiac';
import { clamp, Hinh, mix, nhip, quay, So, span, Thu, type Khung, type The } from './ty_rat_khung';
import { FOOT, HAND, suuHinh } from './suu_hinh';

/** Tư thế chuẩn: bốn chân cúi cày (pha 1), đứng chống búa (pha 2), đứng ưỡn ngực giương búa (pha 3). */
const QUAD: Partial<The> = { y: 2.95, z: 1.8, pit: 0, ben: 0, nec: 0, hp: -0.34, lg: 1, rg: 1, la: 0, ra: 0, lgx: 1.45, rgx: 1.45, lgz: 1.36, rgz: 1.36, lfx: 1.18, rfx: 1.18, lfz: -1.74, rfz: -1.74, lo: 0.25, ro: 0.25, lf: 0, rf: 0 };
const UP2: Partial<The> = { y: 2.62, z: 0.85, pit: 0.86, ben: 0.26, nec: -0.42, hp: -0.72, lg: 0, rg: 0, lx: 0.95, ly: -1.5, lz: 1.35, rx: 1.3, ry: -0.7, rz: 1.5, lo: 1, ro: 1.1, lf: -1.35, rf: -1.35, lfx: 1.35, rfx: 1.45, lfz: 0.35, rfz: -0.55 };
const UP3: Partial<The> = { ...UP2, pit: 0.94, ben: 0.3, nec: -0.45, hp: -0.7, lx: 2.35, ly: -0.75, lz: 1.35, lf: -0.5, lb: -0.4, rx: 2.3, ry: 0.35, rz: 0.9, ro: 1.4 };
const _w = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion();

class SuuView extends Hinh implements BossView {
  readonly k: Khung = suuHinh();
  readonly m = new Thu(this.k, HAND, FOOT, QUAD);
  /** Búa: chỗ nắm tay phải (ngang, cao, ra trước) so với ngực, cán ngả trước / sau, sang bên; gl, gr: hai tay có nắm; gd: búa nằm dưới đất. Đền: nghiêng, mái tách, tường nhấc, mặt trời. */
  readonly e = new So({ bx: 0.6, by: -1.25, bz: 1.55, bp: -0.2, br: -0.75, gl: 1, gr: 1, gd: 0, dr: 0, dp: 0, mai: 0, tu: 0, nhat: 0, lo: 0.6, mat: 1.8 });
  constructor() { super(); this.root = this.k.root; this.root.scale.setScalar(this.m.size = 0.92); this.reset(); }
  reset() { super.reset(); this.m.snap(); }
  update(b: BossPose, t: number, dt: number) {
    dt = clamp(dt, 0, 0.1); const ph = this.begin(b, t, dt), { m, e, k } = this, g = m.goal, x = e.goal, B = k.bone, el = t - b.at, st = b.state, a = b.action, { up, hit } = nhip(b, t);
    const stand = ph < 1 ? 0 : ph === 1 ? this.m2 : 1, two = stand > 0.5;
    let rate = 7, air = 0, shake = 0, fly = -1, back = 0;
    e.home(); m.put(QUAD); if (stand > 0) for (const n of Object.keys(UP2) as (keyof The)[]) g[n] = mix(g[n], mix(UP2[n]!, UP3[n]!, this.m3), stand);
    g.lx = mix(1.5, g.lx, stand); g.jaw = 0.06; g.hy = g.hr = g.nyw = g.twi = g.crl = g.rol = g.yaw = g.x = g.lfy = g.rfy = g.lfp = g.rfp = g.lu = g.ru = 0; g.lb = g.rb = g.lc = g.rc = 0;
    if (ph === 2) { x.bx = 2.3; x.by = 0.35; x.bz = 0.9; x.bp = 0.15; x.br = -0.35; x.gl = 0; x.mai = this.m3; x.nhat = this.m3; x.lo = 1.1; }
    const see = m.aim(b, b.yaw, 0.95);
    if (st !== 'dead' && st !== 'exposed' && st !== 'intro') { g.nyw = see * 0.35; g.hy = see * 0.5; if (two) g.twi = see * 0.15; }

    if (st === 'intro') {
      // Cày hai rãnh sừng từ sau lao tới, hất đầu, nhìn quanh, gầm, vào thế.
      const i = b.introT, run = 1 - span(i, 0, 2.35); back = 9 * run; rate = 12;
      const low = 1 - span(i, 2.2, 2.6), toss = span(i, 2.35, 2.7) - span(i, 2.85, 3.5), look = span(i, 3.1, 3.6) - span(i, 4.7, 5), roar = span(i, 5, 5.35) - span(i, 6.2, 6.9), bow = span(i, 4.6, 4.95) - span(i, 5, 5.3);
      g.pit += -0.13 * low + 0.16 * toss + 0.2 * roar - 0.07 * bow; g.y += -0.18 * low - 0.15 * bow + 0.05 * roar; g.nec += -0.26 * low + 0.4 * toss + 0.35 * roar - 0.2 * bow; g.hp += -0.28 * low + 0.5 * toss + 0.62 * roar - 0.25 * bow;
      g.hy = Math.sin((i - 3.1) * 3.4) * 0.55 * look; g.jaw = 0.1 + 0.5 * roar + 0.25 * toss; g.hr = 0.1 * look; shake = roar * 0.6; x.lo = 0.6 + roar * 1.8; x.mat = 1.8 + roar * 2;
      if (toss > 0.2) g.ru = 0.35 * toss;
    } else if (st === 'warn' || st === 'track' || st === 'select') {
      const w = st === 'warn' ? up : 0.15 * span(el, 0, 0.5); x.mat = 1.8 + 1.8 * w;
      if (a === 'A') {
        // Ghì sừng xuống ray, cào móng hai nhịp.
        const c = (t - b.beatAt) % 0.74, paw = st === 'warn' && up < 0.8 ? span(c, 0, 0.24) - span(c, 0.3, 0.6) : 0;
        if (!two) { g.pit = -0.13 * w; g.y -= 0.22 * w; g.nec -= 0.24 * w; g.hp -= 0.3 * w; g.ru = 0.4 * paw; g.rgz += 0.5 * paw; g.z += 0.35 * w; }
        else { g.y -= 0.4 * w; g.pit = mix(g.pit, 0.42, w); g.ben = mix(g.ben, 0.1, w); g.nec = mix(g.nec, -0.3, w); g.hp = mix(g.hp, -0.72, w); g.rfy = 0.35 * paw; g.lfz = 0.9; g.rfz = -1.1; g.lx = 1.9; g.ly = -1.3; g.lz = 1; this.trail(w); }
        shake = w * 0.15;
      } else if (a === 'D') {
        if (!two) { g.pit = -0.26 * w; g.y -= 0.1 * w; g.z += 0.3 * w; g.nec -= 0.36 * w; g.hp -= 0.36 * w; g.rol = 0.05 * Math.sin(t * 7) * w; }
        else { g.y -= 0.75 * w; g.pit = mix(g.pit, 0.02, w); g.ben = mix(g.ben, -0.16, w); g.nec = mix(g.nec, -0.35, w); g.hp = mix(g.hp, -0.5, w); g.lg = w; g.lgx = 1.7; g.lgz = 2; g.lfz = 0.5; g.rfz = -1; this.trail(w); }
      } else if (a === 'B') { this.raise(w); g.rfy = 0.3 * w; if (up > 0.55) shake = 0.2; }
      else if (a === 'C') {
        // Hít than: ngực phồng, đầu ngửa dần, mặt trời đỏ lên, run ở cuối nhịp.
        g.pit = mix(g.pit, 1.12, w); g.ben = mix(g.ben, 0.42, w); g.nec = mix(g.nec, -0.1, w); g.hp = mix(g.hp, -0.35, w); g.y += 0.08 * w - 0.12 * Math.sin(el * 2.2) * w; g.lx = 2.5; g.ly = -1.1 + 0.6 * w; g.lz = 0.4; g.lf = -0.2; g.jaw = 0.35 * w;
        x.bx = 2.5; x.by = -1.0 + 0.5 * w; x.bz = 0.7; x.br = -0.5 - 0.3 * w; x.lo = 1.1 + 3.2 * w * w; x.nhat = 1 + 0.18 * w; shake = 0.5 * span(up, 0.6, 1);
      } else if (a === 'E') { x.bx = 1.25; x.by = 1.1 + 0.5 * w; x.bz = 0.9; x.bp = -0.25; x.br = -0.12; x.gl = 0; g.pit = mix(g.pit, 1.05, w); g.lx = 1.1; g.ly = -0.1; g.lz = 2.5; g.lf = -0.1; g.hp += 0.2 * w; g.twi -= 0.3 * w; x.lo = 1 + 1.4 * w; }
      else if (a === 'F') {
        // Khom lưng, ngọn tháp nghiêng, hai mảng tường bật chốt nhấc lên.
        g.pit = mix(g.pit, 0.5, w); g.y -= 0.35 * w; g.nec += 0.05; x.dr = 0.3 * w * Math.sin(up * 9); x.dp = -0.35 * w; x.tu = w * 0.9; g.lx = 1.6; g.ly = -1.6; g.lz = 1.4; shake = 0.35 * w; x.bx = 1.9; x.by = -1.1; x.br = -1; x.bp = 0.4;
      } else if (a === 'X') { if (!two) { g.hy = 0.7 * w; g.hr = 0.2 * w; g.ru = 0.6 * w; } else { x.gl = 0; g.twi = -0.55 * w; x.bx = 2.4; x.by = -0.2; x.bz = -0.2; x.br = -1.2; } }
      else if (a === 'Y') { if (!two) { g.nec -= 0.3 * w; g.hp -= 0.3 * w; g.pit = -0.15 * w; } else { x.gl = 0; g.lx = 1.7; g.ly = 1.3 * w; g.lz = -0.3; g.twi = 0.45 * w; } }
    } else if (st === 'active') {
      rate = 20; x.mat = 4;
      const s = span(hit, 0, 0.16);
      if (a === 'A') { if (!two) { g.pit = -0.12; g.y -= 0.18; g.nec -= 0.24; g.hp -= 0.24; g.jaw = 0.3; } else { g.y -= 0.35; g.pit = 0.42; g.ben = 0.1; g.nec = -0.3; g.hp = -0.7; g.jaw = 0.35; g.lx = 1.9; g.ly = -1.3; g.lz = 0.7; this.trail(1); } }
      else if (a === 'D') { g.jaw = 0.4; if (!two) { g.pit = 0.26 * s; g.y += 0.1; g.nec += 0.5 * s; g.hp += 0.75 * s; g.hr = 0.2 * s; } else { g.pit = 1.1; g.ben = 0.35; g.nec = 0.0; g.hp = -0.15; g.y += 0.1; this.trail(1); } }
      else if (a === 'B') { this.slam(); shake = 0.8 * (1 - span(hit, 0, 0.4)); }
      else if (a === 'C') { g.pit = 0.74; g.ben = 0.12; g.nec = -0.2; g.hp = -0.35; g.jaw = 0.65; g.lx = 2.5; g.ly = -0.9; g.lz = -0.3; g.lf = 0; g.y -= 0.15; x.bx = 2.5; x.by = -0.8; x.bz = -0.2; x.br = -0.9; x.lo = 5.5; x.nhat = 1.25; shake = 0.8; }
      else if (a === 'E') { this.slam(); x.gl = 0; g.lx = 1.9; g.ly = -0.9; g.lz = 0.4; shake = 0.6 * (1 - span(hit, 0, 0.4)); x.lo = 2.4; }
      else if (a === 'F') { g.pit = 0.18; g.y -= 0.5; g.ben = -0.1; g.jaw = 0.5; x.dp = -0.6; x.tu = 1; fly = hit; x.bx = 1.9; x.by = -1; x.br = -1.2; x.bp = 0.5; }
      else if (a === 'X') { if (!two) { g.hy = 0.7 - 1.5 * s; g.hr = -0.2; g.jaw = 0.3; } else { x.gl = 0; g.twi = 0.6; x.bx = 0.2; x.by = -1.3; x.bz = 2.2; x.br = 0.2; x.bp = -1.5; } }
      else if (a === 'Y') { if (!two) { g.nec += 0.35 * s; g.hp += 0.5 * s; g.pit = 0.1; } else { x.gl = 0; g.lx = 0.9; g.ly = -0.3; g.lz = 2.6; g.twi = -0.4; g.lf = 0; } }
      else if (a) { g.jaw = 0.4; }
    } else if (st === 'recover') { rate = 5; if (a === 'F') fly = hit; }
    else if (st === 'solve') {
      // Mắc kẹt / choáng: gục đầu, giãy yếu dần.
      const j = Math.sin(t * 9) * (0.5 + 0.5 * Math.sin(t * 1.3)); rate = 9; x.mat = 1.2;
      if (!two) { g.pit = -0.14; g.y -= 0.18; g.nec -= 0.24; g.hp -= 0.26; g.hr = 0.12 * j; g.hy = 0.1 * j; g.nyw = 0; g.rol = 0.03 * j; g.z += 0.1 * j; }
      else { g.pit = 0.42; g.ben = 0.12; g.y -= 0.45; g.nec = -0.42; g.hp = -0.55; g.hy = 0.05 * j; g.nyw = 0; g.hr = 0.05 * j; g.lg = 1; g.lgx = 1.5; g.lgz = 2.35; g.lf = 0; this.lean(); }
    } else if (st === 'exposed') {
      rate = 9; x.mat = 0.9; const p = Math.sin(t * 2.4);
      if (ph === 0) { g.y -= 0.42; g.pit = -0.2; g.z += 0.15; g.nec = -0.06; g.hp = -0.2 + 0.03 * p; g.hy = -0.16; g.nyw = -0.12; g.hr = 0.2; g.jaw = 0.28 + 0.06 * p; g.lgz = 1.9; g.rgz = 0.75; }
      else if (ph === 1) { g.y = 1.72; g.z = 1.05; g.pit = 0.42; g.ben = 0.12; g.nec = -0.2; g.hp = -0.4 + 0.04 * p; g.hy = 0.35; g.jaw = 0.25 + 0.06 * p; g.rg = 1; g.rgx = 1.15; g.rgz = 2.35; g.ro = 0.9; g.rf = 0; g.lx = 1.5; g.ly = -1.5; g.lz = 0.6; g.lfz = 0.35; g.rfz = -2.3; g.lfx = 1.6; g.lf = 0; x.gd = 1; x.gl = x.gr = 0; }
      else { g.y = 1.5; g.z = 0.75; g.pit = 1.0; g.ben = 0.42; g.nec = -0.3; g.hp = -0.75 + 0.04 * p; g.hr = 0.12; g.jaw = 0.3 + 0.06 * p; g.lx = 2.35; g.ly = -2; g.lz = 0.1; g.rx = 2.35; g.ry = -2; g.rz = 0.1; g.lf = g.rf = -0.3; g.lfz = g.rfz = -1.75; g.lfx = g.rfx = 1.35; x.gd = 1; x.gl = x.gr = 0; x.dr = 0.12; }
    } else if (st === 'shift') {
      const roar = span(el, 0.1, 0.5) - span(el, 1.5, 2); rate = 9; g.jaw = 0.6 * roar; shake = roar * 0.6; x.mat = 4; x.lo = 1 + 3 * roar;
      if (ph === 1) { g.hp += 0.6 * roar; g.nec += 0.2 * roar; x.gl = span(el, 1, 1.6); } else { const down = span(el, 0.15, 0.35) - span(el, 0.7, 1.1); if (down > 0.1) { this.slam(); rate = 16; } else { g.hp += 0.4 * roar; g.pit += 0.12 * roar; } }
    } else if (st === 'dead') {
      // Khuỵu gối, ngực sập về trước, búa cắm đứng xuống ray, lửa đền tắt dần thành đá nguội.
      const fall = span(el, 0.9, 1.9), lie = span(el, 1.9, 3); rate = el < 0.8 ? 10 : 7; g.nyw = 0; g.lfz = g.rfz = -1.75; g.lfx = g.rfx = 1.45;
      g.y = mix(2.3, mix(1.5, 1.32, lie), fall); g.z = 1.2; g.pit = mix(1.05, mix(0.7, 0.03, lie), fall); g.ben = mix(0.4, -0.04, fall); g.nec = mix(0.05, -0.2, fall); g.hp = mix(0.1, mix(-0.75, -0.02, lie), fall); g.hr = 0.3 * lie; g.hy = 0.2 * lie; g.jaw = 0.55 - 0.35 * lie;
      g.lg = g.rg = lie; g.lgx = g.rgx = 2.35; g.lgz = 2.0; g.rgz = 1.5; g.lf = g.rf = 0; g.lx = g.rx = 2.1; g.ly = g.ry = -0.9; g.lz = g.rz = 0.8; shake = 0.7 * (1 - span(el, 0.4, 1)) + 0.5 * (span(el, 2.7, 2.85) - span(el, 2.9, 3.3));
      x.gl = x.gr = 0; x.gd = 2; x.dr = 0.2 * lie; x.lo = 3 * (1 - span(el, 0.8, 3.4)); x.mat = 2.5 * (1 - span(el, 1.4, 2.8)); x.mai = 1; x.nhat = 1 - 0.45 * lie;
    }
    if (this.first) { Object.assign(m.q, g); e.snap(); this.first = false; } else { m.blend(rate, dt); e.blend(Math.max(rate, 6), dt); }
    const wx = b.x + Math.sin(b.yaw) * back, wz = b.z + Math.cos(b.yaw) * back; this.root.position.set(wx, b.y, wz); this.root.rotation.y = b.yaw;
    m.steps(wx, wz, b.yaw, dt, 1 - stand); m.sway(t, 1 - stand, st === 'dead' ? 0 : 1); if (shake) { m.dr += Math.sin(t * 47) * 0.012 * shake; m.dy += Math.sin(t * 61) * 0.02 * shake; }
    m.solve(air); m.chain('du', 4, 'hips', two ? -0.9 * stand : 0, 0, two ? 0.12 : 0.02, 0, 0.12 + 0.1 * m.run, t);

    // Búa: nằm trong hai tay, đặt dưới đất, hoặc cắm đứng xuống ray khi gục.
    const q = e.q, tilt = m.q.pit + m.q.ben, H = B.bua, ground = clamp(q.gd), stuck = clamp(q.gd - 1);
    if (stand > 0) {
      quay(_q, 0, m.q.yaw + m.q.twi * 0.8); H.position.set(q.bx, q.by, -q.bz).applyQuaternion(_q).add(B.chest.position); quay(H.quaternion, q.bp, 0, q.br).premultiply(_q);
      if (ground > 0.001) { _w.set(ph === 1 ? -2.6 : 2.7, mix(0.52, 1.66, stuck), mix(-0.8, -1.7, stuck)); H.position.lerp(_w, ground); quay(_q, mix(-1.5, Math.PI - 0.12, stuck), mix(0.7, 0.3, stuck), 0); H.quaternion.slerp(_q, ground); }
      H.scale.setScalar(ph === 1 ? Math.max(0.01, span(this.m2, 0.35, 0.95)) : 1);
      if (ph === 1 && this.m2 < 1) { _w.copy(B.tang.position); H.position.lerp(_w, 1 - span(this.m2, 0.45, 1)); }
      _u.set(0, 1, 0).applyQuaternion(H.quaternion); const hold = ph === 1 ? span(this.m2, 0.6, 1) : 1;
      _v.copy(_u).multiplyScalar(0.3).add(H.position); this.palm(1, _v, q.gr * hold); _v.copy(_u).multiplyScalar(-0.75).add(H.position); this.palm(0, _v, q.gl * hold);
    }
    // Núi giữ gần thẳng đứng khi thân dựng lên; mái tách, tường rơi, mặt trời mọc.
    k.nudge('nui', 0, 0, 0, -0.84 * tilt + q.dp * 0.3, 0, -m.q.rol * 0.5); B.nui.position.y += 0.62 * clamp(tilt); k.tow('nui'); k.nudge('den', 0, 0, 0, q.dp * 0.5, 0, q.dr); k.tow('den');
    const quake = Math.max(0, q.mai); for (const s of [-1, 1]) { k.nudge(s < 0 ? 'maiL' : 'maiR', s * 0.62 * quake, 0.12 * quake, 0, 0, 0, -s * 0.62 * quake); }
    B.nhat.scale.setScalar(Math.max(0.01, q.nhat * 1.25)); k.nudge('nhat', 0, 0.95 * q.nhat + 0.05 * Math.sin(t * 1.7), 0, 0, 0, t * 0.25);
    for (const s of [-1, 1]) {
      const n = s < 0 ? 'tuL' : 'tuR', W = B[n]; k.nudge(n, s * 0.35 * q.tu, 0.75 * q.tu, 0, 0, 0, -s * 0.15 * q.tu);
      if (fly >= 0) { const f = Math.min(1, fly / 0.42), again = span(fly, 1.1, 1.7); if (again <= 0) { W.position.x += s * 1.6 * f; W.position.z -= 5.5 * f; W.position.y += 2.2 * f - (W.position.y + 1.7) * f * f; W.quaternion.multiply(quay(_q, -f * 2.2, 0, 0)); W.scale.setScalar(fly > 0.42 ? 0.01 : 1 + f * 0.6); } else W.scale.setScalar(again); }
    }
    if (ph === 1 && this.m2 < 1) { const f = span(this.m2, 0.1, 0.5); k.nudge('tang', 0, 0.9 * f, -0.4 * f, 0, f * 2.4, 0); B.tang.scale.setScalar(Math.max(0.01, 1 - span(this.m2, 0.4, 0.75))); }

    // Nắp khớp sừng, nắp bao tay, cửa lò.
    const o = this.open, o1 = ph === 0 ? o : 0, o2 = ph === 1 ? o : 0, o3 = ph === 2 ? o : 0;
    k.nudge('capA', -0.05 * o1, 0.7 * o1, 0.55 * o1, 1.0 * o1, 0, -0.2 * o1); k.nudge('capB', -0.05 * o1, -0.82 * o1, 0.1 * o1, 0.5 * o1, 0, 0.2 * o1);
    k.nudge('nap', 0.62 * o2, 0.5 * o2, -0.3 * o2, 0, -1.1 * o2, -0.5 * o2); k.nudge('cua', 0, -0.32 * o3, 1.0 * o3, 1.5 * o3, 0, 0);
    const br = this.lock('k1', b, t, dt), K = B.k1; if (br >= 0) { if (br > 1.1) K.scale.setScalar(0.01); else { K.position.y -= 4.9 * br * br - 1.2 * br; K.position.z -= 4 * br; K.quaternion.multiply(quay(_q, -7 * br, 0, 3 * br)); K.position.y = Math.max(0.15, K.position.y); } }
    // Dây vải, đèn mỏ đong đưa.
    for (const s of ['L', 'R']) { k.nudge('va' + s, 0, 0, 0, -0.16 * stand - 0.1 * m.move, 0, 0); const v = B['va' + s], w = B['va' + s + '1']; w.quaternion.copy(v.quaternion); w.position.subVectors(k.bind['va' + s + '1'], k.bind['va' + s]).applyQuaternion(v.quaternion).add(v.position); w.quaternion.multiply(quay(_q, Math.sin(t * 2.6 + (s === 'L' ? 0 : 1.4)) * 0.16 - 0.12 * stand, Math.sin(t * 1.9 + (s === 'L' ? 1 : 0)) * 0.2, 0)); }
    quay(B.khuyen.quaternion, clamp(m.q.pit + m.q.ben + m.q.nec + m.q.hp, -0.9, 0.35) + Math.sin(t * 3.1) * 0.08, m.q.nyw + m.q.hy, Math.sin(t * 2.3) * 0.07);
    quay(B.den2.quaternion, Math.sin(t * 2.1) * 0.08 + m.dp * 2, 0, Math.sin(t * 1.6) * 0.1 + m.dr * 2);

    k.show('p1', ph === 0 || (ph === 1 && this.m2 < 0.98)); k.show('p2', stand > 0.3); k.show('p3', ph === 2);
    const dim = st === 'dead' ? 1 - span(el, 1, 3.4) : 1; k.metal.color.setScalar(st === 'dead' ? mix(1, 0.62, span(el, 1.6, 3.8)) : 1);
    k.light('mat', q.mat); k.light('den', (1.25 + 0.25 * Math.sin(t * 7) * Math.sin(t * 3.1) + (ph === 2 ? 0.8 : 0)) * dim); k.light('lo', (q.lo + 0.18 * Math.sin(t * 5)) * Math.max(0.1, dim));
    k.light('yeu1', this.beat(t) * (ph === 0 ? 1 : 0)); k.light('yeu2', this.beat(t) * (ph === 1 ? 1 : 0)); k.light('yeu3', ph === 2 ? Math.max(this.beat(t, 2.4), 0.42 * q.lo * dim) : 0.05);
    k.light('chi', br >= 0 ? 0 : 0.12 + this.lit.k1 * (1.9 + 0.6 * Math.sin(t * 10)));
  }
  /** Búa kéo lê sau hông phải. */
  private trail(w: number) { const x = this.e.goal; x.gl = 1 - w; x.bx = mix(x.bx, 2.1, w); x.by = mix(x.by, -0.8, w); x.bz = mix(x.bz, -0.5, w); x.bp = mix(x.bp, 1.7, w); x.br = mix(x.br, -0.3, w); }
  /** Chống búa làm nạng bên phải. */
  private lean() { const x = this.e.goal; x.gl = 0; x.bx = 1.7; x.by = -0.4; x.bz = 1.6; x.bp = 0.1; x.br = 0.05; }
  private raise(w: number) { const x = this.e.goal, g = this.m.goal; g.pit = mix(g.pit, 1.16, w); g.ben = mix(g.ben, 0.4, w); g.y += 0.15 * w; g.hp += 0.12 * w; g.jaw = 0.4 * w; g.lo = g.ro = 1.5; x.gl = 1; x.bx = mix(x.bx, 0.35, w); x.by = mix(x.by, 1.55, w); x.bz = mix(x.bz, 0.75, w); x.bp = mix(x.bp, 0.75, w); x.br = mix(x.br, -0.1, w); }
  private slam() { const x = this.e.goal, g = this.m.goal; g.pit = 0.42; g.ben = 0.04; g.y -= 0.5; g.nec = -0.15; g.hp = -0.25; g.jaw = 0.5; g.lfz = 0.6; g.rfz = -1; x.gl = 1; x.bx = 0.2; x.by = -1.55; x.bz = 1.9; x.bp = -1.82; x.br = 0; }
  private palm(i: 0 | 1, w: THREE.Vector3, weight: number) { this.m.grip(i, w, _u, weight); }
}
export const view = (): BossView => new SuuView();
