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
 * Chỗ cắm cờ từng map (toạ độ của MapData; Huế trong khung của nhóm map Huế). Dò bằng scripts/wall-flag-spots.mjs
 * --find trên chính hình của map, kiểm lại bằng --check: lá cờ bay (cộng biên độ gió) không vướng ban công, mái hiên,
 * mái che cửa sổ, biển, máy lạnh, trên / dưới thoáng 0,6 m; chân cột trên mặt tường trơn, không ở cửa sổ; trước mặt là
 * phố rộng (≥ 6 m, phần lớn ≥ 14 m), không phải ngõ chật. Người dùng 2026-12-13: "đừng cắm bừa vào những chỗ có ban công
 * hoặc hiên nhà hoặc chật", "không cắm cờ ở cửa sổ" — các chỗ cũ chọn tay đều vướng ban công / mái che cửa sổ ngay trên hoặc dưới cột.
 */
export const WALL_FLAGS: Record<string, WallFlag[]> = {
  ha_noi: [
    { x: -13.65, y: 8.3, z: -12.08, yaw: 180 },
    { x: 51.92, y: 5.3, z: 52.85, yaw: -90 },
    { x: -53.65, y: 5, z: 51.92, yaw: 180 },
    { x: 51.92, y: 6.5, z: -47.4, yaw: -90 },
    { x: -47.92, y: 6.5, z: -51.4, yaw: 90 },
    { x: -1.65, y: 5, z: 55.92, yaw: 180 },
    { x: 24.08, y: 5.3, z: 13.85, yaw: 90 },
    { x: -10.65, y: 6.5, z: -55.92, yaw: 0 },
    { x: -47.92, y: 5.3, z: -13.9, yaw: 90 },
  ],
  sai_gon: [
    { x: -15.92, y: 5.3, z: 1.35, yaw: 90 },
    { x: 77.35, y: 6.5, z: 35.73, yaw: 180 },
    { x: 27.92, y: 5, z: -50.65, yaw: -90 },
    { x: 15.92, y: 5.3, z: 61.1, yaw: -90 },
    { x: -24.08, y: 5, z: -61.65, yaw: -90 },
    { x: 56.08, y: 5.3, z: -26.65, yaw: 90 },
    { x: -15.92, y: 5, z: 57.35, yaw: 90 },
    { x: -15.92, y: 5, z: -37.9, yaw: 90 },
    { x: 5.35, y: 5.3, z: 39.92, yaw: 180 },
  ],
  hue: [
    { x: 12.04, y: 6.7, z: 6.6, yaw: 90 },
    { x: 62.6, y: 4.7, z: -61.48, yaw: 0 },
    { x: -65.98, y: 4.7, z: 27.6, yaw: 90 },
    { x: -33.02, y: 4.7, z: -58.9, yaw: -90 },
    { x: 56.98, y: 4.7, z: 54.6, yaw: -90 },
    { x: 60.85, y: 4.7, z: 2.98, yaw: 180 },
    { x: 3.02, y: 4.7, z: 53.85, yaw: 90 },
    { x: 15.04, y: 4.7, z: -57.4, yaw: 90 },
    { x: -29.98, y: 4.7, z: -13.9, yaw: 90 },
  ],
};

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
