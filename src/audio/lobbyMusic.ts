/**
 * Nhạc nền ở sảnh: chậm, trầm, căng nhẹ kiểu sảnh FPS chiến thuật; tự soạn bằng bộ tổng hợp, không cần file.
 * Cả bài được tính sẵn một lần (OfflineAudioContext, chạy ngoài luồng chính) rồi phát lặp, nên không tốn CPU và không trễ nhịp.
 * Dùng AudioContext riêng: tiếng của trận vừa thoát đang bị ngắt giữa chừng không kêu nốt ở sảnh.
 */

/** Thông số bài nhạc. */
export const LOBBY_MUSIC = {
  bpm: 80,
  bars: 24,
  /** Không có gì trên ~2 kHz nên lấy mẫu thấp cho nhẹ bộ nhớ (~14 MB). */
  sampleRate: 24000,
  /** Mọi tiếng đều qua bộ lọc này: bỏ dải cao gây chói tai. */
  cutoff: 2200,
  /** Đỉnh sóng sau khi cân bằng. */
  peak: 0.5,
  /** Độ to so với âm lượng chung của game. */
  level: 0.5,
  fadeIn: 2.5,
  fadeOut: 0.9,
  /** Phần ngân dài sau ô nhịp cuối, gập về đầu bài để chỗ lặp liền mạch. */
  tail: 5,
} as const;

/** Độ dài một vòng lặp (giây). */
export const loopSeconds = () => (LOBBY_MUSIC.bars * 4 * 60) / LOBBY_MUSIC.bpm;

