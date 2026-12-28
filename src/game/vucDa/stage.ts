import * as THREE from 'three';
import type { Audio3D } from '../../audio/audio';
import type { InputSource } from '../../net/netInput';
import { VucDaHud } from '../../ui/vucDaHud';
import { blockedAt, type AABB } from '../../world/collision';
import type { Character } from '../character';
import type { Effects } from '../effects';
import { MOBS, RULES } from './config';
import { beatsBetween, SCENES, sceneBoxes, sceneCam, sceneFrame, type Frame, type SceneId } from './cutscene';
import type { VucDaMode, VucFx } from './mode';
import { VucDaVisuals } from './visuals';

/** Những thứ phần trình diễn mượn của Game. */
export interface StageHost {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; boxes: AABB[]; audio: Audio3D; effects: Effects;
  shake(k: number): void;
  announce(text: string): void;
  /** Bình minh dâng lên sau khi hạ boss cuối (0..1). */
  dawn(k: number): void;
  /** Tắt rung và chớp theo cài đặt Giảm hiệu ứng. */
  reduced(): boolean;
}
const MASKED = new Set(['Digit5', 'KeyG', 'KeyE', 'KeyF', 'KeyB', 'F1', 'F2']);
/** Phím đã có nghĩa riêng trong chế độ này thì phần điều khiển chung không nhận nữa (G túi cứu thương, F thao tác); phím 4 cầm lựu như mọi chế độ. */
export const maskInput = (i: InputSource): InputSource => ({
  isDown: (c) => !MASKED.has(c) && i.isDown(c), wasPressed: (c) => !MASKED.has(c) && i.wasPressed(c), rawPressed: (c) => i.rawPressed?.(c) ?? false,
  wasClicked: () => i.wasClicked(), wasRightClicked: () => i.wasRightClicked(), get mouseLeft() { return i.mouseLeft; }, get mouseRight() { return i.mouseRight; }, get locked() { return i.locked; },
});
const RADIO: Record<string, string> = { down: 'Man down!', revive: 'Back in the fight!', expose: 'Weak point exposed!', victory: 'Victory!', defeat: 'Mission failed.', station: 'Area clear, move up!' };

/** Trình diễn của Vượt ải trên một máy: hình, tiếng, phim ra mắt boss, HUD. Không đụng luật. */
export class VucDaStage {
  readonly visuals: VucDaVisuals;
  private at = new THREE.Vector3();
  private film: { id: SceneId; t: number; at?: Frame } | null = null;
  private growlAt = 0;
  private winds = new Map<number, string>();
  private saidDown = 0;
  constructor(readonly mode: VucDaMode, readonly hud: VucDaHud, private h: StageHost, private me: () => Character) {
    this.visuals = new VucDaVisuals(h.scene, h.boxes, {
      burst: (p, n, color, count, speed, size, life, gravity) => h.effects.burst(p, n, color, h.reduced() ? Math.ceil(count * 0.5) : count, speed, size, life, gravity),
      shake: (at, k) => this.shake(at, k),
    });
    mode.onFx = (e) => this.event(e);
  }
  dispose() { this.visuals.dispose(); this.mode.onFx = () => {}; this.mode.dispose(); }
  private shake(at: { x: number; z: number }, k: number) { if (!this.h.reduced()) this.h.shake(k * Math.max(0, 1 - Math.hypot(at.x - this.h.camera.position.x, at.z - this.h.camera.position.z) / 42)); }
  private pos(e: VucFx, up = 1) { return this.at.set(e.x ?? 0, (e.y ?? 0) + up, e.z ?? 0).clone(); }

  /** Phim đang chiếu (ra mắt boss hoặc cảnh kết); null: chơi bình thường. */
  get scene() { return this.film; }

