import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from '../../world/saPa/kit';
import type { DeviceAct, DeviceLook, DeviceState } from './devices';
import { Bench, concrete, Hull, K, lathe, Veil, type P3, type PartGeo } from './deviceModelsKit';
import { Forge } from './forge';
import { machineView, wagon } from './mineProps';

/** Đạo cụ bằng thép, gỗ, đồng của mỏ (sơn tróc, vạch vàng đen, đèn báo): cùng xưởng đúc với cổng, tời, cầu dao đang có. */
const H = Math.PI / 2;

/** Tư thế một khung hình; các số 0…1 đã làm mượt. */
export interface Pose { t: number; dt: number; done: number; broke: number; held: number; ready: number; hurt: number; flash: number; tell: number; use: boolean; act: DeviceAct; state: DeviceState;
  /** Giây kể từ lúc boss bắt đầu làm ra món này; vô cùng: đồ cứng của sân. */ made: number; /** Boss đứng đâu (hệ của món). */ src: THREE.Vector3 }
/** Bật lên rồi nảy nhẹ về đúng cỡ, từ giây a tới giây b. */
export const pop = (s: number, a: number, b: number) => { const u = Math.min(1, Math.max(0, (s - a) / (b - a))) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };
/** Cao độ đà ngang dưới gầm cầu băng tải của sân Khỉ, ngay trên chỗ treo móc và chỗ thùng rơi (đo thật, xem `overpass` trong world/kheVong/props.ts). */
export const BRIDGE = 12.05;
/** Phần hình một đạo cụ mà hàm tư thế được phép chỉnh. */
export interface Rig { body: THREE.Group; parts: THREE.Object3D[]; /** Góc quay tay, chỉ tăng lúc có người giữ F. */ spin: number; heat(hex: number, k: number, fill?: number, run?: number): void; veil(hex: number, k: number): void; /** Ngã quanh mép chân `px`, góc `a` (rad) sang phải. */ topple(k: number, px: number, a?: number): void }
export type Motion = (v: Rig, p: Pose) => void;

/** Bàn thợ của cả món: thêm phần cử động, xác vỡ, chỗ đặt vòng ngắm. */
export class Maker extends Bench {
  parts: PartGeo[] = []; wreck: PartGeo | null = null; wreckAt: 'broken' | 'both' = 'broken';
  /** Tâm và cỡ vòng ngắm; vành chân; tâm vòng đếm giờ. */ aim: P3 | null = null; aimR = 0; foot = 0; clock: P3 | null = null;
  /** Viền chỗ đứng / chỗ dụ: tròn (mặc định theo r) hoặc chữ nhật [rộng, sâu]; độ cao mặt viền. */ rimBox: [number, number] | null = null; rimY = 0; rimR = 0;
  crackHex = 0xff7a2a; tellHex = 0x6ff5e2; haze = new Veil(); hazeDark = false; push = 1.2;
  /** Phần cử động đặt khớp tại `at`; `rot`: tư thế lúc đang cần (để viền dáng khớp). */
  part(at: P3, draw: (b: Bench) => void, rot: P3 = [0, 0, 0], outline = true): number {
    const h = outline ? this.hull : new Hull(), old = h.base.clone(); h.base = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...at).premultiply(old);
    const b = new Bench(h); b.sig.bone = 2 + this.parts.length; draw(b); h.base = old; this.sig.merge(b.sig); this.parts.push({ at, layers: b.layers() }); return this.parts.length - 1;
  }
  /** Hình lúc vỡ (thay cả phần đứng yên lẫn phần cử động); `both`: xong cũng là vỡ (đồ bắn). */
  smashed(draw: (b: Bench) => void, at: 'broken' | 'both' = 'broken') { const b = new Bench(new Hull()); b.sig.bone = 4; draw(b); this.sig.merge(b.sig); this.wreck = { at: [0, 0, 0], layers: b.layers() }; this.wreckAt = at; }
}
export type Draw = (m: Maker) => Motion | void;

// ───────────────────────── Dùng lại máy đang có ─────────────────────────

type Machine = 'breaker' | 'valve' | 'winch' | 'latch';
const poseOnce = new THREE.Vector3();
/** Máy của mineProps: lấy nguyên lưới thân, tay quay và bóng đèn. `plus`: thêm chi tiết vào cùng lưới thân. */
function machine(m: Maker, kind: Machine, plus?: (f: Forge) => void) {
  const v = machineView(kind), [body, arm, bulb] = v.root.children as [THREE.Mesh, THREE.Group, THREE.Mesh]; poseOnce.copy(arm.position); v.lamp.dispose();
  let geo = body.geometry; if (plus) { const f = new Forge(); plus(f); geo = mergeGeometries([geo, f.geometry()])!; geo.computeBoundingSphere(); }
  m.ready(geo); m.sig.geo(K.lamp, bulb.geometry); bulb.geometry.dispose();
  m.parts.push({ at: [poseOnce.x, poseOnce.y, poseOnce.z], layers: [{ geo: (arm.children[0] as THREE.Mesh).geometry, mat: body.material as THREE.Material }] });
}
/** Máy hỏng: bật một bên chân, nghiêng hẳn đi (đèn chập chờn do nhóm lamp lo). */
const lean = (v: Rig, p: Pose, k = 0.13, px = 0.45) => v.topple(p.broke, px, k);

const breaker: Draw = (m) => {
  machine(m, 'breaker'); m.hull.box(1.0, 1.6, 0.46, [0, 0.8, 0]).box(1.08, 0.05, 0.56, [0, 1.62, 0]);
  return (v, p) => { lean(v, p); v.parts[0].rotation.x = 2.15 * (1 - p.done) + 0.35 * p.broke - (p.use ? 0.5 + Math.sin(p.t * 9) * 0.12 : 0) + (p.state === 'ready' && !p.use ? Math.sin(p.t * 3) * 0.05 : 0); };
};
const valve: Draw = (m) => {
  machine(m, 'valve', (f) => { f.box('iron', 0.5, 0.5, 0.04, [0, 0.5, 0.34], undefined, { bevel: 0.01, tint: 0x8a9096 }); for (const x of [-0.16, 0.16]) f.box('iron', 0.05, 0.05, 0.2, [x, 0.42, 0.24]); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) f.cyl('brass', 0.022, 0.022, 0.02, [x * 0.21, 0.5 + y * 0.21, 0.365], [H, 0, 0], 6); f.box('coal', 0.38, 0.38, 0.012, [0, 0.5, 0.362]); });
  m.hull.box(0.95, 0.06, 0.7, [0, 0.03, 0]).cyl(0.2, 0.2, 0.62, [0, 0.46, 0], [0, 0, H]).cyl(0.19, 0.08, 0.5, [0, 0.8, 0]).cyl(0.15, 0.15, 0.36, [-0.42, 0.18, 0]).cyl(0.15, 0.15, 0.36, [0.42, 0.18, 0]).cyl(0.43, 0.43, 0.07, [0, 1.08, 0], undefined, 14);
  // Ký hiệu vảy rắn trên biển: ba vảy lồng nhau và con mắt dọc
  for (let i = 0; i < 3; i++) { const r = 0.16 - i * 0.045, y = 0.5 + 0.03 * i; for (const k of [[0, 1], [1, 0], [0, -1], [-1, 0]].map((_, j, a) => [a[j], a[(j + 1) % 4]]) as [number, number][][]) m.sig.bar(K.tell, [k[0][0] * r, y + k[0][1] * r, 0.376], [k[1][0] * r, y + k[1][1] * r, 0.376], 0.018, i * 0.12); }
  m.tellHex = 0x5dffb0;
  return (v, p) => { lean(v, p); v.parts[0].rotation.y = v.spin + p.done * 4.7; v.parts[0].position.y = 1.08 - p.done * 0.07; v.parts[0].rotation.z = p.broke * 0.35; };
};
const winch: Draw = (m) => {
  machine(m, 'winch', (f) => { f.cyl('iron', 0.026, 0.026, 0.26, [0, 1.33, -0.42], undefined, 6); f.cyl('iron', 0.07, 0.05, 0.05, [0, 1.26, -0.42], undefined, 8); }); for (const z of [-0.5, 0.5]) m.hull.box(1.9, 0.14, 0.16, [0, 0.07, z]); for (const x of [-0.78, 0.78]) for (const k of [-1, 1]) m.hull.box(0.09, 0.98, 0.13, [x, 0.56, k * 0.27], [k * -0.45, 0, 0]); m.hull.cyl(0.47, 0.47, 1.3, [0, 0.75, 0], [0, 0, H], 14).box(1.66, 0.1, 0.1, [0, 1.2, -0.42]);
  return (v, p) => { lean(v, p, 0.08); v.parts[0].rotation.x = v.spin + (p.done + p.held) * 5.2; };
};
const latch: Draw = (m) => {
  machine(m, 'latch'); m.hull.box(0.72, 0.3, 0.5, [0, 0.16, 0]).box(1.2, 0.1, 0.78, [-0.1, 0.05, 0]).box(0.32, 0.36, 0.26, [0, 0.46, 0]).cyl(0.04, 0.04, 0.95, [0, 0.95, -0.36], [-0.62, 0, 0], 6);
  return (v, p) => { lean(v, p, 0.14); v.parts[0].rotation.x = -0.62 + 1.37 * p.done + (p.use ? 0.35 + Math.sin(p.t * 8) * 0.06 : 0) + p.broke * 0.2; };
};
const cart: Draw = (m) => {
  const w = wagon(), body = w.root.children[0] as THREE.Mesh, axle = w.axles[0] as THREE.Mesh, both = w.axles.map((a) => { a.updateMatrix(); return (a as THREE.Mesh).geometry.clone().applyMatrix4(a.matrix); });
  const geo = mergeGeometries([body.geometry, ...both])!; geo.computeBoundingSphere(); m.ready(geo); body.geometry.dispose(); axle.geometry.dispose(); both.forEach((g) => g.dispose());
  m.hull.box(2.2, 0.68, 3.1, [0, 1.45, 0]).box(1.6, 0.7, 2.9, [0, 0.8, 0]); for (const s of [-1, 1]) for (const x of [-0.75, 0.75]) m.sig.box(K.lamp, 0.26, 0.09, 0.04, [x, 1.62, s * 1.52]);
  m.rimBox = [2.7, 3.7];
  return (v, p) => v.topple(p.broke, 1.08, 1.52);
};

