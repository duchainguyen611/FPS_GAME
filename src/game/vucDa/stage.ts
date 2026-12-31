import * as THREE from 'three';
import type { Audio3D } from '../../audio/audio';
import { bossSound } from '../../audio/bossSynth';
import { mobSound } from '../../audio/mobSynth';
import { MOB_CRY } from '../../audio/monster';
import type { InputSource } from '../../net/netInput';
import { VucDaHud } from '../../ui/vucDaHud';
import type { AABB } from '../../world/collision';
import type { Character } from '../character';
import type { Effects } from '../effects';
import { BANDAGE_BEATS } from '../fpBandage';
import { HacLongView } from './bosses/hac_long_dia_tam';
import { BOSSES, MOBS, RULES } from './config';
import { beatsBetween, filmFrame, sceneCam, type Frame, type SceneId } from './cutscene';
import { bossLine, LAST_WORDS, lineFiles, LINES, TAUNTS, tauntLine, type Cue, type Moment } from './lines';
import type { VucDaMode, VucFx } from './mode';
import { MOVES } from './moves';
import type { SideFxKind } from './sideTypes';
import { along, fwd } from './strikes';
import { VucDaVisuals } from './visuals';
import type { BossKind, Skill } from './zodiac';

/** Những thứ phần trình diễn mượn của Game. */
export interface StageHost {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; boxes: AABB[]; audio: Audio3D; effects: Effects;
  shake(k: number): void;
  announce(text: string): void;
  /** Boss nói: chữ tiếng Việt hiện ở bộ đàm. */
  monsterRadio(text: string): void;
  /** Người chơi có bật giọng nói không; tắt thì boss chỉ gầm, chữ vẫn hiện. */
  voiceOn(): boolean;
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
/** Cao độ (Hz) của bốn trống đồng, từ trái sang phải. */
const DRUM = [196, 247, 294, 392];
/** Quái ra khỏi hang trong chừng này giây sau giờ báo của cửa, cách miệng hang không quá chừng này mét. */
const LAIR = { secs: 6, near: 14 };
const SIZE = { small: 0, mid: 1, elite: 2 } as const;
const RADIO: Record<string, string> = { down: 'Man down!', revive: 'Back in the fight!', expose: 'Weak point exposed!', victory: 'Victory!', defeat: 'Mission failed.', station: 'Area clear, move up!' };

/** Trình diễn của Vượt ải trên một máy: hình, tiếng, phim ra mắt boss, HUD. Không đụng luật. */
export class VucDaStage {
  readonly visuals: VucDaVisuals;
  private at = new THREE.Vector3();
  private film: { id: SceneId; t: number; at?: Frame } | null = null;
  /** Cửa hang vừa báo sắp thả quái, quái đã thấy mặt, và lúc con kế được kêu. */
  private lairs: { x: number; y: number; z: number; until: number }[] = [];
  private seen = new Set<number>();
  private cryAt = 0;
  private lines: BossKind | null = null;
  private saidDown = 0;
  /** Tắt tiếng băng bó đang kêu của từng người (gục giữa chừng thì ngừng). */
  private cloth = new Map<number, () => void>();
  constructor(readonly mode: VucDaMode, readonly hud: VucDaHud, private h: StageHost, private me: () => Character) {
    this.visuals = new VucDaVisuals(h.scene, h.boxes, {
      burst: (p, n, color, count, speed, size, life, gravity) => h.effects.burst(p, n, color, h.reduced() ? Math.ceil(count * 0.5) : count, speed, size, life, gravity),
      shake: (at, k) => this.shake(at, k), reduced: () => h.reduced(),
    });
    h.audio.setCalm(true);
    mode.onFx = (e) => this.event(e);
  }
  dispose() { this.h.audio.stopBossSkills(); this.h.audio.setCalm(false); this.visuals.dispose(); this.mode.onFx = () => {}; this.mode.dispose(); }
  private shake(at: { x: number; z: number }, k: number) { if (!this.h.reduced()) this.h.shake(k * Math.max(0, 1 - Math.hypot(at.x - this.h.camera.position.x, at.z - this.h.camera.position.z) / 42)); }
  private pos(e: VucFx, up = 1) { return this.at.set(e.x ?? 0, (e.y ?? 0) + up, e.z ?? 0).clone(); }

