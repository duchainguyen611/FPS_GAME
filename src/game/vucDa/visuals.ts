import * as THREE from 'three';
import { posed } from './boast';
import { mapDoors } from '../../world/kheVong/data';
import { crosses, GORGES, gorgeOf, LINK, room, ROOMS, toWorld, type Door } from '../../world/kheVong/layout';
import type { AABB } from '../../world/collision';
import type { Character } from '../character';
import { freshen, giveBoss, takeBoss } from './bosses';
import type { DanView } from './bosses/dan';
import type { HacLongView } from './bosses/hac_long_dia_tam';
import { FILMS } from './films';
import { Reel, type BossFilm } from './films/film';
import { facing, talkSecs } from './entrance';
import { CaveFx } from './caveFx';
import { MOB_KINDS, MOBS, RULES, type MobKind } from './config';
import { deviceView } from './deviceModels';
import type { Device, DeviceLook, DeviceView } from './devices';
import type { Mob } from './mobs';
import { MineAir } from './mineAir';
import { yardAir } from '../../world/kheVong/airMix';
import { ammoCrates, gateTowers, gateView, jointView, poseGate, wagon, type GateView } from './mineProps';
import { mineWater, setWater, stillWater } from './mineWater';
import type { VucDaMode, VucFx } from './mode';
import { rimMob } from './mobRim';
import { lureSpot } from './guide';
import { PUZZLES } from './puzzles';
import { glow, matte, Sculpt, setGlow } from './sculpt';
import { wallMesh } from './art/walls';
import { SideFx } from './sideFx';
import { RescueHeli } from './rescue';
import { SideScene, type SideEnv } from './sideModels';
import { SPECIES } from './species';
import type { Strike } from './strikes';
import { Breath } from './breath';
import { attackPose } from './mobPose';
import type { Voice } from './mouth';
import { WEIGHT } from './art/crowd';
import { SkillArt } from './art/show';
import { MakeArt, type MakeBeat } from './art/making';
import { GIFTS } from './an';
import type { WeaponDef } from '../weapons';
import { SealArt, type Hit, type SealFrame } from './art/seals';
import { SealStats } from './art/sealStats';
import { SealFields } from './art/sealFields';
import { SealTouches } from './art/sealTouches';
import { lightMaterials, type LightKind } from './lightGuns';
import { Tele, TELE_HEX, Veils } from './telegraph';
import { paintSeeds, shadeSeeds } from './warm';
import { cliffMaterials } from '../../world/kheVong/rockTextures';
import { BOSS_IDS, type BossKind, type BossView, type MobNodes, type MobPose, type SpeciesDef } from './zodiac';

/** Hiệu ứng nền của game mà phần hình mượn dùng. */
export interface VucFxHost {
  burst(p: THREE.Vector3, n: THREE.Vector3, color: number, count: number, speed: number, size: number, life?: number, gravity?: number): void;
  shake(at: { x: number; z: number }, k: number): void;
  /** Đang bật Giảm hiệu ứng. */ reduced?(): boolean;
  /** Boss đang tự tay làm ra đạo cụ của nó: tiếng ra tay, tiếng món tới nơi. */ made?(look: DeviceLook, beat: MakeBeat, at: { x: number; y: number; z: number }): void;
}
/** m/s của bóng hổ; khớp vệt cào trong art/boss/dan.ts. */ const SHADE_RUN = 22;
const UP = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _n = new THREE.Vector3();
const add = (hex: number, op: number) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const quiet = <T extends THREE.Object3D>(o: T): T => { o.userData.noBulletHoles = true; return o; };

/** Chất đòn của từng con giáp: màu chính, màu vụn, nặng hay nhẹ (âm: bay lên như lửa, sương). Màu vạch báo trên sàn thì chung cho mọi boss. */
export const THEME: Record<BossKind, { hue: number; bits: number; grav: number; h: number }> = {
  ty_rat: { hue: 0x6fffc0, bits: 0x6a7a62, grav: 9, h: 1.6 }, suu: { hue: 0xff7a2e, bits: 0x8b8578, grav: 11, h: 1.8 }, dan: { hue: 0xff3350, bits: 0x7a2a2c, grav: 8, h: 1.7 }, mao: { hue: 0xb9a0ff, bits: 0xd8d0ff, grav: 2, h: 2 },
  hac_long_dia_tam: { hue: 0xff8a3a, bits: 0xffc050, grav: 3, h: 2.4 }, ti_snake: { hue: 0x9aff4a, bits: 0x4c8a3a, grav: 5, h: 1.4 }, ngo: { hue: 0xff6a1e, bits: 0xffb040, grav: 0, h: 2 }, mui: { hue: 0x9fe8ff, bits: 0xe8f8ff, grav: 9, h: 1.8 },
  than: { hue: 0xffc860, bits: 0x9a9080, grav: 11, h: 1.6 }, dau: { hue: 0xffe08a, bits: 0xff9a30, grav: 1, h: 2.2 }, tuat: { hue: 0x6ad0ff, bits: 0xd8f4ff, grav: 3, h: 2.4 }, thiet_giac: { hue: 0xff7a30, bits: 0x8a8478, grav: 10, h: 1.7 },
};

