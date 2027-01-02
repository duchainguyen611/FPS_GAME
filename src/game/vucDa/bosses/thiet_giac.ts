import * as THREE from 'three';
import { singing, type Voice } from '../mouth';
import { hash } from '../../../world/saPa/kit';
import { marks, room, toRoom } from '../../../world/kheVong/layout';
import { boarModel, type BoarModel } from '../models';
import { setGlow } from '../sculpt';
import type { BossPose, BossView } from '../zodiac';
import { thietTruFX } from './thiet_giac_fx';
import { boarGear, FIN_H, FIN_Z, PUFFS, spineY, type BoarGear } from './thiet_giac_giap';
import { cartAt, COME, footing, gaitAt, galloping, HALT, key, OFF, RAM, SAY, STAMP, stretch, WAY } from './thiet_giac_vao';

/**
 * Hợi · Thiết Trư Hỏa Giác: nanh, hàm, van vai và hàng kiếm theo cùng nhịp lấy đà.
 * Mọi khớp tính lại từ tư thế mỗi khung rồi làm mượt; chỉ nhớ nhịp chân, vận tốc và lúc khóa vỡ.
 */
const clamp = (k: number, a = 0, b = 1) => Math.min(b, Math.max(a, k));
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
const { sin, cos, max, min, abs, PI } = Math;

const FLARE = [0.55, 0.28, 0.139, 0.48, 0.81, 0.82, 1.04, 1.12];
const _foot = new THREE.Vector3();
const REST = { jaw: 0.215, crouch: 0, pitch: 0, roll: 0, head: 0, turn: 0, tip: 0, lift: 0, vent: 0.4, brace: 0, surge: 0, kneel: 0, split: 0, crest: 0, clamp: 0, van0: 0, van1: 0, aim0: 0.62, aim1: 0.62, hot0: 0, hot1: 0, jet0: 0, jet1: 0, fore: 0, hind: 0 };
type Joints = typeof REST;
const KEYS = Object.keys(REST) as (keyof Joints)[];
/** Vây dựng sẵn ở pha 2 (hai chiếc trên bướu vai); mỗi nhịp dậm ray bật thêm một chiếc theo thứ tự này. */
const UP2 = [0, 0.92, 0.92, 0, 0, 0, 0, 0], POP = [3, 0, 4, 5, 6, 7];
/** Ba dải của Vạn kiếm nham thạch: lưỡi cắm cách tâm nhau 8 m, trước mặt 7 m. */
const DROP = [-8, 0, 8], DROP_Z = -7;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _x = new THREE.Vector3(1, 0, 0), _up = new THREE.Vector3(0, 1, 0), _o = new THREE.Vector3(), _d = new THREE.Vector3();
const HOT = new THREE.Color(0xff4307), WHITE = new THREE.Color(0xffd890), ASH = new THREE.Color(0xe6ddd0), EMBER = new THREE.Color(0xff8a34);

export class ThietGiacView implements BossView {
  root: THREE.Group;
  /** Toa quặng bị húc văng trong phim ra mắt; phần dựng cảnh gắn vào nếu có (không có thì bỏ qua). */
  wagon: THREE.Object3D | null = null;
  private m: BoarModel;
  private g: BoarGear;
  private effects: ReturnType<typeof thietTruFX>;
  private p: Joints = { ...REST };
  private fin = new Float32Array(FIN_Z.length);
  private heat = new Float32Array(FIN_Z.length);
  private act: BossPose['action'] = '';
  /** Hướng ba lưỡi đá chiêu F so với thân, khoá lúc bắt đầu báo. */
  private aim = 0;
  private gait = 0;
  private speed = 0;
  private snap = 0;
  private was: { x: number; z: number; yaw: number } | null = null;
  private pillars = marks(2, 'R');
  constructor() { this.m = boarModel(); this.root = this.m.root; this.g = boarGear(this.m); this.effects = thietTruFX(this.m); /* tiếng bước chân tìm chân theo tên, xem steps.ts */ this.m.legs.forEach((l, i) => { l.name = `chan${i}`; }); this.reset(); }
  reset() {
    Object.assign(this.p, REST); this.fin.fill(0); this.heat.fill(0);
    this.gait = this.speed = this.snap = this.gust = this.aim = 0;
    this.was = null; this.act = '';
    for (const f of this.m.fans) f.userData.fan.rotation.z = 0;
    if (this.wagon) this.wagon.visible = false;
  }

