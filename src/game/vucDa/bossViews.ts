import * as THREE from 'three';
import { room, toRoom, toWorld } from '../../world/kheVong/layout';
import { Boar, Dragon, Shrimp, type Boss } from './boss';
import { BOSSES, DRAGON } from './config';
import { boarModel, dragonModel, SHOULDER, shrimpModel, type BoarModel, type DragonModel, type ShrimpModel } from './models';
import { setGlow } from './sculpt';
import { wrap } from './strikes';

/** Hoạt ảnh ba boss: chỉ đọc trạng thái của bộ điều khiển (máy chủ hay máy khách đều có), không đổi luật. */
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (k: number) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));
export interface BossView { root: THREE.Object3D; update(b: Boss, t: number, dt: number): void; reset(): void }

export class BoarView implements BossView {
  root: THREE.Group;
  /** Toa quặng bị húc văng trong phim ra mắt. */
  wagon: THREE.Object3D | null = null;
  private m: BoarModel;
  private p = { crouch: 0, pitch: 0, roll: 0, head: 0, turn: 0, lift: 0, vent: 0.4, brace: 0 };
  private gait = 0;
  private speed = 0;
  private was: { x: number; z: number; yaw: number } | null = null;
  constructor() { this.m = boarModel(); this.root = this.m.root; }
  reset() {
    Object.assign(this.p, { crouch: 0, pitch: 0, roll: 0, head: 0, turn: 0, lift: 0, vent: 0.4, brace: 0 });
    this.gait = this.speed = 0; this.was = null;
    for (const s of this.m.plates) s.visible = true;
  }
  update(o: Boss, t: number, dt: number) {
    const b = o as Boar, m = this.m, q = this.p, st = b.state, a = b.action, el = t - b.at, left = b.until - t;
    let x = b.x, yaw = b.yaw, crouch = 0, pitch = 0, roll = 0, head = 0, turn = 0, lift = 0, vent = 0.3, rate = 8;
    let paw = 0, brace = 0;
    const z = b.z, dead = st === 'dead';
    if (this.wagon) this.wagon.visible = false;
    if (st === 'intro') {
      const i = b.introT, scoop = span(i, 1.76, 2.06) - span(i, 2.15, 2.76);
      const roar = span(i, 5.04, 5.48) - span(i, 5.93, 7.25);
      const bow = span(i, 4.2, 4.97) - span(i, 5, 5.38);
      x += 17 * (1 - span(i, 0, 3));
      yaw = Math.PI / 2 * (1 + span(i, 2.63, 3.53));
      head = 0.29 * (1 - span(i, 2.3, 3.6)) - 0.63 * scoop + 0.17 * bow - 0.21 * roar;
      turn = -0.34 * (span(i, 2.4, 2.96) - span(i, 3, 3.59)) + 0.09 * bow;
      crouch = 0.15 * (1 - span(i, 1.8, 2.1)) + 0.23 * bow - 0.08 * roar;
      pitch = 0.07 * scoop + 0.045 * roar - 0.03 * bow;
      lift = span(i, 3.21, 3.84) - span(i, 6.13, 7.37);
      vent += 1.84 * (span(i, 3.46, 3.79) - span(i, 4.15, 5.55));
      rate = 16;
      // Toa đứng yên trên ray cho đến nhịp nanh hất tung lúc 1,9 giây.
      const w = this.wagon;
      if (w && i < 3.4) {
        const f = Math.max(0, i - 1.9);
        w.visible = true;
        w.position.set(b.x + 0.36 - f * 12.5, b.y + f * (8.25 - 5.4 * f), z - f * 3);
        w.rotation.set(f * 0.97, -f * 0.64, f * 3.5);
      }
    } else if (st === 'track' || st === 'warn') {
      if (a === 'rush') {
        const locked = st === 'warn', wind = locked ? span(el, 0, 1.3) : 0;
        // Cào đất hai nhịp khi vệt đã khoá. Ghì thấp vai trước khi phóng.
        const beat = locked ? el % 0.72 : 0;
        paw = locked && el < 1.44 ? span(beat, 0, 0.26) - span(beat, 0.31, 0.61) : 0;
        crouch = 0.16 + 0.21 * wind; head = 0.18 + 0.17 * wind;
        pitch = -0.04; roll = -0.036 * paw; lift = 0.48 + 0.52 * wind; vent = 0.44 + 0.26 * wind;
        brace = wind;
      } else if (a === 'tusk') {
        turn = 0.76; head = 0.22; crouch = 0.19; roll = 0.05;
      } else {
        pitch = 0.16 * span(el, 0, 1.1); crouch = -0.13; head = -0.13;
      }
    } else if (st === 'active') {
      rate = 18;
      if (a === 'rush') {
        head = 0.3; lift = 1; vent = 0.82; pitch = -0.04;
        crouch = 0.06 + 0.26 * (1 - span(el, 0, 0.15));
      } else if (a === 'tusk') {
        turn = 0.76 - 1.6 * span(el, 0, 0.22); head = -0.13; roll = -0.06;
      } else { pitch = -0.07; crouch = 0.31; }
    } else if (st === 'exposed') {
      const recoil = 1 - span(el, 0, 0.41), down = span(left, 0, 0.72);
      crouch = 0.37 * down; roll = 0.024 * down; head = 0.39 * down - 0.61 * recoil;
      lift = 0.94; vent = 2.75 + Math.sin(t * 8) * 0.55; rate = 15;
      brace = 0.8 * down;
    } else if (st === 'recover' && a === 'rush') {
      head = -0.23 * (1 - span(el, 0, 0.38)); crouch = 0.2 * (1 - span(el, 0.09, 0.53));
    } else if (st === 'shift') { head = -0.31; pitch = 0.07; lift = 1; vent = 0.94; }
    else if (dead) {
      if (el < 0.65) { head = -0.4; pitch = 0.1; lift = 1; vent = 3; }
      else { roll = 1.4; crouch = 0.25; head = 0.3; vent = Math.max(0, 1.6 - el); rate = 5; }
    }
    // Chân bước theo quãng đường, có cả bước xoay tại chỗ. Lọc tốc độ để không bật tư thế khi dừng.
    const prev = this.was, step = Math.max(dt, 0.001);
    const spin = prev ? wrap(yaw - prev.yaw) / step : 0;
    const speed = prev ? Math.hypot(x - prev.x, z - prev.z) / step : 0;
    this.was = { x, z, yaw };
    this.speed = damp(this.speed, Math.min(16, Math.max(speed, Math.abs(spin) * 1.65)), 15, dt);
    const move = span(this.speed, 0, 1.9), run = span(this.speed, 3, 9);
    this.gait = (this.gait + dt * (0.53 * move + 0.116 * this.speed)) % 1;
    const phase = 2 * Math.PI * this.gait;
    if (!dead) roll += Math.max(-0.07, Math.min(0.07, -spin * 0.038));
    for (const [k, v] of [['crouch', crouch], ['pitch', pitch], ['roll', roll], ['head', head], ['turn', turn], ['lift', lift], ['vent', vent], ['brace', brace]] as const) {
      q[k] = damp(q[k], v, k === 'vent' ? 9 : rate, dt);
    }
    this.root.position.set(x, b.y - (dead ? span(el, 5.4, 9) * 5 - Math.sin(q.roll) * 1.9 : 0), z);
    this.root.rotation.set(0, yaw, dead ? q.roll : 0, 'YXZ');
    const breath = Math.sin(t * 1.94) * 0.026;
    const bob = -Math.sin(phase * 2) * (0.055 + 0.06 * run) * move;
    const tilt = q.pitch - Math.sin(phase) * 0.055 * run;
    const sway = dead ? 0 : q.roll + 0.032 * (move - run) * Math.cos(phase);
    // Nghiêng quanh ngực để vai không văng khỏi tâm khi dậm ray.
    m.body.position.set(2.75 * Math.sin(sway), -q.crouch + breath + bob, -2.75 * Math.sin(tilt));
    m.body.rotation.set(tilt, 0, sway);
    m.head.rotation.set(-q.head + breath * 0.66 + run * Math.sin(phase - 0.68) * 0.042, -q.turn, -sway * 0.55);
    // Thu cổ khi chạm trụ hoặc tường. Mũi húc dừng cách tâm 3 m.
    let stop = 0, setback = 0;
    if (st !== 'intro' && !dead) {
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      for (const p of b.pillars) {
        const dx = x - p.x, dz = z - p.z;
        const along = dx * sin + dz * cos, across = Math.abs(dx * cos - dz * sin);
        if (along <= 0 || across >= 3.24) continue;
        const press = span(along, 6.35, 4.25) * span(across, 3.24, 2.6);
        stop = Math.max(stop, press);
        // Trụ vuông: khi húc chéo, góc trụ gần mõm hơn mặt trụ tới √2 − 1 m.
        setback = Math.max(setback, press * (Math.abs(sin) + Math.abs(cos) - 1));
      }
      const nose = toRoom(2, x - sin * 4.4, z - cos * 4.4);
      const arena = room(2);
      stop = Math.max(stop, span(Math.min(nose.x, nose.y, arena.width - nose.x, arena.depth - nose.y), 1.25, -0.56));
    }
    m.body.position.z += setback;
    m.head.position.z = -2.1 + stop * 0.88;
    m.head.scale.z = 1 - stop * 0.24;

    m.legs.forEach((leg, i) => {
      const front = i < 2;
      // Bước chéo chuyển thành phi nước đại, hai chân trước tiếp đất lệch nhịp.
      const walkPhase = i === 0 || i === 3 ? 0 : 0.5;
      const gallop = (front ? 0 : 0.51) + 0.136 * (i % 2) - (i === 3 ? 1 : 0);
      const stride = (1 + this.gait + walkPhase * (1 - run) + gallop * run) % 1;
      const stance = 0.58 - 0.27 * run;
      const swing = Math.max(0, (stride - stance) / (1 - stance));
      const reach = stride < stance ? Math.cos(Math.PI * stride / stance) : -Math.cos(Math.PI * swing);
      const rake = i === 0 ? paw : 0;
      const strideAngle = reach * (0.34 + run * 0.29) * move;
      const angle = strideAngle + rake * 0.42 + (front ? 0.14 : -0.16) * q.brace;
      const liftHoof = Math.sin(swing * Math.PI) ** 2 * (0.22 + 0.32 * run) * move + 0.29 * rake;
      // Bù độ dài từ khớp xuống cạnh móng chạm đất khi chân nghiêng.
      const edge = Math.sin(angle) * (angle < 0 ? -0.77 : 0.28);
      leg.position.y = 2.45 - q.crouch * 0.8 + bob * 0.43 + (front ? 1.36 : -2.28) * tilt;
      leg.scale.y = (leg.position.y - edge - liftHoof) / (2.45 * Math.cos(angle));
      leg.rotation.x = angle;
      if (dead) leg.rotation.x += (front ? -0.55 : 0.5) * (q.roll / 1.4) + Math.sin(t * 17 + i * 2) * 0.12 * Math.max(0, 1.5 - el);
    });
    m.plates.forEach((p, i) => {
      p.position.set(i === 1 ? -q.lift * 0.1 : i === 2 ? q.lift * 0.1 : 0, q.lift * 0.14 + run * Math.sin(phase * 2 - i) * 0.037, 0);
      p.visible = !(i && b.phase > 0 && (i === 1) === (b.bare < 0));
    });
    for (const f of m.fans) {
      // Thân khuỵu xuống nhưng van trượt lên đúng vùng trúng đạn.
      f.position.y = 3.81 + Math.max(0, q.crouch) * 0.89;
      f.position.z = -1.24 - setback;
      const fan = f.userData.fan as THREE.Object3D;
      fan.rotation.z += dt * (1 + q.vent * 3.2 + run * 2.5);
      const cap = fan.userData.cap as THREE.Mesh;
      const open = st === 'intro' ? span(b.introT, 3.46, 3.82) - span(b.introT, 4.34, 4.69)
        : b.weak?.id === 'vent' ? span(el, 0, 0.12) * span(left, 0, 0.12) : 0;
      cap.position.z = 0.259 - 0.14 * open;
      cap.scale.setScalar(1 - 0.94 * open);
    }
    const hot = st === 'intro' || b.weak?.id === 'vent' || dead;
    setGlow(m.vents, hot ? 0.17 + q.vent : 0.16 + Math.min(q.vent, 0.8) * 0.43);
    setGlow(m.ember, 0.33 + q.lift * 0.84 + q.vent * 0.14);
    setGlow(m.eyes, dead ? 0.05 : st === 'track' || st === 'active' ? 3.2 : 1.8);
  }
}

