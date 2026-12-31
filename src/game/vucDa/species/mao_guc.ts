import * as THREE from 'three';
import type { Down } from '../zodiac';
import { chanKhop, cumChan, dat as datVat, datXa, khongChim, quanh, tha, type Buong, type Guc } from './gucA';
import { chan, guong } from './khungA';
import { bump, mix, plunge, span } from './khungB';

/** Cú gục riêng của năm quái con Mão. */
/** Chân Miêu Kính: trước, sau. */
export const CT = chan([0.36, 1.04, -0.6], [0.4, -0.66], 0.55, 0.55, -1, 0.3, 0.2), CS = chan([0.33, 1.06, 0.66], [0.39, 0.72], 0.57, 0.57, 1, 0.3, 0.2), CTT = guong(CT), CST = guong(CS);
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), TAY = new THREE.Vector3(0.12, -0.12, -0.39);

/** Miêu Giấy: ép dẹt thành tờ giấy, chao nghiêng theo gió rồi lả xuống, phập phồng vài nhịp là nằm im. */
export const GIAY: Down = { secs: 1.2, from: 0.3, hit: 0.7, lie: 0.45, on: ['than', 'dau'] };
export const giayGuc: Guc = (n, k, s) => {
  const flat = span(k, 0.02, 0.24), air = bump(k, 0.06, 0.7), sway = Math.sin(k * 15) * air, lay = span(k, 0.34, 0.7), T = n.than;
  T.scale.set(1 - 0.86 * flat, 1 + 0.08 * flat, 1 + 0.06 * flat); T.rotation.set(0.35 * sway, s * 0.9 * span(k, 0.1, 0.8), -s * (1.53 * lay + 0.3 * sway * (1 - lay) - 0.1 * Math.abs(Math.sin((k - 0.7) * 30)) * bump(k, 0.7, 1)), 'YXZ'); quanh(T, 0, 0.5, 0); T.position.x += s * (0.55 * lay + 0.2 * sway);
  n.nep.scale.set((0.8 - 0.5 * flat) / T.scale.x, 0.75 - 0.4 * flat, 1); n.dau.rotation.set(-0.25 * lay, 0, 0); n.duoi.rotation.set(0.35 * sway - 0.5 * lay, 0, 0); return 0.34 * air * (1 - 0.6 * lay);
};
export const giayBuong: Buong = (n, k, _s, dat) => { const loose = span(k, 0.02, 0.18), f = 0.2 * Math.sin(k * 15) * bump(k, 0.1, 0.7); cumChan(n.l0, n.than, 0, 0.46, loose, dat, 0, 0, 0.3 * loose + f); cumChan(n.l1, n.than, 0, 0.46, loose, dat, 0, 0, -0.25 * loose + f); };

/** Ngư Trăng: rơi bịch xuống như cá mắc cạn, giãy đành đạch hai cái, đuôi đập đất rồi duỗi ra. */
export const NGU: Down = { secs: 1.45, from: 0.05, hit: 0.32, lie: 0.5, on: ['than'] };
export const nguGuc: Guc = (n, k, s) => {
  const lay = span(k, 0.04, 0.3), f1 = bump(k, 0.36, 0.52), f2 = bump(k, 0.56, 0.69), f3 = bump(k, 0.73, 0.82), live = 1 - span(k, 0.78, 0.95), T = n.than;
  T.rotation.set(0.35 * lay * (1 - lay) * 4 * 0.6 + 0.28 * f1 - 0.25 * f2, s * (0.5 * lay + 0.55 * span(k, 0.36, 0.52) - 0.4 * span(k, 0.56, 0.69)), -s * (1.42 * lay - 0.55 * f1 - 0.35 * f2), 'YXZ'); quanh(T, 0, 0.5, 0); T.position.x += s * 0.14 * span(k, 0.36, 0.7);
  n.duoi.rotation.set(0, s * (0.75 * f1 - 0.7 * f2 + 0.45 * f3 + 0.2 * Math.sin(k * 55) * live * lay), 0); return 0.32 * f1 + 0.17 * f2 + 0.04 * f3;
};
export const nguBuong: Buong = (n, k, s, dat) => {
  const lay = span(k, 0.04, 0.3), beat = 0.35 * Math.sin(k * 40) * (1 - span(k, 0.7, 0.92)) * lay; n.v0.rotation.set(0, 0, 0.1 - (s > 0 ? 1.35 : 0.5) * lay + (s > 0 ? 0 : beat)); n.v1.rotation.set(0, 0, -0.1 + (s < 0 ? 1.35 : 0.5) * lay - (s < 0 ? 0 : beat));
  khongChim(n.v0, n.than, dat, 1, 0.4); khongChim(n.v1, n.than, dat, -1, 0.4); khongChim(n.duoi, n.than, dat, -s * 0.4, 1);
};

