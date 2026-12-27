import * as THREE from 'three';
import { toWorld } from '../../../world/kheVong/layout';
import { dragonModel, SHOULDER, type DragonModel } from '../models';
import { setGlow } from '../sculpt';
import type { BossPose, BossView } from '../zodiac';
import { dragonGear, LINKS, WHIP, type DragonGear } from './hac_long_phu';

/**
 * Thìn · Hắc Long Thiên Đồng: hình và chuyển động là con rồng cũ (dragonModel, DragonView), nối sang tư thế chung của Vượt ải 2.3.
 * Gốc hình đứng ở miệng giếng, trục giếng cố định theo hướng gốc (bội của π gần `yaw` nhất); phần `yaw` lệch chỉ xoay ngực.
 * Toạ độ trong file là hệ của gốc: −Z về phía người chơi, +X bên phải con rồng, mép giếng ở z = −11,5.
 */
const clamp = (k: number, a = 0, b = 1) => Math.min(b, Math.max(a, k));
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
const { sin, cos, max, min, abs, PI } = Math;

const REST = { rise: 0, open: 0, sun: 0.4, jaw: 0.08, nod: 0, roll: 0, lava: 1, eye: 1, turn: 0, look: 0, lean: 0, side: 0, disc: 0, mane: 0, wrist: 0, throat: 0, form: 0, spread: 0, burst: 0, inner: 0, lay: 0, hot: 0.27, tone: 0 };
type Joints = typeof REST;
const KEYS = Object.keys(REST) as (keyof Joints)[];
/** Tay chống trên bệ: cách trục 9 m, cách gờ giếng 2 m. Tay 0 bên phải (+X), tay 1 bên trái. */
const HOME_X = 9, HALO = new THREE.Vector3(0, 14.25, 2.4);
/** Phim cũ dài 9,8 giây co về phim chung 7,5 giây: [giây mới, giây cũ]; đoạn lia theo xích (5,6–6,6) rút gọn. */
const FILM: [number, number][] = [[0, 0], [2.6, 2.9], [4.9, 5.6], [5.1, 6.6], [6.6, 8.7], [7.5, 9.8]];
const film = (t: number) => { for (let i = 1; i < FILM.length; i++) if (t <= FILM[i][0]) { const [a, b] = FILM[i - 1], [c, d] = FILM[i]; return b + ((t - a) / (c - a)) * (d - b); } return 9.8; };
/** Màu vết nứt dung nham theo pha: đỏ, cam, vàng kim. */
const LAVA = [0xff330b, 0xff5a10, 0xff9a24].map((h) => new THREE.Color(h));
/** Mốc trên sân Giếng Thiên Đồng: hai tời (bên −X, bên +X của rồng), bệ chống tay, mép giếng, tâm vòng quét râu. */
const WINCH = [toWorld(5, 40, 21), toWorld(5, 24, 21)], PAD = toWorld(5, 32, 27), EDGE = toWorld(5, 32, 25), RIM = toWorld(5, 32, 30);
/** Mảnh vành vắng mặt ở pha 1 (vành vỡ), pha 2 bay về đủ mười hai. */
const LOST = [2, 5, 6, 9];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

export class HacLongView implements BossView {
  root = new THREE.Group();
  private m: DragonModel;
  private g: DragonGear;
  private p: Joints = { ...REST };
  private want: Joints = { ...REST };
  /** Bàn tay: vị trí đang có, chỗ vừa đập (null: đang chống bệ). */
  private hands = [0, 1].map(() => ({ x: 0, y: 0, z: 0, pitch: 0, inward: 0, held: false, tx: 0, tz: 0 }));
  /** Giây kể từ khi móc xích vỡ, từng bên. */
  private snap = [0, 0];
  private spin = 0;
  /** Chiêu vừa làm (lúc nghỉ `action` đã trống) và chỗ nhắm đã khoá của nhịp này; `side`: tay sắp đập. */
  private act: BossPose['action'] = '';
  private mark = { a: '', beat: -1, t: 0, x: 0, z: -16, side: 1 };
  /** Trục z của bệ chống tay, mép giếng, tâm vòng râu tính từ gốc hình. */
  private spot = { pad: -9.5, edge: -11.5, ring: -6.5, here: false };
  constructor() {
    this.m = dragonModel(); this.g = dragonGear(this.m);
    this.root.add(this.m.root, ...this.m.hands, ...this.m.arms.flatMap((a) => [a.up, a.low, a.elbow]), this.g.ring, this.g.chain, this.g.whip, this.g.beams);
    this.reset();
  }
  reset() {
    Object.assign(this.p, REST); this.snap = [0, 0]; this.spin = 0; this.act = ''; this.mark.a = '';
    this.hands.forEach((h, i) => Object.assign(h, { x: i ? -HOME_X : HOME_X, y: 0, z: this.spot.pad, pitch: 0, inward: 0, held: false, tx: 0, tz: 0 }));
  }
  /** Miệng rồng trong thế giới (gốc luồng lửa). */
  mouth(out: THREE.Vector3) { this.m.head.updateWorldMatrix(true, false); return this.m.head.localToWorld(out.set(0, -0.35, -3.6)); }

