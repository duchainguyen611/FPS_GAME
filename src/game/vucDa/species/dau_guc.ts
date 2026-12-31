import * as THREE from 'three';
import { benCua, buongTay, huongMon, quay, rung, SIDES, type Guc } from './gucChung';
import { bump, mix, plunge, sat, span } from './khungB';

/** Cách chết riêng của năm quái con ải Gà. */

/** Gà Than: cổ ngoẹo, chân vẫn guồng, chạy một vòng cuống cuồng rồi vấp ngã nghiêng, một chân đạp không khí. */
export const GA_THAN: Guc = {
  down: { secs: 1.25, from: 0.5, hit: 0.68, lie: 0.4, on: ['body', 'head'], nam: ['w1R', 'w1L', 'w2R', 'w2L'] },
  die(n, k, s, F) {
    const chay = sat(k / 0.54), goc = s * 5.4 * chay, con = 1 - span(k, 0.46, 0.6), nga = plunge(k, 0.5, 0.68), hop = bump(k, 0.68, 0.82), R = 0.24, nhip = chay * 24;
    n.body.position.x += -s * R * (1 - Math.cos(goc)) + 0.12 * nga * Math.cos(goc) * s; n.body.position.z += -s * R * Math.sin(goc) * 1; n.body.position.y += 0.03 * Math.abs(Math.sin(nhip)) * con; quay(n.body, -0.22 * con * span(k, 0, 0.1), goc, s * 0.16 * con - s * (1.42 * nga - 0.14 * hop));
    n.head.rotation.set(0.3 * con + 0.25 * nga - 0.2 * hop, s * 0.6 * con, -s * (0.85 * con + 0.25 * nga)); n.jaw.rotation.x = -0.35 - 0.2 * Math.sin(k * 50) * con; n.tail.rotation.x = 0.15 * Math.sin(nhip) * con - 0.2 * nga;
    for (const q of SIDES) { const dap = Math.sin(k * 48) * 0.32 * con; (q > 0 ? n.w1R : n.w1L).rotation.set(0, -q * (q === s ? 1.5 : 1.7) * nga, q * (0.3 * con + dap + (q === s ? 0 : -0.12) * nga)); (q > 0 ? n.w2R : n.w2L).rotation.z = q * 0.5 * dap; }
    F.forEach((f, i) => { const pha = nhip + (i ? Math.PI : 0); f.air = 1; f.z = 0.13 * Math.sin(pha) * con + (benCua(i) === s ? 0.02 : -0.08 + 0.05 * rung(k, 0.68, 0.98, 70)) * nga; f.y = 0.09 * Math.max(0, Math.cos(pha)) * con + 0.03 * nga; f.pitch = -0.6 * nga; f.lie = span(k, 0.66, 0.86) * (benCua(i) === s ? 1 : 0.2); });
    return 0.05 * hop;
  },
};

/** Ve Nhật: cháy cánh, lộn ngửa rơi xuống lưng, rồi rè cánh xoay tít trên đất chậm dần cho tới lúc im. */
export const VE_NHAT: Guc = {
  down: { secs: 1.25, from: 0.1, hit: 0.42, lie: 0.35, on: ['body', 'ab', 'head'] },
  die(n, k, s) {
    const lat = span(k, 0, 0.38), re = span(k, 0.42, 0.48) * (1 - span(k, 0.5, 0.92)), f = sat((k - 0.42) / 0.5), hop = bump(k, 0.42, 0.56), nghi = span(k, 0.8, 1), buzz = Math.sin(k * 230) * (0.2 * re + 0.3 * (1 - span(k, 0, 0.3)));
    quay(n.body, 0.1 * hop, s * (1.1 * sat(k / 0.42) + 7.5 * f * (1 - 0.5 * f)), s * (Math.PI * lat - 0.12 * nghi + 0.04 * buzz)); n.head.rotation.set(-0.25 * lat, 0, 0); n.ab.rotation.x = -0.2 * bump(k, 0, 0.4) - 0.1 * nghi;
    for (const q of SIDES) { const [a, b, c] = q > 0 ? [n.w1R, n.w2R, n.cR] : [n.w1L, n.w2L, n.cL]; a.rotation.set(0, q * (-0.35 + 0.2 * lat), q * (0.25 * (1 - lat) + buzz * 0.6 - 0.02)); b.rotation.set(0, q * -0.45, q * (0.25 * (1 - lat) + buzz * 0.5)); c.rotation.x = 0.9 * nghi + 0.3 * lat + 0.25 * re * Math.sin(k * 90 + q); }
    return 0.05 * hop;
  },
};

