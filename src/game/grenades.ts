import * as THREE from 'three';
import { supportBelow, type AABB, type Vec3 } from '../world/collision';
import { GRENADE_RULES, heReady, integrateGrenade, R } from './grenadePhysics';

export { GRENADE_RULES, integrateGrenade, simulateGrenade, throwOrigin } from './grenadePhysics';
import type { Character } from './character';
import type { Blasts } from './blastFx';
import type { GasFx } from './gasFx';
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
/** Một cụm trong khối khói: lệch tâm, bán kính, sắc, hạt giống. */
interface SmokePuff { o: THREE.Vector3; s: number; tint: number; seed: number; small: boolean }
export interface SmokeCloud { pos: THREE.Vector3; start: number; end: number; puffs: SmokePuff[]; color: THREE.Color;
  /** Nắng chiếu tới 8 góc hộp quanh khối khói (0 / 1); cụm khói nội suy giữa các góc nên ranh nắng – râm chuyển êm. */ sun: number[] | null;
  /** Bán kính khói che (m). */ radius: number;
  /** Từ tâm khói tới điểm b: đi được bao xa trước khi gặp vật cản (khói không xuyên tường). Bỏ trống: khói cầu như lựu khói. */ clip?: (core: THREE.Vector3, b: THREE.Vector3) => number }
export interface FireArea { pos: THREE.Vector3; start: number; end: number; owner: Character; seeds: { x: number; y: number; z: number; s: number; p: number; k: number }[]; nextSound: number }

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
/** Hình khói của lựu khói: cụm to ở trong giữ khối đặc, cụm nhỏ ở vỏ cho viền cuộn. Cỡ khớp với vùng che tầm nhìn (`smokeBlocks`); `fade`: giây tan cuối, chỉnh để mắt còn bị che tới lúc luật thôi che. */
const SMOKE_LOOK = { big: 26, small: 30, color: 0xbebcb8, alpha: 0.9, erode: 0.02, probe: 1.9, shade: 0.4, side: 0.28, fade: 1.5 } as const;
/** Hình lửa bom xăng: số tấm lửa, tàn lửa, cụm khói đen mỏng bốc lên. */
const FIRE_LOOK = { sheets: 30, embers: 26, smoke: 8, height: 1.45, scorch: 12 } as const;
const SOOT = new THREE.Color(0x2b2724), EMBER = new THREE.Color(0xff8a30), GLOW = new THREE.Color(0xff8430), CHAR = new THREE.Color(0x0d0b0a);
const GOLDEN = 2.39996;
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

/** Lựu đạn: bay có trọng lực, nảy khi va chạm; khói và lửa tồn tại theo thời gian. */
export class Grenades {
  projectiles: Projectile[] = [];
  smokes: SmokeCloud[] = [];
  fires: FireArea[] = [];
  decoys: Decoy[] = [];

  /** `gas`: bộ vẽ khói, lửa (bỏ trống thì chỉ chạy luật, dùng cho kiểm thử). */
  constructor(private scene: THREE.Scene, private ev: GrenadeEvents, private gas?: GasFx, private blasts?: Blasts) {}
  private boxes: AABB[] | null = null;

  throw(owner: Character, type: GrenadeId, origin: THREE.Vector3, vel: THREE.Vector3) {
    const mesh = weaponObject(type);
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.projectiles.push({ type, owner, pos: origin.clone(), vel: vel.clone(), mesh, age: 0, done: false, grounded: false, gun: type === 'luuMoi' ? decoyGun(owner) : undefined });
  }