// ───────────────────────── Máy và đồ gỗ thép mới ─────────────────────────

/** Bệ thép có bu lông bốn góc. */
const pad = (b: Bench, w: number, d: number, h = 0.09) => { b.box('rust', w, h, d, [0, h / 2, 0], undefined, { bevel: 0.02 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.f.cyl('iron', 0.03, 0.03, 0.04, [x * (w / 2 - 0.08), h + 0.02, z * (d / 2 - 0.08)], undefined, 6); };

const post: Draw = (m) => {
  pad(m, 0.94, 0.66, 0.12); m.clock = [0, 2.95, 0];
  for (const x of [-0.27, 0.27]) {
    m.cyl('iron', 0.115, 0.095, 2.4, [x, 1.32, 0], undefined, 8, { tint: 0xd8c4b4 }); m.cyl('red', 0.135, 0.11, 0.12, [x, 2.52, 0], undefined, 8); m.cyl('rust', 0.17, 0.13, 0.16, [x, 0.2, 0], undefined, 8);
    for (const y of [0.62, 0.94]) m.f.cyl('yellow', 0.121, 0.121, 0.16, [x, y, 0], undefined, 8, { open: true }); m.f.cyl('cable', 0.119, 0.119, 0.16, [x, 0.78, 0], undefined, 8, { open: true, tint: 0x505050 });
    m.sig.band(K.lamp, 0.112, 0.09, [x, 2.3, 0], 8); for (const y of [1.3, 1.86]) m.f.ring('iron', 0.13, 0.04, [x, y, 0], [H, 0, (x > 0 ? 1 : -1) * 0.12], 8, 3, { tint: 0xc09a84 });
  }
  m.box('rust', 0.5, 0.1, 0.1, [0, 2.08, 0]); m.chain('iron', [-0.27, 1.86, 0.14], [0.27, 1.32, 0.14], 0.31, 0.05, { tint: 0xffe6d6 }); m.chain('iron', [0.27, 1.86, 0.14], [-0.27, 1.32, 0.19], 0.31, 0.05, { tint: 0xe0c8b8 }); m.chain('iron', [0.27, 1.3, 0.15], [0.36, 0.14, 0.26], 0.31, 0, { tint: 0xe0c8b8 });
  return (v, p) => { v.topple(p.broke, 0.47, 1.59); v.body.rotation.x = p.done * 0.09; };
};
const cover: Draw = (m) => {
  m.f.cyl('rust', 1.1, 1.06, 0.06, [0, 0.03, 0], undefined, 20); m.f.cyl('coal', 0.93, 0.93, 0.01, [0, 0.062, 0], undefined, 20, { tint: 0x303030 }); m.f.cyl('coal', 0.7, 0.7, 0.01, [0, 0.064, 0], undefined, 14, { tint: 0x0c0c0c }); m.sig.ring(K.lamp, 0.76, 0.84, [0, 0.072, 0], [-H, 0, 0], 16, 0.8);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5; m.f.box('iron', 0.16, 0.05, 0.12, [Math.sin(a) * 1.02, 0.08, Math.cos(a) * 1.02], [0, a, 0]); }
  m.part([0, 0.075, -0.92], (b) => {
    b.f.cyl('iron', 0.93, 0.93, 0.05, [0, 0, 0.92], undefined, 20, { tint: 0xb8b0a8 }); b.f.ring('iron', 0.8, 0.028, [0, 0.025, 0.92], [H, 0, 0], 20, 3); b.f.ring('rust', 0.42, 0.024, [0, 0.025, 0.92], [H, 0, 0], 14, 3);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.f.box(i % 3 ? 'iron' : 'yellow', 0.07, 0.03, 0.3, [Math.sin(a) * 0.61, 0.032, 0.92 + Math.cos(a) * 0.61], [0, a, 0]); }
    for (const x of [-0.2, 0.2]) b.f.ring('brass', 0.09, 0.02, [x, 0.03, 0.92], [H, 0, 0], 8, 3, { sy: 0.6 });
  }, [0, 0, 0], false);
  return (v, p) => { const l = v.parts[0]; l.rotation.x = -0.62 * p.done - 0.1 * p.broke + p.flash * 0.05; l.rotation.y = 0.5 * p.broke; l.position.set(0.5 * p.broke, 0.075 + 0.1 * p.broke, -0.92 + 0.35 * p.broke); };
};
const lever: Draw = (m) => {
  pad(m, 0.86, 0.72); m.box('paint', 0.62, 0.46, 0.52, [0, 0.32, 0], undefined, { bevel: 0.03 }); m.f.plate('hazard', 0.6, 0.16, [0, 0.2, 0.263], undefined, [0, 0, 1, 0.27]); m.f.plate('danger', 0.2, 0.2, [0.16, 0.42, 0.263]);
  for (const x of [-0.09, 0.09]) m.f.ring('yellow', 0.26, 0.026, [x, 0.55, 0], [0, H, 0], 10, 4, { arc: Math.PI }); m.f.cyl('iron', 0.07, 0.07, 0.3, [0, 0.55, 0], [0, 0, H], 8); m.lamp([-0.17, 0.44, 0.3], 0.065, [H, 0, 0]); m.lamp([0.36, 0.62, -0.16], 0.075);
  m.box('teal', 0.12, 0.4, 0.36, [-0.37, 0.3, 0], undefined, { bevel: 0.02 }); m.rod('cable', [-0.37, 0.12, -0.18], [-0.4, 0.03, -0.42], 0.03);
  m.part([0, 0.55, 0], (b) => { b.rod('iron', [0, 0, 0], [0, 0.62, 0], 0.036, 7); b.cyl('red', 0.055, 0.045, 0.24, [0, 0.66, 0], undefined, 8, { size: 0.5, hull: true }); b.f.lump('red', [0, 0.8, 0], [0.085, 0.085, 0.085]); b.f.box('iron', 0.09, 0.2, 0.07, [0, 0.06, 0]); }, [-0.62, 0, 0]);
  return (v, p) => { lean(v, p, 0.12); v.parts[0].rotation.x = -0.62 + 1.24 * p.done + (p.use ? 0.4 + Math.sin(p.t * 9) * 0.05 : 0) - p.broke * 0.5; v.parts[0].rotation.z = p.broke * 0.6; };
};
const plate: Draw = (m) => {
  m.f.cyl('rust', 1.2, 1.14, 0.07, [0, 0.035, 0], [0, Math.PI / 8, 0], 8); m.rimY = 0.1; m.rimR = 1.22;
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; m.f.plate('hazard', 0.84, 0.2, [Math.sin(a) * 0.98, 0.073, Math.cos(a) * 0.98], [-H, 0, a], [0, 0.05 + (i % 3) * 0.3, 1, 0.3 + (i % 3) * 0.3]); m.f.cyl('iron', 0.035, 0.035, 0.04, [Math.sin(a + 0.39) * 1.06, 0.085, Math.cos(a + 0.39) * 1.06], undefined, 6); }
  m.part([0, 0.075, 0], (b) => {
    b.f.cyl('iron', 0.86, 0.82, 0.07, [0, 0.01, 0], [0, Math.PI / 8, 0], 8, { tint: 0xd0d4d8 }); for (let i = -3; i <= 3; i++) b.f.box('iron', 0.045, 0.02, 1.4 - Math.abs(i) * 0.14, [i * 0.21, 0.052, 0], undefined, { tint: 0xa0a4a8 });
    // Dấu hai bàn chân: chỗ đứng lên
    for (const x of [-0.2, 0.2]) { b.sig.geo(K.lamp, new THREE.CircleGeometry(0.12, 10), [x, 0.068, -0.12], [-H, 0, 0], [0.9, 1.5, 1]); b.sig.geo(K.lamp, new THREE.CircleGeometry(0.09, 8), [x, 0.068, 0.24], [-H, 0, 0]); }
  }, [0, 0, 0], false);
  return (v, p) => { v.parts[0].position.y = 0.075 - 0.05 * Math.max(p.done, p.held); v.parts[0].rotation.z = p.broke * 0.1; v.parts[0].rotation.x = p.broke * -0.07; };
};
const grid: Draw = (m) => {
  const h = 1.3; m.rimBox = [2.84, 2.84]; m.rimY = 0.06;
  const mesh = (b: Bench, k: number) => { for (let i = 0; i < 8; i++) { const u = -h + 0.16 + (i * (h * 2 - 0.32)) / 7, w = () => (hash(i, 3, 5) - 0.5) * k; b.f.box('iron', 0.055, 0.045, h * 2, [u, 0.055 + Math.abs(w()) * 0.6, 0], [w() * 0.25, w() * 0.8, 0], { tint: 0xc8ccd0 }); b.f.box('iron', h * 2, 0.045, 0.055, [0, 0.085 + Math.abs(w()) * 0.5, u], [0, w() * -0.7, w() * 0.25], { tint: 0xa89c94 }); } };
  const frame = (b: Bench) => { for (const s of [-1, 1]) { b.f.box('hazard', h * 2 + 0.16, 0.09, 0.13, [0, 0.045, s * h], undefined, { size: 0.9 }); b.f.box('hazard', 0.13, 0.09, h * 2 - 0.1, [s * h, 0.045, 0], undefined, { size: 0.9 }); for (const x of [-1, 1]) { b.f.box('rust', 0.3, 0.1, 0.3, [x * h, 0.05, s * h], undefined, { bevel: 0.02 }); b.f.cyl('brass', 0.07, 0.05, 0.1, [x * h, 0.13, s * h], undefined, 6); } } };
  frame(m); mesh(m, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) m.sig.ball(K.lamp, 0.075, [x * h, 0.2, z * h]);
  for (let q = 0; q < 4; q++) { const pts: P3[] = Array.from({ length: 9 }, (_, i) => { const u = -h + (i * h * 2) / 8, w = i % 8 ? (hash(i, q, 2) - 0.5) * 0.42 : 0; return q % 2 ? [u, 0.125, (q - 2) * 0.62 + w] : [(q - 1) * 0.62 + w, 0.125, u]; }); m.sig.line(K.heat, pts, 0.045, [0, 1, 0], 0, 0.9); }
  m.smashed((b) => { frame(b); mesh(b, 1); });
  return (v, p) => { const live = p.state === 'off' || p.broke > 0.5 ? 0 : p.done > 0.5 ? 1.6 : 1.1 + Math.sin(p.t * 23) * 0.4; v.heat(0x58d8ff, live, 1, 1); };
};
const padlock: Draw = (m) => {
  m.aim = [0, 0.78, 0.1]; m.aimR = 0.5; m.foot = 0.85;
  for (const x of [-0.44, 0.44]) { m.box('rust', 0.13, 1.46, 0.15, [x, 0.75, 0], undefined, { bevel: 0.02 }); m.box('rust', 0.26, 0.08, 0.42, [x, 0.04, 0], undefined, { bevel: 0.015 }); m.f.plate('hazard', 0.13, 0.3, [x, 0.42, 0.077], undefined, [0, 0, 0.35, 0.8]); }
  m.cyl('iron', 0.05, 0.05, 1.04, [0, 1.36, 0], [0, 0, H], 8); m.chain('iron', [-0.4, 1.28, 0.03], [-0.4, 0.2, 0.12], 0.17, 0, { tint: 0xc0a898 });
  m.part([0, 1.36, 0], (b) => {
    b.box('brass', 0.6, 0.52, 0.27, [0, -0.6, 0], undefined, { bevel: 0.055, size: 0.8 }); b.f.box('brass', 0.64, 0.07, 0.3, [0, -0.38, 0], undefined, { bevel: 0.015, tint: 0xd8b070 }); b.f.box('brass', 0.64, 0.07, 0.3, [0, -0.82, 0], undefined, { bevel: 0.015, tint: 0xd8b070 });
    b.f.ring('iron', 0.19, 0.045, [0, -0.14, 0], undefined, 9, 5, { arc: Math.PI, tint: 0xe0e4e8 }); for (const x of [-0.19, 0.19]) { b.f.cyl('iron', 0.045, 0.045, 0.24, [x, -0.26, 0], undefined, 6); b.hull.box(0.1, 0.4, 0.1, [x, -0.2, 0]); }
    b.f.cyl('coal', 0.075, 0.075, 0.02, [0, -0.56, 0.14], [H, 0, 0], 10); b.f.box('coal', 0.055, 0.15, 0.02, [0, -0.66, 0.14]); b.sig.ring(K.lamp, 0.105, 0.14, [0, -0.6, 0.15], undefined, 12); for (const s of [-1, 1]) b.sig.box(K.lamp, 0.42, 0.028, 0.02, [0, -0.6 + s * 0.175, 0.14]);
    b.sig.line(K.crack, [[-0.24, -0.4, 0.143], [-0.12, -0.48, 0.143], [-0.16, -0.62, 0.143], [-0.02, -0.72, 0.143]], 0.035, [0, 0, 1], 0.12, 0.5); b.sig.line(K.crack, [[0.26, -0.8, 0.143], [0.14, -0.7, 0.143], [0.19, -0.55, 0.143], [0.07, -0.44, 0.143]], 0.035, [0, 0, 1], 0.45, 0.9);
  });
  return (v, p) => { const l = v.parts[0], k = Math.max(p.done, p.broke), sw = p.state === 'ready' ? Math.sin(p.t * 2.2) * 0.05 + p.flash * 0.2 * Math.sin(p.t * 40) : 0; l.position.set(0.12 * k, 1.36 - 1.16 * k * k, 0.34 * k); l.rotation.set(-1.5 * k, 0, sw + 0.35 * k); };
};
const brace: Draw = (m) => {
  m.aim = [0, 0.95, 0.1]; m.aimR = 0.42;
  for (const x of [-0.52, 0.52]) { m.box('rust', 0.16, 1.74, 0.2, [x, 0.9, 0], undefined, { bevel: 0.025 }); m.box('rust', 0.34, 0.07, 0.46, [x, 0.035, 0], undefined, { bevel: 0.015 }); for (const y of [0.3, 1.6]) { m.f.box('iron', 0.24, 0.24, 0.05, [x * 0.93, y, 0.11], undefined, { bevel: 0.012 }); m.f.cyl('brass', 0.035, 0.035, 0.05, [x * 0.93, y, 0.15], [H, 0, 0], 6); } }
  m.box('yellow', 0.15, 1.72, 0.1, [0, 0.95, -0.03], [0, 0, 0.64], { bevel: 0.025 }); for (const y of [-0.45, 0.45]) m.f.box('cable', 0.156, 0.13, 0.106, [-Math.sin(0.64) * y, 0.95 + Math.cos(0.64) * y, -0.03], [0, 0, 0.64], { tint: 0x404040 });
  m.sig.ring(K.lamp, 0.15, 0.2, [0, 0.95, 0.135], undefined, 12); m.box('iron', 1.16, 0.1, 0.14, [0, 1.76, 0]);
  m.part([0, 0.95, 0.07], (b) => { b.box('yellow', 0.15, 1.72, 0.09, [0, 0, 0], [0, 0, -0.64], { bevel: 0.025 }); for (const y of [-0.45, 0.45]) b.f.box('cable', 0.156, 0.13, 0.096, [Math.sin(0.64) * y, Math.cos(0.64) * y, 0], [0, 0, -0.64], { tint: 0x404040 }); b.f.cyl('iron', 0.14, 0.14, 0.05, [0, 0, 0.06], [H, 0, 0], 6); b.f.cyl('red', 0.075, 0.06, 0.09, [0, 0, 0.1], [H, 0, 0], 8); });
  return (v, p) => { v.topple(p.broke, 0.69, 1.61); const q = v.parts[0]; q.rotation.z = 0.5 * p.done; q.rotation.x = 0.18 * p.done; q.position.z = 0.07 + 0.12 * p.done; };
};
const lamp: Draw = (m) => {
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + Math.PI, x = Math.sin(a) * 0.5, z = Math.cos(a) * 0.5; m.f.rod('yellow', [0, 1.24, 0], [x, 0.03, z], 0.038, 6); m.hull.rod([0, 1.24, 0], [x, 0.03, z], 0.04); m.f.cyl('iron', 0.07, 0.05, 0.04, [x, 0.02, z], undefined, 6); m.rod('iron', [x * 0.5, 0.64, z * 0.5], [Math.sin(a + 2.094) * 0.25, 0.64, Math.cos(a + 2.094) * 0.25], 0.018, 4); }
  m.f.cyl('iron', 0.1, 0.08, 0.2, [0, 1.26, 0], undefined, 8); m.box('teal', 0.34, 0.26, 0.24, [0.28, 0.14, 0.32], [0, 0.4, 0], { bevel: 0.02 }); m.f.cyl('red', 0.03, 0.03, 0.14, [0.28, 0.33, 0.32], [0.5, 0, 0], 6, { size: 0.4 }); m.rod('cable', [0.24, 0.2, 0.2], [0.03, 1.2, -0.05], 0.022, 5); m.lamp([0.2, 0.32, 0.4], 0.05);
  for (const x of [-0.42, 0.42]) m.box('iron', 0.05, 0.42, 0.09, [x, 1.5, 0], undefined, { bevel: 0.01, hull: false }); m.f.box('iron', 0.88, 0.06, 0.09, [0, 1.32, 0]);
  m.part([0, 1.58, 0], (b) => {
    b.cyl('yellow', 0.36, 0.36, 0.24, [0, 0, 0.12], [H, 0, 0], 12); b.cyl('yellow', 0.18, 0.36, 0.26, [0, 0, -0.13], [H, 0, 0], 12); b.f.ring('iron', 0.355, 0.045, [0, 0, 0.25], undefined, 12, 4); b.f.cyl('iron', 0.14, 0.16, 0.08, [0, 0, -0.29], [H, 0, 0], 8); for (let i = 0; i < 3; i++) b.f.ring('iron', 0.3 - i * 0.055, 0.018, [0, 0, -0.06 - i * 0.07], undefined, 10, 3);
    b.f.cyl('coal', 0.33, 0.33, 0.012, [0, 0, 0.243], [H, 0, 0], 12); b.sig.geo(K.heat, new THREE.CircleGeometry(0.31, 16), [0, 0, 0.256]); for (const x of [-0.12, 0.12]) b.f.box('iron', 0.022, 0.62, 0.022, [x, 0, 0.29]); b.f.box('iron', 0.62, 0.022, 0.022, [0, 0, 0.29]); b.f.cyl('iron', 0.05, 0.05, 0.92, [0, 0, 0], [0, 0, H], 8);
  }, [0.55, 0, 0]);
  { const n = 16, L = 7, R0 = 0.32, R1 = 1.5, P = (i: number, f: number): P3 => { const a = (i / n) * Math.PI * 2, r = R0 + (R1 - R0) * f; return [Math.sin(a) * r, 1.58 + Math.cos(a) * r - f * 0.35, 0.26 + f * L]; }; for (let i = 0; i < n; i++) m.haze.quad(P(i, 0), P(i + 1, 0), P(i + 1, 0.45), P(i, 0.45), [0.42, 0.42, 0.12, 0.12]).quad(P(i, 0.45), P(i + 1, 0.45), P(i + 1, 1), P(i, 1), [0.12, 0.12, 0, 0]); }
  return (v, p) => { v.topple(p.broke, 0.45, 1.56); const on = p.done * (1 - p.broke); v.parts[0].rotation.x = 0.55 * (1 - Math.max(p.done, p.broke)) + (p.use ? -0.25 : 0); v.heat(0xffe2a8, 0.05 + on * 3.2 + (p.use ? 0.6 + Math.sin(p.t * 40) * 0.4 : p.state === 'ready' ? 0.18 : 0)); v.veil(0xffdca0, on * 0.55); };
};
const lamppost: Draw = (m) => {
  m.cyl('rust', 0.32, 0.27, 0.22, [0, 0.11, 0], undefined, 8); m.cyl('teal', 0.17, 0.12, 0.5, [0, 0.46, 0], undefined, 8); m.cyl('teal', 0.085, 0.06, 2.9, [0, 2.12, 0], undefined, 8); for (const y of [0.72, 1.5, 3.1]) m.f.cyl('brass', 0.12 - y * 0.012, 0.12 - y * 0.012, 0.08, [0, y, 0], undefined, 8); m.f.plate('danger', 0.24, 0.24, [0, 1.95, 0.085]); m.f.box('iron', 0.26, 0.26, 0.02, [0, 1.95, 0.073]);
  // Tay ngang có móc cho dây quấn, đèn lồng sắt trên đỉnh
  m.box('iron', 0.92, 0.07, 0.07, [0, 3.24, 0], undefined, { hull: true }); for (const s of [-1, 1]) { m.f.ring('iron', 0.09, 0.022, [s * 0.42, 3.13, 0], undefined, 8, 4); m.f.rod('iron', [s * 0.08, 3.0, 0], [s * 0.34, 3.22, 0], 0.02, 5); }
  m.cyl('iron', 0.12, 0.17, 0.12, [0, 3.56, 0], undefined, 6); m.cyl('iron', 0.24, 0.05, 0.2, [0, 4.06, 0], undefined, 6); m.f.cyl('brass', 0.03, 0.01, 0.12, [0, 4.2, 0], undefined, 5); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; m.f.rod('iron', [Math.sin(a) * 0.17, 3.6, Math.cos(a) * 0.17], [Math.sin(a) * 0.2, 3.98, Math.cos(a) * 0.2], 0.014, 4); } m.hull.cyl(0.18, 0.21, 0.4, [0, 3.78, 0], undefined, 6);
  m.sig.geo(K.lamp, new THREE.CylinderGeometry(0.15, 0.12, 0.32, 6), [0, 3.78, 0]); m.sig.band(K.lamp, 0.105, 0.09, [0, 1.36, 0], 8);
  return (v, p) => { v.topple(p.broke, 0.32, 1.51); v.body.rotation.x = 0.1 * p.done; };
};

