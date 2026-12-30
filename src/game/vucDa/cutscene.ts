import { blockedAt, type AABB } from '../../world/collision';
import { inRoom, room, toWorld } from '../../world/kheVong/layout';
import { RULES } from './config';
import { deviceBoxes, type Device } from './devices';
import { YARDS } from './run';
import { BOSS_BODY } from './bosses/bodies';
import { LONG_CUE as long } from './bosses/hac_long_phim';
import { BOSS_IDS, INTRO, type BossKind } from './zodiac';

/**
 * Phim Vượt ải. Cảnh gục và bình minh bám theo boss.
 * Chỉ là dữ liệu và phép nội suy: không đụng luật, không cần trình duyệt nên kiểm được bằng test.
 * Toạ độ theo sân của boss: x sang phải, y đi sâu vào mỏ, h độ cao.
 */
type P = [number, number, number];
export interface Shot { at: number; from: P; to: P; look: P; lookTo?: P; fov: [number, number]; shake?: number }
/** follow: toạ độ theo boss (x ngang, y ra trước mặt máy quay, h cao) vì boss gục ở chỗ nào cũng được. */
export interface Scene { follow?: boolean; stage: number; secs: number; shots: Shot[]; /** Lúc hiện tên. */ title: number; beats: { at: number; k: string }[] }
export type SceneId = BossKind | `chet_${BossKind}` | `ket_${BossKind}`;
const S = (k: BossKind) => ({ stage: YARDS[k].boss, secs: INTRO });