  clear() {
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const d of this.decoys) this.scene.remove(d.mesh);
    this.decoys = [];
    this.projectiles = [];
    this.smokes = [];
    this.fires = [];
  }

  update(dt: number, time: number, boxes: AABB[]) {
    const G = GRENADE_RULES;
    this.boxes = boxes;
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
    this.smokes = this.smokes.filter((s) => time <= s.end);
    for (const f of this.fires) if (time > f.end) this.blasts?.scorch(f.pos.x, f.pos.y, f.pos.z, GRENADE_RULES.fireRadius * 0.95, FIRE_LOOK.scorch);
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
    s.color.setHex(color);
  }

  private spawnSmoke(pos: THREE.Vector3, time: number) {
    const L = SMOKE_LOOK, puffs: SmokePuff[] = [], turn = Math.random() * 6.28;
    for (let i = 0; i < L.big + L.small; i++) {
      const small = i >= L.big, k = small ? (i - L.big + 0.5) / L.small : (i + 0.5) / L.big, a = turn + i * GOLDEN + Math.random() * 0.3;
      // Trong: rải đều cả đĩa, cao dần về giữa. Vỏ: bám mặt vòm (chân rộng, đỉnh hẹp)
      const up = small ? k * 0.97 : 0, r = small ? 3.05 * Math.sqrt(1 - up * up) : Math.sqrt(k) * 2.4, top = small ? 0.35 + up * 3.55 : 0.5 + ((i * 0.618) % 1) * (2.75 - 1.15 * k);
      puffs.push({ o: new THREE.Vector3(Math.cos(a) * r, top, Math.sin(a) * r), s: small ? 0.72 + Math.random() * 0.4 : 1.35 + Math.random() * 0.45, tint: 0.86 + Math.random() * 0.14, seed: Math.random() * 9, small });
    }
    this.smokes.push({ pos: new THREE.Vector3(pos.x, Math.max(0, pos.y - R), pos.z), start: time, end: time + GRENADE_RULES.smokeDuration, puffs, color: new THREE.Color(L.color), sun: null, radius: GRENADE_RULES.smokeRadius });
  }

  private spawnFire(pos: THREE.Vector3, owner: Character, time: number) {
    const N = FIRE_LOOK.sheets, seeds: FireArea['seeds'] = [], y0 = Math.max(0, pos.y - R), turn = Math.random() * 6.28;
    for (let i = 0; i < N; i++) {
      const k = Math.sqrt((i + 0.5) / N), a = turn + i * GOLDEN + Math.random() * 0.4, r = k * GRENADE_RULES.fireRadius * 0.93, x = Math.cos(a) * r, z = Math.sin(a) * r;
      // Lửa bám theo bậc thềm, vỉa hè
      const y = this.boxes ? supportBelow(this.boxes, pos.x + x, y0 + 0.5, pos.z + z, 0.05, 1.4) : y0;
      seeds.push({ x, y: Number.isFinite(y) ? y - y0 : 0, z, s: 0.75 + Math.random() * 0.5, p: Math.random() * 10, k });
    }
    this.fires.push({ pos: new THREE.Vector3(pos.x, y0, pos.z), start: time, end: time + GRENADE_RULES.fireDuration, owner, seeds, nextSound: time });
  }

  /** Ghi hình khói (nở ra, cuộn chậm, rách dần rồi tan) và lửa của khung này vào bộ vẽ. */
  animate(time: number) {
    if (!this.gas) return;
    for (const s of this.smokes) this.drawSmoke(s, time, this.gas);
    for (const f of this.fires) this.drawFire(f, time, this.gas);
  }

  private drawSmoke(s: SmokeCloud, time: number, gas: GasFx) {
    const t = time - s.start, grow = Math.min(1, t / 1.2), ease = 1 - (1 - grow) ** 2.4, fade = Math.min(1, (s.end - time) / SMOKE_LOOK.fade), L = SMOKE_LOOK;
    if (grow <= 0 || fade <= 0) return;
    // Mắt nằm trong khối khói: lớp mờ trước mắt lo phần che, chỉ còn vẽ vài cụm sát người
    const R0 = s.radius * (0.3 + 0.7 * grow), ex = gas.eye.x - s.pos.x, ey = (gas.eye.y - s.pos.y - SMOKE_CORE) * 1.3, ez = gas.eye.z - s.pos.z, rho = Math.sqrt(ex * ex + ey * ey + ez * ez) / R0;
    const solid = Math.min(1, fade / 0.55);
    const H = SMOKE_LOOK.probe, sun = s.sun ??= Array.from({ length: 8 }, (_, i) => gas.sunAt(s.pos.x + (i & 1 ? H : -H), s.pos.y + (i & 2 ? H * 2 : 0.4), s.pos.z + (i & 4 ? H : -H)));
    let inside = 0;
    if (rho < 1) {
      const core = _p.set(s.pos.x, s.pos.y + SMOKE_CORE, s.pos.z);
      if (!s.clip || s.clip(core, gas.eye) >= core.distanceTo(gas.eye) - 0.05) {
        inside = Math.min(1, (1 - rho) / 0.1) * solid;
        gas.veil(core.x, core.y, core.z, R0, s.color, inside, SMOKE_LOOK.shade + (1 - SMOKE_LOOK.shade) * (sun.reduce((a, b) => a + b, 0) / 8));
      }
    }
    const mix = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));
    s.puffs.forEach((pf, i) => {
      if (gas.lite && pf.small && i & 1) return;
      const swirl = t * 0.03 * (pf.small ? 1 : 0.6), c = Math.cos(swirl), n = Math.sin(swirl), k = 0.22 + 0.78 * ease;
      const x = s.pos.x + (pf.o.x * c - pf.o.z * n) * k, z = s.pos.z + (pf.o.x * n + pf.o.z * c) * k, y = s.pos.y + pf.o.y * (0.35 + 0.65 * ease) + Math.sin(time * 0.4 + i) * 0.08 + (1 - fade) * 0.45;
      const r = pf.s * (0.38 + 0.62 * ease) * (1 + 0.12 * (1 - fade));
      if (inside > 0.95 && (x - gas.eye.x) ** 2 + (y - gas.eye.y) ** 2 + (z - gas.eye.z) ** 2 > (2 + r) ** 2) return;
      const D = gas.sunDir, side = 1 + SMOKE_LOOK.side * ((pf.o.x * D.x + (pf.o.y - SMOKE_CORE) * D.y + pf.o.z * D.z) / 2.6);
      const fx = 0.5 + (x - s.pos.x) / (2 * H), fy = (y - s.pos.y - 0.4) / (2 * H - 0.4), fz = 0.5 + (z - s.pos.z) / (2 * H);
      const lit = side * (SMOKE_LOOK.shade + (1 - SMOKE_LOOK.shade) * mix(mix(mix(sun[0], sun[1], fx), mix(sun[2], sun[3], fx), fy), mix(mix(sun[4], sun[5], fx), mix(sun[6], sun[7], fx), fy), fz)), own = Math.min(1, Math.max(0, fade * 1.45 - (i % 7) * 0.075));
      gas.puff(x, y, z, r, _c.copy(s.color).multiplyScalar(pf.tint), L.alpha * Math.min(1, own / 0.5), 0, L.erode + (1 - own) * 0.95, lit, pf.seed + t * 0.05 * (i & 1 ? 1 : -1), pf.seed, s.pos.y);
    });
  }

  private drawFire(f: FireArea, time: number, gas: GasFx) {
    const t = time - f.start, left = f.end - time, L = FIRE_LOOK, R0 = GRENADE_RULES.fireRadius, on = Math.min(1, t / 0.3) * Math.min(1, left / 0.8);
    if (on <= 0) return;
    const flick = 1 + 0.12 * Math.sin(time * 9.1 + f.pos.x) + 0.09 * Math.sin(time * 15.7 + f.pos.z), few = gas.lite ? 2 : 1;
    gas.ground(f.pos.x, f.pos.y, f.pos.z, R0 * 1.12, CHAR, 0.85 * Math.min(1, t * 4), Math.min(1, 0.25 + t * 2.2), 1.15 * on * flick, 0.5, f.seeds[0].p);
    f.seeds.forEach((sd, i) => {
      // Lửa lan từ tâm ra, tắt từ rìa vào; thưa bớt ở máy yếu nhưng rìa vẫn đủ để thấy tới đâu là cháy
      if (gas.lite && i % 3 === 1) return;
      const life = Math.min(1, Math.max(0, (t - sd.k * 0.35) / 0.22)) * Math.min(1, Math.max(0, (left - (1 - sd.k) * -0.1 - sd.k * 0.35) / 0.6));
      if (life <= 0) return;
      const h = L.height * sd.s * (1.12 - 0.42 * sd.k * sd.k) * (0.35 + 0.65 * life), w = (1.05 + 0.55 * sd.s) * (0.6 + 0.4 * life);
      gas.flame(f.pos.x + sd.x, f.pos.y + sd.y - 0.04, f.pos.z + sd.z, w, h, 0.62 * life, life, sd.p, 0.08 * Math.sin(time * 0.7 + sd.p), 0.08 * Math.cos(time * 0.6 + sd.p));
    });
    for (let i = 0; i < L.smoke; i += few) {
      const sd = f.seeds[(i * 3) % f.seeds.length], u = (time * 0.42 + sd.p * 0.37) % 1;
      gas.puff(f.pos.x + sd.x * 0.7 + Math.sin(sd.p + u * 3) * 0.25, f.pos.y + 0.9 + u * 2.3, f.pos.z + sd.z * 0.7, 0.4 + u * 0.95, SOOT, 0.42 * on * Math.sin(Math.PI * u) , 0.7 * Math.max(0, 1 - u * 2.6), 0.45 + 0.8 * u, 0.7, sd.p + u, sd.p);
    }
    for (let i = 0; i < L.embers; i += few) {
      const sd = f.seeds[i % f.seeds.length], v = time * (0.55 + 0.3 * sd.s) + sd.p * 1.7 + i * 0.37, u = v % 1, n = Math.floor(v) + i * 7.3, a = n * 2.1, sway = Math.sin(time * 3 + n) * 0.16;
      gas.streak(f.pos.x + sd.x * 0.9 + Math.cos(a) * 0.5 * u + sway * u, f.pos.y + 0.3 + u * (1.5 + (n % 3) * 0.5), f.pos.z + sd.z * 0.9 + Math.sin(a) * 0.5 * u, Math.cos(a) * 0.5 + sway, 1.6, Math.sin(a) * 0.5, 0.007, 0.03, EMBER, 4.5 * on * (1 - u) ** 1.5 * Math.min(1, u * 8));
    }
    gas.glow(f.pos.x, f.pos.y + 0.6, f.pos.z, R0 * 1.25, GLOW, 0.1 * on * flick, 0.5);
    gas.warmth(f.pos.x, f.pos.y + 0.9, f.pos.z, on * flick);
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
