import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { place } from '../hue/mosaic';
import { box, C, paint, tiledRoof } from '../hue/temple';
import type { Drop } from './glbEdit';

/**
 * Ngõ Nhỏ: những hình còn giống công trình có thật được thay bằng vật cùng loại, cùng cỡ nhưng hư cấu (người dùng 2026-12-30:
 * "thay bằng các vật tương tự nhé chứ không đổi hẳn cái khác"). Làm lúc nạp, không sửa .glb gốc; hộp va chạm giữ nguyên nên
 * tháp mới lấp đúng ba khối của tháp cũ.
 * - tháp ba tầng trên đảo giữa hồ: tường vôi, cửa vòm gỗ, mái ngói cong, chóp búp sen;
 * - cầu đỏ: giữ sàn ván, thêm lan can ô chéo, đầu trụ búp sen;
 * - cổng gạch ở Ngõ quanh co: hai tranh gốm cá chép.
 */
/** Tâm tháp và ba tầng thân: nửa cạnh, chân, chân mái, đỉnh mái, nửa cạnh mép mái và vai mái. */
export const LAKE_TOWER = {
  x: 44, z: 0, base: 0.4,
  tiers: [
    { h: 1.3, y0: 0.4, eave: 2.82, top: 3.27, out: 1.78, inn: 1.06 },
    { h: 1.0, y0: 3.2, eave: 4.87, top: 5.32, out: 1.48, inn: 0.76 },
    { h: 0.7, y0: 5.25, eave: 6.52, top: 7.3, out: 1.18, inn: 0.03 },
  ],
} as const;
/** Cầu đỏ: hai hàng lan can (tim z) và hai đầu cầu (x). */
const BRIDGE = { x0: 32, x1: 40, rails: [-3.9, -0.1], rail: 0.8, step: 0.8 } as const;
/** Hai trụ cổng gạch: tim x; mặt trụ z 28 ± 0,3. */
const GATE = { posts: [-55.5, -48.5], z: 28, half: 0.3 } as const;

/** Phần .glb bỏ đi: thân tháp cũ (bệ đá 0,4 m giữ lại). */
export const THU_DO_REMOVE: readonly Drop[] = [{ zone: [42.0, 0.39, -2.0, 46.0, 9, 2.0] }];

const RED = 0x9c2f22, RED_DARK = 0x74201a, WALL = 0xd9cba6, WALL_LOW = 0xa9987a, WALL_EDGE = 0xc7b68c, BRICK = 0x9a5a40;
const ball = (x: number, y: number, z: number, rx: number, ry: number, col: number, n = 8) => { const g = new THREE.SphereGeometry(1, n, 6); g.scale(rx, ry, rx); g.translate(x, y, z); return paint(g, col); };
/** Búp sen: đế tròn, thân búp, mũi nhọn; chân ở (x, y, z), cao chừng 2,6·r. */
export function lotusBud(x: number, y: number, z: number, r: number, col: number, tip = col): THREE.BufferGeometry[] {
  const cone = new THREE.ConeGeometry(r * 0.62, r * 1.3, 8); cone.translate(x, y + r * 2.05, z);
  return [ball(x, y + r * 0.18, z, r * 0.85, r * 0.3, tip), ball(x, y + r * 0.95, z, r, r * 0.95, col), paint(cone, tip)];
}

/** Cửa vòm trên mặt tường (khung riêng: chân ở gốc, mặt quay ra +z): viền gạch, lòng tối, hai cánh gỗ hé, rộng w, cao h. */
function archDoor(w: number, h: number): THREE.BufferGeometry[] {
  const arch = (hw: number, top: number) => { const s = new THREE.Shape(); s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, top - hw); s.absarc(0, top - hw, hw, 0, Math.PI, false); s.lineTo(-hw, 0); return s; };
  const slab = (hw: number, top: number, z0: number, d: number, col: number) => { const g = new THREE.ExtrudeGeometry(arch(hw, top), { depth: d, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, z0); return paint(g, col); };
  const hw = w / 2, k = w * 0.09, out = [slab(hw + k, h + k, -0.02, 0.05, BRICK), slab(hw, h, 0, 0.045, C.woodDark)], leaf = hw - 0.03;
  for (const s of [-1, 1]) for (let q = 0; q < 2; q++) { const x0 = s > 0 ? 0.015 + (q * leaf) / 2 : -leaf + (q * leaf) / 2, y1 = (h - hw) * 0.98; out.push(box(x0 + 0.01, 0.03, 0.03, x0 + leaf / 2 - 0.01, y1, 0.06, C.wood)); }
  return out;
}