function entrance(k: BossKind): Scene {
  const h = BOSS_BODY[k].phases[0].height, side = BOSS_IDS.indexOf(k) % 2 ? 1 : -1;
  return { ...S(k), follow: true, title: 5.4,
    beats: [{ at: 0.2, k: 'rumble' }, { at: 2.2, k: 'chain' }, { at: 5.1, k: 'roar' }],
    shots: [
      { at: 0, from: [side * 7, 12, 1], to: [side * 2, 9, 2], look: [0, 0, 1], lookTo: [0, 0, h * 0.62], fov: [54, 45] },
      { at: 2.5, from: [-side * 4, 8, h * 0.62], to: [-side, 7, h * 0.73], look: [0, 0, h * 0.68], fov: [43, 36] },
      { at: 5, from: [side * 2, 10, 1.6], to: [side * 5, 13, 2.5], look: [0, 0, h * 0.5], fov: [46, 56], shake: 0.02 },
    ] };
}
const special: Partial<Record<BossKind, Scene>> = {
  suu: {
    ...S('suu'), follow:true, title:6.087,
    beats:[{ at:.714, k:'land' },{ at:1.202, k:'rumble' },{ at:2.69, k:'strike' },
      { at:3.69, k:'eye' },{ at:4.59, k:'rise' },{ at:4.987, k:'roar' },{ at:5.807, k:'land' }],
    shots:[
      { at:0, from:[-2.212,2.37,.458], to:[-3.27,2.61,.317], look:[-5.21,-.85,1.03], lookTo:[-5.21,-.85,.592], fov:[39,35] },
      { at:.848, from:[-2.2,4.78,2.41], to:[-2.74,5.19,2.04], look:[-6.12,1.19,2.63], lookTo:[-5.95,1.37,2.16], fov:[39,43] },
      { at:1.48, from:[1.61,6.96,1.27], to:[3.43,9.46,.62], look:[-5.21,.76,2.82], lookTo:[-.01,2.23,2.33], fov:[49,54] },
      { at:2.64, from:[-7.78,8.02,.648], to:[-5.864,8.662,1.49], look:[.01,2.23,2.17], lookTo:[0,2.182,3.62], fov:[44,42], shake:.01 },
      { at:3.52, from:[-4.53,7.116,3.25], to:[-2.61,6.527,3.41], look:[-.316,3.06,3.121], lookTo:[-.13,3.21,2.748], fov:[32,34] },
      { at:4.599, from:[4.913,9.384,1.01], to:[7.16,8.591,.836], look:[0,1.46,3.12], lookTo:[0,1.414,2.57], fov:[49,51] },
      { at:6.019, from:[-8.154,12.47,1.065], to:[-6.214,13.827,1.712], look:[2.682,1.682,3.222], lookTo:[2.984,1.612,3.213], fov:[44,43] },
    ],
  },
  mui: {
    ...S('mui'), follow:true, title:6.04,
    beats:[{ at:.28, k:'rumble' },{ at:1.04, k:'leap' },{ at:2.09, k:'land' },
      { at:3.67, k:'rise' },{ at:4.19, k:'roar' },{ at:5.41, k:'strike' }],
    shots:[
      { at:0, from:[-3.84,4.542,3.893], to:[-4.14,5.148,2.759], look:[-5.51,.56,3.59], lookTo:[-4.743,.84,2.596], fov:[36,38] },
      { at:.93, from:[-2.32,9.27,1.08], to:[4.77,9.19,1.16], look:[-5.41,.26,2.51], lookTo:[-.41,1.19,3.27], fov:[47,48] },
      { at:1.95, from:[5.68,5.81,.341], to:[4.18,6.52,.43], look:[-.24,1.76,1.61], lookTo:[0,1.98,1.74], fov:[48,47], shake:.012 },
      { at:2.67, from:[-3.76,6.76,3.12], to:[-1.59,6.55,3.47], look:[-.24,2.7,3.114], lookTo:[-.17,2.63,3.321], fov:[34,39] },
      { at:3.694, from:[-6.86,8.734,1.23], to:[-2.71,11.83,.808], look:[0,1.85,2.71], lookTo:[0,.414,3.82], fov:[47,49] },
      { at:5.043, from:[3.49,7.75,.533], to:[5.63,6.89,.37], look:[0,1.207,3.68], lookTo:[0,1.728,1.37], fov:[52,46], shake:.014 },
      { at:6, from:[-7.16,9.77,1.268], to:[-6.167,10.878,1.944], look:[1.66,1.81,2.56], lookTo:[2.135,1.779,2.573], fov:[44,43] },
    ],
  },
  ngo: {
    ...S('ngo'), follow: true, title: 6.06,
    beats: [{ at:.13, k:'land' },{ at:.59, k:'leap' },{ at:1.37, k:'land' },
      { at:2.04, k:'rumble' },{ at:3.18, k:'land' },{ at:3.88, k:'rise' },
      { at:4.39, k:'roar' },{ at:5.53, k:'strike' }],
    shots: [
      { at:0, from:[-6.18,2.69,.3], to:[-4.55,2.45,.48], look:[-8.61,-1.46,.63], lookTo:[-6.48,-1.04,.71], fov:[39,41] },
      { at:.55, from:[-2.18,9.5,1.28], to:[2.53,9.77,1.02], look:[-7.62,-1.47,2.84], lookTo:[-.56,.38,2.73], fov:[45,47] },
      { at:1.79, from:[5.13,7.22,.64], to:[4.51,6.34,1.46], look:[.37,1.24,1.05], lookTo:[0,1.85,2.53], fov:[41,49], shake:.012 },
      { at:2.54, from:[-4.9,5.85,4.74], to:[-3.07,6.62,4.01], look:[0,2.9,4.24], lookTo:[0,2.79,4.21], fov:[34,33] },
      { at:3.67, from:[-7.67,8.9,.85], to:[-4.22,11.87,1.14], look:[0,1.47,3.37], lookTo:[0,.29,4.25], fov:[48,49] },
      { at:5.13, from:[3.44,6.19,.37], to:[4.8,7.04,.43], look:[0,2,3.8], lookTo:[0,1.46,1.31], fov:[52,42], shake:.016 },
      { at:6, from:[-7.12,9.62,1.2], to:[-6.92,10.84,1.52], look:[1.75,1.03,2.73], lookTo:[2.05,1.71,2.94], fov:[44,43] },
    ],
  },
  dan: {
    ...S('dan'), follow: true, title: 6.14,
    beats: [{ at: .76, k: 'leap' }, { at: 1.85, k: 'land' },
      { at: 2.56, k: 'strike' }, { at: 4.83, k: 'rumble' },
      { at: 5.21, k: 'roar' }],
    shots: [
      { at: 0, from: [-2.7, 4.17, 2.16], to: [-1.28, 4.02, 2.45], look: [0, .51, 2.91], lookTo: [0, .68, 2.67], fov: [39, 32] },
      { at: .77, from: [11.41, 4.85, 1.53], to: [10.39, 3.19, 2.18], look: [0, -1.97, 3.42], lookTo: [0, -.69, 6.19], fov: [47, 46] },
      { at: 1.43, from: [-4.5, 10.76, .56], to: [-4.1, 8.96, .74], look: [0, 1.3, 5.75], lookTo: [0, 2.03, 1.95], fov: [43, 46] },
      { at: 1.89, from: [4.86, 5.34, .32], to: [3.49, 7.1, 3.26], look: [.78, 1.79, 1], lookTo: [.65, 2.73, 1.08], fov: [40, 46], shake: .014 },
      { at: 2.97, from: [-5.39, 6.61, 2.58], to: [-1.32, 8.06, 2.82], look: [-.37, 3.26, 2.67], lookTo: [.16, 3.52, 2.62], fov: [38, 36] },
      { at: 4.83, from: [4.13, 6.53, .86], to: [4.69, 8.53, 1.21], look: [0, 3.35, 2.39], lookTo: [0, 2.52, 3.29], fov: [41, 44], shake: .012 },
      { at: 6.11, from: [-6.37, 8.94, 1.16], to: [-5.96, 9.78, 1.31], look: [1.03, 3.27, 3.38], lookTo: [1.44, 3.87, 2.12], fov: [45, 41] },
    ],
  },
  dau: {
    ...S('dau'), follow: true, title: 6.19,
    beats: [{ at: 0.11, k: 'rumble' }, { at: 0.83, k: 'leap' }, { at: 1.8, k: 'land' },
      { at: 2.19, k: 'chain' }, { at: 3.92, k: 'eye' }, { at: 4.88, k: 'rumble' },
      { at: 5.29, k: 'roar' }, { at: 6.26, k: 'bell' }],
    shots: [
      { at: 0, from: [5.52, 7.5, 5.71], to: [2.75, 8.56, 4.67], look: [0, -3.74, 12.55], lookTo: [0, -.91, 6.28], fov: [41, 49] },
      { at: .97, from: [-7.34, 6.56, 1.12], to: [-6.73, 5.43, .48], look: [0, -.65, 5.79], lookTo: [0, 1.36, 2.3], fov: [46, 52] },
      { at: 1.77, from: [3.61, 5.87, .29], to: [3.31, 6.78, 1.06], look: [.47, .98, 1.35], lookTo: [0, 1.44, 3.1], fov: [45, 49], shake: .012 },
      { at: 2.81, from: [-4.36, 4.62, 4.09], to: [-1.73, 5.61, 3.62], look: [.11, 1.95, 4.39], lookTo: [0, 2.26, 4.08], fov: [38, 34] },
      { at: 4.89, from: [5.46, 5.87, 1.23], to: [3.1, 9.84, 1.63], look: [0, 1.34, 4.19], lookTo: [0, .63, 3.61], fov: [46, 49], shake: .009 },
      { at: 6.18, from: [-6.98, 8.74, 1.83], to: [-6.42, 9.26, 1.42], look: [1.68, 2.03, 3.69], lookTo: [1.86, 2.25, 2.82], fov: [48, 46] },
    ],
  },
  // Trụ điện đặt cách cổng 7 m. Các cú máy xa của Tuất bám hai bên trụ.
  tuat: {
    ...S('tuat'), follow: true, title: 6.07,
    beats: [{ at: 0.83, k: 'chain' }, { at: 1.31, k: 'leap' },
      { at: 2.15, k: 'strike' }, { at: 4.49, k: 'eye' },
      { at: 4.94, k: 'rumble' }, { at: 5.12, k: 'roar' }],
    shots: [
      { at: 0, from: [2.74, 4.27, 2.63], to: [0.26, 4.22, 3.48], look: [0, 0.42, 3.22], lookTo: [0, 0.69, 3.15], fov: [36, 32] },
      { at: 1.21, from: [-6.11, 6.84, 1.19], to: [-6.43, 7.8, 2.53], look: [0, 0, 2.83], lookTo: [0, 1.6, 5.11], fov: [44, 49] },
      { at: 1.97, from: [6.35, 5.72, 0.66], to: [5.62, 6.03, 0.74], look: [0.39, 1.62, 2.47], lookTo: [0, 1.83, 2.11], fov: [54, 49], shake: 0.014 },
      { at: 2.85, from: [-5.49, 6.53, 2.56], to: [-3.77, 6.36, 3.76], look: [-0.22, 2.86, 3.49], lookTo: [0, 3.4, 3.27], fov: [39, 34] },
      { at: 4.64, from: [6.42, 7.8, 2.02], to: [5.53, 8.42, 2.37], look: [0, 2.46, 3.16], lookTo: [0, 2.21, 4.14], fov: [45, 50], shake: 0.012 },
      { at: 5.94, from: [-8.76, 6.19, 2.07], to: [-9.84, 7.36, 2.36], look: [1.16, 2.49, 3.04], lookTo: [1.67, 2.96, 2.39], fov: [47, 40] },
    ],
  },
  // Phán Quan Âm Phủ. Mắt trong khe đá, vồ lên, rình mồi rồi gầm.
  ty_rat: {
    ...S('ty_rat'), follow: true, title: 6.05,
    beats: [{ at: 0.04, k: 'rumble' }, { at: 0.61, k: 'eye' }, { at: 1.06, k: 'leap' }, 
      { at: 2.13, k: 'strike' }, { at: 4.52, k: 'chain' }, { at: 5.04, k: 'roar' }],
    shots: [
      { at: 0, from: [2.3, 7.1, 0.46], to: [0.35, 6.55, 0.7], look: [0, 3.1, 0.27], lookTo: [0, 3.4, 0.66], fov: [39, 34], shake: 0.008 },
      { at: 0.85, from: [-3.9, 7.5, 0.63], to: [-5.15, 9.2, 1.24], look: [0, 2.1, 1.56], lookTo: [0, 2.08, 3.45], fov: [43, 44] },
      { at: 1.81, from: [3.42, 8.86, 0.52], to: [1.64, 8.3, 0.8], look: [0, 2.26, 2.5], lookTo: [0, 2.26, 1.73], fov: [52, 44], shake: 0.018 },
      { at: 2.68, from: [-4.42, 6.83, 1.26], to: [-0.48, 6.95, 2.68], look: [-0.14, 3.1, 2.15], lookTo: [0, 3.46, 2.17], fov: [39, 36] },
      { at: 4.31, from: [1.42, 7.94, 1.24], to: [2.65, 9.6, 2.19], look: [0, 3.39, 1.92], lookTo: [0, 3.1, 3.03], fov: [39, 42], shake: 0.009 },
      { at: 5.78, from: [4, 10, 1.38], to: [5.9, 11.43, 1.01], look: [1.19, 1.66, 2.73], lookTo: [2.08, 1.7, 2.04], fov: [42, 39] },
    ],
  },
  // Lục Tý Hầu Vương. Lần theo mắt xích, đu qua giàn, chạm đất, ngẩng mặt và gầm.
  than: {
    ...S('than'), follow: true, title: 6.03,
    beats: [{ at: .06, k: 'chain' }, { at: .89, k: 'leap' }, { at: 1.92, k: 'leap' },
      { at: 2.46, k: 'strike' }, { at: 3.33, k: 'eye' }, 
      { at: 4.44, k: 'roar' }, { at: 5.79, k: 'chain' }, { at: 6.38, k: 'land' }],
    shots: [
      { at: 0, from: [4.08,-2.5,11.57], to: [2.62,-1.14,9.22], look: [.49,-5.14,11.73], lookTo: [-.61,-5.72,9.42], fov: [31,39] },
      { at: .91, from: [-5.28,4.32,4.56], to: [2.86,8.32,1.13], look: [-1.3,-4.69,7.91], lookTo: [0,1.43,3.69], fov: [49,56] },
      { at: 2.36, from: [2.53,6.38,.53], to: [1.34,6.01,.86], look: [.54,1.77,1.31], lookTo: [.4,1.76,.91], fov: [43,35], shake: .017 },
      { at: 3.07, from: [1.53,5.37,2.02], to: [-.42,5.36,3.22], look: [.22,2.89,2.94], lookTo: [0,2.77,3.49], fov: [36,33] },
      { at: 4.1, from: [-2.37,6.64,3.24], to: [-.86,8.93,2.37], look: [.2,2.09,4.18], lookTo: [.15,1.36,4.96], fov: [48,48] },
      { at: 5.72, from: [4.83,10.12,2.59], to: [2.97,10.68,1.44], look: [1.82,.67,3.41], lookTo: [1.86,.28,2.63], fov: [49,43] },
    ],
  },
  // Nguyệt Miêu rình trong cổng → vồ xuống → chuông rung → quét vuốt → lùi ra chừa chỗ cho tên.
  mao: {
    ...S('mao'), follow: true, title: 5.89,
    beats: [{ at: 0.06, k: 'dark' }, { at: 0.32, k: 'eye' }, { at: 1.73, k: 'leap' },
      { at: 2.56, k: 'land' }, { at: 2.85, k: 'bell' }, 
      { at: 4.82, k: 'roar' }, { at: 5.11, k: 'leap' }],
    shots: [
      { at: 0, from: [-0.5, 1.3, 3.14], to: [0.12, 0.72, 3.02], look: [0, -1.69, 3.1], lookTo: [0, -1.69, 3.04], fov: [34, 29] },
      { at: 1.26, from: [6.91, 3.38, 1.25], to: [4.59, 6.76, 1.83], look: [0, -3.86, 2.77], lookTo: [0, 0.98, 3.63], fov: [44, 49] },
      { at: 2.51, from: [-1.21, 5.55, 0.51], to: [-1.78, 5.28, 1.39], look: [0, 1.9, 0.84], lookTo: [0, 1.81, 1.4], fov: [42, 34], shake: 0.012 },
      { at: 3.39, from: [-2.67, 5.84, 3.41], to: [-0.78, 5.48, 3.03], look: [0, 2.28, 3.43], lookTo: [0, 2.32, 3.53], fov: [44, 42] },
      { at: 4.48, from: [2.39, 6.04, 2.78], to: [0.14, 7.95, 1.84], look: [0.28, 1.84, 3.62], lookTo: [0, 1.47, 3.23], fov: [45, 51] },
      { at: 5.79, from: [5.45, 8.76, 2.42], to: [3.64, 10.69, 1.94], look: [1.65, 0.3, 2.79], lookTo: [1.82, 0, 2.87], fov: [48, 46] },
    ],
  },
  // Mắt hiện ở mặt nước → dựng cổ → cận nanh → lao về máy, rồi lùi để hiện tên.
  ti_snake: {
    ...S('ti_snake'), follow: true, title: 5.95,
    beats: [{ at: 0.14, k: 'rumble' }, { at: 0.66, k: 'ripple' }, { at: 1.48, k: 'splash' },
      { at: 4.79, k: 'ripple' }, { at: 5.14, k: 'roar' }],
    shots: [
      { at: 0, from: [-3.9, 5.67, 2.96], to: [-1.42, 6.25, 1.63], look: [0, 1.8, 0.34], lookTo: [0, 3.14, 1.1], fov: [42, 38] },
      { at: 1.48, from: [-4.81, 7.54, 1.32], to: [-3.24, 7.11, 2.71], look: [0.2, 1.43, 1.24], lookTo: [0, 1.84, 3.11], fov: [46, 36], shake: 0.017 },
      { at: 2.93, from: [3.25, 5.14, 4.29], to: [2.36, 5.87, 4.35], look: [0.24, 2.57, 3.47], lookTo: [0, 2.44, 3.81], fov: [35, 39] },
      { at: 4.77, from: [-1.12, 6.83, 2.64], to: [-2.36, 8.52, 2.75], look: [0, 1.77, 3.84], lookTo: [0, 2.35, 3.2], fov: [44, 37], shake: 0.023 },
      { at: 5.94, from: [3.9, 8.62, 2.82], to: [2.4, 10.7, 1.58], look: [0, 1, 2.93], lookTo: [0, 0.93, 2.54], fov: [43, 38] },
    ],
  },
  // Hợi chạy ngang đường ray từ trái qua phải, ngà đón toa ở 1,82 s.
  thiet_giac: {
    ...S('thiet_giac'), follow: true, title: 6.04,
    beats: [{ at: 0.1, k: 'rumble' }, { at: 1.54, k: 'leap' },
      { at: 1.82, k: 'strike' }, { at: 2.64, k: 'chain' }, { at: 3.56, k: 'leap' },
      { at: 5.34, k: 'roar' }],
    shots: [
      { at: 0, from: [-8.3, 5.83, 1.07], to: [-3.8, 6.11, 1.65], look: [-14, 0, 2.32], lookTo: [-8.4, 0, 2.11], fov: [38, 43] },
      { at: 1.1, from: [2.49, 12.51, 1.24], to: [0.7, 11.03, 1.37], look: [-6.63, 0, 2.02], lookTo: [-2.4, 0, 2.61], fov: [39, 41], shake: .016 },
      { at: 1.82, from: [-0.3, 10.42, 0.94], to: [4.52, 12.63, 1.39], look: [-2.68, 0, 2.55], lookTo: [1.95, 0, 3.21], fov: [45, 49], shake: .022 },
      { at: 3.21, from: [6.13, 5.43, 4.26], to: [4.05, 5.86, 3.41], look: [1.83, 1.46, 3.86], lookTo: [1.29, 1.91, 3.63], fov: [33, 36] },
      { at: 4.24, from: [1.82, 7.91, 3.47], to: [-0.43, 7.72, 2.39], look: [0, 3.77, 2.76], lookTo: [0, 3.64, 2.36], fov: [41, 36] },
      { at: 5.24, from: [-2.47, 9.87, 2.41], to: [4.57, 12.24, 2.08], look: [0, 2.52, 2.93], lookTo: [2.11, 1.56, 2.56], fov: [45, 39], shake: .012 },
    ],
  },
  // Theo gạc nhô khỏi giếng, cận mắt, hai trảo, xích kéo căng rồi giữ góc rộng suốt tiếng gầm.
  hac_long_dia_tam: {
    ...S('hac_long_dia_tam'), title: long.title,
    beats: [{ at: 0.06, k: 'dark' }, { at: long.rise, k: 'rise' }, { at: 0.87, k: 'lamps' }, { at: long.eye, k: 'eye' },
      { at: long.left, k: 'handL' }, { at: long.right, k: 'handR' }, { at: long.chain, k: 'chain' }, { at: long.roar, k: 'roar' }],
    shots: [
      { at: 0, from: [38, 19, 4.6], to: [28, 16, 3.8], look: [32, 32, 1.1], lookTo: [32, 33, 13], fov: [48, 52], shake: 0.016 },
      { at: 2.12, from: [23.7, 23.6, 16], to: [28.3, 22.8, 15.3], look: [32.3, 32.1, 15.2], lookTo: [32, 32, 14.96], fov: [36, 38] },
      { at: 3.4, from: [29, 11.5, 2.3], to: [34, 10.8, 2.8], look: [30.4, 29, 6.52], lookTo: [33, 29, 6.75], fov: [71, 69] },
      { at: 4.78, from: [36.2, 21, 4.2], to: [32.3, 22, 6.2], look: [33.7, 32, 6.8], lookTo: [32, 33, 7.1], fov: [45, 39] },
      { at: 5.48, from: [37.8, 12.1, 5.1], to: [32.8, 8.8, 3.9], look: [27.4, 33, 12.3], lookTo: [26.7, 33, 11.2], fov: [62, 58] },
    ],
  },
};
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
export const SCENES = Object.fromEntries(BOSS_IDS.flatMap((k) => [
  [k, special[k] ?? entrance(k)], [`chet_${k}`, ending(k, false)], [`ket_${k}`, ending(k, true)],
])) as Record<SceneId, Scene>;

