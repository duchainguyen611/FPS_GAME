import * as THREE from 'three';
import { mapDoors } from '../../world/kheVong/data';
import { crosses, GORGES, gorgeOf, LINK, room, ROOMS, toWorld, type Door } from '../../world/kheVong/layout';
import type { AABB } from '../../world/collision';
import type { Character } from '../character';
import { BOSS_VIEW } from './bosses';
import { CaveFx } from './caveFx';
import { MOB_KINDS, MOBS, type MobKind } from './config';
import { deviceView } from './deviceModels';
import type { Device, DeviceLook, DeviceView } from './devices';
import type { Mob } from './mobs';
import { MineAir } from './mineAir';
import { ammoCrates, gateTowers, gateView, jointView, poseGate, wagon, type GateView } from './mineProps';
import { mineWater, setWater, stillWater } from './mineWater';
import type { VucDaMode, VucFx } from './mode';
import { rimMob } from './mobRim';
import { PUZZLES } from './puzzles';
import { glow, matte, Sculpt, setGlow } from './sculpt';
import { SPECIES } from './species';
import type { Strike } from './strikes';
import { Tele, TELE_HEX, Veils } from './telegraph';
import { BOSS_IDS, type BossKind, type BossView, type MobNodes, type MobPose, type SpeciesDef } from './zodiac';

/** Hiệu ứng nền của game mà phần hình mượn dùng. */
export interface VucFxHost {
  burst(p: THREE.Vector3, n: THREE.Vector3, color: number, count: number, speed: number, size: number, life?: number, gravity?: number): void;
  shake(at: { x: number; z: number }, k: number): void;
}
const UP = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _n = new THREE.Vector3();
const add = (hex: number, op: number) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const quiet = <T extends THREE.Object3D>(o: T): T => { o.userData.noBulletHoles = true; return o; };

/** Chất đòn của từng con giáp: màu chính, màu vụn, nặng hay nhẹ (âm: bay lên như lửa, sương). Màu vạch báo trên sàn thì chung cho mọi boss. */
export const THEME: Record<BossKind, { hue: number; bits: number; grav: number; h: number }> = {
  ty_rat: { hue: 0x6fffc0, bits: 0x6a7a62, grav: 9, h: 1.6 }, suu: { hue: 0xff7a2e, bits: 0x8b8578, grav: 11, h: 1.8 }, dan: { hue: 0xff3350, bits: 0x7a2a2c, grav: 8, h: 1.7 }, mao: { hue: 0xb9a0ff, bits: 0xd8d0ff, grav: 2, h: 2 },
  hac_long_dia_tam: { hue: 0xff8a3a, bits: 0xffc050, grav: 3, h: 2.4 }, ti_snake: { hue: 0x9aff4a, bits: 0x4c8a3a, grav: 5, h: 1.4 }, ngo: { hue: 0xff6a1e, bits: 0xffb040, grav: 0, h: 2 }, mui: { hue: 0x9fe8ff, bits: 0xe8f8ff, grav: 9, h: 1.8 },
  than: { hue: 0xffc860, bits: 0x9a9080, grav: 11, h: 1.6 }, dau: { hue: 0xffe08a, bits: 0xff9a30, grav: 1, h: 2.2 }, tuat: { hue: 0x6ad0ff, bits: 0xd8f4ff, grav: 3, h: 2.4 }, thiet_giac: { hue: 0xff7a30, bits: 0x8a8478, grav: 10, h: 1.7 },
};

interface MobView { def: SpeciesDef; root: THREE.Group; nodes: MobNodes; glow: THREE.MeshBasicMaterial; kind: MobKind; x: number; y: number; z: number; yaw: number; gait: number; speed: number; fall: number; seed: number }
/** Bảy luồng nắng xiên từ miệng giếng xuống, sáng ở trên và tan dần khi gần đất. */
function rayGeometry() {
  const pos: number[] = [], col: number[] = [];
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 6.5, z = (i % 3) * 5 - 5, w = 2.4 + (i % 2) * 1.8, top = [x - 13, 34, z + 8];
    // Hai nửa: sống giữa sáng, hai mép tắt hẳn để luồng nắng không có cạnh cứng
    for (const e of [-1, 1]) { const P = [top, [top[0] + e * w * 0.7, top[1], top[2]], [x + e * w * 1.7, 0, z], [x, 0, z]], C = [1, 0, 0, 0]; for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...P[k]); col.push(C[k], C[k], C[k]); } }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
}
/** Vách quái dựng (Sửu E, Mùi V1…): tấm gồ ghề theo chất của con giáp, đáy cắm xuống sàn. */
function wallMesh(w: number, h: number, hex: number): THREE.Mesh {
  const s = new Sculpt(), n = Math.max(3, Math.round(w / 0.7)), d = w / n;
  for (let i = 0; i < n; i++) { const x = -w / 2 + d * (i + 0.5), k = 0.86 + ((i * 37) % 11) / 38; s.shard(hex, d * 1.25, h * k, 0.3, [x, (h * k) / 2 - 0.1, ((i % 2) - 0.5) * 0.08], [0, 0, ((i % 3) - 1) * 0.05]); }
  s.box(hex, w, h * 0.62, 0.16, [0, h * 0.31, 0]); return s.mesh(matte('metal'));
}
/** Thùng đạn Hộ vệ làm rơi. */
function dropCrate(lamp: THREE.Material): THREE.Group {
  const s = new Sculpt().box(0x4a5238, 0.8, 0.42, 0.5, [0, 0.25, 0]).box(0x3a4030, 0.84, 0.08, 0.54, [0, 0.46, 0]).box(0x2a2d24, 0.06, 0.46, 0.54, [-0.28, 0.25, 0]).box(0x2a2d24, 0.06, 0.46, 0.54, [0.28, 0.25, 0]);
  const l = new Sculpt().box(0xffffff, 0.5, 0.05, 0.02, [0, 0.36, 0.27]).box(0xffffff, 0.5, 0.05, 0.02, [0, 0.36, -0.27]).cyl(0xffffff, 0.02, 0.02, 1.6, [0, 1.2, 0], undefined, 6);
  return new THREE.Group().add(s.mesh(matte('metal')), quiet(l.mesh(lamp)));
}
/** Bóng dụ của Chuông Ảo Ảnh: dáng người mờ ánh trăng. */
const ghostMan = (m: THREE.Material) => quiet(new Sculpt().lump(0xffffff, [0, 1.56, 0], [0.13, 0.16, 0.14]).lump(0xffffff, [0, 1.12, 0], [0.24, 0.32, 0.16]).cyl(0xffffff, 0.09, 0.1, 0.8, [-0.11, 0.42, 0], undefined, 8).cyl(0xffffff, 0.09, 0.1, 0.8, [0.11, 0.42, 0], undefined, 8).cyl(0xffffff, 0.06, 0.07, 0.6, [-0.3, 1.08, -0.1], [0.5, 0, 0.1], 7).cyl(0xffffff, 0.06, 0.07, 0.6, [0.3, 1.08, -0.1], [0.5, 0, -0.1], 7).mesh(m));

