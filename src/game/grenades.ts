import * as THREE from 'three';
import type { AABB, Vec3 } from '../world/collision';
import { GRENADE_RULES, heReady, integrateGrenade, R } from './grenadePhysics';

export { GRENADE_RULES, integrateGrenade, simulateGrenade, throwOrigin } from './grenadePhysics';
import type { Character } from './character';
import { weaponObject } from './meshes';
import { decoyGun, WEAPONS, type GrenadeId, type WeaponId } from './weapons';

export interface Projectile {
  type: GrenadeId; owner: Character; pos: THREE.Vector3; vel: THREE.Vector3; mesh: THREE.Object3D; age: number; done: boolean;
  /** Đã chạm đất / mặt phẳng ít nhất một lần (chạm tường không tính): lựu nổ chỉ nổ sau đó. */
  grounded: boolean;
  /** Lựu mồi: súng sẽ giả tiếng (chốt lúc ném) và đã ném trúng ai chưa (mỗi quả chỉ tính một lần). */
  gun?: WeaponId; hit?: boolean;
}
/** Lựu mồi đang nằm trên đất phát tiếng súng giả. */
export interface Decoy { pos: THREE.Vector3; owner: Character; gun: WeaponId; start: number; end: number; mesh: THREE.Object3D; nextShot: number; left: number; lastShot: number }
export interface SmokeCloud { pos: THREE.Vector3; start: number; end: number; mesh: THREE.InstancedMesh; mat: THREE.MeshLambertMaterial; puffs: { o: THREE.Vector3; s: number }[];
  /** Bán kính khói che (m). */ radius: number;
  /** Từ tâm khói tới điểm b: đi được bao xa trước khi gặp vật cản (khói không xuyên tường). Bỏ trống: khói cầu như lựu khói. */ clip?: (core: THREE.Vector3, b: THREE.Vector3) => number }
export interface FireArea { pos: THREE.Vector3; start: number; end: number; owner: Character; mesh: THREE.InstancedMesh; seeds: { x: number; z: number; s: number; p: number }[]; nextSound: number }

export interface GrenadeEvents {
  detonate(type: GrenadeId, pos: THREE.Vector3, owner: Character, fizzled: boolean): void;
  bounce(pos: THREE.Vector3): void;
  smokePop(pos: THREE.Vector3): void;
  fireSound(pos: THREE.Vector3): void;
  /** Lựu mồi bắn giả một phát. */
  decoyShot(pos: THREE.Vector3, owner: Character, gun: WeaponId): void;
}

/** Tâm khối khói cao chừng này (m) so với mặt đất. */
const SMOKE_CORE = 1.6;
const puffGeo = new THREE.IcosahedronGeometry(1, 3); // tròn mịn → khói mềm
const flameGeo = new THREE.ConeGeometry(0.35, 1, 5);
flameGeo.translate(0, 0.5, 0);
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

/** Lựu đạn: bay có trọng lực, nảy khi va chạm; khói và lửa tồn tại theo thời gian. */
export class Grenades {
  projectiles: Projectile[] = [];
  smokes: SmokeCloud[] = [];
  fires: FireArea[] = [];
  decoys: Decoy[] = [];

  constructor(private scene: THREE.Scene, private ev: GrenadeEvents) {}

  throw(owner: Character, type: GrenadeId, origin: THREE.Vector3, vel: THREE.Vector3) {
    const mesh = weaponObject(type);
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.projectiles.push({ type, owner, pos: origin.clone(), vel: vel.clone(), mesh, age: 0, done: false, grounded: false, gun: type === 'luuMoi' ? decoyGun(owner) : undefined });
  }

