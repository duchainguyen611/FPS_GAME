import { benCua, buongTay, quay, rung, SIDES, type Guc } from './gucChung';
import { bump, mix, plunge, sat, span } from './khungB';

/** Cách chết riêng của năm quái con ải Dê. */

/** Nhím Tuyết: giật mình co lại, lăn qua một bên cho tới khi gai chống đất, bụng phơi ra, bốn chân quờ rồi thôi. */
export const NHIM: Guc = {
  down: { secs: 1.05, from: 0.14, hit: 0.5, lie: 0.3, on: ['body', 'q1', 'q2', 'head'] },
  die(n, k, s, F) {
    const co = bump(k, 0, 0.45), lan = span(k, 0.1, 0.52), lac = rung(k, 0.5, 0.94, 24), nghi = span(k, 0.6, 0.95), quo = rung(k, 0.45, 0.95, 60);
    quay(n.body, 0, s * 0.3 * lan, -s * (2.3 * lan + 0.2 * lac)); n.body.position.x += s * 0.42 * lan;
    n.head.rotation.set(-0.55 * co + 0.4 * nghi, -s * 0.25 * nghi, -s * 0.3 * nghi); n.q1.rotation.x = -0.12 * co; n.q2.rotation.x = 0.12 * co;
    F.forEach((f, i) => { const q = benCua(i); f.air = span(k, 0.02, 0.18); f.y = 0.09 * co + 0.05 * nghi; f.z = (i < 2 ? 1 : -1) * 0.1 * co + 0.05 * quo * (i % 3 ? 1 : -1); f.x = -q * 0.03 * nghi; f.pitch = -0.5 * nghi; });
    return 0.06 * bump(k, 0.02, 0.4);
  },
};

/** Cú Bấc: cánh cứng đờ, bổ nhào cắm đầu, đập đất rồi lật ngửa, hai cánh xòe rộng trên nền. */
export const CU: Guc = {
  down: { secs: 1.1, from: 0.2, hit: 0.5, lie: 0.4, on: ['body', 'head'], nam: ['w1R', 'w1L', 'w2R', 'w2L', 'cR', 'cL', 'tail'] },
  die(n, k, s) {
    const cam = span(k, 0, 0.3), lat = plunge(k, 0.46, 0.68), hop = bump(k, 0.68, 0.84), xoe = span(k, 0.62, 0.84), nghi = span(k, 0.7, 0.96), ep = cam * (1 - xoe), giat = rung(k, 0.7, 0.96, 70);
    quay(n.body, -1.3 * cam - 0.2 * lat + 0.1 * hop, s * (1.6 * sat(k / 0.5) + 0.2 * nghi), 0); n.body.rotateY(s * (2.95 * lat - 0.12 * hop)); n.head.rotation.set(0.25 * cam * (1 - lat) + 0.12 * lat - 0.2 * hop, s * 0.55 * nghi, 0); n.tail.rotation.x = 0.2 + 0.1 * lat;
    for (const q of SIDES) { const [a, b, c] = q > 0 ? [n.w1R, n.w2R, n.cR] : [n.w1L, n.w2L, n.cL]; a.rotation.set(-0.2 * ep, q * (-0.3 * ep - 0.22 * xoe - 0.07 * giat), q * (-1.3 * ep + (q === s ? 0.18 : -0.22) * xoe)); b.rotation.set(0, q * (-0.12 * ep - 0.06 * xoe), q * (q === s ? 0.12 : -0.3) * xoe); c.rotation.x = 0.5 * cam * (1 - lat) - 0.35 * nghi; }
    return 0.36 * bump(k, 0.48, 0.72) + 0.05 * hop;
  },
};

/** Vượn Băng: chồm dậy gầm, giơ hai nắm băng định nện, hết hơi giữa chừng rồi đổ sấp, hai nắm đấm đập trước mặt. */
export const VUON: Guc = {
  down: { secs: 1.4, from: 0.42, hit: 0.68, lie: 0.45, on: ['chest', 'body'] },
  die(n, k, s, F) {
    const chom = span(k, 0, 0.26), sap = plunge(k, 0.4, 0.68), hop = bump(k, 0.68, 0.84), nghi = span(k, 0.68, 0.94), dung = chom * (1 - sap);
    n.body.position.y -= 0.12 * dung + 0.1 * sap; n.body.position.z += 0.16 * dung - 0.3 * sap; quay(n.body, 0.62 * dung - 0.78 * sap + 0.06 * hop, s * 0.08 * dung + s * 0.12 * sap, -s * (0.05 * dung + 0.1 * nghi));
    n.chest.rotation.set(0.2 * dung - 0.12 * sap, 0, 0); n.head.rotation.set(0.4 * dung + 0.42 * sap - 0.3 * hop, s * 0.55 * nghi, s * 0.25 * nghi);
    F.forEach((f, i) => { const q = benCua(i); if (i < 2) { f.air = 0; f.x = q * (0.1 * dung + (q === s ? 0.32 : 0.1) * sap); f.y = (q === s ? 0.95 : 0.8) * dung * (1 - sap); f.z = -0.18 * dung - (q === s ? 0.32 : 0.52) * sap; f.pitch = 0.5 * dung; f.lie = nghi; } else { f.x = q * 0.16 * sap; f.z = 0.02 * dung + 0.62 * sap; f.pitch = -1.2 * sap; f.lie = nghi; } });
    return 0.04 * hop;
  },
};

