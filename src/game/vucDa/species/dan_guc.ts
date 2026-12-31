import type { Down } from '../zodiac';
import { chanKhop, cumChan, khongChim, quanh, SIDES, tha, type Buong, type Guc } from './gucA';
import { chan, guong } from './khungA';
import { bump, mix, plunge, span } from './khungB';

/** Cú gục riêng của năm quái con Dần. */
/** Chân Hổ Vằn Tro. */
export const CH = chan([0.32, 1.12, 0.26], [0.46, 0.16], 0.62, 0.62, 1, 0.42, 0.24, 1.12), CHT = guong(CH);

/** Cầy Gai: đang lao thì khuỵu chân trước, lộn nhào qua đầu một vòng, đập lưng xuống rồi lăn nghiêng; đuôi quật xuống sau cùng. */
export const CAY: Down = { secs: 1.1, from: 0.1, hit: 0.5, lie: 0.45, on: ['than', 'gai', 'dau'] };
export const cayGuc: Guc = (n, k, s) => {
  const dip = bump(k, 0, 0.22), flip = span(k, 0.1, 0.52), roll = span(k, 0.54, 0.76), T = n.than;
  T.rotation.set(-0.35 * dip - Math.PI * flip, 0, s * (0.15 * bump(k, 0.1, 0.5) + 1.42 * roll - 0.1 * bump(k, 0.76, 0.9)), 'XYZ'); quanh(T, 0, 0.5, 0); T.position.z -= 0.75 * flip; T.position.x += s * 0.22 * roll;
  n.dau.rotation.set(-0.5 * bump(k, 0.05, 0.45) + 0.25 * roll, s * 0.3 * roll, 0); n.gai.scale.set(1, 1 - 0.55 * span(k, 0.4, 0.7), 1);
  n.duoi.rotation.set(1.45 * span(k, 0.12, 0.34) * (1 - span(k, 0.6, 0.84)) - 0.25 * plunge(k, 0.66, 0.86) + 0.12 * bump(k, 0.86, 0.98), 0, 0); return 0.42 * bump(k, 0.12, 0.52) + 0.05 * bump(k, 0.52, 0.64);
};
export const cayBuong: Buong = (n, k, _s, dat) => {
  const loose = span(k, 0.06, 0.18), kick = 0.35 * Math.sin(k * 44) * bump(k, 0.4, 0.9), rest = span(k, 0.6, 0.9);
  cumChan(n.l0, n.than, 0, 0.5, loose, dat, 0, 0, 0.25 * rest + kick, 1 - 0.12 * rest); cumChan(n.l1, n.than, 0, 0.5, loose, dat, 0, 0, -0.2 * rest - kick, 1 - 0.05 * rest);
};

/** Ngài Huyết Nhãn: chao qua chao lại như lá rụng, ngửa ra đất, cánh trải phẳng giật giật; mắt trên cánh khép dần. */
export const NGAI: Down = { secs: 1.3, from: 0.2, hit: 0.56, lie: 0.5, on: ['than', 'c0', 'c1'] };
export const ngaiGuc: Guc = (n, k, s) => {
  const air = 1 - span(k, 0.4, 0.58), sway = Math.sin(k * 17) * air * span(k, 0, 0.12), back = span(k, 0.14, 0.56), T = n.than, jerk = Math.sin(k * 62) * bump(k, 0.58, 0.92);
  T.rotation.set(1.5 * back, s * 0.5 * back, s * 0.55 * sway, 'YXZ'); quanh(T, 0, 0.5, 0); T.position.x += s * 0.42 * sway; T.position.z += 0.25 * back;
  const gap = mix(-0.55, 0, span(k, 0.4, 0.62)) - 0.32 * Math.abs(jerk), len = 0.25 * air * (1 + sway) + 0.06; n.c0.rotation.set(0, gap, len); n.c1.rotation.set(0, -gap - 0.1 * jerk, -len);
  const mo = 1.15 - 1.03 * span(k, 0.5, 0.94); n.m0.scale.set(1, mo, 1); n.m1.scale.set(1, mo, 1); return 0.05 * bump(k, 0.56, 0.68);
};

/** Thợ Săn Mặt Nứa: trúng đạn quay tròn trên gót, ngã sấp, hai tay văng ống thổi ra trước mặt. */
export const SAN: Down = { secs: 1.1, from: 0.4, hit: 0.68, lie: 0.5, on: ['than'] };
export const sanGuc: Guc = (n, k, s) => {
  const spin = span(k, 0.02, 0.56), top = plunge(k, 0.4, 0.68), hop = bump(k, 0.68, 0.82), T = n.than;
  T.rotation.set(0.16 * bump(k, 0, 0.36) - 1.47 * top + 0.07 * hop, s * 3.5 * spin, s * 0.16 * bump(k, 0.1, 0.6), 'YXZ'); T.position.y -= 0.05 * bump(k, 0.1, 0.5);
  n.dau.rotation.set(-0.3 * bump(k, 0, 0.3) + 0.85 * top - 0.12 * hop, s * 0.35 * top, s * 0.25 * bump(k, 0.1, 0.6)); return 0.04 * hop;
};
export const sanBuong: Buong = (n, k, s, dat) => {
  const loose = span(k, 0.03, 0.2), fling = span(k, 0.36, 0.7), top = plunge(k, 0.4, 0.68), kick = 0.16 * bump(k, 0.68, 0.86);
  n.tay.rotation.set(mix(-0.82, 1.28, fling), 0, s * 0.12 * fling); khongChim(n.tay, n.than, dat, n.than.position.x, -1);
  cumChan(n.l0, n.than, 0.14, 0.92, loose, dat, 0, 0, 0.2 * bump(k, 0.1, 0.6) + kick + 0.06 * top); cumChan(n.l1, n.than, -0.14, 0.92, loose, dat, 0, 0, -0.35 * bump(k, 0.05, 0.6) - 0.05 * top);
};

