import * as THREE from 'three';
import { singing, type Voice } from '../mouth';
import { setGlow } from '../sculpt';
import { craft, type BossPose, type BossView } from '../zodiac';
import { Beat, bump, chase, clamp, damp, ease, Gait, gaze, mix, Morph, pulse, rnd, span, TAU } from './ngo_khung';
import { DauFx } from './dau_fx';
import { DauPhim } from './dau_phim';
import { curl, hold, trailing } from './ngo_nguoi';
import { dauModel, FLOCK, GRIP, HAND, SHOTS, SOLE } from './dau_hinh';

/**
 * Dáng. `spread`: cánh thép xoè, `flap`: gập cánh ra trước; `w1..w3`: góc nâng ba cặp cánh trắng, `wy`: khép ra trước (+) / cuộn ra sau (−), `tip`: gập đầu cánh; `hov`: độ cao lơ lửng;
 * `cx..cz`: tâm chỗ nắm đao (hệ ngực gốc), `vx..vz`: hướng lưỡi đao, `ex..ez`: hướng cạnh sắc.
 */
const REST = { dy: 0, dz: 0, pitch: 0, roll: 0, yaw: 0, look: 0, neck: 0, head: 0, jaw: 0.05, comb: 0, open: 0, rage: 0, splay: 0, stomp: 0, tail: 0, spread: 0, flap: 0, w1: 0.92, w2: 0.09, w3: -0.57, wy: 0, tip: 0, hov: 0, cx: 0.09, cy: 3.03, cz: -1.64, vx: -0.8, vy: 0.6, vz: -0.08, ex: -0.6, ey: -0.8, ez: -0.18 };
const _g = new THREE.Vector3(), _w = new THREE.Vector3(), _c = new THREE.Vector3(), _v = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _pole = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), FRONT = new THREE.Vector3(0, 0, -1), Z = new THREE.Vector3(0, 0, 1), SIDE = new THREE.Vector3(1, 0, 0);
const SIDES = [['L', -1], ['R', 1]] as const, tiny = (v: number) => Math.max(0.001, v);

