import * as THREE from 'three';
import { setGlow } from '../sculpt';
import { craft, type BossPose, type BossView } from '../zodiac';
import { Beat, bump, chase, clamp, damp, ease, Gait, gaze, mix, Morph, pulse, span, TAU } from './ngo_khung';
import { curl, hold, planted, trailing } from './ngo_nguoi';
import { singing, type Voice } from '../mouth';
import { MuiFx } from './mui_fx';
import { HOOF, muiModel } from './mui_hinh';
import { MuiPhim, type Limb } from './mui_phim';

/**
 * Dáng. `up`: 0 chống bốn chi, 1 đứng thẳng. Rìu trong hệ thân: tâm cán (ax, ay, az), `tilt` ngả quanh trục ngang (0 dựng lưỡi lên, âm: chúi ra trước),
 * `lean` nghiêng trái phải, `twist` xoay lưỡi quanh cán, `gR`, `gL` chỗ nắm trên cán, `hR`, `hL` tay có nắm không, `stow` đeo sau lưng.
 * `lx`…`rz`: tay không, lệch khỏi thế buông (hệ ngực); `dL`, `dR`: tay chống đất.
 */
const REST = { dy: 0, dz: 0, pitch: 0, roll: 0, yaw: 0, look: 0, up: 0, neck: 0, head: 0, jaw: .247, ear: 0, beard: 0, open: 0, rage: 0, splay: 0, frost: 0, ax: 0.1, ay: 3.35, az: -1.55, tilt: -0.2, lean: 0.62, twist: 0, gR: -0.95, gL: 0.35, hR: 1, hL: 1, stow: 0, lx: 0, ly: 0, lz: 0, rx: 0, ry: 0, rz: 0, dL: 0, dR: 0, fist: 0.25, fort: 1, down: 0 };
/** Nửa bề rộng, cao, dày của đầu rìu và độ lệch tâm theo chiều cán (hệ trục xương axe2). */
const BLADE = { x: 1.93, y: 1.55, z: 0.37, mid: 0.5 };
const _bp = new THREE.Vector3(), _bq = new THREE.Quaternion();
const _g = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), _pole = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _s = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** Mùi · Băng Sơn Hộ Pháp. Pha 1 chống bốn chi húc sừng, pha 2 đứng dậy nhổ rìu, pha 3 cắm rìu, thành băng mọc sau lưng. */
export const view = (): BossView => {
  const { rig, arms, legs, mats, m } = muiModel(), B = rig.b, q = { ...REST }, to = { ...REST }, beat = new Beat(), morph = new Morph();
  const fx = new MuiFx(rig), film = new MuiPhim(), tipped = new THREE.Quaternion();
  const gait = new Gait([{ x: -1.5, z: -2.0, walk: 0.25, run: 0.5 }, { x: 1.5, z: -2.0, walk: 0.75, run: 0.62 }, { x: -0.85, z: 0.18, walk: 0, run: 0 }, { x: 0.85, z: 0.18, walk: 0.5, run: 0.14 }], { walk: 1.45, dash: 2.6, lift: 0.36, leap: 0.6, duty: 0.64, fly: 0.36, v0: 5, v1: 10, arm: 1.6 });
  let dark = 0, melt = 0, broke = 9, had = false;
  const reset = () => { Object.assign(q, REST); q.up = -1; gait.reset(); fx.reset(); morph.reset(); dark = melt = 0; broke = 9; had = false; };
  /** Chỗ cổ tay hay cổ chân của một chi trong phim: `o` lệch khỏi chỗ chạm đất, xoay theo thân khi cả thân đang chúi. */
  const carried = (l: Limb, o: THREE.Vector3) => { o.add(l.p); if (l.rel > 0) o.sub(B.body.position).applyQuaternion(_r.identity().slerp(tipped, l.rel)).add(B.body.position); };
  function update(b: BossPose, t: number, dt: number, _floorAt?: unknown, voice?: Voice | null) {
    morph.read(b.phase, dt); beat.read(b, t); Object.assign(to, REST);
    const st = b.state, a = beat.act, w = beat.wind, h = beat.hit, el = beat.el, p2 = morph.k[1], p3 = morph.k[2], dead = st === 'dead', weak = b.weak !== null && !dead, stand = b.phase > 0 ? 1 : 0; const play = st === 'intro'; let x = b.x, y = b.y, z = b.z, face = b.yaw, rate = 6;
    to.up = stand; to.stow = 1 - stand; to.hR = to.hL = stand; to.look = gaze(b, x, z, b.yaw, 0.85); const s1 = Math.sin(t * 0.8);
    if (b.phase > 1) { to.ax = 2.35; to.ay = 2.5; to.az = -1.0; to.tilt = -0.04; to.lean = -0.05; to.gR = 0.55; to.hL = 0; to.lx = -0.15; to.ly = 0.75; to.lz = -0.7; to.fist = 0.4; to.pitch = 0.04; }
    // Thế thủ cầm chéo, hạ lưỡi xuống dưới đầu gối để lộ mặt và vai. Dùng cho mọi lúc không ra chiêu rìu (nghỉ, chọn, ngắm, đòn X Y), không riêng
    // `ready`: trạng thái đó chỉ có lúc vừa ra mắt và vừa đổi pha, còn lại rìu mà đứng thẳng thì lưỡi cắm vào mặt.
    const guard = stand > 0 && (a ? a === 'X' || a === 'Y' : st === 'ready' || st === 'select' || st === 'track' || st === 'recover');
    if(b.phase===1 && (guard || (st==='shift' && el>=1.3))){
      to.ax=-.139; to.ay=3.094; to.az=-1.74; to.lean=2.187; to.tilt=.349;
      to.gR=-1.065; to.gL=.718; to.pitch=-.053; to.head=-.212;
    }
    if(b.phase===2 && guard){
      to.ax=2.564; to.ay=2.596; to.az=-1.214; to.lean=-.214; to.tilt=-.135;
      to.az-=clamp((2.5-q.ax)/1.5); to.head=-.191; to.ly=1.09; to.lz=-1.11; to.fist=.229;
    }
    if (play) { film.pose(b, to); x = film.x; y = film.y; z = film.z; face = film.yaw; rate = film.rate;   // phim ra mắt: xem mui_phim.ts
    } else if (beat.on || a) {
      const pre = h < 0, act = beat.on;
      if (a === 'A' || a === 'D') {   // Húc: cúi rạp chĩa sừng; A cắm sừng xuống sàn, D hất ngược lên
        const k = pre ? ease(w * 1.5) : 1 - span(h, 0.45, 0.95), toss = a === 'D' && !pre; to.look *= 0.5; rate = pre ? 6 : 24; to.ear = -0.7 * k; to.rage = k; to.jaw = 0.1 + 0.25 * k;
        if (pre) { to.neck = 0.25 * bump(w, 0, 0.2, 0.3, 0.5) - 0.3 * span(w, 0.35, 0.7); to.head = -0.5 * span(w, 0.35, 0.75); to.dy = -0.3 * k; to.dz = 0.45 * span(w, 0.4, 0.9); to.pitch = 0.1 * k; } else { to.neck = toss ? 0.62 * k : -0.5 * k; to.head = toss ? 0.55 * k : -0.62 * k; to.dz = -0.55 * k; to.dy = -0.35 * k; to.pitch = toss ? 0.12 * k : -0.12 * k; to.jaw = 0.55 * k; }
        if (stand) { to.up = mix(1, 0.3, k); to.hL = 0; to.dL = k > 0.4 ? 1 : 0; to.ax = 2.6; to.ay = 2.0; to.az = 0.1; to.tilt = 1.0; to.lean = -0.2; to.gR = 0.3; to.neck *= 0.8; }
      } else if (a === 'B') {   // Giơ rìu gọi mưa tinh thạch: mỗi nhịp giật rìu xuống
        const k = act ? (pre ? ease(w * 1.5) : 1) : 1 - span(h, 0.5, 1.0), jerk = pre ? 0 : 1 - span(h, 0.12, 0.5); rate = pre ? 6 : 26; to.ax = 2.5; to.ay = mix(3.4, 6.35, k) - 1.5 * jerk; to.az = -0.7; to.tilt = 0.12 * k - 0.4 * jerk; to.lean = -0.12; to.gR = -0.75; to.hL = 0; to.lx = -0.5 * k; to.ly = 2.7 * k - 0.6 * jerk; to.lz = -0.6; to.fist = 0.02; to.head = 0.45 * k; to.neck = 0.2 * k - 0.15 * jerk; to.jaw = 0.12 + 0.6 * k; to.pitch = 0.09 * k - 0.14 * jerk; to.rage = k; to.dy = -0.15 * jerk; to.look *= 0.4;
      } else if (a === 'E') {   // Rìu bổ thác: vung hai tay qua vai phải (sát đầu mà không chém vào sừng) rồi chẻ thẳng xuống
        to.look *= 0.3; const k = pre ? ease(w * 1.35) : 1 - span(h, 0.55, 1.1); to.lean = 0; to.gR = -1.75; to.gL = -0.7; to.rage = k; to.twist = (Math.PI / 2) * (pre ? span(k, 0.65, 0.95) : k);
        if (pre) { const out = Math.sin(Math.PI * Math.min(1, k * 1.1)); to.ax = mix(b.phase > 1 ? 2.56 : -.14, 1.45, Math.min(1, k * 1.5)); to.ay = mix(b.phase > 1 ? 2.6 : 3.09, 7.0, k); to.az = mix(-1.6, 0.35, k) - 2.5 * out; to.lean = mix(b.phase > 1 ? -.21 : 2.19, 0, Math.min(1, k * 1.6)); to.gR = mix(-1.07, -1.75, k); to.gL = mix(.4, -.7, k); to.hL = b.phase > 1 ? k : 1; to.tilt = mix(-0.45, 1, span(k, 0.6, 1)); to.pitch = 0.17 * k; to.dy = -0.12 * k; to.head = -0.1; to.jaw = 0.1 + 0.25 * w; to.dz = 0.15 * k; } else { rate = h < 0.4 ? 26 : 7; to.ax = 1.3 * (1 - span(h, 0.05, 0.22)); to.ay = mix(3.35, 1.6, k); to.az = mix(-1.5, -2.95, k); to.tilt = mix(-0.2, -1.85, k); to.pitch = -0.5 * k; to.dy = -0.6 * k; to.dz = -0.3 * k; to.neck = 0.25 * k; to.jaw = 0.65 * k; to.head = 0.15 * k; }
      } else if (a === 'C') {   // Đỉnh tuyết: chống rìu trước mặt, râu phủ sương, rồi bung tay xả bão
        const k = pre ? ease(w * 5) : 1 - span(h, 0.6, 1.2); to.look *= 0.15; to.frost = pre ? w : 1 - span(h, 0.2, 0.8); to.rage = pre ? w : 1; to.ax = 0; to.ay = mix(2.5, 2.35, k); to.az = -2.05; to.tilt = -0.3; to.lean = 0; to.gR = 0.42; to.gL = -0.1; to.hL = 1; rate = pre ? 5 : 20;
        if (pre) { to.pitch = -0.1 + 0.015 * Math.sin(t * 30) * w; to.neck = 0; to.head = 0.05; to.dy = -0.25 - 0.1 * w; to.jaw = 0.08 + 0.12 * w; to.splay = 0.5; } else { to.hL = 0; to.lx = -1.1 * k; to.ly = 2.2 * k; to.lz = -0.4; to.fist = 0; to.pitch = 0.16 * k; to.head = 0.45 * k; to.jaw = 0.75 * k; to.splay = 0.5; }
      } else if (a === 'F') {   // Băng thành sụp: ba tháp nứt, bắn khỏi lưng, rồi nện rìu gọi rơi
        const k = pre ? ease(w * 1.4) : 1 - span(h, 0.5, 1.0); to.fort = pre ? 1 - span(w, 0.3, 0.9) : span(h, 1.2, 2.2); to.rage = k; to.look *= 0.4; to.lean = -0.05; to.hL = 0; rate = pre ? 6 : 24;
        if (pre) { to.ax = 2.55; to.ay = mix(2.5, 4.6, k); to.az = -1.2; to.gR = -0.4; to.pitch = 0.12 * k + 0.02 * Math.sin(t * 34) * k; to.ly = 2.2 * k; to.lx = -0.6 * k; to.fist = 0.9; to.head = 0.35 * k; to.jaw = 0.5 * k; } else { to.ax = 2.65; to.ay = 2.2; to.az = -1.7; to.gR = 0.2; to.pitch = -0.28 * k; to.dy = -0.5 * k; to.ly = -0.9 * k; to.lz = -0.9 * k; to.fist = 1; to.jaw = 0.6 * k; to.neck = 0.2 * k; }
      } else if (a === 'X') { const k = pre ? w : 1 - span(h, 0.2, 0.6); rate = pre ? 8 : 24; to.hL = 0; if (stand) { to.lx = pre ? -0.7 * k : 1.7 * k; to.ly = pre ? 1.4 * k : 0.6 * k; to.lz = pre ? 0.9 * k : -1.6 * k; to.yaw = pre ? 0.35 * k : -0.4 * k; } else { to.neck = pre ? -0.25 * k : 0.5 * k; to.head = pre ? -0.3 * k : 0.4 * k; to.dz = pre ? 0.3 * k : -0.5 * k; } to.fist = 0.3; to.jaw = 0.4 * k; }
      else if (a === 'Y') { const k = pre ? w : 1 - span(h, 0.2, 0.7); rate = pre ? 7 : 22; to.up = 1; to.hL = 0; to.lx = -0.2; to.ly = (pre ? 2.6 : 1.6) * k; to.lz = pre ? 1.1 * k : -1.9 * k; to.fist = pre ? 0.8 : 0; to.yaw = pre ? 0.3 * k : -0.35 * k; to.pitch = pre ? 0.1 * k : -0.2 * k; if (!stand) to.up = 0.8 * k; }
    } else if (st === 'solve') {
      const s = Math.sin(t * 5.4), v = Math.sin(t * 2.7); rate = 9; to.ear = -0.4; to.splay = 1; to.jaw = 0.3 + 0.15 * s; to.look = 0.4 * v;
      if (b.phase === 0) { to.dy = -0.4 + 0.1 * Math.abs(s); to.roll = 0.09 * v; to.neck = -0.1 + 0.28 * s; to.head = -0.1 - 0.2 * s; }
      else { to.lean = 0; to.gR = -1.2 + 0.1 * s; to.gL = -0.3 + 0.1 * s; to.ax = 0; to.ay = 1.65 + 0.1 * s; to.az = -2.7; to.tilt = -1.8 + 0.07 * s; to.twist = Math.PI / 2; to.pitch = -0.3 + 0.16 * s; to.dy = -0.55; to.dz = 0.15 * s; to.neck = 0.2; to.hL = 1; }
    } else if (st === 'exposed') {
      const jerk = 1 - span(el, 0, 0.4), s = Math.sin(t * 2.9); to.open = 1; to.look *= 0.2; rate = 8; to.ear = -0.6; to.splay = 0.6;
      if (b.phase === 0) { to.dy = -0.72 + 0.03 * s; to.dz = 0.25; to.look = 0.62; to.neck = 0.05 + 0.03 * s + 0.4 * jerk; to.head = -0.02; to.roll = -0.1; to.jaw = 0.32 + 0.08 * s; }
      else if (b.phase === 1) { to.dy = -1.15 + 0.03 * s; to.pitch = -0.34 + 0.4 * jerk; to.yaw = 0.3; to.look = 0.75; to.ax = -2.3; to.ay = 2.35; to.az = -1.6; to.tilt = 0; to.lean = 0.34; to.twist = Math.PI / 2; to.hR = 0; to.dR = 1; to.gL = 0.2; to.neck = -0.1; to.head = -0.1; to.jaw = 0.3 + 0.06 * s; }
      else { to.dy = -0.95 + 0.03 * s; to.pitch = 0.08 + 0.12 * jerk; to.ax = 2.75; to.lean = -0.2; to.ay = 2.4; to.az = -0.7; to.gR = -0.3; to.lx = -0.8; to.ly = -0.2; to.lz = 0.2; to.fist = 0.1; to.beard = 1; to.neck = 0.28 + 0.04 * s; to.head = 0.42; to.jaw = 0.5; to.splay = 1; }
    } else if (st === 'shift') {
      const k = bump(el, 0.3, 0.75, 1.45, 1.9), s = Math.sin(el * 34) * 0.03 * k; to.roll = s; to.rage = k; to.jaw = 0.08 + 0.65 * k; to.head = 0.4 * k; to.neck = 0.15 * k; rate = 6;
      if (b.phase === 1) { to.up = span(el, 0.15, 0.8); to.stow = 1 - span(el, 0.75, 1.15); to.hL = span(el, 1.25, 1.6); to.hR = span(el, 0.5, 0.8); to.ly = 1.6 * k; to.lx = -0.5 * k; to.gR = -0.4; if (el < 1.3) { to.ax = 2.2; to.ay = 5.4; to.az = -0.3; to.lean = -0.1; to.tilt = 0.1; } } else { to.ax = 2.5; to.az = -1.7; to.lean = 0; to.tilt = 0; to.ay = 2.5 + 2.4 * bump(el, 0, 0.35, 0.5, 0.62); to.gR = 0.3; to.hL = 0; to.lx = -0.6 * k; to.ly = 1.5 * k; to.lz = -0.4; to.fist = 0.1; to.dy = -0.35 * k; to.pitch = -0.1 * k; to.head = 0.5 * span(el, 0.9, 1.2) * k; to.splay = 0.8 * k; }
    } else if (dead) {   // Rìu gãy từ cán, quỵ gối, đổ sấp, sừng tan thành nước
      const back = bump(el, 0, 0.35, 0.6, 1.0), knee = span(el, 0.7, 1.35), fall = span(el, 1.45, 2.25); rate = 9; to.look = 0; to.ax = 1.9; to.ay = 2.6 - 0.5 * fall; to.az = -1.5; to.tilt = -0.02 - 1.35 * fall; to.lean = -0.05 - 0.4 * fall; to.gR = 0.1; to.hR = 1 - span(el, 0.95, 1.2); to.hL = 0; to.pitch = 0.2 * back - 0.12 * fall; to.up = 1 - fall; to.dy = -1.15 * knee - 0.55 * fall; to.dz = -0.25 * fall; to.jaw = 0.65 * back + 0.2; to.neck = 0.25 * back - 0.2 * fall; to.head = 0.3 * back + 0.5 * fall; to.ear = -0.7; to.dL = to.dR = fall; to.down = fall; to.splay = 0.5 + 0.7 * fall; to.lx = -0.6 * back; to.ly = 1.2 * back; to.fist = 0.1; to.fort = 1 - span(el, 1.24, 2.427); to.beard = 0.4 * fall; to.rage = back;
    } else { const c = (t * 0.16) % 1; to.jaw += 0.22 * bump(c, 0.3, 0.33, 0.38, 0.44); to.head += 0.05 * s1 + 0.12 * bump(c, 0.3, 0.33, 0.36, 0.42); to.ear = 0.5 * bump(c, 0.6, 0.62, 0.63, 0.66) + 0.5 * bump(c, 0.68, 0.7, 0.71, 0.74); if (!stand) to.neck = -0.06 * s1; }
    if (st==='ready' && !stand) { to.head-=.079; to.neck-=.095; to.jaw+=.047; }
    const mk = craft(b);
    if (mk) {   // Gọi băng: ngửa đầu lấy đà rồi dậm mạnh xuống sàn (pha sau thì nện rìu), sương chạy ngầm tới chỗ băng mọc
      const u = mk.t, k = span(u, -0.45, -0.05) * (1 - span(u, 0, 0.1)), hit = span(u, 0, 0.1) * (1 - span(u, 0.5, 0.95)); rate = u > 0 && u < 0.3 ? 28 : 9; to.rage = Math.max(k, hit); to.ear = -0.6 * to.rage; to.frost = to.rage; to.jaw = 0.12 + 0.3 * k + 0.45 * hit; to.head += 0.4 * k - 0.5 * hit; to.neck += 0.3 * k - 0.45 * hit; to.dy += 0.1 * k - 0.35 * hit; to.pitch += 0.13 * k - 0.12 * hit; to.dz -= 0.35 * hit;
      if (stand && k + hit > 0.02) { to.ax = 2.5; to.ay = mix(mix(3.1, 5.9, k), 2.7, hit); to.az = -0.9; to.tilt = 0.1 * k - 0.35 * hit; to.lean = -0.12; to.gR = -0.75; to.hL = 0; to.lx = -0.4 * k; to.ly = 1.6 * k + 0.6; to.lz = -0.6; to.fist = 0.1; }
    }
    // Thế thủ pha 2 chúc lưỡi sang trái. Từ đó giơ rìu bên phải (chiêu B, hóa pha 3) hay ngược lại thì lưỡi vòng xuống dưới rồi ra ngoài, không quét ngang mặt.
    if (b.phase > 0) {
      const spin = (a === 'B' || st === 'shift') && to.lean < 1.5;
      if (spin && q.lean > 1.2) to.lean += TAU;
      else if (st === 'shift' && to.lean > 1.5 && q.lean < 0.6) q.lean += TAU;
      else if (!spin && to.lean < 1.5 && q.lean > Math.PI) q.lean -= TAU;
    }
    if (weak) to.open = 1; if (q.up < 0) { Object.assign(q, to); } // khung đầu: vào thẳng thế đứng của pha
    chase(q, to, rate, dt); if (dead) { dark = damp(dark, span(el, 1.6, 3.4), 6, dt); melt = damp(melt, span(el, 1.9, 3.6), 6, dt); } const live = 1 - dark, quad = 1 - clamp(q.up);

    for (const i of [0, 1]) { const k = i ? 1 : -1, f = gait.feet[i], g = gait.feet[i + 2]; f.x = k * (1.5 + 0.4 * q.splay + 0.35 * q.down); f.z = -2.1 + 0.15 * q.splay - 0.35 * q.down; g.x = k * (0.85 + 0.28 * q.splay); g.z = 0.18 + 1.0 * quad - 0.35 * q.down; }
    if (play && film.held) gait.reset(); gait.update(x, y, z, face, dt); const run = gait.run, move = gait.move, ph = gait.clock * TAU, br = Math.sin(t * 1.7), sway = move * Math.sin(ph);
    rig.root.position.set(x, y, z); rig.root.rotation.y = face;
    rig.set('body', q.pitch - 0.98 * quad + 0.1 * run * Math.sin(ph + 0.9), q.yaw * 0.6 + 0.06 * sway, q.roll + 0.05 * sway * (0.5 + 0.5 * clamp(q.up)) - gait.spin * 0.05, 0.05 * sway, q.dy - 0.32 * quad + move * 0.07 * Math.cos(ph * 2) + 0.02 * br, q.dz + 0.92 * quad);
    if (play) { tipped.setFromEuler(_e.set(film.tip, 0, 0, 'YXZ')); B.body.quaternion.premultiply(tipped); }
    rig.set('chest', -0.14 * quad + 0.02 * br, q.yaw * 0.5 - 0.1 * sway * clamp(q.up) + q.look * 0.12, 0); B.chest.scale.setScalar(1 + 0.012 * br);
    rig.set('neck', q.neck * 0.6 + 0.5 * quad - 0.35 * q.pitch, q.look * 0.45, 0); rig.set('head', q.head + q.neck * 0.4 + 0.42 * quad - 0.35 * q.pitch + 0.03 * br, q.look * 0.5, q.open * (b.phase === 0 ? -0.12 : 0)); q.jaw = singing(b.kind, q.jaw, voice); rig.set('jaw', -q.jaw);
    const steel=span(p2,.109,.766), crown=span(p3,.179,.831);
    m.armor.visible=steel>.001; m.royal.visible=crown>.001;
    B.diadem.scale.setScalar(Math.max(.001,crown*(1-melt)));
    const hang = -(q.pitch - 1.12 * quad) * 0.75; for (const [n, k] of [['L', -1], ['R', 1]] as const) {
      const wind=Math.sin(t*2.57+k)*.123+.2*move;
      B['mantle'+n].scale.setScalar(Math.max(.001,steel));
      B['bracer'+n].scale.setScalar(Math.max(.001,steel));
      B['skirt'+n].scale.setScalar(Math.max(.001,steel));
      B['boot'+n].scale.setScalar(Math.max(.001,steel));
      B['wing'+n].scale.setScalar(Math.max(.001,crown*(1-.67*q.down)));
      B['lapel'+n].scale.setScalar(Math.max(.001,crown*(1-.913*q.open)));
      const robe=B['robe'+n];
      robe.scale.setScalar(Math.max(.001,crown));
      robe.rotation.set(-.09-wind+.39*q.down,k*wind,k*(.136+.162*sway));
      robe.scale.y*=1-.63*q.down;
      B['ear' + n].rotation.set(0.1 * Math.sin(t * 2.3 + k), k * 0.25 * q.ear, k * (0.35 * q.ear + 0.06 * Math.sin(t * 1.9 + k)));
      rig.set('beard' + n, -(q.head * 0.8 + q.neck * 0.7 + 0.1 * quad) * 0.8 + q.jaw * 0.7 - 0.05 * Math.sin(t * 1.8), 0, k * (0.95 * q.beard + 0.05 * Math.sin(t * 2.1 + k)));
      rig.set('flap' + n, hang * 0.75 + 0.1 * Math.sin(t * 1.9 + k) + 0.25 * sway * k, 0, k * 0.05); const g = q.open * (b.phase === 2 ? 1 : 0); rig.set('gate' + n, 0, -k * 2.0 * g, 0, k * 0.12 * g, 0.03 * g, -0.27); rig.set('seal', 0, 0, 0, 0, 0, -0.27);
      const o = q.open * (b.phase === 1 ? 1 : 0); rig.set('cap' + n, 0, k * -2.0 * o, 0, k * 0.12 * o, 0, 0); rig.set('pad' + n, 0, 0, k * (0.05 * br + 0.16 * clamp(q.ly * (k < 0 ? 0.4 : 0))));
      if(k>0) {
        const lift=q.open*(b.phase===1?1:0);
        B.padR.scale.setScalar(1-.634*lift);
        rig.set('padR',.128*lift,.61*lift,-.44*lift,.65*lift,-.447*lift,.43*lift);
      }
      const hornSize=(.829+.189*steel+.069*crown)*(1-melt);
      B['horn'+n].scale.setScalar(Math.max(.001,hornSize));
    }
    rig.set('cape0', 0.1 + 0.08 * Math.sin(t * 1.5) + 0.12 * move, 0, 0.03 * Math.sin(t * 1.1)); rig.set('cape1', 0.1 * Math.sin(t * 1.5 - 0.8) + 0.15 * move + 0.25 * quad, 0, 0.05 * Math.sin(t * 1.2 - 0.6)); rig.set('cape2', 0.14 * Math.sin(t * 1.5 - 1.6) + 0.1 * move + 0.4 * quad, 0, 0.06 * Math.sin(t * 1.2 - 1.2));
    const g0 = q.open * (b.phase === 0 ? 1 : 0); B.hornC.scale.setScalar(b.phase === 0 ? .001+.999*g0 : .001); B.seal.scale.setScalar(b.phase === 2 ? 1 : 0.001); rig.set('guardA', 1.7 * g0, 0, 0, 0.1 * g0, 0.12 * g0, 0); rig.set('guardB', -1.7 * g0, 0, 0, 0.1 * g0, -0.12 * g0, 0);
    B.crys.scale.setScalar(Math.max(.001,steel*(1-crown))); for (const n of ['capL', 'capR']) B[n].scale.setScalar(Math.max(.001,steel*(1-crown))); B.frost.scale.setScalar(Math.max(0.001, q.frost));
    // Thành băng: trồi từng tháp khi vào pha 3, vỡ bắn lên ở chiêu F rồi mọc lại
    for (let i = 0; i < 3; i++) { const o = B['tower' + i], r = o.userData.rest as THREE.Vector3, g = clamp(p3 * 2.2 - 0.35 - i * 0.3), pop = ease(g) * (1 + 0.35 * Math.sin(g * Math.PI)), f = 1 - clamp(q.fort), u = clamp(f * 1.5 - i * 0.12), launched = a === 'F' && h < 0; const fly = launched ? ease(u) : 0; o.position.set(r.x * (1 + 0.6 * fly), r.y + 6.5 * fly * fly + (u > 0 && u < 0.3 ? 0.04 * Math.sin(t * 60 + i) : 0), r.z + 0.6 * fly); o.rotation.set(0.6 * fly, 0, (i - 1) * -0.5 * fly); o.scale.setScalar(Math.max(0.001, pop * (launched ? 1 - ease((u - 0.72) / 0.28) : 1 - f))); }
    // Mặt nạ băng (chốt k1)
    const k1 = b.locks.k1; if (k1 === 'lit') { had = true; broke = 9; } else if (had && broke > 5) { broke = 0; had = false; } if (broke < 5) broke += dt; const vis = k1 === 'lit' ? 1 : broke < 0.9 ? 1 : 0; m.mask.visible = vis > 0; B.mask.scale.setScalar(k1 === 'lit' ? 1 + 0.015 * Math.sin(t * 8) : 1); for (let i = 0; i < 3; i++) { const f = broke < 5 ? broke : 0, k = [-1, 1, 0.2][i]; rig.set('mask' + i, f * 5 * k, f * 3, f * 4 * k, k * 2.6 * f, 1.4 * f - 5.5 * f * f, -1.4 * f); B['mask' + i].scale.setScalar(Math.max(0.001, 1 - ease((f - 0.45) / 0.45))); }
    rig.solve();

    // Rìu: đặt trong hệ thân, hai tay bám theo cán; pha 1 đeo chéo sau lưng
    const ax = B.axe; ax.scale.setScalar(Math.max(.001,span(p2,.314,.514))); ax.position.set(q.ax, q.ay + 0.025 * br, q.az); ax.quaternion.setFromEuler(_e.set(q.tilt, 0, q.lean, 'YXZ')).multiply(_r.setFromEuler(_e.set(0, q.twist, 0, 'YXZ'))); if (q.stow > 0.002) { _w.set(0.25, 3.75, 1.42); rig.carry('chest', _w, _w); ax.position.lerp(_w, ease(q.stow)); rig.quat('chest', _q).multiply(_r.setFromEuler(_e.set(-0.08, 0, 0.78, 'YXZ'))); ax.quaternion.slerp(_q, ease(q.stow)); }
    const c2 = B.axe2, r2 = c2.userData.rest as THREE.Vector3; c2.position.copy(r2); c2.quaternion.identity();
    if (dead) {
      // Cán: đứng một mình rồi đổ, đuôi cán không đâm xuống nền.
      const lay = ease(clamp((el - 1.3) / 0.5)), crack = clamp((el - 0.55) / 0.6), topple = ease(clamp((el - 1.13) / 0.45));
      ax.quaternion.setFromEuler(_e.set(-0.02 - 1.551 * lay, 0, -0.05, 'YXZ')); _u.set(0, 1, 0).applyQuaternion(ax.quaternion);
      ax.position.set(q.ax, Math.max(mix(q.ay, 0.16, lay), 2.59 * _u.y + 0.16 * lay), q.az - 0.6 * lay);
      // Đầu rìu: gãy, rơi chạm đất bằng mép lưỡi rồi đổ nằm phẳng. Tính theo trục thân boss để biết mép thấp nhất, không lún xuống nền.
      _bp.copy(r2).applyQuaternion(ax.quaternion).add(ax.position); _bp.x += 1.1 * crack; _bp.y -= 3.6 * crack * crack; _bp.z -= 0.5 * crack;
      _bq.copy(ax.quaternion).multiply(_r.setFromEuler(_e.set(0, 0.3 * crack, -1.55 * ease(crack), 'YXZ')));
      if (topple > 0) { _bp.lerp(_w.set(q.ax + 0.7, 0.28, q.az - 2.6), topple); _bq.slerp(_r.setFromEuler(_e.set(-1.546, 0.5, 0, 'YXZ')), topple); }
      _w.set(0, 1, 0).applyQuaternion(_r.copy(_bq).invert()); _bp.y = Math.max(_bp.y, Math.hypot(BLADE.x * _w.x, BLADE.y * _w.y, BLADE.z * _w.z) - BLADE.mid * _w.y);
      _r.copy(ax.quaternion).invert(); c2.position.copy(_bp).sub(ax.position).applyQuaternion(_r); c2.quaternion.copy(_bq).premultiply(_r);
    }

    _u.set(0, 1, 0).applyQuaternion(ax.quaternion);
    for (let i = 0; i < 2; i++) {
      const l = arms[i], k = i ? 1 : -1, f = gait.feet[i], g = clamp(Math.max(quad * (1 - clamp(i ? q.ry : q.ly)), i ? q.dR : q.dL)), foot = l.foot; _w.set(k * 2.2 + (i ? q.rx : q.lx), 2.85 + (i ? q.ry : q.ly), -0.6 + (i ? q.rz : q.lz) - 0.35 * sway * k * clamp(q.up)); rig.carry('chest', _w, _g);
      const tip = 0.5 + 0.7 * clamp(f.lift * 1.5); _a.set(f.out.x, f.out.y + 0.52 + (play ? film.footing(f.pos.x, f.pos.z) : 0), f.out.z + 0.42); if (q.down > 0.01) _a.y -= 0.22 * q.down; _g.lerp(_a, ease(g)); _pole.set(k * 0.75, -0.15, 0.7);
      const own = play && film.feet[i].k > 0 ? film.feet[i] : null, flat = own ? mix(ease(g), own.flat, own.k) : ease(g); if (own) { carried(own, _a.set(0, 0.52, 0.42)); _g.lerp(_a, own.k); if (own.rel > 0) _pole.applyQuaternion(_r.identity().slerp(tipped, own.rel * own.k)); }
      l.reach(_g, 0, _pole); trailing(l, _f.set(-k * 0.35, 0, -1), _q); _q.slerp(planted(k, tip - 0.35 * q.down, 0.18, _s), flat); const ho = clamp(i ? q.hR : q.hL) * (1 - ease(g));
      if (ho > 0.01) { const y = i ? q.gR : q.gL; _a.copy(ax.position).addScaledVector(_u, y); _f.copy(_u); _s.copy(_q); hold(l, k, 1.12, _a, _f, _pole, ease(ho), _g, _s); } else foot.quaternion.copy(_q);
      curl(rig, l, k, mix(mix(q.fist, -0.18, flat), 0.92, ho));
    }
    for (let i = 0; i < 2; i++) { const l = legs[i], f = gait.feet[i + 2], k = i ? 1 : -1; _g.set(f.out.x, f.out.y + HOOF + (play ? film.footing(f.pos.x, f.pos.z) : 0), f.out.z); _pole.set(k * (0.25 + 0.3 * q.splay), 0, -1); l.foot.quaternion.setFromEuler(_e.set(-0.9 * clamp(f.lift / 0.7) - 0.3 * clamp(f.lift * 3), -k * 0.2 * q.splay, 0, 'YXZ'));
      const own = play && film.feet[i + 2].k > 0 ? film.feet[i + 2] : null; if (own) { carried(own, _a.set(0, HOOF, 0)); _g.lerp(_a, own.k); _r.identity().slerp(tipped, own.rel * own.k); _pole.applyQuaternion(_r); l.foot.quaternion.slerp(_q.setFromEuler(_e.set(own.toe, 0, 0, 'YXZ')).premultiply(_r), own.k); }
      l.reach(_g, clamp(f.lift) * 0.5, _pole); }
    B.pool.scale.set(Math.max(0.001, melt), 1, Math.max(0.001, melt)); m.fort.visible = m.wall.visible = p3 > 0.01 || dead;

    rig.solve();
    fx.update(t,play?film.blow:0,dead?el:-1,ax.scale.x,crown,live,clamp(q.rage),q.open);
    pulse(mats.weak, weak ? clamp(q.open * 1.2) : 0, t, 0.3 * live + 0.15 * q.rage * live); mats.vein.color.setHex(0x56caff).multiplyScalar((0.55 + 0.35 * p2 + 0.35 * p3 + 0.9 * clamp(q.rage) + 0.12 * br) * mix(1, 0.05, dark)); setGlow(mats.eyes, (1.7 + 0.8 * clamp(q.rage)) * mix(1, 0.05, dark)); mats.ice.emissiveIntensity = (0.4 + 0.12 * p3 + 0.55 * clamp(q.rage)) * mix(1, 0.1, dark);
  }
  reset();
  return { root: rig.root, update, reset, mouth: (o) => rig.root.localToWorld(rig.carry('head', _w.set(0, 5.4, -2.5), o)) };
};
