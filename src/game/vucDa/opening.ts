import long from './data/mo_man_dai.json';
import script from './data/mo_man.json';

/**
 * Kịch bản phim mở màn (người dùng 2027-01-01: có tiếng trực thăng, giọng tiếng Anh, bộ đàm tiếng Việt; cả đội nhảy xuống luôn một lượt,
 * không giới thiệu tên; đáp đất có tiếng "bụp"). Ai nhảy lúc nào, nói câu gì: xếp theo số người và độ dài thật của từng câu, chỉ là số liệu
 * nên kiểm được bằng test. Đường bay ở chopperPath.ts, khung hình ở cutscene.ts, tiếng và chữ ở stage.ts.
 */
type Line = keyof typeof long;
/** Thư mục tiếng của phim, tính từ thư mục tiếng quái vật (Audio3D.preloadCries). */
const DIR = '../mo_man/';
export const ROTOR = DIR + 'truc_thang', HIT = DIR + 'dap', FINALE = DIR + 'ket', PILOT = 'Phi công';
/** Mọi tệp tiếng của phim, tải xong ở màn hình chờ vì phim chiếu ngay giây đầu. */
export const OPENING_FILES = [...Object.keys(long).map((f) => DIR + f), ROTOR, HIT, FINALE];

/** `first`: người đầu nhảy; `gap`: người sau nhảy sau người trước chừng ấy; `fall`: rơi chừng ấy giây; `talk`: đáp xong bao lâu thì nói; `title`: tựa hiện bao lâu. */
const T = { first: 4.9, gap: 0.3, fall: 1.19, talk: 0.25, title: 2 } as const;
/** Một người nhảy: `i` là thứ tự trong đội. Các mốc tính bằng giây của phim. */
export interface Jump { i: number; jump: number; land: number }
export interface Cue { at: number; file: string; vi: string; /** Ai nói (thứ tự trong đội); −1: phi công. */ who: number }
export interface Opening { n: number; /** Theo thứ tự nhảy; người đầu danh sách nhảy sau cùng. */ jumps: Jump[]; cues: Cue[]; /** Người cuối chạm đất. */ down: number; /** Máy bay bắt đầu bay đi, khuất hẳn. */ leave: number; gone: number; title: number; secs: number }

function build(n: number): Opening {
  const jumps = Array.from({ length: n }, (_, k) => { const jump = T.first + k * T.gap; return { i: n - 1 - k, jump, land: jump + T.fall }; }), last = jumps[n - 1], cues: Cue[] = [];
  const say = (at: number, id: Line, who: number) => { cues.push({ at, file: DIR + id, vi: script[id][1], who }); return at + long[id]; };
  say(0.9, 'ready', -1); say(4.05, 'go', -1);
  // Người xuống đầu tiên hô một câu, người cuối dặn cả đội; đi một mình thì có câu riêng
  const first = n > 1 ? say(jumps[0].land + T.talk, 'mate', n - 1) + 0.15 : 0, title = say(Math.max(first, last.land + T.talk), n > 1 ? 'lead' : 'solo', 0), leave = title - 1.2;
  return { n, jumps, cues, down: last.land, leave, gone: leave + 5.9, title, secs: title + T.title };
}
const made = new Map<number, Opening>();
export function opening(n: number): Opening { const k = Math.max(1, n); let o = made.get(k); if (!o) made.set(k, o = build(k)); return o; }