  private event(e: VucFx) {
    const m = this.mode, a = this.h.audio, me = this.me();
    // Cảnh gục của Mão đã có bụi sao thu vào chuông, không phun thêm đá vụn che mặt.
    if (e.k !== 'bossDie' || (e.b !== 'mao' && e.b !== 'than')) this.visuals.event(e, m.time);
    this.hud.event(e, m, me);
    switch (e.k) {
      case 'state': if (e.p === 'wave') a.siren(1); else if (e.p === 'station') { a.chime(); this.h.announce(RADIO.station); } else if (e.p === 'hint') { a.chime(); a.zombieGrowl(null, m.floor, true); } else if (e.p === 'lift') a.clash(null); else if (e.p === 'defeat') { a.stinger('lose'); this.h.announce(RADIO.defeat); } break;
      // Tiếng gầm vọng từ trong hang: nghe được quái sắp lao ra từ phía nào
      case 'door': a.zombieGrowl(this.pos(e), Math.round(e.z ?? 0) & 7, !!e.big); if (e.big) a.siren(1); break;
      case 'mobDie': a.zombieGrowl(this.pos(e), e.id ?? 1, false); break;
      case 'howl': a.zombieGrowl(this.pos(e, 2), 3, true); break;
      case 'mud': a.splash(this.pos(e), 0.5); break;
      case 'slam': a.explosion(this.pos(e), false); break;
      case 'pillar': a.explosion(this.pos(e), true); a.clash(this.pos(e)); break;
      case 'splash': a.splash(this.pos(e), 1); break;
      case 'expose': a.chime(); this.h.announce(RADIO.expose); break;
      case 'phase': a.monsterRoar(); break;
      case 'bossDie': if (e.b !== 'mao' && e.b !== 'than') { a.monsterRoar(); a.explosion(this.pos(e), true); } break;
      case 'bossTrack': a.zombieGrowl(this.pos(e, 3), 7, true); break;
      // Mỗi đòn có tiếng báo riêng, nghe là biết phải né kiểu gì
      case 'bossWarn': switch (e.a) {
        case 'discharge': a.siren(3); break;
        case 'dive': for (const w of [0, 280, 560]) setTimeout(() => a.splash(null, 0.8), w); break;
        case 'slash': a.whoosh(); break;
        case 'cocoon': a.splash(this.pos(e), 0.6); break;
        case 'scales': a.clash(null); a.beep(140, 0.3, 0.12); break;
        case 'breath': a.whoosh(); a.zombieGrowl(null, 0, true); break;
        case 'eclipse': a.beep(58, 1.6, 0.25); a.monsterRoar(); break;
        default: a.zombieGrowl(e.a === 'claw' ? null : this.pos(e, 3), 7, true);
      } break;
      case 'bossFire': if (e.a === 'rush') a.monsterRoar(); else if (e.a === 'discharge') a.zap(null, true); else if (e.a === 'slash') { a.whoosh(); a.clash(this.pos(e)); } else a.explosion(this.pos(e), e.a === 'eclipse' || e.a === 'breath'); break;
      case 'machine': case 'ammo': a.clash(e.x === undefined ? null : this.pos(e)); a.beep(660, 0.1, 0.12); break;
      case 'latchMiss': a.beep(180, 0.35, 0.2); break;
      case 'down': a.beep(e.c === me.id ? 160 : 320, 0.4, 0.2); if (e.c !== me.id && m.time > this.saidDown) { this.saidDown = m.time + 12; this.h.announce(RADIO.down); } break;
      case 'revive': case 'back': case 'heal': a.beep(980, 0.14, 0.14); break;
      case 'cut': case 'burst': case 'stun': a.clash(e.x === undefined ? null : this.pos(e)); break;
      case 'ping': a.beep(e.p === 'attack' ? 520 : 760, 0.09, 0.14); break;
    }
  }

