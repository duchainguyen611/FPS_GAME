import * as THREE from 'three';
import type { Down } from '../zodiac';
import { chanKhop, cumChan, dat as datVat, datXa, khongChim, quanh, SIDES, tha, type Buong, type Guc } from './gucA';
import { chan, guong } from './khungA';
import { bump, mix, plunge, span } from './khungB';

/** Cú gục riêng của năm quái con Thìn. */
/** Chân Lính Neo và Long Vệ. */
export const CV1 = chan([0.17, 0.93, 0.02], [0.21, -0.03], 0.5, 0.48, 1, 0.24, 0.1, 0.95), CV1T = guong(CV1), CE = chan([0.25, 1.36, 0.02], [0.35, -0.02], 0.72, 0.72, 1, 0.34, 0.14, 1.4), CET = guong(CE);
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), NAM = new THREE.Vector3(0.18, -0.6, -0.46), CO = new THREE.Vector3(0.14, -0.7, -0.08);

/** Thạch Sùng Kim: giật nảy, rụng đuôi, thân bẹp dí xuống đất; cái đuôi rời ra còn giãy thêm một lúc. */
export const SUNG_KIM: Down = { secs: 1.4, from: 0.14, hit: 0.34, lie: 0.5, on: ['than'] };
export const sungGuc: Guc = (n, k, s) => {
  const jump = bump(k, 0.02, 0.32), slap = bump(k, 0.34, 0.46), rest = span(k, 0.34, 0.5), T = n.than; T.rotation.set(0.3 * jump, s * 0.45 * span(k, 0.04, 0.34), -s * 0.2 * jump, 'YXZ'); T.position.z -= 0.32 * span(k, 0.02, 0.34); T.scale.set(1 + 0.1 * rest, 1 - 0.22 * rest, 1);
  n.dau.rotation.set(0.12 + 0.35 * jump - 0.12 * rest + 0.2 * slap, s * 0.25 * rest, 0); return 0.26 * jump + 0.03 * slap;
};
export const sungBuong: Buong = (n, k, s, dat) => {
  const go = span(k, 0.08, 0.36), live = 1 - span(k, 0.66, 0.98), lash = Math.sin(k * 58) * live * go;
  P.set(s * -0.34 * go, mix(0.34, 0.13, go) + dat * go + 0.3 * bump(k, 0.08, 0.36) + 0.07 * Math.abs(lash), mix(0.58, 1.0, go)); E.set(0.14 * lash, s * (0.4 * go + 0.75 * lash), s * 1.45 * go, 'YXZ'); datVat(n.duoi, n.than, P, Q.setFromEuler(E), span(k, 0.03, 0.14));
  const loose = bump(k, 0.02, 0.34); cumChan(n.l0, n.than, 0, 0.4, loose, dat, 0, -0.32 * go, 0.4 * loose, 1); cumChan(n.l1, n.than, 0, 0.4, loose, dat, 0, -0.32 * go, -0.4 * loose, 1);
};

/** Cá Chép Lôi Đồng: chúi mũi cắm xuống, trượt dài trên bụng, nghiêng dần rồi cánh sụp xuống phủ lên thân. */
export const CHEP: Down = { secs: 1.25, from: 0.05, hit: 0.4, lie: 0.5, on: ['than'] };
export const chepGuc: Guc = (n, k, s) => {
  const dive = span(k, 0.02, 0.3) * (1 - span(k, 0.36, 0.56)), slide = 1 - (1 - span(k, 0.34, 0.86)) ** 2, tip = span(k, 0.5, 0.82), T = n.than; T.rotation.set(-0.95 * dive, s * 0.35 * slide, -s * (1.22 * tip - 0.08 * bump(k, 0.82, 0.94)), 'YXZ'); quanh(T, 0, 0.5, 0); T.position.z -= 0.75 * slide;
  n.duoi.rotation.set(0, s * (0.5 * Math.sin(k * 34) * (1 - span(k, 0.5, 0.9)) + 0.35 * tip), 0); return 0.05 * bump(k, 0.42, 0.52);
};
export const chepBuong: Buong = (n, k, s, dat) => {
  const up = span(k, 0.04, 0.3), lay = plunge(k, 0.56, 0.88), flap = 0.1 * bump(k, 0.88, 0.98);
  for (const q of SIDES) { const o = q > 0 ? n.c0 : n.c1, duoi = q === s; o.rotation.set(0, -q * (0.5 * up + 0.2 * lay), q * (0.55 * up - (duoi ? -0.3 : 2.1) * lay + flap)); khongChim(o, n.than, dat, q, 0.5); }
};

