import * as THREE from 'three';
import { singing, type Voice } from '../mouth';
import { setGlow } from '../sculpt';
import { SpiritLimbs } from '../spirit';
import type { BossPose, BossView } from '../zodiac';
import { Beat, bump, chase, clamp, damp, ease, Gait, gaze, mix, Morph, pulse, rnd, span, TAU, wrap } from './ngo_khung';
import { T, turned, WAY } from './tuat_duong';
import { TuatFx } from './tuat_fx';
import { PAW, tuatModel } from './tuat_hinh';

/** Dáng: thân; `M`, `L`, `R`: ba cổ ngẩng (+) / gục (−), `yM`…: quay ngang, `jM`…: há hàm; `fore`, `hind`: chân rời đất theo thân; `sweep`: đuôi quất ngang; `turn`: xoay cả thân để quật đuôi về phía người bị nhắm.
 *  Phim ra mắt: `liL`, `liR` nhấc chân trước; `fy, fz, hy, hz` chỗ bàn chân trước, sau lúc bay; `perch` bốn chân chụm trên đầu cột; `puM`…: cổ vươn tới (m); `wing` hai đầu bên doãng ra; `whip` xích cổ bạt về sau. */
const REST = { dy: 0, dz: 0, pitch: 0, roll: 0, yaw: 0, turn: 0, look: 0, M: 0, L: 0, R: 0, yM: 0, yL: 0, yR: 0, jM: 0.06, jL: 0.08, jR: 0.08, ear: 0, tail: 0, sweep: 0, fore: 0, hind: 0, paw: 0, open: 0, rage: 0, snarl: 0, splay: 0, lie: 0, spark: 0, liL: 0, liR: 0, fy: 1.25, fz: -2.4, hy: 1, hz: 2.7, perch: 0, puM: 0, puL: 0, puR: 0, wing: 0, whip: 0 };
const N3 = ['M', 'L', 'R'] as const, Z = new THREE.Vector3(0, 0, 1);
const _g = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** Tuất · Tam Thủ Lôi Khuyển. Pha 1 một đầu, hai đầu bên khoá dưới chụp giáp; pha 2 đủ ba đầu và cuộn dây sét trên lưng; pha 3 gông đồng chung, tụ điện dưới cổ. */
export const view = (): BossView => {
  const { rig, legs, mats, m } = tuatModel(), B = rig.b, q = { ...REST }, to = { ...REST }, beat = new Beat(), morph = new Morph();
  const fx = new TuatFx(rig), kin = (n: string) => rig.list.filter((o) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name === n) return true; return false; }).map((o) => o.name);
  /** Hai đầu bóng lúc nói "Ba cái đầu": đúng hai đầu bên của pha 2, cháy như tia chớp; thân thật vẫn một đầu. */
  const spirit = new SpiritLimbs(rig.root, new Set([...kin('neckL'), ...kin('neckR')]), 0x0a2480, 0x9fe4ff, 2);
  const soft = [0, 1, 2, 3].map(() => new THREE.Vector3(NaN));
  const gait = new Gait([{ x: -1.0, z: -1.12, walk: 0.25, run: 0.5 }, { x: 1.0, z: -1.12, walk: 0.75, run: 0.6 }, { x: -0.82, z: 1.52, walk: 0, run: 0 }, { x: 0.82, z: 1.52, walk: 0.5, run: 0.1 }], { walk: 1.5, dash: 3.1, lift: 0.36, leap: 0.7, duty: 0.62, fly: 0.3, v0: 4, v1: 9, arm: 1.5 });
  let dark = 0, step = 0, used = 0, aimX = 0, aimZ = 0, tilt = 0;
  let from: BossPose | null = null; const under = (x: number, z: number) => WAY.under(from!, x, z);
  const reset = () => { Object.assign(q, REST); gait.reset(); gait.ground = null; morph.reset(); dark = tilt = 0; for (const v of soft) v.x = NaN; };
  /** Tia sét thứ i từ điểm gốc `a` của xương `na` tới điểm `b` của `nb` (rỗng: hệ thân); `rate`: phần thời gian có tia. */
  const arc = (na: string, ax: number, ay: number, az: number, nb: string, bx: number, by: number, bz: number, rate: number, w = 1) => {
    const i = used++; if (i > 5) return; const o = B['arc' + i]; if (rnd(step, i, 2) > rate) return;
    _a.set(ax, ay, az); if (na) rig.carry(na, _a, _a); _d.set(bx, by, bz); if (nb) rig.carry(nb, _d, _d); _d.sub(_a); const full = Math.max(0.05, _d.length());
    // Tia phóng về phía người chơi dừng trước mặt họ và không to quá, để không phình thành mảng trắng trên màn hình
    const len = !nb && Math.hypot(bx - aimX, bz - aimZ) < 3 ? Math.max(0.5, full - 3) : full, s = Math.min(0.85, w * (0.5 + 0.075 * full));
    o.position.copy(_a); o.quaternion.setFromUnitVectors(Z, _d.divideScalar(full)).multiply(_r.setFromAxisAngle(Z, rnd(step, i) * TAU)); o.scale.set(s, s, len);
  };
  function update(b: BossPose, t: number, dt: number, _floorAt?: unknown, voice?: Voice | null) {
    morph.read(b.phase, dt); beat.read(b, t); Object.assign(to, REST);
    const st = b.state, a = beat.act, w = beat.wind, h = beat.hit, el = beat.el, p2 = morph.k[1], p3 = morph.k[2], dead = st === 'dead', weak = b.weak !== null && !dead; let x = b.x, y = b.y, z = b.z, rate = 7, flying = false, face = 0, slope = 0, wag = 0, gL = 0, gR = 0, bite = 0, hatch = 0;
    const g = gaze(b, x, z, b.yaw, 0.8); to.look = g; const s1 = Math.sin(t * 0.9), s2 = Math.sin(t * 1.13 + 2);
    // Đầu bên tự đảo mắt, không nhìn cùng một chỗ
    to.M = 0.05 * s1; to.L = -0.05 + 0.1 * s2; to.R = -0.05 + 0.1 * Math.sin(t * 1.02 + 4); to.yL = 0.22 + 0.12 * Math.sin(t * 0.7); to.yR = -0.22 + 0.12 * Math.sin(t * 0.8 + 1);
    if (st !== 'intro') gait.ground = null;
    if (st === 'intro') {
      const i = b.introT, p = WAY.at(b, i), run = span(i, T.go, T.go + .3) * (1 - span(i, -.3, -.02)); x = p.x; y = p.y; z = p.z;
      face = turned(i, wrap(p.yaw - b.yaw)); flying = (i > T.leap && i < T.post) || (i > T.kick && i < T.land); slope = i < T.edge ? clamp(p.pitch, -.55, .55) * .8 : 0; from = b; gait.ground = i < T.leap ? under : null;
      rate = i < 3.4 ? 24 : 15; to.look = -.32 * bump(i, .58, .9, 1.06, 1.2); to.snarl = 1; to.M = -.18; to.jM = .36; to.splay = .5; to.dy = -.07; to.pitch = -.02;
      if (i < T.leap) to.splay = -.85;   // gờ đá hẹp: chụm chân
      if (i < T.edge + .7) { to.M = -.2 * run; to.jM = .12 + .34 * run; to.ear = -.75 * run; to.tail = .2 + .25 * run; to.dy = -.22 * run; to.rage = .35 + .3 * run; to.spark = .3 + .5 * run; to.whip = run; }
      if (i < 3.7) {
        // Khựng ở mép, ngửa cổ há miệng nuốt trọn tia sét, ngậm lại, thu mình lấy đà
        const brake = bump(i, -.32, -.1, .02, .26), up = bump(i, .06, .24, T.gulp - .06, T.gulp + .12), full = span(i, T.bolt, T.bolt + .05) * (1 - span(i, 3.3, 4.2)), low = bump(i, .76, 1.02, 1.08, 1.19), go = bump(i, 1.1, 1.2, 1.34, 1.69);
        // Bay: duỗi hết thân, rồi chụm bốn chân lên đầu cột, đạp đi, chúi đầu bổ xuống, bẹp người lúc chạm đất
        const air = span(i, T.leap - .06, T.leap + .06), long = bump(i, 1.22, 1.48, 1.78, 2.1), perch = bump(i, 2.02, T.post, T.kick, T.kick + .12), fall = bump(i, T.kick + .05, 2.54, 2.74, T.land + .02), land = bump(i, T.land - .05, T.land + .07, 3.08, 3.6);
        to.dy += -.5 * brake - .38 * bump(i, -.04, .1, .8, 1.05) - .5 * low + .2 * go - .75 * perch - 1.25 * land; to.dz = .5 * brake - .1 * up + .5 * low - .15 * go; to.M += .35 * brake + 1.2 * up - .1 * low + .25 * long + .2 * fall - .5 * land; to.pitch += .1 * brake + .17 * up - .05 * low + .46 * go - .1 * span(i, 1.34, 2.02) * (1 - span(i, 2.12, 2.28)) - .1 * perch - .5 * fall - .08 * land;
        to.jM += .85 * bump(i, .1, .22, T.gulp - .02, T.gulp + .03) + .35 * long + .5 * fall - .2 * land; to.ear -= .5 * full; to.tail += .45 * long + .9 * fall - .2 * land; to.rage += 1.5 * bump(i, T.bolt, T.bolt + .04, T.gulp, 1.6) + .7 * full; to.spark = Math.max(to.spark, full);
        to.roll = .035 * Math.sin(i * 95) * bump(i, T.bolt, T.bolt + .03, .5, T.gulp) - .3 * bump(i, 1.48, 1.82, 1.98, T.post) + .22 * fall; to.splay += .5 * land; to.whip = Math.max(to.whip, air * (1 - span(i, T.land, T.land + .2)));
        to.fore = air * (1 - span(i, T.land - .12, T.land)); to.hind = span(i, T.leap, T.leap + .1) * (1 - span(i, T.land - .06, T.land + .05)); to.perch = perch;
        to.fy = mix(1.7, 2.35, long) - .75 * fall; to.fz = mix(-2.1, -3.45, long) - .4 * fall; to.hy = mix(1.1, 2.15, long) + .9 * fall; to.hz = mix(2.9, 4.15, long) + .7 * fall;
      }
      // Rũ mình như chó vừa lên bờ: đầu dẫn trước, sóng lắc chạy dần về đuôi, xích đứt văng ra
      wag = bump(i, T.shake, 3.74, 4.12, 4.4); to.dy -= .2 * bump(i, 3.5, 3.62, 4.15, 4.45); to.M -= .22 * wag; to.ear += .5 * wag; to.splay += .3 * wag; to.spark = Math.max(to.spark, wag); to.jM -= .2 * wag;
      to.M += .5 * bump(i, 4.3, 4.5, 4.62, 4.9); to.rage += .5 * bump(i, 4.3, 4.5, 4.7, 4.95) + .6 * bump(i, 5.95, 6.15, 6.6, 7.3);
      // "Ba cái đầu, đầu nào cũng đói!": hai đầu bóng xé chụp giáp vươn lên, cả bầy thay nhau đớp, rồi cùng vồ tới cắn xé
      if (b.boast !== undefined) {
        const s = b.boast, on = span(s, .03, .1) * (1 - span(s, .94, .99)), fan = bump(s, .33, .39, .42, .46), rear = bump(s, .65, .745, .76, .79), pin = bump(s, .765, .79, .91, .955), tear = bump(s, .8, .825, .9, .93), w = s * 108, stare = bump(s, .9, .935, .97, .995);
        /** Một cú đớp vào lúc `at`: rụt cổ lấy đà rồi phóng ra. */ const wind = (at: number) => bump(s, at - .07, at - .028, at - .024, at - .004), snap = (at: number) => bump(s, at - .022, at, at + .022, at + .075), chew = (at: number) => bump(s, at - .065, at - .03, at - .006, at + .006);
        /** Đầu bóng chui ra lúc `at`: cúi trong chụp giáp, giật ngược lên rồi về chỗ. */ const born = (at: number) => 1 - span(s, at - .02, at + .03), burst = (at: number) => bump(s, at, at + .035, at + .05, at + .1);
        gL = span(s, .135, .2) * (1 - span(s, .935, .97)); gR = span(s, .235, .3) * (1 - span(s, .935, .97)); face = -.5 * span(s, 0, .09) * (1 - span(s, .89, .985));   // quay chếch về phía máy cho thấy rõ cả ba đầu
        hatch = span(s, .1, .14) * (1 - span(s, .95, .98)); rate = 24;
        const L = .47, M = .53, R = .61, l = snap(L), m = snap(M), r = snap(R), br = Math.sin(t * 7.5);
        to.M = mix(to.M, -.1 - .3 * bump(s, .1, .14, .15, .2) + .5 * fan + .35 * wind(M) - .5 * m + .55 * rear - .62 * pin - .18 * stare, on); to.puM = .42 * m + .4 * pin - .12 * wind(M);
        to.L = .5 - 1.4 * born(.15) + .55 * burst(.16) + .35 * fan + .4 * wind(L) - .6 * l + .5 * rear - .62 * pin - .1 * stare; to.R = .5 - 1.4 * born(.25) + .55 * burst(.26) + .35 * fan + .4 * wind(R) - .6 * r + .5 * rear - .62 * pin - .1 * stare;
        to.puL = .28 + .4 * l + .3 * pin; to.puR = .28 + .4 * r + .3 * pin; to.wing = .3 + .1 * fan - .08 * pin;
        to.yL = .2 + .25 * burst(.16) + .14 * fan - .16 * l - .1 * rear - .2 * pin + .34 * tear * Math.sin(w + 1.3) - .12 * stare; to.yR = -.2 - .25 * burst(.26) - .14 * fan + .16 * r + .1 * rear + .2 * pin + .34 * tear * Math.sin(w + 2.9) + .12 * stare; to.yM = .12 * burst(.26) - .12 * burst(.16) + .3 * tear * Math.sin(w);
        to.jL = .2 + .07 * br + .62 * burst(.16) + .25 * fan + .75 * chew(L) - .12 * l + .6 * rear - .1 * pin - .1 * stare; to.jR = .2 + .07 * Math.sin(t * 6.7 + 2) + .62 * burst(.26) + .25 * fan + .75 * chew(R) - .12 * r + .6 * rear - .1 * pin - .1 * stare; to.jM = .3 + .3 * fan;
        // Hai chân trước giậm đúng nhịp từng đầu; lấy đà thì chồm hẳn hai chân lên rồi dập xuống, ghì con mồi
        const stamp = (at: number, k = 1) => k * bump(s, at - .065, at - .03, at - .018, at - .002), dip = (at: number) => bump(s, at - .004, at + .006, at + .014, at + .05); to.liL = stamp(.18) + stamp(L) + stamp(R, .9) + .95 * rear; to.liR = stamp(.28) + stamp(M) + .8 * rear;
        const d = dip(.18) + dip(.28) + dip(L) + dip(M) + dip(R);
        to.dy = on * (-.07 + .1 * fan - .2 * d + .06 * rear - .72 * pin + .1 * tear * Math.sin(w * 2) - .12 * stare); to.dz = on * (-.24 * (l + m + r) + .3 * rear - .42 * pin + .3 * tear * (.5 + .5 * Math.sin(w * .5)) + .12 * (wind(L) + wind(M) + wind(R))); to.pitch = on * (-.02 + .06 * fan + .4 * rear - .1 * pin - .03 * d);
        to.roll = on * (.07 * burst(.16) - .07 * burst(.26) + .05 * (r - l) + .07 * tear * Math.sin(w + .6)); to.yaw = on * (.12 * l - .12 * r + .1 * tear * Math.sin(w + .4)); to.splay = mix(.5, .75 + .35 * pin, on); to.ear = -.7 * on; to.tail = on * (.3 + .35 * rear); to.sweep = on * .5 * Math.sin(t * 5.2); to.rage = on * (.55 + .5 * fan + .6 * (rear + pin)); to.spark = on * (.5 + .5 * (fan + pin)); bite = tear;
      }
    } else if (beat.on || a) {
      const pre = h < 0, act = beat.on;
      if (a === 'A') {   // Táp sét: tai giật, nép xuống rồi lao, hàm giữa táp liên tiếp
        if (pre) { to.dy = -0.75 * ease(w * 1.4); to.dz = 0.4 * ease(w * 1.4); to.pitch = -0.05 * w; to.M = -0.25 * w; to.L = to.R = -0.3; to.jM = 0.15 + 0.35 * w; to.ear = Math.sin(t * 30) * 0.35 * bump(w, 0.02, 0.06, 0.3, 0.4) - 0.7 * span(w, 0.4, 0.6); to.tail = 0.4 * w; to.rage = to.spark = w; to.sweep = 0.3 * Math.sin(t * 9) * w; }
        else if (act) { rate = 14; to.M = -0.35; to.L = to.R = -0.4; to.jM = 0.5 + 0.5 * Math.sin(h * 17); to.jL = to.jR = 0.5; to.ear = -0.8; to.tail = 0.25; to.rage = to.spark = 1; to.look = 0; } else to.jM = 0.3;
      } else if (a === 'D') {   // Đuôi sấm: quay lưng, dựng đuôi, quất ngang qua vùng quạt
        to.turn = Math.PI * (pre ? span(w, 0.05, 0.5) : 1 - span(h, 0.65, 1.35)); to.tail = pre ? 1.25 * span(w, 0.3, 0.8) : -0.12 * (1 - span(h, 0.5, 0.9)); to.look = 0; to.yM = pre ? 0.9 * span(w, 0.4, 0.7) : 0.3; to.L = 0.1; to.jM = 0.35; to.ear = -0.5; to.rage = to.spark = pre ? w : 1 - span(h, 0.4, 0.8);
        if (pre) { to.sweep = 1.1 * span(w, 0.6, 0.95); to.yaw = 0.3 * span(w, 0.6, 0.95); to.dy = -0.3 * w; } else { const k = 1 - span(h, 0.45, 0.9); rate = 17; to.sweep = -1.25 * k; to.yaw = -0.4 * k; to.dy = -0.35 * k; }
      } else if (a === 'B') {   // Lôi võng: hai đầu bên vươn ra, phóng hai tia chéo nhau
        const k = pre ? ease(w * 1.3) : 1 - span(h, 0.5, 0.95); to.look *= 0.4; to.yL = pre ? 0.75 * k : -0.55 * k; to.yR = -to.yL; to.L = to.R = pre ? 0.55 * k : -0.1 * k; to.M = pre ? -0.35 * k : 0.25 * k; to.jL = to.jR = pre ? 0.2 + 0.3 * w : 0.9 * k; to.dy = -0.35 * k; to.rage = to.spark = k; rate = pre ? 6 : 20; if (!pre) to.pitch = -0.06 * k;
      } else if (a === 'E') {   // Nanh song cực: mỗi đầu bên khoá một vòng, nhịp sau nối hai vòng
        const k = pre ? ease(w * 1.4) : 1 - span(h, 0.4, 0.8), two = b.beat > 0; to.look *= 0.6; to.yL = 0.42; to.yR = -0.42; to.rage = to.spark = k; rate = pre ? 7 : 22;
        if (two) { to.L = to.R = pre ? 0.3 * w : -0.3 * k; to.yL = pre ? 0.42 : 0.05; to.yR = -to.yL; to.jL = to.jR = 0.7 * k; to.M = 0.35 * k; to.jM = 0.4 * k; } else { to.L = pre ? 0.6 * k : -0.75 * k; to.R = to.L; to.jL = to.jR = pre ? 0.75 * w : h < 0.14 ? 0.7 : 0.05; to.M = -0.3; to.dz = pre ? 0.3 * w : -0.35 * k; to.dy = -0.3 * k; to.pitch = pre ? 0.05 : -0.08 * k; }
      } else if (a === 'C') {   // Trăng điện: ba đầu lần lượt ngửa hú
        const n = ['M', 'L', 'R'] as const, me = n[b.beat % 3], k = pre ? span(w, 0.35, 0.8) : 1 - span(h, 1.6, 2.6); to.look *= 0.2; to.yL = 0.35; to.yR = -0.35; for (const e of n) to[e] = e === me ? 1.35 * k : -0.25; to[me === 'M' ? 'jM' : me === 'L' ? 'jL' : 'jR'] = 0.12 + (pre ? 0.25 * k : 0.75 * k); to.pitch = 0.14 * k; to.dy = -0.22 * k; to.ear = -0.4 * k; to.tail = 0.6 * k; to.rage = to.spark = k; rate = pre ? 5 : 12;
      } else if (a === 'F') {   // Tam môn: ba miệng chĩa ba cổng rồi cùng phóng
        const k = pre ? ease(w * 1.3) : 1 - span(h, 0.6, 1.1); to.look *= 0.5; to.yL = 0.5 * k; to.yR = -0.5 * k; to.M = pre ? 0.4 * k : -0.15 * k; to.L = to.R = pre ? 0.25 * k : -0.2 * k; to.jM = to.jL = to.jR = pre ? 0.15 + 0.35 * w : 0.95 * k; to.dz = pre ? 0.35 * w : -0.4 * k; to.dy = -0.4 * k; to.splay = 0.5 * k; to.rage = to.spark = k; rate = pre ? 6 : 20;
      } else if (a === 'X') { if (pre) { to.paw = w; to.dy = -0.1; to.pitch = 0.1 * w; to.jM = 0.4 * w; } else { const k = 1 - span(h, 0.2, 0.6); rate = 24; to.paw = -k; to.pitch = -0.1 * k; to.M = -0.4 * k; to.jM = 0.6 * k; } }
      else if (a === 'Y') { to.turn = 0; if (pre) { to.tail = 1.5 * w; to.dy = -0.35 * w; to.M = 0.1; } else { const k = 1 - span(h, 0.25, 0.7); rate = 20; to.tail = 2.3 * k; to.pitch = -0.16 * k; to.dy = -0.3 * k; to.M = -0.25 * k; to.jM = 0.5 * k; } to.spark = 0.6 * w; }
    } else if (st === 'solve') {   // Chạm đất: điện giật rần rần, chân dang, đầu lắc
      const s = Math.sin(t * 6.1), v = Math.sin(t * 23) * 0.035; to.dy = -0.55 + 0.08 * Math.abs(s); to.roll = v; to.pitch = 0.04 * s; to.M = -0.35 + 0.3 * s; to.L = 0.1 - 0.3 * s; to.R = 0.1 + 0.3 * Math.sin(t * 5.3); to.yM = 0.35 * Math.sin(t * 3.3); to.jM = to.jL = to.jR = 0.45 + 0.2 * s; to.ear = -0.7; to.splay = 1; to.spark = 1; to.rage = 0.8; to.tail = -0.3; rate = 10;
    } else if (st === 'exposed') {
      const jerk = 1 - span(el, 0, 0.35), s = Math.sin(t * 3.1); to.open = 1; to.look *= 0.25; rate = 9; to.ear = -0.7; to.tail = -0.35; to.spark = 0.5; to.splay = 0.7;
      if (b.phase === 0) { to.dy = -0.85 + 0.03 * s; to.dz = 0.2; to.pitch = -0.2 + 0.3 * jerk; to.M = -0.42 + 0.04 * s + 0.8 * jerk; to.jM = 1.05; }
      else if (b.phase === 1) { to.dy = -0.85 + 0.03 * s; to.dz = 0.3; to.pitch = -0.34 + 0.3 * jerk; to.M = -0.74 + 0.04 * s; to.L = to.R = -0.62 - 0.05 * s; to.yL = 0.75; to.yR = -0.75; to.jM = 0.3; to.jL = to.jR = 0.35 + 0.06 * s; }
      else { to.dy = -0.55 + 0.03 * s; to.pitch = 0.14 + 0.15 * jerk; to.M = 1.0 + 0.05 * s; to.jM = 0.6; to.L = to.R = 0.15 - 0.05 * s; to.yL = 1.0; to.yR = -1.0; to.jL = to.jR = 0.5; to.splay = 1.1; }
    } else if (st === 'shift') { const k = bump(el, 0.1, 0.5, 1.4, 1.9), s = Math.sin(el * 36) * 0.035 * k; to.roll = s; to.dy = -0.55 * bump(el, 0, 0.25, 0.55, 0.8) + 0.1 * k; to.pitch = 0.16 * k; to.M = 0.9 * k; to.L = to.R = 0.7 * bump(el, 0.7, 1.1, 1.5, 1.9); to.yL = 0.6; to.yR = -0.6; to.jM = to.jL = to.jR = 0.1 + 0.75 * k; to.rage = to.spark = k; to.splay = 0.6 * k; to.ear = -0.6 * k; }
    else if (dead) {   // Ba đầu gục lần lượt, gông gãy, thân sụp nằm
      const d = (k: number) => span(el, k, k + 0.55), up = bump(el, 0, 0.3, 0.55, 0.9), fall = span(el, 1.0, 2.0); rate = 10; to.look = 0; to.L = 0.8 * up - 1.55 * d(0.7); to.R = 0.8 * up - 1.55 * d(1.35); to.M = 1.1 * up + 0.5 * bump(el, 0.8, 1.2, 1.8, 2.3) - 1.45 * d(2.0); to.yL = 0.75; to.yR = -0.75; to.yM = 0.35 * d(2.0); to.jM = 0.7 * (1 - d(2.6)) + 0.12; to.jL = 0.6 - 0.35 * d(1.2); to.jR = 0.6 - 0.35 * d(1.9); to.dy = -1.36 * fall ** 1.5; to.roll = 0.09 * fall + 0.02 * Math.sin(t * 21) * up; to.lie = fall; to.tail = -0.95 * fall; to.sweep = 0.45 * fall; to.ear = -0.8; to.spark = 1 - span(el, 0.2, 1.9); to.rage = up;
    } else { const c = (t * 0.17) % 1; to.jM += 0.3 * bump(c, 0.3, 0.33, 0.36, 0.42); to.ear = 0.4 * bump(c, 0.55, 0.57, 0.59, 0.62) - 0.4 * bump(c, 0.62, 0.64, 0.65, 0.68); to.jL += 0.35 * bump(c, 0.7, 0.73, 0.78, 0.82); to.jR += 0.35 * bump(c, 0.82, 0.85, 0.9, 0.94); to.spark = 0.18; to.sweep = 0.25 * s1; }
    if (st === 'ready' || st === 'track' || st === 'select') {
      to.jM += 0.322 + 0.048 * s2; to.M -= 0.18;
      to.snarl = 1; to.dy = -0.071; to.pitch = -0.023;
      // Hai đầu bên ngửa hú ở pha 2, hạ thấp và banh chân ở pha 3.
      to.yL += 0.139 * p2; to.yR -= 0.139 * p2;
      to.jL += 0.348 * p2; to.jR += 0.378 * p2;
      to.L += 0.232 * (p2 - p3); to.R += 0.156 * (p2 - p3);
      to.M += 0.145 * p3; to.jM += 0.106 * p3; to.splay = 0.53 + 0.34 * p3;
    }
    if (weak) to.open = 1;
    chase(q, to, rate, dt); if (dead) dark = damp(dark, span(el, 1.4, 3.2), 6, dt); const live = 1 - dark;

    const yaw = b.yaw + q.turn + face; tilt = damp(tilt, slope, 12, dt); gait.o.dash = st === 'intro' ? 2.3 : 3.1; for (const i of [0, 1, 2, 3]) { const f = gait.feet[i], k = i % 2 ? 1 : -1; f.x = k * ((i < 2 ? 1.0 : 0.82) + 0.38 * q.splay + 0.3 * q.lie); f.z = i < 2 ? -1.12 - 0.35 * q.splay - 0.95 * q.lie : 1.52 + 0.1 * q.splay - 0.75 * q.lie; }
    if (flying) gait.reset(); gait.update(x, y, z, yaw, dt); const run = gait.run, move = gait.move, ph = gait.clock * TAU, br = Math.sin(t * 2.1);
    rig.root.position.set(x, y, z); rig.root.rotation.y = yaw;
    const bob = move * (0.05 * Math.sin(ph * 2) * (1 - run) + 0.2 * run * Math.sin(ph + 2.2)), nod = run * Math.sin(ph + 0.9);
    /** Sóng rũ mình, chậm dần từ đầu về đuôi. */ const wave = (late: number) => wag * Math.sin(b.introT * 35 - late);
    rig.set('body', q.pitch + tilt + 0.13 * nod, q.yaw * 0.6, q.roll + 0.13 * wave(1.9) - gait.spin * 0.05 + 0.035 * move * (1 - run) * Math.sin(ph), 0, q.dy + bob + 0.025 * br, q.dz);
    rig.set('chest', 0.16 * run * Math.sin(ph + 2.7), q.yaw * 0.4 + 0.04 * move * Math.sin(ph) + q.look * 0.12, 0.16 * wave(1)); B.chest.scale.setScalar(1 + 0.012 * br);
    for (const j of ['jM', 'jL', 'jR'] as const) if (j === 'jM' || b.boast === undefined) q[j] = singing(b.kind, q[j], voice);   // ba đầu cùng sủa; lúc khoe đầu thì hai đầu bóng tự há
    for (const n of N3) {
      const side = n === 'M' ? 0 : n === 'L' ? -1 : 1, v = q[n] - (n === 'M' ? 0.06 : 0.04) * nod + 0.015 * br, yw = (n === 'M' ? q.yM : n === 'L' ? q.yL : q.yR) + q.look * (n === 'M' ? 0.9 : 0.6), J = n === 'M' ? q.jM : n === 'L' ? q.jL : q.jR, up = Math.max(0, v), dn = Math.min(0, v);
      const pu = n === 'M' ? q.puM : n === 'L' ? q.puL : q.puR, ro = side ? q.roll * -0.5 : -0.4 * q.roll;
      rig.set('neck' + n, 0.32 * up + 0.52 * dn, yw * 0.3, side * (-0.06 * up - q.wing) + 0.16 * wave(0.4), 0, 0, -0.3 * pu); rig.set('neck' + n + '1', 0.28 * up + 0.42 * dn, yw * 0.3, 0.12 * wave(0.2), 0, 0, -0.36 * pu); rig.set('head' + n, 0.4 * up - 0.62 * dn - (side ? 0.224 : 0.31) * q.snarl - (q.pitch + tilt) * 0.5 - (side < 0 ? 0.5 * gL : side ? 0.5 * gR : 0) + (n === 'M' ? 0.74 * q.open * (1 - p2) : 0), yw * 0.4, side * (0.05 + 0.5 * q.wing) + ro + 0.3 * wave(0) + 0.3 * bite * Math.sin((b.boast ?? 0) * 108 + side * 1.7 + 0.5) + 0.05 * Math.sin(t * 0.8 + side), 0, 0, -0.34 * pu); rig.set('jaw' + n, -J);
      for (let k = 0; k < 2; k++) B['ear' + n + k].rotation.set(-q.ear * 0.9 + 0.39 * q.snarl + 0.08 * Math.sin(t * 2.7 + side + k * 2), 0, (k ? -1 : 1) * (0.22 * q.ear + 0.26 * q.snarl) - 0.5 * wave(1.2));
      if (side) B['neck' + n].scale.setScalar(Math.max(0.001, ease(p2 * 1.5 - 0.25), side < 0 ? gL : gR));
    }
    for (let i = 0; i < 5; i++) rig.set('tail' + i, 0.34 * q.tail * (i < 3 ? 1 : 0.7) + 0.06 * Math.sin(t * 1.9 - i * 0.7) - 0.05 * run, 0.26 * q.sweep + 0.07 * Math.sin(t * 1.5 - i * 0.6) + 0.08 * move * Math.sin(ph - i * 0.5) + 0.2 * wave(2.6 + i * 0.5), 0);
    for (const k of [0, 1]) rig.set('hang' + k, 0.1 * Math.sin(t * 2.2 + k) + 0.3 * run * Math.sin(ph + k) - q.pitch - 0.85 * q.whip, 0, 0.06 * Math.sin(t * 1.7 + k * 2) - q.roll + (k ? 0.35 : -0.35) * q.whip + 0.7 * wave(1.5));
    // Chụp giáp nứt văng khi hai đầu bên thoát ra; yếm nhường chỗ cho tụ điện
    for (const [n, k] of [['L', -1], ['R', 1]] as const) for (const [d, e] of [['dome', 0], ['dom2', 1]] as const) { const o = B[d + n], r = o.userData.rest as THREE.Vector3, f = clamp(p2 * 1.6 - 0.08 * e), sh = p2 > 0 ? Math.sin(t * 60 + e) * 0.02 : 0; o.position.set(r.x + k * f * (2.6 + 1.4 * e) + sh, r.y + f * ((e ? 1.4 : 3) - 5.4 * f), r.z + f * (e ? -2 : 0.9)); o.rotation.set(f * 4, f * 2 * k, -k * f * 3.5); o.scale.setScalar(Math.max(0.001, 1 - ease((f - 0.7) / 0.3)));
      // Đầu bóng thoát ra thì chụp giáp hé như vỏ trai, xong khép lại
      if (hatch > 0) { const g = hatch * ease((k < 0 ? gL : gR) * 2), jit = hatch * (1 - g) * 0.03 * Math.sin(t * 70 + e + k); o.position.x += k * (e ? 0.2 : 0.02) * g + jit; o.position.y += (e ? -0.26 : 0.1) * g; o.position.z += (e ? 0.05 : 0.34) * g; o.rotation.z -= k * (e ? 0.5 : -0.12) * g; o.rotation.x -= (e ? 0 : 0.5) * g; } }
    const grow = (n: string, k: number) => B[n].scale.setScalar(Math.max(0.001, k)), cg = ease(p2 * 1.4 - 0.4), yg = ease(p3 * 1.3 - 0.2), wk = q.open * (b.phase === 1 ? 1 : 0), ck = q.open * (b.phase === 2 ? 1 : 0);
    const silver = cg * (1 - yg), gold = yg * (1 - q.lie);
    grow('shoulders', silver * (1 - q.open));
    grow('giapBac', silver); grow('tranBac', silver);
    grow('muVang', yg);
    for (const [n, side] of [['L', -1], ['R', 1]] as const) {
      grow('ta' + n, gold);
      rig.set('ta' + n, 0.038 * Math.sin(t * 3 + side), 0, side * (0.054 * Math.sin(t * 2.5 + side) + run * 0.097));
      grow('giapChan' + n, silver);
      grow('ung' + n, yg);
    }
    grow('coil', cg); rig.set('coil', -0.1 * wk, 0, 0, 0, 0.22 * wk, -0.1 * wk); for (const [n, k] of [['petL', -1], ['petR', 1]] as const) { grow(n, cg); rig.set(n, 0, k * -1.35 * wk, 0, k * 0.42 * wk, 0.22 * wk, 0.15 * wk); }
    grow('bib', 1 - cg); rig.set('bib', 0.8 * p3, 0, 0, 0, -1.2 * p3, -0.3 * p3); grow('cell', yg * (1 + 0.1 * ck)); rig.set('cell', 0.12 * ck, 0, 0, 0, -0.12 * ck, -0.18 * ck); for (const [n, k] of [['capL', -1], ['capR', 1]] as const) { grow(n, yg); rig.set(n, 0, k * 0.7 * ck, 0, k * 0.68 * ck, -0.12 * ck, -0.12 * ck); }
    for (let i = 0; i < 3; i++) { const k = [-1, 0, 1][i], o = B['yoke' + i], r = o.userData.rest as THREE.Vector3, f = dead ? clamp((el - 1.1 - i * 0.18) / 0.7) : 0; o.position.set(r.x + k * f * 1.1 + (f > 0 && f < 1 ? 0.03 * Math.sin(t * 50) : 0), r.y - f * f * (i === 1 ? 1.0 : 1.35) * 0.8, r.z - (i === 1 ? 1.5 : 0.9) * f); o.rotation.set(i === 1 ? -0.9 * f : 0, 0, -k * 1.1 * f); o.scale.setScalar(Math.max(0.001, yg)); }
    grow('gem', b.phase === 0 ? 0.35 + 0.65 * q.open : 0.001);
    if (b.phase === 0) rig.set('gem', 0, 0, 0, 0, -0.162 * q.open, -0.039 * q.open);
    rig.solve();

    for (let i = 0; i < 4; i++) {
      const l = legs[i], f = gait.feet[i], k = i % 2 ? 1 : -1, fr = i < 2, foot = l.foot; _g.set(f.out.x, f.out.y + PAW, f.out.z); let toe = -0.95 * clamp(f.lift / 0.7) - 0.25 * clamp(f.lift * 3); const free = clamp(fr ? q.fore : q.hind), li = fr ? (i ? q.liR : q.liL) : 0; if (tilt && !gait.ground) _g.y -= Math.tan(tilt) * _g.z;
      const soften = st === 'intro' ? bump(b.introT, -.2, -.1, .3, .5) : 0; if (soften > 0 && soft[i].x === soft[i].x) _g.copy(soft[i].lerp(_g, mix(1, 1 - Math.exp(-20 * dt), soften))); else soft[i].copy(_g);   // lúc phanh, bàn chân không nhảy chỗ
      if (li > 0.005) { _g.y += 1.15 * li; _g.z -= 0.42 * li; toe -= 0.7 * li; }
      if (free > 0) { _w.set(k * (fr ? 0.95 : 0.8), fr ? q.fy : q.hy, fr ? q.fz : q.hz); rig.carry(fr ? 'chest' : 'body', _w, _w); _g.lerp(_w, free); toe = mix(toe, fr ? -0.35 : -1.1, free); if (q.perch > 0) { _g.lerp(_w.set(k * 0.42, PAW, fr ? -0.42 : 0.4), q.perch); toe *= 1 - q.perch; } }
      if (i === 1 && Math.abs(q.paw) > 0.01) { const u = Math.max(0, q.paw), d = Math.max(0, -q.paw); _g.y += 1.5 * u + 0.35 * bump(d, 0, 0.2, 0.6, 1); _g.z -= 0.9 * u + 1.15 * d; _g.x += 0.35 * u - 0.75 * d; toe += 0.75 * u; }
      l.reach(_g, clamp(f.lift) * 0.5); foot.quaternion.setFromEuler(_e.set(toe, k * (-0.1 - 0.25 * q.splay), 0)); if (free > 0) { rig.quat(fr ? 'chest' : 'body', _q).multiply(_r.setFromEuler(_e)); foot.quaternion.slerp(_q, free); }
    }

    // Tia sét
    step = Math.floor(t * 16); used = 0; for (let i = 0; i < 6; i++) B['arc' + i].scale.setScalar(0.001); const sp = clamp(q.spark) * live, hitting = beat.on && h >= 0 && h < 0.55;
    if (sp > 0.02 || st === 'ready') {
      let lx = 0, lz = -9; if (b.look) { const dx = b.look.x - x, dz = b.look.z - z, c = Math.cos(yaw), s = Math.sin(yaw); lx = dx * c - dz * s; lz = dx * s + dz * c; } aimX = lx; aimZ = lz;
      if (a === 'D') { arc('tail0', 0, 3.1, 2.2, 'tail2', 0, 3.1, 3.5, sp); arc('tail2', 0, 3.1, 3.4, 'tail4', 0, 2.4, 4.7, sp); arc('tail4', 0, 2.5, 4.7, '', (rnd(step, 5) - 0.5) * 3, 0, 5.2 + rnd(step, 6), hitting ? 1 : 0.25 * sp, 1.1); arc('tail1', 0, 3.3, 2.7, 'tail4', 0, 2.7, 4.6, sp); }
      else if (hitting && a === 'B') { arc('headL', -1.55, 3.45, -3.7, '', lx + 5, 0.3, lz - 5, 0.95, 1.3); arc('headR', 1.55, 3.45, -3.7, '', lx - 5, 0.3, lz - 5, 0.95, 1.3); arc('headL', -1.55, 3.45, -3.7, '', lx, 0.4, lz, 0.8); arc('headR', 1.55, 3.45, -3.7, '', lx, 0.4, lz, 0.8); }
      else if (hitting && a === 'E') { if (b.beat > 0) { arc('', lx - 2.5, 0.3, lz, '', lx + 2.5, 0.3, lz, 1, 1.3); arc('', lx - 2.5, 0.6, lz, '', lx + 2.5, 0.2, lz, 0.8); } arc('headL', -1.55, 3.45, -3.7, '', lx - 2.5, 0.1, lz, 1); arc('headR', 1.55, 3.45, -3.7, '', lx + 2.5, 0.1, lz, 1); }
      else if (hitting && a === 'F') { arc('headL', -1.55, 3.45, -3.7, '', -6, 0.3, -10, 1, 1.2); arc('headM', 0, 3.7, -4.3, '', 0, 0.3, -11, 1, 1.2); arc('headR', 1.55, 3.45, -3.7, '', 6, 0.3, -10, 1, 1.2); }
      else if (a === 'C' && h >= 0 && h < 1.6) { const n = N3[b.beat % 3], k = n === 'M' ? 0 : n === 'L' ? -1.55 : 1.55; for (let i = 0; i < 3; i++) arc('head' + n, k, k ? 3.5 : 3.7, k ? -3.7 : -4.2, '', k * 1.5 + (rnd(step, i, 8) - 0.5) * 4, 9 + rnd(step, i, 9) * 2, -3 + (rnd(step, i, 7) - 0.5) * 3, 0.85); }
      if (st === 'solve') for (let i = 0; i < 4; i++) { const k = i % 2 ? 1 : -1; arc('chest', k * 0.9, 3.2 - rnd(step, i, 3), i < 2 ? -1 : 0.3, '', k * (1.5 + rnd(step, i, 4)), 0, i < 2 ? -1.6 : 1.2, 0.75); }
      if (p2 < 0.5) { arc('jawM', -0.34, 3.4, -3.4, 'jawM', 0.34, 3.4, -3.4, 0.2 + 0.7 * sp, 0.7); arc('headM', 0.25, 3.6, -4.2, '', 0.8 - rnd(step, 9) * 1.6, 0.05, -5.2, a === 'A' ? 0.7 * sp : 0, 0.8); arc('jawM', -0.3, 3.3, -3.9, 'headM', 0.2, 3.75, -4.1, 0.6 * sp, 0.6); }
      else { arc('coil', 0, 5.2, 0.1, 'headL', -1.5, 4.1, -2.3, 0.22 + 0.6 * sp, 0.8); arc('coil', 0, 5.2, 0.1, 'headR', 1.5, 4.1, -2.3, 0.22 + 0.6 * sp, 0.8); if (p3 > 0.5) { arc('headL', -1.4, 3.6, -3.2, 'headM', -0.3, 3.8, -3.6, 0.25 + 0.5 * sp, 0.8); arc('headM', 0.3, 3.8, -3.6, 'headR', 1.4, 3.6, -3.2, 0.25 + 0.5 * sp, 0.8); } }
    }
    spirit.show(b.phase === 0 && p2 <= 0 ? 1.5 * Math.max(gL, gR) : 0, t); fx.update(t, p2, p3, live, q.open, q.rage, st === 'intro' ? b.introT - T.land : -1, dead ? el : -1, gL, gR);
    // Ảnh điện ở pha hai kết thành hai đầu lông than khi gông khóa lại.
    m.spirits.visible = p2 > 0.14;
    mats.ghost.emissiveIntensity = (1 - p3) * live * (0.8 + 0.164 * Math.sin(t * 6));
    m.arc.visible = live > 0.05; m.dome.visible = p2 < 1; m.late.visible = p2 > 0.01;
    pulse(mats.weak, weak ? clamp(q.open * 1.2) : 0, t, 0.3 * live + 0.2 * q.rage * live); mats.vein.color.setHex(0x3265ff).multiplyScalar((0.5 + 0.35 * p2 + 0.4 * p3 + 0.9 * q.rage + 0.12 * br) * mix(1, 0.04, dark)); setGlow(mats.eyes, (1.7 + 0.8 * q.rage) * mix(1, 0.05, dark));
  }
  reset();
  return { root: rig.root, update, reset, mouth: (o) => rig.root.localToWorld(rig.carry('headM', _w.set(0, 3.7, -4.3), o)) };
};
