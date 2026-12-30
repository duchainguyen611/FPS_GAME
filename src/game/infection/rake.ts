import type { ZombieId } from './config';

/**
 * Kiểu cào của 8 quái vật Đại Dịch (người dùng 2026-12-29: mỗi con, mỗi đòn một kiểu, lực và quét hết màn hình như ba Hero).
 * Chỉ là hình: tầm, góc, nhịp trúng và sát thương nằm ở `CLAW` trong config.ts.
 */
type P3 = [number, number, number];
/** Góc xoay (rad) của bắp tay, cẳng tay, bàn tay. */
export interface RakePose { u: P3; l: P3; h: P3 }
/** Một nhát: lấy đà → hết đà, ghi theo tay phải (tay trái lấy đối xứng). `reach`: khuỷu duỗi thêm giữa đường (rad). `body`: thân xoay [chúi, xoay, nghiêng] (rad; xoay dương là sang trái). `shift`: dời cả khối vai trước mắt [trái, lên, tới trước] (m, chỉ góc nhìn thứ nhất) để vai và bắp tay luôn nằm ngoài màn hình. */
export interface RakeMove { up: RakePose; down: RakePose; reach: number; body: { up: P3; down: P3 }; shift?: { up: P3; down: P3 } }
/**
 * Một tay: slash chéo từ trên vai xuống, swat bổ dốc từ đỉnh đầu, wide quạt ngang, rise móc từ dưới lên.
 * Hai tay: cross cào chữ X, chop nện thẳng xuống đất, scissor kẹp ngang từ hai bên, lift hất ngược từ dưới lên, rip bấu vào giữa rồi xé ra hai bên.
 */
