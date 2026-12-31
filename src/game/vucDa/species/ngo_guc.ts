import { benCua, buongChan, buongTay, huongMon, quay, rung, SIDES, type Guc } from './gucChung';
import { bump, mix, plunge, sat, span } from './khungB';

/** Cách chết riêng của năm quái con ải Ngựa. */

/** Thỏ Tàn Lửa: đang phóng thì trúng đạn, lộn nhào một vòng trên không, rơi nghiêng xuống đất, chân sau còn đạp mấy cái. */
export const THO: Guc = {
  down: { secs: 0.95, from: 0.4, hit: 0.6, lie: 0.4, on: ['body', 'head'] },
  die(n, k, s, F) {
    const f = sat(k / 0.6), lon = f * (1.5 - 0.5 * f), nghieng = plunge(k, 0.34, 0.6), hop = bump(k, 0.6, 0.78), nghi = span(k, 0.62, 0.95), dap = rung(k, 0.64, 0.98, 80);
    quay(n.body, -Math.PI * 2 * lon, s * 0.35 * nghieng, -s * (1.46 * nghieng - 0.12 * hop), 'ZXY'); n.body.position.x += s * 0.16 * nghieng; n.body.position.z -= 0.16 * f;
    n.head.rotation.set(0.35 * bump(k, 0, 0.6) - 0.25 * nghi, s * 0.15 * nghi, -s * 0.22 * nghi + s * 0.3 * hop);
    for (const q of SIDES) (q > 0 ? n.earR : n.earL).rotation.set(1.1 * f * (1 - nghi) + (q === s ? 0.45 : 0.95) * nghi + 0.35 * hop, 0, -s * 0.25 * nghi);
    n.tail.rotation.x = 0.4 * nghi; F.forEach((g) => { g.y = 0.08 * bump(k, 0, 0.6); }); buongChan(F, k, 0.02, 0.62, s, 0.45, 0.05); F.forEach((g, i) => { if (i > 1) g.z += 0.06 * dap * benCua(i); });
    return 0.42 * bump(k, 0, 0.6) + 0.05 * hop;
  },
};

/** Móng Độc Nhãn: lửa tắt, mí mắt sập, cả cái móng rơi bẹt xuống đất rồi lắc vòng như đồng xu cho tới khi nằm im. */
export const MONG_MAT: Guc = {
  down: { secs: 1.2, from: 0.12, hit: 0.46, lie: 0.4, on: ['body', 'eye'] },
  die(n, k, s) {
    const nga = plunge(k, 0.05, 0.46), lac = span(k, 0.44, 0.5) * (1 - span(k, 0.5, 0.96)), pha = k * 62, nham = span(k, 0.05, 0.4);
    quay(n.body, 1.53 * nga - 0.3 * lac * (1 + Math.cos(pha)) * 0.5, s * (1.1 * sat(k / 0.46) + 0.4 * span(k, 0.46, 1)), s * 0.24 * lac * Math.sin(pha) + s * 0.5 * nga);
    n.lidT.rotation.x = mix(0.78, 0.02, nham); n.lidB.rotation.x = mix(-0.95, -0.1, nham); n.eye.scale.setScalar(1 - 0.06 * nham);
    for (const q of SIDES) { (q > 0 ? n.c1R : n.c1L).rotation.set(0.25 * bump(k, 0, 0.5), 0, q * 0.5 * nga); (q > 0 ? n.c2R : n.c2L).rotation.set(0.2 * bump(k, 0.4, 0.7), 0, q * 0.7 * nga); }
    n.bell.rotation.set(0.12 * nga, 0, s * 0.7 * nga);
    return 0;
  },
};

/** Xa Luân: bánh hết đà, đảo như con quay sắp dừng rồi đổ kềnh sang bên; người lái văng tay, gục trên đất, bánh còn quay thêm vài vòng. */
export const XA_LUAN: Guc = {
  down: { secs: 1.35, from: 0.4, hit: 0.68, lie: 0.5, on: ['body', 'wheel', 'torso'], nam: ['flag', 'flag2'] },
  die(n, k, s) {
    const dao = (1 - span(k, 0.3, 0.5)) * span(k, 0, 0.12), do_ = plunge(k, 0.36, 0.68), hop = bump(k, 0.68, 0.84), nghi = span(k, 0.66, 0.95);
    quay(n.body, 0.04 * dao * Math.sin(k * 40), s * 0.8 * span(k, 0, 0.68), s * 0.2 * dao * Math.sin(k * 26) - s * (1.44 * do_ - 0.09 * hop)); n.body.position.x += s * 0.42 * do_; n.wheel.rotation.x = -13 * (1 - (1 - k) ** 2);
    n.torso.rotation.set(0.25 * bump(k, 0, 0.3) - 0.35 * do_, s * 0.35 * do_, s * 0.12 * do_ - s * 0.15 * hop); n.head.rotation.set(-0.35 * do_ + 0.2 * hop, s * 0.4 * nghi, -s * 0.25 * nghi);
    n.flag.rotation.set(0.2 * do_, s * 0.3 * do_, 0); n.flag2.rotation.y = -s * 0.4 * nghi;
    return 0.04 * hop;
  },
  limp(n, k, s, r) { const roi = span(k, 0.12, 0.34), dat = plunge(k, 0.42, 0.7), hop = 0.08 * bump(k, 0.7, 0.86); for (const q of SIDES) buongTay(n, r, q, ['torso', 0.27, 1.72, 0.06], [mix(0.16, 0.24, roi), mix(-0.3, -0.42, roi), mix(-0.34, -0.12, roi)], q === s ? [s * 0.22, -0.4] : [s * 0.34, -0.12], 0.09, dat, hop); },
};

