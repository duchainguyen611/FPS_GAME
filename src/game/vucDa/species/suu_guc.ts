import * as THREE from 'three';
import type { Down } from '../zodiac';
import { chanKhop, cumChan, dat as datVat, khongChim, quanh, SIDES, tha, type Buong, type Guc } from './gucA';
import { bump, mix, plunge, sat, span } from './khungB';
import { CS, CST, CT, CTT } from './suu_hinh';

/** Cú gục riêng của năm quái con Sửu. */
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), KHUC = new THREE.Vector3(0, -0.431, 0), CANG = new THREE.Vector3(0, -0.432, 0), TRUC = new THREE.Vector3(0, 1, 0), LAN = new THREE.Quaternion();

/** Bọ Than: bị hất tung, lật ngửa giữa không trung, rơi trên lưng cong rồi lắc lư, sáu chân quờ vài cái rồi co lại. */
export const BO: Down = { secs: 1.05, from: 0.2, hit: 0.52, lie: 0.45, on: ['than', 'c0', 'c1'] };
export const boGuc: Guc = (n, k, s) => {
  const roll = span(k, 0.04, 0.5), rock = Math.sin((k - 0.52) * 24) * 0.3 * span(k, 0.5, 0.56) * (1 - span(k, 0.56, 1)), T = n.than;
  T.rotation.set(0.3 * bump(k, 0, 0.5) + 0.1 * span(k, 0.5, 0.9), s * 0.7 * roll, -s * (Math.PI - 0.22) * roll + rock, 'YXZ'); quanh(T, 0, 0.45, 0); T.position.x += s * 0.3 * roll;
  const open = 0.05 + 0.4 * bump(k, 0.05, 0.5); n.c0.rotation.set(-open * 0.26, open, open); n.c1.rotation.set(-open * 0.26, -open, -open); return 0.42 * bump(k, 0.02, 0.52) + 0.05 * bump(k, 0.52, 0.66);
};
export const boBuong: Buong = (n, k, _s, dat) => {
  const loose = span(k, 0.03, 0.2), curl = span(k, 0.62, 0.95), kick = 0.3 * Math.sin(k * 48) * (1 - curl);
  cumChan(n.l0, n.than, 0, 0.42, loose, dat, 0, 0, kick, 1 - 0.35 * curl); cumChan(n.l1, n.than, 0, 0.42, loose, dat, 0, 0, -kick, 1 - 0.28 * curl);
};

/** Hạt Đồng: cánh quạt khựng lại, rơi xuống xoay như con quay, chao mỗi lúc một rộng rồi lăn ra nằm; trục cánh gãy gập. */
export const HAT: Down = { secs: 1.15, from: 0.15, hit: 0.45, lie: 0.4, on: ['than'] };
export const hatGuc: Guc = (n, k, s) => {
  const drop = sat(k / 0.45), wide = span(k, 0.42, 0.78), tip = plunge(k, 0.6, 0.82), turn = s * (7 * drop + 9 * span(k, 0.45, 1)), lean = mix(0.12 * drop + 0.28 * wide, 1.34, tip) - 0.1 * bump(k, 0.82, 0.94);
  // Nghiêng quanh mũi hạt: hướng nghiêng chạy vòng như con quay sắp đổ
  n.than.rotation.set(0, turn, -s * lean, 'YXZ'); n.than.position.x += s * 0.1 * tip; n.quat.rotation.set(0, (s > 0 ? -5.58 : -6.23) * (1 - (1 - sat(k / 0.5)) ** 2), s * 0.75 * span(k, 0.66, 0.8)); n.tua.rotation.set(0, 0, -s * 0.6 * tip); n.tua.scale.set(1 - 0.3 * tip, 1, 1 - 0.3 * tip);
  return 0.14 * bump(k, 0.45, 0.58);
};

