import { blockedAt, type AABB } from '../../world/collision';
import { inRoom, room, toWorld } from '../../world/kheVong/layout';
import { RULES } from './config';
import { deviceBoxes, type Device } from './devices';
import { YARDS } from './run';
import { LONG_CUE as long } from './bosses/hac_long_phim';
import { FILMS } from './films';
import { BOSS_IDS, INTRO, type BossKind } from './zodiac';
import { LAND } from './chopperPath';
import { opening } from './opening';

/**
 * Phim Vượt ải. Cảnh gục và bình minh bám theo boss.
 * Chỉ là dữ liệu và phép nội suy: không đụng luật, không cần trình duyệt nên kiểm được bằng test.
 * Toạ độ theo sân của boss: x sang phải, y đi sâu vào mỏ, h độ cao.
 */
type P = [number, number, number];
/** via: điểm máy quay đi qua giữa chừng; yard: toạ độ theo sân dù cảnh theo boss; track: điểm ngắm đi theo thân boss thật, cộng `look` (ngang, ra trước, cao) tính từ chân nó. */
export interface Shot { at: number; from: P; to: P; via?: P; look: P; lookTo?: P; fov: [number, number]; shake?: number; yard?: boolean; track?: boolean; /** Nghiêng máy (rad): đầu và cuối cảnh. */ roll?: [number, number] }
/** follow: toạ độ theo boss (x ngang, y ra trước mặt máy quay, h cao) vì boss gục ở chỗ nào cũng được. */
export interface Scene { follow?: boolean; stage: number; secs: number; shots: Shot[]; /** Lúc hiện tên. */ title: number; /** Phim ra mắt mở màn trước giờ 0 chừng này giây, lúc sân còn vắng. */ open?: number; /** Đoạn quay chậm: từ, tới (giờ phim), chạy bằng mấy phần. */ slow?: [number, number, number][]; beats: { at: number; k: string }[] }
export type SceneId = BossKind | `chet_${BossKind}` | `ket_${BossKind}` | 'mo_dau';
const S = (k: BossKind) => ({ stage: YARDS[k].boss, secs: INTRO });

