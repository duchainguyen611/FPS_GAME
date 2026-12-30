import { Vector3, type Object3D } from 'three';
import type { SpeciesDef } from '../zodiac';
import { dungChan, loai, xoChan } from './khungA';
import { CHUI, chuiBuong, chuiGuc, DEN, denGuc, HOM, homBuong, homGuc, KHOAN, khoanBuong, khoanGuc, PHU, phuBuong, phuGuc } from './ty_rat_guc';
import { BAN_LE, CAN, CC, CCT, CHAT, MA, chui, den, hom, khoan, phu } from './ty_rat_hinh';

const TAU = Math.PI * 2;

/** Chuột Khoan rà mũi sát đất, khi báo đòn dựng mũi khoan qua lưng. */
const chuotKhoan = loai({
  chat: CHAT, mau: MA, do: 1, goc: 1.5, nan: khoan, guc: khoanGuc, buong: khoanBuong, down: KHOAN,
  dong(n, e) {
    const s2 = Math.sin(e.g * TAU * 2), c = Math.sin(e.g * TAU);
    n.nga.position.y += e.h * 0.36; n.nga.rotation.x += e.h * 0.4;
    n.than.position.set(0, Math.abs(c) * 0.03 * e.r + e.b * 0.008 - e.w * 0.07, -Math.max(0, e.a) * 0.2 - e.h * 0.2);
    n.than.rotation.set(-e.w * 0.14 + e.h * 0.12 + e.a * -0.12 + s2 * 0.05 * e.r, c * 0.06 * e.r + e.lao * 0.2, 0);
    n.dau.rotation.set(e.w * 0.05 + e.h * 0.1 + e.a * 0.3 - e.s * 0.4 + Math.sin(e.t * 9) * 0.03 * e.o, -c * 0.08 * e.r + e.lao * 0.3 - e.d * 0.35 + Math.sin(e.t * 0.9) * 0.15 * e.o * (1 - e.r), 0);
    const quay = e.t * .82 + e.w0 * e.w0 * (TAU * 4) + e.g * TAU;
    n.duoi.rotation.set(.361 - 2.116 * e.w - .76 * e.h - .318 * e.r + .043 * Math.sin(e.t * 1.6) * e.o,
      (-.418 + .114 * Math.sin(e.t * 1.7) + c * e.r * .13) * (1 - e.w) * e.o, quay);
    xoChan(n.l0, 0.4, e.g, 0.2, 0.09, e, -e.w * 0.06 + e.h * 0.1, e.d * 0.05 + e.h * 0.03, 0.5, e.d * 0.2);
    xoChan(n.l1, 0.4, e.g + 0.5, 0.2, 0.09, e, e.w * 0.05 - e.h * 0.08, e.d * 0.08 + e.h * 0.08, 0.5, e.d * 0.2);
  },
});

/** Đèn Vong. Cúi thân khi lướt, nhả hàm để lộ bấc. */
const denVong = loai({
  chat: CHAT, mau: MA, do: 1, goc: 1.35, to: 1.08, nan: den, guc: denGuc, down: DEN,
  dong(n, e) {
    n.than.position.set(0, Math.sin(e.t * 1.7) * 0.07 * e.o + e.w * 0.08, e.w * 0.08 - e.h * 0.22 - e.a * 0.2);
    n.than.rotation.set(-e.r * 0.22 + e.w * 0.28 - e.h * 0.35 - e.a * 0.25, Math.sin(e.t * 0.8) * 0.15 * e.o, Math.sin(e.t * 1.3) * 0.07 * e.o + e.lao * 0.3);
    const nhai = Math.sin(e.t * 3.1) * .04 * e.o;
    n.ham.rotation.x = -.095 + nhai - .292 * e.w + .17 * e.h + .194 * e.a - .28 * e.s - .21 * e.d;
    n.dai.rotation.set(-e.r * .25 + .18 * e.h, Math.sin(e.t * 1.1) * .076 * e.o, Math.sin(e.t * 2) * .079 * e.o);
    n.bac.rotation.set(.07 * e.b, 0, .108 * Math.sin(e.t * 6) * e.o);
    n.bac.scale.set(1 + e.rung * .12, (1 + Math.sin(e.t * 13) * .107) * (1 + e.w * .275 - e.h * .328) * (1 - e.d * .8), 1 + e.rung * .06);
  },
});

/** Phu Chuông gập người về trước. Khi dồn lực, dùi qua đầu, tay còn lại đối trọng. */
const phuChuong = loai({
  chat: CHAT, mau: MA, do: -1, goc: 1.45, nan: phu, guc: phuGuc, buong: phuBuong, down: PHU,
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    const lean = -.117 - .076 * e.r + .12 * e.w - .189 * e.h - .12 * danh;
    n.than.position.set(c * .024 * e.r, .033 * Math.cos(e.g * TAU * 2) * e.r + e.b * .012 - .095 * e.w - .028 * e.h, -lean * .95);
    n.than.rotation.set(lean, c * .091 * e.r - .079 * e.w + .211 * e.h + .243 * danh - .21 * keo, .059 + e.lao * .088 + c * .035 * e.r - .053 * e.w);
    n.dau.rotation.set(-lean * .81 + e.b * .036 + .098 * e.w - .31 * e.s, -n.than.rotation.y * .6 + e.lao * .3, -.17 + Math.sin(e.t * 1.4) * .083 * e.o + c * .06 * e.r + e.h * Math.sin(e.t * 30) * .05);
    n.dai.rotation.set(.11 * e.b - .21 * e.r, .16 * Math.cos(e.t * 1.7) * e.o, .154 * e.b - .31 * e.w + .19 * e.h);
    n.tay.rotation.set(.23 + c * .306 * e.r + e.w * 2.274 + .66 * e.h + 1.284 * keo + .62 * danh, 0, .165 - .14 * e.w);
    n.tayT.rotation.set(.097 - c * .43 * e.r + .46 * e.w + .52 * e.h + .31 * danh, 0, -.19 - e.b * .021 - .14 * e.w);
    xoChan(n.l0, 0.8, e.g, 0.34, 0.14, e, e.w * 0.1, e.d * 0.05, 0.55, e.d * 0.1);
    xoChan(n.l1, 0.8, e.g + 0.5, 0.34, 0.14, e, -e.w * 0.14 - e.h * 0.25, e.d * 0.1, 0.55, e.d * 0.1);
  },
});

