import { inRoom, room, toWorld } from '../../world/kheVong/layout';
import { RULES } from './config';
import { YARDS } from './run';
import { BOSS_BODY } from './bosses/bodies';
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
    beats: [{ at: 0.2, k: 'rumble' }, { at: 2.2, k: 'chain' }, { at: 3.7, k: 'growl' }, { at: 5.1, k: 'roar' }],
    shots: [
      { at: 0, from: [side * 7, 12, 1], to: [side * 2, 9, 2], look: [0, 0, 1], lookTo: [0, 0, h * 0.62], fov: [54, 45] },
      { at: 2.5, from: [-side * 4, 8, h * 0.62], to: [-side, 7, h * 0.73], look: [0, 0, h * 0.68], fov: [43, 36] },
      { at: 5, from: [side * 2, 10, 1.6], to: [side * 5, 13, 2.5], look: [0, 0, h * 0.5], fov: [46, 56], shake: 0.02 },
    ] };
}
const special: Partial<Record<BossKind, Scene>> = {
  // Lục Tý Hầu Vương. Lần theo mắt xích, đu qua giàn, chạm đất, ngẩng mặt và gầm.
  than: {
    ...S('than'), follow: true, title: 6.03,
    beats: [{ at: .06, k: 'chain' }, { at: .89, k: 'leap' }, { at: 1.92, k: 'leap' },
      { at: 2.46, k: 'strike' }, { at: 3.33, k: 'eye' }, { at: 3.69, k: 'growl' },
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
      { at: 2.56, k: 'land' }, { at: 2.85, k: 'bell' }, { at: 3.73, k: 'growl' },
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
      { at: 3.03, k: 'growl' }, { at: 4.79, k: 'ripple' }, { at: 5.14, k: 'roar' }],
    shots: [
      { at: 0, from: [-3.9, 5.67, 2.96], to: [-1.42, 6.25, 1.63], look: [0, 1.8, 0.34], lookTo: [0, 3.14, 1.1], fov: [42, 38] },
      { at: 1.48, from: [-4.81, 7.54, 1.32], to: [-3.24, 7.11, 2.71], look: [0.2, 1.43, 1.24], lookTo: [0, 1.84, 3.11], fov: [46, 36], shake: 0.017 },
      { at: 2.93, from: [3.25, 5.14, 4.29], to: [2.36, 5.87, 4.35], look: [0.24, 2.57, 3.47], lookTo: [0, 2.44, 3.81], fov: [35, 39] },
      { at: 4.77, from: [-1.12, 6.83, 2.64], to: [-2.36, 8.52, 2.75], look: [0, 1.77, 3.84], lookTo: [0, 2.35, 3.2], fov: [44, 37], shake: 0.023 },
      { at: 5.94, from: [3.9, 8.62, 2.82], to: [2.4, 10.7, 1.58], look: [0, 1, 2.93], lookTo: [0, 0.93, 2.54], fov: [43, 38] },
    ],
  },
  // Đất rung → húc văng toa quặng → van mở → cận mặt → lùi thấp ngước nhìn, gầm
  thiet_giac: {
    ...S('thiet_giac'), title: 6.0, beats: [{ at: 0.2, k: 'rumble' }, { at: 1.9, k: 'crash' }, { at: 3.5, k: 'vent' }, { at: 4.4, k: 'growl' }, { at: 5.4, k: 'roar' }],
    shots: [
      { at: 0, from: [29, 19, 1.1], to: [23, 20, 1.4], look: [43, 32, 2.3], lookTo: [28.5, 32, 2.45], fov: [44, 42], shake: 0.04 },
      { at: 3.4, from: [36, 27.25, 4.15], to: [34.6, 26, 3.85], look: [30.72, 30.8, 3.72], fov: [36, 29] },
      { at: 4.35, from: [32.4, 22, 3.3], to: [30.8, 23, 2.9], look: [29, 28.95, 2.68], lookTo: [29, 28.95, 2.22], fov: [38, 38] },
      { at: 5.3, from: [22, 21, 1.7], to: [24, 21.6, 1.35], look: [29, 31, 2.56], fov: [38, 43], shake: 0.035 },
    ],
  },
  // Từ mép giếng dõi theo đầu rồng, cận mắt, lùi qua hai móng rồi theo xích đến khóa ngực.
  hac_long_dia_tam: {
    ...S('hac_long_dia_tam'), title: 5.8, beats: [{ at: 0, k: 'dark' }, { at: 0.5, k: 'rise' }, { at: 1.2, k: 'lamps' }, { at: 1.9, k: 'rise' }, { at: 2.9, k: 'eye' }, { at: 4.6, k: 'handL' }, { at: 5.3, k: 'handR' }, { at: 6.0, k: 'chain' }, { at: 7.2, k: 'roar' }],
    shots: [
      { at: 0, from: [37.8, 18, 6.6], to: [29.4, 16.8, 5.4], look: [32, 33, -2.1], lookTo: [32, 32, 13.5], fov: [56, 49], shake: 0.035 },
      { at: 2.72, from: [25.1, 21, 17.1], to: [28.1, 23.6, 15.8], look: [32.7, 32, 15.9], lookTo: [32.3, 31.8, 15.83], fov: [39, 29] },
      { at: 4.22, from: [31.8, 16.6, 3.55], to: [32.2, 16.25, 3.05], look: [31.55, 27, 3.55], lookTo: [32.38, 27, 3.15], fov: [82, 79], shake: 0.055 },
      { at: 5.6, from: [36.7, 21.4, 3.4], to: [33.7, 21.9, 5.5], look: [32.7, 32, 6.35], lookTo: [32, 33.3, 7.2], fov: [53, 41] },
      { at: 6.6, from: [26.2, 12.6, 6.2], to: [32.3, 8.8, 3.25], look: [32.6, 33, 10.86], lookTo: [32, 33, 9.26], fov: [62, 63], shake: 0.036 },
    ],
  },
};
function ending(k: BossKind, final: boolean): Scene {
  const stage = YARDS[k].boss;
  if (k === 'than' && !final) return {
    stage, follow: true, secs: RULES.slain, title: 3.58,
    beats: [{ at: .07, k: 'roar' }, { at: .53, k: 'leap' }, { at: 1.04, k: 'strike' },
      { at: 1.26, k: 'land' }, { at: 1.95, k: 'chain' }, { at: 2.46, k: 'growl' }, { at: 3.82, k: 'clear' }],
    shots: [
      { at: 0, from: [-1.55,10.55,3.06], to: [1.32,11.95,2.93], look: [0,.53,4.79], lookTo: [0,.43,4.42], fov: [46,47] },
      { at: .85, from: [5.21,8.15,1.41], to: [3.72,7.47,.87], look: [2.11,.91,2.65], lookTo: [2.17,.94,1.45], fov: [48,46], shake: .014 },
      { at: 1.88, from: [-3.67,6.85,3.19], to: [-1.32,6.51,1.17], look: [0,2.07,3.16], lookTo: [0,2.99,2.08], fov: [42,38] },
      { at: 3.52, from: [3.63,9.73,2.14], to: [5.02,12.17,5.79], look: [1.29,1.46,1.77], lookTo: [1.81,.83,1.71], fov: [39,37] },
    ],
  };
  if (k === 'mao' && !final) return {
    stage, follow: true, secs: RULES.slain, title: 3.68,
    beats: [{ at: 0.08, k: 'growl' }, { at: 0.52, k: 'leap' }, { at: 1.66, k: 'land' },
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
    beats: [{ at: 0.09, k: 'growl' }, { at: 0.57, k: 'chain' }, { at: 1.58, k: 'ripple' },
      { at: 2.21, k: 'splash' }, { at: 2.85, k: 'drain' }, { at: 3.76, k: 'clear' }],
    shots: [
      { at: 0, from: [1.8, 9.95, 4.43], to: [-1.38, 10.36, 5.51], look: [0, 0.6, 5.38], lookTo: [0, 1.1, 5.46], fov: [44, 46], shake: 0.016 },
      { at: 1.06, from: [-4.47, 6.65, 4.54], to: [-3.82, 6.19, 1.2], look: [-1.29, 2.48, 4.73], lookTo: [-1.88, 3.76, 1.04], fov: [46, 46] },
      { at: 1.75, from: [5.75, 8.42, 2.17], to: [4.2, 8.27, 0.92], look: [0.98, 2.33, 2.53], lookTo: [1.54, 3.55, 1.18], fov: [45, 37], shake: 0.018 },
      { at: 2.88, from: [-0.13, 8.75, 1.43], to: [-2.02, 10.47, 4.19], look: [0.54, 3.36, 0.98], lookTo: [0.01, 1.59, 0.67], fov: [43, 38] },
    ],
  };
  if (k === 'hac_long_dia_tam') return { stage, secs: final ? RULES.outro : RULES.slain, title: 1.6,
    beats: final ? [{ at: 1, k: 'dawn' }] : [{ at: 0, k: 'coreOut' }, { at: 3.5, k: 'clear' }],
    shots: [
      { at: 0, from: [30.5, 23.4, 6.6], to: [34, 20, 6.15], look: [32, 33, 7], lookTo: [32, 33.5, 8.5], fov: [41, 49], shake: 0.048 },
      { at: 1.42, from: [22, 17, 9.2], to: [27, 13, 4.7], look: [32, 32, 13.8], lookTo: [32, 33, 7.4], fov: [47, 55] },
      { at: 3.55, from: [33, 10, 4.6], to: [39, 13.5, 12], look: [32, 36, 7.2], lookTo: [32, 39, 16.9], fov: [58, 64] },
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
/** Chọn hướng quay gần mặt boss nhất mà mọi điểm máy quay nằm trong sân và không có vật cản giữa máy và boss. */
export function sceneFrame(id: SceneId, at: Frame, clear: (x: number, y: number, z: number) => boolean): Frame {
  const trackBody = id === 'than' || id === 'chet_than' || id === 'ti_snake' || id === 'chet_ti_snake' || id === 'mao' || id === 'chet_mao';
  const s = SCENES[id], c = toWorld(s.stage, room(s.stage).width / 2, room(s.stage).depth / 2), home: Frame = { ...at, yaw: Math.atan2(at.x - c.x, at.z - c.z) };
  if (!s.follow) return at;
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
  // Ưu tiên hướng gần mặt boss; không hướng nào thoáng hẳn thì lấy hướng bị che ít nhất.
  let best = home, least = Infinity;
  for (let i = 0; i < 72; i++) {
    const f = { ...at, yaw: at.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 36) }, n = hidden(f, least);
    if (n < least) { best = f; least = n; }
    if (!n) break;
  }
  return best;
}
/** Vật cản đủ gần để che phim theo boss: dò cả bản đồ cho mỗi điểm làm khựng khung đầu của phim (đo 2026-12-27: 60–70 ms). */
export function sceneBoxes<T extends { minX: number; maxX: number; minZ: number; maxZ: number }>(id: SceneId, at: { x: number; z: number }, boxes: readonly T[]): T[] {
  const r = 2 + Math.max(...SCENES[id].shots.flatMap((v) => [Math.hypot(v.from[0], v.from[1]), Math.hypot(v.to[0], v.to[1])]));
  return boxes.filter((b) => b.minX < at.x + r && b.maxX > at.x - r && b.minZ < at.z + r && b.maxZ > at.z - r);
}
/** Độ tối phủ lên hình: giếng rồng tối sầm, ba lượt đèn mỏ soi lên, sáng hẳn sau khi mắt rồng mở. */
export function sceneGloom(id: SceneId, t: number): number {
  const step = (a: number, b: number) => ease(Math.min(1, Math.max(0, (t - a) / (b - a))));
  if (id === 'than') return .39*(1-step(.06,.87)) + .19*(step(2.8,3.15)-step(3.35,3.95));
  if (id === 'mao') return 0.42 * (1 - step(0.01, 0.64)) + 0.09 * (1 - step(1.23, 2.6));
  if (id === 'ti_snake') return 0.4 * (1 - step(0.1, 1));
  if (id !== 'hac_long_dia_tam') return 0;
  return 0.72 * step(0, 0.35) - 0.12 * step(1.2, 1.32) - 0.12 * step(1.55, 1.67) - 0.12 * step(1.9, 2.02) - 0.36 * step(3.1, 4.2);
}
/** Máy quay ở giây `t` của cảnh. `at` chỉ cần cho cảnh theo boss (mặc định giữa sân). */
export function sceneCam(id: SceneId, t: number, at?: Frame): CamPose {
  const s = SCENES[id], i = Math.max(0, s.shots.filter((v) => t >= v.at).length - 1), v = s.shots[i], end = s.shots[i + 1]?.at ?? s.secs;
  const k = ease(Math.min(1, Math.max(0, (t - v.at) / (end - v.at)))), b = v.lookTo ?? v.look;
  const f: Frame = at ?? { ...toWorld(s.stage, room(s.stage).width / 2, room(s.stage).depth / 2), yaw: 0 };
  const spot = (a: P, c: P, frame = f) => { const x = mix(a[0], c[0], k), y = mix(a[1], c[1], k), h = mix(a[2], c[2], k); return s.follow ? { ...local(frame, x, y), y: h + (frame.subjectYaw === undefined ? 0 : frame.y ?? 0) } : toWorld(s.stage, x, y, h); };
  const p = spot(v.from, v.to), q = spot(v.look, b, f.subjectYaw === undefined ? f : { ...f, yaw: f.subjectYaw });
  return { x: p.x, y: p.y, z: p.z, lx: q.x, ly: q.y, lz: q.z, fov: mix(v.fov[0], v.fov[1], k), shake: v.shake ?? 0 };
}
/** Các nhịp (tiếng, tia, bụi) nằm trong khoảng (a, b]. */
export const beatsBetween = (id: SceneId, a: number, b: number) => SCENES[id].beats.filter((v) => v.at > a && v.at <= b);
