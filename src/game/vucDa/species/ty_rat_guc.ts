import type { Down } from '../zodiac';
import { chanKhop, cumChan, khongChim, quanh, SIDES, tha, type Buong, type Guc } from './gucA';
import { bump, plunge, sat, span } from './khungB';
import { CC, CCT } from './ty_rat_hinh';

/** Cú gục riêng của năm quái con Tý. */

/** Chuột Khoan: giật nảy lên, xoay nửa vòng, đập sườn xuống đất rồi trượt một đoạn; mũi khoan quay chậm dần. */
export const KHOAN: Down = { secs: 0.85, from: 0.1, hit: 0.55, lie: 0.4, on: ['than'] };
export const khoanGuc: Guc = (n, k, s) => {
  const fall = span(k, 0.06, 0.55), hop = bump(k, 0.55, 0.75), rest = span(k, 0.55, 0.9), T = n.than;
  T.rotation.set(0.25 * bump(k, 0, 0.5), s * (0.9 * fall + 0.25 * rest), -s * (1.5 * fall - 0.12 * hop), 'YXZ'); quanh(T, 0, 0.5, 0); T.position.x += s * 0.35 * sat(k / 0.8);
  n.dau.rotation.set(0.35 * bump(k, 0, 0.45) - 0.2 * hop, s * (0.1 * rest + 0.15 * hop), 0); n.duoi.rotation.set(0.361 - 0.9 * bump(k, 0.05, 0.6), -s * 0.12 * rest, 9 * (1 - (1 - k) ** 3));
  return 0.3 * bump(k, 0.02, 0.55) + 0.05 * hop;
};
export const khoanBuong: Buong = (n, k, _s, dat) => {
  const loose = span(k, 0.04, 0.25), slack = span(k, 0.5, 0.85), kick = 0.35 * Math.sin(k * 42) * (1 - slack);
  cumChan(n.l0, n.than, 0, 0.4, loose, dat, 0, 0, 0.3 * slack + kick, 1 - 0.18 * slack); cumChan(n.l1, n.than, 0, 0.4, loose, dat, 0, 0, -0.25 * slack - kick, 1 - 0.1 * slack);
};

/** Đèn Vong: bấc tắt phụt, đèn rơi thẳng xuống, nảy trên bầu rồi lật nằm nghiêng, hàm há ra. */
export const DEN: Down = { secs: 1, from: 0.2, hit: 0.5, lie: 0.4, on: ['than', 'ham'] };
export const denGuc: Guc = (n, k, s) => {
  const drop = sat(k / 0.5), tip = plunge(k, 0.55, 0.8), hop = bump(k, 0.8, 0.94), sway = Math.sin(k * 26) * 0.16 * drop * (1 - tip), out = 1 - span(k, 0, 0.22);
  n.than.rotation.set(0.2 * tip + sway * 0.6, s * (1.1 * drop + 0.4 * tip), -s * (1.32 * tip - 0.12 * hop) + sway, 'YXZ'); n.than.position.x += s * 0.3 * tip;
  n.ham.rotation.x = -0.095 - 0.34 * span(k, 0.45, 0.6) - 0.12 * bump(k, 0.78, 0.95); n.dai.rotation.z = -s * 0.5 * tip - sway * 0.8; n.dai.scale.set(1 - 0.4 * tip, 1, 1 - 0.4 * tip); n.dai.position.y += 0.12 * tip; n.bac.scale.set(0.3 + 0.7 * out, 0.04 + 0.96 * out, 0.3 + 0.7 * out);
  return 0.16 * bump(k, 0.5, 0.64) + 0.03 * hop;
};

/** Phu Chuông: hai gối sụm, chuông trên đầu kéo cả người đổ úp tới trước; dùi văng ra trước, tay kia duỗi sang bên. */
export const PHU: Down = { secs: 1.15, from: 0.34, hit: 0.64, lie: 0.45, on: ['than', 'dau'] };
export const phuGuc: Guc = (n, k, s) => {
  const jolt = bump(k, 0, 0.2), sag = span(k, 0.05, 0.34), top = plunge(k, 0.34, 0.64), hop = bump(k, 0.64, 0.8), rest = span(k, 0.64, 0.92), T = n.than;
  T.rotation.set(0.14 * jolt - 0.16 * sag - 1.26 * top + 0.06 * hop, s * 0.14 * top, s * 0.06 * top); T.position.y -= 0.36 * sag; T.position.z += 0.12 * sag + 0.45 * top;
  n.dau.rotation.set(0.35 * jolt - 0.25 * sag * (1 - top) + 0.16 * top - 0.12 * hop, s * 0.4 * rest, s * (0.18 * Math.sin(k * 30) * sag * (1 - top) + 0.12 * rest)); n.dai.rotation.z = 0.5 * top - 0.3 * hop;
  return 0.04 * hop;
};
export const phuBuong: Buong = (n, k, s, dat) => {
  const loose = span(k, 0.1, 0.4), top = plunge(k, 0.34, 0.66), hop = bump(k, 0.66, 0.82), lie = span(k, 0.42, 0.66);
  tha(n.tay, n.than, s > 0 ? 0.35 : 0.85, -1, dat + 0.14 + 0.1 * hop, Math.max(0.55 * loose, top)); tha(n.tayT, n.than, s > 0 ? -1 : -0.4, s > 0 ? -0.25 : -1, dat + 0.05 + 0.06 * hop, Math.max(0.5 * loose, top)); khongChim(n.tay, n.than, dat, s > 0 ? 0.35 : 0.85, -1); khongChim(n.tayT, n.than, dat, s > 0 ? -1 : -0.4, s > 0 ? -0.25 : -1);
  cumChan(n.l0, n.than, 0.2, 0.8, lie, dat, 0.05 * loose, 0.12 * loose, 0.08, 1); cumChan(n.l1, n.than, -0.2, 0.8, lie, dat, -0.05 * loose, 0.04 * loose, -0.12, 1);
};

