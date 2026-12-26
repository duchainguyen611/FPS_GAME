import * as THREE from 'three';
import { buildMeshFlags, type MeshFlag } from './meshFlags';

/**
 * Cờ đỏ sao vàng cắm trên tường mặt phố (Hà Nội, Sài Gòn, Huế): cột chéo chĩa ra đường, lá cờ bám dọc cột (cạnh
 * ngắn), bay theo gió — cùng kiểu cờ mặt tiền của Đà Nẵng (meshFlags.ts). Hai map sinh bằng Python trước đây vẽ
 * lá cờ là tấm phẳng đứng yên trong .glb; nay bộ sinh không vẽ cờ nữa, game dựng ở đây.
 */
export interface WallFlag {
  /** Chân cột trên mặt tường (m, toạ độ thế giới của map). */
  x: number; y: number; z: number;
  /** Hướng cột chĩa ra (độ, quay quanh trục đứng): 0 → +Z, 90 → +X, 180 → −Z, −90 → −X. */
  yaw: number;
}

/** Kích thước cột và lá cờ (đo theo cờ mặt tiền Đà Nẵng). */
export const WALL_FLAG = {
  /** Khoảng hở giữa chân cán và mặt tường dùng khi dò điểm gắn. */
  offset: 0.02,
  /** Chiều dài cột (m). */
  pole: 1.83,
  /** Góc cột so với mặt ngang (độ). */
  rise: 53,
  /** Bán kính cột, quả cầu đầu cột (m). */
  radius: 0.022, ball: 0.045,
  /** Lá cờ: cạnh ngắn dọc cột, cạnh dài (m). */
  h: 0.8, w: 1.2,
  /** Mép cán lá cờ cách đầu cột (m). */
  inset: 0.04,
  color: 0xc9c6bc,
};

/**
 * Cờ Tổ quốc chỉ để ở chỗ ít giao tranh (người dùng 2026-12-21): đo bằng scripts/combat-heat.mjs (24 vòng bot mỗi map,
 * production/qa/combat-heat/<map>.json), đếm phát trúng + hạ gục trong 15 m quanh chân cờ (hạ gục ×3); điểm > 25 thì bỏ cờ.
 * Đà Nẵng: cờ nằm trong daNang.json (sinh từ .glb) nên lọc lúc dựng theo danh sách dưới (đỉnh cột x, z).
 */
export const COMBAT_FLAG_DROP: Record<string, [number, number][]> = {
  da_nang: [
    [17.85, -51.9], [19.85, -51.9], [-60.1, -10.15], [-65.9, -11.85], [-60.1, -8.15], [-43.9, -13.85], [0.15, -8.1], [2.15, -8.1],
    [-58.1, 13.85], [-58.1, 15.85], [-50.15, 14.1], [-48.15, 14.1], [49.85, 14.1], [51.85, 14.1], [10.1, 8.15], [10.1, 10.15],
    [5.85, 14.1], [7.85, 14.1], [37.9, 17.85], [37.9, 19.85], [37.9, 21.85], [37.9, 23.85], [42.1, 24.15], [42.1, 26.15],
    [44.15, 29.9], [46.15, 29.9], [-60.76, 1.88], [35.25, 4.74], [34.05, -56], [-57.95, -12],
  ],
};
/** Bỏ các lá cờ (MeshFlag) nằm trong danh sách chỗ giao tranh của map. */
export function dropCombatFlags<T extends { top: readonly number[] }>(mapId: string, flags: T[]): T[] {
  const d = COMBAT_FLAG_DROP[mapId];
  return d ? flags.filter((f) => !d.some(([x, z]) => Math.abs(f.top[0] - x) < 0.05 && Math.abs(f.top[2] - z) < 0.05)) : flags;
}

/**
 * Cán cờ chỉ gắn trên mặt tiền trong khu chơi. scripts/wall-flag-spots.mjs kiểm hình tường,
 * khoảng trống cho lá cờ bay và lối đi từ khu xuất phát tới phía trước lá cờ.
 */