  update(b: BossPose, t: number, dt: number) {
    const m = this.m, g = this.g, q = this.p, J = this.want, st = b.state, a = b.action || (st === 'recover' ? this.act : ''), ph = b.phase, el = t - b.at, left = b.until > b.at ? b.until - t : 9, dead = st === 'dead', intro = st === 'intro';
    this.act = a;
    const doing = a !== '' && (st === 'warn' || st === 'active'), len = max(0.3, b.beatFire - b.beatAt), w = doing ? clamp((t - b.beatAt) / len) : 0, hit = doing && st === 'active' ? t - b.beatFire : -1, odd = b.beat % 2 === 1;
    const weak = !!b.weak, open = st === 'exposed' ? span(el, 0, 0.35) * span(left, 0, 0.35) : 0, base = Math.round(b.yaw / PI) * PI;
    this.root.position.set(b.x, b.y, b.z); this.root.rotation.y = base;
    const flip = cos(base), k9 = this.mark, near = this.spot; near.here = Math.hypot(b.x - RIM.x, b.z - RIM.z) < 14;
    near.pad = near.here ? (PAD.z - b.z) * flip : -9.5; near.edge = near.here ? (EDGE.z - b.z) * flip : -11.5; near.ring = near.here ? (RIM.z - b.z) * flip : -6.5;
    let lx = b.look ? this.toLocal(b.look.x, b.look.z, b, base, _p).x : 0, lz = b.look ? _p.z : -16;
    if (doing) {
      // Khoá chỗ nhắm ngay đầu chiêu (chiêu A: đầu mỗi nhịp), người chạy đi thì đòn vẫn rơi đúng vùng đã báo
      if (k9.a !== a || (a === 'A' && k9.beat !== b.beat)) { k9.a = a; k9.beat = b.beat; k9.t = t; }
      if (t - k9.t < 0.1) { k9.x = lx; k9.z = lz; }
      lx = k9.x; lz = k9.z;
      // A: nhịp chẵn đập nửa sân −X của thế giới, nhịp lẻ nửa kia; điểm rơi quá sâu bên nào thì tay bên đó đập
      const s = a === 'A' ? (odd ? flip : -flip) : lx > 0 ? 1 : -1; k9.side = (s > 0 ? 1 : -1) * (lx * s < -6 ? -1 : 1);
      if (a === 'B') { lx += (min(2, b.beat) - 1) * 14 * flip; lz = near.edge - 11; }   // ba làn lửa cách nhau 14 m
    } else k9.a = '';
    const aimAt = clamp(Math.atan2(-lx, -lz), -0.95, 0.95);
    Object.assign(J, REST); J.sun = ph === 2 ? 0.9 : 0.45; J.lava = 1 + ph * 0.35; J.turn = dead ? 0 : clamp(wrap(b.yaw - base), -0.9, 0.9);
    J.look = dead ? 0 : clamp(aimAt - J.turn, -0.6, 0.6) * 0.55; J.open = ph === 2 ? 0.07 : 0; J.inner = ph === 2 ? 1 : 0; J.spread = ph ? 0.75 : 0; J.hot = 0.27 + ph * 0.24; J.tone = ph;
    let rate = 4, i9 = 0;

    if (intro) {
      const i = i9 = film(b.introT);
      q.rise = J.rise = 17 * (1 - span(i, 0.3, 2.7)); J.eye = 1.6 * span(i, 2.93, 3.12); J.lava = 0.12 + 1.23 * span(i, 3.1, 4.6);
      // Lõi bừng lên trong tiếng gầm rồi khóa lại trước khi trả quyền điều khiển.
      J.open = 0.8 * span(i, 6.8, 7.49) * (1 - span(i, 8.85, 9.5)); J.sun = 0.05 + 0.62 * span(i, 4.5, 5.3) + 1.72 * J.open;
      J.jaw = 0.18 * span(i, 3, 4.35) + 0.82 * span(i, 6.88, 7.26) * (1 - span(i, 8.8, 9.6)); J.nod = -0.39 * span(i, 2.46, 2.82) + 0.49 * span(i, 4.15, 5.7) - 0.25 * span(i, 6.9, 7.25);
      // Nhìn quanh trong lúc cận mặt, rồi nghiêng đầu 3/4 lúc gầm để từ sân vẫn thấy nanh và mắt.
      J.look = 0.19 - 0.42 * (span(i, 3.2, 3.9) - span(i, 4.3, 5.1)) + 0.38 * span(i, 6.4, 7.84); J.turn = 0; J.mane = 0.7 * (span(i, 6.9, 7.3) - span(i, 8.6, 9.4)); rate = 7;
    } else if (doing && hit < 0) {
      if (a === 'A' || a === 'X') { const s = k9.side; J.nod = 0.12 - 0.3 * span(w, 0, 0.5) + 0.3 * span(w, 0.8, 1); J.side = -s * 0.05 * span(w, 0, 0.6); J.jaw = 0.3; J.lava += 0.4 * w; }
      else if (a === 'D') { const k = span(w, 0, 0.5); J.nod = -0.75 * k; J.jaw = 0.5 * k; J.lava = 2.2; J.mane = k; J.roll = 0.16 * sin(t * 13) * k; J.look += 0.18 * sin(t * 9) * k; J.lean = -0.03 * k; rate = 9; }
      else if (a === 'B') { const k = span(w, 0, 0.6); J.nod = b.beat ? 0.1 : -0.55 * k; J.jaw = b.beat ? 0.8 : 0.55 * k; J.sun = 0.8; J.lava = 1.4 + 1.6 * w; J.lean = -0.05 * k; J.mane = 0.8 * k; J.look = clamp(aimAt - J.turn, -0.85, 0.85); J.throat = 0.16 * w; rate = 6; }
      else if (a === 'E') { const k = span(w, 0, 0.6), s = odd ? -1 : 1; J.roll = -s * 0.5 * k; J.look = -s * 0.75 * k; J.nod = 0.5 * k; J.side = -s * 0.05 * k; J.jaw = 0.3; J.lava = 1.8; rate = 6; }
      else if (a === 'C') { J.disc = span(w, 0, 0.55); J.sun = 0.12 + 1.9 * w * w; J.lava = 0.25 + 0.5 * w; J.eye = 2.4; J.nod = -0.2 - 0.25 * span(w, 0.7, 1); J.lean = -0.04 * w; J.open = 0.07 + 0.1 * w * w; J.spread = 0; }
      else if (a === 'F') { J.form = span(w, 0.05, 0.6); J.hot = 0.5 + 1.6 * w; J.nod = -0.3 * span(w, 0, 0.5); J.eye = 2; J.lava = 1.7; J.jaw = 0.25; J.inner = 1; }
      else { const k = span(w, 0, 0.7); J.nod = -0.6 * k; J.jaw = 0.45 * k; J.lava = 2; J.mane = 0.5 * k; }
    } else if (doing) {
      if (a === 'A' || a === 'X') { const s = k9.side; J.nod = 0.3 * (1 - span(hit, 0.2, 0.7)); J.side = s * 0.05 * (1 - span(hit, 0.2, 0.8)); J.jaw = 0.5; J.lava += 0.6; rate = 12; }
      else if (a === 'D') { J.nod = 0.55 * (1 - span(hit, 0.35, 0.8)); J.jaw = 1; J.lava = 2.6; J.mane = -0.5; J.roll = 0.1 * sin(t * 22) * (1 - span(hit, 0, 0.5)); rate = 16; }
      else if (a === 'B') { J.nod = 0.42; J.jaw = 1; J.sun = 0.8; J.lava = 2.4; J.lean = 0.05; J.mane = 1; J.look = clamp(aimAt - J.turn, -0.85, 0.85) + 0.03 * sin(t * 31); J.throat = 0.16; rate = 9; }
      else if (a === 'E') { const s = odd ? -1 : 1, k = this.sweep(b, t); J.roll = -s * 0.5 * (1 - 1.6 * k); J.look = -s * 0.75 * (1 - 2 * k); J.nod = 0.62; J.side = -s * 0.05 * (1 - 2 * k); J.jaw = 0.4; J.lava = 2; rate = 10; }
      else if (a === 'C') { J.disc = 1; J.sun = 5; J.lava = 2.6; J.eye = 2.6; J.nod = -0.45; J.jaw = 1; J.open = 0.42; J.spread = 0; rate = 10; }
      else if (a === 'F') { J.form = 1; J.hot = 2.6; J.nod = 0.25; J.jaw = 0.6; J.eye = 2.4; J.lava = 2.2; rate = 9; }
      else { J.nod = 0.5; J.jaw = 1; J.lava = 2.2; rate = 14; }
    } else if (st === 'solve') {
      const tug = sin(t * 6.1) * 0.5 + sin(t * 13.3) * 0.3;
      if (ph === 0) { J.nod = 0.35 + 0.05 * tug; J.jaw = 0.4; J.lean = 0.05 + 0.008 * tug; J.roll = 0.05 * tug; J.wrist = 0.12; }
      else if (ph === 1) { J.nod = -0.2 + 0.1 * tug; J.jaw = 0.75; J.roll = 0.1 * tug; J.throat = 0.2; J.lava = 2; }
      else { J.disc = 1; J.sun = 1.6 + 0.4 * sin(t * 7); J.lean = 0.045 + 0.006 * tug; J.nod = -0.15 + 0.05 * tug; J.jaw = 0.6; J.open = 0.14 + 0.015 * tug; J.eye = 2.2; J.spread = 0; }
      rate = 8;
    } else if (st === 'exposed') {
      rate = 7; J.turn = clamp(wrap(b.yaw - base), -0.9, 0.9); J.look = 0;
      if (ph === 0) { J.nod = 0.42 + 0.05 * sin(t * 2.1); J.jaw = 0.5; J.wrist = open; J.look = -0.22 * open; J.lean = 0.03 * open; }
      else if (ph === 1) { J.nod = -1.15 * open + 0.04 * sin(t * 2.3); J.jaw = 1; J.throat = open; J.lean = -0.03 * open; J.mane = 0.4; }
      else { J.open = open; J.sun = 2.3 + sin(t * 7) * 0.4; J.jaw = 0.7; J.nod = -0.38; J.lean = -0.02; J.spread = 1.1; }
    } else if (st === 'shift') {
      const k = span(el, 0.15, 0.6) * (1 - span(el, 1.45, 2)); J.jaw = max(0.08, k); J.nod = -0.6 * k; J.lava = 1 + ph * 0.35 + 1.6 * k; J.mane = 1.1 * k; J.eye = 1 + 1.4 * k; J.lean = -0.04 * k; J.burst = sin(PI * clamp((el - 0.15) / 1.5)); J.hot += 1.6 * k; J.look = 0.06 * sin(t * 23) * k; rate = 8;
      J.inner = ph === 2 ? span(el, 0.7, 1.5) : 0; J.spread = ph === 1 ? 0.75 * span(el, 0.3, 1) : 0.75; J.tone = ph - 1 + span(el, 0.2, 1.2); if (ph === 2) J.sun = 0.45 + 2 * k;
    } else if (dead) {
      // Ngửa cổ gầm nấc cuối, hai tay thu về ôm lõi, cả thân chìm xuống giếng; vành đồng rời lưng nằm ngang miệng giếng, quay mãi
      const cry = 1 - span(el, 0.35, 0.9); J.nod = -0.6 * cry + 0.85 * (1 - cry); J.jaw = 0.9 * cry + 0.2; J.lean = 0.07 * (1 - cry); J.eye = 1.6 * (1 - span(el, 0.8, 2.4)); J.lava = 1.6 * (1 - span(el, 0.6, 2.8)); J.sun = 2.2 * (1 - span(el, 1.2, 3));
      J.open = 0.8 * span(el, 0, 0.35); J.rise = 23 * clamp((el - 1.15) / 2.55) ** 1.7; J.lay = span(el, 0.7, 2.7); J.inner = 1; J.hot = 0.75; J.spread = 0.25; rate = 7;
    } else if (st === 'track') { J.nod = 0.1; J.eye = 1.6; J.look = clamp(aimAt - J.turn, -0.6, 0.6); }

    // Hết thời gian bắn thì khóa ngực ngay, kể cả giữa nhịp gầm.
    if (!intro && !dead) { q.rise = 0; if (!(st === 'exposed' && ph === 2) && !doing && st !== 'solve') q.open = min(q.open, max(J.open, q.open - dt * 6)); }
    for (const k of KEYS) q[k] = damp(q[k], J[k], k === 'rise' ? (dead ? 14 : 5) : k === 'open' ? (intro ? 9 : 16) : k === 'sun' ? 6 : k === 'lava' || k === 'hot' ? 5 : k === 'eye' ? 9 : k === 'turn' ? 8 : k === 'look' ? max(4.5, rate) : k === 'wrist' || k === 'throat' ? 11 : k === 'lay' ? 9 : k === 'form' || k === 'disc' || k === 'inner' || k === 'spread' ? 6 : k === 'burst' ? 14 : rate, dt);

    m.root.position.set(0, -q.rise, 0); m.root.visible = q.rise < 22;
    m.body.rotation.set(sin(t * 0.7) * 0.012 - q.lean, q.turn, sin(t * 0.55) * 0.02 + q.side, 'YXZ');
    // Lấy tâm lõi ngực làm trục cho chuyển động thở, không để lõi trôi khỏi vùng trúng đạn.
    m.body.position.set(-sin(q.turn) * 3.2, 7, -cos(q.turn) * 3.2).sub(_a.copy(m.core.position).applyQuaternion(m.body.quaternion));
    m.coil.rotation.y = sin(t * 0.25) * 0.08;
    m.head.position.y = 15.28 + (intro ? 0.29 * span(i9, 2.4, 2.85) * (1 - span(i9, 4, 4.65)) : 0);
    m.head.rotation.set(-0.34 - q.nod * 0.7 + sin(t * 0.9) * 0.034, q.look + sin(t * 0.5) * 0.086, sin(t * 0.63) * 0.044 + q.roll, 'YXZ');
    m.jaw.rotation.x = -0.15 - q.jaw * 0.54;
    m.mane.rotation.set(sin(t * 1.6) * 0.055 - q.jaw * 0.13 - q.mane * 0.1, sin(t * 0.8) * 0.074, sin(t * 11) * 0.03 * abs(q.mane)); m.mane.scale.set(1 + 0.1 * q.mane, 1 + 0.1 * q.mane, 1 + 0.16 * max(0, q.mane));
    for (const k of [-1, 1]) {
      const s = k > 0 ? 1 : 0, broke = b.locks[s ? 'k2' : 'k1'] === 'broken' && ph === 2 && !dead, v = max(q.open, broke ? 0.34 * span(this.snap[s], 0, 0.3) : 0), h = m.halves[s];
      this.snap[s] = broke ? this.snap[s] + dt : 0;
      h.position.set(k * v * 1.87, 7 - v * 0.65, -3.85 + v * 0.35); h.rotation.y = -k * v * 0.09;
    }
    m.core.rotation.z = t * 0.2;
    m.sun.color.setRGB(5.6, 2.46, 0.68).multiplyScalar(q.sun);
    m.lava.color.copy(LAVA[0]).lerp(LAVA[1], min(1, q.tone)).lerp(LAVA[2], max(0, q.tone - 1)).multiplyScalar(q.lava * 1.92); setGlow(m.eyes, q.eye * 1.87 + 0.01);
    const pulse = weak ? 1.75 + sin(t * 9) * 0.75 : 0.8;
    g.wrist.pose(q.wrist, pulse); g.throat.pose(q.throat, a === 'B' && doing ? 1.4 : pulse);
    m.root.updateMatrix(); m.body.updateMatrix(); m.head.updateMatrix();

    this.arms(b, t, dt, { doing, w, len, hit, open, i9, el });
    this.halo(b, t, dt, doing, w, hit, el);
    this.chains(b, t, i9, el);
    this.whips(b, t, doing, w, hit, odd);
  }
  private toLocal(x: number, z: number, b: BossPose, base: number, out: THREE.Vector3) { const dx = x - b.x, dz = z - b.z, c = cos(base), s = sin(base); return out.set(dx * c - dz * s, 0, dx * s + dz * c); }
  /** Điểm trong hệ của thân (hoặc đầu) sang hệ của gốc. */
  private fromBody(p: THREE.Vector3, head = false) { if (head) p.applyMatrix4(this.m.head.matrix); return p.applyMatrix4(this.m.body.matrix).applyMatrix4(this.m.root.matrix); }
  /** Tiến độ quét râu: hết nhịp là hết nửa vòng (2 giây nếu nhịp không ghi thời gian). */
  private sweep(b: BossPose, t: number) { const secs = b.beatEnd > b.beatFire ? b.beatEnd - b.beatFire : 2; return ease((t - b.beatFire) / secs); }

