import type { SpeciesDef } from '../zodiac';
import { DA, khop, loai, Nan, nung, so, xoChan, type Vong, type XYZ } from './khungA';
import { BINH, binhBuong, binhGuc, COC, cocBuong, cocGuc, DIA, diaBuong, diaGuc, RET, retBuong, retGuc, XA, xaBuong, xaGuc } from './ti_snake_guc';

/** Tầng Tỵ. Màu dịch độc chung cho các loài, khối phát sáng theo đúng khớp ngắt chiêu. */
const INK = 0x18242a, THAN = 0x252028, TOI = 0x0d090f, DONG = 0x80532f, VANG = 0xc68c3c, SANG = 0xffd989;
const NGA = 0xf6ebd6, NGA2 = 0xc4ac89, JADE = 0x09544e, JADE2 = 0x188175, NGOC = 0x5fdbbf;
const TIA = 0x452232, TIA2 = 0x733847, DO = 0x8d2332, DO2 = 0xc6453b, SAN = 0xf37145;
const LA = 0x59682c, LA2 = 0x9ba143, RE = 0x463528, RE2 = 0x856042, NON = 0xc4cb70;
const DA_COC = 0x494835, BUNG = 0x87734b, MUN = 0x9d4c40;
const LUC = 0x9bd910, LUC2 = 0xe6ff63, KHE = nung(0x93c206, 1.05), MAT = nung(0xffb634, 1.62), AQUA = nung(0x28e2ff, 2.47);
const CHAT = {
  uot: [DA_COC, BUNG, MUN, TIA, TIA2, DO2], vay: [INK, THAN, NGA, NGA2], kim: [DONG, VANG, SANG],
  go: [RE, RE2, LA, LA2, NON], vai: [JADE, JADE2]
};
const TAU = Math.PI * 2;
const O: XYZ = [0, 0, 0], NGANG: XYZ = [Math.PI / 2, 0, 0];

// Mắt vàng dựng đồng tử hoặc mắt ngọc của Xà Y. Trục nhìn cục bộ là -Z.
function mat(q: Nan, at: XYZ, rot: XYZ, r: number, mau = MAT, det = .77) {
  q.dat(at, rot, r, w => {
    w.hon(TOI, O, [1.38, det + .28, .67], O, 1, .013);
    w.hon(mau, [0, 0, -.37], [.968, det, .506], O, 1, 0);
    w.hon(TOI, [0, 0, -.853], [.134, det * .91, .085], [0, 0, -rot[2]], 0, 0);
    w.hon(NGA, [.258, .164, -.876], .13, O, 0, 0);
  });
}
function giot(q: Nan, at: XYZ, dai: number, r: number, mau = KHE) {
  q.dat(at, O, 1, w => {
    w.ong(mau, [O, [0, -dai, 0]], r * .44, r * .226, 4, 1);
    w.hon(mau, [0, -dai, 0], [r, 1.54 * r, r], O, 0, .02);
    w.hon(NGA, [.28 * r, -dai + .65 * r, -.743 * r], r * .214);
  });
}

// Các tuyến độc nổi thành cụm từ gáy xuống hai hông.
function tuyen(q: Nan, at: XYZ, r: number) {
  q.dat(at, O, r, w => {
    w.hon(RE, O, [1.21, 1.177, 1.125], O, 1, .04);
    w.hon((_, ny) => ny < -.19 ? LA2 : MUN, [.156, .19, -.117], [1.081, 1.06, 1.02], O, 1, .016);
    w.hon(NGA2, [.451, .918, -.746], [.2, .083, .122]);
    w.hon(KHE, [.58, -.517, -.721], .173);
  });
}
function chanCoc(q: Nan, sau: boolean) {
  if (sau) {
    q.khoi(DA_COC, [[.185, .317, .283, .14], [.331, .269, .108, .165], [.387, .156, .026, .101],
    [.396, .096, .231, .074], [.363, .061, .343, .059]], { n: 8, min: 2 });
    q.ong(BUNG, [[.421, .151, .047], [.442, .124, .158], [.389, .068, .324]], .024, .013);
  } else {
    q.khoi((t, ny) => ny < -.4 ? BUNG : t > .84 ? BUNG : DA_COC, [[.259, .425, -.135, .107], [.365, .279, -.081, .109],
    [.36, .158, -.233, .082], [.327, .064, -.324, .051]], { n: 8, min: 2 });
    for (let i = 0; i < 3; i++) q.hon(i === 1 ? KHE : BUNG, [.408, .264 - .041 * i, -.165 - .056 * i], .025 - i * .004);
  }
  q.dat(sau ? [.367, .061, .302] : [.329, .057, -.312], [0, sau ? -.88 : -.18, 0], sau ? .873 : 1, w => {
    w.hon(RE2, O, [.091, .041, .07]);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * .062, z = -.206 + .048 * Math.abs(i - 1.5);
      w.ong(BUNG, [[x * .338, 0, 0], [x * .714, -.009, z * .453], [x, -.033, z]], .026, .012, 5, 1);
      w.hon(NGA2, [x, -.035, z], [.021, .019, .026], O, 0, .019);
    }
  });
}
function dauCoc() {
  const d = new Nan().khoi((_, ny) => ny < -.46 ? BUNG : DA_COC, [[0, -.063, .161, .242, .141],
  [0, -.035, .024, .347, .154], [0, -.049, -.163, .294, .128], [0, -.036, -.286, .151, .073]], { n: 12, min: 2, meo: .026 });
  d.doi(q => {
    q.hon(DA_COC, [.192, .048, -.079], [.14, .134, .131], O, 1, .028);
    mat(q, [.196, .086, -.169], [.083, -.433, .215], .065, MAT, .795);
    q.ong(BUNG, [[.119, .082, -.191], [.167, .151, -.199], [.246, .174, -.152], [.292, .099, -.074]], .023, .034, 6);
    q.khoi(DA_COC, [[.091, .051, -.217, .01], [.156, .137, -.214, .03], [.249, .191, -.143, .033], [.257, .179, .04, .004]], { n: 6, ngang: [0, 1, 0], min: 2 });
    q.gai(NGA2, [[.163, .123, -.238], [.209, .154, -.204], [.264, .183, -.153]], .009, 4);
    for (let j = 0; j < 3; j++) q.hon(BUNG, [.118 + j * .044, .023 - j * .018, -.252 + j * .021], .012 + j * .005);
    q.hon(TOI, [.064, .023, -.27], [.016, .009, .015]);
    q.hon(NGA2, [.097, .019, -.263], .009);
    q.ong(LA, [[.081, -.044, -.327], [.079, -.079, -.329], [.067, -.129, -.306]], .007, .003, 4);
    giot(q, [.066, -.128, -.304], .043, .006);
    tuyen(q, [.303, -.023, -.019], .048);
    const moi: Vong[] = [[0, -.036, -.325, .024], [.118, -.042, -.305, .026],
    [.237, -.092, -.219, .028], [.319, -.143, -.044, .018]];
    q.khoi(TIA, moi, { n: 6, ngang: [0, 1, 0], min: 2, meo: 0 });
    q.khoi(RE2, moi.map(([x, y, z, r]) => [x, y + .022, z, r * .803]), { n: 6, ngang: [0, 1, 0], min: 2 });
    q.gai(NGA2, [[.185, -.066, -.272], [.2, -.119, -.253]], .012);
  });
  return d;
}
function tuiCoc(s: Nan, v: Nan) {
  // Vành hổ phách, lòng túi xanh với bọt khí và các gân mảnh chạy ôm hai bên.
  v.dat([0, -.097, .003], O, [1.067, 1.221, .626], q => {
    q.tien((t, _, k) => t < .16 ? KHE : t < .34 ? 0x88aa12 : t < .55 ? (k % 3 ? 0x788a21 : 0x829624) : t < .68 ? 0x6b7924 : DA_COC,
      [[0, -.239], [.124, -.214], [.213, -.146], [.252, -.045], [.249, .049], [.202, .139], [.121, .193], [0, .21]], 16);
  });
  s.dat([0, -.022, 0], O, [1, .789, 1], q => {
    q.tien((t, _, i) => t < .31 ? 0x819c0e : t < .553 ? 0x91ba13 : t < .81 ? (i % 4 ? LUC : 0xb2da15) : LUC2,
      [[.142, .101], [.151, .127], [.123, .15], [.071, .157], [.031, .16], [0, .162]], 16, O, [-Math.PI / 2, 0, 0]);
  });
  v.dat([0, -.015, .003], O, [1.067, 1.221, .725], m => {
    m.doi((q, k) => {
      q.ong(BUNG, [[.087, .088, -.09], [.19, .03, -.114], [.228, -.087, -.096],
      [.185, -.203, -.087], [.079, -.279, -.052]], .012, .005, 4);
      q.gai(LA2, [[.212, -.031, -.116], [.187, -.091, -.143], [.163, -.098, -.177]], .009);
      q.hon(NGA, [.123, .012, -.186], [.041, .017, .012], [.422, -.339, -.657]);
      q.hon(NON, [.142, -.024, -.178], .011);
      giot(q, [.087, -.271, -.054], k === 1 ? .069 : .044, .013);
    });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, x = .117 * Math.sin(a), y = -.024 + .068 * Math.cos(a);
      m.hon(i % 3 ? LUC2 : NGA, [x, y, -.224 + .91 * x * x + .78 * y * y], .005 + so(i, 12) * .009);
    }
  });
}

