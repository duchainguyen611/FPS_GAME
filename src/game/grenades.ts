import * as THREE from 'three';
import type { AABB, Vec3 } from '../world/collision';
import type { Character } from './character';
import { merged, weaponParts } from './meshes';
import type { GrenadeId } from './weapons';

export const GRENADE_RULES = {
  gravity: 9,
  fuse: 1.6,            // lựu nổ, lựu chớp
  smokeDuration: 18,
  smokeRadius: 3.6,
  fireDuration: 7,
  fireRadius: 3,
  fireDps: 40,
  heDamage: 98,
  heRadius: 9,
  molotovAirTime: 2.2,  // bay quá lâu thì nổ trên không, không cháy
};

const R = 0.06;

export interface Projectile { type: GrenadeId; owner: Character; pos: THREE.Vector3; vel: THREE.Vector3; mesh: THREE.Mesh; age: number; done: boolean }
export interface SmokeCloud { pos: THREE.Vector3; start: number; end: number; mesh: THREE.InstancedMesh; mat: THREE.MeshLambertMaterial; puffs: { o: THREE.Vector3; s: number }[] }
export interface FireArea { pos: THREE.Vector3; start: number; end: number; owner: Character; mesh: THREE.InstancedMesh; seeds: { x: number; z: number; s: number; p: number }[]; nextSound: number }

export interface GrenadeEvents {
  detonate(type: GrenadeId, pos: THREE.Vector3, owner: Character, fizzled: boolean): void;
  bounce(pos: THREE.Vector3): void;
  smokePop(pos: THREE.Vector3): void;
  fireSound(pos: THREE.Vector3): void;
}

const puffGeo = new THREE.IcosahedronGeometry(1, 3); // tròn mịn → khói mềm
const flameGeo = new THREE.ConeGeometry(0.35, 1, 5);
flameGeo.translate(0, 0.5, 0);
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

/** Lưới chia ô cho các hộp va chạm: mỗi lần kiểm tra chỉ xét vài hộp gần đó. */
interface BoxGrid { cells: AABB[][]; minX: number; minZ: number; nx: number; nz: number; top: number; all: AABB[] }
const GRID_CELL = 4;
const grids = new WeakMap<AABB[], BoxGrid>();

