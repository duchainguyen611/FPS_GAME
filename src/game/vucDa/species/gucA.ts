import * as THREE from 'three';
import type { MobNodes } from '../zodiac';
import { dungChan, type Chan, type The } from './khungA';
import { mix } from './khungB';

/** Đồ nghề cho cú gục riêng của quái dựng bằng khungA. Mặt con vật nhìn về −Z: ngả ra sau là xoay +X, chúi tới trước là −X; đổ sang phải là −Z. */
export type Guc = (n: MobNodes, k: number, s: 1 | -1) => number;
export type Buong = (n: MobNodes, k: number, s: 1 | -1, dat: number) => void;
export const SIDES = [1, -1] as const;
const A = new THREE.Vector3(), H = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), PQ = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), N = new THREE.Matrix4();
const HUONG = Array.from({ length: 27 }, (_, i) => new THREE.Vector3((i % 3) - 1, (Math.floor(i / 3) % 3) - 1, Math.floor(i / 9) - 1)).filter((v) => v.lengthSq() > 0);
const RIA = new WeakMap<THREE.BufferGeometry, THREE.Vector3[]>();
/** Các điểm rìa của những lưới gắn thẳng vào khớp: đủ để biết khớp có chìm xuống đất hay không mà không phải duyệt mọi đỉnh. */
function ria(o: THREE.Object3D): THREE.Vector3[] {
  const g = luoi(o); let r = RIA.get(g);
  if (!r) { const a = g.attributes.position; r = HUONG.map((h) => { let far = -Infinity, at = 0; for (let i = 0; i < a.count; i++) { const d = h.x * a.getX(i) + h.y * a.getY(i) + h.z * a.getZ(i); if (d > far) { far = d; at = i; } } return new THREE.Vector3().fromBufferAttribute(a, at); }); RIA.set(g, r); }
  return r;
}
const LOW = new THREE.Vector3(), W = new THREE.Vector3();
/** Nhấc khớp `o` (con của `than`, hoặc ngang hàng khi `than` bỏ trống) quanh gốc của nó cho tới khi không điểm nào thấp hơn mặt đất `y`. `con`: khúc nối tiếp gắn trong `o`; (`x`, `z`): phía khớp sẽ duỗi ra, để khớp đang chỉ thẳng xuống không nhảy lung tung. */
export function khongChim(o: THREE.Object3D, than: THREE.Object3D | null, y: number, x: number, z: number, con?: THREE.Object3D) {
  if (than) { than.updateMatrix(); W.copy(o.position).applyMatrix4(than.matrix); PQ.copy(than.quaternion); } else { W.copy(o.position); PQ.identity(); } con?.updateMatrix();
  for (let n = 0; n < 4; n++) {
    let low = y - 0.02, hit = false; R.copy(PQ).multiply(o.quaternion);
    for (const p of ria(o)) { A.copy(p).applyQuaternion(R).add(W); if (A.y < low) { low = A.y; LOW.copy(A); hit = true; } }
    if (con) for (const p of ria(con)) { A.copy(p).applyMatrix4(con.matrix).applyQuaternion(R).add(W); if (A.y < low) { low = A.y; LOW.copy(A); hit = true; } }
    if (!hit) return; LOW.sub(W); const L = LOW.length(), f = (0.6 * L * Math.min(1, (4 * (y - low)) / L)) / (Math.hypot(x, z) || 1), dx = LOW.x + x * f, dz = LOW.z + z * f, h = Math.hypot(dx, dz) || 1, v = Math.max(-0.999, Math.min(0.999, (y - W.y) / L)), k = Math.sqrt(1 - v * v) / h;
    D.set(dx * k, v, dz * k); H.copy(LOW).divideScalar(L); Q.setFromUnitVectors(H, D).multiply(R); o.quaternion.copy(PQ).invert().multiply(Q);
  }
}
const YEN: The = { t: 0, r: 0, g: 0, w: 0, w0: 0, h: 0, a: 0, s: 0, lao: 0, d: 0, o: 0, b: 0, rung: 0 };

/** Dời gốc khớp để phép xoay đang đặt trở thành xoay quanh điểm `c` (toạ độ trong khớp). */
export function quanh(o: THREE.Object3D, x: number, y: number, z: number) { A.set(x, y, z); o.position.add(A).sub(H.copy(A).applyQuaternion(o.quaternion)); }

const luoi = (o: THREE.Object3D) => (((o as THREE.Mesh).isMesh ? o : o.children.find((c) => (c as THREE.Mesh).isMesh)) as THREE.Mesh).geometry;
const NGON = new WeakMap<THREE.BufferGeometry, THREE.Vector3>();
/** Đầu mút xa gốc nhất của lưới gắn thẳng vào khớp (đầu búa, đầu ngón tay). */
function ngon(o: THREE.Object3D): THREE.Vector3 {
  const g = luoi(o); let v = NGON.get(g);
  if (!v) { const a = g.attributes.position; let far = 0; v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { A.fromBufferAttribute(a, i); const l = A.lengthSq(); if (l > far) { far = l; v.copy(A); } } NGON.set(g, v); }
  return v;
}
/**
 * Buông một cánh tay cứng (con của `than`) xuống đất: đầu mút chỉ về hướng (`x`, `z`) và nằm ở độ cao `y` so với mặt đất, nối từ thế đang có theo `w`.
 * `mut`: đầu mút trong khớp, bỏ trống thì tự tìm.
 */