  /** Hai tay: chống bệ, giơ cao rồi đập xuống chỗ đã khoá (`mark`), chìa khớp vuốt, ôm lõi. */
  private arms(b: BossPose, t: number, dt: number, o: { doing: boolean; w: number; len: number; hit: number; open: number; i9: number; el: number }) {
    const m = this.m, q = this.p, st = b.state, a = this.act, ph = b.phase, to = this.mark, HOME_Z = this.spot.pad, dead = st === 'dead', intro = st === 'intro', playing = !dead && !intro;
    for (let i = 0; i < 2; i++) {
      const h = this.hands[i], sx = i ? -1 : 1, mine = o.doing && (a === 'A' || a === 'X') && to.side === sx;
      let x = sx * HOME_X, z = HOME_Z, y = 0, pitch = 0, inward = 0, go = 2.5, lift = 9;
      if (mine && o.hit < 0) {
        const secs = o.w * o.len, end = o.len - secs, top = a === 'A' ? 6.5 : 3.2; h.held = true; h.tx = to.x; h.tz = min(to.z, HOME_Z - 1);
        y = top * span(secs, 0, 0.7) * (end < 0.16 ? 1 - span(0.16 - end, 0, 0.16) : 1); pitch = -0.3 * span(y, 1.1, 4); go = o.w > 0.6 ? 14 : 3.5; if (end < 0.16) lift = 40;
      } else if (mine) lift = 60;
      if (h.held && ((a === 'A' || a === 'X') && (o.doing || (st === 'recover' && o.el < 0.5)) || (st === 'solve' && ph === 0))) { x = h.tx; z = h.tz; if (!mine) go = 14; if (st === 'solve') y = 0.05 + 0.07 * sin(t * 15 + i * 2); }
      else h.held = false;
      // Khớp vuốt phải lộ: tay phải giơ lên trước ngực, bàn tay rũ xuống nên mu cổ tay quay ra sân
      // (tính theo hướng ngực để hộp trúng đạn xoay theo `yaw` vẫn khớp).
      if (st === 'exposed' && ph === 0 && !i) { const k = o.open, c = cos(q.turn), s = sin(q.turn), hx = 4.5 + 0.12 * sin(t * 1.3); x = hx * c - 12.4 * s; z = -hx * s - 12.4 * c; y = 3.3 * k + 0.1 * sin(t * 1.9); pitch = -0.78 * k; inward = q.turn * k; go = 9; lift = 7; }
      if (dead) { const hug = span(o.el, 0.3, 1.05); x = sx * (HOME_X + (1.9 - HOME_X) * hug); z = HOME_Z + (-6.6 - HOME_Z) * hug; y = 4.4 * hug + 2.2 * sin(PI * hug); pitch = 0.75 * hug; inward = sx * 1.0 * hug; go = 30; lift = 30; }
      let retreat = 0;
      if (intro) { y = i ? -18 + 27 * span(o.i9, 2.4, 3.7) - 9 * span(o.i9, 4.2, 4.6) : -18 + 27 * span(o.i9, 3, 4.3) - 9 * span(o.i9, 4.9, 5.3); const s = i ? 0 : 0.6; retreat = 1.42 * (1 - span(o.i9, 3.4 + s, 3.9 + s)); go = lift = 400; }
      h.x = damp(h.x, x, go, dt); h.z = damp(h.z, z, go, dt); h.y = damp(h.y, y, lift, dt); h.pitch = damp(h.pitch, pitch, dead ? 30 : 9, dt); h.inward = damp(h.inward, inward, 30, dt);
      // Móng vòng qua mép giếng: khi đập xuống sân rồi thu tay, nhấc ngón lên qua gờ thay vì kéo xuyên đá,
      // kể cả khi đập chéo sang cánh sân.
      const f = HOME_Z - h.z, dx = abs(h.x), away = 1 - span(dx, 16.85, 17.38), front = span(abs(f), 0.025, 0.265) * (1 - span(f, 3.45, 4.3)) * (1 - span(-f, 1.05, 1.65));
      const rim = 0.78 * max(front * away, span(dx, 11.25, 11.56) * away * (1 - span(f, 3.45, 4.3))), hand = m.hands[i];
      hand.position.set(h.x, (playing ? max(rim, h.y) : h.y) - (dead ? q.rise : 0), h.z + retreat); hand.rotation.set(h.pitch, h.inward, 0, 'YXZ');
      // Cánh tay nối vai với cổ tay, khuỷu gồ lên và ra ngoài; ôm lõi thì khuỷu hạ xuống
      this.fromBody(_a.set(sx * SHOULDER[0], SHOULDER[1], SHOULDER[2])); _b.set(0, 1.75, 0.55).applyEuler(hand.rotation).add(hand.position);
      const hug = dead ? span(o.el, 0.3, 1.05) : 0; _c.addVectors(_a, _b).multiplyScalar(0.5); _c.y += 3.32 - 3.1 * hug; _c.x += sx * (2.58 + 1.6 * hug); _c.z -= 1.6 * hug;
      const arm = m.arms[i]; this.limb(arm.up, _a, _c); this.limb(arm.low, _c, _b); arm.elbow.position.copy(_c);
      hand.visible = arm.up.visible = arm.low.visible = arm.elbow.visible = m.root.visible;
    }
  }
  private limb(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) { const l = a.distanceTo(b); m.position.copy(a); m.quaternion.setFromUnitVectors(Z, _d.subVectors(b, a).normalize()); m.scale.set(1, 1, l); }