/** Rối Quạt Tím: đứt dây một bên, treo lủng lẳng quay nửa vòng, đứt nốt thì đổ sụp; giá dây rơi xuống sau cùng. */
export const ROI: Down = { secs: 1.45, from: 0.36, hit: 0.68, lie: 0.5, on: ['than'] };
export const roiGuc: Guc = (n, k, s) => {
  const hang = span(k, 0.02, 0.14) * (1 - span(k, 0.32, 0.42)), top = plunge(k, 0.34, 0.68), hop = bump(k, 0.68, 0.8), swing = Math.sin(k * 26) * hang, T = n.than;
  T.rotation.set(0.12 * swing - 0.12 * top, s * 1.1 * span(k, 0.04, 0.4) + (s > 0 ? -0.5 : 0.3) * top, s * (0.34 * hang + 0.1 * swing) - 1.76 * top + 0.08 * hop, 'YXZ');
  n.dau.rotation.set(-0.55 * hang - 0.2 * top, s * 0.3 * top, -s * 0.5 * hang + 0.1 * top - 0.25 * hop); n.day.scale.set(1, Math.max(0.02, 1 - (s > 0 ? span(k, 0.3, 0.42) : span(k, 0.28, 0.4))), 1); return 0.14 * hang + 0.05 * hop;
};
export const roiBuong: Buong = (n, k, s, dat) => {
  const loose = span(k, 0.03, 0.16), top = plunge(k, 0.34, 0.68), hop = bump(k, 0.68, 0.8), bar = plunge(k, 0.46, 0.8), clat = bump(k, 0.8, 0.9), kick = 0.3 * Math.sin(k * 26) * bump(k, 0.04, 0.42), T = n.than;
  n.tay.rotation.set(0.1 - 0.5 * loose, 0, 0.05); if (s > 0) n.tay.position.x -= 0.24 * top; tha(n.tay, T, Math.cos(T.rotation.y) + 0.2, -Math.sin(T.rotation.y) - 0.5, dat + 0.08 + 0.1 * hop + 0.9 * (1 - top), span(k, 0.28, 0.6)); if (top < 0.6) khongChim(n.tay, T, dat, Math.cos(T.rotation.y) + 0.2, -Math.sin(T.rotation.y) - 0.5); n.quat.rotation.set(-0.3, 0, -0.25); n.q0.rotation.z = -0.1 + 0.08 * top; n.q1.rotation.z = 0.1 - 0.08 * top;
  // Quạt khép lại, nằm bẹt trên đất ngay chỗ bàn tay
  T.updateMatrix(); n.tay.updateMatrix(); P.copy(TAY).applyMatrix4(n.tay.matrix).applyMatrix4(T.matrix); P.y = mix(P.y, dat + 0.07, top); datXa(n.quat, [T, n.tay], P, Q.setFromEuler(E.set(-1.5, T.rotation.y - 0.3, 0)), top);
  // Giá dây treo giữa trời thêm một nhịp rồi mới rơi, nảy lên và nằm bẹt bên cạnh
  P.set(mix(0, s * 0.62, bar), mix(2.3, dat + 0.05, bar) + 0.12 * clat, mix(0, 0.12, bar)); datVat(n.gia, T, P, Q.setFromEuler(E.set(0.5 * bump(k, 0.46, 0.8), s * 0.7 * bar, -s * 0.4 * bump(k, 0.46, 0.8) + s * 0.2 * clat)), span(k, 0.3, 0.4));
  cumChan(n.l0, T, 0.1, 0.88, loose, dat, 0, 0, kick + 0.25 * top); cumChan(n.l1, T, -0.1, 0.88, loose, dat, 0, 0, -0.15 * top - kick);
};