export type RakeCut = 'slash' | 'swat' | 'wide' | 'rise' | 'cross' | 'chop' | 'scissor' | 'lift' | 'rip';
export const RAKE_CUTS: readonly RakeCut[] = ['slash', 'swat', 'wide', 'rise', 'cross', 'chop', 'scissor', 'lift', 'rip'];
export interface RakeStroke { cut: RakeCut; arms: readonly ('L' | 'R')[] }
const R = ['R'] as const, L = ['L'] as const, LR = ['R', 'L'] as const;
const one = (r: RakeCut, l: RakeCut = r): readonly RakeStroke[] => [{ cut: r, arms: R }, { cut: l, arms: L }];
/** Mỗi chủng ra nhát nào: `light` tay phải rồi tay trái; `heavy` theo thứ tự lúc trúng. */
export const RAKE: Record<ZombieId, Record<'light' | 'heavy', readonly RakeStroke[]>> = {
  boss: { light: one('slash'), heavy: [{ cut: 'cross', arms: LR }, { cut: 'chop', arms: LR }] },
  mutant: { light: one('slash', 'rise'), heavy: [{ cut: 'wide', arms: R }] },   // cả đòn dồn vào cánh tay khổng lồ
  armored: { light: one('wide'), heavy: [{ cut: 'scissor', arms: LR }] },
  shade: { light: one('rise', 'slash'), heavy: [{ cut: 'cross', arms: LR }] },
  healer: { light: one('swat'), heavy: [{ cut: 'lift', arms: LR }] },
  mist: { light: one('rise'), heavy: [{ cut: 'rip', arms: LR }] },
  ape: { light: one('wide', 'swat'), heavy: [{ cut: 'chop', arms: LR }] },
  frenzy: { light: one('wide', 'slash'), heavy: [{ cut: 'rise', arms: R }] },
};
/** Độ dồn lực [đòn thường, đòn mạnh]: càng lớn thì vuốt ghìm lâu ở đỉnh rồi lao càng gắt. */
export const RAKE_POWER: Record<ZombieId, readonly [number, number]> = { boss: [1.45, 1.6], mutant: [1.3, 1.7], armored: [1.45, 1.6], shade: [1.05, 1.15], healer: [1.4, 1.5], mist: [1.2, 1.3], ape: [1.5, 1.9], frenzy: [1.05, 1.35] };
/** Đầu các vuốt trong hệ bàn tay phải (m): giữa hàng vuốt và nửa bề rộng hàng vuốt; đo trên mô hình ở public/assets/creatures. Lòng bàn tay quay về −Z, vuốt cong về phía đó. */
export const CLAW_TIP: Record<ZombieId, { R: P3; L: P3; half: number }> = {
  boss: { R: [0, -0.45, -0.23], L: [0, -0.45, -0.23], half: 0.12 }, mutant: { R: [0, -0.51, -0.26], L: [0, -0.255, -0.11], half: 0.13 }, armored: { R: [0, -0.3, -0.1], L: [0, -0.3, -0.1], half: 0.09 },
  shade: { R: [0, -0.3, -0.16], L: [0, -0.3, -0.16], half: 0.085 }, healer: { R: [0, -0.31, -0.13], L: [0, -0.31, -0.13], half: 0.09 }, mist: { R: [0, -0.3, -0.13], L: [0, -0.3, -0.13], half: 0.085 },
  ape: { R: [0, -0.37, -0.14], L: [0, -0.37, -0.14], half: 0.11 }, frenzy: { R: [0, -0.31, -0.15], L: [0, -0.31, -0.15], half: 0.095 },
};
/** Tầm khớp (độ): khuỷu gập, xoay cẳng tay, cổ tay gập / ngửa và nghiêng. */
export const RAKE_JOINT = { elbow: [-140, -4], twist: [-85, 85], flex: [-65, 75], dev: [-35, 35] } as const;
/** Thế tay từng nhát, dò bằng scripts/beast-rake-fit.mjs cho đầu vuốt quét hết màn hình mà mọi khớp vẫn trong `RAKE_JOINT`. */
export const RAKES: Record<'tp' | 'fp', Record<RakeCut, RakeMove>> = {
  tp: {
    slash: { up: { u: [-1.556, -0.513, 0.026], l: [-0.926, 0.21, 0], h: [-0.336, 0, 0.591] }, down: { u: [-0.873, 1.155, -0.335], l: [-0.98, -1.128, 0], h: [-0.076, 0, -0.108] }, reach: 0.112, body: { up: [-0.47, -0.48, -0.038], down: [0.352, 0.468, -0.174] } },
    swat: { up: { u: [-1.977, -0.15, -0.056], l: [-0.977, 0.505, 0], h: [0.284, 0, 0.567] }, down: { u: [-1.318, 1.281, -0.063], l: [-1.225, -1.045, 0], h: [0.519, 0, -0.6] }, reach: 0.28, body: { up: [-0.48, -0.217, -0.069], down: [0.453, -0.036, -0.114] } },
    wide: { up: { u: [-0.984, -1.333, -0.258], l: [-1.884, -0.17, 0], h: [0.646, 0, 0.151] }, down: { u: [-1.628, 1.103, -0.011], l: [-1.285, -1.474, 0], h: [-0.03, 0, -0.406] }, reach: 0.648, body: { up: [-0.33, -0.331, -0.151], down: [0.459, 0.61, -0.162] } },
    rise: { up: { u: [-0.598, -0.848, -0.569], l: [-0.085, -1.355, 0], h: [0.234, 0, 0.127] }, down: { u: [-1.735, -0.281, 1.038], l: [-1.178, -1.389, 0], h: [0.182, 0, -0.385] }, reach: 0.126, body: { up: [-0.211, -0.004, -0.133], down: [0.274, -0.252, -0.081] } },
    cross: { up: { u: [-1.562, -0.005, -1.382], l: [-1.164, -0.947, 0], h: [-0.314, 0, 0.547] }, down: { u: [-0.573, 0.493, -0.585], l: [-1.869, -0.373, 0], h: [0.776, 0, -0.207] }, reach: 0.049, body: { up: [-0.103, 0, 0], down: [0.494, 0, 0] } },
    chop: { up: { u: [-2.206, 0.354, -0.661], l: [-1.317, -0.229, 0], h: [0.163, 0, 0.572] }, down: { u: [-0.508, 0.828, -1.007], l: [-1.15, -0.592, 0], h: [0.376, 0, 0.369] }, reach: 0.043, body: { up: [-0.085, 0, 0], down: [0.469, 0, 0] } },
    scissor: { up: { u: [-1.172, -1.346, -0.314], l: [-1.959, 0.314, 0], h: [0.217, 0, 0.049] }, down: { u: [-1.546, -0.431, 0.011], l: [-1.349, -0.33, 0], h: [0.728, 0, 0.31] }, reach: 0.42, body: { up: [-0.498, 0, 0], down: [0.446, 0, 0] } },
    lift: { up: { u: [0.294, 0.923, -0.881], l: [-0.621, 1.359, 0], h: [-0.436, 0, 0.079] }, down: { u: [-1.695, 0.135, -0.618], l: [-1.885, 1.48, 0], h: [-0.255, 0, 0.435] }, reach: 0.011, body: { up: [-0.055, 0, 0], down: [0.265, 0, 0] } },
    rip: { up: { u: [-1.065, 1.423, -0.449], l: [-0.27, -0.513, 0], h: [0.237, 0, 0.596] }, down: { u: [-0.991, -1.032, -0.446], l: [-1.909, 1.367, 0], h: [-0.009, 0, 0.255] }, reach: 0.263, body: { up: [-0.477, 0, 0], down: [-0.155, 0, 0] } },
  },
  fp: {
    slash: { up: { u: [-2.193, -1.207, 0.545], l: [-0.549, 0.655, 0], h: [-0.344, 0, 0.415] }, down: { u: [-1.871, 0.482, 0.328], l: [-1.35, -0.659, 0], h: [0.256, 0, 0.071] }, reach: 0.079, body: { up: [0.288, -0.127, -0.141], down: [0.299, 0.574, -0.161] }, shift: { up: [-0.136, -0.278, 0.057], down: [0.14, -0.339, 0.171] } },
    swat: { up: { u: [-2.029, -0.562, 0.024], l: [-0.589, 0.19, 0], h: [-0.49, 0, 0.232] }, down: { u: [-1.833, 0.312, 0.169], l: [-1.428, -0.951, 0], h: [0.618, 0, 0.338] }, reach: 0.07, body: { up: [-0.052, -0.102, -0.212], down: [0.298, 0.345, -0.152] }, shift: { up: [0.12, -0.338, -0.028], down: [-0.035, -0.34, 0.2] } },
    wide: { up: { u: [-1.488, -0.431, -0.073], l: [-1.541, -0.537, 0], h: [0.092, 0, 0.583] }, down: { u: [-1.544, 0.496, 0.418], l: [-1.473, -0.342, 0], h: [0.148, 0, -0.009] }, reach: 0.001, body: { up: [0.076, -0.342, 0.212], down: [0.123, 0.801, 0.145] }, shift: { up: [0.044, -0.147, 0.19], down: [0.127, -0.231, 0.136] } },
    rise: { up: { u: [-0.361, -0.211, 0.967], l: [-1.861, -0.073, 0], h: [0.223, 0, 0.516] }, down: { u: [-1.393, -0.301, 0.86], l: [-0.954, -0.282, 0], h: [-0.374, 0, -0.036] }, reach: 0.143, body: { up: [0.275, -0.7, 0.162], down: [-0.017, 0.7, 0.22] }, shift: { up: [0.125, -0.131, 0.184], down: [0.14, -0.13, -0.03] } },
    cross: { up: { u: [-2.365, -0.234, 0.32], l: [-0.554, 0.562, 0], h: [0.296, 0, -0.6] }, down: { u: [-1.967, 0.921, 0.067], l: [-0.778, -0.912, 0], h: [0.784, 0, -0.104] }, reach: 0, body: { up: [0.281, 0, 0], down: [0.056, 0, 0] }, shift: { up: [0, 0.035, -0.12], down: [0, -0.155, -0.12] } },
    chop: { up: { u: [-2.745, 1.397, -0.203], l: [-0.937, -1.162, 0], h: [0.704, 0, -0.391] }, down: { u: [-1.597, 0.344, 0.243], l: [-0.975, 0.094, 0], h: [0.741, 0, 0.285] }, reach: 0, body: { up: [-0.163, 0, 0], down: [0.242, 0, 0] }, shift: { up: [0, -0.204, 0.146], down: [0, 0.002, -0.12] } },
    scissor: { up: { u: [-1.178, -0.495, -0.574], l: [-2.04, -0.619, 0], h: [-0.069, 0, 0.177] }, down: { u: [-1.551, 0.343, -0.252], l: [-1.256, -1.045, 0], h: [0.01, 0, 0.569] }, reach: 0.07, body: { up: [-0.272, 0, 0], down: [0.3, 0, 0] }, shift: { up: [0, -0.34, 0.162], down: [0, -0.153, 0.169] } },
    lift: { up: { u: [-0.174, 0.061, 1.111], l: [-1.894, -0.527, 0], h: [-0.523, 0, -0.583] }, down: { u: [-1.901, -0.885, 1.046], l: [-0.776, -1.478, 0], h: [-0.509, 0, -0.014] }, reach: 0.029, body: { up: [0.214, 0, 0], down: [0.297, 0, 0] }, shift: { up: [0, -0.043, 0.023], down: [0, -0.34, 0.12] } },
    rip: { up: { u: [-0.829, 0.397, 0.19], l: [-2.199, 0.464, 0], h: [-0.024, 0, 0.446] }, down: { u: [-1.508, -0.186, -1.352], l: [-1.97, 0.118, 0], h: [-0.11, 0, 0.288] }, reach: 0.083, body: { up: [-0.118, 0, 0], down: [0.057, 0, 0] }, shift: { up: [0, -0.234, 0.199], down: [0, -0.339, 0.2] } },
  },
};
/**
 * Chữ X: hai bàn tay không vượt qua giữa người (không bao giờ đan vào nhau), nên phần vệt bay chéo sang bên kia là do vuốt hất ra: dời ngang bao xa (m) ở phần `t` của nhát, về phía tay kia.
 */