/** Gốc Ma: đổ như cây bị đốn, nghiêng răng rắc từng nấc rồi ập ngửa xuống, rễ bật khỏi đất, mắt gỗ khép lại. */
export const GOC: Down = { secs: 1.45, from: 0.5, hit: 0.76, lie: 0.6, on: ['than'] };
export const gocGuc: Guc = (n, k, s) => {
  const crack = 0.07 * span(k, 0.04, 0.12) + 0.08 * span(k, 0.2, 0.27) + 0.1 * span(k, 0.36, 0.43), top = plunge(k, 0.46, 0.76), hop = bump(k, 0.76, 0.88), T = n.than;
  T.rotation.set(crack + 1.18 * top - 0.05 * hop, s * 0.3 * top, s * (0.5 * crack + 0.12 * top) + 0.012 * Math.sin(k * 120) * (1 - top), 'YXZ'); n.mat.scale.set(1, 0.62 - 0.52 * span(k, 0.45, 0.9), 1); return 0.06 * hop;
};
export const gocBuong: Buong = (n, k, s, dat) => {
  const top = plunge(k, 0.46, 0.8), rip = span(k, 0.44, 0.7), hop = bump(k, 0.8, 0.92), swing = 0.5 * bump(k, 0.3, 0.76);
  for (const q of SIDES) { const o = q > 0 ? n.tay : n.tayT; o.rotation.set(-swing * (q === s ? 1 : 0.6), 0, q * 0.25 * swing); tha(o, n.than, q, q === s ? 0.35 : -0.35, dat + 0.18 + 0.14 * hop, top); khongChim(o, n.than, dat, q, q === s ? 0.35 : -0.35); }
  cumChan(n.l0, n.than, 0, 0.78, rip, dat, 0, 0, 0.08 * rip, 1 - 0.12 * rip); cumChan(n.l1, n.than, 0, 0.78, rip, dat, 0, 0, -0.05 * rip, 1 - 0.2 * rip);
};

/** Hổ Vằn Tro: quỵ hai gối, chống hai đao gượng dậy, ngửa mặt há miệng gầm, rồi cả tấm thân đổ kềnh sang bên. */
export const HO_TRO: Down = { secs: 1.6, from: 0.58, hit: 0.8, lie: 0.6, on: ['than'] };
export const hoGuc: Guc = (n, k, s) => {
  const knee = plunge(k, 0.06, 0.22), roar = span(k, 0.24, 0.4) * (1 - span(k, 0.54, 0.64)), top = plunge(k, 0.58, 0.8), hop = bump(k, 0.8, 0.92), T = n.than, shake = Math.sin(k * 90) * 0.02 * roar;
  T.position.y -= 0.56 * knee + 0.04 * bump(k, 0.22, 0.32); T.position.z -= 0.1 * top; T.rotation.set(-0.2 * knee * (1 - roar) + 0.1 * roar - 0.16 * top + shake, -s * 0.4 * top, s * 0.06 * knee * (1 - top) - s * (1.42 * top - 0.07 * hop), 'YXZ');
  n.dau.rotation.set(-0.3 * bump(k, 0.02, 0.26) + 0.55 * roar + 0.15 * top, s * 0.2 * span(k, 0.8, 0.95), s * (0.35 * top - 0.12 * hop)); n.ham.rotation.x = -0.12 - 0.55 * roar - 0.2 * top; n.duoi.rotation.set(0.5 * roar - 0.35 * top, s * 0.5 * top, 0); return 0.05 * hop;
};
export const hoBuong: Buong = (n, k, s, dat) => {
  const knee = plunge(k, 0.06, 0.22), top = plunge(k, 0.58, 0.8), hop = bump(k, 0.8, 0.94), prop = knee * (1 - top);
  for (const q of SIDES) { const o = q > 0 ? n.tay : n.tayT; if (q === s) o.position.x -= q * 0.54 * top; o.rotation.set(0.12 + 0.55 * prop, 0, q * (0.04 + 0.22 * prop)); tha(o, n.than, s * (q === s ? 0.55 : 0.25), -1, dat + (q === s ? 0.26 : 0.12 + 0.12 * hop), top); if (q !== s || top < 0.85) khongChim(o, n.than, dat, s * 0.25, -1); }
  const lie = span(k, 0.5, 0.9); chanKhop(n.l0, n.g0, CH, n.than, lie, dat, 0.04 * knee, 0.52 * knee, 0.35, -0.7 - 0.2 * hop, -s, 0.8); chanKhop(n.l1, n.g1, CHT, n.than, lie, dat, -0.04 * knee, 0.44 * knee, 0.05, -0.45 - 0.2 * hop, -s, 0.8);
};