  /** Phim đang chiếu (ra mắt boss hoặc cảnh kết); null: chơi bình thường. */
  get scene() { return this.film; }

  /** Boss nói một câu: giọng quái tiếng Anh, chữ tiếng Việt ở bộ đàm (người dùng 2026-12-29). Tắt giọng hoặc giọng chưa tải xong thì chỉ hiện chữ. */
  private say(kind: BossKind, file: string, vi: string) { this.h.monsterRadio(vi); if (this.h.voiceOn()) this.h.audio.bossSay(kind, file); }
  /** Câu riêng của từng boss ở lúc này. */
  private speak(i: Moment, kind: BossKind = this.mode.boss?.kind ?? this.mode.kind) { this.say(kind, bossLine(kind, i), LINES[kind][i][1]); }
  /** Quái con kêu một lần lúc từ hang chạy ra, ngay tại miệng hang: nghe là biết quái ra từ phía nào. */
  private lairCries() {
    const m = this.mode, t = m.time;
    if (!m.mobs.list.length) { this.seen.clear(); return; }
    for (const o of m.mobs.list) {
      if (this.seen.has(o.id)) continue;
      const d = (l: { x: number; z: number }) => Math.hypot(l.x - o.x, l.z - o.z), door = this.lairs.filter((l) => t < l.until + LAIR.secs && d(l) < LAIR.near).sort((a, b) => d(a) - d(b))[0];
      if (door && t < this.cryAt) continue;   // cả đàn ra cùng lúc thì lần lượt từng con
      this.seen.add(o.id);
      if (!door) continue;   // vào phòng giữa trận: quái đã ở ngoài sân từ trước
      this.cryAt = t + MOB_CRY.gap;
      this.h.audio.mobCry(m.kind, new THREE.Vector3(door.x, door.y, door.z), SIZE[MOBS[o.kind].size], o.id);
    }
  }