  update(b: BossPose, t: number, dt: number, _floorAt?: unknown, voice?: Voice | null) {
    const m = this.m, g = this.g, q = this.p, st = b.state, ph = b.phase, el = t - b.at, left = b.until - t, dead = st === 'dead';
    // Chiêu C: hai luồng hơi (nhịp 0, 1) rồi hai cú lao (nhịp 2, 3) diễn như chiêu A; lúc nghỉ `action` đã trống nên nhớ chiêu vừa xong
    const a = b.action === 'C' && b.beat > 1 ? 'A' : b.action || (st === 'recover' ? this.act : ''); this.act = a;
    const doing = a !== '' && (st === 'warn' || st === 'active'), len = max(0.3, b.beatFire - b.beatAt);
    /** w: tiến độ lấy đà 0…1; hit: giây kể từ lúc ra đòn, âm khi chưa đánh; odd: nhịp lẻ. */
    const w = doing ? clamp((t - b.beatAt) / len) : 0, hit = doing && st === 'active' ? t - b.beatFire : -1, wt = t - b.beatAt, odd = b.beat % 2 === 1;
    const weak = !!b.weak, open = st === 'exposed' ? span(el, 0, 0.35) * (b.until > b.at ? span(left, 0, 0.35) : 1) : 0;
    let x = b.x, y = b.y, z = b.z, yaw = b.yaw, rate = 8, paw = 0, rear = 0, stomp = -1, /* chỉ trong phim: bay, cả con chúi, nghiêng, nhấc móng trước trái */ fly = 0, tip = 0, bank = 0, hoof = 0, onRock = false;
    const J: Joints = this.want; Object.assign(J, REST); J.vent = 0.3;
    const look = b.look && !dead ? clamp(wrap(Math.atan2(-(b.look.x - x), -(b.look.z - z)) - yaw), -0.6, 0.6) : 0;
    J.turn = -look * 0.8;
    if (a === 'F' && doing && t - b.beatAt < 0.1) this.aim = look;

    if (this.wagon) this.wagon.visible = false;
    if (st === 'intro') {
      // Chạy như đầu tàu đứt phanh dọc đỉnh vách, lao khỏi mép, nện xuống ray, hất bay toa quặng rồi trượt quay mặt về đội. Giờ giấc ở thiet_giac_vao.ts.
      const i = b.introT, p = WAY.at(b, i), T = COME, g = gaitAt(i), rock = galloping(i) * cos(2 * PI * (g - 0.08)), now = i < HALT ? 1 : 0;
      x = p.x; y = p.y; z = p.z; yaw = b.yaw + (now ? wrap(p.yaw - b.yaw) * (1 - span(i, RAM + 0.04, 3.28)) : 0);
      fly = key(i, T.fly); tip = key(i, T.tip); bank = key(i, T.bank);
      // Trên vách: thân nằm theo mặt đá dưới bốn chân, rời mép rồi mới theo đường bay
      if (i < OFF + 0.3) { const g = footing(b, i), k = 1 - span(i, OFF, OFF + 0.3); y += (g.y - WAY.at(b, min(i, OFF)).y) * k; tip += g.tip * k; bank += g.bank * k; onRock = i < OFF + 0.06; }
      if (i > 1 && tip < 0) y += 1.36 * sin(-tip) * (1 - fly);   // hai móng trước chạm đất trước, mông còn trên không
      J.head = key(i, T.head) + 0.08 * rock; J.pitch = key(i, T.pitch) - 0.1 * rock; J.crouch = key(i, T.crouch) + 0.1 * abs(rock); J.surge = key(i, T.surge); J.fore = key(i, T.fore); J.hind = key(i, T.hind);
      J.lift = key(i, T.glow); J.vent = 0.3 + key(i, T.vent); J.hot0 = J.hot1 = 0.5 * J.vent; J.jaw = 0.26 + 0.3 * fly + 0.2 * (span(i, 2.5, 2.7) - span(i, 2.9, 3.3)); J.brace = 0.7 * (span(i, 2.6, 2.9) - span(i, 3.5, 4.2));
      J.turn = -0.3 * (span(i, 2.6, 2.85) - span(i, 3.0, 3.5)); rate = 24;
      // "This mine will be your grave!": cào đất hai nhát, chồm lên cắm nanh xẻ một huyệt dài, hất tung phiến đá rồi dậm hai móng. Nói xong còn gườm, tới hết phim mới đứng lại thế thường.
      const s = b.boast ?? (i > 5.72 ? 1 : 0), k = b.boast === undefined ? (i > 5.72 ? 1 - span(i, 6.95, 7.5) : 0) : span(s, 0, 0.05);
      if (k > 0) {
        for (const n of ['head', 'pitch', 'crouch', 'kneel', 'surge', 'turn', 'roll'] as const) J[n] = k * key(s, SAY[n]);
        J.lift = k; J.vent = 0.3 + k * key(s, SAY.vent); J.hot0 = J.hot1 = 0.6 * J.vent; J.van0 = J.van1 = k * (span(s, 0.72, 0.8) - span(s, 0.95, 1)); J.brace = k * 0.9 * (1 - span(s, 0.36, 0.42) + span(s, STAMP, 0.9));
        paw = k * key(s, SAY.paw); hoof = k * key(s, SAY.hoof) - 0.29 * max(0, paw); rear = k * key(s, SAY.rear); stomp = 2; J.jaw = 0.3 + 0.25 * (span(s, 0.72, 0.78) - span(s, 0.84, 0.9));
      }
      if (this.wagon && i > -3.52 && i < 5.74) /* lúc màn còn đen thì chưa bày */ { this.wagon.visible = true; cartAt(this.wagon, b, i); }
    } else if (doing && hit < 0) {
      rate = 9;
      if (a === 'A') {
        // Cào đất hai nhịp khi vệt đã khoá, ghì thấp vai trước khi phóng
        const k = span(wt, 0, len * 0.65), beat = wt % 0.72; paw = wt < 1.44 ? span(beat, 0, 0.26) - span(beat, 0.31, 0.61) : 0;
        J.crouch = 0.16 + 0.21 * k; J.head = 0.18 + 0.17 * k; J.pitch = -0.04; J.roll = -0.036 * paw; J.lift = 0.48 + 0.52 * k; J.vent = 0.44 + 0.26 * k; J.brace = k; J.surge = 0.35 * k; J.turn *= 1 - k;
      } else if (a === 'D') {
        // Nghểnh nanh lấy đà rồi cắm hai mũi xuống trước mặt
        const up = span(w, 0, 0.55), dip = span(w, 0.8, 1);
        J.head = -0.5 * up + 0.95 * dip; J.pitch = 0.1 * up - 0.17 * dip; J.crouch = 0.1 * up + 0.24 * dip; J.surge = 0.55 * up - 0.1 * dip; J.lift = 0.5 * up; J.brace = up; J.turn = 0; J.roll = 0.05 * sin(wt * 9) * up * (1 - dip); rate = 13;
      } else if (a === 'B') {
        // Nhấc hẳn thân trước, chân sắp dậm co cao hơn chân kia
        rear = span(w, 0.05, 0.6); stomp = odd ? 1 : 0; const fall = span(w, 0.94, 1);
        J.pitch = 0.42 * rear - 0.35 * fall; J.crouch = -0.57 * rear; J.head = -0.13 - 0.08 * rear + 0.3 * fall; J.roll = (odd ? 1 : -1) * 0.07 * rear; J.surge = 0.5 * rear; J.lift = 0.5 + 0.4 * w; J.vent = 0.7 * w;
      } else if (a === 'E') {
        // Nhịp chẵn sườn phải, nhịp lẻ sườn trái: van bên sắp xả thò ra, cánh quạt rít; thân nghiêng tì sang bên kia
        const k = span(w, 0, 0.5), side = odd ? -1 : 1; if (!odd) { J.van1 = k; J.hot1 = 0.4 + 2.2 * w; } else { J.van0 = k; J.hot0 = 0.4 + 2.2 * w; }
        J.roll = side * 0.07 * k; J.crouch = 0.12 * k; J.brace = 0.7 * k; J.lift = 0.6 * k; J.head = 0.1; J.turn += side * 0.2 * k; J.pitch = 0.012 * sin(t * 42) * w;
      } else if (a === 'C') {
        // Hai van rít, xoay ra trước (nhịp chẵn) rồi ra sau (nhịp lẻ)
        const k = span(w, 0, 0.45), to = odd ? -0.95 : 1.02; J.aim0 = J.aim1 = REST.aim0 + (to - REST.aim0) * k; J.van0 = J.van1 = k; J.hot0 = J.hot1 = 0.5 + 2.4 * w; J.vent = 1.6 * w;
        J.crouch = 0.24 * k; J.head = 0.28 * k; J.brace = k; J.lift = 0.7 + 0.3 * w; J.pitch = 0.014 * sin(t * 46) * w; J.turn *= 0.4;
      } else if (a === 'F') {
        // Gồng lưng cho cả hàng vây dựng đứng
        const k = span(w, 0, 0.5); J.crouch = 0.3 * k; J.pitch = -0.05 * k + 0.012 * sin(t * 40) * w; J.head = 0.32 * k; J.brace = k; J.lift = 1; J.vent = 0.5 + 0.7 * w; J.turn = 0;
      } else if (a === 'X') { J.turn = 0.76; J.head = 0.22; J.crouch = 0.19; J.roll = 0.05; }
      else { const k = span(w, 0, 0.6); J.head = 0.62 * k; J.crouch = 0.3 * k; J.pitch = -0.08 * k; J.surge = 0.3 * k; J.brace = k; }
    } else if (doing) {
      rate = 18;
      if (a === 'A') { J.head = 0.3; J.lift = 1; J.vent = 0.82; J.pitch = -0.04; J.crouch = 0.06 + 0.26 * (1 - span(hit, 0, 0.15)); J.turn = 0; }
      else if (a === 'D') {
        // Hai nanh cày thẳng tới trước rồi hất ngược lên
        const drive = span(hit, 0, 0.16), toss = span(hit, 0.22, 0.42); J.turn = 0; J.head = 0.5 - 0.98 * toss; J.pitch = -0.13 + 0.23 * toss; J.crouch = 0.32 - 0.26 * toss; J.surge = -1.15 * drive + 0.7 * toss; J.lift = 1; J.brace = 1; rate = 24;
      } else if (a === 'B') { J.pitch = -0.08; J.crouch = 0.31 * (1 - span(hit, 0.25, 0.7)); J.head = 0.16; J.lift = 1; J.vent = 0.9; J.roll = (odd ? -1 : 1) * 0.05; rate = 26; }
      else if (a === 'E') { const side = odd ? -1 : 1, blow = 1 - span(hit, 0.45, 0.8); J.roll = -side * 0.1 * blow; J.brace = 0.8; J.crouch = 0.1; J.lift = 0.6; if (!odd) { J.van1 = 1; J.hot1 = 1 + 3 * blow; J.jet1 = blow; } else { J.van0 = 1; J.hot0 = 1 + 3 * blow; J.jet0 = blow; } }
      else if (a === 'C') { const blow = 1 - span(hit, 0.55, 0.95); J.aim0 = J.aim1 = odd ? -0.95 : 1.02; J.van0 = J.van1 = 1; J.hot0 = J.hot1 = 1 + 3 * blow; J.jet0 = J.jet1 = blow; J.vent = 2.4; J.crouch = 0.16; J.pitch = (odd ? -0.05 : 0.06) * blow; J.surge = (odd ? -0.3 : 0.35) * blow; J.brace = 1; J.lift = 1; J.head = 0.2; }
      else if (a === 'F') { J.crouch = 0.42 * (1 - span(hit, 0.1, 0.5)); J.pitch = 0.06; J.head = -0.25; J.lift = 1; J.brace = 1; J.vent = 1.4; J.turn = 0; }
      else if (a === 'X') { J.turn = 0.76 - 1.6 * span(hit, 0, 0.22); J.head = -0.13; J.roll = -0.06; }
      else { J.head = -0.6; J.pitch = 0.1; J.crouch = -0.05; J.surge = -0.35; J.lift = 1; }
    } else if (st === 'solve') {
      // Nanh mắc trụ, choáng: ghì bốn chân, giật đầu ra mà chưa được
      const tug = sin(t * 5.2) * 0.5 + sin(t * 11.7) * 0.25; J.crouch = 0.22 + 0.03 * tug; J.pitch = -0.05; J.brace = 1; J.surge = 0.1 * tug; J.turn = 0.06 * tug; J.roll = 0.03 * sin(t * 2.6); J.head = 0.1 + 0.03 * tug; J.lift = 0.5; J.vent = 0.8;
    } else if (st === 'exposed') {
      const recoil = 1 - span(el, 0, 0.41), down = b.until > b.at ? span(left, 0, 0.72) : 1; rate = 13; J.turn = 0; J.lift = 0.94; J.brace = 0.8 * down;
      J.crouch = 0.34 * down; J.head = 0.2 * down - 0.55 * recoil; J.roll = 0.03 * sin(t * 1.7) * down; J.vent = 0.9;
      if (ph === 0) { J.turn = 0.34 * open; J.tip = 0.24 * open; J.head = -0.05 - 0.5 * recoil; J.clamp = open; }
      else if (ph === 1) { J.van1 = open; J.hot1 = 3 + sin(t * 9) * 1.5; J.aim1 = REST.aim1 + (0.93 - REST.aim1) * open; J.roll += 0.1 * open; J.head = 0.36 * down; J.turn = -0.2 * open; }
      else { J.kneel = down; J.split = J.crest = open; J.head = 0.025 * down; J.vent = 1.6; }
    } else if (st === 'recover') {
      if (a === 'A') { J.head = -0.23 * (1 - span(el, 0, 0.38)); J.crouch = 0.2 * (1 - span(el, 0.09, 0.53)); }
      else { const k = 1 - span(el, 0.1, 0.9); J.crouch = 0.12 * k; J.head = 0.12 * k; J.vent = 0.3 + 0.5 * k; }
      rate = 6;
    } else if (st === 'shift') {
      const up = span(el, 0.23, 0.74) - span(el, 1.18, 1.53), slam = span(el, 1.35, 1.58) - span(el, 1.58, 1.97);
      rear = up; stomp = 1; rate = 16;
      J.head = 0.16 * up + 0.27 * slam + 0.22 * (1 - span(el, 0.3, 0.6)); J.pitch = (ph === 1 ? 0.45 : 0.34) * up - 0.07 * slam;
      J.crouch = 0.22 * (1 - span(el, 0.24, 0.62)) - 0.73 * up + 0.32 * slam;
      J.jaw = 0.16 + 0.71 * up; J.lift = 1; J.vent = 1.8 * up; J.brace = up;
      J.turn = 0.038 * sin(t * 26) * up; J.hot0 = J.hot1 = 2.2 * up;
    } else if (dead) {
      // Gầm nấc cuối, quỵ chân trước, sụp bụng xuống đất; van quay chậm dần rồi tắt
      const sit = span(el, 0.55, 1.15), lie = span(el, 1.05, 1.75), out = 1 - span(el, 0.6, 3.2);
      J.jaw = 0.09 + 0.58 * (1 - sit) + 0.12 * (sit - lie);
      J.turn = 0.18 * lie; J.head = -0.33 * span(el, 0, 0.3) * (1 - sit) + 0.15 * (sit - lie) - 0.04 * lie; J.pitch = 0.12 * span(el, 0, 0.3) * (1 - sit) - 0.17 * sit * (1 - lie * 0.85); J.kneel = 0;
      J.crouch = 0.5 * sit + 0.83 * lie - 0.07 * (span(el, 1.72, 1.84) - span(el, 1.84, 2.02)); J.brace = 0; J.lift = 1 - lie; J.vent = 2.6 * out; J.hot0 = J.hot1 = 2.8 * out * (0.8 + 0.2 * sin(t * 21)); J.van0 = J.van1 = 1; J.roll = 0.07 * lie; J.tip = 0.12 * lie; rate = 15;
    } else { if (st === 'track') { J.lift = 0.45; J.crouch = 0.08; } J.head = 0.03 * sin(t * 0.9) + 0.05 * max(0, sin(t * 0.37)) ** 6 * sin(t * 13); J.turn += 0.05 * sin(t * 0.53); }

    if (!dead && st !== 'intro' && st !== 'shift') {
      J.jaw = 0.36 + 0.073 * sin(t * 3.3) + (doing ? 0.37 * w : 0) + (st === 'exposed' ? 0.18 : 0);
    }
    // Khép hàm sát nền khi hạ mõm cày ray hoặc quỳ mở khe lưng.
    const nearFloor = span(J.head - J.pitch + 0.48 * J.crouch + 0.26 * J.kneel, 0.33, 0.62);
    J.jaw *= 1 - 0.9 * nearFloor;
    if (st === 'exposed' && ph === 2) J.jaw = 0.09;
    // Chân bước theo quãng đường, có cả bước xoay tại chỗ. Lọc tốc độ để không bật tư thế khi dừng.
    const prev = this.was, step = max(dt, 0.001), spin = prev ? wrap(yaw - prev.yaw) / step : 0, speed = prev ? Math.hypot(x - prev.x, z - prev.z) / step : 0;
    if (prev) { prev.x = x; prev.z = z; prev.yaw = yaw; } else this.was = { x, z, yaw };
    this.speed = st === 'intro' ? damp(this.speed, 16 * galloping(b.introT), 20, dt) /* trượt, bay hay quay tại chỗ thì chân không bước */ : dead ? damp(this.speed, 0, 9, dt) : damp(this.speed, speed > 40 ? 0 : min(16, max(speed, abs(spin) * 1.65)), 15, dt);
    const move = span(this.speed, 0, 1.9), run = span(this.speed, 3, 9);
    this.gait = st === 'intro' ? gaitAt(b.introT) : (this.gait + dt * (0.53 * move + 0.116 * this.speed)) % 1;
    const phase = 2 * PI * this.gait;
    if (!dead) J.roll += clamp(-spin * 0.038, -0.07, 0.07);
    for (const k of KEYS) q[k] = damp(q[k], J[k], k === 'vent' ? 9 : k === 'jet0' || k === 'jet1' ? 22 : rate, dt);

    this.root.position.set(x, y, z); this.root.rotation.set(tip, yaw, bank, 'YXZ'); if (onRock) this.root.updateMatrix();
    const alive = dead ? 1 - span(el, 1, 2.6) : 1, breath = sin(t * 1.94) * 0.026 * alive, bob = -sin(phase * 2) * (0.055 + 0.06 * run) * move;
    const tilt = q.pitch - 0.2 * q.kneel - sin(phase) * 0.055 * run, sway = q.roll + 0.032 * (move - run) * cos(phase);
    // Nghiêng quanh ngực để vai không văng khỏi tâm khi dậm ray.
    m.body.position.set(2.75 * sin(sway), -q.crouch - 0.22 * q.kneel + breath + bob, -2.75 * sin(tilt) + q.surge);
    m.body.rotation.set(tilt, 0, sway);
    if (voice) q.jaw = singing(b.kind, q.jaw, voice) * (1 - (b.boast === undefined ? 0.9 : 0.35) * nearFloor * voice.on);   // mõm sát nền thì vẫn không há xuyên đất; lúc húc đất trong phim thì há vừa đủ để thấy nó đang nói
    m.gape(q.jaw);
    m.head.rotation.set(-q.head + breath * 0.66 + run * sin(phase - 0.68) * 0.042, -q.turn, -sway * 0.55 + q.tip);
    // Thu cổ khi chạm trụ hoặc tường (sân Bãi lật toa). Mũi húc dừng cách tâm 3 m.
    let stop = 0, setback = 0;
    if (st !== 'intro' && !dead) {
      const s = sin(yaw), c = cos(yaw), nose = toRoom(2, x - s * 4.4, z - c * 4.4), arena = room(2);
      if (nose.x > -4 && nose.y > -4 && nose.x < arena.width + 4 && nose.y < arena.depth + 4) {
        for (const o of this.pillars) {
          const dx = x - o.x, dz = z - o.z, along = dx * s + dz * c, across = abs(dx * c - dz * s);
          if (along <= 0 || across >= 3.24) continue;
          const press = span(along, 6.35, 4.25) * span(across, 3.24, 2.6);
          stop = max(stop, press);
          // Trụ vuông: khi húc chéo, góc trụ gần mõm hơn mặt trụ tới √2 − 1 m.
          setback = max(setback, press * (abs(s) + abs(c) - 1));
        }
        stop = max(stop, span(min(nose.x, nose.y, arena.width - nose.x, arena.depth - nose.y), 1.25, -0.56));
      }
    }
    m.body.position.z += setback; m.head.position.z = -2.1 + stop * 0.88; m.head.scale.z = 1 - stop * 0.24;

    for (let i = 0; i < 4; i++) {
      const leg = m.legs[i], front = i < 2;
      // Bước chéo chuyển thành phi nước đại, hai chân trước tiếp đất lệch nhịp.
      const walkPhase = i === 0 || i === 3 ? 0 : 0.5, gallop = (front ? 0 : 0.51) + 0.136 * (i % 2) - (i === 3 ? 1 : 0);
      const stride = (1 + this.gait + walkPhase * (1 - run) + gallop * run) % 1, stance = 0.58 - 0.27 * run, swing = max(0, (stride - stance) / (1 - stance));
      const reach = stride < stance ? cos(PI * stride / stance) : -cos(PI * swing), rake = i === 0 ? paw : 0;
      const raise = front && rear > 0 ? rear * (i === stomp || stomp === 2 ? 1 : 0.45) * (1 - span(w, 0.93, 1)) : 0;
      const fold = dead ? (front ? 1.02 * span(el, 0.55, 1.2) : -0.98 * span(el, 1.05, 1.75)) : front ? 0.62 * q.kneel : 0;
      const angle = reach * (0.34 + run * 0.29) * move + rake * 0.42 + (front ? 0.14 : -0.16) * q.brace + fold + 0.42 * raise + (front ? q.fore : q.hind) + (i % 2 ? 0.1 : -0.1) * fly;
      const liftHoof = sin(swing * PI) ** 2 * (0.22 + 0.32 * run) * move + 0.29 * rake + 1.05 * raise + (i === 0 ? hoof : 0);
      // Bù độ dài từ khớp xuống cạnh móng chạm đất khi chân nghiêng.
      const edge = sin(angle) * (angle < 0 ? -0.77 : 0.28);
      leg.position.y = 2.45 - (q.crouch + 0.22 * q.kneel) * 0.8 + bob * 0.43 + (front ? 1.36 : -2.28) * tilt;
      leg.position.z = (front ? -1.36 : 2.28) + q.surge * 0.35;
      leg.scale.y = (leg.position.y - edge - liftHoof) / (2.45 * cos(angle)) * (1 - fly) + (front ? 0.9 : 1) * fly; leg.rotation.x = angle;
      if (onRock) { _foot.set(leg.position.x, 0, leg.position.z - sin(angle) * 2.45).applyMatrix4(this.root.matrix); leg.scale.y += (stretch(b, _foot.x, _foot.y, _foot.z) / (2.45 * cos(angle))) * (1 - fly); }
    }
    this.plates(b, el, run, phase);
    this.fans(b, dt, setback, run, dead ? 1 - span(el, 0.5, 3.1) : 1);
    this.blades(b, t, dt, doing, w, hit, el);
    this.locks(b, t, dt);
    this.effects(b, t, run, alive, q.vent);

    // Điểm yếu pha 1: gốc nanh trái; pha 3: khe tản nhiệt
    const pulse = 1.7 + sin(t * 9) * 0.75;
    g.root.visible = q.clamp > 0.04; g.root.scale.setScalar(0.92 + 0.08 * min(1, q.clamp * 1.6)); g.root.position.set(-0.07 * (1 - min(1, q.clamp * 1.6)), 0, 0); setGlow(g.rootGlow, q.clamp * (weak ? pulse : 0.9));
    for (const s of [0, 1]) {
      const k = q.clamp * 1.25, dir = s ? 1 : -1;
      _q.setFromAxisAngle(_x, dir * k); _r.setFromAxisAngle(_x, s ? PI : 0); _p.set(0, 0, 0.62).applyQuaternion(_q);
      _p.set(-0.9 - 0.1 * q.clamp, -0.51 - _p.y - dir * 0.05 * q.clamp, -1.51 + 0.62 - _p.z); _m.compose(_p, _q.multiply(_r), _s.setScalar(1)); g.clamp.setMatrixAt(s, _m);
    }
    g.clamp.instanceMatrix.needsUpdate = true;
    g.crest.visible = ph === 2 && (q.crest > 0.02 || dead); g.crest.position.y = -0.62 + 1.24 * q.crest; setGlow(g.crestGlow, weak ? pulse : 0.35 + q.crest * 0.5);

    setGlow(m.ember, dead ? 0.5 * alive : 0.33 + q.lift * 0.84 + q.vent * 0.14 + (ph === 2 ? 0.45 : 0));
    setGlow(m.eyes, dead ? 0.001 + 3 * (1 - span(el, 0.53, 2.3)) : doing ? 4.6 : 2.9);
  }
  private want: Joints = { ...REST };