/** Lính Neo: neo tuột khỏi tay rơi phập xuống, dây xích kéo giật cả người theo, quỵ gối rồi đổ sấp cạnh neo. */
export const NEO: Down = { secs: 1.35, from: 0.46, hit: 0.72, lie: 0.55, on: ['than'] };
export const neoGuc: Guc = (n, k, s) => {
  const back = bump(k, 0, 0.2), yank = span(k, 0.2, 0.34), top = plunge(k, 0.46, 0.72), hop = bump(k, 0.72, 0.84), T = n.than;
  T.position.y -= 0.36 * yank; T.position.x += 0.16 * yank; T.position.z -= 0.12 * yank; T.rotation.set(-0.08 + 0.2 * back - 0.42 * yank - 1.05 * top + 0.06 * hop, -0.4 * yank + s * 0.5 * top, -0.3 * yank * (1 - top) - s * 0.16 * top, 'YXZ'); T.rotateY(0.42 * top); return 0.04 * hop;
};
export const neoBuong: Buong = (n, k, s, dat) => {
  const fall = plunge(k, 0.05, 0.2), thud = bump(k, 0.2, 0.28), yank = span(k, 0.2, 0.34), top = plunge(k, 0.46, 0.74), over = span(k, 0.36, 0.56), T = n.than;
  tha(n.tay, T, 0.9, -0.75, mix(dat + 0.42, dat + 0.1, top), yank, CO); khongChim(n.tay, T, dat, 0.9, -0.75);
  // Neo cắm xuống đất rồi mới đổ nằm bẹt
  P.set(0.72 + 0.1 * over, dat + mix(0.84, 0.72, fall) * Math.cos(1.571 * over) + 0.13 * over + 0.05 * thud, mix(-0.12, -0.62, yank)); E.set(-1.571 * over, 0.75 * (1 - over) + 0.3 * s * over, 0.18 * yank * (1 - over)); datXa(n.neo, [T, n.tay], P, Q.setFromEuler(E), span(k, 0.03, 0.13));
  chanKhop(n.l0, n.g0, CV1, T, top, dat, 0.02, 0.34 * yank, 0.62, -0.25, 0.3, 1); chanKhop(n.l1, n.g1, CV1T, T, top, dat, -0.06 * yank, 0.12 * yank, 0.75, -0.6 + 0.3 * top, -0.3, 1);
};

/** Quy Tinh: thụt đầu, thụt chân, cả cái mai sập xuống lắc lư; nước trên mai cạn, cụm pha lê lăn xuống đất. */
export const QUY: Down = { secs: 1.5, from: 0.12, hit: 0.38, lie: 0.6, on: ['than'] };
export const quyGuc: Guc = (n, k, s) => {
  const rock = Math.sin((k - 0.38) * 26) * 0.13 * span(k, 0.38, 0.44) * (1 - span(k, 0.5, 0.94)), T = n.than, hide = span(k, 0.06, 0.36); T.rotation.set(-0.05 * bump(k, 0, 0.38) + 0.4 * rock, 0, s * (0.08 * bump(k, 0.06, 0.38) + rock) - s * 0.05 * span(k, 0.6, 0.9));
  n.dau.position.set(0, 0.82 + 0.06 * hide, -0.98 + 0.42 * hide); n.dau.rotation.set(0.1 - 0.2 * hide, s * 0.1 * hide, 0); n.nuoc.scale.set(1, Math.max(0.02, 1 - span(k, 0.02, 0.3)), 1); return 0.05 * bump(k, 0.38, 0.48);
};
export const quyBuong: Buong = (n, k, s, dat) => {
  const hide = span(k, 0.08, 0.38), tilt = span(k, 0.4, 0.58), roll = span(k, 0.5, 0.74), drop = plunge(k, 0.54, 0.74), clat = bump(k, 0.74, 0.84), T = n.than, y = 1.54;
  [n.l0, n.l3].forEach((o) => cumChan(o, T, 0.6, 0.8, hide, dat, 0, 0, 0, 1 - 0.5 * hide)); [n.l1, n.l2].forEach((o) => cumChan(o, T, -0.6, 0.8, hide, dat, 0, 0, 0, 1 - 0.5 * hide));
  T.updateMatrix(); P.set(0, y, 0).applyMatrix4(T.matrix); P.x += s * (0.12 * tilt + 1.28 * roll); P.y = mix(P.y + 0.1 * bump(k, 0.46, 0.62), dat + 0.33, drop) + 0.1 * clat; P.z -= 0.3 * roll; E.set(0, s * 0.5 * roll, -s * (0.5 * tilt + 1.2 * roll - 0.1 * clat)); datVat(n.pha, T, P, Q.setFromEuler(E), span(k, 0.38, 0.44));
  khongChim(n.dau, T, dat, 0, -1);
};