  private event(e: VucFx) {
    const m = this.mode, a = this.h.audio, me = this.me();
    if (e.k === 'state' || e.k === 'expose' || e.k === 'phase' || e.k === 'bossDie') a.stopBossSkills();
    // Ba phim gục này có nhịp âm thanh và hạt riêng, tránh phát hai lần.
    const customFall = e.k === 'bossDie' && (e.b === 'suu' || e.b === 'mui' || e.b === 'ngo' || e.b === 'dan' || e.b === 'dau' || e.b === 'tuat' || e.b === 'ty_rat' || e.b === 'mao' || e.b === 'than' || e.b === 'thiet_giac');
    if (!customFall) this.visuals.event(e, m.time, this.me());
    this.hud.event(e, m, me);
    switch (e.k) {
      case 'state': if (e.p === 'wave') a.siren(1); else if (e.p === 'station') { a.chime(); this.h.announce(RADIO.station); } else if (e.p === 'hint') a.chime(); else if (e.p === 'lift') a.clash(null); else if (e.p === 'defeat') { a.stinger('lose'); this.h.announce(RADIO.defeat); } break;
      case 'door': this.lairs = [...this.lairs.filter((l) => m.time < l.until + LAIR.secs), { x: e.x ?? 0, y: (e.y ?? 0) + 1.2, z: e.z ?? 0, until: e.until ?? m.time }]; if (e.big) a.siren(1); break;
      case 'mud': a.splash(this.pos(e), 0.5); break;
      case 'slam': this.mobSkill(e); break;
      case 'cast': if (MOBS[e.mob]?.size === 'elite') this.mobSkill(e, true); break;
      case 'pillar': a.explosion(this.pos(e), true); a.clash(this.pos(e)); break;
      case 'splash': a.splash(this.pos(e), 1); break;
      case 'expose': a.chime(); this.h.announce(RADIO.expose); break;
      // Phá giáp: xong một bước nghe cao dần, hụt thì trầm xuống
      case 'baited': a.clash(this.pos(e)); a.beep(620, 0.14, 0.14); break;
      case 'lockOut': a.clash(this.pos(e)); a.beep(700, 0.12, 0.12); break;
      case 'step': a.beep(780 + 120 * (e.i ?? 1), 0.2, 0.16); break;
      case 'missed': a.beep(200, 0.4, 0.18); break;
      case 'bossSay': { const k = e.b as BossKind, l = TAUNTS[k]?.[e.c as Cue]?.[e.i]; if (l) this.say(k, tauntLine(k, e.c as Cue, e.i), l[1]); break; }
      case 'phase': this.speak(e.p === 2 ? 2 : 1, e.b as BossKind); break;
      case 'bossDie': this.speak(LAST_WORDS, e.b as BossKind); if (!customFall) a.explosion(this.pos(e), true); break;
      case 'bossWarn': case 'bossFire': this.skillSound(e); break;
      case 'machine': case 'ammo': a.clash(e.x === undefined ? null : this.pos(e)); a.beep(660, 0.1, 0.12); break;
      case 'latchMiss': a.beep(180, 0.35, 0.2); break;
      case 'down': this.cloth.get(e.c as number)?.(); this.cloth.delete(e.c as number); a.beep(e.c === me.id ? 160 : 320, 0.4, 0.2); if (e.c !== me.id && m.time > this.saidDown) { this.saidDown = m.time + 12; this.h.announce(RADIO.down); } break;
      case 'bandage': { const c = m.host.chars.find((o) => o.id === e.c); if (c) this.cloth.set(c.id, a.bandage(c === me ? null : new THREE.Vector3(c.pos.x, c.pos.y + 1.2, c.pos.z), BANDAGE_BEATS, RULES.medkit.time)); break; }
      case 'revive': case 'back': case 'heal': a.beep(980, 0.14, 0.14); break;
      case 'cut': case 'burst': case 'stun': a.clash(e.x === undefined ? null : this.pos(e)); break;
      // Ấn: lựu tự ném, vụ nổ, sóng, sét, giáp, bùa
      case 'lob': a.whoosh(); break;
      case 'boom': if (e.id === 'forge_cannon') break; if (e.id === 'firecracker') for (let i = 0; i < 9; i++) setTimeout(() => a.click(this.pos(e, 0.1), 900 + (i % 3) * 260), i * 45); else a.explosion(this.pos(e, 0.2), e.id === 'powder_keg'); break;
      case 'wave': if (e.id === 'gong') { a.explosion(this.pos(e, 0.2), false); a.beep(65, 0.5, 0.2); a.beep(98, 0.35, 0.1); } else { a.beep(82, 0.5, 0.2); a.beep(165, 0.35, 0.1); } break;
      case 'smite': a.zap(this.pos(e, 0), true); break;
      case 'gift': this.sealSound(e); break;
      case 'side': this.sideSound(e); break;
      case 'ping': a.beep(e.p === 'attack' ? 520 : 760, 0.09, 0.14); break;
    }
  }

  /** Quái con tung chiêu (`warn`: con tinh nhuệ bắt đầu lấy đà). Cắn, cào thường và lúc chết không có tiếng, cho khỏi rối tai. */
  private mobSkill(e: VucFx, warn = false) {
    const sound = mobSound(e.mob), at = this.pos(e, warn ? 0 : 1);
    if (sound) this.h.audio.mobSkill(sound, at, at.distanceTo(this.h.camera.position), warn);
  }

