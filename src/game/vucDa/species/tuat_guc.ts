import * as THREE from 'three';
import { benCua, buongChan, buongTay, huongMon, quay, rung, SIDES, type Guc } from './gucChung';
import { bump, mix, plunge, sat, span } from './khungB';

/** Cách chết riêng của năm quái con ải Chó. */

/** Cún Hồ Quang: chập điện, bốn chân duỗi cứng, run bần bật, bật khỏi đất rồi ngã lăn, chân vẫn thẳng đơ. */
export const CUN: Guc = {
  down: { secs: 1.05, from: 0.42, hit: 0.62, lie: 0.4, on: ['body', 'head'] },
  die(n, k, s, F) {
    const cung = span(k, 0, 0.12), run = Math.sin(k * 150) * (1 - span(k, 0.62, 0.92)) * cung, nga = plunge(k, 0.3, 0.62), hop = bump(k, 0.62, 0.78), mem = span(k, 0.84, 1);
    n.body.position.x += s * 0.14 * nga; quay(n.body, 0.035 * run, s * 0.12 * nga + 0.04 * run, -s * (1.5 * nga - 0.1 * hop) + 0.05 * run); n.head.rotation.set(0.5 * cung * (1 - mem) + 0.05 * run, 0.12 * run, -s * 0.12 * mem); n.jaw.rotation.x = -0.4 * cung;
    for (const q of SIDES) (q > 0 ? n.earR : n.earL).rotation.set(0.1 * run, 0, q * 0.25 * cung); n.t1.rotation.set(0.5 * cung * (1 - 0.7 * mem) + 0.1 * run, 0, 0); n.t2.rotation.x = 0.35 * cung * (1 - mem);
    F.forEach((f, i) => { const q = benCua(i); f.air = cung; f.x = q * 0.05 * cung; f.z = (i < 2 ? -0.13 : 0.13) * cung * (1 - 0.4 * mem) + 0.018 * run * (i % 3 ? 1 : -1); f.y = 0.02 * cung; f.lie = mem * (q === s ? 1 : 0.35); });
    return 0.24 * bump(k, 0.06, 0.6) + 0.04 * hop;
  },
};

const T = new THREE.Vector3(), TUA = Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * Math.PI * 2; return [Math.sin(a), -Math.cos(a)] as const; });
/** Sứa Chớp: xì hơi, chao như chiếc lá, bẹp dí xuống đất, tua xòe thành hoa quanh mình. */
export const SUA: Guc = {
  down: { secs: 1.25, from: 0.1, hit: 0.56, lie: 0.3, on: ['body', 'cap'] },
  die(n, k, s) {
    const roi = sat(k / 0.56), chao = Math.sin(roi * Math.PI * 3) * (1 - roi) * 0.45 * s, bep = plunge(k, 0.5, 0.64), nay = bump(k, 0.64, 0.8), xep = 1 - 0.52 * bep + 0.22 * nay, no = 1 + 0.26 * bep - 0.1 * nay;
    n.body.position.x += chao * 0.5; quay(n.body, 0.12 * bump(k, 0.1, 0.5), s * 0.9 * roi, -chao * 0.8 + s * 0.02 * bep); n.body.scale.set(no, xep, no);
    const xoe = span(k, 0.16, 0.54); for (let i = 0; i < 6; i++) { const [x, z] = TUA[i], p = n['p' + i], q = n['q' + i], r = n['r' + i], cong = (i % 3 - 1) * 0.35 * xoe; T.set(-z, 0, x); p.quaternion.setFromAxisAngle(T, 1.42 * xoe - 0.3 * (1 - xoe) * roi); q.quaternion.setFromAxisAngle(T, 0.18 * xoe - 0.25 * (1 - xoe) * roi + 0.25 * nay); r.quaternion.setFromAxisAngle(T, -0.02 * xoe); q.rotateY(cong); r.rotateY(cong); }
    return 0;
  },
};

/** Cai Ngục Lôi: chống chĩa gượng đứng, tụt dần theo cán xuống hai gối, đầu gục, rồi buông tay đổ nghiêng; cây chĩa đổ sau. */
export const CAI_NGUC: Guc = {
  down: { secs: 1.6, from: 0.54, hit: 0.78, lie: 0.55, on: ['chest', 'body'], nam: ['fork', 'cape', 'lan'] },
  die(n, k, s, F) {
    const giat = bump(k, 0, 0.18), tut = span(k, 0.1, 0.44), do_ = plunge(k, 0.54, 0.78), hop = bump(k, 0.78, 0.9), nghi = span(k, 0.78, 0.98), giu = tut * (1 - do_), run = Math.sin(k * 90) * 0.018 * giu;
    n.body.position.y -= 0.46 * tut; n.body.position.z += 0.05 * tut; n.body.position.x += s * 0.42 * do_; quay(n.body, 0.12 * giat - 0.12 * giu + run, s * 0.2 * do_, -s * (1.44 * do_ - 0.07 * hop)); n.chest.rotation.set(0.1 * giat - 0.2 * giu, -0.25 * giu, 0);
    n.head.rotation.set(0.3 * giat - 0.55 * giu - 0.1 * do_, s * 0.15 * nghi, -s * (0.2 * nghi - 0.25 * hop)); n.jaw.rotation.x = -0.35 * giat - 0.15 * nghi; for (const q of SIDES) (q > 0 ? n.earR : n.earL).rotation.set(-0.35 * tut, 0, q * 0.4 * tut);
    n.cape.rotation.x = 0.3 * tut * (1 - do_) + 0.15 * do_; n.lan.rotation.set(0, 0, s * 1.1 * do_);
    F.forEach((f, i) => { const q = benCua(i); f.z = (0.42 + (i ? -0.04 : 0.04) * s) * tut; f.pitch = -1.25 * tut * (1 - 0.6 * do_); f.x = q * 0.04 * tut; f.air = do_; f.lie = nghi * (q === s ? 1 : 0.5); });
    return 0.04 * hop;
  },
  limp(n, k, s, r) {
    const tut = span(k, 0.1, 0.44), buong = span(k, 0.52, 0.62), dat = plunge(k, 0.58, 0.8), hop = 0.06 * bump(k, 0.8, 0.92), chia = plunge(k, 0.56, 0.86);
    buongTay(n, r, 1, ['chest', 0.25, 1.52, 0.02], [mix(0.2, 0.16, buong), mix(-0.36 + 0.3 * tut, -0.44, buong), mix(-0.34, -0.1, buong)], s > 0 ? [0.14, -0.5] : [-0.35, -0.4], 0.1, dat, hop); buongTay(n, r, -1, ['chest', 0.25, 1.52, 0.02], [0.14, -0.48, -0.12], s > 0 ? [0.4, -0.38] : [-0.12, -0.5], 0.1, dat, hop);
    huongMon(n, r, 'a3R', n.fork, mix(-0.08, -1.5, chia), mix(0, s * 0.45, chia), 0);
  },
};