/** Liêm Ảnh: bóng tan đi, áo choàng xẹp rỗng thành đống vải, mặt nạ rớt lên trên; lưỡi hái đứng chơ vơ rồi mới đổ. */
export const LIEM: Down = { secs: 1.5, from: 0.05, hit: 0.5, lie: 0.55, on: ['ao'] };
export const liemGuc: Guc = (n, k, s) => {
  const sink = span(k, 0.08, 0.5), y = 1 - 0.86 * sink, fat = 1 + 0.32 * sink, puff = 0.05 * bump(k, 0.5, 0.64), rest = span(k, 0.44, 0.66); n.than.rotation.set(0, s * 0.35 * sink, 0);
  n.ao.scale.set(fat, y + puff, fat); n.dau.position.set(s * 0.08 * rest, mix(1.8, 0.4, sink) + puff + 0.12 * bump(k, 0.48, 0.62), -0.16 * rest); n.dau.rotation.set(-0.35 * bump(k, 0, 0.4) + 1.2 * rest, s * 0.4 * rest, s * 0.2 * rest);
  n.dai.position.y = mix(1.62, 0.22, sink); n.dai.position.z = 0.14 + 0.1 * sink; n.dai.scale.set(1, 1 - 0.72 * sink, 1); n.dai.rotation.set(0.25 * bump(k, 0.05, 0.5), s * 0.3 * sink, 0); return 0;
};
export const liemBuong: Buong = (n, k, s, dat) => {
  const sink = span(k, 0.08, 0.5), let_ = span(k, 0.02, 0.16), top = plunge(k, 0.56, 0.84), clat = bump(k, 0.84, 0.94), wob = 0.05 * Math.sin(k * 34) * bump(k, 0.1, 0.6), a = 1.571 * top - 0.05 * clat, T = n.than;
  n.tay.position.y = mix(1.58, 0.3, sink); tha(n.tay, T, 1, 0.5, dat + 0.1, sink); khongChim(n.tay, T, dat, 1, 0.5);
  // Cán hái chống trên đất, nghiêng quanh chân cán rồi đổ tới trước; lưỡi nằm bẹt
  const fx = 0.5 + 0.25 * sink, yaw = s * 0.35 * top; E.set(-a + wob * (1 - top), yaw, wob * (1 - top)); Q.setFromEuler(E); P.set(0, 1.25, 0).applyQuaternion(Q); P.x += fx; P.y += dat + 0.13 * top; P.z -= 0.42; datXa(n.liem, [T, n.tay], P, Q, let_);
  n.den.rotation.set(mix(0, 0.12, top) + a * (1 - top) + 0.3 * Math.sin(k * 30) * bump(k, 0.15, 0.7), 0, 0.2 * wob); n.den.position.z = 0.22 - 0.16 * top;
};

/** Miêu Kính: bốn chân khuỵu từng đôi, gương tuột khỏi lưng ngã đánh rầm xuống bên cạnh, mèo gục cằm lên hai chân trước. */
export const KINH: Down = { secs: 1.5, from: 0.1, hit: 0.46, lie: 0.6, on: ['than'] };
export const kinhGuc: Guc = (n, k, s) => {
  const front = bump(k, 0.06, 0.46), hop = bump(k, 0.46, 0.58), rest = span(k, 0.5, 0.8), T = n.than; T.rotation.set(-0.16 * front, 0, -s * (0.1 * front - 0.05 * rest));
  n.dau.rotation.set(0.4 * bump(k, 0, 0.3) - 0.45 * plunge(k, 0.5, 0.7) + 0.12 * bump(k, 0.7, 0.82), s * 0.35 * rest, s * 0.12 * rest); n.dau.position.y -= 0.3 * plunge(k, 0.5, 0.7); n.dau.position.z -= 0.06 * rest; return 0.05 * hop;
};
export const kinhBuong: Buong = (n, k, s, dat) => {
  const slide = span(k, 0.12, 0.44), drop = plunge(k, 0.2, 0.56), flat = plunge(k, 0.4, 0.78), clat = bump(k, 0.78, 0.9), kneel = span(k, 0.08, 0.46), T = n.than;
  P.set(s * 1.32 * slide, mix(1.58, 0.12, drop) + dat * drop + 0.06 * clat, mix(0.12, -0.35, slide)); E.set(mix(0.42, 1.571, flat) - 0.42 * slide * (1 - flat) - 0.06 * clat, -s * 0.25 * flat, -s * 0.5 * bump(k, 0.12, 0.56)); datVat(n.kinh, T, P, Q.setFromEuler(E), span(k, 0.04, 0.14)); n.loi.scale.setScalar(0.85);
  // Chân trước duỗi thẳng ra trước cằm, chân sau gập dưới hông
  const lie = span(k, 0.24, 0.48); chanKhop(n.l0, n.g0, CT, T, lie, dat, 0.1 * kneel, -0.42 * kneel, 1.35, 0.1, 0.25, -1); chanKhop(n.l1, n.g1, CTT, T, lie, dat, -0.1 * kneel, -0.36 * kneel, 1.28, 0.2, -0.3, -1); chanKhop(n.l2, n.g2, CS, T, lie, dat, 0.24 * kneel, -0.3 * kneel, 1.25, -2.35, 0.6, -1); chanKhop(n.l3, n.g3, CST, T, lie, dat, -0.24 * kneel, -0.22 * kneel, 1.15, -2.2, -0.6, -1); khongChim(n.dau, T, dat, 0, -1);
};
