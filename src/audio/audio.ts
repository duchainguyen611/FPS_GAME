import type { Vector3 } from 'three';
import type { ShotSound } from '../game/weapons';

/** Âm thanh 3D tổng hợp bằng Web Audio API (HRTF) — chưa cần file âm thanh. */
export class Audio3D {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private panners: PannerNode[] = [];
  private pannerIdx = 0;
  volume = 0.7;

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 24; i++) {
      const p = this.ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.rolloffFactor = 1.1;
      p.connect(this.master);
      this.panners.push(p);
    }
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.ctx) this.master.gain.value = v;
  }

  setListener(pos: Vector3, fx: number, fy: number, fz: number) {
    if (!this.ctx) return;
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
  private out(pos: Vector3 | null, refDist: number): AudioNode {
    if (!pos) return this.master;
    const p = this.panners[this.pannerIdx++ % this.panners.length];
    const t = this.ctx!.currentTime;
    p.refDistance = refDist;
    p.positionX.setValueAtTime(pos.x, t); p.positionY.setValueAtTime(pos.y, t); p.positionZ.setValueAtTime(pos.z, t);
    return p;
  }

  private noiseBurst(dest: AudioNode, t: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(dest);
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
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** pos = null → âm thanh của chính người chơi (không định vị). */
  shot(kind: ShotSound, pos: Vector3 | null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dest = this.out(pos, kind === 'silenced' ? 2 : 6);
    switch (kind) {
      case 'knife': this.noiseBurst(dest, t, 0.12, 2500, 1.2, 0.35, 'highpass'); return;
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

  explosion(pos: Vector3 | null, big: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, big ? 25 : 10);
    this.noiseBurst(d, t, big ? 1.6 : 0.8, big ? 300 : 500, 0.5, big ? 2 : 1.4, 'lowpass');
    this.tone(d, t, big ? 1.2 : 0.5, big ? 80 : 110, 25, big ? 1.6 : 1.1);
    this.noiseBurst(d, t, 0.15, 3000, 0.6, 0.6, 'highpass');
  }

  flashbang(pos: Vector3 | null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 8);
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
    this.noiseBurst(this.out(pos, 4), this.ctx.currentTime, 1.6, 1800, 0.4, 0.5, 'highpass');
  }

  fire(pos: Vector3) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 3);
    this.noiseBurst(d, t, 0.25, 900 + Math.random() * 600, 1.5, 0.35);
    this.noiseBurst(d, t + Math.random() * 0.15, 0.05, 3000, 3, 0.25);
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

  /** Tiếng mua đồ (tiền). */
  cash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(this.master, t, 0.08, 1500, 1500, 0.15, 'triangle');
    this.tone(this.master, t + 0.07, 0.12, 2000, 2000, 0.15, 'triangle');
  }

  footstep(pos: Vector3 | null, loud: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(this.out(pos, 2), t, 0.07, 450 + Math.random() * 200, 1.5, 0.35 * loud);
  }

  impact(pos: Vector3) {
    if (!this.ctx) return;
    this.noiseBurst(this.out(pos, 1.5), this.ctx.currentTime, 0.05, 2200, 2, 0.25);
  }

  hit(head: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (head) { this.tone(this.master, t, 0.18, 1900, 1700, 0.3, 'triangle'); this.noiseBurst(this.master, t, 0.05, 6000, 2, 0.3); }
    else this.noiseBurst(this.master, t, 0.06, 1200, 2, 0.4);
  }

  hurt() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(this.master, t, 0.15, 200, 90, 0.5, 'sawtooth');
  }

  reload(pos: Vector3 | null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = this.out(pos, 2);
    this.noiseBurst(d, t + 0.1, 0.04, 3000, 4, 0.3);
    this.noiseBurst(d, t + 0.5, 0.05, 2000, 4, 0.35);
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

  startAmbient() {
    this.ensure();
    if (!this.ctx || this.amb) return;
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

  stopAmbient() {
    if (!this.amb) return;
    clearTimeout(this.amb.timer);
    try { this.amb.src.stop(); } catch { /* đã dừng */ }
    this.amb.gain.disconnect();
    this.amb = null;
  }
}