/** Quan Tài Bách Cước: tám chân khuỵu dạt ra, hòm đập đáy xuống đất, nắp nảy bật lên rồi sập lệch. */
export const HOM: Down = { secs: 1, from: 0.1, hit: 0.4, lie: 0.5, on: ['than'] };
export const homGuc: Guc = (n, k, s) => {
  const jolt = bump(k, 0, 0.16), drop = plunge(k, 0.1, 0.4), hop = bump(k, 0.4, 0.54), rest = span(k, 0.4, 0.7);
  n.than.rotation.set(0.1 * jolt - 0.05 * bump(k, 0.1, 0.42) + 0.02 * rest, s * 0.1 * drop, s * (0.13 * bump(k, 0.12, 0.42) - 0.09 * rest));
  n.nap.rotation.set(-0.25 * jolt - 1.05 * bump(k, 0.4, 0.74) - 0.2 * bump(k, 0.74, 0.88) - 0.1 * rest, s * 0.16 * rest, s * 0.05 * rest); return 0.05 * hop;
};
export const homBuong: Buong = (n, k, s, dat) => {
  const out = span(k, 0.12, 0.42), limp = span(k, 0.45, 0.8), twitch = 0.05 * Math.sin(k * 55) * out * (1 - limp);
  [n.l0, n.l1, n.l2, n.l3].forEach((l, i) => cumChan(l, n.than, 0, 0.9, 0, dat, (i % 2 ? -1 : 1) * s * 0.03 * out, (i < 2 ? -1 : 1) * (0.2 + 0.05 * (i % 2)) * out + twitch));
};

/** Chuột chũi Cắt Cầu: cắm hai kéo xuống đất gượng, quỳ gối, rồi hai kéo trượt ra và cả thân gục trên gối, trán chạm đất. */
export const CHUI: Down = { secs: 1.45, from: 0.5, hit: 0.76, lie: 0.6, on: ['than', 'dau'] };
export const chuiGuc: Guc = (n, k, s) => {
  const jolt = bump(k, 0, 0.2), knee = span(k, 0.08, 0.32), top = plunge(k, 0.5, 0.76), hop = bump(k, 0.76, 0.9), hold = knee * (1 - top), rest = span(k, 0.74, 0.95), shiver = Math.sin(k * 95) * 0.02 * hold, T = n.than;
  T.position.y = 1 - 0.4 * knee; T.position.z = 0.1 * jolt + 0.1 * knee + 0.25 * top; T.rotation.set(0.16 * jolt - 0.18 * hold - 0.7 * top + 0.06 * hop + shiver, s * (0.1 * hold + 0.12 * top), s * (0.06 * hold + 0.13 * top));
  n.dau.rotation.set(0.4 * jolt - 0.12 * hold + 0.05 * top - 0.1 * hop + shiver, s * 0.3 * rest, 0); n.k0.rotation.z = -0.306 + 0.3 + 0.2 * rest; n.k1.rotation.z = 0.306 - 0.3 - 0.2 * rest;
  return 0.04 * hop;
};
export const chuiBuong: Buong = (n, k, s, dat) => {
  const stab = span(k, 0.06, 0.26), top = plunge(k, 0.5, 0.78), hop = bump(k, 0.78, 0.92);
  for (const q of SIDES) { const t = q > 0 ? n.tay : n.tayT; const x = q * (0.45 + 0.75 * top), z = -1 + (q === s ? 0.7 : 0.1) * top; tha(t, n.than, x, z, dat + 0.75 - 0.66 * top + 0.06 * hop, stab); khongChim(t, n.than, dat, x, z, q > 0 ? n.k0 : n.k1); }
  const back = 0.45 * span(k, 0.08, 0.32) + 0.2 * top; chanKhop(n.l0, n.g0, CC, n.than, 0, dat, 0.06 * stab, back, 0, 0, 0, 0); chanKhop(n.l1, n.g1, CCT, n.than, 0, dat, -0.06 * stab, back - 0.08, 0, 0, 0, 0);
};