  /** Tấm than: pha 2 văng mảng phải (lộ van phải), pha 3 văng nốt mảng trái; lúc biến hình mảng đó bung ra rồi rơi. */
  private plates(b: BossPose, el: number, run: number, phase: number) {
    const q = this.p, ph = b.phase;
    this.m.plates.forEach((p, i) => {
      const side = i === 1 ? -1 : i === 2 ? 1 : 0, gone = side > 0 ? ph >= 1 : side < 0 ? ph >= 2 : false, going = gone && b.state === 'shift' && ph === (side > 0 ? 1 : 2) && el < 1.35, k = going ? max(0, el - 0.32) : 0;
      p.visible = !gone || going;
      p.position.set(side * (q.lift * 0.1 + k * 2.7), q.lift * 0.14 + run * sin(phase * 2 - i) * 0.037 + k * 2 - k * k * 6, 0);
      p.rotation.set(0, side * k * 0.4, -side * k * 0.9); p.scale.setScalar(1 - 0.35 * span(k, 0.5, 1));
    });
  }

  /** Hai van vai: xoay ra trước hay ra sau, chốt mở, cánh quạt, lửa trong van và hơi xả. */
  private fans(b: BossPose, dt: number, setback: number, run: number, power: number) {
    const m = this.m, g = this.g, q = this.p, st = b.state; let n = 0;
    m.fans.forEach((f, i) => {
      const k = i ? 1 : -1, aim = i ? q.aim1 : q.aim0, van = i ? q.van1 : q.van0, hot = i ? q.hot1 : q.hot0, jet = i ? q.jet1 : q.jet0, out = 0.42 * min(1, abs(aim - 0.38) * 1.3) + 0.1 * van;
      // Thân khuỵu xuống nhưng van trượt lên đúng vùng trúng đạn.
      f.position.set(k * (1.76 + out), 3.81 + max(0, b.state === 'dead' ? 0 : q.crouch) * 0.89, -1.24 - setback - (aim - 0.38) * 0.3);
      f.rotation.set(-0.17, k * (PI / 2 + aim), 0, 'YXZ');
      const fan = f.userData.fan as THREE.Object3D, cap = fan.userData.cap as THREE.Mesh;
      fan.rotation.z += dt * power * (1 + q.vent * 2.2 + hot * 4 + run * 2.5);
      const open = st === 'dead' ? 1 : clamp(van); cap.position.z = 0.259 - 0.14 * open; cap.scale.setScalar(1 - 0.94 * open);
      setGlow(g.vents[i], st === 'dead' ? 0.02 + hot : 0.95 + min(q.vent, 0.8) * 0.62 + hot);
      if (jet < 0.03) return;
      // Hơi phụt theo trục van, khối to dần và nguội dần
      f.updateWorldMatrix(true, false); _o.set(0, 0, 0.3).applyMatrix4(f.matrixWorld); _d.set(0, 0, 1).transformDirection(f.matrixWorld);
      this.root.worldToLocal(_o); _d.applyQuaternion(_q.copy(this.root.quaternion).invert());
      for (let j = 0; j < PUFFS; j++) {
        const u = ((this.gust + j / PUFFS) % 1), far = u * 5.4 * (0.75 + 0.25 * hash(j, 3)), r = (0.17 + 0.66 * u) * jet * (1 - u * u * 0.55), sp = (0.12 + u * 1.5);
        _p.copy(_o).addScaledVector(_d, far); _p.x += (hash(j, 5) - 0.5) * sp * 1.6; _p.y = max(r * 0.7, _p.y + (hash(j, 7) - 0.5) * sp * 1.3 - u * 1.1); _p.z += (hash(j, 9) - 0.5) * sp * 1.6;
        _m.compose(_p, _r.setFromUnitVectors(_up, _d).multiply(_q.setFromAxisAngle(_up, j * 1.7 + u * 3)), _s.set(max(0.01, r * 0.72), max(0.01, r * (1.7 - 0.7 * u)), max(0.01, r * 0.72))); g.steam.setMatrixAt(n, _m);
        g.steam.setColorAt(n++, _c.copy(EMBER).multiplyScalar(2.2).lerp(ASH, span(u, 0.04, 0.4)));
      }
    });
    this.gust = (this.gust + dt * 1.7) % 1; g.steam.count = n; g.steam.instanceMatrix.needsUpdate = true; if (g.steam.instanceColor) g.steam.instanceColor.needsUpdate = true;
  }
  private gust = 0;