  /** Máy chủ và máy khách nhận một bossFire mỗi nhịp, kể cả khi một nhịp có nhiều vùng đánh. */
  private skillSound(e: VucFx) {
    const m = this.mode, audio = this.h.audio, b = m.boss, view = this.visuals.bossView;
    const kind = e.b as BossKind, skill = e.a as Skill, beat = e.n ?? 0;
    const sound = bossSound(kind, skill, beat);
    if (!sound) return;
    const at = this.pos(e), breath = sound === 'breath';
    const source = breath && view instanceof HacLongView ? view.breathSource(new THREE.Vector3()) : at;
    if (e.k === 'bossWarn') {
      const lead = b?.action === skill && b.beatFire > m.time ? b.beatFire - m.time : breath ? BOSSES[kind].phases[1].warn : 1;
      audio.bossSkill(sound, source, lead, true);
      return;
    }

    // Cú lao dài ngắn theo quãng đường. Máy khách chưa nhận được vùng đánh thì dùng thời lượng trên thẻ chiêu.
    const strike = m.strikes.find(s => s.owner === -1 && !s.mark && s.src === `${kind}:${skill}` && Math.abs(s.fire - m.time) < 0.35);
    const def = skill === 'X' || skill === 'Y' ? undefined : MOVES[kind][skill].beats[beat];
    const secs = strike ? strike.until - strike.fire : def?.active ?? 0.25;
    audio.bossSkill(sound, source, secs);
    if (!breath) return;
    // Người nghe gần đoạn nào nhất trên làn đã khoá thì nghe lửa cháy từ đoạn đó.
    const lane = strike?.shape, ear = this.h.camera.position;
    if (lane?.k === 'strip') {
      const d = Math.max(0, Math.min(lane.len, along(lane, ear.x, ear.z).a)), dir = fwd(lane.yaw);
      at.x = lane.x + d * dir.x; at.z = lane.z + d * dir.z;
    }
    at.y = (e.y ?? 0) + 0.3;
    audio.bossSkill('embers', at, secs);
  }

  /** Tiếng lúc một ấn vừa chạy trên người: chỉ các ấn người chơi cần biết là đã chạy. */
  private sealSound(e: VucFx) {
    const a = this.h.audio, me = this.me().id, mine = e.c === me || e.to === me || !!e.ids?.includes?.(me);
    switch (e.id) {
      // Kỹ năng bấm phím: mỗi cái một tiếng ngắn, chỉ người bấm và người được giúp nghe
      case 'bull_horn': if (mine) { a.bombLand(null, 0.5); a.beep(147, 0.22, 0.06); } break;
      case 'goat_ice': if (e.c === me) { a.beep(1568, 0.14, 0.04); a.beep(2093, 0.26, 0.03); a.click(null, 5200); } break;
      case 'spring_boots': if (mine) a.whoosh(); break;
      case 'whirlwind': if (mine) { a.whoosh(); setTimeout(() => a.whoosh(), 130); } break;
      case 'ginger_tea': if (mine) { a.beep(392, 0.16, 0.05); a.beep(523, 0.28, 0.04); } break;
      case 'spare_mag': if (mine) { a.click(null, 1500); setTimeout(() => a.click(null, 2600), 300); } break;
      case 'field_kit': if (mine) { a.beep(784, 0.12, 0.05); setTimeout(() => a.beep(1047, 0.2, 0.05), 110); } break;
      case 'cleanser': if (mine) { a.beep(1175, 0.4, 0.04); a.beep(1760, 0.55, 0.03); } break;
      case 'iron_armour': a.clash(this.pos(e)); a.beep(220, 0.3, 0.12); break;
      case 'death_ward': a.chime(); break;
      case 'lotus_lamp': a.beep(660, 0.3, 0.1); a.beep(880, 0.5, 0.08); break;
      case 'arrow_rain': a.whoosh(); break;
      case 'dragon_scale': if (e.c === this.me().id) a.beep(740, 0.12, 0.08); break;
      case 'herb': if (e.c === this.me().id) a.beep(980, 0.14, 0.12); break;
    }
  }

