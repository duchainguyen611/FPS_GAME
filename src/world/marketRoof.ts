import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Mặt dưới mái chợ khu B Thành Phố (người dùng 2027-01-01: "cái đen đen" trên đầu): trong file .glb mái chỉ là một tấm phẳng sẫm 33 × 37 m,
 * đứng dưới nhìn lên thành một mảng tối loang lổ. Ở đây ốp thêm tôn sóng sáng màu, vì kèo và xà gồ thép, tấm nhựa lấy sáng. Chỉ là hình,
 * cao trên 5,1 m nên không ai chạm tới; đạn và lựu vẫn dùng hộp của tấm mái cũ. Hai lệnh vẽ.
 */
const ROOF = {
  /** Mép mái và mặt dưới tấm mái của file (m). */ x0: 31.5, x1: 64.5, z0: 3.5, z1: 40.5, y: 5.8,
  /** Bốn hàng cột (x) và hai hàng cột (z). */ cols: [32.6, 42.87, 53.13, 63.4], rows: [4.6, 39.4],
  /** Tôn: bề rộng một sóng, độ sâu sóng. */ wave: 0.32, deep: 0.035,
  /** Tấm lấy sáng: tim x, bề rộng, các đoạn z (né dây đèn ống ở x 40, 48, 56). */ light: [36.1, 45.4, 50.6, 59.9], lightW: 0.96, lightZ: [[7.4, 17.6], [26.4, 36.6]],
};
const TIN = 0xd9d8cc, STEEL = 0x5b8562, PURLIN = 0xa3aaa2;

function paint(g: THREE.BufferGeometry, hex: number) {
  const c = new THREE.Color(hex), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
/** Thanh hộp nối hai điểm, tiết diện w × h. */
function bar(a: THREE.Vector3, b: THREE.Vector3, w: number, h: number, hex: number) {
  const d = b.clone().sub(a), g = new THREE.BoxGeometry(w, h, d.length());
  g.applyMatrix4(new THREE.Matrix4().lookAt(b, a, Math.abs(d.y) > 0.99 * d.length() ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)));
  return paint(g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), hex);
}
/** Tôn sóng hình thang chạy dọc z, mặt quay xuống. */
function tin() {
  const R = ROOF, top = R.y - 0.02, low = top - R.deep, pos: number[] = [], line: [number, number][] = [];
  for (let x = R.x0; x < R.x1; x += R.wave) for (const [k, y] of [[0, top], [0.5, top], [0.62, low], [0.88, low]] as const) line.push([Math.min(x + k * R.wave, R.x1), y]);
  line.push([R.x1, top]);
  for (let i = 0; i + 1 < line.length; i++) {
    const [xa, ya] = line[i], [xb, yb] = line[i + 1];
    if (xb - xa < 1e-4) continue;
    pos.push(xa, ya, R.z0, xb, yb, R.z0, xb, yb, R.z1, xa, ya, R.z0, xb, yb, R.z1, xa, ya, R.z1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, TIN);
}

/** Dựng mặt dưới mái chợ (null: bản đồ không có). */
export function buildMarketRoof(mapId: string): THREE.Group | null {
  if (mapId !== 'sai_gon') return null;
  const R = ROOF, v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), geos = [tin()], [za, zb] = R.rows, top = 5.62, low = 5.2;
  // Vì kèo giàn trên bốn hàng cột, thanh bụng chữ W
  const bays = 24, step = (zb - za) / bays;
  for (const x of R.cols) {
    geos.push(bar(v(x, top, za), v(x, top, zb), 0.1, 0.08, STEEL), bar(v(x, low, za), v(x, low, zb), 0.1, 0.08, STEEL));
    for (let i = 0; i < bays; i++) geos.push(bar(v(x, i % 2 ? low : top, za + i * step), v(x, i % 2 ? top : low, za + (i + 1) * step), 0.05, 0.05, STEEL));
  }
  for (const z of R.rows) geos.push(bar(v(R.cols[0], low, z), v(R.cols[3], low, z), 0.1, 0.16, STEEL));
  // Xà gồ đỡ tôn
  for (let i = 0; i <= 12; i++) { const z = R.z0 + 0.2 + i * (R.z1 - R.z0 - 0.4) / 12; geos.push(bar(v(R.x0, 5.705, z), v(R.x1, 5.705, z), 0.06, 0.09, PURLIN)); }
  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  steel.name = 'mai_cho';
  steel.userData.surface = -1;   // không loang bẩn: trần phải sáng đều
  const roof = new THREE.Mesh(mergeGeometries(geos)!, steel);
  roof.name = 'mai_cho';
  roof.receiveShadow = true;
  const panes = R.light.flatMap((x) => R.lightZ.map(([a, b]) => new THREE.PlaneGeometry(R.lightW, b - a).rotateX(Math.PI / 2).translate(x, R.y - 0.02 - R.deep - 0.004, (a + b) / 2)));
  const sky = new THREE.Mesh(mergeGeometries(panes)!, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.58, 0.62, 0.6) }));
  sky.name = 'mai_cho_lay_sang';
  const g = new THREE.Group();
  g.name = 'market_roof';
  g.add(roof, sky);
  return g;
}
