import { spokenParts, type Pack } from './spokenLines';
import { VoicePack } from './voicePack';

/** Bộ tiếng của game: phát nối các mẩu, báo khi nói xong. */
export interface Speaker {
  readonly ctx: AudioContext | null;
  talk(clips: readonly { buf: AudioBuffer; gap: number }[], gain: number, rate: number, done: () => void): { secs: number; stop(): void } | null;
}

export const VOICE = {
  /** Số giọng đồng đội khác nhau (m1…m6): đội năm người không ai trùng giọng. */
  mates: 6,
  gain: 1, refereeGain: 1.15,
  /** Mỗi người nhanh chậm, cao thấp khác nhau một chút để nghe ra ai đang nói. */
  rate: 0.97, rateStep: 0.015,
  /** Nghỉ sau một mẩu trọn câu (giây); mẩu nối giữa câu thì liền. */
  gap: 0.07,
  /** Câu chờ tới lượt quá lâu thì bỏ: tin đã cũ. */
  stale: 3500,
} as const;
const REFEREE_PACK = 'trong_tai';
interface Job { parts: string[]; packs: string[]; gain: number; rate: number; at: number }

/**
 * Giọng bộ đàm tiếng Anh cho đồng đội và giọng dẫn trận: tiếng thu sẵn trong game nên không cần mạng (người dùng 2027-01-02).
 * Câu lạ chưa thu, hoặc gói tiếng chưa tải xong, thì mượn giọng có sẵn trong máy.
 */
export class TeamVoice {
  on = true;
  volume = 0.7;
  /** Bắt đầu đọc một câu, dài bao nhiêu giây: các tiếng khác nhường. */
  onTalk: (secs: number) => void = () => {};
  private voices: SpeechSynthesisVoice[] = [];
  private extra: Exclude<Pack, 'trong_tai' | 'doi'>[] = [];
  private turn = 0;
  private talking = false;
  private since = 0;
  private waiting: Job | null = null;
  private stopNow: (() => void) | null = null;

  constructor(private readonly speaker: Speaker | null = null, private readonly bank = new VoicePack()) {
    const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis;
    if (!synth) return;
    const load = () => {
      const en = synth.getVoices().filter((v) => /^en(-|_|$)/i.test(v.lang));
      // Giọng có sẵn trong máy lên đầu: giọng qua mạng thì mất mạng là im
      const score = (v: SpeechSynthesisVoice) => (v.localService ? 4 : 0) + (/en[-_](US|GB)/i.test(v.lang) ? 1 : 0);
      this.voices = en.sort((a, b) => score(b) - score(a));
    };
    load();
    synth.addEventListener?.('voiceschanged', load);
  }

  /** Vào trận: tải gói tiếng của chế độ này (`dich` Đại Dịch, `boss` Vượt ải) và bỏ câu còn dở của trận trước. */
  prepare(...extra: Exclude<Pack, 'trong_tai' | 'doi'>[]): Promise<void> {
    this.hush(); this.extra = extra;
    return this.on ? this.load() : Promise.resolve();
  }
  private load() { return this.bank.load([REFEREE_PACK, ...Array.from({ length: VOICE.mates }, (_, i) => this.packsOf(i)).flat()]); }
  private packsOf(speaker: number) { const m = `m${(speaker % VOICE.mates) + 1}`; return ['doi', ...this.extra].map((k) => `${k}_${m}`); }

  /** Ngắt câu đang nói và câu đang chờ. */
  hush() {
    this.turn++; this.waiting = null; this.talking = false;
    this.stopNow?.(); this.stopNow = null;
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
  }

  /**
   * Giọng báo trận đấu (thắng vòng, lõi đặt / nổ / gỡ…): cắt ngang bộ đàm đang nói. Trả về false nếu không nói được (để kêu chuông thay).
   */
  announce(text: string): boolean {
    if (!this.on) return false;
    this.hush();
    if (this.play([text], [REFEREE_PACK], VOICE.refereeGain, 1)) return true;
    return this.device(text, 0.75, 0.95, 1.4, true);
  }

  /** Nói 1 câu tiếng Anh; speaker quyết định giọng. Một câu đang nói, nhiều nhất một câu chờ. `monster`: quái vật nói câu chưa có giọng quái thu sẵn: giọng máy trầm hết mức, không mượn giọng đồng đội (người dùng 2027-01-02: giữ nguyên giọng quái). */
  say(text: string, speaker: number, urgent = false, monster = false) {
    if (!this.on || !text) return;
    if (urgent) this.hush();
    if (monster) { if (!this.talking) this.device(text, 0, 0.9, 1.2, true); return; }
    const parts = spokenParts(text);
    if (parts && this.play(parts, this.packsOf(speaker), VOICE.gain, VOICE.rate + ((speaker * 37) % 5) * VOICE.rateStep)) return;
    if (!this.talking) this.device(text, 0.8 + ((speaker * 37) % 5) * 0.12, 1.12, 1.2, false, speaker);
  }

  /** Xếp câu vào hàng; false: thiếu tiếng thu sẵn. */
  private play(parts: string[], packs: string[], gain: number, rate: number): boolean {
    if (!this.speaker?.ctx) return false;
    if (!parts.every((p) => this.bank.find(packs, p))) { void this.load(); return false; }   // bật giọng giữa trận, hoặc lần tải trước bị mất mạng
    const job: Job = { parts, packs, gain, rate, at: performance.now() };
    // Bộ tiếng vừa dựng lại thì câu đang nói không bao giờ báo xong: quá lâu thì coi như đã xong
    if (this.talking && performance.now() - this.since > 12_000) this.talking = false;
    if (this.talking) this.waiting ??= job; else void this.run(job);
    return true;
  }
  private async run(job: Job) {
    const id = ++this.turn, ctx = this.speaker!.ctx;
    this.talking = true; this.since = performance.now();
    const bufs = ctx ? await Promise.all(job.parts.map((p) => this.bank.decode(ctx, this.bank.find(job.packs, p)!, p))) : [null];
    if (id !== this.turn) return;
    const next = () => {
      if (id !== this.turn) return;
      this.talking = false; this.stopNow = null;
      const w = this.waiting; this.waiting = null;
      if (w && performance.now() - w.at < VOICE.stale) void this.run(w);
    };
    const said = bufs.every((b) => !!b) ? this.speaker!.talk(bufs.map((buf, i) => ({ buf: buf!, gap: /[!.?]$/.test(job.parts[i]) ? VOICE.gap : 0 })), job.gain, job.rate, next) : null;
    if (!said) { next(); return; }
    this.stopNow = said.stop;
    this.onTalk(said.secs);
  }

  /** Giọng có sẵn trong máy (chỉ cho câu lạ). */
  private device(text: string, pitch: number, rate: number, loud: number, deep: boolean, speaker = 0): boolean {
    const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis;
    if (!synth || !this.voices.length || synth.pending) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.voice = (deep && this.voices.find((v) => /david|mark|guy|male/i.test(v.name))) || this.voices[speaker % Math.min(this.voices.length, 4)];
    u.pitch = pitch; u.rate = rate; u.volume = Math.min(1, this.volume * loud);
    u.onstart = () => this.onTalk(0.5 + text.length * 0.065);
    synth.speak(u);
    return true;
  }
}