  /** Nhịp của phim: tiếng, rung, tia. */
  private beat(k: string, id: SceneId) {
    const a = this.h.audio, b = this.mode.boss, x = b?.x ?? 0, z = b?.z ?? 0, up = this.at.set(0, 1, 0).clone(), puff = (dx: number, y: number, dz: number, hex: number, n: number, v: number, s: number, l = 1, g = 8) => this.h.effects.burst(new THREE.Vector3(x + dx, y, z + dz), up, hex, n, v, s, l, g), shake = (v: number) => { if (!this.h.reduced()) this.h.shake(v); };
    switch (k) {
      case 'leap': a.whoosh(); break;
      case 'bell': a.chime(); break;
      case 'strike': a.explosion(null, true); a.clash(null); shake(1.22); break;
      case 'land': a.clash(null); shake(0.82); break;
      case 'rumble': a.explosion(null, false); shake(0.7); break;
      case 'crash': a.explosion(null, true); a.clash(null); shake(1.4); puff(3, 1.4, 0, 0x1c1f23, 50, 11, 0.2, 1.4, 12); puff(3, 1.8, 0, 0xffb050, 26, 9, 0.07, 0.8); puff(3, 1, 0, 0x8b8578, 40, 7, 0.24, 1.6, 3); break;
      case 'vent': a.whoosh(); a.splash(null, 0.3); for (const s of [-1.8, 1.8]) { puff(s, 3.8, 0, 0xd8d4c8, 26, 5, 0.16, 1.1, -1); puff(s, 3.8, 0, 0xff8a3a, 12, 6, 0.06, 0.7); } break;
      case 'roar': a.monsterRoar(); shake(1.6);
        if (id === 'mao' || id === 'than' || id === 'chet_than') break; // Hạt do từng boss vẽ theo thân.
        // Rắn gầm sát máy quay: bụi đá xám che mất ngực, nên chỉ hất nước thấp ở hai bên sườn
        if (id === 'ti_snake') { const c = Math.cos(b?.yaw ?? 0), s = Math.sin(b?.yaw ?? 0); for (const d of [-2.6, 2.6]) puff(d * c + s, 0.5, c - d * s, 0xbfeef0, 14, 4, 0.07, 0.8, 12); break; }
        puff(0, 0.3, id === 'hac_long_dia_tam' ? 12 : 3, 0x8b8578, 40, 9, 0.18, 1.2, 4); break;
      case 'ripple': a.splash(null, 0.25); break;
      case 'splash': a.splash(null, 1); a.explosion(null, false); shake(1); for (let i = 0; i < 4; i++) if (id === 'ti_snake') puff(Math.sin(i * 1.57) * 2.6, 0.3, Math.cos(i * 1.57) * 2.6, 0xbfeef0, 40, 5.5, 0.045, 0.8, 12); else puff(Math.sin(i * 1.57) * 2, 0.6, Math.cos(i * 1.57) * 2, 0xbfeef0, 40, 11, 0.13, 1.4, 11); break;
      case 'claws': a.clash(null); a.whoosh(); puff(-2.6, 3.6, 3, 0xfff0b0, 16, 6, 0.05, 0.5); puff(2.6, 3.6, 3, 0xfff0b0, 16, 6, 0.05, 0.5); break;
      case 'dark': a.beep(58, 1.6, 0.25); break;
      case 'lamps': a.click(null, 500); setTimeout(() => a.click(null, 620), 350); setTimeout(() => a.click(null, 760), 700); break;
      case 'eye': a.beep(92, 0.9, 0.3); a.zap(null, false); break;
      case 'handL': case 'handR': a.explosion(null, true); shake(1.2); puff(k === 'handL' ? -9 : 9, 0.4, 9.5, 0x8b8578, 50, 9, 0.2, 1.2, 6); break;
      case 'coreOut': a.explosion(null, true); a.monsterRoar(); shake(1.4); puff(0, 7, 4, 0xffc060, 60, 12, 0.13, 1.6, 3); break;
      case 'growl': a.zombieGrowl(null, 0, true); break;
      case 'rise': a.zombieGrowl(null, 0, true); a.splash(null, 1); shake(0.5); puff(0, 0.3, 11, 0xbfe0ee, 40, 8, 0.14, 1.2, 12); break;
      case 'chain': a.clash(null); setTimeout(() => a.clash(null), 380); break;
      case 'fall': a.explosion(null, true); shake(1.5); for (const s of [-2.5, 0, 2.5]) puff(s, 0.3, 0, 0x8b8578, 34, 8, 0.22, 1.6, 4); break;
      case 'drain': a.splash(null, 0.8); setTimeout(() => a.splash(null, 0.5), 450); setTimeout(() => a.splash(null, 0.3), 900); break;
      case 'clear': a.chime(); break;
      case 'dawn': a.stinger('win'); this.h.announce(RADIO.victory); break;
    }
  }