/** Lồng Sét: bốn chân toạc ra, lồng rơi đánh rầm, cửa bật tung, nóc nảy lên rồi ngồi lệch một bên. */
export const LONG_SET: Guc = {
  down: { secs: 1.2, from: 0.16, hit: 0.42, lie: 0.3, on: ['body', 'coil'] },
  die(n, k, s, F) {
    const rung_ = Math.sin(k * 120) * 0.03 * (1 - span(k, 0.1, 0.24)), toac = plunge(k, 0.1, 0.42), hop = bump(k, 0.42, 0.58), nghi = span(k, 0.46, 0.9), dua = rung(k, 0.42, 0.98, 26);
    n.body.position.y -= 0.8 * toac; quay(n.body, rung_, 0, -s * (0.2 * nghi - 0.1 * hop) + rung_); n.top.position.y += 0.16 * hop; n.top.rotation.set(0.1 * hop, 0, -s * (0.09 * nghi + 0.12 * hop)); n.fuse.rotation.set(0.5 * dua * (1 - nghi) - 0.5 * nghi, 0, s * 0.2 * nghi); n.coil.rotation.y = 6 * k * (2 - k);
    for (const q of SIDES) (q > 0 ? n.doorR : n.doorL).rotation.y = q * (1.9 * span(k, 0.36, 0.52) + 0.35 * dua + (q === s ? 0.35 : -0.25) * nghi);
    F.forEach((f, i) => { const q = benCua(i), t = i < 2 ? -1 : 1; f.x = q * (0.28 + (q === s ? 0.06 : 0)) * toac; f.z = t * 0.24 * toac; f.lie = toac; f.pitch = 0; });
    return 0.05 * hop;
  },
};

/** Khuyển Trạm: ngửa cổ tru, khối máy trên lưng kéo lệch người, chân trước bắt chéo rồi đổ vật xuống, máy đập đất. */
export const KHUYEN_TRAM: Guc = {
  down: { secs: 1.65, from: 0.48, hit: 0.74, lie: 0.55, on: ['body', 'pack', 'neck'] },
  die(n, k, s, F) {
    const tru = span(k, 0, 0.16) * (1 - span(k, 0.34, 0.5)), lech = span(k, 0.14, 0.46), do_ = plunge(k, 0.46, 0.74), hop = bump(k, 0.74, 0.86), nghi = span(k, 0.76, 0.98), lao = Math.sin(k * 24) * 0.06 * (1 - do_) * lech;
    n.body.position.x += s * (0.22 * lech + 0.45 * do_); n.body.position.y -= 0.16 * lech; quay(n.body, 0.1 * tru - 0.08 * lech * (1 - do_), s * 0.18 * do_, -s * (0.26 * lech + 1.16 * do_ - 0.06 * hop) + lao); n.pack.rotation.z = -s * (0.05 * lech * (1 - do_)) + s * 0.03 * hop;
    n.neck.rotation.set(0.55 * tru - 0.35 * do_, 0, -s * (0.1 * nghi - 0.2 * hop)); n.head.rotation.set(0.5 * tru + 0.1 * do_, 0, -s * 0.1 * nghi); n.jaw.rotation.x = -0.6 * tru - 0.12 * nghi; for (const q of SIDES) (q > 0 ? n.earR : n.earL).rotation.set(0.3 * tru, 0, -s * 0.3 * do_);
    n.t1.rotation.set(-0.4 * lech, s * 0.2 * do_, 0); n.t2.rotation.x = -0.3 * lech + 0.3 * do_;
    F.forEach((f, i) => { const q = benCua(i); if (i < 2 && q !== s) { f.x = s * 0.62 * lech * (1 - do_); f.y = 0.14 * bump(k, 0.14, 0.4); f.z = -0.14 * lech; } else if (i > 1 && q !== s) { f.x = s * 0.2 * lech * (1 - do_); } }); buongChan(F, k, 0.48, 0.74, s, 0.4, 0.1);
    return 0.05 * hop;
  },
};