/** Hạc Tiễn: co một chân đứng chênh vênh, cổ rũ dần, cây cung tuột xuống, rồi gập gối đổ nghiêng như nhành khô. */
export const HAC_TIEN: Guc = {
  down: { secs: 1.55, from: 0.5, hit: 0.76, lie: 0.55, on: ['body', 'chest'], nam: ['bow', 'str', 'cape'] },
  die(n, k, s, F) {
    const co = span(k, 0, 0.24), ru = span(k, 0.08, 0.5), gap = span(k, 0.34, 0.6), do_ = plunge(k, 0.48, 0.76), hop = bump(k, 0.76, 0.88), nghi = span(k, 0.76, 0.97), dao = Math.sin(k * 22) * 0.07 * (1 - span(k, 0.3, 0.55)) * co;
    n.body.position.y -= 0.42 * gap; n.body.position.x += s * (0.05 * co + 0.42 * do_); quay(n.body, -0.12 * ru * (1 - do_), 0, dao - s * (1.44 * do_ - 0.07 * hop)); n.chest.rotation.set(-0.25 * ru + 0.12 * do_, 0, 0);
    n.neck.rotation.set(0.2 * bump(k, 0, 0.2) - 1.15 * ru * (1 - 0.55 * do_), 0, -s * (0.1 * do_ - 0.2 * hop)); n.head.rotation.set(-0.7 * ru * (1 - 0.6 * do_), 0, -s * 0.15 * nghi); n.cape.rotation.x = 0.2 * do_;
    F.forEach((f, i) => { const nhac = benCua(i) !== s; f.y = nhac ? 0.5 * co * (1 - do_) : 0; f.z = nhac ? 0.05 * co : -0.05 * gap; f.pitch = nhac ? -0.9 * co : -0.2 * gap; f.air = do_; f.lie = nghi * (nhac ? 0.4 : 1); if (nhac) f.z += 0.16 * do_; });
    return 0.04 * hop;
  },
  limp(n, k, s, r) {
    const roi = span(k, 0.04, 0.34), dat = plunge(k, 0.52, 0.78), hop = 0.06 * bump(k, 0.78, 0.9); for (const q of SIDES) buongTay(n, r, q, ['chest', 0.19, 1.62, 0], [0.16, mix(-0.4, -0.5, roi), mix(-0.2, -0.04, roi)], q === s ? [s * 0.12, -0.5] : [s * 0.42, -0.32], q === s ? 0.09 : 0.13, dat, hop);
    huongMon(n, r, 'a3L', n.bow, mix(-0.25, 0, dat), mix(0.35, s > 0 ? 0.5 : -0.5, dat), mix(0.18, -s * 1.5, dat)); n.arw.scale.setScalar(0.001);
  },
};

const V = new THREE.Vector3();
/** Vũ Công Nhật Luân: xoay một vòng cuối, thấp dần, khuỵu xuống rồi nằm nghiêng, hai khiên ngả bẹp hai bên. */
export const VU_CONG: Guc = {
  down: { secs: 1.45, from: 0.48, hit: 0.72, lie: 0.5, on: ['chest', 'body'], nam: ['shR', 'shL'] },
  die(n, k, s, F) {
    const f = sat(k / 0.5), xoay = s * Math.PI * 2 * f * (1.6 - 0.6 * f), ha = span(k, 0.24, 0.52), nga = plunge(k, 0.46, 0.72), hop = bump(k, 0.72, 0.85), nghi = span(k, 0.72, 0.95);
    n.body.position.y += 0.05 * bump(k, 0, 0.26) - 0.44 * ha; n.body.position.x += s * 0.3 * nga; quay(n.body, -0.1 * ha * (1 - nga), xoay, -s * (1.4 * nga - 0.06 * hop), 'ZYX'); n.chest.rotation.set(0.24 * bump(k, 0, 0.5) - 0.1 * nga, 0, -s * 0.12 * nga);
    n.head.rotation.set(0.35 * bump(k, 0, 0.5) - 0.1 * nga, s * 0.2 * nghi, -s * (0.25 * nghi - 0.2 * hop)); n.latch.scale.setScalar(0.001);
    F.forEach((g, i) => { const q = benCua(i); g.air = 1; g.y = i ? 0 : 0.12 * bump(k, 0, 0.4); g.z = (q === s ? -0.05 : 0.3) * ha; g.pitch = -0.8 * ha; g.lie = Math.max(ha * (1 - nga), nghi * (q === s ? 1 : 0.5)); });
    return 0.04 * hop;
  },
  limp(n, k, s, r) {
    const mo = bump(k, 0, 0.5), dat = plunge(k, 0.5, 0.74), hop = 0.06 * bump(k, 0.74, 0.88);
    for (const q of SIDES) {
      const vai = r.point(n, 'chest', [0.2 * q, 1.6, 0.02], V), x = vai.x, y = vai.y, z = vai.z, d = r.point(n, 'chest', [q * (0.5 + 0.12 * mo), 1.3 + 0.18 * mo, -0.22], V), t = [x + s * (q === s ? 0.3 : 0.12), 0.12, z + (q === s ? -0.48 : 0.5)];
      r.reach(n, q > 0 ? 'a1R' : 'a1L', mix(d.x, t[0], dat), Math.max(0.12, mix(d.y, t[1], dat)) + hop, mix(d.z, t[2], dat), q * 0.5, 0.4 + 0 * y, 0.3);
      const o = q > 0 ? n.shR : n.shL, goc = n.body.rotation.y; huongMon(n, r, q > 0 ? 'a3R' : 'a3L', o, 1.5 * dat, mix(goc - q * 0.3, 0, dat), s * 0.3 * dat);
    }
  },
};

