import type { SpeciesDef } from '../zodiac';
import { DA, dungChan, khop, loai, Nan, nung, so, xoChan, type Vong, type XYZ } from './khungA';
import { CS, CST, CT, CTT, GIAY, giayBuong, giayGuc, KINH, kinhBuong, kinhGuc, LIEM, liemBuong, liemGuc, NGU, nguBuong, nguGuc, ROI, roiBuong, roiGuc } from './mao_guc';

/** Tầng Mão. Giấy xà cừ, men sứ, lụa tím và bạc chạm ánh trăng. */
const TRANG = 0xebe3f4, TRANG2 = 0xb1a4c8, BAC = 0x79718e, TIM = 0x513275, TIM2 = 0x754b99, TIM3 = 0xa17bc0;
const TIMD = 0x30213f, DEN = 0x140f20, DONG = 0x68433b, VANG = 0xb38357, SANG = 0xf0cf96;
const DO = 0x721f4c, DO2 = 0xb25b88, SU = 0xf4e5e3, GUONG = 0x8f8cae, GUONG2 = 0xd2c9e3, THIT = 0xb48095;
const TRANG_S = 0xefe3ff, TIM_S = 0x9b49ff, TIM_S2 = 0xc99aff, MAT = nung(0xb24fff, 2.04), KHE = nung(0x883ae1, 1.29);
const CHAT = { long: [TRANG, TRANG2, TIM3], kim: [DONG, VANG, SANG], thep: [BAC, GUONG, GUONG2], vai: [DO, TIM, TIM2, TIMD] };
const TAU = Math.PI * 2;
const O: XYZ = [0, 0, 0], NGANG: XYZ = [Math.PI / 2, 0, 0], TRUOC: XYZ = [-Math.PI / 2, 0, 0];

function ngoc(q: Nan, at: XYZ, r: number) {
  q.hon(GUONG2, at, r, O, 1, .009);
  q.hon(TRANG, [at[0] + .31 * r, at[1] + .46 * r, at[2] - .711 * r], .213 * r);
}
function dayNgoc(q: Nan, at: XYZ, d: number, r: number, tua = false) {
  q.dat(at, O, 1, m => {
    m.tru(VANG, .0045, .003, d, [0, -d * .5, 0], O, 4);
    m.hon(SANG, [0, -d * .38, 0], r * .391);
    m.vong(VANG, r * .67, .006, [0, r * .75 - d, 0], NGANG, 7, 3);
    ngoc(m, [0, -d, 0], r);
    if (tua) {
      m.tru(VANG, r * .54, r * .68, r, [0, -d - r, 0]);
      for (let i = -1; i <= 1; i++) m.khoi(i === 0 ? TIM3 : TIM2, [[i * r * .29, -d - r, 0, r * .265],
      [i * r * .493, -d - r * 4, .015, r * .349], [i * r * .641, -d - r * (6.6 - i * .47), .025, r * .277]], { n: 5 });
    }
  });
}
// Hình thoi gắn trên trán, khóa đai và chuôi vũ khí.
function ngocTim(q: Nan, at: XYZ, k: number) {
  q.dat(at, O, k, w => {
    w.phien(BAC, GUONG2, [[0, -.113], [.067, 0], [0, .119], [-.067, 0]], .028, { vat: .205 });
    w.hon(KHE, [0, 0, -.023], [.037, .069, .021], O, 0, .016);
    w.hon(TRANG, [.006, .021, -.041], .009);
  });
}
/** Hình lưỡi liềm trong mặt phẳng: cung ngoài R, bụng khoét lệch, từ góc g0 tới g1 (rad). */
const liem = (R: number, day: number, g0: number, g1: number, n: number): [number, number][] => { const o: [number, number][] = []; for (let i = 0; i <= n; i++) { const g = g0 + ((g1 - g0) * i) / n; o.push([Math.cos(g) * R, Math.sin(g) * R]); } for (let i = n - 1; i > 0; i--) { const g = g0 + ((g1 - g0) * i) / n, r = R - day * Math.sin((Math.PI * i) / n); o.push([Math.cos(g) * r, Math.sin(g) * r]); } return o; };

// Mặt giấy gãy theo đường chéo, gờ trên phủ qua hốc mắt.
function dauGiay() {
  const d = new Nan(false, .055);
  d.khoi((t, ny, j) => ny < -.42 ? BAC : j % 3 === 0 ? TRANG2 : t > .56 ? SU : TRANG, [
    [0, .056, .109, .17, .131], [0, .05, -.037, .232, .198], [0, .026, -.154, .188, .139],
    [0, -.038, -.241, .083, .067]], { n: 7, phang: true, meo: 0 });
  d.doi(q => {
    q.dat([.14, .136, -.017], [-.171, -.44, -.118], 1, w => {
      w.phien(TRANG2, TRANG, [[-.114, -.024], [.106, -.048], [.087, .224]], .069, { vat: .129 });
      w.phien(TIM, TIM3, [[-.043, .007], [.082, -.027], [.074, .163]], .013, { at: [0, 0, -.036], vat: .137 });
      w.gai(TRANG, [[.074, .131, -.039], [.081, .211, -.001]], .014, 3);
    });
    q.dat([.106, .043, -.186], [0, -.628, .19], 1, w => {
      w.phien(DEN, TIMD, [[-.079, .018], [-.027, -.044], [.035, -.039], [.097, .049]], .019, { at: [0, 0, -.023] });
      w.hon(MAT, [.005, -.003, -.041], [.039, .042, .022], O, 1, 0);
      w.hon(DEN, [0, -.003, -.06], [.008, .031, .007]);
      w.hon(TRANG, [.011, .014, -.062], .009);
      w.phien(TRANG, SU, [[-.099, .013], [.094, .044], [.125, .098], [.05, .114]], .018, { at: [0, 0, -.029], vat: .112 });
    });
    q.vay(TRANG2, GUONG2, [.04, -.029, -.231], [.182, -.031, .141], [.633, 0, -.82], .129, .028, 0);
    q.vay(TRANG2, TRANG, [.046, .104, -.181], [.123, .094, .082], [.21, .6, -1], .116, .031, 0);
  });
  d.hon(DO, [0, -.024, -.245], [.026, .014, .014]);
  ngocTim(d, [0, .111, -.158], .45);
  return d;
}
function chanGiay(q: Nan, sau: boolean) {
  const z = sau ? .255 : -.266;
  q.khoi((t, _, j) => j % 3 === 0 ? TRANG2 : t < .642 ? BAC : TRANG, [
    [.123, .453, z, .083, .109], [.144, .277, z + (sau ? -.082 : .053), .082, .083],
    [.154, .144, z + (sau ? .067 : -.009), .044], [.158, .042, z, .032]], { n: 5, phang: true, meo: 0 });
  q.vay(TRANG2, TRANG, [.172, .429, z - .067], [.014, -.247, sau ? .122 : .01], [1, .25, -.36], .134, .024, 0);
  q.khoi(TRANG, [[.158, .066, z + .048, .046, .056], [.16, .049, z - .053, .057, .045], [.16, .029, z - .115, .034, .027]],
    { n: 5, phang: true, meo: 0 });
}