/** Thợ Rèn Đầu Bò: tay lỏng ra, búa đổ sập xuống đất trước, người loạng choạng rồi ngã ngửa. */
export const REN: Down = { secs: 1.25, from: 0.36, hit: 0.68, lie: 0.5, on: ['than', 'dau'] };
export const renGuc: Guc = (n, k, s) => {
  const jolt = bump(k, 0, 0.18), sag = span(k, 0.08, 0.36), top = plunge(k, 0.36, 0.68), hop = bump(k, 0.68, 0.84), rest = span(k, 0.68, 0.95), T = n.than;
  T.rotation.set(-0.16 * jolt + 0.12 * sag + 1.36 * top - 0.06 * hop, -s * 0.12 * top, s * (0.06 * sag + 0.05 * top)); T.position.y -= 0.18 * sag; T.position.z -= 0.35 * top;
  n.dau.rotation.set(-0.3 * jolt + 0.1 * sag + 0.18 * top - 0.4 * hop, s * 0.45 * rest, 0); return 0.05 * hop;
};
export const renBuong: Buong = (n, k, s, dat) => {
  const drop = plunge(k, 0.08, 0.36), bang = bump(k, 0.36, 0.48), top = plunge(k, 0.38, 0.7), hop = bump(k, 0.7, 0.86), lie = span(k, 0.46, 0.7), loose = span(k, 0.1, 0.4);
  // Hai khúc tay nối nhau: buông thõng khi rời búa, rồi khuỷu chạm đất trước, bàn tay theo sau
  const slack = span(k, 0.02, 0.3); n.tay.quaternion.slerp(Q.setFromEuler(E.set(0.1, 0, 0.2)), slack); n.cang.quaternion.slerp(Q.setFromEuler(E.set(0.45, 0, 0.1)), slack);
  tha(n.tay, n.than, 1, s > 0 ? -0.1 : 0.5, dat + 0.12 + 0.08 * hop, top, KHUC); khongChim(n.tay, n.than, dat, 1, s > 0 ? -0.1 : 0.5); n.cang.position.copy(KHUC).applyQuaternion(n.tay.quaternion).add(n.tay.position);
  tha(n.cang, n.than, 1, s > 0 ? -0.6 : 0.9, dat + 0.12 + 0.12 * hop, top, CANG); khongChim(n.cang, n.than, dat, 1, s > 0 ? -0.6 : 0.9); tha(n.tayT, n.than, -1, s > 0 ? 0.7 : -0.3, dat + 0.12 + 0.1 * hop, Math.max(0.4 * loose, top)); khongChim(n.tayT, n.than, dat, -1, s > 0 ? 0.7 : -0.3);
  n.ban.position.copy(CANG).applyQuaternion(n.cang.quaternion).add(n.cang.position); n.ban.quaternion.copy(n.cang.quaternion).multiply(Q.setFromEuler(E.set(-0.4, 0, 0)));
  // Búa rời tay: đầu nặng rơi tới trước, nảy một cái rồi lăn nằm ngang quanh cán
  const over = span(k, 0.4, 0.54); LAN.setFromAxisAngle(TRUC, s * 1.57 * over);
  datVat(n.bua, n.than, P.set(0.82, dat + mix(mix(1.16, 0.35, drop), 0.25, over) + 0.1 * bang + 0.09 * bump(k, 0.4, 0.54), mix(-0.36, -0.62, drop)), Q.setFromEuler(E.set(mix(0.842, -1.571, drop) + 0.12 * bang, -0.35 * drop, 0.05)).multiply(LAN), span(k, 0.02, 0.1));
  cumChan(n.l0, n.than, 0.27, 0.9, lie, dat, 0.06 * loose, -0.1 * loose, s > 0 ? -0.22 : 0.05, 1); cumChan(n.l1, n.than, -0.27, 0.9, lie, dat, -0.06 * loose, 0.05 * loose, s > 0 ? 0.05 : -0.22, 1);
};