  /**
   * Vành thiên đồng: pha 1 vành vỡ tám mảnh, pha 2 đủ mười hai mảnh nứt rời, pha 3 thêm vành trong quay ngược.
   * C: khép thành nhật thực; F: ghép ba vòng ngắm bắn ba chùm tia; D: ba vảy bật khỏi sừng; chết: nằm ngang miệng giếng, quay mãi.
   */
  private halo(b: BossPose, t: number, dt: number, doing: boolean, w: number, hit: number, el: number) {
    const m = this.m, g = this.g, q = this.p, ph = b.phase, st = b.state, dead = st === 'dead', gain = st === 'shift' && ph === 1 ? span(el, 0.35, 1.4) : ph > 0 ? 1 : 0;
    this.spin += dt * (0.082 + 0.05 * ph + 0.5 * q.disc + 1.1 * q.burst + (dead ? 0.22 : 0)) * (1 - 0.7 * q.form);
    // Gắn theo thân; lúc chết hạ dần xuống nằm ngang trên miệng giếng, hơi nghiêng về phía sân
    this.fromBody(_a.copy(HALO)); _a.y = max(_a.y, dead ? HALO.y - 13.3 * q.lay : -99); if (dead) _a.lerp(_b.set(0, 1.25, 0.4), q.lay);
    g.ring.position.copy(_a); g.ring.quaternion.copy(m.body.quaternion); if (q.lay > 0.001) g.ring.quaternion.slerp(_q.setFromAxisAngle(X, PI / 2 - 0.13), q.lay);
    g.ring.visible = !(st === 'intro' && q.rise > 16.5);
    const put = (k: number, angle: number, cx: number, cy: number, cz: number, dr: number, tilt: number, twist: number, s: number) => {
      _m.compose(_p.set(cx, cy, cz), _q.setFromEuler(_e.set(tilt, 0, 0)).multiply(_r.setFromAxisAngle(Z, angle)), _s.setScalar(max(0.0001, s)));
      _m.multiply(M2.compose(_p.set(dr, 0, 0), _r.setFromAxisAngle(Y, twist), _s.setScalar(1))); g.face.setMatrixAt(k, _m); g.trim.setMatrixAt(k, _m);
    };
    for (let i = 0; i < 12; i++) {
      const lost = LOST.includes(i), have = lost ? gain : 1, odd = i % 2 ? 1 : -1, near = lost ? 7 * (1 - gain) : 0, float = q.spread * (0.55 + 0.45 * sin(t * 1.3 + i * 1.9));
      const angle = this.spin + (i * PI) / 6, dr = near + float + q.burst * (1.6 + (i % 3) * 0.7) - 0.25 * q.disc, twist = q.spread * 0.2 * odd * sin(t * 0.8 + i) + q.burst * 0.9 * odd, z = (i % 3) * 0.39 * (1 - 0.6 * q.disc) * (1 - 0.85 * q.lay);
      const gx = ((i % 3) - 1) * 7, f = ease(q.form * 1.35 - (i % 4) * 0.1), gy = i % 3 === 1 ? 8.4 : 0.6, slot = Math.floor(i / 3) * (PI / 2) + t * 1.6;
      // Vòng cung ngắn nhất từ chỗ trên vành sang chỗ trên vòng ngắm
      const turn = wrap(slot - angle);
      put(i, angle + turn * f, gx * f, gy * f, z * (1 - f) - 5.6 * f, dr * (1 - f), 0.5 * f, twist * (1 - f), have * (1 - 0.6 * f));
    }
    const inner = q.inner * (1 - q.disc) * (1 - q.form * 0.99);
    for (let i = 0; i < 12; i++) put(12 + i, -this.spin * 1.6 + ((i + 0.5) * PI) / 6, 0, 0, 1.25 - 1.0 * q.lay, -1.3 + 0.35 * sin(t * 1.7 + i * 2.4) + q.burst * 1.2, 0, 0.25 * sin(t + i * 1.7), 0.62 * inner);
    // Ba vảy đồng của chiêu D: nứt khỏi vành cạnh sừng, bay lên xoay tròn rồi vút lên trời
    const shed = doing && this.act === 'D';
    for (let i = 0; i < 3; i++) { const k = shed ? span(w, 0.15 + i * 0.12, 0.6 + i * 0.12) : 0, up = shed && hit >= 0 ? hit * 34 : 0; put(24 + i, t * 3 + i * 2, (i - 1) * 4.4, 5 + 2.6 * k + up + (i === 1 ? 1.6 : 0), -2.6, -7.1, 0.35, t * 5 + i, k * 0.62 * (shed && hit > 0.6 ? 0 : 1)); }
    (g.face.material as THREE.MeshStandardMaterial).emissiveIntensity = q.hot;
    g.face.count = g.trim.count = shed ? 27 : q.inner > 0.01 ? 24 : 12;
    g.face.instanceMatrix.needsUpdate = g.trim.instanceMatrix.needsUpdate = true;
    m.eclipse.visible = q.disc > 0.01; m.eclipse.scale.setScalar(max(0.01, q.disc)); m.eclipse.rotation.z = this.spin;

    // Ba chùm tia cách nhau 7 m, giữa là chỗ người bị nhắm lúc khoá, quét một lần từ mép giếng ra cuối sân
    const live = doing && this.act === 'F' && q.form > 0.5 && (hit >= 0 ? t < (b.beatEnd > b.beatFire ? b.beatEnd : b.beatFire + 1.2) : w > 0.62);
    g.beams.count = live ? 3 : 0;
    if (live) {
      const k = hit >= 0 ? this.sweep(b, t) : 0, charge = hit >= 0 ? 1 : 0.16 * span(w, 0.62, 1), fat = hit >= 0 ? 1 + 0.08 * sin(t * 47) : 0.75;
      for (let i = 0; i < 3; i++) {
        _a.set((i - 1) * 7, i === 1 ? 8.4 : 0.6, -5.6).applyQuaternion(g.ring.quaternion).add(g.ring.position); _b.set(this.mark.x + (i - 1) * 7, 0, this.spot.edge - 1 - 23 * k);
        const l = _d.subVectors(_b, _a).length(); g.beams.setMatrixAt(i, _m.compose(_a, _q.setFromUnitVectors(Z, _d.divideScalar(l)), _s.set(fat, fat, l * charge)));
      }
      setGlow(g.beamGlow, 2.2 + 0.7 * sin(t * 39)); g.beams.instanceMatrix.needsUpdate = true;
    }
  }