/** N1 Miêu Giấy: mèo gấp bằng giấy bạc, mặt phẳng lớn gãy cạnh; nếp gấp sáng sau gáy là chỗ ngắt chiêu. */
const mieuGiay = loai({
  chat: { ...CHAT, vai: [...CHAT.vai, TRANG, TRANG2], long: [] }, mau: TIM_S2, do: 1, goc: 1.5,
  guc: giayGuc, buong: giayBuong, down: GIAY,
  nan(sang) {
    const m = new Nan(false, .055);
    m.khoi((_, ny, j) => ny < -.47 ? TIM : j % 2 ? TRANG2 : TRANG, [[0, .397, .416, .104, .109], [0, .422, .243, .209, .194],
    [0, .447, .018, .134, .126], [0, .521, -.219, .183, .184], [0, .629, -.369, .115, .126]], { n: 6, phang: true, meo: 0 });
    m.doi(q => {
      q.vay(TRANG, GUONG2, [.063, .618, -.296], [.173, -.163, .384], [.921, .62, .08], .293, .034, 0);
      q.vay(TIM3, TRANG2, [.094, .569, -.236], [.125, -.248, .122], [.84, 0, -.263], .192, .032, 0);
      q.vay(TRANG2, TRANG, [.08, .58, .142], [.149, -.156, .226], [1, .69, -.14], .229, .036, 0);
      q.vay(TRANG, GUONG2, [.09, .521, .146], [.122, -.19, .09], [1, .27, -.165], .137, .029, 0);
    });
    m.khoi(TIM, [[0, .548, -.312, .159, .149], [0, .627, -.357, .137, .121]], { n: 8, meo: .01 });
    m.vong(VANG, .046, .009, [0, .556, -.451]);
    dayNgoc(m, [0, .549, -.466], .093, .046);
    const d = dauGiay(), s = new Nan(true);
    for (let i = -2; i <= 2; i++) {
      s.phien(i % 2 ? TIM_S : TIM_S2, TRANG_S, [[-.052, -.036], [.052, -.036], [0, .239 - .019 * Math.abs(i)]],
        .014, { at: [i * .063, -.031, .036], rot: [.47, .04, -i * .351], vat: .093 });
    }
    const D: Vong[] = [[0, 0, -.035, .051], [0, -.131, .133, .052], [.039, -.109, .361, .051],
    [.055, .047, .453, .048], [.049, .271, .341, .046], [.019, .428, .376, .044], [-.015, .469, .507, .04], [-.085, .386, .624, 0]];
    const u = new Nan().khoi((t, _, j) => j % 2 ? TRANG2 : t < .283 ? TIM : TIM2, D, { n: 4, phang: true, meo: 0, lech: .785 });
    const cheo = (k: number) => new Nan().dat(O, O, [k, 1, 1], q => chanGiay(q, false))
      .dat(O, O, [-k, 1, 1], q => chanGiay(q, true)).luoi(DA());
    const nep = khop([0, 0.7, -0.24], s.luoi(sang)), dau = khop([0, 0.72, -0.42], d.luoi(DA())), duoi = khop([0, 0.42, 0.36], u.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), nep, dau, duoi), l0 = cheo(1), l1 = cheo(-1);
    return { goc: [than, l0, l1], nodes: { than, nep, dau, duoi, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), c2 = Math.cos(e.g * TAU * 2), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), det = Math.min(0.9, e.w * 0.62 + e.h * 0.3 + e.d * 0.35);
    n.than.position.set(0, c2 * 0.03 * e.r + e.b * 0.006 + e.h * 0.05, -e.h * 0.22 - danh * 0.2 + keo * 0.08); n.than.rotation.set(-e.w * 0.08 + e.h * 0.12 - danh * 0.12 + c2 * 0.05 * e.r, c * 0.05 * e.r + e.lao * 0.15 + e.w0 * Math.sin(e.t * 21) * 0.05, e.lao * 0.08); n.than.scale.set(1 - det, 1 + det * 0.12, 1 + det * 0.1);
    n.nep.scale.set((0.8 + e.w * 0.7) / (1 - det), 0.75 + e.w * 0.75 + e.b * 0.03 + e.rung * 0.06, 1); n.dau.rotation.set(e.b * 0.03 - e.w * 0.12 + danh * 0.3 - e.s * 0.4 - e.h * 0.2, Math.sin(e.t * 0.9) * 0.28 * e.o * (1 - e.w) - e.d * 0.2, e.lao * 0.2);
    n.duoi.rotation.set(e.w * 0.3 - e.h * 0.5, Math.sin(e.t * 1.6) * 0.25 * e.o * (1 - e.w) + e.d * 0.3, 0);
    xoChan(n.l0, 0.46, e.g, 0.26, 0.13, e, 0, 0, 0.45, Math.min(0.9, det + e.d * 0.2)); xoChan(n.l1, 0.46, e.g + 0.5, 0.26, 0.13, e, 0, 0, 0.45, Math.min(0.9, det + e.d * 0.2));
  },
});

// Vây lụa cong theo sống giữa, rìa bạc và gân tím trên cùng mặt cong.
function canhLua(q: Nan, f: (u: number, v: number) => XYZ, mau: number) {
  q.vai((t, ny, j) => t > .93 ? GUONG2 : j % 5 === 1 ? TIM3 : ny < -.43 ? TIM : mau, 4, 7, f, .009);
  for (const u of [0, .51, 1]) {
    const net = Array.from({ length: 8 }, (_, i) => f(u, i / 7));
    q.ong(u === .51 ? TRANG2 : GUONG2, net, .007, .002, 3, 1);
  }
}
function vayCa(k: number) {
  return new Nan().dat(O, O, [k, 1, 1], q => {
    for (let i = 0; i < 2; i++) canhLua(q, (u, v) => {
      const r = (u - .5) * Math.sin(Math.PI * v) * (.282 - i * .094);
      return [v * (.529 - i * .139) + r * .317, (.049 - i * .094) * v + .057 * Math.sin(6.719 * v) + r * .393 + i * .026,
      .081 * i + v * (.324 + .249 * i) + r + .039 * Math.sin(v * 6)];
    }, i ? TIM : TIM2);
    q.gai(VANG, [[0, 0, 0], [.181, .046, .009], [.375, -.048, .059]], .033, 5, 2);
    dayNgoc(q, [.366, .017, .205], .071, .022);
  }).luoi(DA());
}
function duoiCa() {
  const u = new Nan();
  for (let i = -1; i <= 1; i++) canhLua(u, (a, v) => {
    const r = (a - .5) * (.228 + .036 * i) * Math.sin(v * 3.129);
    return [i * .213 * v + .105 * Math.sin(v * 6 + i) * v + r * .53,
    -.157 * v + .059 * Math.sin(v * 6.52) + r * .558 + i * v * .027,
    v * (.335 + i * .099) + .106 * Math.sin(v * 5.81) - r * .657];
  }, TIM2);
  // Hai vạt đuôi trên tỏa từ cuống đến hạt sáng giữa vành trăng.
  u.doi(q => canhLua(q, (a, v) => {
    const song = Math.sin(Math.PI * v);
    return [.096 * song + .063 * a * song, .174 * v + (.145 * a - .043) * song, .327 * v + .057 * song];
  }, TIM2));
  dayNgoc(u, [.146, -.115, .233], .122, .021);
  return u;
}