/** N1 Cóc Túi: cóc bè ngồi chồm, lưng nổi tuyến độc, túi họng phồng hai nhịp. */
const cocTui = loai({
  chat: CHAT, mau: LUC, do: 1, goc: 1.5, sang: [1.0, 1.8],
  guc: cocGuc, buong: cocBuong, down: COC,
  nan(sang) {
    const m = new Nan().khoi((_, ny) => ny < -.18 ? BUNG : DA_COC, [[0, .215, .424, .16, .127], [0, .324, .285, .328, .259],
    [0, .355, .042, .401, .337], [0, .366, -.142, .343, .309], [0, .381, -.265, .205, .246]], { n: 12, min: 2, meo: .045 });
    m.doi(q => {
      tuyen(q, [.343, .463, .013], .102);
      tuyen(q, [.301, .414, .21], .084);
      tuyen(q, [.229, .553, .126], .067);
      tuyen(q, [.192, .511, .268], .052);
      for (let i = 0; i < 8; i++) {
        const x = .087 + .171 * so(i, 1), z = .311 * so(i, 2);
        q.hon(i % 3 ? BUNG : LA2, [x, .679 - .662 * x * x - 1.26 * z * z, z], .026 + .016 * so(i, 7));
      }
    });
    const d = dauCoc(), s = new Nan(true), v = new Nan();
    tuiCoc(s, v);
    const truoc = new Nan().doi(q => chanCoc(q, false)), sau = new Nan().doi(q => chanCoc(q, true));
    const tui = khop([0, 0.495, -0.345], s.luoi(sang), v.luoi(DA())), dau = khop([0, 0.68, -0.14], d.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, tui), l0 = truoc.luoi(DA()), l1 = sau.luoi(DA());
    return { goc: [than, l0, l1], nodes: { than, dau, tui, l0, l1 } };
  },
  dong(n, e) {
    const nhay = Math.max(0, Math.sin(e.g * TAU - 0.5)), danh = Math.max(0, e.a), phong = e.w * (0.72 + 0.28 * Math.abs(Math.sin(e.w0 * TAU)));
    n.than.position.set(0, nhay * 0.1 * e.r + e.b * 0.008 - e.s * 0.03, -danh * 0.12 - e.h * 0.05); n.than.rotation.set(Math.cos(e.g * TAU) * 0.1 * e.r + e.w * 0.03 - e.h * 0.1, 0, e.lao * 0.1);
    n.dau.rotation.set(e.w * 0.16 + e.b * 0.02 - e.h * 0.25 + danh * 0.3 - e.s * 0.25, Math.sin(e.t * 0.8) * 0.12 * e.o * (1 - e.w), 0); n.tui.scale.set(0.72 + e.b * 0.05 + phong * 0.36 - e.h * 0.2, 0.7 + e.b * 0.05 + phong * 0.36 - e.h * 0.2, 0.72 + phong * 0.36 - e.h * 0.2);
    xoChan(n.l0, 0.42, e.g, 0.17, 0.1, e, 0, 0, 0.5); xoChan(n.l1, 0.34, e.g + 0.2, 0.17, 0.12, e, 0, 0, 0.5);
  },
});

