import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyHueSigns } from '../hue';
import { enamelFrieze, lotusCrest, lotusMosaic, lotusPillar, lotusScroll, place } from './mosaic';
import { box, C, latticeDoors, limeRidge, tiledRoof } from './temple';
import { BIG } from '../trees/spots';

/**
 * Biến những hình còn giống công trình có thật trong map_hue*.glb thành hư cấu (người dùng 2026-12-30). Làm lúc nạp, không
 * sửa file .glb gốc; hộp va chạm (monuments.json) giữ nguyên nên hình mới phải lấp đúng các hộp đó.
 * - biển chợ, biển quán: vẽ đè tên hư cấu (applyHueSigns);
 * - cổng bắc: bỏ lầu hai tầng cũ, dựng gác gỗ ba gian gian giữa nhô cao (gateTowerGeometry), tường đá ấm;
 * - Cổng Rồng: mái vàng cung đình thành ngói đất nung, tường vôi ngà, hai rồng chầu bông sen khảm thay quả cầu vàng;
 * - cả hai cổng: tranh sen khảm sành hai bên vòm, dải ô pháp lam, trụ biểu búp sen (gateOrnamentGeometry);
 * - ba khẩu đại bác: nòng đồng thành gang xanh đen.
 */
type RGB = readonly [number, number, number];
interface Recolor { mesh: RegExp; /** Màu đỉnh gốc (tuyến tính) cần đổi; bỏ trống là đổi hết. */ from?: RGB; to: number }
const RECOLOR: Recolor[] = [
  { mesh: /^binh-phonghue2_static_[13]$/, from: [0.071, 0.047, 0.039], to: 0xa39b88 },   // mặt lưng bức bình phong: nâu đen còn sót, đứng gần là kín màn hình đen
  { mesh: /^binh-phonghue2_static_[13]$/, from: [0.1, 0.07, 0.05], to: 0xb9b4a6 },
  { mesh: /^binh-phonghue2_static_[13]$/, from: [0.14, 0.09, 0.07], to: 0xa7a294 },
  { mesh: /^binh-phonghue2_static_[13]$/, from: [0.16, 0.11, 0.08], to: 0xafaa9c },
  { mesh: /^binh-phonghue2_static_[13]$/, from: [0.32, 0.31, 0.27], to: 0xcfc8b2 },
  { mesh: /^binh-phonghue2_static_[13]$/, from: [0.38, 0.36, 0.32], to: 0xd9d2bc },
  { mesh: /^cong-ngongo_1$/, from: [0.52, 0.27, 0.06], to: C.tile },
  { mesh: /^cong-ngongo_1$/, from: [0.75, 0.44, 0.11], to: C.tileDark },
  { mesh: /^cong-ngongo$/, from: [0.33, 0.3, 0.25], to: 0xd6c9a6 },
  { mesh: /^cong-ngongo$/, from: [0.23, 0.2, 0.17], to: 0xc2a468 },
  { mesh: /^cong-ngongo$/, from: [0.15, 0.14, 0.11], to: 0x8e897f },
  { mesh: /^dai-bac-\dhue2_static_4$/, to: 0x4a5a64 },
];
/** Hai màu đỉnh coi là một khi lệch không quá mức này ở mỗi kênh. */
const SAME = 0.012;

/** Lầu cũ trên cổng bắc: khung bao (x0, z0, x1, z1) và độ cao mặt tường cổng, mọi mặt nằm trọn trong đó bị bỏ. */
const OLD_TOWER = { x0: -16.6, z0: -42.7, x1: -1.4, z1: -35.3, y: 6.55 };
/** Gác mới, lấp hộp va chạm x −15…−3, z −41,4…−36,6, y 6,6…12,6: thân ba gian, gian giữa nhô cao có mái riêng. */
export const GATE_TOWER = {
  cx: -9, cz: -39, y: 6.6,
  /** Nửa cạnh thân, độ cao chân mái; mái chìa ra, độ cao nóc, nửa dài nóc. */
  body: { hx: 6, hz: 2.3, eave: 9.3, over: 0.9, ridge: 11.2, ridgeHx: 5 },
  mid: { hx: 2.3, hz: 2.5, eave: 10.8, over: 0.85, ridge: 12.6, ridgeHx: 1.4 },
} as const;

