import { boastHits, drumHits } from './boast';
import { hushAt, hushed, introSecs, realOf, saidAfter, standAt } from './entrance';
import { SCENES, type SceneId } from './cutscene';
import { FILMS } from './films';
import type { FilmCue } from './films/film';
import { bossLine, LAST_WORDS, lineSecs } from './lines';
import { BOSS_IDS, type BossKind } from './zodiac';

/**
 * Tiếng động của phim xuất hiện và phim chết (người dùng 2027-01-01: "nghe tiếng lồng vào mà chối quá, bạn không biết gì về âm thanh tự nhiên à").
 * Làm như hậu kỳ phim thật: mỗi phim một dải tiếng liền mạch `phim/<boss>.ogg`, `phim/chet_<boss>.ogg` dài đúng bằng phim, dựng sẵn từ bản thu thật, có tiếng nền
 * của sân, vang của hẻm đá, xa thì nhỏ và đục, tiếng chạy theo vật từ trái sang phải. Trong trận chỉ phát một dải, chạy khớp giờ phim.
 * Ở đây là giờ của từng động tác; tiếng nào ứng với động tác nào: tools/creature-voices/tieng_phim.py. Đổi giờ ở đây hay ở films/<boss>.ts thì dựng lại dải tiếng
 * (gio_phim.mjs → tieng_phim.py → nen_ogg.mjs); quên thì tests/vucDa/filmSound.test.ts báo. Không có tiếng gầm.
 */
/** Tiếng phim xuất hiện ghi trong films/<boss>.ts (`cues`, `say`); ở đây là phim chết. Giờ theo đúng động tác trong phim. */
const DIE: Record<BossKind, FilmCue[]> = {
  ty_rat: [[0.06, 'a'], [1.22, 'k'], [2.12, 'e'], [2.43, 'c'], [3.5, 'k', 0.45, 0.7]],
  suu: [[0.08, 'b'], [0.55, 'k', 0.9], [1.26, 'c'], [1.92, 'e'], [2.87, 'd', 0.9, 0.85], [3.7, 'k', 0.45, 0.75]],
  dan: [[0.05, 'b'], [0.75, 'd'], [1.42, 'k', 0.8], [2.15, 'e'], [2.83, 'c'], [3.7, 'm', 0.5, 0.85]],
  mao: [[0.48, 'v'], [1.62, 'd'], [2.42, 'v', 0.9, 0.9], [3.05, 'c'], [3.44, 'e']],
  hac_long_dia_tam: [[0.05, 'a'], [0.3, 'k', 0.8], [1.35, 'e'], [2.85, 'c'], [3.9, 'm', 0.5, 0.8]],
  ti_snake: [[0.08, 'a'], [0.54, 'e'], [1.5, 'm', 0.8], [2.04, 'c'], [2.85, 'd', 0.8], [3.7, 'k', 0.4, 0.75]],
  ngo: [[0.1, 'b'], [0.75, 'v'], [1.4, 'd', 0.8], [1.85, 'c'], [3.05, 'e'], [3.9, 'k', 0.4, 0.75]],
  mui: [[0.16, 'a'], [0.75, 'b'], [1.49, 'd'], [2.25, 'c'], [2.7, 'e', 0.9], [3.4, 'm', 0.6, 0.85]],
  than: [[0.05, 'b'], [0.5, 'e'], [1, 'd', 0.8], [1.9, 'c'], [3.2, 'd', 0.5, 0.8], [3.6, 'k', 0.5, 0.8]],
  dau: [[0.06, 'a'], [0.7, 'k', 0.7, 1.1], [1.02, 'c', 1.1], [1.15, 'v'], [1.5, 'b', 0.6], [2.4, 'b', 0.4, 0.8], [3.35, 'e', 0.8]],
  tuat: [[0.05, 'b'], [0.85, 'k', 0.9], [1.2, 'e'], [1.96, 'c'], [2.55, 'd', 0.7, 0.85], [3.5, 'k', 0.4, 0.7]],
  thiet_giac: [[0.03, 'b'], [1.01, 'd', 0.9], [1.69, 'c'], [2.1, 'e'], [2.9, 'k', 0.8], [3.8, 'k', 0.4, 0.75]],
};
/** Một động tác có tiếng: `at` giây thật từ đầu phim, `t` giờ phim, `part` là nó thuộc đoạn nào của phim. */
export interface Sounding { at: number; t: number; note: string; gain: number; part: 'vào' | 'nói' | 'đòn' | 'trống' | 'chết' }
/** Giờ giấc của một phim, tính bằng giây thật: dài bao lâu, boss nói từ lúc nào tới lúc nào, các động tác. */
export interface Score { secs: number; say: number; hush: number; cues: Sounding[] }
const made = new Map<string, Score>();
/** Phim khác (mở màn, lượt thắng cuối) không có dải riêng: trả null. */
export function filmScore(id: string): Score | null {
  const had = made.get(id); if (had) return had;
  const dying = id.startsWith('chet_'), k = (dying ? id.slice(5) : id) as BossKind; if (!BOSS_IDS.includes(k)) return null;
  let s: Score;
  if (dying) s = { secs: SCENES[id as SceneId].secs, say: 0, hush: lineSecs(bossLine(k, LAST_WORDS)), cues: DIE[k].map(([at, note, gain = 1]) => ({ at, t: at, note, gain, part: 'chết' })) };
  else {
    const talk = (v: number) => standAt(k) + v * (hushAt(k) - standAt(k)), make = (t: number, note: string, gain: number, part: Sounding['part']): Sounding => ({ at: realOf(k, t), t, note, gain, part });
    s = { secs: introSecs(k), say: saidAfter(k), hush: hushed(k), cues: [
      ...FILMS[k].cues.map(([t, n, g = 1]) => make(t, n, g, 'vào')), ...(FILMS[k].say ?? []).map(([v, n, g = 1]) => make(talk(v), n, g, 'nói')),
      ...boastHits(k).map((t) => make(t, 'hit', 1, 'đòn')), ...(k === 'than' ? drumHits().map((t) => make(t, 'trong', 1, 'trống')) : []),
    ] };
  }
  s.cues.sort((a, b) => a.at - b.at); made.set(id, s); return s;
}
/** Dải tiếng của một phim; null: phim này không có dải riêng. */
export const filmTrack = (id: string): string | null => (filmScore(id) ? `phim/${id}.ogg` : null);
/** Tệp phải tải trước khi chiếu phim của boss này. */
export const filmFiles = (k: BossKind) => [`phim/${k}.ogg`, `phim/chet_${k}.ogg`];