// Từng đốt có mép vàng nhô nhẹ. Đầu và râu vẫn xoay độc lập quanh hai khớp cũ.
function thanRet() {
  const T: Vong[] = [[0, .878, -.104, .112], [0, .761, -.029, .154], [0, .623, .051, .16],
  [0, .477, .075, .155], [0, .337, .103, .163], [0, .24, .204, .167], [0, .213, .343, .155],
  [0, .189, .476, .145], [0, .176, .602, .134], [0, .201, .723, .115], [0, .266, .821, .097],
  [0, .358, .866, .074], [0, .436, .827, .052], [0, .474, .773, .019]];
  const m = new Nan();
  for (let i = 0; i < T.length - 1; i++) {
    const [, y, z, r] = T[i], [, y1, z1, r1] = T[i + 1], d = Math.hypot(y1 - y, z1 - z);
    m.dat([0, y, z], [Math.atan2(z1 - z, y1 - y), 0, 0], [1, 1, .806], q => {
      q.tien((t, _, k) => t < .18 ? VANG : t < .361 ? SANG : t > .78 ? TOI : k % 5 === 0 ? THAN : INK,
        [[r * .89, -.018], [r * 1.031, d * .029], [r * 1.066, d * .177], [r * 1.077, d * .445], [r1 * .98, d * .849], [r1 * .892, d + .009]], 10);
      if (i < 9) q.doi(w => {
        w.hon(DONG, [r * .956, d * .445, 0], [.023, .031, .038]);
        w.hon(SANG, [r * 1.061, d * .422, 0], .012);
      });
    });
  }
  m.doi(q => {
    for (let j = 1; j <= 4; j++) {
      const [, y, z, r] = T[j];
      q.khoi(t => t < .18 ? VANG : t < .71 ? RE2 : DO2, [[r * .76, y, z, .034], [r + .059, y + .006, z - .076, .027],
      [r + .098, y - .049, z - .143, .018], [r + .072, y - .128, z - .207, 0]], { n: 5, ngang: [0, 1, 0] });
    }
    q.gai(VANG, [[.01, .428, .823], [.059, .489, .783], [.061, .491, .691], [.048, .445, .666]], .019, 5, 2);
  });
  return m;
}
function chanRet(le: number) {
  const m = new Nan();
  for (let i = 0; i < 8; i++) {
    const k = (i + le) % 2 ? 1 : -1, z = .058 + i * .103, h = .192 + .054 * Math.cos(.917 * i), x = .372 - .009 * i;
    m.dat([0, 0, z], O, [k, 1, 1], q => {
      q.khoi(t => t < .32 ? DONG : t < .5 ? NGA2 : t < .825 ? RE2 : DO2, [[.096, h, 0, .038],
      [x - .121, h + .027, .017, .03], [x - .069, h + .009, -.009, .029],
      [x - .016, .107, -.023, .02], [x, .04, -.048, .012], [x - .009, .004, -.081, 0]], { n: 5, ngang: [0, 0, 1], meo: .022 });
      q.gai(NGA2, [[x - .069, h + .009, -.011], [x - .033, h + .05, -.024]], .012, 4);
    });
  }
  return m.luoi(DA());
}
function dauRet() {
  const d = new Nan().khoi((_, ny) => ny < -.34 ? RE : THAN, [[0, -.038, .152, .114, .094], [0, .008, .017, .184, .131],
  [0, -.016, -.149, .159, .103], [0, -.068, -.24, .086, .062]], { n: 10, min: 2, meo: .028 });
  d.doi(q => {
    mat(q, [.131, .006, -.172], [0, -.723, .405], .043, MAT, .613);
    q.gai(VANG, [[.06, .003, -.217], [.124, .052, -.149], [.177, .071, -.074], [.141, .079, .041]], .017, 5, 2);
    q.gai(DONG, [[.023, -.036, -.228], [.045, .056, -.13], [.088, .137, .021]], .024, 5, 2);
    q.khoi(t => t < .45 ? RE2 : t < .739 ? DO2 : NGA2, [[.098, -.049, -.149, .056], [.158, -.095, -.219, .048],
    [.147, -.128, -.283, .034], [.083, -.164, -.31, .021], [.029, -.148, -.303, 0]], { n: 6, min: 2 });
    q.gai(NGA2, [[.051, -.093, -.228], [.063, -.134, -.272], [.038, -.187, -.27]], .022, 5);
    q.gai(RE2, [[.155, -.025, -.108], [.208, -.052, -.136], [.253, -.099, -.202], [.277, -.167, -.197]], .023, 5, 2);
  });
  return d;
}
function rauRet(r: Nan, s: Nan) {
  r.doi((q, k) => {
    q.hon(DONG, [.071, .045, -.013], [.042, .053, .049]);
    // Mỗi nhánh nhỏ mọc tại một nút của nhánh mẹ.
    const nhanh = (goc: XYZ, khuyu: XYZ, ngon: XYZ, day: number) => {
      q.ong(t => t < .311 ? DO2 : t < .798 ? SAN : 0xff9957, [goc, khuyu, ngon], day, .007, 5, 2);
      if (ngon[0] < .15) s.hon((_, ny) => ny > .3 ? 0xffd190 : 0xff6541, [k * ngon[0], ngon[1], ngon[2]], [.021, .034, .019], O, 1, 0);
      else q.hon(SAN, ngon, [.011, .017, .011]);
    };
    const n1: XYZ = [.093, .148, -.019], n2: XYZ = [.083, .238, .011], n3: XYZ = [.174, .211, -.026];
    q.ong(DO2, [[.067, .018, -.026], n1, n2], .03, .015, 6, 2);
    nhanh(n1, n3, [.226, .276, -.046], .018);
    nhanh(n3, [.182, .269, -.006], [.136, .315, -.031], .012);
    nhanh(n2, [.12, .327, -.017], [.104, .382, .011], .016);
    nhanh(n2, [.043, .264, -.054], [.035, .325, -.048], .013);
    nhanh(n1, [.149, .163, .058], [.174, .212, .092], .013);
  });
}