/** Gác gỗ trên cổng bắc: tường vôi ngà, cột gỗ, cửa song giấy, mái ngói đất nung. */
export function gateTowerGeometry(): THREE.BufferGeometry {
  const G = GATE_TOWER, g: THREE.BufferGeometry[] = [], floor = G.y + 0.3;
  g.push(box(G.cx - G.body.hx - 0.15, G.y - 0.02, G.cz - G.body.hz - 0.25, G.cx + G.body.hx + 0.15, floor, G.cz + G.body.hz + 0.25, C.stone, C.stoneTop));
  for (const B of [G.body, G.mid]) {
    g.push(box(G.cx - B.hx, floor, G.cz - B.hz, G.cx + B.hx, B.eave, G.cz + B.hz, C.ivory, C.ivoryDark));
    g.push(box(G.cx - B.hx - 0.06, B.eave - 0.3, G.cz - B.hz - 0.06, G.cx + B.hx + 0.06, B.eave - 0.05, G.cz + B.hz + 0.06, C.woodDark));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = G.cx + sx * B.hx, z = G.cz + sz * B.hz;
      g.push(box(x - 0.16, floor, z - 0.16, x + 0.16, B.eave, z + 0.16, C.wood));
    }
    g.push(...tiledRoof(G.cx, G.cz, B.eave, B.hx + B.over, B.hz + B.over, B.ridge, B.ridgeHx, 0.01, 0.8));
    g.push(...limeRidge(new THREE.Vector3(G.cx - B.ridgeHx, B.ridge, G.cz), new THREE.Vector3(G.cx + B.ridgeHx, B.ridge, G.cz)));
  }
  for (const s of [-1, 1] as const) g.push(...place(enamelFrieze(2 * G.mid.hx - 0.4, 0.5, 6), G.cx, G.mid.eave - 0.86, G.cz + s * G.mid.hz, 'z', s));
  const h = G.body.eave - floor - 0.4, sideX = (G.body.hx + G.mid.hx) / 2;
  for (const s of [-1, 1] as const) {
    g.push(...latticeDoors(G.cx, floor, G.cz + s * G.mid.hz, 2 * G.mid.hx - 0.6, h + 0.3, 'z', s));
    for (const u of [-1, 1]) g.push(...latticeDoors(G.cx + u * sideX, floor, G.cz + s * G.body.hz, G.body.hx - G.mid.hx - 0.6, h, 'z', s));
    g.push(...latticeDoors(G.cx + s * G.body.hx, floor, G.cz, 2 * G.body.hz - 0.8, h, 'x', s));
  }
  return mergeGeometries(g)!;
}