  private drum = -1;
  /** Trống đang nháy thứ tự thì kêu theo, để người quay lưng cũng nhớ được. */
  private drumCall() {
    const m = this.mode, s = m.side, lit = s?.kind === 'trong' && !s.got && s.cool <= m.time ? s.nodes.findIndex((n) => n.state === 'lit') : -1;
    if (lit === this.drum) return;
    this.drum = lit; if (lit >= 0) this.h.audio.beep(DRUM[lit % DRUM.length], 0.4, 0.1);
  }
  /** Tiếng của việc riêng từng ải: nghe là biết xong một bước, xong cả việc hay hỏng lượt. */
  private sideSound(e: VucFx) {
    const a = this.h.audio, s = this.mode.side, at = this.pos(e);
    switch (e.e as SideFxKind) {
      // Trống mỗi chiếc một cao độ, đúng cao độ lúc nó nháy; việc khác thì cao dần theo tiến độ
      case 'step': if (e.s === 'trong') { a.explosion(at, false); a.beep(DRUM[Math.max(0, s?.nodes.findIndex((n) => Math.hypot(n.x - e.x, n.z - e.z) < 0.5) ?? 0) % DRUM.length], 0.5, 0.22); } else if (e.s === 'hon') a.beep(520 + 60 * (s?.got ?? 0), 0.16, 0.07); else { a.clash(at); a.beep(620 + 90 * Math.min(6, s?.got ?? 0), 0.1, 0.1); } break;
      case 'fail': a.beep(180, 0.35, 0.18); break;
      case 'done': a.chime(); break;
      case 'dump': a.clash(at); setTimeout(() => a.explosion(at, false), 380); break;
      case 'jet': a.clash(at); a.whoosh(); for (const w of [0, 700, 1500, 2300]) setTimeout(() => a.splash(at, 0.8), w); break;
      case 'pour': a.whoosh(); a.splash(at, 0.5); break;
      case 'nova': if (e.s === 'trong') { a.explosion(at, true); a.beep(82, 1.2, 0.24); } else { a.explosion(at, false); a.whoosh(); } break;
      case 'trap': a.whoosh(); a.clash(at); break;
      case 'ice': a.clash(at); a.splash(at, 0.7); break;
      case 'chain': a.zap(at, true); break;
      case 'dash': a.clash(at); a.whoosh(); break;
    }
  }