  /** Xích từ hai tời (sân Giếng Thiên Đồng) tới móc trên giáp ngọc: chùng khi thường, duỗi thẳng khi khóa sáng, vỡ thì rơi xuống sàn. */
  private chains(b: BossPose, t: number, i9: number, el: number) {
    const g = this.g, q = this.p, m = this.m, ph = b.phase; let n = 0;
    for (let i = 0; i < 2; i++) {
      // 0: khóa k1 bên −X (tời ở x = 40 của sân), 1: khóa k2 bên +X (tời ở x = 24)
      const side = i ? 1 : -1, key = i ? 'k2' : 'k1', lit = ph === 2 && b.locks[key] === 'lit', half = m.halves[i], w = WINCH[i], c = cos(this.root.rotation.y);
      if (this.spot.here) _a.set((w.x - b.x) * c, 1.35, (w.z - b.z) * c); else _a.set(side * 8, 1.35, -15.5);   // đứng ngoài sân 5 (trang xem mẫu): lấy khoảng cách chuẩn
      half.updateMatrix(); this.fromBody(_b.set(side * 1.56, -0.07, -0.62).applyMatrix4(half.matrix));
      const f = this.snap[i], drop = f > 0 ? min(1, f * 1.9) : 0; if (drop) _b.lerp(_p.set(side * 5.4, 0.9, -12.6), drop * drop);
      const slack = drop ? 1.25 * (1 - drop) + 0.06 : lit || b.state === 'solve' || q.open > 0.3 ? 0.12 : ph === 2 ? 0.5 : 1.25, N = LINKS, length = _a.distanceTo(_b);
      for (let j = 0; j < N; j++) {
        const u = (j + 0.5) / N; _c.lerpVectors(_a, _b, u); _c.y -= sin(u * PI) * slack; if (lit) _c.y += sin(t * 38 + j) * 0.02;
        _d.subVectors(_b, _a); _d.y -= cos(u * PI) * PI * slack;
        _q.setFromUnitVectors(Y, _d.normalize()).multiply(_r.setFromAxisAngle(Y, j % 2 ? PI / 2 : 0));
        g.chain.setMatrixAt(n++, _m.compose(_c, _q, _s.set(1, length / N * 1.65, 1)));
      }
      // Vòng khóa sáng quanh khuyên móc
      const k = lit ? 1 + 0.07 * sin(t * 9) : 0.0001; _m.compose(_p.set(side * 1.56, -0.07, -0.42), _q.identity(), _s.set(k, k, k)); g.hooks.setMatrixAt(i, _m.premultiply(half.matrix));
    }
    // Chỉ kéo xích lên ở cú cắt sang khóa ngực, để thấy rõ cả hai móng đáp xuống.
    g.chain.count = !(b.state === 'intro' && i9 < 5.6 || b.state === 'dead' && el > 0.45) ? n : 0; g.chain.instanceMatrix.needsUpdate = true;
    g.hooks.visible = ph === 2 && (b.locks.k1 === 'lit' || b.locks.k2 === 'lit'); g.hooks.instanceMatrix.needsUpdate = true; setGlow(g.hookGlow, 2.4 + sin(t * 9) * 1.1);
  }

