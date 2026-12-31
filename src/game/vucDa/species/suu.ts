import type { SpeciesDef } from '../zodiac';
import { dungChan, loai, xoChan } from './khungA';
import { BO, boBuong, boGuc, HAT, hatGuc, LO, loBuong, loGuc, NGHE, ngheBuong, ngheGuc, REN, renBuong, renGuc } from './suu_guc';
import { bo, hat, ren, lo, nghe, CAM, HONG, CHAT, CHAT_DA, CT, CS, CTT, CST } from './suu_hinh';

const TAU = Math.PI * 2;

/** N1 Bọ Than: bọ hung giáp than, bụng than hồng lộ qua khe hai cánh cứng; khe cánh là chỗ ngắt chiêu. */
const boThan = loai({
  chat: CHAT, mau: HONG, do: 1, goc: 1.45, to: 1.12,
  nan: bo, guc: boGuc, buong: boBuong, down: BO,
  dong(n, e) {
    const c = Math.sin(e.g * TAU), mo = 0.012 + e.w * 0.85 + e.h * 0.35 + Math.max(0, -e.a) * 0.25 + e.s * 0.2 + e.rung * 0.09 + Math.max(0, Math.sin(e.t * 1.3)) * 0.03 * e.o;
    n.than.position.set(0, e.b * 0.01 + Math.abs(c) * 0.02 * e.r - e.w * 0.05 + e.h * 0.09, -Math.max(0, e.a) * 0.24 - e.h * 0.05);
    n.than.rotation.set(-e.w * .11 + e.h * 0.28 - e.a * 0.14, c * 0.07 * e.r + e.lao * 0.25, e.lao * 0.1);
    n.c0.rotation.set(-mo * 0.26, mo * 1.04, mo * 1.04);
    n.c1.rotation.set(-mo * 0.26, -mo * 1.04, -mo * 1.04);
    n.loi.position.y = .544 + e.w * .146 + e.h * .059;
    n.loi.scale.set(1 + e.w * 0.08 + e.rung * 0.03, 1 + e.w * 0.16 + e.b * 0.02, 1);
    xoChan(n.l0, 0.42, e.g, 0.19, 0.1, e, 0, e.d * 0.12, 0.5, e.d * 0.4);
    xoChan(n.l1, 0.42, e.g + 0.5, 0.19, 0.1, e, 0, e.d * 0.16, 0.5, e.d * 0.4);
  },
});

/** N2 Hạt Đồng: hạt giống đồng bọc lá giáp, ba cánh quạt trên trục quay sáng; trục quay là chỗ ngắt chiêu. */
const hatDong = loai({
  chat: CHAT, mau: CAM, do: 1, goc: 1.3,
  nan: hat, guc: hatGuc, down: HAT,
  dong(n, e) {
    const t = e.t, lech = Math.sin(t * 1.37) * .045 * e.o;
    n.than.rotation.set(-e.r * .238 * (1 - e.w) - e.w * .086 + e.h * 1.043 + e.a * .274,
      e.lao * .42 + Math.sin(t * .746) * .15 * e.o, lech + e.lao * .35);
    n.than.position.set(Math.sin(t * 1.1) * .033 * e.o, Math.sin(t * 2.11) * .049 * e.o + e.w * .073,
      e.r * .139 * (1 - e.w) + e.w * .058 - e.h * .391 - Math.max(0, e.a) * .25);
    n.quat.rotation.y = -(t * 11 + e.w0 * e.w0 * TAU * 4) * e.o;
    n.quat.scale.setScalar(1 - e.d * .25);
    n.tua.rotation.set(-e.r * .37 + e.w * .266 + e.h * .401, Math.sin(t * 1.2) * .123 * e.o, lech * 1.09);
    n.truc.scale.setScalar(1 + .219 * e.w + .048 * e.rung);
  },
});

/** V1 Thợ Rèn Đầu Bò: thợ rèn lực lưỡng tạp dề da, vác búa tạ nung đỏ; cổ tay cầm búa là chỗ ngắt chiêu. */
const thoRen = loai({
  chat: CHAT, mau: CAM, do: -1, goc: 1.4,
  nan: ren, guc: renGuc, buong: renBuong, down: REN,
  dong(n, e) {
    const c = Math.sin(e.g * TAU) * e.r, danh = Math.max(e.h, e.a), nang = Math.max(e.w, -e.a);
    n.than.position.set(c * .03, Math.cos(e.g * TAU * 2) * .02 * e.r + e.b * .01 - danh * .069, -danh * .066);
    n.than.rotation.set(-e.r * .046 + nang * .045 - danh * .219, c * .076 - nang * .112 + danh * .219, c * .031 + e.lao * .071);
    n.dau.rotation.set(e.b * .03 + nang * .089 - e.s * .35 + danh * .134, -n.than.rotation.y * .7 + Math.sin(e.t * .6) * .112 * e.o, e.lao * .152 - e.d * .15);
    // Các trục quay trong hệ tọa độ của thân. Dựng khuỷu và bàn tay theo đúng chiều dài từng khúc.
    n.tay.position.set(.481, 1.477, 0);
    n.tay.rotation.set(.039 + .24 * nang + .891 * danh, .011, .643 + .751 * nang - .167 * danh);
    n.cang.position.set(0, -.431, 0).applyQuaternion(n.tay.quaternion).add(n.tay.position);
    n.cang.rotation.set(2.323 + .857 * nang - 1.137 * danh + c * .057, 0, .078 - .318 * nang - .254 * danh);
    n.bua.position.set(0, -.432, 0).applyQuaternion(n.cang.quaternion).add(n.cang.position);
    n.bua.rotation.set(.842 - .878 * nang - 2.587 * danh + e.rung * .026, .078, .175 - .236 * nang - .328 * danh); n.ban.position.copy(n.bua.position); n.ban.quaternion.copy(n.bua.quaternion);
    n.tayT.rotation.set(c * .371 + nang * .229 - danh * .254, 0, -.063 - e.lao * .127);
    xoChan(n.l0, 0.9, e.g, 0.32, 0.14, e, e.w * 0.1 + e.h * 0.06, e.d * 0.04, 0.58);
    xoChan(n.l1, 0.9, e.g + 0.5, 0.32, 0.14, e, -e.w * 0.12 - e.h * 0.22, e.d * 0.07, 0.58);
  },
});