interface MobView { def: SpeciesDef; root: THREE.Group; nodes: MobNodes; glow: THREE.MeshBasicMaterial; kind: MobKind; x: number; y: number; z: number; yaw: number; gait: number; speed: number; fall: number; seed: number; /** Hộ vệ đang rút xuống đất: rút xong là mất hẳn, không diễn cảnh gục. */ left?: boolean; /** Tư thế ở khung hình cuối lúc còn sống: cú gục riêng nối tiếp từ đúng thế này. */ last: MobPose }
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
  private tele: Tele[] = []; private veils = new Veils(); /** Khói lửa mềm của boss. */ private breath = new Breath(); /** Hiệu ứng riêng của từng chiêu. */ private art = new SkillArt(this.breath); /** Hiệu ứng của các ấn. */ private seals = new SealArt(this.art.brush); /** Hình của các ấn cộng chỉ số. */ private stats = new SealStats(this.art.brush); /** Hình của các ấn tự chạy. */ private touches = new SealTouches(this.art.brush); /** Hình của các ấn đặt vùng, ấn nối đòn. */ private areas = new SealFields(this.art.brush); private alpha = 1;
  private mobs = new Map<number, MobView>(); private dying: MobView[] = []; private pool = new Map<MobKind, MobView[]>();
  private making = new MakeArt();
  private devices = new Map<number, { look: DeviceLook; v: DeviceView }>(); private shelf = new Map<DeviceLook, DeviceView[]>();
  private bosses = {} as Record<BossKind, BossView>; /** Hình boss đang vẽ. */ boss: BossView | null = null; private bossKey = '';
  private cart = wagon();
  /** Số mét toa đã lăn ở khung trước, để quay bánh. */ private rolled = 0;
  private stick = glow(0x7dff9a, 1.5); private dropLamp = glow(0x7dff9a, 2); private drop = dropCrate(this.dropLamp);
  /** Hòm đạn gộp theo sân. */
  private crates = ROOMS.map((r) => ammoCrates(r.id, this.stick));
  private gates: { d: Door; v: GateView }[] = []; private gorges = GORGES.map(() => new THREE.Group());
  private caves = new CaveFx(); private air = new MineAir();
  private water = mineWater(); private pools = [9, 11].map((s) => ({ s, m: stillWater(s) }));
  private pall = quiet(new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), add(0xff2a10, 0)));
  private zone = quiet(new THREE.Mesh(new THREE.RingGeometry(0.945, 1, 64).rotateX(-Math.PI / 2), add(0x4ade6a, 0.8))); private zoneFill = quiet(new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), add(0x4ade6a, 0.1)));
  private pads: THREE.InstancedMesh; private padAt = ''; private aura = quiet(new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2), add(0xff6a9a, 0))); private auraT = { from: -9, r: 8 };
  private walls = new Map<number, THREE.Mesh>(); private shields = new Map<number, THREE.Mesh>();
  private ghostMat = new THREE.MeshBasicMaterial({ color: 0xaecbff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); private decoy = ghostMan(this.ghostMat);
  private fakes: { v: MobView; until: number }[] = [];
  private marks = new Map<number, number>();
  private stage = 0; /** Số khung vẽ nháp tối đa còn lại; thường xong sau một hai khung ({@link force}). */ private warm = 8;
  /** Đã vẽ nháp được lượt hình, lượt bóng chưa. */ private drawn = false; private lit = false;
  /** Mồi của lượt bóng: chỉ vào cảnh lúc vẽ nháp, sau bước dịch sẵn, vì lượt hình không cần tới chúng. */ private readonly shades = shadeSeeds(1); private seeds: THREE.Mesh | null = null;
  /** Vật đang bị ép vẽ: trả lại cắt theo tầm nhìn và ẩn hiện khi xong khung. */ private culled: THREE.Object3D[] = []; private hiddenAt: THREE.Object3D[] = [];
  /** Lưới nhân bản đang có 0 mảnh: phải vẽ thật một mảnh thì card mới dịch shader, không thì khựng ở lần hiện đầu. */ private empty: THREE.InstancedMesh[] = [];
  /** Món đồ và hiệu ứng việc riêng của từng ải. */ private sides = new SideScene(); private sideFx: SideFx; private sideEnv: SideEnv | null = null; /** Trực thăng cứu hộ: phim mở màn và thang dây sau mỗi boss. */ private heli = new RescueHeli();
  /** Bình minh cảnh kết (0..1): các luồng nắng rọi xuống sân. */
  dawn = 0;
  private rays = quiet(new THREE.Mesh(rayGeometry(), new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })));

  constructor(scene: THREE.Scene, boxes: AABB[], private fx: VucFxHost) {
    const g = this.group; g.name = 'vucda';
    for (const d of mapDoors(boxes)) { const k = GORGES.indexOf(gorgeOf(d.stage)), dark = crosses(d.stage, d.end), { view, group } = gateView(d.z, d.stage, dark), at = new THREE.Group(); at.position.x = GORGES[k].cx; at.add(...group); if (dark) at.add(...jointView(d.z + (d.end === 'exit' ? -1 : 1) * LINK.len / 2, d.end === 'exit' ? -1 : 1, d.stage)); this.gorges[k].add(at); poseGate(view, 0); this.gates.push({ d, v: view }); }
    GORGES.forEach((q, k) => { const zs = this.gates.filter((o) => gorgeOf(o.d.stage) === q).map((o) => o.d); if (!zs.length) return; const t = gateTowers(zs); t.position.x += q.cx; this.gorges[k].add(t); });
    { const o = new THREE.InstancedMesh(new THREE.CircleGeometry(0.85, 20).rotateX(-Math.PI / 2), add(0x2ee6c0, 0.3), 24); this.pads = quiet(o); o.frustumCulled = false; o.visible = false; o.renderOrder = 4; }
    for (const o of [this.pall, this.zone, this.zoneFill, this.aura]) { o.renderOrder = 3; o.visible = false; }
    this.rays.visible = this.drop.visible = this.decoy.visible = this.cart.root.visible = false;
    g.add(this.rays, this.cart.root, this.drop, this.decoy, ...this.gorges, ...this.crates, this.water, this.pall, this.zone, this.zoneFill, this.pads, this.aura, this.caves.root, this.air.root, this.veils.root, this.breath.mesh, this.art.brush.root); for (const p of this.pools) if (p.m) g.add(p.m);
    // Dựng sẵn cả 12 boss, 60 loài quái và đạo cụ lúc màn chờ còn che: trong trận không dựng, không biên dịch gì nữa
    const keep = (o: THREE.Object3D) => { o.position.y = -300; this.stash.push(o); g.add(o); };
    for (const k of BOSS_IDS) { const v = this.bosses[k] = takeBoss(k); keep(v.root); this.cast(k, FILMS[k]); }
    const boar = this.bosses.thiet_giac;
    if ('wagon' in boar) boar.wagon = this.cart.root;
    for (const k of MOB_KINDS) { const v = this.newMob(k); this.pool.set(k, [v]); keep(v.root); }
    for (const [k, n] of deviceStock()) { const l: DeviceView[] = []; for (let i = 0; i < n; i++) { const v = deviceView(k); l.push(v); keep(v.root); } this.shelf.set(k, l); }
    for (const o of this.sides.roots) keep(o);
    keep(this.heli.root);
    this.sideFx = new SideFx(fx, () => fx.reduced?.() ?? false); g.add(this.sides.root, this.sideFx.root);
    for (let i = 0; i < 6; i++) this.newTele();
    // Cất ngoài tầm nhìn thì chưa được vẽ lần nào: lưới và shader chỉ lên card ở lần vẽ đầu, làm khựng 50–70 ms ngay lúc cắt vào phim boss.
    // Vẽ ép mọi thứ trong vài khung đầu, lúc màn chờ còn che, rồi trả lại như cũ.
    for (const m of paintSeeds([this.ghostMat, this.rays.material, cliffMaterials().ember, ...lightMaterials()])) { m.visible = false; g.add(m); this.seeds = m; }
    // Bóng cách khung mới vẽ một lần: chưa vẽ lượt bóng nào thì xin vẽ ngay ở khung sau. Mức Thấp tắt bóng thì khỏi chờ
    this.seeds!.onBeforeRender = (r) => { this.drawn = true; if (!r.shadowMap.enabled) this.lit = true; else if (!this.lit) r.shadowMap.needsUpdate = true; };
    this.shades[this.shades.length - 1].onBeforeShadow = () => { this.lit = true; };
    this.force(); scene.add(g);
  }
  /** Ép vẽ cả nhóm, dời xuống dưới sàn cho khuất: mọi lưới, ảnh, shader (cả shader đổ bóng) lên card trước khi trận bắt đầu. */
  private force() {
    this.group.position.y = -300;
    this.group.traverse((o) => { if (!o.visible) { this.hiddenAt.push(o); o.visible = true; } if (o.frustumCulled) { this.culled.push(o); o.frustumCulled = false; } const many = o as THREE.InstancedMesh; if (many.isInstancedMesh && !many.count) { many.count = 1; this.empty.push(many); } });
  }
  /** Trả mọi vật về đúng như trước khi {@link force}. */
  private release() {
    this.group.position.y = 0; for (const o of this.culled) o.frustumCulled = true; for (const o of this.hiddenAt) o.visible = false; for (const o of this.empty) o.count = 0;
    this.culled = []; this.hiddenAt = []; this.empty = [];
  }
  dispose() {
    this.release();   // thoát lúc còn đang vẽ nháp: boss cất đi không được mang theo cờ ép vẽ
    this.sideFx.dispose(); this.caves.dispose(); this.air.dispose(); this.veils.dispose(); this.breath.dispose(); this.art.dispose(); this.water.material.dispose(); for (const o of this.stash) if (!o.parent) this.group.add(o);
    this.group.removeFromParent(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !this.shared(m)) m.geometry.dispose(); });
    for (const k of BOSS_IDS) giveBoss(k, this.bosses[k]);
  }
  private shared(m: THREE.Mesh) { for (let p: THREE.Object3D | null = m; p; p = p.parent) if (p.userData.shared) return true; return false; }
  private newTele() { const t = new Tele(); this.tele.push(t); this.group.add(t.root); return t; }
  private newMob(k: MobKind): MobView { const def = SPECIES[k], b = def.build(); rimMob(b.root); b.root.userData.shared = true; return { def, root: b.root, nodes: b.nodes, glow: b.glow, kind: k, x: 0, y: 0, z: 0, yaw: 0, gait: 0, speed: 0, fall: 0, seed: 0, last: { ...this.pose } }; }
  /** Lấy một con từ kho (hoặc nặn thêm: các con cùng loài dùng chung lưới). */
  private takeMob(k: MobKind): MobView { const v = this.pool.get(k)!.pop() ?? this.newMob(k); v.root.visible = true; v.root.rotation.set(0, 0, 0); this.group.add(v.root); return v; }
  private giveMob(v: MobView) { v.root.removeFromParent(); this.pool.get(v.kind)!.push(v); }

  /** Khói mềm cho phim boss. */
  puff(...a: Parameters<Breath['puff']>) { this.breath.puff(...a); }

  // ───────────── Sự kiện một lần ─────────────

  event(e: VucFx, t: number, view?: Character) {
    const at = (h = 0.6) => _p.set(e.x ?? 0, (e.y ?? 0) + h, e.z ?? 0), B = (hex: number, n: number, v: number, s: number, l = 0.6, g = 10) => this.fx.burst(at(), UP, hex, n, v, s, l, g), T = THEME[(e.b ?? (e.mob ? MOBS[e.mob]?.boss : 'thiet_giac')) as BossKind] ?? THEME.thiet_giac;
    const pen = this.art.brush; this.stats.event(e); pen.focus(null); this.mine(e, view);
    const seal = this.touches.event(e) || this.areas.event(e) || this.seals.event(e, (p, k) => this.fx.shake(p, k)); pen.focus(null); if (seal) return;
    switch (e.k) {
      case 'mobDie': { const v = this.mobs.get(e.id); if (v) { this.mobs.delete(e.id); v.fall = t; this.dying.push(v); } this.art.mobGone(e.mob, { x: e.x, y: e.y ?? 0, z: e.z }); break; }
      // Chỉ nhóm quái có sự kiện này; trùm ra mắt bằng phim riêng, không dùng hiệu ứng hang
      case 'door': this.caves.alarm(e.x, e.z, e.until - e.at, !!e.big); if (e.big) this.fx.shake(e as any, 0.35); break;
      case 'slam': if (!MOBS[e.mob]?.fly) this.breath.puff('dust', e.x, (e.y ?? 0) + 0.15, e.z, t, 2, 1.4, 0.8, 0.6); break;
      case 'leave': B(T.bits, 26, 4, 0.12, 0.9, 6); B(T.hue, 10, 3, 0.06); break;
      case 'stun': this.art.brush.sparks(e.x, (e.y ?? 0) + 0.3, e.z, { n: 14, speed: 5, spread: 1, hex: 0xffe08a, life: 0.6 }); break;
      case 'baited': this.art.brush.sparks(e.x, (e.y ?? 0) + 0.9, e.z, { n: 60, speed: 12, spread: 0.9, hex: 0xffb040, life: 0.9, floor: e.y ?? 0 }); this.breath.puff('dust', e.x, (e.y ?? 0) + 0.6, e.z, t, 9, 4, 1.5, 1.1); this.fx.shake(e as any, 1.1); break;
      case 'lockOut': this.art.brush.sparks(e.x, (e.y ?? 0) + 1.2, e.z, { n: 40, speed: 9, spread: 1, hex: 0xffd890, life: 0.8, floor: e.y ?? 0 }); this.fx.shake(e as any, 0.4); break;
      case 'final': this.art.moment((e.b as BossKind) ?? this.lastBoss, 'expose', { x: e.x, y: e.y ?? 0, z: e.z }); this.fx.shake(e as any, 1.6); break;
      case 'expose': this.art.moment(this.lastBoss, 'expose', { x: e.x, y: e.y ?? 0, z: e.z }); this.fx.shake(e as any, 0.8); break;
      case 'phase': case 'bossDie': this.art.moment((e.b as BossKind) ?? this.lastBoss, e.k, { x: e.x, y: e.y ?? 0, z: e.z }, { yaw: e.yaw ?? 0, p: e.p ?? 1 }); this.fx.shake(e as any, e.k === 'phase' ? (e.p === 2 ? 1.6 : 1) : 1.4); break;
      case 'machine': B(0xffd36a, 16, 3, 0.05); B(0x4ade6a, 8, 2.5, 0.05); break;
      case 'taskDone': this.veils.fire({ k: 'circle', x: e.x, z: e.z, r: 3 }, (e.y ?? 0) + 0.04, 0x4ade6a, t, 0.6, 2.2); break;
      case 'crate': B(0x7dff9a, 20, 4, 0.06); break;
      case 'tagged': this.marks.set(e.id, t + e.secs); break;
      case 'stall': this.fx.burst(at(0), UP, 0xbff4ff, 16, 4, 0.05); break;
      case 'aura': this.aura.position.set(e.x, 0.06, e.z); this.auraT = { from: t, r: e.r }; break;
      case 'dash': if (e.c !== view?.id) B(0xbfe8ff, 10, 3, 0.06, 0.4, 0); break;
      case 'decoy': { const o = this.mobs.get(e.id); if (o) { const v = this.takeMob(o.kind); v.root.position.set(e.x, o.y, e.z); v.root.rotation.y = e.yaw; v.seed = o.seed + 0.31; this.fakes.push({ v, until: t + e.secs }); } this.fx.burst(at(1), UP, 0xcfc0ff, 18, 3, 0.07, 0.7, 0); break; }
      case 'bossFire': this.fireBoss(e, t); break;
      case 'side': this.sideFx.event(e, t); break;
    }
  }
  /** Phát bắn của súng lò rèn: luồng lửa, vụ nổ, tia sáng, mũi tên. Mọi máy tự vẽ từ phát bắn nhận được, không gửi thêm gì qua mạng. */
  forgeShot(id: string, c: Character, from: THREE.Vector3, end: THREE.Vector3, hits: readonly Hit[]) { this.seals.shot(id, c, from, end, hits); }
  private drawSeals(f: SealFrame) { const pen = this.art.brush; this.seals.frame(f); this.stats.frame(f); pen.focus(null); this.touches.frame(f, this.alpha); pen.focus(null); this.areas.frame(f); }
  /** Hình của ấn sắp vẽ có nằm ngay trước mắt mình không: có thì nhiều hình cùng lúc phải chia sáng. */
  private mine(e: VucFx, view?: Character) {
    if (!view) return; const pen = this.art.brush, far = Math.hypot((e.x ?? 0) - view.pos.x, (e.z ?? 0) - view.pos.z);
    if ((e.k === 'gift' && (e.c === view.id || e.to === view.id)) || (e.k === 'wave' && far < 2)) pen.focus(e.id, GIFTS[e.id]?.manual ? WEIGHT.key : WEIGHT.auto);
    else if ((e.k === 'boom' || e.k === 'smite') && far < 9) pen.focus(`${e.k}:${e.id ?? ''}`, WEIGHT.auto, 'hit');
  }
  /** Một phát bắn vừa tới `end`: các ấn cộng sát thương loé ở chỗ trúng. */
  statShot(c: Character, def: WeaponDef, end: THREE.Vector3) { this.stats.shot(c, def, end); this.art.brush.focus(null); }
  /** Vệt đạn của súng được cường hóa. */
  lightShot(kind: LightKind, c: Character, from: THREE.Vector3, end: THREE.Vector3) { if (kind === 'burst_coil' || kind === 'hot_swap') this.touches.shot(kind, c, from, end); else this.seals.lightShot(kind, from, end); }
  private lastStrikes: Strike[] = []; private lastBoss: BossKind = 'thiet_giac'; private floorAt: (x: number, z: number) => number = () => 0;
  /** Một nhịp của chiêu boss vừa nổ: rung màn hình tại vùng đánh. Hình do SkillArt vẽ. */
  private fireBoss(e: VucFx, t: number) { for (const s of this.lastStrikes) if (s.owner === -1 && !s.mark && Math.abs(s.fire - t) <= 0.2) this.fx.shake(s.shape.k === 'all' ? (e as any) : s.shape, s.shape.k === 'all' ? 1.5 : 0.6); }

  // ───────────── Mỗi khung ─────────────

  /** `alpha`: phần của nhịp luật đã trôi khi vẽ khung này (0…1), như camera. */
  update(m: VucDaMode, t: number, dt: number, chars: Character[], view: Character, alpha = 1) {
    this.alpha = alpha;
    if (this.warm > 0) {
      this.release(); this.warm = this.drawn && this.lit ? 0 : this.warm - 1;
      if (!this.warm) for (const o of [...this.shades, ...this.stash.filter((q) => !this.used(q))]) o.removeFromParent();
    }
    this.lastStrikes = m.strikes; this.lastBoss = m.boss?.kind ?? this.lastBoss; this.floorAt = (x, z) => m.floorAt(x, z);
    if (m.stage !== this.stage) this.enter(m);
    const wet = m.stage === 3, T = THEME[m.kind];
    this.rays.visible = this.dawn > 0; this.rays.material.opacity = this.dawn * 0.42;
    // Vạch báo. Đòn đánh thường của lính không vẽ (đã có động tác), trừ khi nhắm người đang xem
    const shown = m.strikes.filter((s) => s.shape.k !== 'all' && (!s.melee || (Math.hypot((s.shape as { x: number }).x - view.pos.x, (s.shape as { z: number }).z - view.pos.z) < 5)));
    while (this.tele.length < shown.length) this.newTele();
    this.tele.forEach((o, i) => { const s = shown[i]; if (!s) { o.root.visible = false; o.id = -1; return; } if (o.id !== s.id) o.bind(s); const k = s.shape as { x: number; z: number }; o.update(s, t, (wet ? 0.63 : Math.max(0, m.floorAt(k.x, k.z)) + 0.045) + (i % 12) * 0.002, T.hue); });
    this.updateDark(m, t); this.veils.update(t); this.breath.update(t, m.boss?.y ?? 0, this.warm > 0); this.updateMobs(m, t, dt); this.updateDevices(m, t, dt); this.updateBoss(m, t, dt); this.art.update(m, t, Math.min(dt, 0.1), { calm: this.fx.reduced?.() ?? false, warm: this.warm > 0, view: this.boss, ground: (x, z) => (m.stage === 3 ? 0.6 : Math.max(0, m.floorAt(x, z)) + 0.03), more: () => { this.drawFilm(m, t, Math.min(dt, 0.1)); this.making.update(this.art.brush, m.devices, t, { maker: m.boss, kind: m.boss?.kind ?? null, ground: (x, z) => this.floorAt(x, z), shake: (at, k) => this.fx.shake(at, k), sound: (look, beat, at) => this.fx.made?.(look, beat, at) }); this.drawSeals({ m, t, dt: Math.min(dt, 0.1), chars, view, ground: (x, z) => Math.max(0, m.floorAt(x, z)) + 0.03, mobAt: (id) => this.mobs.get(id) ?? null, jet: (from, to, thin) => this.breath.jet('ngo', from, to, t, Math.min(dt, 0.1), thin) }); } }); this.updateSmall(m, t, dt, chars, view);
    // Cổng, toa, hòm đạn (nước: xem `weather`)
    for (const g of this.gates) if (g.v.y > 0.03 || g.d.box.maxY < 0) poseGate(g.v, g.v.y + ((g.d.box.maxY < 0 ? 3.9 : 0) - g.v.y) * Math.min(1, dt * 2.2));
    // Trong phim Lật toa, chỉ ThietGiacView điều khiển vị trí và góc lật của toa.
    if (m.boss?.kind !== 'thiet_giac' || m.boss.state !== 'intro') {
      const k = m.cart, c = this.cart.root;
      c.visible = !!k;
      if (k) {
        const roll = k.went - this.rolled; this.rolled = k.went;
        c.rotation.set(0, k.yaw, 0);
        c.position.set(k.x, m.floorAt(k.x, k.z) + (k.moving ? Math.abs(Math.sin(t * 13)) * 0.012 : 0), k.z);
        if (Math.abs(roll) < 2) for (const a of this.cart.axles) a.rotation.x -= roll / 0.36;
      }
    }
    { const id = m.ammoSpots().findIndex((_, i) => m.ammoLeft(view, i) > 0), wait = id >= 0; setGlow(this.stick, wait ? 0.05 : 1.6 + Math.sin(t * 2.4) * 0.45, wait ? 0x5a6a5c : 0x7dff9a); }   // đang chờ nạp lại: đèn thùng tắt
    const env = this.sideEnv ??= { floorAt: (x, z) => m.floorAt(x, z), char: (id) => m.char(id) ?? undefined, using: (id) => { for (const s of m.slots.values()) if (s.use?.kind === 'side' && s.use.id === id) return true; return false; }, viewer: view.id };
    env.viewer = view.id; this.sides.update(m.side, t, dt, env); { const o = this.sideFx.eye; o.x = view.pos.x; o.y = view.pos.y + 1.5; o.z = view.pos.z; o.yaw = view.yaw; } this.sideFx.update(m.side, t, dt); this.heli.update(m, t, dt, m.byLadder(view), view.pos, this.fx.reduced?.() ?? false, (x, y, z) => this.breath.puff('dust', x, y, z, t, 1, 2.2, 1.5, 1.1));
    this.caves.update(dt); this.weather(m, dt);
    if (this.warm > 0) { this.group.add(...this.shades); this.force(); }
  }
  private used(o: THREE.Object3D) { for (const v of this.mobs.values()) if (v.root === o) return true; for (const d of this.devices.values()) if (d.v.root === o) return true; return this.boss?.root === o || this.sides.uses(o) || o === this.heli.root; }
  private lake = 1;
  /** Thứ bay, thùng đạn và nước theo thời tiết đang hiện: lúc đi giữa hai sân thì vật của cả hai sân đều hiện sẵn, không bật ra trước mắt. */
  private weather(m: VucDaMode, dt: number) {
    const a = yardAir.to === m.stage || yardAir.mixing ? yardAir : null, on = (s: number) => s === m.stage || !!a?.near(s) && gorgeOf(s) === gorgeOf(m.stage), g = a?.grain; this.air.show(g?.stage ?? m.stage, g?.fade ?? 1); this.air.update(dt);
    this.crates.forEach((o, i) => { o.visible = on(ROOMS[i].id); }); for (const p of this.pools) if (p.m) p.m.visible = on(p.s);
    // Nhà bơm: đang đi tới thì vẽ sẵn mức đầy (vào hẳn sân là đầy); mọi thay đổi khác dâng, rút dần chứ không nhảy
    const wet = on(3), want = m.march?.to === 3 ? 1 : m.water; this.lake = wet && this.water.visible ? this.lake + Math.max(-dt * 0.25, Math.min(dt * 0.25, want - this.lake)) : want;
    this.water.visible = wet && this.lake > 0.02; if (this.water.visible) setWater(this.water, 0.46 * this.lake, performance.now() / 1000);
  }
  /** Sang sân mới: chỉ để lại khe của sân đó. */
  private enter(m: VucDaMode) {
    const s = this.stage = m.stage, k = GORGES.indexOf(gorgeOf(s)); this.gorges.forEach((g, i) => { g.visible = i === k; });
    const q = room(s), o = toWorld(s, q.width / 2, q.depth / 2); this.pall.scale.set(q.width - 0.7, 1, q.depth - 0.5); this.pall.position.set(o.x, 0.03, o.z); this.rays.position.set(o.x, 0, o.z); this.marks.clear();
  }
  /** Đòn cả sân: màn tối đỏ dồn dập và các ô nấp sáng xanh sau vật chắn. */
  private updateDark(m: VucDaMode, t: number) {
    const s = m.strikes.find((q) => q.shape.k === 'all'), pm = this.pall.material; this.pall.visible = this.pads.visible = !!s; if (!s) return;
    const f = Math.min(1, (t - s.start) / Math.max(0.1, s.fire - s.start)); pm.color.setHex(t >= s.fire ? THEME[m.kind].hue : 0xff2a10); pm.opacity = t >= s.fire ? 0.16 * Math.max(0, 1 - (t - s.fire) / 0.6) : 0.08 + 0.24 * f + Math.sin(t * (6 + f * 8)) * 0.04;
    const key = `${m.stage}`; if (this.padAt !== key) { this.padAt = key; const M = new THREE.Matrix4(), out: { x: number; z: number }[] = []; for (const p of m.shelters()) if (out.length < 24 && out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.75)) { this.pads.setMatrixAt(out.length, M.makeTranslation(p.x, m.floorAt(p.x, p.z) + 0.05, p.z)); out.push(p); } this.pads.count = out.length; this.pads.instanceMatrix.needsUpdate = true; }
    (this.pads.material as THREE.MeshBasicMaterial).opacity = 0.42 + Math.sin(t * 7) * 0.16;
  }
  /** Vật riêng của phim ra mắt: dựng sẵn cùng boss, chỉ hiện trong phim. */
  private extras: Partial<Record<BossKind, THREE.Object3D>> = {}; private reel = new Reel(); private filming = false;
  /** Dựng những thứ phim của một boss cần (films/<boss>.ts). Gọi lại thì thay đồ cũ. */
  private cast(k: BossKind, f: BossFilm) {
    this.extras[k]?.removeFromParent(); delete this.extras[k];
    if (f.extra) { const o = this.extras[k] = f.extra(); o.visible = false; this.group.add(quiet(o)); }
  }
  /** Hiệu ứng riêng của phim ra mắt đang chiếu, vẽ cùng khung với dáng boss. */
  private drawFilm(m: VucDaMode, t: number, dt: number) {
    const b = m.boss, on = !!b && b.state === 'intro' && !!this.boss;
    if (this.filming && !on) for (const k of BOSS_IDS) { const o = this.extras[k]; if (o) o.visible = false; }
    this.filming = on;
    if (on) {
      const r = this.reel, k = b.kind, i = b.filmT, s = facing(k, i); r.kind = k; r.view = this.boss!; r.x = b.x; r.y = b.y; r.z = b.z; r.yaw = b.yaw; r.stage = m.stage; r.secs = talkSecs(k); r.calm = this.fx.reduced?.() ?? false; r.extra = this.extras[k] ?? null; r.names = m.host.chars.map((c) => c.name);
      r.floor = this.floorAt; r.shake = (v, at) => this.fx.shake(at ?? b, v); r.turn(i, s >= 0 && s < 1 ? s : -1, t, dt);
      FILMS[k].draw?.(this.art.brush, r);
    }
  }
  /** Miệng boss theo tiếng đang phát; null khi không kêu. Stage gán mỗi khung. */
  voice: Voice | null = null;
  private away = false;
  private updateBoss(m: VucDaMode, t: number, dt: number) {
    const b = m.boss, key = b ? `${b.kind}${b.born.toFixed(1)}${m.floor}` : '';
    if (!!b !== !!this.boss || (b && !this.bossKey.startsWith(b.kind)) || (b && key.slice(-2) !== this.bossKey.slice(-2))) { this.boss?.root.removeFromParent(); this.boss = b ? this.bosses[b.kind] : null; if (this.boss) { this.group.add(this.boss.root); freshen(this.boss); this.boss.root.visible = true; } this.bossKey = key; }
    if (!b || !this.boss) return;
    { const away = b.state === 'intro' && b.filmT < (FILMS[b.kind].from ?? -99); if (away !== this.away) { this.away = away; this.boss.root.visible = !away; } }   // phim chưa tới lúc boss hiện ra
    { const l = m.strikes.filter((s) => s.owner === -1 && s.shape.k === 'strip' && s.src === `${b.kind}:${b.action}`).map((s) => (s.shape as { len: number }).len); if (l.length) b.lanes = l; else if (b.state === 'warn' || b.state === 'track') b.lanes = []; }
    if (b.kind === 'hac_long_dia_tam') {
      const long = this.boss as HacLongView;
      // Đọc làn đã khoá của nhịp hiện tại. Luồng lửa vẽ liền từ hàm đến làn, không rải thêm hạt hộp.
      long.setLane(b, m.strikes, this.fx.reduced?.() ?? false);
      long.update(posed(b, b.filmT, t), t, Math.min(dt, 0.1), undefined, this.voice);
      return;
    }
    // Hổ ảnh: mỗi bóng chạy dọc dải của nó đúng lúc dải đó nổ
    if (b.kind === 'dan') (this.boss as DanView).setRuns(b.ghosts.length ? this.runs(m, t) : []);
    const x = this.boss.root.position.x, z = this.boss.root.position.z; this.boss.update(posed(b, b.filmT, t), t, Math.min(dt, 0.1), this.floorAt, this.voice);
    const v = Math.hypot(b.x - x, b.z - z) / Math.max(dt, 1e-3);
    // Cú phóng trong phim ra mắt chỉ dời hình, boss không chạy: khỏi rải hạt dưới bụng.
    if (b.state !== 'intro' && v > 6 && v < 60 && Math.random() < dt * 40) { this.breath.puff('dust', b.x, b.y + 0.3, b.z, t, 2, 1.8, 1.1, 0.8); }
    // Luồng phun từ miệng: khói lửa mềm chảy dọc đường xuống vùng đánh, càng xa càng loe
    if (b.state === 'active' && this.boss.mouth && b.kind === 'ti_snake') {
      const s = m.strikes.find((o) => o.owner === -1 && !o.mark && t >= o.fire && o.shape.k === 'strip')?.shape;
      if (s?.k === 'strip' && s.len > 9) { this.boss.mouth(_q); const d = s.len * (0.4 + Math.random() * 0.55); this.breath.jet(b.kind, _q, _n.set(s.x - Math.sin(s.yaw) * d, b.y + 0.3, s.z - Math.cos(s.yaw) * d), t, Math.min(dt, 0.1), this.fx.reduced?.() ?? false); }
    }
  }
  private runAt = new Map<number, { fire: number; len: number }>();
  /** Ba bóng của Hổ ảnh đã lao được bao xa; dải đã hết thì bóng của nó ở cuối đường. */
  private runs(m: VucDaMode, t: number): number[] {
    for (const [id, r] of this.runAt) if (t - r.fire > 5 || r.fire - t > 9) this.runAt.delete(id);
    for (const s of m.strikes) if (s.src === 'dan:C' && s.shape.k === 'strip') this.runAt.set(s.id, { fire: s.fire, len: s.shape.len });
    return [...this.runAt].sort((a, b) => a[0] - b[0]).map(([, r]) => Math.min(r.len, Math.max(0, t - r.fire) * SHADE_RUN));
  }
  /** Vòng nhiệm vụ, vách chắn, thùng rơi, vùng bảo vật, bóng dụ, khiên, dấu chỉ điểm. */
  private updateSmall(m: VucDaMode, t: number, dt: number, chars: Character[], view: Character) {
    const k = m.task, ring = !!k && (k.kind === 'circle' || k.kind === 'guard' || k.kind === 'cart') && k.got < k.need && m.phase === 'wave'; this.zone.visible = this.zoneFill.visible = ring;
    if (k && ring) { const hex = k.foe ? 0xff4a3a : k.on ? 0x4ade6a : 0xffb224; for (const o of [this.zone, this.zoneFill]) { o.position.set(k.x, k.y + 0.035, k.z); o.scale.set(k.r, 1, k.r); o.material.color.setHex(hex); } this.zone.material.opacity = 0.65 + Math.sin(t * 5) * 0.25; this.zoneFill.material.opacity = 0.05 + 0.14 * (k.got / k.need); }
    // Chỗ đứng dụ đòn của chính người đang nhìn: vòng xanh nhấp nháy, vùng đánh khoá thì tắt để người ta né
    const g = ring ? null : lureSpot(m, view);
    if (g) { this.zone.visible = this.zoneFill.visible = true; for (const o of [this.zone, this.zoneFill]) { o.position.set(g.x, g.y + 0.035, g.z); o.scale.set(1.3, 1, 1.3); o.material.color.setHex(0x4fe0b8); } this.zone.material.opacity = 0.75 + Math.sin(t * 6) * 0.25; this.zoneFill.material.opacity = 0.22; }
    const seen = new Set<number>();
    for (const b of m.barriers) { seen.add(b.id); let o = this.walls.get(b.id); if (!o) { o = wallMesh(MOBS[b.look]?.boss ?? 'suu', b.w, b.h); this.group.add(o); this.walls.set(b.id, o); o.position.set(b.x, m.floorAt(b.x, b.z), b.z); o.rotation.y = b.yaw; o.scale.y = 0.05; } o.scale.y = Math.min(1, o.scale.y + dt * 5, Math.max(0.02, (b.until - t) * 4)); }
    for (const [id, o] of this.walls) if (!seen.has(id)) { this.walls.delete(id); o.removeFromParent(); o.geometry.dispose(); }
    { const c = m.crate; this.drop.visible = !!c && !c.taken.includes(view.id); if (c) { this.drop.position.set(c.x, c.y + 0.06 + Math.sin(t * 2) * 0.03, c.z); this.drop.rotation.y = t * 0.6; setGlow(this.dropLamp, 1.7 + Math.sin(t * 6) * 0.7); } }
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
      v.left = o.state === 'leave'; this.poseMob(v, o, m, t, dt);
      if (sp > 0.8 && !MOBS[o.kind].fly) this.caves.step(o.id, v.x, v.z, vx, vz, MOBS[o.kind].size === 'elite');
    }
    for (const [id, v] of this.mobs) if (!live.has(id)) { this.mobs.delete(id); if (v.left) { this.giveMob(v); continue; } v.fall = t; this.dying.push(v); }
    this.dying = this.dying.filter((v) => {
      const q = t - v.fall, S = MOBS[v.kind], F = v.def.down, secs = F?.secs ?? 0.7, down = secs + (F?.lie ?? 0.1); if (q >= down + 0.7 || q < 0) { this.giveMob(v); return false; }
      const k = Math.min(1, q / secs), low = Math.min(1, k / (F?.hit ?? 1)); v.def.animate(v.nodes, F ? Object.assign(v.last, { t, dead: k }) : { t, seed: v.seed, speed: 0, gait: v.gait, wind: 0, swing: 0, strike: 0, stun: 0, dead: k }, v.glow); setGlow(v.glow, Math.max(0, 1 - q / 0.44));
      v.root.position.set(v.x, v.y + S.fly * (1 - low * low) - Math.max(0, q - down) * S.height * 0.8, v.z); return true;
    });
  }
  private pose: MobPose = { t: 0, seed: 0, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, stun: 0, dead: 0 };
  private poseMob(v: MobView, o: Mob, m: VucDaMode, t: number, dt: number) {
    const S = MOBS[o.kind], p = this.pose;
    v.gait += (dt * v.speed) / (v.def.stride ?? (S.size === 'small' ? 1.1 : S.size === 'mid' ? 1.7 : 2.2));
    const sink = o.state === 'leave' ? Math.min(1, Math.max(0, (t - o.at) / Math.max(0.1, o.until - o.at))) : 0;
    // Loài có cú gục riêng thì quỵ xuống (phần đầu của cú gục) trong lúc rút
    p.t = t; p.seed = o.seed; p.speed = v.speed; p.gait = v.gait; p.dead = v.def.down ? 0.36 * Math.min(1, sink * 2.5) : 0; attackPose(p, o, t, RULES.melee[S.size][2]);
    setGlow(v.glow, t < (this.marks.get(o.id) ?? 0) ? 3 + Math.sin(t * 12) : p.wind > 0 ? 1.5 + p.wind * 1.7 + Math.sin(t * 24) * 0.3 : p.stun > 0 ? 0.3 : 1.2);
    v.def.animate(v.nodes, p, v.glow); Object.assign(v.last, p);
    v.root.position.set(v.x, v.y + S.fly * (1 - sink) - sink * (S.height + 0.3), v.z); v.root.rotation.y = v.yaw; void m;
  }
  private updateDevices(m: VucDaMode, t: number, dt: number) {
    const live = new Set<number>();
    for (const d of m.devices) {
      live.add(d.id); let o = this.devices.get(d.id);
      if (o && o.look !== d.look) { this.shelve(d.id, o); o = undefined; }
      if (!o) { const v = this.shelf.get(d.look)?.pop() ?? deviceView(d.look); this.group.add(v.root); v.root.visible = true; v.root.rotation.y = this.facing(m, d); this.devices.set(d.id, o = { look: d.look, v }); }
      let user = d.state === 'held' ? d.user : -1; for (const [id, s] of m.slots) if (s.use?.kind === 'machine' && s.use.id === d.id) user = id;
      o.v.update(user === d.user ? d : { ...d, user }, t, dt, m.boss);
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
