import * as THREE from 'three';
import { mapDoors } from '../../world/kheVong/data';
import { marks, room, ROOMS, toWorld, type Door } from '../../world/kheVong/layout';
import type { AABB } from '../../world/collision';
import type { Character } from '../character';
import { Boar, Dragon } from './boss';
import { BoarView, DragonView, ShrimpView, type BossView } from './bossViews';
import { CaveFx } from './caveFx';
import { MOB_FX, MOB_KINDS, MOBS, RULES, type BossKind, type Machine, type MobKind } from './config';
import { stoop, type Mob } from './mobs';
import { MineAir } from './mineAir';
import { ammoCrates, gateTowers, gateView, machineView, poseGate, poseMachine, towLine, wagon, type GateView, type MachineView } from './mineProps';
import { mineWater, setWater } from './mineWater';
import type { VucDaMode, VucFx } from './mode';
import { mobModel, type MobModel } from './models';
import { rimMob } from './mobRim';
import { glow, matte, Sculpt, setGlow } from './sculpt';
import type { Shape, Strike } from './strikes';

/** Hiệu ứng nền của game mà phần hình mượn dùng. */
export interface VucFxHost {
  burst(p: THREE.Vector3, n: THREE.Vector3, color: number, count: number, speed: number, size: number, life?: number, gravity?: number): void;
  shake(at: { x: number; z: number }, k: number): void;
}
const UP = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3(), _q = new THREE.Vector3();
const add = (hex: number, op: number) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const STATE_HEX = { off: 0x5a6066, ready: 0xffb224, latched: 0x2ee6d6, cool: 0xff4a3a, done: 0x4ade6a } as const;

/** Vạch báo đòn trên sàn: viền đúng vùng trúng, phần tô đầy dần tới lúc đánh (hình học của luật, strikes.ts). */
class Tele {
  root = new THREE.Group(); id = -1;
  private edge = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.BufferGeometry(), add(0xffffff, 0.95));
  private back = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.BufferGeometry(), add(0xffffff, 0.16));
  private fill = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.BufferGeometry(), add(0xffffff, 0.34));
  constructor() { this.root.add(this.back, this.fill, this.edge); for (const m of [this.edge, this.back, this.fill]) { m.renderOrder = 4; m.userData.noBulletHoles = true; } this.root.visible = false; }
  private static flat(k: Shape, grow: number, rim: number): THREE.BufferGeometry {
    const P: number[] = [], tri = (...v: [number, number][]) => { for (const [x, z] of v) P.push(x, 0, z); };
    if (k.k === 'circle' || k.k === 'fan') {
      const full = k.k === 'circle', arc = full ? Math.PI * 2 : k.arc, N = full ? 48 : 28, r1 = k.r * grow, r0 = rim ? Math.max(0, r1 - rim) : 0, at = (i: number, r: number): [number, number] => { const a = -arc / 2 + (i / N) * arc; return [-Math.sin(a) * r, -Math.cos(a) * r]; };
      for (let i = 0; i < N; i++) { tri(at(i, r0), at(i, r1), at(i + 1, r1)); if (r0) tri(at(i, r0), at(i + 1, r1), at(i + 1, r0)); }
      if (rim && !full) for (const i of [0, N]) { const [x, z] = at(i, 1), n: [number, number] = [z * rim * 0.5, -x * rim * 0.5]; tri([n[0], n[1]], [x * r1 + n[0], z * r1 + n[1]], [x * r1 - n[0], z * r1 - n[1]]); tri([n[0], n[1]], [x * r1 - n[0], z * r1 - n[1]], [-n[0], -n[1]]); }
    } else if (k.k === 'strip') {
      const w = k.w / 2, l = k.len * grow, box = (x0: number, z0: number, x1: number, z1: number) => { tri([x0, z0], [x1, z0], [x1, z1]); tri([x0, z0], [x1, z1], [x0, z1]); };
      if (!rim) box(-w, 0, w, -l); else { box(-w, 0, -w + rim, -l); box(w - rim, 0, w, -l); box(-w, -l + rim, w, -l); box(-w, 0, w, -rim); for (let z = 2; z < l - 1; z += 3) { tri([-w * 0.5, -z + 0.7], [0, -z - 0.3], [0, -z + 0.15]); tri([w * 0.5, -z + 0.7], [0, -z - 0.3], [0, -z + 0.15]); } }   // mũi tên chỉ hướng lao
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g;
  }
  bind(s: Strike) {
    this.id = s.id;
    for (const m of [this.edge, this.back, this.fill]) m.geometry.dispose();
    const rim = s.owner === -1 ? 0.2 : 0.09;
    this.edge.geometry = Tele.flat(s.shape, 1, rim); this.back.geometry = Tele.flat(s.shape, 1, 0); this.fill.geometry = Tele.flat(s.shape, 1, 0);
  }
  update(s: Strike, t: number, y: number) {
    const k = s.shape; if (k.k === 'flood' || k.k === 'all') return;
    const f = Math.min(1, Math.max(0.02, (t - s.start) / Math.max(0.05, s.fire - s.start))), live = t >= s.fire, boss = s.owner === -1, hex = s.mark ? 0x9fe8ff : live ? 0xffffff : boss ? 0xff3a1c : 0xffb02a;
    this.root.visible = true; this.root.position.set(k.x, y, k.z); this.root.rotation.y = k.k === 'circle' ? 0 : k.yaw;
    this.fill.scale.set(k.k === 'strip' ? 1 : f, 1, f); this.fill.visible = !s.mark;
    this.edge.material.color.setHex(hex).multiplyScalar(live ? 2.4 : 1.2 + (f > 0.75 ? Math.sin(t * 30) * 0.5 : 0)); this.back.material.color.setHex(hex); this.fill.material.color.setHex(hex); this.back.material.opacity = s.mark ? 0.3 : boss ? 0.2 : 0.12; this.fill.material.opacity = live ? 0.75 : 0.34;
  }
}

