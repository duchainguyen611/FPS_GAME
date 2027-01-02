import { Vector3 } from 'three';
import { Character } from '../../src/game/character';
import { seeded } from '../../src/game/vucDa/rules';
import { VucDaMode, type VucHost } from '../../src/game/vucDa/mode';
import { BOTS, type Tier } from '../../src/game/vucDa/config';
import { traceBullet, traceMulAt } from '../../src/world/collision';
import { prepareMap } from '../../src/world/mapAuto';

/** Bàn chạy thử không cần trình duyệt: cùng VucDaMode, bản đồ, nhân vật và va chạm thật; súng bắn đơn giản (tản theo khẩu, không giật). */
export class Bench implements VucHost {
  time = 0;
  boxes; nav;
  chars: Character[] = [];
  mode: VucDaMode;
  events: Record<string, any>[] = [];
  private rnd: () => number;
  readonly dt: number;
  constructor(tier: Tier = 'thuong', seed = 1, opts: { /** Số người trong đội, mặc định 5. */ team?: number; humans?: number; dt?: number; /** Bot đầu tiên đóng vai người thật: phải tự ra tay phá giáp như người chơi. */ standIn?: boolean } = {}) {
    const { map, nav } = prepareMap('khe_vong');
    this.boxes = map.boxes; this.nav = nav; this.dt = opts.dt ?? 1 / 60;
    this.rnd = seeded(seed ^ 0x5bd1e995);
    for (let i = 0; i < (opts.team ?? 5); i++) { const c = new Character(BOTS[i].name, 'blue', false); c.human = i < (opts.humans ?? 0); this.chars.push(c); }
    this.mode = new VucDaMode(this, tier, seed);
    if (opts.standIn) this.mode.standIn = this.chars[0].id;
    this.mode.begin();
  }
  emit(e: Record<string, unknown> & { t: string }) { this.events.push(e); }
  vucHit() { /* chỉ là hiển thị */ }
  vucHurt() { /* chỉ là hiển thị */ }
  switchWeapon(c: Character, slot: 'primary' | 'secondary') { c.switchTo(slot, this.time); }
  startReload(c: Character) { c.startReload(this.time); }
  throwFor(c: Character) {
    const i = c.grenades.indexOf('luuNo');
    if (i < 0) return;
    c.grenades.splice(i, 1); c.nextFire = this.time + 0.6;
    const d = Math.min(14, 9 + c.pitch * 30), at = { x: c.pos.x - Math.sin(c.yaw) * d, y: 0, z: c.pos.z - Math.cos(c.yaw) * d };
    this.later.push({ at: this.time + 1.5, f: () => this.mode.blast(c, at) });
  }
  private later: { at: number; f: () => void }[] = [];
  tryFire(c: Character) {
    if (!c.canFire(this.time) || !this.mode.canShoot(c)) return;
    this.mode.attackEnds(c);
    const w = c.weapon, def = w.def, eye = c.eye(new Vector3());
    if (def.spinUp?.hold) { c.trigAt = this.time; if (c.spin < 1) return; }   // súng 6 nòng: như Game.tryFire, quay đủ đà mới ra đạn
    // Như Game.fireBullet: súng rất nhanh trừ phần lẻ của nhịp, không thì ở nhịp 1/30 giây mất một phần tư số viên
    const late = def.rpm >= 1000 ? this.time - c.nextFire : 0, from = late > 0 && late < this.dt * 2 ? c.nextFire : this.time;
    w.mag--; c.recoil += 1; c.lastShotTime = this.time; c.nextFire = from + 60 / def.rpm / this.mode.fireRate(c);
    for (let k = 0; k < (def.pellets ?? 1); k++) {
      const a = this.rnd() * Math.PI * 2, r = (c.inaccuracy() + (def.pelletSpread ?? 0)) * Math.sqrt(this.rnd()) * (Math.PI / 180), y = c.yaw + Math.cos(a) * r, p = c.pitch + Math.sin(a) * r + Math.min(5, c.recoil) * 0.004;
      const dir = new Vector3(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)), tr = traceBullet(this.boxes, eye, dir, def.range, def.penetration), ref = this.mode.trace(eye, dir, tr.stopT);
      if (ref) this.mode.shot(c, ref, def, traceMulAt(tr, ref.t), dir);
      if (def.forge) this.mode.forge.shot(c, def, ref, dir, eye.clone().addScaledVector(dir, ref?.t ?? tr.stopT));   // như Game.traceShot
    }
  }
  step() {
    this.time += this.dt;
    for (const l of this.later.filter((x) => this.time >= x.at)) { this.later.splice(this.later.indexOf(l), 1); l.f(); }
    for (const c of this.chars) c.prevPos.copy(c.pos);
    this.mode.bots.update(this.dt);
    for (const c of this.chars) if (c.alive) { c.tickWeapon(this.time, this.dt, this.time - c.lastShotTime < 0.2); c.tickSpin(this.time, this.dt); }
    this.mode.tick(this.dt);
  }
  run(secs: number, until: () => boolean = () => false) { for (const end = this.time + secs; this.time < end && !until();) this.step(); return this; }
}
