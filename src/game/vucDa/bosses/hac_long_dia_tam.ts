import * as THREE from 'three';
import { singing, type Voice } from '../mouth';
import { toWorld } from '../../../world/kheVong/layout';
import { dragonModel, SHOULDER, type DragonModel } from '../models';
import { setGlow } from '../sculpt';
import type { BossPose, BossView } from '../zodiac';
import type { Strike, Shape } from '../strikes';
import { dragonGear, LINKS, WHIP, type DragonGear } from './hac_long_phu';
import { aim, C, HOME, LAVA as LAKE, LongBay, M } from './hac_long_dia_tam_bay';
import { DragonFx } from './hac_long_fx';

/**
 * Thìn · Hắc Long Thiên Đồng. Phim chạy theo đồng hồ chung với máy quay, trong trận các khớp bám mục tiêu.
 * Gốc hình đứng ở miệng giếng, trục giếng cố định theo hướng gốc (bội của π gần `yaw` nhất); phần `yaw` lệch chỉ xoay ngực.
 * Toạ độ trong file là hệ của gốc: −Z về phía người chơi, +X bên phải con rồng, mép giếng ở z = −11,5.
 */
const clamp = (k: number, a = 0, b = 1) => Math.min(b, Math.max(a, k));
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
const { sin, cos, max, min, abs, PI } = Math;

const REST = { rise: 0, open: 0, sun: 0.4, jaw: 0.08, nod: 0, roll: 0, lava: 1, eye: 1, turn: 0, look: 0, lean: 0, side: 0, disc: 0, mane: 0, wrist: 0, throat: 0, form: 0, spread: 0, burst: 0, inner: 0, lay: 0, hot: 0.27, tone: 0,
  up: 0, fwd: 0, tilt: 0, gain: 1, dish: 0, orbit: 0, gild: 1, heat: 0, tips: 0, drape: 0, haul: 0, stone: 0, coal: 0, molten: 0 };
type Joints = typeof REST;
const KEYS = Object.keys(REST) as (keyof Joints)[];
/** Tay chống trên bệ: cách trục 9 m, cách gờ giếng 2 m. Tay 0 bên phải (+X), tay 1 bên trái. */
const HOME_X = 9, HALO = new THREE.Vector3(0, 15.75, 2.4);
/** Màu vết nứt dung nham theo pha: đỏ, cam, vàng kim. */
const LAVA = [0xff330b, 0xff5a10, 0xff9a24].map((h) => new THREE.Color(h));
/** Mốc trên sân Giếng Thiên Đồng: hai tời (bên −X, bên +X của rồng), bệ chống tay, mép giếng, tâm vòng quét râu. */
const WINCH = [toWorld(5, 40, 21), toWorld(5, 24, 21)], PAD = toWorld(5, 32, 27), EDGE = toWorld(5, 32, 25), RIM = toWorld(5, 32, 30);
/**
 * Dáng riêng từng pha (theo ảnh mẫu, người dùng 2026-12-29 chê ba pha giống nhau):
 * 1: rình thấp chồm ra miệng giếng, đồng xỉn, không vành, xích ghìm vào bệ; 2: vươn cao trước vành nanh ghép kín có mắt rồng cháy, một vuốt giơ, ngọn bờm bắt lửa;
 * 3: vành nổ thành mười hai lưỡi bay quanh người, hai nắm vuốt giật căng xích tời, ngực nứt lộ lõi.
 */
const STANCE: Partial<Joints>[] = [
  { up: -3.1, fwd: 2.1, tilt: 0.3, gain: 0, gild: 0.22, stone: 1, sun: 0.2, lava: 0.62, eye: 0.85, hot: 0.05, nod: -0.05, jaw: 0.3 },
  { up: 1.5, tilt: -0.1, dish: 1, gild: 1, sun: 0.9, lava: 1.75, eye: 1.5, hot: 1.05, tips: 1.15, coal: 1, drape: 1, jaw: 0.22, nod: -0.12 },
  { up: 2.3, tilt: -0.07, orbit: 1, inner: 1, gild: 1.2, sun: 2.1, lava: 2.3, eye: 2.1, hot: 1.7, tips: 0.55, molten: 1, heat: 1, open: 0.24, haul: 1, jaw: 0.4, nod: -0.3 },
];
/** Dáng đứng trong phim lúc nghe và lúc nói: đã trồi hẳn lên, hai tay chống bệ, cúi nhìn đội. */
const STAND: Partial<Joints> = { up: -1, fwd: 0.9, tilt: 0.12, nod: 0.3, jaw: 0.1, eye: 1.1, sun: 0.34, lava: 0.95, stone: 1, gild: 0.5, hot: 0.3 };
/** Hai tay khi không chống bệ, từng pha: x (ra ngoài), y, z, ngửa cổ tay, khuỷu hạ 0…1, độ nắm. Tay 0 bên phải. */
const GUARD = [null,
  [[9.9, 5.3, -10.1, 0.3, 0.3, 0.12], [9.3, 13.2, -6.2, 1.42, 1, 0.34]],
  [[9.4, 14.9, -5.2, 1.3, 1, 1], [9.4, 14.9, -5.2, 1.3, 1, 1]],
] as const;
/** Chiều dài cánh tay trên và dưới khi co khuỷu. */
const BONE = [6.6, 7.4];
/** Mảnh vành vắng mặt trong phim (vành vỡ), cuối phim rơi nốt xuống giếng, pha 2 cả mười hai phóng lên ghép lại. */
const LOST = [2, 5, 6, 9];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _w = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

