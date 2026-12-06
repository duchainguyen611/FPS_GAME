/**
 * Giọng bộ đàm tiếng Anh cho đồng đội (Web Speech API).
 * Mỗi người một giọng / cao độ riêng để nghe phân biệt được ai đang nói.
 */

/** Tên khu vực tiếng Việt → cách gọi tiếng Anh. */
const PLACE_EN: [RegExp, string][] = [
  [/^lối Phòng thủ sang (A|B|C)$/i, 'defender connector to $1'],
  [/^góc thùng (A|B|C)$/i, '$1 boxes'],
  [/^góc trong (A|B|C)$/i, 'back of $1'],
  [/^góc trái (A|B|C)$/i, '$1 left corner'],
  [/^giữa khu (A|B|C)$/i, '$1 site'],
  [/^trong khu (A|B|C)$/i, 'deep $1'],
  [/^(?:Khu )?(A|B|C)$/, '$1'],
  [/^Giữa$/i, 'mid'],
  [/^Đường lớn$/i, 'long'],
  [/^Hẻm$/i, 'alley'],
  [/^Xuất phát Phòng thủ$/i, 'defender spawn'],
  [/^Xuất phát Tấn công$/i, 'attacker spawn'],
];

export function placeEn(name: string): string {
  const n = name.trim();
  for (const [re, en] of PLACE_EN) if (re.test(n)) return n.replace(re, en);
  return n;
}

const P = '(.+?)';
/** Câu bộ đàm của bot (tiếng Việt) → câu nói tiếng Anh. */
const LINES: [RegExp, (...m: string[]) => string][] = [
  [new RegExp(`^Địch ở ${P}!$`), (p) => `Enemy ${placeEn(p)}!`],
  [/^Ném lựu!$/, () => 'Fire in the hole!'],
  [/^Ném lửa!$/, () => 'Molly out!'],
  [/^Chớp!$/, () => 'Flashing!'],
  [/^Chớp vào bom!$/, () => 'Flashing the bomb!'],
  [/^Khói bom, mình gỡ!$/, () => "Smoking the bomb, I'll defuse!"],
  [/^Giả gỡ bom/, () => 'Fake defuse, peek now!'],
  [/^Đang gỡ bom/, () => 'Defusing, cover me!'],
  [/^Đốt bom!$/, () => 'Molly on the bomb!'],
  [/^Ném lựu vào bom!$/, () => 'Nade on the bomb!'],
  [/^Đang đặt bom!$/, () => 'Planting the bomb, cover me!'],
  [/^Một mình không nổi/, () => "I'm alone, saving my gun!"],
  [new RegExp(`^Đông quá, lùi khỏi ${P} chờ`), (p) => `Too many, falling back from ${placeEn(p)}!`],
  [new RegExp(`^Có súng ở ${P}, mình sang!$`), (p) => `Shots at ${placeEn(p)}, rotating!`],
  [new RegExp(`^Ném khói(?: chặn)? ${P}!$`), (p) => `Smoke going ${placeEn(p)}!`],
  [new RegExp(`^Chớp(?: chặn)? ${P}!$`), (p) => `Flashing ${placeEn(p)}!`],
  [new RegExp(`^Ném lựu(?: chặn)? ${P}!$`), (p) => `Nade out, ${placeEn(p)}!`],
  [new RegExp(`^Ném lửa(?: chặn)? ${P}!$`), (p) => `Molly going ${placeEn(p)}!`],
  [new RegExp(`^Địch dồn ${P}, xoay`), (p) => `They're stacking ${placeEn(p)}, rotate!`],
  [/^Lấy lại (.*?)! Cùng vào!$/, (p) => `Retake ${placeEn(p) || 'the site'}! Together!`],
  [/^Một chọi ba/, () => 'One versus three, saving!'],
  [new RegExp(`^Vào ${P}! Vào`), (p) => `Go ${placeEn(p)}! Go go go!`],
  [new RegExp(`^${P} ngã! Đổi mạng!$`), () => 'Teammate down! Trade!'],
  [/^Mua .* cho .* rồi đó!$/, () => 'Got you a gun!'],
];

export function calloutEn(text: string): string | null {
  for (const [re, f] of LINES) {
    const m = text.match(re);
    if (m) return f(...m.slice(1));
  }
  return null;
}

export class TeamVoice {
  on = true;
  volume = 0.7;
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
    synth.speak(u);
    return true;
  }

  /** Nói 1 câu tiếng Anh; speaker quyết định giọng và cao độ. Hàng đợi tối đa 2 câu. */
  say(text: string, speaker: number, urgent = false) {
    const synth = window.speechSynthesis;
    if (!this.on || !synth || !text) return;
    if (urgent) synth.cancel();
    else if (synth.pending) return; // đang có câu chờ: bỏ bớt cho khỏi dồn
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    if (this.voices.length) u.voice = this.voices[speaker % Math.min(this.voices.length, 4)];
    u.pitch = 0.8 + ((speaker * 37) % 5) * 0.12;
    u.rate = 1.12;
    u.volume = Math.min(1, this.volume * 1.2);
    synth.speak(u);
  }
}