export class ShrimpView implements BossView {
  root: THREE.Group;
  private m: ShrimpModel;
  private p = { sink: 0, torso: 0, l: 0, r: 0, spread: 0, gill: 0.8 };
  private gait = 0; private was = { x: 0, z: 0 };
  constructor() { this.m = shrimpModel(); this.root = this.m.root; }
  reset() { Object.assign(this.p, { sink: 0, torso: 0, l: 0, r: 0, spread: 0, gill: 0.8 }); }
  update(o: Boss, t: number, dt: number) {
    const b = o as Shrimp, m = this.m, q = this.p, st = b.state, a = b.action, el = t - b.at;
    let sink = 0, torso = 0, l = 0, r = 0, spread = 0.1, gill = 0.7, rate = 6;
    if (st === 'intro') { const i = b.introT; sink = 6.4 * (1 - span(i, 1.9, 3.1)) + 0.9 * span(i, 0.4, 1.4) * (i < 1.9 ? -1 : 0); l = r = i < 4.1 ? -0.5 : 1; spread = i > 4.1 ? 0.75 : 0; gill = i > 4.4 ? 2.4 : 0.8; torso = i > 5 ? -0.22 : 0; rate = 9; q.sink = sink; }
    else if (b.hidden) { sink = 6.6; rate = 5; }
    else if (st === 'warn') { if (a === 'slash') { l = r = 1.15; spread = 0.4; torso = -0.15; } else if (a === 'cocoon') { torso = 0.3; l = r = 0.4; } else if (a === 'discharge') { l = r = 0.9; spread = 0.9; gill = 1.6 + Math.sin(t * 22) * 1.2; torso = -0.25; } }
    else if (st === 'active') { rate = 20; if (a === 'slash') { l = r = -0.9; torso = 0.35; } if (a === 'discharge') gill = 4; }
    else if (st === 'exposed') { torso = 0.42; l = r = -0.7; spread = 0.5; gill = 3 + Math.sin(t * 8) * 0.7; }
    else if (st === 'dead') { if (el < 0.85) { torso = -0.35; l = Math.sin(el * 13) * 1.1; r = -l; spread = 0.9; gill = 1.6 + Math.sin(t * 30) * 1.3; rate = 9; } else { torso = 0.95; l = r = -1; gill = Math.max(0.05, 1.8 - el); sink = 0.9 + span(el, 5.4, 9) * 6; rate = 4; } }
    for (const [k, v] of [['sink', sink], ['torso', torso], ['l', l], ['r', r], ['spread', spread], ['gill', gill]] as const) q[k] = damp(q[k], v, rate, dt);
    const sp = b.hidden ? 0 : Math.min(9, Math.hypot(b.x - this.was.x, b.z - this.was.z) / Math.max(dt, 1e-3)); this.was = { x: b.x, z: b.z }; this.gait += dt * (1.2 + sp * 1.5);
    this.root.position.set(b.x, b.y - q.sink + Math.sin(t * 1.4) * 0.05, b.z); this.root.rotation.y = b.yaw;
    m.torso.rotation.set(-q.torso + Math.sin(t * 1.1) * 0.03, Math.sin(t * 0.7) * 0.05, 0); m.body.rotation.z = Math.sin(t * 0.9) * 0.02;
    m.arms.forEach((arm, i) => { const k = i ? 1 : -1, v = i ? q.r : q.l; arm.rotation.set(-v * 0.35 + 0.12 + Math.sin(t * 1.3 + i) * 0.04, -k * q.spread * 0.7, k * q.spread * 0.2); m.sickles[i].rotation.set(v * 0.95 + Math.sin(t * 1.6 + i * 2) * 0.05, 0, k * q.spread * 0.35); });
    m.legs.forEach((g, i) => { const ph = this.gait + i * 1.9, amp = 0.05 + Math.min(0.32, sp * 0.09); g.rotation.set(0, Math.sin(ph) * amp, Math.max(0, Math.cos(ph)) * amp * (i % 2 ? 1 : -1)); });
    m.tail.rotation.set(-0.25 + Math.sin(t * 1.5) * 0.12, Math.sin(t * 0.9) * 0.12, 0);
    m.feelers.forEach((f, i) => f.rotation.set(Math.sin(t * 1.2 + i) * 0.08, Math.sin(t * 0.8 + i * 2) * 0.1, Math.sin(t + i) * 0.06));
    m.gills.forEach((g, i) => { const open = Math.min(1, q.gill * 0.4); g.rotation.y = (i ? -1 : 1) * (0.55 - open * 0.55) + Math.sin(t * 2.4 + i) * 0.05; });
    setGlow(m.gillGlow, 0.35 + q.gill * 0.75); setGlow(m.eyes, st === 'dead' ? 0.1 : 1.5);
  }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);