/** N2 Ngư Trăng: cá trắng bạc uốn cong như trăng khuyết, lưng gắn liềm vàng, vây lụa tím; đuôi bạc sáng là chỗ ngắt chiêu. */
const nguTrang = loai({
  chat: { ...CHAT, vay: [TRANG, TRANG2], long: [] }, mau: TIM_S2, do: -1, goc: 1.35,
  guc: nguGuc, buong: nguBuong, down: NGU,
  nan(sang) {
    const T: Vong[] = [[0, .312, -.667, .029, .044], [0, .39, -.504, .137, .146], [0, .49, -.304, .18, .211],
    [0, .57, -.075, .179, .204], [0, .603, .128, .13, .158], [0, .542, .324, .083, .115], [0, .417, .474, .062, .066]];
    const m = new Nan().khoi((t, ny) => ny < -.26 ? TRANG : t > .51 ? TIM : TRANG2, T, { n: 11, min: 2, meo: .019 });
    m.ngoi(T, {
      hang: 6, cot: 6, tu: .302, den: .819, goc: [-21, 201], dai: .136, rong: .094, day: .012,
      mau: [TRANG2, GUONG, TIM2, TIM3], vien: GUONG2, xuoi: 1, venh: .032
    });
    m.doi(q => {
      q.dat([.115, .417, -.508], [-.161, -.941, .366], 1, w => {
        w.hon(DEN, O, [.084, .066, .034], O, 1);
        w.vong(VANG, .052, .009, [0, 0, -.026]);
        w.hon(MAT, [0, 0, -.033], [.042, .046, .029], O, 1);
        w.hon(TIMD, [0, 0, -.061], [.012, .029, .004], O, 1);
        w.hon(SU, [.01, .018, -.063], .01);
      });
      q.gai(GUONG2, [[.069, .456, -.537], [.143, .509, -.467], [.204, .581, -.356], [.184, .701, -.263]], .026, 5, 2);
      q.gai(DONG, [[.017, .454, -.543], [.087, .529, -.421], [.164, .572, -.343], [.183, .542, -.114]], .029, 5, 2);
      q.gai(SANG, [[.021, .457, -.551], [.104, .54, -.426], [.156, .609, -.244]], .014);
      q.ong(VANG, [[.128, .331, -.426], [.177, .422, -.343], [.161, .589, -.294], [.06, .709, -.237]], .019, .012, 5);
      dayNgoc(q, [.131, .351, -.411], .154, .022);
      q.gai(GUONG2, [[.04, .306, -.615], [.095, .281, -.661], [.213, .317, -.717]], .008, 3, 2);
    });
    ngocTim(m, [0, .586, -.446], .61);
    for (let j = 0; j < 3; j++) canhLua(m, (u, v) => {
      const r = (u - .5) * Math.sin(v * Math.PI);
      return [.061 * Math.sin(v * 4 + j) * v + .023 * r, .605 + v * (.459 - .086 * j) + .202 * r + .107 * Math.sin(v * 3.51 + .19 * j) * v,
      -.309 + .189 * j + v * (.298 + .033 * j) + r * .317 + .048 * Math.sin(6 * v) * v];
    }, j % 2 ? TIM2 : TIM3);
    const u = duoiCa(), s = new Nan(true);
    // Mảnh trăng ôm đuôi cá, mép bạc sáng trên cả hai mặt.
    const at: XYZ = [0, .174, -.027], rot: XYZ = [0, -Math.PI / 2, 0];
    u.dat(at, rot, 1, q => {
      q.phien(VANG, SANG, liem(.427, .085, -1.475, 1.886, 20), .059, { vat: .025 });
      for (let i = -3; i <= 3; i++) {
        const a = i * .351;
        ngoc(q, [.389 * Math.cos(a), .389 * Math.sin(a), -.032], i % 2 ? .018 : .029);
      }
      dayNgoc(q, [.371, -.177, 0], .136, .026);
    });
    s.dat(at, rot, 1, q => {
      q.phien(TIM_S2, TRANG_S, liem(.38, .036, -1.363, 1.656, 17), .068, { vat: .014 });
      q.hon(TRANG_S, [.352, 0, 0], [.045, .054, .053], O, 1);
    });
    const duoi = khop([0, 0.42, 0.46], u.luoi(DA()), s.luoi(sang)), v0 = khop([0.13, 0.46, -0.16], vayCa(1)), v1 = khop([-0.13, 0.46, -0.16], vayCa(-1)), than = khop([0, 0, 0], m.luoi(DA()), duoi, v0, v1);
    return { goc: [than], nodes: { than, duoi, v0, v1 } };
  },
  dong(n, e) {
    const v = Math.sin(e.t * 4.2) * e.o, danh = Math.max(0, e.a), c = Math.sin(e.t * 3.1 + 1) * e.o;
    n.than.position.set(0, 0.05 * Math.sin(e.t * 1.7) * e.o + e.w * 0.04, e.w * 0.1 - e.h * 0.2 - danh * 0.3); n.than.rotation.set(-e.r * 0.08 + e.w * 0.3 - e.h * 0.45 - danh * 0.2, c * 0.12 * (1 - e.w) + e.lao * 0.3, Math.sin(e.t * 1.3) * 0.08 * e.o + e.lao * 0.35);
    n.duoi.rotation.set(-e.w * 1.25 + e.h * 0.9 - e.d * 0.2, -c * 0.45 * (1 - e.w * 0.7) + e.rung * 0.08, 0); n.duoi.scale.setScalar(1 + e.w * 0.25);
    n.v0.rotation.set(0, e.r * -0.3, v * 0.35 + 0.1 + e.w * 0.4 - e.h * 0.6 - e.d * 0.5); n.v1.rotation.set(0, e.r * 0.3, -v * 0.35 - 0.1 - e.w * 0.4 + e.h * 0.6 + e.d * 0.5);
  },
});

// Cánh hoa trên trâm và quạt.
function hoa(q: Nan, at: XYZ, r: number) {
  q.dat(at, O, r, w => {
    for (let i = 0; i < 5; i++) w.dat(O, [0, 0, i * TAU / 5], 1, v => v.hon(i % 2 ? TIM3 : DO2, [0, .6, 0], [.35, .548, .245]));
    w.hon(SANG, [0, 0, -.15], .345);
  });
}

// Mặt sứ men lạnh. Liêm Ảnh đeo mặt nạ thuôn dài, để hở hai hốc mắt.
function matSu(d: Nan, bong: boolean) {
  d.dat([0, 0, -.029], O, bong ? [1, 1.112, 1] : 1, q => {
    q.khoi((t, ny) => ny < -.65 || t > .9 ? TRANG2 : SU, [[0, .008, -.082, .031, .052],
    [0, .062, -.061, .082, .091], [0, .145, -.041, .112, .117], [0, .217, -.011, .11, .116],
    [0, .279, .009, .051, .074]], { n: 11, min: 2, meo: .011 });
    q.gai(TRANG, [[0, .139, -.152], [0, .091, -.172], [0, .084, -.145]], .014);
    if (!bong) q.hon(DO, [0, .058, -.149], [.022, .009, .01], O, 1);
    q.doi(w => {
      w.dat([.051, .125, -.145], [0, -.432, .31], 1, v => {
        v.hon(DEN, O, [.053, bong ? .032 : .019, .017], O, 1, .011);
        v.hon(MAT, [0, -.001, -.013], [.033, bong ? .019 : .009, .009], O, 1, .01);
        v.gai(TIMD, [[.012, .021, -.01], [.048, .04, -.003], [.066, .058, .006]], .011, 4);
      });
    });
    q.ong(TIM2, [[.071, .109, -.137], [.06, .081, -.146], [.069, .064, -.128], [.041, .032, -.122]], .004, .001, 3, 1);
  });
}

function tocRoi(d: Nan) {
  matSu(d, false);
  d.hon(DEN, [0, .188, .043], [.146, .174, .146], O, 2, .017);
  d.hon(TIMD, [0, .296, .127], [.163, .141, .161], O, 1);
  d.ong(VANG, [[-.244, .251, .072], [.267, .326, .116]], .011, .009, 5, 1);
  d.doi(q => {
    q.gai(DEN, [[0, .279, -.096], [.103, .229, -.112], [.121, .112, -.063], [.147, -.042, .016]], .057, 6, 2);
    q.ong(BAC, [[0, .316, -.102], [.084, .293, -.121], [.143, .207, -.091]], .006, .002, 4);
    q.gai(GUONG2, [[.118, .224, .05], [.193, .251, .033], [.243, .313, .059]], .028);
    hoa(q, [.137, .259, -.077], .053);
    hoa(q, [.179, .204, -.048], .031);
    dayNgoc(q, [.148, .184, -.051], .139, .019);
  });
  ngocTim(d, [0, .258, -.146], .33);
}

// Lụa vặn theo nếp, diềm chỉ chạy theo mép ngoài.
function tayAo(q: Nan, at: XYZ, huong: number, dai: number, rong: number) {
  const f = (u: number, v: number): XYZ => [
    at[0] + huong * (rong * u * (.731 + .269 * v) + .108 * Math.sin(6 * v + 1.6 * u) * v),
    at[1] - v * dai * (.798 + .226 * u) + .024 * Math.sin(5 * u) * v,
    at[2] + .117 * Math.sin(4.75 * v + u) * v + .083 * Math.sin(u * 7.72) * v + .157 * v];
  q.vai((t, _, i) => t > .945 ? TRANG2 : i % 5 === 0 ? TIMD : i % 5 === 4 ? TIM3 : TIM, 5, 8, f, .011);
  q.ong(GUONG2, Array.from({ length: 9 }, (_, i) => f(.97, i / 8)), .009, .004, 4, 1);
  dayNgoc(q, f(1, 1), .082, .016);
}

