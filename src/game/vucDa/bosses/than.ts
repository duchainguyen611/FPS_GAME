
import * as THREE from 'three';
import { singing, type Voice } from '../mouth';
import { setGlow } from '../sculpt';
import { craft, type BossPose, type BossView } from '../zodiac';
import { Beat, bump, chase, clamp, damp, ease, Gait, gaze, mix, Morph, pulse, span, TAU, wrap } from './ngo_khung';
import { curl, hold, trailing } from './ngo_nguoi';
import { drumPhase, RIP } from '../boast';
import { Rock } from '../films/rock';
import { ROCKS } from '../films/rockData';
import { Way } from '../films/way';
import { SpiritLimbs } from '../spirit';
import { ThanFx } from './than_fx';
import { LINKS, PALM, SEG, SOLE, thanModel } from './than_hinh';

/**
 * Dáng. `cr`: lom khom chống nắm đấm (pha 1) → 0 đứng thẳng; `air`: chân rời đất khi đu xích; `sit`: ngồi bệt lúc chết.
 * `hx, hy, hz`: đầu móc xích (hệ thân); `slack`: 0 xích căng thẳng, 1 thõng xuống đất rồi nằm; `gear`: tốc độ bánh răng ngực; `pil`: cỡ đôi cột đồng.
 */
const REST = { dy: 0, dz: 0, pitch: 0, roll: 0, yaw: 0, look: 0, cr: 0, neck: 0, head: 0, jaw: 0.18, open: 0, rage: 0, splay: 0, air: 0, sit: 0, hx: 2.7, hy: 0.16, hz: -0.5, slack: 1, gear: 1.1, fan: 0, spread: 0 };
/** Tay j (0…5: trước trái, trước phải, giữa trái, giữa phải, sau trái, sau phải): ra ngoài x, cao y, z (hệ ngực gốc), nắm, phần tính theo mặt đất. */
type Arms = Float32Array; const N = 5;
const _g = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _pole = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _s = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, -1);
/** Bàn tay có lòng quay về `n`, ngón chĩa về `f`. */
const palmTo = (k: number, n: THREE.Vector3, f: THREE.Vector3, out: THREE.Quaternion) => { _a.copy(n).multiplyScalar(-k).normalize(); _b.copy(f).negate(); _b.addScaledVector(_a, -_b.dot(_a)).normalize(); return out.setFromRotationMatrix(_m.makeBasis(_a, _b, _c.crossVectors(_a, _b))); };