/** N2 Rết San Hô: rết đốt than khoanh vàng, nửa trước dựng lên, hai nhánh râu san hô cúi xuống gõ đất. */
const retSanHo = loai({
  chat: CHAT, mau: 0xff7a55, do: -1, goc: 1.45, sang: [1.0, 2.0],
  guc: retGuc, buong: retBuong, down: RET,
  nan(sang) {
    const m = thanRet(), d = dauRet(), r = new Nan(), s = new Nan(true);
    rauRet(r, s);
    const rau = khop([0, 0.88, -0.18], r.luoi(DA()), s.luoi(sang)), dau = khop([0, 0.86, -0.12], d.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, rau), l0 = chanRet(0), l1 = chanRet(1);
    return { goc: [than, l0, l1], nodes: { than, dau, rau, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), go = Math.abs(Math.sin(e.w0 * Math.PI * 4)) * e.w;
    n.than.position.set(0, e.b * 0.004, -danh * 0.08); n.than.rotation.set(0, c * 0.1 * e.r + Math.sin(e.t * 1.6) * 0.05 * e.o * (1 - e.w), c * 0.03 * e.r + e.lao * 0.08);
    n.dau.rotation.set(-e.w * 0.18 - danh * 0.45 - e.h * 0.35 + e.b * 0.04 + Math.max(0, -e.a) * 0.3 - e.s * 0.3, -c * 0.12 * e.r + e.lao * 0.2, 0);
    n.rau.position.y = 0.88 - e.w * 0.08; n.rau.rotation.set(-0.35 + e.b * 0.05 - e.w * (2.02 + go * 0.12) + Math.max(0, -e.a) * 0.3 - danh * 0.6, -n.than.rotation.y, Math.sin(e.t * 2.3) * 0.1 * e.o * (1 - e.w) + e.lao * 0.25);
    xoChan(n.l0, 0.25, e.g, 0.09, 0.05, e, 0, 0, 0.5); xoChan(n.l1, 0.25, e.g + 0.5, 0.09, 0.05, e, 0, 0, 0.5);
  },
});

// Lá gập dọc gân giữa, đầu lá nhọn và cong ra khỏi thân.
function la(q: Nan, at: XYZ, rot: XYZ, dai: number, rong: number, mau: number) {
  q.dat(at, rot, 1, w => {
    const f = (u: number, v: number): XYZ => {
      const a = u - .5, r = Math.sin(Math.PI * (.183 + .817 * v));
      return [a * rong * r + .083 * v * dai, -v * dai, -dai * (v * .193 + .084 * Math.sin(v * 3.9)) + .049 * Math.abs(a) * r];
    };
    w.vai((t, _, i) => t > .85 ? RE2 : i ? mau : LA, 2, 4, f, .012);
    w.gai(mau === RE2 ? DONG : NON, Array.from({ length: 5 }, (_, i) => f(.5, i / 4)), .009, 4);
  });
}
function napAm(q: Nan, at: XYZ, rot: XYZ, r: number) {
  q.dat(at, rot, r, w => {
    const f = (u: number, v: number): XYZ => {
      const a = TAU * u, h = Math.sin(5 * a + .517) + .374 * Math.sin(9 * a);
      return [v * Math.sin(a), .241 * (1 - v * v) + v * (.086 * h + .048), v * Math.cos(a) * .798];
    };
    w.vai((t, ny, i) => ny < -.13 ? RE : t < .46 ? TIA2 : i % 3 ? DO : DO2, 24, 3, f, .062);
    w.ong(DO2, Array.from({ length: 25 }, (_, i) => f(i / 24, 1)), .043, .047, 5, 1);
    for (let j = 0; j < 12; j++) {
      const a = j / 12;
      w.gai(j % 3 ? MUN : SAN, [f(a, .074), f(a, .527), f(a, .971)], .028, 4);
      const [x, y, z] = f(a, .824);
      w.hon(j % 3 ? RE2 : NGA2, [x, y + .042, z], [.038, .021, .046]);
    }
  });
}
function dauAm() {
  const d = new Nan().khoi((_, __, i) => i % 3 ? LA2 : LA, [[0, -.159, 0, .131, .109],
  [0, .037, -.03, .113, .091], [0, .171, -.048, .144, .131], [0, .316, -.038, .26, .209],
  [0, .364, -.021, .369, .26]], { n: 14, min: 2 });
  d.doi((q, k) => {
    for (let i = 0; i < 3; i++) q.ong(i === 1 ? NON : RE2, [[.031 * i, -.049, -.119 + i * .021],
    [.063 * i, .244, -.219 + i * .036], [.113 * i, .354, -.292 + i * .041]], .009, .018, 5);
    mat(q, [.073, .114, -.158], [.124, -.392, .408], .034, MAT, .452);
    q.gai(DO, [[.018, .119, -.179], [.126, .176, -.167], [.209, .204, -.137]], .024);
    q.gai(DONG, [[.015, -.038, -.149], [.156, .056, -.13], [.253, .119, -.045], [.253, .19, .073], [.174, .201, .096]], .022, 5, 2);
    q.gai(VANG, [[.024, .421, -.072], [.048, .553, -.019], [.089, .588 + k * .018, -.051],
    [.139, .579, -.119], [.158, .541, -.16]], .018, 5, 2);
    giot(q, [.158, .541, -.16], .036, .011);
    giot(q, [.423, .379 + .071 * k, -.031], .074 + .039 * k, .014);
  });
  napAm(d, [0, .359, -.029], [-.163, 0, .101], .45);
  return d;
}
// Bầu nắp ấm loang đỏ. Bầu nâng lên có lòng sáng riêng, vỏ ngoài giữ lại các gân và đốm.
function bauAm(q: Nan, sang?: Nan) {
  const than: [number, number][] = [[0, -.674], [.103, -.631], [.168, -.546], [.201, -.441],
  [.184, -.321], [.122, -.202], [.093, -.121], [.096, -.064]];
  (sang ?? q).tien((t, _, i) => t < .197 ? (sang ? LUC : LA2) : t < .425 ? (sang ? 0xcccf55 : NON) :
    t < .709 ? (i % 4 ? NGA2 : 0xc68461) : i % 3 ? DO : RE2, than, 16);
  q.tien((t, _, i) => t < .4 ? DO : i % 2 ? VANG : LA2, [[.091, -.102], [.119, -.056], [.143, -.039], [.106, -.011], [.061, -.043]], 12);
  napAm(q, [0, .019, .026], [.27, 0, -.183], .158);
  for (let i = 0; i < 11; i++) {
    q.dat(O, [0, TAU * i / 11, 0], 1, w => {
      const r = .009 + .009 * so(i, 1);
      w.gai(DO, [[0, -.063, -.084], [.013, -.177, -.119], [.008, -.279, -.172], [0, -.382, -.198]], r, 4);
      for (let j = 0; j < 4; j++) {
        const x = (so(i, j) - .5) * .068, y = -.284 - .068 * j - .051 * so(i, j, 1);
        const z = .202 - .882 * (y + .421) ** 2 - x * x * 2.58;
        w.hon(j > 2 ? RE : DO, [x, y, -z], [r * .93, r * (2 - j * .225), r * .651], [0, 0, .317]);
      }
    });
  }
  giot(q, [0, -.656, -.021], .103, .019);
  giot(q, [.115, -.59, -.025], .08, .011);
}
function tayAm(q: Nan) {
  q.khoi((_, __, i) => i % 3 ? RE : RE2, [[0, 0, 0, .101], [.126, -.166, .039, .076],
  [.178, -.264, .006, .068], [.2, -.417, -.108, .046]], { n: 8, min: 2 });
  q.ong(LA2, [[.026, .061, -.036], [.121, -.109, -.046], [.156, -.198, -.034], [.256, -.311, -.019], [.189, -.381, -.106]], .019, .009);
  q.gai(DONG, [[.13, -.203, -.012], [.257, -.216, -.091], [.289, -.173, -.167], [.244, -.157, -.206]], .021, 4, 2);
  la(q, [.043, .081, -.027], [.159, -.419, .405], .217, .156, RE2);
  q.hon(RE2, [.2, -.41, -.123], .062);
  for (let i = -1; i < 2; i++) q.gai(LA, [[.2, -.419, -.163], [.205 + .074 * i, -.473, -.246], [.214 + .112 * i, -.558, -.223]], .021);
}
function chanAm(k: number) {
  return new Nan().dat(O, O, [k, 1, 1], q => {
    q.khoi((_, __, i) => i % 3 ? RE : RE2, [[.095, .914, .043, .124], [.171, .521, -.057, .09],
    [.166, .301, .044, .076], [.221, .097, .012, .066], [.214, .055, -.012, .079]], { n: 8, min: 2 });
    la(q, [.146, .584, -.134], [.212, 0, .246], .357, .157, LA2);
    q.ong(LA, [[.084, .633, -.024], [.198, .52, -.136], [.244, .401, .041], [.171, .247, .091], [.156, .154, .011]], .025, .014);
    for (let j = -1; j < 2; j++) q.khoi(t => t < .66 ? RE2 : NGA2, [[.215 + .03 * j, .068, -.014, .047],
    [.218 + .069 * j, .078, -.107, .036], [.214 + .098 * j, .058, -.172 + .027 * Math.abs(j), .022],
    [.216 + .117 * j, .004, -.216 + .028 * Math.abs(j), 0]], { n: 5, min: 2 });
    q.gai(DONG, [[.216, .09, .038], [.234, .056, .14], [.209, .007, .197]], .038);
  }).luoi(DA());
}

/** V1 Bình Nhân: quỷ cây nắp ấm đội nắp đỏ, hai tay xách hai bầu dịch; báo đòn thì nâng riêng một bầu lên trước ngực. */
const binhNhan = loai({
  chat: CHAT, mau: LUC, do: 1, goc: 1.45, sang: [1.0, 1.75],
  guc: binhGuc, buong: binhBuong, down: BINH,
  nan(sang) {
    const m = new Nan().khoi((_, __, i) => i % 3 ? RE : LA, [[0, .782, .026, .168, .121], [0, 1.036, 0, .136, .114],
    [0, 1.247, 0, .187, .146], [0, 1.437, 0, .251, .147], [0, 1.523, 0, .109, .101]], { n: 10, min: 2 });
    for (let i = 0; i < 10; i++) {
      m.dat(O, [0, TAU * i / 10, 0], 1, q => {
        la(q, [0, 1.102, -.117], [.165, 0, .027], .548 + .129 * so(i, 1), .193, i % 2 ? LA : RE2);
        la(q, [.037, 1.136, -.116], [.334, 0, .109], .405 + .104 * so(i, 2), .189, i % 2 ? LA2 : LA);
      });
    }
    m.doi(q => {
      q.gai(LA, [[.041, 1.149, -.169], [.172, 1.239, -.178], [.227, 1.398, -.136], [.285, 1.527, -.169]], .028, 5, 2);
      la(q, [.158, 1.498, -.082], [.011, -.182, -.361], .346, .196, RE2);
      q.ong(DONG, [[.088, 1.529, -.119], [.248, 1.418, -.066], [.16, 1.304, -.111], [0, 1.209, -.164]], .023, .013);
      q.gai(LA2, [[.106, 1.039, -.088], [.168, 1.138, -.071], [.19, 1.207, -.114], [.118, 1.273, -.186]], .033, 5, 2);
    });
    m.vong(VANG, .163, .018, [0, 1.108, 0], NGANG, 12);
    m.hon(DO, [0, 1.143, -.171], [.048, .078, .047], O, 1);
    m.dat([-.24, 1.46, 0], O, [-1, 1, 1], tayAm);
    const trai = new Nan().dat(O, O, .934, q => bauAm(q));
    const d = dauAm(), a = new Nan(), b = new Nan(), s = new Nan(true);
    tayAm(a);
    const tiLe: XYZ = [.849, .85, .849];
    b.dat(O, O, tiLe, q => s.dat(O, O, tiLe, w => bauAm(q, w)));
    const b0 = khop([0.2, -0.43, -0.13], b.luoi(DA()), s.luoi(sang)), tay = khop([0.24, 1.46, 0], a.luoi(DA()), b0), dau = khop([0, 1.56, 0], d.luoi(DA())), b1 = khop([-.44, 1.03, -.13], trai.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, tay, b1), l0 = chanAm(1), l1 = chanAm(-1);
    b0.rotation.order = 'ZYX'; b1.rotation.y = .21; return { goc: [than, l0, l1], nodes: { than, dau, tay, b0, b1, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), x = e.w * 1.32 + e.h * 0.35 + danh * 1.2 + keo * 0.5 + c * 0.12 * e.r, z = -e.w * 0.9 + keo * 0.3 - danh * 0.5 + e.b * 0.02;
    n.than.position.set(c * 0.02 * e.r, Math.abs(c) * 0.02 * e.r + e.b * 0.006, -danh * 0.08 - e.h * 0.05); n.than.rotation.set(-e.r * 0.05 - e.h * 0.12 - danh * 0.08, c * 0.07 * e.r + danh * 0.2 - keo * 0.2, c * 0.04 * e.r + e.lao * 0.09);
    n.dau.rotation.set(e.b * 0.03 + e.w * 0.12 - e.h * 0.2 - e.s * 0.35, Math.sin(e.t * 0.8) * 0.15 * e.o * (1 - e.w), -c * 0.05 * e.r + e.lao * 0.2); n.tay.rotation.set(x, 0, z);
    n.b0.rotation.set(-x - e.h * 1.5 - danh * 0.6 + Math.sin(e.t * 2.2) * 0.05 * e.o, 0, -z + Math.sin(e.t * 1.7) * 0.05 * e.o, 'ZYX'); n.b0.scale.setScalar(1 + e.w * 0.03 + e.rung * 0.012);
    xoChan(n.l0, 0.86, e.g, 0.2, 0.1, e, 0, 0, 0.55); xoChan(n.l1, 0.86, e.g + 0.5, 0.2, 0.1, e, 0, 0, 0.55);
  },
});

// Mỗi vành miệng có môi ngoài, hốc tối và hai lớp răng quặp vào trong.
function miengDia(q: Nan, chinh: boolean) {
  q.hon(TIA, [0, 0, .428], [1.078, 1.044, 1.124], O, 1, .031);
  q.vong(TIA2, .918, .186, [0, 0, -.376], O, 16, 6);
  q.vong(MUN, .813, .099, [0, 0, -.523], O, 16);
  q.tru(TOI, .829, .821, .125, [0, 0, -.561], NGANG, 16);
  const n = chinh ? 18 : 13;
  for (let i = 0; i < n; i++) q.dat(O, [0, 0, i * TAU / n], 1, w => {
    const l = .232 + .15 * so(i, 4);
    w.gai(t => t < .4 ? DONG : NGA2, [[0, .838, -.511], [-.013, .704, -.754], [.041, .793 - l, -.841]], .091, 5);
    if (!chinh || i % 2) w.gai(RE2, [[.096, .639, -.608], [.119, .527, -.703], [.094, .384, -.714]], .054, 4);
  });
  q.doi((w, k) => {
    w.hon(TOI, [.724, .704, .115], [.171, .16, .164], O, 1);
    w.hon(SANG, [.788, .768, -.005], .047);
    w.gai(MUN, [[.781, .602, -.341], [.86, .674, .015], [.762, .787, .362], [.533, .602, .981]], .104, 5);
    giot(w, [.426, -.731, -.62], k === 1 ? 1.283 : .731, .066);
  });
  giot(q, [.081, -.804, -.628], .495, .047);
}
function coDia(q: Nan, T: Vong[], r: number, goc: XYZ, chinh = false) {
  q.khoi((t, ny, i) => ny > .481 ? TIA2 : Math.floor(t * 46) % 4 === 0 ? 0x532b3a : i % 4 === 1 ? 0x512e35 : TIA, T, { n: 10, min: 4, meo: .031 });
  // Nếp ngang mảnh chạy dọc cổ, thưa dần khi chạm vành môi.
  for (let i = 0; i < 15; i++) {
    const t = .126 + .048 * i;
    q.van(i % 4 === 0 ? MUN : THAN, T, t, -32, 205, .009, { noi: 1.034, xeo: .009, nx: 9 });
  }
  const [x, y, z] = T[T.length - 1];
  q.dat([x, y, z], goc, r, w => miengDia(w, chinh));
}
function nhanhDia(k: number) {
  // Nhánh con dùng chung khớp với cổ bên, chỉ họng chính giữa có lõi sáng.
  return new Nan().dat(O, O, [k, 1, 1], q => {
    coDia(q, [[0, -.16, 0, .178], [.109, .223, .148, .15], [.167, .56, .246, .137],
    [.162, 1.036, .224, .128], [.227, 1.352 + k * .092, -.024, .12], [.304, 1.323 + k * .101, -.267, .117],
    [.348, 1.197 + k * .108, -.403, .133]], .144, [-.314, -.201, 0]);
    coDia(q, [[.052, .032, .082, .134], [.225, .224, .073, .11], [.36, .451, .094, .093],
    [.417, .692 - k * .087, -.039, .094], [.459, .66 - k * .065, -.209, .1], [.452, .573 - k * .069, -.347, .104]], .117, [-.251, -.269, 0]);
  });
}
function deDia() {
  const m = new Nan();
  m.vai((t, ny, i) => t > .971 ? LA : ny < -.2 ? THAN : i % 4 ? TIA : TIA2, 36, 10, (u, v) => {
    const g = u * TAU, a = 6 * g + .84 * Math.sin(v * 4.36);
    const r = .012 + .557 * v ** .789 + (.071 * Math.sin(a) + .043 * Math.cos(13 * g)) * v ** 1.2;
    return [r * Math.sin(g), .031 + .638 * (1 - v ** 1.39) + .067 * Math.sin(a - .551) * Math.sin(Math.PI * v), r * Math.cos(g)];
  }, .046);
  for (let i = 0; i < 9; i++) {
    m.dat(O, [0, i * TAU / 9, 0], 1, q => {
      q.khoi((_, ny) => ny > .422 ? TIA2 : TIA, [[0, .584, -.123, .152, .176], [.062, .409, -.337, .178, .19],
      [.029, .215, -.446, .16, .141], [-.041, .099, -.588, .155, .071], [-.03, .031, -.726, .111, .023]], { n: 7, min: 2 });
      q.ong(MUN, [[.138, .476, -.259], [.164, .311, -.453], [.088, .141, -.534], [.034, .053, -.716]], .018, .008, 4);
      q.hon(LA2, [.032, .028, -.663], [.172, .017, .13], O, 1, .081);
      q.ong(TIA2, [[.092, .475, -.293], [.091, .314, -.535], [.044, .165, -.623], [-.071, .096, -.706]], .024, .009, 5);
      for (let j = 0; j < 4; j++) q.hon(j === 1 ? RE2 : TIA2, [.081 + j * .014, .419 - .055 * j, -.483 - .038 * j], .035 - .004 * j);
      if (i % 2) q.gai(TIA2, [[.034, .274, -.483], [.123, .455, -.529], [.098, .583, -.603], [.029, .644, -.569], [-.002, .641, -.529]], .061, 5, 2);
    });
  }
  return m;
}

/** V2 Đỉa Tam Chi: khối chân sên ướt bò sát đất, ba cổ đỉa phân nhánh, cổ giữa há miệng răng tròn, trong họng sáng. */
const diaTamChi = loai({
  chat: CHAT, mau: LUC, do: -1, goc: 1.35, sang: [1.0, 1.7],
  guc: diaGuc, buong: diaBuong, down: DIA,
  nan(sang) {
    const m = deDia(), q = new Nan();
    coDia(q, [[0, -.147, .024, .222], [0, .18, .021, .209], [-.084, .49, .082, .186],
    [-.145, .886, .046, .177], [-.098, .993, -.168, .155], [-.046, .897, -.362, .165],
    [0, .615, -.51, .186]], .205, [-.244, 0, .032], true);
    const s = new Nan(true).dat(O, [-.244, 0, .032], 1, w => {
      w.tien(t => t < .38 ? 0x597714 : t < .746 ? LUC : LUC2,
        [[.114, .108], [.123, .161], [.101, .182], [.057, .193], [0, .202]], 14, O, [-Math.PI / 2, 0, 0]);
    });
    const mg = khop([0, .615, -.51], s.luoi(sang));
    const c2 = khop([0, .66, .04], q.luoi(DA()), mg);
    const c0 = khop([.16, .6, .02], nhanhDia(1).luoi(DA())), c1 = khop([-.16, .6, .02], nhanhDia(-1).luoi(DA()));
    const than = khop([0, 0, 0], m.luoi(DA())), tren = khop([0, 0, 0], c0, c1, c2);
    return { goc: [than, tren], nodes: { than, tren, c0, c1, c2, mg } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), l = e.o * (1 - e.w * 0.8);
    n.than.scale.set(1 - c * 0.035 * e.r + e.w * 0.03, 1 + c * 0.04 * e.r + e.b * 0.015, 1 + c * 0.06 * e.r); n.tren.position.set(0, (n.than.scale.y - 1) * 0.6, 0); n.tren.rotation.z = e.lao * 0.08;
    n.c2.rotation.set(e.w * 0.1 + Math.sin(e.t * 1.3) * 0.05 * l + keo * 0.25 - danh * 0.35 - e.h * 0.16 - e.d * 0.2, Math.sin(e.t * 0.9) * 0.14 * l, Math.sin(e.t * 1.1) * 0.05 * l + e.lao * 0.15);
    n.c0.rotation.set(Math.sin(e.t * 1.5 + 1) * 0.08 * l + e.w * 0.3 - e.h * 0.3 - danh * 0.3, -0.12 + Math.sin(e.t * 1.2) * 0.12 * l + e.w * 0.12, Math.sin(e.t * 1.4 + 2) * 0.07 * l - e.w * 0.2 + e.lao * 0.2 + e.d * 0.2); n.c1.rotation.set(Math.sin(e.t * 1.4 + 3) * 0.08 * l + e.w * 0.3 - e.h * 0.3 - danh * 0.3, 0.12 + Math.sin(e.t * 1.1 + 2) * 0.12 * l - e.w * 0.12, Math.sin(e.t * 1.6) * 0.07 * l + e.w * 0.2 + e.lao * 0.2 - e.d * 0.2);
    n.mg.scale.setScalar(0.8 + e.w * 0.3 + e.b * 0.04 + e.h * 0.15 + e.rung * 0.03);
  },
});

// Ngọc bích nạm vàng trên trán, đai và nút bình.
function ngocBich(q: Nan, at: XYZ, r: number) {
  q.dat(at, O, r, w => {
    w.phien(VANG, SANG, [[0, -1.34], [.797, -.16], [.636, .636], [0, 1.324], [-.636, .636], [-.797, -.16]], .42, { vat: .16 });
    w.hon(JADE2, [0, 0, -.193], [.579, .903, .422], O, 1, .016);
    w.hon(NGOC, [.107, .281, -.538], [.183, .287, .085]);
  });
}
function tram(q: Nan, at: XYZ, dai: number, r: number, tua = false) {
  q.dat(at, O, 1, w => {
    w.ong(SANG, [O, [0, -dai, 0]], .007, .005, 4, 1);
    w.hon(VANG, [0, -.51 * dai, 0], r * .47);
    w.hon(JADE2, [0, -dai, 0], [r, 1.427 * r, r], O, 1, .008);
    w.hon(NGOC, [.227 * r, .471 * r - dai, -.878 * r], r * .279);
    w.vong(VANG, r * .787, .008, [0, .813 * r - dai, 0], NGANG, 8);
    if (tua) {
      w.tru(VANG, .023, .017, .053, [0, -dai - .077, 0]);
      for (let i = -1; i < 2; i++) w.khoi(i === 0 ? NGA : NGA2, [[i * .009, -dai - .091, 0, .009],
      [i * .011, -dai - .209, .013, .013], [i * .021, -dai - .347, .029, .017]], { n: 4 });
    }
  });
}
function maoXa(d: Nan) {
  const tam: XYZ = [0, .169, .179];
  d.dat(tam, O, 1, q => {
    q.vong(JADE2, .332, .045, O, O, 36, 6);
    q.vong(SANG, .372, .012, [0, 0, -.021], O, 36);
    q.vong(VANG, .298, .015, [0, 0, -.024], O, 36);
    for (let i = 0; i < 20; i++) q.dat(O, [0, 0, i * TAU / 20], 1, w => {
      w.hon(i % 2 ? NGOC : SANG, [0, .331, -.045], i % 2 ? .012 : .02);
    });
    ngocBich(q, [0, .348, -.06], .061);
  });
  d.doi(q => {
    q.ong(VANG, [[.008, .204, -.197], [.118, .229, -.145], [.206, .216, .011],
    [.309, .177, .069], [.493, .128, .003], [.608, .144, -.071]], .024, .009, 5);
    q.gai(SANG, [[.215, .184, .007], [.319, .286, .029], [.441, .322, .044], [.508, .401, .091]], .032, 5, 2);
    q.gai(VANG, [[.033, .194, -.069], [.133, .306, -.071], [.104, .391, -.053], [.058, .403, -.021]], .024, 5, 2);
    ngocBich(q, [.35, .257, .012], .044);
    tram(q, [.489, .139, -.004], .241, .047, true);
    tram(q, [.581, .14, -.061], .156, .026);
  });
  d.vong(VANG, .092, .02, [0, .299, -.107], O, 12);
  ngocBich(d, [0, .248, -.19], .086);
}
function dauXa() {
  const d = new Nan();
  d.khoi((t, ny) => ny < -.521 || t < .283 ? NGA2 : NGA, [[0, -.038, .264, .201, .161],
  [0, .019, .037, .29, .169], [0, .026, -.154, .302, .185], [0, .021, -.322, .239, .127],
  [0, -.009, -.479, .162, .079], [0, -.026, -.563, .104, .05]], { n: 14, min: 2, meo: .017 });
  d.khoi(NGA2, [[0, -.074, -.045, .163, .07], [0, -.108, -.293, .195, .053],
  [0, -.109, -.463, .123, .038], [0, -.084, -.548, .066, .023]], { n: 9, min: 2 });
  d.doi(q => {
    mat(q, [.19, .053, -.379], [.023, -.613, .42], .063, AQUA, .493);
    q.khoi(VANG, [[.063, .096, -.438, .011], [.171, .117, -.371, .024], [.263, .139, -.246, .032],
    [.346, .179, -.099, .001]], { n: 5, ngang: [0, 1, 0], min: 2 });
    q.gai(SANG, [[.081, .094, -.411], [.183, .17, -.273], [.189, .233, -.067], [.286, .241, .037]], .019, 5, 2);
    for (let i = 0; i < 3; i++) q.vay(NGA, NGA2, [.259, .069, -.249 + i * .087], [.057, .013, .209], [1, .682, -.12], .113, .023);
    q.hon(TOI, [.082, .006, -.542], [.017, .014, .024]);
    q.ong(TIA, [[0, -.072, -.559], [.119, -.074, -.493], [.216, -.057, -.321], [.249, -.086, -.194]], .011, .005, 5);
    q.gai(NGA, [[.147, -.081, -.441], [.149, -.156, -.473], [.138, -.21, -.451]], .024, 6, 2);
    q.gai(DO2, [[0, -.078, -.513], [0, -.117, -.661], [.052, -.219, -.737]], .012, 4, 2);
  });
  maoXa(d);
  return d;
}
function mangXa(m: Nan) {
  const T: Vong[] = [[0, .358, .183, .297, .274], [0, .818, .126, .278, .25], [0, 1.221, .092, .241, .216],
  [0, 1.582, .068, .266, .219], [0, 2.03, .038, .28, .231], [0, 2.354, .014, .25, .232], [0, 2.664, -.063, .198, .219]];
  m.khoi((_, ny) => ny > .54 ? NGA : NGA2, T, { n: 14, min: 3, meo: .016 });
  for (let i = 0; i < 11; i++) m.van(NGA2, T, .479 + i * .043, 41, 139, .011, { noi: 1.021, xeo: .006 });
  m.doi(q => {
    const f = (u: number, v: number): XYZ => {
      const r = Math.sin(Math.PI * v);
      return [.135 + u * (.038 + .541 * r ** .651), 1.387 + 1.392 * v + .065 * u * Math.sin(v * TAU),
      .051 + .224 * r * Math.sin(u * Math.PI) - .127 * u - .069 * v];
    };
    q.vai((t, _, j) => j === 0 || t > .947 ? NGA2 : NGA, 6, 14, f, .064);
    const vienMang = (u: number) => Array.from({ length: 15 }, (_, i) => f(u, i / 14));
    q.ong(VANG, vienMang(1), .021, .018, 6, 1);
    q.ong(NGA2, vienMang(.934), .038, .032, 5, 1);
    for (let i = 0; i < 10; i++) {
      const v = .16 + .073 * i;
      const pts = Array.from({ length: 5 }, (_, j): XYZ => {
        const [x, y, z] = f(.25 + j * .187, v + .07 * Math.sin(j * .628));
        return [x, y, z - .034];
      });
      q.ong(NGA2, pts, .01, .006, 4, 1);
    }
    q.ong(VANG, [[.228, 1.851, -.061], [.395, 2.003, -.001], [.539, 2.179, .005], [.513, 2.349, .004],
    [.401, 2.399, .007], [.375, 2.273, .008], [.433, 2.214, .012]], .015, .008, 5);
    ngocBich(q, [.438, 2.215, .009], .055);
  });
}
// Hai vòng thân nâng dần về gốc cổ. Thân ngọc ngà vân chéo, chót đuôi nằm sau tà áo.
function cuonXa() {
  const T: Vong[] = [];
  for (let i = 0; i <= 64; i++) {
    const v = i / 64, a = -.249 + v * TAU * 1.743, h = Math.max(0, v - .521);
    const R = .699 - .866 * h, r = .023 + Math.min(1, v * 6.3) * .206;
    T.push([R * Math.sin(a), r + .008 + .957 * h + .11 * Math.max(0, 1 - v * 7), R * Math.cos(a) + .041, r]);
  }
  return new Nan(false, .045).khoi((t, ny, i) => {
    const k = (i + Math.floor(t * 64)) % 7;
    return ny < -.39 ? NGA2 : k === 2 ? 0xccb590 : k % 2 ? NGA : 0xe7dbce;
  }, T, { n: 16, ngang: [0, 1, 0], meo: .012 });
}
function daiLua(q: Nan, f: (u: number, v: number) => XYZ, trang = false) {
  q.vai((t, _, i) => t > .969 ? SANG : trang ? (i % 2 ? NGA : NGA2) : i % 3 ? JADE : JADE2, 5, 16, f, .019);
  for (const u of [0, 1]) q.ong(VANG, Array.from({ length: 17 }, (_, i) => f(u, i / 16)), .011, .008, 4, 1);
}
function aoXa(m: Nan, lu: Nan) {
  m.khoi(t => t < .24 || t > .71 ? VANG : JADE, [[0, 1.268, .066, .259, .229], [0, 1.291, .072, .285, .253],
  [0, 1.396, .072, .299, .261], [0, 1.431, .073, .274, .236]], { n: 16, meo: 0 });
  m.doi(q => {
    q.ong(VANG, [[0, 1.309, -.234], [.223, 1.379, -.148], [.292, 1.472, 0], [.237, 1.501, .248]], .028, .017);
    for (let i = 0; i < 4; i++) q.hon(SANG, [.062 + .053 * i, 1.34 + .019 * i, -.209 + .019 * i], .015);
    // Tà trắng phủ trong, lụa xanh lượn qua vòng thân rồi buông xuống sàn.
    daiLua(q, (u, v) => {
      const a = u - .5;
      return [.061 + .237 * v + .201 * a * (1 + .57 * v), 1.304 - .811 * v + .04 * a,
      -.163 - .574 * v - .062 * Math.sin(Math.PI * v) + .083 * a + .027 * Math.cos(TAU * u)];
    }, true);
    daiLua(q, (u, v) => {
      const a = u - .5;
      return [.144 + .439 * v + .081 * Math.sin(v * 4.498) + a * (.129 + .134 * v), 1.342 - 1.249 * v + .029 * a,
      -.121 - .859 * v - .173 * Math.sin(v * Math.PI) + .127 * a + .022 * Math.sin(6.28 * u + 9 * v)];
    });
    q.ong(VANG, [[.093, 1.316, -.212], [.229, 1.159, -.339], [.263, 1.103, -.409], [.331, .934, -.628]], .012, .008, 4);
    ngocBich(q, [.329, .947, -.639], .043);
  });
  lu.doi((q, k) => {
    daiLua(q, (u, v) => {
      const a = u - .5;
      return [.23 + .731 * Math.sin(v * 2.213) + .063 * a, .182 + .211 * Math.sin(v * TAU + .12 * k) - .376 * v + .181 * a,
      .013 + .352 * v + .168 * Math.sin(8.121 * v) + .153 * a + .033 * Math.sin(TAU * u + 6 * v)];
    });
  });
  ngocBich(m, [0, 1.319, -.241], .121);
  tram(m, [0, 1.187, -.279], .167, .035);
}
function binhThuoc(q: Nan, s: Nan) {
  q.tien(t => t < .315 ? VANG : t < .678 ? JADE : SANG, [[.107, -.284], [.132, -.229], [.066, -.184],
  [.057, -.097], [.097, -.073], [.084, -.03], [.054, -.015]], 12);
  q.tien(VANG, [[.094, -.716], [.143, -.697], [.151, -.668], [.116, -.652]], 14);
  q.vong(SANG, .062, .013, [0, .015, 0], O, 12);
  ngocBich(q, [0, -.051, -.043], .055);
  q.doi(w => {
    w.ong(VANG, [[.065, -.114, 0], [.158, -.068, 0], [.195, -.15, 0], [.125, -.22, 0]], .013, .009, 5);
    w.ong(SANG, [[.091, -.242, 0], [.197, -.327, -.032], [.238, -.461, -.074], [.197, -.606, -.072],
    [.116, -.683, 0]], .012, .008, 5);
    w.hon(NGA, [.142, -.364, -.157], [.018, .04, .014], [0, -.721, -.459]);
  });
  s.tien((t, _, i) => t < .224 ? 0x849a09 : t < .511 ? LUC : t < .714 ? (i % 4 ? 0xcadf26 : LUC2) : 0x72891a,
    [[0, -.701], [.116, -.682], [.206, -.596], [.241, -.49], [.223, -.385], [.166, -.312], [.09, -.25]], 16);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.27;
    q.hon(LUC2, [.104 * Math.sin(a), -.494 + .079 * Math.cos(a), -.219], .009 + i * .002);
  }
}

/** E Xà Y: hổ mang trắng ngà, thân cuộn dưới đất, mang bành viền vàng, mão ngọc vành nguyệt; bình thuốc sáng đeo trước ngực. */
const xaY = loai({
  chat: CHAT, mau: LUC, do: 1, goc: 1.42, sang: [1.0, 1.75],
  guc: xaGuc, buong: xaBuong, down: XA,
  nan(sang) {
    const k = cuonXa(), m = new Nan(), lu = new Nan(), d = dauXa(), b = new Nan(), s = new Nan(true);
    mangXa(m);
    aoXa(m, lu);
    // Bình phụ ở hông đi cùng thân. Chỉ bình trước ngực mang lõi ngắt chiêu.
    m.dat([.574, 1.161, -.303], O, .733, q => binhThuoc(q, q));
    m.ong(VANG, [[.239, 1.393, -.045], [.417, 1.172, -.111], [.566, 1.171, -.284]], .014, .01, 5);
    m.doi(q => q.ong(SANG, [[.263, 1.794, -.043], [.313, 1.882, -.351], [.135, 2.055, -.556], [.052, 2.142, -.618]], .012, .01, 5));
    binhThuoc(b, s);
    const binh = khop([0, 2.12, -0.62], b.luoi(DA()), s.luoi(sang)), dau = khop([0, 2.68, -0.14], d.luoi(DA())), dai = khop([0, 1.22, 0.12], lu.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, dai, binh), cuon = khop([0, 0, 0], k.luoi(DA()));
    return { goc: [cuon, than], nodes: { than, cuon, dau, dai, binh } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), l = Math.sin(e.t * 1.1) * e.o * (1 - e.w);
    n.cuon.rotation.y = c * 0.16 * e.r + Math.sin(e.t * 0.7) * 0.04 * e.o; n.cuon.scale.set(1 + c * 0.02 * e.r, 1 + e.b * 0.01, 1 - c * 0.03 * e.r);
    n.than.position.set(c * 0.05 * e.r, e.b * 0.012 + e.w * 0.02, 0); n.than.rotation.set(-e.r * 0.05 + keo * 0.14 - danh * 0.24 - e.h * 0.05, c * 0.08 * e.r + l * 0.05, -c * 0.05 * e.r + l * 0.025 + e.lao * 0.08);
    n.dau.rotation.set(-0.1 + e.w * 0.16 - danh * 0.15 + e.b * 0.03 - e.h * 0.1 - e.s * 0.4, l * 0.18 - n.than.rotation.y * 0.6, e.lao * 0.15 + c * 0.04 * e.r);
    n.dai.rotation.set(-e.r * 0.3 + Math.sin(e.t * 1.9) * 0.06 * e.o, Math.sin(e.t * 1.4) * 0.06 * e.o, 0);
    n.binh.rotation.set(-n.than.rotation.x * 0.6, 0, Math.sin(e.t * 2.4) * 0.03 * e.o * (1 - e.w) + e.w * Math.sin(e.t * 19) * 0.025); n.binh.scale.setScalar(1 + e.w * 0.05 + e.rung * 0.012 + e.h * 0.06);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { ti_snake_n1: cocTui, ti_snake_n2: retSanHo, ti_snake_v1: binhNhan, ti_snake_v2: diaTamChi, ti_snake_e: xaY };