export function tha(o: THREE.Object3D, than: THREE.Object3D, x: number, z: number, y: number, w: number, mut?: THREE.Vector3) {
  if (w <= 0) return; const tip = mut ?? ngon(o), L = tip.length(), d = Math.hypot(x, z) || 1;
  than.updateMatrix(); A.copy(o.position).applyMatrix4(than.matrix); const v = Math.max(-0.999, Math.min(0.95, (y - A.y) / L)), h = Math.sqrt(1 - v * v);
  D.set((x / d) * h, v, (z / d) * h).applyQuaternion(Q.copy(than.quaternion).invert());
  // Quay theo đường ngắn nhất từ hướng đang chỉ, nên tay không bao giờ lật vòng giữa hai khung hình
  H.copy(tip).normalize().applyQuaternion(o.quaternion); o.quaternion.premultiply(PQ.identity().slerp(R.setFromUnitVectors(H, D), Math.min(1, w)));
}
/** Đặt một vật (con của `than`) tại chỗ và hướng tính theo mặt đất, nối từ thế đang có theo `w`. */
export function dat(o: THREE.Object3D, than: THREE.Object3D, p: THREE.Vector3, r: THREE.Quaternion, w: number) {
  than.updateMatrix(); M.copy(than.matrix).invert(); o.position.lerp(A.copy(p).applyMatrix4(M), w); o.quaternion.slerp(Q.copy(than.quaternion).invert().multiply(r), w);
}
/** Như {@link dat}, cho vật gắn sâu nhiều tầng: `cha` là chuỗi khớp cha từ ngoài vào trong. */
export function datXa(o: THREE.Object3D, cha: THREE.Object3D[], p: THREE.Vector3, r: THREE.Quaternion, w: number) {
  M.identity(); PQ.identity(); for (const c of cha) { c.updateMatrix(); M.multiply(c.matrix); PQ.multiply(c.quaternion); }
  o.position.lerp(A.copy(p).applyMatrix4(M.invert()), w); o.quaternion.slerp(PQ.invert().multiply(r), w);
}
/**
 * Cụm chân một lưới ({@link xoChan}); `ngang`: khép hai hàng chân vào giữa thân khi nằm nghiêng. `theo` 0: đế đứng trên đất cao độ `y`, dạt đi (`dx`, `dz`), hông bám thân nên chân khuỵu theo thân; 1: buông theo thân, vung quanh hông `rx`, co còn `co` lần.
 */
export function cumChan(o: THREE.Object3D, than: THREE.Object3D, hx: number, hy: number, theo: number, y: number, dx = 0, dz = 0, rx = 0, co = 1, ngang = 1) {
  than.updateMatrix(); o.matrixAutoUpdate = false; const e = o.matrix.elements; A.set(hx, hy, 0).applyMatrix4(than.matrix);
  const vx = (A.x - hx - dx) / hy, vy = (A.y - y) / hy, vz = (A.z - dz) / hy, a = [1, 0, 0, 0, vx, vy, vz, 0, 0, 0, 1, 0, dx, y, dz, 1];
  M.compose(A.set(hx, hy, 0), Q.setFromEuler(E.set(rx, 0, 0)), H.set(ngang, co, 1)); M.premultiply(than.matrix).multiply(N.makeTranslation(-hx, -hy, 0));
  for (let i = 0; i < 16; i++) e[i] = mix(a[i], M.elements[i], theo);
  if (theo > 0) { let low = y; for (const p of ria(o)) low = Math.min(low, e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]); e[13] += y - low; }
  o.matrixWorldNeedsUpdate = true;
}
/** Chân hai khúc: `theo` 0 chống trên đất cao độ `y`, bàn chân dạt `dz`; 1 buông theo thân, vung hông `rx`, gập gối `gx`; (`px`, `pz`): phía chân duỗi ra khi con vật đã nằm. */
export function chanKhop(dui: THREE.Object3D, cang: THREE.Object3D, c: Chan, than: THREE.Object3D, theo: number, y: number, dx: number, dz: number, rx: number, gx: number, px: number, pz: number) {
  dungChan(dui, cang, c, than, YEN, 0, 0, 0, dz, y, dx); if (theo <= 0) return;
  dui.quaternion.slerp(R.copy(than.quaternion).multiply(Q.setFromEuler(E.set(rx, 0, 0))), theo); cang.rotation.x = mix(cang.rotation.x, gx, theo); khongChim(dui, null, y, px, pz, cang);
}