/** Thầy Kèn Sương: buông kèn, ngồi bệt xuống rồi ngả lưng nằm ngửa, miệng kèn quay lên trời. */
export const THAY: Guc = {
  down: { secs: 1.45, from: 0.46, hit: 0.72, lie: 0.5, on: ['chest', 'body', 'hair'], nam: ['cape', 'cape2', 'horn'] },
  die(n, k, s, F) {
    const lao = bump(k, 0, 0.24), ngoi = plunge(k, 0.12, 0.42), ngua = plunge(k, 0.46, 0.72), hop = bump(k, 0.72, 0.86), nghi = span(k, 0.72, 0.96);
    n.body.position.y -= 0.76 * ngoi; n.body.position.z += 0.3 * ngoi + 0.12 * ngua; quay(n.body, 0.1 * lao - 0.12 * ngoi * (1 - ngua) + 1.46 * ngua - 0.06 * hop, 0, -s * 0.1 * ngua);
    n.chest.rotation.set(-0.3 * ngoi * (1 - ngua) - 0.05 * hop, s * 0.12 * ngua, 0); n.head.rotation.set(-0.35 * ngoi * (1 - ngua) + 0.1 * ngua - 0.3 * hop, s * 0.45 * nghi, 0); n.horn.rotation.set(-0.35 * ngoi - 0.1 * ngua, s * 0.25 * nghi, -s * 0.12 * nghi);
    n.cape.rotation.x = 0.36 * ngua + 0.2 * ngoi * (1 - ngua); n.cape2.rotation.x = 0.1 * ngua + 1.1 * ngoi * (1 - ngua); n.hair.rotation.x = 0.5 * ngua;
    F.forEach((f, i) => { const q = benCua(i); f.x = q * (q === s ? 0.14 : 0.05) * ngoi; f.z = -(q === s ? 0.68 : 0.5) * ngoi + 0.1 * ngua; f.pitch = 0.75 * ngoi; f.lie = ngoi; });
    return 0.04 * hop;
  },
  limp(n, k, s, r) { const ngoi = plunge(k, 0.12, 0.42), dat = plunge(k, 0.5, 0.74), hop = 0.08 * bump(k, 0.74, 0.88); for (const q of SIDES) buongTay(n, r, q, ['chest', 0.27, 1.66, 0], [mix(0.1, 0.24, ngoi), mix(-0.42, -0.5, ngoi), mix(-0.28, 0.02, ngoi)], q === s ? [q * 0.5, -0.05] : [q * 0.42, -0.42], 0.09, dat, hop); },
};

/** Dê Đá: hai chân sau sụm trước, ngồi thụp, chân trước trượt dài, bụng đập đất rồi cặp sừng gục xuống. */
export const DE_DA: Guc = {
  down: { secs: 1.7, from: 0.4, hit: 0.66, lie: 0.5, on: ['body'], nam: ['beard'] },
  die(n, k, s, F) {
    const sum = plunge(k, 0.08, 0.36), truot = plunge(k, 0.38, 0.66), hop = bump(k, 0.66, 0.78), guc = plunge(k, 0.58, 0.8), nay = bump(k, 0.8, 0.92), nghi = span(k, 0.7, 1);
    n.body.position.y -= 0.42 * sum; n.body.position.z += 0.12 * sum; quay(n.body, 0.4 * sum * (1 - truot) - 0.02 * hop, 0, -s * 0.16 * nghi);
    n.neck.rotation.set(0.1 * sum * (1 - truot) - 0.92 * guc + 0.08 * nay, s * 0.35 * guc, 0); n.head.rotation.set(0.2 * bump(k, 0, 0.4) + 0.34 * guc - 0.1 * nay, s * 0.25 * guc, s * 0.18 * guc); n.beard.rotation.x = 0.7 * guc; n.tail.rotation.x = -0.4 * sum;
    F.forEach((f, i) => { const q = benCua(i); if (i < 2) { f.z = -0.62 * truot; f.x = q * 0.2 * truot; f.pitch = 0.5 * truot; f.lie = truot; } else { f.z = -0.08 * sum; f.x = q * (0.24 * sum + 0.24 * truot); f.pitch = 0.35 * sum; f.lie = sum; } });
    return 0.03 * hop;
  },
};