/** Tháp ba tầng giữa hồ: tường vôi vàng nhạt, cửa vòm gỗ, gờ gạch, mái ngói võng, chóp búp sen. */
export function lakeTowerGeometry(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [], { x, z } = LAKE_TOWER;
  LAKE_TOWER.tiers.forEach((t, i) => {
    const foot = i ? 0.1 : 0.3;
    g.push(box(x - t.h + 0.04, t.y0, z - t.h + 0.04, x + t.h - 0.04, t.eave, z + t.h - 0.04, WALL));
    g.push(box(x - t.h, t.y0, z - t.h, x + t.h, t.y0 + foot, z + t.h, i ? BRICK : WALL_LOW, i ? BRICK : C.stoneTop));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = 0.05 + t.h * 0.06, px = x + sx * (t.h - w), pz = z + sz * (t.h - w); g.push(box(px - w, t.y0 + foot, pz - w, px + w, t.eave, pz + w, WALL_EDGE)); }
    g.push(box(x - t.h - 0.03, t.eave - 0.3, z - t.h - 0.03, x + t.h + 0.03, t.eave - 0.18, z + t.h + 0.03, BRICK));
    const y = t.y0 + foot, h = t.eave - 0.42 - y;
    for (const s of [-1, 1] as const) for (const axis of ['x', 'z'] as const) for (const u of i ? [0] : [-0.5, 0.5]) {
      const d = s * (t.h - 0.04), a = u * 1.1; g.push(...place(archDoor(i ? t.h * 0.72 : 0.7, h), x + (axis === 'x' ? d : a), y, z + (axis === 'z' ? d : a), axis, s));
    }
    g.push(...tiledRoof(x, z, t.eave, t.out, t.out, t.top, t.inn, t.inn, 0.26));
  });
  g.push(...lotusBud(x, LAKE_TOWER.tiers[2].top - 0.04, z, 0.2, C.lime, 0xc9bfa4));
  return mergeGeometries(g)!;
}

/** Trang trí cầu đỏ: nan chéo trong từng ô lan can, đầu trụ búp sen, khe ván trên sàn. Lan can cũ của .glb vẫn ở nguyên chỗ. */
export function bridgeGeometry(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [], B = BRIDGE, n = Math.round((B.x1 - B.x0) / 4) * 5;
  const post = (k: number) => B.x0 + Math.floor(k / 5) * 4 + 0.4 + (k % 5) * B.step;
  for (const z of B.rails) for (let k = 0; k < n; k++) {
    const a = post(k); g.push(...lotusBud(a, B.rail + 0.05, z, 0.065, 0xb0402e, RED));
    if (k === n - 1) continue;
    const b = post(k + 1), y0 = 0.16, y1 = B.rail - 0.12, len = Math.hypot(b - a - 0.12, y1 - y0), ang = Math.atan2(y1 - y0, b - a - 0.12);
    for (const s of [-1, 1]) { const bar = new THREE.BoxGeometry(len, 0.045, 0.045 + (s > 0 ? 0.02 : 0)); bar.rotateZ(s * ang); bar.translate((a + b) / 2, (y0 + y1) / 2, z); g.push(paint(bar, RED_DARK)); }
    g.push(box(a + 0.06, y0 - 0.07, z - 0.035, b - 0.06, y0, z + 0.035, RED_DARK));
  }
  for (let x = B.x0 + 0.4; x < B.x1 - 0.1; x += 0.4) g.push(box(x - 0.012, 0.0, B.rails[0] + 0.1, x + 0.012, 0.012, B.rails[1] - 0.1, 0x3d2a1c));
  return mergeGeometries(g)!;
}