  /** Nhịp của phim: tiếng, rung, tia. */
  private beat(k: string, id: SceneId) {
    const a = this.h.audio, b = this.mode.boss, x = b?.x ?? 0, z = b?.z ?? 0, up = this.at.set(0, 1, 0).clone(), puff = (dx: number, y: number, dz: number, hex: number, n: number, v: number, s: number, l = 1, g = 8) => this.h.effects.burst(new THREE.Vector3(x + dx, y, z + dz), up, hex, n, v, s, l, g), shake = (v: number) => { if (!this.h.reduced()) this.h.shake(v); };
    // Bụi và hơi nước mềm; `puff` chỉ còn lo vụn và tia lửa nhỏ
    const soft = (what: 'dust' | 'steam', dx: number, y: number, dz: number, n: number, v: number, s: number, l: number) => this.visuals.puff(what, x + dx, (b?.y ?? 0) + y, z + dz, this.mode.time, this.h.reduced() ? Math.ceil(n / 2) : n, v, s, l);
    switch (k) {
      case 'leap': a.whoosh(); break;
      case 'bell': a.chime(); break;
      case 'strike': a.explosion(null, true); a.clash(null); shake(1.22); break;
      case 'land': a.clash(null); shake(0.82); break;
      case 'rumble': a.explosion(null, false); shake(0.7); break;
      case 'crash': a.explosion(null, true); a.clash(null); shake(1.4); puff(3, 1.4, 0, 0x1c1f23, 30, 11, 0.08, 1.4, 12); puff(3, 1.8, 0, 0xffb050, 26, 9, 0.05, 0.8); soft('dust', 3, 1, 0, 16, 6, 2.1, 1.6); break;
      case 'vent': a.whoosh(); a.splash(null, 0.3); for (const s of [-1.8, 1.8]) { soft('steam', s, id.startsWith('chet_') ? 1.5 : 3.8, 0, 9, 3.4, 1.5, 1.2); puff(s, 3.8, 0, 0xff8a3a, 12, 6, 0.05, 0.7); } break;
      // Nhịp gầm của phim ra mắt là lúc boss nói; phim gục thì đã trăn trối từ lúc hết máu
      case 'roar': if (id === b?.kind) this.speak(0); shake(1.6);
        if (id === 'suu' || id === 'chet_suu' || id === 'mui' || id === 'chet_mui' || id === 'ngo' || id === 'chet_ngo' || id === 'dan' || id === 'chet_dan' || id === 'dau' || id === 'chet_dau' || id === 'tuat' || id === 'chet_tuat' || id === 'ty_rat' || id === 'chet_ty_rat' || id === 'mao' || id === 'than' || id === 'chet_than' || id === 'thiet_giac' || id === 'chet_thiet_giac') break; // Hạt do từng boss vẽ theo thân.
        // Rắn gầm sát máy quay: bụi đá xám che mất ngực, nên chỉ hất nước thấp ở hai bên sườn
        if (id === 'ti_snake') { const c = Math.cos(b?.yaw ?? 0), s = Math.sin(b?.yaw ?? 0); for (const d of [-2.6, 2.6]) puff(d * c + s, 0.5, c - d * s, 0xbfeef0, 14, 4, 0.07, 0.8, 12); break; }
        if (id !== 'hac_long_dia_tam') { soft('dust', 0, 0.3, 3, 10, 5, 1.5, 1.2); puff(0, 0.3, 3, 0x8b8578, 14, 8, 0.06, 1.2, 9); } break;
      case 'ripple': a.splash(null, 0.25); break;
      case 'splash': a.splash(null, 1); a.explosion(null, false); shake(1); for (let i = 0; i < 4; i++) if (id === 'ti_snake') puff(Math.sin(i * 1.57) * 2.6, 0.3, Math.cos(i * 1.57) * 2.6, 0xbfeef0, 40, 5.5, 0.045, 0.8, 12); else { soft('steam', Math.sin(i * 1.57) * 2, 0.6, Math.cos(i * 1.57) * 2, 5, 5, 1.5, 1.1); puff(Math.sin(i * 1.57) * 2, 0.6, Math.cos(i * 1.57) * 2, 0xbfeef0, 30, 11, 0.05, 1.4, 11); } break;
      case 'claws': a.clash(null); a.whoosh(); puff(-2.6, 3.6, 3, 0xfff0b0, 16, 6, 0.05, 0.5); puff(2.6, 3.6, 3, 0xfff0b0, 16, 6, 0.05, 0.5); break;
      case 'dark': a.beep(58, 1.6, 0.25); break;
      case 'lamps': a.click(null, 500); setTimeout(() => a.click(null, 620), 350); setTimeout(() => a.click(null, 760), 700); break;
      case 'eye': a.beep(92, 0.9, 0.3); a.zap(null, false); break;
      // Hắc Long tự vẽ tia lửa tại từng khớp bằng DragonFx.
      case 'handL': case 'handR': a.explosion(null, true); shake(1.2); break;
      case 'coreOut': a.explosion(null, true); shake(1.4); break;
      case 'rise': a.explosion(null, false); shake(0.5); break;
      case 'chain': a.clash(null); setTimeout(() => a.clash(null), 380); break;
      case 'fall': a.explosion(null, true); shake(1.5); for (const s of [-2.5, 0, 2.5]) { soft('dust', s, 0.4, 0, 8, 5, 2, 1.7); puff(s, 0.3, 0, 0x8b8578, 10, 6, 0.06, 1.6, 9); } break;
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
      this.film = { id, t: want - 0.001, at: b ? filmFrame(id, b, this.h.boxes, m.devices) : undefined };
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
  frame(dt: number, view: Character, alpha = 1) {
    const m = this.mode, t = m.time;
    this.playFilm(dt);
    this.visuals.voice = m.boss && this.h.audio.bossVoice(m.boss.kind);
    this.visuals.update(m, t, dt, m.host.chars, view, alpha); this.drumCall();
    this.lairCries();
    if (this.lines !== m.kind) { this.lines = m.kind; void this.h.audio.preloadCries(lineFiles(m.kind)); }
  }
}
