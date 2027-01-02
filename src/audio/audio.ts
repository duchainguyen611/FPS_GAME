import type { Vector3 } from 'three';
import type { ShotSound } from '../game/weapons';
import type { Voice } from '../game/vucDa/mouth';
import { curveAt, mouthCurve, loudest } from './envelope';
import { hordeLine, MOB_CRY, MOB_RATE, NATURAL, NATURAL_RATE } from './monster';
import { clothLayers, type ClothBeat } from './bandageSynth';
import { bossLayers, playBossLayer, type BossSound } from './bossSynth';
import { mobLayers, type MobSound } from './mobSynth';
import { POINT_SOUND } from './infectionSynth';
import { CLIP_DRIFT, GUN_CLIPS } from './gunClips';
import { cueAt, MELEE_MIX, MELEE_CLIPS, MELEE_FILE, type MeleeSound } from './meleeSounds';
import { BUSES, CALM, mixPlan, type Bus, type Duck } from './mix';
import { impactLayers, reloadLayers, weaponShot, type Layer, type ReloadOpts } from './gunSynth';

/** Một mốc của tiếng trực thăng: giây, độ to, độ gần (0 xa, 1 sát), cao độ. */
export type RotorAt = readonly [at: number, loud: number, near: number, rate: number];
/** Khoảng cách tối thiểu (giây) giữa hai tiếng bị trúng đòn. */
const HURT_GAP = 0.3;
/** Dọn các chuỗi tiếng đã phát xong mỗi chừng này giây. */
const SWEEP_GAP = 0.25;
/** Trực thăng lưu game: độ to, cự ly còn nghe to trọn vẹn (m), cứ xa thêm chừng này mét thì đục đi. */
const HOVER = { level: 0.7, ref: 9, dull: 32 } as const;
/** Trình duyệt tự ngắt tiếng: thử bật lại cách nhau chừng này (mili giây). */
const REVIVE_GAP = 500;
/** Tần số lấy mẫu của các file tiếng kêu (public/assets/audio/creatures). */
const CRY_RATE = 24000, /** Dải tiếng của phim. */ STRIP_RATE = 48000;
/** Tần số lấy mẫu của tiếng súng dựng sẵn (public/assets/audio/guns). */
const GUN_RATE = 44100;
/** Hàm boss đi trước tiếng chừng này giây (một, hai khung hình), để hình hiện ra đúng lúc tai nghe; `CRY_IN`, `CRY_OUT`: tiếng nhận và trả hàm cho hoạt ảnh. */
const CRY_LEAD = 0.02, CRY_IN = 0.05, CRY_OUT = 0.2;
/** Tiếng bị cắt ngắn thì tắt dần ở chừng này phần cuối. */
const FADE = 0.5;

/** Âm thanh 3D tổng hợp bằng Web Audio API (HRTF) — chưa cần file âm thanh. */
export class Audio3D {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private panners: PannerNode[] = [];
  private pannerIdx = 0;
  /**
   * Bộ định vị riêng cho tiếng dài (lựu nổ, lựu chớp, khói, ~1–1,6 s): dùng chung vòng 24 bộ với tiếng súng / bước chân thì
   * lúc đấu súng chỉ ~0,2 s sau bộ của tiếng nổ đã bị tiếng khác lấy — dời đi chỗ khác, tầm nghe đặt lại 2–6 m — nên
   * lựu nổ ở xa gần như im (người dùng 2026-12-14: "bom lựu ném xa sao không có tiếng").
   */
  private longPanners: PannerNode[] = [];
  private longIdx = 0;
  volume = 0.7;
  /**
   * Bộ định vị riêng cho tiếng nạp đạn (dài tới vài giây): dùng chung vòng tiếng súng thì bị lấy mất giữa chừng,
   * dùng chung bộ của lựu thì nhiều người nạp cùng lúc chiếm mất bộ của tiếng nổ (lỗi 2026-12-14) → tách riêng.
   */
  private reloadPanners: PannerNode[] = [];
  private reloadIdx = 0;

  /** Bộ định vị riêng cho tiếng kêu của boss và quái vật: tiếng dài, dùng chung thì bị tiếng súng kế tiếp kéo đi chỗ khác. */
  private cryPanners: { p: PannerNode; end: number; skill?: GainNode; fire?: boolean; level?: number }[] = [];

