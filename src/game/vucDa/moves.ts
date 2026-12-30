import { wrap, yawTo, fwd, dist, type Shape } from './strikes';
import type { BossKind, Skill } from './zodiac';

/**
 * Hình học 72 chiêu của 12 boss (KheVong_23.md mục 6, 7): mỗi chiêu là một chuỗi nhịp. Giây báo và sát thương lấy từ data/zodiac.json
 * (nhịp nào cũng báo đủ chừng đó giây); ở đây là chỗ khoá vùng, hình vùng, và boss lao / vồ tới đâu.
 */
export interface P2 { x: number; z: number }
export interface Aim {
  /** Boss: chỗ đứng, hướng nhìn, bên ngẫu nhiên của lượt chiêu này (−1 hoặc 1) và số ngẫu nhiên 0…1. */
  x: number; z: number; yaw: number; side: 1 | -1; r: number;
  /** Người bị nhắm, người xa nhất, mọi người còn đứng (người bị nhắm đứng đầu). */
  t: P2; far: P2; all: P2[];
  /** Vị trí một mốc đạo cụ; toạ độ sân → thế giới; tâm sân. */
  at(tag: string): P2; w(x: number, y: number): P2; mid: P2;
  /** Đã gạt ghi (Ngọ P1): đường về rẽ vào bãi cát. */ switched: boolean;
  /** Người ở nửa sân trái / phải đứng gần đạo cụ 1A / 1B nhất; nửa đó không có ai thì người bị nhắm. */ halfOf(side: -1 | 1): P2;
}
export interface BeatDef {
  /** Khoá vùng sau khi bắt đầu chiêu bao lâu; đánh muộn thêm bao lâu sau khi đủ giây báo; giây báo riêng nếu thẻ ghi khác. */
  lock?: number; late?: number; warn?: number; active?: number;
  zones(k: Aim): Shape[];
  /** dash: boss chạy dọc vùng đầu tiên 14 m/s; leap: nhảy tới tâm vùng đầu tiên; back: lùi ra sau bao nhiêu mét. */
  dash?: boolean; leap?: boolean; back?: number; /** Nhắm lại: người đứng gần đạo cụ còn sáng nhất (cú húc thứ hai của Hợi). */ next?: boolean;
  /** Chiêu trú: phát từ ngực boss ở độ cao này, vật chắn che được. */ from?: number;
}
export interface Move { /** Về đúng chỗ đầu sân trước khi đánh (đường lao đi qua được đạo cụ). */ home?: boolean; /** Áp sát người bị nhắm tới chừng này mét rồi mới đánh. */ reach?: number; /** Ngắm theo người bị nhắm bao lâu trước khi khoá. */ track?: number; beats: BeatDef[]; /** Bóng giả lao theo các vùng (Dần C, Mão B). */ ghosts?: boolean }

const PI = Math.PI, D = PI / 180, LONG = 24;
const go = (p: P2, yaw: number, a: number, b = 0): P2 => { const f = fwd(yaw); return { x: p.x + f.x * a - f.z * b, z: p.z + f.z * a + f.x * b }; };
const to = (a: P2, b: P2) => yawTo(b.x - a.x, b.z - a.z);
const strip = (p: P2, yaw: number, len: number, w: number): Shape => ({ k: 'strip', x: p.x, z: p.z, yaw, len, w });
const circle = (p: P2, r: number): Shape => ({ k: 'circle', x: p.x, z: p.z, r });
const fan = (p: P2, yaw: number, r: number, deg: number): Shape => ({ k: 'fan', x: p.x, z: p.z, r, yaw, arc: deg * D });
const ring = (p: P2, r0: number, r1: number, yaw: number, deg: number): Shape => ({ k: 'ring', x: p.x, z: p.z, r0, r1, yaw, arc: deg * D });
/** Hai dải chéo cắt nhau tại p, luôn theo hai đường chéo của sân để dụ được giao điểm và hai nhánh vào đạo cụ. */
const cross = (p: P2, w: number): Shape[] => [PI / 4, -PI / 4].map((y) => strip(go(p, y, -LONG / 2), y, LONG, w));
/** Hai dải song song dọc yaw, tim cách trục `off` mét. */
const pair = (p: P2, yaw: number, off: number, len: number, w: number): Shape[] => [-1, 1].map((s) => strip(go(p, yaw, 0, s * off), yaw, len, w));
/** Dải lao từ boss xuyên qua chỗ người bị nhắm. */
const charge = (w: number, len = LONG) => (k: Aim) => [strip(k, to(k, k.t), len, w)];
const front = (r: number, deg: number, off = 0) => (k: Aim) => [fan(go(k, to(k, k.t), 1), to(k, k.t) + off * D, r, deg)];
/** Sóng lan 5 m/s từ boss, hai khe rộng 4 m đối nhau; mỗi nhịp khe xoay đi. */
const wave = (turn: number): BeatDef['zones'] => (k) => { const g = to(k, k.t) + k.side * (0.5 + turn); return [{ k: 'wave', x: k.x, z: k.z, a: 2, b: 18, secs: 3.2, w: 1.2, gaps: [wrap(g), wrap(g + PI)], gw: 4 }]; };
const waves = (n: number): BeatDef[] => Array.from({ length: n }, (_, i) => ({ lock: i * 3.4, active: 3.2, zones: wave(i * 0.7) }));
/** Phát xung cả sân từ ngực boss: phải nấp sau vật chắn. */
const pulse = (from: number): BeatDef[] => [{ active: 0.6, from, zones: () => [{ k: 'all', stage: 0 }] }];
/** Ba vòng dưới chân ba người khác nhau; thiếu người thì rải quanh người bị nhắm, tâm cách nhau ít nhất `gap` mét. */
const spread = (n: number, r: number, gap: number) => (k: Aim): Shape[] => {
  const out: P2[] = [];
  for (const p of [...k.all, ...[0, 1, 2, 3, 4, 5].map((i) => go(k.t, k.r * 6 + (i * PI) / 3, gap + 0.5))]) if (out.length < n && out.every((q) => dist(p, q) >= gap)) out.push(p);
  return out.map((p) => circle(p, r));
};