/** Lưới gác trên cổng bắc và trang trí của hai cổng. */
export function buildGates(): THREE.Mesh {
  const mesh = new THREE.Mesh(mergeGeometries([gateTowerGeometry(), gateOrnamentGeometry()])!, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'hue-gates';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/**
 * Trang trí hai cổng, chỉ là hình ốp sát tường (nhô không quá 16 cm nên không cần hộp va chạm): tranh sen khảm hai bên vòm,
 * dải ô pháp lam, bông sen giữa nóc Cổng Rồng, bốn trụ biểu ở góc tường cổng bắc.
 */
export function gateOrnamentGeometry(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [], N = GATE_TOWER;
  for (const s of [-1, 1] as const) {
    // Cổng bắc: mặt tường cách tâm 4,04 m, ô tường giữa vòm và trụ rộng 4,3 m
    for (const x of [-13.8, -4.2]) {
      const k = 0.72, art = lotusMosaic(1, 0).map((q) => { q.scale(k, k, 1); q.translate(0, -1.05 * k, 0.015); return q; });
      const w = 2.5 * k, h = 2.3 * k;
      const frame = [box(-w - 0.16, -0.16, -0.05, w + 0.16, h + 0.16, 0.05, C.lime), box(-w - 0.05, -0.05, 0, w + 0.05, h + 0.05, 0.065, 0x8d877b)];
      g.push(...place([...frame, ...art], x, 2.15, N.cz + s * 4.04, 'z', s));
    }
    g.push(...place(enamelFrieze(23.4, 0.62, 30), N.cx, 6.74, N.cz + s * 4.17, 'z', s));
    // Cổng Rồng: tranh sen dáng đứng trong hai ô tường, dải pháp lam trên vòm
    for (const x of [-13, -5]) g.push(...place(lotusScroll(1, 0, 1.36, 2.3), x, 1.08, 33 + s * 1.11, 'z', s));
    g.push(...place(enamelFrieze(11.7, 0.42, 20), -9, 4.12, 33 + s * 1.2, 'z', s));
    for (const x of [-20.4, 2.4]) g.push(...lotusPillar(x, 7.6, N.cz + s * 3.75, 0.62, 1.35));
  }
  g.push(...place(lotusCrest(0.95), -9, 12.5, 33, 'z', 1));
  return mergeGeometries(g)!;
}

type Zone = { x0: number; z0: number; x1: number; z1: number; y: number };
/** Quả cầu vàng giữa nóc Cổng Rồng, thay bằng bông sen khảm. */
const OLD_BALL: Zone = { x0: -9.62, z0: 32.4, x1: -8.38, z1: 33.6, y: 12.45 };

/** Bỏ các tam giác nằm trọn trong khung `T` từ độ cao T.y tới `top`, mọi đỉnh đều thỏa `also`. Trả về số tam giác đã bỏ. */
function dropInside(geo: THREE.BufferGeometry, T: Zone, top = Infinity, also: (i: number) => boolean = () => true): number {
  const p = geo.getAttribute('position'), idx = geo.index, n = idx ? idx.count : p.count, keep: number[] = [];
  const inside = (i: number) => p.getY(i) >= T.y && p.getY(i) <= top && p.getX(i) > T.x0 && p.getX(i) < T.x1 && p.getZ(i) > T.z0 && p.getZ(i) < T.z1 && also(i);
  for (let t = 0; t < n; t += 3) {
    const v = [0, 1, 2].map((k) => (idx ? idx.getX(t + k) : t + k));
    if (!v.every(inside)) keep.push(...v);
  }
  if (keep.length < n) geo.setIndex(keep);
  return (n - keep.length) / 3;
}

/**
 * Cầu đá hồ sen: trong .glb chân cột lan can dừng cách đất 15–75 cm nên cột ở hai đầu cầu lơ lửng, vành vòm thì thò ra ngoài thành hồ
 * thành một thanh đen xiên (người dùng 2027-01-02). Cột ngoài thành hồ cắm xuống dưới mặt đất, khúc vành thò ra thì bỏ.
 */
export const BRIDGE_FIX = {
  /** Tim cột theo x ở mỗi bên cầu, theo z ở hai đầu cầu; nửa cạnh cột; chân cột mới (dưới mặt đất một chút). */
  postX: [-12.05, -5.95], postZ: [-24.5, -23.3, -9.7, -8.5], half: 0.13, foot: -0.04,
  /** Vành vòm: hai mặt bên theo x ở mỗi bên cầu (hông cầu nằm giữa hai mặt này, phải giữ), khoảng z nằm ngoài thành hồ ở hai đầu cầu, cao nhất. */
  trimX: [[-12.1, -11.94], [-6.06, -5.9]], trimZ: [[-23.36, -22.47], [-10.53, -9.64]], trimTop: 0.92,
} as const;
/** Cắm cột và bỏ khúc vành thừa của cầu đá hồ sen. Trả về [số đỉnh chân cột đã hạ, số tam giác vành đã bỏ]. */
export function plantBridge(geo: THREE.BufferGeometry): [number, number] {
  const F = BRIDGE_FIX, p = geo.getAttribute('position'), near = (a: number, b: number) => Math.abs(a - b) < 0.012;
  const post = (i: number) => F.postX.findIndex((x) => near(Math.abs(p.getX(i) - x), F.half)) * 4 + F.postZ.findIndex((z) => near(Math.abs(p.getZ(i) - z), F.half));
  const isPost = (i: number) => F.postX.some((x) => near(Math.abs(p.getX(i) - x), F.half)) && F.postZ.some((z) => near(Math.abs(p.getZ(i) - z), F.half));
  const low = new Map<number, number>();
  for (let i = 0; i < p.count; i++) if (isPost(i)) low.set(post(i), Math.min(low.get(post(i)) ?? Infinity, p.getY(i)));
  let moved = 0, cut = 0;
  for (let i = 0; i < p.count; i++) if (isPost(i) && p.getY(i) < low.get(post(i))! + 0.01) { p.setY(i, F.foot); moved++; }
  p.needsUpdate = true;
  for (const [x0, x1] of F.trimX) for (const [z0, z1] of F.trimZ) cut += dropInside(geo, { x0: x0 - 0.01, x1: x1 + 0.01, z0, z1, y: 0 }, F.trimTop, (i) => near(p.getX(i), x0) || near(p.getX(i), x1));
  return [moved, cut];
}

/**
 * Bỏ thân, cành, tán khối đa giác của bốn cây phượng và bốn cây bonsai cũ; cây mới, cánh hoa rụng mới ở trees/. Giữ chậu và những
 * vật khác nằm chung nhóm (cột đèn cách gốc hơn 3 m).
 */
function dropOldTree(m: THREE.Mesh) {
  const mat = (m.material as THREE.Material).name;
  if (mat === 'h2_leaf' || mat === 'h2_petal' || (mat === 'h2_env' && m.name.startsWith('bonsai'))) { m.visible = false; return; }
  if (mat !== 'h2_env') return;
  m.updateWorldMatrix(true, false);
  const pos = m.geometry.getAttribute('position'), idx = m.geometry.index, n = (idx ? idx.count : pos.count) / 3, v = new THREE.Vector3();
  const old = (i: number) => { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); return BIG.hue.some(({ x, z }) => Math.hypot(v.x - x, v.z - z) < 3); };
  for (let t = 0; t < n; t++) {
    const [a, b, c] = [0, 1, 2].map((k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k));
    if (!old(a) || !old(b) || !old(c)) continue;
    if (idx) { idx.setX(t * 3 + 1, a); idx.setX(t * 3 + 2, a); } else for (const k of [b, c]) pos.setXYZ(k, pos.getX(a), pos.getY(a), pos.getZ(a));
  }
  if (idx) idx.needsUpdate = true; else pos.needsUpdate = true;
}

/** Đổi hình di tích trong .glb của Cung Đình thành hư cấu. Hình .glb được giữ lại giữa các trận nên chỉ làm một lần. */
export function fictionalizeHue(model: THREE.Object3D): void {
  if (model.userData.fictional) return;
  model.userData.fictional = true;
  applyHueSigns(model);
  const col = new THREE.Color();
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (/^(cay|bonsai)-\d/.test(m.name)) dropOldTree(m);
    if (/^binh-phonghue2_static_\d$/.test(m.name)) dropInside(m.geometry, OLD_TOWER);
    if (m.name === 'ho-senhue2_static_1') plantBridge(m.geometry);
    if (m.name === 'cong-ngongo_2') dropInside(m.geometry, OLD_BALL);
    const rules = RECOLOR.filter((r) => r.mesh.test(m.name)), c = m.geometry.getAttribute('color');
    if (!rules.length || !c) return;
    for (let i = 0; i < c.count; i++) {
      const v = [c.getX(i), c.getY(i), c.getZ(i)], r = rules.find((q) => !q.from || q.from.every((f, k) => Math.abs(f - v[k]) < SAME));
      if (r) { col.set(r.to); c.setXYZ(i, col.r, col.g, col.b); }
    }
    c.needsUpdate = true;
  });
}
