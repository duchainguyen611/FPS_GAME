import * as THREE from 'three';
import { setGlow } from '../sculpt';
import type { BossPose, BossView } from '../zodiac';
import { Beat, bump, chase, clamp, damp, ease, Gait, gaze, mix, Morph, pulse, span, TAU } from './ngo_khung';
import { NgoFx } from './ngo_fx';
import { singing, type Voice } from '../mouth';
import { HOOF, ngoModel } from './ngo_hinh';
import { now, perform } from './ngo_phim';

/** Dáng thân: hạ, dời, ngửa, lệch, cong lưng, cổ, đầu, hàm; `turn`: xoay cả thân (đá hậu quay lưng về người bị nhắm); `up`: đứng hai chân sau; `fore`, `hind`: chân trước / sau rời đất theo thân; `reach`: vươn chân trước. */
const REST = { dy: 0, dz: 0, pitch: 0, roll: 0, yaw: 0, turn: 0, bend: 0, neck: 0, head: 0, side: 0, look: 0, jaw: 0.05, up: 0, fore: 0, hind: 0, reach: 0, kick: 0, paw: 0, ear: 0, tail: 0, open: 0, heat: 0, rage: 0, spin: 1, kneel: 0, splay: 0 };
const _g = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** Ngọ · Thiên Mã Phần Thiên. Pha 1 ngựa chiến bờm than, pha 2 bờm lửa và đôi bánh xe, pha 3 dựng đứng, tim lửa sau tấm ức. */
export const view = (): BossView => {
  const { rig, legs, clock, mats, m } = ngoModel(), B = rig.b, at = rig.at, q = { ...REST }, to = { ...REST }, beat = new Beat(), morph = new Morph();
  const fx = new NgoFx(rig);
  const gait = new Gait([{ x: -0.78, z: -1.2, walk: 0.25, run: 0.5 }, { x: 0.78, z: -1.2, walk: 0.75, run: 0.62 }, { x: -0.82, z: 1.62, walk: 0, run: 0 }, { x: 0.82, z: 1.62, walk: 0.5, run: 0.13 }], { walk: 1.5, dash: 2.8, lift: 0.36, leap: 0.8, duty: 0.62, fly: 0.3, v0: 4, v1: 9, arm: 1.6 });
  let introRun=false, roll = 0, blaze = 0.3, dark = 0; const wheelAt = [new THREE.Vector3(), new THREE.Vector3()];
  const reset = () => { Object.assign(q, REST); gait.reset(); fx.reset(); introRun=false; morph.reset(); roll = dark = 0; blaze = 0.3; };
  function update(b: BossPose, t: number, dt: number, _floorAt?: unknown, voice?: Voice | null) {
    clock.value = t; morph.read(b.phase, dt); beat.read(b, t); Object.assign(to, REST);
    const st = b.state, a = beat.act, w = beat.wind, h = beat.hit, el = beat.el, p2 = morph.k[1], p3 = morph.k[2], dead = st === 'dead', weak = b.weak !== null && !dead; let x = b.x, z = b.z, rate = 7, out = 0, cross = 0;
    to.up = p3; to.spin = .65 + .64 * p2; to.look = gaze(b, x, z, b.yaw, 0.95);
    if (st === 'intro') {
      // Phim ra mắt và bài diễn lúc nói: đường phi, dấu móng, dáng thân đều tính theo giờ ở ngo_phim.ts
      to.look = 0; perform(to, b.introT, b.boast);
    } else if (beat.on || a) {
      const pre = h < 0, act = beat.on;
      if (a === 'A') {   // Phi tuyến: cào đất, ghì vai rồi phi; pha 3 hạ xuống bốn chân
        to.up = 0; to.rage = act ? 1 : 0.3; to.neck = act ? -0.34 - (pre ? 0.2 * w : 0) : 0; to.head = act ? 0.26 : 0; to.ear = act ? -0.6 : 0; to.look *= pre ? 1 : 0.2;
        if (pre) { to.dy = -0.34 * ease(w * 1.5); to.dz = 0.22 * ease(w * 1.5); to.pitch = -0.07 * w; to.paw = Math.max(0, Math.sin(Math.min(1, w * 1.15) * TAU * 1.5)); to.jaw = 0.16; } else if (act) { to.jaw = 0.34; rate = 12; to.spin = 7; }
      } else if (a === 'D' || a === 'C') {   // Dựng hai vó trước rồi nện
        const big = a === 'C' ? 1.1 : 0.88; rate = pre ? 7 : 22; to.up = 0; to.look *= 0.4;
        if (pre) { const k = span(w, 0.12, 0.62); to.pitch = big * k; to.dz = -0.35 * k; to.dy = -0.12 * bump(w, 0, 0.12, 0.2, 0.4) + 0.1 * k; to.fore = k; to.reach = 0.35 + 0.65 * span(w, 0.55, 0.92); to.neck = -0.12 * k; to.head = 0.1 - 0.2 * k; to.jaw = 0.12 + 0.42 * bump(w, 0.2, 0.4, 0.75, 0.95); to.rage = k; }
        else { const hold = 1 - span(h, 0.22, 0.7); to.pitch = -0.13 * hold; to.dy = -0.42 * hold; to.dz = -0.25 * hold; to.neck = -0.45 * hold; to.head = -0.12 * hold; to.jaw = 0.4 * hold; to.up = p3 * span(h, 0.35, 0.8); to.rage = hold; }
      } else if (a === 'B') {   // Đá hậu: chống hai chân trước, hất hông rồi đá ngược
        to.up = 0; to.turn = Math.PI * (pre ? span(w, 0.02, 0.42) : 1 - span(h, 0.7, 1.4)); if (pre) { const k = span(w, 0.42, 0.85); to.pitch = -0.3 * k; to.dy = 0.34 * k - 0.25 * bump(w, 0.3, 0.42, 0.46, 0.6); to.dz = -0.12 * k; to.hind = k; to.neck = -0.2 * k; to.head = -0.05; to.look = 0.75 * k; to.ear = -0.6; to.rage = k; }
        else { const hold = 1 - span(h, 0.24, 0.62); rate = h < 0.24 ? 30 : 9; to.pitch = -0.52 * hold; to.dy = 0.42 * hold; to.dz = -0.3 * hold; to.hind = hold; to.kick = hold; to.neck = -0.3 * hold; to.head = 0.25 * hold; to.jaw = 0.4 * hold; to.rage = hold; }
      } else if (a === 'E' || a === 'F') {   // Thả bánh xe lửa
        const two = a === 'F'; to.up = two ? 1.12 * p3 : p3; to.yaw = two ? 0 : pre ? -0.34 * ease(w * 1.4) : 0.26 * (1 - span(h, 0.2, 0.8)); to.roll = two ? 0 : pre ? -0.1 * w : 0.1 * (1 - span(h, 0.2, 0.7)); to.dy = pre ? -0.16 * w : 0; to.spin = pre ? 3 + 17 * w : 9; to.rage = pre ? w : 0.6; to.jaw = pre ? 0.12 : 0.4 * (1 - span(h, 0.5, 1)); to.head = pre ? 0.1 * w : -0.15 * (1 - span(h, 0.3, 0.8)); to.reach = two ? 0.4 + 0.4 * Math.sin(t * 5) : 0; rate = pre ? 6 : 14; out = pre ? 0 : 1; cross = two ? 1 : 0;
      } else if (a === 'X') { if (pre) { to.neck = 0.25 * w; to.head = 0.3 * w; to.jaw = 0.5 * w; to.dz = 0.2 * w; } else { const k = 1 - span(h, 0.2, 0.6); rate = 24; to.neck = -0.6 * k; to.head = 0.15 * k; to.dz = -0.45 * k; to.jaw = h < 0.1 ? 0.5 : 0.05; } }
      else if (a === 'Y') { if (pre) { to.paw = ease(w * 1.5); to.dy = -0.15 * w; to.neck = -0.25 * w; } else { const k = 1 - span(h, 0.2, 0.6); rate = 22; to.fore = 0.7 * k; to.reach = k; to.pitch = 0.25 * k; } }
    } else if (st === 'solve') {   // Lún cát / choáng: ghì chân, lắc cổ giằng ra
      const s = Math.sin(t * 5.2), v = Math.sin(t * 2.6); to.up = 0.15 * p3; to.dy = -0.5 + 0.1 * Math.abs(s); to.pitch = 0.06 * s; to.roll = 0.05 * v; to.neck = -0.22 + 0.2 * s; to.head = 0.2 - 0.25 * s; to.look = 0.5 * v; to.jaw = 0.3 + 0.12 * s; to.splay = 1; to.ear = -0.4; rate = 9;
    } else if (st === 'exposed') {
      const jerk = 1 - span(el, 0, 0.4), s = Math.sin(t * 3.1); to.open = 1; to.look *= 0.35; rate = 9; to.ear = -0.4;
      if (b.phase === 0) { to.kneel = 1; to.dy = -1.02 + 0.03 * s; to.dz = 0.15; to.pitch = -0.02 + 0.35 * jerk; to.roll = -0.12; to.neck = -0.4 + 0.05 * s + 0.4 * jerk; to.head = 0.12; to.jaw = 0.25 + 0.08 * s; }
      else if (b.phase === 1) { to.up = 0; to.dy = -1.12 + 0.03 * s; to.dz = -0.35; to.pitch = 0.86 + 0.1 * jerk; to.fore = 1; to.reach = -0.25; to.neck = -0.42 + 0.06 * s; to.head = -0.32; to.jaw = 0.3 + 0.08 * s; to.splay = 0.5; }
      else { to.up = 0.72; to.dy = -0.95 + 0.03 * s; to.dz = 0.1; to.reach = -0.3; to.neck = 0.22 + 0.05 * s + 0.2 * jerk; to.head = 0.25; to.jaw = 0.42; to.splay = 0.6; }
    } else if (st === 'shift') { const s = Math.sin(el * 34) * 0.035 * bump(el, 0.1, 0.4, 1.3, 1.8), k = bump(el, 0.15, 0.6, 1.35, 1.8); to.roll = s; to.pitch = (0.45 - 0.45 * p3) * k; to.fore = p3 > 0 ? 0 : k; to.reach = 0.6 + 0.4 * Math.sin(el * 13); to.neck = 0.25 * k; to.head = 0.45 * k; to.jaw = 0.1 + 0.5 * k; to.rage = k; to.spin = 9 * k + 1; }
    else if (dead) {
      const rear = bump(el, 0, 0.35, 0.65, 1.1), fall = span(el, 0.75, 1.5), lie = ease((el - 1.5) / 0.75) ** 1.4, rest = el > 4 ? 0 : 1; rate = 11; to.look = 0.3 * rear; to.up = 1.05 * rear + (1 - fall) * (1 - rear) * 0.9; to.dy = -1.25 * fall * (1 - lie) - 1.71 * lie; to.dz = 0.3 * lie; to.roll = 1.42 * lie; to.kneel = fall * (1 - lie); to.fore = lie; to.hind = lie; to.kick = 0; to.reach = 0.25 * lie; to.jaw = 0.5 * (1 - span(el, 2.2, 3)) + 0.12; to.neck = 0.2 * rear - 0.55 * fall + 0.12 * lie; to.head = 0.4 * rear; to.ear = -0.3; to.tail = lie; to.spin = 2 * (1 - fall); to.rage = 1.4 * rear; to.pitch = 0.02 * Math.sin(t * 15) * lie * (1 - span(el, 2.2, 3.4)) * rest;
    } else {   // Nghỉ: thở, thỉnh thoảng cào đất, phì mũi
      const c = (t * 0.21) % 1, s = bump(c, 0.55, 0.6, 0.66, 0.7) + bump(c, 0.71, 0.76, 0.8, 0.85); to.paw = s * (1 - gait.move) * (1 - p3); to.neck = -0.14 * s; to.head = 0.06 * Math.sin(t * 0.9) + 0.1 * bump(c, 0.2, 0.23, 0.26, 0.32); to.jaw = 0.05 + 0.18 * bump(c, 0.2, 0.23, 0.28, 0.34); to.ear = 0.25 * bump(c, 0.4, 0.42, 0.44, 0.47); to.reach = 0.15 + 0.15 * Math.sin(t * 1.7);
      to.head += .198*p3-.056*(1-p3);
      to.neck += .077*p2;
      to.jaw += .172*p2+.218*p3;
      to.roll += .029*p3*Math.sin(t*1.58);
      if (gait.run > 0.3) to.up = 0;
    }
    if (weak) to.open = 1;
    if (introRun !== (st==='intro')) {
      gait.reset();
      Object.assign(q,to);
      introRun=st==='intro';
    }
    const film = st === 'intro', ride = now.ride; if (film) Object.assign(q, to); else chase(q, to, rate, dt);

    // Thân: dựng đứng quanh hông, chân sau thu lên dưới trọng tâm.
    for (const i of [2, 3]) gait.feet[i].z = 1.62 - 0.92 * q.up - 0.7 * q.splay * (b.phase === 1 ? 1 : 0.4); for (const i of [0, 1, 2, 3]) gait.feet[i].x = (i % 2 ? 1 : -1) * ((i < 2 ? 0.78 : 0.82) + 0.3 * q.splay);
    const yaw = b.yaw + q.turn; if (!film) gait.update(x, b.y, z, yaw, dt); const run = film ? now.run : gait.run, move = film ? 0 : gait.move, ph = film ? now.ph : gait.clock * TAU, breath = Math.sin(t * 1.9);
    rig.root.position.set(x, b.y, z); rig.root.rotation.set(0, yaw, 0, 'YXZ');
    if (film) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw); ride.at(now.t); rig.root.position.set(x + c * ride.x + s * ride.z, b.y + ride.y, z + c * ride.z - s * ride.x); rig.root.rotation.set(ride.pitch, b.yaw + ride.yaw, ride.lean); }
    const four = 1 - clamp(q.up), bob = move * (0.05 * Math.sin(ph * 2) * (1 - run) + 0.17 * run * Math.sin(ph + 2.2)), nod = film ? 0 : run * four * Math.sin(ph + 0.9);
    rig.set('body', q.pitch + 1.02 * q.up + 0.1 * nod, q.yaw * 0.6, q.roll - gait.spin * 0.05 * (1 + run) + 0.03 * move * (1 - run) * Math.sin(ph), 0, q.dy + bob + 0.02 * breath - 0.02 * q.up, q.dz - 0.72 * q.up);
    rig.set('chest', -0.12 * q.up + (film ? q.bend : 0.12 * run * Math.sin(ph + 2.6) * four), q.yaw * 0.4, 0); B.chest.scale.setScalar(1 + 0.008 * breath);
    rig.set('neck', q.neck * 0.55 - 0.34 * q.up - 0.05 * nod + 0.02 * breath, q.look * 0.35, 0); rig.set('neck2', q.neck * 0.45 - 0.3 * q.up - 0.07 * nod, q.look * 0.3, 0); rig.set('head', q.head - 0.3 * q.up + 0.06 * nod + 0.03 * move * Math.sin(ph * 2), q.look * 0.35, 0); q.jaw = singing(b.kind, q.jaw, voice); rig.set('jaw', -q.jaw);
    for (const [n, k] of [['L', -1], ['R', 1]] as const) {
      B['hong'+n].scale.setScalar(Math.max(.001, span(p2,.24,.82)*(1-.96*p3)*(1-.83*q.open)));
      B['co'+n].scale.setScalar(Math.max(.001, span(p3,.12,.69)));
      B['giap'+n].scale.setScalar(Math.max(.001,span(p2,.31,.8)*(1-.26*p3)));
      B['canh'+n].scale.setScalar(Math.max(.001,span(p3,.21,.91)*(1-.69*q.open)));
      B['canh'+n].rotation.x = -.52*q.up;
      const mantle = B['ao'+n], pauldrons = B['vai'+n];
      mantle.scale.setScalar(Math.max(.001, span(p3,.16,.83)));
      const settle = dead ? span(el,1.5,2.64) : 0;
      mantle.rotation.set(-.64*q.up+.069*Math.sin(t*3+k)*(1-settle),.12*k*Math.sin(t*2.8+k)-k*.63*settle,-.11*k*q.up);
      mantle.scale.y *= 1-.58*settle;
      pauldrons.scale.setScalar(Math.max(.001,span(p2,.14,.71)*(1+.17*p3)));
      pauldrons.rotation.z = -k*(.26*p3+.053*Math.sin(t*2.1));
      B['ear' + n].rotation.set(q.ear * -1 + 0.06 * Math.sin(t * 3 + k), 0, k * -0.25 * Math.abs(q.ear));
      const split = q.open * p3 * 0.62; B['mane' + n].rotation.set(-0.18 * run, 0, -k * split + 0.05 * Math.sin(t * 3 + k)); B['low' + n].rotation.set(0, 0, -k * split * 1.1);
      const sw = 0.06 * Math.sin(t * 2.1 + k) + 0.16 * run * Math.sin(ph * 2 + k) + 0.05 * move; rig.set('cloth' + n, .12 * run + .27 * q.up, 0, k * (0.05 + Math.max(0, sw) + 0.25 * q.up)); rig.set('rib' + n, 0.12 * Math.sin(t * 2.7 + k) - 0.25 * run, k * (0.1 + 0.12 * Math.sin(t * 2.2 + k * 2))); rig.set('ribb' + n, 0.3 * Math.sin(t * 3.3 + k * 1.4 - 0.8), k * 0.25 * Math.sin(t * 2.9 - 1));
      const o = q.open * p3; rig.set('pe' + n, 0, -k * 1.25 * o, 0, k * 0.42 * o, 0.05 * o, 0.1 * o); const u = q.open * p2 * (1 - p3); rig.set('bk' + n, 0, 0, k * 1.9 * u, k * 0.12 * u, -0.04 * u);
      // Phiến than nứt văng khi hoá hình
      for (let i = 0; i < 4; i++) { const f = clamp(p2 * 1.5 - i * 0.12), o2 = B['sh' + n + i], r = o2.userData.rest as THREE.Vector3; o2.position.set(r.x + k * f * (2.6 + i * 0.5), r.y + f * (2.4 - 6.4 * f), r.z + f * (i - 1.5)); o2.rotation.set(f * 5, f * 3 * k, -k * f * 4); o2.scale.setScalar(Math.max(0.001, 1 - ease((f - 0.6) / 0.4))); }
    }
    const bronze=span(p2,.19,.69), royal=span(p3,.23,.87);
    B.mien.scale.setScalar(.48+.273*bronze+.31*royal);
    B.matNa.scale.setScalar(Math.max(.001,bronze));
    B.vuongMien.scale.setScalar(Math.max(.001,royal));
    B.daiLua.scale.setScalar(Math.max(.001,royal*(1-.24*q.open)));
    for (const l of legs) {
      B['ung'+l.foot.name].scale.setScalar(Math.max(.001,bronze));
      B['lua'+l.foot.name].scale.setScalar(Math.max(.001,royal));
    }
    for (const n of ['hair','hairH','hairN']) B[n].rotation.set(.077*Math.sin(t*2.7)+.22*run, .046*Math.cos(t*2.5),0);
    rig.set('tail', -0.15 - 0.45 * run - 0.4 * q.up + 0.5 * q.tail, 0.22 * Math.sin(t * 1.6) * (1 - run)); rig.set('tail1', 0.1 * Math.sin(t * 2) - 0.3 * run, 0.3 * Math.sin(t * 1.6 - 0.9)); rig.set('tail2', 0.12 * Math.sin(t * 2.2 - 1) - 0.15 * run, 0.35 * Math.sin(t * 1.6 - 1.8));
    if (dead) dark = damp(dark, span(el, 1.2, 3.4), 6, dt); const live = 1 - dark;
    const hair = 1 - .29 * p2 * live, flame = film ? Math.max(now.fire, ease(p2 * 1.3 - 0.2)) : ease(p2 * 1.3 - 0.2) * live; for (const n of ['hair', 'hairH', 'hairN']) B[n].scale.setScalar(Math.max(0.001, hair)); blaze = damp(blaze, q.rage, 9, dt); const flick = 1 + 0.05 * Math.sin(t * 13) + 0.12 * blaze + 0.12 * p3;
    for (const n of ['maneL', 'maneR', 'lowL', 'lowR', 'maneH', 'tailF']) B[n].scale.setScalar(Math.max(.001,flame*flick)); const hv = q.open * p3; rig.set('heart', 0, 0, 0, 0, 0.3 - 0.44 * hv, 0.3 - 0.44 * hv); B.heart.scale.setScalar(p3 < 0.1 ? 0.001 : 0.8 + 0.3 * hv * (1 + 0.15 * Math.sin(t * 9)));
    B.ember.scale.setScalar(b.phase === 0 ? 1 : 0.001); B.lamp.scale.setScalar(b.phase === 1 ? 1 : 0.001);
    rig.solve();

    // Chân: bám đất theo bước, hoặc theo thân khi dựng, đá, ngã.
    for (let i = 0; i < 4; i++) {
      const l = legs[i], f = gait.feet[i], k = i % 2 ? 1 : -1, fr = i < 2, foot = l.foot, home = at[l.names[l.names.length - 1]]; _g.set(f.out.x, f.out.y + HOOF, f.out.z); let toe = -1.15 * clamp(f.lift / 0.8) - 0.3 * clamp(f.lift * 3), free = fr ? clamp(Math.max(q.fore, q.up)) : clamp(q.hind), tuck = clamp(f.lift) * 0.5;
      if (film) { const u = ride.foot(i, now.t, _g), lift = Math.max(0, _g.y - HOOF); tuck = clamp(lift) * 0.5; toe = u < 0 ? 0 : (-1.15 * clamp(lift / 0.8) - 0.3 * clamp(lift * 3)) * (1 - span(u, 0.62, 0.95)) + 0.2 * bump(u, 0.7, 0.86, 0.94, 1); }
      if (i === 1 && q.paw > 0.01) { _g.y += 0.34 * q.paw; _g.z += -0.42 + 0.75 * q.paw; toe -= 0.7 * q.paw; }
      if (fr && free > 0) { const s = q.reach + 0.22 * Math.sin(t * 2.4 + k * 1.3) * q.up + (film ? 0.55 * now.flap * Math.sin(now.flail + k * 1.57) : 0); _w.set(home.x * (1.05 - 0.12 * s + 0.5 * q.splay + .462*q.up), 1.35 + 0.95 * s-.346*q.up, -2.0 - 0.5 * s+.632*q.up); if (dead) _w.set(home.x*.82, .9, -1.35 - .2*k); rig.carry('chest', _w, _w); _g.lerp(_w, free); toe = mix(toe, dead ? 0 : -.95 + .74 * clamp(s) - q.up * .077, free); }
      if (!fr && free > 0) { const e = q.kick; _w.set(home.x * (1 - 0.1 * e), mix(1.25, 2.55, e), mix(1.75, 3.85, e)); if (dead) _w.set(home.x*.82, .85, 1.75 + .25*k); rig.carry('body', _w, _w); _g.lerp(_w, free); toe = mix(toe, dead ? 0 : -0.8 - 0.8 * e, free); tuck = mix(tuck, 0.25 * (1 - e), free); }
      if (q.kneel > 0.01) { if (fr) { _g.lerp(_w.set(k * 0.95, 0.4, -0.35 - 0.2 * k), q.kneel); toe = mix(toe, -1.2, q.kneel); } else if (i === 3 && !dead) { _g.lerp(_w.set(1.95, 0.72, 0.0), q.kneel); toe = mix(toe, 0.16, q.kneel); } else _g.lerp(_w.set(k * 1.05, HOOF, 0.9), q.kneel); }
      l.reach(_g, tuck); _e.set(toe, 0, 0); foot.quaternion.setFromEuler(_e); if (film) foot.quaternion.premultiply(_q.setFromEuler(_e.set(ride.pitch, 0, ride.lean)).invert()); _e.set(toe, 0, 0); const s = dead ? clamp(q.fore) : free; if (s > 0) { rig.quat(fr ? 'chest' : 'body', _q).multiply(_r.setFromEuler(_e)); foot.quaternion.slerp(_q, s); }
      const clampsForHoof = i === 3 && b.phase === 0 ? q.open : 0;
      foot.scale.setScalar(i === 3 ? 1 + 0.45 * q.kneel * (dead ? 0 : 1) : 1); const hot = clamp(.56 + .15 * p2 + .28 * p3 + .32 * run + .45 * blaze) * live * (1 - .9 * clampsForHoof); B['fl' + l.names[0][0]].scale.setScalar(Math.max(0.001, hot * (1 + 0.1 * Math.sin(t * 15 + i * 2))));
    }
    const clamps = q.open * (b.phase === 0 ? 1 : 0); rig.set('capA', 0, 1.9 * clamps, 0, -0.16 * clamps); rig.set('capB', 0, -1.9 * clamps, 0, 0.16 * clamps);

    // Cặp nắp chỉ bảo vệ lõi móng trong pha một.
    B.capA.scale.setScalar(Math.max(.001,1-p2));
    B.capB.scale.copy(B.capA.scale);
    // Bánh xe: bung khỏi hông, gắn theo thân, hoặc lăn trên làn khi thả.
    B.coal.scale.setScalar(0.001); roll -= dt * q.spin; const grow = ease(p2 * 1.35 - 0.25), tm = b.beatEnd > b.beatFire + 0.3 ? b.beatEnd - b.beatFire : 2;
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 : -1, o = B[i ? 'wheelR' : 'wheelL'], r = at[i ? 'wheelR' : 'wheelL']; const fan = span(p3,.03,.91);
      _w.set(k*(1.98 + 1.17*fan), r.y+.33*p2+.61*q.up, r.z-.93*q.up);
      rig.carry('body',_w,_g);
      // Xoè mặt bánh ra trước ở pha 3, giữ nguyên trục lăn khi phóng trên ray.
      _g.y += .285*fan+.11*Math.sin(t*2.1+k)*p2;
      _q.setFromEuler(_e.set(0,k*(.67+.625*fan),-.088*k*fan));
      wheelAt[i].copy(_g);
      let s=grow*(.9+.209*fan), spin=roll;
      if (a === 'F' && h < 0 && !i) {   // F: bánh trái tắt ở vai, bén lên ở cuối làn để lăn ngược về
        const w1 = span(w, 0.62, 0.8); s *= 1 - span(w, 0.4, 0.6); if (w1 > 0) { s = grow * w1; _g.set(-4, 1.62, 0.5 - (b.lanes?.[0] ?? 24)); _q.identity(); }
      } else if (out && (i === 1 || cross)) {   // lăn hết làn rồi bén lại bên vai
        const u = h / tm, side = cross ? k * 4 : 0, back = cross && !i, fwd = back ? -1 : 1, lane = b.lanes?.[cross ? i : 0] ?? 24; if (u < 1) { const y0 = 1.62, d = Math.max(0, lane - 2) * u; _g.set(side, y0, back ? 0.5 - lane + d : -2 - d); if (!back) { _g.lerp(wheelAt[i], 1 - span(h, 0, 0.26)); _q.slerp(_r.identity(), span(h,0,.26)); } else _q.identity(); spin = (-fwd * d) / 1.6; s *= 1 - span(u, 0.92, 1); } else s *= ease((h - tm) / 0.5);
      }
      if (dead) { const e = el - (i ? 1.0 : 0.75), d = i ? 1.6 : 7.5, v = 1 - (1 - clamp(e / 2.1)) ** 2; if (e > 0) { const tip = ease((e - (i ? 0.5 : 1.7)) / 0.7), y0 = mix(1.62, 0.2, tip); _r.copy(_q); _g.lerp(_w.set(k * (i ? 2.7 : 2.4), y0, -0.4 - d * v), span(e, 0, 0.35)); _e.set(0, 0, k * 1.5 * tip); _q.setFromEuler(_e).slerp(_r, 1 - span(e, 0, 0.35)); spin = roll - (d * v) / 1.6; s *= 1 - 0.12 * tip; const c = ease((e - (i ? 1.34 : 2.23)) / .81); s *= 1 - c; if (!i) { B.coal.position.set(_g.x, 0, _g.z); B.coal.scale.setScalar(Math.max(.001,c)); } } }
      o.position.copy(_g); _e.set(spin, 0, 0); o.quaternion.copy(_q).multiply(_r.setFromEuler(_e)); o.scale.setScalar(Math.max(0.001, s));
    }
    m.shell.visible = p2 < 1;
    m.redArmor.visible = p2 > .14;
    m.regalia.visible = p3 > .09;
    m.wheel.visible = grow > .01;
    m.sun.visible = grow > .01 && live > .04;
    m.hooves.visible = live > .04;
    m.fire.visible = (p2 > .14 || film && now.fire > .02) && live > .04;
    fx.update(t, st==='intro'?b.introT:-1, dead?el:-1, live, run, p2, p3, q.open);
    pulse(mats.weak, weak ? clamp(q.open * 1.2) : 0, t, dead ? 0.35 * live : 0.32 + 0.25 * blaze); mats.vein.color.setHex(0xff4a12).multiplyScalar((0.45 + 0.4 * p2 + 0.75 * p3 + 0.8 * blaze + 0.12 * breath) * mix(1, 0.05, dark)); setGlow(mats.eyes, dead ? 1.8 * live : 1.9 + blaze); mats.sun.color.setScalar((1.15 + 0.7 * blaze) * mix(1, 0.05, dark)); mats.fire.color.setScalar((1.16 + 0.3 * blaze) * mix(1, 0.03, dark));
  }
  reset();
  return { root: rig.root, update, reset, mouth: (o) => rig.root.localToWorld(rig.carry('head', _w.set(0, 3.45, -3.75), o)) };
};