/** Phim ra mắt của một boss, ghi trong films/<boss>.ts. */
export const entrance = (k: BossKind): Scene => ({ ...S(k), ...FILMS[k].scene });
function ending(k: BossKind, final: boolean): Scene {
  const stage = YARDS[k].boss;
  if (k === 'suu' && !final) return {
    stage, follow:true, secs:RULES.slain, title:3.727,
    beats:[{ at:.114, k:'roar' },{ at:.573, k:'rise' },{ at:1.292, k:'strike' },
      { at:1.938, k:'rumble' },{ at:2.903, k:'land' },{ at:3.28, k:'dark' },{ at:3.89, k:'clear' }],
    shots:[
      { at:0, from:[-3.71,13.94,1.76], to:[1.25,13.15,1.357], look:[.96,.92,4.845], lookTo:[1.11,1.11,5.17], fov:[49,51] },
      { at:.596, from:[7.457,9.632,1.37], to:[6.39,8.622,.812], look:[2.71,2.64,4.94], lookTo:[1.7,2.9,3.3], fov:[48,52], shake:.009 },   // giữ cả đầu lẫn búa trong hình
      { at:1.63, from:[-7.31,9.044,2.89], to:[-8.63,7.899,1.361], look:[.194,1.15,3.694], lookTo:[-.184,2.215,2.14], fov:[47,45] },
      { at:2.644, from:[-3.29,8.87,.636], to:[-1.361,8.216,.489], look:[-.224,3.62,1.58], lookTo:[-.19,3.85,.933], fov:[39,41] },
      { at:3.641, from:[6.981,13.49,3.46], to:[8.389,14.15,5.68], look:[3.115,3.684,1.945], lookTo:[3.584,3.439,2.012], fov:[42,41] },
    ],
  };
  if (k === 'mui' && !final) return {
    stage, follow:true, secs:RULES.slain, title:3.72,
    beats:[{ at:.19, k:'roar' },{ at:.784, k:'strike' },{ at:1.516, k:'land' },
      { at:2.321, k:'rumble' },{ at:3.064, k:'dark' },{ at:3.92, k:'clear' }],
    shots:[
      { at:0, from:[-4.041,11.703,1.84], to:[-.14,12.617,2.22], look:[.31,.51,4.26], lookTo:[.36,.21,4.61], fov:[48,49] },
      { at:.694, from:[5.74,6.77,1.55], to:[7.401,8.681,1.17], look:[2.392,1.92,3.66], lookTo:[1.5,1.6,2.2], fov:[44,48] },   // giữ cả sừng lẫn đầu rìu rơi trong hình
      { at:1.67, from:[-7.08,7.72,1.54], to:[-6.32,8.1,.717], look:[0,.97,3.05], lookTo:[.03,1.23,1.21], fov:[46,38], shake:.011 },
      { at:2.594, from:[-3.57,6.51,1.76], to:[-1.063,6.44,1.292], look:[-.22,2.57,1.35], lookTo:[0,2.83,.95], fov:[36,39] },
      { at:3.645, from:[6.81,10.072,2.769], to:[7.814,11.236,3.717], look:[2.12,3.534,1.327], lookTo:[2.619,3.591,1.406], fov:[41,41] },
    ],
  };
  if (k === 'ngo' && !final) return {
    stage, follow:true, secs:RULES.slain, title:3.71,
    beats:[{ at:.12, k:'roar' },{ at:.79, k:'leap' },{ at:1.43, k:'land' },
      { at:2.12, k:'rumble' },{ at:2.91, k:'land' },{ at:3.32, k:'dark' },{ at:3.86, k:'clear' }],
    shots:[
      { at:0, from:[-3.84,12.19,1.29], to:[-1.2,12.46,2.17], look:[0,0,4.74], lookTo:[0,.35,4.32], fov:[49,46] },
      { at:.89, from:[-7.23,3.95,.55], to:[-6.54,8.48,.41], look:[-1.46,1.79,2.96], lookTo:[-2.09,5.32,1.66], fov:[48,54] },
      { at:1.95, from:[4.08,7.94,2.35], to:[4.69,7.83,1.54], look:[0,1.44,1.8], lookTo:[0,1.23,1.13], fov:[44,41], shake:.013 },
      { at:2.73, from:[-5.19,11.37,1.07], to:[-5.94,11.58,2.24], look:[-2.26,7.61,.92], lookTo:[-2.17,7.14,.4], fov:[45,48] },
      { at:3.66, from:[5.94,8.26,2.12], to:[6.96,9.17,3.14], look:[1.07,2.52,1.34], lookTo:[1.23,2.44,1.46], fov:[35,35] },
    ],
  };
  if (k === 'dan' && !final) return {
    stage, follow: true, secs: RULES.slain, title: 3.61,
    beats: [{ at: .06, k: 'roar' }, { at: .78, k: 'land' }, { at: 1.45, k: 'eye' },
      { at: 2.18, k: 'rumble' }, { at: 2.86, k: 'land' }, { at: 3.59, k: 'clear' }],
    shots: [
      // Nhìn từ trên dây đèn xuống theo cú ngửa mặt, rồi cắt xuống ngang móng vuốt.
      { at: 0, from: [-1.55, 10.6, 14.1], to: [1.16, 8.32, 12.23], look: [0, .53, 6.12], lookTo: [0, 2.67, 5.18], fov: [52, 47] },
      { at: .84, from: [6.55, 6.03, .47], to: [5.04, 7.26, 1.05], look: [.34, 2.04, 1.98], lookTo: [0, 2.12, 3.11], fov: [46, 43], shake: .012 },
      { at: 1.55, from: [-.66, 13.7, 1.78], to: [.45, 14.82, 2.36], look: [0, .56, 5.25], lookTo: [0, .42, 6.5], fov: [50, 55] },
      { at: 2.87, from: [-3.34, 6.46, .74], to: [-2.14, 7.24, .48], look: [.17, 3.44, 1.53], lookTo: [.32, 3.79, 1.31], fov: [39, 36], shake: .008 },
      { at: 3.59, from: [4.19, 10.01, 1.32], to: [4.8, 10.67, 1.88], look: [1.47, 2.51, 1.59], lookTo: [1.7, 2.53, 1.63], fov: [37, 39] },
    ],
  };
  if (k === 'dau' && !final) return {
    stage, follow: true, secs: RULES.slain, title: 3.66,
    beats: [{ at: .09, k: 'roar' }, { at: .74, k: 'eye' }, { at: 1.16, k: 'strike' },
      { at: 1.93, k: 'leap' }, { at: 3.58, k: 'bell' }, { at: 3.72, k: 'clear' }],
    shots: [
      { at: 0, from: [-3.42, 14.7, 2.96], to: [-1.86, 13.42, 3.81], look: [0, .7, 5.49], lookTo: [0, .07, 6.04], fov: [51, 48] },
      { at: .88, from: [4.6, 7.72, 2.91], to: [2.54, 7.03, 1.24], look: [0, .2, 4.01], lookTo: [0, .06, 5.36], fov: [38, 54] },
      { at: 2.31, from: [-2.34, 4.45, 3.34], to: [-1.14, 3.62, 1.51], look: [-.25, .42, 2.22], lookTo: [0, .32, .13], fov: [36, 34] },
      { at: 3.57, from: [-.76, 4.38, 2.86], to: [-.39, 4.06, 2.53], look: [.58, .46, .19], lookTo: [.61, .45, .19], fov: [41, 38] },
    ],
  };
  if (k === 'tuat' && !final) return {
    stage, follow: true, secs: RULES.slain, title: 3.62,
    beats: [{ at: 0.06, k: 'roar' }, { at: 0.88, k: 'eye' }, { at: 1.23, k: 'chain' },
      { at: 1.99, k: 'strike' }, { at: 2.58, k: 'land' }, { at: 3.58, k: 'clear' }],
    shots: [
      { at: 0, from: [6.15, 9.1, 1.39], to: [4.61, 7.83, 2.93], look: [0, 1.77, 4.12], lookTo: [0, 2.15, 3.86], fov: [50, 42] },
      { at: 1.14, from: [-5.95, 7.44, 1.69], to: [-4.53, 6.78, 0.81], look: [-0.57, 2.1, 2.73], lookTo: [0, 2.15, 1.51], fov: [37, 39], shake: 0.014 },
      { at: 2.15, from: [5.42, 7.71, 1.93], to: [4.33, 6.67, 0.89], look: [0, 2.41, 2.12], lookTo: [0, 3.33, 0.91], fov: [40, 31] },
      { at: 3.49, from: [-2.84, 6.37, 9.69], to: [-3.66, 6.85, 11.64], look: [1.82, 3.36, 1.12], lookTo: [2.19, 3.22, 1.26], fov: [47, 42] },
    ],
  };
  if (k === 'ty_rat' && !final) return {
    stage, follow: true, secs: RULES.slain, title: 3.59,
    beats: [{ at: 0.08, k: 'roar' }, { at: 1.25, k: 'chain' }, { at: 2.15, k: 'bell' },
      { at: 2.46, k: 'strike' }, { at: 3.56, k: 'clear' }],
    shots: [
      { at: 0, from: [-6.35, 7.2, 3.34], to: [-4.6, 6.03, 6.87], look: [0, 1.3, 5.45], lookTo: [0, 1.43, 6.56], fov: [49, 41] },
      { at: 1.28, from: [4.03, 9.49, 4.04], to: [2.05, 10.13, 0.81], look: [0, 2.06, 5.53], lookTo: [0, 2.51, 1.45], fov: [47, 43], shake: 0.015 },
      { at: 2.34, from: [7.38, 6.7, 1.65], to: [5.21, 7.78, 0.44], look: [4.68, 0, 1.47], lookTo: [4.25, 0, 3.27], fov: [40, 56] },
      { at: 3.57, from: [3.6, 11, 1.25], to: [5.13, 13.52, 2.95], look: [2.42, 1.3, 1.87], lookTo: [2.68, 1.84, 1.27], fov: [37, 34] },
    ],
  };
  if (k === 'thiet_giac' && !final) return {
    stage, follow: true, secs: RULES.slain, title: 3.57,
    beats: [{ at: .04, k: 'roar' }, { at: 1.04, k: 'land' }, { at: 1.72, k: 'strike' },
      { at: 2.05, k: 'chain' }, { at: 2.94, k: 'chain' }, { at: 3.79, k: 'clear' }],
    shots: [
      { at: 0, from: [-3.89, 11.47, 1.54], to: [0.67, 10.39, 1.08], look: [0, 1.55, 3.42], lookTo: [0, 2.43, 2.36], fov: [48, 47] },
      { at: .89, from: [4.91, 7.71, 1.83], to: [2.12, 7.55, .65], look: [0, 3.31, 1.5], lookTo: [0.32, 3.57, 1.25], fov: [41, 44], shake: .015 },
      { at: 1.93, from: [8.57, 3.8, 4.55], to: [7.77, 5.45, 3.61], look: [0, .55, 4.03], lookTo: [0, -.47, 2.89], fov: [43, 45] },
      { at: 3.44, from: [3.56, 9.25, 1.31], to: [6.87, 12.18, 4.72], look: [1.73, 2.5, 1.62], lookTo: [2.22, 1.19, 2.03], fov: [41, 38] },
    ],
  };
  if (k === 'than' && !final) return {
    stage, follow: true, secs: RULES.slain, title: 3.58,
    beats: [{ at: .07, k: 'roar' }, { at: .53, k: 'leap' }, { at: 1.04, k: 'strike' },
      { at: 1.26, k: 'land' }, { at: 1.95, k: 'chain' }, { at: 3.82, k: 'clear' }],
    shots: [
      { at: 0, from: [-1.55,10.55,3.06], to: [1.32,11.95,2.93], look: [0,.53,4.79], lookTo: [0,.43,4.42], fov: [46,47] },
      { at: .85, from: [5.21,8.15,1.41], to: [3.72,7.47,.87], look: [2.11,.91,2.65], lookTo: [2.17,.94,1.45], fov: [48,46], shake: .014 },
      { at: 1.88, from: [-3.67,6.85,3.19], to: [-1.32,6.51,1.17], look: [0,2.07,3.16], lookTo: [0,2.99,2.08], fov: [42,38] },
      { at: 3.52, from: [3.63,9.73,2.14], to: [5.02,12.17,5.79], look: [1.29,1.46,1.77], lookTo: [1.81,.83,1.71], fov: [39,37] },
    ],
  };
  if (k === 'mao' && !final) return {
    stage, follow: true, secs: RULES.slain, title: 3.68,
    beats: [{ at: 0.52, k: 'leap' }, { at: 1.66, k: 'land' },
      { at: 2.46, k: 'leap' }, { at: 3.46, k: 'bell' }, { at: 3.94, k: 'clear' }],
    shots: [
      { at: 0, from: [-3.6, 12.48, 4.61], to: [-1.68, 11.78, 4.11], look: [0, 0, 6.1], lookTo: [0.71, 0.1, 5.97], fov: [49, 51] },
      { at: 1.13, from: [5.17, 9.09, 4.73], to: [3.34, 8.72, 1.34], look: [1.12, 1.21, 4.13], lookTo: [1.26, 2.31, 2.51], fov: [55, 55] },
      { at: 2.51, from: [3.93, 7.59, 1.73], to: [2.11, 6.36, 0.76], look: [1.52, 2.92, 2.12], lookTo: [0.58, 2.76, 0.89], fov: [57, 43] },
      { at: 3.65, from: [4.57, 8.27, 1.63], to: [5.13, 11.2, 4.94], look: [1.15, 1.95, 1.09], lookTo: [1.65, 0.9, 1.29], fov: [38, 37] },
    ],
  };
  if (k === 'ti_snake' && !final) return {
    stage, follow: true, secs: RULES.slain, title: 3.49,
    beats: [{ at: 0.57, k: 'chain' }, { at: 1.58, k: 'ripple' },
      { at: 2.21, k: 'splash' }, { at: 2.85, k: 'drain' }, { at: 3.76, k: 'clear' }],
    shots: [
      { at: 0, from: [1.8, 9.95, 4.43], to: [-1.38, 10.36, 5.51], look: [0, 0.6, 5.38], lookTo: [0, 1.1, 5.46], fov: [44, 46], shake: 0.016 },
      { at: 1.06, from: [-4.47, 6.65, 4.54], to: [-3.82, 6.19, 1.2], look: [-1.29, 2.48, 4.73], lookTo: [-1.88, 3.76, 1.04], fov: [46, 46] },
      { at: 1.75, from: [5.75, 8.42, 2.17], to: [4.2, 8.27, 0.92], look: [0.98, 2.33, 2.53], lookTo: [1.54, 3.55, 1.18], fov: [45, 37], shake: 0.018 },
      { at: 2.88, from: [-0.13, 8.75, 1.43], to: [-2.02, 10.47, 4.19], look: [0.54, 3.36, 0.98], lookTo: [0.01, 1.59, 0.67], fov: [43, 38] },
    ],
  };
  // Phim thắng nối từ khung cuối của phim gục, khi rồng đã chìm và chỉ còn vành đồng.
  if (k === 'hac_long_dia_tam' && final) return { stage, secs: RULES.outro, title: 1.25,
    beats: [{ at: 1, k: 'dawn' }],
    shots: [{ at: 0, from: [38, 22, 17], to: [29, 9, 10], look: [29, 36, 1], lookTo: [32, 44, 19], fov: [52, 66] }],
  };
  if (k === 'hac_long_dia_tam') return { stage, secs: RULES.slain, title: 3.33,
    beats: [{ at: 0.08, k: 'coreOut' }, { at: 2.89, k: 'rumble' }, { at: 3.94, k: 'clear' }],
    shots: [
      { at: 0, from: [29, 21, 7.3], to: [34, 16, 5], look: [32, 33, 7], lookTo: [32, 33, 9.7], fov: [40, 57], shake: 0.02 },
      { at: 1.28, from: [21, 16, 11.8], to: [26, 19, 15], look: [32, 33, 10.3], lookTo: [32, 35, 1.6], fov: [55, 57] },
      { at: 3.3, from: [33, 20, 14.7], to: [38, 22, 17], look: [29, 36, 1], fov: [55, 52] },
    ]
  };
  if (final) return { stage, follow: true, secs: RULES.outro, title: 1.2, beats: [{ at: 1, k: 'dawn' }],
    shots: [{ at: 0, from: [5.5, 12.5, 6.2], to: [-3, 14, 11], look: [0, 0, 1.6], lookTo: [0, 0, 12], fov: [57, 68] }] };
  return {
    follow: true, stage, secs: RULES.slain, title: 2.6, beats: [{ at: 0.9, k: 'fall' }, { at: 2.0, k: 'vent' }, { at: 3.5, k: 'clear' }],
    shots: [
      { at: 0, from: [4.5, 9.5, 1.2], to: [3.4, 8.6, 1.5], look: [0, 0, 3.7], lookTo: [0, 0, 2.8], fov: [54, 48], shake: 0.06 },
      { at: 1.5, from: [-8.2, 9.4, 2.6], to: [-7, 8.8, 2], look: [0, 1.5, 2.2], lookTo: [0, 1.5, 1.8], fov: [48, 44] },
      { at: 3.1, from: [4, 9.5, 3.4], to: [5.5, 12.5, 6.2], look: [0, 0, 1.6], fov: [52, 57] },
    ],
  };
}
/**
 * Mở màn: trực thăng bay qua vách vào sân đầu, treo thấp, cả đội nhảy liền nhau xuống rồi máy bay đi (người dùng 2027-01-01).
 * Đón máy bay từ dưới sân; ngang lúc hãm; một cú thấp thấy trọn từ cửa khoang tới lúc cả đội chạm đất; lướt thấp dọc hàng người đang đứng dậy;
 * cuối cùng đối mặt cả đội lúc máy bay bay đi, hiện tựa. Hàng người dài ngắn theo số người.
 */
