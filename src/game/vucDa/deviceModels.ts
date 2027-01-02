import * as THREE from 'three';
import { KEPT, LOOKS, MADE, RISE, type Device, type DeviceLook, type DeviceState, type DeviceView } from './devices';
import { CLOCK, Hull, hullMat, K, signalMat, veilMat, type HullMat, type Kind, type Layer, type PartGeo, type SignalMat } from './deviceModelsKit';
import { Maker, MINE, type Draw, type Motion, type Pose, type Rig } from './deviceModelsMine';
import { MYTH } from './deviceModelsMyth';

/**
 * Hình các đạo cụ của Vượt ải (hợp đồng: devices.ts). Mỗi loại nặn một lần rồi dùng chung lưới và vật liệu; mỗi vật chỉ có riêng màu tín hiệu.
 * Đọc trạng thái từ xa: đang cần = viền dáng và đèn vàng nhấp nháy (đồ bắn: đỏ cam kèm vòng ngắm luôn quay về mắt), chốt tạm = đèn cam và vòng cạn dần
 * theo giờ còn lại, xong = xanh, hỏng = đỏ chập chờn rồi đổ / vỡ. Chỗ đứng và chỗ dụ có viền rộng cùng màn sáng quanh mép.
 */
const DRAW = { ...MINE, ...MYTH } as Record<DeviceLook, Draw>;
interface Model { still: Layer[]; parts: PartGeo[]; wreck: PartGeo | null; both: boolean; /** Đủ chỗ trong 5 lượt vẽ để thêm màn sáng. */ roomy: boolean; sig: THREE.BufferGeometry; hull: THREE.BufferGeometry | null; haze: THREE.BufferGeometry | null; hazeDark: boolean; wall: THREE.BufferGeometry | null; crack: THREE.Color; tell: THREE.Color; push: number; pose: Motion }
const cache = new Map<DeviceLook, Model>();

const H = Math.PI / 2, NONE = () => { /* không cử động */ };
function model(look: DeviceLook): Model {
  const old = cache.get(look); if (old) return old;
  const L = LOOKS[look], m = new Maker(new Hull()), pose = DRAW[look](m) ?? NONE, mid = m.aim ?? [0, (L.y0 + L.y1) / 2, 0], R = m.aimR || Math.min(0.62, L.r * 0.85), foot = m.foot || L.r + 0.34, s = m.sig, rim = m.rimR || L.r, y = 0.03;
  // Vòng ngắm: bốn cung xoay chậm, bốn vạch chữ thập, chấm giữa
  s.dial(K.aim, mid, R, 0.05, 4, 0.7, 5, 0.7, L.r).cross(K.aim, mid, R * 0.62, R * 1.22, 0.045, L.r); s.dial(K.aim, mid, 0.03, 0.05, 6, 1, 1, 0, L.r);
  // Vòng đếm giờ trên đầu: 16 nấc; từ đây trở xuống đứng yên trên sàn dù thân có đổ
  s.bone = 0; const top = m.clock ?? [0, Math.max(0.9, L.y1 + 0.42), 0]; s.dial(K.clock, top, 0.24, 0.085, 16, 0.72, 1, 0, 0.05);
  if (look !== 'beacon') {
    // Máy giữ F: vành nét đứt dưới chân
    s.ring(K.use, foot, foot + 0.1, [0, y, 0], [-H, 0, 0], 20, 0.66);
    // Chỗ đứng, chỗ dụ: viền rộng và bốn mũi tên chỉ vào tâm; chữ nhật thì chia nấc theo chu vi
    const top2 = Math.max(y, m.rimY), up = m.rimY ? m.rimY - 0.005 : 0; let edge: [number, number][];
    if (m.rimBox) {
      const [w, d] = [m.rimBox[0] / 2, m.rimBox[1] / 2], c: [number, number][] = [[-w, -d], [w, -d], [w, d], [-w, d]], n = 7, t = 0.13; edge = c;
      c.forEach((a, i) => { const b = c[(i + 1) % 4], ux = Math.sign(b[0] - a[0]), uz = Math.sign(b[1] - a[1]), l = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) + t; for (let j = 0; j < n; j++) { const p = (l * j) / n, q = p + (l / n) * 0.86, P = (k: number, o: number, h = top2): [number, number, number] => [a[0] + ux * k + uz * o, h, a[1] + uz * k - ux * o], id = (i * n + j) / (n * 4); s.quad(K.rim, P(p, 0), P(q, 0), P(q, t), P(p, t), id); if (up) s.quad(K.rim, P(p, t), P(q, t), P(q, t, 0.005), P(p, t, 0.005), id); } });
    } else { s.ring(K.rim, rim, rim + 0.15, [0, top2, 0], [-H, 0, 0], 28, 0.88, up); edge = Array.from({ length: 24 }, (_, i): [number, number] => [Math.sin((i / 24) * 6.2832) * (rim + 0.08), Math.cos((i / 24) * 6.2832) * (rim + 0.08)]); }
    for (let i = 0; i < 4; i++) { const S = Math.sin(i * H), C = Math.cos(i * H), o = (m.rimBox ? m.rimBox[i % 2 ? 0 : 1] / 2 : rim) + 0.5, P = (u: number, r: number): [number, number, number] => [S * r + C * u, y, C * r - S * u]; s.tri(K.rim, P(-0.2, o + 0.2), P(0.2, o + 0.2), P(0, o - 0.12), 1.2); }
    if (m.haze.empty) m.haze.curtain(edge, top2, 0.55, 0.42);   // màn sáng chỉ bật cho chỗ đứng / chỗ dụ đang cần
  }
  const haze = m.haze, own = !(pose === NONE) && (look === 'lamp' || look === 'beacon' || m.hazeDark);
  const still = m.layers(), sig = s.geometry(); sig.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, L.y1 / 2, 0), L.y1 / 2 + L.r + 2.5);
  const out: Model = { still, parts: m.parts, wreck: m.wreck, both: m.wreckAt === 'both', roomy: m.parts.reduce((a, q) => a + q.layers.length, still.length) < 3, sig, hull: m.hull.empty ? null : m.hull.geometry(), haze: own ? haze.geometry() : null, hazeDark: m.hazeDark, wall: own ? null : haze.geometry(), crack: new THREE.Color(m.crackHex), tell: new THREE.Color(m.tellHex), push: m.push, pose };
  cache.set(look, out); return out;
}