export class HacLongView implements BossView {
  root = new THREE.Group();
  readonly m: DragonModel;
  private g: DragonGear;
  private fx: DragonFx;
  /** Thân dài bay trên trời lúc ra mắt. */ private bay: LongBay;
  /** Phần thân đứng đang giấu trong lúc bay, và trước đó nó có hiện không. */ private hid: [THREE.Object3D, boolean][] = [];
  private lane?: Extract<Shape, { k: 'strip' }>;
  private p: Joints = { ...REST };
  private want: Joints = { ...REST };
  /** Bàn tay: vị trí đang có, chỗ vừa đập (null: đang chống bệ). */
  private hands = [0, 1].map(() => ({ x: 0, y: 0, z: 0, pitch: 0, inward: 0, held: false, tx: 0, tz: 0, bend: 0, grip: 0 }));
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
    this.fx = new DragonFx(this.m); this.bay = new LongBay(this.m, this.g.skin);
    this.root.add(this.m.root, ...this.m.hands, ...this.m.arms.flatMap((a) => [a.up, a.low, a.elbow]), this.g.ring, this.g.chain, this.g.whip, this.g.beams, this.fx.lights);
    this.reset();
  }
  reset() {
    this.lane = undefined; this.landed();
    Object.assign(this.p, REST); this.snap = [0, 0]; this.spin = 0; this.act = ''; this.mark.a = '';
    this.hands.forEach((h, i) => Object.assign(h, { x: i ? -HOME_X : HOME_X, y: 0, z: this.spot.pad, pitch: 0, inward: 0, held: false, tx: 0, tz: 0, bend: 0, grip: 0 }));
  }
  /** Hết bay: trả lại thân đứng. */
  private landed() { for (const [o, on] of this.hid) o.visible = on; this.hid.length = 0; this.bay.root.visible = false; }
  /** Đang bay: gốc hình nằm ở đầu rồng, thân đứng giấu hết chỉ chừa cái đầu, chuỗi khúc vảy nối liền sau gáy. */
  private fly(b: BossPose, base: number) {
    const m = this.m, g = this.g, f = this.bay, i = b.introT, q = this.p, dip = span(i, M.face + 0.35, M.dive) * (1 - span(i, M.dive, 0.8)), c = cos(base), s = sin(base);
    if (!this.hid.length) for (const o of [...m.body.children, m.coil, g.ring, g.chain]) if (o !== m.head) this.hid.push([o, o.visible]);
    f.pose(i); this.root.position.set(b.x + f.head.x * c + f.head.z * s, b.y + f.head.y, b.z - f.head.x * s + f.head.z * c);
    // Đầu liếc xuống sân lúc lượn qua trước mặt đội, ngửa hàm lúc lao xuống
    m.head.rotation.set(0.05 * sin(i * 2.3) - 0.3 * dip, -0.16 * dip + 0.07 * sin(i * 1.7), 0.06 * sin(i * 2.9), 'YXZ'); m.head.position.y = 15.28;
    m.body.quaternion.copy(f.turn); m.body.position.copy(m.head.position).applyQuaternion(f.turn).negate(); m.root.position.set(0, 0, 0); m.root.visible = f.head.y > LAKE - 7;
    m.mane.rotation.set(sin(i * 9) * 0.045 - 0.12 * q.mane, sin(i * 6.5) * 0.06, sin(i * 15) * 0.035); m.mane.scale.set(1 - 0.06 * q.mane, 1 - 0.06 * q.mane, 1 + 0.34 * q.mane);
  }
  /** Giấu phần không bay. Gọi cuối khung vì các lớp xác và tay tự bật lại mỗi khung. */
  private bare() { for (const [o] of this.hid) o.visible = false; for (const [i, a] of this.m.arms.entries()) a.up.visible = a.low.visible = a.elbow.visible = this.m.hands[i].visible = false; }
  setLane(b: BossPose, strikes: readonly Strike[], reduced: boolean) {
    this.fx.reduced = reduced;
    const s = b.action === 'B' && (b.state === 'warn' || b.state === 'active')
      ? strikes.find(o => o.owner === -1 && !o.mark && o.shape.k === 'strip' && abs(o.fire - b.beatFire) < 0.05)?.shape : null;
    this.lane = s?.k === 'strip' ? s : undefined;
  }

  update(b: BossPose, t: number, dt: number, _floorAt?: unknown, voice?: Voice | null) {
    const m = this.m, g = this.g, q = this.p, J = this.want, st = b.state, a = b.action || (st === 'recover' ? this.act : ''), ph = b.phase, el = t - b.at, left = b.until > b.at ? b.until - t : 9, dead = st === 'dead', intro = st === 'intro', fly = intro && b.boast === undefined && b.introT < M.gone + 0.12;
    if (!this.bay.root.parent) this.root.add(this.bay.root);   // gắn sau khi bo mịn: thân bay không được tính vào độ mịn của thân đứng
    if (!fly && this.hid.length) this.landed();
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
      if (a === 'B') {
        const lane = this.lane;
        if (lane) {
          const d = lane.len * (0.25 + 0.58 * this.sweep(b, t));
          this.toLocal(lane.x - sin(lane.yaw) * d, lane.z - cos(lane.yaw) * d, b, base, _p);
          lx = _p.x; lz = _p.z;
        } else { lx += (min(2, b.beat) - 1) * 14 * flip; lz = near.edge - 11; }
      }
    } else k9.a = '';
    const aimAt = clamp(Math.atan2(-lx, -lz), -0.95, 0.95);
    Object.assign(J, REST, intro || dead ? null : STANCE[ph]); J.tone = ph; J.turn = dead ? 0 : clamp(wrap(b.yaw - base), -0.9, 0.9);
    J.look = dead ? 0 : clamp(aimAt - J.turn, -0.6, 0.6) * 0.55;    let rate = 4;

    let swell = 1;
    if (fly) {
      const i = b.introT; Object.assign(q, J, { eye: 2.3, lava: 2.3, gild: 1, hot: 0, sun: 0, mane: 0.5 + 0.5 * span(i, M.dive - 0.2, M.dive + 0.3), jaw: 0.3 + 0.12 * sin(i * 2.1) + 0.6 * span(i, 0.28, 0.6) });
    } else if (intro) {
      const i = b.introT, s = b.boast ?? 0, k = b.boast === undefined ? 0 : 1;
      Object.assign(J, STAND); J.turn = 0;
      // Trồi lên: gập đầu rẽ dung nham, hai tay đã ghì bệ nên thân bị kéo vọt lên, quá đà một chút rồi ngồi xuống thế đứng
      const climb = span(i, M.rise, M.top), over = span(i, M.top - 0.42, M.top - 0.12) * (1 - span(i, M.top - 0.12, M.stood)), wet = 1 - span(i, M.top - 0.5, M.stood);
      J.rise = 34.6 * (1 - climb); J.up += 1.5 * over; J.nod += 0.5 * (1 - span(i, M.top - 0.75, M.top - 0.3)) - 0.3 * over; J.lava += 1.5 * wet; J.eye = 1.1 * span(i, M.top - 0.5, M.top - 0.3) + 1.5 * over; J.mane = 0.9 * wet; J.roll = 0.09 * sin(i * 7) * wet; J.hot += 0.6 * wet;
      if (k) {
        // "You woke the dragon": mắt rực, vươn hết cỡ khỏi giếng, ngực phồng, từng tay nhấc lên bổ vuốt vào bệ
        const wake = span(s, C.blaze - 0.02, C.blaze + 0.03), tall = span(s, C.up, C.top) * (1 - span(s, C.full + 0.01, C.whip)), jolt = (c: number) => span(s, c - 0.012, c + 0.004) * (1 - span(s, c + 0.004, c + 0.06)), left = jolt(C.dig[0]), right = jolt(C.dig[1]);
        // "Now you": ngửa cổ hút hơi, lửa dâng từ ngực lên họng; "burn": quật tới, phun
        const draw = span(s, C.draw, C.full) * (1 - span(s, C.full + 0.015, C.whip)), blow = span(s, C.whip - 0.02, C.whip) * (1 - span(s, C.blow[1], C.shut)), fire = span(s, C.draw, C.full) * (1 - span(s, C.blow[1], 0.99)), glare = wake * (1 - span(s, 0.93, 1));
        const lunge = span(s, C.full + 0.015, C.whip) * (1 - span(s, C.blow[1] + 0.01, 0.99)), [ax, ay] = aimLocal(s);
        J.eye += glare * (1.3 + 0.25 * sin(t * 17) * draw); J.nod += -0.1 * wake * (1 - span(s, 0.2, 0.3)) + 0.16 * tall - 1.25 * draw - 0.02 * lunge;
        J.rise = -2.8 * tall - 0.5 * draw + 0.9 * lunge; J.up += 2 * tall + 0.5 * draw - 0.6 * lunge; J.fwd += -1.1 * tall - 1.1 * draw + 1.7 * lunge; J.tilt += -0.17 * tall - 0.13 * draw + 0.24 * lunge;
        J.sun += 0.5 * tall + 2.6 * fire; J.lava += 0.7 * wake * (1 - fire) + 1.9 * fire; J.heat = 1.3 * fire; J.hot += 0.3 * wake + 1.3 * fire; J.gild += 0.5 * tall + 0.3 * fire; J.open = 0.16 * tall + 0.3 * draw + 0.12 * lunge; J.mane = 0.35 * tall + 0.9 * draw - 0.7 * lunge; J.coal = 0.55 * fire;
        J.side = 0.05 * (left - right) ; J.roll = 0.05 * (left - right) + 0.02 * sin(t * 31) * blow + 0.012 * sin(t * 23) * draw; J.look = lunge * clamp(Math.atan2(-ax, -ay), -0.75, 0.75) * 0.72; J.turn = lunge * clamp(Math.atan2(-ax, -ay), -0.75, 0.75) * 0.3; J.throat = 0;
        swell = 1 + 0.045 * tall * (0.6 + 0.4 * draw) + 0.03 * draw; J.jaw = max(0.1, 1.05 * blow, 0.55 * draw);
      }
      // Hạ mình xuống thế rình của pha 1
      const calm = span(i, 6.75, 7.45); for (const e of ['up', 'fwd', 'tilt', 'gild', 'lava', 'sun', 'hot', 'jaw', 'eye', 'nod'] as const) J[e] += (STANCE[0][e]! - J[e]) * calm;
      Object.assign(q, J);
    } else if (doing && hit < 0) {
      if (a === 'A' || a === 'X') { const s = k9.side; J.nod = 0.12 - 0.3 * span(w, 0, 0.5) + 0.3 * span(w, 0.8, 1); J.side = -s * 0.05 * span(w, 0, 0.6); J.jaw = 0.3; J.lava += 0.4 * w; }
      else if (a === 'D') { const k = span(w, 0, 0.5); J.nod = -0.75 * k; J.jaw = 0.5 * k; J.lava = 2.2; J.hot = 1.3; J.gild = 0.22 + 0.7 * k; J.mane = k; J.roll = 0.16 * sin(t * 13) * k; J.look += 0.18 * sin(t * 9) * k; J.lean = -0.03 * k; rate = 9; }
      else if (a === 'B') { const k = span(w, 0, 0.6); J.nod = b.beat ? 0.1 : -0.55 * k; J.jaw = b.beat ? 0.8 : 0.55 * k; J.sun = 0.8; J.lava = 1.4 + 1.6 * w; J.lean = -0.05 * k; J.mane = 0.8 * k; J.look = clamp(aimAt - J.turn, -0.85, 0.85); J.throat = 0.16 * w; rate = 6; }
      else if (a === 'E') { const k = span(w, 0, 0.6), s = odd ? -1 : 1; J.roll = -s * 0.5 * k; J.look = -s * 0.75 * k; J.nod = 0.5 * k; J.side = -s * 0.05 * k; J.jaw = 0.3; J.lava = 1.8; rate = 6; }
      else if (a === 'C') { J.disc = span(w, 0, 0.55); J.orbit = 1 - J.disc; J.heat = 0.2 + w; J.tips = 0; J.gild = 0.8 + 0.4 * w; J.sun = 0.12 + 1.9 * w * w; J.lava = 0.25 + 0.5 * w; J.eye = 2.4; J.nod = -0.2 - 0.25 * span(w, 0.7, 1); J.lean = -0.04 * w; J.open = 0.07 + 0.1 * w * w; }
      else if (a === 'F') { J.form = span(w, 0.05, 0.6); J.hot = 0.5 + 1.6 * w; J.nod = -0.3 * span(w, 0, 0.5); J.eye = 2; J.lava = 1.7; J.jaw = 0.25; J.inner = 1; }
      else { const k = span(w, 0, 0.7); J.nod = -0.6 * k; J.jaw = 0.45 * k; J.lava = 2; J.mane = 0.5 * k; }
    } else if (doing) {
      if (a === 'A' || a === 'X') { const s = k9.side; J.nod = 0.3 * (1 - span(hit, 0.2, 0.7)); J.side = s * 0.05 * (1 - span(hit, 0.2, 0.8)); J.jaw = 0.5; J.lava += 0.6; rate = 12; }
      else if (a === 'D') { J.nod = 0.55 * (1 - span(hit, 0.35, 0.8)); J.jaw = 1; J.lava = 2.6; J.mane = -0.5; J.roll = 0.1 * sin(t * 22) * (1 - span(hit, 0, 0.5)); rate = 16; }
      else if (a === 'B') { J.nod = 0.42; J.jaw = 1; J.sun = 0.8; J.lava = 2.4; J.lean = 0.05; J.mane = 1; J.look = clamp(aimAt - J.turn, -0.85, 0.85) + 0.03 * sin(t * 31); J.throat = 0.16; rate = 9; }
      else if (a === 'E') { const s = odd ? -1 : 1, k = this.sweep(b, t); J.roll = -s * 0.5 * (1 - 1.6 * k); J.look = -s * 0.75 * (1 - 2 * k); J.nod = 0.62; J.side = -s * 0.05 * (1 - 2 * k); J.jaw = 0.4; J.lava = 2; rate = 10; }
      else if (a === 'C') { J.disc = 1; J.sun = 5; J.lava = 2.6; J.eye = 2.6; J.nod = -0.45; J.jaw = 1; J.open = 0.42; J.orbit = 0; J.heat = 1.6; rate = 10; }
      else if (a === 'F') { J.form = 1; J.hot = 2.6; J.nod = 0.25; J.jaw = 0.6; J.eye = 2.4; J.lava = 2.2; rate = 9; }
      else { J.nod = 0.5; J.jaw = 1; J.lava = 2.2; rate = 14; }
    } else if (st === 'solve') {
      const tug = sin(t * 6.1) * 0.5 + sin(t * 13.3) * 0.3;
      if (ph === 0) { J.nod = 0.35 + 0.05 * tug; J.jaw = 0.4; J.lean = 0.05 + 0.008 * tug; J.roll = 0.05 * tug; J.wrist = 0.12; }
      else if (ph === 1) { J.nod = -0.2 + 0.1 * tug; J.jaw = 0.75; J.roll = 0.1 * tug; J.throat = 0.2; J.lava = 2; }
      else { J.disc = 1; J.orbit = 0; J.sun = 1.6 + 0.4 * sin(t * 7); J.lean = 0.045 + 0.006 * tug; J.nod = -0.15 + 0.05 * tug; J.jaw = 0.6; J.open = 0.14 + 0.015 * tug; J.eye = 2.2; }
      rate = 8;
    } else if (st === 'exposed') {
      rate = 7; J.turn = clamp(wrap(b.yaw - base), -0.9, 0.9); J.look = 0;
      // Lộ điểm yếu: pha 2, 3 đổ sụp xuống, hai tay chống lại bệ (vùng trúng đạn: `slump`); vảy vàng nguội bớt cho lõi ngực nổi rõ
      if (ph === 2) { J.molten = 0.45; J.gild = 1; }
      if (ph) { J.up = J.fwd = J.tilt = 0; J.drape = 0; }
      if (ph === 0) { J.nod = 0.42 + 0.05 * sin(t * 2.1); J.jaw = 0.5; J.wrist = open; J.look = -0.22 * open; J.lean = 0.03 * open; }
      else if (ph === 1) { J.nod = -1.15 * open + 0.04 * sin(t * 2.3); J.jaw = 1; J.throat = open; J.lean = -0.03 * open; J.mane = 0.4; }
      else { J.open = max(0.24, open); J.sun = 2.3 + sin(t * 7) * 0.4; J.heat = 1.5; J.jaw = 0.7; J.nod = -0.38; J.lean = -0.02; }
    } else if (st === 'shift') {
      const k = span(el, 0.15, 0.6) * (1 - span(el, 1.45, 2)); J.jaw = max(0.08, k); J.nod = -0.6 * k; J.lava += 1.6 * k; J.mane = 1.1 * k; J.eye += 1.4 * k; J.lean = -0.04 * k; J.burst = sin(PI * clamp((el - 0.15) / 1.5)); J.hot += 1.6 * k; J.look = 0.06 * sin(t * 23) * k; rate = 8;
      // Lột xác: lớp cũ vỡ ở giây 0,3 rồi lớp mới mọc ra
      const shed = span(el, 0.28, 0.42), fresh = span(el, 0.4, 1.1); if (ph === 1) { J.stone = 1 - shed; J.coal = fresh; } else { J.coal = 1 - shed; J.molten = fresh; }
      J.tone = ph - 1 + span(el, 0.2, 1.2); J.dish = ph === 1 ? span(el, 1.15, 1.6) : 0; J.orbit = ph === 2 ? span(el, 0.28, 0.8) : 0; J.inner = J.orbit; J.haul = ph === 2 ? span(el, 0.35, 1.4) : 0; if (ph === 2) J.sun += 1.4 * k;
    } else if (dead) {
      // Ngửa cổ gầm nấc cuối, hai tay thu về ôm lõi, cả thân chìm xuống giếng; vành đồng rời lưng nằm ngang miệng giếng, quay mãi
      const cry = 1 - span(el, 0.35, 0.9); J.nod = -0.6 * cry + 0.85 * (1 - cry); J.jaw = 0.9 * cry + 0.2; J.lean = 0.07 * (1 - cry); J.eye = 1.6 * (1 - span(el, 0.8, 2.4)); J.lava = 1.6 * (1 - span(el, 0.6, 2.8)); J.sun = 2.2 * (1 - span(el, 1.2, 3));
      J.open = 0.8 * span(el, 0, 0.35); J.rise = 23 * clamp((el - 1.15) / 2.55) ** 1.7;
      J.lay = span(el, 2.64, 3.98); J.inner = 1; J.hot = 1.1; J.spread = 0.25; J.gild = 1.2; J.molten = 1 - span(el, 0.7, 2.4); J.coal = 1 - J.molten; J.haul = 1 - span(el, 0, 0.4); rate = 7;
    } else if (st === 'track') { J.nod = 0.1; J.eye = 1.6; J.look = clamp(aimAt - J.turn, -0.6, 0.6); }

    // Hết thời gian bắn thì khóa ngực ngay, kể cả giữa nhịp gầm.
    if (!intro && !dead) { q.rise = 0; if (!(st === 'exposed' && ph === 2) && !doing && st !== 'solve') q.open = min(q.open, max(J.open, q.open - dt * 6)); }
    for (const k of KEYS) q[k] = damp(q[k], J[k], k === 'rise' ? (dead ? 14 : 5) : k === 'open' ? (intro ? 9 : 16) : k === 'sun' ? 6 : k === 'lava' || k === 'hot' ? 5 : k === 'eye' ? 9 : k === 'turn' ? 8 : k === 'look' ? max(4.5, rate) : k === 'wrist' || k === 'throat' ? 11 : k === 'lay' ? 9 : k === 'form' || k === 'disc' || k === 'inner' || k === 'spread' ? 6 : k === 'burst' ? 14 : k === 'up' || k === 'tilt' || k === 'fwd' ? (st === 'exposed' ? 7 : 3.6) : k === 'dish' || k === 'orbit' || k === 'gain' || k === 'gild' || k === 'tips' || k === 'heat' || k === 'stone' || k === 'coal' || k === 'molten' ? 7 : k === 'drape' || k === 'haul' ? 5 : rate, dt);

    m.root.position.set(0, -q.rise, 0); m.root.visible = q.rise < (intro ? 33.9 : 22);
    m.body.scale.setScalar(swell);
    m.body.rotation.set(sin(t * 0.7) * 0.012 - q.lean - q.tilt, q.turn, sin(t * 0.55) * 0.02 + q.side, 'YXZ');
    // Lấy tâm lõi ngực làm trục cho chuyển động thở, không để lõi trôi khỏi vùng trúng đạn.
    m.body.position.set(-sin(q.turn) * (3.2 + q.fwd), 7 + q.up, -cos(q.turn) * (3.2 + q.fwd)).sub(_a.copy(m.core.position).applyQuaternion(m.body.quaternion));
    m.coil.rotation.y = sin(t * 0.25) * 0.08;
    m.head.position.y = 15.28;
    m.head.rotation.set(-0.34 - q.nod * 0.7 + q.tilt * 0.8 + sin(t * 0.9) * 0.034, q.look + sin(t * 0.5) * 0.086, sin(t * 0.63) * 0.044 + q.roll, 'YXZ');
    const gape = q.jaw; q.jaw = singing(b.kind, q.jaw, voice); if (intro) q.jaw = max(q.jaw, gape); m.jaw.rotation.x = -0.15 - q.jaw * 0.54;
    m.mane.rotation.set(sin(t * 1.6) * 0.055 - q.jaw * 0.13 - q.mane * 0.1, sin(t * 0.8) * 0.074, sin(t * 11) * 0.03 * abs(q.mane)); m.mane.scale.set(1 + 0.1 * q.mane, 1 + 0.1 * q.mane, 1 + 0.16 * max(0, q.mane));
    if (fly) this.fly(b, base);
    for (const k of [-1, 1]) {
      const s = k > 0 ? 1 : 0, broke = b.locks[s ? 'k2' : 'k1'] === 'broken' && ph === 2 && !dead, v = max(q.open, broke ? 0.34 * span(this.snap[s], 0, 0.3) : 0), h = m.halves[s];
      this.snap[s] = broke ? this.snap[s] + dt : 0;
      h.position.set(k * v * 1.87, 7 - v * 0.65, -3.85 - v * 0.39); h.rotation.y = k * v * 0.13;
    }
    m.core.rotation.z = t * 0.2;
    m.sun.color.setRGB(5.6, 2.46, 0.68).multiplyScalar(q.sun);
    m.lava.color.copy(LAVA[0]).lerp(LAVA[1], min(1, q.tone)).lerp(LAVA[2], max(0, q.tone - 1)).multiplyScalar(q.lava * 1.32); setGlow(m.eyes, q.eye * 1.87 + 0.01);
    g.mood.skin.value.set(q.stone, q.coal, q.molten); g.shapes.pose(q.stone, q.coal, dead ? q.molten : ph === 2 ? max(q.molten, q.haul) : q.molten, t); g.mood.gild.value = q.gild; g.mood.heat.value = q.heat * (0.85 + 0.15 * sin(t * 5)); g.mood.tips.value = q.tips * (0.8 + 0.2 * sin(t * 7.3));
    const pulse = weak ? 1.75 + sin(t * 9) * 0.75 : 0.8;
    g.wrist.pose(q.wrist, pulse); g.throat.pose(q.throat, a === 'B' && doing ? 1.4 : pulse);
    m.root.updateMatrix(); m.body.updateMatrix(); m.head.updateMatrix();

    this.arms(b, t, dt, { doing, w, len, hit, open, el });
    this.halo(b, t, dt, doing, w, hit, el);
    this.chains(b, t, el);
    this.whips(b, t, doing, w, hit, odd);
    this.fx.update(b, t, g.ring, q.eye, q.open * min(q.sun, 1), fly ? 0 : q.gain > 0.02 || intro ? q.hot : 0.06, q.mane, q);
    if (fly) this.bare();
    if (intro && (b.boast ?? 0) > C.blow[0] && b.boast! < C.blow[1] + 0.01) { const [x, z] = aimLocal(b.boast!); this.fx.breath(this.breathOrigin(_a), x, z, t, 1, b.boast! > C.blow[0] + 0.01); }
    if (doing && a === 'B') {
      this.fx.breath(this.breathOrigin(_a), lx, lz, t, w, hit >= 0);
    }
  }
  private breathOrigin(out: THREE.Vector3) { return this.fromBody(out.set(0, -0.98, -3.36), true); }
  /** Điểm phát tiếng dùng cùng gốc với luồng lửa, đổi sang toạ độ thế giới. */
  breathSource(out: THREE.Vector3) { return this.root.localToWorld(this.breathOrigin(out)); }
  private toLocal(x: number, z: number, b: BossPose, base: number, out: THREE.Vector3) { const dx = x - b.x, dz = z - b.z, c = cos(base), s = sin(base); return out.set(dx * c - dz * s, 0, dx * s + dz * c); }
  /** Điểm trong hệ của thân (hoặc đầu) sang hệ của gốc. */
  private fromBody(p: THREE.Vector3, head = false) { if (head) p.applyMatrix4(this.m.head.matrix); return p.applyMatrix4(this.m.body.matrix).applyMatrix4(this.m.root.matrix); }
  /** Tiến độ quét râu: hết nhịp là hết nửa vòng (2 giây nếu nhịp không ghi thời gian). */
  private sweep(b: BossPose, t: number) { const secs = b.beatEnd > b.beatFire ? b.beatEnd - b.beatFire : 2; return ease((t - b.beatFire) / secs); }

  /** Hai tay: chống bệ, giơ cao rồi đập xuống chỗ đã khoá (`mark`), chìa khớp vuốt, ôm lõi. */
  private arms(b: BossPose, t: number, dt: number, o: { doing: boolean; w: number; len: number; hit: number; open: number; el: number }) {
    const m = this.m, q = this.p, st = b.state, a = this.act, ph = b.phase, to = this.mark, HOME_Z = this.spot.pad, dead = st === 'dead', intro = st === 'intro', playing = !dead && !intro;
    for (let i = 0; i < 2; i++) {
      const h = this.hands[i], sx = i ? -1 : 1, mine = o.doing && (a === 'A' || a === 'X') && to.side === sx;
      let x = sx * HOME_X, z = HOME_Z, y = 0, pitch = 0, inward = 0, go = 2.5, lift = 9, bend = 0, grip = 0;
      const guard = playing && st !== 'exposed' && !mine ? GUARD[ph] : null;
      if (guard) {
        [x, y, z, pitch, bend, grip] = guard[i]; x *= sx; y += 0.32 * sin(t * 0.9 + i * 2.1); x += 0.2 * sin(t * 0.7 + i); inward = sx * 0.24 * bend; lift = 4.5; go = 3.5;
        if (ph === 2) {
          // Tời khoá xích bên nào thì nắm vuốt bên đó bị giật xuống; tụ Nhật thực thì cả hai giơ cao
          const lock = b.locks[i ? 'k1' : 'k2']; if (a === 'C' && o.doing) y += o.hit < 0 ? 1.6 * o.w : -1.8; if (lock === 'lit') { y -= 2.6 - 0.12 * sin(t * 31); z -= 1.4; } else if (lock === 'broken') { y -= 4; x += sx * 1.2; grip = 0.4; }
        } else if (a === 'B' && o.doing) { y -= i ? 0.8 : -0.6; z += i ? 0 : 1.6; }
        // Tay giơ xoay theo ngực, để hộp trúng đạn (xoay theo `yaw`) vẫn khớp
        const c = cos(q.turn), s = sin(q.turn), x0 = x; x = x0 * c + z * s; z = z * c - x0 * s; inward += q.turn;
      }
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
      if (intro) {
        // Vọt khỏi dung nham ở phía trong gờ, giở ngón qua mép rồi quật xuống bệ; lúc nói từng tay nhấc lên bổ vuốt thêm một lần
        const hitAt = i ? M.left : M.right, rel = b.introT - hitAt, out = span(rel, -0.56, -0.17), fall = clamp((rel + 0.17) / 0.17) ** 2, say = b.boast ?? -1, c = C.dig[i ? 0 : 1], lift = span(say, c - 0.1, c - 0.03) * (1 - clamp((say - c + 0.03) / 0.03) ** 2), squash = span(rel, -0.01, 0.03) * (1 - span(rel, 0.05, 0.3));
        y = -13 + 21 * out - 8 * fall + 3.1 * lift; pitch = 0.4 * (out - fall) + 0.34 * lift - 0.05 * squash; retreat = 3.4 * (1 - span(rel, -0.34, -0.06)) + 0.5 * lift;
        h.grip = grip = 0.3 * lift + 0.14 * (1 - lift) * span(say, C.dig[0], C.dig[0] + 0.02) * (1 - span(say, 0.94, 1));
        Object.assign(h, { x, y, z, pitch, inward });
      }
      h.x = damp(h.x, x, go, dt); h.z = damp(h.z, z, go, dt); h.y = damp(h.y, y, lift, dt); h.pitch = damp(h.pitch, pitch, dead ? 30 : 9, dt); h.inward = damp(h.inward, inward, 30, dt); h.bend = damp(h.bend, bend, dead ? 30 : 6, dt); h.grip = damp(h.grip, grip, 7, dt); this.g.fists[i].pose(h.grip);
      // Móng vòng qua mép giếng: khi đập xuống sân rồi thu tay, nhấc ngón lên qua gờ thay vì kéo xuyên đá,
      // kể cả khi đập chéo sang cánh sân.
      const f = HOME_Z - h.z, dx = abs(h.x), away = 1 - span(dx, 16.85, 17.38), front = span(abs(f), 0.025, 0.265) * (1 - span(f, 3.45, 4.3)) * (1 - span(-f, 1.05, 1.65));
      const rim = 0.78 * max(front * away, span(dx, 11.25, 11.56) * away * (1 - span(f, 3.45, 4.3))), hand = m.hands[i];
      hand.position.set(h.x, (playing ? max(rim, h.y) : h.y) - (dead ? q.rise : 0), h.z + retreat); hand.rotation.set(h.pitch, h.inward, 0, 'YXZ');
      // Cánh tay nối vai với cổ tay, khuỷu gồ lên và ra ngoài; ôm lõi thì khuỷu hạ xuống
      this.fromBody(_a.set(sx * SHOULDER[0], SHOULDER[1], SHOULDER[2])); _b.set(0, 1.75, 0.55).applyEuler(hand.rotation).add(hand.position);
      if (intro) { const l = _a.distanceTo(_b); if (l > 13.6) _a.sub(_b).multiplyScalar(13.6 / l).add(_b); }   // tay thò lên trước, vai còn chìm: phần nối nằm dưới mặt dung nham
      const hug = dead ? span(o.el, 0.3, 1.05) : 0; _c.addVectors(_a, _b).multiplyScalar(0.5); _c.y += 3.32 - 3.1 * hug; _c.x += sx * (2.58 + 1.6 * hug); _c.z -= 1.6 * hug;
      if (h.bend > 0.01) this.elbow(_a, _b, sx, h.bend, _c);
      const arm = m.arms[i]; this.limb(arm.up, _a, _c); this.limb(arm.low, _c, _b); arm.elbow.position.copy(_c);
      hand.visible = arm.up.visible = arm.low.visible = arm.elbow.visible = intro ? h.y > -12.4 : m.root.visible;
    }
  }
  /** Khuỷu khi tay giơ: giữ đúng chiều dài hai đoạn, gập xuống dưới và ra ngoài; `k` trộn từ khuỷu chống bệ. */
  private elbow(a: THREE.Vector3, b: THREE.Vector3, sx: number, k: number, out: THREE.Vector3) {
    _d.subVectors(b, a); const l = _d.length(), u = clamp((BONE[0] ** 2 - BONE[1] ** 2 + l * l) / (2 * l), l * 0.25, l * 0.75), rise = Math.sqrt(max(1, BONE[0] ** 2 - u * u)); _d.divideScalar(l);
    _s.set(sx * 0.95, -0.8, 0.35).addScaledVector(_d, -_s.dot(_d)).normalize(); out.lerp(_p.copy(a).addScaledVector(_d, u).addScaledVector(_s, rise), k);
  }
  private limb(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) { const l = a.distanceTo(b); m.position.copy(a); m.quaternion.setFromUnitVectors(Z, _d.subVectors(b, a).normalize()); m.scale.set(1, 1, l); }

  /**
   * Vành nanh rồng: pha 1 nằm dưới giếng, pha 2 mười hai nêm phóng lên ghép kín quanh mắt rồng cháy, pha 3 nổ thành mười hai lưỡi bay và mười hai mảnh con.
   * C: khép thành nhật thực; F: ghép ba vòng ngắm bắn ba chùm tia; D: ba vảy bật khỏi sừng; chết: nằm ngang miệng giếng, quay mãi.
   */
  private halo(b: BossPose, t: number, dt: number, doing: boolean, w: number, hit: number, el: number) {
    const m = this.m, g = this.g, q = this.p, ph = b.phase, st = b.state, dead = st === 'dead', climb = st === 'shift' && ph === 1, drop = st === 'intro' ? span(b.introT, 6.86, 7.5) : 0;
    this.spin += dt * (0.082 + 0.05 * min(1, q.gain) + 0.5 * q.disc + 1.1 * q.burst + (dead ? 0.22 : 0)) * (1 - 0.7 * q.form);
    // Gắn theo thân; lúc chết hạ dần xuống nằm ngang trên miệng giếng, hơi nghiêng về phía sân
    this.fromBody(_a.copy(HALO));
    if (dead) {
      // Chờ gạc qua khỏi vành trong mới úp vành xuống giếng.
      _a.y = HALO.y - 3.2 * span(el, 1.4, 2.7);
      _a.lerp(_b.set(0, 1.25, 0.4), q.lay);
    }
    g.ring.position.copy(_a); g.ring.quaternion.copy(m.body.quaternion); if (q.lay > 0.001) g.ring.quaternion.slerp(_q.setFromAxisAngle(X, PI / 2 - 0.13), q.lay);
    const put = (k: number, angle: number, cx: number, cy: number, cz: number, dr: number, tilt: number, twist: number, s: number) => {
      _m.compose(_p.set(cx, cy, cz), _q.setFromEuler(_e.set(tilt, 0, 0)).multiply(_r.setFromAxisAngle(Z, angle)), _s.setScalar(max(0.0001, s)));
      // Lật quanh chính tâm mảnh (cách tâm vành MID mét)
      _m.multiply(M2.compose(_p.set(dr + MID, 0, 0), _r.setFromAxisAngle(Y, twist), _s.setScalar(1))).multiply(M2.makeTranslation(-MID, 0, 0)); g.face.setMatrixAt(k, _m); g.trim.setMatrixAt(k, _m);
    };
    for (let i = 0; i < 12; i++) {
      const lost = LOST.includes(i), odd = i % 2 ? 1 : -1, float = q.spread * (0.55 + 0.45 * sin(t * 1.3 + i * 1.9));
      // Pha 2: từng nêm phóng từ miệng giếng lên, xoáy vào chỗ; cuối phim thì các nêm rơi xuống
      const come = climb ? span(el, 0.12 + (i % 4) * 0.13, 0.85 + (i % 4) * 0.16) : 1, far = 1 - come + drop, have = st === 'intro' ? (lost ? 0 : 1) : climb ? span(el, 0.05, 0.3) : q.gain;
      const angle = this.spin + (i * PI) / 6 + 2.2 * (1 - come), low = max(0, -sin(angle));
      // Pha 3: bay rộng, gần xa xen nhau; nửa dưới thu vào để không cắm xuống sân
      const out = q.orbit * (3.1 + (i % 3) * 1.7 + 0.45 * sin(t * 0.9 + i * 1.7)) * (1 - 0.8 * low), dr = out + float + q.burst * (1.6 + (i % 3) * 0.7) * (1 - q.dish) - 0.25 * q.disc;
      const twist = q.spread * 0.2 * odd * sin(t * 0.8 + i) + q.burst * 0.9 * odd * (1 - q.dish) + q.orbit * odd * (0.35 + 0.22 * sin(t * 0.6 + i * 2.3)) + 5 * far * odd, z = ((i % 3) * 0.39 * (1 - q.dish) + q.orbit * 1.5 * sin(i * 2.1)) * (1 - 0.6 * q.disc) * (1 - 0.85 * q.lay);
      if (st === 'intro' && !m.root.visible) { put(i, 0, 0, 0, 0, 0, 0, 0, 0); continue; }   // vành còn chìm dưới dung nham
      const gx = ((i % 3) - 1) * 7, f = ease(q.form * 1.35 - (i % 4) * 0.1), gy = i % 3 === 1 ? 8.4 : 0.6, slot = Math.floor(i / 3) * (PI / 2) + t * 1.6;
      // Vòng cung ngắn nhất từ chỗ trên vành sang chỗ trên vòng ngắm
      const turn = wrap(slot - angle);
      put(i, angle + turn * f, gx * f, gy * f - 21 * far * far, z * (1 - f) - 5.6 * f, dr * (1 - f), 0.5 * f, twist * (1 - f), have * (1 - 0.6 * f) * (1 - 0.2 * q.lay) * (1 + q.orbit * (0.12 - 0.07 * (i % 3))));
    }
    // Mảnh con: pha 3 bay xen giữa các lưỡi lớn; lúc chết xếp thành vành trong
    const inner = q.inner * (1 - q.disc) * (1 - q.form * 0.99), loose = q.orbit;
    for (let i = 0; i < 12; i++) {
      const s = 0.62 - 0.3 * loose, turn = -this.spin * (1.6 - 0.9 * loose) + ((i + 0.5) * PI) / 6, low = max(0, -sin(turn)), r = (8.4 + (i % 4) * 2.1) * (1 - 0.45 * low) / s - MID, home = -1.3 + 0.35 * sin(t * 1.7 + i * 2.4);
      put(12 + i, turn, 0, 0, (1.25 - 1.0 * q.lay) * (1 - loose) - loose * 1.2 * sin(i * 1.9), home + (r - home) * loose + q.burst * 1.2, 0, 0.25 * sin(t + i * 1.7) + loose * (t * (0.7 + (i % 3) * 0.3) + i), s * inner);
    }
    // Ba vảy đá của chiêu D: bật ra sau sừng, bay lên xoay tròn rồi vút lên trời
    const shed = doing && this.act === 'D';
    for (let i = 0; i < 3; i++) { const k = shed ? span(w, 0.15 + i * 0.12, 0.6 + i * 0.12) : 0, up = shed && hit >= 0 ? hit * 34 : 0; put(24 + i, t * 3 + i * 2, (i - 1) * 4.4, 5 + 2.6 * k + up + (i === 1 ? 1.6 : 0), -2.6, -MID, 0.35, t * 5 + i, k * 0.62 * (shed && hit > 0.6 ? 0 : 1)); }
    setGlow(g.heat, q.hot * (1 + 0.12 * sin(t * 6)));
    g.face.count = g.trim.count = shed ? 27 : q.inner > 0.01 ? 24 : q.gain > 0.01 || climb || st === 'intro' ? 12 : 0;
    g.face.instanceMatrix.needsUpdate = g.trim.instanceMatrix.needsUpdate = true;
    g.dish.visible = q.dish > 0.01; g.dish.scale.setScalar(max(0.01, q.dish)); g.eye.color.setScalar(q.dish * (0.95 + 0.16 * sin(t * 2.3) + (this.act === 'B' && doing ? 0.7 * w : 0)));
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
      g.beamGlow.uniforms.uPower.value = (hit >= 0 ? 1.5 : 0.9) + 0.25 * sin(t * 39); g.beamGlow.uniforms.uTime.value = t; g.beams.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Hai sợi xích móc trên giáp ngực. Pha 1: ghìm xuống bệ tay. Pha 2: đứt khỏi bệ, vắt qua vai. Pha 3: từ tời lên nắm vuốt rồi về móc, bị giật căng.
   * Khóa sáng thì căng thẳng và rung; móc vỡ thì đầu trong rơi xuống sàn.
   */
  private chains(b: BossPose, t: number, el: number) {
    const g = this.g, q = this.p, m = this.m, ph = b.phase; let n = 0;
    for (let i = 0; i < 2; i++) {
      // 0: khóa k1 bên −X (tời ở x = 40 của sân), 1: khóa k2 bên +X (tời ở x = 24)
      const side = i ? 1 : -1, key = i ? 'k2' : 'k1', lit = ph === 2 && b.locks[key] === 'lit', half = m.halves[i], w = WINCH[i], c = cos(this.root.rotation.y), hand = m.hands[i ? 0 : 1];
      const wx = this.spot.here ? (w.x - b.x) * c : side * 8, wz = this.spot.here ? (w.z - b.z) * c : -15.5;
      // Đầu ngoài: chôn sát bệ vuốt, sau vai, hoặc trên tời
      _a.set(wx, -0.14 + 1.49 * q.haul, this.spot.pad + (wz - this.spot.pad) * q.haul);
      if (q.drape > 0.001) _a.lerp(this.fromBody(_p.set(side * 3.1, 9.4, 2.7)), q.drape);
      half.updateMatrix(); this.fromBody(_b.set(side * 1.56, -0.07, -0.62).applyMatrix4(half.matrix));
      const f = this.snap[i], drop = f > 0 ? min(1, f * 1.9) : 0; if (drop) _b.lerp(_p.set(side * 5.4, 0.9, -12.6), drop * drop);
      const pull = b.state === 'intro' ? span(b.introT, M.top - 0.3, M.top) : 1;
      const slack = ((drop ? 1.25 * (1 - drop) + 0.06 : lit || b.state === 'solve' || (q.open > 0.3 && b.state !== 'exposed') ? 0.12 : 1.25) + 1.1 * (1 - pull)) * (1 - 0.72 * q.haul) * (1 - 0.6 * q.drape);
      // Điểm giữa: võng tự nhiên, trên đỉnh vai, hoặc trong nắm vuốt
      _s.lerpVectors(_a, _b, 0.5); _s.y -= slack;
      if (q.drape > 0.001) _s.lerp(this.fromBody(_p.set(side * 2.5, 11.15, -1.0)), q.drape);
      if (q.haul > 0.001) _s.lerp(_p.set(0, 0.55, -1.35).applyEuler(hand.rotation).add(hand.position), q.haul);
      const l1 = _a.distanceTo(_s), l2 = _s.distanceTo(_b), cutAt = Math.round((LINKS * l1) / (l1 + l2)), sag = slack * 0.25;
      for (let j = 0; j < LINKS; j++) {
        const out = j < cutAt, N = max(1, out ? cutAt : LINKS - cutAt), u = ((out ? j : j - cutAt) + 0.5) / N, p0 = out ? _a : _s, p1 = out ? _s : _b;
        _c.lerpVectors(p0, p1, u); _c.y -= 4 * sag * u * (1 - u); if (lit) _c.y += sin(t * 38 + j) * 0.02;
        _d.subVectors(p1, p0); _d.y -= 4 * sag * (1 - 2 * u);
        const length = _d.length(); // Tính cả độ chùng để các mắt xích vẫn móc vào nhau.
        _q.setFromUnitVectors(Y, _d.normalize()).multiply(_r.setFromAxisAngle(Y, j % 2 ? PI / 2 : 0));
        g.chain.setMatrixAt(n++, _m.compose(_c, _q, _w.set(1, (length / N) * 1.65, 1)));
      }
      // Vòng khóa sáng quanh khuyên móc
      const k = lit ? 1 + 0.07 * sin(t * 9) : 0.0001; _m.compose(_p.set(side * 1.56, -0.07, -0.42), _q.identity(), _w.set(k, k, k)); g.hooks.setMatrixAt(i, _m.premultiply(half.matrix));
    }
    // Xích phong ấn quấn ngực: pha 1 ôm thân, đổi pha thì đứt tung rồi rơi xuống giếng
    const burst = ph === 1 && b.state === 'shift' ? el - 0.28 : 0;
    if (ph === 0 || (ph === 1 && b.state === 'shift' && el < 1.3)) for (const [j, k] of g.shapes.wrap.entries()) {
      _m.copy(m.root.matrix).multiply(m.body.matrix).multiply(k);
      if (burst > 0) { const e = _m.elements, a = j * 2.4; e[12] += cos(a) * burst * (3 + (j % 5)); e[13] += burst * (3.5 + (j % 7)) - 13 * burst * burst; e[14] -= burst * (2 + (j % 4) * 1.6); _m.multiply(M2.makeRotationX(burst * (6 + (j % 5) * 2))); }
      g.chain.setMatrixAt(n++, _m);
    }
    g.chain.count = (b.state === 'dead' && el > 0.45) || (b.state === 'intro' && !m.root.visible) ? 0 : n;
    g.chain.instanceMatrix.needsUpdate = true;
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
/** Chỗ lửa chạm sân trong hệ của rồng. */
const aimLocal = (s: number): [number, number] => { const [x, y] = aim(s); return [HOME[0] - x, y - HOME[1]]; };
const M2 = new THREE.Matrix4(), MID = 7.6;
export const view = (): BossView => new HacLongView();