  /** Tạo tạm khói (cả dạng đục lẫn mờ) và lửa để biên dịch shader trước. */
  prewarm(owner: Character) {
    const far = new THREE.Vector3(0, -200, 0);
    this.spawnSmoke(far, 0);
    this.spawnSmoke(far, 0);
    const s = this.smokes[this.smokes.length - 1];
    s.mat.transparent = true; s.mat.depthWrite = false;
    this.spawnFire(far, owner, 0);
    for (const x of [...this.smokes, ...this.fires]) x.mesh.count = 1;
  }

  /**
   * Như `prewarm` nhưng trả lưới tạm (đã thêm vào cảnh, không vào danh sách khói / lửa) để biên dịch đúng biến thể của
   * map vừa tải (đèn, sương, thế hệ bóng CSM_GEN). Người gọi gỡ khỏi cảnh sau khi biên dịch.
   */
  warmMeshes(owner: Character): THREE.InstancedMesh[] {
    const ns = this.smokes.length, nf = this.fires.length;
    this.prewarm(owner);
    return [...this.smokes.splice(ns), ...this.fires.splice(nf)].map((x) => x.mesh);
  }

  clear() {
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const s of this.smokes) this.scene.remove(s.mesh);
    for (const f of this.fires) this.scene.remove(f.mesh);
    for (const d of this.decoys) this.scene.remove(d.mesh);
    this.decoys = [];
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
      if (landed) p.grounded = true;
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.x += dt * Math.hypot(p.vel.x, p.vel.z) * 3;