export const MOVES: Record<BossKind, Record<Exclude<Skill, 'X' | 'Y'>, Move>> = {
  ty_rat: {
    A: { home: true, track: 1.2, beats: [{ dash: true, zones: charge(4) }] },
    D: { track: 1, beats: [{ zones: (k) => pair(k, to(k, k.t), 2, 12, 2), active: 0.4 }] },
    B: { beats: [0, 1, 2].map((i) => ({ late: i * 1.1, zones: (k: Aim) => [circle(k.at(['2A', '2B', '2C'][(i + Math.floor(k.r * 3)) % 3]), 3)] })) },
    E: { beats: [{ zones: spread(2, 2.5, 5) }] },
    C: { reach: 4, track: 0.8, beats: [{ zones: front(6.5, 100, 48) }, { late: 0.8, zones: front(6.5, 100, -48) }] },
    F: { beats: [{ active: 4, zones: (k) => [{ k: 'wave', x: k.x, z: k.z, a: 10, b: 3, secs: 4, w: 2, gaps: [to(k, k.t) + k.side * 0.6], gw: 5 }] }] },
  },
  suu: {
    A: { home: true, track: 1.2, beats: [{ dash: true, zones: (k) => pair(k, to(k, k.t), 2, LONG, 2) }] },
    D: { reach: 3.6, track: 0.6, beats: [{ zones: front(5, 80) }] },
    B: { beats: [{ active: 3.2, zones: wave(0) }, { lock: 1.4, active: 3.2, zones: wave(0.7) }] },
    E: { beats: [{ zones: (k) => [circle(k.far, 3)] }] },
    C: { home: true, beats: pulse(3.2) },
    F: { track: 0.8, beats: [{ zones: (k) => pair(k, to(k, k.t), 5, 14, 4) }] },
  },
  dan: {
    A: { track: 0.6, beats: [{ leap: true, zones: (k) => [circle(k.t, 3)] }, { lock: 1.7, leap: true, zones: (k) => [circle(k.t, 3)] }] },
    D: { track: 1, beats: [{ dash: true, zones: charge(3, 12) }] },
    B: { track: 0.8, beats: [{ zones: (k) => cross(k.t, 2) }] },
    E: { reach: 4, track: 0.6, beats: [{ zones: (k) => [-1, 1].map((s) => fan(k, to(k, k.t) + s * 58 * D, 6, 70)) }] },
    C: { home: true, ghosts: true, track: 0.6, beats: [0, 1, 2].map((i) => ({ late: i * 1.1, active: 0.9, zones: (k: Aim) => { const s = go(k, to(k, k.t), 0, (i - 1) * 6); return [strip(s, to(s, k.t), LONG, 3)]; } })) },
    F: { track: 0.6, beats: [{ zones: (k) => cross(k.t, 3) }, { lock: 3.2, warn: 2.2, zones: (k) => [circle(k.at('aim'), 3)] }] },
  },
  mao: {
    A: { reach: 4, track: 0.6, beats: [{ zones: front(5, 100), back: 5 }] },
    D: { beats: [{ zones: (k) => [ring(k, 3, 7, 0, 360)] }] },
    B: { ghosts: true, track: 0.4, beats: [0, 1, 2].map((i) => ({ late: i * 0.8, zones: (k: Aim) => [circle(i === 0 ? k.t : go(k.t, k.r * 6 + i * PI, 6.4), 3)] })) },
    E: { track: 0.6, beats: [{ active: 0.5, zones: (k) => [-1, 1].map((s) => { const p = go(k, to(k, k.t), 0, s * 6); return strip(p, to(p, k.t), 15, 2); }) }] },
    C: { track: 0.8, beats: [{ zones: (k) => cross(k.t, 2) }] },
    F: { reach: 5, beats: [{ zones: (k) => [ring(k, 0, 10, to(k, k.t) + PI + k.side * 0.5, 270)] }] },
  },
  hac_long_dia_tam: {
    A: { beats: [{ zones: (k) => [circle(k.halfOf(-1), 3.2)] }, { lock: 1.5, zones: (k) => [circle(k.halfOf(1), 3.2)] }] },
    D: { beats: [{ zones: spread(3, 2.5, 5) }] },
    B: { beats: [-1, 0, 1].map((i, n) => ({ late: n * 1.1, active: 0.8, zones: (k: Aim) => { const y = k.w(0, 25).z; return [strip({ x: k.t.x + i * 14, z: y }, PI, LONG, 4)]; } })) },
    E: { beats: [{ active: 2, zones: (k) => [ring(k.w(32, 30), 13, 17, PI, 180)] }] },
    C: { beats: pulse(7) },
    F: { beats: [{ active: 0.8, zones: (k) => { const z = k.w(0, 25).z; return [-7, 0, 7].map((x) => strip({ x: k.t.x + x, z }, PI, LONG, 2)); } }] },
  },
  ti_snake: {
    A: { home: true, beats: [{ active: 3, zones: (k) => [-1, 1].map((s) => strip(k, to(k, k.halfOf(s as -1 | 1)), LONG, 2.4)) }] },
    D: { beats: [{ active: 3, zones: spread(2, 2, 5) }] },
    B: { beats: [{ active: 3, zones: (k) => [{ k: 'wave', x: k.t.x, z: k.t.z, a: 11, b: 3.5, secs: 3, w: 2, gaps: [k.r * 6, k.r * 6 + PI], gw: 4 }] }] },
    E: { beats: [{ active: 2, zones: (k) => [strip({ x: k.w(1, 0).x, z: k.t.z }, -PI / 2, LONG * 2, 3)] }] },
    C: { beats: ['3A', '3B', '3C'].map((id, i) => ({ late: i * 0.7, zones: (k: Aim) => [circle(k.at(id), 3)] })) },
    F: { track: 0.6, beats: [-1, 0, 1].map((i, n) => ({ late: n * 1, active: 0.6, zones: (k: Aim) => [strip(k, to(k, k.t) - i * 0.42, 14, 2.5)] })) },
  },
  ngo: {
    A: { home: true, track: 1, beats: [{ dash: true, zones: charge(4) }, { lock: 3.4, dash: true, zones: (k) => (k.switched ? [strip(k, to(k, k.at('1B')), dist(k, k.at('1B')) + 1, 4)] : [strip(k, to(k, go(k.mid, 0, 0, k.side * 5)), LONG, 4)]) }] },
    D: { reach: 6, beats: [{ zones: (k) => { const y = to(k, k.t); return [-1, 1].map((s) => circle(go(k.t, y, 0, s * 3), 2)); } }] },
    B: { reach: 3.4, track: 0.8, beats: [{ zones: (k) => [fan(go(k, to(k, k.t), 0.8), to(k, k.t), 5.5, 100)] }] },
    E: { track: 0.8, beats: [{ active: 2, zones: charge(3) }] },
    C: { beats: waves(3) },
    F: { beats: [{ active: 2, zones: (k) => pair(k, to(k, k.t), 4, LONG, 3) }] },
  },
  mui: {
    A: { track: 0.8, beats: [{ zones: (k) => cross(k.t, 2) }] },
    D: { track: 0.8, beats: [{ active: 0.8, zones: charge(3, 12) }] },
    B: { beats: [{ zones: (k) => [circle(k.t, 3)] }, { late: 0.5, zones: (k) => [circle(k.at('2A'), 2.4)] }, { late: 1, zones: (k) => [circle(k.at('2B'), 2.4)] }] },
    E: { track: 0.8, beats: [{ zones: charge(3, 16) }] },
    C: { home: true, beats: pulse(3) },
    F: { beats: [{ zones: spread(3, 3, 6.5) }] },
  },
  than: {
    A: { home: true, track: 1, beats: [{ dash: true, zones: charge(4) }] },
    D: { track: 0.8, beats: [{ zones: charge(2.5, 10) }] },
    B: { beats: [0, 1, 2].map((i) => ({ lock: i * 1.2, zones: (k: Aim) => [circle(k.t, 3)] })) },
    E: { track: 0.6, beats: [{ zones: (k) => pair(k, to(k, k.t), 3.2, LONG, 2.5) }] },
    C: { beats: waves(3) },
    F: { beats: [-1, 1, 0].map((s, i) => ({ lock: i * 1.2, zones: (k: Aim) => [circle(go(k.t, to(k, k.t), 0, s * 4), 3)] })) },
  },
  dau: {
    A: { track: 0.8, beats: [{ zones: (k) => [-1, 1].map((s) => fan(go(k, to(k, k.t), 0.6), to(k, k.t) + s * 32 * D, 9, 42)) }] },
    D: { track: 0.6, beats: [{ zones: (k) => [-1, 0, 1].map((i) => strip(k, to(k, k.t) + i * 0.5, 12, 1.5)) }] },
    B: { reach: 7, track: 2, beats: [{ zones: (k) => [circle(k.t, 3)] }] },
    E: { reach: 4, track: 0.6, beats: [{ zones: (k) => [ring(k, 0, 6, to(k, k.t) + k.side * 0.45, 120)] }] },
    C: { home: true, beats: pulse(3.2) },
    F: { beats: [0, 1, 2].map((i) => ({ lock: i * 1.7, active: 0.7, zones: (k: Aim) => { const n = k.side > 0 ? i : 2 - i, a = k.w(40 / 6 + (n * 40) / 3, 0); return [strip(a, 0, 38, 40 / 3)]; } })) },
  },
  tuat: {
    A: { home: true, track: 1, beats: [{ dash: true, zones: charge(4) }] },
    D: { reach: 3.4, track: 0.5, beats: [{ zones: (k) => [fan(go(k, to(k, k.t), 0.5), to(k, k.t), 5.5, 110)] }] },
    B: { track: 0.6, beats: [{ active: 0.5, zones: (k) => cross(k.t, 2) }] },
    E: { beats: [{ zones: spread(2, 2.5, 5) }, { lock: 2.7, warn: 2, active: 0.4, zones: (k) => { const a = k.at('aim'), b = k.at('aim2'), l = dist(a, b); return [strip(a, to(a, b), Math.max(2, l), 2)]; } }] },
    C: { beats: waves(3) },
    F: { track: 0.6, beats: [{ active: 0.5, zones: (k) => { const y = to(k, k.t), safe = Math.floor(k.r * 3) - 1; return [-1, 0, 1].filter((i) => i !== safe).map((i) => strip(go(k, y, 1, i * 6), y, 14, 4)); } }] },
  },
  thiet_giac: {
    A: { track: 1.4, beats: [{ dash: true, zones: charge(4.4, 34) }] },
    D: { reach: 6, track: 0.8, beats: [{ zones: (k) => pair(k, to(k, k.t), 3, 10, 2) }] },
    B: { beats: [{ zones: (k) => [14, 34].map((x) => strip(k.w(x, 0), 0, 46, 3)) }, { late: 1, zones: (k) => [24, 44].map((x) => strip(k.w(x, 0), 0, 46, 3)) }] },
    E: { reach: 5, beats: [{ zones: (k) => [fan(k, k.yaw - PI / 2, 6, 90)] }, { late: 1.2, zones: (k) => [fan(k, k.yaw + PI / 2, 6, 90)] }] },
    C: { reach: 5, track: 0.6, beats: [{ active: 0.6, zones: front(6.5, 110) }, { late: 1.2, active: 0.6, zones: (k) => [fan(k, to(k, k.t) + PI, 6.5, 110)] }, { lock: 4.6, warn: 2, dash: true, zones: charge(4.4, 34) }, { lock: 9.4, warn: 2, dash: true, next: true, zones: charge(4.4, 34) }] },
    F: { beats: [{ active: 0.5, zones: (k) => { const y = to(k, k.t); return [-1, 0, 1].map((i) => strip(go(k, y, 1, i * 8), y, 12, 3)); } }] },
  },
};
/** Số giây một cú vồ xa `d` mét bay trên không: vồ xa thì bay lâu và cao hơn, không vọt cả sân trong nháy mắt. */
export const leapSecs = (d: number) => Math.min(1.15, Math.max(0.45, d / 24));
/** Chiêu mà boss đã đứng hai chân lại hạ xuống bốn chân: thân dài ra như pha 1. */
export const ON_FOURS: Partial<Record<BossKind, readonly Skill[]>> = { dan: ['A', 'D', 'C'], mao: ['A', 'B'], ty_rat: ['A', 'D'] };
/**
 * Phần thò ra ngoài vùng trúng đạn mà vẫn phải chừa chỗ: gương bay của Mão, đầu Sửu lúc cúi bổ, đuôi xích của Tuất (quật thì vòng ra trước), móc xích và hai cột nằm đất của Thân, cú quét cả vòng của Tý.
 * Cùng dạng khối với BOSS_BODY.
 */
