/**
 * Tiếng bấm nút ở sảnh, cài đặt, tạm dừng, kết quả (người dùng 2026-12-27: thay nhạc nền sảnh). Tổng hợp ngay, không cần file.
 * Dùng AudioContext riêng vì bộ tiếng của trận bị ngắt khi về sảnh.
 */
export type ClickKind = 'tab' | 'pick' | 'go' | 'back';

/** Mỗi loại: cao độ thân tiếng đầu → cuối (Hz), độ dài (giây), độ to, tiếng thứ hai trễ bao lâu (0: không có). */
export const CLICKS: Record<ClickKind, { from: number; to: number; dur: number; gain: number; second: number }> = {
  tab: { from: 620, to: 330, dur: 0.07, gain: 0.3, second: 0 },
  pick: { from: 980, to: 620, dur: 0.045, gain: 0.22, second: 0 },
  go: { from: 420, to: 150, dur: 0.16, gain: 0.45, second: 0.06 },
  back: { from: 420, to: 240, dur: 0.07, gain: 0.26, second: 0 },
};

/** Nút nào kêu tiếng gì. */
export function clickKind(b: { id: string; classList: { contains(c: string): boolean } }): ClickKind {
  if (b.classList.contains('go') || ['play', 'again', 'resume', 'on-go'].includes(b.id)) return 'go';
  if (['quit', 'close-settings', 'on-back', 'exit-game'].includes(b.id)) return 'back';
  return b.classList.contains('hub-tab') || b.classList.contains('fun-card') ? 'tab' : 'pick';
}

export class UiClick {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;

  /** Mở sẵn bộ tiếng lúc màn hình chờ: mở ngay trong lần bấm đầu tiên thì khựng ~50 ms. Vẫn im tới khi người chơi bấm. */
  warm() {
    try { this.ctx ??= new AudioContext({ latencyHint: 'interactive' }); } catch { /* máy không có loa: thôi */ }
  }

  /** `volume`: âm lượng chung 0..1. */
  play(kind: ClickKind, volume: number) {
    if (volume <= 0) return;
    try {
      this.warm();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state !== 'running') void ctx.resume().catch(() => { /* trình duyệt chưa cho phát */ });
      const c = CLICKS[kind], t = ctx.currentTime + 0.002;
      this.hit(ctx, t, c.from, c.to, c.dur, c.gain * volume);
      if (c.second) this.hit(ctx, t + c.second, c.from * 1.5, c.to * 1.5, c.dur, c.gain * 0.6 * volume);
    } catch { /* máy không có loa: thôi */ }
  }

  /** Một cú gõ: thân tiếng tụt cao độ nhanh + tiếng lách cách rất ngắn. */
  private hit(ctx: AudioContext, t: number, from: number, to: number, dur: number, gain: number) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.012), ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    }
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), ng = ctx.createGain();
    n.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.8; ng.gain.value = gain * 0.7;
    n.connect(f).connect(ng).connect(ctx.destination); n.start(t);
  }
}