export const WALL_FLAGS: Record<string, WallFlag[]> = {
  ha_noi: [
    { x: -46.9, y: 7.1, z: 51.88, yaw: 180 },
    { x: -47.88, y: 8.3, z: -50.65, yaw: 90 },
    { x: 50.1, y: 10.4, z: 55.98, yaw: 180 },
    { x: 5.6, y: 6.2, z: 35.98, yaw: 180 },
    { x: 51.98, y: 7.4, z: -42.9, yaw: -90 },
    { x: 0.6, y: 7.4, z: -55.98, yaw: 0 },
  ],
  sai_gon: [
    { x: -15.98, y: 6.2, z: -37.15, yaw: 90 },
    { x: 75.73, y: 6.5, z: 38.1, yaw: -90 },
    { x: -15.98, y: 6.2, z: 58.85, yaw: 90 },
    { x: 59.35, y: 4.7, z: -63.98, yaw: 0 },
    { x: -60.65, y: 4.7, z: -63.98, yaw: 0 },
    { x: 27.98, y: 6.2, z: -50.65, yaw: -90 },
    { x: 56.02, y: 7.1, z: -26.65, yaw: 90 },
  ],
  hue: [
    { x: 54.6, y: 4.7, z: 59.96, yaw: 180 },
    { x: -59.15, y: 4.7, z: -61.48, yaw: 0 },
    { x: -65.98, y: 5.28, z: 35.6, yaw: 90 },
    { x: 45.85, y: 4.7, z: -61.46, yaw: 0 },
    { x: 62.98, y: 6.7, z: 6.85, yaw: -90 },
    { x: 3.04, y: 4.7, z: 50.1, yaw: 90 },
    { x: 3.6, y: 4.7, z: -49.52, yaw: 180 },
  ],
};

/**
 * Cờ trong khu chơi của 4 map Đấu thường: tắt (người dùng 2026-12-26: xóa hết cờ trong map, trừ ngoài map). Chỗ cắm ở trên
 * giữ nguyên, đổi thành true là cờ hiện lại. Cờ trên công trình ngoài map (landmarks.ts) không theo công tắc này.
 */
export const FLAGS_IN_PLAY: boolean = false;
/** Cờ của mô hình Đà Nẵng nằm ngoài khu đi lại được (đỉnh cột x, z): vẫn để. */
const OUTSIDE_FLAGS: Record<string, [number, number][]> = {
  da_nang: [[-12.8, 71.9], [-1.2, 72.9], [15.2, 71.9], [50, 51.6]],
};
const isOutside = (mapId: string, f: { top: readonly number[] }) =>
  (OUTSIDE_FLAGS[mapId] ?? []).some(([x, z]) => Math.hypot(f.top[0] - x, f.top[2] - z) < 0.5);
/** Các lá cờ của mô hình map được vẽ. */
export function shownMapFlags<T extends { top: readonly number[] }>(mapId: string, flags: T[]): T[] {
  return FLAGS_IN_PLAY ? dropCombatFlags(mapId, flags) : flags.filter((f) => isOutside(mapId, f));
}
/** Cán cờ của mô hình map phải ẩn cùng lá cờ (cả cán của những lá đã bỏ từ trước). */
export function hiddenPoles<T extends { top: readonly number[] }>(mapId: string, flags: T[]): T[] {
  return FLAGS_IN_PLAY ? [] : flags.filter((f) => !isOutside(mapId, f));
}
/** Bán kính bao cán (m): cán chéo mặt tiền 4,2 cm; cán đứng (cột cao, cột trên ghe) 10,2 cm. Lan can sát bên từ 5,8 cm. */
const POLE_R = { slanted: 0.05, upright: 0.11 }, POLE_END = 0.2;
/** Điểm (x, y, z) có nằm trên cán của lá cờ này không. */
export function onPole(f: { top: readonly number[]; axis: readonly number[]; pole?: number }, x: number, y: number, z: number): boolean {
  const [ax, ay, az] = f.axis, dx = x - f.top[0], dy = y - f.top[1], dz = z - f.top[2];
  const s = Math.max(-POLE_END, Math.min((f.pole ?? 0) + POLE_END, dx * ax + dy * ay + dz * az));
  return Math.hypot(dx - ax * s, dy - ay * s, dz - az * s) < (Math.abs(ay) > 0.95 ? POLE_R.upright : POLE_R.slanted);
}
/** Các chỗ cắm cờ tường được vẽ. */
export const shownWallFlags = (mapId: string): WallFlag[] => (FLAGS_IN_PLAY ? WALL_FLAGS[mapId] ?? [] : []);