export const TRAIL: Partial<Record<BossKind, (phase: number, a: Skill | '') => readonly (readonly [number, number, number, number, number, number])[]>> = {
  mao: (p) => (p ? [[-4.2, 1.6, -1.9, 4.2, 3.6, 0.8]] : []),
  suu: (p, a) => (p && (a === 'D' || a === 'F') ? [[-1.8, 0.4, -5.4, 1.8, 2.9, -2]] : []),   // đứng hai chân mà cúi gập xuống bổ: đầu và ức chúi ra trước
  tuat: (_p, a) => [[-0.5, 1.9, 1.9, 0.5, 3.3, 5.4], ...(a === 'D' ? [[-0.5, 1.9, -5.4, 0.5, 3.3, -1.9], [-3.2, 0.5, -3.2, 3.2, 4.2, 3.2]] as const : [])],   // chiêu D quay cả lưng lại rồi mới quật
  than: (p, a) => [[1.4, 0, -1.1, 3.9, 0.9, 0.2], ...(p === 2 && a === 'C' ? [[-4.5, 0, -0.8, 4.5, 1, 3.5]] as const : [])],   // móc xích kéo lê bên phải; lộ yếu pha 3 thì hai cột nằm hai bên
  ty_rat: (p, a) => (p === 2 && a === 'C' ? [[-5.8, 1, -5.8, 5.8, 4, 5.8]] : []),
};
/** Khoảng sàn cả thân chiếm từ lúc trúng đòn cuối tới lúc nằm yên, quanh chỗ đứng: [x0, y0, z0, x1, y1, z1], mặt boss nhìn về −Z. */
export const FALLEN: Record<BossKind, readonly [number, number, number, number, number, number]> = {
  ty_rat: [-2.7, 0, -5.5, 5.5, 5, 3.1], suu: [-2.8, 0, -5.5, 4.4, 5, 2.8], dan: [-2.9, 0, -4.4, 3, 5, 2.4], mao: [-5, 0, -3.6, 5, 5, 4.4], hac_long_dia_tam: [-3, 0, -5, 3, 5, 5], ti_snake: [-3.3, 0, -5.4, 2.6, 5, 3.9],
  ngo: [-3.4, 0, -6, 3.8, 5, 3.7], mui: [-3, 0, -6.3, 4.1, 5, 2.4], than: [-6.2, 0, -3.2, 6.2, 5, 3.3], dau: [-3, 0, -3, 3, 5, 2.4], tuat: [-2.8, 0, -4.1, 2.9, 5, 5], thiet_giac: [-2.7, 0, -4.4, 4, 5, 3.8],
};
/** Đòn dự phòng khi không chọn được chiêu: quật gần, ném quặng xa. */
export const SPARE: Record<'X' | 'Y', Move> = { X: { beats: [{ zones: front(4.4, 100) }] }, Y: { beats: [{ zones: (k) => [circle(k.t, 2)] }] } };
/** Vòng chiêu theo pha; Dậu có lịch riêng (pha 3 đổi bộ chiêu). */
export const ROTATION: readonly (readonly Skill[])[] = [['A', 'D'], ['B', 'D', 'E', 'A'], ['C', 'E', 'F', 'B', 'D', 'A']];
export const ROTATION_DAU: readonly (readonly Skill[])[] = [['A', 'D'], ['B', 'E', 'A', 'D'], ['C', 'F', 'A', 'D']];
export const rotation = (b: BossKind) => (b === 'dau' ? ROTATION_DAU : ROTATION);
/** Chiêu chính (giải giáp) của pha. */
export const mainOf = (phase: number): Skill => (['A', 'B', 'C'] as const)[phase];
