import * as THREE from 'three';
import type { Down, MobNodes } from '../zodiac';
import { mix, sat, span, type Foot, type P3, type Rig } from './khungB';

/** Đồ nghề chung cho cú gục riêng của quái dựng trên khungB. Mặt con vật nhìn về −Z: ngả ra sau là xoay +X, chúi tới trước là −X, đổ sang phải là −Z. */
export type Die = (n: MobNodes, k: number, s: 1 | -1, F: Foot[], r: Rig) => number;
export type Limp = (n: MobNodes, k: number, s: 1 | -1, r: Rig) => void;
/** Một cú gục trọn bộ, trải thẳng vào `species({ ...GUC, … })`. */
export interface Guc { down: Down; die: Die; limp?: Limp }
export const SIDES = [1, -1] as const;
const A = new THREE.Vector3(), Q = new THREE.Quaternion(), P = new THREE.Quaternion(), E = new THREE.Euler();
/** Đặt hướng theo thứ tự xoay cho trước. */
export const quay = (o: THREE.Object3D, x: number, y: number, z: number, order: THREE.EulerOrder = 'YXZ') => { o.quaternion.setFromEuler(E.set(x, y, z, order)); };
/** Hai chi trước của con bốn chân đứng đầu danh sách, phải rồi trái. */
export const benCua = (i: number): 1 | -1 => (i % 2 ? -1 : 1);
/** Bốn chân (hoặc hai) buông theo thân khi nằm nghiêng bên `s`: chân dưới nằm bệt, chân trên gác hờ. `hop` dang ra, `duoi` duỗi. */
export function buongChan(F: Foot[], k: number, tu: number, het: number, s: 1 | -1, tren = 0.55, xoe = 0) {
  F.forEach((f, i) => { const q = benCua(i), truoc = i < 2 && F.length > 2; f.air = Math.max(f.air, span(k, tu, tu + 0.14)); f.lie = span(k, het, Math.min(1, het + 0.22)) * (q === s ? 1 : tren); f.z += (truoc ? -1 : 1) * xoe * span(k, tu, het); });
}
/**
 * Cánh tay mềm: từ buông thõng dưới vai tới nằm trên đất. `vai`: khớp cha và chỗ của vai trong hình gốc (bên phải);
 * `nam`: bàn tay nằm cách vai bao xa trên mặt đất (x ra ngoài, z), `cao`: độ cao bàn tay khi nằm.
 */
export function buongTay(n: MobNodes, r: Rig, q: 1 | -1, vai: [string, number, number, number], treo: P3, nam: [number, number], cao: number, k: number, nay = 0) {
  r.point(n, vai[0], [vai[1] * q, vai[2], vai[3]], A); const x = A.x + mix(treo[0] * q, nam[0], k), y = Math.max(cao, mix(A.y + treo[1], cao, k)) + nay, z = A.z + mix(treo[2], nam[1], k); r.reach(n, q > 0 ? 'a1R' : 'a1L', x, y, z, q * 0.6, 0.35, 0.4);
}
/** Món cầm trong tay (gậy, khiên, dây): xoay sao cho hướng của nó trong hệ con vật là (x, y, z). */
export function huongMon(n: MobNodes, r: Rig, cha: string, mon: THREE.Object3D, x: number, y: number, z: number, order: THREE.EulerOrder = 'YXZ') { mon.quaternion.copy(r.spin(n, cha, Q).invert()).multiply(P.setFromEuler(E.set(x, y, z, order))); }
/** Món rời khỏi người rơi xuống chỗ `toi` trong hệ con vật; `goc`: gốc của món trong hình gốc, `k` 0 còn trên người. */
export function roiMon(n: MobNodes, r: Rig, cha: string, chaGoc: P3, mon: THREE.Object3D, toi: P3, huong: P3, k: number) {
  if (k <= 0) return; r.point(n, cha, chaGoc, A); r.spin(n, cha, Q).invert(); const p = A.set(toi[0] - A.x, toi[1] - A.y, toi[2] - A.z).applyQuaternion(Q); mon.position.lerp(p, k); mon.quaternion.slerp(Q.multiply(P.setFromEuler(E.set(...huong))), k);
}
/** Rung tắt dần trong khoảng a…b. */
export const rung = (k: number, a: number, b: number, nhip: number) => Math.sin(k * nhip) * (k > a && k < b ? 1 - sat((k - a) / (b - a)) : 0);