function landingFilm(n: number): Scene {
  const o = opening(n), half = ((n - 1) / 2) * LAND.apart, x = LAND.at[0];
  return { stage: LAND.stage, secs: o.secs, title: o.title, beats: [{ at: o.title - 0.5, k: 'finale' }], shots: [
    { at: 0, from: [21, 25, 1.2], to: [21.5, 23.5, 1.2], look: [40, -28, 30], lookTo: [28, -2, 17], fov: [46, 52] },
    { at: 2.75, from: [12.5, 17, 3.4], to: [14, 17.6, 2.6], look: [29, -2, 15.5], lookTo: [24, 6, 6.6], fov: [56, 46] },
    { at: 4.5, from: [20.8, 18, 0.7], to: [22.2, 17.2, 0.6], look: [24, 7.6, 4.2], lookTo: [24, 9.4, 1.9], fov: [58, 52] },
    { at: o.down + 0.35, from: [x + 0.6 * half + 1.1, 13.4, 0.55], to: [x - 0.3 * half + 0.3, 13.2, 0.85], look: [x + 0.3 * half, 10, 1.15], lookTo: [x - 0.1 * half, 10, 1.4], fov: [52, 46] },
    { at: o.title - 0.9, from: [26.6, 18.2, 1.2], to: [24.6, 16.4, 1.5], look: [24, 9.6, 2.7], lookTo: [24, 9.8, 0.9], fov: [52, 44] },
  ] };
}
export const SCENES = Object.fromEntries([['mo_dau', landingFilm(5)] as [string, Scene], ...BOSS_IDS.flatMap((k) => [
  [k, entrance(k)], [`chet_${k}`, ending(k, false)], [`ket_${k}`, ending(k, true)],
] as [string, Scene][])]) as Record<SceneId, Scene>;
/** Xếp lại phim mở màn theo đúng số người của trận, gọi lúc phim bắt đầu. */
export const castOpening = (n: number) => { SCENES.mo_dau = landingFilm(n); };