/** Phim ra mắt: giờ rời nóc cầu; cao độ bàn chân trên nóc cầu băng tải ở vách trái và ở chỗ phóng (xem `overpass` trong world/kheVong/props.ts); rơi nhanh bằng chừng này m/giây². */
const LEAP = .74, G = 18;
/** Sườn núi bên trái và nóc cầu băng tải, đo thật; `END`: khựng lại ở đâu so với chỗ đứng cuối (phải, sâu vào). */
const END = [-11.4, -5] as const, TOP = new Rock(ROCKS.than), SPOT = new Way([{ t: 0, x: 24, y: 30, h: 0 }], TOP), roofAt = (X: number) => TOP.ride(24 + X, 30 + END[1], 0.9), roof0 = roofAt(END[0]);
/** Thân · Lục Tý Hầu Vương. Pha 1 hai tay và xích móc, pha 2 mở cặp tay giữa nâng quặng, pha 3 đủ sáu tay, đôi cột đồng và bánh răng ngực. */
export const view = (): BossView => {
  const { rig, arms, legs, mats, m } = thanModel(), B = rig.b, q = { ...REST }, to = { ...REST }, beat = new Beat(), morph = new Morph(), cur: Arms = new Float32Array(6 * N), goal: Arms = new Float32Array(6 * N);
  const fx = new ThanFx(rig.root), spirit = new SpiritLimbs(rig.root, new Set(arms.slice(2).flatMap((l) => rig.list.filter((o) => { for (let q: THREE.Object3D | null = o; q; q = q.parent) if (l.names.includes(q.name)) return true; return false; }).map((o) => o.name))), 0x2a0d3a, 0xffb648);
  const gait = new Gait([{ x: -1.25, z: -1.95, walk: 0.25, run: 0.5 }, { x: 1.25, z: -1.95, walk: 0.75, run: 0.62 }, { x: -0.85, z: 0.1, walk: 0, run: 0 }, { x: 0.85, z: 0.1, walk: 0.5, run: 0.14 }], { walk: 1.5, dash: 2.6, lift: 0.36, leap: 0.6, duty: 0.62, fly: 0.36, v0: 5, v1: 10, arm: 1.5 });
  let dark = 0, fresh = true, spin = 0, turn = 0, t0 = -1; const rock = [0, 0, 0], thrown = [false, false, false], aim = [0, 1, 2].map(() => new THREE.Vector3()), seen = [false, false, false], pilS = [0, 0], hand = Array.from({ length: 6 }, () => new THREE.Vector3()), P = Array.from({ length: 25 }, () => new THREE.Vector3()), pc = [new THREE.Vector3(), new THREE.Vector3()], pd = [new THREE.Vector3(), new THREE.Vector3()];
  // Giữ thế thả cột gần nhất. Lúc bị hạ, hai cột có thể đã lăn xa hoặc đang nằm dưới đất.
  /** Lúc đứng nói: khuỷu từng tay chĩa về đâu, lòng bàn tay quay về đâu (hệ thân), và đang theo đó mấy phần. */ const bend = Array.from({ length: 6 }, () => new THREE.Vector3(0, -1, 0)), palm = Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, -1)); let held = 0;
  const releasePose = [0,1].map(() => ({ at: new THREE.Vector3(), rot: new THREE.Quaternion(), size: 0 }));
  const falling = [false,false];
  let lastPose = false;
  let from: BossPose | null = null, steep = 1; /* Chỗ đá nghiêng thì bàn chân hạ theo phía thấp để gót không hở. */ const under = (x: number, z: number) => { const c = SPOT.under(from!, x, z); let low = c; for (let n = 0; n < 8; n++) low = Math.min(low, SPOT.under(from!, x + 0.45 * Math.cos((n * Math.PI) / 4), z + 0.45 * Math.sin((n * Math.PI) / 4))); return c - 0.5 * Math.min(0.5, c - low) * steep; };
  const reset = () => { lastPose = false; gait.ground = null; falling.fill(false); Object.assign(q, REST); gait.reset(); morph.reset(); dark = spin = turn = 0; fresh = true; rock.fill(0); thrown.fill(false); seen.fill(false); pilS.fill(0); t0 = -1; };
  const A = (j: number, x: number, y: number, z: number, fist = 0.5, ground = 0) => { const o = j * N; goal[o] = x; goal[o + 1] = y; goal[o + 2] = z; goal[o + 3] = fist; goal[o + 4] = ground; };
  const both = (p: number, x: number, y: number, z: number, fist = 0.5, ground = 0) => { A(p * 2, x, y, z, fist, ground); A(p * 2 + 1, x, y, z, fist, ground); };
  function update(b: BossPose, t: number, dt: number, _floorAt?: unknown, voice?: Voice | null) {
    morph.read(b.phase, dt); beat.read(b, t); Object.assign(to, REST);
    const st = b.state, a = beat.act, w = beat.wind, h = beat.hit, el = beat.el, p2 = morph.k[1], p3 = morph.k[2], dead = st === 'dead', weak = b.weak !== null && !dead, ph0 = b.phase === 0; let x = b.x, z = b.z, y = b.y, rate = 7, hop = 0, face = 0, perch = 0, dashing = false, flyPil = -1, slam = -1;
    const s1 = Math.sin(t * 1.3), s2 = Math.sin(t * 0.9 + 1); to.look = gaze(b, x, z, b.yaw, 0.9);
    // Thế nghỉ từng pha
    const fold = (p: number) => both(p, 0.42 + (p - 1) * 0.1, 3.95 - (p - 1) * 0.5, 1.22, 0.45);
    fold(1); fold(2);
    if (ph0) {
      to.cr = 1;
      both(0, 1.25, .52, -1.95, .97, 1);
    } else if (b.phase === 1) {
      to.cr = .35;
      A(0, 1.37, 2.71 + .09*s1, -1.92, .98);
      A(1, 1.44, 2.43 - .08*s1, -1.67, .98);
      both(1, 2.47, 6.19 + .09*s2, .39, .16);
      to.jaw = .32 + .075*s1;
    } else {
      to.cr = .1;
      A(0, 2.46, 3.22+.11*s2, -1.25, .86);
      A(1, 2.34, 2.85-.1*s2, -1.08, .98);
      both(1, 3.11, 4.47+.13*s1, -.53, .54);
      A(4, 2.47, 6.18+.12*s2, .21, .95);
      A(5, 2.9, 5.58+.12*s1, .36, .95);
      to.head = -.075;
      to.jaw = .37 + .08*s1;
      to.fan = .113*s1;
      to.spread = !a && st === 'ready' ? 1 : 0;
    }
    if (st === 'intro') {
      // Phi trên nóc cầu băng tải từ vách trái, khựng ở mép nóc nhìn xuống, phóng chéo ra giữa sân rồi nện hai tay. X, Y: lệch khỏi chỗ đứng theo sân (phải, sâu vào).
      const i = b.introT, u = clamp((i + 3.5) / 2.6), fly = clamp((i - LEAP) / (2.48 - LEAP)), air = i > LEAP && i < 2.48, ts = (2.48 - LEAP) * fly;
      const X = i < LEAP ? mix(-54, END[0], 1 - (1 - u) ** 1.12) : END[0] * (1 - fly), Y = END[1] * (1 - fly), gaze = span(i, -.86, -.5) * (1 - span(i, .5, .8)), sink = bump(i, .38, .66, .7, .8);
      x += Math.sin(b.yaw) * Y - Math.cos(b.yaw) * X; z += Math.cos(b.yaw) * Y + Math.sin(b.yaw) * X;
      hop = i < LEAP ? roofAt(X) : air ? roof0 * (1 - fly) + G / 2 * ts * (2.48 - LEAP - ts) : 0;
      face = Math.PI / 2 * (1 - span(i, 1.25, 2.3)) * (1 - .05 * gaze); dashing = i < LEAP; perch = span(X, -27, -22);
      rate = 23;
      to.look = 0;
      if (i < 2.48) {
        const up = span(i, .74, 1.16) * (1 - span(i, 2.16, 2.46)), down = span(i, 2.2, 2.46);
        rate = i < .7 ? 9 : 15;
        to.cr = mix(1, 0, up) * (1 - .3 * gaze) ; to.air = air ? 1 - down : 0;
        to.dy = -.55 * sink; to.look = -1.05 * gaze; to.head = -.12 * gaze - .18 * up + .2 * down; to.neck = -.2 * gaze;
        to.pitch = -.3 * sink + .34 * up - .4 * down; to.roll = .12 * up;
        to.rage = .35 + .65 * Math.max(gaze, up); to.jaw = .14 + .2 * gaze + .5 * up;
        both(0, mix(1.25, .95, up), mix(.52, 6.75, up), mix(-1.95, -.3, up) - .2 * down, 1, air ? 0 : 1);
        // Xích: kéo lê sau lưng lúc chạy, tung lên vẽ vòng sau đầu lúc bay, quật xuống theo cú nện
        to.slack = air ? .25 : .8; to.hx = mix(mix(1.9, 4.9, up), 3.46, down); to.hy = mix(mix(.2, 8.6, up), .19, down); to.hz = mix(mix(4.6, 2.6, up), -.63, down);
      } else {
        const land = bump(i,2.39,2.53,2.64,3.24), rise = span(i,3.12,4.05);
        const roar = bump(i,4.22,4.67,5.39,6.16), lift = bump(i,4.01,4.53,5.63,6.42);
        to.dy = -.39*land-.12*(1-rise);
        to.cr = 1-.63*lift;
        to.look = -.23*(1-rise)+.09*Math.sin(i*4)*roar;
        to.head = -.38*(1-rise)+.107*roar-.072*rise;
        to.jaw = .14+.66*roar+.12*land;
        to.rage = land+roar+.39*bump(i,3.21,3.67,4.06,4.59);
        to.roll = -.09*lift;
        to.hx = 2.7+.76*(1-rise)+1.28*lift;
        both(0,1.25+1.01*lift,.52+3.06*lift,-1.95+.9*lift,.97,1-lift);
      }
    } else if (beat.on || a) {
      const pre = h < 0, act = beat.on;
      if (a === 'A') {   // Đu xích: quăng móc lên cao, lùi lấy đà, buông mình đu thấp quét dọc sân
        if (act) { to.cr = pre ? 0.35 : 0; to.slack = pre ? 1 - span(w, 0.18, 0.34) : 0; const up = span(w, 0.14, 0.34); to.hx = mix(2.4, 0.3, up); to.hy = mix(3.5, 12.5, up); to.hz = pre ? -4 * up : -6 + 12 * clamp(h / Math.max(0.3, b.beatEnd - b.beatFire)); rate = pre ? 8 : 16;
          if (pre) { const k = span(w, 0.4, 0.8); A(1, mix(2.2, 0.6, up), mix(5.8, 6.5, up), mix(0.6, -0.5, up), 1); if (k > 0.05) A(0, 0.3, 5.95, -0.55, 1); to.dz = 0.9 * k; to.pitch = 0.18 * k; to.dy = -0.55 * k; to.head = -0.1; to.jaw = 0.12 + 0.3 * k; to.rage = k; } else { A(1, 0.55, 6.6, -0.35, 1); A(0, 0.35, 6.0, -0.45, 1); to.air = 1; to.dy = 0.25; to.pitch = 0.42 - 0.5 * clamp(h / 1.2); to.look *= 0.2; to.jaw = 0.75; to.rage = 1; to.splay = 0.4; } }
        else { to.dy = -0.4 * (1 - span(el, 0, 0.6)); to.jaw = 0.3; to.slack = span(el, 0.1, 0.5); }
      } else if (a === 'D') {   // Móc ngược: xoay móc trên đầu, phóng thẳng 10 m rồi giật về
        to.cr = 0.25; to.rage = pre ? w : 0.8; if (pre) { const k = ease(w * 1.6), o = t * mix(5, 13, w); A(1, 1.1, 6.35, -0.2, 1); if (ph0) A(0, 1.3, 3.2, -1.3, 0.6); to.slack = 0; to.hx = 0.9 + Math.cos(o) * 1.7 * k; to.hy = 7.3; to.hz = -0.4 + Math.sin(o) * 1.7 * k; to.pitch = 0.08 * k; to.jaw = 0.1 + 0.25 * w; to.dy = -0.15 * k; rate = 13; to.yaw = -0.3 * span(w, 0.6, 1); }
        else { const out = h < 0.36, back = span(h, 0.36, 0.95); rate = h < 0.36 ? 34 : 9; to.slack = 0.03 + back; to.hx = mix(0, 2.5, back); to.hy = mix(1.4, 0.16, back); to.hz = mix(-0.4 - Math.min(10, b.lanes?.[0] ?? 10), -0.6, back); if (act || el < 0.5) { A(1, out ? 0.35 : 1.5, out ? 4.3 : 3.6, out ? -2.3 : -0.1, 1); to.pitch = out ? -0.3 : 0.12; to.yaw = out ? 0.35 : -0.35; to.dy = -0.3; to.jaw = 0.6; } }
      } else if (a === 'B') {   // Ném quặng: ba tảng lần lượt
        const n = b.beat, throwIt = pre ? span(beat.due, 0.62, 0.42) : 1 - span(h, 0.05, 0.4), lift = act ? 1 : 1 - span(h, 0.5, 1); to.cr = 0.2; rate = 13; to.jaw = 0.15 + 0.5 * throwIt; to.rage = 0.5 + 0.5 * throwIt; to.pitch = 0.13 * lift - 0.36 * throwIt; to.dy = -0.2 * throwIt; to.neck = 0.1; for (let i = 0; i < 3; i++) { const j = [2, 3, 0][i], go = i === n ? throwIt : 0, gone = thrown[i] && i !== n; if (gone) A(j, 1.9, 4.1, -0.9, 0.5); else A(j, i === 2 ? 0.7 : 1.75, mix(6.25, 4.6, go), mix(i === 2 ? -0.7 : 0.35, -2.1, go), 0.1); } to.yaw = (n === 0 ? -0.35 : n === 1 ? 0.35 : 0) * throwIt; if (b.phase > 1) both(2, 2.5, 5.2, 0.6, 0.95);
      } else if (a === 'E') {   // Cột chống trời: bốn tay nâng hai cột rồi phóng xuống hai làn
        to.cr = 0.2; to.rage = pre ? w : 1; if (act) { const k = pre ? ease(w * 1.5) : 0; if (pre) { both(1, 1.75, mix(4.5, 6.35, k), -0.45, 1); both(2, 1.75, mix(4.4, 6.2, k), 0.85, 1); to.pitch = 0.16 * k; to.dy = -0.25 * k; to.jaw = 0.1 + 0.35 * w; to.head = 0.15 * k; } else { rate = 24; both(1, 1.7, 4.3, -2.0, 0.2); both(2, 1.5, 4.0, -1.5, 0.2); to.pitch = -0.38; to.dy = -0.4; to.jaw = 0.8; } } flyPil = act && !pre ? h : !act ? h : -1;
      } else if (a === 'C') {   // Trống ngực: tay sau xoay cột như nan quạt, tay giữa dội ngực, tay trước nện đất
        const d = Math.sin(t * mix(9, 24, w)); to.cr = 0.12; to.gear = 7; to.rage = pre ? w : 1; if (act) { both(2, 2.45, 5.6, 0.75, 1); if (pre) { A(2, 0.72, 4.35, -1.35 - 0.7 * Math.max(0, d), 1); A(3, 0.72, 4.35, -1.35 - 0.7 * Math.max(0, -d), 1); const k = span(w, 0.55, 0.9); both(0, mix(1.8, 1.0, k), mix(3.4, 6.3, k), mix(-1.2, -0.5, k), 1); to.pitch = 0.12 * k; to.dy = -0.12 * Math.abs(d) * w; to.jaw = 0.15 + 0.4 * w; to.head = 0.2 * k; rate = 15; } else { const k = 1 - span(h, 0.5, 1.2); rate = 24; if (k > 0.05) both(0, 0.95, 0.55, -2.15, 1, 1); both(1, 2.7, 4.9, -0.5, 0.2); to.cr = mix(0.12, 0.85, k); to.dy = -0.2 * k; to.jaw = 0.85 * k; to.head = 0.35 * k; to.neck = 0.2 * k; } }
      } else if (a === 'F') {   // Lục thủ phá sơn: từng cặp tay nện trái, phải, giữa
        const n = clamp(b.beat, 0, 2), side = [-1, 1, 0][n], k = act ? (pre ? span(w, 0.25, 0.75) : 1 - span(h, 0.35, 0.8)) : 0; to.rage = pre ? w : 1; to.cr = pre ? 0.12 : mix(0.12, 0.8, k); to.yaw = -side * (pre ? 0.2 : 0.5) * k; to.pitch = pre ? 0.18 * k : -0.05 * k; to.dy = pre ? 0 : -0.25 * k; to.jaw = pre ? 0.2 + 0.25 * k : 0.8 * k; to.look *= 0.3; rate = pre ? 9 : 26;
        if (k > 0.05) { if (pre) both(n, 0.75, 6.35 + (n === 1 ? 0.2 : 0), -0.35, 1); else for (const i of [0, 1]) { const e = i ? 1 : -1; A(n * 2 + i, (side * 1.7 + e * 0.6) * e, n === 2 ? 1.9 : 0.5, -2.35, 1, 1); } slam = n === 2 ? (pre ? 0 : 1) : -1; }
      } else if (a === 'X') { const k = pre ? w : 1 - span(h, 0.2, 0.6); rate = pre ? 9 : 24; to.cr = 0.4; A(0, pre ? 2.3 : -0.4, pre ? 4.9 : 3.0, pre ? 0.4 : -2.2, 0.9); to.yaw = (pre ? 0.5 : -0.5) * k; to.pitch = -0.2 * k; to.jaw = 0.5 * k; if (ph0) A(1, 1.5, 3.1, -1.0, 0.9); }
      else if (a === 'Y') { const k = pre ? span(w, 0.2, 0.7) : 1 - span(h, 0.2, 0.7); rate = pre ? 8 : 24; to.cr = 0.25; A(0, pre ? 1.4 : 0.5, pre ? mix(3, 6.1, k) : 4.2, pre ? 0.4 * k : -2.3, pre ? 0.15 : 0.1); if (ph0) A(1, 1.6, 3.1, -1.0, 0.9); to.pitch = pre ? 0.14 * k : -0.3 * k; to.yaw = (pre ? 0.35 : -0.35) * k; to.jaw = 0.4 * k; }
    } else if (st === 'solve') {
      const s = Math.sin(t * 6.3), v = Math.sin(t * 2.7); rate = 10; to.jaw = 0.35 + 0.2 * s; to.look = 0.6 * v; to.splay = 0.8; to.cr = ph0 ? 1 : 0.85; to.dy = -0.2 + 0.08 * s; to.roll = 0.09 * v; to.head = 0.2 * s; both(0, 1.3 + 0.1 * s, 0.5, -2.0, 0.6, 1); if (!ph0) { A(2, 2.5, 4.6 + 0.5 * s, -0.4, 0.2); A(3, 2.5, 4.6 - 0.5 * s, -0.4, 0.2); } to.gear = 3;
    } else if (st === 'exposed') {
      const jerk = 1 - span(el, 0, 0.35), s = Math.sin(t * 3.0); to.open = 1; to.look *= 0.2; rate = 9; to.splay = 0.5;
      if (ph0) { to.cr = 0.62; to.dy = -0.62 + 0.03 * s; to.yaw = 0.8; to.dz = .29; to.roll = -0.06; to.look = 0.55; to.neck = -0.2; to.jaw = 0.3 + 0.08 * s; A(0, 1.35, 0.5, -1.9, 0.5, 1); A(1, 2.6, 5.7 + 0.08 * s + 0.4 * jerk, 1.0, 0.95); to.slack = 0; to.hx = 3.6; to.hy = 9.5; to.hz = 2.8; }
      else if (b.phase === 1) { to.cr = 0.3; to.dy = -0.62 + 0.03 * s; to.pitch = 0.1 + 0.2 * jerk; to.look = -0.5; to.neck = -0.1; to.jaw = 0.45 + 0.08 * s; A(0, 0.03, 3.98 + 0.05 * s, -1.38, -0.05); A(1, 1.5, 0.5, -0.9, 0.5, 1); A(2, 2.5, 3.3, 0.2, 0.3); A(3, 2.4, 3.1, 0.1, 0.3); }
      else { to.cr = 0; to.dy = -0.78 + 0.03 * s; to.dz = -.72; to.pitch = .1 + .057 * jerk; to.neck = 0.15; to.head = 0.35; to.jaw = 0.65; to.gear = 0; both(0, 3.1, 3.4 - 0.05 * s, -0.75, 0); both(1, 3.2, 5.4 + 0.06 * s, 0.1, 0); both(2, 2.9, 4.6, 0.95, 0.9); }
    } else if (st === 'shift') {
      const k = bump(el, 0.25, 0.7, 1.45, 1.9), s = Math.sin(el * 34) * 0.03 * k, d = Math.sin(el * 25); rate = 8; to.cr = mix(b.phase === 1 ? 1 : 0.4, 0.05, k); to.roll = s; to.rage = k; to.head = -.052 * k; to.jaw = .14 + .61 * k; to.neck = .042 * k; to.dy = -0.25 * bump(el, 0, 0.2, 0.3, 0.5);
      if (el < 1.5) { A(0, 0.6, 4.15, -1.3 - 0.7 * Math.max(0, d), 1); A(1, 0.6, 4.15, -1.3 - 0.7 * Math.max(0, -d), 1); const p = b.phase, o = span(el, 0.45, 0.85); if (o > 0) both(p, mix(0.5, 3.0, o), mix(3.7, 5.3, o), mix(1.2, 0.1, o), 0); else fold(p); if (p === 2) both(1, 2.8, 4.2, -0.4, 0.8); else fold(2); }
    } else if (dead) {
      // Sét đứt, rơi cột, quỳ xuống rồi gục trên hai nắm đấm.
      const arch = bump(el,0,.26,.49,1.04), sit = span(el,1.05,1.98), bow = span(el,2.24,3.39);
      rate = 13;
      to.look = to.gear = to.cr = 0;
      to.pitch = .13*arch-.41*sit-.51*bow;
      to.dy = -.12*arch-1.43*sit-.09*bow;
      to.dz = .42*sit;
      to.sit = sit;
      to.neck = .07*arch-.19*bow;
      to.head = -.136*sit-.29*bow;
      to.jaw = .59*arch+.23*(1-bow);
      to.rage = arch;
      to.roll = .052*sit;
      for (let p=0; p<3; p++) {
        const f = span(el,1.02-.27*p,2.05-.23*p);
        both(p, mix(2.66,1.64+.48*p,f),mix(3.31+1.29*p,.57,f),mix(-.93+p*.73,-2.08+1.24*p,f),.92-.32*f,f);
      }
      to.hx = 3.14; to.hz = -1.77;
    } else { const c = (t * 0.15) % 1, sc = bump(c, 0.5, 0.54, 0.68, 0.72) * (1 - gait.move); to.jaw += 0.25 * bump(c, 0.2, 0.23, 0.27, 0.33); to.head += 0.06 * s2 + 0.1 * bump(c, 0.2, 0.22, 0.26, 0.31); if (ph0 && sc > 0.4) A(0, 0.75, 4.3 + 0.12 * Math.sin(t * 17), -1.0, 0.35); if (sc > 0) to.look += 0.3 * sc; }
    // Đang nói "Sáu cánh tay này sẽ xé xác các ngươi!": đứng thẳng đấm ngực, chụm hai nắm tay ghì lấy rồi xé toạc sang hai bên; bốn tay bóng làm theo trễ một nhịp.
    // `grip[j]`: khuỷu tay chĩa về đâu, lòng bàn tay quay về đâu, để khuỷu và cổ tay gập như tay người
    const s = b.boast ?? 0, boast = b.boast === undefined ? 0 : span(s, 0, .11) * (1 - span(s, .9, .99));
    held = damp(held, boast > 0 ? 1 : 0, 9, dt);
    if (boast > 0) {
      const hold = span(s, .46, .57), rip = span(s, RIP - .03, RIP + .05), drum = boast * (1 - hold), o = drumPhase(s), strain = hold * (1 - rip), shiver = .05 * Math.sin(t * 47) * strain;
      for (const i of [0, 1]) {
        const k = i ? 1 : -1, far = ease(.5 + .5 * Math.sin(o + i * Math.PI));   // 0: nắm tay chạm ngực, 1: vung ra trước
        const x = mix(mix(1.02, 1.5, far), mix(.52, 3.05, rip), hold), y = mix(mix(3.95, 3.7, far), mix(4.05, 4.75, rip), hold), z = mix(mix(-1.05, -1.75, far), mix(-1.95, -1.0, rip), hold);
        // Đi thẳng từ chỗ tay đang giơ vào ngực: lấy thế chống đất làm gốc thì tay vừa giơ lên lại hạ xuống (người dùng 2027-01-02)
        const o0 = i * N; A(i, mix(goal[o0], x, boast), mix(goal[o0 + 1], y, boast) + shiver, mix(goal[o0 + 2], z, boast), mix(1, .12, rip), goal[o0 + 4] * (1 - boast));
        bend[i].set(k, mix(-.3, -.75, rip), mix(.35, .15, hold)); palm[i].set(0, mix(.1, mix(-1, .25, rip), hold), mix(1, mix(.15, -1, rip), hold));
      }
      to.yaw = .09 * Math.sin(o) * drum; to.roll = .03 * Math.sin(o) * drum; to.cr = mix(to.cr, .1 * strain, boast); to.dy = -.05 * drum * Math.abs(Math.cos(o)) - .22 * strain; to.dz = .12 * strain - .2 * rip; to.pitch = .07 * drum - .16 * strain + .16 * rip; to.head = .12 * rip; to.neck = .05; to.look *= .3; to.rage = 1; rate = rip > 0 ? 20 : 15;
      // Tay bóng: xòe cao và xòe ngang như nan quạt, khép nhẹ lúc ghì, bung hết cỡ lúc xé
      const late = span(s, RIP, RIP + .09), shut = strain * (1 - late);
      both(1, mix(.9, 2.75 - .75 * shut + .25 * late, boast), mix(4.2, 6.35 - .5 * shut + .12 * s2, boast), mix(.9, -.05 - .55 * shut, boast), .2);
      both(2, mix(.9, 2.85 - .8 * shut + .3 * late, boast), mix(3.8, 3.35 + .2 * shut + .12 * s1, boast), mix(.9, -.1 - .7 * shut, boast), .2);
      for (let j = 2; j < 6; j++) { const k = j % 2 ? 1 : -1; bend[j].set(k * (j < 4 ? .55 : .3), -1, .35); palm[j].set(-k * .25, j < 4 ? 0 : .25, -1); }
    }
    const mk = craft(b);
    if (mk && ph0) {   // Quăng móc lên cầu băng tải: xoay móc trên đầu, phóng vút lên mắc vào dầm, giật mạnh cho chắc rồi buông xích; cái móc còn lại treo ở đó
      const u = mk.t, pre = clamp((u + 0.45) / 0.95), up = span(u, 0.5, 0.72), free = span(u, 1.2, 1.6), tug = bump(u, 0.82, 0.94, 1.02, 1.2), dx = mk.x - x, dz = mk.z - z, c = Math.cos(b.yaw), s = Math.sin(b.yaw), tx = dx * c - dz * s, tz = dx * s + dz * c, o = t * mix(6, 15, pre), k = ease(pre * 1.6);
      to.cr = mix(0.25, 1, free); to.rage = 1 - free; to.look = clamp(wrap(Math.atan2(-tx, -tz)), -1, 1) * (1 - free); to.head = 0.3 * (1 - free); to.neck = 0.12 * (1 - free); to.jaw = 0.15 + 0.5 * bump(u, 0.45, 0.6, 1, 1.2); to.pitch = 0.1 * pre * (1 - up) + 0.16 * up * (1 - free) - 0.2 * tug; to.dy = -0.12 * pre - 0.42 * tug; to.dz = 0.25 * tug;
      if (up <= 0) { to.slack = 0; to.hx = 0.9 + Math.cos(o) * 1.7 * k; to.hy = 7.3; to.hz = -0.4 + Math.sin(o) * 1.7 * k; A(1, 1.1, 6.35, -0.2, 1); rate = 15; }
      else if (free <= 0) { to.slack = 0; to.hx = tx; to.hy = mk.y + 11.9 - y; to.hz = tz; const l = Math.hypot(tx, tz) || 1; A(1, 1.15 + 0.7 * (tx / l), mix(6.9, 5.1, tug), 0.9 * (tz / l), 1); rate = u < 0.8 ? 30 : 18; }
      else { to.slack = free; to.hx = mix(tx * 0.35, 2.7, free); to.hy = mix(6, 0.19, free); to.hz = mix(tz * 0.35, -0.63, free); A(1, 1.6, mix(4.6, 1.6, free), -0.9, 0.9); rate = 9; }
      A(0, 1.45, mix(3.1, 1.5, free), -1.6, 0.7, 0);
    } else if (mk) {   // Nện hai nắm đấm xuống sân cho cầu băng tải rung, thùng quặng nứt rơi xuống
      const u = mk.t, k = span(u, -0.45, -0.05) * (1 - span(u, 0.02, 0.14)), hit = span(u, 0.04, 0.16) * (1 - span(u, 0.55, 1)); to.cr = 0.3 + 0.5 * hit; to.rage = Math.max(k, hit); to.jaw = 0.2 + 0.6 * hit; to.pitch = 0.18 * k - 0.24 * hit; to.dy = -0.35 * hit; to.head = 0.15 * k; rate = u > 0 && u < 0.3 ? 30 : 11;
      if (k > 0.02) both(0, 0.9, mix(3.4, 6.4, k), mix(-1.2, -0.4, k), 1); else if (hit > 0.02) both(0, 1.1, 0.5, -2.35, 1, 1);
    }
    if (weak) to.open = 1; if (fresh) { Object.assign(q, to); cur.set(goal); } chase(q, to, rate, dt); { const k = 1 - Math.exp(-rate * 1.15 * dt); for (let i = 0; i < cur.length; i++) cur[i] += (goal[i] - cur[i]) * k; } fresh = false;
    dark = dead ? span(el, 1.55, 3.32) : 0; const live = 1 - dark; spin += dt * q.gear; turn = a === 'C' && beat.on ? turn + dt * mix(3, 13, h < 0 ? w : 1) : damp(turn, Math.round(turn / Math.PI) * Math.PI, 6, dt);

    gait.ground = dashing ? under : null; const roof = dashing ? perch : 0; steep = 1 - roof; if (dashing) from = b; for (const i of [0, 1]) { const k = i ? 1 : -1, f = gait.feet[i], g = gait.feet[i + 2]; f.x = k * mix(1.25, 0.52, roof); f.z = -1.95; g.x = k * (0.85 + 0.35 * q.splay + 0.22 * q.cr) * mix(1, 0.5, roof); g.z = 0.1 + 0.35 * q.cr; }
    if ((st === 'intro' && !dashing) || q.air > 0.5) gait.reset(); y += hop; gait.update(x, y, z, b.yaw + face, dt); const move = gait.move, run = gait.run, ph = gait.clock * TAU, br = Math.sin(t * 1.9), sway = move * Math.sin(ph);
    rig.root.position.set(x, y, z); rig.root.rotation.y = b.yaw + face;
    rig.set('body', q.pitch - 0.95 * q.cr + 0.1 * run * Math.sin(ph + 0.9), q.yaw * 0.55 + 0.07 * sway, q.roll + 0.045 * sway - gait.spin * 0.04, 0.05 * sway, q.dy - 0.72 * q.cr + move * 0.07 * Math.cos(ph * 2) + 0.02 * br, q.dz + 0.6 * q.cr);
    rig.set('chest', 0.02 * br, q.yaw * 0.55 - 0.12 * sway + q.look * 0.12, 0); B.chest.scale.setScalar(1 + 0.014 * br);
    rig.set('neck', q.neck * 0.6 + 0.45 * q.cr - 0.4 * q.pitch, q.look * 0.4 - q.yaw * 0.3, 0); rig.set('head', q.head + q.neck * 0.4 + 0.42 * q.cr - 0.4 * q.pitch + 0.03 * br, q.look * 0.5 - q.yaw * 0.3, 0.06 * Math.sin(t * 0.7)); q.jaw = singing(b.kind, q.jaw, voice); rig.set('jaw', -q.jaw);
    const lean = q.pitch - 0.95 * q.cr; for (const [n, k] of [['L', -1], ['R', 1]] as const) {
      for (let i = 0; i < 4; i++) rig.set('fea' + n + i, (i ? 0.05 : 0.1) * Math.sin(t * 2.1 - i * 0.7 + k) - 0.12 * move - 0.1 * q.air + 0.06 * q.head, 0, k * 0.05 * Math.sin(t * 1.6 - i * 0.6));
      rig.set('sash' + n, -lean * 0.8 + 0.1 * Math.sin(t * 1.9 + k) + 0.25 * sway * k - 0.5 * q.air + 1.1 * q.sit - 0.65 * roof, 0, k * 0.05); rig.set('sasb' + n, 0.12 * Math.sin(t * 1.9 - 0.8 + k) - 0.2 * run - 0.35 * q.air + 0.25 * q.sit - 0.3 * roof); rig.set('scar' + n, 0.12 * Math.sin(t * 1.7 + k) - 0.15 * run + 0.35 * q.sit, k * 0.1 * Math.sin(t * 1.3), 0); rig.set('scab' + n, 0.2 * Math.sin(t * 1.7 - 0.9 + k) + 0.25 * q.sit, k * 0.16 * Math.sin(t * 1.5 - 0.8), 0);
      const pg = clamp(p2 * 1.6 - (k > 0 ? 0.35 : 0.2)); B['pad' + n].scale.setScalar(Math.max(0.001, ease(pg) * (1 + 0.3 * Math.sin(pg * Math.PI)))); const o = q.open * (b.phase === 2 ? 1 : 0); rig.set('gate' + n, 0, -k * 2.05 * o, 0, k * 0.14 * o, 0, 0); B['gate' + n].scale.setScalar(Math.max(0.001, ease(p3 * 1.5 - 0.3)));
    }
    rig.set('back', -lean * 0.5 + 0.08 * Math.sin(t * 1.6) + 0.1 * move + 0.5 * q.air + 0.9 * q.sit - 0.55 * roof); rig.set('bac1', 0.12 * Math.sin(t * 1.6 - 0.8) + 0.15 * move + 0.4 * q.sit);
    const o0 = q.open * (ph0 ? 1 : 0); B.sock.scale.setScalar(Math.max(0.001, 1 - ease(p2 * 2))); rig.set('lidA', 1.9 * o0, 0, 0, 0, 0.08 * o0, 0); rig.set('lidB', -1.9 * o0, 0, 0, 0, -0.08 * o0, 0); const gr = Math.max(0.001, ease(p3 * 1.5 - 0.3)); rig.set('gear', 0, 0, spin, 0, 0, 0); B.gear.scale.setScalar(gr); rig.set('hub', 0, 0, 0); B.hub.scale.setScalar(gr); B.palm.scale.setScalar(b.phase === 1 ? Math.max(0.001, q.open) : 0.001);
    const sight = dead ? 1-span(el,1.95,2.83) : st === 'intro' ? 1-bump(b.introT,2.34,2.53,3.24,3.56) : 1;
    B.eyeL.scale.y = B.eyeR.scale.y = Math.max(.001,sight);
    B.plume.scale.setScalar(Math.max(.001,span(p3,.23,.89)*(1-.87*dark)));
    rig.solve();

    // Quặng: nâng trên tay giữa, ném theo vòng cung tới chỗ đã khoá
    if (a !== 'B') { t0 = -1; thrown.fill(false); seen.fill(false); } else if (beat.on && b.beat === 0 && t0 < 0) t0 = b.beatAt;
    if (t0 >= 0 && b.look) for (let i = 0; i < 3; i++) if (!seen[i] && t >= t0 + 1.2 * i) { seen[i] = true; const dx = b.look.x - x, dz = b.look.z - z, c = Math.cos(b.yaw), s = Math.sin(b.yaw); aim[i].set(dx * c - dz * s, 0.4, dx * s + dz * c); }
    const idleRock = b.phase === 1 && (!a || a === 'B') && !dead && st !== 'exposed' && st !== 'solve' && (st !== 'shift' || el > 1.4);
    // Đôi cột: chỗ và hướng muốn có, tay sau (và tay giữa ở chiêu E) nắm theo
    const havePil = (b.phase === 2 && (st !== 'shift' || el > 1.1)) || (a === 'E' && beat.on), eOn = a === 'E' && beat.on && h < 0;
    for (let i = 0; i < 2; i++) { const k = i ? 1 : -1, o = (4 + i) * N; if (eOn) { rig.carry('chest', _w.set(k * 1.75, cur[o + 1] + 0.05, 0.2), pc[i]); pd[i].set(0, -0.12 * w, -1).normalize(); } else { if (cur[o + 4] > 0.5) pc[i].set(k * cur[o], cur[o + 1], cur[o + 2]); else rig.carry('chest', _w.set(k * cur[o], cur[o + 1], cur[o + 2]), pc[i]); const g = mix(1.12, i ? 1.17 : .33, q.spread) + q.fan + turn; pd[i].set(k * Math.cos(g), Math.sin(g), -0.15).normalize(); if (slam >= 0) pd[i].set(k * 0.08, 1, slam ? 0.1 : 0.35).normalize(); } }

    for (let j = 0; j < 6; j++) {
      const l = arms[j], p = j >> 1, k = j % 2 ? 1 : -1, o = j * N, gd = clamp(cur[o + 4]), up = clamp((cur[o + 1] - 4.6) / 1.6); let fist = cur[o + 3];
      rig.carry('chest', _w.set(k * cur[o], cur[o + 1], cur[o + 2] - 0.25 * sway * k * (p ? 0.4 : 1) * (1 - gd)), _g); if (gd > 0.01) { _w.set(k * cur[o], cur[o + 1], cur[o + 2]); if (!p && ph0 && st !== 'exposed') { const f = gait.feet[j]; _w.set(f.out.x, f.out.y + 0.52 + roof * (0.17 * gait.move - 0.18 * j * (1 - gait.move)), f.out.z + 0.1); } _g.lerp(_w, ease(gd)); }
      _pole.set(k * 0.85, -0.35 * up + 0.1 * gd, 0.65 - 0.2 * up); const folded = p > 0 && cur[o + 2] > 0.95 && cur[o] < 0.9; if (folded) _pole.set(k * 1, 0.1, -0.15);
      if (held > .002) _pole.lerp(_w.copy(bend[j]).normalize(), held);
      l.reach(_g, 0, _pole); trailing(l, FRONT, _q);
      if (held > .002) { _d.copy(l.ankle).sub(l.knee).normalize(); _w.crossVectors(_d, palm[j]).multiplyScalar(k); _q.slerp(trailing(l, _w, _s), held); }
      const rk = p === 1 ? j - 2 : j === 0 ? 2 : -1, carry = rk >= 0 ? clamp(rock[rk] * 1.4) * (thrown[rk] ? 0 : 1) * clamp(up * 2.2) : 0; if (carry > 0.02) { _q.slerp(palmTo(k, _d.set(-k * 0.35, 1, 0), _w.set(k * 0.35, 0.25, 0.85), _s), carry); fist = mix(fist, 0.12, carry); }
      if (j === 0 && b.phase === 1 && q.open > 0.02) { _q.slerp(palmTo(k, _d.set(0, 0.06, -1), _w.set(-0.25, 1, 0), _s), ease(q.open)); fist = mix(fist, -0.12, q.open); }
      const pi = j >= 4 ? j - 4 : eOn && p === 1 ? j - 2 : -1, gp = pi >= 0 && pilS[pi] > 0.3 && havePil && flyPil < 0 && !dead && st !== 'exposed' ? 1 : 0;
      if (gp) { _s.copy(_q); _c.copy(pc[pi]); if (eOn) _c.addScaledVector(pd[pi], p === 1 ? 0.75 : -0.75); _d.copy(pd[pi]); if (pi >= 0 && !eOn && a === 'C') _d.set(k * 0.3, 0.9, -0.3).normalize(); hold(l, k, PALM, _c, _d, _pole, 1, _g, _s); fist = 0.8; } else l.foot.quaternion.copy(_q);
      l.foot.scale.setScalar(j === 0 && b.phase === 1 ? 1 + 0.25 * q.open : 1); curl(rig, l, k, fist, -1.65*clamp(fist)); hand[j].set(-k * 0.2 * PALM, -0.46 * PALM, 0).applyQuaternion(l.foot.quaternion).add(l.ankle);
      // Mỗi đoạn tay dùng xương độc lập. Thu cả ba về đúng ổ vai trước khi bung.
      if (p > 0) {
        const growth = Math.max(.001, span(p === 1 ? p2 : p3, .22, .61), ph0 ? boast : 0);
        for (const name of l.names) {
          const joint = B[name];
          joint.scale.setScalar(growth);
          if (growth < 1) joint.position.lerp(l.hip, 1-growth);
        }
      }
      if (rk >= 0) {
        const on = a === 'B' ? (thrown[rk] ? 0 : rk < 2 ? 1 : span(t - t0, 0.3, 1.0)) : a === 'Y' && rk === 2 ? (h < 0 ? span(w, 0.2, 0.6) : 0) : idleRock && rk < 2 ? 1 : 0, O = B['ore' + rk]; rock[rk] = damp(rock[rk], on, on ? 7 : 30, dt);
        _w.set(-k * 1.015, -0.37, 0).applyQuaternion(l.foot.quaternion).add(l.ankle); const due = t0 >= 0 && a === 'B' ? (b.beat === rk && beat.on ? (h < 0 ? beat.due : -h) : 9) : 9; let sc = rock[rk];
        if (due < 0.5 && !thrown[rk]) { const u = clamp(1 - due / 0.5); _w.lerp(aim[rk], u); _w.y += 1.6 * Math.sin(u * Math.PI); sc = 1; if (due <= 0) { thrown[rk] = true; rock[rk] = 0; sc = 0.001; } }
        O.position.copy(_w); O.rotation.set(t * (due < 0.5 ? 9 : 0) + 0.5 * rk, rk, due < 0.5 ? t * 7 : 0); O.scale.setScalar(Math.max(0.001, sc));
      }
    }
    for (let i = 0; i < 2; i++) {
      const O = B['pil' + i], k = i ? 1 : -1; let s: number; pilS[i] = damp(pilS[i], havePil && flyPil < 0 ? 1 : b.phase === 2 && flyPil > 1.3 ? 1 : 0, 6, dt); s = pilS[i]; O.position.copy(pc[i]); _q.setFromUnitVectors(Y, pd[i]);
      if (flyPil >= 0 && flyPil < 1.3) { const u = clamp(flyPil / 0.62), d = clamp(flyPil / 0.13); O.position.set(k * mix(1.75, 3.2, d), mix(6.2, 0.48, d * d), mix(-1.2, -3.2, d) - Math.min(19.5, Math.max(0, (b.lanes?.[i] ?? 24) - 4.5)) * u); _q.setFromUnitVectors(Y, _d.set(0, -0.35 * (1 - d), -1).normalize()); _q.multiply(_r.setFromAxisAngle(Y, flyPil * 14)); s = 1 - span(flyPil, 0.6, 0.85); }
      if (dead) {
        const saved = releasePose[i];
        if (!lastPose) {
          saved.at.set(k*(i ? 2.9 : 2.47), i ? 5.58 : 6.18, .35);
          saved.rot.setFromUnitVectors(Y,_d.set(k*(i ? .39 : .95),i ? .92 : .33,-.15).normalize());
          saved.size = p3;
        }
        falling[i] = saved.at.y > .71 && saved.size > .35 && saved.at.lengthSq() < 100;
        s = saved.size;
        O.position.copy(saved.at);
        _q.copy(saved.rot);
        if (falling[i]) {
          const fall = el - .28 - .22*i, f = clamp(fall/.76), e = f*f;
          const bounce = bump(fall,.76,.84,.86,1.06);
          O.position.x = mix(saved.at.x,k*4.05,f);
          O.position.y = mix(saved.at.y,.48,e)+.21*bounce;
          O.position.z = mix(saved.at.z,-.68,f);
          _q.slerp(_r.setFromUnitVectors(Y,Z),e);
          _q.multiply(_r.setFromAxisAngle(Y, f*3+.34*bounce));
        }
      }
      if (st === 'exposed' && b.phase === 2) { const f = clamp(el / 0.7), e = f * f; O.position.set(k * mix(2.6, 3.9, f), mix(5.2, 0.48, e), 1.3); _q.setFromUnitVectors(Y, _d.set(k * 0.45 * (1 - f), 0.88 * (1 - e), 0.1 + e).normalize()); s = 1; }
      if (!dead) {
        releasePose[i].at.copy(O.position);
        releasePose[i].rot.copy(_q);
        releasePose[i].size = s;
      }
      O.quaternion.copy(_q); O.scale.setScalar(Math.max(0.001, s));
    }
    lastPose = true; spirit.show(ph0 ? boast : 0, t);
    // Xích: đường cong từ nắm tay phải tới móc, chia đều từng khúc
    { const H = hand[1]; _a.set(q.hx, q.hy, q.hz); if (st === 'solve' || dead) _a.y = Math.max(0.16, _a.y); _b.copy(H).add(_a).multiplyScalar(0.5); _c.set(mix(_b.x, H.x + 0.25, q.slack), mix(_b.y - 0.02 * H.distanceTo(_a), -0.35, q.slack), mix(_b.z, H.z, q.slack)); let L = 0; for (let i = 0; i < 25; i++) { const u = i / 24, v = 1 - u; P[i].copy(H).multiplyScalar(v * v).addScaledVector(_c, 2 * u * v).addScaledVector(_a, u * u); if (P[i].y < 0.13 && y - b.y < 0.1) P[i].y = 0.13; if (i) L += P[i].distanceTo(P[i - 1]); }
      const n = Math.min(LINKS, Math.max(1, Math.round(L / SEG))), step = L / n; let i = 1, run0 = 0; _d.copy(P[0]); for (let s = 0; s < LINKS; s++) { const o = B['link' + s]; if (s >= n) { o.position.copy(_d); o.scale.setScalar(0.001); continue; } const end = (s + 1) * step; while (i < 24 && run0 + P[i].distanceTo(P[i - 1]) < end) { run0 += P[i].distanceTo(P[i - 1]); i++; } _w.copy(P[i]).sub(P[i - 1]); const l = Math.max(1e-4, _w.length()); _w.multiplyScalar(clamp((end - run0) / l)).add(P[i - 1]); o.position.copy(_d); _g.copy(_w).sub(_d); const g = Math.max(1e-3, _g.length()); o.quaternion.setFromUnitVectors(Z, _g.divideScalar(g)); o.scale.set(1, 1, g / SEG); _d.copy(_w); }
      B.hook.position.copy(_d); B.hook.quaternion.copy(B['link' + (n - 1)].quaternion);
      // Hạ móc nằm ngang sát đất kể cả lúc xích gần như thẳng đứng.
      if (q.slack > .6) {
        _g.set(_d.x-H.x,0,_d.z-H.z);
        if (_g.lengthSq() < .001) _g.set(1,0,0);
        B.hook.quaternion.slerp(_r.setFromUnitVectors(Z,_g.normalize()),span(q.slack,.6,1));
      }
    }
    for (let i = 0; i < 2; i++) {
      const l = legs[i], f = gait.feet[i + 2], k = i ? 1 : -1; _g.set(f.out.x, f.out.y + SOLE, f.out.z); let toe = -0.8 * clamp(f.lift / 0.7) - 0.3 * clamp(f.lift * 3); toe *= 1 - 0.7 * roof; if (q.air > 0.01) { rig.carry('body', _w.set(k * 0.72, 1.17 - .37 * k, -.28 + .92 * k), _w); _g.lerp(_w, ease(q.air)); toe = mix(toe, i ? -.71 : .61, q.air); } if (q.sit > 0.01) { _g.lerp(_w.set(k * 1.15, 0.36, -1.35 - 0.2 * k), q.sit); toe = mix(toe, 0.95, q.sit); }
      l.reach(_g, 0, _pole.set(k * (0.35 + 0.35 * q.cr + 0.3 * q.splay), 0.55 * q.sit, -1)); l.foot.quaternion.setFromEuler(_e.set(toe, -k * (0.18 + 0.2 * q.splay), 0, 'YXZ'));
    }
    m.ore.visible = rock[0] + rock[1] + rock[2] > 0.02; m.pil.visible = B.pil0.scale.x > .01 || B.pil1.scale.x > .01; m.spark.visible = p3 > 0.5 && (a === 'C' || q.rage > 0.6) && !dead && Math.sin(t * 47) > -0.3;
    fx.update(b,t,p3,q.rage,falling);
    pulse(mats.weak, weak ? clamp(q.open * 1.2) : 0, t, 0.3 * live + 0.15 * q.rage * live); mats.vein.color.setHex(0xffa62e).multiplyScalar((0.45 + 0.35 * p2 + 0.55 * p3 + 1.0 * clamp(q.rage) + 0.12 * br) * mix(1, 0.04, dark)); setGlow(mats.eyes, (2.4 + 3.5 * clamp(q.rage)) * sight);
  }
  reset();
  return { root: rig.root, update, reset, mouth: (o) => rig.root.localToWorld(rig.carry('head', _w.set(0, 5.35, -1.75), o)) };
};