      const speed = p.vel.length();
      if (p.type === 'luuNo' ? heReady(p.age, p.grounded) : p.type === 'luuChop' && p.age >= G.fuse) this.detonate(p, time);
      else if (p.type === 'luuKhoi' && p.age > 0.8 && speed < 0.3) this.detonate(p, time);
      else if (p.type === 'luuMoi' && p.age > 0.8 && speed < 0.3) this.startDecoy(p, time);
      else if (p.type === 'luuChay' && landed && p.age > 0.05) this.detonate(p, time);
      else if (p.type === 'luuChay' && p.age > G.molotovAirTime) { p.done = true; this.ev.detonate('luuChay', p.pos, p.owner, true); }
      else if (p.age > 12) p.done = true;
    }
    for (const p of this.projectiles) if (p.done && p.type !== 'luuMoi') this.scene.remove(p.mesh);
    this.projectiles = this.projectiles.filter((p) => !p.done);

    // Hết hạn
    for (const s of this.smokes) if (time > s.end) this.scene.remove(s.mesh);
    this.smokes = this.smokes.filter((s) => time <= s.end);
    for (const f of this.fires) if (time > f.end) this.scene.remove(f.mesh);
    this.fires = this.fires.filter((f) => time <= f.end);
    for (const f of this.fires) if (time > f.nextSound) { f.nextSound = time + 0.25 + Math.random() * 0.2; this.ev.fireSound(f.pos); }
    this.updateDecoys(time);
  }

  /** Lựu mồi nằm yên: giữ hình quả lựu trên đất, bắt đầu bắn giả sau một nhịp ngắn. */
  private startDecoy(p: Projectile, time: number) {
    p.done = true;
    p.mesh.rotation.set(0, p.mesh.rotation.y, Math.PI / 2);   // nằm nghiêng trên đất
    this.decoys.push({ pos: p.pos.clone(), owner: p.owner, gun: p.gun ?? decoyGun(p.owner), start: time, end: time + GRENADE_RULES.decoyDuration, mesh: p.mesh, nextShot: time + 0.4, left: 0, lastShot: -Infinity });
  }

  /** Lựu mồi bắn theo loạt như người thật: súng tự động 2–5 viên đúng nhịp bắn, súng bắn từng phát 1–2 viên; hết giờ thì nổ nhỏ. */
  private updateDecoys(time: number) {
    const G = GRENADE_RULES;
    for (const d of this.decoys) {
      if (time >= d.end) {
        this.scene.remove(d.mesh);
        this.ev.detonate('luuMoi', d.pos, d.owner, false);
        continue;
      }
      if (time < d.nextShot) continue;
      const def = WEAPONS[d.gun];
      if (d.left <= 0) {
        const [a, b] = def.automatic ? G.decoyBurst : [1, 2];
        d.left = a + Math.floor(Math.random() * (b - a + 1));
      }
      d.left--;
      d.lastShot = time;
      this.ev.decoyShot(d.pos, d.owner, d.gun);
      const step = Math.max(60 / def.rpm, def.automatic ? 0 : 0.35);
      d.nextShot = time + (d.left > 0 ? step : G.decoyGap[0] + Math.random() * (G.decoyGap[1] - G.decoyGap[0]));
    }
    this.decoys = this.decoys.filter((d) => time < d.end);
  }

  /** Lựu mồi đang bắn gần điểm này (trong `radius` m, phát cuối chưa quá `within` giây) — để át tiếng bước chân, gỡ bom. */
  decoyNear(x: number, z: number, time: number, radius = GRENADE_RULES.decoyMaskRadius, within = 0.6): boolean {
    return this.decoys.some((d) => time - d.lastShot < within && Math.hypot(d.pos.x - x, d.pos.z - z) < radius);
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

  /** Khói tức thì tại một chỗ (Đại Dịch: Hắc Vụ phun sương), tắt sau `duration` giây. */
  smokeAt(pos: THREE.Vector3, time: number, duration: number, color = 0x565c62, radius: number = GRENADE_RULES.smokeRadius, clip?: SmokeCloud['clip']) {
    this.spawnSmoke(pos, time);
    const s = this.smokes[this.smokes.length - 1];
    s.radius = radius;
    s.clip = clip;
    // Cuộn khói nằm trong bán kính, không tràn qua vật cản
    const core = new THREE.Vector3(pos.x, pos.y + SMOKE_CORE, pos.z), k = radius / GRENADE_RULES.smokeRadius;
    for (const pf of s.puffs) {
      pf.o.x *= k; pf.o.z *= k; pf.s *= Math.min(1, k);
      if (!clip) continue;
      const d = _p.copy(pf.o).setY(pf.o.y - SMOKE_CORE), l = d.length() || 1, free = clip(core, _s.copy(core).add(d));
      if (free < l + pf.s * 0.6) { d.multiplyScalar(Math.max(0, free - pf.s * 0.6) / l); pf.o.set(d.x, d.y + SMOKE_CORE, d.z); }
    }
    s.pos.y = pos.y;
    s.start = time - 0.9;                 // bung nhanh hơn lựu khói
    s.end = time + duration;
    s.mat.color.setHex(color);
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
    this.smokes.push({ pos: new THREE.Vector3(pos.x, Math.max(0, pos.y - R), pos.z), start: time, end: time + GRENADE_RULES.smokeDuration, mesh, mat, puffs, radius: GRENADE_RULES.smokeRadius });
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
      const r = s.radius * (0.3 + 0.7 * grow) * (fade > 0.3 ? 1 : fade / 0.3);
      if (r < 0.8) continue;
      // Khối khói xấp xỉ bằng hình cầu, tâm cao 1,6 m
      const cx = s.pos.x, cy = s.pos.y + SMOKE_CORE, cz = s.pos.z;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const len2 = dx * dx + dy * dy + dz * dz || 1;
      let t = ((cx - a.x) * dx + (cy - a.y) * dy + (cz - a.z) * dz) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = a.x + dx * t - cx, py = (a.y + dy * t - cy) * 1.3, pz = a.z + dz * t - cz;
      if (px * px + py * py + pz * pz >= r * r) continue;
      if (!s.clip) return true;
      // Khói bị chặn sau vật cản: chỉ che khi chỗ tia đi qua thông với tâm khói
      const core = _p.set(cx, cy, cz), at = _s.set(a.x + dx * t, a.y + dy * t, a.z + dz * t);
      if (s.clip(core, at) >= core.distanceTo(at) - 0.05) return true;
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
