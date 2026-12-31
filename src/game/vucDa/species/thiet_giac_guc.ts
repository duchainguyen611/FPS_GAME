import { benCua, buongChan, buongTay, quay, roiMon, rung, SIDES, type Guc } from './gucChung';
import { bump, mix, plunge, span } from './khungB';

/** Cách chết riêng của năm quái con ải Lợn. */

/** Heo Xẻng: vành xẻng cắm phập xuống đất, đà lao hất cả thân lộn qua đầu, rơi ngửa lưng rồi nghiêng sang bên. */
export const HEO_XENG: Guc = {
  down: { secs: 1.05, from: 0.26, hit: 0.56, lie: 0.4, on: ['body', 'head'] },
  die(n, k, s, F) {
    const cam = span(k, 0, 0.18), lon = plunge(k, 0.12, 0.56), hop = bump(k, 0.56, 0.74), nghi = span(k, 0.56, 0.86), quo = rung(k, 0.6, 0.98, 55);
    quay(n.body, -0.35 * cam - 2.62 * lon, 0, -s * (0.14 * lon + 0.72 * nghi - 0.16 * hop), 'ZXY'); n.body.position.z -= 0.62 * lon; n.body.position.x += s * 0.1 * nghi; n.head.rotation.set(-0.3 * cam + 0.5 * lon - 0.15 * hop, s * 0.15 * nghi, -s * 0.12 * nghi);
    for (const q of SIDES) (q > 0 ? n.earR : n.earL).rotation.set(0.5 * lon, 0, q * 0.3 * nghi); n.tail.rotation.x = 0.4 * lon; F.forEach((f, i) => { f.y = 0.08 * nghi; f.z = (i < 2 ? 0.06 : -0.04) * nghi + 0.05 * quo * (i % 3 ? 1 : -1); f.pitch = -0.5 * nghi; f.air = span(k, 0.06, 0.2); f.lie = 0; });
    return 0.34 * bump(k, 0.1, 0.56) + 0.05 * hop;
  },
};

/** Tê Tê Sắt: cuộn tròn thủ thế, lăn ra sau một vòng như bánh xe tuột, hết đà thì bung ra nằm nghiêng, đuôi duỗi thẳng. */
export const TE_TE: Guc = {
  down: { secs: 1.35, from: 0.16, hit: 0.4, lie: 0.3, on: ['body', 'chest', 'hip', 'head', 't1', 't2'] },
  die(n, k, s, F) {
    const cuon = span(k, 0, 0.16) * (1 - span(k, 0.56, 0.8)), lan = span(k, 0.1, 0.6), nga = plunge(k, 0.54, 0.76), hop = bump(k, 0.76, 0.88), mo = span(k, 0.6, 0.94);
    n.body.position.z += 0.85 * lan; n.body.position.y -= 0.04 * cuon; quay(n.body, Math.PI * 2 * lan, s * 0.2 * nga, -s * (1.4 * nga - 0.08 * hop), 'ZXY');
    n.chest.rotation.x = -0.75 * cuon; n.head.rotation.set(-1.25 * cuon + 0.1 * mo, 0, -s * 0.12 * mo); n.hip.rotation.x = 0.7 * cuon; n.t1.rotation.set(1.3 * cuon, -s * 0.03 * mo, 0); n.t2.rotation.set(1.25 * cuon + 0.15 * hop, -s * 0.06 * mo, 0);
    F.forEach((f, i) => { const q = benCua(i), t = i < 2 ? 1 : -1; f.air = span(k, 0, 0.14); f.y = 0.1 * cuon; f.z = t * 0.1 * cuon - t * 0.04 * mo; f.x = q * 0.05 * cuon; f.lie = mo * (q === s ? 1 : 0.4); });
    return 0.03 * hop;
  },
};

/** Phu Xỉ: nồi xỉ tuột tay rơi xuống, lùi hai bước, ngã ngửa đè lên gùi than rồi lắc lư như con rùa lật mai. */
export const PHU_XI: Guc = {
  down: { secs: 1.55, from: 0.36, hit: 0.62, lie: 0.45, on: ['chest', 'body'], nam: ['tool', 'pot'] },
  die(n, k, s, F) {
    const lui = span(k, 0.02, 0.34), ngua = plunge(k, 0.34, 0.62), hop = bump(k, 0.62, 0.74), lac = rung(k, 0.62, 1, 22), nghi = span(k, 0.66, 0.96);
    n.body.position.z += 0.22 * lui + 0.28 * ngua; n.body.position.y -= 0.06 * lui + 0.2 * ngua; quay(n.body, 0.14 * lui + 1.22 * ngua - 0.05 * hop, 0, -s * (0.26 * nghi + 0.2 * lac)); n.chest.rotation.set(0.05 * lui, 0, 0); n.chest.scale.set(1 + 0.05 * hop, 1 - 0.04 * hop, 1 + 0.03 * hop);
    n.head.rotation.set(-0.25 * lui * (1 - ngua) + 0.28 * ngua - 0.35 * hop, s * 0.4 * nghi, 0);
    F.forEach((f, i) => { const q = benCua(i), buoc = bump(k, i ? 0.02 : 0.14, i ? 0.18 : 0.32); f.y = 0.12 * buoc; f.z = 0.24 * lui * (1 - ngua); f.x = q * 0.05 * ngua; f.air = ngua; f.pitch = 0.2 * ngua; if (ngua > 0) { f.y += 0.06 * nghi; f.z += -0.16 * nghi + 0.05 * lac * q; } f.lie = nghi * 0.65; });
    return 0.04 * hop;
  },
  limp(n, k, s, r) {
    const roi = plunge(k, 0.02, 0.24), nam = plunge(k, 0.2, 0.36), dat = plunge(k, 0.42, 0.66), hop = 0.08 * bump(k, 0.66, 0.8);
    roiMon(n, r, 'chest', [0, 1.2, 0.06], n.tool, [mix(0.1, -s * 0.25, nam), mix(0.98, 0.62, roi) - 0.18 * nam, -0.62], [0, 0, s * 0.9 * nam], span(k, 0, 0.1)); n.pot.rotation.z = s * 0.55 * nam;
    for (const q of SIDES) buongTay(n, r, q, ['chest', 0.44, 1.52, 0], [0.2 + 0.2 * roi * (1 - dat), mix(-0.5, -0.4, roi), mix(-0.28, -0.3, roi)], q === s ? [q * 0.52, -0.1] : [q * 0.45, -0.42], 0.1, dat, hop);
  },
};