function gridOf(boxes: AABB[]): BoxGrid {
  let g = grids.get(boxes);
  if (g && g.all.length === boxes.length) return g;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity, top = 0;
  for (const b of boxes) { minX = Math.min(minX, b.minX); minZ = Math.min(minZ, b.minZ); maxX = Math.max(maxX, b.maxX); maxZ = Math.max(maxZ, b.maxZ); top = Math.max(top, b.maxY); }
  if (!boxes.length) { minX = minZ = 0; maxX = maxZ = 1; }
  const nx = Math.max(1, Math.ceil((maxX - minX) / GRID_CELL)), nz = Math.max(1, Math.ceil((maxZ - minZ) / GRID_CELL));
  const cells: AABB[][] = Array.from({ length: nx * nz }, () => []);
  for (const b of boxes) {
    const c0 = Math.max(0, Math.floor((b.minX - R - minX) / GRID_CELL)), c1 = Math.min(nx - 1, Math.floor((b.maxX + R - minX) / GRID_CELL));
    const r0 = Math.max(0, Math.floor((b.minZ - R - minZ) / GRID_CELL)), r1 = Math.min(nz - 1, Math.floor((b.maxZ + R - minZ) / GRID_CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) cells[r * nx + c].push(b);
  }
  g = { cells, minX, minZ, nx, nz, top, all: boxes };
  grids.set(boxes, g);
  return g;
}

function hitsBox(boxes: AABB[], p: Vec3): AABB | null {
  const g = gridOf(boxes);
  if (p.y - R > g.top) return null;
  const c = Math.floor((p.x - g.minX) / GRID_CELL), r = Math.floor((p.z - g.minZ) / GRID_CELL);
  if (c < 0 || r < 0 || c >= g.nx || r >= g.nz) return null;
  for (const b of g.cells[r * g.nx + c]) {
    if (p.x + R > b.minX && p.x - R < b.maxX && p.y + R > b.minY && p.y - R < b.maxY && p.z + R > b.minZ && p.z - R < b.maxZ) return b;
  }
  return null;
}

/**
 * Một bước vật lý của lựu (3 bước con): trọng lực, nảy khi chạm tường/đất.
 * Dùng chung cho lựu thật và cho bot tính trước đường ném.
 */
export function integrateGrenade(pos: Vec3, vel: Vec3, dt: number, boxes: AABB[]): { landed: boolean; bounce: number } {
  const G = GRENADE_RULES;
  let landed = false, bounce = 0;
  const steps = 3;
  const h = dt / steps;
  for (let k = 0; k < steps; k++) {
    vel.y -= G.gravity * h;
    pos.x += vel.x * h;
    if (hitsBox(boxes, pos)) { pos.x -= vel.x * h; bounce = Math.max(bounce, Math.abs(vel.x)); vel.x *= -0.45; vel.z *= 0.8; vel.y *= 0.8; }
    pos.z += vel.z * h;
    if (hitsBox(boxes, pos)) { pos.z -= vel.z * h; bounce = Math.max(bounce, Math.abs(vel.z)); vel.z *= -0.45; vel.x *= 0.8; vel.y *= 0.8; }
    pos.y += vel.y * h;
    const box = hitsBox(boxes, pos);
    if (pos.y < R || box) {
      const down = vel.y < 0;
      if (box) pos.y -= vel.y * h; else pos.y = R;
      if (down) landed = true;
      if (Math.abs(vel.y) > 1.5) bounce = Math.max(bounce, Math.abs(vel.y));
      vel.y *= down ? -0.3 : -0.2;
      vel.x *= 0.65; vel.z *= 0.65;
      if (Math.abs(vel.y) < 0.6) vel.y = 0;
    }
  }
  return { landed, bounce };
}

/**
 * Mô phỏng trước một quả lựu (đúng như lựu thật, bước 1/60 s): trả về điểm nổ / bung khói / bén lửa,
 * hoặc null nếu lựu cháy nổ trên không.
 */
export function simulateGrenade(type: GrenadeId, origin: Vec3, vel: Vec3, boxes: AABB[], maxTime = 5): { pos: Vec3; time: number } | null {
  const G = GRENADE_RULES;
  const pos = { x: origin.x, y: origin.y, z: origin.z };
  const v = { x: vel.x, y: vel.y, z: vel.z };
  const dt = 1 / 60;
  for (let age = dt; age <= maxTime; age += dt) {
    const r = integrateGrenade(pos, v, dt, boxes);
    const speed = Math.hypot(v.x, v.y, v.z);
    if ((type === 'luuNo' || type === 'luuChop') && age >= G.fuse) return { pos, time: age };
    if (type === 'luuKhoi' && age > 0.8 && speed < 0.3) return { pos, time: age };
    if (type === 'luuChay' && r.landed && age > 0.05) return { pos, time: age };
    if (type === 'luuChay' && age > G.molotovAirTime) return null;
  }
  return type === 'luuKhoi' ? { pos, time: maxTime } : null;
}

/** Lựu đạn: bay có trọng lực, nảy khi va chạm; khói và lửa tồn tại theo thời gian. */
export class Grenades {
  projectiles: Projectile[] = [];
  smokes: SmokeCloud[] = [];
  fires: FireArea[] = [];

  constructor(private scene: THREE.Scene, private ev: GrenadeEvents) {}

  throw(owner: Character, type: GrenadeId, origin: THREE.Vector3, vel: THREE.Vector3) {
    const mesh = merged(weaponParts(type));
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.projectiles.push({ type, owner, pos: origin.clone(), vel: vel.clone(), mesh, age: 0, done: false });
  }

  /** Tạo tạm khói (cả dạng đục lẫn mờ) và lửa để biên dịch shader trước. */
  prewarm(owner: Character) {
    const far = new THREE.Vector3(0, -200, 0);
    this.spawnSmoke(far, 0);
    this.spawnSmoke(far, 0);
    const s = this.smokes[1];
    s.mat.transparent = true; s.mat.depthWrite = false;
    this.spawnFire(far, owner, 0);
    for (const x of [...this.smokes, ...this.fires]) x.mesh.count = 1;
  }

  clear() {
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const s of this.smokes) this.scene.remove(s.mesh);
    for (const f of this.fires) this.scene.remove(f.mesh);
    this.projectiles = [];
    this.smokes = [];
    this.fires = [];
  }

  update(dt: number, time: number, boxes: AABB[]) {
    const G = GRENADE_RULES;
    for (const p of this.projectiles) {
      p.age += dt;
      const r = integrateGrenade(p.pos, p.vel, dt, boxes);
      if (r.bounce > 2) this.ev.bounce(p.pos);
      const landed = r.landed;
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.x += dt * Math.hypot(p.vel.x, p.vel.z) * 3;

      const speed = p.vel.length();
      if ((p.type === 'luuNo' || p.type === 'luuChop') && p.age >= G.fuse) this.detonate(p, time);
      else if (p.type === 'luuKhoi' && p.age > 0.8 && speed < 0.3) this.detonate(p, time);
      else if (p.type === 'luuChay' && landed && p.age > 0.05) this.detonate(p, time);
      else if (p.type === 'luuChay' && p.age > G.molotovAirTime) { p.done = true; this.ev.detonate('luuChay', p.pos, p.owner, true); }
      else if (p.age > 12) p.done = true;
    }
    for (const p of this.projectiles) if (p.done) this.scene.remove(p.mesh);
    this.projectiles = this.projectiles.filter((p) => !p.done);

    // Hết hạn
    for (const s of this.smokes) if (time > s.end) this.scene.remove(s.mesh);
    this.smokes = this.smokes.filter((s) => time <= s.end);
    for (const f of this.fires) if (time > f.end) this.scene.remove(f.mesh);
    this.fires = this.fires.filter((f) => time <= f.end);
    for (const f of this.fires) if (time > f.nextSound) { f.nextSound = time + 0.25 + Math.random() * 0.2; this.ev.fireSound(f.pos); }
  }

  private detonate(p: Projectile, time: number) {
    p.done = true;
    if (p.type === 'luuKhoi') {
      this.spawnSmoke(p.pos, time);
      this.ev.smokePop(p.pos);
      // Khói dập lửa
      for (const f of this.fires) if (f.pos.distanceTo(p.pos) < GRENADE_RULES.fireRadius + GRENADE_RULES.smokeRadius) f.end = Math.min(f.end, time + 0.3);
    } else if (p.type === 'luuChay') {
      // Rơi vào khói thì tắt
      if (this.smokes.some((s) => s.pos.distanceTo(p.pos) < GRENADE_RULES.smokeRadius)) { this.ev.detonate('luuChay', p.pos, p.owner, true); return; }
      this.spawnFire(p.pos, p.owner, time);
    }
    this.ev.detonate(p.type, p.pos, p.owner, false);
  }

  private spawnSmoke(pos: THREE.Vector3, time: number) {
    const N = 34;
    const mat = new THREE.MeshLambertMaterial({ color: 0xc4c6c8, transparent: false });
    const mesh = new THREE.InstancedMesh(puffGeo, mat, N);
    mesh.frustumCulled = false;
    const puffs: { o: THREE.Vector3; s: number }[] = [];
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 2.6;
      puffs.push({ o: new THREE.Vector3(Math.cos(a) * r, 0.4 + Math.random() * 2.6, Math.sin(a) * r), s: 1.0 + Math.random() * 0.9 });
      mesh.setColorAt(i, _c.setScalar(0.82 + Math.random() * 0.18));
    }
    this.scene.add(mesh);
    this.smokes.push({ pos: new THREE.Vector3(pos.x, Math.max(0, pos.y - R), pos.z), start: time, end: time + GRENADE_RULES.smokeDuration, mesh, mat, puffs });
  }

  private spawnFire(pos: THREE.Vector3, owner: Character, time: number) {
    const N = 26;
    const mesh = new THREE.InstancedMesh(flameGeo, flameMat, N);
    mesh.frustumCulled = false;
    const seeds = [];
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * GRENADE_RULES.fireRadius * 0.9;
      seeds.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.6 + Math.random() * 0.8, p: Math.random() * 10 });
      mesh.setColorAt(i, _c.set(i % 3 === 0 ? 0xffd040 : i % 3 === 1 ? 0xff7a1a : 0xe8401a));
    }
    this.scene.add(mesh);
    this.fires.push({ pos: new THREE.Vector3(pos.x, Math.max(0, pos.y - R), pos.z), start: time, end: time + GRENADE_RULES.fireDuration, owner, mesh, seeds, nextSound: time });
  }

  /** Hoạt ảnh khói (nở ra rồi tan) và lửa (lập lòe). */
  animate(time: number) {
    for (const s of this.smokes) {
      const grow = Math.min(1, (time - s.start) / 1.2);
      const fade = Math.min(1, (s.end - time) / 2.5);
      const scale = (0.3 + 0.7 * Math.sqrt(grow)) * (0.6 + 0.4 * fade);
      if (fade < 1 && !s.mat.transparent) { s.mat.transparent = true; s.mat.depthWrite = false; s.mat.needsUpdate = true; }
      s.mat.opacity = fade;
      s.puffs.forEach((pf, i) => {
        _p.set(s.pos.x + pf.o.x * scale, s.pos.y + pf.o.y * (0.4 + 0.6 * grow), s.pos.z + pf.o.z * scale);
        _p.y += Math.sin(time * 0.4 + i) * 0.1;
        _s.setScalar(pf.s * scale);
        s.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      });
      s.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const f of this.fires) {
      const life = Math.min(1, (time - f.start) / 0.3) * Math.min(1, (f.end - time) / 0.8);
      f.seeds.forEach((sd, i) => {
        const flick = 0.7 + 0.3 * Math.sin(time * 14 + sd.p) + 0.15 * Math.sin(time * 23 + sd.p * 3);
        _p.set(f.pos.x + sd.x, f.pos.y, f.pos.z + sd.z);
        _s.set(sd.s * 0.9 * life, sd.s * flick * 1.3 * life, sd.s * 0.9 * life);
        f.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      });
      f.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Đoạn thẳng a→b có bị khói che không. */
  smokeBlocks(a: Vec3, b: Vec3, time: number): boolean {
    for (const s of this.smokes) {
      const grow = Math.min(1, (time - s.start) / 1.2);
      const fade = Math.min(1, (s.end - time) / 2.5);
      const r = GRENADE_RULES.smokeRadius * (0.3 + 0.7 * grow) * (fade > 0.3 ? 1 : fade / 0.3);
      if (r < 0.8) continue;
      // Khối khói xấp xỉ bằng hình cầu, tâm cao 1,6 m
      const cx = s.pos.x, cy = s.pos.y + 1.6, cz = s.pos.z;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const len2 = dx * dx + dy * dy + dz * dz || 1;
      let t = ((cx - a.x) * dx + (cy - a.y) * dy + (cz - a.z) * dz) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = a.x + dx * t - cx, py = (a.y + dy * t - cy) * 1.3, pz = a.z + dz * t - cz;
      if (px * px + py * py + pz * pz < r * r) return true;
    }
    return false;
  }

  /** Vùng lửa đang cháy tại điểm (chân nhân vật). */
  fireAt(x: number, y: number, z: number): FireArea | null {
    for (const f of this.fires) {
      if (Math.abs(y - f.pos.y) > 1.2) continue;
      if (Math.hypot(x - f.pos.x, z - f.pos.z) < GRENADE_RULES.fireRadius) return f;
    }
    return null;
  }
}