const HEX = (h: number) => new THREE.Color(h), AMBER = HEX(0xffb224), SHOT = HEX(0xff5426), ORANGE = HEX(0xff7a1c), GREEN = HEX(0x4ade6a), RED = HEX(0xff3a2a), DARK = HEX(0x59616a), _c = new THREE.Color(), ZERO = new THREE.Matrix4().multiplyScalar(0);
/** Đống vỡ cũ rút đi mất bao lâu, đồ cứng mới nâng lên mất bao lâu (giây). */
const HUSK = 0.35, MEND = 0.6;
const STATE: Record<DeviceState, THREE.Color> = { off: DARK, ready: AMBER, held: ORANGE, done: GREEN, broken: RED };

class View implements DeviceView, Rig {
  readonly root = new THREE.Group(); readonly body = new THREE.Group(); readonly parts: THREE.Group[];
  spin = 0;
  private readonly m: Model; private readonly mat: SignalMat = signalMat(); private readonly edge: HullMat; private readonly hull: THREE.Mesh | null = null; private readonly mist: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;
  private readonly whole: THREE.Object3D[] = []; private wreck: THREE.Object3D[] = []; private readonly solid: THREE.Mesh[] = [];
  private readonly p: Pose = { t: 0, dt: 0, done: 0, broke: 0, held: 0, ready: 0, hurt: 0, flash: 0, tell: 0, use: false, act: 'none', state: 'off', made: Infinity, src: new THREE.Vector3() };
  /** Đồ cũ vỡ nát đang rút xuống trước khi cái mới hiện ra; đồ cứng thì cái mới được nâng lên từ dưới sàn. */ private husk = false; private mend = -99;
  private fresh = true; private hp = 1; private until = 0; private span = 1; private veiled = 0;
  constructor(private readonly look: DeviceLook) {
    const m = this.m = model(look); this.edge = hullMat(m.push); this.root.name = `vucda-do-${look}`;
    const mesh = (l: Layer) => { const o = new THREE.Mesh(l.geo, l.mat); o.castShadow = o.receiveShadow = true; o.userData.noBulletHoles = true; this.solid.push(o); return o; }, signal = new THREE.Mesh(m.sig, this.mat); signal.userData.noBulletHoles = true; this.root.add(signal);
    for (const l of m.still) { const o = mesh(l); this.body.add(o); this.whole.push(o); }
    this.parts = m.parts.map((q) => { const g = new THREE.Group(); g.position.set(...q.at); for (const l of q.layers) g.add(mesh(l)); this.body.add(g); return g; });
    if (m.wreck) { const g = new THREE.Group(); for (const l of m.wreck.layers) g.add(mesh(l)); g.visible = false; this.body.add(g); this.wreck = [g]; }
    if (m.hull) { this.hull = new THREE.Mesh(m.hull, this.edge); this.hull.userData.noBulletHoles = true; this.hull.visible = false; this.body.add(this.hull); }
    const haze = m.haze ?? (m.roomy ? m.wall : null); if (haze) { this.mist = new THREE.Mesh(haze, veilMat(m.hazeDark)); this.mist.renderOrder = 3; this.mist.userData.noBulletHoles = true; this.mist.visible = false; this.root.add(this.mist); }
    this.root.add(this.body);
  }
  /** Đổi màu một nhóm tín hiệu; 0 là tắt. */
  private set(k: Kind, c: THREE.Color, v: number) { this.mat.uniforms.uC.value[k].copy(c).multiplyScalar(v); }
  heat(hex: number, k: number, fill = 1, run = 0) { this.set(K.heat, _c.setHex(hex), k); this.mat.uniforms.uFill.value = fill; this.mat.uniforms.uRun.value = run; }
  veil(hex: number, k: number) { if (this.mist) { this.mist.material.color.setHex(hex); this.veiled = k; } }
  topple(k: number, px: number, a = 1.4) { const q = -a * k; this.body.rotation.z = q; this.body.position.x = px * (1 - Math.cos(q)); this.body.position.y = -px * Math.sin(q); }