/** Số bản lớn nhất mỗi loại đạo cụ có thể cùng lúc trên sân (qua mọi tầng), để dựng sẵn. */
function deviceStock(): Map<DeviceLook, number> {
  const out = new Map<DeviceLook, number>([['breaker', 1], ['lever', 1], ['latch', 1]]);
  for (const b of BOSS_IDS) for (const p of PUZZLES[b]) { const n = new Map<DeviceLook, number>(); for (const q of Object.values(p.props)) n.set(q.look, (n.get(q.look) ?? 0) + 1); for (const [k, v] of n) out.set(k, Math.max(v, out.get(k) ?? 0)); }
  return out;
}

/** Mọi hình động của chế độ. Chỉ đọc VucDaMode nên máy chủ và máy khách vẽ như nhau. */
export class VucDaVisuals {
  private group = new THREE.Group();
  /** Thứ đã dựng nhưng chưa dùng: gỡ khỏi cảnh cho nhẹ, khung đầu vẫn để cho máy biên dịch shader. */
  private stash: THREE.Object3D[] = [];
  private tele: Tele[] = []; private veils = new Veils();
  private mobs = new Map<number, MobView>(); private dying: MobView[] = []; private pool = new Map<MobKind, MobView[]>();
  private devices = new Map<number, { look: DeviceLook; v: DeviceView }>(); private shelf = new Map<DeviceLook, DeviceView[]>();
  private bosses = {} as Record<BossKind, BossView>; private boss: BossView | null = null; private bossKey = '';
  private cart = wagon();
  private stick = glow(0x7dff9a, 1.5); private dropLamp = glow(0x7dff9a, 2); private drop = dropCrate(this.dropLamp);
  /** Hòm đạn gộp theo sân. */
  private crates = ROOMS.map((r) => ammoCrates(r.id, this.stick));
  private gates: { d: Door; v: GateView }[] = []; private gorges = GORGES.map(() => new THREE.Group());
  private caves = new CaveFx(); private air = new MineAir();
  private water = mineWater(); private pools = [9, 11].map((s) => ({ s, m: stillWater(s) }));
  private pall = quiet(new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), add(0xff2a10, 0)));
  private zone = quiet(new THREE.Mesh(new THREE.RingGeometry(0.945, 1, 64).rotateX(-Math.PI / 2), add(0x4ade6a, 0.8))); private zoneFill = quiet(new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), add(0x4ade6a, 0.1)));
  private pads: THREE.InstancedMesh; private padAt = ''; private aura = quiet(new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2), add(0xff6a9a, 0))); private auraT = { from: -9, r: 8 };
  private walls = new Map<number, THREE.Mesh>(); private shields = new Map<number, THREE.Mesh>(); private fieldRings = new Map<number, THREE.Mesh>();
  private ghostMat = new THREE.MeshBasicMaterial({ color: 0xaecbff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); private decoy = ghostMan(this.ghostMat);
  private beams: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; until: number }[] = []; private beamNext = 0;
  private fakes: { v: MobView; until: number }[] = [];
  private marks = new Map<number, number>();
  private stage = 0; private warm = 2;
  /** Phần của kho đang bị ép vẽ lúc tải: trả lại cắt theo tầm nhìn và ẩn hiện khi xong. */ private culled: THREE.Object3D[] = []; private hiddenAt: THREE.Object3D[] = [];
  /** Bình minh cảnh kết (0..1): các luồng nắng rọi xuống sân. */
  dawn = 0;
  private rays = quiet(new THREE.Mesh(rayGeometry(), new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })));

  constructor(scene: THREE.Scene, boxes: AABB[], private fx: VucFxHost) {
    const g = this.group; g.name = 'vucda';
    for (const d of mapDoors(boxes)) { const k = GORGES.indexOf(gorgeOf(d.stage)), dark = crosses(d.stage, d.end), { view, group } = gateView(d.z, dark), at = new THREE.Group(); at.position.x = GORGES[k].cx; at.add(...group); if (dark) at.add(...jointView(d.z + (d.end === 'exit' ? -1 : 1) * LINK.len / 2, d.end === 'exit' ? -1 : 1)); this.gorges[k].add(at); poseGate(view, 0); this.gates.push({ d, v: view }); }
    GORGES.forEach((q, k) => { const zs = this.gates.filter((o) => gorgeOf(o.d.stage) === q).map((o) => o.d.z); if (!zs.length) return; const t = gateTowers(zs); t.position.x += q.cx; this.gorges[k].add(t); });
    { const o = new THREE.InstancedMesh(new THREE.CircleGeometry(0.85, 20).rotateX(-Math.PI / 2), add(0x2ee6c0, 0.3), 24); this.pads = quiet(o); o.frustumCulled = false; o.visible = false; o.renderOrder = 4; }
    for (let i = 0; i < 10; i++) { const b = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), m = quiet(new THREE.Mesh(b as THREE.BufferGeometry, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))); m.visible = false; this.beams.push({ m, until: -1 }); g.add(m); }
    for (const o of [this.pall, this.zone, this.zoneFill, this.aura]) { o.renderOrder = 3; o.visible = false; }
    this.rays.visible = this.drop.visible = this.decoy.visible = this.cart.root.visible = false;
    g.add(this.rays, this.cart.root, this.drop, this.decoy, ...this.gorges, ...this.crates, this.water, this.pall, this.zone, this.zoneFill, this.pads, this.aura, this.caves.root, this.air.root, this.veils.root); for (const p of this.pools) if (p.m) g.add(p.m);
    // Dựng sẵn cả 12 boss, 60 loài quái và đạo cụ lúc màn chờ còn che: trong trận không dựng, không biên dịch gì nữa
    const keep = (o: THREE.Object3D) => { o.position.y = -300; this.stash.push(o); g.add(o); };
    for (const k of BOSS_IDS) { const v = this.bosses[k] = BOSS_VIEW[k](); keep(v.root); }
    for (const k of MOB_KINDS) { const v = this.newMob(k); this.pool.set(k, [v]); keep(v.root); }
    for (const [k, n] of deviceStock()) { const l: DeviceView[] = []; for (let i = 0; i < n; i++) { const v = deviceView(k); l.push(v); keep(v.root); } this.shelf.set(k, l); }
    for (let i = 0; i < 6; i++) this.newTele();
    // Cất ngoài tầm nhìn thì chưa được vẽ lần nào: lưới và shader chỉ lên card ở lần vẽ đầu, làm khựng 50–70 ms ngay lúc cắt vào phim boss.
    // Vẽ ép cả kho trong hai khung đầu, lúc màn chờ còn che, rồi trả lại như cũ.
    for (const root of this.stash) root.traverse((o) => { if (!o.visible) this.hiddenAt.push(o); if (o.frustumCulled) this.culled.push(o); o.visible = true; o.frustumCulled = false; });
    scene.add(g);
  }
  dispose() {
    this.caves.dispose(); this.air.dispose(); this.veils.dispose(); this.water.material.dispose(); for (const o of this.stash) if (!o.parent) this.group.add(o);
    this.group.removeFromParent(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !this.shared(m)) m.geometry.dispose(); });
  }
  private shared(m: THREE.Mesh) { for (let p: THREE.Object3D | null = m; p; p = p.parent) if (p.userData.shared) return true; return false; }
  private newTele() { const t = new Tele(); this.tele.push(t); this.group.add(t.root); return t; }
  private newMob(k: MobKind): MobView { const def = SPECIES[k], b = def.build(); rimMob(b.root); b.root.userData.shared = true; return { def, root: b.root, nodes: b.nodes, glow: b.glow, kind: k, x: 0, y: 0, z: 0, yaw: 0, gait: 0, speed: 0, fall: 0, seed: 0 }; }
  /** Lấy một con từ kho (hoặc nặn thêm: các con cùng loài dùng chung lưới). */
  private takeMob(k: MobKind): MobView { const v = this.pool.get(k)!.pop() ?? this.newMob(k); v.root.visible = true; v.root.rotation.set(0, 0, 0); this.group.add(v.root); return v; }
  private giveMob(v: MobView) { v.root.removeFromParent(); this.pool.get(v.kind)!.push(v); }

  // ───────────── Sự kiện một lần ─────────────

  event(e: VucFx, t: number, view?: Character) {
    const at = (h = 0.6) => _p.set(e.x ?? 0, (e.y ?? 0) + h, e.z ?? 0), B = (hex: number, n: number, v: number, s: number, l = 0.6, g = 10) => this.fx.burst(at(), UP, hex, n, v, s, l, g), T = THEME[(e.b ?? (e.mob ? MOBS[e.mob]?.boss : 'thiet_giac')) as BossKind] ?? THEME.thiet_giac;
    switch (e.k) {
      case 'mobDie': { const v = this.mobs.get(e.id); if (v) { this.mobs.delete(e.id); v.fall = t; this.dying.push(v); } B(T.bits, 16, 4, 0.09); B(T.hue, 7, 3, 0.05); break; }
      // Chỉ nhóm quái có sự kiện này; trùm ra mắt bằng phim riêng, không dùng hiệu ứng hang
      case 'door': this.caves.alarm(e.x, e.z, e.until - e.at, !!e.big); if (e.big) this.fx.shake(e as any, 0.35); break;
      case 'slam': B(T.bits, 12, 4, 0.09, 0.6); break;
      case 'leave': B(T.bits, 26, 4, 0.12, 0.9, 6); B(T.hue, 10, 3, 0.06); break;
      case 'stun': B(0xfff0a0, 18, 4, 0.05); break;
      case 'baited': for (let i = 0; i < 3; i++) B([0xffb040, 0x9aa0a4, 0xffe0a0][i], 26, 8, 0.1, 0.9); this.fx.shake(e as any, 1.1); break;
      case 'lockOut': B(0xffe0a0, 26, 7, 0.07, 0.8); B(0x9aa0a4, 14, 6, 0.09, 0.9); this.fx.shake(e as any, 0.4); break;
      case 'expose': B(0xffd060, 36, 7, 0.08, 0.9); B(T.hue, 24, 6, 0.1, 0.9); this.fx.shake(e as any, 0.8); break;
      case 'phase': for (let i = 0; i < 3; i++) { _p.set(e.x, (e.y ?? 0) + 0.8 + i * 1.4, e.z); this.fx.burst(_p, UP, i % 2 ? T.bits : T.hue, 30, 9, 0.12, 1, T.grav); } this.fx.shake(e as any, 1); break;
      case 'bossDie': for (let i = 0; i < 4; i++) { _p.set(e.x, (e.y ?? 0) + 0.6 + i, e.z); this.fx.burst(_p, UP, [T.bits, T.hue, 0x9aa0a4, 0xffe0a0][i], 40, 9, 0.13, 1.3, T.grav); } this.fx.shake(e as any, 1.4); break;
      case 'machine': B(0xffd36a, 16, 3, 0.05); B(0x4ade6a, 8, 2.5, 0.05); break;
      case 'taskDone': this.veils.fire({ k: 'circle', x: e.x, z: e.z, r: 3 }, (e.y ?? 0) + 0.04, 0x4ade6a, t, 0.6, 2.2); break;
      case 'crate': B(0x7dff9a, 20, 4, 0.06); break;
      case 'gift': this.fx.burst(at(1), UP, 0xffd88a, 20, 3, 0.05, 0.7, -1); break;
      case 'shards': this.fx.burst(at(0), _n.set(-Math.sin(e.yaw), 0.15, -Math.cos(e.yaw)), 0xffe0a0, 18, 9, 0.05, 0.4, 6); break;
      case 'petal': this.veils.fire({ k: 'circle', x: e.x, z: e.z, r: 1.8 }, (e.y ?? 0) + 0.05, 0xff6a3a, t, 0.25, 1.3); B(0xffa040, 16, 4, 0.08); break;
      case 'arc': this.beam(e.x, e.y, e.z, e.tx, e.ty, e.tz, 0x9fe0ff, 0.05, t + 0.16, true); this.fx.burst(_p.set(e.tx, e.ty, e.tz), UP, 0xbff0ff, 8, 3, 0.04, 0.3); break;
      case 'bore': this.beam(e.x, e.y, e.z, e.tx, e.y, e.tz, 0xffd890, 0.03, t + 0.12, false); break;
      case 'bolt': this.beam(e.x, e.y, e.z, e.tx, e.ty, e.tz, 0xffb060, 0.045, t + 0.3, false); break;
      case 'tagged': this.marks.set(e.id, t + e.secs); break;
      case 'stall': this.fx.burst(at(0), UP, 0xbff4ff, 16, 4, 0.05); break;
      case 'aura': this.aura.position.set(e.x, 0.06, e.z); this.auraT = { from: t, r: e.r }; break;
      case 'dash': if (e.c !== view?.id) B(0xbfe8ff, 10, 3, 0.06, 0.4, 0); break;
      case 'decoy': { const o = this.mobs.get(e.id); if (o) { const v = this.takeMob(o.kind); v.root.position.set(e.x, o.y, e.z); v.root.rotation.y = e.yaw; v.seed = o.seed + 0.31; this.fakes.push({ v, until: t + e.secs }); } this.fx.burst(at(1), UP, 0xcfc0ff, 18, 3, 0.07, 0.7, 0); break; }
      case 'bossFire': this.fireBoss(e, t); break;
    }
  }
  private lastStrikes: Strike[] = []; private lastBoss: BossKind = 'thiet_giac'; private floorAt: (x: number, z: number) => number = () => 0;
  /** Vệt sáng thẳng (hoặc gãy khúc) giữa hai điểm. */
  private beam(x: number, y: number, z: number, tx: number, ty: number, tz: number, hex: number, w: number, until: number, jag: boolean) {
    const n = jag ? 3 : 1; let px = x, py = y, pz = z;
    for (let i = 1; i <= n; i++) { const f = i / n, j = i < n ? 0.5 : 0, qx = x + (tx - x) * f + (Math.random() - 0.5) * j, qy = y + (ty - y) * f + (Math.random() - 0.5) * j, qz = z + (tz - z) * f + (Math.random() - 0.5) * j, o = this.beams[this.beamNext++ % this.beams.length]; o.m.position.set(px, py, pz); o.m.lookAt(qx, qy, qz); o.m.scale.set(w, w, Math.hypot(qx - px, qy - py, qz - pz)); o.m.material.color.setHex(hex).multiplyScalar(2); o.m.visible = true; o.until = until; px = qx; py = qy; pz = qz; }
  }
  /** Một nhịp của chiêu boss vừa nổ: màn năng lượng quanh vùng, vụn và bụi theo chất của con giáp. */
  private fireBoss(e: VucFx, t: number) {
    const T = THEME[e.b as BossKind] ?? THEME.thiet_giac;
    for (const s of this.lastStrikes) {
      if (s.owner !== -1 || s.mark || Math.abs(s.fire - t) > 0.2) continue;
      const k = s.shape, hold = Math.min(1.2, s.until - s.fire); if (k.k === 'all') { this.fx.shake(e as any, 1.5); continue; }
      const y = this.floorAt(k.x, k.z), hit = (x: number, z: number, n: number) => { this.fx.burst(_p.set(x, y + 0.3, z), UP, Math.random() < 0.5 ? T.hue : T.bits, n, 6.5, 0.12, 0.8, T.grav); };
      this.veils.fire(k, y + 0.04, T.hue, t, hold, T.h); this.fx.shake(k, 0.6);
      if (k.k === 'circle') { hit(k.x, k.z, 26); hit(k.x, k.z, 14); }
      else if (k.k === 'strip') { const n = Math.max(3, Math.round(k.len / 3)); for (let i = 0; i < n; i++) { const d = (k.len * (i + 0.5)) / n; hit(k.x - Math.sin(k.yaw) * d, k.z - Math.cos(k.yaw) * d, 9); } }
      else if (k.k === 'fan' || k.k === 'ring') { const r = k.k === 'fan' ? k.r * 0.65 : (k.r0 + k.r1) / 2, n = Math.max(3, Math.round(k.arc * 2)); for (let i = 0; i < n; i++) { const a = k.yaw - k.arc / 2 + (k.arc * (i + 0.5)) / n; hit(k.x - Math.sin(a) * r, k.z - Math.cos(a) * r, 9); } }
    }
  }

  // ───────────── Mỗi khung ─────────────

  update(m: VucDaMode, t: number, dt: number, chars: Character[], view: Character) {
    if (this.warm > 0 && --this.warm === 0) {
      for (const o of this.stash) if (!this.used(o)) o.removeFromParent();
      for (const o of this.culled) o.frustumCulled = true;
      for (const o of this.hiddenAt) o.visible = false;
      this.culled = this.hiddenAt = [];
    }
    this.lastStrikes = m.strikes; this.lastBoss = m.boss?.kind ?? this.lastBoss; this.floorAt = (x, z) => m.floorAt(x, z);
    if (m.stage !== this.stage) this.enter(m);
    const wet = m.stage === 3, T = THEME[m.kind];
    this.rays.visible = this.dawn > 0; this.rays.material.opacity = this.dawn * 0.42;
    // Vạch báo. Đòn đánh thường của lính không vẽ (đã có động tác), trừ khi nhắm người đang xem
    const shown = m.strikes.filter((s) => s.shape.k !== 'all' && (!s.melee || (Math.hypot((s.shape as { x: number }).x - view.pos.x, (s.shape as { z: number }).z - view.pos.z) < 5)));
    while (this.tele.length < shown.length) this.newTele();
    this.tele.forEach((o, i) => { const s = shown[i]; if (!s) { o.root.visible = false; o.id = -1; return; } if (o.id !== s.id) o.bind(s); const k = s.shape as { x: number; z: number }; o.update(s, t, (wet ? 0.63 : Math.max(0, m.floorAt(k.x, k.z)) + 0.045) + (i % 12) * 0.002, T.hue); });
    this.updateDark(m, t); this.veils.update(t); this.updateMobs(m, t, dt); this.updateDevices(m, t, dt); this.updateBoss(m, t, dt); this.updateSmall(m, t, dt, chars, view);
    // Nước, cổng, toa, hòm đạn
    this.water.visible = wet && m.water > 0.02; if (this.water.visible) setWater(this.water, 0.46 * m.water, performance.now() / 1000);
    for (const g of this.gates) if (g.v.y > 0.03 || g.d.box.maxY < 0) poseGate(g.v, g.v.y + ((g.d.box.maxY < 0 ? 3.9 : 0) - g.v.y) * Math.min(1, dt * 2.2));
    { const k = m.cart, c = this.cart.root; c.visible = !!k; if (k) { const roll = c.position.z - k.z; c.position.set(k.x, m.floorAt(k.x, k.z) + (k.moving ? Math.abs(Math.sin(t * 13)) * 0.012 : 0), k.z); if (Math.abs(roll) < 2) for (const a of this.cart.axles) a.rotation.x -= roll / 0.36; } }
    { const id = m.ammoSpots().findIndex((_, i) => m.ammoLeft(view, i) > 0), wait = id >= 0; setGlow(this.stick, wait ? 0.05 : 1.6 + Math.sin(t * 2.4) * 0.45, wait ? 0x5a6a5c : 0x7dff9a); }   // đang chờ nạp lại: đèn thùng tắt
    this.caves.update(dt); this.air.update(dt);
    for (const b of this.beams) if (b.m.visible) { const left = b.until - t; b.m.visible = left > 0 && left < 2; b.m.material.opacity = Math.min(1, left * 8); }
  }
  private used(o: THREE.Object3D) { for (const v of this.mobs.values()) if (v.root === o) return true; for (const d of this.devices.values()) if (d.v.root === o) return true; return this.boss?.root === o; }
  /** Sang sân mới: chỉ để lại khe, hòm đạn, bể nước và không khí của sân đó. */
  private enter(m: VucDaMode) {
    const s = this.stage = m.stage, k = GORGES.indexOf(gorgeOf(s)); this.gorges.forEach((g, i) => { g.visible = i === k; }); this.crates.forEach((o, i) => { o.visible = ROOMS[i].id === s; }); for (const p of this.pools) if (p.m) p.m.visible = p.s === s;
    this.air.enter(s); const q = room(s), o = toWorld(s, q.width / 2, q.depth / 2); this.pall.scale.set(q.width - 0.7, 1, q.depth - 0.5); this.pall.position.set(o.x, 0.03, o.z); this.rays.position.set(o.x, 0, o.z); this.marks.clear();
  }
  /** Đòn cả sân: màn tối đỏ dồn dập và các ô nấp sáng xanh sau vật chắn. */
  private updateDark(m: VucDaMode, t: number) {
    const s = m.strikes.find((q) => q.shape.k === 'all'), pm = this.pall.material; this.pall.visible = this.pads.visible = !!s; if (!s) return;
    const f = Math.min(1, (t - s.start) / Math.max(0.1, s.fire - s.start)); pm.color.setHex(t >= s.fire ? THEME[m.kind].hue : 0xff2a10); pm.opacity = t >= s.fire ? 0.4 : 0.08 + 0.24 * f + Math.sin(t * (6 + f * 8)) * 0.04;
    const key = `${m.stage}`; if (this.padAt !== key) { this.padAt = key; const M = new THREE.Matrix4(), out: { x: number; z: number }[] = []; for (const p of m.shelters()) if (out.length < 24 && out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.75)) { this.pads.setMatrixAt(out.length, M.makeTranslation(p.x, m.floorAt(p.x, p.z) + 0.05, p.z)); out.push(p); } this.pads.count = out.length; this.pads.instanceMatrix.needsUpdate = true; }
    (this.pads.material as THREE.MeshBasicMaterial).opacity = 0.42 + Math.sin(t * 7) * 0.16;
  }
  private updateBoss(m: VucDaMode, t: number, dt: number) {
    const b = m.boss, key = b ? `${b.kind}${b.born.toFixed(1)}${m.floor}` : '';
    if (!!b !== !!this.boss || (b && !this.bossKey.startsWith(b.kind)) || (b && key.slice(-2) !== this.bossKey.slice(-2))) { this.boss?.root.removeFromParent(); this.boss = b ? this.bosses[b.kind] : null; if (this.boss) { this.group.add(this.boss.root); this.boss.reset(); this.boss.root.visible = true; } this.bossKey = key; if (b?.kind === 'thiet_giac' && this.boss) (this.boss as BossView & { wagon?: THREE.Object3D }).wagon = undefined; }
    if (!b || !this.boss) return;
    const x = this.boss.root.position.x, z = this.boss.root.position.z; this.boss.update(b, t, Math.min(dt, 0.1), this.floorAt);
    const T = THEME[b.kind], v = Math.hypot(b.x - x, b.z - z) / Math.max(dt, 1e-3);
    if (v > 6 && v < 60 && Math.random() < dt * 40) this.fx.burst(_p.set(b.x, b.y + 0.3, b.z), UP, T.bits, 10, 5, 0.12, 0.7, 8);
    // Luồng phun từ miệng: rải dọc đường xuống vùng đánh, càng xa càng loe
    if (b.state === 'active' && this.boss.mouth && Math.random() < dt * 45) { const s = m.strikes.find((o) => o.owner === -1 && !o.mark && t >= o.fire && o.shape.k === 'strip')?.shape; if (s?.k === 'strip' && s.len > 9 && b.kind !== 'thiet_giac') { this.boss.mouth(_q); const d = s.len * (0.35 + Math.random() * 0.55), way = _n.set(s.x - Math.sin(s.yaw) * d, b.y, s.z - Math.cos(s.yaw) * d).sub(_q).clone(), size = way.length(), from = _q.clone(); _n.copy(way).normalize(); for (let i = 0; i < 5; i++) { const f = (i + Math.random()) / 5, w = f * size * 0.07; _p.copy(from).addScaledVector(way, f); _p.x += (Math.random() - 0.5) * w; _p.y += (Math.random() - 0.5) * w; this.fx.burst(_p, _n, i % 2 ? T.hue : T.bits, 5, 9, 0.26 + f * 0.3, 0.4, 1); } } }
  }
  /** Vòng nhiệm vụ, vách chắn, thùng rơi, vùng bảo vật, bóng dụ, khiên, dấu chỉ điểm. */
  private updateSmall(m: VucDaMode, t: number, dt: number, chars: Character[], view: Character) {
    const k = m.task, ring = !!k && (k.kind === 'circle' || k.kind === 'guard' || k.kind === 'cart') && k.got < k.need && m.phase === 'wave'; this.zone.visible = this.zoneFill.visible = ring;
    if (k && ring) { const hex = k.foe ? 0xff4a3a : k.on ? 0x4ade6a : 0xffb224; for (const o of [this.zone, this.zoneFill]) { o.position.set(k.x, k.y + 0.035, k.z); o.scale.set(k.r, 1, k.r); o.material.color.setHex(hex); } this.zone.material.opacity = 0.65 + Math.sin(t * 5) * 0.25; this.zoneFill.material.opacity = 0.05 + 0.14 * (k.got / k.need); }
    const seen = new Set<number>();
    for (const b of m.barriers) { seen.add(b.id); let o = this.walls.get(b.id); if (!o) { const T = THEME[MOBS[b.look]?.boss ?? 'suu']; o = wallMesh(b.w, b.h, new THREE.Color(T.bits).lerp(new THREE.Color(0x4a4a4a), 0.35).getHex()); this.group.add(o); this.walls.set(b.id, o); o.position.set(b.x, m.floorAt(b.x, b.z), b.z); o.rotation.y = b.yaw; o.scale.y = 0.05; this.fx.burst(_p.set(b.x, 0.3, b.z), UP, T.bits, 22, 5, 0.1, 0.7); } o.scale.y = Math.min(1, o.scale.y + dt * 5, Math.max(0.02, (b.until - t) * 4)); }
    for (const [id, o] of this.walls) if (!seen.has(id)) { this.walls.delete(id); o.removeFromParent(); o.geometry.dispose(); }
    { const c = m.crate; this.drop.visible = !!c && !c.taken.includes(view.id); if (c) { this.drop.position.set(c.x, c.y + 0.06 + Math.sin(t * 2) * 0.03, c.z); this.drop.rotation.y = t * 0.6; setGlow(this.dropLamp, 1.7 + Math.sin(t * 6) * 0.7); } }
    const live = new Set<number>();
    for (const f of m.fields) {
      live.add(f.id); let o = this.fieldRings.get(f.id);
      if (!o) { o = quiet(f.k === 'trail' ? new THREE.Mesh(new THREE.PlaneGeometry(1.1, f.len).rotateX(-Math.PI / 2).translate(0, 0, -f.len / 2), add(0xff7a1e, 0.5)) : new THREE.Mesh(new THREE.RingGeometry(f.r - 0.12, f.r, 48).rotateX(-Math.PI / 2), add(f.k === 'med' ? 0x4ade6a : 0x9fd0ff, 0.7))); o.position.set(f.x, m.floorAt(f.x, f.z) + 0.05, f.z); o.rotation.y = f.yaw; this.group.add(o); this.fieldRings.set(f.id, o); }
      (o.material as THREE.MeshBasicMaterial).opacity = Math.min(0.7, (f.until - t) * 1.5) * (0.8 + Math.sin(t * 8) * 0.2);
      if (Math.random() < dt * (f.k === 'smoke' ? 26 : 12)) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * (f.k === 'trail' ? 0.4 : f.r * 0.9), d = f.k === 'trail' ? Math.random() * f.len : 0; _p.set(f.x + Math.cos(a) * r - Math.sin(f.yaw) * d, m.floorAt(f.x, f.z) + 0.2 + (f.k === 'smoke' ? Math.random() * 1.4 : 0), f.z + Math.sin(a) * r - Math.cos(f.yaw) * d); if (f.k === 'smoke') this.fx.burst(_p, UP, 0x9fc4e0, 3, 0.7, 0.75, 1.2, -0.2); else this.fx.burst(_p, UP, f.k === 'med' ? 0x7dffa0 : 0xff8a30, 3, 1.4, 0.06, 0.8, -1); }
    }
    for (const [id, o] of this.fieldRings) if (!live.has(id)) { this.fieldRings.delete(id); o.removeFromParent(); o.geometry.dispose(); }
    this.decoy.visible = !!m.decoy; if (m.decoy) { this.decoy.position.set(m.decoy.x, m.floorAt(m.decoy.x, m.decoy.z), m.decoy.z); this.decoy.rotation.y = Math.sin(t * 2) * 0.5; this.ghostMat.opacity = 0.35 + Math.sin(t * 9) * 0.15; }
    for (const c of chars) {
      const s = m.slots.get(c.id), on = !!s && c.alive && c !== view && s.shield.hp > 0 && s.shield.until > t; let o = this.shields.get(c.id);
      if (on && !o) { o = quiet(new Sculpt().lump(0xffffff, [0, 0.92, 0], [0.55, 1, 0.55], undefined, 0, 2).mesh(new THREE.MeshBasicMaterial({ color: 0x7ad8ff, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))); this.shields.set(c.id, o); this.group.add(o); }
      if (o) { o.visible = on; if (on) { o.position.copy(c.pos); (o.material as THREE.MeshBasicMaterial).opacity = 0.14 + Math.sin(t * 5) * 0.05; } }
    }
    { const q = t - this.auraT.from, on = q >= 0 && q < 0.8; this.aura.visible = on; if (on) { const r = this.auraT.r * (0.2 + q); this.aura.scale.set(r, 1, r); this.aura.material.opacity = 0.7 * (1 - q / 0.8); } }
    for (const [id, until] of this.marks) if (t > until || until - t > 30) this.marks.delete(id);
    this.fakes = this.fakes.filter((f) => { if (t < f.until && f.until - t < 20) { f.v.def.animate(f.v.nodes, { t, seed: f.v.seed, speed: 0, gait: t * 0.2, wind: (Math.sin(t * 2) + 1) * 0.4, swing: 0, strike: 0, stun: 0, dead: 0 }, f.v.glow); setGlow(f.v.glow, 1.1); return true; } this.fx.burst(_p.copy(f.v.root.position).setY(f.v.root.position.y + 1), UP, 0xcfc0ff, 14, 3, 0.06, 0.5, 0); this.giveMob(f.v); return false; });
  }

  private updateMobs(m: VucDaMode, t: number, dt: number) {
    const live = new Set<number>();
    for (const o of m.mobs.list) {
      live.add(o.id); let v = this.mobs.get(o.id);
      if (!v) { v = this.takeMob(o.kind); Object.assign(v, { x: o.x, y: o.y, z: o.z, yaw: o.yaw, gait: o.seed, speed: 0, seed: o.seed }); this.mobs.set(o.id, v); this.caves.arrive(o.x, o.z, MOBS[o.kind].size === 'elite'); }
      const far = Math.hypot(o.x - v.x, o.z - v.z) > 4, k = far ? 1 : Math.min(1, dt * 18), px = v.x, pz = v.z;
      v.x += (o.x - v.x) * k; v.y += (o.y - v.y) * k; v.z += (o.z - v.z) * k; v.yaw += Math.atan2(Math.sin(o.yaw - v.yaw), Math.cos(o.yaw - v.yaw)) * k;
      const vx = far ? 0 : (v.x - px) / Math.max(dt, 1e-3), vz = far ? 0 : (v.z - pz) / Math.max(dt, 1e-3), sp = Math.hypot(vx, vz); v.speed += (sp - v.speed) * Math.min(1, dt * 10);
      this.poseMob(v, o, m, t, dt);
      if (sp > 0.8 && !MOBS[o.kind].fly) this.caves.step(o.id, v.x, v.z, vx, vz, MOBS[o.kind].size === 'elite');
    }
    for (const [id, v] of this.mobs) if (!live.has(id)) { this.mobs.delete(id); v.fall = t; this.dying.push(v); }
    this.dying = this.dying.filter((v) => {
      const q = t - v.fall, S = MOBS[v.kind]; if (q >= 1.5 || q < 0) { this.giveMob(v); return false; }
      const k = Math.min(1, q / 0.7); v.def.animate(v.nodes, { t, seed: v.seed, speed: 0, gait: v.gait, wind: 0, swing: 0, strike: 0, stun: 0, dead: k }, v.glow); setGlow(v.glow, Math.max(0, 1 - k * 1.6));
      v.root.position.set(v.x, v.y + S.fly * (1 - k * k) - Math.max(0, q - 0.8) * S.height * 0.8, v.z); return true;
    });
  }
  private pose: MobPose = { t: 0, seed: 0, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, stun: 0, dead: 0 };
  private poseMob(v: MobView, o: Mob, m: VucDaMode, t: number, dt: number) {
    const S = MOBS[o.kind], p = this.pose, part = () => Math.min(1, Math.max(0, (t - o.at) / Math.max(0.1, o.until - o.at)));
    v.gait += (dt * v.speed) / (v.def.stride ?? (S.size === 'small' ? 1.1 : S.size === 'mid' ? 1.7 : 2.2));
    p.t = t; p.seed = o.seed; p.speed = v.speed; p.gait = v.gait; p.dead = 0; p.wind = o.state === 'wind' ? part() : 0; p.swing = o.state === 'swing' ? part() : 0; p.strike = Math.min(1, Math.max(0, 1 - (t - o.struck) / 0.45)); p.stun = o.state === 'stun' ? 1 - part() : 0; if (t < o.struck) p.strike = 0;
    setGlow(v.glow, t < (this.marks.get(o.id) ?? 0) ? 3 + Math.sin(t * 12) : p.wind > 0 ? 1.5 + p.wind * 1.7 + Math.sin(t * 24) * 0.3 : p.stun > 0 ? 0.3 : 1.2);
    v.def.animate(v.nodes, p, v.glow);
    const sink = o.state === 'leave' ? part() : 0; v.root.position.set(v.x, v.y + S.fly * (1 - sink) - sink * (S.height + 0.3), v.z); v.root.rotation.y = v.yaw; void m;
  }
  private updateDevices(m: VucDaMode, t: number, dt: number) {
    const live = new Set<number>();
    for (const d of m.devices) {
      live.add(d.id); let o = this.devices.get(d.id);
      if (o && o.look !== d.look) { this.shelve(d.id, o); o = undefined; }
      if (!o) { const v = this.shelf.get(d.look)?.pop() ?? deviceView(d.look); this.group.add(v.root); v.root.visible = true; v.root.rotation.y = this.facing(m, d); this.devices.set(d.id, o = { look: d.look, v }); }
      let user = d.state === 'held' ? d.user : -1; for (const [id, s] of m.slots) if (s.use?.kind === 'machine' && s.use.id === d.id) user = id;
      o.v.update(user === d.user ? d : { ...d, user }, t, dt);
    }
    for (const [id, o] of this.devices) if (!live.has(id)) this.shelve(id, o);
  }
  private shelve(id: number, o: { look: DeviceLook; v: DeviceView }) { this.devices.delete(id); o.v.root.removeFromParent(); const l = this.shelf.get(o.look); if (l) l.push(o.v); else this.shelf.set(o.look, [o.v]); }
  /** Mặt máy: sát vách thì quay lưng vào vách, giữa sân thì nhìn về phía đội vào. */
  private facing(m: VucDaMode, d: Device) { const q = room(m.stage), x = d.x - q.cx, edge = q.width / 2 - Math.abs(x); return edge < 5 && !['pillar', 'cart', 'slab', 'sand', 'belt'].includes(d.look) ? (x < 0 ? Math.PI / 2 : -Math.PI / 2) : 0; }
  /** Boss đang có trên sân (phim ra mắt đọc để đặt đồ diễn). */
  get bossView() { return this.boss; }
}
export { TELE_HEX };