interface MobView { m: MobModel; kind: Mob['kind']; x: number; y: number; z: number; yaw: number; gait: number; act: number; fall: number; tall: number; spin: number; rope: THREE.Mesh | null }
/** Bảy luồng nắng xiên từ miệng giếng xuống, sáng ở trên và tan dần khi gần đất. */
function rayGeometry() {
  const pos: number[] = [], col: number[] = [];
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 6.5, z = (i % 3) * 5 - 5, w = 2.4 + (i % 2) * 1.8, top = [x - 13, 34, z + 8];
    // Hai nửa: sống giữa sáng, hai mép tắt hẳn để luồng nắng không có cạnh cứng
    for (const e of [-1, 1]) {
      const P = [top, [top[0] + e * w * 0.7, top[1], top[2]], [x + e * w * 1.7, 0, z], [x, 0, z]], C = [1, 0, 0, 0];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...P[k]); col.push(C[k], C[k], C[k]); }
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
}

/** Một con quái mới, đã gắn viền sáng cho dễ thấy trong bóng vách. */
function newMob(k: MobKind): MobModel { const m = mobModel(k); rimMob(m.root); return m; }

/** Mọi hình động của chế độ. Chỉ đọc VucDaMode nên máy chủ và máy khách vẽ như nhau. */
export class VucDaVisuals {
  private group = new THREE.Group();
  private tele: Tele[] = [];
  private mobs = new Map<number, MobView>();
  private dying: MobView[] = [];
  private pool = new Map<string, MobModel[]>();
  /** Máy của cả năm ải dựng sẵn từ đầu trận, xếp theo loại rồi theo thứ tự trong ải. */
  private machines: Record<Machine, MachineView[]> = { breaker: [], valve: [], cabinet: [], latch: [], winch: [], power: [] };
  private bosses: Partial<Record<BossKind, BossView>> = {};
  private boss: BossView | null = null;
  private bossKey = '';
  private cart = wagon();
  private prop = wagon();
  private tow = towLine();
  private stick = glow(0x7dff9a, 1.5);
  /** Hòm đạn gộp theo ải. */
  private crates = ROOMS.map((r) => ammoCrates(r.id, this.stick));
  private gates: { d: Door; v: GateView }[];
  private caves = new CaveFx();
  private air = new MineAir();
  private lamps: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[];
  private water = mineWater();
  private volt = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), add(0x3ae8ff, 0));
  private pall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), add(0xff2a10, 0));
  private holdRing = new THREE.Mesh(new THREE.RingGeometry(RULES.circle.radius - 0.16, RULES.circle.radius, 64).rotateX(-Math.PI / 2), add(0x4ade6a, 0.8));
  private safe: THREE.Mesh[] = [];
  private cocoons = new Map<number, THREE.Mesh>();
  private flame: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; until: number }[] = [];
  private warmed = false;
  private waterZ = toWorld(3, 0, room(3).depth / 2).z;
  /** Bình minh cảnh kết (0..1): các luồng nắng rọi xuống giếng. */
  dawn = 0;
  private rays = new THREE.Mesh(rayGeometry(), new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));

  constructor(scene: THREE.Scene, boxes: AABB[], private fx: VucFxHost) {
    const g = this.group; g.name = 'vucda';
    this.gates = mapDoors(boxes).filter((d) => d.end === 'exit').map((d) => { const { view, group } = gateView(d.z); g.add(...group); poseGate(view, 0); return { d, v: view }; });
    g.add(gateTowers(this.gates.map((o) => o.d.z)));
    this.lamps = marks(2, 'R').map((p) => { const mat = glow(0x4ade6a, 2), mesh = new Sculpt().cyl(0xffffff, 0.3, 0.3, 0.34, [0, 3.2, 0], undefined, 10).box(0xffffff, 0.5, 0.12, 0.02, [0, 1.95, 1.01]).box(0xffffff, 0.5, 0.12, 0.02, [0, 1.95, -1.01]).box(0xffffff, 0.02, 0.12, 0.5, [1.01, 1.95, 0]).box(0xffffff, 0.02, 0.12, 0.5, [-1.01, 1.95, 0]).mesh(mat); mesh.position.set(p.x, 0, p.z); g.add(mesh); return { mesh, mat }; });
    const wide = (m: THREE.Mesh, s: number) => { const q = room(s), o = toWorld(s, q.width / 2, q.depth / 2); m.scale.set(q.width - 0.7, 1, q.depth - 0.5); m.position.set(o.x, 0, o.z); m.renderOrder = 3; m.userData.noBulletHoles = true; };
    wide(this.volt, 3); wide(this.pall, 5); this.pall.position.y = 0.03;
    this.holdRing.userData.noBulletHoles = true; const h = marks(1, 'H')[0]; this.holdRing.position.set(h.x, 0.03, h.z);
    for (const p of marks(5, 'S')) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4).rotateX(-Math.PI / 2), add(0x2ee6c0, 0.3)); m.position.set(p.x, 0.035, p.z + 2.8); m.userData.noBulletHoles = true; this.safe.push(m); g.add(m); }
    { const o = toWorld(5, 32, 30); this.rays.position.set(o.x, 0, o.z); this.rays.userData.noBulletHoles = true; this.rays.visible = false; }
    this.tow.rope.position.set(0, 0.6, 0);
    g.add(this.rays, this.cart.root, this.prop.root, this.tow.rope, this.tow.post, ...this.crates, this.water, this.volt, this.pall, this.holdRing, this.caves.root, this.air.root);
    for (const [k, n] of [['breaker', marks(1, 'F').length], ['valve', marks(3, 'V').length], ['cabinet', marks(3, 'F').length], ['latch', marks(4, 'F').length], ['winch', marks(5, 'W').length], ['power', marks(5, 'W').length]] as [Machine, number][]) for (let i = 0; i < n; i++) { const v = machineView(k); v.root.position.y = -300; g.add(v.root); this.machines[k].push(v); }
    // Dựng sẵn đủ 3 boss và 7 loại quái: để hiện cho tới khung đầu cho máy biên dịch, khỏi khựng lúc boss ra
    this.bosses = { thiet_giac: new BoarView(), liem_trieu: new ShrimpView(), hac_long_dia_tam: new DragonView() };
    (this.bosses.thiet_giac as BoarView).wagon = this.prop.root;
    for (const b of Object.values(this.bosses)) { b.root.position.y = -300; g.add(b.root); }
    for (const k of MOB_KINDS) { const m = newMob(k); m.root.position.y = -300; g.add(m.root); this.pool.set(k, [m]); }
    for (let i = 0; i < 4; i++) this.newTele();
    scene.add(g);
  }
  dispose() { this.caves.dispose(); this.air.dispose(); this.water.material.dispose(); this.group.removeFromParent(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !this.shared(m)) m.geometry.dispose(); }); }
  private shared(m: THREE.Mesh) { for (let p: THREE.Object3D | null = m; p; p = p.parent) if (p.userData.mob) return true; return false; }
  private newTele() { const t = new Tele(); this.tele.push(t); this.group.add(t.root); return t; }

  // ───────────── Sự kiện một lần ─────────────

  event(e: VucFx, t: number) {
    const at = (h = 0.6) => _p.set(e.x ?? 0, (e.y ?? 0) + h, e.z ?? 0), B = (hex: number, n: number, v: number, s: number, l = 0.6, g = 10) => this.fx.burst(at(), UP, hex, n, v, s, l, g);
    switch (e.k) {
      case 'mobDie': { const v = this.mobs.get(e.id); if (v) { this.mobs.delete(e.id); v.fall = t; this.dying.push(v); } B(0x2a2d31, 16, 4, 0.09); B(0xffa040, 6, 3, 0.05); break; }
      // Chỉ nhóm quái thường / tinh nhuệ có sự kiện này; trùm ra mắt bằng phim riêng, không dùng hiệu ứng hang
      case 'door': this.caves.alarm(e.x, e.z, e.until - e.at, !!e.big); if (e.big) this.fx.shake(e as any, 0.35); break;
      case 'mud': B(0x8a7a40, 8, 3, 0.08); break;
      case 'slam': B(0x8b8578, 34, 7, 0.12, 0.8); this.fx.shake(e as any, 0.6); break;
      case 'pillar': for (let i = 0; i < 3; i++) B([0xffb040, 0x9aa0a4, 0xffe0a0][i], 30, 8, 0.1, 0.9); this.fx.shake(e as any, 1.1); break;
      case 'expose': B(0xffd060, 30, 6, 0.08, 0.8); break;
      case 'splash': B(0xbfe8f0, 60, 9, 0.12, 1.0, 12); this.fx.shake(e as any, 0.7); break;
      case 'phase': B(0xff7a30, 40, 8, 0.12, 1); this.fx.shake(e as any, 0.8); break;
      case 'bossDie': for (let i = 0; i < 4; i++) B([0x2a2d31, 0xff8a30, 0x9aa0a4, 0xffe0a0][i], 40, 9, 0.13, 1.3); this.fx.shake(e as any, 1.4); break;
      case 'stun': case 'cut': B(0xfff0a0, 16, 4, 0.05); break;
      case 'burst': B(0x9affd0, 22, 4, 0.07); break;
      case 'machine': B(0xffd36a, 12, 3, 0.05); break;
      case 'bossFire': this.fireBoss(e, t); break;
    }
  }
  private lastStrikes: Strike[] = [];
  private fireBoss(e: VucFx, t: number) {
    for (const s of this.lastStrikes) {
      if (s.owner !== -1 || s.mark) continue;
      const k = s.shape;
      if (k.k === 'circle') { this.fx.burst(_p.set(k.x, 0.3, k.z), UP, e.a === 'scales' ? 0xff6a2a : 0x9a9488, 26, 7, 0.12, 0.8, 10); this.fx.shake(k, 0.5); }
      else if (k.k === 'strip') {
        const n = Math.max(3, Math.round(k.len / 3)), fire = e.a === 'breath', c = fire ? 0xff7a1e : e.a === 'slash' ? 0xbff4ff : 0xffb45a;
        for (let i = 0; i < n; i++) { const d = (k.len * (i + 0.5)) / n; this.fx.burst(_p.set(k.x - Math.sin(k.yaw) * d, 0.3, k.z - Math.cos(k.yaw) * d), UP, c, fire ? 16 : 8, 6, 0.12, 0.7, fire ? 2 : 10); }
        this.fx.shake(k, 0.6);
        if (fire || e.a === 'rails') { const g = new THREE.BoxGeometry(k.w, fire ? 2.6 : 0.7, k.len); g.translate(0, fire ? 1.3 : 0.35, -k.len / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.3), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.position.set(k.x, 0, k.z); m.rotation.y = k.yaw; m.userData.noBulletHoles = true; this.group.add(m); this.flame.push({ mesh: m, until: t + Math.max(0.45, s.until - s.fire) }); }
      }
    }
  }

  // ───────────── Mỗi khung ─────────────

  update(m: VucDaMode, t: number, dt: number, chars: Character[], view: Character) {
    if (!this.warmed) { this.warmed = true; for (const b of Object.values(this.bosses)) b.root.visible = false; for (const l of this.pool.values()) for (const o of l) o.root.visible = false; }
    this.lastStrikes = m.strikes;
    this.rays.visible = this.dawn > 0; this.rays.material.opacity = this.dawn * 0.42;
    const wet = m.stage === 3;
    // Vạch báo
    const shown = m.strikes.filter((s) => s.shape.k !== 'flood' && s.shape.k !== 'all');
    while (this.tele.length < shown.length) this.newTele();
    this.tele.forEach((o, i) => { const s = shown[i]; if (!s) { o.root.visible = false; o.id = -1; return; } if (o.id !== s.id) o.bind(s); o.update(s, t, (wet ? 0.63 : 0.045) + i * 0.002); });
    const flood = m.strikes.find((s) => s.shape.k === 'flood'), dark = m.strikes.find((s) => s.shape.k === 'all');
    const vm = this.volt.material as THREE.MeshBasicMaterial, pm = this.pall.material as THREE.MeshBasicMaterial;
    this.volt.visible = !!flood; if (flood) { const f = (t - flood.start) / (flood.fire - flood.start), live = t >= flood.fire; this.volt.position.y = 0.46 * Math.max(0.35, m.water) + 0.05; vm.opacity = live ? 0.85 : 0.12 + 0.3 * f + (Math.sin(t * (8 + f * 22)) > 0.2 ? 0.14 : 0); vm.color.setHex(live ? 0xe8ffff : 0x3ae8ff); if (Math.random() < dt * (live ? 60 : 14 * f)) { const p = toWorld(3, 2 + Math.random() * 46, 2 + Math.random() * 40); this.fx.burst(_p.set(p.x, 0.5, p.z), UP, 0xbff8ff, 5, 3, 0.05, 0.3, 4); } }
    this.pall.visible = !!dark; if (dark) { const f = (t - dark.start) / (dark.fire - dark.start); pm.opacity = 0.1 + 0.28 * f + Math.sin(t * 9) * 0.04; }
    for (const s of this.safe) { s.visible = !!dark; if (dark) (s.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 7) * 0.15; }
    this.updateMobs(m, t, dt);
    this.updateMachines(m, t, dt);
    // Boss
    const b = m.boss, key = b ? `${b.kind}${m.attempt}` : '';
    if (key !== this.bossKey) { if (this.boss) this.boss.root.visible = false; this.boss = b ? this.bosses[b.kind]! : null; this.boss?.reset(); this.bossKey = key; this.prop.root.visible = false; }
    if (b && this.boss) { this.boss.root.visible = true; this.boss.update(b, t, Math.min(dt, 0.1)); } else this.prop.root.visible = false;
    if (b instanceof Boar && b.state === 'active' && b.action === 'rush' && Math.random() < dt * 40) this.fx.burst(_p.set(b.x, 0.3, b.z), UP, 0x7d776c, 10, 5, 0.12, 0.7, 8);
    if (b instanceof Dragon && b.state === 'active' && b.action === 'eclipse' && Math.random() < dt * 30) this.fx.burst(_p.set(b.core().x, 7, b.core().z), _q.set(0, 0.2, 1), 0xffa040, 10, 14, 0.1, 0.6, 2);
    if (b instanceof Dragon && b.state === 'active' && b.action === 'breath' && this.boss instanceof DragonView) {
      const s = m.strikes.find((o) => o.src === 'breath' && !o.mark)?.shape;
      if (s?.k === 'strip' && Math.random() < dt * 45) { this.boss.mouth(_p); _q.set(s.x - Math.sin(s.yaw) * s.len * (0.45 + Math.random() * 0.4), 0, s.z - Math.cos(s.yaw) * s.len * 0.65).sub(_p); const from = _p.clone(), way = _q.clone(), size = way.length(); _q.normalize();
        // Luồng lửa: tia rải dọc đường từ miệng xuống dải sân, càng xa càng loe
        for (let i = 0; i < 5; i++) { const f = (i + Math.random()) / 5, w = f * size * 0.07; _p.copy(from).addScaledVector(way, f); _p.x += (Math.random() - 0.5) * w; _p.y += (Math.random() - 0.5) * w; this.fx.burst(_p, _q, i % 2 ? 0xff6a1e : 0xffc050, 5, 9, 0.26 + f * 0.3, 0.4, 1); } }
    }
    // Nước, cửa, toa xe, vòng giữ, hộp đạn
    this.water.visible = m.water > 0.02 && Math.abs(view.pos.z - this.waterZ) < 90; setWater(this.water, 0.46 * m.water, performance.now() / 1000);
    for (const g of this.gates) {
      const open = g.d.box.maxY < 0, want = open ? 3.9 : 0, move = Math.abs(want - g.v.y) > 0.03; poseGate(g.v, g.v.y + (want - g.v.y) * Math.min(1, dt * 2.2));
      setGlow(g.v.lamp, move ? 1.2 + Math.sin(t * 16) : 2, open ? 0x4ade6a : 0xff3a2a);   // đỏ: khoá; nhấp nháy lúc cổng chạy; xanh: qua được
    }
    { const k = m.cart, c = this.cart.root; c.visible = !!k; this.tow.rope.visible = !!k; if (k) { const roll = c.position.z - k.z; c.position.set(k.x, k.moving ? Math.abs(Math.sin(t * 13)) * 0.012 : 0, k.z); if (Math.abs(roll) < 2) for (const a of this.cart.axles) a.rotation.x -= roll / 0.36; this.tow.rope.position.set(k.x, 0.6, k.z - 1.6); this.tow.rope.scale.z = Math.max(0.01, k.z - 1.6 - this.tow.end); } }
    this.holdRing.visible = m.hold >= 0 && m.hold < RULES.circle.seconds && m.stage === 1; if (this.holdRing.visible) (this.holdRing.material as THREE.MeshBasicMaterial).opacity = 0.65 + Math.sin(t * 5) * 0.25;
    this.crates.forEach((o, i) => { o.visible = i + 1 === m.stage; }); { const id = m.ammoSpots().findIndex((_, i) => m.ammoLeft(view, i) > 0), wait = id >= 0; setGlow(this.stick, wait ? 0.05 : 1.6 + Math.sin(t * 2.4) * 0.45, wait ? 0x5a6a5c : 0x7dff9a); }   // đang chờ nạp lại: đèn thùng tắt
    this.lamps.forEach((l, i) => { const on = !(b instanceof Boar) || b.state === 'dead' || b.lit(i), bait = b instanceof Boar && b.state === 'track' && b.baitPillar(view.pos) === i; setGlow(l.mat, on ? (bait ? 2.4 + Math.sin(t * 14) * 1.4 : 1.7) : 0.7, on ? (bait ? 0xffd23a : 0x4ade6a) : 0xff3a2a); });
    // Kén trói
    for (const c of chars) {
      const on = c.alive && m.slot(c).cocoon > 0; let o = this.cocoons.get(c.id);
      if (on && !o) { o = new Sculpt().lump(0xffffff, [0, 0.85, 0], [0.62, 0.95, 0.62], undefined, 0.16).mesh(new THREE.MeshBasicMaterial({ color: 0x4af0d0, transparent: true, opacity: 0.45, depthWrite: false, wireframe: false })); this.cocoons.set(c.id, o); this.group.add(o); }
      if (o) { o.visible = on && c !== view; if (on) { o.position.copy(c.pos); o.rotation.y = t; } }
    }
    this.caves.update(dt); this.air.update(dt);
    this.flame = this.flame.filter((f) => { if (t < f.until) { f.mesh.material.opacity = Math.min(0.55, (f.until - t) * 1.6) * (0.8 + Math.random() * 0.4); return true; } f.mesh.removeFromParent(); f.mesh.geometry.dispose(); f.mesh.material.dispose(); return false; });
  }

  private updateMobs(m: VucDaMode, t: number, dt: number) {
    const live = new Set<number>();
    for (const o of m.mobs.list) {
      live.add(o.id);
      let v = this.mobs.get(o.id);
      if (!v) {
        const l = this.pool.get(o.kind)!, mm = l.pop() ?? newMob(o.kind); mm.root.userData.mob = true; if (!mm.root.parent) this.group.add(mm.root); mm.root.visible = true; mm.root.rotation.set(0, 0, 0); mm.root.scale.setScalar(1);
        this.mobs.set(o.id, v = { m: mm, kind: o.kind, x: o.x, y: o.y, z: o.z, yaw: o.yaw, gait: o.seed * 6, act: 0, fall: 0, tall: MOBS[o.kind].height, spin: o.seed, rope: null });
        this.caves.arrive(o.x, o.z, !!MOBS[o.kind].big);
      }
      const far = Math.hypot(o.x - v.x, o.z - v.z) > 4, k = far ? 1 : Math.min(1, dt * 18), px = v.x, pz = v.z;
      v.x += (o.x - v.x) * k; v.y += (o.y - v.y) * k; v.z += (o.z - v.z) * k; { const d = Math.atan2(Math.sin(o.yaw - v.yaw), Math.cos(o.yaw - v.yaw)); v.yaw += d * k; }
      const vx = far ? 0 : (v.x - px) / Math.max(dt, 1e-3), vz = far ? 0 : (v.z - pz) / Math.max(dt, 1e-3), sp = Math.hypot(vx, vz);
      this.poseMob(v, o, t, dt, sp); v.m.root.scale.y = stoop(o.kind, m.stage, v.x);   // con cao hơn trần hang thì khom, khớp vùng trúng đạn
      if (sp > 0.8) this.caves.step(o.id, v.x, v.z, vx, vz, !!MOBS[o.kind].big);
      const c = o.pull && m.char(o.pull.id);
      if (c && !v.rope) { v.rope = new Sculpt().cyl(0xb9a27a, 0.05, 0.05, 1, [0, 0, 0.5], [Math.PI / 2, 0, 0], 6).mesh(matte('metal')); this.group.add(v.rope); }
      if (v.rope) { v.rope.visible = !!c; if (c) { v.rope.position.set(v.x, v.y + 1.2, v.z); _q.set(c.pos.x, c.pos.y + 1.1, c.pos.z); v.rope.lookAt(_q); v.rope.scale.z = v.rope.position.distanceTo(_q); } }
    }
    for (const [id, v] of this.mobs) if (!live.has(id)) { this.mobs.delete(id); v.fall = t; this.dying.push(v); }
    this.dying = this.dying.filter((v) => { const k = (t - v.fall) / 1.1, r = v.m.root; if (v.rope) v.rope.visible = false; if (k < 1) { const f = Math.min(1, k * 2.6); r.rotation.set(0, v.yaw, f * f * 1.45); r.position.y = v.y + Math.sin(f * 1.45) * MOBS[v.kind].radius * 0.5 - Math.max(0, k - 0.5) * v.tall * 0.9; setGlow(v.m.glow, 1 - Math.min(1, k * 3)); return true; } r.visible = false; r.rotation.set(0, 0, 0); this.pool.get(v.kind)!.push(v.m); return false; });
  }
  private poseMob(v: MobView, o: Mob, t: number, dt: number, sp: number) {
    const { root, body, legs, arms } = v.m, wind = o.state === 'wind', act = o.state === 'act', big = MOBS[o.kind].big, w = wind ? Math.min(1, (t - o.at) / Math.max(0.1, MOBS[o.kind].wind)) : 0;
    v.gait += dt * Math.min(16, sp * (big ? 1.5 : o.kind === 'bat_nhay' ? 3.4 : 3));
    root.position.set(v.x, v.y, v.z); root.rotation.y = v.yaw;
    const amp = Math.min(big ? 0.5 : 0.8, sp * 0.22);
    legs.forEach((l, i) => { l.rotation.x = Math.sin(v.gait + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * amp; });
    v.act += ((act ? 1 : wind ? -w : 0) - v.act) * Math.min(1, dt * (act ? 26 : 9));
    const a = v.act; let y = Math.abs(Math.sin(v.gait)) * 0.05 * Math.min(1, sp), pitch = 0;
    if (o.kind === 'bat_nhay') { y = a < 0 ? a * 0.16 : act ? Math.sin(Math.min(1, (t - o.at) / MOB_FX.leapTime) * Math.PI) * 0.75 : y; pitch = a > 0 ? 0.25 : a * -0.3; }
    else if (o.kind === 'mai_da') pitch = a * -0.22; else if (o.kind === 'be_tru') pitch = a * -0.3; else pitch = a * -0.25;
    if (o.state === 'howl') { pitch = 0.3; const s = 1.25 + Math.sin(t * 20) * 0.22; v.m.extra?.scale.setScalar(s); if (v.m.extra) v.m.extra.position.set(0, (1 - s) * 2, (s - 1) * 0.5); } else if (v.m.extra) { v.m.extra.scale.setScalar(1); v.m.extra.position.set(0, 0, 0); }
    body.position.y = y; body.rotation.set(-pitch * -1, 0, big ? Math.sin(v.gait) * 0.05 : 0);
    arms.forEach((r, i) => { const swing = Math.sin(v.gait + (i ? 0 : Math.PI)) * amp * 0.7; r.rotation.x = a < 0 ? -a * (o.kind === 'be_tru' ? 2.6 : i || big ? 2.1 : 0.5) : a > 0.05 ? -a * 0.7 : o.state === 'pull' ? 1.3 : swing; });
    const lamp = o.kind === 'tho_lo' ? (o.state === 'wind' || (t * 0.6 + o.seed * 7) % 1 < 0.62 ? 1.8 : 0.12) : o.state === 'howl' ? 3 : wind ? 1.4 + w * 1.6 : o.openUntil > t ? 3.2 : 1.2;
    setGlow(v.m.glow, lamp);
  }

  private updateMachines(m: VucDaMode, t: number, dt: number) {
    for (const k in this.machines) for (const v of this.machines[k as Machine]) v.root.visible = false;
    for (const o of m.machines) {
      const v = this.machines[o.kind].find((q) => !q.root.visible); if (!v) continue;
      v.root.visible = true; v.root.position.set(o.x, o.y, o.z);
      // Mặt máy quay về phía lối tới: tủ, cầu dao áp vách quay vào giữa sân
      v.root.rotation.y = o.kind === 'cabinet' || o.kind === 'breaker' ? (o.x < 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
      let using = false; for (const s of m.slots.values()) if (s.use?.kind === 'machine' && s.use.id === o.id) using = true;
      poseMachine(v, o.state === 'done', using ? dt * 5 : 0, dt);
      setGlow(v.lamp, m.machineOpen(o) ? 1.8 + Math.sin(t * 9) * 1.1 : o.state === 'off' ? 0.4 : 1.7, STATE_HEX[o.state]);
    }
  }
}