  update(d: Device, t: number, dt: number, maker?: { x: number; y: number; z: number } | null) {
    const p = this.p, m = this.m, e = this.fresh ? 1 : 1 - Math.exp(-dt * 7), to = (a: number, b: number) => a + (b - a) * e, st = d.state, ready = st === 'ready', shoot = d.act === 'shoot', area = d.act === 'stand' || d.act === 'bait';
    CLOCK.value = t % 3600; this.root.position.set(d.x, d.y, d.z);
    // Đồ boss làm ra: tính giờ từ lúc boss ra tay, xong xuôi mới bật đèn báo
    p.made = d.born === undefined ? Infinity : t - d.born; const need = MADE[this.look] ?? 0, lit = p.made >= need ? 1 : Math.max(0, (p.made - need * 0.8) / (need * 0.2));
    if (maker) { const c = Math.cos(this.root.rotation.y), s = Math.sin(this.root.rotation.y), x = maker.x - d.x, z = maker.z - d.z; p.src.set(x * c - z * s, maker.y - d.y, x * s + z * c); }
    const wrecked = (q: DeviceState) => !!m.wreck && (q === 'broken' || (q === 'done' && m.both)), was = wrecked(p.state);
    if (!this.fresh && was && !wrecked(st)) { this.husk = true; this.mend = t; } if (t - this.mend > HUSK || t < this.mend) this.husk = false;
    const grown = d.up === undefined ? 1 : Math.min(1, Math.max(0, (t - d.up) / RISE)); this.root.visible = grown > 0 && (p.made >= 0 || !!KEPT[this.look] || this.husk);
    p.t = t; p.dt = dt; p.act = d.act; p.state = st; p.use = ready && d.act === 'use' && d.user >= 0; p.tell = d.tell;
    p.done = to(p.done, st === 'done' ? 1 : 0); p.broke = to(p.broke, st === 'broken' ? 1 : 0); p.held = to(p.held, st === 'held' ? 1 : 0); p.ready = to(p.ready, ready ? 1 : 0);
    if (!this.fresh && d.hp < this.hp - 1e-4) p.flash = 1; else p.flash *= Math.exp(-dt * 9); this.hp = d.hp; p.hurt = Math.min(1, Math.max(0, 1 - d.hp));
    if (p.use) this.spin = (this.spin + dt * 5) % (Math.PI * 2);
    // Giờ còn lại của đồ chốt tạm: tính từ lúc thấy mốc `until` mới
    if (st === 'held' && d.until !== this.until) { this.until = d.until; this.span = Math.max(1, d.until - t); }
    const left = st === 'held' ? Math.min(1, Math.max(0, (d.until - t) / this.span)) : 1, u = this.mat.uniforms;
    u.uGo.value = st === 'held' ? left : ready ? 2 : 1; u.uCrack.value = st === 'broken' || st === 'done' ? 0 : p.hurt; u.uFill.value = 1; u.uRun.value = 0;

    const blink = 0.5 + 0.5 * Math.sin(t * 8), lamp = st === 'off' ? 0.16 : ready ? 0.75 + 1.95 * blink : st === 'held' ? (left < 0.3 ? 0.7 + 1.9 * Math.abs(Math.sin(t * 12)) : 1.9) : st === 'done' ? 1.55 : 0.25 + (Math.sin(t * 23) * Math.sin(t * 7.3) > 0.1 ? 1.1 : 0);
    const c = ready && shoot ? SHOT : STATE[st];
    this.set(K.lamp, c, lamp); this.set(K.use, c, d.act !== 'use' ? 0 : ready ? 0.6 + blink * 1.1 : st === 'held' ? 1.6 : 0); this.set(K.aim, SHOT, shoot && ready ? 1.7 + blink * 0.9 + p.flash * 2 : 0);
    this.set(K.rim, c, !area || st === 'off' || st === 'broken' || (st === 'done' && d.act === 'none') ? 0 : ready ? 0.7 + blink * 1.2 : st === 'held' ? 1.6 : 0.8); this.set(K.crack, m.crack, u.uCrack.value > 0 ? 0.7 + p.hurt * 1.1 + p.flash * 2.5 : 0); this.set(K.clock, left < 0.3 ? RED : ORANGE, st === 'held' ? 2 : 0);
    this.set(K.tell, m.tell, d.tell && (ready || st === 'off') ? 1.7 : 0); this.set(K.heat, AMBER, 0);
    if (lit * grown < 1) for (const c of this.mat.uniforms.uC.value) c.multiplyScalar(lit * Math.max(0, grown * 4 - 3));

    // Tư thế: đặt lại từ đầu mỗi khung rồi mới tới cử động riêng của từng loại
    this.body.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0); this.body.scale.set(1, 1, 1); this.body.visible = true; this.veiled = 0;
    const smashed = this.husk || wrecked(st); for (const o of this.whole) o.visible = !smashed; for (const o of this.parts) o.visible = !smashed; for (const o of this.wreck) o.visible = smashed;
    m.pose(this, p); if (smashed) for (const o of this.parts) o.visible = false;
    if (this.husk) { const k = (t - this.mend) / HUSK; this.body.visible = true; this.body.position.y = -0.5 * k * k; this.body.scale.y = 1 - 0.7 * k; }
    else if (!smashed && p.made === Infinity && t - this.mend < HUSK + MEND) { const k = 1 - (t - this.mend - HUSK) / MEND; this.body.position.y -= LOOKS[this.look].y1 * k * k; }
    // Trồi từ nền: nhô nhanh, khựng giữa chừng một nhịp, lên hết thì nảy nhẹ; cả thân rung vì nền đang chuyển
    if (grown < 1) { const q = grown, k = q < 0.45 ? 0.62 * Math.sin((q / 0.45) * Math.PI / 2) : q < 0.55 ? 0.62 : 0.62 + 0.38 * (1 - (1 - (q - 0.55) / 0.45) ** 3) + 0.05 * Math.sin(((q - 0.55) / 0.45) * Math.PI), h = Math.max(0.3, LOOKS[this.look].y1 + 0.25), w = (1 - q) * 0.022; this.body.position.y -= h * (1 - k); this.body.rotation.z += Math.sin(t * 61) * w; this.body.rotation.x += Math.sin(t * 47) * w; }
    // Khớp của phần phát sáng: thân, phần cử động, xác vỡ (tắt khớp thì mọi đèn trên đó biến mất)
    const B = u.uB.value; this.body.updateMatrix(); if (smashed) B[1].copy(ZERO); else B[1].copy(this.body.matrix); B[4].copy(smashed ? this.body.matrix : ZERO);
    for (let i = 0; i < 2; i++) { const q = this.parts[i]; if (!q?.visible) { B[2 + i].copy(ZERO); continue; } q.updateMatrix(); B[2 + i].multiplyMatrices(this.body.matrix, q.matrix); }
    if (m.wall && m.roomy) this.veil(ready ? 0xffb224 : 0xff7a1c, area && ready ? 0.55 + blink * 0.45 : area && st === 'held' ? 0.6 : 0);
    if (this.mist) { this.mist.material.opacity = this.veiled; this.mist.visible = this.veiled > 0.01; }
    if (this.hull) { this.hull.visible = ready && lit >= 1 && !(area && this.flatLook()); if (this.hull.visible) this.edge.uniforms.uColor.value.copy(c).multiplyScalar(0.45 + blink * 1.35); }
    // Gương thật (và bóng chuông) không đổ bóng
    if (this.look === 'mirror') for (const o of this.solid) o.castShadow = d.tell === 0;
    this.fresh = false;
  }
  private flatLook() { return LOOKS[this.look].y1 < 0.35; }
}

/** Dựng hình một đạo cụ; mỗi lần gọi trả một vật mới, lưới và vật liệu thân dùng chung giữa các vật cùng loại. */
export function deviceView(look: DeviceLook): DeviceView { return new View(look); }