function aoRoi(m: Nan, gia: Nan, day: Nan) {
  m.khoi(TIM, [[0, .864, 0, .181, .151], [0, 1.055, 0, .126, .104], [0, 1.31, 0, .221, .151],
  [0, 1.418, .012, .198, .122], [0, 1.49, 0, .081, .091]], { n: 10, min: 2 });
  m.tru(SU, .054, .047, .164, [0, 1.49, -.012]);
  m.doi((q, k) => {
    q.ong(TIMD, [[.104, 1.47, -.054], [.101, 1.372, -.123], [-.084, 1.163, -.126], [-.143, 1.081, 0]], .043, .026, 6);
    q.ong(SANG, [[.089, 1.454, -.084], [.079, 1.363, -.163], [-.081, 1.162, -.159]], .006, .006, 4);
    q.hon(TIM2, [.183, 1.403, 0], [.093, .081, .092], O, 1);
    for (let i = 0; i < 4; i++) {
      const a = .36 + i * .814, dx = Math.sin(a), dz = -Math.cos(a), h = .632 + .244 * so(i, k) + i * .038;
      const f = (u: number, v: number): XYZ => {
        const g = a + (u - .5) * 1.12 + .264 * v, r = .164 + .287 * v ** 1.28 + .046 * Math.sin(7 * u + i) * v;
        return [Math.sin(g) * r + .118 * dx * v * v, .979 - h * v * (.841 + .154 * u),
        -Math.cos(g) * r + .059 * dz * v + .182 * v * v];
      };
      q.vai((t, _, j) => t > .949 ? TRANG2 : i % 2 ? TIMD : j % 4 === 0 ? TIM3 : TIM2, 4, 6, f, .013);
      q.ong(i % 2 ? VANG : GUONG2, Array.from({ length: 7 }, (_, j) => f(0, j / 6)), .007, .004, 4, 1);
    }
  });
  m.tien(t => t < .25 || t > .75 ? VANG : TIMD, [[.212, .932], [.21, .961], [.178, 1.048], [.166, 1.071]], 10);
  ngocTim(m, [0, 1.004, -.204], .883);
  dayNgoc(m, [.077, .962, -.183], .18, .024, true);
  // Tay sứ và ống tay dài.
  m.ong(SU, [[-.206, 1.415, 0], [-.394, 1.242, -.016], [-.644, 1.284, -.104]], .054, .027, 7, 1);
  m.hon(VANG, [-.397, 1.248, -.016], .059);
  m.hon(SU, [-.689, 1.28, -.097], [.08, .031, .05], O, 1);
  for (let i = -1; i <= 2; i++) m.gai(SU, [[-.728, 1.291, -.105 + i * .022], [-.774, 1.288 + i * .006, -.1 + i * .033],
  [-.834 + i * .008, 1.243 + i * .013, -.107 + i * .041]], .014, 4);
  tayAo(m, [-.33, 1.242, -.05], -1, .916, .295);
  // Giá rối chữ thập, dây phải neo vào vai cầm quạt.
  for (const k of [-1, 1]) {
    gia.hop(DONG, 1.163, .026, .032, [0, -.002, 0], [0, k * .412, k * .03], .005, VANG);
    const x = k * .524;
    for (const z of [-.227, .227]) {
      gia.hon(SANG, [x, -.005, z], .024);
      day.ong(GUONG2, [[x, -.014, z], [k < 0 ? -.643 : .198, k < 0 ? -.87 : -.743, k < 0 ? -.1 : 0]], .003, .002, 3, 1);
    }
  }
  gia.tru(VANG, .05, .039, .079, O);
}
function chanRoi(k: number) {
  return new Nan().dat(O, O, [k, 1, 1], q => {
    q.khoi(TRANG2, [[.087, .931, 0, .092], [.104, .707, -.018, .081], [.134, .479, -.045, .054]], { n: 8, min: 2 });
    q.hon(VANG, [.134, .474, -.047], .067, O, 1);
    q.hon(SU, [.134, .479, -.087], [.044, .05, .036], O, 1);
    q.khoi(SU, [[.135, .45, -.044, .053], [.136, .312, -.002, .066], [.124, .116, .016, .035]], { n: 8, min: 2 });
    q.tru(VANG, .044, .047, .024, [.124, .151, .013]);
    q.khoi(TIM, [[.123, .126, .042, .042, .047], [.126, .093, -.022, .061, .049],
    [.129, .045, -.111, .058, .041], [.126, .019, -.181, 0]], { n: 7 });
    q.ong(DONG, [[.126, .092, .056], [.127, .006, .083]], .021, .009);
    hoa(q, [.121, .141, -.042], .036);
  }).luoi(DA());
}

function nuaQuat(k: number) {
  return new Nan().dat([0, 0, k * .016], O, [k, 1, 1], q => {
    const f = (u: number, v: number): XYZ => {
      const a = -.622 + u * 1.332 + .423 * k, r = .121 + .329 * v;
      return [Math.sin(a) * r, Math.cos(a) * r, Math.cos(u * TAU * 6) * .008];
    };
    q.vai((t, _, i) => t > .928 ? SANG : i % 2 ? TIM : TIM3, 12, 4, f, .006);
    for (let i = 0; i <= 6; i++) {
      const [x, y] = f(i / 6, 1);
      q.ong(i % 3 ? VANG : SANG, [[0, 0, -.012], [x, y, -.013]], .009, .005, 4, 1);
      const [a, b] = f(i / 6, .622);
      if (i % 2) q.phien(GUONG2, TRANG, liem(.039, .022, .212, 4.73, 8), .005, { at: [a, b, -.022] });
      else q.hon(TRANG, [a, b, -.022], .009);
    }
  }).luoi(DA());
}