export class DragonView implements BossView {
  root = new THREE.Group();
  private m: DragonModel;
  private chain: THREE.InstancedMesh;
  private neck: THREE.Object3D;
  private cuffs: THREE.Object3D[];
  private twist = new THREE.Quaternion();
  private p = { rise: 0, open: 0, sun: 0.4, jaw: 0, nod: 0, lava: 1, eye: 1, turn: 0, look: 0, broke: 0, disc: 0, hand: [0, 0] };
  constructor() {
    this.m = dragonModel();
    this.neck = this.m.body.getObjectByName('neck')!;
    this.cuffs = this.m.hands.map((h) => h.getObjectByName('wrist')!);
    this.root.add(this.m.root, ...this.m.hands, ...this.m.arms.flatMap((a) => [a.up, a.low, a.elbow]));
    const link = new THREE.TorusGeometry(0.24, 0.082, 5, 12).scale(1, 1.5, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0x97816b, roughness: 0.38, metalness: 0.56 });
    mat.name = 'vucda-chain';
    mat.userData.surface = -1;
    this.chain = new THREE.InstancedMesh(link, mat, 72); this.chain.frustumCulled = false; this.chain.castShadow = true; this.chain.userData.noBulletHoles = true;
    this.root.add(this.chain);
  }
  reset() { this.p = { rise: 0, open: 0, sun: 0.4, jaw: 0, nod: 0, lava: 1, eye: 1, turn: 0, look: 0, broke: 0, disc: 0, hand: [0, 0] }; }
  /** Miệng rồng trong thế giới (gốc luồng lửa). */
  mouth(out: THREE.Vector3) { return this.m.head.localToWorld(out.set(0, -0.35, -3.6)); }
  update(o: Boss, t: number, dt: number) {
    this.root.position.set(0, 0, 0);
    const b = o as Dragon, m = this.m, q = this.p, st = b.state, a = b.action, el = t - b.at, left = b.until - t;
    let rise = 0, open = 0, sun = 0.45, jaw = 0.08, nod = 0, lava = 1 + b.phase * 0.35, eye = 1, rate = 4;
    const hy = [0, 0];
    if (st === 'intro') {
      const i = b.introT;
      q.rise = rise = 17 * (1 - span(i, 0.3, 2.7));
      eye = 1.6 * span(i, 2.93, 3.12);
      lava = 0.12 + 1.23 * span(i, 3.1, 4.6);
      // Lõi bừng lên trong tiếng gầm rồi khóa lại trước khi trả quyền điều khiển.
      open = 0.8 * span(i, 6.8, 7.49) * (1 - span(i, 8.85, 9.5));
      sun = 0.05 + 0.62 * span(i, 4.5, 5.3) + 1.72 * open;
      jaw = 0.18 * span(i, 3, 4.35) + 0.82 * span(i, 6.88, 7.26);
      nod = -0.39 * span(i, 2.46, 2.82) + 0.49 * span(i, 4.15, 5.7) - 0.25 * span(i, 6.9, 7.25);
      rate = 7;
      // Tay thò từ giếng lên cao rồi lần lượt đập xuống bệ, khớp nhịp handL / handR của phim
      hy[0] = -18 + 27 * span(i, 2.4, 3.7) - 9 * span(i, 4.2, 4.6); hy[1] = -18 + 27 * span(i, 3, 4.3) - 9 * span(i, 4.9, 5.3);
    } else if (st === 'warn' || st === 'active') {
      if (a === 'breath') { jaw = st === 'active' ? 1 : 0.55; nod = st === 'active' ? 0.42 : -0.3; sun = 0.8; lava = 2; rate = 8; }
      else if (a === 'scales') { nod = -0.4; jaw = 0.5; lava = 2.2; }
      else if (a === 'eclipse') { sun = st === 'active' ? 5 : 0.12 + el * 0.02; lava = 0.25; eye = 2.4; nod = -0.2; }
      else if (a === 'claw') nod = 0.12;
    } else if (st === 'exposed') { open = 1; sun = 2.3 + Math.sin(t * 7) * 0.4; jaw = 0.7; nod = -0.38; rate = 7; }
    else if (st === 'shift') { jaw = 1; nod = -0.3; lava = 2.4; }
    else if (st === 'dead') { sun = 0; lava = Math.max(0, 0.9 - el * 0.4); eye = Math.max(0, 1 - el * 0.7); nod = 0.75; jaw = 0.5; rise = 15 * span(el, 1.2, 6.5); open = 1; rate = 2; }
    const latched = b.winches.map((w) => w.state === 'latched');
    const playing = st !== 'intro' && st !== 'dead';
    // Bỏ qua phim và hết thời gian bắn đều phải khóa ngay, kể cả giữa nhịp gầm.
    if (playing) {
      q.rise = 0;
      if (b.weak?.id !== 'core') {
        q.open = open = 0;
        q.sun = Math.min(q.sun, 0.5);
      }
    }
    q.rise = damp(q.rise, rise, st === 'dead' ? 9 : 5, dt); q.open = damp(q.open, open, playing ? 16 : 9, dt); q.sun = damp(q.sun, sun, 6, dt); q.jaw = damp(q.jaw, jaw, rate, dt); q.nod = damp(q.nod, nod, rate, dt); q.lava = damp(q.lava, lava, 4, dt); q.eye = damp(q.eye, eye, 9, dt);
    const facing = st === 'dead' ? 0 : wrap(b.yaw - Math.PI);
    q.turn = damp(q.turn, facing, st === 'dead' ? 2 : 8, dt);
    m.root.position.set(b.x, -q.rise, b.z);
    m.body.rotation.set(Math.sin(t * 0.7) * 0.012, Math.PI + q.turn, Math.sin(t * 0.55) * 0.02, 'YXZ');
    // Lấy tâm vùng trúng đạn làm trục cho chuyển động thở, không để đĩa trôi khỏi tâm ngắm.
    const center = b.core(st === 'dead' ? Math.PI + q.turn : b.yaw);
    m.body.position.set(center.x - b.x, center.y, center.z - b.z).sub(_a.copy(m.core.position).applyQuaternion(m.body.quaternion));
    m.coil.rotation.y = Math.PI + Math.sin(t * 0.25) * 0.08;
    // Khi quay cận, giữ mắt ở tâm hình. Lúc gầm, nghiêng đầu 3/4 để từ sân vẫn thấy nanh và mắt.
    const look = st === 'intro' ? 0.19 + 0.38 * span(b.introT, 6.4, 7.84) : -q.turn * 0.18;
    q.look = damp(q.look, look, 4.5, dt);
    m.head.position.y = 15.28 + (st === 'intro' ? 0.29 * span(b.introT, 2.4, 2.85) * (1 - span(b.introT, 4, 4.65)) : 0);
    m.head.rotation.set(-0.34 - q.nod * 0.7 + Math.sin(t * 0.9) * 0.034, q.look + Math.sin(t * 0.5) * 0.086, Math.sin(t * 0.63) * 0.044, 'YXZ');
    m.jaw.rotation.x = -0.15 - q.jaw * 0.54;
    m.mane.rotation.set(Math.sin(t * 1.6) * 0.055 - q.jaw * 0.13, Math.sin(t * 0.8) * 0.074, 0);
    m.drum.rotation.z = t * 0.082;
    // Qua 70% một cung nhật luân gãy: rơi thẳng xuống giếng dù vành vẫn quay
    q.broke = b.phase > 0 ? q.broke + dt : 0;
    const drop = Math.max(0, q.broke - 0.35), fall = drop * drop * 6, spin = m.drum.rotation.z;
    m.shard.visible = drop < 2.4; m.shard.position.set(-Math.sin(spin) * fall, -Math.cos(spin) * fall, -Math.min(1, drop) * 0.8); m.shard.rotation.set(drop * 0.5, 0, 0);
    // Nhật thực: đĩa đen khép dần theo thời gian báo, vành siết lại
    const dark = a === 'eclipse' && (st === 'warn' || st === 'active');
    q.disc = damp(q.disc, dark ? (st === 'active' ? 1 : span(t, b.at, b.at + (b.until - b.at) * 0.7)) : 0, 6, dt);
    m.eclipse.visible = q.disc > 0.01; m.eclipse.scale.setScalar(Math.max(0.01, q.disc)); m.drum.scale.setScalar(1 - q.disc * 0.06);
    m.neckPlate.visible = b.frac >= DRAGON.neckAt;
    this.neck.visible = playing && !m.neckPlate.visible;
    const wristWeak = playing && b.mul('wrist') === DRAGON.wrist;
    // Thân quay về +Z nên nửa giáp +X trong hệ của thân khớp với tời trái.
    b.winches.forEach((w, i) => {
      const k = w.x < b.x ? 1 : -1, h = m.halves[k > 0 ? 1 : 0];
      const v = Math.max(q.open, latched[i] ? 0.095 : 0);
      h.position.set(k * v * 1.87, DRAGON.coreY - v * 0.65, -3.85 + v * 0.35);
      h.rotation.y = -k * v * 0.09;
    });
    m.core.rotation.z = t * 0.2;
    m.sun.color.setRGB(5.6, 2.46, 0.68).multiplyScalar(playing && !b.weak && !(a === 'eclipse' && st === 'active') ? Math.min(0.35, q.sun) : q.sun);
    setGlow(m.lava, q.lava * 1.92);
    setGlow(m.eyes, q.eye * 1.87 + 0.01);
    m.root.updateMatrixWorld(true);
    // Hai tay: bàn tay theo vị trí của luật, giơ cao lúc báo Long trảo
    const s = b.state === 'warn' && a === 'claw' ? (Math.hypot(b.hands[0].x - b.hands[0].hx, b.hands[0].z - b.hands[0].hz) > Math.hypot(b.hands[1].x - b.hands[1].hx, b.hands[1].z - b.hands[1].hz) ? 0 : 1) : -1;
    b.hands.forEach((h, i) => {
      let y = hy[i] - q.rise * (st === 'dead' ? 1 : 0);
      if (i === s) y = 6.5 * span(el, 0, 0.7) * (1 - span(left, 0.16, 0) * (left < 0.16 ? 1 : 0));
      q.hand[i] = !playing || st === 'ready' ? y : damp(q.hand[i], y, i === s && left < 0.16 ? 40 : 9, dt);
      // Móng vòng qua mép giếng. Khi trồi/lặn rút bàn tay vào trong giếng trước khi qua gờ.
      // Khi đập xuống sân rồi thu tay, nhấc ngón lên qua gờ thay vì kéo xuyên đá.
      // Khoảng cách vuông góc với gờ, kể cả khi Long Trảo đánh chéo sang cánh sân.
      const dz = h.z - h.hz, dx = Math.abs(h.x - b.x);
      const front = span(Math.abs(dz), 0.025, 0.265) * (1 - span(dz, 3.45, 4.3)) * (1 - span(-dz, 1.05, 1.65));
      const sideRim = span(dx, 11.25, 11.56) * (1 - span(dx, 16.85, 17.38)) * (1 - span(dz, 3.45, 4.3));
      const lift = 0.78 * Math.max(front * (1 - span(dx, 16.85, 17.38)), sideRim);
      const height = st === 'dead' ? q.hand[i] + 1.16 * span(el, 0, 0.35) * (1 - span(el, 0.85, 1.23))
        : playing ? Math.max(lift, q.hand[i]) : q.hand[i];
      const retreat = st === 'dead' ? 1.42 * span(el, 0.35, 0.85)
        : st === 'intro' ? 1.42 * (1 - span(b.introT, 3.4 + i * 0.6, 3.9 + i * 0.6)) : 0;
      const g = m.hands[i];
      g.position.set(h.x, height, h.z - retreat);
      g.rotation.set(i === s ? -0.3 * span(height, 1.1, 4) : 0, Math.PI, 0, 'YXZ');
      this.cuffs[i].visible = wristWeak;
      const side = h.hx < b.x ? -1 : 1;
      _a.set(-side * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
      m.body.localToWorld(_a);
      _b.set(h.x, height + 1.75, g.position.z - 0.55);
      _c.addVectors(_a, _b).multiplyScalar(0.5);
      _c.y += 3.32;
      _c.x += side * 2.58;
      const arm = m.arms[i]; this.limb(arm.up, _a, _c); this.limb(arm.low, _c, _b); arm.elbow.position.copy(_c);
    });
    // Xích từ tời tới móc trên giáp ngọc
    let n = 0;
    b.winches.forEach((w, i) => {
      const side = w.x < b.x ? 1 : -1, half = m.halves[side > 0 ? 1 : 0];
      half.localToWorld(_b.set(side * 1.56, -0.07, -0.62));
      _a.set(w.x, 1.35, w.z);
      const slack = latched[i] || q.open > 0.3 ? 0.12 : 1.25, N = 36, length = _a.distanceTo(_b);
      for (let j = 0; j < N; j++) {
        const f = (j + 0.5) / N;
        _c.lerpVectors(_a, _b, f);
        _c.y -= Math.sin(f * Math.PI) * slack;
        _d.subVectors(_b, _a);
        _d.y -= Math.cos(f * Math.PI) * Math.PI * slack;
        _q.setFromUnitVectors(_s.set(0, 1, 0), _d.normalize());
        _q.multiply(this.twist.setFromAxisAngle(_s, j % 2 ? Math.PI / 2 : 0));
        _m.compose(_c, _q, _s.set(1, length / N * 1.65, 1));
        this.chain.setMatrixAt(n++, _m);
      }
    });
    // Chỉ kéo xích lên ở cú cắt sang khóa ngực, để thấy rõ cả hai móng đáp xuống.
    const showChains = !(st === 'intro' && b.introT < 5.6 || st === 'dead' && el > 1.2);
    this.chain.count = showChains ? n : 0;
    this.chain.instanceMatrix.needsUpdate = true;
  }
  private limb(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) { const l = a.distanceTo(b); m.position.copy(a); m.quaternion.setFromUnitVectors(_z, _d.subVectors(b, a).normalize()); m.scale.set(1, 1, l); }
}
void BOSSES; void toWorld;
