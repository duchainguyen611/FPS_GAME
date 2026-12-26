import { inRoom, room, toWorld } from '../../world/kheVong/layout';
import { BOSSES, RULES, type BossKind } from './config';

/**
 * Phim cắt cảnh của Vực Đá Thức Giấc (người dùng 2026-12-26: "boss ra có cutscene"; nhịp cảnh theo mục 06–08).
 * Chỉ là dữ liệu và phép nội suy: không đụng luật, không cần trình duyệt nên kiểm được bằng test.
 * Toạ độ theo sân của boss: x sang phải, y đi sâu vào mỏ, h độ cao.
 */
type P = [number, number, number];
export interface Shot { at: number; from: P; to: P; look: P; lookTo?: P; fov: [number, number]; shake?: number }
/** follow: toạ độ theo boss (x ngang, y ra trước mặt máy quay, h cao) vì boss gục ở chỗ nào cũng được. */
export interface Scene { follow?: boolean; stage: number; secs: number; shots: Shot[]; /** Lúc hiện tên. */ title: number; beats: { at: number; k: string }[] }
export type SceneId = BossKind | 'ket' | 'chet_thiet_giac' | 'chet_liem_trieu';

const S = (k: BossKind) => ({ stage: BOSSES[k].stage, secs: BOSSES[k].intro });
export const SCENES: Record<SceneId, Scene> = {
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
  // Mặt nước im → râu, mắt nhô → hai càng bật mở → mang sáng
  liem_trieu: {
    ...S('liem_trieu'), title: 5.2, beats: [{ at: 0.4, k: 'ripple' }, { at: 1.3, k: 'ripple' }, { at: 2.2, k: 'splash' }, { at: 3.3, k: 'growl' }, { at: 4.2, k: 'claws' }, { at: 5.2, k: 'roar' }],
    shots: [
      { at: 0, from: [25, 27, 2.6], to: [25, 30, 1.7], look: [25, 39, 0.4], fov: [52, 44] },
      { at: 2.1, from: [32.5, 33, 1.2], to: [31.5, 32, 2.2], look: [25, 38.5, 2.2], lookTo: [25, 37.5, 5], fov: [50, 48], shake: 0.05 },
      { at: 4.2, from: [18.5, 28.5, 4.4], to: [21, 26, 3.6], look: [25, 37, 4.6], lookTo: [25, 37, 4], fov: [44, 54] },
    ],
  },
  // Từ mép giếng dõi theo đầu rồng, cận mắt, lùi qua hai móng rồi theo xích đến khóa ngực.
  hac_long_dia_tam: {
    ...S('hac_long_dia_tam'), title: 8.2, beats: [{ at: 0, k: 'dark' }, { at: 0.5, k: 'rise' }, { at: 1.2, k: 'lamps' }, { at: 1.9, k: 'rise' }, { at: 2.9, k: 'eye' }, { at: 4.6, k: 'handL' }, { at: 5.3, k: 'handR' }, { at: 6.0, k: 'chain' }, { at: 7.2, k: 'roar' }],
    shots: [
      { at: 0, from: [37.8, 18, 6.6], to: [29.4, 16.8, 5.4], look: [32, 33, -2.1], lookTo: [32, 32, 13.5], fov: [56, 49], shake: 0.035 },
      { at: 2.72, from: [25.1, 21, 17.1], to: [28.1, 23.6, 15.8], look: [32.7, 32, 15.9], lookTo: [32.3, 31.8, 15.83], fov: [39, 29] },
      { at: 4.22, from: [31.8, 16.6, 3.55], to: [32.2, 16.25, 3.05], look: [31.55, 27, 3.55], lookTo: [32.38, 27, 3.15], fov: [82, 79], shake: 0.055 },
      { at: 5.6, from: [36.7, 21.4, 3.4], to: [33.7, 21.9, 5.5], look: [32.7, 32, 6.35], lookTo: [32, 33.3, 7.2], fov: [53, 41] },
      { at: 7.04, from: [26.2, 12.6, 6.2], to: [32.3, 8.8, 3.25], look: [32.6, 33, 10.86], lookTo: [32, 33, 9.26], fov: [62, 63], shake: 0.036 },
    ],
  },
  // Lảo đảo gầm lần cuối → đổ sập → máy quay lùi lên, đèn sân chuyển xanh
  chet_thiet_giac: {
    follow: true, stage: 2, secs: RULES.slain, title: 2.6, beats: [{ at: 0.9, k: 'fall' }, { at: 2.0, k: 'vent' }, { at: 3.5, k: 'clear' }],
    shots: [
      { at: 0, from: [4.5, 9.5, 1.2], to: [3.4, 8.6, 1.5], look: [0, 0, 3.7], lookTo: [0, 0, 2.8], fov: [54, 48], shake: 0.06 },
      { at: 1.5, from: [-8.2, 9.4, 2.6], to: [-7, 8.8, 2], look: [0, 1.5, 2.2], lookTo: [0, 1.5, 1.8], fov: [48, 44] },
      { at: 3.1, from: [4, 9.5, 3.4], to: [5.5, 12.5, 6.2], look: [0, 0, 1.6], fov: [52, 57] },
    ],
  },
  // Hai càng vung loạn, mang tắt dần → gục xuống → nước rút quanh xác
  chet_liem_trieu: {
    follow: true, stage: 3, secs: RULES.slain, title: 2.6, beats: [{ at: 0.4, k: 'claws' }, { at: 1.1, k: 'splash' }, { at: 2.2, k: 'drain' }, { at: 3.5, k: 'clear' }],
    shots: [
      { at: 0, from: [4.5, 11, 1.8], to: [3.2, 10, 2.1], look: [0, 0, 5.2], lookTo: [0, 0.5, 4], fov: [56, 50], shake: 0.05 },
      { at: 1.5, from: [-7, 8.4, 2.6], to: [-5.8, 7.6, 1.9], look: [0, 1.5, 3], lookTo: [0, 2, 2.2], fov: [50, 45] },
      { at: 3.1, from: [4, 11, 3.8], to: [5.5, 13.5, 6.8], look: [0, 0, 2.2], fov: [53, 58] },
    ],
  },
  // Lõi tắt, đầu rồng gục xuống, máy quay nâng lên cùng ánh bình minh.
  ket: {
    stage: 5, secs: 6, title: 1.6, beats: [{ at: 0, k: 'coreOut' }, { at: 3, k: 'dawn' }],
    shots: [
      { at: 0, from: [30.5, 23.4, 6.6], to: [34, 20, 6.15], look: [32, 33, 7], lookTo: [32, 33.5, 8.5], fov: [41, 49], shake: 0.048 },
      { at: 1.42, from: [22, 17, 9.2], to: [27, 13, 4.7], look: [32, 32, 13.8], lookTo: [32, 33, 7.4], fov: [47, 55] },
      { at: 3.55, from: [33, 10, 4.6], to: [39, 13.5, 12], look: [32, 36, 7.2], lookTo: [32, 39, 16.9], fov: [58, 64] },
    ],
  },
};

