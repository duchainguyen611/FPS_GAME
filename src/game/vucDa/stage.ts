import { stirs } from './stirs';
import * as THREE from 'three';
import type { MakeBeat } from './art/making';
import type { DeviceLook } from './devices';
import type { Audio3D, RotorAt } from '../../audio/audio';
import { bossSound } from '../../audio/bossSynth';
import { mobSound } from '../../audio/mobSynth';
import { dieCryAt, MOB_CRY } from '../../audio/monster';
import { keybinds } from '../../core/keybinds';
import type { InputSource } from '../../net/netInput';
import { VucDaHud } from '../../ui/vucDaHud';
import type { AABB } from '../../world/collision';
import type { Character } from '../character';
import type { Effects } from '../effects';
import { inRoom } from '../../world/kheVong/layout';
import { BANDAGE_BEATS } from '../fpBandage';
import type { HacLongView } from './bosses/hac_long_dia_tam';
import { GIFTS } from './an';
import { BOSSES, MOBS, RULES, type MobKind } from './config';
import { beatsBetween, castOpening, filmClear, filmFrame, sceneCam, SCENES, type CamPose, type Frame, type SceneId } from './cutscene';
import { dropPose, liftHeard, rescuePath } from './chopperPath';
import { facing, hushAt, introSecs, sayAt, standAt } from './entrance';
import { filmFiles, filmTrack } from './filmSound';
import { boastHits } from './boast';
import { bossLine, LAST_WORDS, lineFiles, LINES, lineSecs, recorded, TAUNTS, tauntLine, type Cue, type Moment } from './lines';
import type { Voice } from './mouth';
import type { VucDaMode, VucFx } from './mode';
import { MOVES } from './moves';
import { FINALE, HIT, opening, PILOT, ROTOR } from './opening';
import type { SideFxKind } from './sideTypes';
import { along, fwd } from './strikes';
import { Between } from './between';
import { stepFiles, Tread, TREAD } from './steps';
import { fitView } from '../cameraView';
import { Glide, TalkCam } from './talkCam';
import { VucDaVisuals } from './visuals';
import { INTRO, type BossKind, type Skill } from './zodiac';

/** Những thứ phần trình diễn mượn của Game. */
export interface StageHost {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; boxes: AABB[]; audio: Audio3D; effects: Effects;
  shake(k: number): void;
  announce(text: string): void;
  /** Boss nói: chữ tiếng Việt hiện ở bộ đàm. */
  monsterRadio(text: string, secs: number): void;
  /** Người trong phim mở màn nói: chữ tiếng Việt hiện cả trong phim. `mine`: người chơi máy này. */
  filmRadio(name: string, text: string, mine: boolean): void;
  /** Người chơi có bật giọng nói không; tắt thì chỉ hiện chữ. */
  voiceOn(): boolean;
  /** Bình minh dâng lên sau khi hạ boss cuối (0..1). */
  dawn(k: number): void;
  /** Tắt rung và chớp theo cài đặt Giảm hiệu ứng. */
  reduced(): boolean;
}
/** Độ to và độ gần của máy bay trong phim mở màn: bay tới to dần, sà qua máy quay to nhất, treo thì đều, bay đi thì xa dần. */
const rotorShape = (n: number): RotorAt[] => { const { leave: L, gone } = opening(n); return [[0, 0.7, 0.45, 1.07], [1.4, 1.2, 0.7, 1.07], [3, 1.9, 1, 1.05], [4.4, 1.4, 0.95, 1], [L, 1.4, 0.95, 1], [L + 1.2, 1.2, 0.8, 0.98], [L + 3, 0.6, 0.45, 0.93], [gone, 0, 0.1, 0.92]]; };
/** Dải tiếng phim được lệch hình chừng này giây. */ const STRIP_SLIP = 0.15;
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

/** Loa câm: mọi hàm tiếng gọi vào đây đều im. */ const HUSH = new Proxy({} as StageHost['audio'], { get: () => () => undefined });