/** V2 Lò Sống: người đá lưng đội mái đao, bụng là cửa lò hai cánh sắt, lưng ống khói; cửa lò mở là chỗ ngắt chiêu. */
const loSong = loai({
  chat: CHAT_DA(), mau: CAM, do: -1, goc: 1.25, to: 0.93,
  nan: lo, guc: loGuc, buong: loBuong, down: LO,
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), mo = 0.12 + Math.max(0, Math.sin(e.t * 1.9)) * 0.08 * e.o + e.w * 2.05 + e.h * 2.1 + e.s * 0.4 + e.rung * 0.05;
    n.than.position.set(c * 0.05 * e.r, Math.cos(e.g * TAU * 2) * 0.025 * e.r + e.b * 0.012 - e.w * 0.04, e.w * 0.08 - e.h * 0.12);
    n.than.rotation.set(e.w * 0.084 - e.h * 0.154 - danh * 0.14 + keo * 0.08, c * 0.08 * e.r + danh * 0.35 - keo * 0.3, c * 0.06 * e.r + e.lao * 0.07);
    n.than.scale.setScalar(1 + e.w * 0.025 + e.rung * 0.006);
    n.loi.scale.z = 1 + e.w * .49 + e.h * 2.3 + e.rung * .155;
    n.c0.rotation.y = -mo;
    n.c1.rotation.y = mo;
    n.tay.rotation.set(-c * 0.25 * e.r - e.w * 0.45 + e.h * 0.2 + keo * 2 + danh * 1.05, 0, 0.06 + e.w * 0.35 + e.h * 0.25);
    n.tayT.rotation.set(c * 0.25 * e.r - e.w * 0.45 + e.h * 0.2 + danh * 0.2, 0, -0.06 - e.w * 0.35 - e.h * 0.25);
    xoChan(n.l0, 0.8, e.g, 0.26, 0.14, e, 0, e.d * 0.02, 0.6);
    xoChan(n.l1, 0.8, e.g + 0.5, 0.26, 0.14, e, 0, e.d * 0.02, 0.6);
  },
});

/** E Nghé Từ Lực: nghé đen đeo chuông, giữa hai sừng kẹp nam châm móng ngựa; đế nam châm quấn dây sáng là chỗ ngắt chiêu. */
const ngheTu = loai({
  chat: CHAT, mau: CAM, do: 1, goc: 1.42,
  nan: nghe, guc: ngheGuc, buong: ngheBuong, down: NGHE,
  dong(n, e) {
    const c = Math.sin(e.g * TAU), T = n.than, danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    T.position.set(0, Math.cos(e.g * TAU * 2) * 0.025 * e.r + e.b * 0.012 - e.w * 0.06, keo * 0.12 - danh * 0.22 - e.h * 0.1);
    T.rotation.set(c * 0.02 * e.r - e.w * 0.03 + e.h * 0.02, 0, c * 0.035 * e.r + e.lao * 0.06);
    n.dau.rotation.set(0.136 + e.b * 0.03 - e.w * 0.336 - e.rung * 0.02 + e.h * 0.42 - keo * 0.5 + danh * 0.45 - e.s * 0.35 + c * 0.05 * e.r, Math.sin(e.t * 0.7) * 0.14 * e.o * (1 - e.w) + e.lao * 0.3 - e.d * 0.12, e.lao * 0.1);
    n.loi.scale.set(1, 1 + e.w * .171, 1 + e.w * .173 + e.rung * .067);
    n.duoi.rotation.set(e.r * 0.35 + e.w * 0.3, 0, Math.sin(e.t * 2.2) * 0.25 * e.o + e.d * 0.5);
    dungChan(n.l0, n.g0, CT, T, e, e.g, 0.42, 0.2, -e.w * 0.1, e.d * 0.14);
    dungChan(n.l1, n.g1, CTT, T, e, e.g + 0.5, 0.42, 0.2, -e.w * 0.1, e.d * 0.05);
    dungChan(n.l2, n.g2, CS, T, e, e.g + 0.6, 0.42, 0.2, e.w * 0.06, e.d * 0.14);
    dungChan(n.l3, n.g3, CST, T, e, e.g + 0.1, 0.42, 0.2, e.w * 0.06, e.d * 0.05);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { suu_n1: boThan, suu_n2: hatDong, suu_v1: thoRen, suu_v2: loSong, suu_e: ngheTu };