const ease = (k: number) => k * k * (3 - 2 * k), mix = (a: number, b: number, k: number) => a + (b - a) * k;
export interface CamPose { x: number; y: number; z: number; lx: number; ly: number; lz: number; fov: number; shake: number }
/** Chỗ đặt khung cảnh `follow`: vị trí boss và hướng từ boss ra máy quay (radian, 0 nhìn về −Z). */
export interface Frame { x: number; z: number; yaw: number }
const local = (f: Frame, x: number, y: number) => ({ x: f.x - Math.sin(f.yaw) * y + Math.cos(f.yaw) * x, z: f.z - Math.cos(f.yaw) * y - Math.sin(f.yaw) * x });
/** Chọn hướng quay gần mặt boss nhất mà mọi điểm máy quay nằm trong sân và không có vật cản giữa máy và boss. */
export function sceneFrame(id: SceneId, at: Frame, clear: (x: number, y: number, z: number) => boolean): Frame {
  const s = SCENES[id], c = toWorld(s.stage, room(s.stage).width / 2, room(s.stage).depth / 2), home: Frame = { ...at, yaw: Math.atan2(at.x - c.x, at.z - c.z) };
  if (!s.follow) return at;
  // Dò theo đúng đường máy quay chạy; ba tia (giữa và hai bên thân) từ mép thân boss ra máy, nên trụ sát mõm cũng tính là che.
  const hidden = (f: Frame) => {
    let n = 0;
    for (const v of s.shots) for (const e of [0, 0.25, 0.5, 0.75, 1]) {
      const q = local(f, mix(v.from[0], v.to[0], e), mix(v.from[1], v.to[1], e)), h = mix(v.from[2], v.to[2], e);
      if (!inRoom(s.stage, q.x, q.z, 0.8)) return Infinity;
      const dx = q.x - at.x, dz = q.z - at.z, l = Math.hypot(dx, dz);
      for (const side of [-1.6, 0, 1.6]) for (let d = 2.2; d <= l; d += 0.4) {
        const k = d / l, w = side * (1 - k);
        if (!clear(at.x + dx * k - (dz / l) * w, 2 + (h - 2) * k, at.z + dz * k + (dx / l) * w)) { n += side ? 1 : 20; break; }   // che giữa thân nặng hơn che một bên
      }
    }
    return n;
  };
  // Ưu tiên hướng gần mặt boss; không hướng nào thoáng hẳn thì lấy hướng bị che ít nhất.
  let best = home, least = Infinity;
  for (let i = 0; i < 72; i++) {
    const f = { ...at, yaw: at.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 36) }, n = hidden(f);
    if (n < least) { best = f; least = n; }
    if (!n) break;
  }
  return best;
}
/** Độ tối phủ lên hình: giếng rồng tối sầm, ba lượt đèn mỏ soi lên, sáng hẳn sau khi mắt rồng mở. */
export function sceneGloom(id: SceneId, t: number): number {
  if (id !== 'hac_long_dia_tam') return 0;
  const step = (a: number, b: number) => ease(Math.min(1, Math.max(0, (t - a) / (b - a))));
  return 0.72 * step(0, 0.35) - 0.12 * step(1.2, 1.32) - 0.12 * step(1.55, 1.67) - 0.12 * step(1.9, 2.02) - 0.36 * step(3.1, 4.2);
}
/** Máy quay ở giây `t` của cảnh. `at` chỉ cần cho cảnh theo boss (mặc định giữa sân). */
export function sceneCam(id: SceneId, t: number, at?: Frame): CamPose {
  const s = SCENES[id], i = Math.max(0, s.shots.filter((v) => t >= v.at).length - 1), v = s.shots[i], end = s.shots[i + 1]?.at ?? s.secs;
  const k = ease(Math.min(1, Math.max(0, (t - v.at) / (end - v.at)))), b = v.lookTo ?? v.look;
  const f: Frame = at ?? { ...toWorld(s.stage, room(s.stage).width / 2, room(s.stage).depth / 2), yaw: 0 };
  const spot = (a: P, c: P) => { const x = mix(a[0], c[0], k), y = mix(a[1], c[1], k), h = mix(a[2], c[2], k); return s.follow ? { ...local(f, x, y), y: h } : toWorld(s.stage, x, y, h); };
  const p = spot(v.from, v.to), q = spot(v.look, b);
  return { x: p.x, y: p.y, z: p.z, lx: q.x, ly: q.y, lz: q.z, fov: mix(v.fov[0], v.fov[1], k), shake: v.shake ?? 0 };
}
/** Các nhịp (tiếng, tia, bụi) nằm trong khoảng (a, b]. */
export const beatsBetween = (id: SceneId, a: number, b: number) => SCENES[id].beats.filter((v) => v.at > a && v.at <= b);