/** V1 Rối Quạt Tím: rối sứ mặc lụa, trên đầu có giá dây rối, tay cầm quạt; khớp quạt sáng là chỗ ngắt chiêu. */
const roiQuat = loai({
  chat: { ...CHAT, long: [] }, mau: TIM_S2, do: 1, goc: 1.48,
  guc: roiGuc, buong: roiBuong, down: ROI,
  nan(sang) {
    const m = new Nan(), d = new Nan(), gb = new Nan(), gd = new Nan();
    aoRoi(m, gb, gd);
    tocRoi(d);
    const a = new Nan().ong(SU, [[0, 0, 0], [.169, -.219, -.051], [.119, -.136, -.366]], .055, .034, 7, 1);
    a.hon(VANG, [.169, -.219, -.051], .061, O, 1);
    a.hon(SU, [.12, -.128, -.377], [.059, .055, .061], O, 1);
    tayAo(a, [.141, -.194, -.203], 1, .739, .164);
    for (let i = -1; i <= 1; i++) a.ong(SU, [[.166, -.139 + i * .023, -.391], [.164, -.122 + i * .023, -.434], [.124, -.113 + i * .024, -.451]], .013, .011, 4, 1);
    const s = new Nan(true).hon(TRANG_S, [0, 0, -.059], .039, O, 1).vong(TIM_S, .051, .011, [0, 0, -.059], O, 10, 4);
    const q0 = khop([0, 0, 0], nuaQuat(1)), q1 = khop([0, 0, 0], nuaQuat(-1)), quat = khop([0.12, -0.12, -0.39], s.luoi(sang), q0, q1), tay = khop([0.19, 1.4, 0], a.luoi(DA()), quat), dau = khop([0, 1.5, 0], d.luoi(DA())), day = khop(O, gd.luoi(DA())), gia = khop([0, 2.156, 0], gb.luoi(DA()), day), than = khop([0, 0, 0], m.luoi(DA()), dau, tay, gia), l0 = chanRoi(1), l1 = chanRoi(-1);
    return { goc: [than, l0, l1], nodes: { than, dau, tay, quat, q0, q1, gia, day, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), giat = Math.sin(Math.floor(e.t * 5) * 2.4) * 0.05 * e.o;
    n.than.position.set(c * 0.03 * e.r, Math.abs(c) * 0.03 * e.r + e.b * 0.01 + e.w * 0.02, e.w * 0.05 - e.h * 0.1 - danh * 0.08); n.than.rotation.set(-e.r * 0.06 + e.w * 0.08 - e.h * 0.14 - danh * 0.1, c * 0.08 * e.r + giat * 0.6 - e.w * 0.18 + e.h * 0.4 - keo * 0.4 + danh * 0.5, c * 0.04 * e.r + e.lao * 0.09);
    n.dau.rotation.set(e.b * 0.03 - e.s * 0.4 - e.w * 0.08, -n.than.rotation.y * 0.6 + giat, giat * 1.6 + e.w * 0.16 + e.lao * 0.25 - e.d * 0.25);
    n.tay.rotation.set(0.1 + c * 0.1 * e.r + e.w * 0.75 + e.h * 0.5 + keo * 0.9 + danh * 0.35, e.w * -0.15 + e.h * 0.4 + danh * 0.5, 0.05 + e.w * 0.32); n.quat.rotation.set(-n.tay.rotation.x * 0.85 + e.h * -0.8 - danh * 0.9, 0, -n.tay.rotation.z - 0.2 + e.w * 0.2);
    const xoe = 0.1 + e.b * 0.03 + e.w * 0.48 + e.h * 0.5 + keo * 0.2 + danh * 0.4 + e.rung * 0.02; n.q0.rotation.z = -xoe; n.q1.rotation.z = xoe;
    xoChan(n.l0, 0.88, e.g, 0.2, 0.1, e, 0, e.d * 0.02, 0.55); xoChan(n.l1, 0.88, e.g + 0.5, 0.2, 0.1, e, e.w * 0.04, e.d * 0.02, 0.55);
  },
});

// Tà áo khói. Các lớp tóc dài dùng cùng khớp dải lụa sau gáy.
function aoDem(m: Nan) {
  m.khoi((_, ny, j) => ny > .55 || j % 3 === 0 ? TIMD : DEN, [[0, .239, .103, .201, .218], [0, .407, .058, .287, .261],
  [0, 1.13, 0, .181, .143], [0, 1.482, 0, .29, .203], [0, 1.672, 0, .148, .117], [0, 1.847, 0, .086, .075]], { n: 11, min: 2 });
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10, dai = 1.417 + so(i, 17) * .181;
    const f = (u: number, v: number): XYZ => {
      const g = a + (u - .5) * .893 + .227 * Math.sin(v * 6.17 + a * .81);
      const r = .241 + .073 * Math.sin(v * 6.23 + a) * v + .276 * v ** 4 + .036 * Math.cos(u * 7);
      return [Math.sin(g) * r, 1.622 - v * (dai - .116 * Math.abs(u - .536)), Math.cos(g) * r * .915 + .178 * v * v];
    };
    m.vai((t, _, j) => i % 3 === 0 && j === 0 ? TIM : t > .891 || j % 4 === 2 ? TIMD : DEN, 4, 8, f, .019);
    m.ong(i % 2 ? TIM2 : BAC, Array.from({ length: 9 }, (_, j) => f(1, j / 8)), .008, .003, 4, 1);
  }
  m.doi(q => {
    q.ong(BAC, [[.103, 1.71, -.144], [.122, 1.569, -.209], [.063, 1.411, -.25], [0, 1.315, -.231]], .016, .009, 5);
    for (let i = 0; i < 6; i++) ngoc(q, [.235 - .045 * i, 1.593 - .114 * Math.sin(i * .29), -.174 - .085 * Math.sin(i * .29)], .014);
    for (let i = 0; i < 3; i++) canhLua(q, (u, v) => [
      .187 + .307 * v + .238 * Math.sin(v * 5.27 + i) * v + .125 * u * Math.sin(v * 3.13),
      1.311 - v * (.967 + .164 * i) - .137 * u * Math.sin(v * 3.08), .018 + .169 * i + .56 * v], i ? TIMD : TIM);
  });
  ngocTim(m, [0, 1.324, -.257], .634);
}
function tocDem(d: Nan, y: Nan) {
  matSu(d, true);
  d.hon(DEN, [0, .181, .062], [.173, .203, .162], O, 2, .017);
  d.doi(q => {
    for (let i = 0; i < 4; i++) {
      const x = .025 * i;
      q.gai(i % 2 ? TIMD : DEN, [[x, .302, -.064], [.133 + x * .47, .204, -.131 + x],
      [.148 + x, .021, -.09 + x], [.173 + x, -.207, .044], [.274 + x, -.383, .157]], .046, 5, 2);
      q.gai(i % 2 ? TIM2 : BAC, [[x, .329, -.089], [.135 + x * .47, .219, -.161 + x], [.156 + x, .02, -.123 + x]], .009, 4, 2);
    }
    q.vong(GUONG, .064, .008, [.159, .123, -.021], [.141, -.874, .311]);
    dayNgoc(q, [.178, .104, -.05], .221, .017);
  });
  ngocTim(d, [0, .289, -.149], .342);
  // Các lọn tóc tách dần thành dải khói lệch sang một bên.
  for (let i = 0; i < 9; i++) {
    const a = i * 2.391, dx = Math.sin(a), dz = Math.cos(a);
    const toc: Vong[] = Array.from({ length: 15 }, (_, j) => {
      const v = j / 14, song = Math.sin(v * 10.4 + a * .41);
      const r = (.061 + .014 * dx) * (1 - v ** 1.7);
      return [dx * (.095 + .542 * v) - .421 * v + .091 * song * v,
      .389 - .652 * v + .324 * dz * v - .119 * Math.sin(10.81 * v + .46 * a) * v,
      .05 * dz + (1.391 + .16 * dx) * v, r, r * .6];
    });
    y.khoi((_, ny) => ny > .67 ? TIM2 : i % 3 ? TIMD : TIM, toc, { n: 5, meo: .017 });
  }
}
function ngonXuong(m: Nan, at: XYZ, rot: XYZ) {
  m.dat(at, rot, 1, q => {
    q.hon(BAC, O, [.064, .084, .037]);
    for (let j = -1; j <= 2; j++) {
      const x = (j - .5) * .028;
      q.ong(TRANG2, [[x, .069, .009], [x * 1.215, -.031, -.019], [x * 1.442, -.093, -.027]], .009, .007, 4, 1);
      q.gai(GUONG2, [[x * 1.442, -.083, -.024], [x * 1.6, -.131, -.008], [x * 1.52, -.158, .056]], .009, 4);
    }
  });
}

