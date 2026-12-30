import * as THREE from 'three';
import { singing, type Voice } from '../mouth';
import { setGlow } from '../sculpt';
import type { BossPose, BossView } from '../zodiac';
import { Beat, bump, chase, clamp, damp, ease, Gait, gaze, mix, Morph, pulse, rnd, span, TAU } from './ngo_khung';
import { TuatFx } from './tuat_fx';
import { PAW, tuatModel } from './tuat_hinh';

/** Dáng: thân; `M`, `L`, `R`: ba cổ ngẩng (+) / gục (−), `yM`…: quay ngang, `jM`…: há hàm; `fore`, `hind`: chân rời đất theo thân; `sweep`: đuôi quất ngang; `turn`: xoay cả thân để quật đuôi về phía người bị nhắm. */
const REST = { dy: 0, dz: 0, pitch: 0, roll: 0, yaw: 0, turn: 0, look: 0, M: 0, L: 0, R: 0, yM: 0, yL: 0, yR: 0, jM: 0.06, jL: 0.08, jR: 0.08, ear: 0, tail: 0, sweep: 0, fore: 0, hind: 0, paw: 0, open: 0, rage: 0, snarl: 0, splay: 0, lie: 0, spark: 0 };
const N3 = ['M', 'L', 'R'] as const, Z = new THREE.Vector3(0, 0, 1);
const _g = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** Tuất · Tam Thủ Lôi Khuyển. Pha 1 một đầu, hai đầu bên khoá dưới chụp giáp; pha 2 đủ ba đầu và cuộn dây sét trên lưng; pha 3 gông đồng chung, tụ điện dưới cổ. */
export const view = (): BossView => {
  const { rig, legs, mats, m } = tuatModel(), B = rig.b, q = { ...REST }, to = { ...REST }, beat = new Beat(), morph = new Morph();
  const fx = new TuatFx(rig);
  const gait = new Gait([{ x: -1.0, z: -1.12, walk: 0.25, run: 0.5 }, { x: 1.0, z: -1.12, walk: 0.75, run: 0.6 }, { x: -0.82, z: 1.52, walk: 0, run: 0 }, { x: 0.82, z: 1.52, walk: 0.5, run: 0.1 }], { walk: 1.5, dash: 3.1, lift: 0.36, leap: 0.7, duty: 0.62, fly: 0.3, v0: 4, v1: 9, arm: 1.5 });
  let dark = 0, step = 0, used = 0, aimX = 0, aimZ = 0;
  const reset = () => { Object.assign(q, REST); gait.reset(); morph.reset(); dark = 0; };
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
    const st = b.state, a = beat.act, w = beat.wind, h = beat.hit, el = beat.el, p2 = morph.k[1], p3 = morph.k[2], dead = st === 'dead', weak = b.weak !== null && !dead; let x = b.x, y = b.y, z = b.z, rate = 7, hop = 0;
    const g = gaze(b, x, z, b.yaw, 0.8); to.look = g; const s1 = Math.sin(t * 0.9), s2 = Math.sin(t * 1.13 + 2);
    // Đầu bên tự đảo mắt, không nhìn cùng một chỗ
    to.M = 0.05 * s1; to.L = -0.05 + 0.1 * s2; to.R = -0.05 + 0.1 * Math.sin(t * 1.02 + 4); to.yL = 0.22 + 0.12 * Math.sin(t * 0.7); to.yR = -0.22 + 0.12 * Math.sin(t * 0.8 + 1);
    if (st === 'intro') {
      // Mở mắt trong bóng cổng, lấy đà rồi phóng tới vị trí vào trận.
      const i = b.introT, air = clamp((i - 1.27) / 0.88), far = 3.1 * (1 - air);
      x += Math.sin(b.yaw) * far; z += Math.cos(b.yaw) * far;
      hop = 2.46 * 4 * air * (1 - air); rate = 15;
      const low = 1 - span(i, 1.08, 1.45), land = bump(i, 2.02, 2.19, 2.32, 2.91);
      const howl = bump(i, 4.64, 5.13, 5.89, 6.54), look = bump(i, 2.81, 3.61, 3.74, 4.44);
      const fly = bump(i, 1.19, 1.49, 1.87, 2.14), bow = bump(i, 3.96, 4.44, 4.58, 4.99);
      to.dy = -0.41 * low - 0.736 * land - 0.23 * bow;
      to.snarl = 0.73 * low + 0.521 * look + span(i, 6.07, 6.64);
      to.splay = 0.53 * span(i, 1.97, 2.35);
      to.M = -0.181 * span(i, 6.01, 6.67) - 0.31 * low - 0.275 * land + 0.867 * howl - 0.352 * bow - 0.176 * fly;
      to.pitch = 0.297 * fly * (1 - 2 * air) - 0.114 * land + 0.122 * howl;
      to.fore = to.hind = fly; to.paw = 0.186 * fly - 0.52 * land;
      to.jM = 0.268 + 0.589 * howl + 0.188 * fly + 0.125 * look - 0.165 * bow;
      to.look = 0.54 * look; to.ear = -0.48 * (howl + land) + 0.36 * look;
      to.tail = 0.5 * howl; to.rage = howl + land; to.spark = howl + land + 0.35 * low;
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

    const yaw = b.yaw + q.turn; for (const i of [0, 1, 2, 3]) { const f = gait.feet[i], k = i % 2 ? 1 : -1; f.x = k * ((i < 2 ? 1.0 : 0.82) + 0.38 * q.splay + 0.3 * q.lie); f.z = i < 2 ? -1.12 - 0.35 * q.splay - 0.95 * q.lie : 1.52 + 0.1 * q.splay - 0.75 * q.lie; }
    if (hop > 0.02) gait.reset(); y += hop; gait.update(x, y, z, yaw, dt); const run = gait.run, move = gait.move, ph = gait.clock * TAU, br = Math.sin(t * 2.1);
    rig.root.position.set(x, y, z); rig.root.rotation.y = yaw;
    const bob = move * (0.05 * Math.sin(ph * 2) * (1 - run) + 0.2 * run * Math.sin(ph + 2.2)), nod = run * Math.sin(ph + 0.9);
    rig.set('body', q.pitch + 0.13 * nod, q.yaw * 0.6, q.roll - gait.spin * 0.05 + 0.035 * move * (1 - run) * Math.sin(ph), 0, q.dy + bob + 0.025 * br, q.dz);
    rig.set('chest', 0.16 * run * Math.sin(ph + 2.7), q.yaw * 0.4 + 0.04 * move * Math.sin(ph) + q.look * 0.12, 0); B.chest.scale.setScalar(1 + 0.012 * br);
    for (const j of ['jM', 'jL', 'jR'] as const) q[j] = singing(b.kind, q[j], voice);   // ba đầu cùng sủa
    for (const n of N3) {
      const side = n === 'M' ? 0 : n === 'L' ? -1 : 1, v = q[n] - (n === 'M' ? 0.06 : 0.04) * nod + 0.015 * br, yw = (n === 'M' ? q.yM : n === 'L' ? q.yL : q.yR) + q.look * (n === 'M' ? 0.9 : 0.6), J = n === 'M' ? q.jM : n === 'L' ? q.jL : q.jR, up = Math.max(0, v), dn = Math.min(0, v);
      rig.set('neck' + n, 0.32 * up + 0.52 * dn, yw * 0.3, side * -0.06 * up); rig.set('neck' + n + '1', 0.28 * up + 0.42 * dn, yw * 0.3, 0); rig.set('head' + n, 0.4 * up - 0.62 * dn - (side ? 0.224 : 0.31) * q.snarl - q.pitch * 0.5 + (n === 'M' ? 0.74 * q.open * (1 - p2) : 0), yw * 0.4, side * 0.05 + 0.05 * Math.sin(t * 0.8 + side)); rig.set('jaw' + n, -J);
      for (let k = 0; k < 2; k++) B['ear' + n + k].rotation.set(-q.ear * 0.9 + 0.39 * q.snarl + 0.08 * Math.sin(t * 2.7 + side + k * 2), 0, (k ? -1 : 1) * (0.22 * q.ear + 0.26 * q.snarl));
      if (side) B['neck' + n].scale.setScalar(Math.max(0.001, ease(p2 * 1.5 - 0.25)));
    }
    for (let i = 0; i < 5; i++) rig.set('tail' + i, 0.34 * q.tail * (i < 3 ? 1 : 0.7) + 0.06 * Math.sin(t * 1.9 - i * 0.7) - 0.05 * run, 0.26 * q.sweep + 0.07 * Math.sin(t * 1.5 - i * 0.6) + 0.08 * move * Math.sin(ph - i * 0.5), 0);
    for (const k of [0, 1]) rig.set('hang' + k, 0.1 * Math.sin(t * 2.2 + k) + 0.3 * run * Math.sin(ph + k) - q.pitch, 0, 0.06 * Math.sin(t * 1.7 + k * 2) - q.roll);
    // Chụp giáp nứt văng khi hai đầu bên thoát ra; yếm nhường chỗ cho tụ điện
    for (const [n, k] of [['L', -1], ['R', 1]] as const) for (const [d, e] of [['dome', 0], ['dom2', 1]] as const) { const o = B[d + n], r = o.userData.rest as THREE.Vector3, f = clamp(p2 * 1.6 - 0.08 * e), sh = p2 > 0 ? Math.sin(t * 60 + e) * 0.02 : 0; o.position.set(r.x + k * f * (2.6 + 1.4 * e) + sh, r.y + f * ((e ? 1.4 : 3) - 5.4 * f), r.z + f * (e ? -2 : 0.9)); o.rotation.set(f * 4, f * 2 * k, -k * f * 3.5); o.scale.setScalar(Math.max(0.001, 1 - ease((f - 0.7) / 0.3))); }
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
      const l = legs[i], f = gait.feet[i], k = i % 2 ? 1 : -1, fr = i < 2, foot = l.foot; _g.set(f.out.x, f.out.y + PAW, f.out.z); let toe = -0.95 * clamp(f.lift / 0.7) - 0.25 * clamp(f.lift * 3); const free = clamp(fr ? q.fore : q.hind);
      if (free > 0) { _w.set(k * (fr ? 0.95 : 0.8), fr ? 1.25 : 1.0, fr ? -2.4 : 2.7); rig.carry(fr ? 'chest' : 'body', _w, _w); _g.lerp(_w, free); toe = mix(toe, fr ? -0.35 : -1.1, free); }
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
    fx.update(t, p2, p3, live, q.open, q.rage, st === 'intro' ? b.introT : -1, dead ? el : -1);
    // Ảnh điện ở pha hai kết thành hai đầu lông than khi gông khóa lại.
    m.spirits.visible = p2 > 0.14;
    mats.ghost.emissiveIntensity = (1 - p3) * live * (0.8 + 0.164 * Math.sin(t * 6));
    m.arc.visible = live > 0.05; m.dome.visible = p2 < 1; m.late.visible = p2 > 0.01;
    pulse(mats.weak, weak ? clamp(q.open * 1.2) : 0, t, 0.3 * live + 0.2 * q.rage * live); mats.vein.color.setHex(0x3265ff).multiplyScalar((0.5 + 0.35 * p2 + 0.4 * p3 + 0.9 * q.rage + 0.12 * br) * mix(1, 0.04, dark)); setGlow(mats.eyes, (1.7 + 0.8 * q.rage) * mix(1, 0.05, dark));
  }
  reset();
  return { root: rig.root, update, reset, mouth: (o) => rig.root.localToWorld(rig.carry('headM', _w.set(0, 3.7, -4.3), o)) };
};