/** Long Vệ: quỳ một gối, chống kích xuống đất, cúi đầu lặng đi, rồi buông kích đổ nghiêng. */
export const VE: Down = { secs: 1.7, from: 0.6, hit: 0.8, lie: 0.65, on: ['than'] };
export const veGuc: Guc = (n, k, s) => {
  const knee = plunge(k, 0.05, 0.22), bow = span(k, 0.24, 0.46), top = plunge(k, 0.58, 0.8), hop = bump(k, 0.8, 0.9), T = n.than; T.position.y -= 0.62 * knee - 0.04 * bump(k, 0.22, 0.32);
  T.rotation.set((-0.16 * knee - 0.14 * bow) * (1 - top) + 0.25 * top, s * 0.45 * top, -s * (1.4 * top - 0.06 * hop), 'YXZ'); n.dau.rotation.set(-0.5 * bow * (1 - 0.6 * top) + 0.2 * bump(k, 0, 0.2), s * 0.2 * top, s * (0.3 * top - 0.12 * hop));
  n.ao.rotation.set(-0.04 - 0.3 * bump(k, 0.02, 0.3) + 0.06 * top, 0, 0); n.ao.scale.set(1 - 0.42 * top, 1 - 0.22 * knee, 1 - 0.35 * top); return 0.04 * hop;
};
export const veBuong: Buong = (n, k, s, dat) => {
  const knee = plunge(k, 0.05, 0.22), top = plunge(k, 0.58, 0.82), hop = bump(k, 0.82, 0.92), pole = plunge(k, 0.56, 0.84), clat = bump(k, 0.84, 0.93), T = n.than;
  // Kích chống thẳng trên đất trong lúc quỳ, buông tay thì đổ tới trước
  tha(n.tay, T, 0.35, -1, dat + 0.98, knee * (1 - span(k, 0.54, 0.62)), NAM); tha(n.tay, T, s > 0 ? 0.7 : 0.4, -1, dat + 0.12 + 0.1 * hop, top); khongChim(n.tay, T, dat, 0.6, -1); n.tayT.rotation.set(-0.25 * knee, 0, -0.08); tha(n.tayT, T, -0.6, s < 0 ? -0.9 : 0.3, dat + 0.14 + 0.1 * hop, top); khongChim(n.tayT, T, dat, -0.6, s < 0 ? -0.9 : 0.3);
  E.set(-1.571 * pole + 0.06 * clat, 0.3 * pole * -s, 0.03 * Math.sin(k * 40) * bump(k, 0.24, 0.58)); Q.setFromEuler(E); P.set(0, 1.39, 0).applyQuaternion(Q); P.x += 0.72; P.y += dat + 0.14 * pole; P.z -= 0.72; datXa(n.kich, [T, n.tay], P, Q, span(k, 0.03, 0.14));
  chanKhop(n.l0, n.g0, CE, T, top, dat, 0.04 * knee, -0.22 * knee, 0.35, -0.7, -s, -0.4); chanKhop(n.l1, n.g1, CET, T, top, dat, -0.04 * knee, 0.62 * knee, -0.1, -0.35, -s, 0.5);
};
