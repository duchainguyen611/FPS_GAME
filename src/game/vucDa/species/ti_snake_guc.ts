import * as THREE from 'three';
import type { Down } from '../zodiac';
import { cumChan, dat as datVat, datXa, khongChim, tha, type Buong, type Guc } from './gucA';
import { bump, mix, plunge, span } from './khungB';

/** Cú gục riêng của năm quái con Tỵ. */
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');

/** Cóc Túi: túi họng phồng căng rồi xì hơi, đẩy cóc quay tít giật lùi, dừng lại thì xẹp lép. */
export const COC: Down = { secs: 1.3, from: 0.3, hit: 0.62, lie: 0.45, on: ['than', 'tui'] };
export const cocGuc: Guc = (n, k, s) => {
  const puff = span(k, 0, 0.18) * (1 - span(k, 0.2, 0.56)), jet = 1 - (1 - span(k, 0.2, 0.62)) ** 1.6, limp = span(k, 0.56, 0.8), T = n.than;
  T.rotation.set(0.35 * puff, s * 5.6 * jet, s * 0.22 * Math.sin(k * 30) * bump(k, 0.2, 0.62), 'YXZ'); T.position.x += s * 0.28 * Math.sin(jet * 6); T.position.z += 0.55 * jet; T.scale.set(1 + 0.14 * limp, 1 - 0.38 * limp + 0.05 * bump(k, 0.8, 0.92), 1 + 0.06 * limp);
  const r = mix(0.72 + 0.62 * puff, 0.36, span(k, 0.24, 0.62)); n.tui.scale.set(r * 1.1, r, r); n.dau.rotation.set(0.35 * puff - 0.18 * limp, 0, s * 0.12 * limp); return 0.12 * Math.abs(Math.sin(jet * 9)) * bump(k, 0.2, 0.62);
};
export const cocBuong: Buong = (n, k, _s, dat) => { const loose = span(k, 0.12, 0.24), flap = 0.3 * Math.sin(k * 40) * bump(k, 0.2, 0.62); cumChan(n.l0, n.than, 0, 0.42, loose, dat, 0, 0, 0.2 + flap); cumChan(n.l1, n.than, 0, 0.34, loose, dat, 0, 0, -0.2 - flap); khongChim(n.dau, n.than, dat, 0, -1); };

/** Rết San Hô: quằn quại ba nhịp, lăn ra nằm nghiêng cong như chữ C, hai hàng chân co quắp, râu rũ xuống. */
export const RET: Down = { secs: 1.3, from: 0.4, hit: 0.64, lie: 0.5, on: ['than', 'dau'] };
export const retGuc: Guc = (n, k, s) => {
  const pain = bump(k, 0, 0.5), w = Math.sin(k * 36) * pain, top = plunge(k, 0.42, 0.64), hop = bump(k, 0.64, 0.76), T = n.than; T.rotation.set(0.22 * Math.sin(k * 23) * pain, s * (0.55 * w + 0.8 * top), -s * (0.35 * w + 1.5 * top - 0.12 * hop), 'YXZ'); T.position.x += s * 0.12 * w;
  n.dau.rotation.set(0.45 * w - 0.6 * top, -s * 0.4 * w, 0); return 0.05 * hop;
};
export const retBuong: Buong = (n, k, s, dat) => {
  const loose = span(k, 0.36, 0.56), curl = span(k, 0.6, 0.95), kick = 0.35 * Math.sin(k * 46) * (1 - curl); cumChan(n.l0, n.than, 0, 0.25, loose, dat, 0, 0, kick * loose, 1 - 0.45 * curl, 1 - 0.38 * loose); cumChan(n.l1, n.than, 0, 0.25, loose, dat, 0, 0, -kick * loose, 1 - 0.35 * curl, 1 - 0.38 * loose);
  n.rau.rotation.set(-0.35 - 0.5 * Math.sin(k * 36) * bump(k, 0, 0.5) - 1.2 * span(k, 0.5, 0.8), 0, s * 0.2 * loose); khongChim(n.rau, n.than, dat, 0, -1);
};

