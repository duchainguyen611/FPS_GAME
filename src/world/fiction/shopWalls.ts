import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Tường trong quán mở cửa của Thành Phố, Ngõ Nhỏ. File .glb vẽ nó bằng một tấm phẳng 3,3 × 2,4 m nâu đen (map_v2.py: '#3a322b'), ở mức Cao nhìn
 * thành mảng đen bên đường (người dùng 2027-01-01: "soát cả 4 map … chỗ nào tối tối đen đen thì sửa"). Ở đây quét vôi lại mỗi quán một màu
 * sáng, chân tường ốp gạch men cao 0,9 m có viền. File gốc giữ nguyên; thêm một lệnh vẽ cho cả map.
 */
const LIME = [0xcdbd98, 0xb9c6a8, 0xa9c0c2, 0xd3b184, 0xc9c3b2, 0xc4a596], TILE = [0xe2ded0, 0xcfdcd3, 0xdcd0b6], TRIM = [0x4d7f6a, 0x9c5340, 0x4a6f93];
/** Cỡ tấm trong file; gạch: số cột, số hàng, khe hở (m); gạch nổi khỏi tường (m). */
const W = 3.3, H = 2.4, COLS = 11, ROWS = 3, GAP = 0.008, OUT = 0.006;

/** Màu hai loại tấm nền quán trong file ('#3a322b', '#2e2722'), đã nhân hệ số tối dần 0,78–1 theo độ cao. */
const isPanel = (r: number, g: number, b: number) => r > 0.12 && r < 0.26 && Math.abs(g / r - 0.855) < 0.04 && Math.abs(b / r - 0.74) < 0.05;
interface Panel { c: THREE.Vector3; n: THREE.Vector3 }
const pick = (p: THREE.Vector3, k: number, n: number) => Math.abs(Math.round(p.x * 7.3) * 31 + Math.round(p.z * 5.1) * 17 + k) % n;

/** Sơn lại các tấm nền quán của `glb`; trả về lưới gạch ốp chân tường (null: không có quán nào). */
export function paintShopWalls(glb: THREE.Object3D): THREE.Mesh | null {
  const panels: Panel[] = [], q = [0, 1, 2].map(() => new THREE.Vector3()), ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3(), col = new THREE.Color();
  glb.updateMatrixWorld(true);
  glb.traverse((o) => {
    const m = o as THREE.Mesh, mat = m.material as THREE.Material;
    if (!m.isMesh || Array.isArray(m.material) || mat.name !== 'env' || m.name.startsWith('col_')) return;
    const pos = m.geometry.getAttribute('position'), tint = m.geometry.getAttribute('color'), idx = m.geometry.index;
    if (!tint) return;
    const todo = new Map<number, [Panel, number]>();
    for (let t = 0, len = idx ? idx.count : pos.count; t < len; t += 3) {
      const tri = [t, t + 1, t + 2].map((i) => (idx ? idx.getX(i) : i));
      if (!isPanel(tint.getX(tri[0]), tint.getY(tri[0]), tint.getZ(tri[0]))) continue;
      tri.forEach((i, k) => q[k].fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
      n.crossVectors(ab.subVectors(q[1], q[0]), ac.subVectors(q[2], q[0]));
      const area = n.length() / 2;
      if (Math.abs(area - W * H / 2) > 0.06 || Math.abs(n.y) > area * 0.1) continue;   // đúng mặt lớn đứng của tấm nền
      n.normalize();
      // Nửa hình chữ nhật: tâm tấm là trung điểm cạnh huyền
      const long = [[q[0], q[1]], [q[1], q[2]], [q[2], q[0]]].sort((a, b) => b[0].distanceTo(b[1]) - a[0].distanceTo(a[1]))[0], mid = long[0].clone().add(long[1]).multiplyScalar(0.5);
      let p = panels.find((w) => w.c.distanceTo(mid) < 0.02 && w.n.dot(n) > 0.9);
      if (!p) panels.push(p = { c: mid, n: n.clone() });
      tri.forEach((i, k) => todo.set(i, [p, q[k].y]));
    }
    for (const [i, [p, y]] of todo) {
      col.setHex(LIME[pick(p.c, 0, LIME.length)]).multiplyScalar(y < p.c.y ? 0.85 : 1);
      tint.setXYZ(i, col.r, col.g, col.b);
    }
    if (todo.size) tint.needsUpdate = true;
  });
  if (!panels.length) return null;
  const mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 });
  mt.name = 'gach_quan'; mt.userData.surface = -1;
  const mesh = new THREE.Mesh(mergeGeometries(panels.map(skirting))!, mt);
  mesh.name = 'gach_quan'; mesh.receiveShadow = true;
  mesh.userData.panels = panels.length;
  return mesh;
}

/**
 * Ba hàng gạch 30 cm và đường viền trên cùng. Khe giữa các viên lấp bằng dải vữa cùng màu tường vôi, cùng mặt phẳng với gạch: để hở thấy
 * tường lùi sau 6 mm thì bước tính góc tối lúc thấy khe lúc không, khe nháy khi nhích máy quay (người dùng 2027-01-02).
 */
function skirting({ c, n }: Panel): THREE.BufferGeometry {
  const u = new THREE.Vector3(0, 1, 0).cross(n).normalize(), pos: number[] = [], nor: number[] = [], col: number[] = [], k = W / COLS, tone = new THREE.Color(), face = TILE[pick(c, 3, TILE.length)], trim = TRIM[pick(c, 5, TRIM.length)];
  const quad = (u0: number, u1: number, y0: number, y1: number, hex: number, shade: number) => {
    tone.setHex(hex).multiplyScalar(shade);
    for (const [a, y] of [[u0, y0], [u1, y0], [u1, y1], [u0, y0], [u1, y1], [u0, y1]]) {
      pos.push(c.x + u.x * a + n.x * OUT, c.y - H / 2 + y, c.z + u.z * a + n.z * OUT); nor.push(n.x, n.y, n.z); col.push(tone.r, tone.g, tone.b);
    }
  };
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) quad(-W / 2 + i * k + GAP / 2, -W / 2 + (i + 1) * k - GAP / 2, j * k + GAP / 2, (j + 1) * k - GAP / 2, face, 0.84 + 0.05 * j + 0.06 * pick(c, i * 7 + j * 13, 3) / 2);
  quad(-W / 2, W / 2, ROWS * k, ROWS * k + 0.06, trim, 1);
  const lime = LIME[pick(c, 0, LIME.length)], grout = (u0: number, u1: number, y0: number, y1: number) => quad(u0, u1, y0, y1, lime, 0.85 + (0.15 * (y0 + y1)) / 2 / H), g2 = GAP / 2;
  for (let j = 0; j <= ROWS; j++) grout(-W / 2, W / 2, Math.max(0, j * k - g2), j < ROWS ? j * k + g2 : j * k);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i <= COLS; i++) grout(Math.max(-W / 2, -W / 2 + i * k - g2), Math.min(W / 2, -W / 2 + i * k + g2), j * k + g2, (j + 1) * k - g2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