/** Lò Sống: hai chân đá vỡ vụn, cả cái lò sụp thẳng xuống, gật tới trước; tay rơi bịch xuống đất, cửa lò bật ra treo lủng lẳng. */
export const LO: Down = { secs: 1.15, from: 0.12, hit: 0.44, lie: 0.5, on: ['than'] };
export const loGuc: Guc = (n, k, s) => {
  const jolt = bump(k, 0, 0.14), drop = plunge(k, 0.12, 0.44), hop = bump(k, 0.44, 0.56), nod = plunge(k, 0.56, 0.76), rest = span(k, 0.76, 0.9), T = n.than;
  T.rotation.set(0.08 * jolt + 0.05 * bump(k, 0.14, 0.5) - 0.24 * nod + 0.05 * bump(k, 0.76, 0.88), s * 0.08 * drop, s * (0.1 * bump(k, 0.14, 0.44) - 0.12 * nod)); n.loi.scale.set(1, 1, 1 - 0.6 * span(k, 0.2, 0.5));
  const door = 1.5 * span(k, 0.4, 0.56) - 0.5 * nod + 0.3 * bump(k, 0.76, 0.96); n.c0.rotation.set(0, -door, 0); n.c1.rotation.set(0, 0.7 * door, -0.12 * rest); return 0.05 * hop;
};
export const loBuong: Buong = (n, k, _s, dat) => {
  const drop = plunge(k, 0.12, 0.44), thud = plunge(k, 0.3, 0.56), hop = bump(k, 0.56, 0.7);
  for (const q of SIDES) { tha(q > 0 ? n.tay : n.tayT, n.than, q, -0.55, dat + 0.2 + 0.1 * hop, thud); khongChim(q > 0 ? n.tay : n.tayT, n.than, dat, q, -0.55); cumChan(q > 0 ? n.l0 : n.l1, n.than, q * 0.36, 0.8, 0, dat, q * 0.12 * drop, -0.12 * drop); }
};

/** Nghé Từ Lực: quỵ hai chân trước, cắm mõm xuống đất gượng dậy, rồi lăn nghiêng cả thân, chân duỗi thẳng. */
export const NGHE: Down = { secs: 1.5, from: 0.5, hit: 0.76, lie: 0.6, on: ['than'] };
export const ngheGuc: Guc = (n, k, s) => {
  const jolt = bump(k, 0, 0.18), knee = span(k, 0.08, 0.32), top = plunge(k, 0.5, 0.76), hop = bump(k, 0.76, 0.9), hold = knee * (1 - top), rest = span(k, 0.74, 0.95), shiver = Math.sin(k * 95) * 0.015 * hold, T = n.than;
  T.rotation.set(0.12 * jolt - 0.27 * hold + shiver, s * 0.16 * top, -s * (0.05 * hold + 1.42 * top - 0.08 * hop), 'YXZ'); quanh(T, 0, 1.2, 0.7); T.position.y -= 0.12 * hold; T.position.x += s * 0.3 * top;
  n.dau.rotation.set(0.136 + 0.35 * jolt - 0.5 * hold - 0.1 * top + shiver, s * 0.2 * rest, s * (0.1 * hold + 0.3 * top - 0.12 * hop)); n.duoi.rotation.set(0.3 * hold, s * 0.4 * top, s * 0.5 * rest); return 0.05 * hop;
};
export const ngheBuong: Buong = (n, k, s, dat) => {
  const knee = span(k, 0.08, 0.32), top = plunge(k, 0.5, 0.74), kick = 0.18 * Math.sin(k * 40) * bump(k, 0.6, 0.95);
  chanKhop(n.l0, n.g0, CT, n.than, top, dat, 0, 0.42 * knee, -0.3 + kick, 0.5, -s, -0.4); chanKhop(n.l1, n.g1, CTT, n.than, top, dat, 0, 0.34 * knee, -0.08 - kick, 0.25, -s, -0.2);
  chanKhop(n.l2, n.g2, CS, n.than, top, dat, 0, -0.06 * knee, 0.28 - kick, -0.3, -s, 0.4); chanKhop(n.l3, n.g3, CST, n.than, top, dat, 0, 0.05 * knee, 0.1 + kick, -0.15, -s, 0.2);
};