/** Bình Nhân: héo rũ. Hai bầu rơi trước, đầu gục, thân xoắn quanh gốc và mềm dần xuống, không nảy. */
export const BINH: Down = { secs: 1.55, from: 0.3, hit: 0.84, lie: 0.5, on: ['than'] };
export const binhGuc: Guc = (n, k, s) => {
  const wilt = span(k, 0.16, 0.86), T = n.than; T.rotation.set(1.42 * wilt ** 1.5, s * 2.3 * wilt, s * 0.25 * bump(k, 0.1, 0.8), 'YXZ'); T.scale.set(1 + 0.06 * wilt, 1 - 0.14 * wilt, 1);
  n.dau.rotation.set(-0.95 * span(k, 0.02, 0.3) * (1 - span(k, 0.5, 0.86)) + 0.2 * wilt, 0, s * 0.45 * wilt); return 0;
};
export const binhBuong: Buong = (n, k, _s, dat) => {
  const loose = span(k, 0.3, 0.6), f0 = plunge(k, 0.04, 0.22), f1 = plunge(k, 0.12, 0.3), r0 = span(k, 0.26, 0.56), r1 = span(k, 0.34, 0.62), T = n.than;
  tha(n.tay, T, 1, -0.2, dat + 0.08, span(k, 0.1, 0.8)); khongChim(n.tay, T, dat, 1, -0.2);
  // Bầu chạm đáy xuống đất, lảo đảo rồi lăn nằm ngang
  P.set(0.52 + 0.3 * r0, dat + mix(1.0, 0.67, f0) * Math.cos(1.571 * r0) + 0.2 * r0 + 0.05 * bump(k, 0.22, 0.3), -0.2 - 0.32 * r0); E.set(0, 0.6 * r0, -1.571 * r0 - 0.08 * bump(k, 0.56, 0.68)); datXa(n.b0, [T, n.tay], P, Q.setFromEuler(E), span(k, 0.03, 0.12));
  P.set(-0.46 - 0.26 * r1, dat + mix(1.02, 0.67, f1) * Math.cos(1.571 * r1) + 0.2 * r1 + 0.05 * bump(k, 0.3, 0.38), -0.13 + 0.2 * r1); E.set(0, 0.21 - 0.8 * r1, 1.571 * r1 + 0.08 * bump(k, 0.62, 0.74)); datVat(n.b1, T, P, Q.setFromEuler(E), span(k, 0.03, 0.12));
  cumChan(n.l0, T, 0.15, 0.86, loose, dat, 0, 0, 0.12 * loose, 1 - 0.1 * loose); cumChan(n.l1, T, -0.15, 0.86, loose, dat, 0, 0, -0.1 * loose, 1 - 0.1 * loose);
};

/** Đỉa Tam Chi: tan chảy. Từng cụm cổ oặt xuống một, cổ giữa gục cuối cùng, thân bẹt ra thành vũng. */
export const DIA: Down = { secs: 1.6, from: 0.1, hit: 0.8, lie: 0.6, on: ['than'] };
export const diaGuc: Guc = (n, k) => { const melt = span(k, 0.08, 0.84), quake = 0.04 * Math.sin(k * 50) * (1 - melt); n.than.scale.set(1 + 0.24 * melt + quake, 1 - 0.68 * melt, 1 + 0.24 * melt - quake); n.tren.position.y = -0.36 * melt; n.mg.scale.setScalar(0.8 - 0.55 * span(k, 0.3, 0.8)); return 0; };
export const diaBuong: Buong = (n, k, s, dat) => {
  const a = plunge(k, 0.1, 0.38), b = plunge(k, 0.3, 0.58), c = plunge(k, 0.52, 0.8), jig = (x: number, at: number) => 0.18 * bump(x, at, at + 0.12), [p, q] = s > 0 ? [a, b] : [b, a], [hp, hq] = s > 0 ? [jig(k, 0.38), jig(k, 0.58)] : [jig(k, 0.58), jig(k, 0.38)];
  n.c0.rotation.set(0.25 * p, -0.35 * p, -(1.56 * p - hp)); n.c1.rotation.set(0.1 * q, 0.5 * q, 1.58 * q - hq); n.c2.rotation.set(0.3 * bump(k, 0.1, 0.6) - (1.75 * c - jig(k, 0.8)), 0, s * (0.3 * c + 0.12 * Math.sin(k * 22) * (1 - c)), 'ZXY');
  khongChim(n.c0, n.tren, dat + 0.02, 1, 0.3); khongChim(n.c1, n.tren, dat + 0.02, -1, 0.1); khongChim(n.c2, n.tren, dat, s * 0.2, -1);
};

/** Xà Y: thân trên ngả nghiêng như say, đánh rơi bình thuốc, rồi đổ dài ra sau, tuột khỏi vòng cuộn đang chùng xuống. */
export const XA: Down = { secs: 1.6, from: 0.48, hit: 0.78, lie: 0.65, on: ['than'] };
export const xaGuc: Guc = (n, k, s) => {
  const drunk = Math.sin(k * 15) * bump(k, 0, 0.6), top = plunge(k, 0.46, 0.78), hop = bump(k, 0.78, 0.9), T = n.than; T.rotation.set(0.1 * bump(k, 0.1, 0.5) + 1.46 * top - 0.07 * hop, s * (0.3 * drunk + 0.6 * top), s * 0.26 * drunk, 'YXZ');
  n.dau.rotation.set(-0.1 - 0.4 * bump(k, 0.05, 0.5) + 0.3 * top - 0.2 * hop, s * (0.4 * drunk + 0.5 * span(k, 0.78, 0.95)), -s * 0.25 * drunk); n.dai.rotation.set(-0.2 * drunk - 0.25 * top, 0, 0); n.dai.scale.set(1, 1, 1 - 0.65 * top); return 0.05 * hop;
};
export const xaBuong: Buong = (n, k, s, dat) => {
  const slack = span(k, 0.4, 0.86), fall = plunge(k, 0.1, 0.32), roll = span(k, 0.32, 0.66), T = n.than; n.cuon.position.y = dat; n.cuon.rotation.y = -s * 0.5 * slack; n.cuon.scale.set(1 + 0.1 * slack, 1 - 0.32 * slack, 1 + 0.1 * slack);
  P.set(s * 0.45 * roll, dat + mix(2.12, 0.72, fall) * Math.cos(1.571 * roll) + 0.26 * roll + 0.07 * bump(k, 0.32, 0.42), -0.62 - 0.6 * span(k, 0.08, 0.34) - 0.2 * roll); E.set(0, s * 0.4 * roll, -s * 1.571 * roll); datVat(n.binh, T, P, Q.setFromEuler(E), span(k, 0.04, 0.14));
};