/** Dậu · Kim Kê Phá Nhật. Pha 1 gà chọi thiết giáp thân ngang, pha 2 chiến tướng đứng thẳng cầm trường đao hai tay, pha 3 thần điểu bay ba cặp cánh. */
export const view = (): BossView => {
  const { rig, legs, arms, mats, m } = dauModel(), B = rig.b, fx = new DauFx(rig), q = { ...REST }, to = { ...REST }, beat = new Beat(), morph = new Morph(), film = new DauPhim();
  const gait = new Gait([{ x: -0.8, z: 0, walk: 0, run: 0 }, { x: 0.8, z: 0, walk: 0.5, run: 0.5 }], { walk: 1.35, dash: 2.4, lift: 0.42, leap: 0.6, duty: 0.6, fly: 0.4, v0: 5, v1: 10, arm: 1.1 });
  let fresh = true, dark = 0, armor = 0, knot = 0; const hot = [0, 0, 0], loose = ['body', 'a0', 'a1', 'aF', 'b0', 'b1', 'bF', 'c0', 'c1', 'c2', 'cF', 'd0', 'd1', 'd2', 'dF'];
  const reset = () => { Object.assign(q, REST); gait.reset(); morph.reset(); fresh = true; dark = knot = 0; hot.fill(0); fx.embers.visible = false; };
  const dao = (cx: number, cy: number, cz: number, vx: number, vy: number, vz: number, ex: number, ey: number, ez: number) => { Object.assign(to, { cx, cy, cz, vx, vy, vz, ex, ey, ez }); };
  function update(b: BossPose, t: number, dt: number, _floorAt?: unknown, voice?: Voice | null) {
    morph.read(b.phase, dt); beat.read(b, t); Object.assign(to, REST);
    const st = b.state, play = st === 'intro', a = beat.act, w = beat.wind, h = beat.hit, el = beat.el, p2 = morph.k[1], p3 = morph.k[2], P = b.phase, dead = st === 'dead', weak = b.weak !== null && !dead; let x = b.x, z = b.z, y = b.y, rate = 7, shots = -1, fan = false, pair = -1;
    const s1 = Math.sin(t * 1.4), beatWing = Math.sin(t * 3.4); to.look = gaze(b, x, z, b.yaw, 0.85);
    // Thế nghỉ từng pha
    if (P === 0) { to.pitch = -0.78; to.dy = -0.2; to.dz = 0.6; to.neck = 0.36; to.head = 0.23; to.tail = 0.1; to.spread = 0.22; to.splay = 0.52; }
    else if (P === 1) { to.pitch = -0.04; to.dz = 0.05; to.neck = 0.05; to.head = -0.14; to.splay = 0.8; to.spread = 0.125; }
    else { to.hov = 0.75 + 0.16 * Math.sin(t * 1.7); to.pitch = -0.12; to.neck = 0.08; to.w1 += 0.12 * beatWing; to.w2 += 0.135 * Math.sin(t * 3.4 - 0.5); to.w3 += 0.1 * Math.sin(t * 3.4 - 1); to.tip = 0.135 * Math.sin(t * 3.4 - 1.1); to.wy = 0.09; to.jaw = 0.18 + 0.075 * s1; }
    if (play) { film.pose(b, to); x = film.x; z = film.z; y = film.y; rate = film.rate;   // phim ra mắt: xem dau_phim.ts
    } else if (beat.on || a) {
      const pre = h < 0, act = beat.on, k = pre ? w : 1 - span(h, 0.45, 1.1);
      if (a === 'A') {   // Vũ đao: xoè cánh dựng cao rồi quạt mạnh về trước, lông bay hai quạt, chừa khe giữa
        shots = act || h < 0.9 ? h : -1; fan = true; to.rage = k; to.jaw = 0.1 + 0.4 * (pre ? w : k); rate = pre ? 8 : 22;
        if (P < 2) { to.spread = act ? 1 : k; to.flap = pre ? -0.5 * ease(w) : 0.95 * k; to.pitch += pre ? 0.34 * ease(w) : -0.18 * k; to.dy += pre ? 0.1 * w : -0.28 * k; to.head += pre ? 0.1 : -0.1 * k; if (P === 1) dao(0.35, 3.5, -1.5, 0.05, 1, -0.1, 0, 0, -1); }
        else { const u = pre ? ease(w) : 0; to.w1 = pre ? mix(0.85, 1.25, u) : 0.45; to.w2 = pre ? mix(0.22, 0.8, u) : 0.05; to.w3 = pre ? mix(-0.42, 0.35, u) : -0.35; to.wy = pre ? -0.55 * u : 1.0 * k; to.tip = pre ? 0.3 * u : -0.35; to.pitch = pre ? 0.12 * u : -0.38 * k; pair = 3; }
      } else if (a === 'D') {   // Mưa lông thép: mào rung, ưỡn ngực, xoè đuôi rồi hắt đầu, ba dải lông bắn từ ngực
        shots = act || h < 0.9 ? h : -1; rate = pre ? 8 : 24; to.comb = pre ? w : k; to.rage = k; to.tail = pre ? 0.95 * ease(w * 1.4) : 0.3 * k + 0.1; to.spread = P < 2 ? (pre ? 0.24 * w : 0.3 * k) : 0; to.flap = -0.3 * to.spread;
        if (pre) { const u = ease(w * 1.3); to.pitch += (P === 0 ? 0.62 : 0.24) * u; to.neck += -0.12 * u; to.head += 0.3 * u; to.dy -= 0.2 * u; if (P === 1) dao(1.55, 3.1, -0.4, 0.25, 0.95, 0.1, 0, 0, -1); if (P > 1) { to.w1 = mix(0.85, 0.35, u); to.w2 = mix(0.22, -0.25, u); to.w3 = mix(-0.42, -0.85, u); to.wy = -0.7 * u; } }
        else { to.pitch += (P === 0 ? 0.3 : -0.35) * k; to.head += -0.25 * k; to.neck += -0.35 * k; to.jaw = 0.7 * k; to.dz -= 0.4 * k; if (P === 1) dao(1.55, 3.0, -0.2, 0.3, 0.9, 0.3, 0, 0, -1); if (P > 1) { to.wy = -0.9 * k; pair = 3; } }
      } else if (a === 'B') {   // Bổ đao: đưa đao qua đỉnh đầu, lao người bổ thẳng xuống
        if (pre) { const u = ease(w * 1.5); rate = 8; dao(mix(0.4, 0.1, u), mix(3.6, 5.55, u), mix(-1.5, -0.85, u), 0.1, mix(0.8, 0.62, u), mix(-0.2, 0.8, u), 0, 0.75, -0.65); to.pitch = 0.2 * u; to.dy = 0.05 - 0.25 * bump(w, 0.75, 0.92, 1, 1.1); to.spread = 0.35 * u; to.head = -0.12 * u; to.rage = w; to.jaw = 0.1 + 0.25 * w; to.stomp = 0.6 * span(w, 0.45, 0.85); }
        else { const back = act ? 0 : span(h, 1.0, 1.5); rate = act ? 26 : 9; if (back < 0.5) { dao(0.05, 3.05, -2.0, 0, -0.62, -1, 0, -1, 0.5); to.pitch = -0.52; to.dy = -0.62; to.dz = -0.7; to.head = 0.4; to.neck = 0.15; to.spread = 0.55; to.flap = -0.4; to.jaw = 0.75 - 0.5 * clamp(h); to.splay = 0.7; to.rage = 1; } }
      } else if (a === 'E') {   // Hoành đao: xoắn hông thu đao bên phải rồi quét ngang một vòng cung
        const th = pre ? mix(0.3, 1.95, ease(w * 1.4)) : mix(1.95, -1.75, span(h, 0, 0.3)), s = Math.sin(th), c = Math.cos(th); if (act || h < 0.9) { rate = pre ? 9 : 40; dao(0.5 * s, 3.15, -0.95 - 0.55 * Math.max(0, c), s, pre ? 0.18 : -0.12, -c, pre ? -c : -Math.cos(th), 0, -s); to.yaw = pre ? -0.75 * ease(w * 1.4) : mix(-0.75, 0.8, span(h, 0, 0.3)); to.dy = -0.35 * (pre ? w : 1); to.pitch = -0.14; to.splay = 0.8; to.spread = pre ? 0 : 0.35; to.jaw = pre ? 0.12 : 0.6; to.rage = k; to.look *= 0.6; }
      } else if (a === 'C') {   // Nhật thực: ba cặp cánh dựng kín che mặt trời, lõi tích nhiệt, rồi bung
        pair = 3; if (pre) { const u = ease(w * 5), sh = 0.03 * Math.sin(t * 26) * w; to.hov = 0; to.dy = -0.2; to.w1 = mix(0.85, 1.32, u) + sh; to.w2 = mix(0.22, 1.0, u) - sh; to.w3 = mix(-0.42, 0.66, u) + sh; to.wy = 0.35 * u; to.tip = 0.42 * u; to.pitch = 0.05; to.head = 0.22 * u; to.jaw = 0.08 + 0.35 * w; to.tail = 0.2; to.rage = 0.4 + 0.6 * w; to.look *= 0.3; if (!act) pair = -1; }
        else { rate = 26; to.w1 = mix(0.85, 0.4, k); to.w2 = mix(0.22, -0.05, k); to.w3 = mix(-0.42, -0.55, k); to.wy = -0.35 * k; to.tip = -0.3 * k; to.hov = 0.75 + 0.5 * k; to.pitch = 0.22 * k; to.head = 0.35 * k; to.jaw = 0.85 * k; to.rage = 1; }
      } else if (a === 'F') {   // Lục dực: từng cặp cánh cháy sáng, dựng cao rồi quạt xuống
        const n = clamp(b.beat, 0, 2), on = act ? (pre ? span(w, 0.15, 0.55) : 1 - span(h, 0.5, 0.95)) : 0; pair = act ? n : -1; rate = pre ? 9 : 26; const lift = pre ? [1.4, 1.05, 0.75][n] : [0.15, -0.3, -0.75][n], key = (['w1', 'w2', 'w3'] as const)[n]; to[key] = mix(REST[key], lift, on); if (n) to.w1 = mix(to.w1, pre ? 1.35 : 1.0, on); if (n === 0) to.w2 = mix(to.w2, -0.1, on); to.wy = pre ? -0.3 * on : 0.75 * on; to.tip = pre ? 0.35 * on : -0.4 * on; to.pitch = pre ? 0.12 * on : -0.42 * on; to.roll = (pre ? 0.08 : -0.12) * on * [1, -1, 0][n]; to.hov = 0.75 + (pre ? 0.35 : -0.25) * on; to.jaw = 0.1 + 0.55 * (pre ? 0.3 * on : on); to.rage = on;
      } else if (a === 'X') { rate = pre ? 9 : 26; const u = pre ? ease(w) : k; to.pitch += pre ? 0.3 * u : -0.12 * u; to.neck += pre ? 0.25 * u : -0.55 * u; to.head += pre ? -0.1 * u : 0.15 * u; to.dz += pre ? 0.2 * u : -0.75 * u; to.jaw = pre ? 0.5 * u : 0.05; to.spread = 0.35 * u; }
      else if (a === 'Y') { rate = pre ? 8 : 24; const u = pre ? ease(w) : k; to.yaw = (pre ? 0.4 : -0.35) * u; to.spread = 0.6 * u; to.flap = pre ? -0.5 * u : 0.9 * u; to.wy = pre ? -0.5 * u : 0.8 * u; to.jaw = 0.3 * u; shots = h; }
    } else if (st === 'solve') {   // Mắc kẹt: pha 2 đao cắm vào gỗ, giật mãi không ra
      const s = Math.sin(t * 7), v = Math.sin(t * 2.6); rate = 11; to.look = 0.4 * v; to.jaw = 0.3 + 0.2 * s; to.splay = 0.8; to.comb = 0.5;
      if (P === 1) { dao(0.05 + 0.05 * s, 3.05, -2.0, 0.04 * s, -0.62, -1, 0, -1, 0.5); to.pitch = -0.5 + 0.07 * s; to.dy = -0.6; to.dz = -0.6 + 0.1 * s; to.head = 0.35; to.spread = 0.5 + 0.12 * v; to.flap = 0.35 * s; } else if (P === 0) { to.pitch += 0.12 * s; to.dy = -0.35; to.spread = 0.5 + 0.2 * s; to.flap = 0.4 * v; to.roll = 0.08 * v; } else { to.hov = 0.25 + 0.1 * s; to.roll = 0.1 * v; to.w1 += 0.25 * s; to.w3 -= 0.2 * s; }
    } else if (st === 'exposed') {   // Khuỵu, ngửa ngực, hai nắp mặt trời đồng bật ra hai bên
      const jerk = 1 - span(el, 0, 0.35), s = Math.sin(t * 3); to.open = 1; to.look *= 0.35; rate = 9; to.jaw = 0.4 + 0.1 * s; to.splay = 0.6; to.comb = 0.2;
      if (P === 0) { to.pitch = -0.32 + 0.25 * jerk; to.dy = -0.8 + 0.03 * s; to.dz = -0.12; to.neck = 0.42; to.head = 0.1; to.spread = 0.62; to.flap = -0.75; to.tail = 0.05; }
      else if (P === 1) { to.pitch = -0.1 + 0.25 * jerk; to.dy = -0.42 + 0.03 * s; to.dz = -0.3; to.neck = 0.3; to.head = 0.1; to.spread = 0.4; to.flap = -0.8; dao(1.75, 2.75, -0.55, 0.2, 0.98, 0.05, 0, 0, -1); }
      else { to.pitch = -0.06 + 0.2 * jerk; to.hov = 0.02 + 0.05 * s; to.dy = -0.25; to.dz = -0.35; to.neck = 0.28; to.head = 0.15; to.w1 = 0.42; to.w2 = -0.12; to.w3 = -0.62; to.wy = -0.53; to.tip = -0.35; }
    } else if (st === 'shift') {
      const u = bump(el, 0.1, 0.55, 1.4, 1.9), s = Math.sin(el * 34) * 0.03 * u; rate = 8; to.roll = s; to.rage = u; to.comb = u; to.jaw = 0.8 * u; to.head += 0.35 * u; to.pitch = mix(to.pitch, 0.2, u); to.dy -= 0.4 * bump(el, 0, 0.18, 0.25, 0.5); to.spread = P === 1 ? u : bump(el, 0.1, 0.4, 0.8, 1); to.flap = -0.5 * u; to.tail = 0.6 * u; if (P === 1) dao(0, 3.7, -1.75, 0, 1, 0, 0, 0, -1); else { to.w1 = mix(to.w1, 1.2, u); to.w2 = mix(to.w2, 0.55, u); to.w3 = mix(to.w3, -0.1, u); pair = 3; }
    } else if (dead) {   // Ngửa mặt, dang cánh lần cuối, tan thành đàn chim lửa; một chiếc lông đồng đỏ rơi xuống
      const u = span(el, 0, 0.6), e = span(el, 0.6, 1.5); rate = 9; to.look = 0; to.pitch = 0.3 * u; to.head = 0.21 * u; to.jaw = 0.7 * u * (1 - e); to.w1 = mix(0.85, 1.25, u); to.w2 = mix(0.22, 0.65, u); to.w3 = mix(-0.42, 0.1, u); to.hov = 0.75 + 0.5 * u; to.rage = 1; to.tail = 0.5 * u; pair = 3;
    } else { const c = (t * 0.16) % 1; to.head += 0.12 * bump(c, 0.3, 0.32, 0.36, 0.4); to.jaw += 0.22 * bump(c, 0.3, 0.32, 0.35, 0.38); to.look += 0.3 * bump(c, 0.55, 0.57, 0.7, 0.73) * (1 - gait.move); to.spread += 0.1 * bump(c, 0.8, 0.83, 0.88, 0.94); to.comb = 0.12; if (P < 1) to.dy += 0.03 * s1; }
    const mk = craft(b);
    if (mk) {   // Phóng lông ghim: dựng cánh, xoè đuôi lấy đà rồi quạt mạnh, lông bay cắm vào bệ đá
      const u = mk.t, k = span(u, -0.45, -0.06) * (1 - span(u, -0.03, 0.06)), hit = span(u, -0.03, 0.06) * (1 - span(u, 0.25, 0.8)); rate = u > -0.05 && u < 0.2 ? 30 : 11; to.comb = to.rage = Math.max(k, hit); to.jaw = 0.1 + 0.6 * hit; to.tail = Math.max(to.tail, 0.95 * k + 0.3 * hit); to.pitch += 0.34 * k - 0.2 * hit; to.dy += 0.1 * k - 0.28 * hit; to.neck -= 0.2 * hit;
      if (P < 2) { to.spread = Math.max(k, hit); to.flap = -0.5 * k + 0.95 * hit; } else { to.w1 = mix(to.w1, 1.25, k) - 0.4 * hit; to.w2 = mix(to.w2, 0.8, k) - 0.2 * hit; to.wy = -0.5 * k + 0.9 * hit; }
    }
    if (weak) to.open = 1; if (fresh) { Object.assign(q, to); fresh = false; armor = 9; } chase(q, to, rate, dt); if (dead) dark = damp(dark, span(el, 0.7, 1.6), 9, dt);

    const kn = 0.35 * q.splay; for (const i of [0, 1]) { const f = gait.feet[i], k = i ? 1 : -1; f.x = k * (0.8 + kn); f.z = P === 0 ? 0.1 : (i ? -0.35 : 0.3) * (0.4 + q.splay); }
    if ((play && (film.held || film.air > 0.05)) || p3 > 0.5) gait.reset(); gait.update(x, y, z, play ? film.yaw : b.yaw, dt); const move = gait.move, ph = gait.clock * TAU, sway = move * Math.sin(ph), br = Math.sin(t * 1.9), air = clamp(Math.max(p3, play ? film.air : 0));
    rig.root.position.set(x, y, z); rig.root.rotation.y = play ? film.yaw : b.yaw;
    rig.set('body', q.pitch - 0.12 * p3 * clamp(gait.speed / 5), q.yaw * 0.5 + 0.09 * sway, q.roll + 0.05 * sway - gait.spin * 0.05, 0.06 * sway, q.dy + q.hov + 0.06 * move * Math.cos(ph * 2) + 0.02 * br, q.dz);
    if (play && (film.tip || film.bank)) B.body.quaternion.premultiply(_q.setFromEuler(_e.set(film.tip, 0, film.bank, 'YXZ')));
    rig.set('chest', 0.02 * br, q.yaw * 0.5 - 0.12 * sway, 0); B.chest.scale.setScalar(1 + 0.012 * br);
    const bob = 0.1 * move * Math.sin(ph * 2); rig.set('neck', q.neck * 0.55 + bob, q.look * 0.35 - q.yaw * 0.25, 0); rig.set('nec1', q.neck * 0.45 - bob * 0.4, q.look * 0.3 - q.yaw * 0.25, 0); rig.set('head', q.head - bob * 0.6, q.look * 0.35 - q.yaw * 0.3, 0.03 * Math.sin(t * 0.8) + (play ? film.cock : 0)); q.jaw = singing(b.kind, q.jaw, voice); rig.set('jaw', -q.jaw);
    const quake = q.comb * Math.sin(t * 38); rig.set('comb', 0.03 * s1 - 0.03 * q.comb, 0, 0.037 * quake); rig.set('com1', 0.07 * Math.sin(t * 2.2 - 0.7) - 0.15 * q.comb, 0, 0.05 * q.comb * Math.sin(t * 38 - 0.8));
    const tl = q.tail; rig.set('tail0', (P === 0 ? -0.2 : P === 1 ? 0.3 : 0.5) - 0.6 * tl + 0.05 * Math.sin(t * 1.5), 0.1 * Math.sin(t * 1.1) - 0.1 * sway); for (let i = 1; i < 4; i++) rig.set('tail' + i, -0.12 * tl + 0.08 * p3 + (0.06 + 0.1 * p3) * Math.sin(t * 2.1 - i * 0.9), (0.06 + 0.12 * p3) * Math.sin(t * 1.6 - i * 0.8), 0);
    const flash = morph.since < 2 && P === 2, dropped = P === 2 ? clamp(morph.since / 0.9) : 0; armor = P === 2 ? morph.since : 9; const g2 = P === 1 ? ease(clamp((p2 - 0.15) * 1.6)) : P === 2 && armor < 0.9 ? 1 : 0.001, fall = dropped * dropped * 3.4;
    for (const [n, k] of SIDES) {
      rig.set('gam' + n, .12 * Math.sin(t * 2.7 + k) - .16 * move, .1 * k, .11 * Math.sin(t * 2.1 + k));
      B['gam' + n].scale.setScalar(tiny(1 - p2));
      rig.set('wat' + n, 0.12 * Math.sin(t * 2.3 + k) - q.pitch * 0.35 - 0.5 * bob, 0, 0.1 * Math.sin(t * 1.9));
      rig.set('gate' + n, 0, -k * 2.15 * q.open, 0, k * 0.1 * q.open, 0, 0);
      for (let r = 0; r < 3; r++) { const s = q.spread, u = clamp(s * 1.15 - 0.05 * r); rig.set('ir' + r + n, -u * (1.25 + 0.75 * q.pitch) - 0.7 * q.flap * u, k * 0.35 * q.flap * u, k * (0.05 + 0.03 * br + u * (1.05 + 0.42 * r) + 0.05 * sway * k)); B['ir' + r + n].scale.setScalar(1);
        if (play && film.wing > 0) B['ir' + r + n].quaternion.slerp(_q.setFromEuler(_e.set(film.face, k * film.fore, k * (Math.PI / 2 + film.lift + k * film.cross - 0.13 * r * clamp(-film.face)), 'YXZ')).premultiply(_r.setFromAxisAngle(SIDE, -q.pitch)), film.wing);   // cánh tính theo hướng bay, không theo độ chúi của thân
        const lag = 0.12 * Math.sin(t * 3.4 - r * 0.5), lift = [q.w1, q.w2, q.w3][r], sc = ease(p3 * 1.4 - 0.15 * r); rig.set('wa' + r + n, 0.08 * r, k * q.wy, k * lift); rig.set('wb' + r + n, 0, k * (q.wy * 0.45 + lag * 0.4), k * (q.tip + lag * 0.5)); B['wa' + r + n].scale.setScalar(tiny(sc)); hot[r] = damp(hot[r], (pair === 3 || pair === r) && p3 > 0.5 ? (h < 0 && beat.on ? 0.25 + 0.75 * w : 1) : 0, h < 0 ? 6 : 14, dt / 2); B['hot' + r + n].scale.setScalar(tiny(clamp(hot[r]))); }
      rig.set('pad' + n, -0.5 * dropped, 0, k * (0.06 * sway * k + 0.12 * q.spread - 1.2 * dropped), k * 1.3 * dropped, -fall, 0); B['pad' + n].scale.setScalar(tiny(g2 * (1 + 0.25 * Math.sin(clamp(g2) * Math.PI)))); rig.set('sk' + n, -q.pitch * 0.5, 0, k * (0.06 + 0.35 * q.splay * 0.5 + 0.05 * Math.sin(t * 1.7 + k)));
      rig.set('sas' + n, -q.pitch * 0.9 - 0.1 - 0.15 * move + 0.08 * Math.sin(t * 1.8 + k), k * 0.2, k * (0.1 + 0.08 * Math.sin(t * 1.4))); rig.set('sab' + n, -0.2 * move + 0.16 * Math.sin(t * 1.8 - 0.8 + k), 0, k * 0.14 * Math.sin(t * 1.4 - 0.8));
    }
    rig.set('skM', -q.pitch * 0.85 + 0.05 * Math.sin(t * 1.6) + 0.12 * Math.abs(sway)); rig.set('belt', 0, 0, 0.4 * dropped, 0, -fall * 0.8, 0); B.belt.scale.setScalar(tiny(g2)); rig.set('bp', -0.9 * dropped, 0, 0, 0, -fall * 0.8, -1.1 * dropped); B.bp.scale.setScalar(P === 2 ? tiny(armor < 0.95 ? 1 : 0) : 1);
    rig.set('ray', 0, 0, t * 0.5); B.ray.scale.setScalar(tiny(ease(p3 * 1.4 - 0.4) * (1 + 0.05 * br + 0.12 * q.rage))); rig.set('hub'); const hal = ease(p3 * 1.4 - 0.4) * (1 - dark); rig.set('halo', -q.pitch * 0.91, 0, t * 0.12, 0, 1.23, 0.27); B.halo.scale.setScalar(tiny(hal * (0.95 + 0.25 * q.rage * (a === 'C' ? w : 0.3))));
    if (dead) { const e = 1 - span(el, 0.75, 1.55); B.body.scale.setScalar(tiny(e)); B.body.position.y += 1.1 * (1 - e); } else B.body.scale.setScalar(1);
    rig.solve();

    // Chân: đi bám đất; khi bay thì co vuốt dưới bụng
    for (let i = 0; i < 2; i++) {
      const l = legs[i], f = gait.feet[i], k = i ? 1 : -1; _g.set(f.out.x, f.out.y + SOLE, f.out.z); let toe = -0.9 * clamp(f.lift / 0.7) - 0.25 * clamp(f.lift * 3), tuck = clamp(f.lift) * 0.5; if (i && q.stomp > 0.01) { _g.y += 0.75 * q.stomp; _g.z -= 0.5 * q.stomp; toe += 0.35 * q.stomp; }
      if (air > 0.01) { rig.carry('body', _w.set(k * 0.62, 0.78 + 0.06 * Math.sin(t * 1.7 + k), -0.62 - 0.12 * k), _w); _w.y = Math.max(_w.y, SOLE); _g.lerp(_w, ease(air)); toe = mix(toe, -0.62, air); tuck = mix(tuck, 0.45, air); }
      if (play && film.feet[i].k > 0) { const o = film.feet[i]; _g.lerp(o.p, o.k); toe = mix(toe, o.toe, o.k); tuck = mix(tuck, o.tuck, o.k); }
      l.reach(_g, tuck, _pole.set(k * (0.25 + 0.4 * q.splay), 0, -1)); l.foot.quaternion.setFromEuler(_e.set(toe, -k * (0.16 + 0.2 * q.splay), 0, 'YXZ'));
    }

    // Trường đao và hai tay nắm cán
    const armOn = P === 1 ? ease(clamp((p2 - 0.1) * 1.8)) : P === 2 && armor < 0.5 ? 1 - armor / 0.5 : 0; m.war.visible = armOn > 0.001 || g2 > 0.01; m.dao.visible = m.edge.visible = P === 1 ? p2 > 0.2 : P === 2 && armor < 1.6;
    if (m.war.visible || m.dao.visible) {
      rig.carry('chest', _c.set(q.cx, q.cy, q.cz), _c); rig.quat('chest', _q); _v.set(q.vx, q.vy, q.vz).normalize().applyQuaternion(_q); _z.set(-q.ex, -q.ey, -q.ez).applyQuaternion(_q); if (a !== 'B' && st !== 'solve') _c.y = Math.max(_c.y, 2.05 * Math.abs(_v.y) + 0.1);
      const blade = 4.42; if (_c.y + _v.y * blade < -0.1) { const vy = clamp((-0.1 - _c.y) / blade, -0.95, 0.95), n = Math.sqrt((1 - vy * vy) / Math.max(1e-4, _v.x * _v.x + _v.z * _v.z)); _v.set(_v.x * n, vy, _v.z * n); } _z.addScaledVector(_v, -_z.dot(_v)); if (_z.lengthSq() < 0.01) _z.set(0, 0, 1); _z.normalize(); _x.crossVectors(_v, _z); _r.setFromRotationMatrix(_m.makeBasis(_x, _v, _z));
      const grow = P === 1 ? ease(clamp((p2 - 0.2) * 1.7)) : 1; for (const n of ['dao', 'dao2'] as const) { const o = B[n]; o.position.copy(_c); o.quaternion.copy(_r); o.scale.setScalar(tiny(grow)); if (P === 2) { const f = armor, k = n === 'dao' ? 1 : -1, e = Math.min(1, f / 0.75); o.position.addScaledVector(_v, 0).add(_w.set(k * 1.5 * e, 0.8 * e - (0.8 + _c.y - 0.1) * e * e, -0.9 * e)); o.quaternion.slerp(_q.setFromEuler(_e.set(Math.PI / 2, k * 0.7, 0)), e); o.scale.setScalar(tiny(1 - span(f, 1.15, 1.6))); } }
      for (let i = 0; i < 2; i++) {
        const l = arms[i], k = i ? 1 : -1, up = i ? -1 : 1; _w.copy(_c).addScaledVector(_v, up * GRIP); _pole.set(k * 0.95, -0.35, 0.55); if (P === 1) hold(l, k, HAND, _w, _v, _pole, 1, _g, _q); else { l.reach(_g.set(k * 1.9, 2.6, -0.5), 0, _pole); trailing(l, FRONT, l.foot.quaternion); }
        curl(rig, l, k, P === 1 ? 0.92 : 0.2); for (const n of l.names) B[n].scale.setScalar(tiny(armOn));
      }
    }
    m.iron.visible = p3 < 0.45; m.night.visible = m.fan.visible = p3 < 0.45; m.dawn.visible = m.comet.visible = p3 >= 0.05; m.mail.visible = P < 2 || armor < 0.95; if (flash) for (const [n] of SIDES) for (let r = 0; r < 3; r++) B['ir' + r + n].scale.setScalar(tiny(1 - ease(p3 * 2.2)));
    if (dead) { const e = 1 - span(el, 0.75, 1.55); for (const n of loose) { const o = B[n]; if (n !== 'body') { o.position.lerp(_w.set(0, 3.6, 0), 1 - e); o.scale.setScalar(tiny(e)); } } } else if (P !== 1 || !m.war.visible) for (const l of legs) for (const n of l.names) B[n].scale.setScalar(1);

    // Vòng đồng khoá trước ngực: chỉ có khi luật bật chốt k1
    const k1 = b.locks.k1, lit = k1 === 'lit'; knot = lit ? damp(knot, 1, 8, dt) : knot > 0 ? knot + dt : 0; m.ring.visible = lit || (k1 === 'broken' && knot < 2); m.knot.visible = lit; if (m.ring.visible) { const f = lit ? 0 : clamp((knot - 1) / 0.6), o = B.ring; o.position.set(0, mix(3.3, 0.12, f * f), -1.72 - 0.9 * f); o.rotation.set(-1.45 * f, 0, lit ? 0 : 0.5 * f); o.scale.setScalar(tiny(lit ? ease(clamp(knot * 1.05)) : 1 - span(knot, 1.7, 1.98))); setGlow(mats.knot, 1.7 + 0.7 * Math.sin(t * 10)); }

    // Lông bay: A thành hai quạt chừa khe giữa, D thành ba dải từ ngực
    m.shot.visible = shots >= 0 && shots < 0.5 && !dead; if (m.shot.visible) for (let i = 0; i < SHOTS; i++) {
      const o = B['phi' + i], one = a === 'Y'; if (one && i) { o.scale.setScalar(0.001); continue; } let ang: number, d0: number, r: number;
      if (fan) { const k = i % 2 ? 1 : -1; ang = k * (0.24 + (i >> 1) * 0.17); d0 = 1.4; r = 8.6; if (i === 8) { ang = 0.9; } } else if (one) { ang = 0; d0 = 1.5; r = 9; } else { ang = ((i % 3) - 1) * 0.5; d0 = 1.2 - 0.9 * Math.floor(i / 3); r = 11.5; }
      const u = clamp(shots / 0.42), d = d0 + (r - d0) * u; o.position.set(-Math.sin(ang) * d, mix(fan ? 3.2 : 2.7, 0.45, u), -Math.cos(ang) * d); o.quaternion.setFromEuler(_e.set(-0.22, ang, shots * 16 + i)); o.scale.setScalar(tiny(1 - span(shots, 0.4, 0.5)));
    }
    m.flock.visible = dead && el > 0.7 && el < 3.6; if (m.flock.visible) for (let i = 0; i < FLOCK; i++) { const o = B['chim' + i], u = clamp((el - 0.7 - i * 0.05) / 2.6), an = i * 2.4 + u * 2.2, r = 0.5 + 5.5 * u; o.position.set(Math.sin(an) * r, 3.6 + (rnd(i, 3) - 0.35) * 1.8 + 8 * u * u, Math.cos(an) * r); o.quaternion.setFromUnitVectors(Z, _w.set(-Math.sin(an + 1.1), -0.55, -Math.cos(an + 1.1)).normalize()); const s = Math.min(1, u * 9) * (1 - span(u, 0.7, 1)); o.scale.set(tiny(s * (0.62 + 0.38 * Math.cos(t * 17 + i))), tiny(s * (1 + 0.8 * Math.sin(t * 17 + i))), tiny(s)); }
    m.relic.visible = dead && el > 0.9; if (m.relic.visible) { const u = clamp((el - 1.0) / 2.6), f = 1 - u, o = B.long; o.position.set(0.9 * Math.sin(u * 7) * f, 0.115 + 4.6 * f, 0.4 * Math.cos(u * 5) * f - 0.3); o.quaternion.setFromEuler(_e.set(0.5 * Math.sin(u * 9) * f, 1.31 - 2.25 * f, 0.9 * Math.cos(u * 7) * f)); o.scale.setScalar(1.22); }

    const live = 1 - dark; m.both.visible = m.eye.visible = m.weak.visible = m.hot.visible = !dead || el < 1.6; if (dead && el >= 1.6) m.dawn.visible = m.comet.visible = false; if (p3 < 0.05) m.hot.visible = false;
    pulse(mats.weak, weak ? clamp(q.open * 1.2) : a === 'C' && beat.on ? w * 0.8 : 0, t, 0.35 + 0.25 * q.rage); setGlow(mats.eyes, (1.5 + 1.1 * q.rage) * mix(1, 0.05, dark)); mats.hot.color.setScalar((0.85 + 0.55 * q.rage + 0.12 * Math.sin(t * 11)) * live); setGlow(mats.edge, a === 'B' || a === 'E' ? (h < 0 ? 0.35 + 2.4 * bump(beat.due, -0.1, 0.02, 0.18, 0.4) + 0.5 * w : 1.8 * (1 - span(h, 0.2, 0.7)) + 0.3) : 0.35);
    fx.update(t, play ? b.introT : -99, dead ? el : -1, p3, q.rage, q.open, m.dao.visible ? B.dao.scale.x : 0);
  }
  reset();
  rig.root.userData.diuTrang = true;
  return { root: rig.root, update, reset, mouth: (o) => rig.root.localToWorld(rig.carry('head', _w.set(0, 5.25, -1.7), o)) };
};