/** Trình diễn của Vượt ải trên một máy: hình, tiếng, phim ra mắt boss, HUD. Không đụng luật. */
export class VucDaStage {
  readonly visuals: VucDaVisuals;
  private at = new THREE.Vector3();
  private film: { id: SceneId; t: number; at?: Frame } | null = null;
  /** Cửa hang vừa báo sắp thả quái, quái đã thấy mặt, và lúc con kế được kêu. */
  private lairs: { x: number; y: number; z: number; until: number }[] = [];
  private seen = new Set<number>();
  private cryAt = 0;
  /** Quái vừa gục đang chờ tới lượt kêu, và lúc con gần nhất được kêu. */ private dying: { at: number; pos: THREE.Vector3; size: 0 | 1 | 2; id: number }[] = []; private dieAt = -9; private dieSaid = -9;
  private lines: BossKind | null = null;
  private saidDown = 0;
  /** Tắt tiếng băng bó đang kêu của từng người (gục giữa chừng thì ngừng). */
  private cloth = new Map<number, () => void>();
  constructor(readonly mode: VucDaMode, readonly hud: VucDaHud, private h: StageHost, private me: () => Character) {
    this.visuals = new VucDaVisuals(h.scene, h.boxes, {
      burst: (p, n, color, count, speed, size, life, gravity) => h.effects.burst(p, n, color, h.reduced() ? Math.ceil(count * 0.5) : count, speed, size, life, gravity),
      shake: (at, k) => this.shake(at, k), reduced: () => h.reduced(), made: (look, beat, at) => this.madeSound(look, beat, new THREE.Vector3(at.x, at.y, at.z)),
    });
    h.audio.setCalm(true);
    mode.onFx = (e) => this.event(e);
  }
  /** Tiếng lúc boss làm ra đạo cụ: mỗi món một tiếng ra tay, một tiếng tới nơi, hai món làm cùng lúc thì chỉ kêu một lần. */
  private madeAt: Record<string, number> = {};
  private madeSound(look: DeviceLook, beat: MakeBeat, at: THREE.Vector3) {
    const a = this.h.audio, yard = beat === 'rise' || beat === 'lock', key = (yard ? '' : look.replace('High', '')) + beat, now = this.mode.time; if (Math.abs(now - (this.madeAt[key] ?? -9)) < 0.25) return; this.madeAt[key] = now;
    if (beat === 'tug' || beat === 'lock') { a.clash(at); return; }
    if (beat === 'rise') { a.bombLand(at, 0.45); a.impact(at, 'dirt'); return; }
    if (beat === 'go') { if (look === 'hook') { a.knifeWall(at, true); a.clash(at); } else if (look === 'feather' || look === 'shell') a.whoosh(); else if (look === 'mirror' || look === 'bellshadow') { a.beep(1244, 0.5, 0.05); a.beep(1865, 0.7, 0.03); } else a.bombLand(at, 0.7); return; }
    switch (look) {
      case 'feather': a.knifeWall(at, true); break;
      case 'mound': a.impact(at, 'dirt'); a.land(at, 0.8); break;
      case 'shell': a.land(at, 0.9); break;
      case 'crackbox': a.bombLand(at, 1); a.impact(at, 'wood'); break;
      case 'mirror': case 'bellshadow': a.impact(at, 'glass'); break;
      default: a.impact(at, 'glass');   // băng mọc lên
    }
  }
  /** Tắt tiếng cánh quạt của phim mở màn. */ private blades: (() => void) | null = null;
  /** Trực thăng đang đón để lưu game. */ private lift: ReturnType<Audio3D['hover']> = null;
  dispose() { this.blades?.(); this.lift?.stop(); this.reel?.s.stop(); this.h.audio.stopBossSkills(); this.h.audio.setCalm(false); this.visuals.dispose(); this.mode.onFx = () => {}; this.mode.dispose(); }
  private shake(at: { x: number; z: number }, k: number) { if (!this.h.reduced()) this.h.shake(k * Math.max(0, 1 - Math.hypot(at.x - this.h.camera.position.x, at.z - this.h.camera.position.z) / 42)); }
  private pos(e: VucFx, up = 1) { return this.at.set(e.x ?? 0, (e.y ?? 0) + up, e.z ?? 0).clone(); }

  /** Phim đang chiếu (ra mắt boss hoặc cảnh kết); null: chơi bình thường. */
  get scene() { return this.film; }
  /** Bóng đổ phải vẽ lại mọi khung, xem {@link stirs}. */
  get lively() { return stirs(!!this.film, this.mode); }