function haiTrang(l: Nan) {
  l.tien((_, __, i) => i % 2 ? BAC : TIMD, [[.029, -1.181], [.024, -.064], [.028, .713], [.038, 1.008]], 8);
  for (const y of [-1.101, -.643, .092, .521, .841]) l.tien(t => t < .5 ? VANG : GUONG2, [[.029, -.048], [.049, 0], [.031, .04]], 8, [0, y, 0]);
  l.gai(GUONG2, [[0, -1.064, 0], [0, -1.144, 0], [0, -1.247, 0]], .044);
  l.dat([0, .999, 0], [0, -.228, 0], 1, q => {
    const net: [number, number][] = [[-.252, .197], [-.114, .117], [.064, .091], [.277, .091], [.483, .032],
    [.681, -.119], [.858, -.333], [.931, -.61], [.806, -.407], [.611, -.231], [.37, -.122],
    [.141, -.092], [-.052, -.131], [-.158, -.073], [-.086, .017]];
    q.phien(BAC, GUONG2, [...net].reverse(), .071, { vat: .111 });
    for (const k of [-1, 1]) q.dat([0, 0, k * .039], O, [1, 1, k], w => {
      w.phien(TIMD, GUONG, [[.034, .018], [.133, -.06], [.354, -.079], [.563, -.171],
      [.745, -.309], [.62, -.116], [.343, .016], [.139, .051]], .009, { vat: .12 });
      w.ong(SANG, [[.028, .026, .006], [.296, .042, .006], [.528, -.028, .006],
      [.713, -.192, .006], [.839, -.393, .006]], .012, .004, 4, 2);
      for (let i = 0; i < 4; i++) ngoc(w, [.181 + i * .105, -.024 - i * i * .009, .013], .018 - i * .002);
    });
    q.vong(GUONG2, .111, .026, O, O, 12);
    q.gai(GUONG2, [[.038, .024, 0], [.121, .138, 0], [.064, .236, 0]], .043);
    ngocTim(q, [0, 0, -.081], .868);
  });
  l.ong(VANG, [[.364, .923, .082], [.36, .875, .22], [.36, .82, .22]], .012, .009, 4, 1);
  l.vong(GUONG, .032, .006, [.36, .863, .212]);
}
function denSen(k: Nan) {
  k.tien(t => t > .5 ? GUONG : DONG, [[.129, -.142], [.082, -.081], [.029, -.069], [.017, .006]], 9);
  k.tien(t => t > .5 ? SANG : VANG, [[.031, -.447], [.102, -.397], [.126, -.364]], 9);
  for (let i = 0; i < 6; i++) k.dat(O, [0, i * TAU / 6, 0], 1, q => {
    q.ong(VANG, [[0, -.121, -.079], [0, -.184, -.11], [0, -.271, -.133], [0, -.386, -.08]], .008, .006, 4, 2);
    q.gai(GUONG2, [[0, -.398, -.054], [0, -.343, -.128], [0, -.278, -.177], [0, -.217, -.159]], .031, 5);
    if (i % 2) dayNgoc(q, [0, -.39, -.086], i === 3 ? .123 : .084, .017, true);
  });
}

/** V2 Liêm Ảnh: bóng áo choàng cao, mặt sứ trong mũ trùm, vác lưỡi hái trăng treo đèn; đèn là chỗ ngắt chiêu. */
const liemAnh = loai({
  chat: { ...CHAT, long: [DEN] }, mau: TIM_S2, do: -1, goc: 1.45,
  guc: liemGuc, buong: liemBuong, down: LIEM,
  nan(sang) {
    const m = new Nan(), d = new Nan(), y = new Nan(), a = new Nan(), l = new Nan(), k = new Nan();
    aoDem(m);
    tocDem(d, y);
    m.khoi(TIMD, [[-.209, 1.589, 0, .122], [-.394, 1.239, -.096, .106], [-.244, 1.134, -.279, .071]], { n: 8, min: 2 });
    tayAo(m, [-.261, 1.217, -.228], -1, .951, .219);
    ngonXuong(m, [-.204, 1.122, -.336], [.51, .157, .934]);
    a.khoi(TIMD, [[-.061, .017, 0, .113], [.119, -.244, -.037, .093], [.128, -.294, -.336, .051]], { n: 8, min: 2 });
    tayAo(a, [.084, -.211, -.061], 1, .894, .179);
    ngonXuong(a, [.137, -.282, -.366], [.202, .037, -1.164]);
    haiTrang(l);
    denSen(k);
    const ks = new Nan(true).tien((t) => (t > 0.3 && t < 0.7 ? TRANG_S : TIM_S2), [[0.06, -0.38], [0.11, -0.31], [0.122, -0.24], [0.11, -0.17], [0.06, -0.1]], 9);
    const den = khop([0.36, 0.82, 0.22], k.luoi(DA()), ks.luoi(sang)), liemN = khop([0.13, -0.3, -0.37], l.luoi(DA()), den), tay = khop([0.27, 1.58, 0], a.luoi(DA()), liemN), dau = khop([0, 1.8, 0], d.luoi(DA())), dai = khop([0, 1.62, 0.14], y.luoi(DA())), ao = khop([0, 0, 0], m.luoi(DA())), than = khop([0, 0, 0], ao, dau, dai, tay);
    return { goc: [than], nodes: { than, ao, dau, dai, tay, liem: liemN, den } };
  },
  dong(n, e) {
    const danh = Math.max(0, e.a), keo = Math.max(0, -e.a), lan = Math.sin(e.g * TAU);
    n.than.position.set(lan * 0.05 * e.r, (0.03 + e.b * 0.02) * e.o + e.w * 0.05, e.w * 0.06 - e.h * 0.1); n.than.rotation.set(-e.r * 0.12 + e.w * 0.06 - e.h * 0.12, -e.w * 0.5 + e.h * 1.1 - keo * 0.5 + danh * 0.8 + lan * 0.05 * e.r, lan * 0.03 * e.r + e.lao * 0.09); n.than.scale.set(1, 1 + e.b * 0.006, 1);
    n.dau.rotation.set(e.b * 0.03 + e.w * 0.1 - e.s * 0.35 + 0.05, -n.than.rotation.y * 0.75 + Math.sin(e.t * 0.6) * 0.14 * e.o * (1 - e.w), e.lao * 0.2 - e.d * 0.2);
    n.dai.rotation.set(-e.r * 0.45 - e.h * 0.4 - Math.sin(e.t * 2.1) * 0.06 * e.o - 0.05, Math.sin(e.t * 1.4) * 0.08 * e.o - e.h * 0.5, Math.sin(e.t * 1.7) * 0.07 * e.o); n.dai.scale.setScalar(1 - e.d * 0.1);
    n.tay.rotation.set(e.w * 0.6 + e.h * 0.9 + keo * 0.9 + danh * 0.7, 0, e.w * 0.12); n.liem.rotation.set(-n.tay.rotation.x - e.w * 0.15 - e.h * 0.95 - danh * 0.9 + keo * 0.3, e.h * 0.6, -n.tay.rotation.z - n.than.rotation.z * 0.8 - e.d * 0.08); n.liem.position.y = -0.3 + e.w * 0.02;
    n.den.rotation.set(-n.liem.rotation.x - n.tay.rotation.x + Math.sin(e.t * 2.3) * 0.12 * e.o + e.rung * 0.05, 0, Math.sin(e.t * 1.9) * 0.1 * e.o); n.den.scale.setScalar(1 + e.w * 0.35);
  },
});