  /** Râu thép của chiêu E: vươn từ mép mõm xuống vành 13–17 m quanh giữa giếng, quét nửa vòng phía sân (nhịp chẵn từ phải sang trái, nhịp lẻ ngược lại). */
  private whips(b: BossPose, t: number, doing: boolean, w: number, hit: number, odd: boolean) {
    const g = this.g, back = this.act === 'E' && b.state === 'recover' ? 1 - span(t - b.at, 0, 0.35) : 0, cz = this.spot.ring, on = this.act === 'E' && (doing || back > 0.01);
    g.whip.count = on ? WHIP * 2 : 0; if (!on) return;
    const s = odd ? -1 : 1, reach = hit >= 0 ? 1 : doing ? span(w, 0.12, 0.6) : back, k = hit >= 0 ? this.sweep(b, t) : doing ? 0 : 1, high = hit >= 0 ? 0.55 : doing ? 3.6 * (1 - span(w, 0.9, 1)) + 0.55 : 3; let n = 0;
    for (let i = 0; i < 2; i++) {
      this.fromBody(_a.set((i ? -1 : 1) * 0.75, -0.02, -3.55), true);
      const ang = s * (1.5 - 3 * k) + (i ? 0.2 : 0) * s, tail = ang + s * 0.5 * (hit >= 0 ? sin(PI * k) + 0.25 : 0);   // thân râu trễ sau ngọn
      _b.set(sin(ang) * (15.6 - i * 1.4), high, cz - cos(ang) * (15.6 - i * 1.4)); _b.lerpVectors(_a, _b, 0.12 + 0.88 * reach);
      _c.set(sin(tail) * 11, 11.5 - 3 * (1 - reach) + i, cz * 0.7 - cos(tail) * 9.5).lerp(_a, 1 - reach);
      for (let j = 0; j < WHIP; j++) {
        const u = (j + 0.5) / WHIP, v = 1 - u, r = 0.2 * (1 - 0.72 * u) * (0.35 + 0.65 * reach);
        _p.set(0, 0, 0).addScaledVector(_a, v * v).addScaledVector(_c, 2 * u * v).addScaledVector(_b, u * u); _p.y += sin(t * 12 - u * 9) * 0.22 * u;
        _d.subVectors(_c, _a).multiplyScalar(2 * v).addScaledVector(_s.subVectors(_b, _c), 2 * u); const l = _d.length() / WHIP;
        g.whip.setMatrixAt(n++, _m.compose(_p, _q.setFromUnitVectors(Z, _d.normalize()), _s.set(r, r, l * 0.98)));
      }
    }
    g.whip.instanceMatrix.needsUpdate = true;
  }
}
const M2 = new THREE.Matrix4();
export const view = (): BossView => new HacLongView();