/** Máy Đục Hơi: nồi hơi xì, rung bần bật, hai mũi khoan sập xuống, thân gập rồi cả cỗ máy lật nghiêng, bánh còn quay. */
export const MAY_DUC: Guc = {
  down: { secs: 1.5, from: 0.46, hit: 0.72, lie: 0.55, on: ['body', 'torso', 'wfR', 'wfL', 'wrR', 'wrL', 'a1R', 'a1L'] },
  die(n, k, s) {
    const run = Math.sin(k * 130) * 0.03 * (1 - span(k, 0.3, 0.5)), sap = plunge(k, 0.14, 0.36), gap = span(k, 0.2, 0.44), lat = plunge(k, 0.44, 0.72), hop = bump(k, 0.72, 0.85), nghi = span(k, 0.72, 0.96);
    n.body.position.x += s * 0.4 * lat; quay(n.body, run, s * 0.12 * lat, -s * (1.36 * lat - 0.08 * hop) + run); n.torso.rotation.set(-0.24 * gap + 2 * run, s * 0.18 * gap, -s * 0.05 * lat); n.torso.position.y += Math.abs(run) * 0.6; n.head.position.y += 0.12 * bump(k, 0.02, 0.2); n.head.rotation.set(-0.12 * gap, 0, -s * 0.2 * nghi);
    for (const q of SIDES) { const tre = q === s ? 0 : 0.08, h = plunge(k, 0.12 + tre, 0.34 + tre), [a, b] = q > 0 ? [n.a1R, n.a2R] : [n.a1L, n.a2L]; a.rotation.set(0.5 * bump(k, 0, 0.2) - 0.55 * h + 0.25 * nghi, 0, q === s ? -q * 0.1 * lat : q * 0.05 * h); b.rotation.x = 0.35 * bump(k, 0, 0.2) - 0.25 * h + 0.1 * bump(k, 0.34 + tre, 0.46 + tre); }
    const v = 9 * k * (2 - k); n.wfR.rotation.x = n.wrR.rotation.x = -v; n.wfL.rotation.x = n.wrL.rotation.x = -v * 0.8; void sap;
    return 0.04 * hop;
  },
};

/** Nanh Đen: khuỵu hai gối trước, cặp nanh cày xuống đất trượt tới, rồi cả khối thân nặng đổ vật sang bên cạnh khiên. */
export const NANH_DEN: Guc = {
  down: { secs: 1.75, from: 0.5, hit: 0.76, lie: 0.55, on: ['body', 'head'], nam: ['shield'] },
  die(n, k, s, F) {
    const hoc = bump(k, 0, 0.18), quy = span(k, 0.1, 0.34), cay = span(k, 0.2, 0.5), do_ = plunge(k, 0.5, 0.76), hop = bump(k, 0.76, 0.87), nghi = span(k, 0.76, 0.98), giu = quy * (1 - do_), run = Math.sin(k * 80) * 0.015 * giu;
    n.body.position.z -= 0.55 * cay; n.body.position.y -= 0.5 * giu; n.body.position.x += s * 0.6 * do_; quay(n.body, 0.12 * hoc - 0.34 * giu + run, s * 0.15 * do_, -s * (1.4 * do_ - 0.06 * hop)); n.head.rotation.set(0.35 * hoc + 0.02 * giu + 0.05 * do_, 0, -s * (0.08 * nghi - 0.15 * hop)); n.jaw.rotation.x = -0.45 * hoc - 0.15 * nghi;
    for (const q of SIDES) (q > 0 ? n.earR : n.earL).rotation.set(0.35 * quy, 0, q * 0.2 * quy); n.tail.rotation.set(-0.4 * quy, 0, -s * 0.3 * nghi); n.shield.rotation.set(0, 0.06, 0.05 * do_);
    F.forEach((f, i) => { const truoc = i < 2; f.z = truoc ? 0.4 * quy - 0.5 * cay : -0.38 * cay; f.pitch = truoc ? -1.1 * giu : 0; f.y = truoc ? 0 : 0.06 * bump(k, 0.2, 0.5); }); buongChan(F, k, 0.52, 0.76, s, 0.4, 0.06);
    return 0.05 * hop;
  },
};