  /** Không dựng bộ tiếng: trận chạy nháp dưới màn hình chờ (Game.rehearse) phải im hẳn. */
  muted = false;
  ensure() {
    if (this.muted) return;
    if (this.ctx && (this.broken || this.ctx.state === 'closed')) { this.wanted = true; this.rebuild(); return; }
    if (this.ctx) { this.wanted = true; if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => { /* thử lại ở revive */ }); return; }
    const made = this.ctx = new AudioContext();
    this.broken = false;
    this.wanted = true;
    // Trình duyệt tự ngắt giữa trận (đổi tai nghe, thiết bị ra lỗi, máy ngủ): bật lại, không thì im tới hết trận
    // Vừa gọi chạy vừa gọi dừng thì trình duyệt bỏ qua lệnh dừng (bộ tiếng lúc đó còn đang đứng): chạy lên rồi mới dừng lại
    made.onstatechange = () => { if (!this.wanted && made.state === 'running') this.pause(); else this.revive(); };
    // Thiết bị ra hoặc luồng tính tiếng hỏng: trình duyệt bỏ luôn bộ tiếng này, bật lại không được, phải dựng bộ mới
    made.addEventListener?.('error', () => { if (this.ctx === made) { this.broken = true; this.revive(); } });
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.busOf = new WeakMap(); this.ducks.clear(); this.squadAt = -1; this.limiter = null;
    for (const b of BUSES) { const g = this.ctx.createGain(); g.connect(this.master); this.buses[b] = g; }
    if (this.calm) this.wireCalm();
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 30; i++) {
      const p = this.ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.rolloffFactor = 1.1;
      p.connect(this.buses.world);
      (i < 6 ? this.longPanners : this.panners).push(p);
    }
    for (let i = 0; i < 6; i++) {
      const p = this.ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.rolloffFactor = 1.1;
      p.connect(this.buses.world);
      this.reloadPanners.push(p);
    }
    for (let i = 0; i < 8; i++) {
      const p = this.ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.rolloffFactor = 1.1;
      p.connect(this.buses.world);
      this.cryPanners.push({ p, end: 0 });
    }
  }

  /** Mỗi nhóm tiếng một nút độ to; ngoài Vượt ải tất cả đứng ở mức 1 nên không đổi gì. */
  private buses = {} as Record<Bus, GainNode>;
  private busOf = new WeakMap<AudioNode, Bus>();
  private limiter: { cut: BiquadFilterNode; comp: DynamicsCompressorNode; trim: GainNode } | null = null;
  private calm = false;
  private ducks = new Map<Duck, number>();
  /** Lúc đồng đội bắn phát gần nhất còn được kêu. */
  private squadAt = -1;
  /** Bật, tắt bộ trộn êm tai (src/audio/mix.ts). Vượt ải bật lúc vào, tắt lúc rời; trong hang núi không có tiếng phố. */
  setCalm(on: boolean) {
    if (on === this.calm) return;
    this.calm = on;
    if (this.ctx) this.wireCalm();
    if (on) this.cutStreet(); else if (this.street) this.startAmbient();
  }
  private wireCalm() {
    const ctx = this.ctx!, { squad } = this.buses;
    this.ducks.clear();
    this.master.disconnect(); squad.disconnect();
    if (this.limiter) { this.limiter.cut.disconnect(); this.limiter.comp.disconnect(); this.limiter.trim.disconnect(); this.limiter = null; }
    if (!this.calm) {
      this.master.connect(ctx.destination); squad.connect(this.master);
      for (const b of BUSES) { const g = this.buses[b].gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(1, ctx.currentTime); }
      return;
    }
    const cut = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor(), trim = ctx.createGain(), l = CALM.limit;
    cut.type = 'lowpass'; cut.frequency.value = CALM.squadCut; cut.Q.value = 0;
    comp.threshold.value = l.threshold; comp.knee.value = l.knee; comp.ratio.value = l.ratio; comp.attack.value = l.attack; comp.release.value = l.release;
    trim.gain.value = CALM.trim;
    squad.connect(cut).connect(this.master);
    this.master.connect(comp).connect(trim).connect(ctx.destination);
    this.limiter = { cut, comp, trim };
    this.remix();
  }
  /** Các nhóm khác nhỏ xuống trong `secs` giây để nghe rõ tiếng này. Ngoài Vượt ải không làm gì. */
  duck(kind: Duck, secs: number) {
    if (!this.calm || !this.ctx) return;
    this.ducks.set(kind, this.ctx.currentTime + secs);
    this.remix();
  }
  private remix() {
    const now = this.ctx!.currentTime, plan = mixPlan(this.ducks, now);
    for (const [k, until] of this.ducks) if (until <= now) this.ducks.delete(k);
    for (const b of BUSES) {
      const g = this.buses[b].gain;
      g.cancelScheduledValues(now);
      plan.forEach((p, i) => g.setTargetAtTime(p.levels[b], p.t, i || !this.ducks.size ? CALM.up : CALM.down));
    }
  }
  /** Bộ định vị dùng chung cho nhiều loại tiếng: nối sang đúng nhóm của tiếng sắp phát. */
  private route(p: AudioNode, bus: Bus) {
    if ((this.busOf.get(p) ?? 'world') === bus) return;
    p.disconnect(); p.connect(this.buses[bus]);
    this.busOf.set(p, bus);
  }

  /** Game đang muốn có tiếng (không phải tự tạm dừng). */
  private wanted = false;
  private reviveAt = -1e9;
  /** Bộ tiếng đang dùng đã báo lỗi, không cứu được. */
  private broken = false;
  private revive() {
    const c = this.ctx, now = performance.now(), dead = this.broken || c?.state === 'closed';
    if (!c || !this.wanted || (c.state === 'running' && !dead) || now - this.reviveAt < REVIVE_GAP) return;
    this.reviveAt = now;
    if (dead) this.rebuild();
    else c.resume().catch(() => { /* chưa được phép phát: lần sau thử lại */ });
  }
  /** Bỏ bộ tiếng hỏng, dựng lại đồ thị mới; file giọng đã giải mã dùng lại được, nhạc mua đồ và tiếng phố đang phát thì phát tiếp. */
  private rebuild() {
    const old = this.ctx, music = this.buyMusic?.beat, street = this.street;
    if (this.buyMusic) { clearTimeout(this.buyMusic.timer); this.buyMusic = null; }
    this.stopAmbient();
    this.ctx = null;
    if (old) { old.onstatechange = null; if (old.state !== 'closed') void old.close().catch(() => { /* đã chết */ }); }
    this.live.clear();
    this.panners = []; this.longPanners = []; this.reloadPanners = []; this.cryPanners = []; this.singing = []; this.speech = this.lastCry = null; this.packCry = { name: '', at: -1 };
    this.sweepAt = 0;
    this.mobSkills = [];
    this.ownBolt = null;
    this.lastHurt = -1;   // đồng hồ của bộ mới chạy lại từ 0
    this.ensure();
    if (street) this.startAmbient();
    if (music !== undefined) this.startBuyMusic(music);
  }

  /**
   * Chuỗi node của tiếng đã phát xong → lúc xong và node nối vào phần dùng chung. Bộ định vị và master sống cả trận, nên chuỗi
   * nào không tự gỡ thì vẫn nằm trong đồ thị tới lần dọn rác lớn kế tiếp; bắn dày vài nghìn chuỗi thừa làm luồng tiếng không
   * tính kịp và game mất tiếng (người dùng 2026-12-25).
   */
  private live = new Map<AudioNode, { end: number; tail: AudioNode }>();
  private sweepAt = 0;
  private track(tail: AudioNode, end: number, dest?: AudioNode, head = tail) {
    this.live.set(head, { end, tail });
    const up = dest && this.live.get(dest);
    if (up && up.end < end) up.end = end;
  }
  private sweep() {
    const t = this.ctx!.currentTime;
    if (t < this.sweepAt) return;
    this.sweepAt = t + SWEEP_GAP;
    for (const [n, l] of this.live) if (l.end + SWEEP_GAP < t) { l.tail.disconnect(); this.live.delete(n); }
  }
  /** Số chuỗi tiếng còn nối trong đồ thị. */
  get voices() { return this.live.size; }

  /** Tạm dừng / về menu / màn hình tải còn che: ngắt hẳn mọi âm thanh đang chạy (nhạc, tiếng bíp bom, tiếng phố). */
  pause() { this.wanted = false; if (this.ctx && this.ctx.state !== 'closed') void this.ctx.suspend().catch(() => { /* bộ tiếng vừa hỏng */ }); }
  resume(): Promise<void> { this.ensure(); this.wanted = true; return this.ctx?.resume() ?? Promise.resolve(); }

  /** Độ to chung của giọng boss Vượt ải và quái Đại Dịch. Âm lượng lớn thì thôi nâng thêm: quá ngưỡng của loa là rè. */
  get voiceGain() { return Math.min(1.3, 1 / Math.max(0.1, this.volume)); }
  setVolume(v: number) {
    this.volume = v;
    if (this.ctx) this.master.gain.value = v;
  }

  setListener(pos: Vector3, fx: number, fy: number, fz: number) {
    if (!this.ctx) return;
    this.revive();
    this.sweep();
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setValueAtTime(pos.x, t); l.positionY.setValueAtTime(pos.y, t); l.positionZ.setValueAtTime(pos.z, t);
      l.forwardX.setValueAtTime(fx, t); l.forwardY.setValueAtTime(fy, t); l.forwardZ.setValueAtTime(fz, t);
      l.upX.setValueAtTime(0, t); l.upY.setValueAtTime(1, t); l.upZ.setValueAtTime(0, t);
    } else {
      (l as any).setPosition(pos.x, pos.y, pos.z);
      (l as any).setOrientation(fx, fy, fz, 0, 1, 0);
    }
  }

  /**
   * Bộ định vị 3D dùng lại theo vòng: tạo PannerNode HRTF mới cho mỗi tiếng súng
   * rất tốn (có lúc > 20 ms) và làm game giật, nên tạo sẵn một lần.
   */
  private out(pos: Vector3 | null, refDist: number, long: boolean | 'reload' = false, bus: Bus = 'world'): AudioNode {
    if (!pos) return this.buses[bus];
    const p = long === 'reload' ? this.reloadPanners[this.reloadIdx++ % this.reloadPanners.length]
      : long ? this.longPanners[this.longIdx++ % this.longPanners.length] : this.panners[this.pannerIdx++ % this.panners.length];
    this.route(p, bus);
    return this.aim(p, pos, refDist);
  }
  /** Đặt bộ định vị vào chỗ phát tiếng; trả về node để nối tiếng vào (có lọc nếu bị tường che). */
  private aim(p: PannerNode, pos: Vector3, refDist: number): AudioNode {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    p.refDistance = refDist;
    p.positionX.setValueAtTime(pos.x, t); p.positionY.setValueAtTime(pos.y, t); p.positionZ.setValueAtTime(pos.z, t);
    // Bị tường / sàn che: tiếng bí (cắt âm cao) và nhỏ hơn
    const occ = this.occluder(pos);
    if (occ > 0.01) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 4200 - 3500 * occ;
      const g = ctx.createGain();
      g.gain.value = 1 - 0.5 * occ;
      f.connect(g).connect(p);
      this.track(g, t, undefined, f);
      return f;
    }
    return p;
  }

  /** Mức bị che của một nguồn âm (0 = nghe trực tiếp, 1 = sau tường + khác tầng); game gán vào. */
  occluder: (pos: Vector3) => number = () => 0;

  // ───────────── Nhạc (tự soạn bằng bộ tổng hợp) ─────────────
  musicOn = true;
  private buyMusic: { timer: number; gain: GainNode; beat: number } | null = null;

  /** Nốt nhạc có bao âm êm (attack ngắn, tắt dần). */
  private note(dest: AudioNode, t: number, freq: number, dur: number, gain: number, type: OscillatorType = 'triangle') {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    this.track(g, t + dur + 0.05, dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Nhạc cuối vòng: thắng (đi lên, trưởng), thua (đi xuống, thứ), MVP (đoạn kèn dài hơn). */
  stinger(kind: 'win' | 'lose' | 'mvp') {
    if (!this.ctx || !this.musicOn) return;
    const t = this.ctx.currentTime + 0.05, m = this.master;
    const seq: [number, number, number][] = kind === 'win'
      ? [[0, 523.3, 0.25], [0.12, 659.3, 0.25], [0.24, 784, 0.3], [0.38, 1046.5, 0.7]]
      : kind === 'lose'
        ? [[0, 440, 0.35], [0.2, 392, 0.35], [0.4, 349.2, 0.4], [0.62, 261.6, 0.9]]
        : [[0, 392, 0.2], [0.14, 523.3, 0.2], [0.28, 659.3, 0.2], [0.42, 784, 0.35], [0.7, 659.3, 0.18], [0.84, 784, 0.18], [0.98, 1046.5, 0.9], [0.98, 784, 0.9], [0.98, 659.3, 0.9]];
    for (const [dt, f, d] of seq) {
      this.note(m, t + dt, f, d, kind === 'lose' ? 0.07 : 0.09, 'triangle');
      this.note(m, t + dt, f * 2, d * 0.6, 0.02, 'sine');
    }
    // Bè trầm
    const root = kind === 'lose' ? 87.3 : 130.8;
    this.note(m, t, root, kind === 'mvp' ? 1.9 : 1.1, 0.12, 'sine');
    if (kind !== 'lose') this.note(m, t + (kind === 'mvp' ? 0.98 : 0.38), root * 1.5, 0.9, 0.08, 'sine');
  }

  /** Nhạc lúc mua đồ: nhịp trống trầm + bè đệm hồi hộp, lặp tới khi vào trận. beat nhỏ hơn = dồn dập hơn (Vua súng phút cuối). */
  startBuyMusic(beat = 0.5) {
    this.stopBuyMusic();
    if (!this.ctx || !this.musicOn || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.gain.exponentialRampToValueAtTime(0.6, ctx.currentTime + 1.5);
    gain.connect(this.master);
    const bass = [73.4, 73.4, 82.4, 65.4];
    let step = 0;
    const tick = () => {
      if (!this.buyMusic) return;
      // Âm thanh đang bị ngắt (tạm dừng): không xếp nốt, tránh dồn cục khi bật lại
      if (ctx.state !== 'running') { this.buyMusic.timer = window.setTimeout(tick, 250); return; }
      const t = ctx.currentTime + 0.05;
      for (let i = 0; i < 4; i++) {
        const tt = t + i * beat;
        this.note(gain, tt, bass[(step >> 2) % bass.length], 0.42, 0.18, 'sine');      // trống trầm
        this.noiseBurst(gain, tt + beat / 2, 0.04, 7000, 2, 0.05);                       // tiếng hi-hat
        if (i === 0) this.note(gain, tt, bass[(step >> 2) % bass.length] * 4, beat * 3.8, 0.025, 'sawtooth'); // bè đệm
        step++;
      }
      this.buyMusic.timer = window.setTimeout(tick, beat * 4 * 1000);
    };
    this.buyMusic = { timer: 0, gain, beat };
    tick();
  }

  stopBuyMusic() {
    if (!this.buyMusic) return;
    clearTimeout(this.buyMusic.timer);
    const g = this.buyMusic.gain;
    if (this.ctx) {
      g.gain.cancelScheduledValues(this.ctx.currentTime);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.6);
      setTimeout(() => g.disconnect(), 800);
    }
    this.buyMusic = null;
  }

  /**
   * Tiếng trực thăng của phim mở màn (chuyến thả thang dây dùng {@link hover}). `shape`: [giây, độ to, độ gần, cao độ]; càng gần
   * tiếng càng sáng, bay tới thì cao giọng hơn bay đi. `loop`: bản thu thật đã tải; chưa có thì tính bằng công thức. Tự nhỏ xuống lúc có người nói.
   * Trả về hàm tắt.
   */
  rotor(secs: number, shape: readonly RotorAt[], loop: string): (() => void) | null {
    if (!this.ctx) return null;
    const buf = this.cries.get(loop); if (!buf || buf instanceof Promise) return this.madeRotor(secs, shape, 0.6);
    const ctx = this.ctx, t = ctx.currentTime, src = ctx.createBufferSource(), far = ctx.createBiquadFilter(), all = ctx.createGain(), open = (k: number) => 420 * Math.pow(22, k);
    src.buffer = buf; src.loop = true; far.type = 'lowpass'; far.Q.value = 0.3;
    all.gain.setValueAtTime(0.0001, t); far.frequency.setValueAtTime(open(shape[0][2]), t); src.playbackRate.setValueAtTime(shape[0][3], t);
    for (const [at, v, near, rate] of shape) { const w = t + Math.max(0.15, at); all.gain.linearRampToValueAtTime(Math.max(0.0001, v), w); far.frequency.exponentialRampToValueAtTime(open(near), w); src.playbackRate.linearRampToValueAtTime(rate, w); }
    src.connect(far).connect(all).connect(this.buses.world); src.start(t); src.stop(t + secs); this.track(all, t + secs + 0.05);
    return () => { const n = ctx.currentTime; if (n > t + secs) return; all.gain.cancelScheduledValues(n); all.gain.setTargetAtTime(0.0001, n, 0.12); src.stop(n + 0.6); };
  }
  /**
   * Tiếng trực thăng tới đón để lưu game: đi theo máy bay (`at`), càng xa càng nhỏ và đục; `stop` tắt hẳn ngay lúc đội qua cổng
   * (người dùng 2027-01-01: "sau khi boss chết thì trực thăng đến save game thì có, đi qua cửa màn tiếp theo thì mất luôn").
   */
  hover(loop: string): { at(pos: { x: number; y: number; z: number }, far: number): void; stop(): void } | null {
    const buf = this.cries.get(loop), ctx = this.ctx; if (!ctx || !buf || buf instanceof Promise) return null;
    const src = ctx.createBufferSource(), dull = ctx.createBiquadFilter(), all = ctx.createGain(), p = ctx.createPanner();
    src.buffer = buf; src.loop = true; dull.type = 'lowpass'; dull.Q.value = 0.3; dull.frequency.value = 900; all.gain.value = 0;
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.rolloffFactor = 1.3; p.refDistance = HOVER.ref;
    src.connect(dull).connect(all).connect(p).connect(this.buses.world); src.start(); all.gain.setTargetAtTime(HOVER.level, ctx.currentTime, 0.5);
    src.onended = () => p.disconnect(); let on = true;
    return {
      at: (pos, far) => { const t = ctx.currentTime; p.positionX.setTargetAtTime(pos.x, t, 0.05); p.positionY.setTargetAtTime(pos.y, t, 0.05); p.positionZ.setTargetAtTime(pos.z, t, 0.05); dull.frequency.setTargetAtTime(Math.max(700, 7000 * Math.exp(-far / HOVER.dull)), t, 0.1); },
      stop: () => { if (!on) return; on = false; const t = ctx.currentTime; all.gain.cancelScheduledValues(t); all.gain.setTargetAtTime(0, t, 0.08); src.stop(t + 0.5); },
    };
  }
  /**
   * Phát dải tiếng liền mạch của một phim (hai kênh, dài đúng bằng phim) từ giây `from`. `at`: dải đang ở giây nào, để nơi gọi giữ khớp với hình;
   * `stop` tắt dần trong `fade` giây. Chưa tải xong thì trả null.
   */
  strip(name: string, from = 0, gain = 1): { at(): number; stop(fade?: number): void } | null {
    const buf = this.cries.get(name), ctx = this.ctx; if (!ctx || !buf || buf instanceof Promise || from >= buf.duration) return null;
    const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime, begin = t - Math.max(0, from), end = begin + buf.duration; let on = true;
    src.buffer = buf; g.gain.setValueAtTime(from > 0.1 ? 0 : gain, t); g.gain.linearRampToValueAtTime(gain, t + 0.04);
    src.connect(g).connect(this.buses.voice); src.start(t, Math.max(0, from)); src.onended = () => g.disconnect();
    return { at: () => ctx.currentTime - begin, stop: (fade = 0.12) => { const n = ctx.currentTime; if (!on || n >= end) return; on = false; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(gain, n); g.gain.linearRampToValueAtTime(0, n + fade); src.stop(n + fade + 0.02); } };
  }
  /** Câu nói, cú đáp đất, hồi kèn của phim mở màn: nghe ngay bên tai. `talk`: câu nói, các tiếng khác nhường. Chưa tải được thì thôi. */
  film(name: string, gain = 1, talk = false, /** Dưới 1: trầm và dài hơn. */ rate = 1) {
    const buf = this.cries.get(name); if (!buf || buf instanceof Promise) return;
    if (this.cry(name, null, true, 1, talk ? this.voiceGain * gain : gain, Infinity, rate) === 'played' && talk) this.duck('voice', buf.duration);
  }

  /** Tiếng trực thăng tính bằng công thức: tiếng gió trầm bị cánh quạt chém đều. */
  private madeRotor(secs: number, shape: readonly RotorAt[], loud: number): (() => void) | null {
    if (!this.ctx) return null;
    const ctx = this.ctx, t = ctx.currentTime, all = ctx.createGain(), chop = ctx.createGain(), src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), hum = ctx.createOscillator(), hg = ctx.createGain(), beat = ctx.createOscillator(), depth = ctx.createGain();
    all.gain.setValueAtTime(0.0001, t); for (const [at, v] of shape) all.gain.linearRampToValueAtTime(Math.max(0.0001, v * loud), t + at);
    src.buffer = this.noise; src.loop = true; src.playbackRate.value = 0.7; low.type = 'lowpass'; low.frequency.value = 340; low.Q.value = 0.6; hum.type = 'triangle'; hum.frequency.value = 54; hg.gain.value = 0.22;
    beat.type = 'sawtooth'; beat.frequency.value = 11.5; chop.gain.value = 0.55; depth.gain.value = 0.42; beat.connect(depth).connect(chop.gain);
    src.connect(low).connect(chop); hum.connect(hg).connect(chop); chop.connect(all).connect(this.buses.world);
    for (const o of [src, hum, beat]) { o.start(t); o.stop(t + secs); }
    this.track(all, t + secs + 0.05);
    return () => { const n = ctx.currentTime; if (n > t + secs) return; all.gain.cancelScheduledValues(n); all.gain.setTargetAtTime(0.0001, n, 0.12); for (const o of [src, hum, beat]) o.stop(n + 0.6); };
  }

  /** Tiếp đất sau khi nhảy / rơi: tiếng "bịch" (loud 0..1). */
  land(pos: Vector3 | null, loud: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 2.5);
    this.tone(d, t, 0.1, 95, 50, 0.45 * loud, 'sine');
    this.noiseBurst(d, t, 0.08, 500, 1.2, 0.5 * loud, 'lowpass');
    this.noiseBurst(d, t + 0.02, 0.05, 1600, 2, 0.2 * loud);
  }

  private noiseBurst(dest: AudioNode, t: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;   // đoạn nhiễu chỉ dài 1 giây: tiếng rền dài (sấm của Barrett) không bị cụt giữa chừng
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(dest);
    this.track(g, t + dur + 0.05, dest);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }

  private tone(dest: AudioNode, t: number, dur: number, f0: number, f1: number, gain: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(dest);
    this.track(g, t + dur + 0.02, dest);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /**
   * pos = null → âm thanh của chính người chơi (không định vị).
   * gunId: mã súng → tiếng riêng của khẩu đó (WEAPON_SHOTS); không có (AK-47, M4A1-S…) thì tiếng cũ theo kiểu.
   */
  shot(kind: ShotSound, pos: Vector3 | null, gunId?: string) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime, bus: Bus = pos ? 'squad' : 'own';
    if (this.calm && pos && kind !== 'knife') {
      if (t >= this.squadAt && t - this.squadAt < CALM.squadGap) return;
      this.squadAt = t;
    }
    if (gunId && this.clipShot(gunId, pos, t)) return;
    const dest = this.out(pos, kind === 'knife' || kind === 'silenced' ? 2 : 6, false, bus);
    const own = weaponShot(gunId, kind === 'silenced');
    if (own) { this.playLayers(dest, t, own); return; }
    switch (kind) {
      case 'knife': {
        const air = ctx.createBufferSource();
        air.buffer = this.noise;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 0.9;
        filter.frequency.setValueAtTime(1200, t);
        filter.frequency.exponentialRampToValueAtTime(3000, t + 0.025);
        filter.frequency.exponentialRampToValueAtTime(1600, t + 0.09);
        const envelope = ctx.createGain();
        envelope.gain.setValueAtTime(0, t);
        envelope.gain.linearRampToValueAtTime(0.16, t + 0.022);
        envelope.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        air.connect(filter).connect(envelope).connect(dest);
        this.track(envelope, t + 0.1, dest);
        air.start(t, Math.random() * 0.5, 0.1);
        return;
      }
      case 'silenced':
        this.noiseBurst(dest, t, 0.07, 2600, 1.4, 0.35);
        this.tone(dest, t, 0.05, 420, 160, 0.2);
        return;
      case 'shotgun':
        this.noiseBurst(dest, t, 0.35, 600, 0.6, 1.2);
        this.noiseBurst(dest, t, 0.08, 3500, 0.7, 0.6, 'highpass');
        this.tone(dest, t, 0.2, 110, 35, 1.0);
        this.noiseBurst(dest, t + 0.45, 0.05, 1800, 4, 0.25); // kéo cò bơm
        this.noiseBurst(dest, t + 0.6, 0.05, 1400, 4, 0.25);
        return;
      case 'sniper':
        this.noiseBurst(dest, t, 0.45, 700, 0.6, 1.3);
        this.noiseBurst(dest, t, 0.08, 5000, 0.7, 0.7, 'highpass');
        this.tone(dest, t, 0.3, 120, 30, 1.1);
        this.noiseBurst(dest, t + 0.7, 0.05, 2200, 5, 0.25); // khóa nòng
        return;
    }
    const base = { rifle: 850, rifle2: 1100, smg: 1400, pistol: 1600, heavy: 900 }[kind];
    const len = kind === 'heavy' ? 0.3 : kind === 'smg' ? 0.15 : kind === 'pistol' ? 0.14 : 0.22;
    this.noiseBurst(dest, t, len, base, 0.8, kind === 'smg' ? 0.85 : 1.0);
    this.noiseBurst(dest, t, 0.06, 4000, 0.7, 0.5, 'highpass');
    this.tone(dest, t, 0.12, kind === 'rifle' || kind === 'rifle2' || kind === 'heavy' ? 140 : 190, 45, kind === 'heavy' ? 1.1 : 0.9);
  }

  private gunBufs = new Map<string, AudioBuffer>();
  /** Tiếng kéo chốt của chính người chơi đang chờ phát. */
  private ownBolt: { gun: string; end: number; src: AudioBufferSourceNode } | null = null;
  /** Tải và giải mã trước các file tiếng súng; gọi được ở màn hình chờ, lúc trình duyệt chưa cho phát tiếng. */
  async preloadGuns() {
    await Promise.all(Object.values(GUN_CLIPS).flatMap((c) => [c!.shot, ...(c!.bolt ? [c!.bolt.file] : [])]).filter((n) => !this.gunBufs.has(n)).map(async (name) => {
      try {
        const r = await fetch(new URL(`../assets/audio/guns/${name}.wav`, location.href).href);
        if (r.ok) this.gunBufs.set(name, await new OfflineAudioContext(1, 1, GUN_RATE).decodeAudioData(await r.arrayBuffer()));
      } catch { /* không tải được: dùng tiếng tổng hợp */ }
    }));
  }
  /** Bắn bằng file tiếng dựng sẵn rồi kéo chốt; false: khẩu này không có file hoặc file chưa tải xong. */
  private clipShot(gun: string, pos: Vector3 | null, t: number): boolean {
    const c = GUN_CLIPS[gun], shot = c && this.gunBufs.get(c.shot), bolt = c?.bolt && this.gunBufs.get(c.bolt.file);
    if (!c || !shot) return false;
    // Tiếng nổ dài hơn 2 giây nên dùng bộ định vị cho tiếng dài, súng khác bắn dày không giành mất chỗ
    this.clip(shot, this.out(pos, 6, true, pos ? 'squad' : 'own'), t, c.shotGain);
    if (!pos) this.holdGun(null);   // bắn nhanh hơn thường (ấn Vượt ải): phát mới cắt tiếng chốt còn dở
    if (c.bolt && bolt) {
      const src = this.clip(bolt, this.out(pos, 2, 'reload', pos ? 'squad' : 'own'), t + c.bolt.at, c.bolt.gain);
      if (!pos) this.ownBolt = { gun, end: t + c.bolt.at + bolt.duration, src };
    }
    return true;
  }
  private clip(buf: AudioBuffer, dest: AudioNode, at: number, gain: number) {
    const src = this.ctx!.createBufferSource(), g = this.ctx!.createGain();
    src.buffer = buf; src.playbackRate.value = 1 + (Math.random() * 2 - 1) * CLIP_DRIFT; g.gain.value = gain;
    src.connect(g).connect(dest); src.start(at);
    this.track(g, at + buf.duration * (1 + 2 * CLIP_DRIFT) + 0.05, dest);
    return src;
  }
  /** Khẩu đang cầm trên màn hình (null: không cầm hoặc đang nạp đạn): đổi súng hay nạp đạn thì thôi kéo chốt dở. */
  holdGun(gun: string | null) {
    const b = this.ownBolt;
    if (!b || !this.ctx) return;
    if (gun !== b.gun && this.ctx.currentTime < b.end) b.src.stop();
    if (gun !== b.gun || this.ctx.currentTime >= b.end) this.ownBolt = null;
  }
  private playLayers(dest: AudioNode, t: number, layers: Layer[]) {
    for (const l of layers) {
      if (l.type === 'noise') this.noiseBurst(dest, t + l.at, l.dur, l.freq, l.q, l.gain, l.filter);
      else this.tone(dest, t + l.at, l.dur, l.f0, l.f1, l.gain, l.wave);
    }
  }

  explosion(pos: Vector3 | null, big: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, big ? 25 : 14, true);
    this.noiseBurst(d, t, big ? 1.6 : 0.8, big ? 300 : 500, 0.5, big ? 2 : 1.4, 'lowpass');
    this.tone(d, t, big ? 1.2 : 0.5, big ? 80 : 110, 25, big ? 1.6 : 1.1);
    this.noiseBurst(d, t, 0.15, 3000, 0.6, 0.6, 'highpass');
  }

  flashbang(pos: Vector3 | null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 10, true);
    this.noiseBurst(d, t, 0.4, 2500, 0.5, 1.2);
    this.tone(d, t, 0.25, 300, 60, 0.8);
  }

  /** Ù tai sau khi bị lóa. */
  ringing(dur: number) {
    if (!this.ctx) return;
    this.tone(this.master, this.ctx.currentTime, dur, 3800, 3600, 0.08, 'sine');
  }

  smoke(pos: Vector3) {
    if (!this.ctx) return;
    this.noiseBurst(this.out(pos, 4, true), this.ctx.currentTime, 1.6, 1800, 0.4, 0.5, 'highpass');
  }

  /**
   * Tiếng lửa cháy: đã tắt (tiếng lép bép tổng hợp từ nhiễu nghe như tiếng rè).
   * Người đứng trong lửa kêu đau thay vào (painCry).
   */
  fire(_pos: Vector3) { /* tắt */ }

  /**
   * Tiếng người kêu đau "Aaa!" tổng hợp bằng formant: dây thanh (răng cưa, cao độ vút lên rồi rơi, rung nhẹ)
   * cộng hơi thở, lọc qua 3 formant của nguyên âm. seed giữ giọng riêng của từng người; pos null = chính mình.
   */
  painCry(pos: Vector3 | null, seed: number) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const dest = this.out(pos, 3);
    const base = 105 + ((seed * 37) % 7) * 9;            // giọng nam trầm → cao tuỳ người
    const dur = 0.42 + Math.random() * 0.28;
    // Nguyên âm "a" hoặc "ơ" / "ô" xen kẽ cho đỡ lặp
    const vowels: [number, number, number][] = [[750, 1200, 2600], [550, 1350, 2500], [500, 900, 2450]];
    const [f1, f2, f3] = vowels[Math.floor(Math.random() * vowels.length)];
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.9, t + 0.035);
    out.gain.setValueAtTime(0.9, t + dur * 0.55);
    out.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3800;
    out.connect(lp).connect(dest);
    this.track(lp, t + dur + 0.05, dest);
    // Dây thanh
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const peak = base * (1.55 + Math.random() * 0.35);
    o.frequency.setValueAtTime(base * 1.15, t);
    o.frequency.exponentialRampToValueAtTime(peak, t + 0.08);
    o.frequency.exponentialRampToValueAtTime(base * 0.85, t + dur);
    const vib = ctx.createOscillator();
    vib.frequency.value = 6 + Math.random() * 3;
    const vibG = ctx.createGain();
    vibG.gain.value = base * 0.06;
    vib.connect(vibG).connect(o.frequency);
    // Hơi thở (khàn)
    const br = ctx.createBufferSource();
    br.buffer = this.noise;
    const brG = ctx.createGain();
    brG.gain.value = 0.18;
    br.connect(brG);
    const src = ctx.createGain();
    o.connect(src);
    brG.connect(src);
    for (const [f, q, g] of [[f1, 6, 1], [f2, 8, 0.55], [f3, 10, 0.22]] as const) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const gg = ctx.createGain();
      gg.gain.value = g * 0.55;
      src.connect(bp).connect(gg).connect(out);
    }
    o.start(t); vib.start(t); br.start(t, Math.random() * 0.5);
    o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05); br.stop(t + dur + 0.05);
  }

  private cries = new Map<string, Promise<AudioBuffer | null> | AudioBuffer | null>();
  /** Độ há miệng theo thời gian của từng tiếng, và tiếng boss đang phát. */
  private mouths = new Map<string, Float32Array>();
  /** Độ to của từng tiếng quái con, tính một lần. */
  private loudness = new Map<string, number>();
  private singing: { kind: string; name: string; at: number; end: number }[] = [];
  private packCry = { name: '', at: -1 };
  /** Câu boss đang nói, để câu sau cắt êm câu trước: hai câu cùng một giọng chồng nhau thì không nghe ra câu nào. */
  private speech: { g: GainNode; end: number } | null = null;
  private lastCry: GainNode | null = null;
  /**
   * Tải và giải mã sẵn tiếng của quái (public/assets/audio/creatures, tạo bằng tools/creature-voices): `dan_gu` là tiếng loài vật,
   * `noi/dan_0` là câu thoại, xem src/audio/monster.ts. Giải mã bằng bộ tính ngoài luồng nên gọi được ngay ở màn hình chờ, lúc
   * trình duyệt chưa cho phát tiếng.
   */
  async preloadCries(names: readonly string[]) {
    await Promise.all(names.map((name) => {
      const had = this.cries.get(name);
      if (had) return had;   // lần trước tải hỏng (null) thì thử lại
      const p = (async () => {
        const strip = name.endsWith('.ogg'), r = await fetch(new URL(`../assets/audio/creatures/${strip ? name : `${name}.wav`}`, location.href).href);   // .ogg: dải tiếng phim, hai kênh, đủ dải cao
        if (!r.ok) throw new Error(String(r.status));
        return new OfflineAudioContext(1, 1, strip ? STRIP_RATE : CRY_RATE).decodeAudioData(await r.arrayBuffer());
      })().catch(() => null).then((b) => { this.cries.set(name, b); if (b && !name.endsWith('.ogg')) this.mouths.set(name, mouthCurve(b.getChannelData(0), b.sampleRate)); return b; });
      this.cries.set(name, p);
      return p;
    }));
  }
  /** Phát một tiếng kêu đã tải. `missing`: chưa có file, nơi gọi dùng tiếng tổng hợp thay; `skipped`: đang đủ tiếng rồi nên thôi. */
  private cry(name: string, pos: Vector3 | null, loud: boolean, refDist: number, gain: number, secs = Infinity, rate = 1): 'played' | 'skipped' | 'missing' {
    const buf = this.cries.get(name), ctx = this.ctx;
    if (!ctx || !buf || buf instanceof Promise) return 'missing';
    const t = ctx.currentTime, long = buf.duration / rate, end = t + Math.min(long, secs) + 0.05;
    // Hai tiếng giống hệt nhau cùng lúc chỉ nghe chói gấp đôi: đã vang khắp nơi thì thôi tiếng thứ hai
    if (this.packCry.name === name && t >= this.packCry.at && t - this.packCry.at < 0.12) return 'skipped';
    if (!pos) this.packCry = { name, at: t };
    let dest: AudioNode = this.buses.voice;
    if (pos) {
      // Hết chỗ: tiếng gừ thì bỏ qua, tiếng gầm thì lấy chỗ của tiếng sắp xong nhất
      const spot = this.cryPanners.reduce((a, b) => (b.end < a.end ? b : a));
      if (spot.end > t && !loud) return 'skipped';
      spot.end = end; spot.skill = undefined;
      this.route(spot.p, 'world');
      dest = this.aim(spot.p, pos, refDist);
    }
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain;
    if (secs < long) { g.gain.setValueAtTime(gain, t + secs * (1 - FADE)); g.gain.linearRampToValueAtTime(0, t + secs); }
    src.connect(g).connect(dest);
    this.track(g, end, dest); this.lastCry = g;
    src.start(t); if (secs < long) src.stop(end);   // trình duyệt không cho hẹn dừng trước khi phát
    return 'played';
  }
  /** Chỗ phát riêng của bước chân boss, chạy theo nó, nên không giành chỗ của tiếng chiêu và tiếng quái con. */
  private heavy: PannerNode | null = null; private heavyEnds: number[] = [];
  /** Một bước chân nặng của boss (bản thu trong `creatures/buoc`). `ref`: trong chừng này mét nghe to nhất. */
  tread(file: string, pos: Vector3, gain: number, ref: number) {
    const ctx = this.ctx, buf = this.cries.get(file);
    if (!ctx || this.muted || ctx.state === 'closed' || !buf || buf instanceof Promise) return;
    const t = ctx.currentTime, end = t + buf.duration + 0.03;
    this.heavyEnds = this.heavyEnds.filter((e) => e > t); if (this.heavyEnds.length >= 5) return;
    if (this.heavy?.context !== ctx) { const p = this.heavy = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.rolloffFactor = 1.1; p.connect(this.buses.world); }
    const src = ctx.createBufferSource(), g = ctx.createGain(), dest = this.aim(this.heavy, pos, ref);
    src.buffer = buf; src.playbackRate.value = 0.96 + 0.08 * Math.random(); g.gain.value = gain;
    src.connect(g).connect(dest); this.track(g, end, dest); this.heavyEnds.push(end); src.start(t);
  }
  /** Tiếng chiêu dùng chung 8 bộ định vị quái, dành trọn một bộ tới khi lớp cuối cùng tắt. */
  bossSkill(sound: BossSound, pos: Vector3, secs: number, warn = false) {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state === 'closed') return;
    const t = ctx.currentTime, fire = sound === 'embers';
    // Mỗi lúc chỉ một tiếng chiêu: tiếng sau vang lên thì tiếng trước tắt êm. Than cháy dưới sàn là nền, chỉ nhường than mới.
    if (this.calm) this.hushSkills(CALM.handOff, (s) => !!s.fire === fire);
    const spot = this.cryPanners.reduce((a, b) => b.end < a.end ? b : a);
    if (spot.end > t) return;
    this.route(spot.p, 'skill');
    const layers = bossLayers(sound, warn, secs);
    const dest = this.aim(spot.p, pos, sound === 'embers' ? 9 : sound === 'breath' ? 30 : 19);
    const group = ctx.createGain(), level = this.calm && warn ? CALM.warnUp : 1;
    group.gain.value = level; spot.level = level;
    group.connect(dest);
    spot.skill = group; spot.fire = fire;
    spot.end = t + Math.max(...layers.map(l => l.at + l.dur)) + 0.03;
    this.track(group, spot.end, dest);
    for (const l of layers) playBossLayer(ctx, this.noise, group, t, l);
    if (!fire) this.duck(warn ? 'warn' : 'strike', warn ? spot.end - t : Math.min(CALM.strikeMax, spot.end - t));
  }

  /** Tiếng cận chiến Đại Dịch đã cắt sẵn từng miếng; null: chưa tải hoặc tải hỏng. */
  private blades: Record<string, { buf: AudioBuffer; peak: number }[]> | null = null;
  private bladesLoading: Promise<void> | null = null;
  private bladeLast = new Map<MeleeSound, number>();
  private bladeSpots: { p: PannerNode; g: GainNode | null; end: number; far: number }[] = [];
  /** Tải sẵn dải tiếng chém, tiếng cào rồi cắt ra từng miếng. Gọi được ở màn hình chờ. */
  preloadMelee(): Promise<void> {
    return this.bladesLoading ??= (async () => {
      const r = await fetch(new URL(`../assets/audio/${MELEE_FILE}`, location.href).href);
      if (!r.ok) throw new Error(String(r.status));
      const cut = new OfflineAudioContext(1, 1, CRY_RATE), all = await cut.decodeAudioData(await r.arrayBuffer()), from = all.getChannelData(0), out: NonNullable<Audio3D['blades']> = {};
      for (const [name, list] of Object.entries(MELEE_CLIPS)) out[name] = list.map(([at, dur, peak]) => {
        const a = Math.round(at * CRY_RATE), buf = cut.createBuffer(1, Math.max(1, Math.round(dur * CRY_RATE)), CRY_RATE);
        buf.getChannelData(0).set(from.subarray(a, a + buf.length));
        return { buf, peak };
      });
      this.blades = out;
    })().catch(() => { this.bladesLoading = null; });   // tải hỏng: dùng tiếng cũ, trận sau thử lại
  }
  /**
   * Một tiếng cận chiến. `lead`: chỗ mạnh nhất của tiếng rơi đúng chừng này giây nữa, lúc lưỡi tới nơi; null: kêu ngay từ đầu.
   * `pos` null: của chính mình, lúc nào cũng nghe. Của người khác thì nhiều nhất `MELEE_MIX.most` tiếng, con gần giành chỗ con xa.
   */
  melee(name: MeleeSound, pos: Vector3 | null, lead: number | null = null, ref: number = MELEE_MIX.near.hit, far = 0) {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state === 'closed' || far > MELEE_MIX.far) return;
    const list = this.blades?.[name];
    if (!list) { if (lead !== null) this.shot('knife', pos); else this.knifeWall(pos, name.endsWith('metal')); return; }
    const was = this.bladeLast.get(name) ?? -1, i = list.length < 2 ? 0 : was < 0 ? Math.floor(Math.random() * list.length) : (was + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    this.bladeLast.set(name, i);
    const { buf, peak } = list[i], t = ctx.currentTime, rate = 1 + (Math.random() * 2 - 1) * MELEE_MIX.drift, { wait, skip } = lead === null ? { wait: 0, skip: 0 } : cueAt(peak, lead, rate), end = t + wait + (buf.duration - skip) / rate + 0.03;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    let dest: AudioNode = this.buses.own;
    if (pos) {
      // Thêm một chỗ dự phòng để tiếng bị giành chỗ kịp tắt êm ở đúng nơi của nó
      if (this.bladeSpots[0]?.p.context !== ctx) this.bladeSpots = Array.from({ length: MELEE_MIX.most + 1 }, () => { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.rolloffFactor = 1.1; p.connect(this.buses.world); return { p, g: null, end: 0, far: 0 }; });
      const on = this.bladeSpots.filter((s) => s.g && s.end > t);
      if (on.length >= MELEE_MIX.most) {
        const last = on.reduce((a, b) => (b.far > a.far ? b : a));
        if (last.far <= far) return;
        last.g!.gain.setValueAtTime(1, t); last.g!.gain.linearRampToValueAtTime(0, t + 0.04);
        last.g = null; last.end = t + 0.05;
      }
      const spot = this.bladeSpots.reduce((a, b) => (b.end < a.end ? b : a));
      dest = this.aim(spot.p, pos, ref);
      spot.g = g; spot.end = end; spot.far = far;
    }
    src.buffer = buf; src.playbackRate.value = rate;
    if (skip > 0) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.008); }
    src.connect(g).connect(dest);
    this.track(g, end, dest);
    src.start(t + wait, skip);
  }

  private mobSkills: { g: GainNode; end: number; far: number }[] = [];
  /** Quái con ra chiêu; `warn`: tiếng lấy đà của con tinh nhuệ. Nằm ở nhóm 'world' nên tự nhỏ xuống khi boss nói hoặc ra chiêu. */
  mobSkill(sound: MobSound, pos: Vector3, far: number, warn = false) {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state === 'closed') return;
    const t = ctx.currentTime, on = this.mobSkills = this.mobSkills.filter((s) => s.end > t);
    if (on.length >= CALM.mobMax) {
      const last = on.reduce((a, b) => (b.far > a.far ? b : a));
      if (last.far <= far) return;
      last.g.gain.setValueAtTime(1, t); last.g.gain.linearRampToValueAtTime(0, t + 0.04);
      on.splice(on.indexOf(last), 1);
    }
    const layers = mobLayers(sound, warn), g = ctx.createGain(), dest = this.out(pos, 7), end = t + Math.max(...layers.map((l) => l.at + l.dur)) + 0.03;
    g.connect(dest);
    this.track(g, end, dest);
    for (const l of layers) playBossLayer(ctx, this.noise, g, t, l);
    on.push({ g, end, far });
  }

  /** Phá giáp, đổi pha hoặc rời ải: tắt êm cả vệt lửa còn cháy, giữ nguyên giọng nói và tiếng quái con. */
  stopBossSkills() {
    if (!this.ctx) return;
    this.hushSkills(0.05);
    if (this.calm && (this.ducks.delete('warn') || this.ducks.delete('strike'))) { this.ducks.delete('strike'); this.remix(); }
  }
  private hushSkills(secs: number, which: (s: { fire?: boolean }) => boolean = () => true) {
    const t = this.ctx!.currentTime;
    for (const spot of this.cryPanners) {
      if (!spot.skill || !which(spot)) continue;
      if (spot.end > t) {
        spot.skill.gain.setValueAtTime(spot.level ?? 1, t);
        spot.skill.gain.linearRampToValueAtTime(0, t + secs);
        spot.end = t + secs + 0.01;
        this.track(spot.skill, spot.end);
      }
      spot.skill = undefined;
    }
  }

  /**
   * Boss Vượt ải nói một câu bằng giọng quái vật chung, nghe khắp phòng (người dùng 2026-12-29: boss chỉ nói, không gầm gừ).
   * `line`: tên file trong vucDa/lines.ts. Trả về false khi chưa tải được. Hàm của boss đọc {@link bossVoice} để há khép theo.
   */
  bossSay(kind: string, line: string): boolean {
    const now = this.ctx?.currentTime ?? 0, before = this.speech, gain = this.voiceGain, done = this.cry(line, null, true, 12, gain);
    if (done === 'played') {
      if (before && before.end > now) { before.g.gain.setValueAtTime(gain, now); before.g.gain.linearRampToValueAtTime(0, now + 0.08); }
      this.speech = { g: this.lastCry!, end: now + (this.cries.get(line) as AudioBuffer).duration };
      this.duck('voice', this.speech.end - now);
      this.singing = this.singing.filter((s) => s.kind !== kind);   // câu mới giành miệng của câu còn dở
      this.singing.push({ kind, name: line, at: now, end: now + (this.cries.get(line) as AudioBuffer).duration });
    }
    return done !== 'missing';
  }
  /**
   * Miệng của boss ngay lúc này, đọc từ đúng đoạn tiếng tai đang nghe (đã trừ độ trễ của loa, tai nghe). null: không kêu, hoặc
   * bộ tiếng đang ngừng. Kêu hai tiếng chồng nhau thì theo tiếng to hơn.
   */
  bossVoice(kind: string): Voice | null {
    const ctx = this.ctx;
    if (!ctx || !this.singing.length || ctx.state !== 'running') return null;
    const now = ctx.currentTime - Math.min(0.4, ctx.outputLatency || ctx.baseLatency || 0) + CRY_LEAD;
    this.singing = this.singing.filter((s) => s.end + CRY_OUT > now && s.at <= ctx.currentTime);
    let open = 0, on = 0;
    for (const s of this.singing) {
      if (s.kind !== kind) continue;
      const curve = this.mouths.get(s.name), t = now - s.at;
      if (!curve) continue;
      open = Math.max(open, curveAt(curve, t));
      on = Math.max(on, Math.min(1, Math.max(0, t / CRY_IN), Math.max(0, (s.end + CRY_OUT - now) / CRY_OUT)));
    }
    return on > 0 ? { open, on } : null;
  }
  /** Lúc câu bộ đàm của quái vật Đại Dịch nói xong. */
  private hordeEnd = -1;
  /** Quái vật Đại Dịch nói bộ đàm bằng giọng quái vật chung. false: câu này chưa thu sẵn, nơi gọi đọc bằng giọng máy. */
  hordeSay(en: string, volume = this.voiceGain): boolean {
    const name = hordeLine(en), buf = this.cries.get(name), t = this.ctx?.currentTime ?? 0;
    if (!buf || buf instanceof Promise) return false;
    // Đang có con nói thì thôi, chữ vẫn hiện: hai câu chồng nhau không nghe ra câu nào (đồng hồ lùi: bộ tiếng vừa dựng lại)
    if (t < this.hordeEnd && this.hordeEnd - t < 6) return true;
    if (this.cry(name, null, true, 1, volume) === 'played') this.hordeEnd = t + buf.duration;
    return true;
  }

  /**
   * Tiếng loài vật của quái con Vượt ải lúc ra khỏi hang và lúc gục, đúng loài của boss, nhỏ và có hướng để biết quái ở phía nào.
   * `size` 0 nhỏ, 1 vừa, 2 to: con to giọng trầm hơn và gầm thay vì gừ; `seed` cho mỗi con một giọng hơi khác.
   * `yields`: hết bộ định vị thì thôi, không giành chỗ của tiếng đang phát (chiêu boss).
   */
  mobCry(boss: string, pos: Vector3, size: 0 | 1 | 2, seed: number, yields = false) {
    const rate = (NATURAL.has(boss) ? NATURAL_RATE : MOB_RATE)[size] * (0.95 + ((seed * 37) % 11) * 0.01);
    const name = `${boss}_${size === 2 ? 'gam' : 'gu'}`, buf = this.cries.get(name);
    if (buf && !(buf instanceof Promise) && !this.loudness.has(name)) this.loudness.set(name, Math.max(0.01, loudest(buf.getChannelData(0), buf.sampleRate, MOB_CRY.secs)));
    if (this.cry(name, pos, !yields, MOB_CRY.ref, MOB_CRY.level / (this.loudness.get(name) ?? 1), MOB_CRY.secs, rate) === 'missing') this.mobGrowl(pos, seed, false);
  }

  /**
   * Tiếng gầm tổng hợp, dùng khi chưa tải được tiếng thật của quái: cùng cách tổng hợp với painCry nhưng dây thanh trầm, rung thô và nhiều hơi khàn.
   * seed giữ giọng riêng từng con; loud = gầm to; pos null = vang khắp phòng.
   */
  mobGrowl(pos: Vector3 | null, seed: number, loud: boolean) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, dur = loud ? 1.15 : 0.55, base = 52 + ((seed * 29) % 7) * 6;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(loud ? 0.95 : 0.5, t + 0.07);
    out.gain.setValueAtTime(loud ? 0.95 : 0.5, t + dur * 0.5);
    out.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const dest = this.out(pos, loud ? 5 : 3);
    out.connect(dest);
    this.track(out, t + dur + 0.05, dest);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * 1.5, t);
    o.frequency.linearRampToValueAtTime(base * 1.9, t + dur * 0.25);
    o.frequency.exponentialRampToValueAtTime(base * 0.8, t + dur);
    // Rung thô ~28 Hz: tiếng gằn trong họng
    const lfo = ctx.createOscillator(), depth = ctx.createGain(), rough = ctx.createGain();
    lfo.frequency.value = 24 + ((seed * 13) % 5) * 3;
    depth.gain.value = 0.45;
    rough.gain.value = 0.55;
    lfo.connect(depth).connect(rough.gain);
    const br = ctx.createBufferSource(), brG = ctx.createGain();
    br.buffer = this.noise;
    brG.gain.value = 0.35;
    o.connect(rough);
    br.connect(brG).connect(rough);
    for (const [f, q, g] of [[330, 4, 1], [820, 6, 0.6], [2100, 5, 0.25]] as const) {
      const bp = ctx.createBiquadFilter(), gg = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      gg.gain.value = g;
      rough.connect(bp).connect(gg).connect(out);
    }
    o.start(t); lfo.start(t); br.start(t, Math.random() * 0.5);
    o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05); br.stop(t + dur + 0.05);
  }

  /** Điểm Đại Dịch chỉ báo trên máy người nhận, không có vị trí trong bản đồ. */
  infectionScore() {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state === 'closed') return;
    const g = ctx.createGain(), t = ctx.currentTime;
    g.connect(this.buses.own);
    for (const l of POINT_SOUND) playBossLayer(ctx, this.noise, g, t, l);
    this.track(g, t + Math.max(...POINT_SOUND.map(l => l.at + l.dur)));
  }

  /** Tia điện của Quái Trùm / Lôi Kích: lách tách cao rồi ù trầm. */
  zap(pos: Vector3 | null, heavy: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, out = this.out(pos, heavy ? 4 : 2.5);
    for (let i = 0; i < (heavy ? 6 : 3); i++) this.tone(out, t + i * 0.035 + Math.random() * 0.015, 0.04, 2400 + Math.random() * 1800, 500, 0.16, 'square');
    this.tone(out, t, heavy ? 0.34 : 0.16, 190, 70, 0.3, 'sawtooth');
  }
  /** Thần Công: cụm nòng rít cao dần lúc bắt đầu quay, trầm dần lúc dừng. */
  barrelSpin(pos: Vector3 | null, up: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, out = this.out(pos, 4), d = up ? 0.85 : 1.1;
    this.tone(out, t, d, up ? 70 : 330, up ? 330 : 55, 0.2, 'sawtooth');
    this.tone(out, t, d, up ? 210 : 990, up ? 990 : 160, 0.07, 'square');
    this.tone(out, t, 0.05, 1500, 600, 0.22, 'square');
  }
  /** Lôi Kích gạt trúng đòn: hai lưỡi rìu chạm vuốt. */
  clash(pos: Vector3 | null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, out = this.out(pos, 4);
    for (const [f, d] of [[2950, 0.4], [4310, 0.28], [1730, 0.22]]) this.tone(out, t, d, f, f * 0.96, 0.22, 'triangle');
    this.tone(out, t, 0.08, 520, 160, 0.4, 'square');
  }
  /** Bom vừa chạm mặt, sắp nổ: nhịp bíp dồn; xung lực trầm, ký sinh the thé ướt. */
  orbWarn(pos: Vector3, impulse: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, out = this.out(pos, 6);
    for (const [i, at] of [0, 0.2, 0.34, 0.44].entries()) this.tone(out, t + at, 0.08, (impulse ? 420 : 1250) + i * (impulse ? 70 : 160), impulse ? 300 : 700, 0.4, impulse ? 'square' : 'sine');
  }
  /** Bom nổ: xung lực là tiếng dội trầm, ký sinh là tiếng vỡ bọng. */
  orbBoom(pos: Vector3, impulse: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, out = this.out(pos, 7);
    this.tone(out, t, impulse ? 0.4 : 0.2, impulse ? 150 : 520, impulse ? 38 : 120, 0.8, impulse ? 'sine' : 'triangle');
    this.tone(out, t, 0.12, impulse ? 900 : 1900, 200, 0.25, 'sawtooth');
  }

  bounce(pos: Vector3) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(this.out(pos, 2), t, 0.06, 900 + Math.random() * 300, 500, 0.3, 'triangle');
  }

  /** Tiếng bíp của bom (định vị). */
  bombBeep(pos: Vector3) {
    if (!this.ctx) return;
    this.tone(this.out(pos, 5), this.ctx.currentTime, 0.09, 2200, 2200, 0.5, 'square');
  }

  click(pos: Vector3 | null, freq = 1800) {
    if (!this.ctx) return;
    this.noiseBurst(this.out(pos, 2), this.ctx.currentTime, 0.04, freq, 5, 0.4);
  }

  /** Tiếng gỡ bom: kìm cắt / vặn vít kim loại, lặp lại suốt lúc gỡ. */
  defuseTick(pos: Vector3 | null, k: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 7);
    this.noiseBurst(d, t, 0.05, 3200 + (k % 3) * 400, 6, 0.6);
    this.tone(d, t + 0.03, 0.07, 900 + (k % 2) * 250, 600, 0.22, 'square');
    this.noiseBurst(d, t + 0.12, 0.06, 1500, 3, 0.4);
  }

  /** Tiếng mua đồ (tiền). */
  cash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(this.master, t, 0.08, 1500, 1500, 0.15, 'triangle');
    this.tone(this.master, t + 0.07, 0.12, 2000, 2000, 0.15, 'triangle');
  }

  /**
   * Tiếng mua đồ kiểu game bắn súng chiến thuật: súng = tiếng lên khóa nòng "cạch-cạch",
   * giáp = tiếng khóa dán sột soạt, lựu đạn = kim loại leng keng, bộ gỡ bom = 2 tiếng tách.
   */
  buySound(kind: 'gun' | 'pistol' | 'gear' | 'grenade' | 'kit') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const m = this.master;
    if (kind === 'gun' || kind === 'pistol') {
      const big = kind === 'gun';
      // Cú đặt súng (trầm) + 2 tiếng kim loại: kéo khóa nòng về rồi thả
      this.tone(m, t, 0.09, big ? 150 : 190, 60, big ? 0.45 : 0.3, 'sine');
      this.noiseBurst(m, t, 0.05, big ? 1800 : 2400, 3, 0.45);
      this.noiseBurst(m, t + 0.11, 0.035, big ? 3200 : 3800, 5, 0.5);
      this.tone(m, t + 0.11, 0.05, big ? 2100 : 2600, big ? 1700 : 2200, 0.08, 'square');
      this.noiseBurst(m, t + 0.2, 0.06, big ? 2600 : 3000, 4, 0.55);
      this.tone(m, t + 0.2, 0.06, 110, 60, 0.25, 'sine');
    } else if (kind === 'gear') {
      // Khóa dán áo giáp: nhiều tiếng xoạt ngắn liên tiếp + tiếng vải
      for (let i = 0; i < 7; i++) this.noiseBurst(m, t + i * 0.028, 0.03, 2500 + Math.random() * 2500, 1.2, 0.28);
      this.noiseBurst(m, t + 0.22, 0.12, 900, 0.8, 0.25, 'lowpass');
      this.tone(m, t + 0.22, 0.08, 120, 70, 0.25, 'sine');
    } else if (kind === 'grenade') {
      this.tone(m, t, 0.18, 2650, 2600, 0.12, 'triangle');
      this.tone(m, t, 0.14, 3980, 3950, 0.07, 'triangle');
      this.noiseBurst(m, t, 0.03, 5000, 3, 0.3);
      this.tone(m, t + 0.09, 0.15, 3100, 3050, 0.08, 'triangle');
      this.noiseBurst(m, t + 0.09, 0.03, 6000, 3, 0.2);
    } else {
      this.noiseBurst(m, t, 0.03, 3500, 4, 0.4);
      this.noiseBurst(m, t + 0.08, 0.03, 4200, 4, 0.4);
      this.tone(m, t, 0.06, 140, 80, 0.2, 'sine');
    }
  }

  /** Không mua được (thiếu tiền, hết lượt…): 2 tiếng bíp trầm. */
  buyDenied() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(this.master, t, 0.07, 200, 200, 0.12, 'square');
    this.tone(this.master, t + 0.1, 0.1, 160, 160, 0.12, 'square');
  }

  /** Dao chạm bề mặt: tiếng cộc ngắn, thêm một tiếng keng nhẹ khi trúng kim loại. */
  knifeWall(pos: Vector3 | null, metal: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 2);
    this.noiseBurst(d, t, 0.028, metal ? 2600 : 1400, 1.6, 0.10);
    if (metal) this.tone(d, t, 0.055, 3100, 2900, 0.025, 'sine');
  }

  /** Tiếng hạ gục: hợp âm ngắn, mỗi mạng cao thêm một bậc; trúng đầu thêm tiếng "keng". */
  killSound(n: number, head: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 520 * Math.pow(2, (Math.min(5, n) - 1) * 2 / 12);
    this.tone(this.master, t, 0.09, base * 0.5, base * 0.5, 0.22, 'sine');
    this.tone(this.master, t, 0.25, base, base, 0.12, 'triangle');
    this.tone(this.master, t + 0.06, 0.32, base * 1.5, base * 1.5, 0.1, 'triangle');
    if (n >= 3) this.tone(this.master, t + 0.12, 0.4, base * 2, base * 2, 0.08, 'triangle');
    if (head) this.tone(this.master, t, 0.3, 3800, 3600, 0.06, 'sine');
  }

  private clips = new Map<string, Promise<AudioBuffer | null>>();
  /** Phát file giọng xướng (public/assets/audio/announcer_v2/<name>.wav, đọc dứt khoát không kéo dài, tools/announcer/make_announcer.py). Trả về false nếu chưa có / lỗi (để dùng giọng máy). */
  async playAnnouncer(name: string, gain = 1.1): Promise<boolean> {
    const quiet = this.muted || gain <= 0;   // chạy nháp hoặc chỉ tải sẵn: nạp file chứ không đọc, cả khi chưa có bộ tiếng (trận dựng ngầm ở sảnh)
    if (!this.ctx && !quiet) return false;
    let p = this.clips.get(name);
    if (!p) {
      const url = new URL(`../assets/audio/announcer_v2/${name}.wav`, location.href).href;
      p = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => (this.ctx ?? new OfflineAudioContext(1, 1, 48000)).decodeAudioData(b)).catch(() => null);
      this.clips.set(name, p);
      void p.then((b) => { if (!b) this.clips.delete(name); });   // tải hỏng thì lần sau thử lại
    }
    const buf = await p;
    if (!buf) return false;
    if (quiet) return true;
    if (!this.ctx) return false;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = buf; g.gain.value = gain;
    src.connect(g).connect(this.master);
    this.track(g, this.ctx.currentTime + buf.duration + 0.05);
    src.start();
    return true;
  }

  /** Nói liền mạch các mẩu thu sẵn (bộ đàm, dẫn trận); `gap`: nghỉ sau mẩu đó. `done` chạy khi nói xong, không chạy nếu bị ngắt. */
  talk(clips: readonly { buf: AudioBuffer; gap: number }[], gain: number, rate: number, done: () => void): { secs: number; stop(): void } | null {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state === 'closed' || !clips.length) return null;
    const g = ctx.createGain(), t0 = ctx.currentTime + 0.01; let t = t0;
    g.gain.value = Math.min(gain, 0.95 / Math.max(0.1, this.volume)); g.connect(this.buses.voice);   // âm lượng tối đa vẫn không quá ngưỡng của loa
    const list = clips.map(({ buf, gap }) => { const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; s.connect(g); s.start(t); t += buf.duration / rate + gap; return s; });
    list.at(-1)!.onended = done;
    this.track(g, t);
    return { secs: t - t0, stop: () => { list.at(-1)!.onended = null; const n = ctx.currentTime; g.gain.setTargetAtTime(0, n, 0.012); for (const s of list) s.stop(n + 0.06); } };
  }

  /** Tải sẵn các file giọng xướng (vào Tử chiến) để lần hạ đầu tiên phát ngay. */
  preloadAnnouncer(names: string[]) { for (const n of names) if (!this.clips.has(n)) void this.playAnnouncer(n, 0); }

  /** Tiếng nhấn khi xướng chuỗi hạ gục (Tử chiến): hợp âm kèn tổng hợp, cấp càng cao càng nhiều nốt và cao hơn. */
  streakSting(level: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = Math.max(1, Math.min(5, level));
    // Cú nện: trống bass rơi tần số + tiếng "bụp" sáng
    this.tone(this.master, t, 0.32, 140, 38, 0.7, 'sine');
    this.noiseBurst(this.master, t, 0.05, 5000, 1, 0.25);
    // Chuông leo nốt (hợp âm trưởng), cấp càng cao càng nhiều nốt và càng cao
    const root = 523 * Math.pow(2, (k - 1) * 2 / 12);
    const steps = [1, 1.26, 1.5, 2, 2.52, 3].slice(0, 2 + k);
    steps.forEach((m, i) => {
      const at = t + 0.05 + i * 0.055;
      this.tone(this.master, at, 0.5, root * m, root * m, 0.14, 'triangle');
      this.tone(this.master, at, 0.35, root * m * 2, root * m * 2, 0.05, 'sine');
    });
    // Ánh lấp lánh cuối + tiếng vút lên ở cấp cao
    const end = t + 0.05 + steps.length * 0.055;
    for (let i = 0; i < 4 + k; i++) this.tone(this.master, end + i * 0.03, 0.18, 2600 + i * 260, 2600 + i * 260, 0.03, 'sine');
    if (k >= 3) this.tone(this.master, t, 0.45, 300, 1800, 0.05, 'sawtooth');
  }


  /** Rút chốt lựu: tiếng kim loại "tách" + "ting". */
  pinPull() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(this.master, t + 0.1, 0.03, 4500, 4, 0.35);
    this.tone(this.master, t + 0.12, 0.22, 3400, 3300, 0.07, 'triangle');
    this.tone(this.master, t + 0.12, 0.16, 5100, 5000, 0.035, 'triangle');
  }

  /** Tiếng vung tay ném (gió vụt). */
  whoosh() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(this.master, t, 0.18, 900, 0.7, 0.3);
    this.noiseBurst(this.master, t + 0.05, 0.14, 1600, 0.9, 0.2);
  }

  /** Bom rơi chạm đất: tiếng bịch trầm + nhựa lạch cạch. */
  bombLand(pos: Vector3 | null, loud = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 3);
    this.tone(d, t, 0.12, 120, 55, 0.5 * loud, 'sine');
    this.noiseBurst(d, t, 0.06, 700, 1.5, 0.45 * loud);
    this.noiseBurst(d, t + 0.07, 0.04, 2200, 3, 0.25 * loud);
  }

  /** Bước lội nước: tiếng "lõm bõm" (nước xao + bọt li ti). */
  /**
   * Bước lội nước: ì oạp trầm (chân rẽ nước), nước bắn xèo nhẹ, vài giọt nước rơi lại "tách tách"
   * (giọt: nốt sin vút lên rất ngắn — dấu hiệu dễ nhận ra nhất của tiếng nước).
   */
  wade(pos: Vector3 | null, loud: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 2.6);
    this.noiseBurst(d, t, 0.3, 420 + Math.random() * 180, 0.8, 0.75 * loud, 'lowpass');
    this.tone(d, t, 0.18, 150 + Math.random() * 40, 75, 0.22 * loud, 'sine');
    this.noiseBurst(d, t + 0.04, 0.2, 1500 + Math.random() * 700, 1.6, 0.38 * loud);
    this.noiseBurst(d, t + 0.08, 0.14, 3800 + Math.random() * 900, 2.2, 0.14 * loud);
    const drops = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < drops; i++) {
      const at = t + 0.12 + Math.random() * 0.3, f = 900 + Math.random() * 900;
      this.tone(d, at, 0.05, f, f * 1.9, 0.1 * loud, 'sine');
    }
  }

  /** Nhảy / rơi xuống nước: tiếng "tõm" + nước bắn. */
  splash(pos: Vector3 | null, loud: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 3);
    this.tone(d, t, 0.14, 240, 90, 0.35 * loud, 'sine');
    this.noiseBurst(d, t, 0.35, 900, 0.7, 0.6 * loud, 'lowpass');
    this.noiseBurst(d, t + 0.05, 0.3, 2600, 1.5, 0.3 * loud);
    for (let k = 0; k < 3; k++) this.tone(d, t + 0.12 + k * 0.07, 0.05, 700 + Math.random() * 500, 400, 0.06 * loud, 'sine');
  }

  footstep(pos: Vector3 | null, loud: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 4.5);
    // Gót giày chạm đất (trầm) + tiếng sột soạt (cao) để nghe rõ hướng
    this.tone(d, t, 0.06, 140 + Math.random() * 30, 70, 0.35 * loud, 'sine');
    this.noiseBurst(d, t, 0.08, 500 + Math.random() * 250, 1.3, 0.75 * loud);
    this.noiseBurst(d, t + 0.02, 0.05, 2400 + Math.random() * 600, 2.5, 0.25 * loud);
  }

  /** Đạn trúng bề mặt; material = BoxKind / 'floor' của game (tùy chọn, không có thì tiếng mặc định như cũ). */
  impact(pos: Vector3, material?: string) {
    if (!this.ctx) return;
    this.playLayers(this.out(pos, 1.5, false, 'squad'), this.ctx.currentTime, impactLayers(material, Math.random));
  }

  /** Tiếng trúng (người bắn nghe). helmet: trúng đầu có mũ sắt mà chưa chết — tiếng kim loại "keng". */
  hit(head: boolean, helmet = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (helmet) {
      this.tone(this.buses.own, t, 0.35, 2600, 2500, 0.22, 'triangle');
      this.tone(this.buses.own, t, 0.25, 4100, 3900, 0.1, 'sine');
      this.noiseBurst(this.buses.own, t, 0.03, 7000, 3, 0.35);
      return;
    }
    if (head) { this.tone(this.buses.own, t, 0.18, 1900, 1700, 0.3, 'triangle'); this.noiseBurst(this.buses.own, t, 0.05, 6000, 2, 0.3); }
    else this.noiseBurst(this.buses.own, t, 0.06, 1200, 2, 0.4);
  }

  /**
   * Tiếng bị trúng đòn. Lửa gây sát thương từng điểm (~40 lần/giây): phát mỗi lần thì hàng chục tiếng răng cưa
   * chồng lên nhau thành tiếng rè, nên cách nhau ít nhất HURT_GAP giây.
   */
  hurt() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t - this.lastHurt < HURT_GAP) return;
    this.lastHurt = t;
    this.tone(this.master, t, 0.15, 200, 90, 0.5, 'sawtooth');
  }
  private lastHurt = -1;

  /** opts: kiểu nạp + thời gian nạp (xem reloadOptsFor); không truyền thì như súng trường ~1,1 s. */
  reload(pos: Vector3 | null, opts?: ReloadOpts) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Rút băng → lắp băng → kéo khóa nòng, giãn theo thời gian nạp; shotgun nạp từng viên
    this.playLayers(this.out(pos, 2, 'reload', pos ? 'squad' : 'own'), t, reloadLayers(Math.random, opts));
  }

  /**
   * Tự băng bó: xé băng, vải sột soạt, kéo chặt; `pos` null là tay mình, đồng đội thì nghe khẽ theo hướng. Trả về hàm tắt êm khi
   * bị ngắt giữa chừng.
   */
  bandage(pos: Vector3 | null, beats: readonly { p: number; k: ClothBeat }[], secs: number): () => void {
    const ctx = this.ctx;
    if (!ctx) return () => {};
    const t = ctx.currentTime, all = ctx.createGain(), dest = this.out(pos, 1.2, 'reload');
    all.connect(dest);
    this.track(all, t + secs + 0.1, dest);
    for (const l of clothLayers(beats, secs)) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), a = t + l.at;
      src.buffer = this.noise;
      f.type = 'bandpass'; f.Q.value = l.q; f.frequency.setValueAtTime(l.f0, a); f.frequency.exponentialRampToValueAtTime(l.f1, a + l.dur);
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(l.gain, a + l.attack); g.gain.linearRampToValueAtTime(0, a + l.dur);
      src.connect(f).connect(g).connect(all);
      this.track(g, a + l.dur + 0.05, all);
      src.start(a, Math.random() * 0.5, l.dur + 0.02);
    }
    return () => { const n = ctx.currentTime; all.gain.setValueAtTime(1, n); all.gain.linearRampToValueAtTime(0, n + 0.06); };
  }

  /** Còi báo động ngắn (Vua súng: có người lên cấp Dao): tiếng hú lên xuống `cycles` lần. */
  siren(cycles = 3) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime + 0.02, per = 0.5;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, t);
    for (let i = 0; i < cycles; i++) {
      osc.frequency.linearRampToValueAtTime(980, t + i * per + per / 2);
      osc.frequency.linearRampToValueAtTime(520, t + (i + 1) * per);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
    g.gain.setValueAtTime(0.12, t + cycles * per - 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + cycles * per);
    osc.connect(g); g.connect(this.master);
    this.track(g, t + cycles * per + 0.05);
    osc.start(t); osc.stop(t + cycles * per + 0.05);
  }

  beep(freq: number, dur = 0.12, gain = 0.25) {
    if (!this.ctx) return;
    this.tone(this.master, this.ctx.currentTime, dur, freq, freq, gain, 'square');
  }

  /** Giọng thông báo đơn giản (Web Speech, nếu có giọng tiếng Việt). */
  /** Giọng báo (Bom đã đặt, Đội Xanh thắng…): giọng tiếng Việt của máy, không có thì kêu chuông báo. */
  voiceOn = true;
  announce(text: string) {
    if (!this.voiceOn) return;
    try {
      const synth = window.speechSynthesis;
      const v = synth?.getVoices().find((x) => x.lang.toLowerCase().startsWith('vi'));
      if (synth && v) {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'vi-VN';
        u.voice = v;
        u.volume = Math.min(1, this.volume * 1.2);
        u.rate = 1.05;
        synth.cancel();
        synth.speak(u);
        return;
      }
    } catch { /* bỏ qua */ }
    this.chime();
  }

  /** Chuông báo 2 nốt (khi máy không đọc được giọng). */
  chime() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(this.master, t, 0.14, 880, 880, 0.18, 'triangle');
    this.tone(this.master, t + 0.16, 0.2, 1320, 1320, 0.18, 'triangle');
  }

  // ───────────── Tiếng phố làm nền: xe cộ ù ù, còi xe máy xa, chim hót ─────────────
  private amb: { src: AudioBufferSourceNode; gain: GainNode; timer: number } | null = null;
  /** Trận đang muốn có tiếng phố, kể cả lúc bị tắt tạm vì đang ở Vượt ải. */
  private street = false;

  startAmbient() {
    this.ensure();
    this.street = true;
    if (!this.ctx || this.amb || this.calm) return;
    const ctx = this.ctx;
    // Tiếng ồn nâu (trầm) = tiếng xe cộ từ xa
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const gain = ctx.createGain(); gain.gain.value = 0.09;
    src.connect(lp).connect(gain).connect(this.master);
    src.start();
    const tick = () => {
      if (!this.amb || !this.ctx) return;
      const t = this.ctx.currentTime;
      const r = Math.random();
      const far = { x: (Math.random() - 0.5) * 260, y: 3, z: (Math.random() - 0.5) * 260 } as Vector3;
      if (r < 0.55) {
        // Còi xe máy "bíp bíp"
        const out = this.out(far, 25);
        for (let k = 0; k < (Math.random() < 0.5 ? 2 : 1); k++) {
          this.tone(out, t + k * 0.22, 0.14, 470, 460, 0.22, 'square');
          this.tone(out, t + k * 0.22, 0.14, 560, 550, 0.14, 'square');
        }
      } else if (r < 0.85) {
        // Chim sẻ ríu rít
        const out = this.out(far, 12);
        for (let k = 0; k < 3; k++) this.tone(out, t + k * 0.12, 0.07, 3200 + Math.random() * 800, 4200, 0.05);
      } else {
        // Xe máy chạy qua phía xa
        this.noiseBurst(this.out(far, 30), t, 1.6, 140, 2, 0.35, 'lowpass');
      }
      this.amb.timer = window.setTimeout(tick, 5000 + Math.random() * 9000);
    };
    this.amb = { src, gain, timer: window.setTimeout(tick, 3000) };
  }

  stopAmbient() { this.street = false; this.cutStreet(); }
  private cutStreet() {
    if (!this.amb) return;
    clearTimeout(this.amb.timer);
    try { this.amb.src.stop(); } catch { /* đã dừng */ }
    this.amb.gain.disconnect();
    this.amb = null;
  }
}