/** Gà Canh: vươn cổ gáy tiếng cuối, giọng tắt, đổ sấp ức xuống, cổ quật ra trước, chùm đuôi sập theo sau. */
export const GA_CANH: Guc = {
  down: { secs: 1.7, from: 0.44, hit: 0.7, lie: 0.5, on: ['body', 'l1R', 'l1L'], nam: ['neck', 'head', 'w1R', 'w1L', 'w2R', 'w2L', 'tail', 'tail2'] },
  die(n, k, s, F) {
    const gay = span(k, 0, 0.2) * (1 - span(k, 0.38, 0.52)), quy = span(k, 0.3, 0.52), sap = plunge(k, 0.46, 0.7), hop = bump(k, 0.7, 0.82), quat = plunge(k, 0.56, 0.78), nay = bump(k, 0.78, 0.9), nghi = span(k, 0.74, 0.98), run = Math.sin(k * 110) * 0.03 * gay;
    n.body.position.y -= 0.35 * quy + 0.2 * sap; n.body.position.z += 0.12 * gay - 0.22 * sap; n.body.position.x += s * 0.5 * nghi; quay(n.body, 0.36 * gay - 0.42 * sap + 0.05 * hop + run, 0, -s * 1.25 * nghi);
    n.neck.rotation.set(0.3 * gay - 0.6 * quat + 0.1 * nay, s * 0.35 * quat, 0); n.head.rotation.set(0.45 * gay + 0.42 * quat - 0.12 * nay, s * 0.3 * quat, -s * 0.15 * quat); n.jaw.rotation.x = -0.75 * gay - 0.2 * nghi; n.comb.scale.set(1, 1 - 0.35 * nghi, 1); n.comb.rotation.z = -s * 0.5 * nghi;
    for (const q of SIDES) { (q > 0 ? n.w1R : n.w1L).rotation.set(-0.1 * gay, 0, q * (0.95 * gay + 0.42 * sap - 0.12 * nghi + 0.2 * hop)); (q > 0 ? n.w2R : n.w2L).rotation.set(0, -q * 0.2 * gay, q * (0.6 * gay + 0.5 * sap)); }
    n.tail.rotation.set(-0.3 * gay + 0.3 * bump(k, 0.46, 0.74) + 0.55 * plunge(k, 0.6, 0.82) - 0.08 * bump(k, 0.82, 0.94), s * 0.1 * nghi, 0); n.tail2.rotation.set(0.5 * plunge(k, 0.64, 0.86), s * 0.14 * nghi, 0);
    F.forEach((f, i) => { const q = benCua(i); f.x = q * 0.14 * sap; f.z = (0.3 + (i ? 0.1 : -0.1) * s) * sap; f.pitch = -0.5 * sap; f.lie = sap * (1 - 0.6 * nghi); f.air = nghi * (q === s ? 0.5 : 0.85); f.z -= 0.35 * nghi; });
    return 0.03 * hop;
  },
};