/** Gập phần ngân `tail` mẫu cuối vào đầu vòng lặp. */
export function foldTail(data: Float32Array, loop: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(loop);
  out.set(data.subarray(0, loop));
  for (let i = loop; i < data.length; i++) out[i - loop] += data[i];
  return out;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Hợp âm từng đoạn 2 ô nhịp, giọng Rê thứ: nốt trầm + bè nền. */
const CHORDS: { bass: number; pad: number[] }[] = [
  { bass: 38, pad: [50, 57, 60, 65] },   // Dm7
  { bass: 34, pad: [50, 53, 58, 60] },   // Bb(9)
  { bass: 31, pad: [50, 55, 58, 62] },   // Gm
  { bass: 33, pad: [52, 55, 57, 62] },   // A7sus4
];
/** Giai điệu ngũ cung Rê (phách trong 4 ô nhịp, nốt): thưa, để nền thở. */
const MOTIF: [number, number][] = [[0, 69], [1.5, 67], [2, 65], [4, 62], [8, 65], [9.5, 67], [10, 69], [12, 60], [13.5, 62]];

/** Tính cả bài thành một đoạn âm lặp được. */
async function render(): Promise<AudioBuffer> {
  const M = LOBBY_MUSIC, sr = M.sampleRate, beat = 60 / M.bpm, loop = Math.round(loopSeconds() * sr);
  const ctx = new OfflineAudioContext(2, loop + M.tail * sr, sr);
  const out = ctx.createBiquadFilter();
  out.type = 'lowpass'; out.frequency.value = M.cutoff; out.Q.value = 0.5;
  out.connect(ctx.destination);
  // Vang rộng: nhiễu tắt dần, hai tai khác nhau (số ngẫu nhiên cố định để bài luôn như nhau)
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
  const ir = ctx.createBuffer(2, sr * 3, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = rnd() * Math.exp((-i / sr) * 2.2); }
  const verb = ctx.createConvolver(), wet = ctx.createGain();
  verb.buffer = ir; wet.gain.value = 0.35;
  verb.connect(wet).connect(out);

  /** Một nốt: vào trong `a` giây, tắt hẳn sau `dur` giây. */
  const tone = (t: number, f: number, dur: number, g: number, o: { type?: OscillatorType; a?: number; lp?: number; pan?: number; wet?: number; detune?: number; from?: number; hold?: boolean } = {}) => {
    const osc = ctx.createOscillator(), env = ctx.createGain(), pan = ctx.createStereoPanner(), lp = ctx.createBiquadFilter(), a = o.a ?? 0.01;
    osc.type = o.type ?? 'sine'; osc.detune.value = o.detune ?? 0;
    osc.frequency.setValueAtTime(o.from ?? f, t);
    if (o.from) osc.frequency.exponentialRampToValueAtTime(f, t + 0.09);
    lp.type = 'lowpass'; lp.frequency.value = o.lp ?? 1200; lp.Q.value = 0.4;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(g, t + a);
    if (o.hold) { env.gain.setValueAtTime(g, t + dur * 0.6); env.gain.linearRampToValueAtTime(0, t + dur); }
    else { env.gain.exponentialRampToValueAtTime(g * 0.001, t + dur - 0.01); env.gain.linearRampToValueAtTime(0, t + dur); }
    pan.pan.value = o.pan ?? 0;
    osc.connect(lp).connect(env).connect(pan).connect(out);
    if (o.wet) { const s = ctx.createGain(); s.gain.value = o.wet; pan.connect(s).connect(verb); }
    osc.start(t); osc.stop(t + dur);
  };

  for (let bar = 0; bar < M.bars; bar++) {
    const t = bar * 4 * beat, ch = CHORDS[(bar >> 1) % CHORDS.length];
    // Ba phần, mỗi phần 8 ô nhịp: nền thưa → thêm trống và giai điệu → đủ bè, rồi lắng về đầu bài
    const part = Math.floor(bar / 8);
    if (bar % 2 === 0) {
      const dur = 8 * beat + 1.6;
      for (const [i, n] of ch.pad.entries()) for (const s of [-1, 1]) tone(t, hz(n), dur, 0.032, { type: 'sawtooth', a: 1.8, lp: 480 + part * 90, pan: s * (0.25 + i * 0.12), detune: s * 6, wet: 0.35, hold: true });
      tone(t, hz(ch.bass), dur - 0.6, 0.15, { a: 0.5, hold: true });
    }
    // Nhịp trầm gảy móc đơn, nhấn lệch: giữ cảm giác căng mà không ồn
    for (let i = 0; i < 8; i++) if (part > 0 || i % 4 === 0) tone(t + i * beat / 2, hz(ch.bass + 12), 0.34, i % 3 === 0 ? 0.13 : 0.07, { type: 'triangle', lp: 420 });
    // Trống trầm kiểu trống cái
    const hits = part === 0 ? (bar % 2 ? [] : [0]) : bar % 4 === 3 ? [0, 2.5, 3, 3.5] : [0, 2.5];
    for (const h of hits) tone(t + h * beat, 46, 0.75, h ? 0.24 : 0.36, { from: 105, a: 0.006, lp: 500, wet: 0.12 });
    // Bè gảy êm chạy theo hợp âm
    if (part === 2) for (let i = 0; i < 8; i++) tone(t + i * beat / 2, hz(ch.pad[[0, 2, 1, 3, 2, 1, 3, 2][i]] + 12), 0.5, 0.035, { type: 'triangle', a: 0.012, lp: 1100, pan: i % 2 ? 0.45 : -0.45, wet: 0.5 });
  }
  // Giai điệu: gảy mềm như đàn tranh nghe từ xa
  for (const bar of [8, 12, 16]) for (const [b, n] of MOTIF) tone((bar * 4 + b) * beat, hz(n), 1.9, 0.075, { type: 'triangle', a: 0.015, lp: 1500, pan: 0.12, wet: 0.8 });

  const raw = await ctx.startRendering();
  const sides = [0, 1].map((c) => foldTail(raw.getChannelData(c), loop));
  let top = 1e-6;
  for (const d of sides) for (const v of d) top = Math.max(top, Math.abs(v));
  const buf = new AudioBuffer({ numberOfChannels: 2, length: loop, sampleRate: sr });
  sides.forEach((d, c) => { for (let i = 0; i < loop; i++) d[i] *= M.peak / top; buf.copyToChannel(d, c); });
  return buf;
}

/** Bộ phát nhạc sảnh. Gọi `set` mỗi khi trạng thái đổi; gọi thừa không sao. */
export class LobbyMusic {
  ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private on = false;
  private volume = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private song: Promise<AudioBuffer> | null = null;

  constructor(private readonly compose: () => Promise<AudioBuffer> = render) {}

  /** Đang (hoặc sắp) phát. */
  get playing() { return this.on; }

  /** Bật / tắt nhạc (có vuốt to nhỏ) và đặt âm lượng chung 0..1. Chỉ gọi bật sau khi người chơi đã bấm chuột / phím. */
  set(on: boolean, volume: number) {
    if (on === this.on && volume === this.volume) return;
    const fade = on !== this.on;
    this.on = on;
    this.volume = volume;
    if (on && (!this.ctx || this.ctx.state === 'closed')) this.open();
    const ctx = this.ctx, g = this.gain?.gain;
    if (!ctx || !g) return;
    if (fade) {
      clearTimeout(this.timer);
      if (on) void ctx.resume().catch(() => { /* chưa được phép phát */ });
      // Tắt hẳn bộ tiếng sau khi nhỏ dần: trong trận không tốn gì
      else this.timer = setTimeout(() => { void ctx.suspend().catch(() => { /* đã đóng */ }); }, LOBBY_MUSIC.fadeOut * 1000 + 200);
    }
    const t = ctx.currentTime;
    const now = g.value;
    g.cancelScheduledValues(t);
    g.setValueAtTime(now, t);
    // Tiến dần theo hàm mũ từ mức hiện tại: đổi giữa chừng không bị "bụp"
    g.setTargetAtTime(on ? volume * LOBBY_MUSIC.level : 0, t, (fade ? (on ? LOBBY_MUSIC.fadeIn : LOBBY_MUSIC.fadeOut) : 0.15) / 4);
  }

  private open() {
    const ctx = this.ctx = new AudioContext(), gain = this.gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    // Thiết bị ra hỏng (rút tai nghe…): bỏ bộ này, dựng bộ mới nếu đang cần phát
    ctx.addEventListener('error', () => {
      if (this.ctx !== ctx) return;
      this.ctx = this.gain = null;
      void ctx.close().catch(() => { /* đã chết */ });
      if (this.on) { this.on = false; this.set(true, this.volume); }
    });
    this.song ??= this.compose();
    this.song.then((buf) => {
      if (this.ctx !== ctx) return;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      src.connect(gain);
      // Soạn mất vài giây: to dần tính từ lúc thật sự có tiếng
      if (this.on) {
        const t = ctx.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(0, t);
        gain.gain.setTargetAtTime(this.volume * LOBBY_MUSIC.level, t, LOBBY_MUSIC.fadeIn / 4);
      }
      src.start();
    }).catch(() => { this.song = null; /* không có nhạc thì sảnh vẫn chạy */ });
  }
}