  /** Hàng vây kiếm: nằm úp như tấm than hay dựng đứng theo pha, bật theo nhịp dậm, phóng ba lưỡi ở chiêu F, đổ domino khi chết. */
  private blades(b: BossPose, t: number, dt: number, doing: boolean, w: number, hit: number, el: number) {
    const g = this.g, q = this.p, ph = b.phase, st = b.state, a = this.act, popped = doing && a === 'B' && ph > 0 ? b.beat + (hit >= 0 ? 1 : 0) : 0;
    const shot = a === 'F' && hit >= 0 ? hit : -1, regrow = a === 'F' && st === 'recover' ? span(el, 0.35, 1.1) : 1;
    for (let j = 0; j < FIN_Z.length; j++) {
      const base = (p: number) => (p === 0 ? 0 : p === 1 ? UP2[j] : 1), k = st === 'shift' ? span(el, 0.25 + j * 0.1, 0.65 + j * 0.1) : 1;
      let up = ph ? base(ph - 1) + (base(ph) - base(ph - 1)) * k : 0, hot = ph === 0 ? 0.05 : 0.25 + (ph === 2 ? 1.82 : 1.52) * up + 0.18 * sin(t * 3 + j * 0.8) * up;
      if (st === 'shift' && ph) hot += 2.2 * k * (1 - span(el, 1.4, 2));
      const o = POP.indexOf(j); if (o >= 0 && o < popped) { up = 1; hot = 2.6; }
      if (a === 'F' && doing) { up = 1.04; hot = 0.8 + 2.6 * w; }
      if (a === 'C' && doing) hot += 0.9 * w;
      // Vết nứt mỗi lưỡi chỉ nguội khi chính lưỡi đó gập xuống.
      const fall = st === 'dead' ? max(0, el - 1.75 - j * 0.21) : 0;
      this.heat[j] = damp(this.heat[j], hot * (1 - span(fall, 0, 0.31)), 9, dt);
      this.fin[j] = st === 'dead' ? 1 : damp(this.fin[j], up, a === 'B' || a === 'F' ? 20 : 11, dt);
      const f = this.fin[j], big = j >= 1 && j <= 3, gone = big && a === 'F' ? (shot >= 0 ? span(shot, 0, 0.09) : 1 - regrow) : 0;
      // Đổ domino từ vai về mông, chiếc trước gõ vào chiếc sau, nảy nhẹ
      const tip = min(1.18, fall * fall * 11), bounce = fall > 0.33 ? 0.12 * Math.exp(-(fall - 0.33) * 9) * abs(sin((fall - 0.33) * 15)) : 0;
      const lean = 1.5 - (1.29 + 0.87 * max(0, q.pitch)) * f + tip - bounce, twist = (1 - f) * PI / 2 * (j % 2 ? 1 : -1), h = FIN_H[j], split = q.split * (j % 2 ? 1 : -1);
      const shake = a === 'F' && doing && hit < 0 ? sin(t * 44 + j * 2) * 0.03 * w : 0;
      // Xòe so le để nhìn rõ hai kiếm rồi tám kiếm từ chính diện.
      const side = j % 2 ? 1 : -1, spread = f * (1 - q.split) * (1 - tip / 1.18);
      const flare = side * spread * FLARE[j];
      _q.setFromEuler(_e.set(lean + shake, 0, -split * 0.98 - flare, 'ZXY')).multiply(_r.setFromAxisAngle(_up, twist + side * spread * 0.6));
      _p.set(split * 0.62 + flare * 0.87, spineY(FIN_Z[j]) + 0.1 * (1 - f) + 0.02 - 0.28 * abs(split), FIN_Z[j]);
      const s = max(0.001, 1 - gone), wide = (0.72 + 0.4 * h) * (1 + 0.12 * (1 - f)); _s.set(wide * s, h * s * (1 + (a === 'F' && doing ? 0.16 * w : 0)) * (0.74 + 0.26 * f), wide * s);
      _m.compose(_p, _q, _s); g.fins.setMatrixAt(j, _m); g.finFire.setMatrixAt(j, _m);
      g.finFire.setColorAt(j, _c.copy(HOT).lerp(WHITE, clamp((this.heat[j] - 1.5) * 0.4)).multiplyScalar(this.heat[j]));
    }
    // Ba lưỡi phóng khỏi lưng, cắm xuống ba dải trước mặt rồi chìm hết trong lúc nghỉ
    const sink = a === 'F' && st === 'recover' ? span(el, 0, 0.6) : 0, on = shot >= 0 || (sink > 0 && sink < 1);
    g.thrown.visible = g.thrownFire.visible = on;
    if (on) for (let i = 0; i < 3; i++) {
      const u = shot >= 0 ? clamp(shot / 0.32) : 1, y0 = spineY(FIN_Z[i + 1]), stuck = u >= 1 ? 1 : 0, k = 1.9 * (0.6 + 0.4 * u);
      _p.set(DROP[i] * u, (y0 + 1.6) * (1 - u) + sin(u * PI) * 3.4 + stuck * (0.55 - sink * 4.6), FIN_Z[i + 1] + (DROP_Z - FIN_Z[i + 1]) * u);
      _q.setFromEuler(_e.set(u < 1 ? 0.3 - u * PI * 1.0 : -0.22, i * 0.5 - 0.5, (i - 1) * 0.14)); if (u >= 1) _q.setFromEuler(_e.set(0.14, 1.15 + 0.3 * (i - 1), (1 - i) * 0.14));
      _p.applyAxisAngle(_up, this.aim * u); _q.premultiply(_r.setFromAxisAngle(_up, this.aim));
      _m.compose(_p, _q, _s.set(k * 1.25, k * 1.5, k * 1.25)); g.thrown.setMatrixAt(i, _m); g.thrownFire.setMatrixAt(i, _m); g.thrownFire.setColorAt(i, _c.copy(HOT).lerp(WHITE, 0.4).multiplyScalar(2.6 * (1 - sink * 0.7)));
    }
    for (const o of [g.fins, g.finFire, g.thrown, g.thrownFire]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }

  /** Khóa thép k1 trên nanh trái: treo tối, sáng khi bắn được, vỡ thì rơi xoay xuống đất. */
  private locks(b: BossPose, t: number, dt: number) {
    const o = this.g.lock, s = b.locks.k1, gone = b.phase > 0 || s === 'broken' || (b.state === 'exposed' && b.phase === 0);
    this.snap = gone ? this.snap + dt : 0; const f = this.snap;
    o.visible = f < 0.75 && b.state !== 'dead'; if (!o.visible) return;
    // Khóa luôn treo thẳng xuống đất; khi cúi sát đất thì hất ra trước cho khỏi cắm vào nền
    const hang = this.p.head - this.p.pitch + 1.25 * span(this.p.head + this.p.crouch, 0.5, 1);
    const swing = sin(t * 2.2) * 0.05 + (s === 'lit' ? sin(t * 9) * 0.05 : 0);
    o.rotation.set(f * 9 + hang - 0.05, 0.25, swing + f * 6); o.scale.setScalar(1.12);
    // Móc khóa (đỉnh càng) nằm đúng trên thân nanh dù khóa đung đưa
    _p.set(0, -0.92, -0.1).applyEuler(o.rotation); o.position.set(-1.4 + _p.x * (f ? 0 : 1) - f * 1.4, -0.27 + (f ? -0.92 : _p.y) + f * 1.6 - f * f * 9, -1.76 + _p.z * (f ? 0 : 1) - f * 1.8);
    setGlow(this.g.lockGlow, s === 'lit' ? 2.8 + sin(t * 9) * 1.3 : 0.1);
  }
}
export const view = (): BossView => new ThietGiacView();