/** Hướng ra khỏi tường (ngang) của một chỗ cắm cờ. */
export function wallOut(f: WallFlag): THREE.Vector3 {
  const a = THREE.MathUtils.degToRad(f.yaw);
  return new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
}

/** Lá cờ (dạng cờ mặt tiền của Đà Nẵng) của các chỗ cắm cờ: mép cán dọc cột từ đầu cột xuống. */
export function wallFlagSpecs(list: WallFlag[]): MeshFlag[] {
  const k = WALL_FLAG, r = THREE.MathUtils.degToRad(k.rise);
  return list.map((f) => {
    const out = wallOut(f);
    const dir = out.clone().multiplyScalar(Math.cos(r)).add(new THREE.Vector3(0, Math.sin(r), 0));
    const top = new THREE.Vector3(f.x, f.y, f.z).addScaledVector(dir, k.pole - k.inset);
    // hướng dọc tường (flagFrame chọn phía xuôi gió)
    const along = new THREE.Vector3(out.z, 0, -out.x);
    return { top: top.toArray(), axis: dir.clone().negate().toArray(), fly: along.toArray(), h: k.h, w: k.w, pole: k.pole };
  });
}

/** Cột (gộp một lưới) + lá cờ bay của các chỗ cắm cờ. */
export function buildWallFlags(list: WallFlag[]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wall-flags';
  g.userData.spots = list;
  // đạn bay xuyên cờ, không để lại vết (không có hộp va chạm; lưới lỗ đạn bỏ qua)
  g.userData.noBulletHoles = true;
  // Vùng quanh mỗi lá cờ: tường phía sau cũng không để lại vết đạn / dao (người dùng 2026-12-21)
  g.userData.noMarkSpheres = list.map((f) => [f.x, f.y, f.z, WALL_FLAG.pole + WALL_FLAG.w + 0.5]);
  if (!list.length) return g;
  const k = WALL_FLAG, r = THREE.MathUtils.degToRad(k.rise);
  const parts: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (const f of list) {
    const out = wallOut(f);
    const dir = out.clone().multiplyScalar(Math.cos(r)).add(new THREE.Vector3(0, Math.sin(r), 0));
    const base = new THREE.Vector3(f.x, f.y, f.z);
    const rod = new THREE.CylinderGeometry(k.radius, k.radius, k.pole, 6);
    rod.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    rod.translate(...base.clone().addScaledVector(dir, k.pole / 2).toArray());
    parts.push(rod.toNonIndexed());
    const ball = new THREE.SphereGeometry(k.ball, 8, 6);
    ball.translate(...base.clone().addScaledVector(dir, k.pole + k.ball * 0.6).toArray());
    parts.push(ball.toNonIndexed());
  }
  const merged = mergeSoup(parts);
  const poles = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ color: k.color, metalness: 0.6, roughness: 0.4 }));
  poles.name = 'wall-flag-poles';
  poles.castShadow = poles.receiveShadow = true;
  g.add(poles, buildMeshFlags(wallFlagSpecs(list)));
  return g;
}

/** Gộp các lưới không chỉ số (position + normal) thành một. */
function mergeSoup(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const n = parts.reduce((s, p) => s + p.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array as Float32Array, o * 3);
    nor.set(p.attributes.normal.array as Float32Array, o * 3);
    o += p.attributes.position.count;
    p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}