// Cảnh đêm khảm chìm dưới lõi sáng của gương.
function canhTrang(q: Nan) {
  q.tru(nung(0xffebd5, 1.75), .122, .122, .006, [-.237, .219, 0], TRUOC, 24);
  for (let i = 0; i < 11; i++) {
    const a = .361 + i * .226;
    if (Math.abs(a - 2.397) < .32) continue;
    q.hon(GUONG2, [Math.cos(a) * .415, Math.sin(a) * .415, -.003], i % 3 ? .008 : .014);
  }
  q.phien(TIM2, TIM2, [[-.46, -.207], [.436, -.22], [.486, .011], [.405, -.014], [.331, .086], [.23, .017],
  [.012, .131], [-.102, .009], [-.137, .048], [-.227, -.021], [-.369, .098], [-.494, .037]], .004, { at: [0, 0, -.006] });
  q.phien(TIMD, TIMD, [[-.337, -.356], [.317, -.364], [.471, -.137], [.32, -.041], [.194, -.097],
  [-.081, -.161], [-.213, -.069], [-.31, -.079], [-.421, .016], [-.507, -.021], [-.452, -.202]], .004, { at: [0, 0, -.011] });
  q.dat([.226, -.046, -.015], O, 1, m => {
    for (const x of [-.104, -.056, .056, .104]) m.hop(DEN, .026, .29, .011, [x, -.113, 0]);
    for (let i = 0; i < 2; i++) {
      m.dat([0, i * .149, -.006], O, i ? .763 : 1, w => {
        w.hop(DEN, .179, .121, .008, O);
        w.phien(DEN, BAC, [[-.183, .066], [-.119, .009], [.118, .009], [.188, .066], [.101, .058],
        [.045, .087], [0, .151], [-.045, .087], [-.105, .058]], .008, { at: [0, 0, -.005] });
        w.ong(GUONG, [[-.182, .066, -.011], [-.105, .052, -.011], [0, .139, -.011], [.108, .052, -.011], [.185, .066, -.011]], .006, .006, 4, 1);
        for (const x of [-.047, 0, .047]) w.hop(SANG, .019, .042, .004, [x, -.029, -.006]);
      });
    }
  });
  for (let i = 0; i < 4; i++) q.hon(TIM3, [-.188 + i * .047, -.218 - .059 * i, -.029], [.19 - .019 * i, .008, .003]);
}
function guongTrang(q: Nan) {
  q.tru(TIM, .534, .534, .053, O, TRUOC, 36);
  q.dat([0, 0, -.031], O, 1, canhTrang);
  q.vong(BAC, .551, .061, O, O, 36, 6);
  q.vong(SANG, .511, .012, [0, 0, -.055], O, 36);
  q.vong(VANG, .589, .016, [0, 0, -.047], O, 36);
  q.phien(VANG, SANG, liem(.369, .171, .38, Math.PI * 1.81, 16), .038, { at: [0, 0, .04], vat: .079 });
  q.doi(m => {
    for (const a of [.53, 1.167, 1.817, 2.49]) {
      m.dat(O, [0, 0, -a], 1, w => {
        w.gai(GUONG2, [[-.117, .553, 0], [-.035, .639, 0], [.039, .664, 0], [.061, .766, .011], [.024, .823, .036]], .057, 6, 2);
        w.gai(BAC, [[.103, .542, 0], [.112, .646, .015], [.081, .731, .025]], .048, 5, 2);
        w.vay(TIM2, GUONG2, [.048, .569, -.061], [-.104, .155, .031], [0, 0, -1], .102, .031);
        ngoc(w, [0, .56, -.061], .028);
      });
    }
    dayNgoc(m, [.535, -.264, 0], .185, .033, true);
  });
  for (const a of [0, Math.PI]) {
    q.dat(O, [0, 0, a], 1, m => {
      m.doi(w => w.gai(GUONG2, [[0, .536, -.036], [.092, .639, -.037], [.153, .611, -.028], [.21, .66, 0]], .046, 5, 2));
      ngocTim(m, [0, .59, -.068], 1.15);
    });
  }
}
function loiGuong() {
  const s = new Nan(true).tien(t => t > .45 ? TRANG_S : TIM_S, [[.121, 0], [.099, .04], [.066, .059], [0, .081]], 12, O, TRUOC);
  for (let i = 0; i < 4; i++) s.dat(O, [0, 0, i * TAU / 4], 1, q => {
    q.vay(TIM_S2, TRANG_S, [0, .072, -.012], [0, .133, .006], [0, 0, -1], .061, .016);
  });
  return s;
}
function dauKinh() {
  const d = new Nan();
  d.khoi((t, ny) => ny < -.51 ? TRANG2 : t > .794 ? TIM3 : TIM, [[0, .019, .261, .274, .266],
  [0, .013, .031, .375, .327], [0, .007, -.205, .326, .253], [0, -.063, -.378, .212, .167],
  [0, -.087, -.464, .153, .085]], { n: 12, min: 2, meo: .019 });
  d.hon(DEN, [0, -.143, -.371], [.185, .104, .132], O, 1);
  d.khoi(TRANG2, [[0, -.141, -.057, .181, .12], [0, -.198, -.328, .157, .067],
  [0, -.206, -.471, .084, .039]], { n: 8, min: 2 });
  d.doi(q => {
    // Tai vểnh, chỏm lông bạc và bờm má.
    const rot: XYZ = [.071, -.42, -.418];
    q.dat([.22, .173, -.051], rot, 1, w => {
      w.phien(TIMD, TRANG2, [[-.141, 0], [.142, -.048], [.12, .137], [.041, .381], [-.083, .196]], .097, { vat: .184 });
      w.phien(DO, TIM, [[-.074, .042], [.089, .023], [.039, .283]], .015, { at: [0, 0, -.052], vat: .171 });
      w.gai(TRANG2, [[.068, .193, 0], [.047, .344, .01], [.091, .438, .088]], .036);
      for (let i = 0; i < 3; i++) w.gai(TIM3, [[.042 * i - .069, .018, -.06], [.023 * i - .024, .196 - i * .024, -.069]], .029);
    });
    for (let i = 0; i < 5; i++) {
      const y = .053 - i * .068;
      q.khoi(i % 2 ? TIM2 : TRANG2, [[.245, y, -.221, .068, .089], [.36, y - .032, -.17, .066, .047],
      [.466 - i * .022, y + .073 - .054 * i, -.037, .003]], { n: 5, min: 2, ngang: [0, 0, 1] });
    }
    const mat: XYZ = [0, -.528, .522];
    q.dat([.154, .036, -.386], mat, 1, w => {
      w.hon(DEN, O, [.151, .073, .064], O, 1, .009);
      w.hon(MAT, [0, .003, -.053], [.086, .032, .021], O, 1, .012);
      w.hon(DEN, [0, 0, -.073], [.01, .032, .006], [0, 0, -.452]);
      w.hon(TRANG, [.021, .012, -.076], .012);
      w.gai(TIMD, [[.061, .014, -.019], [.136, .044, -.007], [.229, .074, .029]], .038);
    });
    q.gai(GUONG2, [[.051, .055, -.449], [.13, .123, -.391], [.236, .179, -.313], [.326, .271, -.162]], .042, 6, 2);
    q.gai(TIMD, [[.093, .084, -.387], [.152, .208, -.277], [.143, .292, -.068]], .049);
    q.hon(TRANG2, [.081, -.092, -.429], [.113, .069, .087], O, 1, .013);
    q.gai(SU, [[.125, -.11, -.465], [.128, -.217, -.489], [.114, -.277, -.47]], .034, 6, 2);
    for (let i = 0; i < 3; i++) q.gai(GUONG2, [[.119, -.092 - i * .011, -.49], [.265, -.07 - i * .038, -.473], [.456, -.046 - i * .079, -.383]], .006, 3);
    q.vong(VANG, .049, .012, [.427, -.081, -.214], O, 9);
    dayNgoc(q, [.432, -.128, -.218], .134, .042, true);
  });
  d.phien(TIMD, DEN, [[0, -.057], [.079, .005], [.054, .028], [-.053, .028], [-.079, .005]], .044, { at: [0, -.043, -.51], vat: .17 });
  d.hon(THIT, [0, -.026, -.535], [.038, .009, .005]);
  d.dat([0, .213, -.323], [.764, 0, 0], 1, q => {
    q.phien(BAC, GUONG2, [[0, -.191], [.081, -.018], [.145, .176], [.052, .133], [0, .253], [-.052, .133], [-.145, .176], [-.081, -.018]], .061, { vat: .137 });
    ngocTim(q, [0, 0, -.045], .891);
  });
  return d;
}
function thanKinh() {
  const m = new Nan();
  m.khoi((_, ny, j) => ny < -.42 ? TIMD : j % 4 === 2 ? TIM2 : TIM,
    [[0, 1.062, 1.033, .241, .233], [0, 1.102, .731, .434, .433], [0, 1.136, .25, .398, .399],
    [0, 1.222, -.207, .452, .451], [0, 1.287, -.526, .477, .531], [0, 1.362, -.864, .385, .443],
    [0, 1.442, -1.065, .286, .31]], { n: 12, min: 2, meo: .039 });
  m.khoi((t, ny) => t < .17 || t > .81 ? VANG : ny < -.41 ? DONG : TIMD,
    [[0, 1.164, -.095, .437, .456], [0, 1.161, -.046, .457, .475], [0, 1.161, .169, .443, .464],
    [0, 1.154, .203, .411, .432]], { n: 12, meo: 0 });
  m.khoi((t, ny) => ny < -.56 ? TIMD : t > .75 ? TIM3 : TIM2,
    [[0, 1.142, .912, .133], [.104, 1.108, 1.216, .167], [.228, 1.327, 1.413, .142],
    [.163, 1.632, 1.472, .122], [-.088, 1.849, 1.371, .157], [-.25, 1.913, 1.135, .122],
    [-.225, 2.023, .938, .052], [-.113, 2.122, .883, 0]], { n: 8, min: 3, meo: .057 });
  m.doi(q => {
    // Tầng giáp vai nhô cao, các mảnh giáp hông ôm sát hơn.
    for (let i = 0; i < 3; i++) {
      const x = .235 + .102 * i, y = 1.767 - .095 * i;
      q.vay(i % 2 ? TIMD : BAC, GUONG2, [x, y, -.51], [.232 - .032 * i, -.222 - .072 * i, .101],
        [.671 + .26 * i, 1, .081], .654 - .041 * i, .092);
      q.gai(i === 1 ? VANG : GUONG2, [[x, y, -.791], [x + .137, y - .133, -.737], [x + .228 - i * .017, y - .197 - i * .087, -.482]], .034, 5, 2);
    }
    for (let i = 0; i < 2; i++) q.vay(i ? TIMD : BAC, GUONG2, [.201 + i * .122, 1.505 - .112 * i, .691],
      [.211 - i * .041, -.219 - i * .107, .068], [.7 + i * .381, 1, 0], .501, .072);
    q.gai(GUONG2, [[.332, 1.659, -.538], [.498, 1.743, -.448], [.526, 1.903, -.336], [.491, 2.018, -.296]], .078, 6, 2);
    q.gai(BAC, [[.407, 1.589, -.641], [.567, 1.748, -.531], [.576, 1.871, -.424]], .054);
    q.ong(VANG, [[.379, 1.284, -.85], [.293, 1.109, -1.013], [0, .933, -1.041]], .019, .012, 5);
    q.vay(TIM, VANG, [.431, 1.277, .047], [.051, -.421, .147], [1, 0, 0], .242, .052);
    dayNgoc(q, [.467, 1.144, .055], .186, .031, true);
  });
  ngocTim(m, [0, .89, -1.043], .711);
  return m;
}
function chanKinh(C: typeof CT, sau: boolean, k: number) {
  const dui = new Nan().dat(O, O, [k, 1, 1], q => {
    q.khoi((_, ny) => ny < -.23 ? TIMD : TIM2, [[0, .171, .017, .211, sau ? .313 : .263], [.018, -.156, 0, .213, sau ? .274 : .231],
    [0, -C.L1, 0, .141, .149]], { n: 9, min: 2 });
    q.vay(TIMD, GUONG, [.177, .109, -.064], [.019, -.461, .024], [1, .109, -.451], .359, .073);
    q.gai(GUONG2, [[.196, -.189, -.16], [.241, -.013, -.055], [.291, .133, -.007]], .032);
  });
  const cang = new Nan().dat(O, O, [k, 1, 1], q => {
    q.khoi(TIM2, [[0, .063, 0, .134], [0, -.187, 0, .129], [0, -C.L2 + .09, 0, .112]], { n: 8 });
    q.khoi(t => t < .204 || t > .837 ? VANG : TIMD, [[0, -.059, 0, .144], [0, -.103, 0, .172],
    [0, -.324, 0, .149], [0, -.373, 0, .128]], { n: 9, meo: .007 });
    for (let i = 0; i < 2; i++) {
      const y = -.038 - .135 * i;
      q.vay(i ? BAC : GUONG, GUONG2, [.041, y, -.144], [-.072, -.219, .026], [.323, 0, -1], .304, .056);
      q.gai(GUONG2, [[.052, y - .17, -.162], [.151, y - .07, -.111], [.201, y + .054, -.021], [.178, y + .119, .083]], .043, 5, 2);
    }
    q.dat([0, -C.L2, 0], [C.bu, 0, C.ngh], 1, w => {
      w.hon(TIM2, [0, .114, -.035], [.187, .113, .209], O, 1, .019);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * .098, z = -.222 + .029 * Math.abs(i - 1.5);
        w.hon(TIM3, [x, .088, z], [.071, .085, .111], O, 1, .022);
        w.gai(SU, [[x, .098, z - .059], [x * 1.066, .087, z - .121], [x * 1.113, .011, z - .165]], .033, 5, 2);
      }
    });
  });
  const c = khop([0, -C.L1, 0], cang.luoi(DA()));
  return [khop(O, dui.luoi(DA()), c), c] as const;
}