const ease = (k: number) => k * k * (3 - 2 * k), /** Máy quay trôi đều qua chỗ cắt cảnh: dừng hẳn ở đầu và cuối mỗi cảnh làm phim khựng từng giây một (người dùng 2027-01-01). */ glide = (k: number) => k + (ease(k) - k) * 0.3, mix = (a: number, b: number, k: number) => a + (b - a) * k;
export interface CamPose { x: number; y: number; z: number; lx: number; ly: number; lz: number; fov: number; shake: number; roll?: number }
/** Chỗ đặt khung cảnh `follow`: vị trí boss và hướng từ boss ra máy quay (radian, 0 nhìn về −Z). */
export interface Frame { x: number; z: number; yaw: number; subjectYaw?: number; y?: number }
const local = (f: Frame, x: number, y: number) => ({ x: f.x - Math.sin(f.yaw) * y + Math.cos(f.yaw) * x, z: f.z - Math.cos(f.yaw) * y - Math.sin(f.yaw) * x });
/** Máy vòng quá 1 rad ra sau lưng boss thì mỗi rad thêm nặng bằng chừng này tia bị che. */
const BEHIND = 14;
/** Chọn hướng quay gần mặt boss nhất mà mọi điểm máy quay nằm trong sân và không có vật cản giữa máy và boss. */
export function sceneFrame(id: SceneId, at: Frame, clear: (x: number, y: number, z: number) => boolean): Frame {
  const trackBody = id === 'suu' || id === 'chet_suu' || id === 'mui' || id === 'chet_mui' || id === 'ngo' || id === 'chet_ngo' || id === 'dan' || id === 'chet_dan' || id === 'dau' || id === 'chet_dau' || id === 'tuat' || id === 'chet_tuat' || id === 'ty_rat' || id === 'chet_ty_rat' || id === 'chet_thiet_giac' || id === 'than' || id === 'chet_than' || id === 'ti_snake' || id === 'chet_ti_snake' || id === 'mao' || id === 'chet_mao';
  const s = SCENES[id], c = toWorld(s.stage, room(s.stage).width / 2, room(s.stage).depth / 2), home: Frame = { ...at, yaw: Math.atan2(at.x - c.x, at.z - c.z) };
  if (!s.follow) return at;
  // Lối húc toa của Hợi được đặt sẵn dọc đường ray ở sân 2.
  if (id === 'thiet_giac') return { ...at, subjectYaw: at.yaw };
  // Máy có thể né cột, nhưng điểm ngắm trên đầu và ngực phải giữ đúng trục thân.
  if (trackBody) { at = { ...at, subjectYaw: at.yaw }; home.subjectYaw = at.yaw; }
  // Dò theo đúng đường máy quay chạy; ba tia (giữa và hai bên thân) từ mép thân boss ra máy, nên trụ sát mõm cũng tính là che.
  const hidden = (f: Frame, least: number) => {
    let n = 0;
    for (const v of s.shots) if (!v.yard) for (const e of [0, 0.25, 0.5, 0.75, 1]) {
      const q = local(f, mix(v.from[0], v.to[0], e), mix(v.from[1], v.to[1], e)), h = mix(v.from[2], v.to[2], e);
      if (!inRoom(s.stage, q.x, q.z, 0.8)) return Infinity;
      const dx = q.x - at.x, dz = q.z - at.z, l = Math.hypot(dx, dz);
      if (n >= least) return n;   // đã xấu hơn hướng tốt nhất thì khỏi dò tiếp
      for (const side of [-1.6, 0, 1.6]) for (let d = 2.2; d <= l; d += 0.4) {
        const k = d / l, w = side * (1 - k);
        if (!clear(at.x + dx * k - (dz / l) * w, 2 + (h - 2) * k + (trackBody ? at.y ?? 0 : 0), at.z + dz * k + (dx / l) * w)) { n += side ? 1 : 20; break; }   // che giữa thân nặng hơn che một bên
      }
    }
    return n;
  };
  // Ưu tiên hướng gần mặt boss; càng vòng ra sau lưng càng bị trừ, nên trước mặt chỉ vướng nhẹ thì vẫn quay trước mặt.
  let best = home, least = Infinity;
  for (let i = 0; i < 72; i++) {
    const turn = Math.ceil(i / 2) * (Math.PI / 36), behind = Math.max(0, turn - 1) * BEHIND;
    if (behind >= least) break;
    const f = { ...at, yaw: at.yaw + (i % 2 ? turn : -turn) }, n = hidden(f, least - behind) + behind;
    if (n < least) { best = f; least = n; }
  }
  return best;
}
/** Khung phim của boss trong sân thật: né cả vật của sân lẫn đạo cụ đang bày. Cảnh đặt sẵn theo sân thì không cần khung. */
export function filmFrame(id: SceneId, b: { x: number; y: number; z: number; yaw: number }, boxes: readonly AABB[], devices: readonly Device[]): Frame | undefined {
  return SCENES[id].follow ? sceneFrame(id, { x: b.x, y: b.y, z: b.z, yaw: b.yaw }, filmClear(id, b, boxes, devices)) : undefined;
}
/** Phép thử một điểm trong phim có vướng vật của sân hay đạo cụ không. */
export function filmClear(id: SceneId, b: { x: number; z: number }, boxes: readonly AABB[], devices: readonly Device[]) {
  // Cọc mảnh: vùng trúng đạn rộng gần gấp đôi cái cọc thật, lấy nguyên thì máy quay vòng ra sau lưng boss chỉ để né một cây cọc
  const slim = deviceBoxes(devices).map((q) => { const e = q.maxX - q.minX < 1 ? (q.maxX - q.minX) * 0.25 : 0; return { ...q, minX: q.minX + e, maxX: q.maxX - e, minZ: q.minZ + e, maxZ: q.maxZ - e }; });
  const near = sceneBoxes(id, b, [...boxes, ...slim]);
  return (x: number, y: number, z: number) => !blockedAt(near, x, y - 0.2, z, 0.25, 0.4);
}
/** Vật cản đủ gần để che phim theo boss: dò cả bản đồ cho mỗi điểm làm khựng khung đầu của phim (đo 2026-12-27: 60–70 ms). */
export function sceneBoxes<T extends { minX: number; maxX: number; minZ: number; maxZ: number }>(id: SceneId, at: { x: number; z: number }, boxes: readonly T[]): T[] {
  const r = 2 + Math.max(10, ...SCENES[id].shots.flatMap((v) => v.yard ? [] : [Math.hypot(v.from[0], v.from[1]), Math.hypot(v.to[0], v.to[1])]));
  return boxes.filter((b) => b.minX < at.x + r && b.maxX > at.x - r && b.minZ < at.z + r && b.maxZ > at.z - r);
}
/** Độ tối phủ lên hình: giếng rồng tối sầm, ba lượt đèn mỏ soi lên, sáng hẳn sau khi mắt rồng mở. */
export function sceneGloom(id: SceneId, t: number): number {
  const step = (a: number, b: number) => ease(Math.min(1, Math.max(0, (t - a) / (b - a)))), open = SCENES[id].open ?? 0;
  if (id === 'mo_dau') return 1 - step(0.05, 0.9);
  if (id === 'chet_suu') return .249*(step(3.17,3.53)-step(3.728,4.34));
  if (id === 'chet_mui') return .217*(step(2.98,3.574)-step(3.68,4.2));
  if (id === 'chet_ngo') return .22 * (step(2.97,3.52) - step(3.58,4.03));
  if (id === 'chet_dan') return .18 * (step(2.32, 2.93) - step(3.09, 3.87));
  // Phim ra mắt: hình sáng dần từ đen lúc mở màn, phần còn lại do từng phim tự định
  const film = FILMS[id as BossKind]; return film ? Math.max(film.gloom?.(t) ?? 0, 1 - step(0.05 - open, 0.9 - open)) : 0;
}
/** Máy quay ở giây `t` của cảnh. `at` chỉ cần cho cảnh theo boss (mặc định giữa sân); `body`: chân của thân đang vẽ, cho các cảnh `track`. */
export function sceneCam(id: SceneId, t: number, at?: Frame, body?: { x: number; y: number; z: number }): CamPose {
  const s = SCENES[id], i = Math.max(0, s.shots.filter((v) => t >= v.at).length - 1), v = s.shots[i], end = s.shots[i + 1]?.at ?? s.secs;
  const u = Math.min(1, Math.max(0, (t - v.at) / (end - v.at))), k = i === s.shots.length - 1 ? 1 - (1 - u) ** 1.8 : glide(u), b = v.lookTo ?? v.look;   // cảnh cuối chậm dần rồi dừng
  const f: Frame = at ?? { ...toWorld(s.stage, room(s.stage).width / 2, room(s.stage).depth / 2), yaw: 0 };
  const spot = (a: P, c: P, frame = f) => { const x = mix(a[0], c[0], k), y = mix(a[1], c[1], k), h = mix(a[2], c[2], k); return s.follow ? { ...local(frame, x, y), y: h + (frame.subjectYaw === undefined ? 0 : frame.y ?? 0) } : toWorld(s.stage, x, y, h); };
  /** Cong qua `via`: ở giữa cảnh máy đi đúng qua điểm đó. */
  const bend = (c: 0 | 1 | 2) => v.via ? 2 * k * (1 - k) * (2 * v.via[c] - (v.from[c] + v.to[c])) : 0, path: P = [mix(v.from[0], v.to[0], k) + bend(0), mix(v.from[1], v.to[1], k) + bend(1), mix(v.from[2], v.to[2], k) + bend(2)];
  const p = v.yard ? toWorld(s.stage, ...path) : spot(path, path), seen: Frame = f.subjectYaw === undefined ? f : { ...f, yaw: f.subjectYaw };
  const q = v.track && body ? { ...local({ x: body.x, z: body.z, yaw: seen.yaw }, mix(v.look[0], b[0], k), mix(v.look[1], b[1], k)), y: body.y + mix(v.look[2], b[2], k) } : v.yard ? toWorld(s.stage, mix(v.look[0], b[0], k), mix(v.look[1], b[1], k), mix(v.look[2], b[2], k)) : spot(v.look, b, seen);
  let shake = v.shake ?? 0;
  if (id === 'hac_long_dia_tam') {
    const impact = (at: number) => t < at ? 0 : Math.exp(-8 * (t - at));
    shake += 0.14 * (impact(long.left) + impact(long.right)) + 0.1 * impact(long.roar);
  }
  return { x: p.x, y: p.y, z: p.z, lx: q.x, ly: q.y, lz: q.z, fov: mix(v.fov[0], v.fov[1], k), shake, roll: v.roll ? mix(v.roll[0], v.roll[1], k) : 0 };
}
/** Các nhịp (tiếng, tia, bụi) nằm trong khoảng (a, b]. */
export const beatsBetween = (id: SceneId, a: number, b: number) => SCENES[id].beats.filter((v) => v.at > a && v.at <= b);