  /** Cập nhật phim; gọi trước khi đặt máy quay mỗi khung. */
  private playFilm(dt: number) {
    const m = this.mode, b = m.boss, slain = m.phase === 'slain', final = m.phase === 'victory';
    const id: SceneId | null = !b ? null : slain ? `chet_${b.kind}` : final ? `ket_${b.kind}` : b.state === 'intro' ? b.kind : null;
    const want = slain ? RULES.slain - m.left : final ? RULES.outro - m.left : b?.introT ?? 0;
    if (final) { const k = Math.min(1, Math.max(0, (want - 2.6) / 2.4)); this.h.dawn(k); this.visuals.dawn = k; }
    if (!id) { if (this.film) { this.hud.cut(); this.film = null; } return; }
    if (this.film?.id !== id) {
      const near = b && SCENES[id].follow ? sceneBoxes(id, b, this.h.boxes) : null;
      this.film = { id, t: want - 0.001, at: b && near ? sceneFrame(id, { x: b.x, y: b.y, z: b.z, yaw: b.yaw }, (x, y, z) => !blockedAt(near, x, y - 0.2, z, 0.25, 0.4)) : undefined };
    }
    const f = this.film, was = f.t;
    // Theo giờ của trận nhưng chạy mượt theo khung hình
    f.t += dt; if (Math.abs(f.t - want) > 0.12) f.t = want; else f.t += (want - f.t) * 0.1;
    for (const v of beatsBetween(id, was, f.t)) this.beat(v.k, id);
  }
  /** Đặt máy quay theo phim. Trả false khi không có phim. */
  camera(): boolean {
    if (!this.film) return false;
    const c = this.h.camera, p = sceneCam(this.film.id, this.film.t, this.film.at), t = this.film.t, s = this.h.reduced() ? 0 : p.shake;
    c.position.set(p.x + Math.sin(t * 31) * s, p.y + Math.sin(t * 37 + 1) * s, p.z);
    c.up.set(0, 1, 0); c.rotation.order = 'YXZ'; c.lookAt(p.lx, p.ly, p.lz);
    if (Math.abs(c.fov - p.fov) > 0.01) { c.fov = p.fov; c.updateProjectionMatrix(); }
    return true;
  }

  /** Mỗi khung hình, trước máy quay. */
  frame(dt: number, view: Character) {
    const m = this.mode, t = m.time;
    this.playFilm(dt);
    this.visuals.update(m, t, dt, m.host.chars, view);
    // Quái lấy đà thì gầm: nghe được đòn sắp tới từ phía nào
    for (const o of m.mobs.list) { if (o.state === 'wind' && this.winds.get(o.id) !== 'wind') this.h.audio.zombieGrowl(new THREE.Vector3(o.x, o.y + 1, o.z), o.id, MOBS[o.kind].size !== 'small'); this.winds.set(o.id, o.state); }
    if (this.winds.size > 80) this.winds.clear();
    if (t > this.growlAt && m.mobs.list.length) { this.growlAt = t + 2.2; const o = m.mobs.list[Math.floor(Math.random() * m.mobs.list.length)]; this.h.audio.zombieGrowl(new THREE.Vector3(o.x, o.y + 1, o.z), o.id, false); }
  }
}