/** E Miêu Kính: linh miêu tím giáp bạc, lưng cõng gương bạc tròn; lõi bạc của gương là chỗ ngắt chiêu. */
const mieuKinh = loai({
  chat: { ...CHAT, long: [TIM, TIM2, TIM3, TRANG2, TRANG, TIMD], vai: [DO] }, mau: TRANG_S, do: 1, goc: 1.4,
  guc: kinhGuc, buong: kinhBuong, down: KINH,
  nan(sang) {
    const m = thanKinh(), d = dauKinh(), cy = .72, s = loiGuong();
    const g = new Nan().dat([0, cy, 0], O, 1, guongTrang);
    g.khoi(DONG, [[0, -.054, .012, .202, .125], [0, .1, .014, .127, .094], [0, .215, 0, .197, .073]], { n: 8 });
    const [l0, g0] = chanKinh(CT, false, 1), [l1, g1] = chanKinh(CT, false, -1);
    const [l2, g2] = chanKinh(CS, true, 1), [l3, g3] = chanKinh(CS, true, -1);
    const loi = khop([0, cy, -0.06], s.luoi(sang)), kinh = khop([0, 1.58, 0.12], g.luoi(DA()), loi), dau = khop([0, 1.52, -1.04], d.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, kinh);
    return { goc: [than, l0, l1, l2, l3], nodes: { than, dau, kinh, loi, l0, g0, l1, g1, l2, g2, l3, g3 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), T = n.than, danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    T.position.set(0, Math.cos(e.g * TAU * 2) * 0.03 * e.r + e.b * 0.012 - e.w * 0.08 + e.h * 0.03, keo * 0.12 - danh * 0.22 + e.w * 0.05 - e.h * 0.08); T.rotation.set(c * 0.02 * e.r + e.w * 0.03 - danh * 0.05, 0, c * 0.035 * e.r + e.lao * 0.06);
    n.dau.rotation.set(e.b * 0.03 - e.w * 0.24 + e.h * 0.2 + danh * 0.3 - keo * 0.2 - e.s * 0.35 + c * 0.04 * e.r, Math.sin(e.t * 0.7) * 0.2 * e.o * (1 - e.w) + e.lao * 0.3 - e.d * 0.35, e.lao * 0.1);
    n.kinh.rotation.set(0.42 - e.w * 0.36 - e.h * 0.12 + e.b * 0.01 + e.rung * 0.012 + e.r * 0.05, 0, e.s * Math.sin(e.t * 9) * 0.06); n.loi.rotation.z = e.t * 0.4 + e.w0 * e.w0 * 7; n.loi.scale.setScalar(0.85 + e.w * 0.4 + e.b * 0.03 + e.h * 0.2);
    dungChan(n.l0, n.g0, CT, T, e, e.g, 0.44, 0.2, -e.w * 0.08, e.d * 0.14); dungChan(n.l1, n.g1, CTT, T, e, e.g + 0.5, 0.44, 0.2, -e.w * 0.08, e.d * 0.05); dungChan(n.l2, n.g2, CS, T, e, e.g + 0.6, 0.44, 0.2, e.w * 0.05, e.d * 0.14); dungChan(n.l3, n.g3, CST, T, e, e.g + 0.1, 0.44, 0.2, e.w * 0.05, e.d * 0.05);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { mao_n1: mieuGiay, mao_n2: nguTrang, mao_v1: roiQuat, mao_v2: liemAnh, mao_e: mieuKinh };
