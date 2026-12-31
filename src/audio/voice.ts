/**
 * Giọng bộ đàm tiếng Anh cho đồng đội (Web Speech API).
 * Mỗi người một giọng / cao độ riêng để nghe phân biệt được ai đang nói.
 */

export class TeamVoice {
  on = true;
  volume = 0.7;
  /** Bắt đầu đọc một câu, ước chừng dài bao nhiêu giây: giọng máy phát ngoài bộ tiếng của game nên phải báo để tiếng khác nhường. */
  onTalk: (secs: number) => void = () => {};
  private voices: SpeechSynthesisVoice[] = [];

  constructor() {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const load = () => {
      const all = synth.getVoices();
      const en = all.filter((v) => /^en(-|_|$)/i.test(v.lang));
      // Ưu tiên giọng Mỹ / Anh, giọng tự nhiên (Natural / Google) lên đầu
      const score = (v: SpeechSynthesisVoice) => (/natural|google|online/i.test(v.name) ? 2 : 0) + (/en[-_](US|GB)/i.test(v.lang) ? 1 : 0);
      this.voices = en.sort((a, b) => score(b) - score(a));
    };
    load();
    synth.addEventListener?.('voiceschanged', load);
  }

  get available() { return !!window.speechSynthesis && this.voices.length > 0; }

  /**
   * Giọng báo trận đấu (thắng vòng, bom đặt / nổ / gỡ…): giọng trầm, chậm,
   * cắt ngang bộ đàm đang nói. Trả về false nếu không nói được (để kêu chuông thay).
   */
  announce(text: string): boolean {
    const synth = window.speechSynthesis;
    if (!this.on || !synth || !this.voices.length) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    // Ưu tiên giọng nam (David / Mark / Guy) cho người dẫn trận
    u.voice = this.voices.find((v) => /david|mark|guy|male/i.test(v.name)) ?? this.voices[0];
    u.pitch = 0.75;
    u.rate = 0.95;
    u.volume = Math.min(1, this.volume * 1.4);
    u.onstart = () => this.onTalk(0.5 + text.length * 0.065);
    synth.speak(u);
    return true;
  }

  /** Nói 1 câu tiếng Anh; speaker quyết định giọng và cao độ. Hàng đợi tối đa 2 câu. `monster`: quái vật nói câu chưa thu sẵn, trầm hết mức. */
  say(text: string, speaker: number, urgent = false, monster = false) {
    const synth = window.speechSynthesis;
    if (!this.on || !synth || !text) return;
    if (urgent) synth.cancel();
    else if (synth.pending) return; // đang có câu chờ: bỏ bớt cho khỏi dồn
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    if (this.voices.length) u.voice = this.voices[speaker % Math.min(this.voices.length, 4)];
    u.pitch = 0.8 + ((speaker * 37) % 5) * 0.12;
    u.rate = 1.12;
    if (monster) { u.voice = this.voices.find((v) => /david|mark|guy|male/i.test(v.name)) ?? u.voice; u.pitch = 0; u.rate = 0.9; }
    u.volume = Math.min(1, this.volume * 1.2);
    u.onstart = () => this.onTalk(0.5 + text.length * 0.065);
    synth.speak(u);
  }
}