/** Quản Mã: bị bắn quay nửa vòng, loạng choạng rồi đổ sấp mặt, roi rũ ra trên đất như con rắn chết. */
export const QUAN_MA: Guc = {
  down: { secs: 1.3, from: 0.42, hit: 0.7, lie: 0.5, on: ['chest', 'body'], nam: ['a3R', 'a3L', 'w1', 'w2', 'w3', 'w4', 'w5'] },
  die(n, k, s, F) {
    const vong = span(k, 0, 0.44), sap = plunge(k, 0.38, 0.7), hop = bump(k, 0.7, 0.85), nghi = span(k, 0.7, 0.95), yaw = s * 2.3 * vong; const x = -Math.sin(yaw), z = -Math.cos(yaw);
    n.body.position.y -= 0.12 * bump(k, 0.1, 0.5) + 0.1 * sap; n.body.position.x += x * 0.62 * sap; n.body.position.z += z * 0.62 * sap; quay(n.body, 0.16 * bump(k, 0, 0.36) - 1.48 * sap + 0.07 * hop, yaw, s * (0.12 * bump(k, 0.05, 0.45) + 0.06 * sap));
    n.chest.rotation.set(0.12 * bump(k, 0, 0.4) - 0.1 * hop, -s * 0.3 * bump(k, 0, 0.4), 0); n.head.rotation.set(0.3 * bump(k, 0, 0.35) + 0.18 * sap - 0.2 * hop, s * 0.95 * nghi, 0);
    F.forEach((f, i) => { const q = benCua(i); f.air = span(k, 0, 0.12); f.y = 0.1 * bump(k, i ? 0.02 : 0.2, i ? 0.24 : 0.42); f.x = q * 0.07 * nghi; f.pitch = -1.15 * sap; f.lie = span(k, 0.62, 0.8); });
    return 0.04 * hop;
  },
  limp(n, k, s, r) {
    const dat = plunge(k, 0.42, 0.7), hop = 0.07 * bump(k, 0.7, 0.86), bay = bump(k, 0, 0.4); for (const q of SIDES) { const sin = Math.sin(s * 2.3), cos = Math.cos(s * 2.3), u = q * (q === s ? 0.5 : 0.3), v = q === s ? -0.45 : 0.25; buongTay(n, r, q, ['chest', 0.35, 1.68, 0], [0.18 + 0.25 * bay, -0.56 + 0.3 * bay, -0.1], [u * cos + v * sin, -u * sin + v * cos], 0.08, dat, hop); }
    huongMon(n, r, 'a3R', n.w1, 0, s * 2.3 * span(k, 0, 0.44), 1.36 * dat); n.w2.rotation.z = 0.16 * dat; n.w3.rotation.z = -1.42 * dat; n.w4.rotation.y = -0.6 * dat;
  },
};

/** Kỵ Ảnh: ngựa sụm hai chân trước, chúi mũi, rồi cả ngựa lẫn người đổ vật sang bên; lửa trên cổ người cưỡi lụi dần. */
export const KY_ANH: Guc = {
  down: { secs: 1.6, from: 0.46, hit: 0.74, lie: 0.55, on: ['body', 'rider', 'a1R', 'a1L'], nam: ['spear', 'cape', 'cape2'] },
  die(n, k, s, F) {
    const hi = bump(k, 0, 0.26), quy = span(k, 0.12, 0.4), do_ = plunge(k, 0.42, 0.74), hop = bump(k, 0.74, 0.88), nghi = span(k, 0.74, 0.96), giu = quy * (1 - do_);
    n.body.position.y -= 0.5 * giu; n.body.position.z -= 0.2 * quy; n.body.position.x += s * 0.55 * do_; quay(n.body, 0.16 * hi - 0.36 * giu, s * 0.2 * do_, -s * (1.42 * do_ - 0.07 * hop));
    n.neck.rotation.set(0.35 * hi - 0.45 * giu - 0.35 * do_, 0, -s * (0.12 * nghi - 0.25 * hop)); n.head.rotation.set(0.25 * hi + 0.4 * giu + 0.2 * do_, 0, -s * 0.1 * nghi); n.tail.rotation.set(0.5 * hi, 0, -s * 0.1 * nghi); n.tail2.rotation.x = 0.3 * do_;
    n.rider.rotation.set(-0.2 * giu - 0.25 * do_, 0, s * (0.24 * giu + 0.02 * do_)); n.spear.rotation.set(0.5 * do_, 0, s * 0.05 * do_); n.cape.rotation.x = 0.3 * do_; n.cape2.rotation.x = -0.35 * do_; n.fire.scale.setScalar(Math.max(0.02, 1 - span(k, 0.1, 0.7)));
    F.forEach((f, i) => { const truoc = i < 2; f.z = truoc ? 0.42 * quy : -0.12 * quy; f.y = truoc ? 0.12 * quy * (1 - do_) : 0.04 * hi; f.pitch = truoc ? -1.2 * quy * (1 - do_) : 0; }); buongChan(F, k, 0.44, 0.74, s, 0.4, 0.12);
    return 0.05 * hop;
  },
  limp(n, k, s, r) { const roi = span(k, 0.2, 0.45), dat = plunge(k, 0.5, 0.76), hop = 0.08 * bump(k, 0.76, 0.9); for (const q of SIDES) buongTay(n, r, q, ['rider', 0.27, 2.42, 0.12], [0.12, mix(-0.44, -0.5, roi), mix(-0.22, -0.05, roi)], q === s ? [s * 0.1, -0.5] : [s * 0.25, -0.42], q === s ? 0.09 : 0.3, dat, hop); },
};