type P = readonly [number, number];
/** Tranh gốm cá chép dáng đứng rộng w, cao h (khung riêng: chân ở gốc, mặt quay ra +z), nổi không quá 7 cm. */
export function carpPanel(w: number, h: number, flip = false): THREE.BufferGeometry[] {
  const out = [box(-w / 2, 0, -0.02, w / 2, h, 0.025, 0x6d5a44), box(-w / 2 + 0.05, 0.05, 0, w / 2 - 0.05, h - 0.05, 0.035, 0xe4dfcf)], m = flip ? -1 : 1;
  const flat = (pts: P[], e: number, col: number) => { const s = new THREE.Shape((flip ? [...pts].reverse() : pts).map(([x, y]) => new THREE.Vector2(x * m * w, y * h))), q = new THREE.ShapeGeometry(s); q.translate(0, 0, e); out.push(paint(q, col)); };
  // Sóng ba hàng dưới chân
  [0.1, 0.17, 0.24].forEach((y, k) => { const N = 14, top: P[] = [], low: P[] = []; for (let i = 0; i <= N; i++) { const x = -0.42 + (0.84 * i) / N, v = y + 0.018 * Math.sin(i * 1.6 + k * 1.4); top.push([x, v + 0.022]); low.push([x, v - 0.022]); } flat([...low, ...top.reverse()], 0.039 + k * 0.003, [0x2d4f8e, 0x3d6fae, 0x5c8cc2][k]); });
  // Cá chép uốn mình: đuôi trên mặt sóng, đầu hướng lên; toạ độ theo bề rộng tranh để cá không bị méo
  const k = w / h, at = (x: number, y: number): P => [x, 0.33 + y * k], len = 0.98;
  const spine = (t: number): P => [-0.2 + 0.42 * Math.sin(t * 1.75) - 0.05 * t, t * len], dir = (t: number): P => { const [a, b] = [spine(t - 0.01), spine(t + 0.01)], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  const FAT: P[] = [[0, 0.055], [0.08, 0.06], [0.25, 0.13], [0.45, 0.185], [0.65, 0.19], [0.82, 0.155], [0.93, 0.095], [1, 0.03]];
  const fat = (t: number) => { const i = Math.max(1, FAT.findIndex((q) => q[0] >= t)), [a, b] = [FAT[i - 1], FAT[i]]; return a[1] + ((t - a[0]) / (b[0] - a[0])) * (b[1] - a[1]); };
  /** Điểm ở mức `t` dọc thân, lệch `s` lần nửa bề dày (dương: phía lưng). */
  const on = (t: number, s: number): P => { const [x, y] = spine(t), [dx, dy] = dir(t), f = fat(t) * s; return at(x - dy * f, y + dx * f); };
  const off = (t: number, s: number, along: number): P => { const [x, y] = spine(t), [dx, dy] = dir(t), f = fat(t) * s; return at(x - dy * f + dx * along, y + dx * f + dy * along); };
  const T = Array.from({ length: 17 }, (_, i) => i / 16), body = (a: number, b: number, e: number, col: number, ts = T) => flat([...ts.map((t) => on(t, a)), ...[...ts].reverse().map((t) => on(t, b))], e, col);
  // Đuôi xoè hai thuỳ, vây lưng dài, vây bụng và vây ngực
  flat([on(0.02, 0.9), off(0, 3.4, -0.2), off(0, 1.2, -0.15), off(0, 0, -0.1), off(0, -1.2, -0.15), off(0, -3.4, -0.2), on(0.02, -0.9)], 0.049, 0xb3412a);
  flat([on(0.3, 0.9), off(0.36, 1.75, -0.03), off(0.5, 1.5, -0.02), off(0.68, 1.35, -0.02), on(0.72, 0.9)], 0.05, 0xb3412a);
  flat([on(0.24, -0.9), off(0.2, -2.1, -0.05), on(0.34, -0.9)], 0.05, 0xb3412a); flat([on(0.5, -0.9), off(0.46, -1.6, -0.07), on(0.6, -0.9)], 0.05, 0xb3412a);
  body(1, -1, 0.054, 0x8f3220); body(0.92, -0.9, 0.057, 0xd0632f); body(-0.35, -0.9, 0.06, 0xecc98a);
  // Vảy hình thoi so le, mang, mắt, râu
  for (let r = 0; r < 8; r++) for (let q = 0; q < 3; q++) { const t = 0.16 + r * 0.075, s = 0.62 - q * 0.36 - (r % 2) * 0.18; flat([on(t, s), on(t + 0.028, s + 0.17), on(t + 0.056, s), on(t + 0.028, s - 0.17)], 0.063, 0xe88a45); }
  flat([on(0.79, 0.94), on(0.83, 0.5), on(0.84, 0), on(0.83, -0.5), on(0.79, -0.92), on(0.815, -0.92), on(0.86, -0.5), on(0.87, 0), on(0.86, 0.5), on(0.815, 0.94)], 0.063, 0x8f3220);
  const [ex, ey] = on(0.92, 0.35), disc = (rr: number, e: number, col: number) => flat(Array.from({ length: 10 }, (_, i): P => [ex + rr * Math.cos((i / 10) * Math.PI * 2), ey + rr * k * Math.sin((i / 10) * Math.PI * 2)]), e, col);
  disc(0.034, 0.064, 0xf4ecd4); disc(0.019, 0.067, 0x1d1a18);
  for (const s of [-1, 1]) flat([on(0.985, s * 0.7), off(0.985, s * 3.6, 0.07), off(0.985, s * 3.2, 0.035)], 0.05, 0x8f3220);
  return out;
}

/** Hai tranh gốm trên mỗi mặt cổng gạch. */
export function gatePanelsGeometry(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1] as const) GATE.posts.forEach((x, i) => g.push(...place(carpPanel(0.74, 1.7, (i === 0) === (s > 0)), x, 1.05, GATE.z + s * GATE.half, 'z', s)));
  return mergeGeometries(g)!;
}

/** Mọi hình thay thế của Ngõ Nhỏ: một mesh, một lệnh vẽ. */
export function buildThuDo(): THREE.Mesh {
  const mesh = new THREE.Mesh(mergeGeometries([lakeTowerGeometry(), bridgeGeometry(), gatePanelsGeometry()])!, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'thu-do-hu-cau';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