/** Quan Tài Bách Cước. Nắp lật về trước quanh hai chốt nóng đỏ. */
const quanTai = loai({
  chat: CHAT, mau: BAN_LE, do: 1, goc: 1.2, nan: hom, guc: homGuc, buong: homBuong, down: HOM,
  dong(n, e) {
    const c = Math.sin(e.g * TAU);
    n.than.position.set(0, e.b * 0.02 + Math.cos(e.g * TAU * 2) * 0.02 * e.r - e.w * 0.12 + e.h * 0.02 - Math.max(0, e.a) * 0.06 - e.d * 0.05, -Math.max(0, e.a) * 0.22 + Math.max(0, -e.a) * 0.12);
    n.than.rotation.set(e.w * 0.06 - e.h * 0.1 - e.a * 0.1, 0, c * 0.035 * e.r + e.lao * 0.06);
    n.nap.rotation.x = -Math.max(0, Math.sin(e.t * 5)) * 0.03 * e.o * (0.4 + e.r) - e.w * 1.347 - e.rung * 0.02 - e.h * 3.53 - Math.max(0, -e.a) * 0.35 - e.s * 0.2;
    xoChan(n.l0, 0.9, e.g, 0.2, 0.16, e, e.w * 0.05, 0, 0.55, e.d * 0.12);
    xoChan(n.l1, 0.9, e.g + 0.5, 0.2, 0.16, e, e.w * 0.05, 0, 0.55, e.d * 0.12);
    xoChan(n.l2, 0.9, e.g + 0.25, 0.2, 0.16, e, 0, 0, 0.55, e.d * 0.12);
    xoChan(n.l3, 0.9, e.g + 0.75, 0.2, 0.16, e, 0, 0, 0.55, e.d * 0.12);
  },
});

const truc = new Vector3(0, 1, 0), huong = new Vector3();
// Tính trong hệ tọa độ thân để hai đầu dây luôn bám mõm và bản lề khi xoay đầu hoặc vung tay.
function keoDay(day: Object3D, dau: Object3D, tay: Object3D, chot: Object3D, ben: number) {
  day.position.set(ben * CAN[0], CAN[1], CAN[2]).applyQuaternion(dau.quaternion).add(dau.position);
  huong.copy(chot.position).applyQuaternion(tay.quaternion).add(tay.position).sub(day.position);
  day.scale.y = huong.length();
  day.quaternion.setFromUnitVectors(truc, huong.normalize());
}

const chuotChui = loai({
  chat: CHAT, mau: MA, do: 1, goc: 1.35, to: 1.06, nan: chui, guc: chuiGuc, buong: chuiBuong, down: CHUI,
  sau(n) { keoDay(n.day0, n.dau, n.tay, n.k0, 1); keoDay(n.day1, n.dau, n.tayT, n.k1, -1); },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), T = n.than, danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    T.position.set(c * .015 * e.r, 1 + Math.cos(e.g * TAU * 2) * .03 * e.r + e.b * .017 - .074 * e.h, -e.h * .092 - danh * .121);
    T.rotation.set(e.b * .014 + e.w * .057 - e.h * .138 - danh * .102 + keo * .1, c * .07 * e.r + danh * .22 - keo * .19, c * .02 * e.r + e.lao * .07);
    n.dau.rotation.set(Math.sin(e.t * 2.7) * .05 * e.o + e.w * .084 - e.s * .35 + e.h * .2, Math.sin(e.t * 1.1) * .129 * e.o * (1 - e.w) + e.lao * .3 - e.d * .3, .034 * e.b);
    const nang = .405 + .586 * e.w + .594 * e.h + .382 * danh, yaw = .251 * e.w + .059 * e.h;
    const roll = .157 - .116 * e.w + .234 * e.h - .097 * e.d;
    n.tay.rotation.set(nang + c * .115 * e.r + .923 * keo, yaw, roll);
    n.tayT.rotation.set(nang - c * .115 * e.r + .531 * keo, -yaw, -roll);
    const mo = .127 + .058 * e.b + .511 * e.w - .23 * e.h + .521 * keo - .147 * danh + e.rung * .029;
    n.k0.rotation.set(.066, 0, -.306 + mo);
    n.k1.rotation.set(.066, 0, .306 - mo);
    keoDay(n.day0, n.dau, n.tay, n.k0, 1);
    keoDay(n.day1, n.dau, n.tayT, n.k1, -1);
    dungChan(n.l0, n.g0, CC, T, e, e.g, 0.42, 0.18, 0, e.d * 0.08);
    dungChan(n.l1, n.g1, CCT, T, e, e.g + 0.5, 0.42, 0.18, 0, e.d * 0.14);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { ty_rat_n1: chuotKhoan, ty_rat_n2: denVong, ty_rat_v1: phuChuong, ty_rat_v2: quanTai, ty_rat_e: chuotChui };