const ease = (k: number) => k * k * (3 - 2 * k), mix = (a: number, b: number, k: number) => a + (b - a) * k;
export interface CamPose { x: number; y: number; z: number; lx: number; ly: number; lz: number; fov: number; shake: number }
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
    for (const v of s.shots) for (const e of [0, 0.25, 0.5, 0.75, 1]) {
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
  if (!SCENES[id].follow) return undefined;
  const near = sceneBoxes(id, b, [...boxes, ...deviceBoxes(devices)]);
  return sceneFrame(id, { x: b.x, y: b.y, z: b.z, yaw: b.yaw }, (x, y, z) => !blockedAt(near, x, y - 0.2, z, 0.25, 0.4));
}
/** Vật cản đủ gần để che phim theo boss: dò cả bản đồ cho mỗi điểm làm khựng khung đầu của phim (đo 2026-12-27: 60–70 ms). */
export function sceneBoxes<T extends { minX: number; maxX: number; minZ: number; maxZ: number }>(id: SceneId, at: { x: number; z: number }, boxes: readonly T[]): T[] {
  const r = 2 + Math.max(...SCENES[id].shots.flatMap((v) => [Math.hypot(v.from[0], v.from[1]), Math.hypot(v.to[0], v.to[1])]));
  return boxes.filter((b) => b.minX < at.x + r && b.maxX > at.x - r && b.minZ < at.z + r && b.maxZ > at.z - r);
}
/** Độ tối phủ lên hình: giếng rồng tối sầm, ba lượt đèn mỏ soi lên, sáng hẳn sau khi mắt rồng mở. */
export function sceneGloom(id: SceneId, t: number): number {
  const step = (a: number, b: number) => ease(Math.min(1, Math.max(0, (t - a) / (b - a))));
  if (id === 'suu') return .54*(1-step(.08,.56))+.173*(step(3.24,3.51)-step(3.74,4.041));
  if (id === 'chet_suu') return .249*(step(3.17,3.53)-step(3.728,4.34));
  if (id === 'mui') return .56*(1-step(.036,.537))+.17*(step(3.29,3.696)-step(3.831,4.16));
  if (id === 'chet_mui') return .217*(step(2.98,3.574)-step(3.68,4.2));
  if (id === 'ngo') return .63 * (1 - step(.06,.52)) + .23 * (step(3.18,3.69) - step(3.71,4.28));
  if (id === 'chet_ngo') return .22 * (step(2.97,3.52) - step(3.58,4.03));
  if (id === 'dan') return .46 * (1 - step(.04, .73)) + .19 * (step(4.2, 4.92) - step(4.99, 5.33));
  if (id === 'chet_dan') return .18 * (step(2.32, 2.93) - step(3.09, 3.87));
  if (id === 'dau') return .44 * (1 - step(.02, .81)) + .19 * (step(3.29, 3.85) - step(3.96, 4.32));
  if (id === 'tuat') return 0.48 * (1 - step(0.07, 0.96)) + 0.21 * (step(3.85, 4.59) - step(4.7, 5.12));
  if (id === 'ty_rat') return 0.43 * (1 - step(0.04, 0.91)) + 0.19 * (step(4.13, 4.72) - step(5, 5.54));
  if (id === 'thiet_giac') return 0.32 * (1 - step(0.02, 0.63)) + 0.15 * (step(4.33, 4.94) - step(5.03, 5.39));
  if (id === 'than') return .39*(1-step(.06,.87)) + .19*(step(2.8,3.15)-step(3.35,3.95));
  if (id === 'mao') return 0.42 * (1 - step(0.01, 0.64)) + 0.09 * (1 - step(1.23, 2.6));
  if (id === 'ti_snake') return 0.4 * (1 - step(0.1, 1));
  if (id !== 'hac_long_dia_tam') return 0;
  return 0.54 - 0.1 * step(0.87, 1) - 0.1 * step(1.22, 1.35) - 0.1 * step(1.57, 1.7) - 0.24 * step(long.eye, 2.87);
}
/** Máy quay ở giây `t` của cảnh. `at` chỉ cần cho cảnh theo boss (mặc định giữa sân). */
export function sceneCam(id: SceneId, t: number, at?: Frame): CamPose {
  const s = SCENES[id], i = Math.max(0, s.shots.filter((v) => t >= v.at).length - 1), v = s.shots[i], end = s.shots[i + 1]?.at ?? s.secs;
  const k = ease(Math.min(1, Math.max(0, (t - v.at) / (end - v.at)))), b = v.lookTo ?? v.look;
  const f: Frame = at ?? { ...toWorld(s.stage, room(s.stage).width / 2, room(s.stage).depth / 2), yaw: 0 };
  const spot = (a: P, c: P, frame = f) => { const x = mix(a[0], c[0], k), y = mix(a[1], c[1], k), h = mix(a[2], c[2], k); return s.follow ? { ...local(frame, x, y), y: h + (frame.subjectYaw === undefined ? 0 : frame.y ?? 0) } : toWorld(s.stage, x, y, h); };
  const p = spot(v.from, v.to), q = spot(v.look, b, f.subjectYaw === undefined ? f : { ...f, yaw: f.subjectYaw });
  let shake = v.shake ?? 0;
  if (id === 'hac_long_dia_tam') {
    const impact = (at: number) => t < at ? 0 : Math.exp(-8 * (t - at));
    shake += 0.14 * (impact(long.left) + impact(long.right)) + 0.1 * impact(long.roar);
  }
  return { x: p.x, y: p.y, z: p.z, lx: q.x, ly: q.y, lz: q.z, fov: mix(v.fov[0], v.fov[1], k), shake };
}
/** Các nhịp (tiếng, tia, bụi) nằm trong khoảng (a, b]. */
export const beatsBetween = (id: SceneId, a: number, b: number) => SCENES[id].beats.filter((v) => v.at > a && v.at <= b);