const railswitch: Draw = (m) => {
  for (const z of [-0.26, 0.26]) m.box('wood', 1.06, 0.12, 0.22, [0, 0.06, z], undefined, { size: 0.6 }); m.box('iron', 0.09, 0.13, 0.94, [-0.42, 0.185, 0], undefined, { tint: 0xc0a898 }); m.f.box('iron', 0.17, 0.03, 0.94, [-0.42, 0.135, 0]); m.f.rod('iron', [-0.42, 0.16, 0], [0, 0.18, 0], 0.03, 6);
  m.box('rust', 0.4, 0.26, 0.4, [0.08, 0.25, 0], undefined, { bevel: 0.03 }); m.f.cyl('iron', 0.09, 0.07, 0.14, [0.08, 0.45, 0], undefined, 8); m.lamp([0.36, 0.24, 0.26], 0.06);
  m.part([0.08, 0.45, 0], (b) => {
    b.cyl('iron', 0.032, 0.03, 0.8, [0, 0.4, 0], undefined, 7, { hull: true }); b.f.cyl('iron', 0.31, 0.31, 0.02, [0, 0.79, -0.004], [H, 0, 0], 16); b.cyl('red', 0.29, 0.29, 0.03, [0, 0.79, 0], [H, 0, 0], 16, { size: 0.7 }); b.f.box('yellow', 0.46, 0.1, 0.04, [0, 0.79, 0]);
    // Tay gạt ngang có quả tạ, quay cùng cột
    b.f.rod('iron', [0, 0.06, 0], [0.44, 0.16, 0], 0.028, 6); b.f.cyl('iron', 0.1, 0.1, 0.1, [0.36, 0.13, 0], [0, 0, H], 10); b.f.cyl('red', 0.035, 0.035, 0.16, [0.5, 0.18, 0], [0, 0, H - 0.22], 7, { size: 0.4 }); b.sig.ring(K.lamp, 0.235, 0.275, [0, 0.79, 0.022], undefined, 16); b.sig.ring(K.lamp, 0.235, 0.275, [0, 0.79, -0.022], undefined, 16);
  });
  return (v, p) => { v.topple(p.broke, 0.53, 1.66); v.parts[0].rotation.y = Math.PI * p.broke - 1.57 * p.done - (p.use ? 0.4 + Math.sin(p.t * 8) * 0.06 : 0); };
};
const brake: Draw = (m) => {
  pad(m, 1.12, 1.0); m.clock = [0, 2.0, 0];
  for (const x of [-0.34, 0.34]) { for (const k of [-1, 1]) m.box('yellow', 0.09, 0.78, 0.12, [x, 0.44, k * 0.2], [k * -0.42, 0, 0], { bevel: 0.015 }); m.f.cyl('iron', 0.1, 0.1, 0.12, [x, 0.72, 0], [0, 0, H], 10); }
  m.cyl('iron', 0.42, 0.42, 0.3, [0, 0.72, 0], [0, 0, H], 14); for (const x of [-0.17, 0.17]) m.f.cyl('rust', 0.46, 0.46, 0.04, [x, 0.72, 0], [0, 0, H], 14); m.f.ring('red', 0.45, 0.05, [0, 0.72, -0.02], [0, H, 0], 9, 3, { arc: Math.PI * 0.9 }); m.box('teal', 0.26, 0.34, 0.5, [-0.5, 0.26, -0.12], undefined, { bevel: 0.02 }); m.lamp([-0.5, 0.52, -0.12], 0.075);
  m.part([0.46, 0.36, 0], (b) => { b.box('iron', 0.06, 0.62, 0.1, [0, 0.3, 0], undefined, { bevel: 0.012, hull: true }); b.f.cyl('iron', 0.09, 0.09, 0.08, [0, 0, 0], [0, 0, H], 8); b.cyl('red', 0.042, 0.042, 0.5, [0, 0.86, 0], undefined, 8, { size: 0.5, hull: true }); b.f.cyl('iron', 0.055, 0.055, 0.03, [0, 1.12, 0], undefined, 6); b.f.cyl('iron', 0.055, 0.055, 0.03, [0, 0.62, 0], undefined, 6); }, [-0.45, 0, 0]);
  m.part([0, 0.12, 0.52], (b) => {
    b.f.box('hazard', 1.06, 0.96, 0.07, [0, 0.52, 0], undefined, { bevel: 0.02 }); for (const y of [0.08, 0.96]) b.f.box('rust', 1.12, 0.09, 0.1, [0, y, 0.01], undefined, { bevel: 0.015 }); for (const x of [-0.5, 0.5]) for (const y of [0.08, 0.96]) b.f.cyl('iron', 0.03, 0.03, 0.05, [x, y, 0.07], [H, 0, 0], 5); b.f.plate('danger', 0.34, 0.34, [0, 0.54, 0.04]);
    b.sig.line(K.crack, [[-0.46, 0.9, 0.045], [-0.3, 0.7, 0.045], [-0.36, 0.5, 0.045], [-0.2, 0.3, 0.045]], 0.05, [0, 0, 1], 0.1, 0.5); b.sig.line(K.crack, [[0.45, 0.2, 0.045], [0.28, 0.4, 0.045], [0.34, 0.62, 0.045], [0.2, 0.86, 0.045]], 0.05, [0, 0, 1], 0.4, 0.9);
  });
  return (v, p) => { lean(v, p, 0.1); const s = v.parts[1]; s.visible = p.act !== 'use' && p.state !== 'done' && p.state !== 'broken'; s.rotation.x = p.flash * 0.12; v.parts[0].rotation.x = -0.45 + 1.05 * p.done + (p.use ? 0.5 + Math.sin(p.t * 9) * 0.06 : 0); };
};
const heater: Draw = (m) => {
  for (const x of [-0.42, 0.42]) { m.box('rust', 0.1, 0.1, 1.1, [x, 0.1, 0], undefined, { bevel: 0.015 }); m.box('rust', 0.08, 0.5, 0.36, [x, 0.36, 0], undefined, { bevel: 0.015 }); for (const z of [-0.42, 0.42]) m.f.cyl('cable', 0.1, 0.1, 0.06, [x * 1.16, 0.1, z], [0, 0, H], 8, { tint: 0x505050 }); }
  m.cyl('yellow', 0.62, 0.62, 0.62, [0, 0.94, -0.04], [H, 0, 0], 16); m.f.cyl('cable', 0.625, 0.625, 0.07, [0, 0.94, -0.2], [H, 0, 0], 16, { open: true, tint: 0x383838 }); m.f.cyl('coal', 0.55, 0.55, 0.01, [0, 0.94, 0.28], [H, 0, 0], 16, { tint: 0x404048 }); m.f.ring('iron', 0.6, 0.055, [0, 0.94, 0.34], undefined, 16, 4); m.f.cyl('iron', 0.3, 0.34, 0.12, [0, 0.94, -0.4], [H, 0, 0], 10);
  m.f.ring('iron', 0.36, 0.014, [0, 0.94, 0.44], undefined, 12, 3); for (let i = 0; i < 4; i++) m.f.box('iron', 1.16, 0.03, 0.03, [0, 0.94, 0.42], [0, 0, (i * Math.PI) / 4]); m.f.cyl('iron', 0.1, 0.1, 0.06, [0, 0.94, 0.43], [H, 0, 0], 8);
  m.box('teal', 0.2, 0.34, 0.3, [0.72, 0.86, -0.06], undefined, { bevel: 0.02 }); m.f.cyl('red', 0.03, 0.03, 0.16, [0.74, 1.08, 0], [0.6, 0, 0], 6, { size: 0.4 }); m.lamp([0, 1.62, -0.04], 0.075);
  m.sig.ring(K.heat, 0.42, 0.47, [0, 0.94, 0.375], undefined, 16); m.sig.ring(K.heat, 0.25, 0.3, [0, 0.94, 0.375], undefined, 12);
  m.part([0, 0.94, 0.32], (b) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; b.f.box('iron', 0.2, 0.4, 0.02, [Math.sin(a) * 0.3, Math.cos(a) * 0.3, 0], [0.35 * Math.cos(a), 0.35 * Math.sin(a), -a], { tint: 0xd8dce0 }); } }, [0, 0, 0], false);
  return (v, p) => { lean(v, p, 0.2); const on = p.done * (1 - p.broke); v.parts[0].rotation.z = on > 0.02 ? -p.t * 17 : v.spin * -1.5; v.heat(0xff5a1c, 0.12 + on * 2.6 + (p.use ? 0.7 : 0)); };
};
const hook: Draw = (m) => {
  // Boss khỉ quăng xích vắt qua đà ngang gầm cầu băng tải: vòng xích ôm đà, dây thả xuống, khối móc nặng đung đưa ở cuối
  const TOP = BRIDGE - 0.16, HANG = 5.55, LONG = TOP - HANG;
  m.aim = [0, 4.75, 0]; m.aimR = 0.62; m.push = 0.6;
  m.part([0, 5.55, 0], (b) => {
    b.box('hazard', 0.46, 0.42, 0.3, [0, -0.18, 0], undefined, { bevel: 0.04, size: 0.7 }); for (const z of [-0.19, 0.19]) b.f.cyl('iron', 0.17, 0.17, 0.05, [0, -0.16, z], [H, 0, 0], 12); b.f.cyl('iron', 0.09, 0.06, 0.22, [0, -0.48, 0], undefined, 8); b.f.ring('iron', 0.1, 0.035, [0, 0.06, 0], undefined, 8, 4);
    b.f.ring('iron', 0.28, 0.085, [0, -0.84, 0], undefined, 12, 6, { arc: Math.PI * 1.42, from: Math.PI * 0.98, tint: 0xd8c8bc }); b.f.cyl('iron', 0.085, 0.01, 0.2, [0.2, -0.56, 0], [0, 0, 0.72], 6, { tint: 0xd8c8bc }); b.f.rod('iron', [0, -0.52, 0], [-0.27, -0.84, 0], 0.075, 6, { tint: 0xd8c8bc });
    b.hull.add(new THREE.TorusGeometry(0.28, 0.09, 5, 12, Math.PI * 1.42), [0, -0.84, 0], [0, 0, Math.PI * 0.98]); b.sig.box(K.lamp, 0.48, 0.05, 0.32, [0, -0.01, 0]); b.sig.box(K.lamp, 0.48, 0.05, 0.32, [0, -0.36, 0]);
    b.sig.line(K.crack, [[-0.2, -0.02, 0.155], [-0.05, -0.14, 0.155], [-0.12, -0.26, 0.155], [0.06, -0.36, 0.155]], 0.045, [0, 0, 1], 0.1, 0.8);
  });
  m.part([0, TOP, 0], (b) => { b.chain('iron', [0, -LONG, 0], [0, 0, 0], 0.36, 0, { tint: 0xc4a694 }); for (const [z, q] of [[-0.1, 0.3], [0.1, -0.25]]) b.f.ring('iron', 0.2, 0.05, [0, 0.14, z], [0, q, 0], 10, 4, { tint: 0xc4a694 }); b.f.cyl('iron', 0.09, 0.09, 0.3, [0, -0.06, 0], [H, 0, 0], 8); }, [0, 0, 0], false);
  return (v, p) => {
    const h = v.parts[0], c = v.parts[1], k = Math.max(p.done, p.broke), s = Math.min(999, p.made) - 0.8, drop = Math.min(1, Math.max(0, s / 0.42)), L = Math.max(0.05, drop * drop + (s > 0.42 ? 0.05 * Math.sin((s - 0.42) * 15) * Math.exp(-(s - 0.42) * 5) : 0)) * LONG;
    // Vừa quăng xong thì văng mạnh, tắt dần; yên rồi chỉ còn đu đưa nhẹ
    const a = (1 - k) * (0.012 * Math.sin(p.t * 0.9) + (s < 9 ? 0.24 * Math.sin(Math.max(0, s) * 2.9) * Math.exp(-Math.max(0, s) * 0.55) : 0)), sw = (1 - k) * (0.05 + p.flash * 0.1);
    v.body.visible = s > 0; c.scale.y = L / LONG; c.rotation.z = a; h.position.set(Math.sin(a) * L * (1 - k), TOP - Math.cos(a) * L - 5.25 * k * k, 0); h.rotation.set(-1.45 * k, 0.6 * k, a + Math.sin(p.t * 1.3) * sw);
  };
};
const belt: Draw = (m) => {
  m.rimBox = [3.3, 1.7]; const L = 1.5, W = 0.56;
  for (const s of [-1, 1]) { m.f.box('hazard', L * 2, 0.17, 0.1, [0, 0.36, s * (W + 0.07)], undefined, { bevel: 0.015, size: 0.9 }); m.f.cyl('iron', 0.14, 0.14, W * 2, [s * (L - 0.02), 0.36, 0], [H, 0, 0], 10); for (const x of [-1.05, 1.05]) { m.f.box('rust', 0.12, 0.3, 0.12, [x, 0.15, s * (W + 0.06)]); m.f.box('rust', 0.26, 0.04, 0.24, [x, 0.02, s * (W + 0.06)]); } m.f.box('iron', L * 2, 0.02, 0.05, [0, 0.455, s * (W + 0.07)]); }
  m.f.box('cable', L * 2 - 0.02, 0.05, W * 2, [0, 0.475, 0], undefined, { tint: 0x4a4744, size: 0.8 }); m.f.box('cable', L * 2 - 0.1, 0.03, W * 2, [0, 0.24, 0], undefined, { tint: 0x35322f }); for (const x of [-0.75, 0, 0.75]) m.f.cyl('iron', 0.07, 0.07, W * 2 + 0.1, [x, 0.38, 0], [H, 0, 0], 6);
  for (let i = 0; i < 6; i++) { const x = -1.2 + i * 0.48; for (const s of [-1, 1]) m.sig.quad(K.heat, [x, 0.505, s * 0.4], [x + 0.13, 0.505, s * 0.4], [x + 0.37, 0.505, 0], [x + 0.24, 0.505, 0], i / 12); }
  for (let i = 0; i < 7; i++) m.f.lump('coal', [-1.25 + hash(i, 4) * 2.5, 0.53, (hash(i, 5) - 0.5) * 0.9], [0.09 + hash(i, 6) * 0.05, 0.07, 0.09], [hash(i, 1) * 6, 0, 0]); m.lamp([1.2, 0.56, W + 0.1], 0.06); m.lamp([-1.2, 0.56, W + 0.1], 0.06);
  return (v, p) => { v.body.rotation.z = 0.13 * p.broke; v.body.position.y = 0.05 * p.broke; v.heat(p.done > 0.5 ? 0x4ade6a : 0xffb224, p.state === 'ready' ? 1.5 : p.done > 0.5 ? 1.2 : p.state === 'held' ? 1.6 : 0.03, 1, p.done > 0.5 ? 0 : 1); };
};
const crackbox: Draw = (m) => {
  const s = 1.56, h = 1.5; m.rimBox = [2.15, 2.15]; m.clock = [0, 2.05, 0];
  m.box('wood', s - 0.08, h - 0.08, s - 0.08, [0, h / 2, 0], undefined, { size: 0.8 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box('rust', 0.13, h, 0.13, [x * (s / 2 - 0.055), h / 2, z * (s / 2 - 0.055)], undefined, { hull: true });
  for (const y of [0.06, h - 0.06]) for (const k of [-1, 1]) { m.f.box('rust', s - 0.2, 0.12, 0.13, [0, y, k * (s / 2 - 0.055)]); m.f.box('rust', 0.13, 0.12, s - 0.2, [k * (s / 2 - 0.055), y, 0]); }
  for (let i = 0; i < 4; i++) { const a = i * H, S = Math.sin(a), C = Math.cos(a), at = (u: number, y: number, o: number): P3 => [S * (s / 2 - 0.03 + o) + C * u, y, C * (s / 2 - 0.03 + o) - S * u], sw = i % 2 ? -1 : 1; m.f.box('iron', 0.11, 1.75, 0.03, at(0, h / 2, 0), [0, a, sw * 0.8], { tint: 0xb09a8c }); m.f.plate('danger', 0.36, 0.36, at(0, h / 2, 0.02), [0, a, 0]);
    // Vết nứt có sẵn màu đen, sáng lên khi đã trúng tảng đầu
    const cr = [[-0.66, 1.3], [-0.44, 1.12], [-0.5, 0.9], [-0.26, 0.74], [-0.34, 0.46], [-0.1, 0.2]].map(([u, y]) => at(u * sw, y, 0.012)), cr2 = [[0.66, 0.24], [0.42, 0.42], [0.5, 0.66], [0.3, 0.86], [0.38, 1.2]].map(([u, y]) => at(u * sw, y, 0.012)); for (const [q, t] of [[cr, 0], [cr2, 0.35]] as const) { m.scar(q.map(([x, y, z]): P3 => [x - S * 0.009, y, z - C * 0.009]), 0.11, [S, 0, C]); m.sig.line(K.crack, q, 0.05, [S, 0, C], t, t + 0.5); } }
  m.f.box('iron', 0.5, 0.05, 0.5, [0, h + 0.015, 0]); m.lamp([0, h + 0.1, 0], 0.085);
  m.smashed((b) => { b.f.box('wood', s - 0.1, 0.1, s - 0.1, [0, 0.05, 0]); for (let i = 0; i < 13; i++) { const a = hash(i, 1) * 6.28, r = 0.25 + hash(i, 2) * 0.75; b.f.box(i % 4 === 3 ? 'rust' : 'wood', 0.2, 0.05, 0.8 + hash(i, 3) * 0.6, [Math.sin(a) * r, 0.12 + hash(i, 4) * 0.3, Math.cos(a) * r], [(hash(i, 5) - 0.5) * 0.9, hash(i, 6) * 6.28, (hash(i, 7) - 0.5) * 0.6], { size: 0.7 }); } for (const x of [-1, 1]) b.f.box('rust', 0.13, 0.5 + x * 0.15, 0.13, [x * 0.72, 0.28, -0.72], [0.1, 0, x * -0.12]); for (let i = 0; i < 9; i++) b.f.lump('coal', [(hash(i, 8) - 0.5) * 1.3, 0.14, (hash(i, 9) - 0.5) * 1.3], [0.14, 0.12, 0.14], [i, 0, 0], { tint: 0xd8dce4 }); b.sig.ball(K.lamp, 0.085, [0.4, 0.3, 0.55]); }, 'both');
  // Boss khỉ giật thùng khỏi cầu băng tải: rơi thẳng xuống, nảy một cái rồi nằm im
  return (v, p) => { const u = Math.min(1, Math.max(0, (p.made - 0.35) / 0.6)), q = p.made - 0.95, hop = q > 0 && q < 0.26 ? 0.16 * Math.sin((q / 0.26) * Math.PI) : 0; v.body.visible = p.made > 0.35; v.body.position.y = (BRIDGE - 1.7) * (1 - u * u) + hop; v.body.rotation.x = 0.42 * (1 - u) + hop * 0.3; v.body.rotation.z = -0.3 * (1 - u); };
};
const scale: Draw = (m) => {
  m.box('rust', 1.26, 0.07, 1.16, [0, 0.035, 0], undefined, { bevel: 0.015 }); m.box('iron', 1.1, 0.07, 0.86, [0, 0.13, 0.1], undefined, { bevel: 0.02, tint: 0xd0d4d8 }); for (const s of [-1, 1]) m.f.plate('hazard', 1.08, 0.09, [0, 0.168, 0.1 + s * 0.37], [-H, 0, 0], [0, 0.1, 1, 0.19]);
  m.box('teal', 0.2, 0.94, 0.18, [0, 0.56, -0.42], undefined, { bevel: 0.025 }); m.box('teal', 0.36, 0.14, 0.28, [0, 0.14, -0.42], undefined, { bevel: 0.02 }); m.f.cyl('brass', 0.05, 0.05, 0.3, [0, 1.08, -0.4], [H, 0, 0], 8); m.lamp([0, 0.72, -0.31], 0.07, [H, 0, 0]);
  for (let i = -2; i <= 2; i++) m.f.box('brass', 0.016, i ? 0.05 : 0.09, 0.02, [Math.sin(i * 0.2) * 0.3, 0.8 + Math.cos(i * 0.2) * 0.1, -0.32], [0, 0, -i * 0.2]);
  m.part([0, 1.08, -0.34], (b) => {
    b.box('brass', 1.2, 0.06, 0.04, [0, 0.02, 0], undefined, { bevel: 0.01, hull: true }); for (let i = -4; i <= 4; i++) if (i) b.f.box('coal', 0.012, 0.03, 0.045, [i * 0.12, 0.03, 0]); b.f.cyl('iron', 0.13, 0.13, 0.12, [-0.56, -0.14, 0], undefined, 10); b.f.rod('iron', [-0.56, 0, 0], [-0.56, -0.1, 0], 0.014, 4); b.f.box('brass', 0.12, 0.13, 0.08, [0.26, 0.02, 0], undefined, { bevel: 0.015, tint: 0xd8b070 });
    b.f.rod('iron', [0.56, 0.02, 0], [0.64, 0.02, 0.24], 0.022, 5); b.cyl('red', 0.035, 0.035, 0.26, [0.66, 0.02, 0.34], [H, 0, 0], 8, { size: 0.5, hull: true }); b.f.box('iron', 0.02, 0.28, 0.02, [0, -0.16, 0.02]); b.sig.box(K.lamp, 0.5, 0.022, 0.05, [0, 0.062, 0]);
  }, [0, 0, 0.24]);
  return (v, p) => { v.topple(p.broke, 0.6, 0.1); v.parts[0].rotation.z = 0.24 * (1 - p.done) - (p.use ? 0.12 + Math.sin(p.t * 5) * 0.08 : 0) + Math.sin(p.t * 1.7) * 0.02 - p.broke * 1.0; };
};
const weight: Draw = (m) => {
  m.aim = [0, 2.95, 0.12]; m.aimR = 0.42; m.foot = 0.95;
  for (const x of [-0.68, 0.68]) { m.box('rust', 0.16, 3.5, 0.18, [x, 1.75, 0], undefined, { bevel: 0.025 }); m.box('rust', 0.3, 0.09, 0.7, [x, 0.045, 0], undefined, { bevel: 0.015 }); m.f.box('rust', 0.08, 0.72, 0.09, [x * 0.7, 3.26, 0], [0, 0, x > 0 ? 0.8 : -0.8]); m.f.plate('hazard', 0.16, 0.7, [x, 0.75, 0.092], undefined, [0, 0, 0.23, 1]); m.f.box('iron', 0.05, 2.9, 0.06, [x * 0.86, 1.65, 0]); }
  m.box('rust', 1.62, 0.18, 0.22, [0, 3.56, 0], undefined, { bevel: 0.03 }); m.chain('iron', [0, 3.46, 0], [0, 3.02, 0], 0.18); m.f.cyl('iron', 0.1, 0.1, 0.24, [0, 3.44, 0], [H, 0, 0], 10);
  m.part([0, 2.3, 0], (b) => {
    b.box('iron', 0.94, 0.98, 0.62, [0, 0, 0], undefined, { bevel: 0.07, tint: 0xb8b4b0 }); b.f.box('hazard', 0.96, 0.2, 0.64, [0, -0.3, 0], undefined, { size: 0.9 }); b.f.plate('plate', 0.7, 0.24, [0, 0.12, 0.314], undefined, [0, 0.28, 1, 0.5]); b.f.box('iron', 0.34, 0.16, 0.24, [0, 0.55, 0], undefined, { bevel: 0.03 }); b.f.ring('iron', 0.1, 0.034, [0, 0.72, 0], undefined, 9, 4);
    // Chốt đỏ giữ quả tạ: chỗ phải bắn
    b.f.cyl('red', 0.055, 0.055, 0.44, [0, 0.66, 0.02], [H, 0, 0], 8, { size: 0.4 }); b.sig.ring(K.lamp, 0.075, 0.12, [0, 0.66, 0.245], undefined, 10); b.sig.ring(K.lamp, 0.075, 0.12, [0, 0.66, -0.245], undefined, 10); for (const s of [-1, 1]) b.sig.box(K.lamp, 0.1, 0.1, 0.64, [s * 0.4, 0.4, 0]);
    b.sig.line(K.crack, [[-0.4, 0.42, 0.315], [-0.22, 0.24, 0.315], [-0.3, 0.02, 0.315], [-0.08, -0.16, 0.315]], 0.05, [0, 0, 1], 0.1, 0.8);
  });
  return (v, p) => { const w = v.parts[0], k = Math.max(p.done, p.broke); w.position.y = 2.3 - 1.81 * k * k; w.rotation.set(Math.sin(p.t * 1.1) * 0.03 * (1 - k), 0.12 * k, Math.sin(p.t * 0.9) * 0.03 * (1 - k) + p.broke * 0.18); };
};
const plank: Draw = (m) => {
  m.rimBox = [2.6, 2.4]; m.rimY = 0.06;
  const boards = (b: Bench, k: number) => { for (let i = 0; i < 5; i++) { const z = -0.84 + i * 0.42, c = i % 2 ? 0xffffff : 0xe8dcc0; if (k && i > 0 && i < 4) for (const s of [-1, 1]) b.f.box('yellow', 0.98, 0.07, 0.38, [s * 0.66, 0.1 + hash(i, s + 2) * 0.05, z], [0, s * 0.04, s * (0.12 + hash(i, 3) * 0.12)], { size: 0.9, tint: c }); else b.f.box('yellow', 2.36 + hash(i, 1) * 0.08, 0.07, 0.38, [0, 0.085, z], undefined, { size: 0.9, tint: c, bevel: 0.012 }); } };
  boards(m, 0); for (const x of [-0.88, 0.88]) { m.f.box('wood', 0.16, 0.05, 2.1, [x, 0.025, 0]); m.f.box('iron', 0.13, 0.022, 2.12, [x, 0.13, 0]); for (let i = 0; i < 5; i++) m.f.cyl('iron', 0.028, 0.022, 0.02, [x, 0.148, -0.84 + i * 0.42], undefined, 5); }
  // Dấu nhắm giữa tấm gỗ: dụ đao bổ vào đây
  m.sig.ring(K.lamp, 0.34, 0.42, [0, 0.128, 0], [-H, 0, 0], 4, 0.7, 0, 3); for (const s of [-1, 1]) { m.sig.box(K.lamp, 0.3, 0.012, 0.06, [s * 0.62, 0.124, 0]); m.sig.box(K.lamp, 0.06, 0.012, 0.3, [0, 0.124, s * 0.62]); }
  m.smashed((b) => { boards(b, 1); for (const x of [-0.88, 0.88]) b.f.box('iron', 0.13, 0.022, 2.12, [x, 0.14, 0], [0, 0, x * -0.1]); for (let i = 0; i < 8; i++) b.f.box('yellow', 0.05, 0.03, 0.3, [(hash(i, 1) - 0.5) * 0.7, 0.12 + hash(i, 5) * 0.1, (hash(i, 2) - 0.5) * 1.5], [hash(i, 3), hash(i, 4) * 6, 0.4]); b.sig.quad(K.lamp, [-0.09, 0.05, 0.8], [0.09, 0.05, 0.8], [0.09, 0.05, -0.8], [-0.09, 0.05, -0.8]); }, 'both');
};
const rod: Draw = (m) => {
  m.clock = [0, 3.8, 0]; m.cyl('rust', 0.36, 0.32, 0.16, [0, 0.08, 0], undefined, 8); m.cyl('iron', 0.2, 0.14, 0.34, [0, 0.32, 0], undefined, 8); m.cyl('brass', 0.062, 0.05, 2.5, [0, 1.72, 0], undefined, 8, { size: 0.6, hull: true, tint: 0xe09a70 }); m.cyl('brass', 0.055, 0.004, 0.46, [0, 3.18, 0], undefined, 8, { tint: 0xffd8a0, hull: true });
  for (const [y, r] of [[1.1, 0.13], [2.94, 0.2], [2.8, 0.15]]) m.cyl(y > 2 ? 'iron' : 'yellow', r, r, 0.05, [0, y, 0], undefined, 10, { hull: r > 0.18 }); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; m.f.rod('cable', [0, 2.0, 0], [Math.sin(a) * 0.38, 0.05, Math.cos(a) * 0.38], 0.012, 4); m.f.box('iron', 0.08, 0.08, 0.08, [Math.sin(a) * 0.36, 0.07, Math.cos(a) * 0.36]); }
  m.f.cyl('yellow', 0.075, 0.075, 0.3, [0, 0.7, 0], undefined, 8); m.f.box('iron', 0.24, 0.24, 0.02, [0, 1.45, 0.07]); m.f.plate('danger', 0.22, 0.22, [0, 1.45, 0.083]); m.sig.band(K.lamp, 0.1, 0.1, [0, 1.22, 0], 8); m.sig.band(K.lamp, 0.1, 0.1, [0, 2.62, 0], 8);
  const z = (k: number): P3[] => Array.from({ length: 15 }, (_, i) => { const a = i * 1.9 + k * 3.1, r = 0.1 + (i % 2) * 0.1; return [Math.sin(a) * r, 0.5 + i * 0.185, Math.cos(a) * r]; }); m.sig.line(K.heat, z(0), 0.035, [0, 0, 1], 0.9, 0).line(K.heat, z(1), 0.035, [1, 0, 0], 0.9, 0);
  return (v, p) => { v.topple(p.broke, 0.36, 1.6); const e = Math.max(p.done, p.held) * (1 - p.broke); v.heat(0x6fe4ff, e * (1.5 + Math.sin(p.t * 31) * 0.7), 1, 1); };
};
const pole: Draw = (m) => {
  pad(m, 0.9, 0.9); m.box('teal', 0.6, 0.42, 0.56, [0, 0.3, 0], undefined, { bevel: 0.03 }); m.f.plate('panel', 0.32, 0.32, [-0.1, 0.31, 0.283]); m.cyl('iron', 0.26, 0.26, 0.07, [0, 0.55, 0], undefined, 12); m.cyl('cable', 0.19, 0.17, 0.86, [0, 1.0, 0], undefined, 12, { size: 0.35, tint: 0xe08a50 });
  for (const y of [0.72, 1.0, 1.28]) m.f.cyl('iron', 0.205, 0.205, 0.035, [0, y, 0], undefined, 12); m.cyl('iron', 0.24, 0.2, 0.07, [0, 1.46, 0], undefined, 12); m.cyl('iron', 0.07, 0.07, 0.3, [0, 1.62, 0], undefined, 8); m.f.ring('brass', 0.27, 0.085, [0, 1.86, 0], [H, 0, 0], 14, 6, { tint: 0xffe0b0 }); m.hull.cyl(0.35, 0.35, 0.17, [0, 1.86, 0], undefined, 14); m.f.cyl('iron', 0.2, 0.2, 0.04, [0, 1.86, 0], undefined, 10); m.cyl('brass', 0.08, 0.02, 0.24, [0, 2.04, 0], undefined, 8);
  m.sig.band(K.lamp, 0.215, 0.07, [0, 0.86, 0], 10); m.sig.band(K.lamp, 0.215, 0.07, [0, 1.14, 0], 10);
  for (let q = 0; q < 3; q++) { const a = q * 2.1, pts: P3[] = Array.from({ length: 7 }, (_, i) => { const f = i / 6, r = 0.36 - f * 0.12 + (i % 2) * 0.1; return [Math.sin(a + f * 0.9) * r, 1.86 - f * 0.9, Math.cos(a + f * 0.9) * r]; }); m.sig.line(K.heat, pts, 0.035, [Math.sin(a), 0, Math.cos(a)], 0, 0.8); }
  m.part([0.36, 0.3, 0.1], (b) => { b.f.rod('iron', [0, 0, 0], [0, 0.4, 0], 0.026, 6); b.cyl('red', 0.045, 0.04, 0.2, [0, 0.46, 0], undefined, 8, { size: 0.4, hull: true }); b.f.cyl('iron', 0.08, 0.08, 0.08, [-0.02, 0, 0], [0, 0, H], 8); }, [-0.6, 0, 0]);
  return (v, p) => { v.topple(p.broke, 0.45, 1.6); v.parts[0].rotation.x = -0.6 + 1.2 * p.done + (p.use ? 0.4 : 0); const e = Math.max(p.done, p.held) * (1 - p.broke); v.heat(0x8ad8ff, Math.max(e, p.use ? 0.6 : 0) * (1.6 + Math.sin(p.t * 37) * 0.8), 1, 1); };
};
const pillar: Draw = (m) => {
  // Trụ hãm của sân lật toa: mỗi lớp phình hơn trụ dựng sẵn trong map 1,5 cm nên đặt chồng lên không nhấp nháy mặt
  m.clock = [0, 3.8, 0]; m.rimBox = [2.7, 2.7]; m.flat('skin').add(concrete(1.94, 2.94, 1.94, 0x9a9c95, 3), 0, [0, 1.47, 0]).add(concrete(2.18, 0.3, 2.18, 0x85877f, 5, 0.08, [3, 1, 3]), 0, [0, 0.15, 0]); m.hull.box(1.94, 2.94, 1.94, [0, 1.47, 0]).box(2.18, 0.3, 2.18, [0, 0.15, 0]).cyl(0.3, 0.3, 0.34, [0, 3.2, 0]); m.box('rust', 1.5, 0.07, 1.5, [0, 3.0, 0], undefined, { bevel: 0.02 });
  for (let i = 0; i < 4; i++) {
    const a = i * H, S = Math.sin(a), C = Math.cos(a), at = (u: number, y: number, o: number): P3 => [S * o + C * u, y, C * o - S * u];
    for (const y of [0.52, 2.46]) { m.f.box('rust', 2.02, 0.22, 0.05, at(0, y, 0.985), [0, a, 0]); for (const u of [-0.7, 0, 0.7]) m.f.box('iron', 0.075, 0.075, 0.04, at(u, y, 1.022), [0, a, 0.78]); }
    m.f.box('rust', 0.16, 2.6, 0.06, at(-0.93, 1.6, 0.99), [0, a, 0]); m.f.box('rust', 0.16, 2.6, 0.06, at(0.93, 1.6, 0.99), [0, a, 0]);
    m.f.box('rust', 2.02, 0.62, 0.03, at(0, 1.29, 1.006), [0, a, 0]); for (const u of [-0.5, 0.5]) m.f.plate('hazard', 1.0, 0.54, at(u, 1.29, 1.034), [0, a, 0], [0, 0, 1, 0.54]); m.f.box('iron', 0.68, 0.24, 0.05, at(0, 1.95, 0.99), [0, a, 0]); m.sig.box(K.lamp, 0.52, 0.13, 0.03, at(0, 1.95, 1.022), [0, a, 0]);
    m.sig.line(K.crack, [at(-0.6, 2.9, 0.985), at(-0.35, 2.7, 0.985), at(-0.45, 2.2, 0.985), at(-0.15, 1.7, 0.985)], 0.06, [S, 0, C], 0.15, 0.7);
  }
  m.sig.geo(K.lamp, new THREE.CylinderGeometry(0.3, 0.3, 0.34, 10), [0, 3.21, 0]);
  return (v, p) => { v.body.rotation.z = -0.09 * p.broke; v.body.rotation.x = 0.03 * p.done + 0.05 * p.broke; };
};
const button: Draw = (m) => {
  m.aim = [0, 1.2, 0.1]; m.aimR = 0.44; pad(m, 0.62, 0.56); m.box('rust', 0.24, 0.94, 0.2, [0, 0.52, -0.04], undefined, { bevel: 0.03 }); m.f.plate('hazard', 0.22, 0.44, [0, 0.42, 0.064], undefined, [0, 0, 0.4, 0.8]); m.rod('cable', [0.1, 0.9, -0.14], [0.24, 0.04, -0.3], 0.028, 5);
  m.box('yellow', 0.72, 0.72, 0.3, [0, 1.2, 0], undefined, { bevel: 0.045, size: 0.8 }); m.f.cyl('iron', 0.27, 0.27, 0.05, [0, 1.2, 0.165], [H, 0, 0], 14); for (const x of [-0.28, 0.28]) for (const y of [-0.28, 0.28]) m.f.cyl('iron', 0.03, 0.03, 0.03, [x, 1.2 + y, 0.16], [H, 0, 0], 6); m.f.box('iron', 0.78, 0.05, 0.38, [0, 1.585, 0.02], undefined, { bevel: 0.01 });
  m.sig.ring(K.lamp, 0.255, 0.31, [0, 1.2, 0.193], undefined, 16); m.sig.line(K.crack, [[-0.32, 1.5, 0.155], [-0.26, 1.34, 0.155], [-0.33, 1.16, 0.155], [-0.24, 0.94, 0.155]], 0.045, [0, 0, 1], 0.1, 0.6); m.sig.line(K.crack, [[0.33, 0.9, 0.155], [0.25, 1.06, 0.155], [0.33, 1.24, 0.155], [0.2, 1.49, 0.155]], 0.045, [0, 0, 1], 0.4, 0.9);
  m.part([0, 1.2, 0.2], (b) => { b.f.cyl('red', 0.21, 0.19, 0.12, [0, 0, 0.03], [H, 0, 0], 14, { size: 0.9, tint: 0xff8a70 }); b.f.cyl('red', 0.19, 0.09, 0.05, [0, 0, 0.113], [H, 0, 0], 14, { size: 0.9, tint: 0xffa080 }); b.sig.geo(K.heat, new THREE.CircleGeometry(0.1, 12), [0, 0, 0.142]); });
  return (v, p) => { v.topple(p.broke, 0.31, 1.52); v.parts[0].position.z = 0.2 - 0.075 * Math.max(p.done, p.broke) - p.flash * 0.04; v.heat(0xff2a18, p.state === 'ready' ? 1.4 + Math.sin(p.t * 7) * 0.7 : p.done > 0.5 ? 0.35 : 0.12); };
};
const beacon: Draw = (m) => {
  m.f.cyl('iron', 0.17, 0.12, 0.05, [0, 0.025, 0], undefined, 10); m.sig.ring(K.lamp, 0, 0.09, [0, 0.055, 0], [-H, 0, 0], 8); m.sig.ring(K.lamp, 0.35, 0.42, [0, 0.04, 0], [-H, 0, 0], 24, 1, 0.03);
  for (let i = 0; i < 4; i++) { const a = i * H, S = Math.sin(a), C = Math.cos(a), P = (u: number, r: number): P3 => [S * r + C * u, 0.035, C * r - S * u]; m.sig.tri(K.lamp, P(-0.075, 0.33), P(0.075, 0.33), P(0, 0.2)); }
  { const n = 20; m.haze.curtain(Array.from({ length: n }, (_, i): [number, number] => [Math.sin((i / n) * 6.2832) * 0.4, Math.cos((i / n) * 6.2832) * 0.4]), 0.04, 0.9, 0.5); }
  return (v, p) => v.veil(p.done > 0.5 ? 0x4ade6a : p.state === 'held' ? 0xff7a1c : 0xffb224, p.state === 'ready' ? 0.75 + Math.sin(p.t * 5) * 0.3 : p.state === 'held' ? 0.8 : p.done > 0.5 ? 0.45 : 0);
};
/** Mặt đồng của loa: phễu hai mặt, miệng loe. */
const HORN: [number, number][] = [[0.06, 0], [0.09, 0.3], [0.15, 0.6], [0.29, 0.86], [0.52, 1.02], [0.56, 1.03], [0.5, 0.99], [0.26, 0.84], [0.12, 0.6], [0, 0.42]];
const horn: Draw = (m) => {
  m.clock = [0, 2.6, 0]; pad(m, 0.94, 0.84); m.box('teal', 0.7, 0.62, 0.6, [0, 0.42, -0.04], undefined, { bevel: 0.03 }); m.box('wood', 0.8, 0.08, 0.7, [0, 0.77, -0.04], undefined, { bevel: 0.015, size: 0.6 }); for (const x of [-0.24, 0.24]) m.f.box('brass', 0.05, 0.6, 0.02, [x, 0.42, 0.265]); m.f.plate('panel', 0.3, 0.3, [0, 0.42, 0.265]); m.lamp([0.26, 0.88, 0.2], 0.065);
  m.f.cyl('iron', 0.11, 0.08, 0.16, [0, 0.88, -0.2], undefined, 8); m.f.rod('brass', [0, 0.94, -0.2], [0, 1.3, -0.44], 0.06, 7, { tint: 0xe0b878 }); m.f.rod('brass', [0, 1.28, -0.44], [0, 1.44, -0.4], 0.065, 7, { tint: 0xe0b878 }); m.f.rod('iron', [0, 0.8, 0.12], [0, 1.44, 0.1], 0.022, 5);
  m.part([0, 1.42, -0.42], (b) => {
    const tilt: P3 = [H - 0.22, 0, 0]; b.flat('metal').add(lathe((t, j) => (t > 0.62 ? 0x4a3016 : j % 2 ? 0xc9964a : 0xb8843c), HORN, 14), 0, [0, 0, 0], tilt); b.hull.add(new THREE.CylinderGeometry(0.56, 0.1, 0.5, 14), [0, 0.17, 0.77], tilt).add(new THREE.CylinderGeometry(0.14, 0.07, 0.6, 8), [0, 0.065, 0.3], tilt);
    b.sig.ring(K.lamp, 0.525, 0.575, [0, 0.224, 1.01], [-0.22, 0, 0], 16); for (let i = 0; i < 3; i++) b.sig.ring(K.heat, 0.3 + i * 0.16, 0.34 + i * 0.16, [0, 0.27 + i * 0.05, 1.2 + i * 0.22], [-0.22, 0, 0], 14, 0.55, 0, 1);
  }, [0, 0, 0]);
  m.part([0.36, 0.44, -0.04], (b) => { b.f.rod('iron', [0, 0, 0], [0.12, 0, 0], 0.03, 6); b.f.box('iron', 0.03, 0.24, 0.05, [0.12, 0.1, 0]); b.f.cyl('red', 0.035, 0.035, 0.14, [0.2, 0.2, 0], [0, 0, H], 7, { size: 0.4 }); }, [0, 0, 0], false);
  return (v, p) => { v.topple(p.broke, -0.47, -1.51); const on = p.done * (1 - p.broke); v.parts[1].rotation.x = v.spin + p.done * 4; const q = v.parts[0], s = 1 + on * Math.max(0, Math.sin(p.t * 9)) * 0.05; q.scale.set(s, s, 1); q.rotation.z = p.use ? Math.sin(p.t * 40) * 0.015 : 0; v.heat(0xffd070, on * (0.8 + Math.sin(p.t * 9) * 0.6)); };
};

export const MINE: Partial<Record<DeviceLook, Draw>> = { breaker, valve, winch, latch, cart, post, cover, lever, plate, grid, padlock, brace, lamp, lamppost, railswitch, brake, heater, hook, belt, crackbox, scale, weight, plank, rod, pole, pillar, button, beacon, horn };