  /** Boss nói một câu: giọng quái tiếng Anh, chữ tiếng Việt ở bộ đàm (người dùng 2026-12-29). Tắt giọng hoặc giọng chưa tải xong thì chỉ hiện chữ. */
  private say(kind: BossKind, file: string, vi: string) { this.h.monsterRadio(vi, Math.max(6, lineSecs(file) + 0.6)); if (this.h.voiceOn()) this.h.audio.bossSay(kind, file); }
  /** Câu riêng của từng boss ở lúc này. */
  private speak(i: Moment, kind: BossKind = this.mode.boss?.kind ?? this.mode.kind) { this.say(kind, bossLine(kind, i), LINES[kind][i][1]); }
  /** Quái con gục kêu đúng tiếng lúc nó ra hang, ngay chỗ nó ngã (người dùng 2026-12-31); cả đám gục một lúc thì lần lượt vài con. */
  private dieCry(e: VucFx) {
    const t = this.mode.time, at = dieCryAt(t, this.dieAt <= t + MOB_CRY.dieWait ? this.dieAt : -9), kind = MOBS[e.mob as MobKind];
    if (at === null || !kind) return;
    this.dieAt = at; this.dying.push({ at, pos: this.pos(e), size: SIZE[kind.size], id: e.id });
  }
  private dieCries() {
    const t = this.mode.time;
    if (this.dieSaid > t) this.dieSaid = -9;   // trận mới, đồng hồ chạy lại từ đầu
    while (this.dying.length && t - this.dying[0].at > MOB_CRY.dieGap) this.dying.shift();   // máy vừa khựng: con lỡ lượt thì thôi, không kêu dồn
    if (!this.dying.length || t < Math.max(this.dying[0].at, this.dieSaid + MOB_CRY.dieGap)) return;
    const o = this.dying.shift()!; this.dieSaid = t;
    this.h.audio.mobCry(this.mode.kind, o.pos, o.size, o.id, true);
  }
  /** Quái con kêu lúc từ hang chạy ra, ngay tại miệng hang: nghe là biết quái ra từ phía nào. */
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
    if (e.k === 'state' || e.k === 'expose' || e.k === 'phase' || e.k === 'final' || e.k === 'bossDie') a.stopBossSkills();
    // Ba phim gục này có nhịp âm thanh và hạt riêng, tránh phát hai lần.
    const customFall = e.k === 'bossDie' && (e.b === 'suu' || e.b === 'mui' || e.b === 'ngo' || e.b === 'dan' || e.b === 'dau' || e.b === 'tuat' || e.b === 'ty_rat' || e.b === 'mao' || e.b === 'than' || e.b === 'thiet_giac');
    if (!customFall) this.visuals.event(e, m.time, this.me());
    this.hud.event(e, m, me);
    switch (e.k) {
      case 'state': if (e.p === 'wave') a.siren(1); else if (e.p === 'station') { a.chime(); this.h.announce(RADIO.station); } else if (e.p === 'hint') a.chime(); else if (e.p === 'lift') a.clash(null); else if (e.p === 'defeat') { a.stinger('lose'); this.h.announce(RADIO.defeat); } break;
      case 'door': this.lairs = [...this.lairs.filter((l) => m.time < l.until + LAIR.secs), { x: e.x ?? 0, y: (e.y ?? 0) + 1.2, z: e.z ?? 0, until: e.until ?? m.time }]; if (e.big) a.siren(1); break;
      case 'mud': a.splash(this.pos(e), 0.5); break;
      case 'mobDie': this.dieCry(e); break;
      case 'relicGun': if (e.c === me.id) this.hud.note(`Nhận ${GIFTS[e.id]?.name ?? 'súng tạo tác'}`, `Bấm ${keybinds.label('slot1')} lần nữa để đổi qua lại với súng chính`, 6, 'good'); break;
      case 'slam': this.mobSkill(e); break;
      case 'cast': if (MOBS[e.mob]?.size === 'elite') this.mobSkill(e, true); break;
      case 'pillar': a.explosion(this.pos(e), true); a.clash(this.pos(e)); break;
      case 'splash': a.splash(this.pos(e), 1); break;
      case 'saved': a.chime(); break;
      case 'expose': a.chime(); this.h.announce(RADIO.expose); break;
      case 'final': a.explosion(this.pos(e), false); a.siren(1); break;
      // Phá giáp: xong một bước nghe cao dần, hụt thì trầm xuống
      case 'baited': a.clash(this.pos(e)); a.beep(620, 0.14, 0.14); break;
      case 'lockOut': a.clash(this.pos(e)); a.beep(700, 0.12, 0.12); break;
      case 'step': a.beep(780 + 120 * (e.i ?? 1), 0.2, 0.16); break;
      case 'missed': a.beep(200, 0.4, 0.18); break;
      case 'bossSay': { const k = e.b as BossKind, l = TAUNTS[k]?.[e.c as Cue]?.[e.i]; if (l) this.say(k, tauntLine(k, e.c as Cue, e.i), l[1]); break; }
      case 'phase': this.speak(e.p === 2 ? 2 : 1, e.b as BossKind); break;
      case 'bossDie': this.speak(LAST_WORDS, e.b as BossKind); break;   // tiếng gục ở filmSound.ts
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

  /** Quái con tung chiêu (`warn`: con tinh nhuệ bắt đầu lấy đà). Cắn, cào thường không có tiếng, cho khỏi rối tai. */
  private mobSkill(e: VucFx, warn = false) {
    const sound = mobSound(e.mob), at = this.pos(e, warn ? 0 : 1);
    if (sound) this.h.audio.mobSkill(sound, at, at.distanceTo(this.h.camera.position), warn);
  }

  private treads = new Tread();
  /** Boss đi lại thì mỗi bàn chân nện xuống là một tiếng "uỳnh" (người dùng 2027-01-02). Lúc chiếu phim thì im: dải tiếng phim đã có bước chân. */
  private footfalls(dt: number) {
    const b = this.mode.boss, s = this.treads.step(this.film ? undefined : this.visuals.boss?.root, b, dt);
    if (s && b) this.h.audio.tread(s.file, this.at.set(b.x, b.y + 0.3, b.z), s.gain, TREAD.ref);
  }
  /** Máy chủ và máy khách nhận một bossFire mỗi nhịp, kể cả khi một nhịp có nhiều vùng đánh. */
  private skillSound(e: VucFx) {
    const m = this.mode, audio = this.h.audio, b = m.boss, view = this.visuals.bossView;
    const kind = e.b as BossKind, skill = e.a as Skill, beat = e.n ?? 0;
    const sound = bossSound(kind, skill, beat);
    if (!sound) return;
    const at = this.pos(e), breath = sound === 'breath';
    const source = breath && view && kind === 'hac_long_dia_tam' ? (view as HacLongView).breathSource(new THREE.Vector3()) : at;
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
    // Phim xuất hiện và phim chết có dải tiếng riêng từng boss (filmSound.ts): ở đây chỉ còn rung, bụi, tia
    const own = filmTrack(id), a = own ? HUSH : this.h.audio, b = this.mode.boss, x = b?.x ?? 0, z = b?.z ?? 0, up = this.at.set(0, 1, 0).clone(), puff = (dx: number, y: number, dz: number, hex: number, n: number, v: number, s: number, l = 1, g = 8) => this.h.effects.burst(new THREE.Vector3(x + dx, y, z + dz), up, hex, n, v, s, l, g), shake = (v: number) => { if (!this.h.reduced()) this.h.shake(v); };
    // Bụi và hơi nước mềm; `puff` chỉ còn lo vụn và tia lửa nhỏ
    const soft = (what: 'dust' | 'steam', dx: number, y: number, dz: number, n: number, v: number, s: number, l: number) => this.visuals.puff(what, x + dx, (b?.y ?? 0) + y, z + dz, this.mode.time, this.h.reduced() ? Math.ceil(n / 2) : n, v, s, l);
    switch (k) {
      case 'leap': a.whoosh(); break;
      // Điềm báo lúc sân còn vắng: đất run, bụi xì ra đúng chỗ boss sắp hiện
      case 'tease': { shake(0.3); const r = this.visuals.boss?.root.position; if (r && b) { const wet = id === 'ti_snake' || id === 'hac_long_dia_tam' || id === 'thiet_giac'; soft(wet ? 'steam' : 'dust', r.x - x, Math.max(0.2, r.y - b.y) , r.z - z, 12, 2.2, 1.5, 2); } break; }
      case 'step': shake(0.14); break;
      case 'finale': a.film(FINALE, 0.85); shake(0.5); break;
      case 'bell': a.chime(); break;
      case 'strike': a.explosion(null, true); a.clash(null); shake(1.22); break;
      case 'land': a.clash(null); shake(0.82); break;
      case 'rumble': a.explosion(null, false); shake(0.7); break;
      case 'crash': a.explosion(null, true); a.clash(null); shake(1.4); puff(3, 1.4, 0, 0x1c1f23, 30, 11, 0.08, 1.4, 12); puff(3, 1.8, 0, 0xffb050, 26, 9, 0.05, 0.8); soft('dust', 3, 1, 0, 16, 6, 2.1, 1.6); break;
      case 'vent': a.whoosh(); a.splash(null, 0.3); for (const s of [-1.8, 1.8]) { soft('steam', s, id.startsWith('chet_') ? 1.5 : 3.8, 0, 9, 3.4, 1.5, 1.2); puff(s, 3.8, 0, 0xff8a3a, 12, 6, 0.05, 0.7); } break;
      // Boss không gầm thành tiếng (người dùng 2027-01-01): chỉ có rung và bụi. Đang nói thì rung nhẹ để còn nhìn thấy miệng
      case 'roar': shake(b && id === b.kind ? 0.5 : 1.6);
        if (id === 'suu' || id === 'chet_suu' || id === 'mui' || id === 'chet_mui' || id === 'ngo' || id === 'chet_ngo' || id === 'dan' || id === 'chet_dan' || id === 'dau' || id === 'chet_dau' || id === 'tuat' || id === 'chet_tuat' || id === 'ty_rat' || id === 'chet_ty_rat' || id === 'mao' || id === 'than' || id === 'chet_than' || id === 'thiet_giac' || id === 'chet_thiet_giac') break; // Hạt do từng boss vẽ theo thân.
        // Rắn gầm sát máy quay: bụi đá xám che mất ngực, nên chỉ hất nước thấp ở hai bên sườn
        if (id === 'ti_snake') { const c = Math.cos(b?.yaw ?? 0), s = Math.sin(b?.yaw ?? 0); for (const d of [-2.6, 2.6]) puff(d * c + s, 0.5, c - d * s, 0xbfeef0, 14, 4, 0.07, 0.8, 12); break; }
        if (id !== 'hac_long_dia_tam') { soft('dust', 0, 0.3, 3, 10, 5, 1.5, 1.2); puff(0, 0.3, 3, 0x8b8578, 14, 8, 0.06, 1.2, 9); } break;
      // Đang nói mà ra đòn: rung nhẹ, bụi dưới chân, không che mặt
      case 'show': shake(0.55); soft('dust', 0, 0.25, 0, 7, 4.5, 1.1, 0.9); break;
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
      case 'fall': if (id === 'than') break; a.explosion(null, true); shake(1.5); for (const s of [-2.5, 0, 2.5]) { soft('dust', s, 0.4, 0, 8, 5, 2, 1.7); puff(s, 0.3, 0, 0x8b8578, 10, 6, 0.06, 1.6, 9); } break;
      case 'drain': a.splash(null, 0.8); setTimeout(() => a.splash(null, 0.5), 450); setTimeout(() => a.splash(null, 0.3), 900); break;
      case 'clear': a.chime(); break;
      case 'dawn': a.stinger('win'); this.h.announce(RADIO.victory); break;
    }
  }

  /** Các nhịp của phim đã phát tới giây này. */ private cued = 0;
  /** Cập nhật phim; gọi trước khi đặt máy quay mỗi khung. */
  private playFilm() {
    const m = this.mode, b = m.boss, slain = m.phase === 'slain', final = m.phase === 'victory';
    const open = m.openT, id: SceneId | null = open >= 0 ? 'mo_dau' : !b ? null : slain ? `chet_${b.kind}` : final ? `ket_${b.kind}` : b.state === 'intro' ? b.kind : null;
    const want = open >= 0 ? open : slain ? RULES.slain - m.left : final ? RULES.outro - m.left : b?.filmT ?? 0;
    if (final) { const k = Math.min(1, Math.max(0, (want - 2.6) / 2.4)); this.h.dawn(k); this.visuals.dawn = k; }
    if (id !== 'mo_dau' && this.blades) { this.blades(); this.blades = null; }   // trực thăng chỉ kêu trong phim mở màn; phim bị cắt ngang thì tắt ngay, không rò sang phim boss
    if (!id) { this.playStrip(null, 0); if (this.film) { this.hud.cut(); this.film = null; } return; }
    if (this.film?.id !== id || want < this.film.t - 1) {   // chiếu lại từ đầu (trận dựng lại) thì xếp lại phim
      this.cued = want < 0.5 - (SCENES[id].open ?? 0) ? -99 : want;
      if (id === 'mo_dau') {   // vào muộn vài giây (mạng chậm) thì tiếng máy bay nối từ chỗ đang chiếu
        castOpening(m.openN); const s = rotorShape(m.openN), k = Math.max(0, s.filter((v) => v[0] <= want).length - 1), from = (v: RotorAt): RotorAt => [Math.max(0, v[0] - want), v[1], v[2], v[3]];
        this.blades?.(); this.blades = this.h.audio.rotor(opening(m.openN).gone - want, s.slice(k).map(from), ROTOR);
      }
      this.film = { id, t: want - 0.001, at: b ? filmFrame(id, b, this.h.boxes, m.filmDevices) : undefined };
    }
    const f = this.film, was = this.cued;
    f.t = want;   // giờ trận lúc vẽ đã liền mạch (between.ts)
    const now = this.cued = Math.max(was, f.t);   // mạng chậm thì giờ trận có lúc lùi nhẹ: nhịp nào cũng chỉ một lần, không sót
    // Nhịp rơi vào lúc boss đứng nói thì bỏ: lúc đó đã có màn ra oai
    const talking = (t: number) => !!b && id === b.kind && t > standAt(id) && t < hushAt(id);
    for (const v of beatsBetween(id, was, now)) if (!talking(v.at)) this.beat(v.k, id);
    this.playStrip(id, b && id === b.kind ? introSecs(b.kind) - Math.max(0, b.until - m.time) : want);
    if (b && id === b.kind) for (const at of boastHits(id)) if (was < at && now >= at) this.beat('show', id);
    if (b && id === b.kind && was < sayAt(id) && now >= sayAt(id)) this.speak(0);
    if (id === 'mo_dau') this.land(was, now);
  }
  /** Dải tiếng của phim đang chiếu. */ private reel: { id: SceneId; s: NonNullable<ReturnType<Audio3D['strip']>> } | null = null;
  /** Phát dải tiếng của phim `id`, phim đang ở giây thật `real`. Hình và tiếng lệch nhau quá (vào muộn, mạng khựng) thì nối lại đúng chỗ. */
  private playStrip(id: SceneId | null, real: number) {
    const r = this.reel, name = id && filmTrack(id);
    if (r && r.id === id && Math.abs(r.s.at() - real) < STRIP_SLIP) return;
    if (r) { r.s.stop(r.id === id ? 0.04 : 0.35); this.reel = null; }   // hết phim thì dư âm tắt dần, không cụt
    const s = name ? this.h.audio.strip(name, real) : null; if (id && s) this.reel = { id, s };
  }
  /** Trực thăng tới lưu game sau khi boss chết: có tiếng từ lúc bay tới; người xem bước qua cổng sang màn sau thì tắt luôn. */
  private playLift(view: Character) {
    const l = this.mode.ladder, here = !!l && liftHeard(l.stage, view.pos.x, view.pos.z);
    if (!l || !here) { this.lift?.stop(); this.lift = null; return; }
    if (!(this.lift ??= this.h.audio.hover(ROTOR))) return;
    const p = rescuePath(l.stage, l.t); this.lift.at(p, Math.hypot(p.x - view.pos.x, p.y - view.pos.y, p.z - view.pos.z));
  }
  /** Phim mở màn: mỗi người chạm đất có tiếng "bụp", bụi và rung đúng lúc đáp; phi công và đồng đội nói tiếng Anh, chữ tiếng Việt ở bộ đàm. */
  private land(was: number, now: number) {
    const team = this.mode.host.chars, o = opening(this.mode.openN), a = this.h.audio, hit = (at: number) => was < at && now >= at;
    for (const v of o.jumps) { const c = team[v.i]; if (!c || !hit(v.land)) continue; const p = this.at.copy(c.pos).clone(); a.film(HIT, 1.15); this.visuals.puff('dust', p.x, p.y + 0.12, p.z, this.mode.time, this.h.reduced() ? 3 : 9, 2.8, 0.8, 0.8); if (!this.h.reduced()) this.h.shake(0.5); }
    for (const v of o.cues) { const c = team[v.who]; if (!hit(v.at) || (v.who >= 0 && !c)) continue; this.h.filmRadio(c?.name ?? PILOT, v.vi, c === this.me()); if (this.h.voiceOn()) a.film(v.file, 1, true); }
  }
  /** Vẽ một nhân vật: trong phim mở màn thì đặt đúng tư thế ngồi trong khoang, đang rơi hay vừa đáp, vẽ xong trả lại như cũ. Luật và mạng không biết gì. */
  pose(c: Character, draw: () => void) {
    const team = this.mode.host.chars, i = this.film?.id === 'mo_dau' ? team.indexOf(c) : -1, n = this.mode.openN; if (i < 0 || i >= n) { draw(); return; }
    const d = dropPose(i, n, this.film!.t, c.pos.y), v = c.vel, k = this.kept, was = { crouch: c.crouchAmt, ground: c.onGround, yaw: c.yaw, pitch: c.pitch };
    k[0].copy(c.pos); k[1].copy(c.prevPos); k[2].copy(v);
    c.pos.set(d.x, d.y, d.z); c.prevPos.copy(c.pos); v.set(d.vx, d.vy, d.vz); c.crouchAmt = d.crouch; c.onGround = d.ground; c.yaw = c.pitch = 0;
    draw();
    c.pos.copy(k[0]); c.prevPos.copy(k[1]); v.copy(k[2]); c.crouchAmt = was.crouch; c.onGround = was.ground; c.yaw = was.yaw; c.pitch = was.pitch;
  }
  private kept = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private talkCam = new TalkCam(); private glide = new Glide();
  /** Cảnh boss đứng nói đã qua mấy phần; null: không phải lúc đó. */
  private facing() { const f = this.film, b = this.mode.boss, k = b && f?.id === b.kind ? facing(b.kind, f.t) : -1; return k >= 0 && k < 1 ? k : null; }
  /** Phép thử một điểm có thoáng cho máy quay không. */
  private roomy(id: SceneId, b: Parameters<typeof filmClear>[1]) { const open = filmClear(id, b, this.h.boxes, this.mode.filmDevices), at = SCENES[id].stage; return (x: number, y: number, z: number) => inRoom(at, x, z, 0.5) && open(x, y, z); }
  /** Máy quay bám mặt boss lúc nó nói câu ra mắt; null: không phải lúc đó. */
  private closeUp(): CamPose | null {
    const f = this.film!, b = this.mode.boss, view = this.visuals.boss, k = this.facing();
    if (!b || !view || k === null) { this.talkCam.reset(); return null; }
    return this.talkCam.pose(b.kind, view, k, this.step, b, () => this.roomy(f.id, b));
  }
  /** Miệng của boss ở khung này. Trong phim ra mắt thì từ trước câu nói tới hết phim chỉ theo tiếng: dáng gầm của phim không được tự há miệng. */
  private lips(): Voice | null {
    const b = this.mode.boss, v = b ? this.h.audio.bossVoice(b.kind) : null, f = this.film;
    if (!b || f?.id !== b.kind || !this.h.voiceOn() || !recorded(bossLine(b.kind, 0))) return v;
    const ramp = (x: number) => Math.min(1, Math.max(0, x)), hold = Math.min(ramp((f.t - standAt(b.kind) + 0.15) / 0.15), ramp((INTRO - f.t) / 0.3));
    return hold > 0 ? { open: v ? v.open * v.on : 0, on: Math.max(hold, v?.on ?? 0) } : v;
  }
  private readonly tail = new THREE.Vector3();
  private trailed = -1;
  /** Chân của thân boss đang vẽ, máy quay theo trễ một chút như người cầm máy. Chưa có hình thì bỏ trống. */
  private subject() {
    const r = this.visuals.boss?.root; if (!r || this.film!.id === 'mo_dau') return undefined;
    const t = this.film!.t, cut = SCENES[this.film!.id].shots.filter((v) => v.at <= t).length; this.tail.lerp(r.position, cut === this.trailed ? 1 - Math.exp(-this.step / 0.07) : 1); this.trailed = cut; return this.tail;
  }
  /** Giây của khung hình này. */ private step = 0;
  /** Chỗ đặt máy ở khung này: cảnh quay của phim, máy lúc boss nói, rồi lượn liền từ góc nói sang góc hiện tên. */
  private eyeAt(): CamPose {
    const f = this.film!, b = this.mode.boss, talk = this.closeUp(); if (talk) { this.glide.note(talk, b!, this.step); return talk; }
    const p = sceneCam(f.id, f.t, f.at, this.subject()); if (!b || f.id !== b.kind || f.t < hushAt(b.kind)) { this.glide.reset(); return p; }
    return this.glide.ease(p, b, f.t - hushAt(b.kind), INTRO - 0.1 - hushAt(b.kind), () => this.roomy(f.id, b));
  }
  /** Đặt máy quay theo phim. Trả false khi không có phim. */
  camera(): boolean {
    if (!this.film) return false;
    const c = this.h.camera, p = this.eyeAt(), t = this.film.t, calm = this.h.reduced(), s = calm ? 0 : p.shake;
    // Máy cầm tay: thở nhẹ vài xăng-ti-mét, không giật
    const w = calm ? 0 : 0.012 * Math.hypot(p.lx - p.x, p.ly - p.y, p.lz - p.z) ** 0.5, h = this.mode.time;
    const jump = Math.hypot(p.x - this.eye.x, p.z - this.eye.z) > 2; this.eye.set(p.x, p.y, p.z); this.aimed.set(p.lx, p.ly, p.lz); if (jump) this.out.clear();   // cắt cảnh: xếp lại ai phải tránh
    c.position.set(p.x + Math.sin(t * 31) * s, p.y + Math.sin(t * 37 + 1) * s, p.z);
    c.up.set(0, 1, 0); c.rotation.order = 'YXZ'; c.lookAt(p.lx + w * (Math.sin(h * 1.1) + 0.6 * Math.sin(h * 2.3 + 1)), p.ly + w * (Math.sin(h * 0.9 + 2) + 0.5 * Math.sin(h * 2.7)), p.lz + w * Math.sin(h * 1.3 + 4));
    if (p.roll) c.rotateZ(p.roll);
    if (Math.abs(c.fov - p.fov) > 0.01) { c.fov = p.fov; fitView(c); }
    return true;
  }

  private readonly eye = new THREE.Vector3(); private readonly aimed = new THREE.Vector3(); private readonly out = new Set<number>();
  /** Phim boss: người của đội đứng chắn ngay trước ống kính hoặc giữa máy và boss thì không vẽ, tới khi cắt sang cảnh khác (không hiện ra mất đi giữa cảnh). */
  hides(c: Character): boolean {
    if (!this.film || this.film.id === 'mo_dau') return false;
    if (this.out.has(c.id)) return true;
    const dx = this.aimed.x - this.eye.x, dz = this.aimed.z - this.eye.z, L = Math.hypot(dx, dz) || 1, x = c.pos.x - this.eye.x, z = c.pos.z - this.eye.z, on = (x * dx + z * dz) / L, off = Math.abs(x * dz - z * dx) / L;
    const block = on > -0.5 && ((on < L * 0.85 && off < 1.4) || (Math.hypot(x, z) < 4.5 && off < 0.9 * on + 0.6)); if (block) this.out.add(c.id);
    return block;
  }

  /** Mỗi khung hình, trước máy quay. */
  frame(dt: number, view: Character, alpha = 1) {
    this.between.show(this.mode, alpha, () => this.paint(dt, view, alpha));
  }
  private readonly between = new Between();
  private paint(dt: number, view: Character, alpha: number) {
    const m = this.mode, t = m.time;
    this.step = dt; this.playFilm(); this.playLift(view);
    this.visuals.voice = this.lips();
    this.talkCam.still(); this.visuals.update(m, t, dt, m.host.chars, view, alpha); this.drumCall();
    if (this.visuals.boss) this.talkCam.alive(this.visuals.boss, t, dt, this.facing() === null ? null : this.visuals.voice?.open ?? 0);
    this.lairCries(); this.dieCries(); this.footfalls(dt);
    if (this.lines !== m.kind) { this.lines = m.kind; void this.h.audio.preloadCries([...lineFiles(m.kind), ...filmFiles(m.kind), ...stepFiles(m.kind)]); }
  }
}