export const rakeFly = (cut: RakeCut, view: 'tp' | 'fp', t: number) => { if (cut !== 'cross') return 0; const x = Math.min(1, Math.max(0, (t - 0.2) / 0.8)); return (view === 'fp' ? 0.68 : 0.7) * x * x * (3 - 2 * x); };
/** Nhát thứ `step` của đòn; đòn thường thì theo tay vung. */
export function rakeStroke(form: ZombieId, heavy: boolean, left: boolean, step = 0): RakeStroke { const list = RAKE[form][heavy ? 'heavy' : 'light']; return list[(heavy ? step : left ? 1 : 0) % list.length]; }
/** Lòng vệt giữa các vuốt: 1 gió, 2 sét, 3 khói bụi, 4 nhớt nhỏ giọt, 5 tia lửa thép, 6 bóng tối (số khớp với `style` trong slashFx.ts). */
export const RAKE_STYLE: Record<ZombieId, number> = { boss: 2, mutant: 1, armored: 5, shade: 6, healer: 4, mist: 3, ape: 3, frenzy: 2 };
/** Bề dày chùm vệt so với chuẩn [đòn thường, đòn mạnh]. */
export const RAKE_WIDTH: Record<ZombieId, readonly [number, number]> = { boss: [1.35, 1.6], mutant: [1.25, 1.75], armored: [1.1, 1.4], shade: [0.85, 1.1], healer: [1.1, 1.35], mist: [1, 1.3], ape: [1.25, 1.6], frenzy: [1, 1.35] };
/** Máy quay nảy theo từng nhát của tay phải: [chúi, xoay, nghiêng] (rad), và độ mạnh của từng chủng [đòn thường, đòn mạnh]. Chỉ là hình, không đổi hướng ngắm. */
export const RAKE_KICK: Record<RakeCut, P3> = { slash: [-0.018, 0.02, 0.032], swat: [-0.036, 0.008, 0.018], wide: [-0.005, 0.036, 0.028], rise: [0.032, 0.014, -0.028], cross: [-0.04, 0, 0], chop: [-0.068, 0, 0], scissor: [-0.03, 0, 0], lift: [0.05, 0, 0], rip: [0.022, 0, 0] };
export const RAKE_WEIGHT: Record<ZombieId, readonly [number, number]> = { boss: [1.1, 1.15], mutant: [0.9, 1.5], armored: [1, 1.1], shade: [0.6, 0.75], healer: [0.85, 0.95], mist: [0.65, 0.9], ape: [1.05, 1.2], frenzy: [0.75, 1.15] };
